import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Seo, { breadcrumbs } from '../components/site/Seo';
import { Arrow, PageHero, Swipe, Tick } from '../components/site/PageKit';
import { Bank, Broadcast, GraduationCap, Ico, Lightbulb, Student, type Tone } from '../components/icons';
import { DISTRICTS, GRADES, INTERESTS, REGIONS } from '../lib/newsletter';

const EMPTY = { name: '', email: '', grade: '', region: '', district: '', interest: '', phone: '', texts: false, contact: false, website: '' };
const FIELD = 'w-full rounded-xl border border-ink/15 bg-card px-4 py-3 text-[15px] transition-shadow focus:outline-none focus:border-ink/40 focus:ring-4 focus:ring-[rgb(var(--hl-butter)/0.55)]';

const INSIDE: { icon: typeof Bank; tone: Tone; title: string; text: string }[] = [
  { icon: GraduationCap, tone: 'butter', title: 'Internships near you', text: 'Local programs for students, with their deadlines.' },
  { icon: Broadcast, tone: 'mint', title: 'Volunteer and community events', text: 'Things to join this week, from local organizations.' },
  { icon: Bank, tone: 'sky', title: 'College news', text: 'Dates and changes that matter for UC, CSU and beyond.' },
  { icon: Lightbulb, tone: 'lavender', title: 'Learning tools', text: 'Apps and courses, with an honest word on what helps.' },
  { icon: Student, tone: 'peach', title: 'Sorted by grade', text: 'Elementary, middle and high school sections, so you can skip to yours.' },
];

function Field({ id, label, optional, children }: { id: string; label: string; optional?: boolean; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-primary">{label}{optional && <span className="font-normal text-slate-500"> (optional)</span>}</label>
      {children}
    </div>
  );
}

