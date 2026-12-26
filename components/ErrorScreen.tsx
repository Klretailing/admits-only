import { useSession } from 'next-auth/react';
import LogoMark from './LogoMark';

/* Shown when a page breaks. The details go to the console and never to the
   reader. Uses only the theme's own colours, so it works in dark mode. */
const HOME: Record<string, string> = { student: '/dashboard', parent: '/parent', educator: '/educator', admin: '/admin' };

export default function ErrorScreen() {
  const { data } = useSession();
  const home = HOME[(data?.user as { role?: string } | undefined)?.role || ''] || '/';
  return (
    <main className="min-h-screen flex items-center justify-center bg-surface px-6 py-16">
      <div className="w-full max-w-md text-center">
        <span className="mx-auto w-12 h-12 rounded-2xl logo-tile flex items-center justify-center"><LogoMark size={24} /></span>
        <h1 className="mt-6 text-3xl font-semibold text-primary">This page hit a snag</h1>
        <p className="mt-3 text-slate-600">Something didn&apos;t load. Reloading usually fixes it, and what you&apos;ve saved is safe.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => window.location.reload()} className="btn-primary">Reload the page</button>
          <a href={home} className="btn-secondary">{home === '/' ? 'Go to the home page' : 'Go to your home page'}</a>
        </div>
      </div>
    </main>
  );
}
