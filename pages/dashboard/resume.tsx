import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Head from 'next/head';
import Link from 'next/link';
import DashboardLayout from '../../components/DashboardLayout';
import PageHeader from '../../components/PageHeader';
import { tracker } from '../../lib/analytics';
import {
  EMPTY_RESUME, TEMPLATES, WEAK_START, buildResume, bulletsFrom, gradeSpan, resumeText,
  type BuiltResume, type ResumeActivity, type ResumeData, type ResumeItem,
} from '../../lib/resume';

/* Résumé builder. The student's activities (My Profile) become a clean
   one-page résumé for internships, jobs and program applications. Edits
   here tailor the résumé only; the Activity Tracker stays as it is.
   Download is the browser's "Save as PDF" on a print stylesheet that
   prints just the page, at real size. */

const PAPER_W = 816;   // 8.5in at 96 dpi
const PAPER_H = 1056;  // 11in

interface Stats { gpa: number | null; gpaWeighted: number | null; sat: number | null; act: number | null }

export default function ResumePage() {
  const { status } = useSession();
  const router = useRouter();
  useEffect(() => { if (status === 'unauthenticated') router.push('/auth/login?next=/dashboard/resume'); }, [status, router]);

  const [resume, setResume] = useState<ResumeData>(EMPTY_RESUME);
  const [account, setAccount] = useState({ name: '', email: '' });
  const [acts, setActs] = useState<ResumeActivity[]>([]);
  const [stats, setStats] = useState<Stats>({ gpa: null, gpaWeighted: null, sat: null, act: null });
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [editing, setEditing] = useState<string | null>(null);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [copied, setCopied] = useState(false);
  const dirty = useRef(false);

  useEffect(() => {
    if (status !== 'authenticated') return;
    Promise.all([fetch('/api/resume').then((r) => (r.ok ? r.json() : Promise.reject())), fetch('/api/profile').then((r) => (r.ok ? r.json() : Promise.reject()))])
      .then(([rs, pr]) => {
        setResume(rs.resume); setAccount(rs.account);
        const p = pr.profile;
        setActs(Array.isArray(p?.extracurriculars) ? p.extracurriculars : []);
        const sat = p?.satMath && p?.satRW ? p.satMath + p.satRW : null;
        setStats({ gpa: p?.gpa ?? null, gpaWeighted: p?.gpaWeighted ?? null, sat, act: p?.actScore ?? null });
        setLoaded(true);
      })
      .catch(() => setLoadFailed(true));
  }, [status]);

  // autosave, but never before the saved résumé has loaded (that would
  // overwrite it with the blank form)
  useEffect(() => {
    if (!loaded || !dirty.current) return;
    setSaveState('saving');
    const t = setTimeout(async () => {
      try {
        const r = await fetch('/api/resume', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resume }) });
        setSaveState(r.ok ? 'saved' : 'error');
      } catch { setSaveState('error'); }
    }, 800);
    return () => clearTimeout(t);
  }, [resume, loaded]);

  const set = useCallback((patch: Partial<ResumeData>) => { dirty.current = true; setResume((r) => ({ ...r, ...patch })); }, []);
  const setItem = (id: string, patch: Partial<ResumeItem>) => set({ items: { ...resume.items, [id]: { ...(resume.items[id] || { include: true }), ...patch } } });
  const resetItem = (id: string) => { const items = { ...resume.items }; const inc = items[id]?.include; items[id] = { include: inc !== false }; set({ items }); };

  const ordered = useMemo(() => {
    const idx = (id: string) => { const i = resume.order.indexOf(id); return i < 0 ? 1e6 : i; };
    return [...acts].sort((a, b) => idx(a.id) - idx(b.id) || b.years - a.years || b.hoursPerWeek - a.hoursPerWeek);
  }, [acts, resume.order]);
  const move = (id: string, dir: -1 | 1) => {
    const ids = ordered.map((a) => a.id), i = ids.indexOf(id), j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    set({ order: ids });
  };

  const built = useMemo(() => buildResume(resume, acts, account, stats), [resume, acts, account, stats]);

  const download = () => {
    tracker.feature('resume', 'download', { template: resume.template });
    const prev = document.title;
    document.title = `${account.name || 'Resume'} - Resume`;
    window.print();
    setTimeout(() => { document.title = prev; }, 500);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(resumeText(built)); setCopied(true); setTimeout(() => setCopied(false), 2000); tracker.feature('resume', 'copy_text'); } catch { /* clipboard blocked */ }
  };

  if (status !== 'authenticated' || (!loaded && !loadFailed)) {
    return (
      <DashboardLayout>
        <Head><title>Resume | AdmitsOnly Dashboard</title></Head>
        <div className="flex items-center justify-center min-h-[60vh]"><div className="w-6 h-6 rounded-full border-2 border-slate-200 border-t-accent animate-spin" /></div>
      </DashboardLayout>
    );
  }

  const input = 'w-full min-w-0 px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-accent/30';
  const card = 'bg-white rounded-2xl border border-slate-100 p-5';
  const label = 'block text-xs font-semibold text-slate-500 mb-1';

  return (
    <DashboardLayout>
      <Head><title>Resume | AdmitsOnly Dashboard</title></Head>
      <style>{PRINT_CSS}</style>
      <div className="max-w-7xl mx-auto">
        <PageHeader
          eyebrow="Resume"
          title="Your resume"
          subtitle="Built from your activities, ready for internships, jobs and programs. Edits here don't change your profile."
          actions={loadFailed ? undefined : (
            <div className="flex items-center gap-2">
              <button onClick={copy} className="btn-secondary text-sm !px-4 !py-2.5">{copied ? 'Copied' : 'Copy as text'}</button>
              <button onClick={download} className="btn-primary text-sm !px-4 !py-2.5">Download PDF</button>
            </div>
          )}
        />

        {loadFailed ? (
          <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Your resume couldn&apos;t be loaded. Refresh the page to try again.</p>
        ) : (
          <>
            <div className="lg:hidden mb-4 grid grid-cols-2 rounded-xl border border-slate-200 p-1 text-sm font-semibold" role="tablist">
              {(['edit', 'preview'] as const).map((v) => (
                <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`py-2 rounded-lg ${view === v ? 'bg-ink text-paper' : 'text-slate-500'}`}>{v === 'edit' ? 'Edit' : 'Preview'}</button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] gap-6 items-start">
              {/* ─── editor ─── */}
              <div className={`space-y-4 ${view === 'preview' ? 'hidden lg:block' : ''}`}>
                <section className={card} aria-labelledby="tpl-h">
                  <h2 id="tpl-h" className="text-sm font-bold text-primary mb-3">What it&apos;s for</h2>
                  <div className="grid grid-cols-3 gap-2">
                    {TEMPLATES.map((t) => (
                      <button key={t.key} onClick={() => { set({ template: t.key, ...(t.key === 'program' && !resume.showTests ? { showTests: true } : {}) }); tracker.feature('resume', 'template', { template: t.key }); }}
                        aria-pressed={resume.template === t.key}
                        className={`px-2 py-2.5 rounded-xl border text-xs font-semibold leading-tight ${resume.template === t.key ? 'border-ink bg-ink text-paper' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-slate-500 mt-2">{TEMPLATES.find((t) => t.key === resume.template)?.hint}</p>
                </section>

                <section className={card} aria-labelledby="det-h">
                  <h2 id="det-h" className="text-sm font-bold text-primary mb-3">Your details</h2>
                  <p className="text-xs text-slate-500 mb-3">Name: <b className="text-primary">{account.name}</b> (from your account)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="sm:col-span-2"><span className={label}>Email</span><input className={input} value={resume.email} placeholder={account.email} onChange={(e) => set({ email: e.target.value })} /></label>
                    <label><span className={label}>Phone (optional)</span><input className={input} value={resume.phone} placeholder="(555) 123-4567" onChange={(e) => set({ phone: e.target.value })} /></label>
                    <label><span className={label}>City, state (optional)</span><input className={input} value={resume.location} placeholder="San Jose, CA" onChange={(e) => set({ location: e.target.value })} /></label>
                    <label className="sm:col-span-2"><span className={label}>Link (optional)</span><input className={input} value={resume.link} placeholder="Portfolio, GitHub or LinkedIn" onChange={(e) => set({ link: e.target.value })} /></label>
                    <label><span className={label}>High school</span><input className={input} value={resume.school} placeholder="Lincoln High School" onChange={(e) => set({ school: e.target.value })} /></label>
                    <label><span className={label}>Graduation year</span><input className={input} inputMode="numeric" maxLength={4} value={resume.gradYear} placeholder="2027" onChange={(e) => set({ gradYear: e.target.value.replace(/\D/g, '').slice(0, 4) })} /></label>
                    <label className="sm:col-span-2"><span className={label}>Relevant coursework (optional)</span><input className={input} value={resume.coursework} placeholder="AP Computer Science A, AP Calculus BC" onChange={(e) => set({ coursework: e.target.value })} /></label>
                  </div>
                  <div className="mt-3 space-y-2 text-sm">
                    <label className="flex items-center gap-2"><input type="checkbox" checked={resume.showGpa} onChange={(e) => set({ showGpa: e.target.checked })} />Show GPA{stats.gpa ? ` (${stats.gpa.toFixed(2)})` : <span className="text-slate-400"> (add it on <Link href="/dashboard/profile" className="underline">My Profile</Link>)</span>}</label>
                    <label className="flex items-center gap-2"><input type="checkbox" checked={resume.showTests} onChange={(e) => set({ showTests: e.target.checked })} />Show test scores{stats.sat || stats.act ? '' : <span className="text-slate-400"> (none on your profile)</span>}</label>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-3">Only you see these details. Leave out your phone and address if you prefer.</p>
                </section>

                <section className={card} aria-labelledby="sum-h">
                  <h2 id="sum-h" className="text-sm font-bold text-primary">Summary <span className="font-normal text-slate-400">(optional)</span></h2>
                  <p className="text-xs text-slate-500 mt-1 mb-2">One or two sentences on what you&apos;re looking for. Most useful for internships and jobs.</p>
                  <textarea className={input} rows={3} value={resume.summary} placeholder="Junior interested in software and robotics, looking for a summer engineering internship." onChange={(e) => set({ summary: e.target.value })} />
                </section>

                <section className={card} aria-labelledby="act-h">
                  <div className="flex items-center justify-between mb-3">
                    <h2 id="act-h" className="text-sm font-bold text-primary">Activities</h2>
                    <Link href="/dashboard/profile" className="text-xs font-semibold text-accent hover:underline">Edit on My Profile</Link>
                  </div>
                  {ordered.length === 0 ? (
                    <div className="text-center py-6">
                      <p className="text-sm text-slate-500">No activities yet. Your resume fills in as you add them.</p>
                      <div className="mt-3 flex justify-center gap-2">
                        <Link href="/dashboard/profile?import=1" className="px-3 py-2 text-sm font-semibold rounded-lg border border-slate-200 hover:bg-slate-50">Import from a doc</Link>
                        <Link href="/dashboard/profile" className="px-3 py-2 text-sm font-semibold rounded-lg border border-slate-200 hover:bg-slate-50">Add activities</Link>
                      </div>
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {ordered.map((a, i) => {
                        const it = resume.items[a.id] || { include: true };
                        const open = editing === a.id;
                        const defaultBullets = bulletsFrom(a.description || '').join('\n');
                        const bullets = it.bullets ?? defaultBullets;
                        const weak = bullets.split('\n').some((b) => WEAK_START.test(b.trim()));
                        return (
                          <li key={a.id} className={`rounded-xl border ${it.include === false ? 'border-slate-100 opacity-60' : 'border-slate-200'}`}>
                            <div className="flex items-center gap-2 px-3 py-2.5">
                              <input type="checkbox" checked={it.include !== false} onChange={(e) => setItem(a.id, { include: e.target.checked })} aria-label={`Include ${a.name}`} />
                              <button onClick={() => setEditing(open ? null : a.id)} className="flex-1 min-w-0 text-left" aria-expanded={open}>
                                <span className="block text-sm font-semibold text-primary truncate">{it.title ?? a.role ?? a.name}{(it.title ?? a.role) ? <span className="font-normal text-slate-500">, {it.org ?? a.name}</span> : null}</span>
                                <span className="block text-xs text-slate-400 truncate">{it.dates ?? a.dates ?? gradeSpan(a.years, resume.gradYear)} · {open ? 'Close' : 'Edit for resume'}</span>
                              </button>
                              <button onClick={() => move(a.id, -1)} disabled={i === 0} aria-label={`Move ${a.name} up`} className="p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-slate-50 disabled:opacity-30">↑</button>
                              <button onClick={() => move(a.id, 1)} disabled={i === ordered.length - 1} aria-label={`Move ${a.name} down`} className="p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-slate-50 disabled:opacity-30">↓</button>
                            </div>
                            {open && (
                              <div className="px-3 pb-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                                <label><span className={label}>Title</span><input className={input} value={it.title ?? a.role} onChange={(e) => setItem(a.id, { title: e.target.value })} /></label>
                                <label><span className={label}>Organization</span><input className={input} value={it.org ?? a.name} onChange={(e) => setItem(a.id, { org: e.target.value })} /></label>
                                <label className="col-span-2"><span className={label}>Dates</span><input className={input} value={it.dates ?? a.dates ?? ''} placeholder={gradeSpan(a.years, resume.gradYear)} onChange={(e) => setItem(a.id, { dates: e.target.value })} /></label>
                                <label className="col-span-2"><span className={label}>Bullets, one per line</span>
                                  <textarea className={input} rows={4} value={bullets} onChange={(e) => setItem(a.id, { bullets: e.target.value })} /></label>
                                {weak && <p className="col-span-2 text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2">Tip: start each bullet with an action verb, like Led, Built, Organized or Taught, and add a number where you can.</p>}
                                <button onClick={() => resetItem(a.id)} className="col-span-2 justify-self-start text-xs font-semibold text-slate-500 hover:text-primary">Reset to my profile</button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                <section className={card} aria-labelledby="hs-h">
                  <h2 id="hs-h" className="text-sm font-bold text-primary mb-3">Honors and skills</h2>
                  <label className="block"><span className={label}>Honors and awards, one per line</span>
                    <textarea className={input} rows={3} value={resume.honors.join('\n')} placeholder={'AP Scholar with Distinction (2025)\nFRC Regional Engineering Inspiration Award'} onChange={(e) => set({ honors: e.target.value.split('\n') })} onBlur={() => set({ honors: resume.honors.map((h) => h.trim()).filter(Boolean) })} /></label>
                  <label className="block mt-3"><span className={label}>Skills, separated by commas</span>
                    <input className={input} value={resume.skills.join(', ')} placeholder="Python, CAD, Spanish (conversational)" onChange={(e) => set({ skills: e.target.value.split(',').map((s) => s.trimStart()) })} onBlur={() => set({ skills: resume.skills.map((s) => s.trim()).filter(Boolean) })} /></label>
                </section>
                <p className="text-xs text-slate-400 px-1" aria-live="polite">{saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : saveState === 'error' ? 'Couldn’t save. Check your connection.' : ''}</p>
              </div>

              {/* ─── preview ─── */}
              <div className={`lg:sticky lg:top-6 ${view === 'edit' ? 'hidden lg:block' : ''}`}>
                <ResumePaper built={built} />
                <PrintCopy built={built} />
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

/* The page itself: real Letter size, scaled down to fit the screen. */
function ResumePaper({ built }: { built: BuiltResume }) {
  const wrap = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(PAPER_H);
  useEffect(() => {
    const measure = () => {
      if (wrap.current) setScale(Math.min(1, wrap.current.clientWidth / PAPER_W));
      if (paper.current) setHeight(Math.max(PAPER_H, paper.current.scrollHeight));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (wrap.current) ro.observe(wrap.current);
    if (paper.current) ro.observe(paper.current);
    return () => ro.disconnect();
  }, []);
  const overflow = height > PAPER_H + 2;
  const empty = !built.sections.length && !built.education;

  return (
    <div>
      <div ref={wrap} style={{ height: height * scale, overflow: 'hidden' }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: PAPER_W }}>
          <div ref={paper} style={PAPER_STYLE}>
            <PaperContent built={built} />
            {empty && <p style={{ marginTop: 40, color: '#999', fontSize: 14 }}>Your activities will appear here as you add them on My Profile.</p>}
          </div>
        </div>
      </div>
      {overflow && <p className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">This runs onto a second page. Most student resumes fit on one: untick an activity or trim a few bullets.</p>}
    </div>
  );
}

/* What's on the page: shared by the on-screen preview and the print copy. */
function PaperContent({ built }: { built: BuiltResume }) {
  return (
    <>
      <h1 style={{ fontFamily: "'Literata Variable', Georgia, serif", fontSize: 30, fontWeight: 600, letterSpacing: '-0.01em', margin: 0, lineHeight: 1.1 }}>{built.name || 'Your name'}</h1>
      {built.contact.length > 0 && <p style={{ margin: '6px 0 0', fontSize: 12.5, color: '#444' }}>{built.contact.join('  ·  ')}</p>}
      {built.summary && <p style={{ margin: '14px 0 0', fontSize: 13.5, lineHeight: 1.45 }}>{built.summary}</p>}
      {built.education && (
        <Section title="Education">
          {(built.education.school || built.education.line) && <Row left={<b>{built.education.school}</b>} right={built.education.line} />}
          {built.education.details.map((d) => <p key={d} style={{ margin: '3px 0 0', fontSize: 13 }}>{d}</p>)}
        </Section>
      )}
      {built.sections.map((s) => (
        <Section key={s.key} title={s.title}>
          {s.list && (s.key === 'skills'
            ? <p style={{ margin: 0, fontSize: 13.5 }}>{s.list.join(', ')}</p>
            : <ul style={UL}>{s.list.map((x) => <li key={x}>{x}</li>)}</ul>)}
          {s.entries?.map((e) => (
            <div key={e.id} style={{ marginTop: 9, breakInside: 'avoid' }}>
              <Row left={<><b>{e.title}</b>{e.org ? `, ${e.org}` : ''}</>} right={e.meta} />
              {e.bullets.length > 0 && <ul style={UL}>{e.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>}
            </div>
          ))}
        </Section>
      ))}
    </>
  );
}

/* A copy at real size, outside the app, for printing / Save as PDF. Printing
   the page itself would also print the (hidden) dashboard's height as blank
   pages. */
function PrintCopy({ built }: { built: BuiltResume }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const el = document.createElement('div');
    el.id = 'resume-print-root';
    document.body.appendChild(el);
    setHost(el);
    return () => { el.remove(); };
  }, []);
  if (!host) return null;
  return createPortal(<div style={PRINT_STYLE}><PaperContent built={built} /></div>, host);
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ marginTop: 18 }}>
      <h2 style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', margin: '0 0 6px', paddingBottom: 4, borderBottom: '1px solid #222' }}>{title}</h2>
      {children}
    </section>
  );
}
function Row({ left, right }: { left: React.ReactNode; right?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, fontSize: 13.5, alignItems: 'baseline' }}>
      <span style={{ minWidth: 0 }}>{left}</span>
      {right ? <span style={{ color: '#555', fontSize: 12.5, whiteSpace: 'nowrap', flexShrink: 0 }}>{right}</span> : null}
    </div>
  );
}

const PAPER_STYLE: React.CSSProperties = {
  width: PAPER_W, minHeight: PAPER_H, padding: '52px 60px', background: '#ffffff', color: '#141414',
  fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif", boxShadow: '0 1px 2px rgba(0,0,0,.06), 0 12px 40px -12px rgba(0,0,0,.25)',
  borderRadius: 4, boxSizing: 'border-box',
};
const UL: React.CSSProperties = { margin: '4px 0 0', paddingLeft: 18, fontSize: 13.2, lineHeight: 1.42, listStyle: 'disc' };

const PRINT_STYLE: React.CSSProperties = {
  width: '8.5in', padding: '0.5in 0.6in', background: '#ffffff', color: '#141414', boxSizing: 'border-box',
  fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif",
};

/* On screen the print copy is hidden; in print it is the only thing shown. */
const PRINT_CSS = `
#resume-print-root { display: none; }
@media print {
  @page { size: letter; margin: 0; }
  html, body { background: #fff !important; }
  body > *:not(#resume-print-root) { display: none !important; }
  #resume-print-root { display: block !important; }
}`;