export default function Newsletter() {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [problem, setProblem] = useState('');
  const set = (patch: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...patch }));

  // The footer and homepage forms send people here with their email filled in.
  const given = typeof router.query.email === 'string' ? router.query.email : '';
  useEffect(() => { if (given) setForm((f) => (f.email ? f : { ...f, email: given })); }, [given]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setStatus('sending'); setProblem('');
    try {
      const r = await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || '');
      setStatus('sent'); setForm(EMPTY);
    } catch (err) {
      const said = (err as Error).message;
      setProblem(said && !/fetch|network/i.test(said) ? said : 'That didn’t go through. Check your connection and try again.');
      setStatus('idle');
    }
  }

  const districts = DISTRICTS[form.region];
  return (
    <>
      <Seo
        title="Learner's Edge Weekly: Free Bay Area Education Newsletter"
        heading="Learner’s Edge Weekly"
        description="A free weekly email for Northern California families: internships, volunteer events, college news and deadlines, sorted by grade."
        jsonLd={breadcrumbs([['Home', '/'], ['Newsletter', '/newsletter']])}
      />
      <PageHero
        pill="Free weekly newsletter"
        title={<>Learner&apos;s Edge <Swipe>Weekly</Swipe></>}
        lead="One email a week for Northern California families: internships, volunteer events, college news and the dates worth knowing."
      />
      <section className="mx-auto max-w-6xl px-6 pb-20 lg:pb-28">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-8">
          <div className="home-window rounded-[28px] border border-ink/[0.08] bg-card p-6 sm:p-8">
            {status === 'sent' ? (
              <div className="home-tint tone-mint rounded-[20px] p-6 text-center" role="status">
                <span className="home-tile tone-mint mx-auto mb-3 h-12 w-12 rounded-full border-2 border-card"><Tick className="!h-5 !w-5" /></span>
                <h2 className="text-xl font-semibold">You&apos;re on the list</h2>
                <p className="mt-2 text-slate-700">Look for a welcome email, and check your spam folder if it isn&apos;t there. While you wait, the <Link href="/college-planner" className="font-medium underline underline-offset-4">college planner</Link> is free.</p>
              </div>
            ) : (
              <>
                <h2 className="text-2xl font-semibold">Get the next issue</h2>
                <p className="mt-2 leading-relaxed text-slate-600">For parents, and for students 13 or older.</p>
                <form className="mt-6 space-y-5" onSubmit={submit}>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <Field id="news-name" label="Your name"><input id="news-name" required autoComplete="name" value={form.name} onChange={(e) => set({ name: e.target.value })} className={FIELD} /></Field>
                    <Field id="news-email" label="Email address"><input id="news-email" type="email" required autoComplete="email" value={form.email} onChange={(e) => set({ email: e.target.value })} className={FIELD} placeholder="you@example.com" /></Field>
                    <Field id="news-grade" label="Student’s grade">
                      <select id="news-grade" required value={form.grade} onChange={(e) => set({ grade: e.target.value })} className={FIELD}>
                        <option value="">Choose one</option>
                        {GRADES.map((g) => <optgroup key={g.label} label={g.label}>{g.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</optgroup>)}
                      </select>
                    </Field>
                    <Field id="news-region" label="Region">
                      <select id="news-region" required value={form.region} onChange={(e) => set({ region: e.target.value, district: '' })} className={FIELD}>
                        <option value="">Choose one</option>
                        {REGIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </Field>
                    {districts && (
                      <Field id="news-district" label="School district" optional>
                        <select id="news-district" value={form.district} onChange={(e) => set({ district: e.target.value })} className={FIELD}>
                          <option value="">Choose one</option>
                          {districts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </select>
                      </Field>
                    )}
                    <Field id="news-interest" label="Most interested in" optional>
                      <select id="news-interest" value={form.interest} onChange={(e) => set({ interest: e.target.value })} className={FIELD}>
                        <option value="">Choose one</option>
                        {INTERESTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </Field>
                  </div>
                  <div className="space-y-3 text-[14.5px] leading-snug text-slate-700">
                    <label className="flex cursor-pointer items-start gap-2.5"><input type="checkbox" checked={form.contact} onChange={(e) => set({ contact: e.target.checked })} className="mt-0.5 h-4 w-4" /><span>You can also contact me about tutoring and college advising.</span></label>
                    <label className="flex cursor-pointer items-start gap-2.5"><input type="checkbox" checked={form.texts} onChange={(e) => set({ texts: e.target.checked })} className="mt-0.5 h-4 w-4" /><span>Text me about urgent deadlines. Message and data rates may apply. How often varies. Reply STOP to cancel or HELP for help.</span></label>
                  </div>
                  {form.texts && <Field id="news-phone" label="Phone number"><input id="news-phone" type="tel" required autoComplete="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} className={FIELD} placeholder="(555) 123-4567" /></Field>}
                  {/* Hidden from people; robots that fill every box give themselves away. */}
                  <div className="hidden" aria-hidden="true"><label htmlFor="news-website">Leave this empty</label><input id="news-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set({ website: e.target.value })} /></div>
                  {problem && <p className="text-sm font-medium text-red-pencil" role="alert">{problem}</p>}
                  <button type="submit" disabled={status === 'sending'} className="btn-primary inline-flex w-full items-center justify-center gap-2 !px-6 !py-3 text-base disabled:opacity-60 sm:w-auto">{status === 'sending' ? 'Subscribing…' : <>Subscribe, free <Arrow /></>}</button>
                  <p className="text-[13.5px] leading-relaxed text-slate-600">You&apos;ll get one email a week and can unsubscribe from any of them. We never sell your information. See our <Link href="/privacy" className="underline underline-offset-4">privacy policy</Link> and <Link href="/terms" className="underline underline-offset-4">terms</Link>, or write to info@admitsonly.com to have your details deleted.</p>
                </form>
              </>
            )}
          </div>
          <div className="rounded-[24px] border border-ink/[0.08] bg-card p-6 sm:p-7">
            <h2 className="text-lg font-semibold">What&apos;s in each issue</h2>
            <ul className="mt-5 space-y-5">
              {INSIDE.map((x) => (
                <li key={x.title} className="flex items-start gap-4">
                  <span className={`home-tile tone-${x.tone} h-10 w-10 flex-none rounded-xl`}><Ico icon={x.icon} size={20} /></span>
                  <div><p className="text-[15px] font-semibold text-primary">{x.title}</p><p className="text-[14.5px] leading-snug text-slate-600">{x.text}</p></div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
