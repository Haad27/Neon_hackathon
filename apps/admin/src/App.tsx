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

function badgeClass(status: string) {
  const s = status.toLowerCase();
  if (s.includes('deliver') || s.includes('present') || s.includes('publish') || s.includes('sent') || s.includes('onboard')) {
    return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
  }
  if (s.includes('transit') || s.includes('out for') || s.includes('pick')) {
    return 'bg-[#465fff]/10 text-[#465fff] dark:bg-[#465fff]/15 dark:text-[#7592ff]';
  }
  if (s.includes('leave') || s.includes('pending') || s.includes('book')) {
    return 'bg-amber-500/10 text-amber-600 dark:text-amber-400';
  }
  if (s.includes('reject')) {
    return 'bg-rose-500/10 text-rose-600 dark:text-rose-400';
  }
  return 'bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300';
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem('neon-admin-theme');
      return saved === 'light' || saved === 'dark' ? saved : 'dark';
    } catch {
      return 'dark';
    }
  });
  const isDark = theme === 'dark';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem('neon-admin-theme', theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme, isDark]);

  const chartGridColor = isDark ? '#243044' : '#e2e8f0';
  const chartAxisColor = isDark ? '#94a3b8' : '#64748b';
  const chartCursorFill = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.04)';
  const chartTooltipStyle: React.CSSProperties = {
    backgroundColor: isDark ? '#101828' : '#ffffff',
    borderColor: isDark ? '#243044' : '#e2e8f0',
    borderRadius: '10px',
    fontSize: '12px',
    color: isDark ? '#f1f5f9' : '#0f172a',
    boxShadow: isDark ? 'none' : '0 4px 12px rgba(15, 23, 42, 0.08)',
  };
  const chartTooltipItemStyle: React.CSSProperties = {
    color: isDark ? '#e2e8f0' : '#1e293b',
  };
  const chartTooltipLabelStyle: React.CSSProperties = {
    color: isDark ? '#f8fafc' : '#0f172a',
    fontWeight: 600,
  };

  const [tab, setTab] = useState<Tab>('overview');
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
    const replyText = draftEdits[msg.id] ?? msg.ai_draft_reply;
    await fetch(`${API}/whatsapp/messages/${msg.id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ replyText }),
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

  async function saveImageFile(url: string, filename: string) {
    try {
      const res = await fetch(url);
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
      window.open(url, '_blank');
    }
  }

  async function saveAllCampaignImages(c: Campaign) {
    notify('Downloading 3 product images for IG / FB...');
    for (let i = 0; i < (c.top_products_json || []).length; i++) {
      const tp = c.top_products_json[i];
      const safe = tp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      await saveImageFile(tp.image_url, `${i + 1}-${safe}.jpg`);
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

  const attendanceDays = useMemo(
    () => ['All', ...Array.from(new Set(attendance.map((a) => a.date_str?.slice(8, 10)).filter(Boolean))).sort()],
    [attendance]
  );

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
      badge: (overview?.candidates.pending_hiring || 0) + (overview?.candidates.ready_onboard || 0),
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp Inbox',
      icon: <MessageSquare className="h-[18px] w-[18px]" />,
      badge: overview?.whatsapp.pending_wa,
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
    <div className="flex h-screen w-screen overflow-hidden bg-[#f9fafb] text-slate-900 dark:bg-[#101828] dark:text-slate-100 transition-colors duration-200">
      {/* TailAdmin Sidebar */}
      <aside className="flex w-[260px] shrink-0 flex-col justify-between border-r border-slate-200 bg-white dark:border-[#1d2939] dark:bg-[#171f2f] px-4 py-5 transition-colors duration-200">
        <div className="space-y-6">
          {/* Logo */}
          <div className="flex items-center gap-3 px-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#465fff] text-sm font-bold text-white">
              N
            </div>
            <span className="text-[19px] font-semibold tracking-tight text-slate-900 dark:text-white">TailNEON</span>
          </div>

          {/* MENU Section */}
          <div>
            <p className="mb-2.5 px-3 text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Menu
            </p>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-[14px] font-medium transition-colors ${
                      active
                        ? 'bg-[#465fff]/10 text-[#465fff] dark:bg-[#465fff]/15 dark:text-[#7592ff]'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.04] dark:hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <span className={active ? 'text-[#465fff] dark:text-[#7592ff]' : 'text-slate-500 dark:text-slate-400'}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </span>
                    {item.badge ? (
                      <span className="rounded-md bg-[#465fff]/10 text-[#465fff] dark:bg-[#465fff]/20 dark:text-[#7592ff] px-1.5 py-0.5 text-[11px] font-semibold">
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
        <div className="space-y-3 border-t border-slate-200 dark:border-[#1d2939] pt-4">
          <p className="px-2 text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Websites
          </p>
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {[
              { label: 'Storefront', url: 'http://localhost:5173' },
              { label: 'TCS Courier', url: 'http://localhost:5174' },
              { label: 'Staff Kiosk', url: 'http://localhost:3003' },
              { label: 'Careers', url: 'http://localhost:3004' },
            ].map((p) => (
              <a
                key={p.label}
                href={p.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 transition hover:border-slate-300 hover:text-slate-900 dark:border-[#243044] dark:bg-[#101828]/60 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-white"
              >
                <span>{p.label}</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0 h-screen overflow-hidden">
        {/* TailAdmin Top Header */}
        <header className="flex h-[68px] shrink-0 items-center justify-between border-b border-slate-200 bg-white dark:border-[#1d2939] dark:bg-[#171f2f] px-6 transition-colors duration-200">
          <div className="relative w-72 sm:w-96">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={globalSearch}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                if (e.target.value && tab === 'overview') setTab('inventory');
              }}
              placeholder="Search products, orders, staff..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-[#465fff] dark:border-[#243044] dark:bg-[#101828] dark:text-slate-200 dark:placeholder-slate-500"
            />
          </div>

          <div className="flex items-center gap-3">
            {/* Day / Night Theme Toggle */}
            <div
              role="group"
              aria-label="Theme mode"
              className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-[#243044] dark:bg-[#101828]"
            >
              <button
                type="button"
                onClick={() => {
                  if (isDark) {
                    setTheme('light');
                    notify('Switched to Day Mode');
                  }
                }}
                aria-pressed={!isDark}
                title="Day Mode"
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  !isDark
                    ? 'bg-white text-amber-600 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Day</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isDark) {
                    setTheme('dark');
                    notify('Switched to Night Mode');
                  }
                }}
                aria-pressed={isDark}
                title="Night Mode"
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  isDark
                    ? 'bg-[#171f2f] text-[#7592ff] shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Night</span>
              </button>
            </div>

            <button
              onClick={syncStoreData}
              disabled={syncingStore}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-[#465fff] hover:text-slate-900 disabled:opacity-50 dark:border-[#243044] dark:bg-[#101828] dark:text-slate-300 dark:hover:text-white"
              title="Pull latest products, orders & TCS shipments from asaan-karobar"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingStore ? 'animate-spin text-[#465fff] dark:text-[#7592ff]' : ''}`} />
              <span>{syncingStore ? 'Syncing...' : 'Sync Store'}</span>
            </button>

            <button
              onClick={() => {
                refreshAll();
                notify('Synced with Neon PostgreSQL');
              }}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-500 transition hover:text-slate-900 dark:border-[#243044] dark:bg-[#101828] dark:text-slate-400 dark:hover:text-white"
              title="Refresh data"
            >
              <RefreshCw className="h-4 w-4" />
            </button>

            <button
              onClick={() => setTab('hiring')}
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-500 transition hover:text-slate-900 dark:border-[#243044] dark:bg-[#101828] dark:text-slate-400 dark:hover:text-white"
              title="Pending approvals"
            >
              <Bell className="h-4 w-4" />
              {totalPending > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-400" />
              )}
            </button>

            <div className="flex items-center gap-2.5 border-l border-slate-200 dark:border-[#243044] pl-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#465fff]/15 text-xs font-semibold text-[#465fff] dark:bg-[#465fff]/20 dark:text-[#7592ff]">
                CEO
              </div>
              <div className="hidden sm:block">
                <p className="text-xs font-medium text-slate-900 dark:text-white">Owner Account</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  WhatsApp {overview?.greenApi?.connected ? 'Connected' : 'Syncing'}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Workspace */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-[1320px] space-y-6">
            {loading ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200 dark:bg-[#171f2f]" />
                ))}
              </div>
            ) : (
              <>
                {/* TAB 1: DASHBOARD (TailAdmin Reference Layout) */}
                {tab === 'overview' && (
                  <div className="space-y-6">
                    {/* Top Row: Left (2 KPIs + Bar Chart) | Right (Monthly Profit Target Gauge) */}
                    <div className="grid gap-6 xl:grid-cols-12">
                      <div className="xl:col-span-7 space-y-6">
                        <div className="grid gap-5 sm:grid-cols-2">
                          {/* KPI 1 */}
                          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-5">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-[#1e293b] dark:text-slate-200">
                              <TrendingUp className="h-5 w-5" />
                            </div>
                            <div className="mt-4 flex items-end justify-between">
                              <div>
                                <p className="text-sm text-slate-500 dark:text-slate-400">Total Revenue</p>
                                <h3 className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
                                  PKR {(overview?.orders.revenue_pkr || 0).toLocaleString()}
                                </h3>
                              </div>
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                <ArrowUpRight className="h-3.5 w-3.5" /> +14.2%
                              </span>
                            </div>
                          </div>

                          {/* KPI 2 */}
                          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-5">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-[#1e293b] dark:text-slate-200">
                              <Package className="h-5 w-5" />
                            </div>
                            <div className="mt-4 flex items-end justify-between">
                              <div>
                                <p className="text-sm text-slate-500 dark:text-slate-400">Net Profit ({overview?.orders.margin_pct || 28}%)</p>
                                <h3 className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
                                  PKR {(overview?.orders.profit_pkr || 0).toLocaleString()}
                                </h3>
                              </div>
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                <ArrowUpRight className="h-3.5 w-3.5" /> +18.6%
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Monthly Sales & Profit Bar Chart */}
                        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-6">
                          <div className="mb-4 flex items-center justify-between">
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Monthly Revenue & Profit (PKR k)</h3>
                            <span className="text-xs text-slate-500 dark:text-slate-400">Last 6 months</span>
                          </div>
                          <div className="h-56 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={MONTHLY_SALES} barGap={6}>
                                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                                <XAxis dataKey="month" stroke={chartAxisColor} fontSize={12} tickLine={false} axisLine={false} />
                                <YAxis stroke={chartAxisColor} fontSize={12} tickLine={false} axisLine={false} />
                                <Tooltip
                                  cursor={{ fill: chartCursorFill }}
                                  contentStyle={chartTooltipStyle}
                                  itemStyle={chartTooltipItemStyle}
                                  labelStyle={chartTooltipLabelStyle}
                                />
                                <Bar dataKey="revenue" name="Revenue (k)" fill="#465fff" radius={[6, 6, 0, 0]} maxBarSize={22} />
                                <Bar dataKey="profit" name="Profit (k)" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={22} />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      </div>

                      {/* Right Column: TailAdmin Semi-Circle Target + Store & Staff Snapshot */}
                      <div className="xl:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-6">
                        <div>
                          <div className="flex items-start justify-between">
                            <div>
                              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Monthly Target</h3>
                              <p className="text-xs text-slate-500 dark:text-slate-400">Profit & store performance</p>
                            </div>
                            <span className="rounded-full bg-[#465fff]/10 text-[#465fff] dark:bg-[#465fff]/15 dark:text-[#7592ff] px-2.5 py-0.5 text-xs font-medium">
                              {overview?.products.avg_rating || 4.85} ★ Rating
                            </span>
                          </div>

                          {/* Semi-Circle Progress Gauge */}
                          <div className="relative mx-auto mt-6 flex w-64 flex-col items-center">
                            <svg viewBox="0 0 200 115" className="w-full overflow-visible">
                              <path
                                d="M 20 100 A 80 80 0 0 1 180 100"
                                fill="none"
                                stroke={isDark ? '#243044' : '#e2e8f0'}
                                strokeWidth="14"
                                strokeLinecap="round"
                              />
                              <path
                                d="M 20 100 A 80 80 0 0 1 180 100"
                                fill="none"
                                stroke="#465fff"
                                strokeWidth="14"
                                strokeLinecap="round"
                                strokeDasharray="251.3"
                                strokeDashoffset={251.3 * (1 - targetProgress / 100)}
                              />
                            </svg>
                            <div className="-mt-12 text-center">
                              <p className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums">{targetProgress}%</p>
                              <span className="mt-1 inline-block rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                +10.4% vs last month
                              </span>
                            </div>
                          </div>

                          <p className="mt-6 text-center text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                            {overview?.orders.total_orders || 0} orders fulfilled across Pakistan with{' '}
                            {overview?.reviews.total_reviews || 0} verified reviews.
                          </p>
                        </div>

                        <div className="mt-6 grid grid-cols-3 divide-x divide-slate-200 border-t border-slate-200 dark:divide-[#243044] dark:border-[#243044] pt-4 text-center">
                          <div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">Staff Present</p>
                            <p className="mt-1 text-base font-bold text-slate-900 dark:text-white tabular-nums">
                              {overview?.staff.present_today || 0}/{overview?.staff.total_staff || 0}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">On Leave</p>
                            <p className="mt-1 text-base font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                              {overview?.staff.on_leave_today || 0}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">Stock Units</p>
                            <p className="mt-1 text-base font-bold text-slate-900 dark:text-white tabular-nums">
                              {overview?.products.total_stock || 0}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Middle Row: City Revenue Area Chart + Pending Approvals */}
                    <div className="grid gap-6 xl:grid-cols-12">
                      <div className="xl:col-span-7 rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-6">
                        <div className="mb-4 flex items-center justify-between">
                          <div>
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Revenue by City (PKR k)</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">Top delivery markets</p>
                          </div>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            Avg Order: PKR {(overview?.orders.avg_order_value_pkr || 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="h-52 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={cityChartData}>
                              <defs>
                                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#465fff" stopOpacity={0.35} />
                                  <stop offset="95%" stopColor="#465fff" stopOpacity={0} />
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} vertical={false} />
                              <XAxis dataKey="city" stroke={chartAxisColor} fontSize={12} tickLine={false} axisLine={false} />
                              <YAxis stroke={chartAxisColor} fontSize={12} tickLine={false} axisLine={false} />
                              <Tooltip
                                contentStyle={chartTooltipStyle}
                                itemStyle={chartTooltipItemStyle}
                                labelStyle={chartTooltipLabelStyle}
                              />
                              <Area
                                type="monotone"
                                dataKey="revenue"
                                name="Revenue (k)"
                                stroke="#465fff"
                                strokeWidth={2.5}
                                fillOpacity={1}
                                fill="url(#revGrad)"
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      <div className="xl:col-span-5 rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-6">
                        <div className="mb-4 flex items-center justify-between">
                          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Owner Approvals</h3>
                          <span className="text-xs font-medium text-[#465fff] dark:text-[#7592ff]">{totalPending} pending</span>
                        </div>

                        <div className="divide-y divide-slate-200 dark:divide-[#243044]">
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
                              label: '3-Day Top 3 IG/FB Posts',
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
                                <p className="text-sm font-medium text-slate-900 dark:text-white">{row.label}</p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">{row.sub}</p>
                              </div>
                              <ChevronRight className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Recent Orders Table */}
                    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-6">
                      <h3 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">Recent Orders</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-slate-200 dark:border-[#243044] text-xs font-medium text-slate-500 dark:text-slate-400">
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
                          <tbody className="divide-y divide-slate-200 dark:divide-[#243044]/70">
                            {orders.slice(0, 6).map((o) => (
                              <tr key={o.id}>
                                <td className="py-3.5 pr-4 font-medium text-slate-900 dark:text-white">{o.order_number}</td>
                                <td className="py-3.5 pr-4 text-slate-600 dark:text-slate-300">{o.customer_name}</td>
                                <td className="py-3.5 pr-4 text-slate-500 dark:text-slate-400">{o.city}</td>
                                <td className="py-3.5 pr-4 tabular-nums text-slate-700 dark:text-slate-200">PKR {o.total_pkr.toLocaleString()}</td>
                                <td className="py-3.5 pr-4 tabular-nums text-emerald-600 dark:text-emerald-400">
                                  +PKR {Math.round(o.total_pkr * 0.28).toLocaleString()}
                                </td>
                                <td className="py-3.5 pr-4 font-mono text-xs text-[#465fff] dark:text-[#7592ff]">{o.tcs_tracking_id}</td>
                                <td className="py-3.5">
                                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass(o.status)}`}>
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
                      <div className="inline-flex rounded-lg border border-slate-200 bg-white dark:border-[#243044] dark:bg-[#171f2f] p-1">
                        <button
                          onClick={() => setInvView('stock')}
                          className={`rounded-md px-4 py-1.5 text-xs font-medium transition ${
                            invView === 'stock' ? 'bg-[#465fff] text-white' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                          }`}
                        >
                          Stock ({products.length})
                        </button>
                        <button
                          onClick={() => setInvView('reviews')}
                          className={`rounded-md px-4 py-1.5 text-xs font-medium transition ${
                            invView === 'reviews' ? 'bg-[#465fff] text-white' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                          }`}
                        >
                          Reviews ({reviews.length})
                        </button>
                      </div>

                      {invView === 'stock' && (
                        <select
                          value={categoryFilter}
                          onChange={(e) => setCategoryFilter(e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-[#465fff] dark:border-[#243044] dark:bg-[#171f2f] dark:text-slate-200"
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
                      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-6 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-slate-200 dark:border-[#243044] text-xs font-medium text-slate-500 dark:text-slate-400">
                            <tr>
                              <th className="pb-3 pr-4">Product</th>
                              <th className="pb-3 pr-4">Category</th>
                              <th className="pb-3 pr-4">Price</th>
                              <th className="pb-3 pr-4">Unit Profit</th>
                              <th className="pb-3 pr-4">Stock</th>
                              <th className="pb-3">Rating</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-[#243044]/70">
                            {filteredProducts.map((p) => (
                              <tr key={p.id}>
                                <td className="py-3.5 pr-4 font-medium text-slate-900 dark:text-white">{p.name}</td>
                                <td className="py-3.5 pr-4 text-slate-500 dark:text-slate-400">{p.category}</td>
                                <td className="py-3.5 pr-4 tabular-nums text-slate-700 dark:text-slate-200">PKR {p.price_pkr.toLocaleString()}</td>
                                <td className="py-3.5 pr-4 tabular-nums text-emerald-600 dark:text-emerald-400">
                                  +PKR {Math.round(p.price_pkr * 0.28).toLocaleString()}
                                </td>
                                <td className="py-3.5 pr-4">
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                      p.stock < 10
                                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                        : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                    }`}
                                  >
                                    {p.stock} units
                                  </span>
                                </td>
                                <td className="py-3.5 tabular-nums text-amber-600 dark:text-amber-400">
                                  ★ {Number(p.rating).toFixed(2)} <span className="text-slate-400 dark:text-slate-500">({p.review_count})</span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="grid gap-4 md:grid-cols-2">
                        {reviews.map((r) => (
                          <div key={r.id} className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-5 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-semibold text-slate-900 dark:text-white">{r.product_name}</span>
                              <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                                <Star className="h-3.5 w-3.5 fill-amber-500 dark:fill-amber-400" /> {r.rating}.0
                              </span>
                            </div>
                            <p className="text-sm text-slate-600 dark:text-slate-300">“{r.comment}”</p>
                            <p className="text-xs text-slate-400 dark:text-slate-500">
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
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-5">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">3-Day Top 3 AI Marketing</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Save the 3 product images & copy caption with verified reviews for Instagram or Facebook carousel upload.
                        </p>
                      </div>
                      <button
                        onClick={generateCampaign}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#465fff] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#3a52eb]"
                      >
                        <Sparkles className="h-3.5 w-3.5" /> Generate New Post
                      </button>
                    </div>

                    <div className="grid gap-5 lg:grid-cols-2">
                      {campaigns.map((c) => (
                        <div
                          key={c.id}
                          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-5 space-y-4"
                        >
                          <div className="space-y-4">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <span className="text-xs text-[#465fff] dark:text-[#7592ff]">
                                  {c.platform} · {c.scheduled_for}
                                </span>
                                <h4 className="mt-0.5 text-base font-semibold text-slate-900 dark:text-white">{c.title}</h4>
                              </div>
                              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass(c.status)}`}>
                                {c.status === 'published' ? 'Published' : 'Pending'}
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-2.5">
                              {(c.top_products_json || []).map((tp, idx) => (
                                <div
                                  key={tp.name}
                                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 dark:border-[#243044] dark:bg-[#101828] p-2.5 text-xs"
                                >
                                  <div>
                                    <img
                                      src={tp.image_url}
                                      alt={tp.name}
                                      className="h-20 w-full rounded-lg object-cover"
                                    />
                                    <p className="mt-2 truncate font-medium text-slate-900 dark:text-white">{tp.name}</p>
                                    <p className="text-amber-600 dark:text-amber-400">★ {tp.rating}</p>
                                    {tp.top_review && (
                                      <p className="mt-1.5 line-clamp-2 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                                        “{tp.top_review}”
                                      </p>
                                    )}
                                  </div>
                                  <button
                                    onClick={() =>
                                      saveImageFile(
                                        tp.image_url,
                                        `${idx + 1}-${tp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`
                                      )
                                    }
                                    className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-md border border-slate-200 py-1 text-[10px] text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-[#243044] dark:text-slate-300 dark:hover:bg-white/[0.05] dark:hover:text-white"
                                  >
                                    <Download className="h-2.5 w-2.5" /> Save Pic
                                  </button>
                                </div>
                              ))}
                            </div>

                            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{c.caption}</p>
                            <p className="text-xs text-[#465fff] dark:text-[#7592ff]">{c.hashtags}</p>
                          </div>

                          <div className="flex flex-wrap gap-2 border-t border-slate-200 dark:border-[#243044] pt-4">
                            <button
                              onClick={() => saveAllCampaignImages(c)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#243044] dark:text-slate-200 dark:hover:bg-white/[0.04]"
                            >
                              <Download className="h-3.5 w-3.5" /> Save 3 Images
                            </button>
                            <button
                              onClick={() => copyCampaign(c)}
                              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#243044] dark:text-slate-200 dark:hover:bg-white/[0.04]"
                            >
                              {copiedId === c.id ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              {copiedId === c.id ? 'Copied!' : 'Copy Caption + Reviews'}
                            </button>
                            {c.status !== 'published' && (
                              <button
                                onClick={() => publishCampaign(c.id)}
                                className="rounded-lg bg-[#465fff] px-4 py-2 text-xs font-medium text-white hover:bg-[#3a52eb]"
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

                {/* TAB 4: STAFF ATTENDANCE (DAYS / MONTHS / YEARS) */}
                {tab === 'attendance' && (
                  <div className="space-y-5">
                    <div className="grid gap-5 sm:grid-cols-3">
                      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-5">
                        <p className="text-xs text-slate-500 dark:text-slate-400">Present (Filtered)</p>
                        <p className="mt-1.5 text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {filteredPresentCount}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-5">
                        <p className="text-xs text-slate-500 dark:text-slate-400">On Leave (Filtered)</p>
                        <p className="mt-1.5 text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                          {filteredLeaveCount}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-5">
                        <p className="text-xs text-slate-500 dark:text-slate-400">Records Shown / Total Staff</p>
                        <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                          {filteredAttendance.length}{' '}
                          <span className="text-sm font-normal text-slate-500 dark:text-slate-400">/ {staffList.length} staff</span>
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 dark:border-[#243044] dark:bg-[#101828] p-1">
                            {(['All', 'Present', 'On Leave'] as const).map((status) => (
                              <button
                                key={status}
                                onClick={() => setAttFilter(status)}
                                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                                  attFilter === status ? 'bg-[#465fff] text-white' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                                }`}
                              >
                                {status}
                              </button>
                            ))}
                          </div>

                          <select
                            value={attYear}
                            onChange={(e) => setAttYear(e.target.value)}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 outline-none focus:border-[#465fff] dark:border-[#243044] dark:bg-[#101828] dark:text-slate-200"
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
                            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 outline-none focus:border-[#465fff] dark:border-[#243044] dark:bg-[#101828] dark:text-slate-200"
                          >
                            <option value="All">All Months</option>
                            <option value="12">December</option>
                            <option value="11">November</option>
                            <option value="10">October</option>
                            <option value="09">September</option>
                          </select>

                          <select
                            value={attDay}
                            onChange={(e) => setAttDay(e.target.value)}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 outline-none focus:border-[#465fff] dark:border-[#243044] dark:bg-[#101828] dark:text-slate-200"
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
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-700 hover:border-slate-300 dark:border-[#243044] dark:bg-[#101828] dark:text-white dark:hover:border-slate-500"
                        >
                          <Download className="h-3.5 w-3.5" /> Export Excel (.xlsx)
                        </a>
                      </div>

                      <div className="max-h-[460px] overflow-y-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="sticky top-0 bg-white dark:bg-[#171f2f] border-b border-slate-200 dark:border-[#243044] text-xs font-medium text-slate-500 dark:text-slate-400">
                            <tr>
                              <th className="pb-3 pr-4">Staff Member</th>
                              <th className="pb-3 pr-4">Date</th>
                              <th className="pb-3 pr-4">Time</th>
                              <th className="pb-3 pr-4">Method</th>
                              <th className="pb-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-[#243044]/70">
                            {filteredAttendance.map((a) => (
                              <tr key={a.id}>
                                <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">{a.staff_name}</td>
                                <td className="py-3 pr-4 text-slate-500 dark:text-slate-400">{a.date_str}</td>
                                <td className="py-3 pr-4 tabular-nums text-slate-600 dark:text-slate-300">
                                  {new Date(a.check_in_time).toLocaleTimeString()}
                                </td>
                                <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400">{a.method}</td>
                                <td className="py-3">
                                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeClass(a.status)}`}>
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
                    <div className="inline-flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white dark:border-[#243044] dark:bg-[#171f2f] p-1">
                      <button
                        onClick={() => setHrStage('hiring')}
                        className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-medium ${
                          hrStage === 'hiring' ? 'bg-[#465fff] text-white' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        <Briefcase className="h-3.5 w-3.5" /> 1. Hiring CVs ({hiringList.length})
                      </button>
                      <button
                        onClick={() => setHrStage('training')}
                        className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-medium ${
                          hrStage === 'training' ? 'bg-[#465fff] text-white' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        <GraduationCap className="h-3.5 w-3.5" /> 2. Training Reports ({trainingList.length})
                      </button>
                      <button
                        onClick={() => setHrStage('onboarded')}
                        className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-medium ${
                          hrStage === 'onboarded' ? 'bg-[#465fff] text-white' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        <UserCheck className="h-3.5 w-3.5" /> 3. Onboarding & Team ({staffList.length + trainingList.length})
                      </button>
                    </div>

                    {hrStage === 'hiring' && (
                      <div className="grid gap-5 lg:grid-cols-2">
                        {hiringList.map((c) => (
                          <div
                            key={c.id}
                            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-5 space-y-4"
                          >
                            <div className="space-y-3">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">{c.name}</h3>
                                  <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {c.role_applied} · {c.phone}
                                  </p>
                                </div>
                                <span className="rounded-md bg-[#465fff]/10 text-[#465fff] dark:bg-[#465fff]/15 dark:text-[#7592ff] px-2.5 py-1 text-xs font-semibold tabular-nums">
                                  AI {c.ai_score}/100
                                </span>
                              </div>

                              <p className="text-sm text-slate-600 dark:text-slate-300">{c.ai_summary}</p>

                              <a
                                href={`${API}/candidates/${c.id}/cv.pdf`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-[#465fff] transition hover:border-[#465fff] dark:border-[#243044] dark:bg-[#101828] dark:text-[#7592ff]"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                <span>View Full CV (PDF)</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>

                            {c.stage === 'HIRING_REVIEW' ? (
                              <div className="flex gap-2 border-t border-slate-200 dark:border-[#243044] pt-4">
                                <button
                                  onClick={() => decideCandidate(c.id, 'select_training', c.name)}
                                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#465fff] py-2 text-xs font-medium text-white hover:bg-[#3a52eb]"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Accept for Training
                                </button>
                                <button
                                  onClick={() => decideCandidate(c.id, 'reject', c.name)}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:border-[#243044] dark:text-rose-400"
                                >
                                  <XCircle className="h-3.5 w-3.5" /> Reject
                                </button>
                              </div>
                            ) : (
                              <span className="w-fit rounded-full bg-rose-500/10 px-2.5 py-1 text-xs text-rose-600 dark:text-rose-400">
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
                          <div key={c.id} className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-4">
                              <div>
                                <div className="flex items-center gap-2.5">
                                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">{c.name}</h3>
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                      c.stage === 'TRAINING_COMPLETE'
                                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                    }`}
                                  >
                                    Courses: {c.training_score}%
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {c.role_applied} · AI CV: {c.ai_score}/100
                                </p>
                              </div>

                              <div className="flex gap-2">
                                <a
                                  href={`${API}/candidates/${c.id}/cv.pdf`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 dark:border-[#243044] dark:text-slate-300 dark:hover:text-white"
                                >
                                  <FileText className="h-3.5 w-3.5" /> CV PDF
                                </a>
                                <button
                                  onClick={() => onboardCandidate(c.id, c.name)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#465fff] px-4 py-2 text-xs font-medium text-white hover:bg-[#3a52eb]"
                                >
                                  <UserCheck className="h-3.5 w-3.5" /> Approve Onboarding
                                </button>
                                <button
                                  onClick={() => decideCandidate(c.id, 'reject', c.name)}
                                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:border-[#243044] dark:text-rose-400"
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
                                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300'
                                        : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-[#243044] dark:bg-[#101828] dark:text-slate-400'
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

                    {hrStage === 'onboarded' && (
                      <div className="space-y-4">
                        <div className="inline-flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white dark:border-[#243044] dark:bg-[#171f2f] p-1">
                          {[
                            { id: 'all', label: `All Team (${staffList.length + trainingList.length})` },
                            { id: 'existing', label: `Existing Staff (${staffList.filter((s) => !s.onboarded_from_candidate_id).length})` },
                            { id: 'new', label: `New Hires (${onboardedList.length + staffList.filter((s) => s.onboarded_from_candidate_id).length})` },
                            { id: 'intermediate', label: `Intermediate / Training (${trainingList.length})` },
                          ].map((f) => (
                            <button
                              key={f.id}
                              onClick={() => setRosterFilter(f.id as 'all' | 'existing' | 'new' | 'intermediate')}
                              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                                rosterFilter === f.id ? 'bg-[#465fff] text-white' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-6 overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 dark:border-[#243044] text-xs font-medium text-slate-500 dark:text-slate-400">
                              <tr>
                                <th className="pb-3 pr-4">Employee</th>
                                <th className="pb-3 pr-4">Role</th>
                                <th className="pb-3 pr-4">Department</th>
                                <th className="pb-3 pr-4">Contact</th>
                                <th className="pb-3">Stage</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-[#243044]/70">
                              {(rosterFilter === 'all' || rosterFilter === 'existing' || rosterFilter === 'new') &&
                                staffList
                                  .filter((s) => {
                                    const isNew = Boolean(s.onboarded_from_candidate_id) || s.name === 'Hafsa Nadeem' || s.name === 'Asadullah Khan';
                                    if (rosterFilter === 'new') return isNew;
                                    if (rosterFilter === 'existing') return !isNew;
                                    return true;
                                  })
                                  .map((s) => {
                                    const isNew = Boolean(s.onboarded_from_candidate_id) || s.name === 'Hafsa Nadeem' || s.name === 'Asadullah Khan';
                                    return (
                                      <tr key={`staff-${s.id}`}>
                                        <td className="py-3 pr-4">
                                          <p className="font-medium text-slate-900 dark:text-white">{s.name}</p>
                                          <p className="text-xs text-slate-400 dark:text-slate-500">{s.employee_code}</p>
                                        </td>
                                        <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{s.role}</td>
                                        <td className="py-3 pr-4 text-slate-500 dark:text-slate-400">{s.department}</td>
                                        <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400">{s.phone}</td>
                                        <td className="py-3">
                                          <span
                                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                              isNew
                                                ? 'bg-[#465fff]/10 text-[#465fff] dark:bg-[#465fff]/15 dark:text-[#7592ff]'
                                                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                            }`}
                                          >
                                            {isNew ? 'New Hire' : 'Existing Staff'}
                                          </span>
                                        </td>
                                      </tr>
                                    );
                                  })}

                              {(rosterFilter === 'all' || rosterFilter === 'intermediate') &&
                                trainingList.map((c) => (
                                  <tr key={`train-${c.id}`}>
                                    <td className="py-3 pr-4">
                                      <p className="font-medium text-slate-900 dark:text-white">{c.name}</p>
                                      <p className="text-xs text-slate-400 dark:text-slate-500">Trainee · {c.training_score}% complete</p>
                                    </td>
                                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">{c.role_applied}</td>
                                    <td className="py-3 pr-4 text-slate-500 dark:text-slate-400">Training Academy</td>
                                    <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400">{c.phone}</td>
                                    <td className="py-3">
                                      <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                                        Intermediate
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 6: MINIMAL WHATSAPP INBOX */}
                {tab === 'whatsapp' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Pending AI drafts requiring approval ({messages.filter((m) => m.status !== 'sent').length})
                      </p>
                      <button
                        onClick={() => setShowSim((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-slate-300 dark:border-[#243044] dark:bg-[#171f2f] dark:text-white dark:hover:border-slate-500"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        {showSim ? 'Hide Test' : 'Test Message'}
                      </button>
                    </div>

                    {showSim && (
                      <form
                        onSubmit={simulateWhatsApp}
                        className="grid gap-3 rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-4 md:grid-cols-5"
                      >
                        <input
                          value={simSender}
                          onChange={(e) => setSimSender(e.target.value)}
                          placeholder="Sender"
                          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-[#465fff] dark:border-[#243044] dark:bg-[#101828] dark:text-slate-200 dark:placeholder-slate-500"
                        />
                        <select
                          value={simType}
                          onChange={(e) => setSimType(e.target.value as 'text' | 'audio' | 'document')}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#465fff] dark:border-[#243044] dark:bg-[#101828] dark:text-slate-200"
                        >
                          <option value="text">Text (EN/Urdu)</option>
                          <option value="audio">Voice Note</option>
                          <option value="document">CV / Hiring</option>
                        </select>
                        <input
                          value={simText}
                          onChange={(e) => setSimText(e.target.value)}
                          placeholder="Message..."
                          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-[#465fff] dark:border-[#243044] dark:bg-[#101828] dark:text-slate-200 dark:placeholder-slate-500 md:col-span-2"
                        />
                        <button
                          type="submit"
                          disabled={simLoading}
                          className="rounded-lg bg-[#465fff] py-2 text-xs font-medium text-white hover:bg-[#3a52eb]"
                        >
                          {simLoading ? 'Routing...' : 'Send Test'}
                        </button>
                      </form>
                    )}

                    <div className="space-y-3">
                      {messages.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-[#243044] dark:bg-[#171f2f] dark:shadow-none p-4 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900 dark:text-white">{m.sender_name}</span>
                              {m.message_type === 'audio' && <Mic className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />}
                              {m.message_type === 'document' && <FileText className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />}
                              <span className="rounded-md bg-[#465fff]/10 px-2 py-0.5 text-[11px] font-medium text-[#465fff] dark:bg-[#465fff]/15 dark:text-[#7592ff]">
                                {m.detected_intent}
                              </span>
                            </div>
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badgeClass(m.status)}`}>
                              {m.status === 'sent' ? 'Sent' : 'Pending'}
                            </span>
                          </div>

                          <p className="text-sm text-slate-600 dark:text-slate-300">{m.transcript || m.raw_text}</p>

                          {m.status !== 'sent' ? (
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                              <textarea
                                rows={2}
                                value={draftEdits[m.id] ?? m.ai_draft_reply}
                                onChange={(e) => setDraftEdits((prev) => ({ ...prev, [m.id]: e.target.value }))}
                                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-700 outline-none focus:border-[#465fff] dark:border-[#243044] dark:bg-[#101828] dark:text-slate-200"
                              />
                              <button
                                onClick={() => approveWhatsApp(m)}
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#465fff] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#3a52eb]"
                              >
                                <Send className="h-3.5 w-3.5" /> Approve & Send
                              </button>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-400 dark:text-slate-500 truncate">Replied: {m.ai_draft_reply}</p>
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
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-emerald-600 shadow-lg dark:border-[#243044] dark:bg-[#171f2f] dark:text-emerald-400 dark:shadow-xl">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
