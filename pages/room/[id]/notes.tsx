import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import LogoMark from '../../../components/LogoMark';
import LessonPageView, { EmptyPageHint } from '../../../components/lesson/LessonPageView';
import { pageText, type LessonPage, type Section } from '../../../lib/lessonPage';

/* The lesson page after the session.
   Tutor: correct anything in place (click any text), remove what doesn't
   belong, then share it with the student. Edits save as you go.
   Student: read it, quiz yourself, download it as a PDF. */

interface Info {
  room: { id: string; title: string; status: string; pageStatus: string; endedAt: string | null; sharedAt: string | null };
  me: { role: 'tutor' | 'student'; name: string };
  page: LessonPage | null;
}

export default function LessonNotes() {
  const router = useRouter();
  const { status } = useSession();
  const id = typeof router.query.id === 'string' ? router.query.id : '';
  const [info, setInfo] = useState<Info | null>(null);
  const [page, setPage] = useState<LessonPage | null>(null);
  const [fail, setFail] = useState(false);
  const [saving, setSaving] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const dirty = useRef(false);

  useEffect(() => { if (status === 'unauthenticated' && router.isReady) router.replace(`/auth/login?next=${encodeURIComponent(router.asPath)}`); }, [status, router]);
  const load = useCallback(async () => {
    const r = await fetch(`/api/rooms/${id}`);
    if (!r.ok) { setFail(true); return; }
    const d: Info = await r.json();
    setInfo(d); setPage(d.page);
  }, [id]);
  useEffect(() => { if (status === 'authenticated' && id) load(); }, [status, id, load]);

  const tutor = info?.me.role === 'tutor';
  const editable = !!tutor && !!info && info.room.status === 'ended' && info.room.pageStatus !== 'none';

  // save tutor edits a moment after they stop typing
  useEffect(() => {
    if (!editable || !page || !dirty.current) return;
    setSaving('saving');
    const t = setTimeout(async () => {
      const r = await fetch(`/api/rooms/${id}/page`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page }) }).catch(() => null);
      setSaving(r?.ok ? 'saved' : 'error');
    }, 700);
    return () => clearTimeout(t);
  }, [page, editable, id]);
  const edit = (fn: (p: LessonPage) => LessonPage) => { dirty.current = true; setPage((p) => (p ? fn(p) : p)); };
  const onSection = (sid: string, next: Section | null) => edit((p) => ({ ...p, sections: next ? p.sections.map((s) => (s.id === sid ? next : s)) : p.sections.filter((s) => s.id !== sid) }));

  const share = async () => {
    setBusy(true);
    const r = await fetch(`/api/rooms/${id}/share`, { method: 'POST' });
    setBusy(false);
    if (r.ok) setInfo((i) => (i ? { ...i, room: { ...i.room, pageStatus: 'shared', sharedAt: new Date().toISOString() } } : i));
  };
  const download = () => {
    document.querySelectorAll('.lesson-page details').forEach((d) => d.setAttribute('open', ''));
    const prev = document.title;
    document.title = `${page?.title || info?.room.title || 'Lesson'} - Lesson page`;
    window.print();
    setTimeout(() => { document.title = prev; }, 500);
  };
  const copy = async () => { if (!page) return; try { await navigator.clipboard.writeText(pageText(page)); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* blocked */ } };

  const back = tutor ? '/educator/lesson-pages' : '/dashboard/sessions';
  const pending = !tutor && info && info.room.pageStatus !== 'shared';

  return (
    <div className="min-h-[100dvh] bg-[#f7f3ea] text-primary">
      <Head><title>{page?.title || info?.room.title || 'Lesson page'} | AdmitsOnly</title></Head>
      <style>{`@media print { .no-print { display: none !important; } html, body { background: #fff !important; } .paper { box-shadow: none !important; border: 0 !important; margin: 0 !important; max-width: none !important; padding: 0 !important; } @page { size: letter; margin: 0.6in; } }`}</style>
      <header className="no-print h-14 px-4 sm:px-6 flex items-center gap-3 border-b border-slate-200 bg-white/70">
        <Link href={back} className="flex items-center gap-2 font-display font-bold"><span className="w-8 h-8 rounded-lg logo-tile flex items-center justify-center"><LogoMark size={16} /></span><span className="hidden sm:inline">AdmitsOnly</span></Link>
        <Link href={back} className="text-sm text-slate-500 hover:text-primary">← {tutor ? 'Video sessions' : 'Tutor sessions'}</Link>
        {page && !pending && (
          <div className="ml-auto flex items-center gap-2">
            <button onClick={copy} className="btn-secondary text-sm !px-3.5 !py-2">{copied ? 'Copied' : 'Copy text'}</button>
            <button onClick={download} className="btn-secondary text-sm !px-3.5 !py-2">Download PDF</button>
            {tutor && info?.room.status === 'ended' && (info.room.pageStatus === 'shared'
              ? <span className="hidden sm:inline text-sm font-semibold text-emerald-800">Shared ✓</span>
              : <button onClick={share} disabled={busy || !page.sections.length} className="btn-primary text-sm !px-4 !py-2 disabled:opacity-50">{busy ? 'Sharing…' : 'Share with student'}</button>)}
          </div>
        )}
      </header>

      <main className="px-4 sm:px-6 py-8">
        {fail ? (
          <div className="max-w-md mx-auto text-center"><h1 className="text-2xl font-bold font-display">This lesson page isn’t available</h1><p className="text-slate-600 mt-2">It may belong to another account.</p></div>
        ) : !info ? (
          <div className="flex justify-center py-20"><span className="w-6 h-6 rounded-full border-2 border-slate-300 border-t-ink animate-spin" aria-label="Loading" /></div>
        ) : pending ? (
          <div className="max-w-md mx-auto text-center"><h1 className="text-2xl font-bold font-display">Not shared yet</h1><p className="text-slate-600 mt-2">Your tutor is reviewing the lesson page from this session. It will appear here, and under Tutor Sessions, once it’s shared.</p></div>
        ) : (
          <>
            {tutor && editable && (
              <div className="no-print max-w-3xl mx-auto mb-4 flex items-center justify-between gap-3 rounded-xl bg-white border border-slate-200 px-4 py-3 text-sm">
                <span className="text-slate-600">{info.room.pageStatus === 'shared' ? 'Shared with your student. Edits you make still update their copy.' : 'Draft. Click any text to correct it; remove what doesn’t belong. Your student sees it once you share it.'}</span>
                <span className="text-xs text-slate-400 flex-shrink-0" aria-live="polite">{saving === 'saving' ? 'Saving…' : saving === 'saved' ? 'Saved' : saving === 'error' ? 'Couldn’t save' : ''}</span>
              </div>
            )}
            {tutor && info.room.status === 'open' && <p className="no-print max-w-3xl mx-auto mb-4 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">This session is still going. The page can be edited once it ends. <a href={`/room/${id}`} className="font-semibold underline">Return to the session</a></p>}
            <div className="paper max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm px-6 sm:px-10 py-8 sm:py-10">
              {page && page.sections.length
                ? <LessonPageView page={page} editable={editable} onSection={onSection} onMeta={(patch) => edit((p) => ({ ...p, ...patch }))} />
                : <EmptyPageHint>No lesson page was written for this session. Lesson pages need a few minutes of teaching with the page turned on.</EmptyPageHint>}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
