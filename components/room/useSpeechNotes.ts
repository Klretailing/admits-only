import { useEffect, useRef, useState } from 'react';

/* Turns this person's own speech into text lines for the lesson page, using
   the browser's built-in speech recognition (Chrome, Edge and Safari; the
   browser's speech service does the recognition). Only final sentences are
   kept, they're sent in small batches every few seconds, and nothing is
   heard while the microphone is muted, the page is paused, or this person
   hasn't agreed to the lesson page. No audio is sent to AdmitsOnly. */

type SR = { start(): void; stop(): void; abort(): void; continuous: boolean; interimResults: boolean; lang: string;
  onresult: ((e: any) => void) | null; onend: (() => void) | null; onerror: ((e: any) => void) | null };

export function speechSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

export function useSpeechNotes({ roomId, roomKey, peerId, active }: { roomId: string; roomKey: string; peerId: string; active: boolean }) {
  const [status, setStatus] = useState<'off' | 'listening' | 'unsupported' | 'blocked'>(speechSupported() ? 'off' : 'unsupported');
  const buf = useRef<{ text: string; t: number }[]>([]);
  const recRef = useRef<SR | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Ctor || !active) { recRef.current?.abort(); recRef.current = null; if (Ctor) setStatus((s) => (s === 'blocked' ? s : 'off')); return; }
    let stopped = false, backoff = 300;
    const rec: SR = new Ctor();
    rec.continuous = true; rec.interimResults = false;
    rec.lang = navigator.language || 'en-US';
    rec.onresult = (e: any) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) { const text = String(r[0]?.transcript || '').trim(); if (text) buf.current.push({ text, t: Date.now() }); }
      }
      backoff = 300;
    };
    rec.onerror = (e: any) => { if (e?.error === 'not-allowed' || e?.error === 'service-not-allowed') { stopped = true; setStatus('blocked'); } };
    // recognition stops by itself after silence; keep it going while active
    rec.onend = () => { if (!stopped && activeRef.current) setTimeout(() => { try { rec.start(); } catch { /* already started */ } }, backoff = Math.min(backoff * 2, 5000)); };
    try { rec.start(); setStatus('listening'); } catch { setStatus('blocked'); }
    recRef.current = rec;
    return () => { stopped = true; rec.onend = null; try { rec.abort(); } catch { /* ignore */ } };
  }, [active]);

  // send what was said every 8 seconds
  useEffect(() => {
    const send = () => {
      const lines = buf.current.splice(0, buf.current.length);
      if (!lines.length) return;
      fetch(`/api/rooms/${roomId}/transcript`, {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json', ...(roomKey ? { 'x-room-key': roomKey } : {}) },
        body: JSON.stringify({ peerId, lines }),
      }).catch(() => {});
    };
    const t = setInterval(send, 8000);
    return () => { clearInterval(t); send(); };
  }, [roomId, roomKey, peerId]);

  return status;
}
