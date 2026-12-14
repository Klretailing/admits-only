import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import LogoMark from '../../../components/LogoMark';
import LessonPageView, { EmptyPageHint } from '../../../components/lesson/LessonPageView';
import { Mesh, type PeerInfo, type Remote, type RoomState } from '../../../components/room/mesh';
import { useLocalMedia } from '../../../components/room/useLocalMedia';
import { useSpeechNotes, speechSupported } from '../../../components/room/useSpeechNotes';
import { EMPTY_PAGE, type LessonPage } from '../../../lib/lessonPage';

/* ══════════════════════════════════════════════════════════════════════
   The session room. Two screens, nothing else:
     1. Before you join: see yourself, check your microphone, decide about
        the lesson page, and join.
     2. In the session: the video on the left, the lesson page writing
        itself on the right, and one row of large, labelled controls.
   ══════════════════════════════════════════════════════════════════════ */

interface RoomInfo {
  room: { id: string; title: string; status: string; notesOn: boolean; pageStatus: string; pageUpdatedAt: string | null; startedAt: string | null };
  me: { role: 'tutor' | 'student'; name: string };
  page: LessonPage | null;
  inviteLink?: string;
  usage?: { leftSeconds: number; plan: { name: string } };
  /** false while an admin has paused lesson pages site-wide (video still works) */
  lessonPagesOn?: boolean;
}
const UPDATE_MS = 5 * 60 * 1000;

export default function RoomPage() {
  const router = useRouter();
  const { status: auth } = useSession();
  const id = typeof router.query.id === 'string' ? router.query.id : '';
  const key = typeof router.query.k === 'string' ? router.query.k : '';
  const [info, setInfo] = useState<RoomInfo | null>(null);
  const [fail, setFail] = useState<'' | 'notfound' | 'ended' | 'full' | 'error'>('');
  const [phase, setPhase] = useState<'lobby' | 'live' | 'left' | 'ended'>('lobby');
  const [joinInfo, setJoinInfo] = useState<JoinInfo | null>(null);
  const peerId = useMemo(() => (typeof window === 'undefined' ? '' : `p${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36).slice(-4)}`), []);
  const media = useLocalMedia();

  useEffect(() => {
    if (auth === 'unauthenticated' && router.isReady) router.replace(`/auth/login?next=${encodeURIComponent(router.asPath)}`);
  }, [auth, router]);

  const headers = useMemo(() => ({ 'Content-Type': 'application/json', ...(key ? { 'x-room-key': key } : {}) }), [key]);
  const load = useCallback(async () => {
    const r = await fetch(`/api/rooms/${id}`, { headers });
    if (r.status === 404) { setFail('notfound'); return null; }
    if (!r.ok) { setFail('error'); return null; }
    const d: RoomInfo = await r.json();
    setInfo(d);
    if (d.room.status !== 'open') setFail('ended');
    return d;
  }, [id, headers]);
  useEffect(() => { if (auth === 'authenticated' && id) load(); }, [auth, id, load]);
  useEffect(() => { if (info && !fail && phase === 'lobby' && !media.stream && !media.error) media.start(); }, [info, fail, phase, media]);

  if (auth !== 'authenticated' || (!info && !fail)) return <Shell><Centered><span className="w-6 h-6 rounded-full border-2 border-slate-300 border-t-ink animate-spin" aria-label="Loading" /></Centered></Shell>;
  if (fail && phase !== 'live') return <Shell><Problem kind={fail} id={id} role={info?.me.role} /></Shell>;
  if (!info) return null;
  if (phase === 'left' || phase === 'ended') return <Shell><Problem kind={phase === 'ended' ? 'ended' : 'left'} id={id} role={info.me.role} onRejoin={phase === 'left' ? () => { setPhase('lobby'); media.start(); } : undefined} /></Shell>;
  if (phase === 'lobby' || !joinInfo) return <Shell><Lobby info={info} media={media} peerId={peerId} headers={headers} onJoined={(j) => { setJoinInfo(j); setPhase('live'); }} onFull={() => setFail('full')} /></Shell>;
  return <Live info={info} setInfo={setInfo} media={media} peerId={peerId} roomKey={key} headers={headers} join={joinInfo} onLeave={(ended) => setPhase(ended ? 'ended' : 'left')} />;
}
interface JoinInfo { ice: RTCIceServer[]; startedAt: string; consent: boolean }

