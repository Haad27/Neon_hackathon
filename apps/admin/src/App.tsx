import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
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
  Wallet,
  Bell,
  SlidersHorizontal,
} from 'lucide-react';

const API = 'http://localhost:4000/api';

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
}

interface ReviewItem {
  id: number;
  product_name: string;
  product_category: string;
  customer_name: string;
  rating: number;
  comment: string;
  source: string;
  created_at: string;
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
  detected_intent: string;
  ai_draft_reply: string;
  status: string;
}

interface Campaign {
  id: number;
  title: string;
  platform: string;
  top_products_json: Array<{ name: string; rating: number; price_pkr: number; image_url: string }>;
  caption: string;
  hashtags: string;
  status: string;
  scheduled_for: string;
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
  'Bilingual Support (UR/EN)',
  'TCS Dispatch & COD',
  'Responsible AI & Compliance',
];

function statusStyle(status: string) {
  const s = status.toLowerCase();
  if (s.includes('deliver') || s.includes('present') || s.includes('publish') || s.includes('sent') || s.includes('onboard')) {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25';
  }
  if (s.includes('transit') || s.includes('out for') || s.includes('pick')) {
    return 'bg-blue-500/15 text-blue-300 border-blue-500/25';
  }
  if (s.includes('leave') || s.includes('pending') || s.includes('book')) {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/25';
  }
  if (s.includes('reject')) {
    return 'bg-rose-500/15 text-rose-300 border-rose-500/25';
  }
  return 'bg-white/10 text-slate-300 border-white/15';
}

