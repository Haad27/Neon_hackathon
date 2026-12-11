import React, { useEffect, useMemo, useState } from 'react';
import {
  ShoppingBag,
  Search,
  Star,
  Sparkles,
  Truck,
  CheckCircle2,
  X,
  Plus,
  Minus,
  ArrowUpRight,
  ShieldCheck,
  Cpu,
  Globe,
} from 'lucide-react';

const API = (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL || '/api';

interface Product {
  id: number;
  slug: string;
  name: string;
  category: string;
  tagline: string;
  description: string;
  price_pkr: number;
  stock: number;
  rating: number;
  review_count: number;
  image_url: string;
  specs_json: string[];
  featured: boolean;
}

interface Review {
  id: number;
  customer_name: string;
  rating: number;
  comment: string;
  source: string;
  created_at: string;
}

interface CartItem {
  product: Product;
  qty: number;
}

interface OrderResult {
  order: {
    order_number: string;
    total_pkr: number;
    delivery_fee_pkr: number;
    tcs_tracking_id: string;
    city: string;
  };
  shipment: {
    tracking_id: string;
    status: string;
    estimated_delivery: string;
  };
}

const CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar'];

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [bagOpen, setBagOpen] = useState(false);

  // Meta-style UI state
  const [scrolled, setScrolled] = useState(false);
  const [showBanner, setShowBanner] = useState(true);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);

  // Checkout state
  const [customerName, setCustomerName] = useState('Zainab Tariq');
  const [customerPhone, setCustomerPhone] = useState('+92-300-5551234');
  const [city, setCity] = useState('Lahore');
  const [address, setAddress] = useState('24-C Main Boulevard, Gulberg III, Lahore');
  const [submitting, setSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState<OrderResult | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  async function loadProducts() {
    try {
      const res = await fetch(`${API}/products`);
      const data = await res.json();
      setProducts(data.products || []);
    } catch {
      setErrorMsg('Backend API offline on :4000');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  async function openProduct(p: Product) {
    setSelectedProduct(p);
    try {
      const res = await fetch(`${API}/products/${p.id}/reviews`);
      const data = await res.json();
      setReviews(data.reviews || []);
    } catch {
      setReviews([]);
    }
  }

  function addToCart(product: Product) {
    setOrderResult(null);
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: Math.min(product.stock, next[idx].qty + 1) };
        return next;
      }
      return [...prev, { product, qty: 1 }];
    });
    setBagOpen(true);
  }

  function updateQty(productId: number, delta: number) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  }

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['All', ...Array.from(set)];
  }, [products]);

  const quickCategories = useMemo(() => {
    return categories
      .filter((c) => c !== 'All')
      .slice(0, 3)
      .map((cat) => ({
        name: cat,
        product: products.find((p) => p.category === cat),
      }));
  }, [categories, products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = category === 'All' || p.category === category;
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [products, category, search]);

  const subtotal = cart.reduce((sum, i) => sum + i.product.price_pkr * i.qty, 0);
  const bagCount = cart.reduce((sum, i) => sum + i.qty, 0);

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!cart.length) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${API}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          city,
          address,
          source: 'Website',
          items: cart.map((c) => ({ productId: c.product.id, qty: c.qty })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Checkout failed');
      setOrderResult(data);
      setCart([]);
      await loadProducts();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout error');
    } finally {
      setSubmitting(false);
    }
  }

  function handleNewsletterSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterSubscribed(true);
    setNewsletterEmail('');
  }

  function selectCategoryAndScroll(cat: string) {
    setCategory(cat);
    const el = document.getElementById('catalog');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }

  const heroProduct = products[0];
  const useMetaAlternatingLayout =
    category === 'All' && !search.trim() && filteredProducts.length >= 3;

  return (
    <div className="min-h-screen bg-white text-[#1C2B33]">
      {/* Top Announcement Bar */}
      {showBanner && (
        <div className="relative z-50 border-b border-slate-200/70 bg-[#F1F4F7] px-10 py-2 text-center text-xs text-[#465A69]">
          <span>
            Delivering across Pakistan with live TCS Express tracking ·{' '}
            <span className="font-medium text-[#1C2B33] underline underline-offset-2">
              Pakistan (PKR)
            </span>
          </span>
          <button
            type="button"
            aria-label="Close announcement"
            onClick={() => setShowBanner(false)}
            className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#465A69] transition hover:bg-black/5 hover:text-[#1C2B33]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Sticky Scroll-Aware Header */}
      <header
        className={`sticky top-0 z-40 h-16 transition-colors duration-200 ${
          scrolled
            ? 'border-b border-slate-200/80 bg-white/95 text-[#1C2B33] backdrop-blur-md'
            : 'bg-transparent text-white'
        }`}
      >
        <div className="mx-auto flex h-full max-w-[1376px] items-center justify-between px-6 lg:px-8">
          <div className="flex items-center gap-7">
            <a href="#" className="flex items-center gap-2.5">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold tracking-tight transition-colors ${
                  scrolled ? 'bg-[#0064E0] text-white' : 'bg-white text-[#1C2B33]'
                }`}
              >
                N
              </div>
              <span className="text-lg font-semibold tracking-tight">NEON Store</span>
            </a>

            <nav className="hidden items-center gap-5 lg:flex">
              {categories.slice(0, 4).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => selectCategoryAndScroll(cat)}
                  className={`text-sm font-medium transition-opacity hover:opacity-75 ${
                    category === cat ? 'underline underline-offset-4' : ''
                  }`}
                >
                  {cat}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative hidden md:block">
              <Search
                className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${
                  scrolled ? 'text-[#67788A]' : 'text-white/75'
                }`}
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search devices..."
                className={`w-52 rounded-full py-1.5 pl-9 pr-4 text-sm outline-none transition lg:w-60 ${
                  scrolled
                    ? 'border border-[#DCE2E8] bg-[#F5F6F8] text-[#1C2B33] placeholder-[#67788A] focus:border-[#0064E0] focus:bg-white'
                    : 'border border-white/25 bg-white/15 text-white placeholder-white/75 backdrop-blur-md focus:border-white/60'
                }`}
              />
            </div>

            <div
              className={`hidden items-center gap-1.5 px-2 text-xs font-medium sm:flex ${
                scrolled ? 'text-[#465A69]' : 'text-white/90'
              }`}
            >
              <Globe className="h-4 w-4" />
              <span>PK</span>
            </div>

            <button
              type="button"
              onClick={() => setBagOpen(true)}
              className={`relative flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
                scrolled
                  ? 'bg-[#0064E0] text-white hover:bg-[#0457cb]'
                  : 'bg-white/20 text-white backdrop-blur-md hover:bg-white/30'
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Bag</span>
              {bagCount > 0 && (
                <span
                  className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold ${
                    scrolled ? 'bg-white text-[#0064E0]' : 'bg-[#0064E0] text-white'
                  }`}
                >
                  {bagCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Full-Bleed Dark Hero */}
      <section className="relative -mt-16 flex min-h-[580px] items-end justify-center overflow-hidden bg-[#0b1018] pt-16 text-white lg:min-h-[680px]">
        <img
          src={
            heroProduct?.image_url ||
            'https://images.unsplash.com/photo-1622979135225-d2ba269cf1ac?auto=format&fit=crop&w=1600&q=85'
          }
          alt={heroProduct?.name || 'NEON Flagship Spatial Hardware'}
          className="absolute inset-0 h-full w-full object-cover object-center opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/25 to-black/80" />

        <div className="relative z-10 mx-auto flex max-w-3xl flex-col items-center px-6 pb-16 text-center lg:pb-20">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/85">
            NEON &nbsp;|&nbsp; Spatial &amp; AI
          </p>
          <h1 className="mt-3 text-4xl font-medium tracking-tight text-white sm:text-5xl lg:text-[56px] lg:leading-[1.08]">
            {heroProduct?.name || 'Hardware built for the AI era.'}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
            {heroProduct?.tagline ||
              'Spatial VR headsets, AI glasses, and Pro workstations — delivered across Pakistan with live TCS Express tracking.'}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {heroProduct && (
              <button
                type="button"
                onClick={() => addToCart(heroProduct)}
                className="rounded-full bg-[#0064E0] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#0457cb]"
              >
                Buy now
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                heroProduct ? openProduct(heroProduct) : selectCategoryAndScroll('All')
              }
              className="rounded-full bg-white/80 px-7 py-3 text-sm font-semibold text-[#1C2B33] backdrop-blur-md transition hover:bg-white"
            >
              Learn more
            </button>
          </div>
        </div>
      </section>

      {/* Category Quick-Links Row */}
      <section className="mx-auto max-w-[1376px] px-6 py-16 lg:px-8">
        <h2 className="mx-auto max-w-2xl text-center text-3xl font-medium tracking-tight text-[#1C2B33] sm:text-4xl">
          Shop devices, accessories and more from the NEON Store
        </h2>

        {quickCategories.length > 0 && (
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
            {quickCategories.map(({ name, product }) => (
              <button
                key={name}
                type="button"
                onClick={() => selectCategoryAndScroll(name)}
                className="group flex flex-col items-center justify-between rounded-2xl bg-[#F5F6F8] p-6 text-center transition hover:bg-[#ECEFF3]"
              >
                <div className="flex h-28 w-full items-center justify-center overflow-hidden rounded-xl">
                  {product ? (
                    <img
                      src={product.image_url}
                      alt={name}
                      className="h-24 w-40 rounded-xl object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <Cpu className="h-10 w-10 text-[#0064E0]" />
                  )}
                </div>
                <span className="mt-4 text-sm font-semibold text-[#1C2B33]">{name}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Meta-Style Product Showcase Grid */}
      <main id="catalog" className="mx-auto max-w-[1376px] px-6 pb-20 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-6 md:flex-row md:items-center">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                  category === cat
                    ? 'bg-[#1C2B33] text-white'
                    : 'bg-[#F5F6F8] text-[#1C2B33] hover:bg-[#E7EBEF]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative md:hidden">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#67788A]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search devices..."
              className="w-full rounded-full border border-[#DCE2E8] bg-[#F5F6F8] py-2 pl-9 pr-4 text-sm text-[#1C2B33] placeholder-[#67788A] outline-none focus:border-[#0064E0] focus:bg-white"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-[460px] animate-pulse rounded-[20px] bg-[#F5F6F8]" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-[20px] bg-[#F5F6F8] py-20 text-center">
            <p className="text-base font-medium text-[#1C2B33]">No devices match your filter.</p>
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setSearch('');
              }}
              className="mt-4 rounded-full bg-[#0064E0] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0457cb]"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {filteredProducts.map((product, idx) => {
              const isFullBanner = useMetaAlternatingLayout && idx % 3 === 2;
              return (
                <article
                  key={product.id}
                  className={`group relative flex min-h-[460px] flex-col justify-between overflow-hidden rounded-[20px] bg-[#1C2B33] text-white lg:min-h-[540px] ${
                    isFullBanner ? 'md:col-span-2' : ''
                  }`}
                >
                  <img
                    src={product.image_url}
                    alt={product.name}
                    onClick={() => openProduct(product)}
                    className="absolute inset-0 h-full w-full cursor-pointer object-cover transition duration-700 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/20" />

                  <div className="relative z-10 flex items-center justify-between p-5">
                    <span className="rounded-full bg-white/85 px-3 py-1 text-xs font-semibold text-[#1C2B33] backdrop-blur-md">
                      {product.category}
                    </span>
                    <span className="flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-xs font-semibold text-amber-300 backdrop-blur-md">
                      <Star className="h-3.5 w-3.5 fill-amber-300" />
                      <span>{Number(product.rating).toFixed(2)}</span>
                    </span>
                  </div>

                  <div className="relative z-10 mx-auto flex max-w-xl flex-col items-center px-6 pb-10 text-center">
                    <p className="text-xs font-medium tracking-wide text-white/90 sm:text-sm">
                      PKR {Number(product.price_pkr ?? 0).toLocaleString()} &nbsp;·&nbsp;{' '}
                      {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                    </p>
                    <h3
                      onClick={() => openProduct(product)}
                      className="mt-2 cursor-pointer text-3xl font-medium tracking-tight text-white sm:text-4xl"
                    >
                      {product.name}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm text-white/85 sm:text-base">
                      {product.tagline}
                    </p>
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        disabled={product.stock <= 0}
                        onClick={() => addToCart(product)}
                        className="rounded-full bg-[#0064E0] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0457cb] disabled:opacity-40"
                      >
                        Buy now
                      </button>
                      <button
                        type="button"
                        onClick={() => openProduct(product)}
                        className="rounded-full bg-white/80 px-6 py-2.5 text-sm font-semibold text-[#1C2B33] backdrop-blur-md transition hover:bg-white"
                      >
                        Learn more
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Value Proposition Band ("Why shop with NEON Store") */}
      <section className="bg-[#F1F4F7] py-20">
        <div className="mx-auto max-w-[1376px] px-6 lg:px-8">
          <h2 className="text-center text-3xl font-medium tracking-tight text-[#1C2B33] sm:text-4xl">
            Why shop with NEON Store
          </h2>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-2xl bg-white p-8">
              <Truck className="h-7 w-7 text-[#0064E0]" strokeWidth={1.75} />
              <h3 className="mt-5 text-lg font-semibold text-[#1C2B33]">
                Live TCS Express dispatch
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#465A69]">
                Every order automatically generates a live TCS tracking ID for fast nationwide delivery across Pakistan.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-8">
              <ShieldCheck className="h-7 w-7 text-[#0064E0]" strokeWidth={1.75} />
              <h3 className="mt-5 text-lg font-semibold text-[#1C2B33]">
                Authentic NEON hardware
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#465A69]">
                Official warranty-backed spatial headsets, AI glasses, and pro workstations synced with live inventory.
              </p>
            </div>

            <div className="rounded-2xl bg-white p-8">
              <Sparkles className="h-7 w-7 text-[#0064E0]" strokeWidth={1.75} />
              <h3 className="mt-5 text-lg font-semibold text-[#1C2B33]">
                Real-time stock &amp; reviews
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#465A69]">
                Verified customer ratings and instant Neon PostgreSQL stock reservation at checkout.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Meta-Style Footer */}
      <footer className="border-t border-slate-200/80 bg-white pt-16 pb-12 text-[#1C2B33]">
        <div className="mx-auto max-w-[1376px] px-6 lg:px-8">
          {/* Band 1: Newsletter Signup */}
          <div className="grid grid-cols-1 gap-8 border-b border-slate-200/80 pb-12 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h3 className="text-lg font-medium text-[#1C2B33]">
                Get news and updates from NEON
              </h3>
            </div>
            <div className="lg:col-span-8">
              <form
                onSubmit={handleNewsletterSubmit}
                className="flex flex-col gap-3 sm:flex-row sm:items-center"
              >
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => {
                    setNewsletterEmail(e.target.value);
                    setNewsletterSubscribed(false);
                  }}
                  placeholder="Email"
                  className="h-12 flex-1 rounded-xl border border-[#DCE2E8] bg-white px-4 text-sm text-[#1C2B33] placeholder-[#67788A] outline-none focus:border-[#0064E0]"
                />
                <button
                  type="submit"
                  className="h-11 rounded-full border border-[#DCE2E8] bg-white px-7 text-sm font-semibold text-[#1C2B33] transition hover:border-[#1C2B33]"
                >
                  Sign up
                </button>
              </form>
              {newsletterSubscribed ? (
                <p className="mt-3 text-xs font-medium text-[#0064E0]">
                  Thanks for subscribing to NEON Store updates.
                </p>
              ) : (
                <p className="mt-3 text-xs text-[#67788A]">
                  By signing up, you agree to receive product launches and availability updates from NEON Store.
                </p>
              )}
            </div>
          </div>

          {/* Band 2: 4-Column Directory */}
          <div className="grid grid-cols-1 gap-10 border-b border-slate-200/80 py-12 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0064E0] text-sm font-bold text-white">
                  N
                </div>
                <span className="text-lg font-semibold tracking-tight">NEON Store</span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#67788A]">
                Spatial, AI &amp; Pro Hardware delivered nationwide across Pakistan.
              </p>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#1C2B33]">
                NEON Store
              </h4>
              <ul className="mt-4 space-y-2.5 text-sm text-[#465A69]">
                {categories.map((cat) => (
                  <li key={cat}>
                    <button
                      type="button"
                      onClick={() => selectCategoryAndScroll(cat)}
                      className="hover:text-[#1C2B33] hover:underline"
                    >
                      {cat === 'All' ? 'All Devices' : cat}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#1C2B33]">
                Support &amp; Delivery
              </h4>
              <ul className="mt-4 space-y-2.5 text-sm text-[#465A69]">
                <li>
                  <a
                    href="https://tcs-service-beta.vercel.app/"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#1C2B33] hover:underline"
                  >
                    Track TCS Shipment
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setBagOpen(true)}
                    className="hover:text-[#1C2B33] hover:underline"
                  >
                    Shopping Bag &amp; Checkout
                  </button>
                </li>
                <li>Pakistan Nationwide Express</li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#1C2B33]">
                About NEON
              </h4>
              <ul className="mt-4 space-y-2.5 text-sm text-[#465A69]">
                <li>Spatial &amp; AI Hardware</li>
                <li>Verified Customer Reviews</li>
                <li>Neon PostgreSQL Inventory</li>
              </ul>
            </div>
          </div>

          {/* Band 3: Region & Copyright */}
          <div className="flex flex-col justify-between gap-4 pt-8 text-xs text-[#67788A] sm:flex-row sm:items-center">
            <span className="font-medium text-[#1C2B33] underline underline-offset-4">
              Pakistan (English · PKR)
            </span>
            <span>©2026 NEON Store.</span>
          </div>
        </div>
      </footer>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[28px] border border-[#DCE2E8] bg-white p-6 text-[#1C2B33] shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#0064E0]">
                  {selectedProduct.category}
                </span>
                <h3 className="mt-1 text-2xl font-semibold tracking-tight">
                  {selectedProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="rounded-full border border-[#DCE2E8] p-2 text-[#465A69] transition hover:bg-[#F5F6F8] hover:text-[#1C2B33]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 grid gap-6 md:grid-cols-2">
              <img
                src={selectedProduct.image_url}
                alt={selectedProduct.name}
                className="h-64 w-full rounded-2xl bg-[#F5F6F8] object-cover"
              />
              <div className="space-y-4">
                <p className="text-sm leading-relaxed text-[#465A69]">
                  {selectedProduct.description}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(selectedProduct.specs_json || []).map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center gap-1 rounded-full border border-[#DCE2E8] bg-[#F5F6F8] px-3 py-1 text-xs font-medium text-[#1C2B33]"
                    >
                      <Cpu className="h-3 w-3 text-[#0064E0]" /> {s}
                    </span>
                  ))}
                </div>
                <div className="rounded-2xl border border-[#DCE2E8] bg-[#F5F6F8] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-bold text-[#1C2B33]">
                      PKR {Number(selectedProduct.price_pkr ?? 0).toLocaleString()}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700">
                      {selectedProduct.stock} in stock
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      addToCart(selectedProduct);
                      setSelectedProduct(null);
                    }}
                    className="mt-4 w-full rounded-full bg-[#0064E0] py-3 text-sm font-semibold text-white transition hover:bg-[#0457cb]"
                  >
                    Add to Bag &amp; Checkout with TCS
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-8 border-t border-slate-200 pt-6">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#67788A]">
                Verified Customer Reviews ({reviews.length})
              </h4>
              <div className="mt-4 space-y-3">
                {reviews.length === 0 ? (
                  <p className="text-sm text-[#67788A]">
                    Top-rated 4.8+ product across Pakistan.
                  </p>
                ) : (
                  reviews.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-2xl border border-[#DCE2E8] bg-[#F5F6F8] p-4"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#1C2B33]">{r.customer_name}</span>
                        <span className="font-medium text-amber-600">
                          {'★'.repeat(r.rating)} · via {r.source}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-[#465A69]">{r.comment}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Slide-over Bag & TCS Checkout Drawer */}
      {bagOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-md flex-col border-l border-[#DCE2E8] bg-white p-6 text-[#1C2B33] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <h3 className="text-lg font-semibold">Your Bag &amp; TCS Checkout</h3>
              <button
                type="button"
                onClick={() => setBagOpen(false)}
                className="rounded-full border border-[#DCE2E8] p-1.5 text-[#465A69] transition hover:bg-[#F5F6F8] hover:text-[#1C2B33]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto py-5">
              {orderResult ? (
                <div className="space-y-4 rounded-3xl border border-emerald-200 bg-emerald-50 p-6">
                  <div className="flex items-center gap-2 text-emerald-700">
                    <CheckCircle2 className="h-6 w-6" />
                    <h4 className="text-lg font-bold">Order Confirmed &amp; TCS Booked!</h4>
                  </div>
                  <div className="space-y-2 text-sm text-[#1C2B33]">
                    <p>
                      Order Number: <strong>{orderResult.order.order_number}</strong>
                    </p>
                    <p>
                      TCS Tracking ID:{' '}
                      <strong className="text-[#0064E0]">{orderResult.order.tcs_tracking_id}</strong>
                    </p>
                    <p>
                      TCS Delivery Fee ({orderResult.order.city}):{' '}
                      <strong>PKR {Number(orderResult.order.delivery_fee_pkr ?? 0).toLocaleString()}</strong>
                    </p>
                    <p>
                      Total Charged:{' '}
                      <strong>PKR {Number(orderResult.order.total_pkr ?? 0).toLocaleString()}</strong>
                    </p>
                    <p className="text-xs text-[#465A69]">
                      Stock has been deducted live in Neon PostgreSQL.
                    </p>
                  </div>
                  <a
                    href={`https://tcs-service-beta.vercel.app/?track=${orderResult.order.tcs_tracking_id}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0064E0] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0457cb]"
                  >
                    <span>Track Live on TCS Portal</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                </div>
              ) : cart.length === 0 ? (
                <div className="py-16 text-center text-[#67788A]">
                  <ShoppingBag className="mx-auto mb-3 h-10 w-10 opacity-40" />
                  <p>Your bag is empty. Pick a device to test live TCS booking.</p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map(({ product, qty }) => (
                      <div
                        key={product.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#DCE2E8] bg-[#F5F6F8] p-3.5"
                      >
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-14 w-14 rounded-xl object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[#1C2B33]">
                            {product.name}
                          </p>
                          <p className="text-xs text-[#465A69]">
                            PKR {Number(product.price_pkr ?? 0).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, -1)}
                            className="rounded-full border border-[#DCE2E8] bg-white p-1 text-[#1C2B33] hover:bg-slate-100"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="text-sm font-medium">{qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, 1)}
                            className="rounded-full border border-[#DCE2E8] bg-white p-1 text-[#1C2B33] hover:bg-slate-100"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <form
                    id="checkout-form"
                    onSubmit={placeOrder}
                    className="space-y-3 border-t border-slate-200 pt-4"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#67788A]">
                      Delivery Details (Auto-dispatched to TCS API)
                    </p>
                    <input
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full rounded-xl border border-[#DCE2E8] bg-[#F5F6F8] px-3.5 py-2.5 text-sm text-[#1C2B33] outline-none focus:border-[#0064E0] focus:bg-white"
                    />
                    <input
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Phone (+92...)"
                      className="w-full rounded-xl border border-[#DCE2E8] bg-[#F5F6F8] px-3.5 py-2.5 text-sm text-[#1C2B33] outline-none focus:border-[#0064E0] focus:bg-white"
                    />
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE2E8] bg-[#F5F6F8] px-3.5 py-2.5 text-sm text-[#1C2B33] outline-none focus:border-[#0064E0] focus:bg-white"
                    >
                      {CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <textarea
                      required
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Street address"
                      className="w-full rounded-xl border border-[#DCE2E8] bg-[#F5F6F8] px-3.5 py-2.5 text-sm text-[#1C2B33] outline-none focus:border-[#0064E0] focus:bg-white"
                    />
                  </form>
                </>
              )}
            </div>

            {cart.length > 0 && !orderResult && (
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="flex justify-between text-sm text-[#465A69]">
                  <span>Subtotal</span>
                  <span className="font-semibold text-[#1C2B33]">
                    PKR {Number(subtotal ?? 0).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-[#67788A]">
                  <span>TCS Express ({city})</span>
                  <span>Calculated live on booking</span>
                </div>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="w-full rounded-full bg-[#0064E0] py-3.5 text-sm font-semibold text-white transition hover:bg-[#0457cb] disabled:opacity-50"
                >
                  {submitting ? 'Booking TCS Shipment...' : 'Place Order & Generate TCS Tracking'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
