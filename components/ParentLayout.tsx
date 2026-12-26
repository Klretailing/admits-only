import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import { useEffect, useState, type ReactNode } from 'react';
import { signOutAndForget } from '../lib/authHint';
import { useTheme } from '../lib/themeContext';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { useFamily } from '../hooks/useFamily';
import { firstNameOf } from '../lib/family';
import { tracker } from '../lib/analytics';
import LogoMark from './LogoMark';
import { Ico, BookOpenText, CalendarDots, ChatCircleDots, GearSix, List, ListChecks, Moon, Newspaper, Path, Scales, SignOut, SquaresFour, Sun, Wallet, X, type Tone } from './icons';

const LINKS: { href: string; label: string; icon: typeof List; tone: Tone }[] = [
  { href: '/parent', label: 'Home', icon: SquaresFour, tone: 'mint' },
  { href: '/parent/progress', label: 'Applications', icon: Path, tone: 'sky' },
  { href: '/parent/calendar', label: 'Calendar', icon: CalendarDots, tone: 'peach' },
  { href: '/parent/action-items', label: 'To-do', icon: ListChecks, tone: 'butter' },
  { href: '/parent/financial', label: 'Costs', icon: Wallet, tone: 'mint' },
  { href: '/parent/compare', label: 'Compare', icon: Scales, tone: 'lavender' },
  { href: '/parent/library', label: 'Essay library', icon: BookOpenText, tone: 'butter' },
  { href: '/parent/news', label: 'News', icon: Newspaper, tone: 'blush' },
  { href: '/parent/settings', label: 'Settings', icon: GearSix, tone: 'sky' },
];
/* Four tabs a thumb can hit, and More for the rest. Seven at once left each
   one too narrow to tap or read. */
const TABS = ['/parent', '/parent/progress', '/parent/calendar', '/parent/action-items'];

function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link href="/parent" onClick={onClick} className="flex items-center gap-2.5">
      <span className="w-9 h-9 rounded-xl logo-tile flex items-center justify-center"><LogoMark size={18} /></span>
      <span className="leading-tight">
        <span className="block text-lg wordmark text-primary">AdmitsOnly</span>
        <span className="block text-[12px] font-medium text-slate-500">For parents</span>
      </span>
    </Link>
  );
}

/** Which child we're looking at. Hidden when there's only one. */
function StudentSwitch() {
  const { students, student, pick } = useFamily();
  if (students.length < 2 || !student) return null;
  return (
    <div className="flex rounded-full border border-ink/12 bg-card p-1 max-w-[52vw] overflow-x-auto home-tabs" role="group" aria-label="Which student">
      {students.map((s) => (
        <button key={s.id} type="button" aria-pressed={s.id === student.id} onClick={() => pick(s.id)}
          className={`rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap transition-colors ${s.id === student.id ? 'bg-ink text-paper' : 'text-slate-600 hover:text-primary'}`}>
          {firstNameOf(s.name, 'Student')}
        </button>
      ))}
    </div>
  );
}

