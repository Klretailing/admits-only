import Link from 'next/link';
import { signOutAndForget } from '../lib/authHint';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import { useEffect, useState, type ReactNode } from 'react';
import { AdamPanel, AdamNavButton, AdamFloatingButton } from './AdamAssistant';
import { useTheme } from '../lib/themeContext';
import { tracker } from '../lib/analytics';
import LogoMark from './LogoMark';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { Ico, BookOpenText, ClipboardText, FileText, GearSix, List, MapTrifold, Moon, Newspaper, Path, PenNib, ShieldCheck, SignOut, SquaresFour, Sun, UserCircle, UsersThree, VideoCamera, X } from './icons';

/** The desktop sidebar, grouped the way the homepage describes the notebook
 *  (Plan, Write, Together) so ten links read as three short lists. Settings
 *  sits at the bottom with the other account controls. */
const NAV_GROUPS: { title: string | null; hrefs: string[] }[] = [
  { title: null, hrefs: ['/dashboard', '/dashboard/news'] },
  { title: 'Plan', hrefs: ['/dashboard/profile', '/dashboard/progress', '/dashboard/college-heatmap', '/dashboard/career-roadmap'] },
  { title: 'Write', hrefs: ['/dashboard/essays', '/dashboard/essay-library', '/dashboard/resume'] },
  { title: 'Together', hrefs: ['/dashboard/pods', '/dashboard/sessions'] },
];

/** The pages that get a slot in the mobile tab bar; the rest live under More. */
const MOBILE_TABS = ['/dashboard', '/dashboard/essays', '/dashboard/progress', '/dashboard/pods'];