/* ─── 1 · before you join ─── */
function Lobby({ info, media, peerId, headers, onJoined, onFull }: {
  info: RoomInfo; media: ReturnType<typeof useLocalMedia>; peerId: string; headers: Record<string, string>;
  onJoined: (j: JoinInfo) => void; onFull: () => void;
}) {
  const tutor = info.me.role === 'tutor';
  const siteOn = info.lessonPagesOn !== false;
  // tutor: start with the lesson page on? student: OK to be included? (both can change it later)
  const [consent, setConsent] = useState(tutor ? info.room.notesOn : false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (video.current) video.current.srcObject = media.stream; }, [media.stream]);
  const join = async () => {
    setBusy(true); setErr('');
    const body = tutor ? { peerId, notesOn: siteOn ? consent : info.room.notesOn } : { peerId, notesConsent: consent };
    const r = await fetch(`/api/rooms/${info.room.id}/join`, { method: 'POST', headers, body: JSON.stringify(body) });
    setBusy(false);
    if (r.status === 403) { onFull(); return; }
    if (!r.ok) { setErr((await r.json().catch(() => ({}))).error || 'Couldn’t join. Try again.'); return; }
    const d = await r.json();
    onJoined({ ice: d.iceServers, startedAt: d.startedAt, consent: tutor ? true : consent });
    if (tutor && siteOn) info.room.notesOn = consent;
  };
  const canSpeech = speechSupported();
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 grid lg:grid-cols-[1.25fr_1fr] gap-6 lg:gap-10 items-start">
      <div>
        <div className="relative aspect-video rounded-2xl overflow-hidden bg-[#1c1b19] shadow-lg">
          <video ref={video} autoPlay playsInline muted className={`w-full h-full object-cover -scale-x-100 ${media.camOn ? '' : 'opacity-0'}`} />
          {!media.camOn && <div className="absolute inset-0 flex items-center justify-center text-white/70 text-sm">Camera off</div>}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2">
            <RoundButton on={media.micOn} onClick={media.toggleMic} label={media.micOn ? 'Mute' : 'Unmute'} icon={media.micOn ? 'mic' : 'micOff'} dark />
            <RoundButton on={media.camOn} onClick={() => media.toggleCam()} label={media.camOn ? 'Stop video' : 'Start video'} icon={media.camOn ? 'cam' : 'camOff'} dark />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3 text-sm text-slate-600" aria-hidden={!media.stream}>
          <span>Microphone</span>
          <span className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden"><span className="block h-full bg-ink transition-[width] duration-100" style={{ width: `${Math.round((media.micOn ? media.level : 0) * 100)}%` }} /></span>
        </div>
        {(media.devices.mics.length > 1 || media.devices.cams.length > 1) && (
          <div className="mt-3 grid sm:grid-cols-2 gap-2">
            {media.devices.mics.length > 1 && <select aria-label="Microphone" className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white" onChange={(e) => media.useDevice('audio', e.target.value)}>{media.devices.mics.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Microphone ${i + 1}`}</option>)}</select>}
            {media.devices.cams.length > 1 && <select aria-label="Camera" className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white" onChange={(e) => media.useDevice('video', e.target.value)}>{media.devices.cams.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Camera ${i + 1}`}</option>)}</select>}
          </div>
        )}
        {media.error && <p role="alert" className="mt-3 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">{media.error} <button className="underline font-semibold" onClick={media.start}>Try again</button></p>}
      </div>

      <div>
        <p className="note text-xl text-slate-500 leading-none">{tutor ? 'your session' : 'joining'}</p>
        <h1 className="text-3xl font-bold font-display text-primary mt-1">{info.room.title}</h1>
        <p className="text-sm text-slate-500 mt-1">You’ll appear as <b className="text-primary">{info.me.name}</b>.</p>

        {siteOn ? (<>
        <label className={`mt-6 flex items-start gap-3 rounded-2xl border-[1.5px] p-4 cursor-pointer ${consent ? 'border-ink bg-white' : 'border-slate-200'}`}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 w-4 h-4" />
          <span>
            <span className="font-semibold text-primary">{tutor ? 'Start with the lesson page on' : 'I agree to a lesson page for this session'}</span>
            <span className="block text-sm text-slate-600 mt-1 leading-relaxed">
              What you both say becomes study notes: key ideas, diagrams and worked examples. Audio is never recorded. The words are used to write the page and then deleted. {tutor ? 'You can pause it or turn it on at any time during the session.' : 'Anyone can pause it at any time.'}
            </span>
            {!canSpeech && <span className="block text-xs text-amber-800 mt-2">This browser can’t turn your speech into text, so only the other side will be noted. Chrome, Edge or Safari can do both.</span>}
          </span>
        </label>
        {!tutor && <p className="text-xs text-slate-500 mt-2">If you don’t agree, the session still works; there just won’t be a lesson page. You can change your mind during the session.</p>}
        </>) : (
          <p className="mt-6 rounded-2xl border-[1.5px] border-slate-200 p-4 text-sm text-slate-600">Lesson pages are switched off for now. Video, sound and screen sharing work as usual.</p>
        )}

        {tutor && info.inviteLink && <InviteLink link={info.inviteLink} />}
        {err && <p role="alert" className="mt-3 text-sm text-red-700">{err}</p>}
        <button onClick={join} disabled={busy || !media.stream} className="btn-primary w-full mt-6 !py-3.5 text-base disabled:opacity-50">
          {busy ? 'Joining…' : 'Join session'}
        </button>
        {tutor && info.usage && <p className="text-xs text-slate-500 mt-3 text-center">{info.usage.plan.name} plan · {fmtHours(info.usage.leftSeconds)} of lesson pages left this month</p>}
      </div>
    </div>
  );
}

