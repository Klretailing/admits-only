import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ParentPage from '../../components/parent/ParentPage';
import { Card, CardHead, Empty, Field, MoneyInput, field, shortDay } from '../../components/parent/ui';
import { Swipe } from '../../components/site/PageKit';
import { useFamily } from '../../hooks/useFamily';
import { COST_SOURCE, SECTOR_COST, STATES, netPriceUrl, schoolCost, usd, type CostEntry, type CostMap, type SchoolCost } from '../../lib/collegeCosts';
import { firstNameOf, type FamilyApp, type FamilyStudent } from '../../lib/family';

interface Plan { annualBudget: number; savings: number; homeState: string | null; costs: CostMap }
interface Award { id: string; name: string; amount: number; per: 'year' | 'total'; status: 'potential' | 'applied' | 'awarded' | 'rejected'; schoolName: string | null; deadline: string | null }
type Saving = 'idle' | 'saving' | 'saved' | 'error';

const BASIS = { offer: 'Award letter', estimate: 'Your estimate', published: 'National average' } as const;

/* ─── one college's price, and where to put a better number ─── */
function CostEditor({ name, entry, onSave, onClose }: { name: string; entry: CostEntry | null; onSave: (e: CostEntry | null) => void; onClose: () => void }) {
  const [kind, setKind] = useState<CostEntry['kind']>(entry?.kind || 'estimate');
  const [net, setNet] = useState(entry && !entry.coa ? entry.net : 0);
  const [coa, setCoa] = useState(entry?.coa || 0);
  const [grants, setGrants] = useState(entry?.grants || 0);
  const [workStudy, setWork] = useState(entry?.workStudy || 0);
  const [loans, setLoans] = useState(entry?.loans || 0);
  const letterNet = Math.max(0, coa - grants);
  const ready = kind === 'estimate' ? net > 0 : coa > 0 || net > 0;
  const save = () => {
    if (kind === 'estimate') onSave({ kind, net });
    else if (coa) onSave({ kind, net: letterNet, coa, grants, ...(workStudy ? { workStudy } : {}), ...(loans ? { loans } : {}) });
    else onSave({ kind, net });
  };
  return (
    <div className="home-in mt-4 rounded-[20px] bg-ink/[0.035] p-4 sm:p-5">
      <div className="inline-flex rounded-full border border-ink/12 bg-card p-1" role="group" aria-label="What kind of number">
        {([['estimate', 'I have an estimate'], ['offer', 'I have an award letter']] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${kind === k ? 'bg-ink text-paper' : 'text-slate-600'}`}>{label}</button>
        ))}
      </div>
      {kind === 'estimate' ? (
        <div className="mt-4 max-w-md">
          <Field label="Price per year for your family" hint={<>Use the college’s own calculator, then enter the net price it gives you. <a href={netPriceUrl(name)} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline underline-offset-2">Find it for {name}</a></>}>
            <MoneyInput value={net} onChange={setNet} />
          </Field>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Cost of attendance, per year" hint="The full price on the letter: tuition, fees, housing, food, books and travel."><MoneyInput value={coa} onChange={setCoa} /></Field>
          <Field label="Grants and scholarships, per year" hint="Money you don’t pay back. This is what lowers the price."><MoneyInput value={grants} onChange={setGrants} /></Field>
          <Field label="Loans offered, per year" hint="Borrowed, so it isn’t subtracted."><MoneyInput value={loans} onChange={setLoans} /></Field>
          <Field label="Work-study, per year" hint="Earned in a campus job over the year, so it isn’t subtracted either."><MoneyInput value={workStudy} onChange={setWork} /></Field>
          {coa > 0 && <p className="sm:col-span-2 text-[15px]">You’d pay <strong className="font-semibold">{usd(letterNet)} a year</strong>{loans > 0 && <>, of which {usd(Math.min(loans, letterNet))} could be borrowed</>}.</p>}
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-2.5">
        <button type="button" disabled={!ready} onClick={() => { save(); onClose(); }} className="btn-primary px-5 disabled:opacity-50">Save</button>
        <button type="button" onClick={onClose} className="btn-secondary px-5">Cancel</button>
        {entry && <button type="button" onClick={() => { onSave(null); onClose(); }} className="px-3 text-sm font-semibold text-slate-600 hover:text-red-pencil">Remove this number</button>}
      </div>
    </div>
  );
}

function PriceRow({ cost, max, means, onSave }: { cost: SchoolCost; max: number; means: number; onSave: (e: CostEntry | null) => void }) {
  const [open, setOpen] = useState(false);
  const over = cost.annual !== null && means > 0 ? cost.annual - means : null;
  return (
    <li className="py-4">
      <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_8.5rem] items-center">
        <div className="min-w-0">
          <p className="font-display text-[16px] font-semibold text-primary leading-snug">{cost.name}</p>
          <p className="mt-0.5 text-[13.5px] text-slate-600">{cost.entry ? BASIS[cost.entry.kind] : cost.publishedLabel}</p>
        </div>
        <div className="min-w-0">
          {cost.annual !== null ? (
            <>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[17px] font-semibold tabular-nums">{cost.basis === 'published' && <span className="font-normal text-slate-600">about </span>}{usd(cost.annual)}<span className="text-[13.5px] font-normal text-slate-600"> a year</span></span>
                {over !== null && <span className={`text-[13.5px] font-semibold whitespace-nowrap ${over > 0 ? 'text-amber-pencil' : 'text-green-pencil'}`}>{over > 0 ? `${usd(over)} over` : over === 0 ? 'Right at budget' : `${usd(-over)} under`}</span>}
              </div>
              <div className="relative mt-2 h-2.5" aria-hidden>
                <div className="absolute inset-y-0 left-0 right-0 rounded-full bg-ink/[0.06]" />
                <div className={`home-track-fill absolute inset-y-0 left-0 rounded-r-[4px] rounded-l-full ${cost.basis === 'published' ? 'fam-bar-soft' : 'fam-bar'}`} style={{ width: `${Math.max(1, (cost.annual / max) * 100)}%` }} />
                {means > 0 && means <= max && <div className="absolute -inset-y-1 w-0.5 bg-ink rounded-full" style={{ left: `${(means / max) * 100}%` }} />}
              </div>
            </>
          ) : <p className="text-[14.5px] text-slate-600">{cost.type === 'Public' ? 'Choose your home state above to see the average.' : 'No average for this one. Add your own number.'}</p>}
        </div>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="btn-secondary !px-4 !py-2 text-sm justify-self-start sm:justify-self-end">{cost.entry ? 'Change' : 'Add a number'}</button>
      </div>
      {open && <CostEditor name={cost.name} entry={cost.entry} onSave={onSave} onClose={() => setOpen(false)} />}
    </li>
  );
}

/* ─── the four-year picture for one college ─── */
function FourYears({ costs, plan, awards }: { costs: SchoolCost[]; plan: Plan; awards: Award[] }) {
  const priced = costs.filter((c) => c.annual !== null);
  const [name, setName] = useState('');
  const pick = priced.find((c) => c.name === name) || priced.find((c) => c.basis === 'offer') || priced.find((c) => c.basis === 'estimate') || priced[0];
  if (!pick || pick.annual === null) return null;
  const total = pick.annual * 4;
  const won = awards.filter((a) => a.status === 'awarded' && (!a.schoolName || a.schoolName === pick.name)).reduce((s, a) => s + a.amount * (a.per === 'year' ? 4 : 1), 0);
  let rest = total;
  const take = (n: number) => { const t = Math.min(rest, Math.max(0, n)); rest -= t; return t; };
  const parts = [
    { label: 'Outside scholarships won', value: take(won), cls: 'fam-3' },
    { label: 'Savings', value: take(plan.savings), cls: 'fam-2' },
    { label: 'Your yearly budget, times four', value: take(plan.annualBudget * 4), cls: 'fam-1' },
  ];
  return (
    <Card aria-labelledby="four">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <CardHead id="four" title="The four-year picture" text="At this year’s price. Most colleges raise theirs a little each year." />
        <label className="text-sm text-slate-600"><span className="sr-only">College</span>
          <select value={pick.name} onChange={(e) => setName(e.target.value)} className={`${field} !w-auto max-w-[16rem] font-semibold`}>{priced.map((c) => <option key={c.name}>{c.name}</option>)}</select>
        </label>
      </div>
      <p className="mt-5 text-[15px] text-slate-600">{pick.basis === 'published' ? 'An average college like this costs about' : 'Four years would cost about'} <strong className="font-display text-2xl text-primary font-bold tabular-nums whitespace-nowrap">{usd(total)}</strong></p>
      <div className="mt-3 flex h-7 gap-0.5" role="img" aria-label={`Of ${usd(total)}: ${parts.map((p) => `${p.label} ${usd(p.value)}`).join(', ')}, still to cover ${usd(rest)}`}>
        {parts.filter((p) => p.value > 0).map((p) => <div key={p.label} title={`${p.label}: ${usd(p.value)}`} className={`${p.cls} home-track-fill rounded-[4px] min-w-[3px]`} style={{ width: `${(p.value / total) * 100}%` }} />)}
        {rest > 0 && <div title={`Still to cover: ${usd(rest)}`} className="home-track-fill rounded-[4px] flex-1 border border-dashed border-ink/35" />}
      </div>
      <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2 text-[15px]">
        {parts.map((p) => <div key={p.label} className="flex items-center justify-between gap-3"><dt className="flex items-center gap-2.5 text-slate-700"><i className={`${p.cls} w-3 h-3 rounded-[3px]`} aria-hidden />{p.label}</dt><dd className="font-semibold tabular-nums">{usd(p.value)}</dd></div>)}
        <div className="flex items-center justify-between gap-3"><dt className="flex items-center gap-2.5 text-slate-700"><i className="w-3 h-3 rounded-[3px] border border-dashed border-ink/50" aria-hidden />Still to cover</dt><dd className={`font-semibold tabular-nums ${rest > 0 ? 'text-amber-pencil' : 'text-green-pencil'}`}>{usd(rest)}</dd></div>
      </dl>
      {rest > 0 && pick.basis === 'published' && <p className="mt-4 text-sm text-slate-600 leading-relaxed">Many families pay less than the published price once grants are counted. The college’s own calculator is the way to find out before applying.</p>}
    </Card>
  );
}

/* ─── scholarships ─── */
const AWARD_STATUS: { id: Award['status']; label: string }[] = [{ id: 'potential', label: 'Thinking about it' }, { id: 'applied', label: 'Applied' }, { id: 'awarded', label: 'Won' }, { id: 'rejected', label: 'Not this time' }];

function AwardForm({ apps, start, onSubmit, onCancel }: { apps: FamilyApp[]; start?: Award; onSubmit: (a: Omit<Award, 'id'>) => Promise<void>; onCancel: () => void }) {
  const [f, setF] = useState<Omit<Award, 'id'>>(start || { name: '', amount: 0, per: 'total', status: 'potential', schoolName: null, deadline: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const put = (p: Partial<Award>) => setF((x) => ({ ...x, ...p }));
  return (
    <form className="home-in mt-4 rounded-[20px] bg-ink/[0.035] p-4 sm:p-5 grid grid-cols-1 gap-4 sm:grid-cols-2"
      onSubmit={async (e) => { e.preventDefault(); if (!f.name.trim() || busy) return; setBusy(true); setError(''); try { await onSubmit(f); } catch (err) { setError((err as Error).message); setBusy(false); } }}>
      <Field label="Name" className="sm:col-span-2"><input autoFocus required maxLength={200} value={f.name} onChange={(e) => put({ name: e.target.value })} className={field} placeholder="Rotary Club scholarship" /></Field>
      <Field label="Amount"><MoneyInput value={f.amount} onChange={(amount) => put({ amount })} /></Field>
      <Field label="That amount is"><select value={f.per} onChange={(e) => put({ per: e.target.value as Award['per'] })} className={field}><option value="total">in total</option><option value="year">every year, for four years</option></select></Field>
      <Field label="Where it stands"><select value={f.status} onChange={(e) => put({ status: e.target.value as Award['status'] })} className={field}>{AWARD_STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></Field>
      <Field label="Deadline"><input type="date" value={f.deadline || ''} onChange={(e) => put({ deadline: e.target.value || null })} className={field} /></Field>
      <Field label="Works at" className="sm:col-span-2" hint="Awards from a college itself belong in that college’s award letter above."><select value={f.schoolName || ''} onChange={(e) => put({ schoolName: e.target.value || null })} className={field}><option value="">Any college</option>{apps.map((a) => <option key={a.id} value={a.name}>Only {a.name}</option>)}</select></Field>
      {error && <p role="alert" className="sm:col-span-2 text-sm font-medium text-red-pencil">{error}</p>}
      <div className="sm:col-span-2 flex gap-2.5"><button type="submit" disabled={busy || !f.name.trim()} className="btn-primary px-5 disabled:opacity-50">{busy ? 'Saving…' : 'Save'}</button><button type="button" onClick={onCancel} className="btn-secondary px-5">Cancel</button></div>
    </form>
  );
}

function Scholarships({ student, awards, setAwards }: { student: FamilyStudent; awards: Award[]; setAwards: (fn: (a: Award[]) => Award[]) => void }) {
  const { reload } = useFamily();
  const [form, setForm] = useState<'new' | string | null>(null);
  const [error, setError] = useState('');
  const call = async (method: string, body: unknown) => {
    const res = await fetch('/api/parent/financial', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || 'That did not save. Please try again.');
    reload(); // its deadline also shows on Home and Calendar
    return d;
  };
  const won = awards.filter((a) => a.status === 'awarded');
  return (
    <Card aria-labelledby="awards">
      <CardHead id="awards" title="Outside scholarships" text="From clubs, employers, foundations: anything that isn’t from the college itself."
        action={form !== 'new' ? <button type="button" onClick={() => setForm('new')} className="btn-secondary !px-4 !py-2 text-sm">Add one</button> : undefined} />
      {form === 'new' && <AwardForm apps={student.applications} onCancel={() => setForm(null)} onSubmit={async (a) => { const d = await call('POST', { ...a, studentId: student.id }); setAwards((l) => [...l, d.scholarship]); setForm(null); }} />}
      {error && <p role="alert" className="mt-3 text-sm font-medium text-red-pencil">{error}</p>}
      {awards.length > 0 ? (
        <ul className="mt-3 divide-y divide-ink/[0.07]">
          {awards.map((a) => (
            <li key={a.id} className="py-3.5">
              {form === a.id ? <AwardForm apps={student.applications} start={a} onCancel={() => setForm(null)} onSubmit={async (x) => { const d = await call('PATCH', { ...x, id: a.id }); setAwards((l) => l.map((y) => (y.id === a.id ? d.scholarship : y))); setForm(null); }} /> : (
                <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
                  <div className="min-w-0 flex-1 basis-52">
                    <p className="text-[15px] font-semibold text-primary break-words">{a.name}</p>
                    <p className="mt-0.5 text-sm text-slate-600">{[a.amount ? `${usd(a.amount)} ${a.per === 'year' ? 'a year' : 'total'}` : 'Amount not set', a.schoolName && `only at ${a.schoolName}`, a.deadline && a.status !== 'awarded' && a.status !== 'rejected' && `due ${shortDay(a.deadline)}`].filter(Boolean).join(' · ')}</p>
                  </div>
                  <span className={`${a.status === 'awarded' ? 'home-tint tone-mint' : a.status === 'applied' ? 'home-tint tone-sky' : 'bg-ink/[0.06]'} rounded-full px-2.5 py-1 text-[12.5px] font-semibold`}>{AWARD_STATUS.find((s) => s.id === a.status)?.label}</span>
                  <span className="flex gap-1 text-sm font-semibold">
                    <button type="button" onClick={() => setForm(a.id)} aria-label={`Edit ${a.name}`} className="px-2.5 py-1.5 rounded-lg text-slate-600 hover:text-primary hover:bg-ink/[0.05]">Edit</button>
                    <button type="button" aria-label={`Delete ${a.name}`} onClick={async () => { setError(''); setAwards((l) => l.filter((x) => x.id !== a.id)); try { await call('DELETE', { id: a.id }); } catch (e) { setAwards((l) => [...l, a]); setError((e as Error).message); } }} className="px-2.5 py-1.5 rounded-lg text-slate-600 hover:text-red-pencil hover:bg-ink/[0.05]">Delete</button>
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : form !== 'new' && <Empty title="None yet" text="Start local. Smaller, nearby awards draw far fewer applicants than national ones." />}
      {won.length > 0 && <p className="mt-2 text-[15px]">Won so far: <strong className="font-semibold tabular-nums">{usd(won.reduce((s, a) => s + a.amount * (a.per === 'year' ? 4 : 1), 0))}</strong> over four years</p>}
    </Card>
  );
}

function Costs({ student }: { student: FamilyStudent }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [awards, setAwards] = useState<Award[]>([]);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState<Saving>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<Plan | null>(null);
  const apps = student.applications;

  const load = useCallback(() => {
    setFailed(false);
    fetch(`/api/parent/financial?studentId=${encodeURIComponent(student.id)}`).then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { setPlan(d.plan); setAwards(d.scholarships); }).catch(() => setFailed(true));
  }, [student.id]);
  useEffect(load, [load]);

  /* Saves half a second after the last change, and straight away if the
     parent leaves the page first, so nothing typed is lost. */
  const push = useCallback(async (keepalive = false) => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (!keepalive) setSaving('saving');
    try {
      const res = await fetch('/api/parent/financial', { method: 'PUT', keepalive, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...p, studentId: student.id }) });
      if (!res.ok) throw new Error();
      if (!keepalive && !pending.current) setSaving('saved');
    } catch { if (!keepalive) { pending.current = pending.current || p; setSaving('error'); } }
  }, [student.id]);
  const change = (patch: Partial<Plan>) => {
    if (!plan) return;
    const next = { ...plan, ...patch };
    setPlan(next); pending.current = next; setSaving('saving');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => push(), 500);
  };
  useEffect(() => {
    const leave = () => { push(true); };
    window.addEventListener('pagehide', leave);
    return () => { window.removeEventListener('pagehide', leave); leave(); };
  }, [push]);

  const costs = useMemo(() => (plan ? apps.map((a) => schoolCost(a, plan.homeState, plan.costs)).sort((a, b) => (a.annual ?? 1e9) - (b.annual ?? 1e9) || a.name.localeCompare(b.name)) : []), [apps, plan]);

  if (failed) return <Card className="text-center py-12"><p className="font-display text-xl font-semibold">Your numbers didn’t load</p><p className="mt-2 text-slate-600">Nothing is lost.</p><button onClick={load} className="btn-primary mt-5">Try again</button></Card>;
  if (!plan) return <div className="h-72 rounded-[24px] bg-ink/[0.05] animate-pulse" role="status" aria-label="Loading" />;

  const means = plan.annualBudget + plan.savings / 4;
  const max = Math.max(means, ...costs.map((c) => c.annual || 0), 1);
  const setCost = (name: string, e: CostEntry | null) => { const next = { ...plan.costs }; if (e) next[name] = e; else delete next[name]; change({ costs: next }); };
  const first = firstNameOf(student.name);

  return (
    <div className="grid grid-cols-1 gap-5">
      <Card aria-labelledby="budget">
        <CardHead id="budget" title="What you can put toward college" text={`Only you see this page. ${first} doesn’t, and neither does a tutor.`}
          action={<span aria-live="polite" className="text-sm text-slate-600">{saving === 'saving' ? 'Saving…' : saving === 'saved' ? 'Saved' : saving === 'error' ? <button type="button" onClick={() => push()} className="font-semibold text-red-pencil underline underline-offset-2">Not saved. Try again</button> : ''}</span>} />
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Each year, from income" hint="A number that wouldn’t strain the house."><MoneyInput value={plan.annualBudget} onChange={(annualBudget) => change({ annualBudget })} /></Field>
          <Field label="Saved so far" hint="529 plans and other college savings."><MoneyInput value={plan.savings} onChange={(savings) => change({ savings })} /></Field>
          <Field label="Home state" hint="Public colleges charge residents less.">
            <select value={plan.homeState || ''} onChange={(e) => change({ homeState: e.target.value || null })} className={field}><option value="">Choose a state</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select>
          </Field>
        </div>
        {means > 0 && <p className="mt-5 home-tint tone-mint rounded-2xl px-4 py-3 text-[15.5px]">That comes to about <strong className="font-semibold tabular-nums">{usd(means)} a year</strong>, or {usd(means * 4)} over four years, before any aid.</p>}
      </Card>

      <Card aria-labelledby="prices">
        <CardHead id="prices" title="What each college might cost" text="Tuition, fees, housing, food and the rest, for one year." />
        {costs.length ? (
          <>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              {means > 0 && <><span className="inline-block w-0.5 h-3.5 bg-ink rounded-full align-middle mr-2" aria-hidden />The line marks your {usd(means)} a year. </>}
              Lighter bars are national averages, not that college’s own price: {usd(SECTOR_COST.private)} private, {usd(SECTOR_COST.publicIn)} public in state, {usd(SECTOR_COST.publicOut)} public out of state in 2025–26 (<a href={COST_SOURCE.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{COST_SOURCE.label}</a>).
            </p>
            <ul className="mt-2 divide-y divide-ink/[0.07]">{costs.map((c, i) => <PriceRow key={`${c.name}-${i}`} cost={c} max={max} means={means} onSave={(e) => setCost(c.name, e)} />)}</ul>
          </>
        ) : <Empty title="No colleges yet" text={`When ${first} adds colleges, their prices show up here.`} />}
      </Card>

      <FourYears costs={costs} plan={plan} awards={awards} />
      <Scholarships student={student} awards={awards} setAwards={(fn) => setAwards(fn)} />

      <section aria-labelledby="aid" className="home-tint tone-lavender rounded-[24px] p-5 sm:p-7">
        <h2 id="aid" className="text-xl font-semibold">Three things that change the price</h2>
        <ol className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-3 text-[15px] text-slate-700 leading-relaxed">
          <li><h3 className="font-semibold text-primary">The college’s calculator</h3>Colleges that take federal aid must offer a Net Price Calculator. It takes about ten minutes and beats any average.</li>
          <li><h3 className="font-semibold text-primary">The FAFSA</h3>Opens the door to federal grants, loans and work-study, and many states and colleges use it too. It’s free at <a href="https://studentaid.gov" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline underline-offset-2">studentaid.gov</a>.</li>
          <li><h3 className="font-semibold text-primary">The CSS Profile</h3>A second form many private colleges use to give out their own money. Check each college’s aid page for its date.</li>
        </ol>
      </section>
    </div>
  );
}

export default function ParentCosts() {
  return (
    <ParentPage title="Costs" heading={<>What college <Swipe>really costs</Swipe></>} lead="Start with averages, swap in real numbers as you get them, and see how each college compares with what you can spend.">
      {({ student }) => <Costs key={student.id} student={student} />}
    </ParentPage>
  );
}