export default function ParentLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { data: session } = useSession();
  const { theme, toggleTheme } = useTheme();
  const { todos } = useFamily();
  const [menu, setMenu] = useState(false);
  useEscapeKey(menu, () => setMenu(false));
  // Close the drawer on any navigation, including the browser's back button.
  useEffect(() => { setMenu(false); }, [router.pathname]);

  const name = session?.user?.name || 'Parent';
  const current = LINKS.find((l) => l.href === router.pathname);
  const open = todos.filter((t) => !t.done).length;

  const nav = (onClick?: () => void) => LINKS.map((l) => {
    const active = router.pathname === l.href;
    return (
      <Link key={l.href} href={l.href} aria-current={active ? 'page' : undefined}
        onClick={() => { tracker.nav('sidebar', l.href); onClick?.(); }}
        className={`flex items-center gap-3 rounded-2xl px-3 py-2 text-[15px] font-medium transition-colors ${active ? `home-tint tone-${l.tone} text-primary font-semibold` : 'text-slate-600 hover:text-primary hover:bg-ink/[0.04]'}`}>
        <span className={`home-tile${active ? '' : '-plain'} tone-${l.tone} w-8 h-8 rounded-[10px]`}><Ico icon={l.icon} size={18} /></span>
        {l.label}
        {l.href === '/parent/action-items' && open > 0 && <span className="ml-auto rounded-full bg-ink/[0.07] px-2 text-[12.5px] font-semibold tabular-nums leading-6">{open}<span className="sr-only"> open</span></span>}
      </Link>
    );
  });

  const foot = (onClick?: () => void) => (
    <div className="p-4 border-t border-ink/[0.07] space-y-0.5">
      <Link href="/consulting" onClick={onClick} className="flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-primary hover:bg-ink/[0.04]">
        <Ico icon={ChatCircleDots} tone="peach" /> Talk to a counselor
      </Link>
      <button onClick={toggleTheme} className="w-full flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-primary hover:bg-ink/[0.04]">
        <Ico icon={theme === 'dark' ? Sun : Moon} tone={theme === 'dark' ? 'butter' : 'lavender'} /> {theme === 'dark' ? 'Light mode' : 'Dark mode'}
      </button>
      <button onClick={() => signOutAndForget({ callbackUrl: '/' })} className="w-full flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-primary hover:bg-ink/[0.04]">
        <Ico icon={SignOut} /> Sign out
      </button>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface">
      <aside className="hidden lg:flex flex-col w-64 flex-none bg-card border-r border-ink/[0.07] sticky top-0 h-screen">
        <div className="p-5"><Brand /></div>
        <nav className="flex-1 overflow-y-auto px-4 py-1 space-y-1" aria-label="Parent pages">{nav()}</nav>
        {foot()}
      </aside>

      {menu && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/30" onClick={() => setMenu(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 max-w-[85vw] bg-card flex flex-col animate-fade-in">
            <div className="p-5 flex items-center justify-between">
              <Brand onClick={() => setMenu(false)} />
              <button onClick={() => setMenu(false)} aria-label="Close menu" autoFocus className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-slate-600 hover:bg-ink/[0.05]"><Ico icon={X} /></button>
            </div>
            <nav className="flex-1 overflow-y-auto px-4 space-y-1" aria-label="Parent pages">{nav(() => setMenu(false))}</nav>
            {foot(() => setMenu(false))}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-card/90 backdrop-blur border-b border-ink/[0.07] flex items-center justify-between gap-3 px-4 lg:px-8">
          <div className="flex items-center gap-2 min-w-0">
            <button onClick={() => setMenu(true)} aria-label="Open menu" className="lg:hidden w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-slate-700 hover:bg-ink/[0.05]"><Ico icon={List} size={24} /></button>
            <p className="font-display text-[17px] font-semibold text-primary truncate">{current?.label || 'Family'}</p>
          </div>
          <div className="flex items-center gap-3">
            <StudentSwitch />
            <Link href="/parent/settings" aria-label={`Settings for ${name}`} className="home-tile tone-lavender w-9 h-9 rounded-full font-display font-bold text-[15px]">{name.trim()[0]?.toUpperCase() || 'P'}</Link>
          </div>
        </header>
        <main className="flex-1 min-w-0 pb-24 lg:pb-12">{children}</main>
      </div>

      <nav className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-card/95 backdrop-blur border-t border-ink/[0.08] safe-area-pb" aria-label="Quick pages">
        <div className="flex h-14">
          {LINKS.filter((l) => TABS.includes(l.href)).map((l) => {
            const active = router.pathname === l.href;
            return (
              <Link key={l.href} href={l.href} aria-current={active ? 'page' : undefined} onClick={() => tracker.nav('mobile_tab', l.href)}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[11.5px] ${active ? 'text-primary font-semibold' : 'text-slate-500 font-medium'}`}>
                <span className={`relative px-3.5 py-0.5 rounded-full ${active ? `home-tint tone-${l.tone}` : ''}`}>
                  <Ico icon={l.icon} size={21} />
                  {l.href === '/parent/action-items' && open > 0 && <span className="absolute -top-1 right-0 min-w-[17px] h-[17px] rounded-full bg-ink text-paper text-[10.5px] font-bold leading-[17px] text-center px-1 tabular-nums" aria-hidden>{open > 9 ? '9+' : open}</span>}
                </span>
                {l.label === 'Applications' ? 'Apps' : l.label}
              </Link>
            );
          })}
          <button onClick={() => setMenu(true)} aria-label="More pages" className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[11.5px] ${TABS.includes(router.pathname) ? 'text-slate-500 font-medium' : 'text-primary font-semibold'}`}>
            <span className={`px-3.5 py-0.5 rounded-full ${TABS.includes(router.pathname) ? '' : 'bg-ink/[0.07]'}`}><Ico icon={List} size={21} /></span>More
          </button>
        </div>
      </nav>
    </div>
  );
}
