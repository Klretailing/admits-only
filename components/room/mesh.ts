/* ══════════════════════════════════════════════════════════════════════
   The video connection between everyone in a room.

   Each browser connects directly to each other browser (a small mesh: a
   tutor and up to three students). Our server only relays the few
   handshake messages needed to get there (/api/rooms/[id]/signal); the
   audio and video go straight between the browsers, which keeps quality
   high, delay low, and our cost near zero.

   Handshakes use the standard "perfect negotiation" pattern: either side
   may start, and if both start at once the "polite" side (the one with the
   smaller peer id) yields. Screen sharing swaps the outgoing video track in
   place, so it needs no new handshake.
   ══════════════════════════════════════════════════════════════════════ */

/** What every poll reports about the room. siteOn: lesson pages aren't paused site-wide by an admin. */
export interface RoomState { status: string; notesOn: boolean; pageStatus: string; pageUpdatedAt: string | null; siteOn: boolean }
export interface PeerInfo { peerId: string; userId: string; role: 'tutor' | 'student'; name: string; notesConsent: boolean }
export interface Remote { peerId: string; name: string; role: 'tutor' | 'student'; stream: MediaStream | null; state: string; quality: 'good' | 'fair' | 'poor' | null }

type Conn = { pc: RTCPeerConnection; polite: boolean; makingOffer: boolean; ignoreOffer: boolean; stream: MediaStream | null; info: PeerInfo; quality: Remote['quality'] };

export class Mesh {
  private conns = new Map<string, Conn>();
  private after = 0;
  private stopped = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private statsTimer: ReturnType<typeof setInterval> | null = null;
  private videoTrack: MediaStreamTrack | null;
  private audioTrack: MediaStreamTrack | null;
  private sharing = false;

  constructor(
    private roomId: string,
    private key: string,
    readonly peerId: string,
    private ice: RTCIceServer[],
    local: MediaStream,
    private onChange: (remotes: Remote[], room: RoomState, peers: PeerInfo[]) => void,
  ) {
    this.videoTrack = local.getVideoTracks()[0] || null;
    this.audioTrack = local.getAudioTracks()[0] || null;
  }

  private headers() { return { 'Content-Type': 'application/json', ...(this.key ? { 'x-room-key': this.key } : {}) }; }

  private async send(to: string, kind: string, payload: unknown) {
    await fetch(`/api/rooms/${this.roomId}/signal`, { method: 'POST', headers: this.headers(), body: JSON.stringify({ from: this.peerId, to, kind, payload }) }).catch(() => {});
  }

  start() {
    const loop = async () => {
      if (this.stopped) return;
      let delay = 1500;
      try {
        const r = await fetch(`/api/rooms/${this.roomId}/signal?peer=${this.peerId}&after=${this.after}`, { headers: this.headers() });
        if (r.ok) {
          const d = await r.json();
          for (const s of d.signals as { id: number; from: string; kind: string; payload: any }[]) {
            this.after = Math.max(this.after, s.id);
            await this.handle(s.from, s.kind, s.payload);
          }
          this.sync(d.peers as PeerInfo[]);
          this.emit(d.room, d.peers);
          const settling = Array.from(this.conns.values()).some((c) => c.pc.connectionState !== 'connected');
          delay = d.signals.length || settling ? 600 : 1500;
        } else if (r.status === 404 || r.status === 403) { delay = 4000; }
      } catch { delay = 2500; }
      this.timer = setTimeout(loop, delay);
    };
    loop();
    this.statsTimer = setInterval(() => this.measure(), 3000);
  }

  private lastRoom: RoomState = { status: 'open', notesOn: true, pageStatus: 'none', pageUpdatedAt: null, siteOn: true };
  private lastPeers: PeerInfo[] = [];
  private emit(room?: RoomState, peers?: PeerInfo[]) {
    if (room) this.lastRoom = room;
    if (peers) this.lastPeers = peers;
    this.onChange(Array.from(this.conns.values()).map((c) => ({ peerId: c.info.peerId, name: c.info.name, role: c.info.role, stream: c.stream, state: c.pc.connectionState, quality: c.quality })), this.lastRoom, this.lastPeers);
  }

  private sync(peers: PeerInfo[]) {
    const ids = new Set(peers.map((p) => p.peerId));
    // One side starts each connection (the larger peer id); the other answers.
    for (const p of peers) {
      if (p.peerId === this.peerId) continue;
      const c = this.conns.get(p.peerId);
      if (c) c.info = p; else if (this.peerId > p.peerId) this.ensure(p, true);
    }
    for (const id of Array.from(this.conns.keys())) if (!ids.has(id)) this.close(id);
  }

