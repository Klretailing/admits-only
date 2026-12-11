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

/** The desktop sidebar, grouped the way the homepage describes the notebook
 *  (Plan, Write, Together) so ten links read as three short lists. Settings
 *  sits at the bottom with the other account controls. */
const NAV_GROUPS: { title: string | null; hrefs: string[] }[] = [
  { title: null, hrefs: ['/dashboard'] },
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
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
      </svg>
    ),
  },
  {
    href: '/dashboard/profile',
    label: 'My Profile',
    mobileLabel: 'Profile',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    ),
  },
  {
    href: '/dashboard/essays',
    label: 'Essays',
    mobileLabel: 'Essays',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
  },
  {
    href: '/dashboard/progress',
    label: 'Applications',
    mobileLabel: 'Apps',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
      </svg>
    ),
  },
  {
    href: '/dashboard/pods',
    label: 'Study Pods',
    mobileLabel: 'Pods',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    ),
  },
  {
    href: '/dashboard/essay-library',
    label: 'Essay Samples',
    mobileLabel: 'Samples',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
      </svg>
    ),
  },
  {
    href: '/dashboard/resume',
    label: 'Resume',
    mobileLabel: 'Resume',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M7 3h7l5 5v12a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1zM14 3v5h5M9.5 12.5h5M9.5 16h5M10.5 8.5a1.5 1.5 0 103 0 1.5 1.5 0 00-3 0" />
      </svg>
    ),
  },
  {
    href: '/dashboard/career-roadmap',
    label: 'Career Roadmap',
    mobileLabel: 'Career',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.447 2.724A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
      </svg>
    ),
  },
  {
    href: '/dashboard/college-heatmap',
    label: 'College Map',
    mobileLabel: 'Map',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    // Sessions booked with a tutor, with their Join links. The page existed
    // but nothing linked to it, so students never saw their bookings.
    href: '/dashboard/sessions',
    label: 'Tutor Sessions',
    mobileLabel: 'Sessions',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
      </svg>
    ),
  },
  {
    href: '/dashboard/settings',
    label: 'Settings',
    mobileLabel: 'Settings',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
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
            <span className="text-lg font-bold font-display tracking-tight text-primary">
              Admits<span className="gradient-text">Only</span>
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
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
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
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            )}
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
          <button
            onClick={() => signOutAndForget({ callbackUrl: '/' })}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 transition-all mt-1"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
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
                <span className="text-lg font-bold font-display tracking-tight text-primary">
                  Admits<span className="gradient-text">Only</span>
                </span>
              </Link>
              <button onClick={() => setMobileMenuOpen(false)} aria-label="Close menu" className="p-2 rounded-lg text-slate-600 hover:text-primary hover:bg-slate-50">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1">
              {sidebarLinks.map((link) => {
                const active = router.pathname === link.href;
                return (
                  <Link
                    key={link.href}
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
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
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
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                )}
                {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              </button>
              <button
                onClick={() => { setMobileMenuOpen(false); signOutAndForget({ callbackUrl: '/' }); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 transition-all"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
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
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div className="lg:hidden">
              <span className="text-base font-bold font-display text-primary">
                Admits<span className="gradient-text">Only</span>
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
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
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
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 6h16M4 12h16M4 18h16" /></svg>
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