export default function App() {
  const [tab, setTab] = useState<Tab>('overview');
  const [overview, setOverview] = useState<Overview | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [messages, setMessages] = useState<WaMessage[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Filters & interactive state
  const [invView, setInvView] = useState<'stock' | 'reviews'>('stock');
  const [productSearch, setProductSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [attFilter, setAttFilter] = useState<'All' | 'Present' | 'On Leave'>('All');
  const [hrStage, setHrStage] = useState<'hiring' | 'training' | 'onboarded'>('hiring');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [draftEdits, setDraftEdits] = useState<Record<number, string>>({});
  const [showSim, setShowSim] = useState(false);
  const [simSender, setSimSender] = useState('Hamza Tariq');
  const [simType, setSimType] = useState<'text' | 'audio' | 'document'>('text');
  const [simText, setSimText] = useState('Assalam o Alaikum, Ray-Ban AI Glasses ki price kya hai?');
  const [simLoading, setSimLoading] = useState(false);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function refreshAll() {
    try {
      const [ov, pr, rv, or, wa, mk, at, ca] = await Promise.all([
        fetch(`${API}/admin/overview`).then((r) => r.json()),
        fetch(`${API}/products`).then((r) => r.json()),
        fetch(`${API}/reviews`).then((r) => r.json()),
        fetch(`${API}/orders`).then((r) => r.json()),
        fetch(`${API}/whatsapp/messages`).then((r) => r.json()),
        fetch(`${API}/marketing/campaigns`).then((r) => r.json()),
        fetch(`${API}/attendance`).then((r) => r.json()),
        fetch(`${API}/candidates`).then((r) => r.json()),
      ]);
      setOverview(ov);
      setProducts(pr.products || []);
      setReviews(rv.reviews || []);
      setOrders(or.orders || []);
      setMessages(wa.messages || []);
      setCampaigns(mk.campaigns || []);
      setAttendance(at.attendance || []);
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
    const replyText = draftEdits[msg.id] ?? msg.ai_draft_reply;
    await fetch(`${API}/whatsapp/messages/${msg.id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ replyText }),
    });
    showToast(`Reply approved & sent to ${msg.sender_name}`);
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
      showToast('Incoming message routed by Gemini AI');
      await refreshAll();
    } finally {
      setSimLoading(false);
    }
  }

  async function generateCampaign() {
    await fetch(`${API}/marketing/generate`, { method: 'POST' });
    showToast('New 3-Day Top 3 marketing post generated');
    await refreshAll();
  }

  async function publishCampaign(id: number) {
    await fetch(`${API}/marketing/campaigns/${id}/publish`, { method: 'POST' });
    showToast('Campaign approved & published to Instagram & Facebook');
    await refreshAll();
  }

  function copyCampaign(c: Campaign) {
    navigator.clipboard?.writeText(`${c.caption}\n\n${c.hashtags}`);
    setCopiedId(c.id);
    showToast('Copied post caption & hashtags to clipboard');
    setTimeout(() => setCopiedId(null), 2000);
  }

  async function decideCandidate(id: number, decision: 'select_training' | 'reject', name: string) {
    await fetch(`${API}/candidates/${id}/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision }),
    });
    showToast(decision === 'select_training' ? `${name} moved to Training` : `${name} declined`);
    await refreshAll();
  }

  async function onboardCandidate(id: number, name: string) {
    await fetch(`${API}/candidates/${id}/onboard`, { method: 'POST' });
    showToast(`${name} onboarded & added to Staff Attendance!`);
    await refreshAll();
  }

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map((p) => p.category)))],
    [products]
  );

  const filteredProducts = useMemo(
    () =>
      products.filter((p) => {
        const matchCat = categoryFilter === 'All' || p.category === categoryFilter;
        const q = productSearch.toLowerCase();
        const matchQ = !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
        return matchCat && matchQ;
      }),
    [products, productSearch, categoryFilter]
  );

  const filteredAttendance = useMemo(
    () => attendance.filter((a) => attFilter === 'All' || a.status === attFilter),
    [attendance, attFilter]
  );

  const hiringList = candidates.filter((c) => c.stage === 'HIRING_REVIEW' || c.stage === 'REJECTED');
  const trainingList = candidates.filter((c) => c.stage === 'TRAINING' || c.stage === 'TRAINING_COMPLETE');
  const onboardedList = candidates.filter((c) => c.stage === 'ONBOARDED');

  const totalPendingApprovals =
    (overview?.candidates.pending_hiring || 0) +
    (overview?.candidates.ready_onboard || 0) +
    (overview?.marketing.pending_campaigns || 0) +
    (overview?.whatsapp.pending_wa || 0);

  const maxCityRev = Math.max(
    ...(overview?.orders.revenue_by_city || []).map((c) => c.revenue_pkr),
    1
  );

  const navItems: Array<{ id: Tab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-[18px] w-[18px]" /> },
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
      badge: (overview?.candidates.pending_hiring || 0) + (overview?.candidates.ready_onboard || 0),
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp Inbox',
      icon: <MessageSquare className="h-[18px] w-[18px]" />,
      badge: overview?.whatsapp.pending_wa,
    },
  ];

  const pageMeta: Record<Tab, { title: string; subtitle: string }> = {
    overview: {
      title: 'Executive Overview',
      subtitle: 'Live revenue, profit, ratings, attendance & owner approvals',
    },
    inventory: {
      title: 'Store Stock & Reviews',
      subtitle: 'Monitor e-commerce inventory, unit profits & customer feedback',
    },
    marketing: {
      title: '3-Day Top 3 AI Marketing',
      subtitle: 'Approve and copy AI-written Instagram & Facebook posts',
    },
    attendance: {
      title: 'Staff Attendance & Leave',
      subtitle: 'Daily present & leave tracking synced with staff kiosk',
    },
    hiring: {
      title: 'Hiring, Training & Onboarding',
      subtitle: 'Review AI-rated CVs, course reports, and approve new hires',
    },
    whatsapp: {
      title: 'WhatsApp AI Inbox',
      subtitle: 'Approve AI replies for customer orders, support & job applicants',
    },
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#07090e] text-slate-100">
      {/* Fixed Left Sidebar (248px) */}
      <aside className="flex w-[248px] shrink-0 flex-col justify-between border-r border-white/[0.08] bg-[#0b0f17] px-4 py-5">
        <div className="space-y-6">
          {/* Brand */}
          <div className="flex items-center gap-3 px-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0064e0] to-[#0091ff] text-sm font-bold text-white shadow-lg shadow-blue-600/25">
              N
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-bold tracking-tight text-white">NEON CEO</h1>
              <p className="truncate text-[11px] text-slate-400">Owner Dashboard</p>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all ${
                    active
                      ? 'bg-[#0064e0] text-white shadow-md shadow-blue-600/20'
                      : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className={active ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span
                      className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                        active ? 'bg-white text-[#0064e0]' : 'bg-white/10 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Connected Portals */}
        <div className="space-y-3 border-t border-white/[0.08] pt-4">
          <div className="px-2">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              Connected Systems
            </p>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <a
                href="http://localhost:3001"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-slate-400 transition hover:border-white/15 hover:text-white"
              >
                <span>Store</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
              <a
                href="http://localhost:3002"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-slate-400 transition hover:border-white/15 hover:text-white"
              >
                <span>TCS</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
              <a
                href="http://localhost:3003"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-slate-400 transition hover:border-white/15 hover:text-white"
              >
                <span>Staff</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
              <a
                href="http://localhost:3004"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-slate-400 transition hover:border-white/15 hover:text-white"
              >
                <span>Careers</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11px]">
            <span className="flex items-center gap-2 text-slate-400">
              <span
                className={`h-2 w-2 rounded-full ${
                  overview?.greenApi?.connected ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              WhatsApp API
            </span>
            <span className={overview?.greenApi?.connected ? 'text-emerald-400 font-medium' : 'text-amber-300'}>
              {overview?.greenApi?.connected ? 'Live' : 'Syncing'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex flex-1 flex-col min-w-0 h-screen overflow-hidden">
        {/* Top Header Bar */}
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#07090e]/90 px-7 backdrop-blur-md">
          <div className="min-w-0">
            <h2 className="truncate text-[17px] font-semibold tracking-tight text-white">
              {pageMeta[tab].title}
            </h2>
            <p className="truncate text-xs text-slate-400">{pageMeta[tab].subtitle}</p>
          </div>

          <div className="flex items-center gap-2.5">
            {totalPendingApprovals > 0 && (
              <button
                onClick={() => setTab('overview')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-500/20"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>{totalPendingApprovals} Pending</span>
              </button>
            )}
            <button
              onClick={() => {
                refreshAll();
                showToast('Dashboard synced with Neon PostgreSQL');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.09]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Sync</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 overflow-y-auto px-7 py-6">
          <div className="mx-auto max-w-[1280px] space-y-6">
            {loading ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-28 animate-pulse rounded-2xl bg-[#111622]" />
                ))}
              </div>
            ) : (
              <>
                {/* TAB 1: OVERVIEW */}
                {tab === 'overview' && (
                  <div className="space-y-6">
                    {/* 4 KPI Cards */}
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      <div className="rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#131926] to-[#0f131d] p-5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-slate-400">Total Revenue</span>
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/15 text-[#0091ff]">
                            <Wallet className="h-4 w-4" />
                          </div>
                        </div>
                        <p className="mt-3 text-2xl font-bold tracking-tight tabular-nums text-white">
                          PKR {(overview?.orders.revenue_pkr || 0).toLocaleString()}
                        </p>
                        <p className="mt-1.5 text-xs text-slate-400">
                          {overview?.orders.total_orders || 0} orders · Avg PKR {(overview?.orders.avg_order_value_pkr || 0).toLocaleString()}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#131926] to-[#0f131d] p-5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-slate-400">Net Profit</span>
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                            <TrendingUp className="h-4 w-4" />
                          </div>
                        </div>
                        <p className="mt-3 text-2xl font-bold tracking-tight tabular-nums text-emerald-400">
                          PKR {(overview?.orders.profit_pkr || 0).toLocaleString()}
                        </p>
                        <p className="mt-1.5 text-xs text-slate-400">
                          {overview?.orders.margin_pct || 28}% net margin across hardware
                        </p>
                      </div>

                      <div className="rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#131926] to-[#0f131d] p-5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-slate-400">Store Rating</span>
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
                            <Star className="h-4 w-4 fill-amber-400" />
                          </div>
                        </div>
                        <p className="mt-3 text-2xl font-bold tracking-tight tabular-nums text-white">
                          {overview?.products.avg_rating || 4.85}{' '}
                          <span className="text-base font-normal text-amber-400">/ 5.0</span>
                        </p>
                        <p className="mt-1.5 text-xs text-slate-400">
                          {overview?.reviews.total_reviews || 0} verified reviews · {overview?.products.total_stock || 0} in stock
                        </p>
                      </div>

                      <div className="rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#131926] to-[#0f131d] p-5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-slate-400">Staff Today</span>
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/15 text-purple-400">
                            <Users className="h-4 w-4" />
                          </div>
                        </div>
                        <p className="mt-3 text-2xl font-bold tracking-tight tabular-nums text-white">
                          {overview?.staff.present_today || 0}
                          <span className="text-base font-normal text-slate-400">
                            {' '}
                            / {overview?.staff.total_staff || 0} Present
                          </span>
                        </p>
                        <p className="mt-1.5 text-xs text-amber-300">
                          {overview?.staff.on_leave_today || 0} On Leave · {overview?.products.low_stock || 0} low stock SKUs
                        </p>
                      </div>
                    </div>

                    {/* Revenue Chart + Approval Queue */}
                    <div className="grid gap-6 lg:grid-cols-12">
                      <div className="lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#10141f] p-6">
                        <div className="mb-5 flex items-center justify-between">
                          <div>
                            <h3 className="text-sm font-semibold text-white">Revenue & Profit by City</h3>
                            <p className="text-xs text-slate-400">Top performing delivery regions</p>
                          </div>
                          <span className="rounded-full bg-white/[0.05] px-3 py-1 text-[11px] text-slate-300">
                            Live Orders
                          </span>
                        </div>

                        <div className="space-y-4">
                          {(overview?.orders.revenue_by_city || []).map((c) => {
                            const pct = Math.max(10, Math.round((c.revenue_pkr / maxCityRev) * 100));
                            const profit = Math.round(c.revenue_pkr * 0.28);
                            return (
                              <div key={c.city} className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-medium text-slate-200">
                                    {c.city}{' '}
                                    <span className="text-slate-500">· {c.orders_count} orders</span>
                                  </span>
                                  <span className="tabular-nums text-slate-300">
                                    PKR {c.revenue_pkr.toLocaleString()}{' '}
                                    <span className="text-emerald-400">(+PKR {profit.toLocaleString()})</span>
                                  </span>
                                </div>
                                <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-[#0064e0] to-[#38bdf8] transition-all duration-500"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#10141f] p-6">
                        <div className="mb-4 flex items-center justify-between">
                          <div>
                            <h3 className="text-sm font-semibold text-white">Action Required</h3>
                            <p className="text-xs text-slate-400">Owner approvals across all modules</p>
                          </div>
                          <span className="rounded-full bg-[#0064e0]/20 px-2.5 py-0.5 text-xs font-semibold text-[#38bdf8]">
                            {totalPendingApprovals}
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          <button
                            onClick={() => {
                              setTab('hiring');
                              setHrStage('hiring');
                            }}
                            className="flex w-full items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-left transition hover:border-[#0064e0]/50 hover:bg-white/[0.04]"
                          >
                            <div className="flex items-center gap-3">
                              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/15 text-purple-400">
                                <Briefcase className="h-4 w-4" />
                              </span>
                              <div>
                                <p className="text-xs font-semibold text-white">Review AI-Rated CVs</p>
                                <p className="text-[11px] text-slate-400">
                                  {overview?.candidates.pending_hiring || 0} candidates awaiting decision
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="h-4 w-4 text-slate-500" />
                          </button>

                          <button
                            onClick={() => {
                              setTab('hiring');
                              setHrStage('training');
                            }}
                            className="flex w-full items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-left transition hover:border-[#0064e0]/50 hover:bg-white/[0.04]"
                          >
                            <div className="flex items-center gap-3">
                              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                                <GraduationCap className="h-4 w-4" />
                              </span>
                              <div>
                                <p className="text-xs font-semibold text-white">Approve Training → Onboarding</p>
                                <p className="text-[11px] text-emerald-400">
                                  {overview?.candidates.ready_onboard || 0} completed reports ready
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="h-4 w-4 text-slate-500" />
                          </button>

                          <button
                            onClick={() => setTab('marketing')}
                            className="flex w-full items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-left transition hover:border-[#0064e0]/50 hover:bg-white/[0.04]"
                          >
                            <div className="flex items-center gap-3">
                              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
                                <Megaphone className="h-4 w-4" />
                              </span>
                              <div>
                                <p className="text-xs font-semibold text-white">3-Day Top 3 IG/FB Posts</p>
                                <p className="text-[11px] text-amber-300">
                                  {overview?.marketing.pending_campaigns || 0} campaigns ready to publish
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="h-4 w-4 text-slate-500" />
                          </button>

                          <button
                            onClick={() => setTab('whatsapp')}
                            className="flex w-full items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-left transition hover:border-[#0064e0]/50 hover:bg-white/[0.04]"
                          >
                            <div className="flex items-center gap-3">
                              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/15 text-[#0091ff]">
                                <MessageSquare className="h-4 w-4" />
                              </span>
                              <div>
                                <p className="text-xs font-semibold text-white">WhatsApp AI Drafts</p>
                                <p className="text-[11px] text-blue-300">
                                  {overview?.whatsapp.pending_wa || 0} replies awaiting approval
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="h-4 w-4 text-slate-500" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Recent Orders Table */}
                    <div className="rounded-2xl border border-white/[0.08] bg-[#10141f] p-6">
                      <div className="mb-4 flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-white">Recent Orders & TCS Delivery</h3>
                        <span className="text-xs text-slate-400">Showing latest 8 orders</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                          <thead className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-slate-500">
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
                          <tbody className="divide-y divide-white/[0.05]">
                            {orders.slice(0, 8).map((o) => (
                              <tr key={o.id} className="transition hover:bg-white/[0.02]">
                                <td className="py-3 pr-4 font-semibold text-white">{o.order_number}</td>
                                <td className="py-3 pr-4 text-slate-200">{o.customer_name}</td>
                                <td className="py-3 pr-4 text-slate-400">{o.city}</td>
                                <td className="py-3 pr-4 tabular-nums">PKR {o.total_pkr.toLocaleString()}</td>
                                <td className="py-3 pr-4 tabular-nums text-emerald-400">
                                  +PKR {Math.round(o.total_pkr * 0.28).toLocaleString()}
                                </td>
                                <td className="py-3 pr-4 font-mono text-xs text-[#38bdf8]">{o.tcs_tracking_id}</td>
                                <td className="py-3">
                                  <span
                                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusStyle(
                                      o.status
                                    )}`}
                                  >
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
                      <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#10141f] p-1">
                        <button
                          onClick={() => setInvView('stock')}
                          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                            invView === 'stock' ? 'bg-[#0064e0] text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Stock & Products ({products.length})
                        </button>
                        <button
                          onClick={() => setInvView('reviews')}
                          className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                            invView === 'reviews' ? 'bg-[#0064e0] text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Customer Reviews ({reviews.length})
                        </button>
                      </div>

                      {invView === 'stock' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative">
                            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                            <input
                              value={productSearch}
                              onChange={(e) => setProductSearch(e.target.value)}
                              placeholder="Search devices..."
                              className="w-56 rounded-xl border border-white/10 bg-[#10141f] py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-[#0064e0]"
                            />
                          </div>
                          <select
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                            className="rounded-xl border border-white/10 bg-[#10141f] px-3 py-2 text-xs text-slate-200 outline-none focus:border-[#0064e0]"
                          >
                            {categories.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    {invView === 'stock' ? (
                      <div className="rounded-2xl border border-white/[0.08] bg-[#10141f] p-5 overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                          <thead className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-slate-500">
                            <tr>
                              <th className="pb-3 pr-4">Product</th>
                              <th className="pb-3 pr-4">Category</th>
                              <th className="pb-3 pr-4">Price</th>
                              <th className="pb-3 pr-4">Unit Profit</th>
                              <th className="pb-3 pr-4">Stock</th>
                              <th className="pb-3">Rating</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {filteredProducts.map((p) => (
                              <tr key={p.id} className="hover:bg-white/[0.02]">
                                <td className="py-3 pr-4 font-semibold text-white">{p.name}</td>
                                <td className="py-3 pr-4 text-slate-400">{p.category}</td>
                                <td className="py-3 pr-4 tabular-nums">PKR {p.price_pkr.toLocaleString()}</td>
                                <td className="py-3 pr-4 tabular-nums text-emerald-400">
                                  +PKR {Math.round(p.price_pkr * 0.28).toLocaleString()}
                                </td>
                                <td className="py-3 pr-4">
                                  <span
                                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                                      p.stock < 10
                                        ? 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                                        : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                                    }`}
                                  >
                                    {p.stock} units
                                  </span>
                                </td>
                                <td className="py-3 tabular-nums text-amber-400">
                                  ★ {Number(p.rating).toFixed(2)}{' '}
                                  <span className="text-slate-500">({p.review_count})</span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="grid gap-4 md:grid-cols-2">
                        {reviews.map((r) => (
                          <div
                            key={r.id}
                            className="rounded-2xl border border-white/[0.08] bg-[#10141f] p-5 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-white">{r.product_name}</span>
                              <span className="text-xs text-amber-400">{'★'.repeat(r.rating)}</span>
                            </div>
                            <p className="text-[13px] leading-relaxed text-slate-300">“{r.comment}”</p>
                            <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                              <span>{r.customer_name}</span>
                              <span className="rounded-full bg-white/[0.05] px-2 py-0.5 text-slate-400">
                                {r.source}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: 3-DAY MARKETING */}
                {tab === 'marketing' && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-gradient-to-r from-[#121827] to-[#0f1420] p-5">
                      <div>
                        <h3 className="text-sm font-semibold text-white">
                          Automated 3-Day Top 3 Product Showcase
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-400">
                          Picks your top 3 highest-rated products in stock and writes ready-to-paste Instagram & Facebook posts.
                        </p>
                      </div>
                      <button
                        onClick={generateCampaign}
                        className="inline-flex items-center gap-2 rounded-full bg-[#0064e0] px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-600/20 transition hover:bg-[#0457cb]"
                      >
                        <Sparkles className="h-3.5 w-3.5" /> Generate New 3-Day Post
                      </button>
                    </div>

                    <div className="grid gap-5 lg:grid-cols-2">
                      {campaigns.map((c) => (
                        <div
                          key={c.id}
                          className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#10141f] p-5 space-y-4"
                        >
                          <div className="space-y-4">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <span className="text-[11px] font-medium text-[#38bdf8]">
                                  {c.platform} · {c.scheduled_for}
                                </span>
                                <h4 className="mt-0.5 text-[15px] font-bold text-white">{c.title}</h4>
                              </div>
                              <span
                                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusStyle(
                                  c.status
                                )}`}
                              >
                                {c.status === 'published' ? 'Published' : 'Pending Approval'}
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-2.5">
                              {(c.top_products_json || []).map((tp) => (
                                <div
                                  key={tp.name}
                                  className="overflow-hidden rounded-xl border border-white/[0.07] bg-black/30 p-2 text-[11px]"
                                >
                                  <img
                                    src={tp.image_url}
                                    alt={tp.name}
                                    className="h-20 w-full rounded-lg object-cover"
                                  />
                                  <p className="mt-2 truncate font-semibold text-white">{tp.name}</p>
                                  <p className="text-amber-400">★ {tp.rating}</p>
                                </div>
                              ))}
                            </div>

                            <p className="text-[13px] leading-relaxed text-slate-300">{c.caption}</p>
                            <p className="text-xs text-[#38bdf8]">{c.hashtags}</p>
                          </div>

                          <div className="flex gap-2.5 border-t border-white/[0.06] pt-4">
                            <button
                              onClick={() => copyCampaign(c)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-white/15 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
                            >
                              {copiedId === c.id ? (
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              {copiedId === c.id ? 'Copied!' : 'Copy for IG / FB'}
                            </button>
                            {c.status !== 'published' && (
                              <button
                                onClick={() => publishCampaign(c.id)}
                                className="flex-1 rounded-full bg-white py-2 text-xs font-semibold text-black transition hover:bg-slate-200"
                              >
                                Approve & Publish
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* TAB 4: STAFF ATTENDANCE */}
                {tab === 'attendance' && (
                  <div className="space-y-5">
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="rounded-2xl border border-white/[0.08] bg-[#10141f] p-5">
                        <p className="text-xs text-slate-400">Present Today</p>
                        <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-400">
                          {overview?.staff.present_today || 0}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-white/[0.08] bg-[#10141f] p-5">
                        <p className="text-xs text-slate-400">On Leave Today</p>
                        <p className="mt-1.5 text-2xl font-bold tabular-nums text-amber-400">
                          {overview?.staff.on_leave_today || 0}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-white/[0.08] bg-[#10141f] p-5">
                        <p className="text-xs text-slate-400">Total Active Staff</p>
                        <p className="mt-1.5 text-2xl font-bold tabular-nums text-white">
                          {overview?.staff.total_staff || 0}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-white/[0.08] bg-[#10141f] p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex rounded-xl border border-white/[0.08] bg-black/30 p-1">
                          {(['All', 'Present', 'On Leave'] as const).map((status) => (
                            <button
                              key={status}
                              onClick={() => setAttFilter(status)}
                              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                                attFilter === status ? 'bg-white text-black' : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {status}
                            </button>
                          ))}
                        </div>
                        <a
                          href={`${API}/attendance/export`}
                          className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-slate-200"
                        >
                          <Download className="h-3.5 w-3.5" /> Export Excel (.xlsx)
                        </a>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-[13px]">
                          <thead className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-slate-500">
                            <tr>
                              <th className="pb-3 pr-4">Staff Member</th>
                              <th className="pb-3 pr-4">Date</th>
                              <th className="pb-3 pr-4">Check-In</th>
                              <th className="pb-3 pr-4">Method</th>
                              <th className="pb-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.05]">
                            {filteredAttendance.map((a) => (
                              <tr key={a.id} className="hover:bg-white/[0.02]">
                                <td className="py-3 pr-4 font-medium text-white">{a.staff_name}</td>
                                <td className="py-3 pr-4 text-slate-400">{a.date_str}</td>
                                <td className="py-3 pr-4 tabular-nums text-slate-300">
                                  {new Date(a.check_in_time).toLocaleTimeString()}
                                </td>
                                <td className="py-3 pr-4 text-xs text-slate-400">{a.method}</td>
                                <td className="py-3">
                                  <span
                                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusStyle(
                                      a.status
                                    )}`}
                                  >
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

                {/* TAB 5: HIRING -> TRAINING -> ONBOARDING */}
                {tab === 'hiring' && (
                  <div className="space-y-5">
                    <div className="inline-flex flex-wrap gap-1 rounded-xl border border-white/[0.08] bg-[#10141f] p-1">
                      <button
                        onClick={() => setHrStage('hiring')}
                        className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                          hrStage === 'hiring' ? 'bg-[#0064e0] text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Briefcase className="h-3.5 w-3.5" /> 1. Hiring & AI CVs ({hiringList.length})
                      </button>
                      <button
                        onClick={() => setHrStage('training')}
                        className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                          hrStage === 'training' ? 'bg-[#0064e0] text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <GraduationCap className="h-3.5 w-3.5" /> 2. Training Reports ({trainingList.length})
                      </button>
                      <button
                        onClick={() => setHrStage('onboarded')}
                        className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                          hrStage === 'onboarded' ? 'bg-[#0064e0] text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <UserCheck className="h-3.5 w-3.5" /> 3. Onboarded Staff ({onboardedList.length})
                      </button>
                    </div>

                    {hrStage === 'hiring' && (
                      <div className="grid gap-4 lg:grid-cols-2">
                        {hiringList.map((c) => (
                          <div
                            key={c.id}
                            className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#10141f] p-5 space-y-4"
                          >
                            <div className="space-y-3">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <h3 className="text-[15px] font-bold text-white">{c.name}</h3>
                                  <p className="text-xs text-slate-400">
                                    {c.role_applied} · {c.phone}
                                  </p>
                                </div>
                                <div className="flex flex-col items-end">
                                  <span
                                    className={`rounded-full border px-3 py-0.5 text-xs font-bold tabular-nums ${
                                      c.ai_score >= 90
                                        ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                                        : c.ai_score >= 80
                                        ? 'border-blue-500/30 bg-blue-500/15 text-blue-300'
                                        : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                                    }`}
                                  >
                                    AI {c.ai_score}/100
                                  </span>
                                </div>
                              </div>

                              <p className="text-[13px] text-slate-300">{c.ai_summary}</p>
                              <p className="rounded-xl border border-white/[0.05] bg-black/25 p-3 text-xs text-slate-400 line-clamp-3">
                                {c.cv_text}
                              </p>

                              <div className="flex flex-wrap gap-1.5">
                                {(c.ai_strengths_json || []).map((s) => (
                                  <span
                                    key={s}
                                    className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-300"
                                  >
                                    + {s}
                                  </span>
                                ))}
                                {(c.ai_gaps_json || []).map((g) => (
                                  <span
                                    key={g}
                                    className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[11px] text-amber-300"
                                  >
                                    Gap: {g}
                                  </span>
                                ))}
                              </div>
                            </div>

                            {c.stage === 'HIRING_REVIEW' ? (
                              <div className="flex gap-2 border-t border-white/[0.06] pt-3">
                                <button
                                  onClick={() => decideCandidate(c.id, 'select_training', c.name)}
                                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0064e0] py-2 text-xs font-semibold text-white transition hover:bg-[#0457cb]"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Accept for Training
                                </button>
                                <button
                                  onClick={() => decideCandidate(c.id, 'reject', c.name)}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-rose-500/35 px-4 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/10"
                                >
                                  <XCircle className="h-3.5 w-3.5" /> Reject
                                </button>
                              </div>
                            ) : (
                              <span className="inline-flex w-fit rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs text-rose-300">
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
                          <div
                            key={c.id}
                            className="rounded-2xl border border-white/[0.08] bg-[#10141f] p-5 space-y-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-4">
                              <div>
                                <div className="flex items-center gap-2.5">
                                  <h3 className="text-[15px] font-bold text-white">{c.name}</h3>
                                  <span
                                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                      c.stage === 'TRAINING_COMPLETE'
                                        ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                                        : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                                    }`}
                                  >
                                    Course Report: {c.training_score}%
                                  </span>
                                </div>
                                <p className="text-xs text-slate-400">
                                  {c.role_applied} · AI CV Rating: {c.ai_score}/100
                                </p>
                              </div>

                              <div className="flex gap-2">
                                <button
                                  onClick={() => onboardCandidate(c.id, c.name)}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-slate-200"
                                >
                                  <UserCheck className="h-3.5 w-3.5" /> Approve Onboarding → Add to Staff
                                </button>
                                <button
                                  onClick={() => decideCandidate(c.id, 'reject', c.name)}
                                  className="rounded-full border border-rose-500/35 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"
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
                                      passed
                                        ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
                                        : 'border-white/[0.07] bg-black/25 text-slate-400'
                                    }`}
                                  >
                                    <p className="font-semibold">{course}</p>
                                    <p className="mt-1 text-[11px] opacity-80">
                                      {passed ? 'Completed ✓' : 'In Progress'}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {hrStage === 'onboarded' && (
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {onboardedList.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] p-5 space-y-1.5"
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                              Active Staff · Attendance Enabled
                            </span>
                            <h3 className="text-[15px] font-bold text-white">{c.name}</h3>
                            <p className="text-xs text-slate-300">{c.role_applied}</p>
                            <p className="text-xs text-slate-400">
                              AI CV: {c.ai_score}/100 · Training: {c.training_score}%
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 6: WHATSAPP INBOX */}
                {tab === 'whatsapp' && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-slate-400">
                        Review Gemini AI drafts for customer orders, support, and hiring CVs before sending to WhatsApp.
                      </p>
                      <button
                        onClick={() => setShowSim((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-4 py-1.5 text-xs font-medium text-white hover:bg-white/10"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        {showSim ? 'Hide Simulator' : 'Test Incoming Message'}
                      </button>
                    </div>

                    {showSim && (
                      <form
                        onSubmit={simulateWhatsApp}
                        className="grid gap-3 rounded-2xl border border-white/[0.08] bg-[#10141f] p-4 md:grid-cols-5"
                      >
                        <input
                          value={simSender}
                          onChange={(e) => setSimSender(e.target.value)}
                          placeholder="Sender Name"
                          className="rounded-xl border border-white/10 bg-[#07090e] px-3 py-2 text-xs outline-none focus:border-[#0064e0]"
                        />
                        <select
                          value={simType}
                          onChange={(e) => setSimType(e.target.value as 'text' | 'audio' | 'document')}
                          className="rounded-xl border border-white/10 bg-[#07090e] px-3 py-2 text-xs outline-none focus:border-[#0064e0]"
                        >
                          <option value="text">Text (EN / Urdu / Roman)</option>
                          <option value="audio">Voice Note (.ogg)</option>
                          <option value="document">CV / Hiring Inquiry</option>
                        </select>
                        <input
                          value={simText}
                          onChange={(e) => setSimText(e.target.value)}
                          placeholder="Message..."
                          className="rounded-xl border border-white/10 bg-[#07090e] px-3 py-2 text-xs outline-none focus:border-[#0064e0] md:col-span-2"
                        />
                        <button
                          type="submit"
                          disabled={simLoading}
                          className="rounded-full bg-[#0064e0] py-2 text-xs font-semibold text-white hover:bg-[#0457cb]"
                        >
                          {simLoading ? 'Routing...' : 'Run AI Router'}
                        </button>
                      </form>
                    )}

                    <div className="grid gap-4 lg:grid-cols-2">
                      {messages.map((m) => (
                        <div
                          key={m.id}
                          className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#10141f] p-5 space-y-3"
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="truncate text-sm font-bold text-white">{m.sender_name}</span>
                                <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-slate-300">
                                  {m.message_type === 'audio' ? (
                                    <Mic className="h-3 w-3" />
                                  ) : m.message_type === 'document' ? (
                                    <FileText className="h-3 w-3" />
                                  ) : null}
                                  {m.message_type}
                                </span>
                                <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-[#38bdf8]">
                                  {m.detected_intent}
                                </span>
                              </div>
                              <span
                                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${statusStyle(
                                  m.status
                                )}`}
                              >
                                {m.status === 'sent' ? 'Sent' : 'Pending'}
                              </span>
                            </div>

                            <p className="text-[13px] text-slate-300">{m.raw_text}</p>
                            {m.transcript && (
                              <p className="rounded-xl border border-white/[0.06] bg-black/30 p-3 text-xs text-slate-300">
                                <strong className="text-white">Transcript:</strong> {m.transcript}
                              </p>
                            )}

                            <textarea
                              rows={3}
                              value={draftEdits[m.id] ?? m.ai_draft_reply}
                              onChange={(e) => setDraftEdits((prev) => ({ ...prev, [m.id]: e.target.value }))}
                              disabled={m.status === 'sent'}
                              className="w-full rounded-xl border border-white/10 bg-[#07090e] p-3 text-xs leading-relaxed text-slate-200 outline-none focus:border-[#0064e0] disabled:opacity-70"
                            />
                          </div>

                          {m.status !== 'sent' && (
                            <button
                              onClick={() => approveWhatsApp(m)}
                              className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-slate-200"
                            >
                              <Send className="h-3.5 w-3.5" /> Approve & Send
                            </button>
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

      {/* Satisfying Bottom-Right Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full border border-emerald-500/30 bg-[#0f172a] px-4 py-2.5 text-xs font-medium text-emerald-300 shadow-2xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
