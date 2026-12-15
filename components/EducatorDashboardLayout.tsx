import Link from 'next/link';
import { signOutAndForget } from '../lib/authHint';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import { useState, type ReactNode } from 'react';
import { useTheme } from '../lib/themeContext';
import LogoMark from './LogoMark';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { Ico, CalendarDots, ChartLineUp, CreditCard, GearSix, List, Moon, NotePencil, PenNib, SignOut, SquaresFour, Storefront, Sun, UsersThree, VideoCamera, Wallet, X } from './icons';

const sidebarLinks = [
  {
    href: '/educator',
    label: 'Overview',
    mobileLabel: 'Home',
    icon: <Ico icon={SquaresFour} tone="mint" className="quiet" />,
  },
  {
    href: '/educator/students',
    label: 'My Students',
    mobileLabel: 'Students',
    icon: <Ico icon={UsersThree} tone="lavender" className="quiet" />,
  },
  {
    href: '/educator/schedule',
    label: 'Schedule',
    mobileLabel: 'Schedule',
    icon: <Ico icon={CalendarDots} tone="sky" className="quiet" />,
  },
  {
    href: '/educator/lesson-pages',
    label: 'Video Sessions',
    mobileLabel: 'Video',
    icon: <Ico icon={VideoCamera} tone="peach" className="quiet" />,
  },
  {
    href: '/educator/earnings',
    label: 'Earnings',
    mobileLabel: 'Earnings',
    icon: <Ico icon={Wallet} tone="mint" className="quiet" />,
  },
  {
    href: '/educator/essay-reviews',
    label: 'Essay Reviews',
    mobileLabel: 'Essays',
    icon: <Ico icon={PenNib} tone="butter" className="quiet" />,
  },
  {
    href: '/educator/student-progress',
    label: 'Student Progress',
    mobileLabel: 'Progress',
    icon: <Ico icon={ChartLineUp} tone="sky" className="quiet" />,
  },
  {
    href: '/educator/session-notes',
    label: 'Session Notes',
    mobileLabel: 'Notes',
    icon: <Ico icon={NotePencil} tone="butter" className="quiet" />,
  },
  {
    href: '/educator/services',
    label: 'Services',
    mobileLabel: 'Services',
    icon: <Ico icon={Storefront} tone="lavender" className="quiet" />,
  },
  {
    href: '/educator/billing',
    label: 'Billing',
    mobileLabel: 'Billing',
    icon: <Ico icon={CreditCard} tone="peach" className="quiet" />,
  },
  {
    href: '/educator/settings',
    label: 'Settings',
    mobileLabel: 'Settings',
    icon: <Ico icon={GearSix} tone="peach" className="quiet" />,
  },
];

export default function EducatorDashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { data: session } = useSession();
  const isSubPage = router.pathname !== '/educator';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  useEscapeKey(mobileMenuOpen, () => setMobileMenuOpen(false));
  const { theme, toggleTheme } = useTheme();

  const currentLabel = sidebarLinks.find((l) => l.href === router.pathname)?.label || 'Dashboard';

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 bg-white border-r border-slate-100">
        <div className="p-5 border-b border-slate-100">
          <Link href="/educator" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl logo-tile flex items-center justify-center">
              <LogoMark size={18} />
            </div>
            <div>
              <span className="text-lg wordmark text-primary">
                AdmitsOnly
              </span>
              <span className="block text-[10px] font-semibold text-emerald-600 uppercase tracking-wider -mt-0.5">Educator</span>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {sidebarLinks.map((link) => {
            const active = router.pathname === link.href;
            return (
              <Link
                key={link.href}
                aria-current={active ? 'page' : undefined}
                href={link.href}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                  active
                    ? 'bg-emerald-50 text-emerald-700 shadow-sm border border-emerald-500/10'
                    : 'text-slate-500 hover:text-primary hover:bg-slate-50'
                }`}
              >
                {link.icon}
                {link.label}
                {active && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-500" />}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100">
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
              <Link href="/educator" className="flex items-center gap-2.5" onClick={() => setMobileMenuOpen(false)}>
                <div className="w-9 h-9 rounded-xl logo-tile flex items-center justify-center">
                  <LogoMark size={18} />
                </div>
                <div>
                  <span className="text-lg wordmark text-primary">
                    AdmitsOnly
                  </span>
                  <span className="block text-[10px] font-semibold text-emerald-600 uppercase tracking-wider -mt-0.5">Educator</span>
                </div>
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
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                      active ? 'bg-emerald-500/10 text-emerald-700' : 'text-slate-500 hover:text-primary hover:bg-slate-50'
                    }`}
                  >
                    {link.icon}
                    {link.label}
                  </Link>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-100">
              <div className="flex items-center gap-3 px-4 py-3 mb-2">
                <div className="w-9 h-9 rounded-full bg-emerald-500 flex items-center justify-center text-white font-bold text-sm">
                  {(session?.user?.name || 'E')[0].toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-semibold text-primary">{session?.user?.name || 'Educator'}</p>
                  <p className="text-xs text-emerald-600 font-medium">Educator</p>
                </div>
              </div>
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
      <div className="flex-1 min-w-0 flex flex-col min-h-screen pb-16 lg:pb-0">
        {/* Top bar */}
        <header className="h-14 lg:h-16 bg-white border-b border-slate-100 flex items-center justify-between px-4 lg:px-6 flex-shrink-0 relative">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-emerald-500 opacity-30" />
          <div className="flex items-center gap-3">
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
                  onClick={() => router.push('/educator')}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-slate-50 transition-all"
                  title="Back to Dashboard"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
              )}
              <h2 className="text-lg font-semibold text-primary">{currentLabel}</h2>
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
              <p className="text-sm font-semibold text-primary">{session?.user?.name || 'Educator'}</p>
              <p className="text-xs text-emerald-600 font-medium">Educator</p>
            </div>
            <div className="w-9 h-9 rounded-full bg-emerald-500 flex items-center justify-center text-white font-bold text-sm">
              {(session?.user?.name || 'E')[0].toUpperCase()}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 overflow-auto">
          {children}
        </main>
      </div>

      {/* Mobile bottom tab bar — show only 5 key items (Session Notes is in the menu) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white border-t border-slate-200 safe-area-pb">
        <div className="flex items-center justify-around h-14">
          {sidebarLinks.filter((l) => ['/educator', '/educator/students', '/educator/schedule', '/educator/lesson-pages', '/educator/essay-reviews'].includes(l.href)).map((link) => {
            const active = router.pathname === link.href;
            return (
              <Link
                key={link.href}
                aria-current={active ? 'page' : undefined}
                href={link.href}
                className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-all relative ${
                  active ? 'text-emerald-600' : 'text-slate-400'
                }`}
              >
                {active && <div className="absolute top-0 left-1/4 right-1/4 h-[2px] bg-emerald-500 rounded-full" />}
                <span className={active ? 'text-emerald-600' : 'text-slate-400'}>{link.icon}</span>
                <span className={`text-[10px] font-medium ${active ? 'font-semibold' : ''}`}>{link.mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
