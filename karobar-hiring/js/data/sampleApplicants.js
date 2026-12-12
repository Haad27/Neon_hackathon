/**
 * Role-Categorized Training Courses (Coursera-Style Video & Module Curriculum)
 * Categorized by job type for Pakistani SMB teams.
 */
(function (global) {
  'use strict';

  const ROLE_TRAINING_CATEGORIES = {
    'Store & Operations Associate': {
      category: 'Retail & Store Operations',
      modules: [
        { day: 1, title: 'Karobar Storefront & Customer Welcome', duration: '10 min video', platform: 'Karobar Academy' },
        { day: 2, title: 'POS Billing & Cash Handling', duration: '15 min video', platform: 'Coursera · Retail Ops' },
        { day: 3, title: 'Daily Stock & Shelf Management', duration: '12 min video', platform: 'Karobar Academy' },
        { day: 4, title: 'WhatsApp Order Confirmation', duration: '8 min video', platform: 'Karobar Academy' },
        { day: 5, title: 'Handling Returns & Exchanges', duration: '14 min video', platform: 'Coursera · Service' },
        { day: 6, title: 'Shift Handover & Closing', duration: '10 min video', platform: 'Karobar Academy' },
        { day: 7, title: 'Store Operations Assessment', duration: '15 min quiz', platform: 'Karobar Academy' }
      ]
    },
    'Delivery & Logistics Coordinator': {
      category: 'Delivery & Logistics',
      modules: [
        { day: 1, title: 'Dispatch & Courier Workflow (TCS/Leopards)', duration: '12 min video', platform: 'Karobar Academy' },
        { day: 2, title: 'Route Planning & Same-Day Delivery', duration: '16 min video', platform: 'Coursera · Supply Chain' },
        { day: 3, title: 'Cash on Delivery (COD) Reconciliation', duration: '14 min video', platform: 'Karobar Academy' },
        { day: 4, title: 'Live Parcel Tracking & Updates', duration: '10 min video', platform: 'Karobar Academy' },
        { day: 5, title: 'Failed Delivery & Return Handling', duration: '12 min video', platform: 'Coursera · Logistics' },
        { day: 6, title: 'Rider Coordination via WhatsApp', duration: '9 min video', platform: 'Karobar Academy' },
        { day: 7, title: 'Logistics Final Assessment', duration: '15 min quiz', platform: 'Karobar Academy' }
      ]
    },
    'Customer Support & WhatsApp Lead': {
      category: 'Customer Support & WhatsApp',
      modules: [
        { day: 1, title: 'Urdu & Roman Urdu Customer Etiquette', duration: '11 min video', platform: 'Karobar Academy' },
        { day: 2, title: 'Managing High-Volume WhatsApp Chats', duration: '14 min video', platform: 'Coursera · CX' },
        { day: 3, title: 'Order Status & After-Sales Follow-Up', duration: '12 min video', platform: 'Karobar Academy' },
        { day: 4, title: 'De-escalating Customer Complaints', duration: '15 min video', platform: 'Coursera · Communication' },
        { day: 5, title: 'Converting Inquiries into Orders', duration: '10 min video', platform: 'Karobar Academy' },
        { day: 6, title: 'CRM & Ticket Logging Basics', duration: '10 min video', platform: 'Karobar Academy' },
        { day: 7, title: 'Customer Support Assessment', duration: '15 min quiz', platform: 'Karobar Academy' }
      ]
    },
    'Inventory & Warehouse Assistant': {
      category: 'Inventory & Warehouse',
      modules: [
        { day: 1, title: 'Stock Intake & Supplier Verification', duration: '12 min video', platform: 'Karobar Academy' },
        { day: 2, title: 'SKU Labeling & Shelf Organization', duration: '15 min video', platform: 'Coursera · Warehousing' },
        { day: 3, title: 'Excel & Digital Stock Sheets', duration: '18 min video', platform: 'Coursera · Excel' },
        { day: 4, title: 'Low-Stock Alerts & Reordering', duration: '10 min video', platform: 'Karobar Academy' },
        { day: 5, title: 'Damage & Expiry Audits', duration: '12 min video', platform: 'Karobar Academy' },
        { day: 6, title: 'Packing & Dispatch Prep', duration: '10 min video', platform: 'Karobar Academy' },
        { day: 7, title: 'Inventory Final Assessment', duration: '15 min quiz', platform: 'Karobar Academy' }
      ]
    }
  };

  function getTrainingForRole(roleApplied) {
    const r = (roleApplied || '').toLowerCase();
    if (r.includes('deliver') || r.includes('logistic') || r.includes('rider') || r.includes('courier')) {
      return ROLE_TRAINING_CATEGORIES['Delivery & Logistics Coordinator'];
    }
    if (r.includes('support') || r.includes('whatsapp') || r.includes('customer')) {
      return ROLE_TRAINING_CATEGORIES['Customer Support & WhatsApp Lead'];
    }
    if (r.includes('inventory') || r.includes('warehouse') || r.includes('stock')) {
      return ROLE_TRAINING_CATEGORIES['Inventory & Warehouse Assistant'];
    }
    return ROLE_TRAINING_CATEGORIES['Store & Operations Associate'];
  }

  /**
   * Sample candidates (same shape as Neon DB `candidates` rows) shown when the
   * Admin API is unreachable (e.g. Render cold start) so the portal is never empty.
   * Mirrors the seed data in the main Admin dashboard.
   */
  const T = (n) => Array.from({ length: 7 }, (_, i) => i < n);
  const SAMPLE_CANDIDATES = [
    { id: 1, name: 'Kamran Malik', phone: '+92-300-1110201', email: 'kamran@neonstore.pk', role_applied: 'AI Operations & Support Associate', cv_text: 'BSCS. 2 years customer support with WhatsApp Business and CRM tools.', ai_score: 94, ai_summary: 'Strong support background with automation exposure. Excellent Urdu/English communication.', ai_strengths_json: ['WhatsApp Business', 'Customer Service', 'CRM', 'Urdu'], ai_gaps_json: ['Excel Pivot Tables'], stage: 'HIRING_REVIEW', training_progress_json: T(0) },
    { id: 2, name: 'Mariam Aslam', phone: '+92-300-1110202', email: 'mariam@neonstore.pk', role_applied: 'Content Creator & Growth Specialist', cv_text: 'BS Media Studies. Runs Instagram & TikTok pages for local brands.', ai_score: 92, ai_summary: 'Proven social content creator with measurable growth for SMB brands.', ai_strengths_json: ['Content Creation', 'Instagram', 'TikTok', 'Canva'], ai_gaps_json: ['Paid Ads'], stage: 'TRAINING', training_progress_json: T(3) },
    { id: 3, name: 'Mehwish Akram', phone: '+92-300-1110203', email: 'mehwish@neonstore.pk', role_applied: 'Social Media & Growth Lead', cv_text: '4 years social media management for retail chains.', ai_score: 91, ai_summary: 'Completed training and onboarded to the growth team.', ai_strengths_json: ['Social Media', 'Analytics', 'Campaigns'], ai_gaps_json: [], stage: 'ONBOARDED', training_progress_json: T(7) },
    { id: 4, name: 'Zain ul Abideen', phone: '+92-300-1110204', email: 'zain@neonstore.pk', role_applied: 'Spatial Hardware Specialist', cv_text: 'Electronics diploma. 3 years device repair and setup.', ai_score: 89, ai_summary: 'Finished all training modules; awaiting final onboarding.', ai_strengths_json: ['Hardware Repair', 'Device Setup', 'Diagnostics'], ai_gaps_json: ['POS'], stage: 'TRAINING_COMPLETE', training_progress_json: T(7) },
    { id: 5, name: 'Hassan Raza', phone: '+92-300-1110205', email: 'hassan@neonstore.pk', role_applied: 'Warehouse & TCS Logistics Specialist', cv_text: '3 years dispatch with TCS and Leopards, COD reconciliation.', ai_score: 86, ai_summary: 'Experienced logistics coordinator familiar with TCS booking and COD.', ai_strengths_json: ['TCS', 'Dispatch', 'COD', 'Tracking'], ai_gaps_json: ['Excel'], stage: 'TRAINING', training_progress_json: T(4) },
    { id: 6, name: 'Aqsa Tariq', phone: '+92-300-1110206', email: 'aqsa@neonstore.pk', role_applied: 'Customer Care Executive', cv_text: 'Call center agent, 2 years, Roman Urdu chat support.', ai_score: 84, ai_summary: 'Calm complaint handler with strong chat support experience.', ai_strengths_json: ['Customer Service', 'Complaints', 'Roman Urdu'], ai_gaps_json: ['CRM'], stage: 'TRAINING', training_progress_json: T(2) },
    { id: 7, name: 'Bilal Tariq', phone: '+92-300-1110207', email: 'bilal@neonstore.pk', role_applied: 'Inventory & Warehouse Associate', cv_text: 'Stock keeper, 2 years, SKU labeling and Excel stock sheets.', ai_score: 80, ai_summary: 'Solid inventory fundamentals; good fit for warehouse operations.', ai_strengths_json: ['Inventory', 'SKU', 'Excel', 'Stock Audit'], ai_gaps_json: ['Dispatch'], stage: 'HIRING_REVIEW', training_progress_json: T(0) },
    { id: 8, name: 'Rida Batool', phone: '+92-300-1110208', email: 'rida@neonstore.pk', role_applied: 'Junior Hardware Technician', cv_text: 'Fresh DAE graduate, internship at mobile repair shop.', ai_score: 68, ai_summary: 'Entry-level candidate with basic repair skills; needs training.', ai_strengths_json: ['Mobile Repair', 'Soldering'], ai_gaps_json: ['Customer Service', 'Experience'], stage: 'HIRING_REVIEW', training_progress_json: T(0) },
    { id: 9, name: 'Hafsa Nadeem', phone: '+92-300-1110112', email: 'hafsa@neonstore.pk', role_applied: 'People & Training Coordinator', cv_text: 'MBA HR. 3 years onboarding tech retail staff and building SOP academies.', ai_score: 95, ai_summary: 'Completed all academy modules and officially onboarded to the NEON HR team.', ai_strengths_json: ['Staff Onboarding', 'SOP Training Design', 'Attendance Ops'], ai_gaps_json: [], stage: 'ONBOARDED', training_progress_json: T(7) },
    { id: 10, name: 'Asadullah Khan', phone: '+92-300-1110210', email: 'asad@neonstore.pk', role_applied: 'Apple & Mac Technician', cv_text: '5 years Apple device servicing.', ai_score: 93, ai_summary: 'Senior Apple technician, onboarded to service desk.', ai_strengths_json: ['macOS', 'iPhone Repair', 'Diagnostics'], ai_gaps_json: [], stage: 'ONBOARDED', training_progress_json: T(7) }
  ];

  const SAMPLE_STAFF = [
    { id: 1, employee_code: 'EMP-101', name: 'Zeeshan Haider', role: 'Store Operations Lead', department: 'Operations', onboarded_from_candidate_id: null },
    { id: 2, employee_code: 'EMP-102', name: 'Maham Tariq', role: 'Customer AI Specialist', department: 'Support', onboarded_from_candidate_id: null },
    { id: 3, employee_code: 'EMP-103', name: 'Fawad Ahmed', role: 'Inventory Analyst', department: 'Warehouse', onboarded_from_candidate_id: null },
    { id: 4, employee_code: 'EMP-104', name: 'Amina Javed', role: 'Logistics Coordinator', department: 'Logistics', onboarded_from_candidate_id: null },
    { id: 5, employee_code: 'EMP-105', name: 'Omar Farooq', role: 'Sales Associate', department: 'Retail', onboarded_from_candidate_id: null },
    { id: 6, employee_code: 'EMP-106', name: 'Nida Salman', role: 'Inventory Coordinator', department: 'Warehouse', onboarded_from_candidate_id: null }
  ];

  global.KarobarHiring = global.KarobarHiring || {};
  global.KarobarHiring.SampleData = {
    ROLE_TRAINING_CATEGORIES,
    getTrainingForRole,
    SAMPLE_CANDIDATES,
    SAMPLE_STAFF,
    TRAINING_CURRICULUM: ROLE_TRAINING_CATEGORIES['Store & Operations Associate'].modules
  };
})(window);
