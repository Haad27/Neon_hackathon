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

  global.KarobarHiring = global.KarobarHiring || {};
  global.KarobarHiring.SampleData = {
    ROLE_TRAINING_CATEGORIES,
    getTrainingForRole,
    TRAINING_CURRICULUM: ROLE_TRAINING_CATEGORIES['Store & Operations Associate'].modules
  };
})(window);
