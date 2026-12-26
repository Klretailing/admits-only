import Link from 'next/link';
import { signOutAndForget } from '../lib/authHint';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import { useState, type ReactNode } from 'react';
import { TopWash } from './SideNav';
import LogoMark from './LogoMark';
import { Ico, BookOpenText, CalendarDots, ChartLineUp, ChatsCircle, CurrencyDollar, Gauge, GearSix, List, Newspaper, PenNib, ShieldCheck, SignOut, Sparkle, Student, Users, VideoCamera, X } from './icons';

const adminLinks = [
  {
    href: '/admin',
    label: 'Command Center',
    mobileLabel: 'Home',
    icon: <Ico icon={Gauge} tone="mint" className="quiet" />,
  },
  {
    href: '/admin/users',
    label: 'Users',
    mobileLabel: 'Users',
    icon: <Ico icon={Users} tone="lavender" className="quiet" />,
  },
  {
    href: '/admin/messages',
    label: 'Messages',
    mobileLabel: 'Messages',
    icon: <Ico icon={ChatsCircle} tone="sky" className="quiet" />,
  },
  {
    href: '/admin/sessions',
    label: 'Sessions',
    mobileLabel: 'Sessions',
    icon: <Ico icon={VideoCamera} tone="peach" className="quiet" />,
  },
  {
    href: '/admin/essays',
    label: 'Essay reviews',
    mobileLabel: 'Reviews',
    icon: <Ico icon={PenNib} tone="butter" className="quiet" />,
  },
  {
    href: '/admin/essay-learning',
    label: 'Essay Learning',
    mobileLabel: 'Learning',
    icon: <Ico icon={Sparkle} tone="butter" className="quiet" />,
  },
  {
    href: '/admin/essay-library',
    label: 'Essay Library',
    mobileLabel: 'Library',
    icon: <Ico icon={BookOpenText} tone="butter" className="quiet" />,
  },
  {
    href: '/admin/payments',
    label: 'Payments',
    mobileLabel: 'Pay',
    icon: <Ico icon={CurrencyDollar} tone="mint" className="quiet" />,
  },
  {
    href: '/admin/demos',
    label: 'Demos',
    mobileLabel: 'Demos',
    icon: <Ico icon={CalendarDots} tone="sky" className="quiet" />,
  },
  {
    href: '/admin/news',
    label: 'News',
    mobileLabel: 'News',
    icon: <Ico icon={Newspaper} tone="butter" className="quiet" />,
  },
  {
    href: '/admin/analytics',
    label: 'Analytics',
    mobileLabel: 'Stats',
    icon: <Ico icon={ChartLineUp} tone="sky" className="quiet" />,
  },
  {
    href: '/admin/settings',
    label: 'Settings',
    mobileLabel: 'Settings',
    icon: <Ico icon={GearSix} tone="peach" className="quiet" />,
  },
];

const mobileTabLinks = adminLinks.filter(l =>
  ['/admin', '/admin/users', '/admin/essays', '/admin/analytics', '/admin/settings'].includes(l.href)
);

