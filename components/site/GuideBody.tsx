import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { TickList } from './PageKit';
import type { Block } from '../../lib/guides';

/** **bold** and [links](/path) inside a guide's plain text. */
export function rich(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).map((part, i) => {
    if (part.startsWith('**')) return <strong key={i} className="font-semibold text-primary">{part.slice(2, -2)}</strong>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) return <Link key={i} href={link[2]} className="font-medium text-primary underline underline-offset-4 decoration-[1.5px]">{link[1]}</Link>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

export default function GuideBody({ blocks }: { blocks: Block[] }) {
  return (
    <div className="mt-4 space-y-5 text-[17px] leading-relaxed text-slate-700">
      {blocks.map((b, i) => {
        if (typeof b === 'string') return <p key={i}>{rich(b)}</p>;
        if ('list' in b) return <TickList key={i} items={b.list.map((t) => rich(t))} className="!space-y-2.5 [&_li]:text-[16.5px]" />;
        if ('avoid' in b) return (
          <ul key={i} className="space-y-2.5">
            {b.avoid.map((t) => (
              <li key={t} className="flex items-start gap-3 text-[16.5px]">
                <svg className="mt-1.5 h-4 w-4 flex-none text-red-pencil" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
                <span>{rich(t)}</span>
              </li>
            ))}
          </ul>
        );
        if ('note' in b) return <p key={i} className="home-tint tone-butter rounded-[20px] px-5 py-4 text-[16px] text-primary">{rich(b.note)}</p>;
        if ('steps' in b) return (
          <ol key={i} className="space-y-3">
            {b.steps.map(([title, text], n) => (
              <li key={title} className="flex gap-4 rounded-[20px] border border-ink/[0.08] bg-card p-5">
                <span className="home-tile tone-sky h-9 w-9 flex-none rounded-xl font-display text-[15px] font-bold" aria-hidden>{n + 1}</span>
                <span className="min-w-0">
                  <span className="block font-semibold text-primary">{title}</span>
                  <span className="mt-0.5 block text-[15.5px]">{rich(text)}</span>
                </span>
              </li>
            ))}
          </ol>
        );
        return (
          <div key={i} className="sm:overflow-hidden sm:rounded-[20px] sm:border sm:border-ink/[0.08] sm:bg-card">
            {/* On a phone each row becomes its own card, so nothing is cut off. */}
            <table className="block w-full text-left text-[15px] sm:table">
              <thead className="sr-only sm:not-sr-only sm:table-header-group">
                <tr>{b.table.head.map((h) => <th key={h} scope="col" className="border-b border-ink/10 px-4 py-3 font-semibold text-primary">{h}</th>)}</tr>
              </thead>
              <tbody className="block space-y-3 sm:table-row-group">
                {b.table.rows.map((row) => (
                  <tr key={row[0]} className="block rounded-[20px] border border-ink/[0.08] bg-card p-4 align-top sm:table-row sm:rounded-none sm:border-0 sm:border-b sm:border-ink/[0.06] sm:p-0 sm:last:border-0">
                    {row.map((cell, n) => n === 0
                      ? <th key={n} scope="row" className="block pb-1 text-[16.5px] font-semibold text-primary sm:table-cell sm:px-4 sm:py-3 sm:text-[15px]">{cell}</th>
                      : <td key={n} className="flex gap-3 py-1 sm:table-cell sm:px-4 sm:py-3"><span className="w-28 flex-none text-slate-500 sm:hidden" aria-hidden>{b.table.head[n]}</span><span className="min-w-0">{cell}</span></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
