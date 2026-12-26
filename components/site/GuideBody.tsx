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
          <div key={i} className="overflow-x-auto rounded-[20px] border border-ink/[0.08] bg-card" tabIndex={0} role="region" aria-label={b.table.head.join(', ')}>
            <table className="w-full min-w-[560px] text-left text-[15px]">
              <thead><tr>{b.table.head.map((h) => <th key={h} scope="col" className="border-b border-ink/10 px-4 py-3 font-semibold text-primary">{h}</th>)}</tr></thead>
              <tbody>
                {b.table.rows.map((row) => (
                  <tr key={row[0]} className="border-b border-ink/[0.06] align-top last:border-0">
                    {row.map((cell, n) => n === 0
                      ? <th key={n} scope="row" className="px-4 py-3 font-semibold text-primary">{cell}</th>
                      : <td key={n} className="px-4 py-3">{cell}</td>)}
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