const viewSwitchLinks = [
  { href: '/dashboard', label: 'Student View', color: 'text-purple-600 bg-purple-50 hover:bg-purple-100', icon: <Ico icon={Student} tone="lavender" className="quiet" />},
  { href: '/parent', label: 'Parent View', color: 'text-teal-600 bg-teal-50 hover:bg-teal-100', icon: <Ico icon={Users} tone="mint" className="quiet" />},
  { href: '/educator', label: 'Educator View', color: 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100', icon: <Ico icon={PenNib} tone="butter" className="quiet" />},
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { data: session } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentLabel = adminLinks.find((l) => l.href === router.pathname)?.label || 'Admin';

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 flex-none bg-primary sticky top-0 h-screen">
        <div className="p-5 border-b border-white/10">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl logo-tile flex items-center justify-center">
              <LogoMark size={18} />
            </div>
            <div>
              <span className="text-lg wordmark text-white">
                AdmitsOnly
              </span>
              <p className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">Admin Panel</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto" aria-label="Admin pages">
          {adminLinks.map((link) => {
            const active = router.pathname === link.href;
            return (
              <Link
                key={link.href}
                aria-current={active ? 'page' : undefined}
                href={link.href}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-white/15 text-white'
                    : 'text-white/50 hover:text-white hover:bg-white/5'
                }`}
              >
                {link.icon}
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10">
          <p className="text-[10px] font-bold text-white/30 uppercase tracking-wider px-4 mb-2">Switch View</p>
          {viewSwitchLinks.map(link => (
            <Link key={link.href} href={link.href} className="flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-medium text-white/50 hover:text-white hover:bg-white/5 transition-all">
              {link.icon}
              {link.label}
            </Link>
          ))}
          <button
            onClick={() => signOutAndForget({ callbackUrl: '/' })}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-white/50 hover:text-red-400 hover:bg-red-500/10 transition-all mt-2"
          >
            <Ico icon={SignOut} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile slide-out menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 bg-primary shadow-2xl flex flex-col animate-fade-in">
            <div className="p-5 border-b border-white/10 flex items-center justify-between">
              <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileMenuOpen(false)}>
                <div className="w-9 h-9 rounded-xl logo-tile flex items-center justify-center">
                  <LogoMark size={18} />
                </div>
                <div>
                  <span className="text-lg wordmark text-white">
                    AdmitsOnly
                  </span>
                  <p className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">Admin Panel</p>
                </div>
              </Link>
              <button onClick={() => setMobileMenuOpen(false)} className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/10">
                <Ico icon={X} />
              </button>
            </div>

            <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
              {adminLinks.map((link) => {
                const active = router.pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    aria-current={active ? 'page' : undefined}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                      active ? 'bg-white/15 text-white' : 'text-white/60 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {link.icon}
                    {link.label}
                  </Link>
                );
              })}
            </nav>

            <div className="p-4 border-t border-white/10">
              <p className="text-[10px] font-bold text-white/30 uppercase tracking-wider px-4 mb-2">Switch View</p>
              {viewSwitchLinks.map(link => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${link.color}`}
                >
                  {link.icon}
                  {link.label}
                </Link>
              ))}

              <div className="flex items-center gap-3 px-4 py-3 mt-3">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white font-bold text-sm">
                  {(session?.user?.name || 'A')[0].toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{session?.user?.name || 'Admin'}</p>
                  <p className="text-xs text-white/40">Administrator</p>
                </div>
              </div>
              <button
                onClick={() => { setMobileMenuOpen(false); signOutAndForget({ callbackUrl: '/' }); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-white/50 hover:text-red-400 hover:bg-red-500/10 transition-all mt-1"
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
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 opacity-30" />
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-primary hover:bg-slate-50 transition-all"
            >
              <Ico icon={List} size={24} />
            </button>
            <div className="lg:hidden flex items-center gap-2">
              <span className="text-base wordmark text-primary">
                AdmitsOnly
              </span>
              <span className="text-[10px] uppercase tracking-wider text-amber-600 font-bold bg-amber-50 px-1.5 py-0.5 rounded">Admin</span>
            </div>
            <div className="hidden lg:block">
              <h2 className="text-lg font-semibold text-primary">{currentLabel}</h2>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 text-xs font-semibold">
              <Ico icon={ShieldCheck} tone="butter" size={14} className="quiet" />
              Admin
            </span>
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-primary">{session?.user?.name || 'Admin'}</p>
              <p className="text-xs text-slate-400">Administrator</p>
            </div>
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-slate-700 flex items-center justify-center text-white font-bold text-sm">
              {(session?.user?.name || 'A')[0].toUpperCase()}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="relative flex-1 p-4 lg:p-8 overflow-x-hidden">
          <TopWash />
          <div className="relative">{children}</div>
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white border-t border-slate-200 safe-area-pb">
        <div className="flex items-center justify-around h-14">
          {mobileTabLinks.map((link) => {
            const active = router.pathname === link.href;
            return (
              <Link
                key={link.href}
                aria-current={active ? 'page' : undefined}
                href={link.href}
                className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-all relative ${
                  active ? 'text-amber-600' : 'text-slate-400'
                }`}
              >
                {active && <div className="absolute top-0 left-1/4 right-1/4 h-[2px] bg-gradient-to-r from-amber-500 to-orange-500 rounded-full" />}
                <span className={active ? 'text-amber-600' : 'text-slate-400'}>{link.icon}</span>
                <span className={`text-[10px] font-medium ${active ? 'font-semibold' : ''}`}>{link.mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
