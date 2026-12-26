import Link from 'next/link';
import { useMemo } from 'react';
import { colleges } from '../../lib/colleges';

/* Where a student's numbers fall against the colleges in our list. It counts
   real published ranges. (It replaced a chart of made-up "other students".) */

function Row({ label, value, parts }: { label: string; value: string; parts: { n: number; text: string; cls: string }[] }) {
  const total = parts.reduce((s, p) => s + p.n, 0) || 1;
  return (
    <div>
      <p className="flex items-baseline justify-between gap-3 text-[15px] font-semibold text-primary">{label}<span className="font-display text-xl">{value}</span></p>
      <div className="mt-2 flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={parts.map((p) => `${p.n} ${p.text}`).join(', ')}>
        {parts.filter((p) => p.n > 0).map((p) => <span key={p.text} className={p.cls} style={{ width: `${(p.n / total) * 100}%` }} />)}
      </div>
      <ul className="mt-2.5 space-y-1 text-sm text-slate-600">
        {parts.map((p) => (
          <li key={p.text} className="flex items-center gap-2"><span aria-hidden="true" className={`h-2.5 w-2.5 flex-none rounded-[3px] ${p.cls}`} /><span><strong className="text-primary">{p.n}</strong> {p.text}</span></li>
        ))}
      </ul>
    </div>
  );
}

export default function Standing({ gpa, sat, fromAct }: { gpa: number; sat: number; fromAct: boolean }) {
  const s = useMemo(() => ({
    above: colleges.filter((c) => sat > c.satRange[1]).length,
    inside: colleges.filter((c) => sat >= c.satRange[0] && sat <= c.satRange[1]).length,
    below: colleges.filter((c) => sat < c.satRange[0]).length,
    gpaUp: colleges.filter((c) => gpa >= c.avgGPA).length,
    gpaDown: colleges.filter((c) => gpa < c.avgGPA).length,
  }), [gpa, sat]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6">
      <h3 className="text-lg font-bold font-display text-primary">Where you stand</h3>
      <p className="mt-1 text-sm text-slate-500">Your numbers next to the {colleges.length} colleges in our list.</p>
      <div className="mt-5 space-y-6">
        {gpa > 0 && (
          <Row label="Unweighted GPA" value={gpa.toFixed(2)} parts={[
            { n: s.gpaUp, text: 'where you meet or beat the average admitted GPA', cls: 'fam-3' },
            { n: s.gpaDown, text: 'where the average is higher', cls: 'fam-2' },
          ]} />
        )}
        {sat > 0 && (
          <Row label={fromAct ? 'SAT, converted from your ACT' : 'SAT'} value={String(sat)} parts={[
            { n: s.above, text: 'where you’re above the middle half of students', cls: 'fam-3' },
            { n: s.inside, text: 'where you’re in the middle half', cls: 'fam-1' },
            { n: s.below, text: 'where you’re below it', cls: 'fam-2' },
          ]} />
        )}
      </div>
      <p className="mt-5 text-[13px] leading-relaxed text-slate-500">Numbers get an application read. They don’t decide it, and the most selective colleges turn away many students above their ranges. <Link href="/dashboard/college-heatmap" className="font-semibold text-primary underline underline-offset-4">See them on the College Map</Link></p>
    </div>
  );
}
