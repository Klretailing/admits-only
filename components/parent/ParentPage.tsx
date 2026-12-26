import Head from 'next/head';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import { useEffect, type ReactNode } from 'react';
import ParentLayout from '../ParentLayout';
import { Wash } from '../site/PageKit';
import { dismissNotice, useFamily, type Family } from '../../hooks/useFamily';
import type { FamilyStudent } from '../../lib/family';
import { ConnectPanel } from './Connect';
import { Card } from './ui';

type Ready = Family & { student: FamilyStudent };

/* Every parent page opens the same way: sign-in check, one heading on the
   colour wash, then loading, error, "connect first", or the page itself.
   The heading is always there, so nothing jumps while data arrives. */
export default function ParentPage({ title, heading, lead, actions, children, needsStudent = true, wide = false }: {
  title: string;
  heading: ReactNode | ((f: Family) => ReactNode);
  lead?: ReactNode | ((f: Family) => ReactNode);
  actions?: ReactNode;
  children: (f: Ready) => ReactNode;
  /** False for pages that make sense before a student is linked. */
  needsStudent?: boolean;
  wide?: boolean;
}) {
  const router = useRouter();
  const { data: session, status } = useSession();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const family = useFamily();

  useEffect(() => {
    if (status === 'unauthenticated') router.replace(`/auth/login?next=${encodeURIComponent(router.asPath)}`);
    else if (status === 'authenticated' && (role === 'student' || role === 'educator')) router.replace(role === 'student' ? '/dashboard' : '/educator');
  }, [status, role, router]);

  const show = (v: typeof heading) => (typeof v === 'function' ? v(family) : v);
  const width = wide ? 'max-w-[1240px]' : 'max-w-[1080px]';
  const waiting = status !== 'authenticated' || (needsStudent && family.state === 'loading');

  let body: ReactNode;
  if (waiting) {
    body = (
      <div className="grid grid-cols-1 gap-5" role="status" aria-label="Loading">
        <div className="h-28 rounded-[24px] bg-ink/[0.05] animate-pulse" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2"><div className="h-64 rounded-[24px] bg-ink/[0.05] animate-pulse" /><div className="h-64 rounded-[24px] bg-ink/[0.05] animate-pulse" /></div>
      </div>
    );
  } else if (needsStudent && family.state === 'error') {
    body = (
      <Card className="text-center py-12">
        <p className="font-display text-xl font-semibold">This didn’t load</p>
        <p className="mt-2 text-slate-600">It’s on our side, and nothing is lost. You’re still connected.</p>
        <button onClick={() => family.reload()} className="btn-primary mt-5">Try again</button>
      </Card>
    );
  } else if (needsStudent && !family.student) {
    body = <ConnectPanel />;
  } else {
    body = children(family as Ready);
  }

  return (
    <ParentLayout>
      <Head><title>{`${title} | AdmitsOnly`}</title></Head>
      <div className="home-hero overflow-hidden">
        <Wash />
        <div className={`${width} mx-auto px-4 sm:px-6 lg:px-8 pt-8 lg:pt-12 pb-7 lg:pb-9 flex flex-wrap items-end justify-between gap-x-8 gap-y-5`}>
          <div className="min-w-0 max-w-3xl">
            <h1 className="text-[1.9rem] sm:text-4xl lg:text-[2.7rem] font-semibold leading-[1.1] text-primary">{show(heading)}</h1>
            {lead && <div className="mt-3 text-[17px] text-slate-600 leading-relaxed max-w-2xl">{show(lead)}</div>}
          </div>
          {actions && family.student && <div className="flex flex-wrap gap-2.5">{actions}</div>}
        </div>
      </div>
      <div className={`${width} mx-auto px-4 sm:px-6 lg:px-8`}>{body}</div>
      <div role="alert" className="fixed inset-x-4 bottom-20 lg:bottom-6 z-50 flex justify-center pointer-events-none">
        {family.notice && (
          <div className="home-in pointer-events-auto flex items-center gap-4 rounded-2xl bg-ink text-paper pl-5 pr-2 py-2 text-[15px] font-medium shadow-xl">
            {family.notice}<button type="button" onClick={dismissNotice} className="rounded-xl px-3 py-2 font-semibold underline underline-offset-2">OK</button>
          </div>
        )}
      </div>
    </ParentLayout>
  );
}