/* ─── 2 · in the session ─── */
function Live({ info, setInfo, media, peerId, roomKey, headers, join, onLeave }: {
  info: RoomInfo; setInfo: (i: RoomInfo) => void; media: ReturnType<typeof useLocalMedia>; peerId: string; roomKey: string;
  headers: Record<string, string>; join: JoinInfo; onLeave: (ended: boolean) => void;
}) {
  const router = useRouter();
  const tutor = info.me.role === 'tutor';
  const [remotes, setRemotes] = useState<Remote[]>([]);
  const [peers, setPeers] = useState<PeerInfo[]>([]);
  const [roomState, setRoomState] = useState<RoomState>({ status: 'open', notesOn: info.room.notesOn, pageStatus: info.room.pageStatus, pageUpdatedAt: info.room.pageUpdatedAt, siteOn: info.lessonPagesOn !== false });
  const [myConsent, setMyConsent] = useState(join.consent);
  const [page, setPage] = useState<LessonPage>(info.page || EMPTY_PAGE);
  const [fresh, setFresh] = useState<string[]>([]);
  const [showPage, setShowPage] = useState(true);
  const [sheet, setSheet] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [ending, setEnding] = useState(false);
  const [note, setNote] = useState('');
  const [nextIn, setNextIn] = useState(UPDATE_MS);
  const meshRef = useRef<Mesh | null>(null);
  const lastUpdate = useRef(Date.now());
  const selfVideo = useRef<HTMLVideoElement>(null);
  const screenRef = useRef<MediaStreamTrack | null>(null);

  // connect
  useEffect(() => {
    if (!media.stream) return;
    const mesh = new Mesh(info.room.id, roomKey, peerId, join.ice, media.stream, (r, room, p) => { setRemotes(r); setRoomState(room); setPeers(p); });
    meshRef.current = mesh; mesh.start();
    const bye = () => { mesh.stop(); };
    window.addEventListener('pagehide', bye);
    return () => { window.removeEventListener('pagehide', bye); mesh.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (selfVideo.current) selfVideo.current.srcObject = media.stream; }, [media.stream, media.camOn]);

  // the tutor ended the session
  useEffect(() => { if (roomState.status === 'ended' && !tutor) { media.stopAll(); onLeave(true); } }, [roomState.status, tutor, media, onLeave]);

  // a new version of the page was written: fetch it and highlight what changed
  const pageStamp = useRef(info.room.pageUpdatedAt);
  useEffect(() => {
    if (!roomState.pageUpdatedAt || roomState.pageUpdatedAt === pageStamp.current) return;
    pageStamp.current = roomState.pageUpdatedAt;
    fetch(`/api/rooms/${info.room.id}`, { headers }).then((r) => (r.ok ? r.json() : null)).then((d: RoomInfo | null) => {
      if (!d?.page) return;
      setPage((prev) => { setFresh(d.page!.sections.filter((s) => JSON.stringify(s) !== JSON.stringify(prev.sections.find((x) => x.id === s.id))).map((s) => s.id)); return d.page!; });
      setInfo(d);
    }).catch(() => {});
  }, [roomState.pageUpdatedAt, info.room.id, headers, setInfo]);

  // lesson page: everyone in the room must have agreed
  const everyoneAgreed = peers.length > 0 && peers.every((p) => p.notesConsent);
  const siteOn = roomState.siteOn !== false;
  const listening = siteOn && myConsent && roomState.notesOn && everyoneAgreed && media.micOn;
  const speech = useSpeechNotes({ roomId: info.room.id, roomKey, peerId, active: listening });

  // the tutor's browser asks for a page update every 5 minutes
  const requestUpdate = useCallback(async (force: boolean) => {
    lastUpdate.current = Date.now();
    const r = await fetch(`/api/rooms/${info.room.id}/page`, { method: 'POST', headers, body: JSON.stringify({ force }) }).catch(() => null);
    if (!r) return;
    const d = await r.json().catch(() => ({}));
    if (r.status === 402) setNote('You’ve used this month’s lesson-page hours. The session continues without a page.');
    else if (d.page) { setPage(d.page); setFresh(d.fresh || []); setNote(''); }
    else if (force && d.skipped === 'not-enough-said') setNote('Not enough has been said yet for a page update.');
    else if (d.skipped === 'off') setNote('');
    else if (r.status === 503) setNote(d.error || '');
  }, [info.room.id, headers]);
  useEffect(() => {
    if (!tutor || !roomState.notesOn || !siteOn) return;
    const t = setInterval(() => {
      const left = UPDATE_MS - (Date.now() - lastUpdate.current);
      setNextIn(Math.max(0, left));
      if (left <= 0 && everyoneAgreed) requestUpdate(false);
    }, 1000);
    return () => clearInterval(t);
  }, [tutor, roomState.notesOn, siteOn, everyoneAgreed, requestUpdate]);

  const setNotes = async (on: boolean) => {
    setRoomState((s) => ({ ...s, notesOn: on }));
    if (on) lastUpdate.current = Date.now();
    await fetch(`/api/rooms/${info.room.id}`, { method: 'PATCH', headers, body: JSON.stringify({ notesOn: on }) }).catch(() => {});
  };
  const setConsent = async (ok: boolean) => {
    setMyConsent(ok);
    await fetch(`/api/rooms/${info.room.id}`, { method: 'PATCH', headers, body: JSON.stringify({ peerId, notesConsent: ok }) }).catch(() => {});
  };
  const toggleCam = async () => { const t = await media.toggleCam(); if (!media.sharing) await meshRef.current?.setVideoTrack(t); };
  const toggleShare = async () => {
    if (media.sharing) { const cam = media.stopShare(); screenRef.current = null; await meshRef.current?.setVideoTrack(cam); return; }
    const t = await media.startShare();
    if (!t) return;
    screenRef.current = t;
    t.onended = async () => { const cam = media.stopShare(); await meshRef.current?.setVideoTrack(cam); };
    await meshRef.current?.setVideoTrack(t, true);
  };
  const leave = async () => { await meshRef.current?.stop(); media.stopAll(); onLeave(false); };
  const end = async () => {
    setEnding(true);
    await fetch(`/api/rooms/${info.room.id}/end`, { method: 'POST', headers }).catch(() => {});
    await meshRef.current?.stop(); media.stopAll();
    router.push(`/room/${info.room.id}/notes`);
  };

  const elapsed = useElapsed(join.startedAt);
  const others = remotes.filter((r) => r.stream || r.state !== 'closed');
  const quality = others.map((r) => r.quality).find((q) => q === 'poor') || others.map((r) => r.quality).find((q) => q === 'fair') || (others.some((r) => r.quality === 'good') ? 'good' : null);
  const pageRunning = siteOn && roomState.notesOn && everyoneAgreed && myConsent;
  const notesLabel = !siteOn ? 'Lesson pages are off'
    : !myConsent ? 'Lesson page off for you'
    : !roomState.notesOn ? 'Lesson page paused'
    : !everyoneAgreed ? 'Lesson page waits for everyone to agree'
    : speech === 'unsupported' ? 'Lesson page on (your browser can’t add your words)'
    : speech === 'blocked' ? 'Lesson page on (speech access blocked)'
    : media.micOn ? 'Lesson page on' : 'Lesson page on · you’re muted';

  const pagePanel = (
    <div className="h-full flex flex-col">
      <div className="px-5 pt-4 pb-3 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold text-primary">Lesson page</p>
          <p className="text-xs text-slate-500 truncate">{!siteOn ? 'Switched off for now' : !roomState.notesOn ? (tutor ? 'Paused' : 'Paused · your tutor can turn it back on') : !everyoneAgreed ? 'Waiting for everyone’s OK' : tutor ? `Next update in ${Math.ceil(nextIn / 60000)} min` : 'Writes itself as you go'}</p>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {tutor && pageRunning && <button onClick={() => requestUpdate(true)} className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50">Update now</button>}
          {siteOn && (tutor || roomState.notesOn) && <button onClick={() => setNotes(!roomState.notesOn)} className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border ${roomState.notesOn ? 'border-slate-200 hover:bg-slate-50' : 'border-ink bg-ink text-paper'}`} aria-pressed={roomState.notesOn}>{roomState.notesOn ? 'Pause' : 'Turn on'}</button>}
          <button onClick={() => setSheet(false)} className="lg:hidden p-1.5 text-slate-400" aria-label="Close lesson page">✕</button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {note && <p className="mb-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{note}</p>}
        {siteOn && !myConsent && (
          <div className="mb-3 rounded-xl border-[1.5px] border-ink bg-white px-4 py-3">
            <p className="text-sm font-semibold text-primary">The lesson page needs your OK</p>
            <p className="text-xs text-slate-600 mt-0.5">What you say is turned into study notes, then the words are deleted. Audio is never recorded.</p>
            <button onClick={() => setConsent(true)} className="mt-2 px-3 py-1.5 text-xs font-semibold rounded-lg bg-ink text-paper">I agree</button>
          </div>
        )}
        {siteOn && myConsent && tutor && roomState.notesOn && !everyoneAgreed && peers.length > 1 && (
          <p className="mb-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">Waiting for your student to agree. They’ll see a prompt next to their lesson page.</p>
        )}
        {!siteOn && !page.sections.length ? (
          <EmptyPageHint>Lesson pages are switched off for now. The session works as usual.</EmptyPageHint>
        ) : page.sections.length ? <LessonPageView page={page} fresh={fresh} compact /> : (
          <EmptyPageHint>
            <span className="note text-xl block text-slate-600 mb-1">a blank page, for now</span>
            The page starts filling in a few minutes into the lesson, from what’s taught: key ideas, diagrams, worked examples.
          </EmptyPageHint>
        )}
      </div>
      <p className="px-5 py-2.5 border-t border-slate-200 text-[11px] text-slate-500">Audio isn’t recorded. {tutor ? 'You’ll review the page before your student gets it.' : 'Your tutor reviews the page before you get it.'}{!tutor && siteOn && myConsent && <> <button onClick={() => setConsent(false)} className="underline">Leave me out</button></>}</p>
    </div>
  );

  return (
    <div className="h-[100dvh] flex flex-col bg-[#f7f3ea] text-primary">
      <Head><title>{info.room.title} | AdmitsOnly</title></Head>
      <header className="h-14 flex-shrink-0 px-4 flex items-center gap-3 border-b border-slate-200 bg-white/70">
        <span className="w-8 h-8 rounded-lg logo-tile flex items-center justify-center flex-shrink-0"><LogoMark size={16} /></span>
        <p className="font-semibold truncate min-w-0">{info.room.title}</p>
        <span className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${pageRunning ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`} aria-live="polite">
          <span className={`w-1.5 h-1.5 rounded-full ${pageRunning ? 'bg-emerald-600 animate-pulse' : 'bg-slate-400'}`} />{notesLabel}
        </span>
        <span className="ml-auto flex items-center gap-3 text-sm text-slate-500">
          {quality && <span className="flex items-center gap-1.5" title={`Connection: ${quality}`}><span className={`w-2 h-2 rounded-full ${quality === 'good' ? 'bg-emerald-500' : quality === 'fair' ? 'bg-amber-500' : 'bg-red-500'}`} /><span className="hidden sm:inline capitalize">{quality}</span></span>}
          <span className="tabular-nums">{elapsed}</span>
        </span>
      </header>

      <div className="flex-1 min-h-0 flex">
        <main className="flex-1 min-w-0 p-3 sm:p-4 flex flex-col">
          <div className="flex-1 min-h-0 relative rounded-2xl bg-[#1c1b19] overflow-hidden">
            {others.length === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-white/80">
                <p className="note text-2xl text-white/90">just you, for now</p>
                <p className="text-sm mt-1">{tutor ? 'Your student will appear here when they join.' : 'Your tutor will appear here when they join.'}</p>
                {tutor && info.inviteLink && <div className="mt-4 w-full max-w-sm"><InviteLink link={info.inviteLink} dark /></div>}
              </div>
            ) : (
              <div className={`absolute inset-0 grid gap-2 p-2 ${others.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                {others.map((r) => <Tile key={r.peerId} remote={r} />)}
              </div>
            )}
            <div className="absolute right-3 bottom-3 w-28 sm:w-44 aspect-video rounded-xl overflow-hidden bg-black ring-2 ring-white/70 shadow-lg">
              <video ref={selfVideo} autoPlay playsInline muted className={`w-full h-full object-cover ${media.sharing ? '' : '-scale-x-100'} ${media.camOn || media.sharing ? '' : 'opacity-0'}`} />
              <span className="absolute left-1.5 bottom-1 text-[10px] font-semibold text-white bg-black/50 rounded px-1">You{media.micOn ? '' : ' · muted'}</span>
            </div>
          </div>

          <nav className="flex-shrink-0 pt-3 flex items-center justify-center gap-2 sm:gap-3" aria-label="Session controls">
            <RoundButton on={media.micOn} onClick={media.toggleMic} label={media.micOn ? 'Mute' : 'Unmute'} icon={media.micOn ? 'mic' : 'micOff'} />
            <RoundButton on={media.camOn} onClick={toggleCam} label={media.camOn ? 'Stop video' : 'Start video'} icon={media.camOn ? 'cam' : 'camOff'} />
            <RoundButton on={media.sharing} onClick={toggleShare} label={media.sharing ? 'Stop sharing' : 'Share screen'} icon="screen" hideOnSmall />
            <RoundButton on={showPage} onClick={() => { setShowPage((v) => !v); setSheet(true); }} label="Lesson page" icon="page" />
            {tutor
              ? <button onClick={() => setConfirmEnd(true)} className="ml-1 sm:ml-3 px-4 sm:px-5 h-12 rounded-full bg-[#b03a2e] text-white text-sm font-semibold hover:bg-[#962f25]">End session</button>
              : <button onClick={leave} className="ml-1 sm:ml-3 px-4 sm:px-5 h-12 rounded-full bg-[#b03a2e] text-white text-sm font-semibold hover:bg-[#962f25]">Leave</button>}
          </nav>
        </main>

        {showPage && <aside className="hidden lg:block w-[400px] flex-shrink-0 border-l border-slate-200 bg-white" aria-label="Lesson page">{pagePanel}</aside>}
      </div>

      {sheet && showPage && <div className="lg:hidden fixed inset-x-0 bottom-0 h-[70dvh] z-40 bg-white rounded-t-2xl shadow-2xl border-t border-slate-200" role="dialog" aria-label="Lesson page">{pagePanel}</div>}

      {confirmEnd && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => !ending && setConfirmEnd(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="end-title" className="bg-white rounded-2xl max-w-sm w-full p-6" onClick={(e) => e.stopPropagation()}>
            <h2 id="end-title" className="text-lg font-bold">End the session for everyone?</h2>
            <p className="text-sm text-slate-600 mt-2">The lesson page gets a final tidy-up and is saved as a draft. You can review and edit it before sharing it with your student.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setConfirmEnd(false)} disabled={ending} className="px-4 py-2.5 text-sm font-semibold rounded-lg border border-slate-200">Keep going</button>
              <button onClick={end} disabled={ending} className="px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#b03a2e] text-white disabled:opacity-60">{ending ? 'Finishing the page…' : 'End session'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Tile({ remote }: { remote: Remote }) {
  const v = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (v.current && remote.stream && v.current.srcObject !== remote.stream) v.current.srcObject = remote.stream; }, [remote.stream]);
  const hasVideo = !!remote.stream?.getVideoTracks().some((t) => t.readyState === 'live' && !t.muted);
  return (
    <div className="relative rounded-xl overflow-hidden bg-black/40 min-h-0">
      <video ref={v} autoPlay playsInline className="w-full h-full object-contain" />
      {!hasVideo && <div className="absolute inset-0 flex items-center justify-center"><span className="w-20 h-20 rounded-full bg-white/10 text-white text-2xl font-bold flex items-center justify-center">{(remote.name || '?')[0]}</span></div>}
      <span className="absolute left-3 bottom-3 text-xs font-semibold text-white bg-black/55 rounded-full px-2.5 py-1">{remote.name || (remote.role === 'tutor' ? 'Tutor' : 'Student')}{remote.state !== 'connected' ? ' · connecting…' : ''}</span>
    </div>
  );
}

function InviteLink({ link, dark }: { link: string; dark?: boolean }) {
  const [copied, setCopied] = useState(false);
  const full = typeof window === 'undefined' ? link : `${window.location.origin}${link}`;
  return (
    <div className={`mt-4 rounded-xl border px-3 py-2.5 flex items-center gap-2 ${dark ? 'border-white/20 bg-white/5 text-white' : 'border-slate-200 bg-white'}`}>
      <span className={`text-xs truncate flex-1 min-w-0 ${dark ? 'text-white/70' : 'text-slate-500'}`}>{full}</span>
      <button onClick={async () => { try { await navigator.clipboard.writeText(full); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* blocked */ } }} className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg ${dark ? 'bg-white text-ink' : 'bg-ink text-paper'}`}>{copied ? 'Copied' : 'Copy invite link'}</button>
    </div>
  );
}

const ICONS: Record<string, ReactNode> = {
  mic: <path d="M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3" />,
  micOff: <path d="M15 9.4V6a3 3 0 00-5.7-1.3M9 9v3a3 3 0 004.6 2.5M5 11a7 7 0 0011.3 5.5M19 11a7 7 0 01-.5 2.6M12 18v3M4 4l16 16" />,
  cam: <path d="M15 10l4.5-2.5v9L15 14M4 7h11v10H4z" />,
  camOff: <path d="M15 10l4.5-2.5v9L15 14M8 7h7v7M4 7v10h11M4 4l16 16" />,
  screen: <path d="M3 5h18v11H3zM8 20h8M12 16v4M12 13V8M9.5 10.5L12 8l2.5 2.5" />,
  page: <path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 15.5h5M10 8.5h2" />,
};
function RoundButton({ on, onClick, label, icon, dark, hideOnSmall }: { on: boolean; onClick: () => void; label: string; icon: string; dark?: boolean; hideOnSmall?: boolean }) {
  return (
    <button onClick={onClick} aria-pressed={on} aria-label={label} className={`${hideOnSmall ? 'hidden sm:flex' : 'flex'} flex-col items-center gap-1 group`}>
      <span className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
        dark ? (on ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-[#b03a2e] text-white')
          : (on ? 'bg-white border border-slate-200 text-primary hover:bg-slate-50' : icon === 'micOff' || icon === 'camOff' ? 'bg-[#b03a2e] text-white' : 'bg-white border border-slate-200 text-slate-500 hover:bg-slate-50')}`}>
        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">{ICONS[icon]}</svg>
      </span>
      {!dark && <span className="text-[11px] font-medium text-slate-600">{label}</span>}
    </button>
  );
}

function useElapsed(since: string | null | undefined) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (!since) return '0:00';
  const s = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}
const fmtHours = (sec: number) => { const h = sec / 3600; return h >= 1 ? `${h.toFixed(h >= 10 ? 0 : 1)} hours` : `${Math.round(sec / 60)} minutes`; };

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-[#f7f3ea] text-primary">
      <header className="h-14 px-4 sm:px-6 flex items-center border-b border-slate-200 bg-white/70">
        <Link href="/" className="flex items-center gap-2 font-display font-bold"><span className="w-8 h-8 rounded-lg logo-tile flex items-center justify-center flex-shrink-0"><LogoMark size={16} /></span>AdmitsOnly</Link>
      </header>
      {children}
    </div>
  );
}
function Centered({ children }: { children: ReactNode }) { return <div className="min-h-[70dvh] flex items-center justify-center px-6">{children}</div>; }

function Problem({ kind, id, role, onRejoin }: { kind: string; id: string; role?: string; onRejoin?: () => void }) {
  const home = role === 'tutor' ? '/educator' : '/dashboard/sessions';
  const copy: Record<string, [string, string]> = {
    notfound: ['This session isn’t available', 'The link may be incomplete, or this session belongs to another account. Ask your tutor for a fresh invite link.'],
    ended: ['This session has ended', role === 'tutor' ? 'The lesson page is ready for your review.' : 'Your tutor will share the lesson page when it’s ready. You’ll find it under Tutor Sessions.'],
    full: ['This room is full', 'Ask your tutor about a group session.'],
    left: ['You left the session', 'You can rejoin while it’s still going.'],
    error: ['Something went wrong', 'Refresh the page to try again.'],
  };
  const [title, body] = copy[kind] || copy.error;
  return (
    <Centered>
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-bold font-display">{title}</h1>
        <p className="text-slate-600 mt-2">{body}</p>
        <div className="mt-6 flex justify-center gap-2 flex-wrap">
          {onRejoin && <button onClick={onRejoin} className="btn-primary text-sm !px-5 !py-2.5">Rejoin</button>}
          {kind === 'ended' && role === 'tutor' && <Link href={`/room/${id}/notes`} className="btn-primary text-sm !px-5 !py-2.5">Review the lesson page</Link>}
          <Link href={home} className="btn-secondary text-sm !px-5 !py-2.5">Back to your notebook</Link>
        </div>
      </div>
    </Centered>
  );
}
