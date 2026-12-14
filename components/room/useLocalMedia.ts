import { useCallback, useEffect, useRef, useState } from 'react';

/* This browser's camera, microphone and screen share.
   Turning the camera off really stops it (the camera light goes out), and
   turning it back on asks for it again. Muting keeps the microphone open
   but silent, so unmuting is instant. */

export interface LocalMedia {
  stream: MediaStream | null;
  error: string;
  micOn: boolean;
  camOn: boolean;
  sharing: boolean;
  level: number; // 0..1 microphone level, for the lobby meter
  devices: { mics: MediaDeviceInfo[]; cams: MediaDeviceInfo[] };
  start: () => Promise<void>;
  toggleMic: () => void;
  toggleCam: () => Promise<MediaStreamTrack | null>;
  startShare: () => Promise<MediaStreamTrack | null>;
  stopShare: () => MediaStreamTrack | null;
  useDevice: (kind: 'audio' | 'video', id: string) => Promise<MediaStreamTrack | null>;
  stopAll: () => void;
}

const VIDEO: MediaTrackConstraints = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } };
const AUDIO: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };

export function useLocalMedia(): LocalMedia {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState('');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [level, setLevel] = useState(0);
  const [devices, setDevices] = useState<LocalMedia['devices']>({ mics: [], cams: [] });
  const screenRef = useRef<MediaStreamTrack | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const camIdRef = useRef<string | undefined>(undefined);

  const listDevices = useCallback(async () => {
    const all = await navigator.mediaDevices.enumerateDevices().catch((): MediaDeviceInfo[] => []);
    setDevices({ mics: all.filter((d) => d.kind === 'audioinput'), cams: all.filter((d) => d.kind === 'videoinput') });
  }, []);

  const start = useCallback(async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) { setError('This browser can’t use a camera or microphone here.'); return; }
    let s: MediaStream | null = null;
    try { s = await navigator.mediaDevices.getUserMedia({ audio: AUDIO, video: VIDEO }); }
    catch {
      // no camera, or camera blocked: carry on with sound only
      try { s = await navigator.mediaDevices.getUserMedia({ audio: AUDIO }); setCamOn(false); }
      catch (e) {
        setError((e as DOMException)?.name === 'NotAllowedError'
          ? 'Your browser blocked the camera and microphone. Allow them in the address bar, then try again.'
          : 'No microphone was found. Plug one in, then try again.');
        return;
      }
    }
    streamRef.current = s; setStream(s); listDevices();
  }, [listDevices]);

  // microphone level for the lobby meter
  useEffect(() => {
    const track = stream?.getAudioTracks()[0];
    if (!track) return;
    let raf = 0;
    const Ctx = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext | undefined;
    if (!Ctx) return;
    const ctx = new Ctx();
    const src = ctx.createMediaStreamSource(new MediaStream([track]));
    const an = ctx.createAnalyser(); an.fftSize = 512; src.connect(an);
    const buf = new Uint8Array(an.fftSize);
    const tick = () => {
      an.getByteTimeDomainData(buf);
      let peak = 0; for (const v of Array.from(buf)) peak = Math.max(peak, Math.abs(v - 128));
      setLevel(Math.min(1, peak / 64));
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(raf); ctx.close().catch(() => {}); };
  }, [stream]);

  const toggleMic = useCallback(() => {
    const t = streamRef.current?.getAudioTracks()[0];
    if (!t) return;
    t.enabled = !t.enabled; setMicOn(t.enabled);
  }, []);

  const toggleCam = useCallback(async () => {
    const s = streamRef.current; if (!s) return null;
    const cur = s.getVideoTracks()[0];
    if (cur) { cur.stop(); s.removeTrack(cur); setCamOn(false); setStream(new MediaStream(s.getTracks())); streamRef.current = s; return null; }
    try {
      const v = await navigator.mediaDevices.getUserMedia({ video: { ...VIDEO, ...(camIdRef.current ? { deviceId: { exact: camIdRef.current } } : {}) } });
      const t = v.getVideoTracks()[0]; s.addTrack(t); setCamOn(true); setStream(new MediaStream(s.getTracks())); return t;
    } catch { setError('The camera couldn’t be turned on.'); return null; }
  }, []);

  const startShare = useCallback(async () => {
    try {
      const d = await (navigator.mediaDevices as any).getDisplayMedia({ video: { frameRate: { ideal: 15, max: 30 } }, audio: false });
      const t: MediaStreamTrack = d.getVideoTracks()[0];
      screenRef.current = t; setSharing(true); return t;
    } catch { return null; }
  }, []);
  const stopShare = useCallback(() => {
    screenRef.current?.stop(); screenRef.current = null; setSharing(false);
    return streamRef.current?.getVideoTracks()[0] || null;
  }, []);

  const useDevice = useCallback(async (kind: 'audio' | 'video', id: string) => {
    const s = streamRef.current; if (!s) return null;
    try {
      const n = await navigator.mediaDevices.getUserMedia(kind === 'audio' ? { audio: { ...AUDIO, deviceId: { exact: id } } } : { video: { ...VIDEO, deviceId: { exact: id } } });
      const t = kind === 'audio' ? n.getAudioTracks()[0] : n.getVideoTracks()[0];
      const old = kind === 'audio' ? s.getAudioTracks()[0] : s.getVideoTracks()[0];
      if (old) { t.enabled = old.enabled; old.stop(); s.removeTrack(old); }
      s.addTrack(t); if (kind === 'video') { camIdRef.current = id; setCamOn(true); }
      setStream(new MediaStream(s.getTracks()));
      return t;
    } catch { setError('That device couldn’t be used.'); return null; }
  }, []);

  const stopAll = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    screenRef.current?.stop();
  }, []);
  useEffect(() => () => { streamRef.current?.getTracks().forEach((t) => t.stop()); screenRef.current?.stop(); }, []);

  return { stream, error, micOn, camOn, sharing, level, devices, start, toggleMic, toggleCam, startShare, stopShare, useDevice, stopAll };
}
