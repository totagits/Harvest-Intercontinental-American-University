import React, { useState } from 'react';
import { GraduationCap, ShieldCheck, ArrowRight, RotateCcw } from 'lucide-react';
import { setSessionCsrf } from '../../services/session';
import type { UserProfile } from '../../types';

export type UniversityDemoRole = { role: string; label: string };
const description: Record<string, string> = {
  super_admin: 'Review university-wide operations, oversight and configuration.',
  admissions_officer: 'Review a fictional application and take a simulated decision.',
  registrar: 'Explore student records, registration, add/drop and transcripts.',
  dean: 'Explore academic planning, faculty oversight and reporting.',
  lecturer: 'View courses, classrooms, assessment and grading workflows.',
  bursar: 'Explore tuition statements, financial controls and simulated receipts.',
  student: 'View an enrolled student’s schedule, tuition statement and grades.',
};

async function enterRole(role: string) {
  const response = await fetch('/api/demo/enter', {
    method: 'POST', credentials: 'same-origin', cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({ role }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Unable to enter demo role.');
  if (!data.user || !data.csrf) throw new Error('Demo session response was incomplete.');
  setSessionCsrf(data.csrf);
  return data.user as UserProfile;
}

export function UniversityDemoLauncher({ roles, onEnter }: {
  roles: UniversityDemoRole[];
  onEnter: (user: UserProfile) => void;
}) {
  const [selected, setSelected] = useState('registrar');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const choose = async () => {
    setBusy(true); setError('');
    try { onEnter(await enterRole(selected)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to enter demo.'); }
    finally { setBusy(false); }
  };
  return (
    <main className="min-h-screen bg-[#faf8fb] text-[#35103b]">
      <header className="border-b border-[#e6dce7] bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-5">
          <span className="rounded-xl bg-[#4a1249] p-2 text-white"><GraduationCap aria-hidden="true"/></span>
          <div>
            <p className="text-sm font-black tracking-wide">HIAU University ERP</p>
            <p className="text-xs text-slate-600">A TOTAG IT Services interactive university operations demonstration</p>
          </div>
          <span className="ml-auto rounded-full border border-amber-400 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">FICTIONAL DEMO</span>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[1.15fr_.85fr]">
        <section>
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#8d6225]">Explore a working university system</p>
          <h1 className="mt-4 text-4xl font-bold leading-tight md:text-5xl">See university workflows in action.</h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-slate-700">Select a university role and enter the existing HIAU operational workspace. Follow a fictional applicant through admissions, registration, tuition, teaching and student services.</p>
          <div className="mt-7 flex items-start gap-3 rounded-xl border border-[#e3d7e8] bg-white p-4">
            <ShieldCheck className="mt-0.5 shrink-0 text-[#4a1249]" aria-hidden="true"/>
            <p className="text-sm leading-6 text-slate-700">All names, records, academic results and financial figures here are simulated. No real enrollment, tuition payment, official transcript, invitation or institutional approval is created.</p>
          </div>
          <div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <strong>Your private demo session</strong> keeps changes across roles in this browser. Reset or sign out to erase them. Sessions expire after 30 minutes of inactivity or 45 minutes total. Use fictional information only.
          </div>
        </section>
        <section className="rounded-2xl border border-[#e1d5e5] bg-white p-6 shadow-lg">
          <h2 className="text-2xl font-bold">Choose your role</h2>
          <p className="mt-1 text-sm text-slate-600">Select a workspace to begin a guided evaluation.</p>
          <div className="mt-5 grid gap-2" role="group" aria-label="University demonstration role">
            {roles.map(person => (
              <button key={person.role} type="button" aria-pressed={selected === person.role}
                onClick={() => setSelected(person.role)}
                className={`rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4a1249] ${selected===person.role?'border-[#4a1249] bg-[#f5ebf5]':'border-slate-200 bg-white hover:bg-slate-50'}`}>
                <span className="block text-sm font-bold">{person.label}</span>
                <span className="mt-1 block text-xs leading-5 text-slate-600">{description[person.role] || 'Explore this university workspace.'}</span>
              </button>
            ))}
          </div>
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
          <button type="button" onClick={choose} disabled={busy || !roles.length}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#4a1249] px-5 py-3 font-bold text-white hover:bg-[#661b69] disabled:opacity-50">
            {busy?'Opening workspace…':'Enter selected workspace'} <ArrowRight className="h-4 w-4" aria-hidden="true"/>
          </button>
        </section>
      </div>
    </main>
  );
}

export function UniversityDemoRoleBar({ role, roles, onEnter, onReset }: {
  onReset: () => Promise<void>;
  role: string;
  roles: UniversityDemoRole[];
  onEnter: (user: UserProfile) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const change = async (next: string) => {
    if (next === role) return;
    setBusy(true); setError('');
    try { onEnter(await enterRole(next)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to change role.'); }
    finally { setBusy(false); }
  };
  return (
    <aside aria-label="University demonstration controls" className="border-b border-amber-300 bg-amber-50 px-5 py-3 text-amber-950">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3">
        <span className="rounded bg-[#4a1249] px-2 py-1 text-xs font-black uppercase text-white">Fictional university demo</span>
        <span className="text-xs">Simulated records and transactions only — not an official academic or financial service.</span>
        <label className="flex flex-wrap items-center gap-2 text-xs font-bold">
          Switch workspace
          <select value={role} disabled={busy} onChange={event => void change(event.target.value)}
            className="max-w-52 rounded border border-amber-500 bg-white px-2 py-2 text-[#35103b]">
            {roles.map(person => <option key={person.role} value={person.role}>{person.label}</option>)}
          </select>
        </label>
        <button type="button" disabled={busy} onClick={() => void onReset()} className="inline-flex items-center gap-1 text-xs font-bold underline"><RotateCcw className="h-3 w-3"/> Reset demo</button>
        {error && <span role="alert" className="text-xs font-bold text-red-700">{error}</span>}
      </div>
    </aside>
  );
}
