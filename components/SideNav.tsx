import Link from 'next/link';
import { cloneElement, type ReactElement, type ReactNode } from 'react';
import { Wash } from './site/PageKit';

/* Shared by the student and tutor menus, so they match the parent side: each
   link has an icon tile, and the page you're on is washed in that tile's colour. */
export function SideLink({ href, label, icon, active, onClick, children }: {
  href: string; label: string; icon: ReactElement; active: boolean; onClick?: () => void; children?: ReactNode;
}) {
  const tone = `tone-${icon.props.tone || 'mint'}`;
  return (
    <Link href={href} onClick={onClick} aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-3 rounded-2xl px-3 py-1.5 text-[15px] font-medium transition-colors ${active ? `home-tint ${tone} text-primary font-semibold` : 'text-slate-600 hover:text-primary hover:bg-ink/[0.04]'}`}>
      <span className={`home-tile${active ? '' : '-plain'} ${tone} w-8 h-8 rounded-[10px]`}>{cloneElement(icon, { size: 18, className: '' })}</span>
      {label}
      {children}
    </Link>
  );
}

/** The soft colour behind the top of a page. Put it first in a `relative`
    parent, with the page in a `relative` box after it. Don't `isolate` the
    parent instead: that traps the page's pop-ups underneath the top bar. */
export function TopWash() {
  return <div className="absolute inset-x-0 top-0 h-60 overflow-hidden" aria-hidden="true"><Wash /></div>;
}
