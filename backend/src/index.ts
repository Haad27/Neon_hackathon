import express from 'express';
import cors from 'cors';
import multer from 'multer';
import ExcelJS from 'exceljs';
import { pool, query } from './db/pool';
import { ensureSchema } from './db/schema';
import { seedDatabaseIfEmpty } from './db/seed';
import { getUploadRoot, saveUploadedFile } from './services/storage';
import {
  analyzeWhatsAppInput,
  generateMarketingCampaignCopy,
  scoreCandidateCV,
} from './services/gemini';
import {
  getGreenApiStatus,
  refreshGreenApiState,
  sendWhatsAppMessage,
  startGreenApiPolling,
} from './services/greenApi';

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(getUploadRoot()));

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
    res.json({
      ok: true,
      database: 'neon-postgres',
      storage: process.env.STORAGE_MODE || 'local',
      greenApi: getGreenApiStatus(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'DB error' });
  }
});

// Products & Reviews
app.get('/api/products', async (req, res) => {
  try {
    const search = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const { rows } = await query('SELECT * FROM products ORDER BY featured DESC, rating DESC, id ASC');
    const filtered = rows.filter((p: Record<string, unknown>) => {
      const matchesCat = !category || category === 'All' || p.category === category;
      const matchesSearch =
        !search ||
        String(p.name).toLowerCase().includes(search) ||
        String(p.category).toLowerCase().includes(search) ||
        String(p.tagline).toLowerCase().includes(search);
      return matchesCat && matchesSearch;
    });
    res.json({ products: filtered });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load products' });
  }
});

