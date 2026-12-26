import { useState } from 'react';
import { useSession } from 'next-auth/react';
import ParentPage from '../../components/parent/ParentPage';
import { CodeForm, InviteLink, SeesLists } from '../../components/parent/Connect';
import { Card, CardHead } from '../../components/parent/ui';
import { Swipe } from '../../components/site/PageKit';
import ChangePasswordForm from '../../components/ChangePasswordForm';
import EmailPreferences from '../../components/EmailPreferences';
import { useFamily } from '../../hooks/useFamily';

function Students() {
  const { state, students, reload } = useFamily();
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const showAdd = adding || (state === 'ready' && students.length === 0);

  const remove = async (id: string, name: string) => {
    setBusy(true); setNote(null);
    try {
      const res = await fetch('/api/connection-code', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ connectionId: id }) });
      if (!res.ok) throw new Error();
      await reload();
      setNote({ ok: true, text: `You’re no longer connected to ${name}.` });
    } catch { setNote({ ok: false, text: 'That didn’t work. Please try again.' }); }
    setBusy(false); setAsking(null);
  };

  return (
    <Card aria-labelledby="students">
      <CardHead id="students" title="Your students" action={!showAdd && state === 'ready' ? <button type="button" onClick={() => setAdding(true)} className="btn-secondary !px-4 !py-2 text-sm">Add a student</button> : undefined} />
      {state === 'loading' && <div className="mt-4 h-16 rounded-2xl bg-ink/[0.05] animate-pulse" role="status" aria-label="Loading" />}
      {state === 'error' && <p className="mt-3 text-[15px] text-slate-600">This didn’t load. <button type="button" onClick={() => reload()} className="font-semibold text-primary underline underline-offset-2">Try again</button></p>}
      {note && <p role="status" className={`mt-3 text-[15px] font-medium ${note.ok ? 'text-green-pencil' : 'text-red-pencil'}`}>{note.text}</p>}
      {students.length > 0 && (
        <ul className="mt-2 divide-y divide-ink/[0.07]">
          {students.map((s) => (
            <li key={s.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="home-tile tone-mint w-10 h-10 rounded-full font-display font-bold" aria-hidden>{s.name[0]?.toUpperCase()}</span>
                <div className="min-w-0"><p className="font-semibold text-primary truncate">{s.name}</p><p className="text-sm text-slate-600">Connected {new Date(s.connectedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p></div>
              </div>
              {asking === s.connectionId ? (
                <div className="flex items-center gap-2 text-sm"><span className="text-slate-600">Stop following {s.name}?</span>
                  <button type="button" disabled={busy} onClick={() => remove(s.connectionId, s.name)} className="btn-primary !px-4 !py-2 text-sm">Disconnect</button>
                  <button type="button" onClick={() => setAsking(null)} className="btn-secondary !px-4 !py-2 text-sm">Keep</button></div>
              ) : <button type="button" onClick={() => setAsking(s.connectionId)} className="text-sm font-semibold text-slate-600 hover:text-red-pencil px-2 py-2">Disconnect</button>}
            </li>
          ))}
        </ul>
      )}
      {showAdd && (
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2 rounded-[20px] bg-ink/[0.035] p-4 sm:p-5">
          <InviteLink />
          <CodeForm onDone={(name) => { setAdding(false); setNote({ ok: true, text: `Connected to ${name}.` }); }} />
        </div>
      )}
    </Card>
  );
}

export default function ParentSettings() {
  const { data: session } = useSession();
  return (
    <ParentPage title="Settings" needsStudent={false} heading={<>Settings</>} lead="Who you follow, what you see, and what we send you.">
      {() => (
        <div className="grid grid-cols-1 gap-5">
          <Students />
          <Card aria-labelledby="sees"><CardHead id="sees" title="What you can see" text="Students see this same list before they connect, and they can disconnect any time." /><div className="mt-5"><SeesLists /></div></Card>
          <EmailPreferences audience="parent" />
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 items-start">
            <Card aria-labelledby="account">
              <CardHead id="account" title="Account" />
              <dl className="mt-4 space-y-3 text-[15px]">
                <div><dt className="text-sm text-slate-600">Name</dt><dd className="font-medium text-primary">{session?.user?.name || '—'}</dd></div>
                <div><dt className="text-sm text-slate-600">Email</dt><dd className="font-medium text-primary break-all">{session?.user?.email || '—'}</dd></div>
              </dl>
              <p className="mt-4 text-sm text-slate-600 leading-relaxed">To change either, or to delete the account and everything in it, <a href="/contact" className="font-semibold text-primary underline underline-offset-2">write to us</a>.</p>
            </Card>
            <Card aria-labelledby="password"><CardHead id="password" title="Password" /><div className="mt-4"><ChangePasswordForm /></div></Card>
          </div>
        </div>
      )}
    </ParentPage>
  );
}
