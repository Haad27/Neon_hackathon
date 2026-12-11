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
  MessageCircle,
} from 'lucide-react';

const API = 'http://localhost:4000/api';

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

  const heroProduct = products[0];

  return (
    <div className="min-h-screen bg-[#080a0f] text-white">
      {/* Top Meta-style Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#080a0f]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0064e0] font-bold tracking-tight text-white">
                N
              </div>
              <span className="text-xl font-semibold tracking-tight">NEON Store</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative hidden md:block">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search VR, Macs, AI glasses..."
                className="w-64 rounded-full border border-white/10 bg-[#11151d] py-2 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none focus:border-[#0064e0]"
              />
            </div>

            <button
              onClick={() => setBagOpen(true)}
              className="relative flex items-center gap-2 rounded-full bg-[#0064e0] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#0457cb]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Bag</span>
              {bagCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-xs font-bold text-black">
                  {bagCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Meta-Inspired Full-Bleed Dark Hero */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(0,100,224,0.28),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(161,33,206,0.18),_transparent_50%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-2 lg:py-24">
          <div className="space-y-6">
            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-6xl leading-[1.06]">
              Hardware built for the <span className="text-[#0091ff]">AI era.</span>
            </h1>
            <p className="max-w-lg text-base leading-relaxed text-slate-300">
              Spatial VR headsets, AI glasses, and Pro workstations — delivered across Pakistan with live TCS Express tracking.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {heroProduct && (
                <button
                  onClick={() => addToCart(heroProduct)}
                  className="rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-black transition hover:bg-slate-200"
                >
                  Buy {heroProduct.name}
                </button>
              )}
              <a
                href="#catalog"
                className="rounded-full border border-white/25 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Explore devices
              </a>
            </div>
          </div>

          <div className="relative">
            <div className="overflow-hidden rounded-[32px] border border-white/10 bg-[#11151d] shadow-2xl">
              <img
                src={
                  heroProduct?.image_url ||
                  'https://images.unsplash.com/photo-1622979135225-d2ba269cf1ac?auto=format&fit=crop&w=1200&q=80'
                }
                alt="NEON Flagship Spatial Hardware"
                className="h-[380px] w-full object-cover opacity-90 transition duration-500 hover:scale-105"
              />
              <div className="flex items-center justify-between border-t border-white/10 bg-[#11151d]/95 p-6">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#0091ff]">
                    Featured Flagship
                  </p>
                  <p className="mt-1 text-lg font-semibold">{heroProduct?.name || 'NEON Quest 4 Pro VR'}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold">
                    PKR {(heroProduct?.price_pkr || 184999).toLocaleString()}
                  </p>
                  <p className="text-xs text-emerald-400">{heroProduct?.stock ?? 18} in stock</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Section */}
      <main id="catalog" className="mx-auto max-w-7xl px-6 py-14">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Shop devices</h2>
            <p className="mt-1 text-sm text-slate-400">
              Real-time stock backed by Neon PostgreSQL & Admin Control Center.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`rounded-full px-4 py-2 text-xs font-medium transition ${
                  category === cat
                    ? 'bg-white text-black'
                    : 'border border-white/10 bg-[#11151d] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="mb-6 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-96 animate-pulse rounded-[28px] bg-[#11151d]" />
            ))}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => (
              <div
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-[28px] border border-white/10 bg-[#11151d] transition hover:border-[#0064e0]/60 hover:bg-[#151a24]"
              >
                <div
                  onClick={() => openProduct(product)}
                  className="relative h-60 cursor-pointer overflow-hidden bg-black"
                >
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute left-4 top-4 rounded-full bg-black/70 px-3 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-md">
                    {product.category}
                  </div>
                  <div className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold text-amber-400 backdrop-blur-md">
                    <Star className="h-3.5 w-3.5 fill-amber-400" />
                    <span>{Number(product.rating).toFixed(2)}</span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        onClick={() => openProduct(product)}
                        className="cursor-pointer text-lg font-semibold tracking-tight text-white hover:text-[#0091ff]"
                      >
                        {product.name}
                      </h3>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-400 line-clamp-2">{product.tagline}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(product.specs_json || []).slice(0, 3).map((spec) => (
                        <span
                          key={spec}
                          className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-slate-300"
                        >
                          {spec}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                    <div>
                      <p className="text-lg font-bold text-white">
                        PKR {product.price_pkr.toLocaleString()}
                      </p>
                      <p className={`text-xs ${product.stock > 5 ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {product.stock > 0 ? `${product.stock} units available` : 'Out of stock'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openProduct(product)}
                        className="rounded-full border border-white/20 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10"
                      >
                        Details
                      </button>
                      <button
                        disabled={product.stock <= 0}
                        onClick={() => addToCart(product)}
                        className="rounded-full bg-[#0064e0] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0457cb] disabled:opacity-40"
                      >
                        Buy now
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[32px] border border-white/15 bg-[#11151d] p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#0091ff]">
                  {selectedProduct.category}
                </span>
                <h3 className="mt-1 text-2xl font-bold">{selectedProduct.name}</h3>
              </div>
              <button
                onClick={() => setSelectedProduct(null)}
                className="rounded-full border border-white/15 p-2 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 grid gap-6 md:grid-cols-2">
              <img
                src={selectedProduct.image_url}
                alt={selectedProduct.name}
                className="h-64 w-full rounded-2xl object-cover"
              />
              <div className="space-y-4">
                <p className="text-sm leading-relaxed text-slate-300">{selectedProduct.description}</p>
                <div className="flex flex-wrap gap-2">
                  {(selectedProduct.specs_json || []).map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200"
                    >
                      <Cpu className="h-3 w-3 text-[#0091ff]" /> {s}
                    </span>
                  ))}
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-bold">
                      PKR {selectedProduct.price_pkr.toLocaleString()}
                    </span>
                    <span className="text-xs text-emerald-400">
                      {selectedProduct.stock} in stock
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      addToCart(selectedProduct);
                      setSelectedProduct(null);
                    }}
                    className="mt-4 w-full rounded-full bg-[#0064e0] py-3 text-sm font-semibold text-white hover:bg-[#0457cb]"
                  >
                    Add to Bag & Checkout with TCS
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-8 border-t border-white/10 pt-6">
              <h4 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                Verified Customer Reviews ({reviews.length})
              </h4>
              <div className="mt-4 space-y-3">
                {reviews.length === 0 ? (
                  <p className="text-sm text-slate-500">Top-rated 4.8+ product across Pakistan.</p>
                ) : (
                  reviews.map((r) => (
                    <div key={r.id} className="rounded-2xl border border-white/10 bg-black/25 p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white">{r.customer_name}</span>
                        <span className="text-amber-400">{'★'.repeat(r.rating)} · via {r.source}</span>
                      </div>
                      <p className="mt-1.5 text-sm text-slate-300">{r.comment}</p>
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
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0d1118] p-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h3 className="text-lg font-bold">Your Bag & TCS Checkout</h3>
              <button
                onClick={() => setBagOpen(false)}
                className="rounded-full border border-white/15 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-5 space-y-5">
              {orderResult ? (
                <div className="rounded-3xl border border-emerald-500/30 bg-emerald-500/10 p-6 space-y-4">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <CheckCircle2 className="h-6 w-6" />
                    <h4 className="text-lg font-bold">Order Confirmed & TCS Booked!</h4>
                  </div>
                  <div className="space-y-2 text-sm text-slate-200">
                    <p>Order Number: <strong className="text-white">{orderResult.order.order_number}</strong></p>
                    <p>TCS Tracking ID: <strong className="text-[#0091ff]">{orderResult.order.tcs_tracking_id}</strong></p>
                    <p>TCS Delivery Fee ({orderResult.order.city}): <strong>PKR {orderResult.order.delivery_fee_pkr.toLocaleString()}</strong></p>
                    <p>Total Charged: <strong>PKR {orderResult.order.total_pkr.toLocaleString()}</strong></p>
                    <p className="text-xs text-slate-400">Stock has been deducted live in Neon PostgreSQL.</p>
                  </div>
                  <a
                    href={`https://tcs-service-beta.vercel.app/?track=${orderResult.order.tcs_tracking_id}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-black hover:bg-slate-200"
                  >
                    <span>Track Live on TCS Portal</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                </div>
              ) : cart.length === 0 ? (
                <div className="py-16 text-center text-slate-400">
                  <ShoppingBag className="mx-auto mb-3 h-10 w-10 opacity-40" />
                  <p>Your bag is empty. Pick a device to test live TCS booking.</p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map(({ product, qty }) => (
                      <div
                        key={product.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#11151d] p-3.5"
                      >
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-14 w-14 rounded-xl object-cover"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="truncate text-sm font-semibold">{product.name}</p>
                          <p className="text-xs text-slate-400">
                            PKR {product.price_pkr.toLocaleString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => updateQty(product.id, -1)}
                            className="rounded-full border border-white/15 p-1 hover:bg-white/10"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="text-sm font-medium">{qty}</span>
                          <button
                            onClick={() => updateQty(product.id, 1)}
                            className="rounded-full border border-white/15 p-1 hover:bg-white/10"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <form id="checkout-form" onSubmit={placeOrder} className="space-y-3 border-t border-white/10 pt-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Delivery Details (Auto-dispatched to TCS API)
                    </p>
                    <input
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full rounded-xl border border-white/10 bg-[#11151d] px-3.5 py-2.5 text-sm outline-none focus:border-[#0064e0]"
                    />
                    <input
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Phone (+92...)"
                      className="w-full rounded-xl border border-white/10 bg-[#11151d] px-3.5 py-2.5 text-sm outline-none focus:border-[#0064e0]"
                    />
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#11151d] px-3.5 py-2.5 text-sm outline-none focus:border-[#0064e0]"
                    >
                      {CITIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <textarea
                      required
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Street address"
                      className="w-full rounded-xl border border-white/10 bg-[#11151d] px-3.5 py-2.5 text-sm outline-none focus:border-[#0064e0]"
                    />
                  </form>
                </>
              )}
            </div>

            {cart.length > 0 && !orderResult && (
              <div className="border-t border-white/10 pt-4 space-y-3">
                <div className="flex justify-between text-sm text-slate-300">
                  <span>Subtotal</span>
                  <span>PKR {subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-400">
                  <span>TCS Express ({city})</span>
                  <span>Calculated live on booking</span>
                </div>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="w-full rounded-full bg-[#0064e0] py-3.5 text-sm font-semibold text-white transition hover:bg-[#0457cb] disabled:opacity-50"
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
