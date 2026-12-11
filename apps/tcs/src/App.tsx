import React, { useEffect, useState } from 'react';
import { Truck, Search, MapPin, CheckCircle2, Clock, Calculator, ArrowRight, Package } from 'lucide-react';

const API = 'http://localhost:4000/api';

interface TimelineStep {
  step: string;
  completed: boolean;
  location: string;
  timestamp: string;
}

interface Shipment {
  id: number;
  tracking_id: string;
  recipient_name: string;
  destination_city: string;
  weight_kg: number;
  delivery_fee_pkr: number;
  status: string;
  timeline_json: TimelineStep[];
  estimated_delivery: string;
}

const CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta'];

export default function App() {
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [selected, setSelected] = useState<Shipment | null>(null);
  const [trackInput, setTrackInput] = useState('');
  const [calcCity, setCalcCity] = useState('Karachi');
  const [calcWeight, setCalcWeight] = useState('1.5');
  const [calcResult, setCalcResult] = useState<{ deliveryFeePkr: number; estimatedDays: string } | null>(null);

  async function loadShipments(autoTrackId?: string) {
    const res = await fetch(`${API}/tcs/shipments`);
    const data = await res.json();
    const list: Shipment[] = data.shipments || [];
    setShipments(list);
    if (autoTrackId) {
      const match = list.find((s) => s.tracking_id.toUpperCase() === autoTrackId.toUpperCase());
      if (match) setSelected(match);
    } else if (!selected && list.length) {
      setSelected(list[0]);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('track') || '';
    if (t) setTrackInput(t);
    loadShipments(t || undefined);
  }, []);

  async function handleTrack(e: React.FormEvent) {
    e.preventDefault();
    if (!trackInput.trim()) return;
    const res = await fetch(`${API}/tcs/track/${encodeURIComponent(trackInput.trim())}`);
    if (res.ok) {
      const data = await res.json();
      setSelected(data.shipment);
    }
  }

  async function advanceStep(trackingId: string) {
    const res = await fetch(`${API}/tcs/${trackingId}/advance`, { method: 'PATCH' });
    if (res.ok) {
      const data = await res.json();
      setSelected(data.shipment);
      await loadShipments(trackingId);
    }
  }

  async function calculateRate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`${API}/tcs/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ city: calcCity, weightKg: Number(calcWeight) || 1 }),
    });
    if (res.ok) setCalcResult(await res.json());
  }

  return (
    <div className="min-h-screen bg-[#080a0f] text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#080a0f]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-600 font-bold text-white">
              <Truck className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight">TCS Express</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10 space-y-8">
        {/* Hero Search + Rate Calculator */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-[28px] border border-white/10 bg-[#11151d] p-8">
            <h1 className="text-3xl font-bold tracking-tight">Track your shipment</h1>
            <p className="mt-2 text-sm text-slate-400">
              Enter your TCS tracking ID to view live transit status and delivery charges.
            </p>
            <form onSubmit={handleTrack} className="mt-6 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  value={trackInput}
                  onChange={(e) => setTrackInput(e.target.value)}
                  placeholder="Enter Tracking ID (e.g., TCS-7849202)"
                  className="w-full rounded-full border border-white/15 bg-[#080a0f] py-3 pl-11 pr-4 text-sm text-white outline-none focus:border-[#0064e0]"
                />
              </div>
              <button
                type="submit"
                className="rounded-full bg-[#0064e0] px-7 py-3 text-sm font-semibold text-white hover:bg-[#0457cb]"
              >
                Track Shipment
              </button>
            </form>
          </div>

          <div className="rounded-[28px] border border-white/10 bg-[#11151d] p-6">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Calculator className="h-4 w-4 text-[#0091ff]" />
              <span>TCS Delivery Rate API</span>
            </div>
            <form onSubmit={calculateRate} className="mt-4 space-y-3">
              <select
                value={calcCity}
                onChange={(e) => setCalcCity(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#080a0f] px-3.5 py-2.5 text-sm outline-none"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                type="number"
                step="0.1"
                value={calcWeight}
                onChange={(e) => setCalcWeight(e.target.value)}
                placeholder="Weight (kg)"
                className="w-full rounded-xl border border-white/10 bg-[#080a0f] px-3.5 py-2.5 text-sm outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-full bg-white py-2.5 text-xs font-semibold text-black hover:bg-slate-200"
              >
                Calculate PKR Charges
              </button>
            </form>
            {calcResult && (
              <div className="mt-4 rounded-2xl border border-blue-500/30 bg-blue-500/10 p-3 text-xs">
                <p>Delivery Fee: <strong className="text-white">PKR {calcResult.deliveryFeePkr}</strong></p>
                <p className="text-slate-300">ETA: {calcResult.estimatedDays}</p>
              </div>
            )}
          </div>
        </div>

        {/* Selected Tracking Timeline */}
        {selected && (
          <div className="rounded-[28px] border border-white/10 bg-[#11151d] p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
              <div>
                <div className="flex items-center gap-3">
                  <span className="text-2xl font-bold text-[#0091ff]">{selected.tracking_id}</span>
                  <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-400">
                    {selected.status}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Recipient: <strong className="text-white">{selected.recipient_name}</strong> · Destination:{' '}
                  <strong className="text-white">{selected.destination_city}</strong> · Fee:{' '}
                  <strong className="text-white">PKR {selected.delivery_fee_pkr}</strong> · ETA: {selected.estimated_delivery}
                </p>
              </div>
              {selected.status !== 'Delivered' && (
                <button
                  onClick={() => advanceStep(selected.tracking_id)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#0064e0] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0457cb]"
                >
                  <span>Simulate Next Courier Scan</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-5">
              {(selected.timeline_json || []).map((t) => (
                <div
                  key={t.step}
                  className={`rounded-2xl border p-4 ${
                    t.completed
                      ? 'border-emerald-500/30 bg-emerald-500/10'
                      : 'border-white/10 bg-black/25 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase">{t.step}</span>
                    {t.completed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Clock className="h-4 w-4 text-slate-500" />
                    )}
                  </div>
                  <p className="mt-2 flex items-center gap-1 text-xs text-slate-300">
                    <MapPin className="h-3 w-3 shrink-0" /> {t.location}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">{t.timestamp}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Live Consignment Table */}
        <div className="rounded-[28px] border border-white/10 bg-[#11151d] p-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
            <Package className="h-5 w-5 text-[#0091ff]" />
            <span>Live Consignments ({shipments.length})</span>
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase text-slate-400">
                <tr>
                  <th className="py-3 pr-4">Tracking ID</th>
                  <th className="py-3 pr-4">Recipient</th>
                  <th className="py-3 pr-4">City</th>
                  <th className="py-3 pr-4">Charges</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {shipments.map((s) => (
                  <tr key={s.id} className="hover:bg-white/5">
                    <td className="py-3.5 pr-4 font-mono font-semibold text-[#0091ff]">{s.tracking_id}</td>
                    <td className="py-3.5 pr-4">{s.recipient_name}</td>
                    <td className="py-3.5 pr-4 text-slate-300">{s.destination_city}</td>
                    <td className="py-3.5 pr-4">PKR {s.delivery_fee_pkr}</td>
                    <td className="py-3.5 pr-4">
                      <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs">{s.status}</span>
                    </td>
                    <td className="py-3.5">
                      <button
                        onClick={() => setSelected(s)}
                        className="rounded-full border border-white/20 px-3 py-1 text-xs hover:bg-white/10"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
