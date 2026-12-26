import Head from 'next/head';
import Link from 'next/link';
import { useState, FormEvent } from 'react';
import { Ico, EnvelopeSimple, Clock, Lightning, CalendarCheck } from '../components/icons';
import { PageHero, Swipe, Tick, Arrow } from '../components/site/PageKit';

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '', website: '' });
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
      setForm({ name: '', email: '', phone: '', message: '', website: '' });
    } catch (err) {
      setProblem((err as Error).message || 'Your message didn’t go through. Try again, or email us at info@admitsonly.com.');
      setStatus('error');
    }
  }

  return (
    <>
      <Head>
        <title>Contact AdmitsOnly | Book a Free Call with a Mentor</title>
        <meta name="description" content="Book a free call with an AdmitsOnly mentor about writing, SAT/ACT prep, careers or college planning, for any grade from 9 to 12. We reply within one business day." />
      </Head>

      <PageHero
        pill="Get in touch"
        title={<>Let&apos;s start the <Swipe>conversation</Swipe></>}
        lead="Book your free college admissions strategy call or send us a message. We'll get back to you within one business day."
      />

      <section className="max-w-6xl mx-auto px-6 pb-20 lg:pb-28">
        <div className="grid gap-6 lg:gap-8 lg:grid-cols-[1.15fr_0.85fr] items-start">
          {/* Form */}
          <div className="rounded-[28px] border border-ink/[0.08] bg-card home-window p-6 sm:p-8">
            <h2 className="text-2xl sm:text-[1.75rem] font-semibold leading-tight">Tell us about your student&apos;s goals</h2>
            <p className="mt-2 text-slate-600 leading-relaxed">
              Fill out the form below and a member of our team will reach out to discuss how we can help.
            </p>

            {status === 'sent' ? (
              <div className="mt-6 p-6 rounded-2xl home-tint tone-mint text-center" role="status">
                <span className="home-tile tone-mint w-12 h-12 rounded-full mx-auto mb-3 border-2 border-card"><Tick className="!w-5 !h-5" /></span>
                <h3 className="text-lg font-semibold text-primary">Message sent!</h3>
                <p className="mt-2 text-slate-700">We&apos;ll get back to you within one business day.</p>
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
              <div>
                <label htmlFor="contact-message" className="block mb-2 text-sm font-semibold text-primary">How can we help?</label>
                <textarea
                  id="contact-message"
                  required
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  rows={5}
                  className="w-full rounded-xl border border-ink/15 bg-card px-4 py-3 text-[15px] transition-shadow focus:outline-none focus:border-ink/40 focus:ring-4 focus:ring-[rgb(var(--hl-butter)/0.55)] resize-none"
                  placeholder="Tell us about your student's grade level, goals, and any specific areas where you'd like support."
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
              <h2 className="mt-4 text-lg font-semibold">Schedule a free strategy call</h2>
              <p className="mt-2 text-slate-700 leading-relaxed text-sm">
                Prefer to talk? Book a complimentary 30-minute strategy call where we&apos;ll discuss your
                student&apos;s goals, assess program fit, and recommend a personalized college admissions track.
              </p>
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
