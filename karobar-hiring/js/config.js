/**
 * Karobar People — Hiring, Training & Onboarding Configuration
 *
 * Tailored for Pakistani SMBs ("Karobar, Redefined.") across Retail,
 * Delivery/Logistics, Customer Support, and Inventory Operations.
 */
(function (global) {
  'use strict';

  const env = global.__ENV__ || {};

  const HiringConfig = {
    companyName: 'Karobar SMB',
    defaultGeminiModel: 'gemini-3.5-flash-lite',
    geminiApiKey: env.GEMINI_API_KEY || '',
    externalAdminApiUrl: env.ADMIN_API_BASE_URL || 'https://neon-hackathon.onrender.com/api',
    attendanceApiUrl: env.ATTENDANCE_API_BASE_URL || 'https://neon-hackathon.onrender.com/api',
    defaultRubric: {
      targetRole: 'Store & Operations Associate',
      requiredSkills: ['inventory', 'customer service', 'pos', 'whatsapp', 'excel', 'urdu', 'cash handling'],
      minYearsExperience: 1,
      passingAtsScore: 70
    },
    roleRubrics: {
      'Store & Operations Associate': ['pos', 'cash handling', 'customer service', 'inventory', 'urdu', 'whatsapp', 'excel'],
      'Delivery & Logistics Coordinator': ['delivery', 'logistics', 'route', 'cod', 'tcs', 'dispatch', 'tracking', 'urdu'],
      'Customer Support & WhatsApp Lead': ['whatsapp', 'customer service', 'urdu', 'roman urdu', 'complaints', 'follow-up', 'orders'],
      'Inventory & Warehouse Assistant': ['inventory', 'stock', 'excel', 'sku', 'warehouse', 'receiving', 'audit']
    }
  };

  global.KarobarHiring = global.KarobarHiring || {};
  global.KarobarHiring.Config = HiringConfig;
})(window);
