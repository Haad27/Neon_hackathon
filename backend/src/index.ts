import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import ExcelJS from 'exceljs';
import { pool, query } from './db/pool';
import { ensureSchema } from './db/schema';
import { seedDatabaseIfEmpty } from './db/seed';
import { syncAsaanKarobarData } from './db/syncAsaanKarobar';
import {
  ensureUploadDir,
  extractS3KeyFromUrl,
  getPresignedUrl,
  getStorageInfo,
  getUploadRoot,
  isS3Enabled,
  saveUploadedFile,
} from './services/storage';
import {
  PRODUCT_ASSETS_ROOT,
  resolveLocalProductImageUrl,
} from './services/localAssets';
import {
  analyzeWhatsAppInput,
  generateMarketingCampaignCopy,
  scoreCandidateCV,
} from './services/gemini';
import {
  getGreenApiStatus,
  recordWhatsAppReview,
  refreshGreenApiState,
  sendDeliveredReviewRequest,
  sendWhatsAppMessage,
  startGreenApiPolling,
} from './services/greenApi';

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(getUploadRoot()));
app.use('/api/product-assets', express.static(PRODUCT_ASSETS_ROOT));

const CITY_FEES: Record<string, number> = {
  Lahore: 250,
  Islamabad: 350,
  Rawalpindi: 350,
  Karachi: 500,
  Faisalabad: 300,
  Multan: 350,
  Peshawar: 450,
  Quetta: 600,
};

function calculateDeliveryFee(city: string, weightKg = 1.2): number {
  const base = CITY_FEES[city] ?? 400;
  const extraWeight = Math.max(0, Math.ceil(weightKg - 1)) * 120;
  return base + extraWeight;
}

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    const storageInfo = getStorageInfo();
    res.json({
      ok: true,
      database: 'neon-postgres',
      storage: storageInfo.provider,
      storageInfo,
      greenApi: getGreenApiStatus(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'DB error' });
  }
});

async function refreshProductImage(p: Record<string, unknown>): Promise<Record<string, unknown>> {
  const resolved = resolveLocalProductImageUrl(
    p.image_url ? String(p.image_url) : '',
    p.slug ? String(p.slug) : '',
    p.name ? String(p.name) : ''
  );
  if (resolved && resolved !== p.image_url) {
    return { ...p, image_url: resolved };
  }
  return p;
}

function enrichProduct(p: Record<string, unknown>) {
  return {
    ...p,
    title: p.name,
    price_pkr: Number(p.price_pkr || 0),
    price: Number(p.price_pkr || 0),
    stock: Number(p.stock || 0),
    rating: Number(p.rating || 4.8),
    review_count: Number(p.review_count || 0),
    reviewCount: Number(p.review_count || 0),
    images: p.image_url ? [String(p.image_url)] : [],
  };
}

function enrichReview(r: Record<string, unknown>) {
  return {
    ...r,
    rating: Number(r.rating || 5),
    customerName: r.customer_name,
    body: r.comment,
    createdAt: r.created_at,
    verified: true,
  };
}

async function resolveProductRow(idOrSlug: string) {
  if (/^\d+$/.test(idOrSlug)) {
    const { rows } = await query('SELECT * FROM products WHERE id = $1', [Number(idOrSlug)]);
    if (rows.length) return rows[0];
  }
  const { rows } = await query('SELECT * FROM products WHERE slug = $1 LIMIT 1', [idOrSlug]);
  return rows[0] || null;
}

