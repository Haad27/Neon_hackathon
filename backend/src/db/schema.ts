import { pool } from './pool';

export async function ensureSchema(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL,
      price_pkr INTEGER NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      rating NUMERIC(3,2) NOT NULL DEFAULT 4.80,
      review_count INTEGER NOT NULL DEFAULT 0,
      image_url TEXT NOT NULL,
      specs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      featured BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      customer_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'Storefront',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      order_number TEXT UNIQUE NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      city TEXT NOT NULL,
      address TEXT NOT NULL,
      items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      subtotal_pkr INTEGER NOT NULL,
      delivery_fee_pkr INTEGER NOT NULL,
      total_pkr INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'Booked',
      source TEXT NOT NULL DEFAULT 'Website',
      tcs_tracking_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS tcs_shipments (
      id SERIAL PRIMARY KEY,
      tracking_id TEXT UNIQUE NOT NULL,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      recipient_name TEXT NOT NULL,
      destination_city TEXT NOT NULL,
      weight_kg NUMERIC(5,2) NOT NULL DEFAULT 1.20,
      delivery_fee_pkr INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'Booked',
      timeline_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      estimated_delivery TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS whatsapp_messages (
      id SERIAL PRIMARY KEY,
      chat_id TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      direction TEXT NOT NULL DEFAULT 'inbound',
      message_type TEXT NOT NULL DEFAULT 'text',
      raw_text TEXT NOT NULL,
      transcript TEXT,
      media_url TEXT,
      detected_intent TEXT NOT NULL DEFAULT 'SUPPORT',
      ai_draft_reply TEXT,
      status TEXT NOT NULL DEFAULT 'pending_approval',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS marketing_campaigns (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      platform TEXT NOT NULL DEFAULT 'Instagram & Facebook',
      top_products_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      caption TEXT NOT NULL,
      hashtags TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_approval',
      scheduled_for TEXT NOT NULL,
      published_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS staff (
      id SERIAL PRIMARY KEY,
      employee_code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      department TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      avatar_url TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Active',
      onboarded_from_candidate_id INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id SERIAL PRIMARY KEY,
      staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
      staff_name TEXT NOT NULL,
      check_in_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      method TEXT NOT NULL DEFAULT 'Face Recognition',
      confidence_score NUMERIC(5,2) NOT NULL DEFAULT 98.40,
      status TEXT NOT NULL DEFAULT 'Present',
      date_str TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS candidates (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      role_applied TEXT NOT NULL,
      cv_url TEXT,
      cv_text TEXT NOT NULL,
      ai_score INTEGER NOT NULL DEFAULT 75,
      ai_summary TEXT NOT NULL,
      ai_strengths_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      ai_gaps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      stage TEXT NOT NULL DEFAULT 'HIRING_REVIEW',
      training_progress_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      training_score INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS whatsapp_processed_messages (
      dedupe_key TEXT PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}
