import { pool } from './pool';

export async function seedDatabaseIfEmpty(): Promise<void> {
  const { rows: countRows } = await pool.query('SELECT COUNT(*)::int AS count FROM products');
  if ((countRows[0]?.count ?? 0) > 0) {
    return;
  }

  console.log('Seeding NEON KarobarOS database with Meta-style tech demo data...');

  const products = [
    {
      slug: 'neon-quest-4-pro',
      name: 'NEON Quest 4 Pro VR',
      category: 'Spatial & VR',
      tagline: '4K+ Micro-OLED mixed reality with neural hand tracking.',
      description:
        'Flagship standalone mixed-reality headset powered by Snapdragon XR3+ Gen 2, pancake lenses, full-color passthrough, and precision eye-tracking.',
      price_pkr: 184999,
      stock: 18,
      rating: 4.95,
      review_count: 142,
      image_url: 'https://images.unsplash.com/photo-1622979135225-d2ba269cf1ac?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['Dual 4K Micro-OLED', '120Hz Refresh', '512GB NVMe', 'Spatial Audio'],
      featured: true,
    },
    {
      slug: 'ray-ban-neon-ai-glasses',
      name: 'Ray-Ban NEON AI Glasses',
      category: 'AI Wearables',
      tagline: 'Live multimodal Gemini Vision & open-ear audio.',
      description:
        'Iconic Wayfarer silhouette equipped with a 12MP ultra-wide camera, 5-mic beamforming array, and instant Urdu/English voice AI translation.',
      price_pkr: 98500,
      stock: 27,
      rating: 4.92,
      review_count: 215,
      image_url: 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['12MP Ultra-Wide Cam', '36hr Charging Case', 'Live AI Voice', 'IPX4'],
      featured: true,
    },
    {
      slug: 'macbook-pro-16-m4-max',
      name: 'MacBook Pro 16" M4 Max',
      category: 'Laptops',
      tagline: '16-core CPU, 40-core GPU, Liquid Retina XDR.',
      description:
        'Studio-grade portable workstation built for 3D spatial rendering, local LLM inference, and 24-hour battery endurance.',
      price_pkr: 849000,
      stock: 9,
      rating: 4.91,
      review_count: 98,
      image_url: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['M4 Max 40-Core GPU', '48GB Unified RAM', '1TB SSD', 'Space Black'],
      featured: true,
    },
    {
      slug: 'apple-vision-pro-2',
      name: 'Apple Vision Pro Spatial',
      category: 'Spatial & VR',
      tagline: 'Infinite spatial canvas for work and cinema.',
      description:
        'Dual-chip M2 + R1 spatial computer blending digital apps seamlessly into your physical workspace with zero-lag passthrough.',
      price_pkr: 965000,
      stock: 5,
      rating: 4.86,
      review_count: 44,
      image_url: 'https://images.unsplash.com/photo-1617802690992-15d93263d3a9?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['23M Pixel Micro-OLED', 'M2 + R1 Dual Chip', '256GB Storage', 'Spatial Audio'],
      featured: false,
    },
    {
      slug: 'iphone-16-pro-max-titanium',
      name: 'iPhone 16 Pro Max Titanium',
      category: 'Smartphones',
      tagline: 'A18 Pro silicon, 4K 120fps Dolby Vision, Camera Control.',
      description:
        'Grade 5 aerospace titanium smartphone with 6.9-inch Super Retina XDR display, 5x tetraprism telephoto, and all-day battery.',
      price_pkr: 445000,
      stock: 22,
      rating: 4.89,
      review_count: 310,
      image_url: 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['A18 Pro Chip', '256GB NVMe', '6.9" OLED 120Hz', 'Desert Titanium'],
      featured: false,
    },
    {
      slug: 'galaxy-s25-ultra-ai',
      name: 'Galaxy S25 Ultra AI',
      category: 'Smartphones',
      tagline: '200MP Quad Telephoto with integrated S-Pen & Galaxy AI.',
      description:
        'Titanium frame Android flagship engineered with Snapdragon 8 Elite, real-time Urdu/English call translation, and Gorilla Armor 2.',
      price_pkr: 398000,
      stock: 16,
      rating: 4.84,
      review_count: 176,
      image_url: 'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['Snapdragon 8 Elite', '200MP Main Sensor', '12GB RAM / 512GB', 'S-Pen Included'],
      featured: false,
    },
    {
      slug: 'neon-smart-ring-gen3',
      name: 'NEON Neural Ring Gen 3',
      category: 'AI Wearables',
      tagline: 'Titanium biometric ring with sleep, HRV & gesture control.',
      description:
        'Featherweight 2.8g PVD titanium wearable that tracks recovery, blood oxygen, and controls NEON spatial glasses with micro-pinch gestures.',
      price_pkr: 64500,
      stock: 34,
      rating: 4.78,
      review_count: 89,
      image_url: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['7-Day Battery', 'Grade-5 Titanium', '100m Water Resistant', 'Gesture Control'],
      featured: false,
    },
    {
      slug: 'ipad-pro-13-m4-oled',
      name: 'iPad Pro 13" Tandem OLED',
      category: 'Tablets',
      tagline: 'Ultra-thin 5.1mm aluminum powerhouse with M4 Neural Engine.',
      description:
        'Ultra Retina XDR Tandem OLED canvas crafted for architects, designers, and mobile operators.',
      price_pkr: 369000,
      stock: 14,
      rating: 4.88,
      review_count: 112,
      image_url: 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['Apple M4 10-Core', 'Tandem OLED 120Hz', '512GB Storage', 'Apple Pencil Pro Ready'],
      featured: false,
    },
    {
      slug: 'sony-wh1000xm6-studio',
      name: 'Sony WH-1000XM6 ANC',
      category: 'Audio',
      tagline: 'Next-gen QN3 noise cancellation with 40-hour spatial audio.',
      description:
        'Studio-tuned wireless headphones with 8-mic adaptive ANC, multipoint Bluetooth 5.4, and ultra-soft memory leather.',
      price_pkr: 112000,
      stock: 25,
      rating: 4.85,
      review_count: 164,
      image_url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['QN3 Dual ANC Processor', '40hr Battery', 'LDAC Hi-Res', 'USB-C Lossless'],
      featured: false,
    },
    {
      slug: 'mac-mini-m4-pro-cube',
      name: 'Mac Mini M4 Pro Studio',
      category: 'Desktops',
      tagline: '5x5 inch AI compute node with Thunderbolt 5.',
      description:
        'Compact desktop workstation capable of running multi-agent servers, local Gemini/Gemma models, and triple 6K displays.',
      price_pkr: 419000,
      stock: 11,
      rating: 4.90,
      review_count: 73,
      image_url: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['M4 Pro 14-Core', '24GB Unified Memory', '512GB SSD', '3x Thunderbolt 5'],
      featured: false,
    },
    {
      slug: 'neon-home-hub-display',
      name: 'NEON Smart Hub Display 10"',
      category: 'Smart Home',
      tagline: 'Ambient Matter controller with Gemini Voice Assistant.',
      description:
        'Minimalist matte-glass smart home & shop counter display for controlling smart locks, cameras, and live order chimes.',
      price_pkr: 54999,
      stock: 31,
      rating: 4.76,
      review_count: 64,
      image_url: 'https://images.unsplash.com/photo-1558089687-f282ffcbc126?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['10.1" Anti-Glare', 'Thread + Matter Hub', '1080p CenterStage Cam', 'Urdu Voice'],
      featured: false,
    },
    {
      slug: 'airpods-max-usbc-midnight',
      name: 'AirPods Max USB-C Midnight',
      category: 'Audio',
      tagline: 'Anodized aluminum over-ear spatial acoustic flagship.',
      description:
        'Custom dynamic driver delivering zero-distortion studio playback with seamless Apple ecosystem handoff.',
      price_pkr: 168000,
      stock: 13,
      rating: 4.81,
      review_count: 137,
      image_url: 'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['H1 Dual Audio Chips', 'USB-C Lossless', '20hr Spatial ANC', 'Midnight Anodized'],
      featured: false,
    },
    {
      slug: 'dji-osmo-pocket-3-creator',
      name: 'DJI Osmo Pocket 3 Creator',
      category: 'Creator Gear',
      tagline: '1-inch CMOS 4K/120fps gimbal camera for SMB reels.',
      description:
        'Pocket-sized 3-axis stabilized vlogging rig ideal for e-commerce product demos, unboxing videos, and TikTok/Instagram reels.',
      price_pkr: 179000,
      stock: 15,
      rating: 4.87,
      review_count: 91,
      image_url: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['1" CMOS Sensor', '2" Rotatable OLED', '4K 120fps', 'DJI Mic 2 Included'],
      featured: false,
    },
    {
      slug: 'neon-magdock-3in1-gan',
      name: 'NEON MagDock 140W GaN',
      category: 'Accessories',
      tagline: 'Anodized Qi2 magnetic dock + 140W GaN desk hub.',
      description:
        'CNC-machined space-grey aluminum charging station powering your laptop, smartphone, and wearable simultaneously.',
      price_pkr: 24500,
      stock: 46,
      rating: 4.74,
      review_count: 158,
      image_url: 'https://images.unsplash.com/photo-1586953208448-b95a79798f07?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['140W GaN PD 3.1', 'Qi2 15W Magnetic', 'CNC Aluminum', 'Braided 2m Cable'],
      featured: false,
    },
  ];

  const insertedProductIds: number[] = [];
  for (const p of products) {
    const res = await pool.query(
      `INSERT INTO products (slug, name, category, tagline, description, price_pkr, stock, rating, review_count, image_url, specs_json, featured)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [
        p.slug,
        p.name,
        p.category,
        p.tagline,
        p.description,
        p.price_pkr,
        p.stock,
        p.rating,
        p.review_count,
        p.image_url,
        JSON.stringify(p.specs_json),
        p.featured,
      ]
    );
    insertedProductIds.push(res.rows[0].id);
  }

  // Reviews
  const reviews = [
    [insertedProductIds[0], 'Bilal Mansoor (Demo)', 5, 'Passthrough clarity on Quest 4 Pro is unreal. Delivered to Islamabad in 24 hours via TCS!', 'WhatsApp'],
    [insertedProductIds[0], 'Sara Khan (Demo)', 5, 'Used it for architectural 3D walkthroughs — zero motion blur.', 'Storefront'],
    [insertedProductIds[1], 'Hamza Tariq (Demo)', 5, 'Ray-Ban NEON glasses translated my supplier Urdu voice query instantly.', 'WhatsApp'],
    [insertedProductIds[1], 'Zainab Farooq (Demo)', 5, 'Super lightweight and the camera quality for reels is crisp.', 'Storefront'],
    [insertedProductIds[2], 'Usman Sheikh (Demo)', 5, 'M4 Max compiles our Next.js + Rust workspace silently without fans spinning.', 'Storefront'],
    [insertedProductIds[2], 'Ayesha Siddiqui (Demo)', 5, 'Best workstation purchase in Pakistan, genuine seal and instant TCS tracking.', 'WhatsApp'],
    [insertedProductIds[4], 'Danish Raza (Demo)', 5, 'Titanium finish feels solid and battery easily lasts 1.5 days.', 'Storefront'],
    [insertedProductIds[5], 'Hira Nawaz (Demo)', 5, 'S-Pen + Galaxy AI note summary is a lifesaver during client meetings.', 'Storefront'],
    [insertedProductIds[8], 'Saad Qureshi (Demo)', 5, 'ANC blocks Lahore traffic completely. Worth every rupee.', 'WhatsApp'],
    [insertedProductIds[9], 'Taimoor Ali (Demo)', 5, 'Runs local models smoothly and takes zero desk space.', 'Storefront'],
  ];

  for (const r of reviews) {
    await pool.query(
      `INSERT INTO reviews (product_id, customer_name, rating, comment, source) VALUES ($1,$2,$3,$4,$5)`,
      r
    );
  }

  // Orders & TCS Shipments
  const sampleOrders = [
    {
      order_number: 'NEON-9041',
      customer_name: 'Bilal Mansoor (Demo)',
      customer_phone: '+92-300-0001101',
      city: 'Islamabad',
      address: 'House 14, Street 8, F-7/2, Islamabad',
      items: [{ productId: insertedProductIds[0], name: 'NEON Quest 4 Pro VR', qty: 1, price_pkr: 184999 }],
      subtotal: 184999,
      fee: 450,
      status: 'Delivered',
      source: 'WhatsApp',
      tracking: 'TCS-7849201',
      tcs_status: 'Delivered',
    },
    {
      order_number: 'NEON-9042',
      customer_name: 'Hamza Tariq (Demo)',
      customer_phone: '+92-321-0002202',
      city: 'Lahore',
      address: '42-B Gulberg III, Lahore',
      items: [{ productId: insertedProductIds[1], name: 'Ray-Ban NEON AI Glasses', qty: 1, price_pkr: 98500 }],
      subtotal: 98500,
      fee: 300,
      status: 'Out for Delivery',
      source: 'Website',
      tracking: 'TCS-7849202',
      tcs_status: 'Out for Delivery',
    },
    {
      order_number: 'NEON-9043',
      customer_name: 'Ayesha Siddiqui (Demo)',
      customer_phone: '+92-333-0003303',
      city: 'Karachi',
      address: 'Suite 502, Clifton Block 4, Karachi',
      items: [{ productId: insertedProductIds[2], name: 'MacBook Pro 16" M4 Max', qty: 1, price_pkr: 849000 }],
      subtotal: 849000,
      fee: 650,
      status: 'In Transit',
      source: 'Website',
      tracking: 'TCS-7849203',
      tcs_status: 'In Transit',
    },
    {
      order_number: 'NEON-9044',
      customer_name: 'Zainab Farooq (Demo)',
      customer_phone: '+92-345-0004404',
      city: 'Rawalpindi',
      address: 'Phase 4 Bahria Town, Rawalpindi',
      items: [{ productId: insertedProductIds[4], name: 'iPhone 16 Pro Max Titanium', qty: 1, price_pkr: 445000 }],
      subtotal: 445000,
      fee: 350,
      status: 'Picked Up',
      source: 'WhatsApp',
      tracking: 'TCS-7849204',
      tcs_status: 'Picked Up',
    },
    {
      order_number: 'NEON-9045',
      customer_name: 'Saad Qureshi (Demo)',
      customer_phone: '+92-301-0005505',
      city: 'Faisalabad',
      address: 'Peoples Colony No. 1, Faisalabad',
      items: [{ productId: insertedProductIds[8], name: 'Sony WH-1000XM6 ANC', qty: 2, price_pkr: 112000 }],
      subtotal: 224000,
      fee: 400,
      status: 'Booked',
      source: 'Website',
      tracking: 'TCS-7849205',
      tcs_status: 'Booked',
    },
    {
      order_number: 'NEON-9046',
      customer_name: 'Hira Nawaz (Demo)',
      customer_phone: '+92-312-0006606',
      city: 'Multan',
      address: 'Model Town Block C, Multan',
      items: [{ productId: insertedProductIds[6], name: 'NEON Neural Ring Gen 3', qty: 1, price_pkr: 64500 }],
      subtotal: 64500,
      fee: 350,
      status: 'Delivered',
      source: 'WhatsApp',
      tracking: 'TCS-7849206',
      tcs_status: 'Delivered',
    },
  ];

  for (const o of sampleOrders) {
    const orderRes = await pool.query(
      `INSERT INTO orders (order_number, customer_name, customer_phone, city, address, items_json, subtotal_pkr, delivery_fee_pkr, total_pkr, status, source, tcs_tracking_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [
        o.order_number,
        o.customer_name,
        o.customer_phone,
        o.city,
        o.address,
        JSON.stringify(o.items),
        o.subtotal,
        o.fee,
        o.subtotal + o.fee,
        o.status,
        o.source,
        o.tracking,
      ]
    );
    const orderId = orderRes.rows[0].id;

    const steps = ['Booked', 'Picked Up', 'In Transit', 'Out for Delivery', 'Delivered'];
    const currentIdx = steps.indexOf(o.tcs_status);
    const timeline = steps.map((step, idx) => ({
      step,
      completed: idx <= currentIdx,
      location:
        idx === 0
          ? 'NEON Warehouse, Lahore'
          : idx === 1
          ? 'TCS Express Hub, Lahore'
          : idx === 2
          ? `TCS Regional Sort Facility`
          : `${o.city} Delivery Center`,
      timestamp: idx <= currentIdx ? '2026-12-11 ' + `${10 + idx * 2}:15 PKT` : 'Pending',
    }));

    await pool.query(
      `INSERT INTO tcs_shipments (tracking_id, order_id, recipient_name, destination_city, weight_kg, delivery_fee_pkr, status, timeline_json, estimated_delivery)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        o.tracking,
        orderId,
        o.customer_name,
        o.city,
        1.4,
        o.fee,
        o.tcs_status,
        JSON.stringify(timeline),
        o.tcs_status === 'Delivered' ? 'Delivered' : 'Tomorrow by 6:00 PM PKT',
      ]
    );
  }

  // WhatsApp Messages (Customer + Support + Voice + Hiring examples)
  const waMessages = [
    {
      chat_id: 'demo-group',
      sender_name: 'Ahmed Raza (Demo)',
      direction: 'inbound',
      message_type: 'audio',
      raw_text: '[Voice Note .ogg - 0:08]',
      transcript: 'Assalam o Alaikum bhai, mujhe NEON Quest 4 Pro VR aur ek Ray-Ban AI glasses ki price aur Lahore delivery charges bata dein.',
      detected_intent: 'ORDER_INQUIRY',
      ai_draft_reply:
        'Wa Alaikum Assalam Ahmed! NEON Quest 4 Pro VR is PKR 184,999 (18 in stock) and Ray-Ban NEON AI Glasses are PKR 98,500 (27 in stock). TCS Express delivery to Lahore is PKR 300 (next-day). Would you like me to book this order for you?',
      status: 'pending_approval',
    },
    {
      chat_id: 'demo-group',
      sender_name: 'Fatima Noor (Demo)',
      direction: 'inbound',
      message_type: 'text',
      raw_text: 'Mera order NEON-9042 abhi tak nahi pahuncha, tracking status check kar dein please.',
      transcript: null,
      detected_intent: 'SUPPORT',
      ai_draft_reply:
        'Fatima, your order NEON-9042 (Ray-Ban NEON AI Glasses) is currently Out for Delivery in Lahore via TCS Tracking ID TCS-7849202. Expected arrival is today before 6:00 PM PKT!',
      status: 'pending_approval',
    },
    {
      chat_id: 'demo-group',
      sender_name: 'Kamran Malik (Demo)',
      direction: 'inbound',
      message_type: 'document',
      raw_text: 'Assalam o Alaikum, I want to apply for the AI Operations & Customer Associate role. Attached is my CV.',
      transcript: 'Candidate CV received: Kamran Malik — 2 years e-commerce ops, Urdu/English support, Excel & CRM.',
      detected_intent: 'HIRING',
      ai_draft_reply:
        'Thank you Kamran! We have received your CV and forwarded it to our NEON Careers AI Screening portal. Our team will review your profile and update you shortly.',
      status: 'sent',
    },
    {
      chat_id: 'demo-group',
      sender_name: 'Sanaullah Khan (Demo)',
      direction: 'inbound',
      message_type: 'text',
      raw_text: 'Do you have MacBook Pro M4 Max in stock? Also can I return if seal is opened?',
      transcript: null,
      detected_intent: 'SUPPORT',
      ai_draft_reply:
        'Hi Sanaullah! Yes, MacBook Pro 16" M4 Max (48GB/1TB) is in stock (9 units) at PKR 849,000. We offer a 7-day replacement warranty for hardware defects; sealed-box returns are accepted within 7 days.',
      status: 'sent',
    },
  ];

  for (const m of waMessages) {
    await pool.query(
      `INSERT INTO whatsapp_messages (chat_id, sender_name, direction, message_type, raw_text, transcript, detected_intent, ai_draft_reply, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [m.chat_id, m.sender_name, m.direction, m.message_type, m.raw_text, m.transcript, m.detected_intent, m.ai_draft_reply, m.status]
    );
  }

  // Marketing Campaigns (3-day Top 3 Highest Rated)
  const top3 = [
    { name: 'NEON Quest 4 Pro VR', rating: 4.95, price_pkr: 184999, image_url: products[0].image_url },
    { name: 'Ray-Ban NEON AI Glasses', rating: 4.92, price_pkr: 98500, image_url: products[1].image_url },
    { name: 'MacBook Pro 16" M4 Max', rating: 4.91, price_pkr: 849000, image_url: products[2].image_url },
  ];

  await pool.query(
    `INSERT INTO marketing_campaigns (title, platform, top_products_json, caption, hashtags, status, scheduled_for)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [
      '3-Day Top Rated Tech Showcase — Cycle #14',
      'Instagram & Facebook',
      JSON.stringify(top3),
      'Pakistan’s highest-rated spatial & AI hardware is in stock now at NEON Store! 1. NEON Quest 4 Pro VR (4.95★) 2. Ray-Ban NEON AI Glasses (4.92★) 3. MacBook Pro 16" M4 Max (4.91★). Order directly on our storefront or message us on WhatsApp for next-day TCS Express delivery nationwide.',
      '#NEONStore #SpatialComputing #MetaStyleTech #KarobarRedefined #PakistanTech',
      'pending_approval',
      'Every 3 Days (Auto Cycle)',
    ]
  );

  await pool.query(
    `INSERT INTO marketing_campaigns (title, platform, top_products_json, caption, hashtags, status, scheduled_for, published_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7, NOW() - INTERVAL '3 days')`,
    [
      '3-Day Top Rated Tech Showcase — Cycle #13',
      'Instagram & Facebook',
      JSON.stringify(top3),
      'Upgrade your daily workflow with our customer-favorite AI wearables and Pro laptops. Verified 4.9+ star reviews across Lahore, Karachi, and Islamabad!',
      '#NEONKarobar #TechPakistan #AIWearables #TCSExpress',
      'published',
      '3 Days Ago',
    ]
  );

  // Staff Members
  const staffList = [
    ['EMP-101', 'Zeeshan Haider (Demo)', 'Store Operations Lead', 'Operations', 'zeeshan@neon-demo.pk', '+92-300-1110101', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80'],
    ['EMP-102', 'Maham Tariq (Demo)', 'Customer AI Specialist', 'Support', 'maham@neon-demo.pk', '+92-300-1110102', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=80'],
    ['EMP-103', 'Fawad Ahmed (Demo)', 'TCS Dispatch Coordinator', 'Logistics', 'fawad@neon-demo.pk', '+92-300-1110103', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80'],
    ['EMP-104', 'Amina Javed (Demo)', 'Growth & Social Strategist', 'Marketing', 'amina@neon-demo.pk', '+92-300-1110104', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'],
    ['EMP-105', 'Omar Farooq (Demo)', 'Hardware QA Engineer', 'Warehouse', 'omar@neon-demo.pk', '+92-300-1110105', 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=300&q=80'],
    ['EMP-106', 'Nida Salman (Demo)', 'Inventory Controller', 'Operations', 'nida@neon-demo.pk', '+92-300-1110106', 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80'],
  ];

  const staffIds: number[] = [];
  for (const s of staffList) {
    const res = await pool.query(
      `INSERT INTO staff (employee_code, name, role, department, email, phone, avatar_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      s
    );
    staffIds.push(res.rows[0].id);
  }

  const today = new Date().toISOString().slice(0, 10);
  for (let i = 0; i < 4; i++) {
    await pool.query(
      `INSERT INTO attendance (staff_id, staff_name, method, confidence_score, status, date_str)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [staffIds[i], staffList[i][1], 'Face Recognition (Demo)', 97.5 + i * 0.4, 'Present', today]
    );
  }

  // Candidates (Hiring -> Training -> Onboarding pipeline)
  const candidates = [
    {
      name: 'Kamran Malik (Demo)',
      phone: '+92-332-0007701',
      email: 'kamran.malik@demo.pk',
      role_applied: 'AI Operations & Support Associate',
      cv_text:
        'B.S. Computer Science (FAST). 2 years managing Shopify & WhatsApp commerce in Lahore. Fluent in English, Urdu, and Roman Urdu. Built automated inventory sheets and handled 120+ daily customer tickets.',
      ai_score: 94,
      ai_summary: 'Strong operational fit with proven Pakistani e-commerce + WhatsApp CRM experience and bilingual communication.',
      strengths: ['WhatsApp Commerce Ops', 'Urdu/English/Roman Urdu', 'Inventory & Excel Automation'],
      gaps: ['Needs onboarding on TCS Express API portal'],
      stage: 'HIRING_REVIEW',
      training_progress: [false, false, false, false],
      training_score: 0,
    },
    {
      name: 'Mehwish Akram (Demo)',
      phone: '+92-304-0007702',
      email: 'mehwish.akram@demo.pk',
      role_applied: 'Social Media & Growth Lead',
      cv_text:
        'BBA Marketing (LUMS). 3 years scaling Meta Ads, Instagram Reels, and creator campaigns for consumer electronics brands across Karachi and Islamabad. Increased ROAS by 3.4x.',
      ai_score: 91,
      ai_summary: 'High-impact growth candidate with strong electronics marketing portfolio and Meta Ads fluency.',
      strengths: ['Meta Ads & Reels', 'Consumer Tech Positioning', 'Data-Driven Campaign Testing'],
      gaps: ['Limited courier dispatch knowledge'],
      stage: 'TRAINING_COMPLETE',
      training_progress: [true, true, true, true],
      training_score: 96,
    },
    {
      name: 'Hassan Raza (Demo)',
      phone: '+92-315-0007703',
      email: 'hassan.raza@demo.pk',
      role_applied: 'Warehouse & TCS Logistics Specialist',
      cv_text:
        'Supply Chain Diploma. 2.5 years coordinating Leopards & TCS COD dispatches, barcode scanning, and reverse logistics returns in Faisalabad.',
      ai_score: 86,
      ai_summary: 'Solid courier and warehouse operations background; ready for NEON Dispatch training modules.',
      strengths: ['TCS & COD Dispatch', 'Returns Handling', 'Barcode QA'],
      gaps: ['Basic English written communication'],
      stage: 'TRAINING',
      training_progress: [true, true, false, false],
      training_score: 50,
    },
    {
      name: 'Rida Batool (Demo)',
      phone: '+92-322-0007704',
      email: 'rida.batool@demo.pk',
      role_applied: 'Junior Hardware Technician',
      cv_text:
        '1 year retail mobile sales assistant. Familiar with smartphone accessories and basic POS billing.',
      ai_score: 68,
      ai_summary: 'Entry-level retail experience; lacks spatial/VR hardware troubleshooting background.',
      strengths: ['POS Billing', 'Customer Greeting'],
      gaps: ['No VR/Mac hardware repair experience', 'No courier portal experience'],
      stage: 'HIRING_REVIEW',
      training_progress: [false, false, false, false],
      training_score: 0,
    },
  ];

  for (const c of candidates) {
    await pool.query(
      `INSERT INTO candidates (name, phone, email, role_applied, cv_text, ai_score, ai_summary, ai_strengths_json, ai_gaps_json, stage, training_progress_json, training_score)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        c.name,
        c.phone,
        c.email,
        c.role_applied,
        c.cv_text,
        c.ai_score,
        c.ai_summary,
        JSON.stringify(c.strengths),
        JSON.stringify(c.gaps),
        c.stage,
        JSON.stringify(c.training_progress),
        c.training_score,
      ]
    );
  }

  console.log('Seeded products, reviews, orders, TCS shipments, WhatsApp logs, campaigns, staff, attendance, and candidates.');
}
