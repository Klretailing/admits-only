import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import Head from 'next/head';
import Link from 'next/link';
import { TickList, Wash } from '../../components/site/PageKit';
import { Ico, UsersThree } from '../../components/icons';

interface InviteInfo { tutorName: string; studentName: string; studentEmail: string }

export default function JoinInvite() {
  const router = useRouter();
  const { token } = router.query;
  const [info, setInfo] = useState<InviteInfo | null>(null);
  // 'gone' means the link itself is no good. 'failed' means we couldn't check it.
  const [state, setState] = useState<'loading' | 'ready' | 'gone' | 'failed'>('loading');
  const [turn, setTurn] = useState(0);
  const { data: session } = useSession();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);

  // Students who already have an account accept here. "Sign in" used to drop
  // the invite, and only a brand-new sign-up could link it.
  const accept = async () => {
    setAccepting(true);
    setAcceptError(null);
    try {
      const res = await fetch(`/api/join/${encodeURIComponent(String(token))}`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'We couldn’t connect you. Try again.');
      router.push('/dashboard');
    } catch (e) {
      setAcceptError((e as Error).message);
      setAccepting(false);
    }
  };

  useEffect(() => {
    if (!token || typeof token !== 'string') return;
    let live = true;
    setState('loading');
    fetch(`/api/join/${encodeURIComponent(token)}`)
      .then(async (r) => {
        const data = await r.json().catch(() => null);
        if (!live) return;
        if (r.ok && data) { setInfo(data); setState('ready'); }
        else setState(r.status === 404 || r.status === 410 || r.status === 400 ? 'gone' : 'failed');
      })
      .catch(() => { if (live) setState('failed'); });
    return () => { live = false; };
  }, [token, turn]);

  const registerHref = () => {
    const params = new URLSearchParams({ role: 'student', invite: String(token) });
    if (info?.studentEmail) params.set('email', info.studentEmail);
    return `/auth/register?${params.toString()}`;
  };

  return (
    <>
      <Head>
        <title>You&apos;re invited | AdmitsOnly</title>
        <meta name="robots" content="noindex" />
      </Head>
      <div className="home-hero overflow-hidden flex min-h-[70vh] items-center justify-center px-6 py-16">
        <Wash />
        <div className="w-full max-w-md rounded-[28px] border border-ink/[0.08] bg-card p-7 sm:p-9">
          {state === 'loading' && <p className="py-10 text-center text-slate-600">Checking your invite…</p>}

          {(state === 'gone' || state === 'failed') && (
            <div className="text-center">
              <h1 className="text-[1.75rem] font-semibold leading-tight text-primary">{state === 'gone' ? 'This invite link has ended' : 'We couldn’t check this invite'}</h1>
              <p className="mt-3 text-slate-600">{state === 'gone' ? 'It may have been used already or replaced by a newer one. Ask your tutor to send you another.' : 'Something went wrong on our side. Your link may still be fine.'}</p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                {state === 'failed' && <button type="button" onClick={() => setTurn((t) => t + 1)} className="btn-primary">Try again</button>}
                <Link href="/auth/login" className="btn-secondary">Sign in</Link>
              </div>
            </div>
          )}

          {state === 'ready' && info && (
            <>
              <span className="home-tile tone-mint h-12 w-12 rounded-2xl"><Ico icon={UsersThree} size={26} /></span>
              <h1 className="mt-5 text-[1.75rem] font-semibold leading-tight text-primary">{info.tutorName} invited you to AdmitsOnly</h1>
              <p className="mt-3 text-slate-600">Once you connect, your tutor can:</p>
              <div className="mt-4"><TickList items={['Read your essays and leave feedback', 'See your GPA, scores, college list and deadlines', 'Book sessions with you']} /></div>
              <p className="mt-4 text-sm text-slate-500">They can&apos;t change your work, and you can disconnect at any time in Settings.</p>
              {role === 'student' ? (
                <div className="mt-6">
                  <button type="button" onClick={accept} disabled={accepting} className="btn-primary w-full disabled:opacity-60">{accepting ? 'Connecting…' : `Connect with ${info.tutorName}`}</button>
                  {acceptError && <p role="alert" className="mt-3 text-center text-sm text-red-pencil">{acceptError}</p>}
                  <p className="mt-3 text-center text-[13px] text-slate-500">Signed in as {session?.user?.email}</p>
                </div>
              ) : role ? (
                <p className="mt-6 rounded-[16px] tint-amber p-4 text-sm">This invite is for a student. You&apos;re signed in as {session?.user?.email}, which is a different kind of account. Sign out first, then open the link again.</p>
              ) : (
                <div className="mt-6 space-y-3">
                  <Link href={registerHref()} className="btn-primary w-full">Create my free account</Link>
                  <Link href={`/auth/login?next=${encodeURIComponent(`/join/${String(token)}`)}`} className="btn-secondary w-full">I already have an account</Link>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
