import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  GraduationCap,
  UserCheck,
  Upload,
  Sparkles,
  CheckCircle2,
  PlayCircle,
  FileText,
} from 'lucide-react';

const API = 'http://localhost:4000/api';

interface Candidate {
  id: number;
  name: string;
  phone: string;
  email: string;
  role_applied: string;
  cv_url: string | null;
  cv_text: string;
  ai_score: number;
  ai_summary: string;
  ai_strengths_json: string[];
  ai_gaps_json: string[];
  stage: 'HIRING_REVIEW' | 'TRAINING' | 'TRAINING_COMPLETE' | 'ONBOARDED' | 'REJECTED';
  training_progress_json: boolean[];
  training_score: number;
}

const TRAINING_MODULES = [
  {
    title: 'Module 1: NEON Spatial & AI Hardware SOPs',
    duration: 'Week 1 · Video (18 min) + Spec Sheet',
    desc: 'Learn NEON Quest 4 Pro VR, Ray-Ban AI Glasses, and Mac M4 troubleshooting & warranty rules.',
  },
  {
    title: 'Module 2: WhatsApp Bilingual Support (Urdu / Roman Urdu)',
    duration: 'Week 2 · Video (22 min) + Playbook',
    desc: 'Handle customer complaints, after-sales care, and voice-note escalation protocols.',
  },
  {
    title: 'Module 3: TCS Express Dispatch & COD Returns',
    duration: 'Week 3 · Video (15 min) + Lab',
    desc: 'Generate tracking IDs, pack fragile VR optics, and process reverse pickups.',
  },
  {
    title: 'Module 4: Responsible AI & Admin Approval Gates',
    duration: 'Week 4 · Documentation + Final Assessment',
    desc: 'Human-in-the-loop compliance for customer refunds, pricing, and attendance check-in.',
  },
];