const sidebarLinks = [
  {
    href: '/dashboard',
    label: 'Overview',
    mobileLabel: 'Home',
    icon: <Ico icon={SquaresFour} tone="mint" className="quiet" />,
  },
  {
    href: '/dashboard/news',
    label: 'News',
    mobileLabel: 'News',
    icon: <Ico icon={Newspaper} tone="butter" className="quiet" />,
  },
  {
    href: '/dashboard/profile',
    label: 'My Profile',
    mobileLabel: 'Profile',
    icon: <Ico icon={UserCircle} tone="sky" className="quiet" />,
  },
  {
    href: '/dashboard/essays',
    label: 'Essays',
    mobileLabel: 'Essays',
    icon: <Ico icon={PenNib} tone="butter" className="quiet" />,
  },
  {
    href: '/dashboard/progress',
    label: 'Applications',
    mobileLabel: 'Apps',
    icon: <Ico icon={ClipboardText} tone="sky" className="quiet" />,
  },
  {
    href: '/dashboard/pods',
    label: 'Study Pods',
    mobileLabel: 'Pods',
    icon: <Ico icon={UsersThree} tone="lavender" className="quiet" />,
  },
  {
    href: '/dashboard/essay-library',
    label: 'Essay Samples',
    mobileLabel: 'Samples',
    icon: <Ico icon={BookOpenText} tone="butter" className="quiet" />,
  },
  {
    href: '/dashboard/resume',
    label: 'Resume',
    mobileLabel: 'Resume',
    icon: <Ico icon={FileText} tone="butter" className="quiet" />,
  },
  {
    href: '/dashboard/career-roadmap',
    label: 'Career Roadmap',
    mobileLabel: 'Career',
    icon: <Ico icon={Path} tone="sky" className="quiet" />,
  },
  {
    href: '/dashboard/college-heatmap',
    label: 'College Map',
    mobileLabel: 'Map',
    icon: <Ico icon={MapTrifold} tone="sky" className="quiet" />,
  },
  {
    // Sessions booked with a tutor, with their Join links. The page existed
    // but nothing linked to it, so students never saw their bookings.
    href: '/dashboard/sessions',
    label: 'Tutor Sessions',
    mobileLabel: 'Sessions',
    icon: <Ico icon={VideoCamera} tone="lavender" className="quiet" />,
  },
  {
    href: '/dashboard/settings',
    label: 'Settings',
    mobileLabel: 'Settings',
    icon: <Ico icon={GearSix} tone="peach" className="quiet" />,
  },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = (session?.user as any)?.role === 'admin';
  const isSubPage = router.pathname !== '/dashboard';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  useEscapeKey(mobileMenuOpen, () => setMobileMenuOpen(false));
  const [adamOpen, setAdamOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();

  const currentLabel = sidebarLinks.find((l) => l.href === router.pathname)?.label || 'Dashboard';

  /* Unread posts across the student's pods and the community channels,
     shown on the Study Pods link from anywhere in the app. Without it, new
     activity was invisible unless you happened to open Pods. */
  const [podUnread, setPodUnread] = useState(0);
  useEffect(() => {
    if (!session?.user) return;
    let alive = true;
    const load = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      fetch('/api/pods?action=unread').then(r => (r.ok ? r.json() : null))
        .then(d => { if (alive && d) setPodUnread(Number(d.total) || 0); }).catch(() => {});
    };
    load();
    const id = setInterval(load, 90_000);
    window.addEventListener('ao:unread-changed', load);
    document.addEventListener('visibilitychange', load);
    return () => {
      alive = false; clearInterval(id);
      window.removeEventListener('ao:unread-changed', load);
      document.removeEventListener('visibilitychange', load);
    };
  }, [session?.user, router.pathname]);

  const badgeFor = (href: string) =>
    href === '/dashboard/pods' && podUnread > 0 ? (
      <span className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-accent text-white text-[11px] font-bold leading-5 text-center tabular-nums"
        aria-label={`${podUnread} unread`}>
        {podUnread > 99 ? '99+' : podUnread}
      </span>
    ) : null;

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 bg-white border-r border-slate-100">
        <div className="p-5 border-b border-slate-100">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl logo-tile flex items-center justify-center">
              <LogoMark size={18} />
            </div>
            <span className="text-lg wordmark text-primary">
              AdmitsOnly
            </span>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.title || 'home'} className={group.title ? 'pt-3' : ''}>
              {group.title && (
                <p className="px-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{group.title}</p>
              )}
              {group.hrefs.map((href) => {
                const link = sidebarLinks.find((l) => l.href === href);
                if (!link) return null;
                const active = router.pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => tracker.nav('sidebar', link.href)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                      active
                        ? 'bg-accent/8 text-accent'
                        : 'text-slate-500 hover:text-primary hover:bg-slate-50'
                    }`}
                  >
                    {link.icon}
                    {link.label}
                    {badgeFor(link.href) || (active && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-accent" />)}
                  </Link>
                );
              })}
            </div>
          ))}

          {/* Adam — pinned assistant launcher (intentionally orange) */}
          <div className="pt-2 mt-2 border-t border-slate-100">
            <AdamNavButton onClick={() => setAdamOpen((v) => !v)} active={adamOpen} />
          </div>
        </nav>

        <div className="p-4 border-t border-slate-100">
          {isAdmin && (
            <Link href="/admin" className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 transition-all mb-1">
              <Ico icon={ShieldCheck} tone="butter" className="quiet" />
              Admin Panel
            </Link>
          )}
          {(() => {
            const settings = sidebarLinks.find((l) => l.href === '/dashboard/settings');
            if (!settings) return null;
            const active = router.pathname === settings.href;
            return (
              <Link
                href={settings.href}
                onClick={() => tracker.nav('sidebar', settings.href)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${active ? 'bg-accent/8 text-accent' : 'text-slate-500 hover:text-primary hover:bg-slate-50'}`}
              >
                {settings.icon}
                {settings.label}
              </Link>
            );
          })()}
          <button
            onClick={toggleTheme}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-500 hover:text-primary hover:bg-slate-50 transition-all"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? (
              <Ico icon={Sun} tone="butter" className="quiet" />
            ) : (
              <Ico icon={Moon} tone="lavender" className="quiet" />
            )}
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
          <button
            onClick={() => signOutAndForget({ callbackUrl: '/' })}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 transition-all mt-1"
          >
            <Ico icon={SignOut} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile slide-out menu overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/30" onClick={() => setMobileMenuOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 bg-white shadow-sm flex flex-col animate-fade-in">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileMenuOpen(false)}>
                <div className="w-9 h-9 rounded-xl logo-tile flex items-center justify-center">
                  <LogoMark size={18} />
                </div>
                <span className="text-lg wordmark text-primary">
                  AdmitsOnly
                </span>
              </Link>
              <button onClick={() => setMobileMenuOpen(false)} aria-label="Close menu" className="p-2 rounded-lg text-slate-600 hover:text-primary hover:bg-slate-50">
                <Ico icon={X} />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1">
              {sidebarLinks.map((link) => {
                const active = router.pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    aria-current={active ? 'page' : undefined}
                    href={link.href}
                    onClick={() => { tracker.nav('sidebar', link.href); setMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                      active ? 'bg-accent/8 text-accent' : 'text-slate-500 hover:text-primary hover:bg-slate-50'
                    }`}
                  >
                    {link.icon}
                    {link.label}
                    {badgeFor(link.href)}
                  </Link>
                );
              })}

              {/* Adam — pinned assistant launcher (intentionally orange) */}
              <div className="pt-2 mt-2 border-t border-slate-100">
                <AdamNavButton
                  onClick={() => { setMobileMenuOpen(false); setAdamOpen(true); }}
                  active={adamOpen}
                />
              </div>
            </nav>
            <div className="p-4 border-t border-slate-100">
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 transition-all mb-2"
                >
                  <Ico icon={ShieldCheck} tone="butter" className="quiet" />
                  Admin Panel
                </Link>
              )}
              <div className="flex items-center gap-3 px-4 py-3 mb-2">
                <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-white font-bold text-sm">
                  {(session?.user?.name || 'S')[0].toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-semibold text-primary">{session?.user?.name || 'Student'}</p>
                  <p className="text-xs text-slate-400">{(session?.user as any)?.role || 'student'}</p>
                </div>
              </div>
              <button
                onClick={() => { toggleTheme(); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-500 hover:text-primary hover:bg-slate-50 transition-all mb-1"
              >
                {theme === 'dark' ? (
                  <Ico icon={Sun} tone="butter" className="quiet" />
                ) : (
                  <Ico icon={Moon} tone="lavender" className="quiet" />
                )}
                {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              </button>
              <button
                onClick={() => { setMobileMenuOpen(false); signOutAndForget({ callbackUrl: '/' }); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 transition-all"
              >
                <Ico icon={SignOut} />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main content */}
      {/* pb-36 on mobile: clears the tab bar AND the floating Ask Adam button,
          which otherwise sat on top of the last row of content ("+ Track"). */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen pb-36 lg:pb-0">
        {/* Top bar */}
        <header className="h-14 lg:h-16 bg-white border-b border-slate-100 flex items-center justify-between px-4 lg:px-6 flex-shrink-0 relative">
          <div className="flex items-center gap-3">
            {/* Mobile hamburger */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-primary hover:bg-slate-50 transition-all"
            >
              <Ico icon={List} size={24} />
            </button>
            <div className="lg:hidden">
              <span className="text-base wordmark text-primary">
                AdmitsOnly
              </span>
            </div>
            <div className="hidden lg:flex items-center gap-3">
              {isSubPage && (
                <button
                  onClick={() => router.push('/dashboard')}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-slate-50 transition-all"
                  title="Back to Dashboard"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
              )}
              <h2 className="text-lg font-semibold text-primary">
                {currentLabel}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl text-slate-400 hover:text-primary hover:bg-slate-100 transition-all"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? (
                <Ico icon={Sun} tone="butter" className="quiet" />
              ) : (
                <Ico icon={Moon} tone="lavender" className="quiet" />
              )}
            </button>
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-primary">{session?.user?.name || 'Student'}</p>
              <p className="text-xs text-slate-400">{(session?.user as any)?.role || 'student'}</p>
            </div>
            <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-white font-bold text-sm">
              {(session?.user?.name || 'S')[0].toUpperCase()}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 lg:p-8 overflow-auto">
          {children}
        </main>
      </div>

      {/* Mobile bottom tab bar.
          Nine tabs at 43px each fell under the 44px minimum touch target and
          forced labels down to "Apps"/"Map". Tab bars work at 3–5 items, so it
          keeps the four places students return to most — Pods included,
          since the community channels are the return-visit engine — and
          "More" opens the full drawer, so nothing becomes unreachable. */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white border-t border-slate-200 safe-area-pb">
        <div className="flex items-center justify-around h-14">
          {sidebarLinks.filter((link) => MOBILE_TABS.includes(link.href)).map((link) => {
            const active = router.pathname === link.href;
            return (
              <Link
                key={link.href}
                aria-current={active ? 'page' : undefined}
                href={link.href}
                onClick={() => tracker.nav('mobile_tab', link.href)}
                className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-all relative ${
                  active ? 'text-accent' : 'text-slate-400'
                }`}
              >
                {active && <div className="absolute top-0 left-1/4 right-1/4 h-[2px] bg-accent rounded-full" />}
                <span className={`relative ${active ? 'text-accent' : 'text-slate-400'}`}>
                  {link.icon}
                  {link.href === '/dashboard/pods' && podUnread > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-accent text-white text-[10px] font-bold leading-4 text-center tabular-nums ring-2 ring-white"
                      aria-label={`${podUnread} unread`}>
                      {podUnread > 9 ? '9+' : podUnread}
                    </span>
                  )}
                </span>
                <span className={`text-[11px] font-medium ${active ? 'font-semibold' : ''}`}>{link.mobileLabel}</span>
              </Link>
            );
          })}
          {(() => {
            const moreActive = !MOBILE_TABS.includes(router.pathname);
            return (
              <button
                onClick={() => { tracker.nav('mobile_tab', 'more'); setMobileMenuOpen(true); }}
                className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-all relative ${moreActive ? 'text-accent' : 'text-slate-400'}`}
                aria-label="More pages"
              >
                {moreActive && <div className="absolute top-0 left-1/4 right-1/4 h-[2px] bg-accent rounded-full" />}
                <Ico icon={List} />
                <span className={`text-[11px] font-medium ${moreActive ? 'font-semibold' : ''}`}>More</span>
              </button>
            );
          })()}
        </div>
      </nav>

      {/* Adam — AI admissions assistant (mobile floating launcher + docked panel) */}
      {!adamOpen && <AdamFloatingButton onClick={() => setAdamOpen(true)} />}
      <AdamPanel open={adamOpen} onClose={() => setAdamOpen(false)} />
    </div>
  );
}
