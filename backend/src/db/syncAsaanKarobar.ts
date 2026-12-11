import fs from 'node:fs';
import path from 'node:path';
import { pool } from './pool';
import { resolveLocalProductImageUrl } from '../services/localAssets';

export const USD_TO_PKR = 278;

interface ExternalProduct {
  id: string;
  slug: string;
  name: string;
  title?: string;
  description?: string;
  price: number;
  stock: number;
  category: string;
  rating?: number;
  reviewCount?: number;
  images?: string[];
  s3Key?: string;
  accent?: string;
  featured?: boolean;
}

interface ExternalReview {
  id: string;
  productId: string;
  customerName: string;
  rating: number;
  title?: string;
  body: string;
  createdAt?: string;
  verified?: boolean;
}

interface ExternalOrderItem {
  productId: string;
  name: string;
  image?: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

interface ExternalOrder {
  id: string;
  customer: {
    name: string;
    email?: string;
    phone: string;
    address: string;
  };
  items: ExternalOrderItem[];
  total: number;
  currency?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  orderStatus: string;
  courier?: string;
  trackingId?: string | null;
  shipmentStatus?: string;
  channel?: string;
  createdAt?: string;
}

interface ExternalTimelineEvent {
  eventId?: string;
  status: string;
  timestamp: string;
  note?: string;
}

interface ExternalShipment {
  trackingId: string;
  orderId: string;
  customer: {
    name: string;
    phone: string;
    email?: string;
    address: string;
  };
  items: Array<{
    productId?: string;
    name: string;
    quantity: number;
    unitPrice?: number;
    lineTotal?: number;
  }>;
  totalAmount?: number;
  status: string;
  createdAt?: string;
  timeline?: ExternalTimelineEvent[];
}

export interface SyncCounts {
  products: number;
  reviews: number;
  orders: number;
  shipments: number;
}

const KNOWN_CITIES = [
  'Islamabad',
  'Lahore',
  'Karachi',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Topi',
  'Swabi',
  'Sialkot',
  'Gujranwala',
  'Hyderabad',
];

function extractCity(address: string | undefined): string {
  if (!address || typeof address !== 'string') return 'Islamabad';
  const lower = address.toLowerCase();
  for (const city of KNOWN_CITIES) {
    if (lower.includes(city.toLowerCase())) {
      return city;
    }
  }
  if (lower.includes('giki')) return 'Topi (GIKI)';
  const parts = address
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length > 0) {
    return parts[parts.length - 1].slice(0, 60);
  }
  return 'Islamabad';
}

function toPkr(amount: number): number {
  return Math.round(Number(amount) || 0);
}

function readJsonFile<T>(filePath: string): T {
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as T;
}

