import Seo, { breadcrumbs } from '../components/site/Seo';
import Link from 'next/link';
import { useState, FormEvent } from 'react';
import { Ico, EnvelopeSimple, Clock, Lightning, CalendarCheck } from '../components/icons';
import { PageHero, Swipe, Tick, Arrow } from '../components/site/PageKit';

const EMPTY = { name: '', email: '', phone: '', message: '', website: '', role: '', grade: '', topic: '', time: '' };

/* The same lists are checked in pages/api/contact.ts. */
const CHOICES: { key: 'role' | 'grade' | 'topic' | 'time'; label: string; options: string[] }[] = [
  { key: 'role', label: 'I am a', options: ['Parent or guardian', 'Student', 'Counselor or school', 'Someone else'] },
  { key: 'grade', label: 'Student’s grade', options: ['8th', '9th', '10th', '11th', '12th', 'Already graduated'] },
  { key: 'topic', label: 'Most useful help', options: ['The whole plan', 'College list', 'Essays', 'SAT or ACT', 'Not sure yet'] },
  { key: 'time', label: 'Best time for a call', options: ['Weekday mornings', 'Weekday afternoons', 'Weekday evenings', 'Weekends', 'Just reply by email'] },
];

export default function Contact() {
  const [form, setForm] = useState(EMPTY);
  const [problem, setProblem] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus('sending');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || '');
      setStatus('sent');
      setForm(EMPTY);
    } catch (err) {
      setProblem((err as Error).message || 'Your message didn’t go through. Try again, or email us at info@admitsonly.com.');
      setStatus('error');
    }
  }

  return (
    <>
      <Seo
        title="Book a Free College Consulting Call | AdmitsOnly"
        heading="Book a free 30-minute call"
        description="Book a free 30-minute college consulting call for a student in grades 9 to 12, or send us a question. We reply within one business day."
        jsonLd={breadcrumbs([['Home', '/'], ['Book a call', '/contact']])}
      />

      <PageHero
        pill="Get in touch"
        title={<>Book a <Swipe>free call</Swipe></>}
        lead="Thirty minutes with a person, free, about whatever is on your mind. Or just send a question. We'll reply within one business day."
      />

      <section className="max-w-6xl mx-auto px-6 pb-20 lg:pb-28">
        <div className="grid gap-6 lg:gap-8 lg:grid-cols-[1.15fr_0.85fr] items-start">
          {/* Form */}
          <div className="rounded-[28px] border border-ink/[0.08] bg-card home-window p-6 sm:p-8">
            <h2 className="text-2xl sm:text-[1.75rem] font-semibold leading-tight">Tell us a little first</h2>
            <p className="mt-2 text-slate-600 leading-relaxed">
              We&apos;ll email you to set a time. Only your name, email and message are required.
            </p>

            {status === 'sent' ? (
              <div className="mt-6 p-6 rounded-2xl home-tint tone-mint text-center" role="status">
                <span className="home-tile tone-mint w-12 h-12 rounded-full mx-auto mb-3 border-2 border-card"><Tick className="!w-5 !h-5" /></span>
                <h3 className="text-lg font-semibold text-primary">Got it, thank you</h3>
                <p className="mt-2 text-slate-700">We&apos;ll email you within one business day. While you wait, the <Link href="/college-planner" className="font-medium underline underline-offset-4">college planner</Link> is free.</p>
                <button onClick={() => setStatus('idle')} className="mt-4 text-sm font-semibold underline underline-offset-4">
                  Send another message
                </button>
              </div>
            ) : (
            <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="block mb-2 text-sm font-semibold text-primary">Full name</label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border border-ink/15 bg-card px-4 py-3 text-[15px] transition-shadow focus:outline-none focus:border-ink/40 focus:ring-4 focus:ring-[rgb(var(--hl-butter)/0.55)]"
                    placeholder="Your name"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block mb-2 text-sm font-semibold text-primary">Email address</label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-ink/15 bg-card px-4 py-3 text-[15px] transition-shadow focus:outline-none focus:border-ink/40 focus:ring-4 focus:ring-[rgb(var(--hl-butter)/0.55)]"
                    placeholder="you@example.com"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="contact-phone" className="block mb-2 text-sm font-semibold text-primary">Phone <span className="font-normal text-slate-500">(optional)</span></label>
                <input
                  id="contact-phone"
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-xl border border-ink/15 bg-card px-4 py-3 text-[15px] transition-shadow focus:outline-none focus:border-ink/40 focus:ring-4 focus:ring-[rgb(var(--hl-butter)/0.55)]"
                  placeholder="(555) 123-4567"
                />
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {CHOICES.map((c) => (
                  <div key={c.key}>
                    <label htmlFor={`contact-${c.key}`} className="block mb-2 text-sm font-semibold text-primary">{c.label} <span className="font-normal text-slate-500">(optional)</span></label>
                    <select
                      id={`contact-${c.key}`}
                      value={form[c.key]}
                      onChange={(e) => setForm({ ...form, [c.key]: e.target.value })}
                      className="w-full rounded-xl border border-ink/15 bg-card px-4 py-3 text-[15px] transition-shadow focus:outline-none focus:border-ink/40 focus:ring-4 focus:ring-[rgb(var(--hl-butter)/0.55)]"
                    >
                      <option value="">Choose one</option>
                      {c.options.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                ))}
              </div>
              {form.role === 'Student' && (
                <p className="home-tint tone-sky rounded-2xl px-4 py-3 text-[14.5px] text-primary">If you&apos;re under 18, please ask a parent or guardian to join the call with you.</p>
              )}
              <div>
                <label htmlFor="contact-message" className="block mb-2 text-sm font-semibold text-primary">How can we help?</label>
                <textarea
                  id="contact-message"
                  required
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  rows={5}
                  className="w-full rounded-xl border border-ink/15 bg-card px-4 py-3 text-[15px] transition-shadow focus:outline-none focus:border-ink/40 focus:ring-4 focus:ring-[rgb(var(--hl-butter)/0.55)] resize-none"
                  placeholder="What's going well, what's hard, and what you'd like to be different by next year."
                />
              </div>
              {/* Hidden from people; robots that fill every box give themselves away. */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="contact-website">Leave this empty</label>
                <input id="contact-website" type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
              </div>
              {status === 'error' && (
                <p className="text-sm text-red-pencil font-medium" role="alert">{problem}</p>
              )}
              <button type="submit" disabled={status === 'sending'} className="btn-primary text-base !px-6 !py-3 w-full sm:w-auto inline-flex items-center justify-center gap-2 disabled:opacity-60">
                {status === 'sending' ? 'Sending...' : <>Send message <Arrow /></>}
              </button>
            </form>
            )}
          </div>

          {/* Contact info */}
          <div className="space-y-4">
            <div className="rounded-[24px] border border-ink/[0.08] bg-card p-6 sm:p-7">
              <h2 className="text-lg font-semibold">Contact information</h2>
              <ul className="mt-5 space-y-5">
                <li className="flex gap-4 items-start">
                  <span className="home-tile tone-butter w-10 h-10 rounded-xl"><Ico icon={EnvelopeSimple} size={20} /></span>
                  <div>
                    <p className="font-semibold text-primary text-sm">Email</p>
                    <a href="mailto:info@admitsonly.com" className="text-sm underline underline-offset-4 decoration-ink/30 hover:decoration-ink">
                      info@admitsonly.com
                    </a>
                  </div>
                </li>
                <li className="flex gap-4 items-start">
                  <span className="home-tile tone-sky w-10 h-10 rounded-xl"><Ico icon={Clock} size={20} /></span>
                  <div>
                    <p className="font-semibold text-primary text-sm">Office hours</p>
                    <p className="text-slate-600 text-sm">Monday &ndash; Friday: 9:00 AM &ndash; 6:00 PM PT</p>
                    <p className="text-slate-600 text-sm">Saturday: 10:00 AM &ndash; 2:00 PM PT</p>
                  </div>
                </li>
                <li className="flex gap-4 items-start">
                  <span className="home-tile tone-mint w-10 h-10 rounded-xl"><Ico icon={Lightning} size={20} /></span>
                  <div>
                    <p className="font-semibold text-primary text-sm">Response time</p>
                    <p className="text-slate-600 text-sm">All inquiries answered within one business day.</p>
                  </div>
                </li>
              </ul>
            </div>

            <div className="rounded-[24px] home-tint tone-lavender p-6 sm:p-7">
              <span className="home-tile-plain w-10 h-10 rounded-xl"><Ico icon={CalendarCheck} tone="lavender" size={20} /></span>
              <h2 className="mt-4 text-lg font-semibold">What the call is like</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-slate-700">
                <li>You talk, we listen: grade, goals, worries.</li>
                <li>We say what we think would help, even if it isn&apos;t us.</li>
                <li>Ask anything, including the price.</li>
              </ul>
              <Link href="/services" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4 decoration-[1.5px]">
                Explore our programs first <Arrow />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