  private ensure(info: PeerInfo, initiator: boolean): Conn {
    const have = this.conns.get(info.peerId);
    if (have) { if (info.userId) have.info = info; return have; }
    const pc = new RTCPeerConnection({ iceServers: this.ice });
    const c: Conn = { pc, polite: this.peerId < info.peerId, makingOffer: false, ignoreOffer: false, stream: null, info, quality: null };
    this.conns.set(info.peerId, c);
    // The starting side opens one audio and one video channel, always both, so
    // a camera turned on later needs no new handshake. The answering side
    // fills the channels the offer created (see handle()).
    if (initiator) {
      pc.addTransceiver(this.audioTrack || 'audio', { direction: 'sendrecv' });
      pc.addTransceiver(this.videoTrack || 'video', { direction: 'sendrecv' });
    }
    pc.onnegotiationneeded = async () => {
      try { c.makingOffer = true; await pc.setLocalDescription(); await this.send(info.peerId, 'offer', pc.localDescription); }
      catch { /* retried on the next negotiationneeded */ } finally { c.makingOffer = false; }
    };
    pc.onicecandidate = (e) => { if (e.candidate) this.send(info.peerId, 'ice', e.candidate.toJSON()); };
    pc.ontrack = (e) => {
      if (!c.stream) c.stream = new MediaStream();
      if (!c.stream.getTracks().includes(e.track)) c.stream.addTrack(e.track);
      this.emit();
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') pc.restartIce();
      if (pc.connectionState === 'connected') this.capBitrate(pc);
      this.emit();
    };
    return c;
  }

  private async handle(from: string, kind: string, payload: any) {
    if (kind === 'bye') { this.close(from); return; }
    const known = this.lastPeers.find((p) => p.peerId === from);
    const c = this.conns.get(from) || this.ensure(known || { peerId: from, userId: '', role: 'student', name: '', notesConsent: false }, false);
    const pc = c.pc;
    try {
      if (kind === 'offer' || kind === 'answer') {
        const collision = kind === 'offer' && (c.makingOffer || pc.signalingState !== 'stable');
        c.ignoreOffer = !c.polite && collision;
        if (c.ignoreOffer) return;
        await pc.setRemoteDescription(payload);
        if (kind === 'offer') {
          // put our camera and microphone on the channels the offer opened
          for (const t of pc.getTransceivers()) {
            const k = t.receiver.track.kind;
            if (t.direction === 'recvonly' || t.direction === 'inactive') t.direction = 'sendrecv';
            if (!t.sender.track) await t.sender.replaceTrack(k === 'video' ? this.videoTrack : this.audioTrack).catch(() => {});
          }
          await pc.setLocalDescription();
          await this.send(from, 'answer', pc.localDescription);
        }
      } else if (kind === 'ice') {
        try { await pc.addIceCandidate(payload); } catch (e) { if (!c.ignoreOffer) throw e; }
      }
    } catch { /* a stale or out-of-order message; the next one recovers */ }
  }

  private async capBitrate(pc: RTCPeerConnection) {
    for (const s of pc.getSenders()) {
      if (s.track?.kind !== 'video') continue;
      const p = s.getParameters();
      if (!p.encodings?.length) continue;
      p.encodings[0].maxBitrate = this.sharing ? 2_500_000 : 1_200_000;
      await s.setParameters(p).catch(() => {});
    }
  }

  private async measure() {
    for (const c of Array.from(this.conns.values())) {
      if (c.pc.connectionState !== 'connected') { c.quality = null; continue; }
      try {
        const stats = await c.pc.getStats();
        let rtt = 0, lost = 0, recv = 0;
        stats.forEach((s: any) => {
          if (s.type === 'candidate-pair' && s.state === 'succeeded' && s.nominated) rtt = s.currentRoundTripTime || rtt;
          if (s.type === 'inbound-rtp' && s.kind === 'video') { lost += s.packetsLost || 0; recv += s.packetsReceived || 0; }
        });
        const loss = recv ? lost / (lost + recv) : 0;
        c.quality = rtt > 0.4 || loss > 0.08 ? 'poor' : rtt > 0.2 || loss > 0.03 ? 'fair' : 'good';
      } catch { c.quality = null; }
    }
    this.emit();
  }

  /** Swap the outgoing video (camera ↔ screen, or camera off with null). */
  async setVideoTrack(track: MediaStreamTrack | null, sharing = false) {
    this.videoTrack = track; this.sharing = sharing;
    for (const c of Array.from(this.conns.values())) {
      const t = c.pc.getTransceivers().find((x) => x.receiver.track.kind === 'video');
      await t?.sender.replaceTrack(track).catch(() => {});
      if (c.pc.connectionState === 'connected') this.capBitrate(c.pc);
    }
  }
  async setAudioTrack(track: MediaStreamTrack | null) {
    this.audioTrack = track;
    for (const c of Array.from(this.conns.values())) {
      const t = c.pc.getTransceivers().find((x) => x.receiver.track.kind === 'audio');
      await t?.sender.replaceTrack(track).catch(() => {});
    }
  }

  private close(id: string) {
    const c = this.conns.get(id);
    if (!c) return;
    c.pc.close();
    this.conns.delete(id);
    this.emit();
  }

  async stop() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.statsTimer) clearInterval(this.statsTimer);
    await Promise.all(Array.from(this.conns.keys()).map((id) => this.send(id, 'bye', {})));
    for (const id of Array.from(this.conns.keys())) this.close(id);
    await fetch(`/api/rooms/${this.roomId}/leave`, { method: 'POST', headers: this.headers(), body: JSON.stringify({ peerId: this.peerId }), keepalive: true }).catch(() => {});
  }
}