export async function syncAsaanKarobarData(): Promise<SyncCounts> {
  const ecommerceDataDir = path.resolve(
    __dirname,
    '../../../external/asaan-karobar/e-commerce/server/data'
  );
  const tcsDataDir = path.resolve(
    __dirname,
    '../../../external/asaan-karobar/tcs/server/data'
  );

  const products = readJsonFile<ExternalProduct[]>(
    path.join(ecommerceDataDir, 'products.json')
  );
  const reviews = readJsonFile<ExternalReview[]>(
    path.join(ecommerceDataDir, 'reviews.json')
  );
  const orders = readJsonFile<ExternalOrder[]>(
    path.join(ecommerceDataDir, 'orders.json')
  );
  const shipments = readJsonFile<ExternalShipment[]>(
    path.join(tcsDataDir, 'shipments.json')
  );

  const externalProductIdToPgId = new Map<string, number>();

  // 1. Upsert products
  for (const p of products) {
    const tagline = p.title || p.name;
    const description = p.description || p.title || p.name;
    const pricePkr = toPkr(p.price);
    const imageUrl = resolveLocalProductImageUrl(p.images?.[0] || p.s3Key || '', p.slug, p.name);
    const specs = [p.title, p.category, p.accent ? `Collection: ${p.accent}` : null].filter(
      (s): s is string => Boolean(s)
    );

    const res = await pool.query<{ id: number }>(
      `INSERT INTO products (slug, name, category, tagline, description, price_pkr, stock, rating, review_count, image_url, specs_json, featured)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         category = EXCLUDED.category,
         tagline = EXCLUDED.tagline,
         description = EXCLUDED.description,
         price_pkr = EXCLUDED.price_pkr,
         stock = EXCLUDED.stock,
         rating = EXCLUDED.rating,
         review_count = EXCLUDED.review_count,
         image_url = EXCLUDED.image_url,
         specs_json = EXCLUDED.specs_json,
         featured = EXCLUDED.featured
       RETURNING id`,
      [
        p.slug,
        p.name,
        p.category,
        tagline,
        description,
        pricePkr,
        p.stock ?? 0,
        p.rating ?? 4.8,
        p.reviewCount ?? 0,
        imageUrl,
        JSON.stringify(specs),
        Boolean(p.featured),
      ]
    );
    externalProductIdToPgId.set(p.id, res.rows[0].id);
  }

  // 2. Sync reviews (idempotent check on product_id + customer_name + comment)
  const existingReviewsRes = await pool.query<{
    product_id: number;
    customer_name: string;
    comment: string;
  }>('SELECT product_id, customer_name, comment FROM reviews');
  const existingReviewKeys = new Set(
    existingReviewsRes.rows.map((r) => `${r.product_id}::${r.customer_name}::${r.comment}`)
  );

  let insertedReviews = 0;
  for (const r of reviews) {
    const pgProductId = externalProductIdToPgId.get(r.productId);
    if (!pgProductId) continue;
    const comment = r.title ? `${r.title} — ${r.body}` : r.body;
    const key = `${pgProductId}::${r.customerName}::${comment}`;
    if (existingReviewKeys.has(key)) continue;

    await pool.query(
      `INSERT INTO reviews (product_id, customer_name, rating, comment, source, created_at)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        pgProductId,
        r.customerName,
        Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5))),
        comment,
        r.verified ? 'Verified Storefront' : 'Storefront',
        r.createdAt || new Date().toISOString(),
      ]
    );
    existingReviewKeys.add(key);
    insertedReviews++;
  }

  // 3. Upsert orders
  const orderNumberToPgId = new Map<string, number>();
  for (const o of orders) {
    const city = extractCity(o.customer?.address);
    const subtotalPkr = toPkr(o.total);
    const deliveryFeePkr = 0;
    const totalPkr = subtotalPkr + deliveryFeePkr;
    const source = o.channel === 'whatsapp-assistant' ? 'WhatsApp' : 'Website';
    const items = (o.items || []).map((item) => ({
      productId: externalProductIdToPgId.get(item.productId) ?? item.productId,
      name: item.name,
      qty: item.quantity,
      price_pkr: toPkr(item.unitPrice),
    }));

    const res = await pool.query<{ id: number }>(
      `INSERT INTO orders (order_number, customer_name, customer_phone, city, address, items_json, subtotal_pkr, delivery_fee_pkr, total_pkr, status, source, tcs_tracking_id, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT (order_number) DO UPDATE SET
         customer_name = EXCLUDED.customer_name,
         customer_phone = EXCLUDED.customer_phone,
         city = EXCLUDED.city,
         address = EXCLUDED.address,
         items_json = EXCLUDED.items_json,
         subtotal_pkr = EXCLUDED.subtotal_pkr,
         delivery_fee_pkr = EXCLUDED.delivery_fee_pkr,
         total_pkr = EXCLUDED.total_pkr,
         status = EXCLUDED.status,
         source = EXCLUDED.source,
         tcs_tracking_id = EXCLUDED.tcs_tracking_id
       RETURNING id`,
      [
        o.id,
        o.customer?.name || 'Customer',
        o.customer?.phone || '',
        city,
        o.customer?.address || city,
        JSON.stringify(items),
        subtotalPkr,
        deliveryFeePkr,
        totalPkr,
        o.orderStatus || 'Pending',
        source,
        o.trackingId || null,
        o.createdAt || new Date().toISOString(),
      ]
    );
    orderNumberToPgId.set(o.id, res.rows[0].id);
  }

  // 4. Upsert TCS shipments
  for (const s of shipments) {
    const city = extractCity(s.customer?.address);
    let pgOrderId: number | null = orderNumberToPgId.get(s.orderId) ?? null;
    if (!pgOrderId && s.orderId) {
      const existingOrder = await pool.query<{ id: number }>(
        'SELECT id FROM orders WHERE order_number = $1 LIMIT 1',
        [s.orderId]
      );
      pgOrderId = existingOrder.rows[0]?.id ?? null;
    }

    const totalQty = (s.items || []).reduce((acc, item) => acc + (Number(item.quantity) || 1), 0);
    const weightKg = Number(Math.max(0.5, totalQty * 0.45).toFixed(2));
    const timeline = (s.timeline || []).map((t) => ({
      step: t.status,
      completed: true,
      note: t.note || '',
      timestamp: t.timestamp,
      eventId: t.eventId,
    }));

    await pool.query(
      `INSERT INTO tcs_shipments (tracking_id, order_id, recipient_name, destination_city, weight_kg, delivery_fee_pkr, status, timeline_json, estimated_delivery, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (tracking_id) DO UPDATE SET
         order_id = EXCLUDED.order_id,
         recipient_name = EXCLUDED.recipient_name,
         destination_city = EXCLUDED.destination_city,
         weight_kg = EXCLUDED.weight_kg,
         status = EXCLUDED.status,
         timeline_json = EXCLUDED.timeline_json,
         estimated_delivery = EXCLUDED.estimated_delivery`,
      [
        s.trackingId,
        pgOrderId,
        s.customer?.name || 'Recipient',
        city,
        weightKg,
        0,
        s.status || 'Pending',
        JSON.stringify(timeline),
        s.status === 'Delivered' ? 'Delivered' : 'Next Business Day',
        s.createdAt || new Date().toISOString(),
      ]
    );
  }

  return {
    products: products.length,
    reviews: insertedReviews,
    orders: orders.length,
    shipments: shipments.length,
  };
}
