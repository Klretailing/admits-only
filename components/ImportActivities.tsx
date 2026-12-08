import { useEffect, useRef, useState } from 'react';
import { parseActivities, sameActivity, type ImportResult, type ParsedActivity, type Bucket } from '../lib/activityImport';
import { readDocumentText, DocTextError } from '../lib/docText';
import { useEscapeKey } from '../hooks/useEscapeKey';

/* "Import from a document": a student brings the activity list they already
   have (Word file or pasted text), checks what we found, and adds it to the
   Activity Tracker in one go. The document is read in the browser
   (lib/docText.ts) and parsed by rules (lib/activityImport.ts); only the
   activities they tick are saved, through the profile's normal autosave. */

const CATEGORIES: { key: Bucket; label: string }[] = [
  { key: 'Clubs', label: 'Clubs' }, { key: 'Sport', label: 'Sport' }, { key: 'Research', label: 'Research' },
  { key: 'Volunteering', label: 'Volunteering' }, { key: 'Internship', label: 'Internship / Work' },
  { key: 'Recreational Programs', label: 'Arts & Recreation' }, { key: 'Education Programs', label: 'Education Programs' },
];

type Row = ParsedActivity & { key: string; include: boolean; duplicate: boolean };
export interface ImportedActivity { name: string; role: string; description: string; years: number; hoursPerWeek: number; category: string; dates?: string }

