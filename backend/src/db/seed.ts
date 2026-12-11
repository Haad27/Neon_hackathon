import { pool } from './pool';
import { syncAsaanKarobarData } from './syncAsaanKarobar';

export async function seedDatabaseIfEmpty(): Promise<void> {
  const { rows: countRows } = await pool.query('SELECT COUNT(*)::int AS count FROM products');
  if ((countRows[0]?.count ?? 0) > 0) {
    return;
  }

  console.log('Seeding NEON KarobarOS database from external/asaan-karobar...');
  const syncCounts = await syncAsaanKarobarData();
  console.log(
    `Synced ${syncCounts.products} products, ${syncCounts.reviews} reviews, ${syncCounts.orders} orders, ${syncCounts.shipments} TCS shipments.`
  );

  // WhatsApp Messages (12 messages covering EN, Urdu, Roman Urdu, Voice Notes, Support, Orders & Hiring)
  const waMessages = [
    {
      chat_id: 'neon-group',
      sender_name: 'Tariq Mahmood',
      direction: 'inbound',
      message_type: 'text',
      raw_text: 'Assalam o Alaikum, mujhe manager se baat karni hai corporate bulk order ke liye (15 MacBooks).',
      transcript: null,
      detected_intent: 'MANAGER_ESCALATION',
      ai_draft_reply:
        'Wa Alaikum Assalam Tariq! I have forwarded your corporate bulk order request to our manager, who will reach out to you shortly.',
      status: 'pending_approval',
    },
    {
      chat_id: 'neon-group',
      sender_name: 'Ayesha Siddiqui',
      direction: 'inbound',
      message_type: 'text',
      raw_text: 'Can I please speak to a human manager about a custom warranty claim on my NEON Quest 4 Pro?',
      transcript: null,
      detected_intent: 'MANAGER_ESCALATION',
      ai_draft_reply:
        'Hi Ayesha, I have escalated your request to our store manager. They will review your warranty claim and respond shortly.',
      status: 'pending_approval',
    },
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
      status: 'sent',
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
      status: 'sent',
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
      status: 'sent',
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
      status: 'sent',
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

  // Marketing Campaigns (seeded dynamically from top-rated synced storefront products)
  const topProdRes = await pool.query<{
    name: string;
    rating: number;
    price_pkr: number;
    image_url: string;
    top_review: string | null;
    review_author: string | null;
  }>(
    `SELECT p.name, p.rating::float AS rating, p.price_pkr, p.image_url,
            r.comment AS top_review, r.customer_name AS review_author
     FROM products p
     LEFT JOIN LATERAL (
       SELECT comment, customer_name
       FROM reviews
       WHERE product_id = p.id
       ORDER BY rating DESC, id ASC
       LIMIT 1
     ) r ON true
     ORDER BY p.rating DESC, p.review_count DESC
     LIMIT 6`
  );

  const topRows = topProdRes.rows.map((row) => ({
    name: row.name,
    rating: Number(row.rating),
    price_pkr: row.price_pkr,
    image_url: row.image_url,
    top_review: row.top_review || 'Top-rated customer favorite at NEON Store.',
    review_author: row.review_author || 'Verified Buyer',
  }));

  const top3SetA = topRows.slice(0, 3);
  const top3SetB = topRows.length >= 6 ? topRows.slice(3, 6) : topRows.slice(0, 3);

  const campaigns = [
    {
      title: '3-Day Top Rated Stationery Showcase — Cycle #15',
      platform: 'Instagram & Facebook',
      top: top3SetA,
      caption: `Pakistan’s highest-rated stationery & desk essentials are in stock now at NEON Store! ${top3SetA
        .map((p, idx) => `${idx + 1}. ${p.name} (${p.rating.toFixed(2)}★)`)
        .join(' ')}. Order online or via WhatsApp with fast TCS Express delivery nationwide.`,
      hashtags: '#NEONStore #StationeryPakistan #DeskEssentials #KarobarRedefined #TCSExpress',
      status: 'sent',
      scheduled_for: 'Every 3 Days (Auto Cycle)',
      published: false,
    },
    {
      title: 'Weekend Study & Engineering Essentials Spotlight',
      platform: 'Instagram Reels & Facebook',
      top: top3SetB,
      caption: `Upgrade your daily study & engineering workflow: ${top3SetB
        .map((p) => p.name)
        .join(', ')} — all in stock with live TCS Express tracking.`,
      hashtags: '#NEONStationery #EngineeringPads #StudyEssentials #NEONStore',
      status: 'sent',
      scheduled_for: 'Scheduled Next Cycle',
      published: false,
    },
    {
      title: '3-Day Top Rated Stationery Showcase — Cycle #14',
      platform: 'Instagram & Facebook',
      top: top3SetA,
      caption:
        'Upgrade your daily notes with our customer-favorite gel pens, hardcover registers, and drafting tools. Verified 4.8+ star reviews nationwide!',
      hashtags: '#NEONKarobar #StationeryLovers #TCSExpress',
      status: 'published',
      scheduled_for: '3 Days Ago',
      published: true,
    },
    {
      title: '3-Day Top Rated Stationery Showcase — Cycle #13',
      platform: 'Facebook & Instagram Carousel',
      top: top3SetB,
      caption:
        'Precision pens, archival paper registers, and desk accessories delivered to your doorstep via TCS. Message us in English or Urdu on WhatsApp for instant booking.',
      hashtags: '#NEONStore #StationeryDelivery #PakistanStudents',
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
  const attendanceDates = [
    { date: today, leaveFrom: 10 },
    { date: '2026-12-10', leaveFrom: 11 },
    { date: '2026-12-09', leaveFrom: 10 },
    { date: '2026-11-28', leaveFrom: 11 },
    { date: '2026-11-15', leaveFrom: 9 },
    { date: '2026-10-20', leaveFrom: 10 },
    { date: '2025-12-11', leaveFrom: 11 },
    { date: '2025-11-18', leaveFrom: 10 },
  ];

  for (const d of attendanceDates) {
    for (let i = 0; i < staffList.length; i++) {
      const isLeave = i >= d.leaveFrom;
      await pool.query(
        `INSERT INTO attendance (staff_id, staff_name, check_in_time, method, confidence_score, status, date_str)
         VALUES ($1,$2,$3::timestamptz,$4,$5,$6,$7)`,
        [
          staffIds[i],
          staffList[i][1],
          `${d.date}T09:${String(10 + i * 2).padStart(2, '0')}:00Z`,
          isLeave ? 'Approved Leave' : 'Face Recognition',
          isLeave ? 100.0 : Number((97.2 + (i % 6) * 0.4).toFixed(2)),
          isLeave ? 'On Leave' : 'Present',
          d.date,
        ]
      );
    }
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
