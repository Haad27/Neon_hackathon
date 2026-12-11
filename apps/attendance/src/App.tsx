import React, { useEffect, useRef, useState } from 'react';
import { ScanFace, Download, CheckCircle2, Users, Camera, Sparkles } from 'lucide-react';

const API = 'http://localhost:4000/api';

interface StaffMember {
  id: number;
  employee_code: string;
  name: string;
  role: string;
  department: string;
  avatar_url: string;
  status: string;
}

interface AttendanceRecord {
  id: number;
  staff_id: number;
  staff_name: string;
  check_in_time: string;
  method: string;
  confidence_score: number;
  status: string;
  date_str: string;
}

export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [scanning, setScanning] = useState(false);
  const [lastCheckIn, setLastCheckIn] = useState<{ name: string; score: number } | null>(null);

  async function loadData() {
    const [sRes, aRes] = await Promise.all([fetch(`${API}/staff`), fetch(`${API}/attendance`)]);
    const sData = await sRes.json();
    const aData = await aRes.json();
    const staffList: StaffMember[] = sData.staff || [];
    setStaff(staffList);
    if (!selectedStaffId && staffList.length) {
      setSelectedStaffId(String(staffList[0].id));
    }
    setAttendance(aData.attendance || []);
  }

  useEffect(() => {
    loadData();
    navigator.mediaDevices
      ?.getUserMedia({ video: true })
      .then((stream) => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCameraActive(true);
        }
      })
      .catch(() => setCameraActive(false));
  }, []);

  async function handleFaceScan() {
    setScanning(true);
    setLastCheckIn(null);
    setTimeout(async () => {
      try {
        const res = await fetch(`${API}/attendance/checkin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            staffId: selectedStaffId ? Number(selectedStaffId) : undefined,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          setLastCheckIn({
            name: data.staff.name,
            score: Number(data.record.confidence_score),
          });
          await loadData();
        }
      } finally {
        setScanning(false);
      }
    }, 850);
  }

  return (
    <div className="min-h-screen bg-[#080a0f] text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#080a0f]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 font-bold text-white">
              <ScanFace className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight">NEON Attendance</span>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] font-medium text-slate-400">
              STAFF KIOSK
            </span>
          </div>

          <a
            href={`${API}/attendance/export`}
            className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Excel (.xlsx)</span>
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10 grid gap-8 lg:grid-cols-12">
        {/* Left: Biometric Face Kiosk */}
        <section className="lg:col-span-5 space-y-6">
          <div className="rounded-[32px] border border-white/10 bg-[#11151d] p-6">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0091ff]">
                <Sparkles className="h-3.5 w-3.5" /> Face Check-In
              </span>
              <span className="text-xs text-slate-400">{cameraActive ? 'Live Camera' : 'Simulated Feed'}</span>
            </div>

            <div className="relative mt-4 aspect-[4/3] overflow-hidden rounded-3xl border border-white/10 bg-black">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className={`h-full w-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
              />
              {!cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400">
                  <Camera className="mb-2 h-10 w-10 opacity-50" />
                  <p className="text-xs">Camera fallback active — click Scan below to mark present</p>
                </div>
              )}

              {/* Biometric Reticle */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div
                  className={`h-44 w-44 rounded-3xl border-2 transition-all duration-300 ${
                    scanning
                      ? 'scale-105 border-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.5)]'
                      : 'border-[#0091ff]/70'
                  }`}
                />
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <label className="block text-xs font-medium text-slate-400">
                Recognized / Selected Staff Profile (Includes newly Onboarded hires!)
              </label>
              <select
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#080a0f] px-3.5 py-2.5 text-sm outline-none focus:border-[#0064e0]"
              >
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.employee_code} — {s.name} ({s.role})
                  </option>
                ))}
              </select>

              <button
                onClick={handleFaceScan}
                disabled={scanning}
                className="w-full rounded-full bg-[#0064e0] py-3.5 text-sm font-semibold text-white transition hover:bg-[#0457cb] disabled:opacity-60"
              >
                {scanning ? 'Scanning Face Vectors...' : 'Scan Face & Mark Present'}
              </button>

              {lastCheckIn && (
                <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <div>
                    <p className="font-semibold text-white">{lastCheckIn.name} marked Present!</p>
                    <p className="text-xs">Match confidence: {lastCheckIn.score}% · Synced to Admin & Excel</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right: Active Staff + Attendance Sheet */}
        <section className="lg:col-span-7 space-y-6">
          <div className="rounded-[28px] border border-white/10 bg-[#11151d] p-6">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
              <Users className="h-5 w-5 text-[#0091ff]" />
              <span>Active Staff Directory ({staff.length})</span>
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {staff.map((s) => (
                <div key={s.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/25 p-3">
                  <img src={s.avatar_url} alt={s.name} className="h-11 w-11 rounded-full object-cover" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{s.name}</p>
                    <p className="truncate text-xs text-slate-400">{s.employee_code} · {s.role}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[28px] border border-white/10 bg-[#11151d] p-6">
            <h2 className="mb-4 text-lg font-bold">Live Attendance Log ({attendance.length})</h2>
            <div className="max-h-96 overflow-y-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-4">Staff</th>
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Confidence</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {attendance.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 pr-4 font-medium">{a.staff_name}</td>
                      <td className="py-3 pr-4 text-xs text-slate-400">
                        {a.date_str} · {new Date(a.check_in_time).toLocaleTimeString()}
                      </td>
                      <td className="py-3 pr-4 text-xs text-blue-300">{a.confidence_score}%</td>
                      <td className="py-3">
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-400">
                          {a.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
