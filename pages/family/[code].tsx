import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { Swipe, Wash } from '../../components/site/PageKit';
import { NEVER_SEES, SEES } from '../../components/parent/Connect';
import { signOutAndForget } from '../../lib/authHint';

/* Where a parent's link lands. The student reads what will be shared, then
   decides. Nothing is shared by opening the page. */
export default function FamilyInvite() {
  const router = useRouter();
  const code = typeof router.query.code === 'string' ? router.query.code : '';
  const { data: session, status } = useSession();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const [info, setInfo] = useState<{ parentName: string; connected: boolean } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!code || status === 'loading') return;
    let live = true;
    fetch(`/api/family/${encodeURIComponent(code)}`).then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error); return d; })
      .then((d) => { if (live) { setInfo(d); setError(''); } }).catch((e) => { if (live) setError((e as Error).message || 'This link didn’t load. Please try again.'); });
    return () => { live = false; };
  }, [code, status]);

  const accept = async () => {
    setBusy(true); setError('');
    try {
      const r = await fetch(`/api/family/${encodeURIComponent(code)}`, { method: 'POST' });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'That didn’t work. Please try again.');
      setDone(true);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const next = encodeURIComponent(`/family/${code}`);
  const linked = done || info?.connected;

  return (
    <div className="home-hero overflow-hidden min-h-[80vh] flex items-center py-14">
      <Head><title>Connect with your parent | AdmitsOnly</title><meta name="robots" content="noindex" /></Head>
      <Wash />
      <div className="w-full max-w-xl mx-auto px-5">
        {!info && !error && <div className="h-80 rounded-[28px] bg-card/70 animate-pulse" role="status" aria-label="Loading" />}
        {!info && error && (
          <div className="rounded-[28px] border border-ink/[0.08] bg-card p-8 text-center home-window">
            <h1 className="text-2xl font-semibold">That link didn’t work</h1><p className="mt-2 text-slate-600">{error}</p>
            <Link href="/" className="btn-secondary mt-5 inline-block">Go to the homepage</Link>
          </div>
        )}
        {info && (
          <div className="rounded-[28px] border border-ink/[0.08] bg-card p-6 sm:p-9 home-window">
            {linked ? (
              <div className="text-center py-4">
                <h1 className="text-3xl font-semibold leading-tight">You’re <Swipe>connected</Swipe></h1>
                <p className="mt-3 text-[16px] text-slate-600 leading-relaxed">{info.parentName} can see your deadlines and progress. You can end it any time in Settings.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3"><Link href="/dashboard" className="btn-primary">Go to my dashboard</Link><Link href="/dashboard/settings#people" className="btn-secondary">Settings</Link></div>
              </div>
            ) : (
              <>
                <h1 className="text-[1.75rem] sm:text-3xl font-semibold leading-tight">{info.parentName} would like to <Swipe>follow</Swipe> along</h1>
                <p className="mt-3 text-[16px] text-slate-600 leading-relaxed">So they can check a deadline without asking you at dinner. Here’s exactly what they would see.</p>
                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 text-[15px] leading-snug">
                  <div className="home-tint tone-mint rounded-[20px] p-5"><h2 className="font-sans text-[15px] font-semibold">They’d see</h2><ul className="mt-2.5 space-y-2 text-slate-700">{SEES.map((s) => <li key={s} className="flex gap-2.5"><span aria-hidden className="text-green-pencil font-bold">✓</span>{s}</li>)}</ul></div>
                  <div className="rounded-[20px] bg-ink/[0.04] p-5"><h2 className="font-sans text-[15px] font-semibold">They’d never see</h2><ul className="mt-2.5 space-y-2 text-slate-700">{NEVER_SEES.map((s) => <li key={s} className="flex gap-2.5"><span aria-hidden className="text-slate-400">–</span>{s}</li>)}</ul></div>
                </div>
                {error && <p role="alert" className="mt-5 text-[15px] font-medium text-red-pencil">{error}</p>}
                <div className="mt-7">
                  {status === 'authenticated' && role === 'student' && (
                    <>
                      <div className="flex flex-wrap gap-3"><button type="button" disabled={busy} onClick={accept} className="btn-primary px-6 disabled:opacity-60">{busy ? 'Connecting…' : 'Connect us'}</button><Link href="/dashboard" className="btn-secondary px-6">Not now</Link></div>
                      <p className="mt-3 text-sm text-slate-600">Signed in as {session?.user?.email}. Only connect with someone you know.</p>
                    </>
                  )}
                  {status === 'authenticated' && role !== 'student' && <p className="text-[15px] text-slate-700">You’re signed in as {session?.user?.email}, which isn’t a student account. Send this link to your student, or <button type="button" onClick={() => signOutAndForget({ callbackUrl: `/family/${code}` })} className="font-semibold text-primary underline underline-offset-2">sign out</button> to open it as them.</p>}
                  {status === 'unauthenticated' && (
                    <>
                      <div className="flex flex-wrap gap-3"><Link href={`/auth/register?role=student&next=${next}`} className="btn-primary px-6">Create a free account</Link><Link href={`/auth/login?next=${next}`} className="btn-secondary px-6">I have an account</Link></div>
                      <p className="mt-3 text-sm text-slate-600">You’ll come back here to say yes. AdmitsOnly is a free notebook for your college list, deadlines and essays.</p>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
