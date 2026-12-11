import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutGrid,
  Package,
  MessageSquare,
  Megaphone,
  Users,
  Briefcase,
  Search,
  Send,
  Sparkles,
  Download,
  CheckCircle2,
  XCircle,
  ExternalLink,
  RefreshCw,
  Mic,
  FileText,
  Star,
  TrendingUp,
  Copy,
  Check,
  GraduationCap,
  UserCheck,
  ChevronRight,
  Bell,
  ArrowUpRight,
  SlidersHorizontal,
  Sun,
  Moon,
  Upload,
  Menu,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  AreaChart,
  Area,
  CartesianGrid,
} from 'recharts';

import productAssetsData from './productAssets.json';

const PRODUCT_ASSETS = productAssetsData as Record<string, string>;

const API = (import.meta as unknown as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL || '/api';

function resolveAssetUrl(url?: string | null, fallbackName?: string | null): string {
  const raw = (url || '').trim();
  if (raw.startsWith('/product-assets/')) {
    return raw;
  }
  if (raw.startsWith('/api/product-assets/')) {
    return `/product-assets/${raw.slice('/api/product-assets/'.length)}`;
  }

  if (raw) {
    const withoutQuery = raw.split('?')[0].split('#')[0];
    const lastSeg = withoutQuery.split('/').filter(Boolean).pop() || '';
    let decoded = lastSeg.toLowerCase();
    try {
      decoded = decodeURIComponent(lastSeg).toLowerCase();
    } catch {
      // keep raw lowercased segment
    }
    if (decoded) {
      if (PRODUCT_ASSETS[decoded]) return PRODUCT_ASSETS[decoded];
      const dotIdx = decoded.lastIndexOf('.');
      const base = dotIdx > 0 ? decoded.slice(0, dotIdx) : decoded;
      if (PRODUCT_ASSETS[base]) return PRODUCT_ASSETS[base];
    }
  }

  if (fallbackName && fallbackName.trim()) {
    const norm = fallbackName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (norm && PRODUCT_ASSETS[norm]) {
      return PRODUCT_ASSETS[norm];
    }
  }

  if (raw.startsWith('/api/') && API.startsWith('http')) {
    return `${API}${raw.slice(4)}`;
  }
  if (raw.startsWith('/uploads/') && API.startsWith('http')) {
    return `${API.replace(/\/api\/?$/, '')}${raw}`;
  }
  return raw;
}

type Tab = 'overview' | 'inventory' | 'marketing' | 'attendance' | 'hiring' | 'whatsapp';

interface Overview {
  products: { total_products: number; total_stock: number; low_stock: number; avg_rating: number };
  orders: {
    total_orders: number;
    revenue_pkr: number;
    profit_pkr: number;
    margin_pct: number;
    avg_order_value_pkr: number;
    revenue_by_city: Array<{ city: string; revenue_pkr: number; orders_count: number }>;
  };
  reviews: { total_reviews: number; avg_review_rating: number };
  whatsapp: { pending_wa: number };
  staff: { total_staff: number; present_today: number; on_leave_today: number };
  marketing: { pending_campaigns: number; published_campaigns: number };
  candidates: { pending_hiring: number; in_training: number; ready_onboard: number; onboarded: number };
  greenApi: { connected: boolean; stateInstance: string; groupChatId: string | null };
}

interface Product {
  id: number;
  name: string;
  category: string;
  price_pkr: number;
  stock: number;
  rating: number;
  review_count: number;
  image_url?: string;
}

interface ReviewItem {
  id: number;
  product_name: string;
  product_category: string;
  customer_name: string;
  rating: number;
  comment: string;
  source: string;
}

interface Order {
  id: number;
  order_number: string;
  customer_name: string;
  city: string;
  total_pkr: number;
  status: string;
  source: string;
  tcs_tracking_id: string;
}

interface WaMessage {
  id: number;
  sender_name: string;
  message_type: string;
  raw_text: string;
  transcript: string | null;
  media_url?: string | null;
  detected_intent: string;
  ai_draft_reply: string;
  status: string;
}

interface Campaign {
  id: number;
  title: string;
  platform: string;
  top_products_json: Array<{
    name: string;
    rating: number;
    price_pkr: number;
    image_url: string;
    top_review?: string;
    review_author?: string;
  }>;
  caption: string;
  hashtags: string;
  status: string;
  scheduled_for: string;
  published_at?: string | null;
}

interface StaffMember {
  id: number;
  employee_code: string;
  name: string;
  role: string;
  department: string;
  email: string;
  phone: string;
  status: string;
  onboarded_from_candidate_id: number | null;
}

interface AttendanceRecord {
  id: number;
  staff_name: string;
  date_str: string;
  check_in_time: string;
  method: string;
  confidence_score: number;
  status: string;
}

interface Candidate {
  id: number;
  name: string;
  email: string;
  phone: string;
  role_applied: string;
  cv_text: string;
  ai_score: number;
  ai_summary: string;
  ai_strengths_json: string[];
  ai_gaps_json: string[];
  stage: 'HIRING_REVIEW' | 'TRAINING' | 'TRAINING_COMPLETE' | 'ONBOARDED' | 'REJECTED';
  training_progress_json: boolean[];
  training_score: number;
}

const COURSE_NAMES = [
  'Hardware & VR SOPs',
  'Bilingual Support',
  'TCS Dispatch & COD',
  'AI & Compliance',
];

const MONTHLY_SALES = [
  { month: 'Jul', revenue: 2150, profit: 602 },
  { month: 'Aug', revenue: 2840, profit: 795 },
  { month: 'Sep', revenue: 2590, profit: 725 },
  { month: 'Oct', revenue: 3420, profit: 958 },
  { month: 'Nov', revenue: 3980, profit: 1114 },
  { month: 'Dec', revenue: 4712, profit: 1319 },
];

function badgeClass(status: string, isDark: boolean) {
  const s = status.toLowerCase();
  if (s.includes('deliver') || s.includes('present') || s.includes('publish') || s.includes('sent') || s.includes('onboard')) {
    return isDark ? 'bg-white text-black font-semibold' : 'bg-[#0d0d0f] text-white';
  }
  if (s.includes('transit') || s.includes('out for') || s.includes('pick')) {
    return isDark ? 'bg-zinc-800 text-zinc-100 border border-zinc-700' : 'bg-zinc-200/80 text-zinc-900';
  }
  if (s.includes('leave') || s.includes('pending') || s.includes('book')) {
    return isDark ? 'bg-zinc-800/80 text-zinc-300 border border-zinc-700/80' : 'bg-zinc-100 text-zinc-700 border border-zinc-300';
  }
  if (s.includes('reject')) {
    return isDark ? 'bg-rose-500/15 text-rose-300' : 'bg-rose-50 text-rose-700 border border-rose-200';
  }
  return isDark ? 'bg-zinc-800/70 text-zinc-300' : 'bg-zinc-100 text-zinc-600';
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem('neon-admin-theme-v2');
      return saved === 'light' || saved === 'dark' ? saved : 'light';
    } catch {
      return 'light';
    }
  });
  const isDark = theme === 'dark';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem('neon-admin-theme-v2', theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme, isDark]);

  const t = isDark
    ? {
        shell: 'mono-canvas-dark text-zinc-100',
        sidebar: 'border-white/[0.08] bg-[#121215]/90 backdrop-blur-2xl shadow-[0_12px_40px_rgba(0,0,0,0.45)]',
        header: 'border-white/[0.07] bg-transparent',
        card: 'border-white/[0.09] bg-[#141417]/85 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.35)]',
        glassCard: 'border-white/[0.1] bg-white/[0.05] backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.3)]',
        heroCard: 'border-white/[0.14] bg-white text-[#0d0d0f] shadow-[0_12px_36px_rgba(0,0,0,0.45)]',
        heroMuted: 'text-zinc-500',
        heroIconBox: 'bg-zinc-900 text-white',
        heroPill: 'bg-zinc-900 text-white',
        recessed: 'border-white/[0.08] bg-[#0b0b0d]',
        recessedSubtle: 'border-white/[0.08] bg-white/[0.03]',
        toggleTrack: 'border-white/[0.1] bg-[#141417]/90',
        iconBox: 'bg-white/[0.08] text-zinc-100',
        heading: 'text-white',
        body: 'text-zinc-300',
        bodyStrong: 'text-zinc-100',
        muted: 'text-zinc-400',
        subtle: 'text-zinc-500',
        border: 'border-white/[0.08]',
        borderNav: 'border-white/[0.08]',
        divide: 'divide-white/[0.08]',
        divideSoft: 'divide-white/[0.06]',
        navActive: 'bg-white text-[#0d0d0f] shadow-sm font-semibold',
        navInactive: 'text-zinc-400 hover:bg-white/[0.06] hover:text-white',
        navIconActive: 'text-[#0d0d0f]',
        navIconInactive: 'text-zinc-500',
        navBadge: 'bg-zinc-800 text-zinc-100',
        portalLink: 'border-white/[0.08] bg-white/[0.04] text-zinc-400 hover:border-white/25 hover:text-white',
        input: 'border-white/[0.1] bg-[#141417]/90 text-zinc-100 placeholder-zinc-500 focus:border-white/40',
        inputCard: 'border-white/[0.1] bg-[#141417] text-zinc-100 focus:border-white/40',
        iconBtn: 'border-white/[0.1] bg-[#141417]/90 text-zinc-300 hover:border-white/25 hover:text-white',
        syncBtn: 'border-white bg-white text-[#0d0d0f] hover:bg-zinc-200 font-semibold shadow-sm',
        primaryBtn: 'bg-white text-[#0d0d0f] hover:bg-zinc-200 font-semibold',
        tabActive: 'bg-white text-[#0d0d0f] font-semibold shadow-sm',
        accent: 'text-white',
        accentBadge: 'bg-white/[0.1] text-white border border-white/[0.12]',
        ceoBadge: 'bg-white/[0.12] text-white',
        emerald: 'text-zinc-200',
        emeraldPill: 'bg-white/[0.1] text-white',
        amber: 'text-zinc-300',
        amberPill: 'bg-zinc-800 text-zinc-300',
        rosePill: 'bg-rose-500/15 text-rose-300',
        roseBtn: 'border-white/[0.1] text-rose-400 hover:bg-rose-500/10',
        starFill: 'fill-white text-white',
        skeleton: 'bg-white/[0.06]',
        tabInactive: 'text-zinc-400 hover:text-white',
        outlineBtn: 'border-white/[0.14] text-zinc-200 hover:bg-white/[0.06]',
        outlineBtnSubtle: 'border-white/[0.12] text-zinc-300 hover:bg-white/[0.06] hover:text-white',
        outlineBtnLight: 'border-white/[0.14] bg-[#141417] text-white hover:border-white/35',
        outlineBtnCard: 'border-white/[0.14] bg-[#141417] text-white hover:border-white/35',
        stickyHead: 'bg-[#141417] border-white/[0.08] text-zinc-400',
        cvBtn: 'border-white/[0.14] bg-white/[0.05] text-white hover:border-white/40',
        cvBtnSecondary: 'border-white/[0.12] text-zinc-300 hover:text-white',
        coursePassed: 'border-white/25 bg-white/10 text-white',
        coursePending: 'border-white/[0.08] bg-white/[0.03] text-zinc-400',
        toast: 'border-white/[0.14] bg-[#141417] text-white shadow-2xl',
      }
    : {
        shell: 'mono-canvas-light text-[#0d0d0f]',
        sidebar: 'border-white bg-white shadow-[0_10px_36px_rgba(0,0,0,0.08)]',
        header: 'border-transparent bg-transparent',
        card: 'border-white/75 bg-white/45 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.06)]',
        glassCard: 'border-white/75 bg-white/25 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.06)]',
        heroCard: 'border-black bg-[#000000] text-white shadow-[0_14px_36px_rgba(0,0,0,0.22)]',
        heroMuted: 'text-zinc-400',
        heroIconBox: 'bg-white/15 text-white',
        heroPill: 'bg-white/15 text-white',
        recessed: 'border-black/[0.07] bg-black/[0.03]',
        recessedSubtle: 'border-black/[0.06] bg-white/60',
        toggleTrack: 'border-white/80 bg-white/75 backdrop-blur-md shadow-sm',
        iconBox: 'bg-zinc-100 text-[#0d0d0f]',
        heading: 'text-[#0d0d0f]',
        body: 'text-zinc-600',
        bodyStrong: 'text-zinc-900',
        muted: 'text-zinc-500',
        subtle: 'text-zinc-400',
        border: 'border-black/[0.08]',
        borderNav: 'border-black/[0.06]',
        divide: 'divide-black/[0.07]',
        divideSoft: 'divide-black/[0.05]',
        navActive: 'bg-[#0d0d0f] text-white shadow-[0_4px_14px_rgba(0,0,0,0.18)] font-semibold',
        navInactive: 'text-zinc-600 hover:bg-black/[0.04] hover:text-[#0d0d0f]',
        navIconActive: 'text-white',
        navIconInactive: 'text-zinc-500',
        navBadge: 'bg-zinc-200/90 text-zinc-900',
        portalLink: 'border-black/[0.08] bg-zinc-50/80 text-zinc-600 hover:border-black/25 hover:text-[#0d0d0f]',
        input: 'border-white/75 bg-white/50 backdrop-blur-md text-[#0d0d0f] placeholder-zinc-400 shadow-sm focus:border-black/40',
        inputCard: 'border-black/[0.1] bg-white text-zinc-900 focus:border-black/40',
        iconBtn: 'border-white/80 bg-white/90 text-zinc-700 shadow-sm hover:border-black/20 hover:text-[#0d0d0f]',
        syncBtn: 'border-[#0d0d0f] bg-[#0d0d0f] text-white hover:bg-zinc-800 font-medium shadow-sm',
        primaryBtn: 'bg-[#0d0d0f] text-white hover:bg-zinc-800 font-medium',
        tabActive: 'bg-[#0d0d0f] text-white font-medium shadow-sm',
        accent: 'text-[#0d0d0f]',
        accentBadge: 'bg-black/[0.06] text-[#0d0d0f] border border-black/[0.08]',
        ceoBadge: 'bg-black/[0.07] text-[#0d0d0f]',
        emerald: 'text-zinc-800 font-semibold',
        emeraldPill: 'bg-black/[0.06] text-[#0d0d0f]',
        amber: 'text-zinc-700',
        amberPill: 'bg-zinc-200/80 text-zinc-800',
        rosePill: 'bg-rose-50 text-rose-700',
        roseBtn: 'border-black/[0.1] text-rose-600 hover:bg-rose-50',
        starFill: 'fill-[#0d0d0f] text-[#0d0d0f]',
        skeleton: 'bg-white/60',
        tabInactive: 'text-zinc-500 hover:text-[#0d0d0f]',
        outlineBtn: 'border-black/[0.15] text-zinc-800 hover:bg-black/[0.04]',
        outlineBtnSubtle: 'border-black/[0.12] text-zinc-700 hover:bg-black/[0.04] hover:text-[#0d0d0f]',
        outlineBtnLight: 'border-white/75 bg-white/50 backdrop-blur-md text-zinc-900 hover:bg-white/75 hover:border-black/25',
        outlineBtnCard: 'border-white/75 bg-white/50 backdrop-blur-md text-zinc-900 hover:bg-white/75 hover:border-black/25',
        stickyHead: 'bg-transparent backdrop-blur-md border-black/[0.08] text-zinc-600',
        cvBtn: 'border-black/[0.15] bg-white text-[#0d0d0f] hover:border-black/50',
        cvBtnSecondary: 'border-black/[0.12] text-zinc-600 hover:text-[#0d0d0f]',
        coursePassed: 'border-black/20 bg-black/[0.06] text-[#0d0d0f]',
        coursePending: 'border-black/[0.08] bg-zinc-50 text-zinc-500',
        toast: 'border-black/10 bg-[#0d0d0f] text-white shadow-xl',
      };

  const chartGridColor = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)';
  const chartAxisColor = isDark ? '#a1a1aa' : '#52525b';
  const chartCursorFill = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
  const chartPrimaryColor = isDark ? '#ffffff' : '#0d0d0f';
  const chartSecondaryColor = isDark ? '#52525b' : '#a1a1aa';
  const chartTooltipStyle: React.CSSProperties = {
    backgroundColor: isDark ? '#141417' : '#0d0d0f',
    borderColor: isDark ? 'rgba(255,255,255,0.12)' : '#0d0d0f',
    borderRadius: '14px',
    fontSize: '12px',
    color: '#ffffff',
    boxShadow: '0 10px 28px rgba(0, 0, 0, 0.22)',
  };
  const chartTooltipItemStyle: React.CSSProperties = {
    color: '#e4e4e7',
  };
  const chartTooltipLabelStyle: React.CSSProperties = {
    color: '#ffffff',
    fontWeight: 600,
  };

  const [tab, setTab] = useState<Tab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [messages, setMessages] = useState<WaMessage[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [globalSearch, setGlobalSearch] = useState('');
  const [invView, setInvView] = useState<'stock' | 'reviews'>('stock');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [attFilter, setAttFilter] = useState<'All' | 'Present' | 'On Leave'>('All');
  const [attYear, setAttYear] = useState('All');
  const [attMonth, setAttMonth] = useState('All');
  const [attDay, setAttDay] = useState('All');
  const [hrStage, setHrStage] = useState<'hiring' | 'training' | 'onboarded'>('hiring');
  const [rosterFilter, setRosterFilter] = useState<'all' | 'existing' | 'new' | 'intermediate'>('all');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [draftEdits, setDraftEdits] = useState<Record<number, string>>({});
  const [showSim, setShowSim] = useState(false);
  const [simSender, setSimSender] = useState('Hamza Tariq');
  const [simType, setSimType] = useState<'text' | 'audio' | 'document'>('text');
  const [simText, setSimText] = useState('Assalam o Alaikum, Ray-Ban AI Glasses ki price kya hai?');
  const [simLoading, setSimLoading] = useState(false);
  const [syncingStore, setSyncingStore] = useState(false);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }

  async function refreshAll() {
    try {
      const [ov, pr, rv, or, wa, mk, at, st, ca] = await Promise.all([
        fetch(`${API}/admin/overview`).then((r) => r.json()),
        fetch(`${API}/products`).then((r) => r.json()),
        fetch(`${API}/reviews`).then((r) => r.json()),
        fetch(`${API}/orders`).then((r) => r.json()),
        fetch(`${API}/whatsapp/messages`).then((r) => r.json()),
        fetch(`${API}/marketing/campaigns`).then((r) => r.json()),
        fetch(`${API}/attendance`).then((r) => r.json()),
        fetch(`${API}/staff`).then((r) => r.json()),
        fetch(`${API}/candidates`).then((r) => r.json()),
      ]);
      setOverview(ov);
      setProducts(pr.products || []);
      setReviews(rv.reviews || []);
      setOrders(or.orders || []);
      setMessages(wa.messages || []);
      setCampaigns(mk.campaigns || []);
      setAttendance(at.attendance || []);
      setStaffList(st.staff || []);
      setCandidates(ca.candidates || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshAll();
    const timer = setInterval(refreshAll, 15000);
    return () => clearInterval(timer);
  }, []);

  async function approveWhatsApp(msg: WaMessage) {
    const replyText = (draftEdits[msg.id] ?? '').trim();
    if (!replyText) return;
    await fetch(`${API}/whatsapp/messages/${msg.id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ replyText }),
    });
    setDraftEdits((prev) => {
      const next = { ...prev };
      delete next[msg.id];
      return next;
    });
    notify(`Reply sent to ${msg.sender_name}`);
    await refreshAll();
  }

  async function simulateWhatsApp(e: React.FormEvent) {
    e.preventDefault();
    setSimLoading(true);
    try {
      await fetch(`${API}/whatsapp/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: simSender,
          text: simText,
          messageType: simType,
          hasCv: simType === 'document',
          cvText: simType === 'document' ? simText : undefined,
        }),
      });
      setShowSim(false);
      notify('Message routed by Gemini AI');
      await refreshAll();
    } finally {
      setSimLoading(false);
    }
  }

  async function generateCampaign() {
    await fetch(`${API}/marketing/generate`, { method: 'POST' });
    notify('Generated new Top 3 campaign');
    await refreshAll();
  }

  async function publishCampaign(id: number) {
    await fetch(`${API}/marketing/campaigns/${id}/publish`, { method: 'POST' });
    notify('Campaign published');
    await refreshAll();
  }

  async function syncStoreData() {
    setSyncingStore(true);
    try {
      const res = await fetch(`${API}/sync/asaan-karobar`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        notify(data.error || 'Store sync failed');
        return;
      }
      const s = data.synced || {};
      notify(`Synced ${s.products ?? 0} products, ${s.orders ?? 0} orders, ${s.shipments ?? 0} shipments`);
      await refreshAll();
    } catch {
      notify('Failed to reach backend sync endpoint');
    } finally {
      setSyncingStore(false);
    }
  }

  async function saveImageFile(url: string, filename: string, fallbackName?: string) {
    const resolvedUrl = resolveAssetUrl(url, fallbackName);
    try {
      const res = await fetch(resolvedUrl);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
    } catch {
      window.open(resolvedUrl, '_blank');
    }
  }

  async function saveAllCampaignImages(c: Campaign) {
    const count = (c.top_products_json || []).length;
    notify(`Downloading ${count} product images for IG / FB...`);
    for (let i = 0; i < count; i++) {
      const tp = c.top_products_json[i];
      const safe = tp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      await saveImageFile(tp.image_url, `${i + 1}-${safe}.jpg`, tp.name);
    }
  }

  function copyCampaign(c: Campaign) {
    const reviewsBlock = (c.top_products_json || [])
      .map((tp, idx) =>
        tp.top_review
          ? `${idx + 1}. ${tp.name} (${tp.rating}★): "${tp.top_review}" — ${tp.review_author || 'Verified Buyer'}`
          : `${idx + 1}. ${tp.name} (${tp.rating}★)`
      )
      .join('\n');
    const fullText = `${c.caption}\n\nCustomer Reviews:\n${reviewsBlock}\n\n${c.hashtags}`;
    navigator.clipboard?.writeText(fullText);
    setCopiedId(c.id);
    notify('Copied caption, customer reviews & hashtags');
    setTimeout(() => setCopiedId(null), 1800);
  }

  async function decideCandidate(id: number, decision: 'select_training' | 'reject', name: string) {
    await fetch(`${API}/candidates/${id}/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision }),
    });
    notify(decision === 'select_training' ? `${name} moved to Training` : `${name} declined`);
    await refreshAll();
  }

  async function onboardCandidate(id: number, name: string) {
    await fetch(`${API}/candidates/${id}/onboard`, { method: 'POST' });
    notify(`${name} onboarded to Staff`);
    await refreshAll();
  }

  async function uploadProductImage(productId: number, file: File) {
    const fd = new FormData();
    fd.append('image', file);
    const res = await fetch(`${API}/products/${productId}/image`, {
      method: 'POST',
      body: fd,
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      notify(data.error || 'Product image upload failed');
      return;
    }
    notify('Product image updated');
    await refreshAll();
  }

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map((p) => p.category)))],
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = globalSearch.toLowerCase();
    return products.filter((p) => {
      const matchCat = categoryFilter === 'All' || p.category === categoryFilter;
      const matchQ = !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [products, globalSearch, categoryFilter]);

  const attendanceYears = useMemo(
    () => ['All', ...Array.from(new Set(attendance.map((a) => a.date_str?.slice(0, 4)).filter(Boolean))).sort().reverse()],
    [attendance]
  );

  const attendanceDays = useMemo(() => {
    const monthNum = attMonth === 'All' ? 1 : Number(attMonth);
    const yearNum = attYear === 'All' ? new Date().getFullYear() : Number(attYear);
    const daysInMonth = attMonth === 'All' ? 31 : new Date(yearNum, monthNum, 0).getDate();
    return ['All', ...Array.from({ length: daysInMonth }, (_, i) => String(i + 1).padStart(2, '0'))];
  }, [attMonth, attYear]);

  const filteredAttendance = useMemo(
    () =>
      attendance.filter((a) => {
        const [y, m, d] = (a.date_str || '').split('-');
        if (attFilter !== 'All' && a.status !== attFilter) return false;
        if (attYear !== 'All' && y !== attYear) return false;
        if (attMonth !== 'All' && m !== attMonth) return false;
        if (attDay !== 'All' && d !== attDay) return false;
        return true;
      }),
    [attendance, attFilter, attYear, attMonth, attDay]
  );

  const filteredPresentCount = filteredAttendance.filter((a) => a.status === 'Present').length;
  const filteredLeaveCount = filteredAttendance.filter((a) => a.status === 'On Leave').length;

  const hiringList = candidates.filter((c) => c.stage === 'HIRING_REVIEW' || c.stage === 'REJECTED');
  const trainingList = candidates.filter((c) => c.stage === 'TRAINING' || c.stage === 'TRAINING_COMPLETE');
  const onboardedList = candidates.filter((c) => c.stage === 'ONBOARDED');

  const totalPending =
    (overview?.candidates.pending_hiring || 0) +
    (overview?.candidates.ready_onboard || 0) +
    (overview?.marketing.pending_campaigns || 0) +
    (overview?.whatsapp.pending_wa || 0);

  const targetProgress = 78.4; // Monthly profit target achievement %

  const navItems: Array<{ id: Tab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Dashboard', icon: <LayoutGrid className="h-[18px] w-[18px]" /> },
    { id: 'inventory', label: 'Store & Reviews', icon: <Package className="h-[18px] w-[18px]" /> },
    {
      id: 'marketing',
      label: '3-Day Marketing',
      icon: <Megaphone className="h-[18px] w-[18px]" />,
      badge: overview?.marketing.pending_campaigns,
    },
    { id: 'attendance', label: 'Staff Attendance', icon: <Users className="h-[18px] w-[18px]" /> },
    {
      id: 'hiring',
      label: 'Hiring & Training',
      icon: <Briefcase className="h-[18px] w-[18px]" />,
      badge: hiringList.length + trainingList.length,
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp Inbox',
      icon: <MessageSquare className="h-[18px] w-[18px]" />,
      badge: messages.filter((m) => m.status !== 'sent').length,
    },
  ];

  const cityChartData = useMemo(
    () =>
      (overview?.orders.revenue_by_city || []).map((c) => ({
        city: c.city,
        revenue: Math.round(c.revenue_pkr / 1000),
        profit: Math.round((c.revenue_pkr * 0.28) / 1000),
      })),
    [overview]
  );

  return (
    <div className={`relative flex h-[100dvh] w-full overflow-hidden transition-colors duration-200 ${t.shell}`}>
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Floating Monochrome Sidebar (Slide-over drawer on mobile/tablet, docked on laptop/desktop) */}
      <aside
        className={`fixed inset-y-3 left-3 z-50 flex w-[264px] max-w-[calc(100vw-24px)] shrink-0 flex-col justify-between rounded-[24px] border px-4 py-5 transition-transform duration-200 ease-out lg:static lg:m-3 lg:mr-0 lg:w-[232px] xl:w-[252px] lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-[120%]'
        } ${t.sidebar}`}
      >
        <div className="space-y-6 overflow-y-auto pr-0.5">
          {/* Logo */}
          <div className="flex items-center justify-between gap-2 px-2.5">
            <div className="flex items-center gap-3">
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold shadow-sm ${isDark ? 'bg-white text-[#0d0d0f]' : 'bg-[#0d0d0f] text-white'}`}>
                AK
              </div>
              <span className={`text-[19px] font-bold tracking-tight ${t.heading}`}>Asaan Karobar</span>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className={`flex h-8 w-8 items-center justify-center rounded-lg lg:hidden ${t.iconBtn}`}
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* MENU Section */}
          <div>
            <p className={`mb-2.5 px-3 text-[11px] font-medium uppercase tracking-wider ${t.subtle}`}>
              Menu
            </p>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-[14px] font-medium transition-all ${
                      active ? t.navActive : t.navInactive
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <span className={active ? t.navIconActive : t.navIconInactive}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </span>
                    {item.badge ? (
                      <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${t.navBadge}`}>
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Connected Portals Footer */}
        <div className={`space-y-3 border-t pt-4 ${t.borderNav}`}>
          <p className={`px-2 text-[11px] font-medium uppercase tracking-wider ${t.subtle}`}>
            Websites
          </p>
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {[
              { label: 'Storefront', url: 'https://neon-ecommerce-phi.vercel.app/' },
              { label: 'TCS Courier', url: 'https://tcs-service-beta.vercel.app/' },
              { label: 'Staff Kiosk', url: 'https://asaan-karobar-attendance.vercel.app/' },
              { label: 'Careers', url: 'https://asaan-karobar-hiring.vercel.app/' },
            ].map((p) => (
              <a
                key={p.label}
                href={p.url}
                target="_blank"
                rel="noreferrer"
                className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] transition ${t.portalLink}`}
              >
                <span>{p.label}</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0 h-[100dvh] overflow-hidden">
        {/* Top Header */}
        <header className={`flex h-16 sm:h-[72px] shrink-0 items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5 lg:px-6 transition-colors duration-200 ${t.header}`}>
          <div className="flex flex-1 items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition lg:hidden ${t.iconBtn}`}
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="relative flex-1 max-w-xs sm:max-w-sm lg:w-80 xl:w-96 min-w-0">
              <Search className="absolute left-3.5 sm:left-4 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  if (e.target.value && tab === 'overview') setTab('inventory');
                }}
                placeholder="Search products, orders, staff..."
                className={`w-full rounded-full border py-2 pl-9 sm:pl-10 pr-3 sm:pr-4 text-xs sm:text-sm outline-none transition ${t.input}`}
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            {/* Day / Night Theme Toggle */}
            <button
              type="button"
              onClick={() => {
                const next = isDark ? 'light' : 'dark';
                setTheme(next);
                notify(next === 'dark' ? 'Switched to Night Mode' : 'Switched to Day Mode');
              }}
              aria-label={isDark ? 'Switch to Day Mode' : 'Switch to Night Mode'}
              title={isDark ? 'Switch to Day Mode' : 'Switch to Night Mode'}
              className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${t.iconBtn}`}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              onClick={syncStoreData}
              disabled={syncingStore}
              className={`flex items-center justify-center gap-1.5 rounded-full border h-9 w-9 md:h-auto md:w-auto md:px-4 md:py-2 text-xs transition disabled:opacity-50 ${t.syncBtn}`}
              title="Pull latest products, orders & TCS shipments from asaan-karobar"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingStore ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">{syncingStore ? 'Syncing...' : 'Sync Store'}</span>
            </button>

            <button
              onClick={() => setTab('hiring')}
              className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition ${t.iconBtn}`}
              title="Pending approvals"
            >
              <Bell className="h-4 w-4" />
              {totalPending > 0 && (
                <span className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ${isDark ? 'bg-white' : 'bg-[#0d0d0f]'}`} />
              )}
            </button>
          </div>
        </header>

        {/* Workspace */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6">
          <div className="mx-auto w-full max-w-[1440px] space-y-4 sm:space-y-6">
            {loading ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className={`h-32 animate-pulse rounded-2xl ${t.skeleton}`} />
                ))}
              </div>
            ) : (
              <>
                {/* TAB 1: DASHBOARD (Monochrome Black / Transparent Glass / White Reference Layout) */}
                {tab === 'overview' && (
                  <div className="space-y-6">
                    {/* Top Row: Left (Pure Black Overall Info) | Middle (Transparent Glass Dual Area Graph) | Right (Pure White Month Progress) */}
                    <div className="grid gap-4 sm:gap-5 md:grid-cols-2 xl:grid-cols-12">
                      {/* Left: Pure Black Hero Card ("Overall Information") */}
                      <div className={`md:col-span-1 xl:col-span-4 flex flex-col justify-between rounded-[24px] border p-4 sm:p-5 ${t.heroCard}`}>
                        <div>
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-medium tracking-tight opacity-90">Overall information</h3>
                            <span className={`inline-flex items-center gap-0.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${t.heroPill}`}>
                              <ArrowUpRight className="h-3 w-3" /> +14.2%
                            </span>
                          </div>

                          <div className="mt-4 grid grid-cols-2 items-center gap-3">
                            <div>
                              <p className="text-2xl font-bold tracking-tight tabular-nums">
                                {((overview?.orders.revenue_pkr || 0) / 1000).toFixed(0)}k
                              </p>
                              <p className={`mt-0.5 text-[11px] leading-tight ${t.heroMuted}`}>
                                Total Revenue (PKR)
                              </p>
                            </div>
                            <div className={`border-l pl-3 ${isDark ? 'border-black/15' : 'border-white/15'}`}>
                              <p className="text-2xl font-bold tracking-tight tabular-nums">
                                {((overview?.orders.profit_pkr || 0) / 1000).toFixed(0)}k
                              </p>
                              <p className={`mt-0.5 text-[11px] leading-tight ${t.heroMuted}`}>
                                Net Profit ({overview?.orders.margin_pct || 28}%)
                              </p>
                            </div>
                          </div>

                          {/* Sleek Progress Bar */}
                          <div className={`mt-4 h-1.5 w-full overflow-hidden rounded-full ${isDark ? 'bg-black/15' : 'bg-white/20'}`}>
                            <div
                              className={`h-full rounded-full ${isDark ? 'bg-[#0d0d0f]' : 'bg-white'}`}
                              style={{ width: `${Math.min(100, targetProgress)}%` }}
                            />
                          </div>
                        </div>

                        {/* 3 Tonal Nested Mini-Cards (Silver -> Light Grey -> Pure White) */}
                        <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
                          <div className="rounded-2xl bg-[#b8b9be] px-2 py-3 text-[#0d0d0f]">
                            <Package className="mx-auto h-4 w-4 opacity-80" />
                            <p className="mt-2 text-lg font-bold leading-none tabular-nums">
                              {overview?.orders.total_orders || 0}
                            </p>
                            <p className="mt-1 text-[10px] font-medium opacity-75">Orders</p>
                          </div>
                          <div className="rounded-2xl bg-[#e4e4e7] px-2 py-3 text-[#0d0d0f]">
                            <Users className="mx-auto h-4 w-4 opacity-80" />
                            <p className="mt-2 text-lg font-bold leading-none tabular-nums">
                              {overview?.staff.present_today || 0}/{overview?.staff.total_staff || 0}
                            </p>
                            <p className="mt-1 text-[10px] font-medium opacity-75">Present</p>
                          </div>
                          <div className="rounded-2xl bg-white px-2 py-3 text-[#0d0d0f]">
                            <CheckCircle2 className="mx-auto h-4 w-4 opacity-80" />
                            <p className="mt-2 text-lg font-bold leading-none tabular-nums">
                              {overview?.products.total_stock || 0}
                            </p>
                            <p className="mt-1 text-[10px] font-medium opacity-75">In Stock</p>
                          </div>
                        </div>
                      </div>

                      {/* Middle: Transparent Frosted-Glass Overlapping Area Graph ("Monthly Process") */}
                      <div className={`md:col-span-2 md:order-3 xl:order-2 xl:col-span-5 flex flex-col justify-between rounded-[24px] border p-4 sm:p-5 ${t.glassCard}`}>
                        <div className="mb-3 flex items-start justify-between">
                          <div>
                            <h3 className={`text-base font-semibold ${t.heading}`}>Monthly process</h3>
                            <div className="mt-2 flex items-center gap-4 text-xs">
                              <span className={`inline-flex items-center gap-1.5 font-medium ${t.heading}`}>
                                <span className={`h-2 w-2 rounded-full ${isDark ? 'bg-white' : 'bg-black'}`} />
                                Revenue (k)
                              </span>
                              <span className={`inline-flex items-center gap-1.5 ${t.muted}`}>
                                <span className="h-2 w-2 rounded-full bg-zinc-500" />
                                Profit (k)
                              </span>
                            </div>
                          </div>
                          <span className={`text-xs ${t.muted}`}>Last 6 months</span>
                        </div>

                        <div className="h-52 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={MONTHLY_SALES} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                              <defs>
                                <linearGradient id="monoRevArea" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor={chartPrimaryColor} stopOpacity={isDark ? 0.25 : 0.18} />
                                  <stop offset="100%" stopColor={chartPrimaryColor} stopOpacity={0.01} />
                                </linearGradient>
                                <linearGradient id="monoProfArea" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#71717a" stopOpacity={0.22} />
                                  <stop offset="100%" stopColor="#71717a" stopOpacity={0.01} />
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="2 4" stroke={chartGridColor} vertical={false} />
                              <XAxis
                                dataKey="month"
                                stroke={chartAxisColor}
                                fontSize={11}
                                tickLine={false}
                                axisLine={{ stroke: chartPrimaryColor, strokeOpacity: 0.35 }}
                              />
                              <YAxis stroke={chartAxisColor} fontSize={11} tickLine={false} axisLine={false} />
                              <Tooltip
                                cursor={{ stroke: chartPrimaryColor, strokeWidth: 1, strokeDasharray: '3 3' }}
                                contentStyle={chartTooltipStyle}
                                itemStyle={chartTooltipItemStyle}
                                labelStyle={chartTooltipLabelStyle}
                              />
                              <Area
                                type="linear"
                                dataKey="revenue"
                                name="Revenue (k)"
                                stroke={chartPrimaryColor}
                                strokeWidth={1.75}
                                fillOpacity={1}
                                fill="url(#monoRevArea)"
                                activeDot={{ r: 4, fill: chartPrimaryColor, stroke: isDark ? '#000' : '#fff', strokeWidth: 2 }}
                              />
                              <Area
                                type="linear"
                                dataKey="profit"
                                name="Profit (k)"
                                stroke="#71717a"
                                strokeWidth={1.5}
                                fillOpacity={1}
                                fill="url(#monoProfArea)"
                                activeDot={{ r: 4, fill: '#71717a', stroke: isDark ? '#000' : '#fff', strokeWidth: 2 }}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      {/* Right: Pure White Card ("Month Progress" with Concentric Rings) */}
                      <div className={`md:col-span-1 md:order-2 xl:order-3 xl:col-span-3 flex flex-col justify-between rounded-[24px] border p-4 sm:p-5 ${t.card}`}>
                        <div>
                          <div className="flex items-center justify-between">
                            <h3 className={`text-base font-semibold ${t.heading}`}>Month Progress</h3>
                            <TrendingUp className={`h-4 w-4 ${t.heading}`} />
                          </div>
                          <p className={`mt-1 text-xs ${t.muted}`}>
                            <span className={`font-bold ${t.heading}`}>+10.4%</span> vs last month
                          </p>

                          {/* Concentric Multi-Ring Progress Chart + Overview Legend */}
                          <div className="mt-4 flex items-center justify-between gap-2">
                            <div className="space-y-2 text-[11px]">
                              <p className={`text-[10px] font-semibold uppercase tracking-wider ${t.subtle}`}>Overview</p>
                              <div className={`flex items-center gap-1.5 ${t.heading}`}>
                                <span className={`h-2 w-2 rounded-full ${isDark ? 'bg-white' : 'bg-black'}`} />
                                <span>Target</span>
                              </div>
                              <div className={`flex items-center gap-1.5 ${t.muted}`}>
                                <span className="h-2 w-2 rounded-full bg-zinc-500" />
                                <span>Margin {overview?.orders.margin_pct || 28}%</span>
                              </div>
                              <div className={`flex items-center gap-1.5 ${t.subtle}`}>
                                <span className="h-2 w-2 rounded-full bg-zinc-300" />
                                <span>{overview?.products.avg_rating || 4.85} ★</span>
                              </div>
                            </div>

                            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                              <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                                {/* Outer ring */}
                                <circle cx="60" cy="60" r="50" fill="none" stroke={isDark ? 'rgba(255,255,255,0.1)' : '#e4e4e7'} strokeWidth="6" />
                                <circle
                                  cx="60"
                                  cy="60"
                                  r="50"
                                  fill="none"
                                  stroke={chartPrimaryColor}
                                  strokeWidth="6"
                                  strokeLinecap="round"
                                  strokeDasharray={314.16}
                                  strokeDashoffset={314.16 * (1 - targetProgress / 100)}
                                />
                                {/* Middle ring */}
                                <circle cx="60" cy="60" r="39" fill="none" stroke={isDark ? 'rgba(255,255,255,0.08)' : '#f4f4f5'} strokeWidth="6" />
                                <circle
                                  cx="60"
                                  cy="60"
                                  r="39"
                                  fill="none"
                                  stroke="#71717a"
                                  strokeWidth="6"
                                  strokeLinecap="round"
                                  strokeDasharray={245.04}
                                  strokeDashoffset={245.04 * 0.32}
                                />
                                {/* Inner ring */}
                                <circle cx="60" cy="60" r="28" fill="none" stroke={isDark ? 'rgba(255,255,255,0.06)' : '#f4f4f5'} strokeWidth="6" />
                                <circle
                                  cx="60"
                                  cy="60"
                                  r="28"
                                  fill="none"
                                  stroke={isDark ? '#52525b' : '#a1a1aa'}
                                  strokeWidth="6"
                                  strokeLinecap="round"
                                  strokeDasharray={175.93}
                                  strokeDashoffset={175.93 * 0.15}
                                />
                              </svg>
                              <span className={`absolute text-sm font-bold tabular-nums ${t.heading}`}>
                                {Math.round(targetProgress)}%
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Bottom Action Row matching reference */}
                        <div className="mt-4 flex items-center gap-2">
                          <button
                            onClick={() => {
                              refreshAll();
                              notify('Refreshed dashboard metrics');
                            }}
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${t.primaryBtn}`}
                            title="Refresh"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={syncStoreData}
                            disabled={syncingStore}
                            className={`flex-1 rounded-full border py-2 text-xs font-medium transition disabled:opacity-50 ${t.outlineBtn}`}
                          >
                            {syncingStore ? 'Syncing...' : 'Sync Store Report'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Middle Row: City Revenue Area Chart + Pending Approvals */}
                    <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
                      <div className={`lg:col-span-7 rounded-[24px] border p-4 sm:p-6 ${t.glassCard}`}>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className={`text-base font-semibold ${t.heading}`}>Revenue by City (PKR k)</h3>
                            <p className={`text-xs ${t.muted}`}>Top delivery markets</p>
                          </div>
                          <span className={`text-xs ${t.muted}`}>
                            Avg Order: PKR {(overview?.orders.avg_order_value_pkr || 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="h-52 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={cityChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                              <defs>
                                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor={chartPrimaryColor} stopOpacity={isDark ? 0.9 : 0.85} />
                                  <stop offset="100%" stopColor={chartPrimaryColor} stopOpacity={isDark ? 0.25 : 0.2} />
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                              <XAxis dataKey="city" stroke={chartAxisColor} fontSize={12} tickLine={false} axisLine={false} />
                              <YAxis stroke={chartAxisColor} fontSize={12} tickLine={false} axisLine={false} />
                              <Tooltip
                                cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)' }}
                                contentStyle={chartTooltipStyle}
                                itemStyle={chartTooltipItemStyle}
                                labelStyle={chartTooltipLabelStyle}
                              />
                              <Bar
                                dataKey="revenue"
                                name="Revenue (k)"
                                fill="url(#revGrad)"
                                radius={[10, 10, 0, 0]}
                                barSize={42}
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      <div className={`lg:col-span-5 rounded-[24px] border p-4 sm:p-6 ${t.card}`}>
                        <div className="mb-4 flex items-center justify-between">
                          <h3 className={`text-base font-semibold ${t.heading}`}>Owner Approvals</h3>
                          <span className={`text-xs font-medium ${t.accent}`}>{totalPending} pending</span>
                        </div>

                        <div className={`divide-y ${t.divide}`}>
                          {[
                            {
                              label: 'AI-Rated CVs',
                              sub: `${overview?.candidates.pending_hiring || 0} applicants waiting`,
                              action: () => {
                                setTab('hiring');
                                setHrStage('hiring');
                              },
                            },
                            {
                              label: 'Training → Onboarding',
                              sub: `${overview?.candidates.ready_onboard || 0} course reports ready`,
                              action: () => {
                                setTab('hiring');
                                setHrStage('training');
                              },
                            },
                            {
                              label: '3-Day IG/FB Carousels',
                              sub: `${overview?.marketing.pending_campaigns || 0} campaigns to publish`,
                              action: () => setTab('marketing'),
                            },
                            {
                              label: 'WhatsApp AI Replies',
                              sub: `${overview?.whatsapp.pending_wa || 0} drafts ready to send`,
                              action: () => setTab('whatsapp'),
                            },
                          ].map((row) => (
                            <button
                              key={row.label}
                              onClick={row.action}
                              className="flex w-full items-center justify-between py-3.5 text-left transition hover:opacity-80"
                            >
                              <div>
                                <p className={`text-sm font-medium ${t.heading}`}>{row.label}</p>
                                <p className={`text-xs ${t.muted}`}>{row.sub}</p>
                              </div>
                              <ChevronRight className={`h-4 w-4 ${t.subtle}`} />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Recent Orders Table */}
                    <div className={`rounded-[24px] border p-4 sm:p-6 ${t.card}`}>
                      <h3 className={`mb-4 text-base font-semibold ${t.heading}`}>Recent Orders</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[640px] text-left text-sm">
                          <thead className={`border-b text-xs font-medium ${t.border} ${t.muted}`}>
                            <tr>
                              <th className="pb-3 pr-4">Order</th>
                              <th className="pb-3 pr-4">Customer</th>
                              <th className="pb-3 pr-4">City</th>
                              <th className="pb-3 pr-4">Revenue</th>
                              <th className="pb-3 pr-4">Profit</th>
                              <th className="pb-3 pr-4">TCS ID</th>
                              <th className="pb-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className={`divide-y ${t.divideSoft}`}>
                            {orders.slice(0, 6).map((o) => (
                              <tr key={o.id}>
                                <td className={`py-3.5 pr-4 font-medium ${t.heading}`}>{o.order_number}</td>
                                <td className={`py-3.5 pr-4 ${t.body}`}>{o.customer_name}</td>
                                <td className={`py-3.5 pr-4 ${t.muted}`}>{o.city}</td>
                                <td className={`py-3.5 pr-4 tabular-nums ${t.bodyStrong}`}>PKR {o.total_pkr.toLocaleString()}</td>
                                <td className={`py-3.5 pr-4 tabular-nums ${t.emerald}`}>
                                  +PKR {Math.round(o.total_pkr * 0.28).toLocaleString()}
                                </td>
                                <td className={`py-3.5 pr-4 font-mono text-xs ${t.accent}`}>{o.tcs_tracking_id}</td>
                                <td className="py-3.5">
                                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass(o.status, isDark)}`}>
                                    {o.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: STORE & REVIEWS */}
                {tab === 'inventory' && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className={`inline-flex rounded-lg border p-1 ${t.card}`}>
                        <button
                          onClick={() => setInvView('stock')}
                          className={`rounded-md px-4 py-1.5 text-xs font-medium transition ${
                            invView === 'stock' ? t.tabActive : t.tabInactive
                          }`}
                        >
                          Stock ({products.length})
                        </button>
                        <button
                          onClick={() => setInvView('reviews')}
                          className={`rounded-md px-4 py-1.5 text-xs font-medium transition ${
                            invView === 'reviews' ? t.tabActive : t.tabInactive
                          }`}
                        >
                          Reviews ({reviews.length})
                        </button>
                      </div>

                      {invView === 'stock' && (
                        <select
                          value={categoryFilter}
                          onChange={(e) => setCategoryFilter(e.target.value)}
                          className={`rounded-lg border px-3 py-2 text-xs outline-none focus:border-zinc-500 ${t.inputCard}`}
                        >
                          {categories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {invView === 'stock' ? (
                      <div className={`rounded-2xl border p-4 sm:p-6 overflow-x-auto ${t.card}`}>
                        <table className="w-full min-w-[680px] text-left text-sm">
                          <thead className={`border-b text-xs font-medium ${t.border} ${t.muted}`}>
                            <tr>
                              <th className="pb-3 pr-4">Product</th>
                              <th className="pb-3 pr-4">Category</th>
                              <th className="pb-3 pr-4">Price</th>
                              <th className="pb-3 pr-4">Unit Profit</th>
                              <th className="pb-3 pr-4">Stock</th>
                              <th className="pb-3 pr-4">Rating</th>
                              <th className="pb-3 text-right">Photo</th>
                            </tr>
                          </thead>
                          <tbody className={`divide-y ${t.divideSoft}`}>
                            {filteredProducts.map((p) => (
                              <tr key={p.id}>
                                <td className={`py-3.5 pr-4 font-medium ${t.heading}`}>
                                  <div className="flex items-center gap-2.5">
                                    {p.image_url && (
                                      <img
                                        src={resolveAssetUrl(p.image_url, p.name)}
                                        alt={p.name}
                                        className="h-8 w-8 rounded-md object-cover shrink-0 border border-white/10"
                                      />
                                    )}
                                    <span>{p.name}</span>
                                  </div>
                                </td>
                                <td className={`py-3.5 pr-4 ${t.muted}`}>{p.category}</td>
                                <td className={`py-3.5 pr-4 tabular-nums ${t.bodyStrong}`}>PKR {p.price_pkr.toLocaleString()}</td>
                                <td className={`py-3.5 pr-4 tabular-nums ${t.emerald}`}>
                                  +PKR {Math.round(p.price_pkr * 0.28).toLocaleString()}
                                </td>
                                <td className="py-3.5 pr-4">
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                      p.stock < 10 ? t.amberPill : t.emeraldPill
                                    }`}
                                  >
                                    {p.stock} units
                                  </span>
                                </td>
                                <td className={`py-3.5 pr-4 tabular-nums ${t.amber}`}>
                                  ★ {Number(p.rating).toFixed(2)} <span className={t.subtle}>({p.review_count})</span>
                                </td>
                                <td className="py-3.5 text-right">
                                  <label className={`inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${t.cvBtnSecondary}`}>
                                    <Upload className="h-3 w-3" />
                                    <span>Upload Photo</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                          uploadProductImage(p.id, file);
                                          e.target.value = '';
                                        }
                                      }}
                                    />
                                  </label>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="grid gap-4 md:grid-cols-2">
                        {reviews.map((r) => (
                          <div key={r.id} className={`rounded-2xl border p-5 space-y-2 ${t.card}`}>
                            <div className="flex items-center justify-between">
                              <span className={`text-sm font-semibold ${t.heading}`}>{r.product_name}</span>
                              <span className={`flex items-center gap-1 text-xs ${t.amber}`}>
                                <Star className={`h-3.5 w-3.5 ${t.starFill}`} /> {r.rating}.0
                              </span>
                            </div>
                            <p className={`text-sm ${t.body}`}>“{r.comment}”</p>
                            <p className={`text-xs ${t.subtle}`}>
                              {r.customer_name} · {r.source}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: 3-DAY MARKETING */}
                {tab === 'marketing' && (
                  <div className="space-y-5">
                    <div className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 ${t.card}`}>
                      <div>
                        <h3 className={`text-base font-semibold ${t.heading}`}>3-Day AI Carousel Marketing (8 Slides)</h3>
                        <p className={`text-xs ${t.muted}`}>
                          Save 8 same-theme product images &amp; copy caption with verified reviews for Instagram or Facebook carousel upload — products never repeat across posts.
                        </p>
                      </div>
                      <button
                        onClick={generateCampaign}
                        className={`inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs transition ${t.primaryBtn}`}
                      >
                        <Sparkles className="h-3.5 w-3.5" /> Generate New Post
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-5 2xl:grid-cols-2">
                      {campaigns
                        .filter((c) => c.status !== 'published')
                        .map((c) => (
                        <div
                          key={c.id}
                          className={`flex min-w-0 flex-col justify-between rounded-2xl border p-5 space-y-4 ${t.card}`}
                        >
                          <div className="space-y-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <span className={`text-xs ${t.accent}`}>
                                  {c.platform} · {c.scheduled_for}
                                </span>
                                <h4 className={`mt-0.5 text-base font-semibold ${t.heading}`}>{c.title}</h4>
                              </div>
                              <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass(c.status, isDark)}`}>
                                {c.status === 'published' ? 'Published' : 'Pending'}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                              {(c.top_products_json || []).map((tp, idx) => (
                                <div
                                  key={tp.name}
                                  className={`flex min-w-0 flex-col justify-between rounded-xl border p-2.5 text-xs ${t.recessed}`}
                                >
                                  <div>
                                    <img
                                      src={resolveAssetUrl(tp.image_url, tp.name)}
                                      alt={tp.name}
                                      className="h-24 w-full rounded-lg object-cover bg-zinc-100 dark:bg-zinc-900"
                                    />
                                    <p className={`mt-2 truncate font-medium ${t.heading}`}>{tp.name}</p>
                                    <p className={t.amber}>★ {tp.rating}</p>
                                    {tp.top_review && (
                                      <p className={`mt-1.5 line-clamp-2 text-[10px] leading-snug ${t.muted}`}>
                                        “{tp.top_review}”
                                      </p>
                                    )}
                                  </div>
                                  <button
                                    onClick={() =>
                                      saveImageFile(
                                        tp.image_url,
                                        `${idx + 1}-${tp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`,
                                        tp.name
                                      )
                                    }
                                    className={`mt-2 inline-flex w-full items-center justify-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-[10px] ${t.outlineBtnSubtle}`}
                                  >
                                    <Download className="h-2.5 w-2.5 shrink-0" /> Save Pic
                                  </button>
                                </div>
                              ))}
                            </div>

                            <p className={`text-sm leading-relaxed ${t.body}`}>{c.caption}</p>
                            <p className={`text-xs break-words ${t.accent}`}>{c.hashtags}</p>
                          </div>

                          <div className={`grid grid-cols-1 gap-2.5 border-t pt-4 sm:grid-cols-3 ${t.border}`}>
                            <button
                              onClick={() => saveAllCampaignImages(c)}
                              className={`inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-2.5 text-xs font-medium transition ${t.outlineBtn}`}
                            >
                              <Download className="h-3.5 w-3.5 shrink-0" /> Save {(c.top_products_json || []).length} Images
                            </button>
                            <button
                              onClick={() => copyCampaign(c)}
                              className={`inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-2.5 text-xs font-medium transition ${t.outlineBtn}`}
                            >
                              {copiedId === c.id ? (
                                <Check className={`h-3.5 w-3.5 shrink-0 ${t.emerald}`} />
                              ) : (
                                <Copy className="h-3.5 w-3.5 shrink-0" />
                              )}
                              {copiedId === c.id ? 'Copied!' : 'Copy Caption + Reviews'}
                            </button>
                            {c.status !== 'published' && (
                              <button
                                onClick={() => publishCampaign(c.id)}
                                className={`inline-flex w-full items-center justify-center whitespace-nowrap rounded-full px-4 py-2.5 text-xs transition ${t.primaryBtn}`}
                              >
                                Approve & Publish
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {campaigns.some((c) => c.status === 'published') && (
                      <div className={`rounded-2xl border p-4 ${t.card}`}>
                        <p className={`mb-2.5 text-xs font-semibold uppercase tracking-wider ${t.muted}`}>
                          Published History
                        </p>
                        <div className={`divide-y ${t.divideSoft}`}>
                          {campaigns
                            .filter((c) => c.status === 'published')
                            .map((c) => (
                              <div key={c.id} className="flex items-center justify-between py-2 text-xs">
                                <span className={`font-medium ${t.heading}`}>{c.title}</span>
                                <span className={`tabular-nums ${t.muted}`}>
                                  {c.published_at
                                    ? new Date(c.published_at).toLocaleDateString('en-PK', {
                                        year: 'numeric',
                                        month: 'short',
                                        day: 'numeric',
                                      })
                                    : c.scheduled_for}
                                </span>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 4: STAFF ATTENDANCE (DAYS / MONTHS / YEARS) */}
                {tab === 'attendance' && (
                  <div className="space-y-5">
                    <div className="grid gap-5 sm:grid-cols-3">
                      <div className={`rounded-2xl border p-5 ${t.card}`}>
                        <p className={`text-xs ${t.muted}`}>Present (Filtered)</p>
                        <p className={`mt-1.5 text-2xl font-bold tabular-nums ${t.emerald}`}>
                          {filteredPresentCount}
                        </p>
                      </div>
                      <div className={`rounded-2xl border p-5 ${t.card}`}>
                        <p className={`text-xs ${t.muted}`}>On Leave (Filtered)</p>
                        <p className={`mt-1.5 text-2xl font-bold tabular-nums ${t.amber}`}>
                          {filteredLeaveCount}
                        </p>
                      </div>
                      <div className={`rounded-2xl border p-5 ${t.card}`}>
                        <p className={`text-xs ${t.muted}`}>Records Shown / Total Staff</p>
                        <p className={`mt-1.5 text-2xl font-bold tabular-nums ${t.heading}`}>
                          {filteredAttendance.length}{' '}
                          <span className={`text-sm font-normal ${t.muted}`}>/ {staffList.length} staff</span>
                        </p>
                      </div>
                    </div>

                    <div className={`rounded-2xl border p-4 sm:p-6 space-y-4 ${t.card}`}>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                          <div className={`inline-flex rounded-lg border p-1 ${t.recessed}`}>
                            {(['All', 'Present', 'On Leave'] as const).map((status) => (
                              <button
                                key={status}
                                onClick={() => setAttFilter(status)}
                                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                                  attFilter === status ? t.tabActive : t.tabInactive
                                }`}
                              >
                                {status}
                              </button>
                            ))}
                          </div>

                          <select
                            value={attYear}
                            onChange={(e) => setAttYear(e.target.value)}
                            className={`rounded-lg border px-3 py-2 text-xs outline-none focus:border-zinc-500 ${t.input}`}
                          >
                            {attendanceYears.map((y) => (
                              <option key={y} value={y}>
                                {y === 'All' ? 'All Years' : `Year: ${y}`}
                              </option>
                            ))}
                          </select>

                          <select
                            value={attMonth}
                            onChange={(e) => setAttMonth(e.target.value)}
                            className={`rounded-lg border px-3 py-2 text-xs outline-none focus:border-zinc-500 ${t.input}`}
                          >
                            <option value="All">All Months</option>
                            <option value="01">January</option>
                            <option value="02">February</option>
                            <option value="03">March</option>
                            <option value="04">April</option>
                            <option value="05">May</option>
                            <option value="06">June</option>
                            <option value="07">July</option>
                            <option value="08">August</option>
                            <option value="09">September</option>
                            <option value="10">October</option>
                            <option value="11">November</option>
                            <option value="12">December</option>
                          </select>

                          <select
                            value={attDay}
                            onChange={(e) => setAttDay(e.target.value)}
                            className={`rounded-lg border px-3 py-2 text-xs outline-none focus:border-zinc-500 ${t.input}`}
                          >
                            {attendanceDays.map((d) => (
                              <option key={d} value={d}>
                                {d === 'All' ? 'All Days' : `Day: ${d}`}
                              </option>
                            ))}
                          </select>
                        </div>

                        <a
                          href={`${API}/attendance/export`}
                          className={`inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg border px-4 py-2 text-xs font-medium ${t.outlineBtnLight}`}
                        >
                          <Download className="h-3.5 w-3.5" /> Export Excel (.xlsx)
                        </a>
                      </div>

                      <div className="max-h-[460px] overflow-x-auto overflow-y-auto">
                        <table className="w-full min-w-[560px] text-left text-sm">
                          <thead className={`sticky top-0 border-b text-xs font-medium ${t.stickyHead}`}>
                            <tr>
                              <th className="pb-3 pr-4">Staff Member</th>
                              <th className="pb-3 pr-4">Date</th>
                              <th className="pb-3 pr-4">Time</th>
                              <th className="pb-3 pr-4">Method</th>
                              <th className="pb-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className={`divide-y ${t.divideSoft}`}>
                            {filteredAttendance.map((a) => (
                              <tr key={a.id}>
                                <td className={`py-3 pr-4 font-medium ${t.heading}`}>{a.staff_name}</td>
                                <td className={`py-3 pr-4 ${t.muted}`}>{a.date_str}</td>
                                <td className={`py-3 pr-4 tabular-nums ${t.body}`}>
                                  {new Date(a.check_in_time).toLocaleTimeString()}
                                </td>
                                <td className={`py-3 pr-4 text-xs ${t.muted}`}>{a.method}</td>
                                <td className="py-3">
                                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass(a.status, isDark)}`}>
                                    {a.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 5: HIRING -> TRAINING -> ONBOARDING & FULL TEAM */}
                {tab === 'hiring' && (
                  <div className="space-y-5">
                    <div className={`inline-flex flex-wrap gap-1 rounded-lg border p-1 ${t.card}`}>
                      <button
                        onClick={() => setHrStage('hiring')}
                        className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-medium ${
                          hrStage === 'hiring' ? t.tabActive : t.tabInactive
                        }`}
                      >
                        <Briefcase className="h-3.5 w-3.5" /> 1. Hiring CVs ({hiringList.length})
                      </button>
                      <button
                        onClick={() => setHrStage('training')}
                        className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-medium ${
                          hrStage === 'training' ? t.tabActive : t.tabInactive
                        }`}
                      >
                        <GraduationCap className="h-3.5 w-3.5" /> 2. Training Reports ({trainingList.length})
                      </button>
                      <button
                        onClick={() => setHrStage('onboarded')}
                        className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-medium ${
                          hrStage === 'onboarded' ? t.tabActive : t.tabInactive
                        }`}
                      >
                        <UserCheck className="h-3.5 w-3.5" /> 3. Onboarding & Team ({staffList.length + trainingList.length})
                      </button>
                    </div>

                    {hrStage === 'hiring' && (
                      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                        {hiringList.map((c) => (
                          <div
                            key={c.id}
                            className={`flex flex-col justify-between rounded-2xl border p-5 space-y-4 ${t.card}`}
                          >
                            <div className="space-y-3">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <h3 className={`text-base font-semibold ${t.heading}`}>{c.name}</h3>
                                  <p className={`text-xs ${t.muted}`}>
                                    {c.role_applied} · {c.phone}
                                  </p>
                                </div>
                                <span className={`rounded-md px-2.5 py-1 text-xs font-semibold tabular-nums ${t.accentBadge}`}>
                                  AI {c.ai_score}/100
                                </span>
                              </div>

                              <p className={`text-sm ${t.body}`}>{c.ai_summary}</p>

                              <a
                                href={`${API}/candidates/${c.id}/cv.pdf`}
                                target="_blank"
                                rel="noreferrer"
                                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition ${t.cvBtn}`}
                              >
                                <FileText className="h-3.5 w-3.5" />
                                <span>View Full CV (PDF)</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>

                            {c.stage === 'HIRING_REVIEW' ? (
                              <div className={`flex flex-wrap gap-2 border-t pt-4 ${t.border}`}>
                                <button
                                  onClick={() => decideCandidate(c.id, 'select_training', c.name)}
                                  className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs transition ${t.primaryBtn}`}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> Accept for Training
                                </button>
                                <button
                                  onClick={() => decideCandidate(c.id, 'reject', c.name)}
                                  className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-4 py-2 text-xs font-medium ${t.roseBtn}`}
                                >
                                  <XCircle className="h-3.5 w-3.5 shrink-0" /> Reject
                                </button>
                              </div>
                            ) : (
                              <span className={`w-fit rounded-full px-2.5 py-1 text-xs ${t.rosePill}`}>
                                Rejected
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {hrStage === 'training' && (
                      <div className="space-y-4">
                        {trainingList.map((c) => (
                          <div key={c.id} className={`rounded-2xl border p-5 space-y-4 ${t.card}`}>
                            <div className="flex flex-wrap items-center justify-between gap-4">
                              <div>
                                <div className="flex items-center gap-2.5">
                                  <h3 className={`text-base font-semibold ${t.heading}`}>{c.name}</h3>
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                      c.stage === 'TRAINING_COMPLETE' ? t.emeraldPill : t.amberPill
                                    }`}
                                  >
                                    Courses: {c.training_score}%
                                  </span>
                                </div>
                                <p className={`text-xs ${t.muted}`}>
                                  {c.role_applied} · AI CV: {c.ai_score}/100
                                </p>
                              </div>

                              <div className="flex flex-wrap gap-2">
                                <a
                                  href={`${API}/candidates/${c.id}/cv.pdf`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium ${t.cvBtnSecondary}`}
                                >
                                  <FileText className="h-3.5 w-3.5" /> CV PDF
                                </a>
                                <button
                                  onClick={() => onboardCandidate(c.id, c.name)}
                                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs transition ${t.primaryBtn}`}
                                >
                                  <UserCheck className="h-3.5 w-3.5 shrink-0" /> Approve Onboarding
                                </button>
                                <button
                                  onClick={() => decideCandidate(c.id, 'reject', c.name)}
                                  className={`shrink-0 whitespace-nowrap rounded-lg border px-4 py-2 text-xs font-medium ${t.roseBtn}`}
                                >
                                  Decline
                                </button>
                              </div>
                            </div>

                            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                              {COURSE_NAMES.map((course, idx) => {
                                const passed = Boolean(c.training_progress_json?.[idx]);
                                return (
                                  <div
                                    key={course}
                                    className={`rounded-xl border p-3 text-xs ${
                                      passed ? t.coursePassed : t.coursePending
                                    }`}
                                  >
                                    <p className="font-medium">{course}</p>
                                    <p className="mt-1 text-[11px]">{passed ? 'Completed ✓' : 'In Progress'}</p>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {hrStage === 'onboarded' && (() => {
                      const onboardedNames = new Set(onboardedList.map((c) => c.name.trim().toLowerCase()));
                      const staffCandidateIds = new Set(
                        staffList.map((s) => s.onboarded_from_candidate_id).filter((id): id is number => Boolean(id))
                      );
                      const staffNames = new Set(staffList.map((s) => s.name.trim().toLowerCase()));

                      const extraOnboarded = onboardedList.filter(
                        (c) => !staffCandidateIds.has(c.id) && !staffNames.has(c.name.trim().toLowerCase())
                      );

                      const unifiedStaff = [
                        ...staffList.map((s) => ({
                          key: `staff-${s.id}`,
                          name: s.name,
                          code: s.employee_code,
                          role: s.role,
                          department: s.department,
                          phone: s.phone,
                          isNew:
                            Boolean(s.onboarded_from_candidate_id) ||
                            onboardedNames.has(s.name.trim().toLowerCase()),
                        })),
                        ...extraOnboarded.map((c) => ({
                          key: `cand-onboarded-${c.id}`,
                          name: c.name,
                          code: `EMP-${200 + c.id}`,
                          role: c.role_applied,
                          department: 'Operations',
                          phone: c.phone,
                          isNew: true,
                        })),
                      ];

                      const existingStaffCount = unifiedStaff.filter((s) => !s.isNew).length;
                      const newHiresCount = unifiedStaff.filter((s) => s.isNew).length;

                      return (
                      <div className="space-y-4">
                        <div className={`inline-flex flex-wrap gap-1 rounded-lg border p-1 ${t.card}`}>
                          {[
                            { id: 'all', label: `All Team (${unifiedStaff.length + trainingList.length})` },
                            { id: 'existing', label: `Existing Staff (${existingStaffCount})` },
                            { id: 'new', label: `New Hires (${newHiresCount})` },
                            { id: 'intermediate', label: `Intermediate / Training (${trainingList.length})` },
                          ].map((f) => (
                            <button
                              key={f.id}
                              onClick={() => setRosterFilter(f.id as 'all' | 'existing' | 'new' | 'intermediate')}
                              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                                rosterFilter === f.id ? t.tabActive : t.tabInactive
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>

                        <div className={`rounded-2xl border p-4 sm:p-6 overflow-x-auto ${t.card}`}>
                          <table className="w-full min-w-[600px] text-left text-sm">
                            <thead className={`border-b text-xs font-medium ${t.border} ${t.muted}`}>
                              <tr>
                                <th className="pb-3 pr-4">Employee</th>
                                <th className="pb-3 pr-4">Role</th>
                                <th className="pb-3 pr-4">Department</th>
                                <th className="pb-3 pr-4">Contact</th>
                                <th className="pb-3">Stage</th>
                              </tr>
                            </thead>
                            <tbody className={`divide-y ${t.divideSoft}`}>
                              {(rosterFilter === 'all' || rosterFilter === 'existing' || rosterFilter === 'new') &&
                                unifiedStaff
                                  .filter((s) => {
                                    if (rosterFilter === 'new') return s.isNew;
                                    if (rosterFilter === 'existing') return !s.isNew;
                                    return true;
                                  })
                                  .map((s) => (
                                    <tr key={s.key}>
                                      <td className="py-3 pr-4">
                                        <p className={`font-medium ${t.heading}`}>{s.name}</p>
                                        <p className={`text-xs ${t.subtle}`}>{s.code}</p>
                                      </td>
                                      <td className={`py-3 pr-4 ${t.body}`}>{s.role}</td>
                                      <td className={`py-3 pr-4 ${t.muted}`}>{s.department}</td>
                                      <td className={`py-3 pr-4 text-xs ${t.muted}`}>{s.phone}</td>
                                      <td className="py-3">
                                        <span
                                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                            s.isNew ? t.accentBadge : t.emeraldPill
                                          }`}
                                        >
                                          {s.isNew ? 'New Hire' : 'Existing Staff'}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}

                              {(rosterFilter === 'all' || rosterFilter === 'intermediate') &&
                                trainingList.map((c) => (
                                  <tr key={`train-${c.id}`}>
                                    <td className="py-3 pr-4">
                                      <p className={`font-medium ${t.heading}`}>{c.name}</p>
                                      <p className={`text-xs ${t.subtle}`}>Trainee · {c.training_score}% complete</p>
                                    </td>
                                    <td className={`py-3 pr-4 ${t.body}`}>{c.role_applied}</td>
                                    <td className={`py-3 pr-4 ${t.muted}`}>Training Academy</td>
                                    <td className={`py-3 pr-4 text-xs ${t.muted}`}>{c.phone}</td>
                                    <td className="py-3">
                                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${t.amberPill}`}>
                                        Intermediate
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                      );
                    })()}
                  </div>
                )}

                {/* TAB 6: MINIMAL WHATSAPP INBOX */}
                {tab === 'whatsapp' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className={`text-xs ${t.muted}`}>
                        Manager escalation requests ({messages.filter((m) => m.status !== 'sent').length} pending)
                      </p>
                    </div>

                    {showSim && (
                      <form
                        onSubmit={simulateWhatsApp}
                        className={`grid gap-3 rounded-2xl border p-4 md:grid-cols-5 ${t.card}`}
                      >
                        <input
                          value={simSender}
                          onChange={(e) => setSimSender(e.target.value)}
                          placeholder="Sender"
                          className={`rounded-lg border px-3 py-2 text-xs outline-none focus:border-zinc-500 ${t.input}`}
                        />
                        <select
                          value={simType}
                          onChange={(e) => setSimType(e.target.value as 'text' | 'audio' | 'document')}
                          className={`rounded-lg border px-3 py-2 text-xs outline-none focus:border-zinc-500 ${t.input}`}
                        >
                          <option value="text">Text (EN/Urdu)</option>
                          <option value="audio">Voice Note</option>
                          <option value="document">CV / Hiring</option>
                        </select>
                        <input
                          value={simText}
                          onChange={(e) => setSimText(e.target.value)}
                          placeholder="Message..."
                          className={`rounded-lg border px-3 py-2 text-xs outline-none focus:border-zinc-500 md:col-span-2 ${t.input}`}
                        />
                        <button
                          type="submit"
                          disabled={simLoading}
                          className={`rounded-full py-2 text-xs transition ${t.primaryBtn}`}
                        >
                          {simLoading ? 'Routing...' : 'Send Test'}
                        </button>
                      </form>
                    )}

                    <div className="space-y-3">
                      {messages.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-2xl border p-4 space-y-2.5 ${t.card}`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`text-sm font-semibold ${t.heading}`}>{m.sender_name}</span>
                              {m.message_type === 'audio' && <Mic className={`h-3.5 w-3.5 ${t.muted}`} />}
                              {m.message_type === 'document' && <FileText className={`h-3.5 w-3.5 ${t.muted}`} />}
                              <span className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${t.accentBadge}`}>
                                {m.detected_intent}
                              </span>
                            </div>
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badgeClass(m.status, isDark)}`}>
                              {m.status === 'sent' ? 'Sent' : 'Pending'}
                            </span>
                          </div>

                          <p className={`text-sm ${t.body}`}>{m.transcript || m.raw_text}</p>

                          {m.media_url && m.message_type === 'audio' && (
                            <audio controls src={m.media_url} className="h-8 w-full max-w-sm" />
                          )}
                          {m.media_url && m.message_type === 'document' && (
                            <a
                              href={m.media_url}
                              target="_blank"
                              rel="noreferrer"
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${t.cvBtnSecondary}`}
                            >
                              <FileText className="h-3.5 w-3.5" />
                              <span>View Attachment</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}

                          {m.status !== 'sent' ? (
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                              <textarea
                                rows={2}
                                value={draftEdits[m.id] ?? ''}
                                placeholder={`Type a reply to ${m.sender_name}...`}
                                onChange={(e) => setDraftEdits((prev) => ({ ...prev, [m.id]: e.target.value }))}
                                className={`flex-1 rounded-xl border p-2.5 text-xs outline-none focus:border-zinc-500 ${t.input}`}
                              />
                              <button
                                onClick={() => approveWhatsApp(m)}
                                disabled={!(draftEdits[m.id] ?? '').trim()}
                                className={`inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs transition disabled:opacity-50 ${t.primaryBtn}`}
                              >
                                <Send className="h-3.5 w-3.5" /> Send
                              </button>
                            </div>
                          ) : (
                            <p className={`text-xs truncate ${t.subtle}`}>Replied: {m.ai_draft_reply}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {toast && (
        <div className={`fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-5 sm:right-5 z-50 flex items-center justify-center sm:justify-start gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${t.toast}`}>
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
