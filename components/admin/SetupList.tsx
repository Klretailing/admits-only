import type { SetupItem } from '../../pages/api/admin/setup';

const STATE = { on: { label: 'On', cls: 'tint-green' }, test: { label: 'Test mode', cls: 'tint-amber' }, off: { label: 'Off', cls: 'tint-red' } } as const;

export default function SetupList({ items }: { items: SetupItem[] }) {
  return (
    <ul className="divide-y divide-ink/[0.07]">
      {items.map((i) => (
        <li key={i.id} className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
          <div className="min-w-0"><p className="text-[15px] font-semibold text-primary">{i.label}</p><p className="mt-0.5 text-sm leading-relaxed text-slate-600">{i.text}</p></div>
          <span className={`${STATE[i.state].cls} flex-none rounded-full px-2.5 py-1 text-[12.5px] font-semibold`}>{STATE[i.state].label}</span>
        </li>
      ))}
    </ul>
  );
}