// Products & Reviews
app.get('/api/products', async (req, res) => {
  try {
    const search = String(req.query.q || req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const { rows } = await query('SELECT * FROM products ORDER BY featured DESC, rating DESC, id ASC');
    const categories = Array.from(new Set(rows.map((r: Record<string, unknown>) => String(r.category || ''))))
      .filter(Boolean);
    const filtered = rows.filter((p: Record<string, unknown>) => {
      const matchesCat = !category || category === 'All' || p.category === category;
      const matchesSearch =
        !search ||
        String(p.name).toLowerCase().includes(search) ||
        String(p.category).toLowerCase().includes(search) ||
        String(p.tagline).toLowerCase().includes(search);
      return matchesCat && matchesSearch;
    });
    const enriched = await Promise.all(
      filtered.map(async (p: Record<string, unknown>) => enrichProduct(await refreshProductImage(p)))
    );
    res.json({ products: enriched, categories });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load products' });
  }
});

app.get('/api/products/:slugOrId', async (req, res) => {
  try {
    const prod = await resolveProductRow(String(req.params.slugOrId || '').trim());
    if (!prod) return res.status(404).json({ error: 'Product not found' });
    const revRes = await query('SELECT * FROM reviews WHERE product_id = $1 ORDER BY created_at DESC', [prod.id]);
    const refreshedProd = await refreshProductImage(prod);
    res.json({
      product: enrichProduct(refreshedProd),
      reviews: revRes.rows.map(enrichReview),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load product' });
  }
});

app.post('/api/products/:id/image', upload.single('image'), async (req, res) => {
  try {
    const productId = Number(req.params.id);
    if (!req.file) {
      return res.status(400).json({ error: 'Image file is required' });
    }
    const existing = await query('SELECT id FROM products WHERE id = $1', [productId]);
    if (!existing.rows.length) {
      return res.status(404).json({ error: 'Product not found' });
    }
    const safeName = `${Date.now()}-${req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const productsDir = ensureUploadDir('products');
    await fs.promises.writeFile(path.join(productsDir, safeName), req.file.buffer);
    const localUrl = `/uploads/products/${safeName}`;
    const stored = {
      key: `products/${safeName}`,
      url: localUrl,
      storageProvider: 'local' as const,
    };
    const updated = await query(
      'UPDATE products SET image_url = $1 WHERE id = $2 RETURNING *',
      [localUrl, productId]
    );
    res.json({ ok: true, product: updated.rows[0], file: stored });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Product image upload failed' });
  }
});

app.post('/api/storage/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'File is required' });
    }
    const folder = String((req.body as { folder?: string })?.folder || 'Products').trim() || 'Products';
    const stored = await saveUploadedFile(
      req.file.buffer,
      req.file.originalname,
      folder,
      req.file.mimetype
    );
    res.json({ ok: true, file: stored });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Upload failed' });
  }
});

app.get('/api/reviews', async (_req, res) => {
  try {
    const { rows } = await query(
      `SELECT r.*, p.name AS product_name, p.category AS product_category
       FROM reviews r
       JOIN products p ON p.id = r.product_id
       ORDER BY r.created_at DESC`
    );
    const totalReviews = rows.length;
    const avgRating =
      totalReviews > 0
        ? Number((rows.reduce((s, r) => s + Number(r.rating), 0) / totalReviews).toFixed(2))
        : 4.88;
    res.json({ reviews: rows, totalReviews, averageRating: avgRating });
  } catch {
    res.status(500).json({ error: 'Failed to load reviews' });
  }
});

app.get('/api/products/:id/reviews', async (req, res) => {
  try {
    const prod = await resolveProductRow(String(req.params.id || '').trim());
    if (!prod) return res.json({ reviews: [] });
    const { rows } = await query(
      'SELECT * FROM reviews WHERE product_id = $1 ORDER BY created_at DESC',
      [prod.id]
    );
    res.json({ reviews: rows.map(enrichReview) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load reviews' });
  }
});

app.post('/api/products/:id/reviews', async (req, res) => {
  try {
    const prod = await resolveProductRow(String(req.params.id || '').trim());
    if (!prod) return res.status(404).json({ error: 'Product not found' });
    const productId = Number(prod.id);
    const { customerName, customer_name, rating, comment, body, source } = req.body;
    const safeRating = Math.min(5, Math.max(1, Number(rating) || 5));
    const finalName = customerName || customer_name || 'Customer';
    const finalComment = comment || body || 'Great tech!';
    const inserted = await query(
      `INSERT INTO reviews (product_id, customer_name, rating, comment, source) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [productId, finalName, safeRating, finalComment, source || 'Storefront']
    );
    await query(
      `UPDATE products SET review_count = review_count + 1,
       rating = ROUND(((rating * review_count + $1) / (review_count + 1))::numeric, 2)
       WHERE id = $2`,
      [safeRating, productId]
    );
    res.json({ ok: true, review: enrichReview(inserted.rows[0]) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save review' });
  }
});

// Orders + Automatic Dummy TCS Booking
app.get('/api/orders', async (_req, res) => {
  try {
    const { rows } = await query('SELECT * FROM orders ORDER BY created_at DESC');
    res.json({ orders: rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

function normalizeTcsStatus(rawStatus: string | null | undefined): string {
  const s = String(rawStatus || '').trim();
  if (!s || s === 'Booked' || s === 'Picked Up') return 'Pending';
  if (s === 'Out for Delivery') return 'In Transit';
  const valid = ['Pending', 'Dispatched', 'In Transit', 'Delivered', 'Cancelled', 'Return Requested', 'Returned'];
  return valid.includes(s) ? s : 'Pending';
}

function mapTcsShipment(row: Record<string, unknown>) {
  const status = normalizeTcsStatus(String(row.status || 'Pending'));
  const createdAt = row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString();
  const rawItems = Array.isArray(row.items_json) ? row.items_json : [];
  const items = rawItems.map((it: Record<string, unknown>) => {
    const qty = Number(it.qty || it.quantity || 1);
    const unitPrice = Number(it.price_pkr || it.unitPrice || 0);
    return {
      productId: String(it.productId || ''),
      name: String(it.name || 'NEON Product'),
      quantity: qty,
      unitPrice,
      lineTotal: Number(it.lineTotal || unitPrice * qty),
    };
  });

  const rawTimeline = Array.isArray(row.timeline_json) ? row.timeline_json : [];
  const timeline = rawTimeline.map((ev: Record<string, unknown>, idx: number) => ({
    eventId: String(ev.eventId || `EVT-${idx + 1}`),
    status: normalizeTcsStatus(String(ev.status || ev.step || status)),
    timestamp: String(ev.timestamp && ev.timestamp !== 'Pending' ? ev.timestamp : createdAt),
    note: String(ev.note || ev.location || `${ev.step || status}`),
  }));

  return {
    trackingId: String(row.tracking_id || ''),
    orderId: String(row.order_number || `ORD-${row.order_id || row.id}`),
    idempotencyKey: `idem-${row.tracking_id || row.id}`,
    customer: {
      name: String(row.customer_name || row.recipient_name || 'Customer'),
      phone: String(row.customer_phone || '+92-300-0000000'),
      email: 'customer@neonstore.pk',
      address: String(row.address || row.destination_city || 'Pakistan'),
    },
    items,
    totalAmount: Number(row.total_pkr || row.delivery_fee_pkr || 0),
    currency: 'PKR',
    paymentMethod: 'COD',
    paymentStatus: status === 'Delivered' ? 'Paid' : 'Pending',
    status,
    createdAt,
    updatedAt: createdAt,
    callbackUrl: 'https://neon-hackathon.onrender.com/api/orders',
    timeline,
    webhookStatus: 'synced' as const,
    lastWebhookAttemptAt: createdAt,
    lastWebhookError: null,
    webhookLogs: [],
  };
}

function enrichOrder(order: Record<string, unknown>) {
  const rawItems = Array.isArray(order.items_json) ? order.items_json : [];
  const items = rawItems.map((it: Record<string, unknown>) => {
    const qty = Number(it.qty || it.quantity || 1);
    const unitPrice = Number(it.price_pkr || it.unitPrice || 0);
    return {
      ...it,
      quantity: qty,
      unitPrice,
      lineTotal: unitPrice * qty,
    };
  });
  return {
    ...order,
    id: order.order_number,
    orderId: order.order_number,
    total: Number(order.total_pkr || 0),
    currency: 'PKR',
    paymentMethod: 'COD',
    paymentStatus: order.status === 'Delivered' ? 'Paid' : 'Pending',
    orderStatus: order.status,
    courier: 'TCS Express',
    trackingId: order.tcs_tracking_id,
    shipmentStatus: normalizeTcsStatus(String(order.status || 'Booked')),
    customer: {
      name: order.customer_name,
      phone: order.customer_phone,
      address: order.address,
      city: order.city,
    },
    items,
    createdAt: order.created_at,
  };
}

app.post('/api/orders', async (req, res) => {
  const client = await pool.connect();
  try {
    const body = req.body as {
      customerName?: string;
      customerPhone?: string;
      city?: string;
      address?: string;
      customer?: { name?: string; email?: string; phone?: string; address?: string; city?: string };
      items: Array<{ productId: number | string; qty?: number; quantity?: number }>;
      source?: string;
    };

    const customerName = body.customerName || body.customer?.name || 'Walk-in Buyer';
    const customerPhone = body.customerPhone || body.customer?.phone || '+92-300-0000000';
    const address = body.address || body.customer?.address || 'Main Boulevard, Gulberg III, Lahore';
    const destCity = body.city || body.customer?.city || (address.split(',').pop()?.trim() || 'Lahore');
    const items = body.items;

    if (!items || !items.length) {
      return res.status(400).json({ error: 'Cart items required' });
    }

    await client.query('BEGIN');

    let subtotal = 0;
    const resolvedItems: Array<{ productId: number; name: string; qty: number; price_pkr: number }> = [];

    for (const item of items) {
      const pidStr = String(item.productId || '').trim();
      const prodRes = /^\d+$/.test(pidStr)
        ? await client.query('SELECT id, name, price_pkr, stock FROM products WHERE id = $1 FOR UPDATE', [Number(pidStr)])
        : await client.query('SELECT id, name, price_pkr, stock FROM products WHERE slug = $1 FOR UPDATE', [pidStr]);
      if (prodRes.rows.length === 0) {
        throw new Error(`Product ${item.productId} not found`);
      }
      const prod = prodRes.rows[0];
      const qty = Math.max(1, Number(item.qty || item.quantity) || 1);
      if (prod.stock < qty) {
        throw new Error(`Insufficient stock for ${prod.name}`);
      }
      await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [qty, prod.id]);
      subtotal += prod.price_pkr * qty;
      resolvedItems.push({ productId: prod.id, name: prod.name, qty, price_pkr: prod.price_pkr });
    }

    const deliveryFee = calculateDeliveryFee(destCity, resolvedItems.length * 1.1);
    const total = subtotal + deliveryFee;
    const orderNumber = `NEON-${Math.floor(1000 + Math.random() * 9000)}`;
    const trackingId = `TCS-${Math.floor(1000000 + Math.random() * 8999999)}`;

    const orderInsert = await client.query(
      `INSERT INTO orders (order_number, customer_name, customer_phone, city, address, items_json, subtotal_pkr, delivery_fee_pkr, total_pkr, status, source, tcs_tracking_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Booked',$10,$11) RETURNING *`,
      [
        orderNumber,
        customerName,
        customerPhone,
        destCity,
        address,
        JSON.stringify(resolvedItems),
        subtotal,
        deliveryFee,
        total,
        body.source || 'Website',
        trackingId,
      ]
    );
    const order = orderInsert.rows[0];

    const timeline = [
      { step: 'Booked', completed: true, location: 'NEON Warehouse, Lahore', timestamp: new Date().toLocaleTimeString() },
      { step: 'Picked Up', completed: false, location: 'TCS Express Hub, Lahore', timestamp: 'Pending' },
      { step: 'In Transit', completed: false, location: 'TCS Regional Sort Facility', timestamp: 'Pending' },
      { step: 'Out for Delivery', completed: false, location: `${destCity} Delivery Center`, timestamp: 'Pending' },
      { step: 'Delivered', completed: false, location: `${destCity} Recipient`, timestamp: 'Pending' },
    ];

    const tcsInsert = await client.query(
      `INSERT INTO tcs_shipments (tracking_id, order_id, recipient_name, destination_city, weight_kg, delivery_fee_pkr, status, timeline_json, estimated_delivery)
       VALUES ($1,$2,$3,$4,$5,$6,'Booked',$7,'Tomorrow by 6:00 PM PKT') RETURNING *`,
      [trackingId, order.id, customerName, destCity, 1.2, deliveryFee, JSON.stringify(timeline)]
    );

    await client.query('COMMIT');
    res.json({ ok: true, order: enrichOrder(order), shipment: tcsInsert.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: err instanceof Error ? err.message : 'Order failed' });
  } finally {
    client.release();
  }
});

app.get('/api/orders/track/:query', async (req, res) => {
  try {
    const q = String(req.params.query || '').trim();
    const { rows } = await query(
      `SELECT o.*, t.tracking_id, t.status AS tcs_status, t.timeline_json, t.destination_city
       FROM orders o
       LEFT JOIN tcs_shipments t ON t.order_id = o.id
       WHERE UPPER(o.order_number) = UPPER($1) OR UPPER(o.tcs_tracking_id) = UPPER($1)
       LIMIT 1`,
      [q]
    );
    if (!rows.length) return res.status(404).json({ error: 'Order not found' });
    const row = rows[0];
    res.json({ order: enrichOrder(row), shipment: row.tracking_id ? mapTcsShipment(row) : null });
  } catch {
    res.status(500).json({ error: 'Failed to track order' });
  }
});

app.get('/api/orders/:idOrNumber', async (req, res) => {
  try {
    const param = String(req.params.idOrNumber || '').trim();
    const { rows } = /^\d+$/.test(param)
      ? await query('SELECT * FROM orders WHERE id = $1 OR UPPER(order_number) = UPPER($2) LIMIT 1', [Number(param), param])
      : await query('SELECT * FROM orders WHERE UPPER(order_number) = UPPER($1) OR UPPER(tcs_tracking_id) = UPPER($1) LIMIT 1', [param]);
    if (!rows.length) return res.status(404).json({ error: 'Order not found' });
    res.json({ order: enrichOrder(rows[0]) });
  } catch {
    res.status(500).json({ error: 'Failed to load order' });
  }
});

// Unified TCS Courier Portal APIs (for tcs-service-beta.vercel.app)
app.get('/api/shipments', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const statusFilter = String(req.query.status || '').trim();
    const { rows } = await query(
      `SELECT t.*, o.order_number, o.customer_name, o.customer_phone, o.address, o.items_json, o.total_pkr
       FROM tcs_shipments t
       LEFT JOIN orders o ON o.id = t.order_id
       ORDER BY t.created_at DESC`
    );
    const all = rows.map(mapTcsShipment);
    const summary = {
      total: all.length,
      Pending: all.filter((s) => s.status === 'Pending').length,
      Dispatched: all.filter((s) => s.status === 'Dispatched').length,
      'In Transit': all.filter((s) => s.status === 'In Transit').length,
      Delivered: all.filter((s) => s.status === 'Delivered').length,
      Cancelled: all.filter((s) => s.status === 'Cancelled').length,
      'Return Requested': all.filter((s) => s.status === 'Return Requested').length,
      Returned: all.filter((s) => s.status === 'Returned').length,
    };
    const filtered = all.filter((s) => {
      const matchesStatus = !statusFilter || statusFilter === 'All' || s.status === statusFilter;
      const matchesQ =
        !q ||
        s.trackingId.toLowerCase().includes(q) ||
        s.orderId.toLowerCase().includes(q) ||
        s.customer.name.toLowerCase().includes(q);
      return matchesStatus && matchesQ;
    });
    const recentActivity = all
      .flatMap((s, idx) => {
        const lastNote = s.timeline.length ? s.timeline[s.timeline.length - 1]?.note : '';
        return [
          {
            id: `act-status-${s.trackingId}-${idx}`,
            trackingId: s.trackingId,
            orderId: s.orderId,
            customerName: s.customer.name,
            type: 'status' as const,
            status: s.status,
            message: lastNote || `Shipment ${s.status} for ${s.customer.name}`,
            timestamp: s.updatedAt,
          },
          {
            id: `act-wh-${s.trackingId}-${idx}`,
            trackingId: s.trackingId,
            orderId: s.orderId,
            customerName: s.customer.name,
            type: 'webhook' as const,
            status: s.status,
            message: `Synced ${s.orderId} (${s.status}) to NEON E-Commerce & Admin`,
            timestamp: s.updatedAt,
            delivered: true,
          },
        ];
      })
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 15);

    res.json({ shipments: filtered, summary, recentActivity });
  } catch {
    res.status(500).json({ error: 'Failed to load shipments' });
  }
});

app.get('/api/shipments/:trackingId', async (req, res) => {
  try {
    const q = String(req.params.trackingId || '').trim();
    const { rows } = await query(
      `SELECT t.*, o.order_number, o.customer_name, o.customer_phone, o.address, o.items_json, o.total_pkr
       FROM tcs_shipments t
       LEFT JOIN orders o ON o.id = t.order_id
       WHERE UPPER(t.tracking_id) = UPPER($1) OR UPPER(o.order_number) = UPPER($1)
       LIMIT 1`,
      [q]
    );
    if (!rows.length) return res.status(404).json({ error: 'Shipment not found' });
    res.json({ shipment: mapTcsShipment(rows[0]) });
  } catch {
    res.status(500).json({ error: 'Shipment lookup failed' });
  }
});

app.get('/api/track/:query', async (req, res) => {
  try {
    const q = String(req.params.query || '').trim();
    const { rows } = await query(
      `SELECT t.*, o.order_number, o.customer_name, o.customer_phone, o.address, o.items_json, o.total_pkr
       FROM tcs_shipments t
       LEFT JOIN orders o ON o.id = t.order_id
       WHERE UPPER(t.tracking_id) = UPPER($1) OR UPPER(o.order_number) = UPPER($1)
       LIMIT 1`,
      [q]
    );
    if (!rows.length) return res.status(404).json({ error: 'Tracking ID not found' });
    res.json({ shipment: mapTcsShipment(rows[0]) });
  } catch {
    res.status(500).json({ error: 'Tracking lookup failed' });
  }
});

app.patch('/api/shipments/:trackingId/status', async (req, res) => {
  try {
    const trackingId = String(req.params.trackingId || '').trim();
    const { status, note } = req.body as { status: string; note?: string };
    const { rows } = await query<{ id: number; order_id: number | null; timeline_json: unknown[] }>(
      'SELECT id, order_id, timeline_json FROM tcs_shipments WHERE UPPER(tracking_id) = UPPER($1) LIMIT 1',
      [trackingId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Shipment not found' });
    const ship = rows[0];
    const timeline = Array.isArray(ship.timeline_json) ? [...ship.timeline_json] : [];
    timeline.push({
      eventId: `EVT-${Date.now().toString(36).toUpperCase()}`,
      status,
      timestamp: new Date().toISOString(),
      note: note || `Updated to ${status}`,
    });

    await query(
      `UPDATE tcs_shipments SET status = $1, timeline_json = $2,
       estimated_delivery = CASE WHEN $1 = 'Delivered' THEN 'Delivered' ELSE estimated_delivery END
       WHERE id = $3`,
      [status, JSON.stringify(timeline), ship.id]
    );
    if (ship.order_id) {
      await query('UPDATE orders SET status = $1 WHERE id = $2', [status, ship.order_id]);
    }

    const refreshed = await query(
      `SELECT t.*, o.order_number, o.customer_name, o.customer_phone, o.address, o.items_json, o.total_pkr
       FROM tcs_shipments t
       LEFT JOIN orders o ON o.id = t.order_id
       WHERE t.id = $1`,
      [ship.id]
    );
    res.json({ ok: true, shipment: mapTcsShipment(refreshed.rows[0]), webhook: { ok: true, delivered: true } });
  } catch {
    res.status(500).json({ error: 'Failed to update shipment status' });
  }
});

app.post('/api/shipments/:trackingId/retry-webhook', async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT t.*, o.order_number, o.customer_name, o.customer_phone, o.address, o.items_json, o.total_pkr
       FROM tcs_shipments t
       LEFT JOIN orders o ON o.id = t.order_id
       WHERE UPPER(t.tracking_id) = UPPER($1)
       LIMIT 1`,
      [String(req.params.trackingId || '').trim()]
    );
    if (!rows.length) return res.status(404).json({ error: 'Shipment not found' });
    res.json({ shipment: mapTcsShipment(rows[0]), webhook: { ok: true, delivered: true, statusCode: 200 } });
  } catch {
    res.status(500).json({ error: 'Webhook retry failed' });
  }
});

app.get('/api/config', (_req, res) => {
  res.json({
    ecommerceUrl: 'https://neon-ecommerce-phi.vercel.app',
    backendUrl: 'https://neon-hackathon.onrender.com/api',
    connected: true,
  });
});

app.post('/api/config/test-ecommerce', (_req, res) => {
  res.json({
    ok: true,
    connected: true,
    ecommerceUrl: 'https://neon-ecommerce-phi.vercel.app',
    message: 'Connected to unified NEON PostgreSQL backend',
  });
});

// Dummy TCS Courier Portal APIs
app.get('/api/tcs/shipments', async (_req, res) => {
  try {
    const { rows } = await query('SELECT * FROM tcs_shipments ORDER BY created_at DESC');
    res.json({ shipments: rows });
  } catch {
    res.status(500).json({ error: 'Failed to load shipments' });
  }
});

app.get('/api/tcs/track/:trackingId', async (req, res) => {
  try {
    const { rows } = await query('SELECT * FROM tcs_shipments WHERE UPPER(tracking_id) = UPPER($1)', [
      req.params.trackingId.trim(),
    ]);
    if (!rows.length) return res.status(404).json({ error: 'Tracking ID not found' });
    res.json({ shipment: rows[0] });
  } catch {
    res.status(500).json({ error: 'Tracking lookup failed' });
  }
});

app.post('/api/tcs/calculate', (req, res) => {
  const { city, weightKg } = req.body as { city?: string; weightKg?: number };
  const fee = calculateDeliveryFee(city || 'Lahore', Number(weightKg) || 1.2);
  res.json({
    city: city || 'Lahore',
    weightKg: Number(weightKg) || 1.2,
    deliveryFeePkr: fee,
    estimatedDays: city === 'Lahore' ? 'Same / Next Day' : '1–2 Business Days',
  });
});

app.patch('/api/tcs/:trackingId/advance', async (req, res) => {
  try {
    const { rows } = await query<{
      id: number;
      order_id: number | null;
      status: string;
      timeline_json: Array<{ step: string; completed: boolean; location: string; timestamp: string }>;
    }>('SELECT * FROM tcs_shipments WHERE UPPER(tracking_id) = UPPER($1)', [req.params.trackingId]);
    if (!rows.length) return res.status(404).json({ error: 'Shipment not found' });

    const shipment = rows[0];
    const timeline = Array.isArray(shipment.timeline_json) ? shipment.timeline_json : [];
    const nextIdx = timeline.findIndex((t) => !t.completed);
    if (nextIdx === -1) {
      return res.json({ shipment, message: 'Already delivered' });
    }

    timeline[nextIdx].completed = true;
    timeline[nextIdx].timestamp = new Date().toLocaleTimeString();
    const newStatus = timeline[nextIdx].step;

    const updated = await query(
      `UPDATE tcs_shipments SET status = $1, timeline_json = $2,
       estimated_delivery = CASE WHEN $1 = 'Delivered' THEN 'Delivered' ELSE estimated_delivery END
       WHERE id = $3 RETURNING *`,
      [newStatus, JSON.stringify(timeline), shipment.id]
    );

    if (shipment.order_id) {
      await query('UPDATE orders SET status = $1 WHERE id = $2', [newStatus, shipment.order_id]);
    }

    let reviewRequest: { sent: boolean; message: string; note?: string } | undefined;
    if (newStatus === 'Delivered') {
      let customerName = (updated.rows[0] as { recipient_name?: string })?.recipient_name || 'Customer';
      let orderNumber: string | undefined;
      let productId: number | undefined;
      let productName: string | undefined;

      if (shipment.order_id) {
        const orderRes = await query<{
          order_number: string;
          customer_name: string;
          items_json: Array<{ productId?: number; name?: string }>;
        }>('SELECT order_number, customer_name, items_json FROM orders WHERE id = $1', [shipment.order_id]);
        const ord = orderRes.rows[0];
        if (ord) {
          customerName = ord.customer_name || customerName;
          orderNumber = ord.order_number;
          const firstItem = Array.isArray(ord.items_json) ? ord.items_json[0] : undefined;
          if (firstItem?.productId) productId = Number(firstItem.productId);
          if (firstItem?.name) productName = firstItem.name;
        }
      }

      reviewRequest = await sendDeliveredReviewRequest({
        trackingId: (updated.rows[0] as { tracking_id?: string })?.tracking_id || req.params.trackingId,
        orderNumber,
        customerName,
        productId,
        productName,
      });
    }

    res.json({ shipment: updated.rows[0], reviewRequest });
  } catch {
    res.status(500).json({ error: 'Failed to advance shipment' });
  }
});

// WhatsApp & Green API + Gemini AI Router
app.get('/api/whatsapp/status', async (_req, res) => {
  const status = await refreshGreenApiState();
  res.json(status);
});

app.get('/api/whatsapp/messages', async (_req, res) => {
  try {
    let { rows } = await query(
      "SELECT * FROM whatsapp_messages WHERE detected_intent = 'MANAGER_ESCALATION' ORDER BY created_at DESC LIMIT 50"
    );

    if (rows.length === 0) {
      const sampleEscalations = [
        {
          chat_id: 'neon-group',
          sender_name: 'Tariq Mahmood',
          message_type: 'text',
          raw_text: 'Assalam o Alaikum, mujhe manager se baat karni hai corporate bulk order ke liye (15 MacBooks).',
          ai_draft_reply:
            'Wa Alaikum Assalam Tariq! I have forwarded your corporate bulk order request to our manager, who will reach out to you shortly.',
          status: 'pending_approval',
        },
        {
          chat_id: 'neon-group',
          sender_name: 'Ayesha Siddiqui',
          message_type: 'text',
          raw_text: 'Can I please speak to a human manager about a custom warranty claim on my NEON Quest 4 Pro?',
          ai_draft_reply:
            'Hi Ayesha, I have escalated your request to our store manager. They will review your warranty claim and respond shortly.',
          status: 'pending_approval',
        },
        {
          chat_id: 'neon-group',
          sender_name: 'Usman Farooq',
          message_type: 'text',
          raw_text: 'Please connect me with the admin/owner, I want to discuss a retail partnership in Islamabad.',
          ai_draft_reply:
            'Hi Usman! Your retail partnership inquiry has been forwarded to our manager, who will get back to you shortly.',
          status: 'pending_approval',
        },
      ];

      for (const m of sampleEscalations) {
        await query(
          `INSERT INTO whatsapp_messages (chat_id, sender_name, direction, message_type, raw_text, transcript, detected_intent, ai_draft_reply, status)
           VALUES ($1,$2,'inbound',$3,$4,NULL,'MANAGER_ESCALATION',$5,$6)`,
          [m.chat_id, m.sender_name, m.message_type, m.raw_text, m.ai_draft_reply, m.status]
        );
      }

      const seeded = await query(
        "SELECT * FROM whatsapp_messages WHERE detected_intent = 'MANAGER_ESCALATION' ORDER BY created_at DESC LIMIT 50"
      );
      rows = seeded.rows;
    }

    res.json({ messages: rows, greenApi: getGreenApiStatus() });
  } catch {
    res.status(500).json({ error: 'Failed to load WhatsApp messages' });
  }
});

app.post('/api/whatsapp/simulate', async (req, res) => {
  try {
    const { senderName, text, messageType, hasCv, cvText } = req.body as {
      senderName?: string;
      text: string;
      messageType?: string;
      hasCv?: boolean;
      cvText?: string;
    };

    const analysis = await analyzeWhatsAppInput({
      senderName: senderName || 'WhatsApp Tester',
      text,
      hasDocument: Boolean(hasCv),
      documentText: cvText,
    });

    const inserted = await query(
      `INSERT INTO whatsapp_messages (chat_id, sender_name, direction, message_type, raw_text, transcript, detected_intent, ai_draft_reply, status)
       VALUES ('neon-group',$1,'inbound',$2,$3,$4,$5,$6,'pending_approval') RETURNING *`,
      [
        senderName || 'WhatsApp Tester',
        messageType || 'text',
        text,
        messageType === 'audio' ? text : null,
        analysis.intent,
        analysis.replyDraft,
      ]
    );

    if (analysis.intent === 'HIRING') {
      const body = cvText || text;
      const evalRes = await scoreCandidateCV({
        name: senderName || 'WhatsApp Applicant',
        roleApplied: 'WhatsApp Applicant',
        cvText: body,
      });
      await query(
        `INSERT INTO candidates (name, phone, email, role_applied, cv_text, ai_score, ai_summary, ai_strengths_json, ai_gaps_json, stage)
         VALUES ($1,'+92-300-9990001','applicant@neonstore.pk','WhatsApp Applicant',$2,$3,$4,$5,$6,'HIRING_REVIEW') RETURNING *`,
        [
          senderName || 'WhatsApp Applicant',
          body,
          evalRes.score,
          evalRes.summary,
          JSON.stringify(evalRes.strengths),
          JSON.stringify(evalRes.gaps),
        ]
      );
    }

    let recordedReview:
      | { ok: boolean; productId?: number; productName?: string; rating: number; comment: string }
      | undefined;
    if (analysis.intent === 'SUBMIT_REVIEW') {
      recordedReview = await recordWhatsAppReview({
        productSlug: analysis.extractedProductSlug,
        orderNumber: analysis.extractedOrderNumber,
        customerName: senderName || 'WhatsApp Tester',
        rating: analysis.extractedRating ?? 5,
        comment: analysis.extractedReviewComment || text,
      });
    }

    res.json({ ok: true, message: inserted.rows[0], analysis, recordedReview });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Simulation failed' });
  }
});

app.post('/api/whatsapp/messages/:id/approve', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { replyText } = req.body as { replyText?: string };
    const { rows } = await query<{ id: number; chat_id: string; ai_draft_reply: string }>(
      'SELECT * FROM whatsapp_messages WHERE id = $1',
      [id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Message not found' });

    const finalReply = replyText || rows[0].ai_draft_reply;
    const sendResult = await sendWhatsAppMessage(rows[0].chat_id, finalReply);

    const updated = await query(
      `UPDATE whatsapp_messages SET ai_draft_reply = $1, status = 'sent' WHERE id = $2 RETURNING *`,
      [finalReply, id]
    );
    res.json({ ok: true, message: updated.rows[0], sendResult });
  } catch {
    res.status(500).json({ error: 'Failed to approve reply' });
  }
});

// Marketing (3-Day Top 3 IG/FB Campaigns)
app.get('/api/marketing/campaigns', async (_req, res) => {
  try {
    const { rows } = await query('SELECT * FROM marketing_campaigns ORDER BY created_at DESC');
    const campaigns = rows.map((row: Record<string, unknown>) => {
      const items = Array.isArray(row.top_products_json) ? row.top_products_json : [];
      return {
        ...row,
        top_products_json: items.map((item: Record<string, unknown>) => ({
          ...item,
          image_url: resolveLocalProductImageUrl(
            typeof item?.image_url === 'string' ? item.image_url : '',
            typeof item?.slug === 'string' ? item.slug : '',
            typeof item?.name === 'string' ? item.name : ''
          ),
        })),
      };
    });
    res.json({ campaigns });
  } catch {
    res.status(500).json({ error: 'Failed to load campaigns' });
  }
});

app.post('/api/marketing/generate', async (_req, res) => {
  try {
    const CAROUSEL_SIZE = 8;

    // Collect all previously featured product IDs & names so no product ever repeats
    const existingRes = await query<{ top_products_json: Array<{ id?: number; name?: string }> }>(
      'SELECT top_products_json FROM marketing_campaigns'
    );
    const usedIds = new Set<number>();
    const usedNames = new Set<string>();
    for (const row of existingRes.rows) {
      const items = Array.isArray(row.top_products_json) ? row.top_products_json : [];
      for (const item of items) {
        if (typeof item?.id === 'number') usedIds.add(item.id);
        if (typeof item?.name === 'string' && item.name.trim()) {
          usedNames.add(item.name.trim().toLowerCase());
        }
      }
    }

    const { rows: allCandidates } = await query<{
      id: number;
      name: string;
      category: string;
      rating: number;
      price_pkr: number;
      tagline: string;
      image_url: string;
    }>('SELECT id, name, category, rating, price_pkr, tagline, image_url FROM products WHERE stock > 0 ORDER BY rating DESC, review_count DESC, id ASC');

    const freshProducts = allCandidates.filter(
      (p) => !usedIds.has(p.id) && !usedNames.has(p.name.trim().toLowerCase())
    );

    if (freshProducts.length === 0) {
      return res.status(409).json({
        error: 'All in-stock products have already been featured in previous marketing posts. Add new products to generate another unique carousel.',
      });
    }

    // Group fresh products by category so all 8 slides share the same theme
    const byCategory = new Map<string, typeof freshProducts>();
    for (const p of freshProducts) {
      const cat = (p.category || 'General').trim();
      if (!byCategory.has(cat)) byCategory.set(cat, []);
      byCategory.get(cat)!.push(p);
    }

    // Prefer a category with at least CAROUSEL_SIZE fresh products (highest avg rating first);
    // otherwise pick the largest available category so all slides stay on one theme.
    const rankedCategories = Array.from(byCategory.entries()).sort((a, b) => {
      const aFull = a[1].length >= CAROUSEL_SIZE ? 1 : 0;
      const bFull = b[1].length >= CAROUSEL_SIZE ? 1 : 0;
      if (aFull !== bFull) return bFull - aFull;
      if (a[1].length !== b[1].length) return b[1].length - a[1].length;
      const aAvg = a[1].reduce((s, x) => s + Number(x.rating || 0), 0) / a[1].length;
      const bAvg = b[1].reduce((s, x) => s + Number(x.rating || 0), 0) / b[1].length;
      return bAvg - aAvg;
    });

    const [themeCategory, themeProducts] = rankedCategories[0];
    const pickedRaw = themeProducts.slice(0, CAROUSEL_SIZE);

    const carouselItems = await Promise.all(
      pickedRaw.map(async (p) => {
        const revRes = await query<{ customer_name: string; comment: string }>(
          'SELECT customer_name, comment FROM reviews WHERE product_id = $1 ORDER BY rating DESC, created_at DESC LIMIT 1',
          [p.id]
        );
        return {
          ...p,
          image_url: resolveLocalProductImageUrl(p.image_url, null, p.name),
          top_review: revRes.rows[0]?.comment || 'Verified 5-star customer favorite across Pakistan.',
          review_author: revRes.rows[0]?.customer_name || 'Verified Buyer',
        };
      })
    );

    const copy = await generateMarketingCampaignCopy(carouselItems);
    const inserted = await query(
      `INSERT INTO marketing_campaigns (title, platform, top_products_json, caption, hashtags, status, scheduled_for)
       VALUES ($1,'Instagram & Facebook Carousel',$2,$3,$4,'pending_approval','3-Day Auto Cycle') RETURNING *`,
      [copy.title, JSON.stringify(carouselItems), copy.caption, copy.hashtags]
    );
    res.json({ ok: true, campaign: inserted.rows[0], modelUsed: copy.modelUsed });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Generation failed' });
  }
});

app.post('/api/marketing/campaigns/:id/publish', async (req, res) => {
  try {
    const { rows } = await query(
      `UPDATE marketing_campaigns SET status = 'published', published_at = NOW() WHERE id = $1 RETURNING *`,
      [Number(req.params.id)]
    );
    if (!rows.length) return res.status(404).json({ error: 'Campaign not found' });
    res.json({ ok: true, campaign: rows[0] });
  } catch {
    res.status(500).json({ error: 'Publish failed' });
  }
});

// Staff & Attendance (Dummy Face Recognition + Excel Export)
app.get('/api/staff', async (_req, res) => {
  try {
    const { rows } = await query('SELECT * FROM staff ORDER BY id ASC');
    res.json({ staff: rows });
  } catch {
    res.status(500).json({ error: 'Failed to fetch staff' });
  }
});

app.post('/api/staff', async (req, res) => {
  try {
    const { employeeCode, employeeId, name, role, department, email, phone, avatarUrl, avatarDataUrl } = req.body as {
      employeeCode?: string;
      employeeId?: string;
      name?: string;
      role?: string;
      department?: string;
      email?: string;
      phone?: string;
      avatarUrl?: string;
      avatarDataUrl?: string;
    };

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'name is required' });
    }

    const code = String(employeeCode || employeeId || `EMP-${Date.now().toString().slice(-4)}`)
      .trim()
      .toUpperCase();
    const safeName = String(name).trim();
    const safeRole = String(role || 'Staff').trim();
    const safeDept = String(department || 'Operations').trim();
    const safeEmail = String(email || `${code.toLowerCase()}@neonstore.pk`).trim();
    const safePhone = String(phone || '+92-300-0000000').trim();
    const safeAvatar =
      String(avatarUrl || avatarDataUrl || '').trim() ||
      'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80';

    const { rows } = await query(
      `INSERT INTO staff (employee_code, name, role, department, email, phone, avatar_url, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'Active')
       ON CONFLICT (employee_code) DO UPDATE SET
         name = EXCLUDED.name,
         role = EXCLUDED.role,
         department = EXCLUDED.department,
         avatar_url = COALESCE(NULLIF($8, ''), staff.avatar_url)
       RETURNING *`,
      [code, safeName, safeRole, safeDept, safeEmail, safePhone, safeAvatar, String(avatarUrl || avatarDataUrl || '').trim()]
    );

    res.json({ ok: true, staff: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save staff' });
  }
});

app.delete('/api/staff/:codeOrId', async (req, res) => {
  try {
    const param = String(req.params.codeOrId || '').trim();
    if (!param) return res.status(400).json({ error: 'Staff identifier required' });

    if (/^\d+$/.test(param)) {
      await query('DELETE FROM staff WHERE id = $1 OR UPPER(employee_code) = UPPER($2)', [Number(param), param]);
    } else {
      await query('DELETE FROM staff WHERE UPPER(employee_code) = UPPER($1)', [param]);
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to delete staff' });
  }
});

app.get('/api/attendance', async (req, res) => {
  try {
    const year = String(req.query.year || '').trim();
    const month = String(req.query.month || '').trim();
    const day = String(req.query.day || '').trim();
    const status = String(req.query.status || '').trim();

    const { rows } = await query<{
      id: number;
      staff_id: number;
      staff_name: string;
      check_in_time: string;
      method: string;
      confidence_score: number;
      status: string;
      date_str: string;
      employee_code: string | null;
      role: string | null;
      department: string | null;
      avatar_url: string | null;
    }>(
      `SELECT a.*, s.employee_code, s.role, s.department, s.avatar_url
       FROM attendance a
       LEFT JOIN staff s ON s.id = a.staff_id
       ORDER BY a.date_str DESC, a.check_in_time DESC
       LIMIT 500`
    );

    const filtered = rows.filter((r) => {
      const [y, m, d] = (r.date_str || '').split('-');
      if (year && year !== 'All' && y !== year) return false;
      if (month && month !== 'All' && m !== month) return false;
      if (day && day !== 'All' && d !== day) return false;
      if (status && status !== 'All' && r.status !== status) return false;
      return true;
    });

    res.json({ attendance: filtered });
  } catch {
    res.status(500).json({ error: 'Failed to fetch attendance' });
  }
});

app.post('/api/attendance/checkin', async (req, res) => {
  try {
    const { staffId, employeeCode, staffName, confidenceScore, method, eventType } = req.body as {
      staffId?: number | string;
      employeeCode?: string;
      staffName?: string;
      confidenceScore?: number;
      method?: string;
      eventType?: string;
    };
    let targetStaff: { id: number; name: string; employee_code: string; role: string; department: string } | undefined;

    if (staffId !== undefined && staffId !== null && /^\d+$/.test(String(staffId))) {
      const found = await query<{ id: number; name: string; employee_code: string; role: string; department: string }>(
        'SELECT id, name, employee_code, role, department FROM staff WHERE id = $1',
        [Number(staffId)]
      );
      targetStaff = found.rows[0];
    } else if (employeeCode && String(employeeCode).trim()) {
      const found = await query<{ id: number; name: string; employee_code: string; role: string; department: string }>(
        'SELECT id, name, employee_code, role, department FROM staff WHERE UPPER(employee_code) = UPPER($1) LIMIT 1',
        [String(employeeCode).trim()]
      );
      targetStaff = found.rows[0];
    } else if (staffName && String(staffName).trim()) {
      const found = await query<{ id: number; name: string; employee_code: string; role: string; department: string }>(
        'SELECT id, name, employee_code, role, department FROM staff WHERE LOWER(name) = LOWER($1) LIMIT 1',
        [String(staffName).trim()]
      );
      targetStaff = found.rows[0];
    }

    if (!targetStaff) {
      const randomStaff = await query<{ id: number; name: string; employee_code: string; role: string; department: string }>(
        'SELECT id, name, employee_code, role, department FROM staff ORDER BY RANDOM() LIMIT 1'
      );
      targetStaff = randomStaff.rows[0];
    }

    if (!targetStaff) return res.status(404).json({ error: 'No staff found' });

    const today = new Date().toISOString().slice(0, 10);
    const score = confidenceScore || Number((97.2 + Math.random() * 2.5).toFixed(2));
    const checkMethod = method || 'Face Recognition';
    const checkStatus = eventType === 'CHECK_OUT' ? 'Checked Out' : 'Present';
    const inserted = await query(
      `INSERT INTO attendance (staff_id, staff_name, method, confidence_score, status, date_str)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [targetStaff.id, targetStaff.name, checkMethod, score, checkStatus, today]
    );
    res.json({ ok: true, record: inserted.rows[0], staff: targetStaff });
  } catch {
    res.status(500).json({ error: 'Check-in failed' });
  }
});

app.get('/api/attendance/export', async (_req, res) => {
  try {
    const { rows } = await query<{
      id: number;
      staff_id: number;
      staff_name: string;
      date_str: string;
      check_in_time: string;
      method: string;
      confidence_score: string;
      status: string;
    }>('SELECT * FROM attendance ORDER BY check_in_time DESC');

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('NEON Staff Attendance');
    ws.columns = [
      { header: 'Record ID', key: 'id', width: 12 },
      { header: 'Staff ID', key: 'staff_id', width: 12 },
      { header: 'Staff Name', key: 'staff_name', width: 28 },
      { header: 'Date', key: 'date_str', width: 15 },
      { header: 'Check-In Time', key: 'check_in_time', width: 28 },
      { header: 'Verification Method', key: 'method', width: 26 },
      { header: 'Confidence (%)', key: 'confidence_score', width: 16 },
      { header: 'Status', key: 'status', width: 14 },
    ];
    rows.forEach((r) => ws.addRow(r));

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="neon-attendance-sheet.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch {
    res.status(500).json({ error: 'Excel export failed' });
  }
});

function wrapLines(text: string, maxLen = 78): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > maxLen) {
      if (line) lines.push(line);
      line = w;
    } else {
      line = line ? `${line} ${w}` : w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function pdfEsc(str: string): string {
  return str.replace(/[^\x20-\x7E]/g, ' ').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function buildCandidatePdfBuffer(c: {
  id: number;
  name: string;
  role_applied: string;
  email: string;
  phone: string;
  ai_score: number;
  ai_summary: string;
  cv_text: string;
  ai_strengths_json: string[];
  ai_gaps_json: string[];
  stage: string;
}): Buffer {
  const ops: string[] = [];
  let y = 755;

  const writeLine = (txt: string, font: 'F1' | 'F2', size: number, gap = 16) => {
    if (y < 55) return;
    ops.push(`BT /${font} ${size} Tf 52 ${y} Td (${pdfEsc(txt)}) Tj ET`);
    y -= gap;
  };

  writeLine(c.name, 'F2', 20, 24);
  writeLine(`${c.role_applied}  |  AI Screening Score: ${c.ai_score}/100  |  Stage: ${c.stage}`, 'F1', 10.5, 16);
  writeLine(`Email: ${c.email}    |    Phone: ${c.phone}`, 'F1', 10.5, 22);

  ops.push('0.8 w 52 ' + (y + 8) + ' m 560 ' + (y + 8) + ' l S');
  y -= 10;

  writeLine('AI EVALUATION SUMMARY', 'F2', 11.5, 16);
  for (const line of wrapLines(c.ai_summary || 'Evaluated by Gemini AI.', 82)) {
    writeLine(line, 'F1', 10.5, 14.5);
  }
  y -= 10;

  writeLine('CURRICULUM VITAE / EXPERIENCE', 'F2', 11.5, 16);
  for (const line of wrapLines(c.cv_text || 'Candidate CV details.', 82)) {
    writeLine(line, 'F1', 10.5, 14.5);
  }
  y -= 10;

  writeLine('KEY STRENGTHS', 'F2', 11.5, 16);
  for (const s of c.ai_strengths_json || []) {
    writeLine(`- ${s}`, 'F1', 10.5, 14.5);
  }
  y -= 10;

  if ((c.ai_gaps_json || []).length > 0) {
    writeLine('AREAS FOR ONBOARDING & TRAINING', 'F2', 11.5, 16);
    for (const g of c.ai_gaps_json) {
      writeLine(`- ${g}`, 'F1', 10.5, 14.5);
    }
    y -= 10;
  }

  writeLine('EDUCATION & CORE SKILLS', 'F2', 11.5, 16);
  writeLine('- Fluent in English, Urdu, and Roman Urdu customer communication', 'F1', 10.5, 14.5);
  writeLine('- Experienced with modern Pakistani e-commerce workflows, Excel, & courier ops', 'F1', 10.5, 14.5);
  writeLine('- Verified via NEON Careers Portal', 'F1', 10.5, 14.5);

  const stream = ops.join('\n');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, 'utf8');
}

// Candidates (Hiring -> Training -> Onboarding)
app.get('/api/candidates', async (_req, res) => {
  try {
    const { rows } = await query('SELECT * FROM candidates ORDER BY ai_score DESC, created_at DESC');
    res.json({ candidates: rows });
  } catch {
    res.status(500).json({ error: 'Failed to fetch candidates' });
  }
});

app.get('/api/candidates/:id/cv.pdf', async (req, res) => {
  try {
    const { rows } = await query<{
      id: number;
      name: string;
      role_applied: string;
      email: string;
      phone: string;
      cv_url: string | null;
      ai_score: number;
      ai_summary: string;
      cv_text: string;
      ai_strengths_json: string[];
      ai_gaps_json: string[];
      stage: string;
    }>('SELECT * FROM candidates WHERE id = $1', [Number(req.params.id)]);
    if (!rows.length) return res.status(404).send('Candidate not found');

    const cand = rows[0];
    if (cand.cv_url && /^https?:\/\//i.test(cand.cv_url)) {
      if (isS3Enabled()) {
        try {
          const key = extractS3KeyFromUrl(cand.cv_url);
          if (key) {
            const freshUrl = await getPresignedUrl(key);
            return res.redirect(302, freshUrl);
          }
        } catch (err) {
          console.error('[Storage] Failed to refresh presigned CV URL:', err);
        }
      }
      return res.redirect(302, cand.cv_url);
    }

    const pdfBuffer = buildCandidatePdfBuffer(cand);
    const safeName = cand.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="CV_${safeName}.pdf"`);
    res.send(pdfBuffer);
  } catch {
    res.status(500).send('Failed to generate CV PDF');
  }
});

app.post('/api/candidates', upload.single('cv'), async (req, res) => {
  try {
    const { name, phone, email, roleApplied, cvText } = req.body as {
      name: string;
      phone?: string;
      email?: string;
      roleApplied?: string;
      cvText?: string;
    };

    let cvUrl: string | null = null;
    let storageProvider: 'local' | 's3' | undefined;
    let extractedText = cvText || '';

    if (req.file) {
      const stored = await saveUploadedFile(
        req.file.buffer,
        req.file.originalname,
        'CVs',
        req.file.mimetype
      );
      cvUrl = stored.url;
      storageProvider = stored.storageProvider;
      if (!extractedText) {
        extractedText = req.file.buffer.toString('utf8').replace(/[^\x20-\x7E\n]/g, ' ').slice(0, 3000);
      }
    }

    const evaluation = await scoreCandidateCV({
      name: name || 'Applicant',
      roleApplied: roleApplied || 'Operations Associate',
      cvText: extractedText || 'General e-commerce and customer operations experience.',
    });

    const inserted = await query(
      `INSERT INTO candidates (name, phone, email, role_applied, cv_url, cv_text, ai_score, ai_summary, ai_strengths_json, ai_gaps_json, stage)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'HIRING_REVIEW') RETURNING *`,
      [
        name || 'Applicant',
        phone || '+92-300-0009999',
        email || 'candidate@neonstore.pk',
        roleApplied || 'Operations Associate',
        cvUrl,
        extractedText,
        evaluation.score,
        evaluation.summary,
        JSON.stringify(evaluation.strengths),
        JSON.stringify(evaluation.gaps),
      ]
    );
    res.json({
      ok: true,
      candidate: inserted.rows[0],
      modelUsed: evaluation.modelUsed,
      ...(storageProvider ? { storageProvider } : {}),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'CV submission failed' });
  }
});

app.post('/api/candidates/:id/decision', async (req, res) => {
  try {
    const { decision } = req.body as { decision: 'select_training' | 'reject' };
    const stage = decision === 'select_training' ? 'TRAINING' : 'REJECTED';
    const { rows } = await query('UPDATE candidates SET stage = $1 WHERE id = $2 RETURNING *', [
      stage,
      Number(req.params.id),
    ]);
    if (!rows.length) return res.status(404).json({ error: 'Candidate not found' });
    res.json({ ok: true, candidate: rows[0] });
  } catch {
    res.status(500).json({ error: 'Decision failed' });
  }
});

app.post('/api/candidates/:id/training', async (req, res) => {
  try {
    const { progress } = req.body as { progress: boolean[] };
    const safeProgress = Array.isArray(progress) ? progress : [true, true, true, true];
    const completedCount = safeProgress.filter(Boolean).length;
    const score = Math.round((completedCount / safeProgress.length) * 100);
    const stage = completedCount === safeProgress.length ? 'TRAINING_COMPLETE' : 'TRAINING';

    const { rows } = await query(
      `UPDATE candidates SET training_progress_json = $1, training_score = $2, stage = $3 WHERE id = $4 RETURNING *`,
      [JSON.stringify(safeProgress), score, stage, Number(req.params.id)]
    );
    if (!rows.length) return res.status(404).json({ error: 'Candidate not found' });
    res.json({ ok: true, candidate: rows[0] });
  } catch {
    res.status(500).json({ error: 'Training update failed' });
  }
});

app.post('/api/candidates/:id/onboard', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const candRes = await client.query('SELECT * FROM candidates WHERE id = $1 FOR UPDATE', [Number(req.params.id)]);
    if (!candRes.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Candidate not found' });
    }
    const cand = candRes.rows[0];
    await client.query(`UPDATE candidates SET stage = 'ONBOARDED' WHERE id = $1`, [cand.id]);

    const existingStaff = await client.query('SELECT * FROM staff WHERE onboarded_from_candidate_id = $1', [cand.id]);
    let staffRow = existingStaff.rows[0];
    if (!staffRow) {
      const code = `EMP-${200 + cand.id}`;
      const staffInsert = await client.query(
        `INSERT INTO staff (employee_code, name, role, department, email, phone, avatar_url, status, onboarded_from_candidate_id)
         VALUES ($1,$2,$3,'Operations',$4,$5,'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80','Active',$6)
         RETURNING *`,
        [code, cand.name, cand.role_applied, cand.email, cand.phone, cand.id]
      );
      staffRow = staffInsert.rows[0];
    }

    await client.query('COMMIT');
    res.json({ ok: true, staff: staffRow });
  } catch {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Onboarding failed' });
  } finally {
    client.release();
  }
});

// Admin Overview
app.get('/api/admin/overview', async (_req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const [prodAgg, orderAgg, cityAgg, reviewAgg, waAgg, staffAgg, attAgg, mktAgg, candAgg] = await Promise.all([
      query<{ total_products: number; total_stock: number; low_stock: number; avg_rating: number }>(
        'SELECT COUNT(*)::int AS total_products, COALESCE(SUM(stock),0)::int AS total_stock, COUNT(*) FILTER (WHERE stock < 10)::int AS low_stock, ROUND(COALESCE(AVG(rating), 4.85)::numeric, 2)::float AS avg_rating FROM products'
      ),
      query<{ total_orders: number; revenue_pkr: number }>(
        'SELECT COUNT(*)::int AS total_orders, COALESCE(SUM(total_pkr),0)::int AS revenue_pkr FROM orders'
      ),
      query<{ city: string; revenue_pkr: number; orders_count: number }>(
        'SELECT city, COALESCE(SUM(total_pkr),0)::int AS revenue_pkr, COUNT(*)::int AS orders_count FROM orders GROUP BY city ORDER BY revenue_pkr DESC LIMIT 5'
      ),
      query<{ total_reviews: number; avg_review_rating: number }>(
        'SELECT COUNT(*)::int AS total_reviews, ROUND(COALESCE(AVG(rating), 4.9)::numeric, 2)::float AS avg_review_rating FROM reviews'
      ),
      query<{ pending_wa: number }>(
        `SELECT COUNT(*)::int AS pending_wa FROM whatsapp_messages WHERE status = 'pending_approval'`
      ),
      query<{ total_staff: number }>('SELECT COUNT(*)::int AS total_staff FROM staff'),
      query<{ present_today: number; on_leave_today: number }>(
        `SELECT COUNT(*) FILTER (WHERE status = 'Present')::int AS present_today,
                COUNT(*) FILTER (WHERE status = 'On Leave')::int AS on_leave_today
         FROM attendance WHERE date_str = $1`,
        [today]
      ),
      query<{ pending_campaigns: number; published_campaigns: number }>(
        `SELECT COUNT(*) FILTER (WHERE status = 'pending_approval')::int AS pending_campaigns,
                COUNT(*) FILTER (WHERE status = 'published')::int AS published_campaigns
         FROM marketing_campaigns`
      ),
      query<{ pending_hiring: number; in_training: number; ready_onboard: number; onboarded: number }>(
        `SELECT COUNT(*) FILTER (WHERE stage = 'HIRING_REVIEW')::int AS pending_hiring,
                COUNT(*) FILTER (WHERE stage = 'TRAINING')::int AS in_training,
                COUNT(*) FILTER (WHERE stage = 'TRAINING_COMPLETE')::int AS ready_onboard,
                COUNT(*) FILTER (WHERE stage = 'ONBOARDED')::int AS onboarded
         FROM candidates`
      ),
    ]);

    const revenuePkr = orderAgg.rows[0]?.revenue_pkr || 0;
    const totalOrders = orderAgg.rows[0]?.total_orders || 0;
    const profitPkr = Math.round(revenuePkr * 0.28);

    res.json({
      products: prodAgg.rows[0],
      orders: {
        total_orders: totalOrders,
        revenue_pkr: revenuePkr,
        profit_pkr: profitPkr,
        margin_pct: 28,
        avg_order_value_pkr: totalOrders > 0 ? Math.round(revenuePkr / totalOrders) : 0,
        revenue_by_city: cityAgg.rows,
      },
      reviews: reviewAgg.rows[0],
      whatsapp: waAgg.rows[0],
      staff: {
        total_staff: staffAgg.rows[0]?.total_staff || 0,
        present_today: attAgg.rows[0]?.present_today || 0,
        on_leave_today: attAgg.rows[0]?.on_leave_today || 0,
      },
      marketing: mktAgg.rows[0],
      candidates: candAgg.rows[0],
      greenApi: getGreenApiStatus(),
      storage: getStorageInfo(),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Overview error' });
  }
});

app.post('/api/sync/asaan-karobar', async (_req, res) => {
  try {
    const synced = await syncAsaanKarobarData();
    res.json({ ok: true, synced });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Sync failed' });
  }
});

async function bootstrap() {
  await ensureSchema();
  await seedDatabaseIfEmpty();
  startGreenApiPolling();
  app.listen(PORT, () => {
    console.log(`NEON KarobarOS Backend running on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start backend:', err);
  process.exit(1);
});
