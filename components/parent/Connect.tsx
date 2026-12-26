import { useEffect, useState } from 'react';
import { ToneChip } from '../site/PageKit';
import { useFamily } from '../../hooks/useFamily';
import { Card, CardHead, field } from './ui';

/* Two ways to link up: type the student's code, or send them a link and let
   them agree from their own account. */

export function CodeForm({ onDone }: { onDone?: (name: string) => void }) {
  const { reload } = useFamily();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const clean = code.replace(/[^A-Z0-9]/g, '');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clean.length < 8 || busy) return;
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/connection-code', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: clean }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'That didn’t work. Please try again.');
      setCode('');
      await reload();
      onDone?.(data.studentName || 'your student');
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  };

  return (
    <form onSubmit={submit}>
      <label htmlFor="student-code" className="block text-sm font-semibold text-primary">Your student’s code</label>
      <div className="mt-2 flex flex-wrap gap-2.5">
        <input id="student-code" value={code} maxLength={9} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="K7M2-9FPD"
          aria-invalid={!!error} aria-describedby="student-code-help"
          onChange={(e) => {
            const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
            setCode(v.length > 4 ? `${v.slice(0, 4)}-${v.slice(4)}` : v); setError('');
          }}
          className={`${field} flex-1 !min-w-[11rem] font-mono text-lg tracking-[0.16em]`} />
        <button type="submit" disabled={clean.length < 8 || busy} className="btn-primary px-5 disabled:opacity-50">{busy ? 'Connecting…' : 'Connect'}</button>
      </div>
      <p id="student-code-help" className={`mt-2 text-[13.5px] ${error ? 'text-red-pencil font-medium' : 'text-slate-600'}`} role={error ? 'alert' : undefined}>
        {error || 'It’s on their Settings page, under Your Connection Code. Eight characters.'}
      </p>
    </form>
  );
}

export function InviteLink() {
  const [link, setLink] = useState('');
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let live = true;
    fetch('/api/connection-code').then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { if (live) setLink(`${window.location.origin}/family/${d.code}`); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);
  const message = `I set up a parent account on AdmitsOnly so I can see your deadlines without asking you every day. Tap this to connect us. It shows you exactly what I can and can’t see: ${link}`;
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2200); }
    catch { (document.getElementById('invite-link') as HTMLInputElement | null)?.select(); }
  };
  if (failed) return <p className="text-sm text-slate-600">The link didn’t load. Refresh the page to try again.</p>;
  return (
    <div>
      <label htmlFor="invite-link" className="block text-sm font-semibold text-primary">Your link</label>
      <div className="mt-2 flex flex-wrap gap-2.5">
        <input id="invite-link" readOnly value={link || 'Loading…'} onFocus={(e) => e.target.select()} className={`${field} flex-1 !min-w-[11rem] text-sm`} />
        <button type="button" onClick={copy} disabled={!link} className="btn-secondary px-5 disabled:opacity-50">{copied ? 'Copied' : 'Copy'}</button>
        {canShare && <button type="button" disabled={!link} onClick={() => navigator.share({ text: message }).catch(() => {})} className="btn-secondary px-5 disabled:opacity-50">Share</button>}
      </div>
      <p className="mt-2 text-[13.5px] text-slate-600">
        Or send it by <a className="font-semibold text-primary underline underline-offset-2" href={link ? `sms:?&body=${encodeURIComponent(message)}` : undefined}>text</a> or <a className="font-semibold text-primary underline underline-offset-2" href={link ? `mailto:?subject=${encodeURIComponent('Connect with me on AdmitsOnly')}&body=${encodeURIComponent(message)}` : undefined}>email</a>. Works even if they don’t have an account yet.
      </p>
    </div>
  );
}

export const SEES = ['College list and deadlines', 'Checklist steps, done and not done', 'Where each application stands, and decisions', 'Essay titles, and whether each is finished'];
export const NEVER_SEES = ['What any essay says', 'Essay scores or tutor feedback', 'Private notes about a school', 'Messages in study pods'];

export function SeesLists() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="home-tint tone-mint rounded-[20px] p-5">
        <h3 className="font-semibold text-[15px]">You see</h3>
        <ul className="mt-2.5 space-y-2 text-[15px] text-slate-700 leading-snug">{SEES.map((s) => <li key={s} className="flex gap-2.5"><span aria-hidden className="text-green-pencil font-bold">✓</span>{s}</li>)}</ul>
      </div>
      <div className="rounded-[20px] bg-ink/[0.04] p-5">
        <h3 className="font-semibold text-[15px]">You don’t see</h3>
        <ul className="mt-2.5 space-y-2 text-[15px] text-slate-700 leading-snug">{NEVER_SEES.map((s) => <li key={s} className="flex gap-2.5"><span aria-hidden className="text-slate-400">–</span>{s}</li>)}</ul>
      </div>
    </div>
  );
}

/** What a parent sees before a student is linked. */
export function ConnectPanel() {
  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <ToneChip tone="butter">Easiest</ToneChip>
          <div className="mt-3"><CardHead title="Send your student a link" text="They open it, see exactly what you’ll be able to see, and tap Connect." /></div>
          <div className="mt-5"><InviteLink /></div>
        </Card>
        <Card>
          <ToneChip tone="sky">Have their code?</ToneChip>
          <div className="mt-3"><CardHead title="Type it in" text="If they already use AdmitsOnly, their code links you right away." /></div>
          <div className="mt-5"><CodeForm /></div>
        </Card>
      </div>
      <Card>
        <CardHead title="What connecting shares" text="Students share more when they know where the line is. This is the line, and they see the same list." />
        <div className="mt-5"><SeesLists /></div>
      </Card>
    </div>
  );
}