export default function ImportActivities({
  existing, onAdd, onExtras, onClose,
}: {
  existing: { name: string }[];
  onAdd: (acts: ImportedActivity[]) => void;
  /** Honors, skills and school found in the document, offered to the résumé. */
  onExtras?: (extras: Pick<ImportResult, 'honors' | 'skills' | 'education'>) => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<'source' | 'review'>('source');
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [extras, setExtras] = useState<Pick<ImportResult, 'honors' | 'skills' | 'education'> | null>(null);
  const [keepExtras, setKeepExtras] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEscapeKey(true, onClose);
  useEffect(() => { dialogRef.current?.focus(); }, [step]);

  const readFile = async (f: File) => {
    setError(''); setBusy(true);
    try {
      const t = await readDocumentText(f);
      setText(t); setFileName(f.name);
      if (!t.trim()) setError('That file looks empty. Try pasting the text instead.');
    } catch (e) {
      setError(e instanceof DocTextError ? e.message : 'Couldn’t read that file. Try copying the text and pasting it below.');
    } finally { setBusy(false); }
  };

  const findActivities = () => {
    const r = parseActivities(text);
    if (!r.activities.length) { setError('We couldn’t find any activities in that. Put each one on its own line, like “Robotics Club — Captain, 6 hrs/week”.'); return; }
    setRows(r.activities.map((a, i) => {
      const duplicate = existing.some((e) => sameActivity(e, a));
      return { ...a, key: `r${i}`, include: !duplicate, duplicate };
    }));
    const hasExtras = r.honors.length || r.skills.length || r.education.school || r.education.gradYear;
    setExtras(hasExtras ? { honors: r.honors, skills: r.skills, education: r.education } : null);
    setError(''); setStep('review');
  };

  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const chosen = rows.filter((r) => r.include);
  const add = () => {
    onAdd(chosen.map((r) => ({
      name: r.name.trim(), role: r.role.trim(), description: r.description.trim(), category: r.category,
      years: Math.min(12, Math.max(1, r.years || 1)), hoursPerWeek: Math.min(40, Math.max(1, r.hoursPerWeek || 1)), dates: r.dates || undefined,
    })));
    if (extras && keepExtras && onExtras) onExtras(extras);
    onClose();
  };

  const field = 'w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-accent/30';
  const missingCls = (on: boolean) => (on ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200 bg-white');

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/30 flex items-end sm:items-center justify-center sm:p-4" onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-title"
        className="bg-white w-full sm:max-w-2xl max-h-[92vh] rounded-t-2xl sm:rounded-2xl overflow-hidden flex flex-col outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-slate-100 flex items-start justify-between gap-4 flex-shrink-0">
          <div>
            <h2 id="import-title" className="text-lg font-bold font-display text-primary">
              {step === 'source' ? 'Import your activities' : `We found ${rows.length} ${rows.length === 1 ? 'activity' : 'activities'}`}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {step === 'source'
                ? 'Bring the list you already have: a résumé, a Common App activities list, a table or a simple list.'
                : 'Check each one and fill in anything highlighted. Nothing is saved until you add them.'}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-2 -m-1 rounded-lg text-slate-400 hover:text-primary hover:bg-slate-50">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {step === 'source' ? (
          <div className="px-5 sm:px-6 py-5 overflow-y-auto space-y-4">
            <div
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) readFile(f); }}
              className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${drag ? 'border-accent bg-accent/5' : 'border-slate-200'}`}
            >
              <svg className="w-8 h-8 mx-auto text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
              <p className="mt-2 text-sm font-semibold text-primary">{fileName ? `Read “${fileName}”` : 'Drop a Word file here'}</p>
              <p className="text-xs text-slate-500 mt-1">.docx or .txt, up to 5 MB. From Google Docs: File → Download → Microsoft Word.</p>
              <button type="button" onClick={() => fileRef.current?.click()} className="mt-3 px-4 py-2 text-sm font-semibold rounded-lg border border-slate-200 hover:bg-slate-50" disabled={busy}>
                {busy ? 'Reading…' : 'Choose a file'}
              </button>
              <input ref={fileRef} type="file" accept=".docx,.txt,.md,.csv,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) readFile(f); e.target.value = ''; }} />
            </div>
            <div>
              <label htmlFor="import-text" className="text-xs font-semibold uppercase tracking-wider text-slate-400">Or paste your list</label>
              <textarea
                id="import-text"
                value={text}
                onChange={(e) => { setText(e.target.value); setError(''); }}
                rows={8}
                placeholder={'FIRST Robotics — Team Captain (Grades 9–12)\n• Lead a 30-member team, 6 hrs/week\n\nFood Bank Volunteer, Shift Lead, 2022–Present'}
                className="mt-2 w-full px-4 py-3 rounded-xl border border-slate-200 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-accent/30"
              />
            </div>
            {error && <p role="alert" className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">{error}</p>}
            <p className="text-xs text-slate-500 flex items-start gap-2">
              <svg className="w-4 h-4 flex-shrink-0 mt-px" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
              Your document is read on this device. Nothing is uploaded until you add activities.
            </p>
          </div>
        ) : (
          <div className="px-5 sm:px-6 py-4 overflow-y-auto space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">{chosen.length} selected</span>
              <button type="button" className="font-semibold text-accent hover:underline" onClick={() => setRows((rs) => rs.map((r) => ({ ...r, include: chosen.length < rs.length })))}>
                {chosen.length < rows.length ? 'Select all' : 'Select none'}
              </button>
            </div>
            {rows.map((r) => (
              <div key={r.key} className={`rounded-2xl border p-4 transition-opacity ${r.include ? 'border-slate-200' : 'border-slate-100 opacity-60'}`}>
                <div className="flex items-start gap-3">
                  <input type="checkbox" checked={r.include} onChange={(e) => update(r.key, { include: e.target.checked })} className="mt-2.5 w-4 h-4 accent-current" aria-label={`Include ${r.name}`} />
                  <div className="flex-1 min-w-0 space-y-2">
                    {r.duplicate && <p className="text-xs font-semibold text-slate-500">Already in your tracker. Tick it to add it again.</p>}
                    <div className="grid sm:grid-cols-2 gap-2">
                      <input aria-label="Activity or organization" value={r.name} onChange={(e) => update(r.key, { name: e.target.value })} className={`${field} ${missingCls(!r.name)} font-semibold`} />
                      <input aria-label="Role" placeholder="Your role (e.g. Member, Captain)" value={r.role} onChange={(e) => update(r.key, { role: e.target.value })} className={`${field} ${missingCls(!r.role)}`} />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <select aria-label="Category" value={r.category} onChange={(e) => update(r.key, { category: e.target.value as Bucket })} className={`${field} border-slate-200 bg-white`}>
                        {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                      </select>
                      <label className="relative">
                        <span className="sr-only">Years</span>
                        <input type="number" min={1} max={12} placeholder="Years" value={r.years || ''} onChange={(e) => update(r.key, { years: Math.min(12, Math.max(0, parseInt(e.target.value) || 0)) })} className={`${field} ${missingCls(!r.years)} pr-10`} />
                        <span className="absolute right-3 top-2 text-xs text-slate-400">yrs</span>
                      </label>
                      <label className="relative">
                        <span className="sr-only">Hours per week</span>
                        <input type="number" min={1} max={40} placeholder="Hours" value={r.hoursPerWeek || ''} onChange={(e) => update(r.key, { hoursPerWeek: Math.min(40, Math.max(0, parseInt(e.target.value) || 0)) })} className={`${field} ${missingCls(!r.hoursPerWeek)} pr-12`} />
                        <span className="absolute right-3 top-2 text-xs text-slate-400">h/wk</span>
                      </label>
                    </div>
                    <textarea aria-label="Description" rows={2} placeholder="What you did, in a sentence or two" value={r.description} onChange={(e) => update(r.key, { description: e.target.value })} className={`${field} ${missingCls(!r.description)} leading-relaxed`} />
                  </div>
                </div>
              </div>
            ))}
            {extras && onExtras && (
              <label className="flex items-start gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                <input type="checkbox" checked={keepExtras} onChange={(e) => setKeepExtras(e.target.checked)} className="mt-0.5 w-4 h-4" />
                <span>
                  Also found {[extras.honors.length && `${extras.honors.length} honor${extras.honors.length === 1 ? '' : 's'}`, extras.skills.length && `${extras.skills.length} skill${extras.skills.length === 1 ? '' : 's'}`, extras.education.school && 'your school'].filter(Boolean).join(', ')}. Save them to your résumé.
                </span>
              </label>
            )}
          </div>
        )}

        <div className="px-5 sm:px-6 py-4 border-t border-slate-100 flex items-center justify-between gap-3 flex-shrink-0">
          {step === 'review'
            ? <button type="button" onClick={() => setStep('source')} className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:text-primary">Back</button>
            : <span />}
          {step === 'source' ? (
            <button type="button" onClick={findActivities} disabled={!text.trim() || busy} className="btn-primary text-sm !px-5 !py-2.5 disabled:opacity-40">Find activities</button>
          ) : (
            <button type="button" onClick={add} disabled={!chosen.length || chosen.some((r) => !r.name.trim())} className="btn-primary text-sm !px-5 !py-2.5 disabled:opacity-40">
              Add {chosen.length} {chosen.length === 1 ? 'activity' : 'activities'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