app.get('/api/products/:id/reviews', async (req, res) => {
  try {
    const { rows } = await query(
      'SELECT * FROM reviews WHERE product_id = $1 ORDER BY created_at DESC',
      [Number(req.params.id)]
    );
    res.json({ reviews: rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load reviews' });
  }
});

app.post('/api/products/:id/reviews', async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const { customerName, rating, comment, source } = req.body;
    const safeRating = Math.min(5, Math.max(1, Number(rating) || 5));
    await query(
      `INSERT INTO reviews (product_id, customer_name, rating, comment, source) VALUES ($1,$2,$3,$4,$5)`,
      [productId, customerName || 'Customer (Demo)', safeRating, comment || 'Great tech!', source || 'Storefront']
    );
    await query(
      `UPDATE products SET review_count = review_count + 1,
       rating = ROUND(((rating * review_count + $1) / (review_count + 1))::numeric, 2)
       WHERE id = $2`,
      [safeRating, productId]
    );
    res.json({ ok: true });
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

app.post('/api/orders', async (req, res) => {
  const client = await pool.connect();
  try {
    const { customerName, customerPhone, city, address, items, source } = req.body as {
      customerName: string;
      customerPhone: string;
      city: string;
      address: string;
      items: Array<{ productId: number; qty: number }>;
      source?: string;
    };

    if (!items || !items.length) {
      return res.status(400).json({ error: 'Cart items required' });
    }

    await client.query('BEGIN');

    let subtotal = 0;
    const resolvedItems: Array<{ productId: number; name: string; qty: number; price_pkr: number }> = [];

    for (const item of items) {
      const prodRes = await client.query('SELECT id, name, price_pkr, stock FROM products WHERE id = $1 FOR UPDATE', [
        item.productId,
      ]);
      if (prodRes.rows.length === 0) {
        throw new Error(`Product ${item.productId} not found`);
      }
      const prod = prodRes.rows[0];
      const qty = Math.max(1, Number(item.qty) || 1);
      if (prod.stock < qty) {
        throw new Error(`Insufficient stock for ${prod.name}`);
      }
      await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [qty, prod.id]);
      subtotal += prod.price_pkr * qty;
      resolvedItems.push({ productId: prod.id, name: prod.name, qty, price_pkr: prod.price_pkr });
    }

    const destCity = city || 'Lahore';
    const deliveryFee = calculateDeliveryFee(destCity, resolvedItems.length * 1.1);
    const total = subtotal + deliveryFee;
    const orderNumber = `NEON-${Math.floor(1000 + Math.random() * 9000)}`;
    const trackingId = `TCS-${Math.floor(1000000 + Math.random() * 8999999)}`;

    const orderInsert = await client.query(
      `INSERT INTO orders (order_number, customer_name, customer_phone, city, address, items_json, subtotal_pkr, delivery_fee_pkr, total_pkr, status, source, tcs_tracking_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Booked',$10,$11) RETURNING *`,
      [
        orderNumber,
        customerName || 'Walk-in Demo Buyer',
        customerPhone || '+92-300-0000000',
        destCity,
        address || 'Main Boulevard, Demo Address',
        JSON.stringify(resolvedItems),
        subtotal,
        deliveryFee,
        total,
        source || 'Website',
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
      [trackingId, order.id, customerName || 'Demo Buyer', destCity, 1.2, deliveryFee, JSON.stringify(timeline)]
    );

    await client.query('COMMIT');
    res.json({ ok: true, order, shipment: tcsInsert.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: err instanceof Error ? err.message : 'Order failed' });
  } finally {
    client.release();
  }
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
    res.json({ shipment: updated.rows[0] });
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
    const { rows } = await query('SELECT * FROM whatsapp_messages ORDER BY created_at DESC LIMIT 50');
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
       VALUES ('demo-group',$1,'inbound',$2,$3,$4,$5,$6,'pending_approval') RETURNING *`,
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
         VALUES ($1,'+92-300-9990001','applicant@demo.pk','WhatsApp Applicant',$2,$3,$4,$5,$6,'HIRING_REVIEW')`,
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

    res.json({ ok: true, message: inserted.rows[0], analysis });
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
    res.json({ campaigns: rows });
  } catch {
    res.status(500).json({ error: 'Failed to load campaigns' });
  }
});

app.post('/api/marketing/generate', async (_req, res) => {
  try {
    const { rows: top3 } = await query<{
      name: string;
      rating: number;
      price_pkr: number;
      tagline: string;
      image_url: string;
    }>('SELECT name, rating, price_pkr, tagline, image_url FROM products WHERE stock > 0 ORDER BY rating DESC, review_count DESC LIMIT 3');

    const copy = await generateMarketingCampaignCopy(top3);
    const inserted = await query(
      `INSERT INTO marketing_campaigns (title, platform, top_products_json, caption, hashtags, status, scheduled_for)
       VALUES ($1,'Instagram & Facebook',$2,$3,$4,'pending_approval','3-Day Auto Cycle') RETURNING *`,
      [copy.title, JSON.stringify(top3), copy.caption, copy.hashtags]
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

app.get('/api/attendance', async (_req, res) => {
  try {
    const { rows } = await query('SELECT * FROM attendance ORDER BY check_in_time DESC LIMIT 100');
    res.json({ attendance: rows });
  } catch {
    res.status(500).json({ error: 'Failed to fetch attendance' });
  }
});

app.post('/api/attendance/checkin', async (req, res) => {
  try {
    const { staffId, confidenceScore } = req.body as { staffId?: number; confidenceScore?: number };
    let targetStaff: { id: number; name: string } | undefined;

    if (staffId) {
      const found = await query<{ id: number; name: string }>('SELECT id, name FROM staff WHERE id = $1', [staffId]);
      targetStaff = found.rows[0];
    } else {
      const randomStaff = await query<{ id: number; name: string }>('SELECT id, name FROM staff ORDER BY RANDOM() LIMIT 1');
      targetStaff = randomStaff.rows[0];
    }

    if (!targetStaff) return res.status(404).json({ error: 'No staff found' });

    const today = new Date().toISOString().slice(0, 10);
    const score = confidenceScore || Number((97.2 + Math.random() * 2.5).toFixed(2));
    const inserted = await query(
      `INSERT INTO attendance (staff_id, staff_name, method, confidence_score, status, date_str)
       VALUES ($1,$2,'Face Recognition (Demo)',$3,'Present',$4) RETURNING *`,
      [targetStaff.id, targetStaff.name, score, today]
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

// Candidates (Hiring -> Training -> Onboarding)
app.get('/api/candidates', async (_req, res) => {
  try {
    const { rows } = await query('SELECT * FROM candidates ORDER BY ai_score DESC, created_at DESC');
    res.json({ candidates: rows });
  } catch {
    res.status(500).json({ error: 'Failed to fetch candidates' });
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
    let extractedText = cvText || '';

    if (req.file) {
      const stored = await saveUploadedFile(req.file.buffer, req.file.originalname, 'cvs');
      cvUrl = stored.url;
      if (!extractedText) {
        extractedText = req.file.buffer.toString('utf8').replace(/[^\x20-\x7E\n]/g, ' ').slice(0, 3000);
      }
    }

    const evaluation = await scoreCandidateCV({
      name: name || 'Applicant (Demo)',
      roleApplied: roleApplied || 'Operations Associate',
      cvText: extractedText || 'General e-commerce and customer operations experience.',
    });

    const inserted = await query(
      `INSERT INTO candidates (name, phone, email, role_applied, cv_url, cv_text, ai_score, ai_summary, ai_strengths_json, ai_gaps_json, stage)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'HIRING_REVIEW') RETURNING *`,
      [
        name || 'Applicant (Demo)',
        phone || '+92-300-0009999',
        email || 'candidate@demo.pk',
        roleApplied || 'Operations Associate',
        cvUrl,
        extractedText,
        evaluation.score,
        evaluation.summary,
        JSON.stringify(evaluation.strengths),
        JSON.stringify(evaluation.gaps),
      ]
    );
    res.json({ ok: true, candidate: inserted.rows[0], modelUsed: evaluation.modelUsed });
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
    const [prodAgg, orderAgg, waAgg, staffAgg, candAgg] = await Promise.all([
      query<{ total_products: number; total_stock: number; low_stock: number }>(
        'SELECT COUNT(*)::int AS total_products, COALESCE(SUM(stock),0)::int AS total_stock, COUNT(*) FILTER (WHERE stock < 10)::int AS low_stock FROM products'
      ),
      query<{ total_orders: number; revenue_pkr: number }>(
        'SELECT COUNT(*)::int AS total_orders, COALESCE(SUM(total_pkr),0)::int AS revenue_pkr FROM orders'
      ),
      query<{ pending_wa: number }>(
        `SELECT COUNT(*)::int AS pending_wa FROM whatsapp_messages WHERE status = 'pending_approval'`
      ),
      query<{ total_staff: number }>('SELECT COUNT(*)::int AS total_staff FROM staff'),
      query<{ pending_hiring: number; ready_onboard: number }>(
        `SELECT COUNT(*) FILTER (WHERE stage = 'HIRING_REVIEW')::int AS pending_hiring,
                COUNT(*) FILTER (WHERE stage = 'TRAINING_COMPLETE')::int AS ready_onboard
         FROM candidates`
      ),
    ]);

    res.json({
      products: prodAgg.rows[0],
      orders: orderAgg.rows[0],
      whatsapp: waAgg.rows[0],
      staff: staffAgg.rows[0],
      candidates: candAgg.rows[0],
      greenApi: getGreenApiStatus(),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Overview error' });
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
