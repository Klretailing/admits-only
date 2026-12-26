/** Questions and answers that open on tap. Plain <details>, so the answers
    are on the page for search engines and work without JavaScript. */
export default function Faqs({ items, open = 0 }: { items: { q: string; a: string }[]; open?: number }) {
  return (
    <div className="space-y-3">
      {items.map((f, i) => (
        <details key={f.q} open={i === open} className="group rounded-[20px] border border-ink/[0.08] bg-card open:border-ink/[0.14]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[16px] font-semibold text-primary [&::-webkit-details-marker]:hidden">
            {f.q}
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-ink/[0.06] text-lg leading-none transition-transform group-open:rotate-45" aria-hidden>+</span>
          </summary>
          <p className="px-5 pb-5 text-[15.5px] leading-relaxed text-slate-700">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
