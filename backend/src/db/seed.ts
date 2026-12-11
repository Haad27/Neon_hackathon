import { pool } from './pool';

export async function seedDatabaseIfEmpty(): Promise<void> {
  const { rows: countRows } = await pool.query('SELECT COUNT(*)::int AS count FROM products');
  if ((countRows[0]?.count ?? 0) > 0) {
    return;
  }

  console.log('Seeding NEON KarobarOS database...');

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
      tagline: '1-inch CMOS 4K/120fps gimbal camera for reels.',
      description:
        'Pocket-sized 3-axis stabilized vlogging rig ideal for product showcases, unboxing videos, and social reels.',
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
    {
      slug: 'macbook-air-15-m4-midnight',
      name: 'MacBook Air 15" M4 Midnight',
      category: 'Laptops',
      tagline: 'Fanless 11.5mm aluminum ultrabook with 18-hour battery.',
      description:
        'Featherweight 15.3-inch Liquid Retina laptop powered by Apple M4 silicon with MagSafe 3 and 6-speaker spatial audio.',
      price_pkr: 429000,
      stock: 19,
      rating: 4.88,
      review_count: 134,
      image_url: 'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['Apple M4 10-Core', '16GB Unified RAM', '512GB SSD', '15.3" Liquid Retina'],
      featured: false,
    },
    {
      slug: 'asus-rog-zephyrus-g16-oled',
      name: 'ROG Zephyrus G16 OLED RTX 4080',
      category: 'Laptops',
      tagline: 'CNC aluminum AI creator laptop with 240Hz Nebula OLED.',
      description:
        'Ultra-slim Windows flagship featuring Intel Core Ultra 9, NVIDIA RTX 4080, and vapor-chamber cooling.',
      price_pkr: 695000,
      stock: 7,
      rating: 4.83,
      review_count: 62,
      image_url: 'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['RTX 4080 12GB', '240Hz OLED', '32GB LPDDR5X', '2TB PCIe 4.0'],
      featured: false,
    },
    {
      slug: 'neon-quest-3s-arcade',
      name: 'NEON Quest 3S 256GB',
      category: 'Spatial & VR',
      tagline: 'Accessible mixed-reality headset for gaming & fitness.',
      description:
        'Lightweight standalone VR headset with Touch Plus controllers, full-color passthrough, and 120Hz wireless PCVR.',
      price_pkr: 109000,
      stock: 29,
      rating: 4.79,
      review_count: 185,
      image_url: 'https://images.unsplash.com/photo-1593508512255-86ab42a8e620?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['Snapdragon XR2 Gen 2', '256GB Storage', 'Touch Plus', 'Color Passthrough'],
      featured: false,
    },
    {
      slug: 'pixel-9-pro-xl-obsidian',
      name: 'Google Pixel 9 Pro XL',
      category: 'Smartphones',
      tagline: 'Tensor G4 AI flagship with Super Actua OLED & Gemini Live.',
      description:
        'Matte obsidian glass smartphone with triple 50MP pro camera bar, 7 years of OS updates, and native Gemini Nano.',
      price_pkr: 329000,
      stock: 14,
      rating: 4.82,
      review_count: 93,
      image_url: 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['Google Tensor G4', '16GB RAM', '6.8" Super Actua', '45W Fast Charge'],
      featured: false,
    },
    {
      slug: 'apple-watch-ultra-2-black',
      name: 'Apple Watch Ultra 2 Black',
      category: 'AI Wearables',
      tagline: '49mm satin black titanium with 3000-nit sapphire display.',
      description:
        'Rugged GPS + Cellular dive and endurance smartwatch with dual-frequency GPS and 72-hour low-power mode.',
      price_pkr: 249000,
      stock: 12,
      rating: 4.89,
      review_count: 108,
      image_url: 'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['49mm Titanium', 'S9 SiP Double Tap', '3000 nits OLED', '100m Water Resistant'],
      featured: false,
    },
    {
      slug: 'bose-quietcomfort-ultra-buds',
      name: 'Bose QC Ultra Spatial Earbuds',
      category: 'Audio',
      tagline: 'CustomTune spatial audio with world-class ANC.',
      description:
        'Compact true wireless earbuds engineered with Immersive Audio head-tracking and 24-hour wireless charging case.',
      price_pkr: 84000,
      stock: 33,
      rating: 4.77,
      review_count: 119,
      image_url: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['CustomTune ANC', 'Immersive Spatial', 'Snapdragon Sound', 'IPX4'],
      featured: false,
    },
    {
      slug: 'mac-studio-m2-ultra-workstation',
      name: 'Mac Studio M2 Ultra 64GB',
      category: 'Desktops',
      tagline: '24-core CPU and 60-core GPU desktop render engine.',
      description:
        'Silent anodized aluminum compute cube built for 8K ProRes pipelines, Unreal Engine builds, and multi-stream AI.',
      price_pkr: 1190000,
      stock: 4,
      rating: 4.90,
      review_count: 38,
      image_url: 'https://images.unsplash.com/photo-1547082299-de196ea013d6?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['M2 Ultra 24-Core', '64GB Unified RAM', '1TB SSD', '6x Thunderbolt 4'],
      featured: false,
    },
    {
      slug: 'sony-alpha-zv-e10-ii-kit',
      name: 'Sony ZV-E10 II Mirrorless Kit',
      category: 'Creator Gear',
      tagline: '26MP APS-C cinema vlog body with 10-bit 4K/60p.',
      description:
        'Interchangeable-lens creator camera featuring real-time eye AF, product showcase mode, and USB-C live streaming.',
      price_pkr: 295000,
      stock: 8,
      rating: 4.86,
      review_count: 57,
      image_url: 'https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['26MP Exmor R', '4K 60p 10-Bit', 'S-Cinetone', '16-50mm Power Zoom'],
      featured: false,
    },
    {
      slug: 'nanoleaf-matter-hex-kit',
      name: 'Nanoleaf Matter Studio Panels',
      category: 'Smart Home',
      tagline: '12-pack RGBW architectural light panels with screen mirror.',
      description:
        'Modular touch-reactive smart lighting panels over Thread & Matter for dark-mode studios and gaming desks.',
      price_pkr: 62000,
      stock: 21,
      rating: 4.73,
      review_count: 81,
      image_url: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['Matter over Thread', '16M+ Colors', 'Music Sync', 'Screen Mirror'],
      featured: false,
    },
    {
      slug: 'anker-prime-27650-powerbank',
      name: 'Anker Prime 250W GaN Power Bank',
      category: 'Accessories',
      tagline: '27,650mAh airline-safe laptop battery with smart OLED.',
      description:
        'High-output PD 3.1 portable charger capable of fast-charging two MacBook Pros simultaneously with app telemetry.',
      price_pkr: 48500,
      stock: 28,
      rating: 4.85,
      review_count: 149,
      image_url: 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=1200&q=80',
      specs_json: ['250W Total Output', '27,650mAh / 99.5Wh', 'Smart Display', '170W Recharging'],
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

  // Customer Reviews
  const reviews = [
    [insertedProductIds[0], 'Bilal Mansoor', 5, 'Passthrough clarity on Quest 4 Pro is unreal. Delivered to Islamabad in 24 hours via TCS!', 'WhatsApp'],
    [insertedProductIds[0], 'Sara Khan', 5, 'Used it for architectural 3D walkthroughs — zero motion blur.', 'Storefront'],
    [insertedProductIds[1], 'Hamza Tariq', 5, 'Ray-Ban NEON glasses translated my supplier Urdu voice query instantly.', 'WhatsApp'],
    [insertedProductIds[1], 'Zainab Farooq', 5, 'Super lightweight and the camera quality for reels is crisp.', 'Storefront'],
    [insertedProductIds[2], 'Usman Sheikh', 5, 'M4 Max compiles our Next.js + Rust workspace silently without fans spinning.', 'Storefront'],
    [insertedProductIds[2], 'Ayesha Siddiqui', 5, 'Best workstation purchase in Pakistan, genuine seal and instant TCS tracking.', 'WhatsApp'],
    [insertedProductIds[3], 'Farhan Qazi', 5, 'Dual micro-OLED movie screen feels like a 100-foot theater.', 'Storefront'],
    [insertedProductIds[4], 'Danish Raza', 5, 'Titanium finish feels solid and battery easily lasts 1.5 days.', 'Storefront'],
    [insertedProductIds[5], 'Hira Nawaz', 5, 'S-Pen + Galaxy AI note summary is a lifesaver during client meetings.', 'Storefront'],
    [insertedProductIds[6], 'Murtaza Gillani', 5, 'Tracks sleep HRV accurately and looks sleek in matte titanium.', 'WhatsApp'],
    [insertedProductIds[7], 'Laiba Zubair', 5, 'Tandem OLED contrast is unmatched for digital illustration.', 'Storefront'],
    [insertedProductIds[8], 'Saad Qureshi', 5, 'ANC blocks Lahore traffic completely. Worth every rupee.', 'WhatsApp'],
    [insertedProductIds[9], 'Taimoor Ali', 5, 'Runs local models smoothly and takes zero desk space.', 'Storefront'],
    [insertedProductIds[12], 'Arsalan Butt', 5, 'Osmo Pocket 3 tracking makes shooting product reels effortless.', 'Storefront'],
    [insertedProductIds[14], 'Neha Siddiq', 5, 'MacBook Air 15 easily lasts a full university and office day.', 'WhatsApp'],
    [insertedProductIds[18], 'Waqar Younis', 5, 'Black titanium Ultra 2 looks stealthy and GPS lock is instant.', 'Storefront'],
    [insertedProductIds[20], 'Dr. Salman Haq', 5, 'Mac Studio M2 Ultra chews through 8K timelines with zero fan noise.', 'Storefront'],
    [insertedProductIds[23], 'Umer Shahzad', 5, '250W Prime bank keeps my MacBook Pro topped up on flights.', 'WhatsApp'],
  ];

  for (const r of reviews) {
    await pool.query(
      `INSERT INTO reviews (product_id, customer_name, rating, comment, source) VALUES ($1,$2,$3,$4,$5)`,
      r
    );
  }

  // Orders & TCS Shipments (15 realistic orders across 8 cities)
  const sampleOrders = [
    { order_number: 'NEON-9041', customer_name: 'Bilal Mansoor', customer_phone: '+92-300-4111101', city: 'Islamabad', address: 'House 14, Street 8, F-7/2, Islamabad', items: [{ productId: insertedProductIds[0], name: 'NEON Quest 4 Pro VR', qty: 1, price_pkr: 184999 }], subtotal: 184999, fee: 350, status: 'Delivered', source: 'WhatsApp', tracking: 'TCS-7849201', tcs_status: 'Delivered' },
    { order_number: 'NEON-9042', customer_name: 'Hamza Tariq', customer_phone: '+92-321-4112202', city: 'Lahore', address: '42-B Gulberg III, Lahore', items: [{ productId: insertedProductIds[1], name: 'Ray-Ban NEON AI Glasses', qty: 1, price_pkr: 98500 }], subtotal: 98500, fee: 250, status: 'Out for Delivery', source: 'Website', tracking: 'TCS-7849202', tcs_status: 'Out for Delivery' },
    { order_number: 'NEON-9043', customer_name: 'Ayesha Siddiqui', customer_phone: '+92-333-4113303', city: 'Karachi', address: 'Suite 502, Clifton Block 4, Karachi', items: [{ productId: insertedProductIds[2], name: 'MacBook Pro 16" M4 Max', qty: 1, price_pkr: 849000 }], subtotal: 849000, fee: 500, status: 'In Transit', source: 'Website', tracking: 'TCS-7849203', tcs_status: 'In Transit' },
    { order_number: 'NEON-9044', customer_name: 'Zainab Farooq', customer_phone: '+92-345-4114404', city: 'Rawalpindi', address: 'Phase 4 Bahria Town, Rawalpindi', items: [{ productId: insertedProductIds[4], name: 'iPhone 16 Pro Max Titanium', qty: 1, price_pkr: 445000 }], subtotal: 445000, fee: 350, status: 'Picked Up', source: 'WhatsApp', tracking: 'TCS-7849204', tcs_status: 'Picked Up' },
    { order_number: 'NEON-9045', customer_name: 'Saad Qureshi', customer_phone: '+92-301-4115505', city: 'Faisalabad', address: 'Peoples Colony No. 1, Faisalabad', items: [{ productId: insertedProductIds[8], name: 'Sony WH-1000XM6 ANC', qty: 2, price_pkr: 112000 }], subtotal: 224000, fee: 300, status: 'Booked', source: 'Website', tracking: 'TCS-7849205', tcs_status: 'Booked' },
    { order_number: 'NEON-9046', customer_name: 'Hira Nawaz', customer_phone: '+92-312-4116606', city: 'Multan', address: 'Model Town Block C, Multan', items: [{ productId: insertedProductIds[6], name: 'NEON Neural Ring Gen 3', qty: 1, price_pkr: 64500 }], subtotal: 64500, fee: 350, status: 'Delivered', source: 'WhatsApp', tracking: 'TCS-7849206', tcs_status: 'Delivered' },
    { order_number: 'NEON-9047', customer_name: 'Farhan Qazi', customer_phone: '+92-302-4117707', city: 'Karachi', address: 'DHA Phase 6, Khayaban-e-Ittehad, Karachi', items: [{ productId: insertedProductIds[3], name: 'Apple Vision Pro Spatial', qty: 1, price_pkr: 965000 }], subtotal: 965000, fee: 500, status: 'In Transit', source: 'Website', tracking: 'TCS-7849207', tcs_status: 'In Transit' },
    { order_number: 'NEON-9048', customer_name: 'Laiba Zubair', customer_phone: '+92-334-4118808', city: 'Islamabad', address: 'Sector E-11/3, Islamabad', items: [{ productId: insertedProductIds[7], name: 'iPad Pro 13" Tandem OLED', qty: 1, price_pkr: 369000 }], subtotal: 369000, fee: 350, status: 'Out for Delivery', source: 'Website', tracking: 'TCS-7849208', tcs_status: 'Out for Delivery' },
    { order_number: 'NEON-9049', customer_name: 'Arsalan Butt', customer_phone: '+92-322-4119909', city: 'Lahore', address: 'DHA Phase 5, Sector J, Lahore', items: [{ productId: insertedProductIds[12], name: 'DJI Osmo Pocket 3 Creator', qty: 1, price_pkr: 179000 }], subtotal: 179000, fee: 250, status: 'Delivered', source: 'WhatsApp', tracking: 'TCS-7849209', tcs_status: 'Delivered' },
    { order_number: 'NEON-9050', customer_name: 'Neha Siddiq', customer_phone: '+92-315-4120010', city: 'Peshawar', address: 'University Town, Peshawar', items: [{ productId: insertedProductIds[14], name: 'MacBook Air 15" M4 Midnight', qty: 1, price_pkr: 429000 }], subtotal: 429000, fee: 450, status: 'Picked Up', source: 'Website', tracking: 'TCS-7849210', tcs_status: 'Picked Up' },
    { order_number: 'NEON-9051', customer_name: 'Waqar Younis', customer_phone: '+92-300-4121111', city: 'Lahore', address: 'Model Town Link Road, Lahore', items: [{ productId: insertedProductIds[18], name: 'Apple Watch Ultra 2 Black', qty: 1, price_pkr: 249000 }], subtotal: 249000, fee: 250, status: 'Delivered', source: 'Website', tracking: 'TCS-7849211', tcs_status: 'Delivered' },
    { order_number: 'NEON-9052', customer_name: 'Danish Raza', customer_phone: '+92-331-4122212', city: 'Quetta', address: 'Jinnah Town, Samungli Road, Quetta', items: [{ productId: insertedProductIds[16], name: 'NEON Quest 3S 256GB', qty: 1, price_pkr: 109000 }], subtotal: 109000, fee: 600, status: 'In Transit', source: 'WhatsApp', tracking: 'TCS-7849212', tcs_status: 'In Transit' },
    { order_number: 'NEON-9053', customer_name: 'Taimoor Ali', customer_phone: '+92-344-4123313', city: 'Islamabad', address: 'Blue Area, Jinnah Avenue, Islamabad', items: [{ productId: insertedProductIds[9], name: 'Mac Mini M4 Pro Studio', qty: 1, price_pkr: 419000 }], subtotal: 419000, fee: 350, status: 'Booked', source: 'Website', tracking: 'TCS-7849213', tcs_status: 'Booked' },
    { order_number: 'NEON-9054', customer_name: 'Umer Shahzad', customer_phone: '+92-307-4124414', city: 'Karachi', address: 'Gulshan-e-Iqbal Block 13D, Karachi', items: [{ productId: insertedProductIds[23], name: 'Anker Prime 250W GaN Power Bank', qty: 2, price_pkr: 48500 }], subtotal: 97000, fee: 500, status: 'Delivered', source: 'WhatsApp', tracking: 'TCS-7849214', tcs_status: 'Delivered' },
    { order_number: 'NEON-9055', customer_name: 'Murtaza Gillani', customer_phone: '+92-320-4125515', city: 'Lahore', address: 'Johar Town Block H, Lahore', items: [{ productId: insertedProductIds[13], name: 'NEON MagDock 140W GaN', qty: 1, price_pkr: 24500 }], subtotal: 24500, fee: 250, status: 'Out for Delivery', source: 'Website', tracking: 'TCS-7849215', tcs_status: 'Out for Delivery' },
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
          ? 'TCS Regional Sort Facility'
          : `${o.city} Delivery Center`,
      timestamp: idx <= currentIdx ? '2026-12-11 ' + `${9 + idx * 2}:15 PKT` : 'Pending',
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

  // WhatsApp Messages (12 messages covering EN, Urdu, Roman Urdu, Voice Notes, Support, Orders & Hiring)
  const waMessages = [
    {
      chat_id: 'neon-group',
      sender_name: 'Ahmed Raza',
      direction: 'inbound',
      message_type: 'audio',
      raw_text: '[Voice Note .ogg - 0:08]',
      transcript: 'Assalam o Alaikum bhai, mujhe NEON Quest 4 Pro VR aur ek Ray-Ban AI glasses ki price aur Lahore delivery charges bata dein.',
      detected_intent: 'ORDER_INQUIRY',
      ai_draft_reply:
        'Wa Alaikum Assalam Ahmed! NEON Quest 4 Pro VR is PKR 184,999 (18 in stock) and Ray-Ban NEON AI Glasses are PKR 98,500 (27 in stock). TCS Express delivery to Lahore is PKR 250 (next-day). Would you like me to book this order for you?',
      status: 'pending_approval',
    },
    {
      chat_id: 'neon-group',
      sender_name: 'Fatima Noor',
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
      chat_id: 'neon-group',
      sender_name: 'Zara Qureshi',
      direction: 'inbound',
      message_type: 'audio',
      raw_text: '[Voice Note .ogg - 0:11]',
      transcript: 'Hello, kya aap ke paas MacBook Air 15 M4 Midnight stock mein hai? Islamabad shipping kitni hogi?',
      detected_intent: 'ORDER_INQUIRY',
      ai_draft_reply:
        'Hi Zara! Yes, MacBook Air 15" M4 Midnight is in stock (19 units) for PKR 429,000. TCS Express delivery to Islamabad is PKR 350 with 1–2 day arrival.',
      status: 'pending_approval',
    },
    {
      chat_id: 'neon-group',
      sender_name: 'Bilal Tariq',
      direction: 'inbound',
      message_type: 'text',
      raw_text: 'Assalam o Alaikum, I am looking for a job in warehouse dispatch or customer support. Any openings?',
      transcript: null,
      detected_intent: 'HIRING_NO_CV',
      ai_draft_reply:
        'Wa Alaikum Assalam Bilal! We have openings in AI Operations & TCS Logistics. Please share your PDF CV or a brief summary of your experience right here so our Careers portal can evaluate your profile.',
      status: 'pending_approval',
    },
    {
      chat_id: 'neon-group',
      sender_name: 'Kamran Malik',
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
      chat_id: 'neon-group',
      sender_name: 'Sanaullah Khan',
      direction: 'inbound',
      message_type: 'text',
      raw_text: 'Do you have MacBook Pro M4 Max in stock? Also can I return if seal is opened?',
      transcript: null,
      detected_intent: 'SUPPORT',
      ai_draft_reply:
        'Hi Sanaullah! Yes, MacBook Pro 16" M4 Max (48GB/1TB) is in stock (9 units) at PKR 849,000. We offer a 7-day replacement warranty for hardware defects; sealed-box returns are accepted within 7 days.',
      status: 'sent',
    },
    {
      chat_id: 'neon-group',
      sender_name: 'Hina Waheed',
      direction: 'inbound',
      message_type: 'text',
      raw_text: 'Please book 1 NEON Neural Ring Gen 3 for Karachi DHA Phase 5.',
      transcript: null,
      detected_intent: 'PLACE_ORDER',
      ai_draft_reply:
        'Great choice Hina! NEON Neural Ring Gen 3 is PKR 64,500 + PKR 500 TCS Express shipping to Karachi (Total: PKR 65,000). Please confirm your ring size and phone number so we dispatch today.',
      status: 'sent',
    },
    {
      chat_id: 'neon-group',
      sender_name: 'Salman Javed',
      direction: 'inbound',
      message_type: 'audio',
      raw_text: '[Voice Note .ogg - 0:06]',
      transcript: 'Bhai Sony WH-1000XM6 headphones ka original box warranty ke sath aata hai?',
      detected_intent: 'SUPPORT',
      ai_draft_reply:
        'Ji Salman, Sony WH-1000XM6 ANC (PKR 112,000) comes factory-sealed with a 1-year official warranty and 7-day NEON replacement coverage.',
      status: 'sent',
    },
    {
      chat_id: 'neon-group',
      sender_name: 'Mariam Aslam',
      direction: 'inbound',
      message_type: 'document',
      raw_text: 'Applying for Content Creator & Growth Specialist role — CV attached.',
      transcript: 'Candidate CV received: Mariam Aslam — 3 years short-form video, Meta Ads, DJI Osmo production.',
      detected_intent: 'HIRING',
      ai_draft_reply:
        'Received Mariam! Your CV has been logged and scored in our Careers portal. Our team will contact you after review.',
      status: 'sent',
    },
    {
      chat_id: 'neon-group',
      sender_name: 'Usama Khalid',
      direction: 'inbound',
      message_type: 'text',
      raw_text: 'TCS-7849207 tracking update bata dein please, Karachi order hai.',
      transcript: null,
      detected_intent: 'SUPPORT',
      ai_draft_reply:
        'Usama, shipment TCS-7849207 (Apple Vision Pro Spatial) is currently In Transit at the TCS Regional Sort Facility and scheduled for delivery tomorrow by 6:00 PM PKT.',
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

  // Marketing Campaigns (5 campaigns: 2 pending approval, 3 published)
  const top3SetA = [
    { name: 'NEON Quest 4 Pro VR', rating: 4.95, price_pkr: 184999, image_url: products[0].image_url },
    { name: 'Ray-Ban NEON AI Glasses', rating: 4.92, price_pkr: 98500, image_url: products[1].image_url },
    { name: 'MacBook Pro 16" M4 Max', rating: 4.91, price_pkr: 849000, image_url: products[2].image_url },
  ];
  const top3SetB = [
    { name: 'Mac Mini M4 Pro Studio', rating: 4.90, price_pkr: 419000, image_url: products[9].image_url },
    { name: 'iPhone 16 Pro Max Titanium', rating: 4.89, price_pkr: 445000, image_url: products[4].image_url },
    { name: 'Apple Watch Ultra 2 Black', rating: 4.89, price_pkr: 249000, image_url: products[18].image_url },
  ];

  const campaigns = [
    {
      title: '3-Day Top Rated Tech Showcase — Cycle #15',
      platform: 'Instagram & Facebook',
      top: top3SetA,
      caption:
        'Pakistan’s highest-rated spatial & AI hardware is in stock now at NEON Store! 1. NEON Quest 4 Pro VR (4.95★) 2. Ray-Ban NEON AI Glasses (4.92★) 3. MacBook Pro 16" M4 Max (4.91★). Order online or via WhatsApp with next-day TCS Express delivery nationwide.',
      hashtags: '#NEONStore #SpatialComputing #AIWearables #KarobarRedefined #PakistanTech',
      status: 'pending_approval',
      scheduled_for: 'Every 3 Days (Auto Cycle)',
      published: false,
    },
    {
      title: 'Weekend Creator & Pro Silicon Spotlight',
      platform: 'Instagram Reels & Facebook',
      top: top3SetB,
      caption:
        'Build faster from anywhere in Pakistan: Mac Mini M4 Pro Studio, iPhone 16 Pro Max Titanium, and Apple Watch Ultra 2 Black — all factory sealed with live TCS Express tracking.',
      hashtags: '#MacMiniM4 #iPhone16ProMax #NEONStore #CreatorsPakistan',
      status: 'pending_approval',
      scheduled_for: 'Scheduled Next Cycle',
      published: false,
    },
    {
      title: '3-Day Top Rated Tech Showcase — Cycle #14',
      platform: 'Instagram & Facebook',
      top: top3SetA,
      caption:
        'Upgrade your daily workflow with our customer-favorite AI wearables and Pro laptops. Verified 4.9+ star reviews across Lahore, Karachi, and Islamabad!',
      hashtags: '#NEONKarobar #TechPakistan #AIWearables #TCSExpress',
      status: 'published',
      scheduled_for: '3 Days Ago',
      published: true,
    },
    {
      title: '3-Day Top Rated Tech Showcase — Cycle #13',
      platform: 'Facebook & Instagram Carousel',
      top: top3SetB,
      caption:
        'Pro-grade Apple & Spatial gear delivered to your doorstep in 24–48 hours. Message us in English or Urdu on WhatsApp for instant booking.',
      hashtags: '#ApplePakistan #NEONStore #TechDelivery',
      status: 'published',
      scheduled_for: '6 Days Ago',
      published: true,
    },
  ];

  for (const c of campaigns) {
    await pool.query(
      `INSERT INTO marketing_campaigns (title, platform, top_products_json, caption, hashtags, status, scheduled_for, published_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7, ${c.published ? "NOW() - INTERVAL '3 days'" : 'NULL'})`,
      [c.title, c.platform, JSON.stringify(c.top), c.caption, c.hashtags, c.status, c.scheduled_for]
    );
  }

  // Staff Members (12 team members)
  const staffList = [
    ['EMP-101', 'Zeeshan Haider', 'Store Operations Lead', 'Operations', 'zeeshan@neonstore.pk', '+92-300-1110101', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80'],
    ['EMP-102', 'Maham Tariq', 'Customer AI Specialist', 'Support', 'maham@neonstore.pk', '+92-300-1110102', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=80'],
    ['EMP-103', 'Fawad Ahmed', 'TCS Dispatch Coordinator', 'Logistics', 'fawad@neonstore.pk', '+92-300-1110103', 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80'],
    ['EMP-104', 'Amina Javed', 'Growth & Social Strategist', 'Marketing', 'amina@neonstore.pk', '+92-300-1110104', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'],
    ['EMP-105', 'Omar Farooq', 'Hardware QA Engineer', 'Warehouse', 'omar@neonstore.pk', '+92-300-1110105', 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=300&q=80'],
    ['EMP-106', 'Nida Salman', 'Inventory Controller', 'Operations', 'nida@neonstore.pk', '+92-300-1110106', 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80'],
    ['EMP-107', 'Talha Masood', 'Spatial VR Specialist', 'Sales', 'talha@neonstore.pk', '+92-300-1110107', 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=300&q=80'],
    ['EMP-108', 'Sana Mirza', 'WhatsApp Bilingual Lead', 'Support', 'sana@neonstore.pk', '+92-300-1110108', 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=300&q=80'],
    ['EMP-109', 'Rehan Siddiqui', 'Fulfillment Packer', 'Warehouse', 'rehan@neonstore.pk', '+92-300-1110109', 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=300&q=80'],
    ['EMP-110', 'Kiran Zahid', 'Finance & COD Reconciliation', 'Finance', 'kiran@neonstore.pk', '+92-300-1110110', 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=300&q=80'],
    ['EMP-111', 'Asadullah Khan', 'Apple & Mac Technician', 'Service', 'asad@neonstore.pk', '+92-300-1110111', 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=300&q=80'],
    ['EMP-112', 'Hafsa Nadeem', 'People & Training Coordinator', 'HR', 'hafsa@neonstore.pk', '+92-300-1110112', 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=300&q=80'],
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
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  for (let i = 0; i < 10; i++) {
    await pool.query(
      `INSERT INTO attendance (staff_id, staff_name, method, confidence_score, status, date_str)
       VALUES ($1,$2,'Face Recognition',$3,'Present',$4)`,
      [staffIds[i], staffList[i][1], Number((97.4 + (i % 5) * 0.4).toFixed(2)), today]
    );
  }
  for (let i = 0; i < 10; i++) {
    await pool.query(
      `INSERT INTO attendance (staff_id, staff_name, check_in_time, method, confidence_score, status, date_str)
       VALUES ($1,$2, NOW() - INTERVAL '1 day','Face Recognition',$3,'Present',$4)`,
      [staffIds[i], staffList[i][1], Number((97.1 + (i % 6) * 0.35).toFixed(2)), yesterday]
    );
  }

  // Candidates (10 candidates across Hiring -> Training -> Training Complete -> Onboarded)
  const candidates = [
    {
      name: 'Kamran Malik',
      phone: '+92-332-4417701',
      email: 'kamran.malik@neonstore.pk',
      role_applied: 'AI Operations & Support Associate',
      cv_text:
        'B.S. Computer Science (FAST). 2 years managing e-commerce & WhatsApp commerce in Lahore. Fluent in English, Urdu, and Roman Urdu. Built automated inventory sheets and handled 120+ daily customer tickets.',
      ai_score: 94,
      ai_summary: 'Strong operational fit with proven Pakistani e-commerce + WhatsApp CRM experience and bilingual communication.',
      strengths: ['WhatsApp Commerce Ops', 'Urdu/English/Roman Urdu', 'Inventory & Excel Automation'],
      gaps: ['Needs onboarding on TCS Express API portal'],
      stage: 'HIRING_REVIEW',
      training_progress: [false, false, false, false],
      training_score: 0,
    },
    {
      name: 'Mariam Aslam',
      phone: '+92-301-4417709',
      email: 'mariam.aslam@neonstore.pk',
      role_applied: 'Content Creator & Growth Specialist',
      cv_text:
        'B.A. Media Sciences. 3 years producing product reels on DJI Osmo & Sony Alpha cameras, managing Meta Ads and influencer seeding.',
      ai_score: 92,
      ai_summary: 'Outstanding creative production portfolio aligned with NEON Store spatial & wearable hardware.',
      strengths: ['Short-form Reels', 'Meta Ads Manager', 'Creator Gear Fluency'],
      gaps: ['Needs catalog SKU training'],
      stage: 'HIRING_REVIEW',
      training_progress: [false, false, false, false],
      training_score: 0,
    },
    {
      name: 'Mehwish Akram',
      phone: '+92-304-4417702',
      email: 'mehwish.akram@neonstore.pk',
      role_applied: 'Social Media & Growth Lead',
      cv_text:
        'BBA Marketing (LUMS). 3 years scaling Meta Ads, Instagram Reels, and creator campaigns for consumer electronics brands across Karachi and Islamabad. Increased ROAS by 3.4x.',
      ai_score: 91,
      ai_summary: 'High-impact growth candidate with strong electronics marketing portfolio and Meta Ads fluency.',
      strengths: ['Meta Ads & Reels', 'Consumer Tech Positioning', 'Data-Driven Campaign Testing'],
      gaps: ['Limited courier dispatch knowledge'],
      stage: 'TRAINING_COMPLETE',
      training_progress: [true, true, true, true],
      training_score: 100,
    },
    {
      name: 'Zain ul Abideen',
      phone: '+92-333-4417710',
      email: 'zain.abideen@neonstore.pk',
      role_applied: 'Spatial Hardware Specialist',
      cv_text:
        'B.E. Electrical Engineering (NUST). 2 years testing VR optics, XR headsets, and Apple Silicon workstations for enterprise clients.',
      ai_score: 89,
      ai_summary: 'Deep technical grasp of VR/AR hardware diagnostics and customer walkthroughs.',
      strengths: ['VR Optics QA', 'Apple Silicon Diagnostics', 'Technical Support'],
      gaps: ['First time using WhatsApp CRM'],
      stage: 'TRAINING_COMPLETE',
      training_progress: [true, true, true, true],
      training_score: 100,
    },
    {
      name: 'Hassan Raza',
      phone: '+92-315-4417703',
      email: 'hassan.raza@neonstore.pk',
      role_applied: 'Warehouse & TCS Logistics Specialist',
      cv_text:
        'Supply Chain Diploma. 2.5 years coordinating TCS COD dispatches, barcode scanning, and reverse logistics returns in Faisalabad.',
      ai_score: 86,
      ai_summary: 'Solid courier and warehouse operations background; actively completing NEON Dispatch training modules.',
      strengths: ['TCS & COD Dispatch', 'Returns Handling', 'Barcode QA'],
      gaps: ['Basic English written communication'],
      stage: 'TRAINING',
      training_progress: [true, true, false, false],
      training_score: 50,
    },
    {
      name: 'Aqsa Tariq',
      phone: '+92-321-4417711',
      email: 'aqsa.tariq@neonstore.pk',
      role_applied: 'Customer Care Executive',
      cv_text:
        'B.Com (Punjab University). 1.5 years resolving post-sale warranty and delivery inquiries via voice & chat.',
      ai_score: 84,
      ai_summary: 'Empathetic customer support background with fast Urdu & English typing speed.',
      strengths: ['After-Sales Care', 'Voice & Chat Support', 'Escalation Handling'],
      gaps: ['Needs hardware warranty SOP review'],
      stage: 'TRAINING',
      training_progress: [true, true, true, false],
      training_score: 75,
    },
    {
      name: 'Bilal Tariq',
      phone: '+92-345-4417712',
      email: 'bilal.tariq@neonstore.pk',
      role_applied: 'Inventory & Warehouse Associate',
      cv_text:
        '2 years retail electronics stock management, cycle counts, and fragile packaging.',
      ai_score: 80,
      ai_summary: 'Reliable warehouse stock operator with strong attention to serial-number tracking.',
      strengths: ['Cycle Counting', 'Fragile Packaging'],
      gaps: ['Limited CRM dashboard experience'],
      stage: 'HIRING_REVIEW',
      training_progress: [false, false, false, false],
      training_score: 0,
    },
    {
      name: 'Rida Batool',
      phone: '+92-322-4417704',
      email: 'rida.batool@neonstore.pk',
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
    {
      name: 'Hafsa Nadeem',
      phone: '+92-300-1110112',
      email: 'hafsa@neonstore.pk',
      role_applied: 'People & Training Coordinator',
      cv_text:
        'MBA HR. 3 years onboarding tech retail staff and building SOP academies.',
      ai_score: 95,
      ai_summary: 'Completed all academy modules and officially onboarded to the NEON HR team.',
      strengths: ['Staff Onboarding', 'SOP Training Design', 'Attendance Ops'],
      gaps: [],
      stage: 'ONBOARDED',
      training_progress: [true, true, true, true],
      training_score: 100,
    },
    {
      name: 'Asadullah Khan',
      phone: '+92-300-1110111',
      email: 'asad@neonstore.pk',
      role_applied: 'Apple & Mac Technician',
      cv_text:
        'Apple Certified Support Professional. 4 years MacBook & iPad hardware diagnostics.',
      ai_score: 93,
      ai_summary: 'Completed training at 100% and officially onboarded to Service & QA.',
      strengths: ['Apple Silicon Repair', 'Hardware QA', 'Warranty Triage'],
      gaps: [],
      stage: 'ONBOARDED',
      training_progress: [true, true, true, true],
      training_score: 100,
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

  console.log('Seeded 24 products, 18 reviews, 15 orders & TCS shipments, 10 WhatsApp messages, 4 campaigns, 12 staff, 20 attendance logs, and 10 candidates.');
}