export default function App() {
  const [tab, setTab] = useState<'hiring' | 'training' | 'onboarding'>('hiring');
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [roleApplied, setRoleApplied] = useState('AI Operations & Support Associate');
  const [cvText, setCvText] = useState('');
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function loadCandidates() {
    const res = await fetch(`${API}/candidates`);
    const data = await res.json();
    setCandidates(data.candidates || []);
  }

  useEffect(() => {
    loadCandidates();
  }, []);

  async function submitCV(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('name', name || 'Ali Hamza');
      fd.append('email', email || 'ali.hamza@neonstore.pk');
      fd.append('phone', phone || '+92-300-1234567');
      fd.append('roleApplied', roleApplied);
      fd.append(
        'cvText',
        cvText || '2+ years Pakistani e-commerce ops, WhatsApp customer support in Urdu & English, Excel inventory tracking.'
      );
      if (cvFile) fd.append('cv', cvFile);

      const res = await fetch(`${API}/candidates`, { method: 'POST', body: fd });
      if (res.ok) {
        setName('');
        setEmail('');
        setPhone('');
        setCvText('');
        setCvFile(null);
        await loadCandidates();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleTrainingModule(cand: Candidate, idx: number) {
    const current =
      Array.isArray(cand.training_progress_json) && cand.training_progress_json.length === 4
        ? [...cand.training_progress_json]
        : [false, false, false, false];
    current[idx] = !current[idx];

    await fetch(`${API}/candidates/${cand.id}/training`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ progress: current }),
    });
    await loadCandidates();
  }

  const trainingCandidates = candidates.filter(
    (c) => c.stage === 'TRAINING' || c.stage === 'TRAINING_COMPLETE'
  );
  const onboardedCandidates = candidates.filter((c) => c.stage === 'ONBOARDED');

  return (
    <div className="min-h-screen bg-[#080a0f] text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#080a0f]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-purple-600 font-bold text-white">
              <Briefcase className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight">NEON Careers</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10 space-y-8">
        {/* 3-Module Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Hiring, Training & Onboarding</h1>
            <p className="mt-1 text-sm text-slate-400">
              Apply with your CV, complete your assigned training modules, and track onboarding.
            </p>
          </div>
          <div className="flex gap-2 rounded-full border border-white/10 bg-[#11151d] p-1.5">
            <button
              onClick={() => setTab('hiring')}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
                tab === 'hiring' ? 'bg-[#0064e0] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Briefcase className="h-3.5 w-3.5" /> 1. Hiring ({candidates.length})
            </button>
            <button
              onClick={() => setTab('training')}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
                tab === 'training' ? 'bg-[#0064e0] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" /> 2. Training ({trainingCandidates.length})
            </button>
            <button
              onClick={() => setTab('onboarding')}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
                tab === 'onboarding' ? 'bg-[#0064e0] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" /> 3. Onboarding ({onboardedCandidates.length})
            </button>
          </div>
        </div>

        {/* MODULE 1: HIRING & CV RANKING */}
        {tab === 'hiring' && (
          <div className="grid gap-8 lg:grid-cols-12">
            <form
              onSubmit={submitCV}
              className="lg:col-span-4 rounded-[28px] border border-white/10 bg-[#11151d] p-6 space-y-4 h-fit"
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                <Upload className="h-4 w-4 text-[#0091ff]" />
                <span>Submit CV for Gemini AI Ranking</span>
              </div>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Candidate Name"
                className="w-full rounded-xl border border-white/10 bg-[#080a0f] px-3.5 py-2.5 text-sm outline-none"
              />
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className="w-full rounded-xl border border-white/10 bg-[#080a0f] px-3.5 py-2.5 text-sm outline-none"
              />
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="WhatsApp Phone"
                className="w-full rounded-xl border border-white/10 bg-[#080a0f] px-3.5 py-2.5 text-sm outline-none"
              />
              <select
                value={roleApplied}
                onChange={(e) => setRoleApplied(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#080a0f] px-3.5 py-2.5 text-sm outline-none"
              >
                <option>AI Operations & Support Associate</option>
                <option>Social Media & Growth Lead</option>
                <option>Warehouse & TCS Logistics Specialist</option>
                <option>Spatial Hardware Specialist</option>
              </select>
              <textarea
                rows={4}
                value={cvText}
                onChange={(e) => setCvText(e.target.value)}
                placeholder="Paste CV summary or attach file below..."
                className="w-full rounded-xl border border-white/10 bg-[#080a0f] px-3.5 py-2.5 text-sm outline-none"
              />
              <input
                type="file"
                onChange={(e) => setCvFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-400 file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-white"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-[#0064e0] py-3 text-sm font-semibold text-white hover:bg-[#0457cb] disabled:opacity-50"
              >
                {submitting ? 'Ranking with Gemini AI...' : 'Submit & Score CV'}
              </button>
            </form>

            <div className="lg:col-span-8 space-y-4">
              {candidates.map((c) => (
                <div key={c.id} className="rounded-[24px] border border-white/10 bg-[#11151d] p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <h3 className="text-lg font-bold">{c.name}</h3>
                        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold">
                          {c.stage.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">
                        {c.role_applied} · {c.email} · {c.phone}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 rounded-2xl border border-blue-500/30 bg-blue-500/10 px-4 py-2">
                      <Sparkles className="h-4 w-4 text-[#0091ff]" />
                      <span className="text-lg font-bold text-white">{c.ai_score}/100</span>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-slate-300">{c.ai_summary}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(c.ai_strengths_json || []).map((s) => (
                      <span key={s} className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">
                        + {s}
                      </span>
                    ))}
                    {(c.ai_gaps_json || []).map((g) => (
                      <span key={g} className="rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-300">
                        Gap: {g}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MODULE 2: TRAINING ACADEMY */}
        {tab === 'training' && (
          <div className="space-y-6">
            {trainingCandidates.length === 0 ? (
              <div className="rounded-[28px] border border-white/10 bg-[#11151d] p-10 text-center text-slate-400">
                No trainees active yet. Approve a candidate from the Admin Center Hiring tab to begin training!
              </div>
            ) : (
              trainingCandidates.map((cand) => (
                <div key={cand.id} className="rounded-[28px] border border-white/10 bg-[#11151d] p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                    <div>
                      <h3 className="text-xl font-bold">{cand.name} — {cand.role_applied}</h3>
                      <p className="text-xs text-slate-400">
                        Training Score: <strong className="text-white">{cand.training_score}%</strong> · Status:{' '}
                        <span className="text-[#0091ff]">{cand.stage}</span>
                      </p>
                    </div>
                    {cand.stage === 'TRAINING_COMPLETE' && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" /> Training Report Sent to Admin
                      </span>
                    )}
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    {TRAINING_MODULES.map((mod, idx) => {
                      const done = Boolean(cand.training_progress_json?.[idx]);
                      return (
                        <div
                          key={mod.title}
                          onClick={() => toggleTrainingModule(cand, idx)}
                          className={`cursor-pointer rounded-2xl border p-4 transition ${
                            done
                              ? 'border-emerald-500/40 bg-emerald-500/10'
                              : 'border-white/10 bg-black/25 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-xs font-semibold text-[#0091ff]">{mod.duration}</p>
                              <h4 className="mt-1 text-sm font-bold">{mod.title}</h4>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                done ? 'bg-emerald-500 text-black' : 'bg-white/10 text-slate-300'
                              }`}
                            >
                              {done ? 'Completed' : 'Mark Done'}
                            </span>
                          </div>
                          <p className="mt-2 text-xs text-slate-400">{mod.desc}</p>
                          <div className="mt-3 flex items-center gap-3 text-[11px] text-slate-300">
                            <span className="inline-flex items-center gap-1"><PlayCircle className="h-3.5 w-3.5" /> Video Lesson</span>
                            <span className="inline-flex items-center gap-1"><FileText className="h-3.5 w-3.5" /> SOP Guide</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* MODULE 3: ONBOARDED STAFF */}
        {tab === 'onboarding' && (
          <div className="rounded-[28px] border border-white/10 bg-[#11151d] p-8 space-y-6">
            <div>
              <h2 className="text-xl font-bold">Officially Onboarded Team Members</h2>
              <p className="text-sm text-slate-400">
                Approved hires are active in the internal staff roster.
              </p>
            </div>

            {onboardedCandidates.length === 0 ? (
              <p className="text-sm text-slate-400">
                Mehwish Akram (96% Training Score) is ready for Onboarding approval in the Admin Center!
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {onboardedCandidates.map((c) => (
                  <div key={c.id} className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
                    <div className="flex items-center gap-2 text-emerald-400">
                      <UserCheck className="h-5 w-5" />
                      <span className="text-xs font-bold uppercase">Onboarded to Staff</span>
                    </div>
                    <h3 className="mt-2 text-lg font-bold">{c.name}</h3>
                    <p className="text-xs text-slate-300">{c.role_applied}</p>
                    <p className="mt-2 text-xs text-emerald-300">Training Score: {c.training_score}% · Synced to :3003</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
