export interface VoiceSignalMessage {
  type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice';
  targetId: string;
  fromId?: string;
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

interface PeerRecord {
  pc: RTCPeerConnection;
  makingOffer: boolean;
  ignoreOffer: boolean;
  polite: boolean;
  audioEl: HTMLAudioElement;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.miwifi.com:3478' },
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

class VoiceChatManager {
  private peers = new Map<string, PeerRecord>();
  private localStream: MediaStream | null = null;
  private localTrackIds = new Set<string>();
  private localId = '';
  private micEnabled = false;
  private audioCtx: AudioContext | null = null;
  private vadTimer: number | null = null;
  private lastSpeaking = false;

  private sendSignal: ((msg: VoiceSignalMessage) => void) | null = null;
  private sendMicState: ((enabled: boolean) => void) | null = null;
  private sendSpeaking: ((speaking: boolean) => void) | null = null;
  private onLocalSpeakingChange: ((speaking: boolean) => void) | null = null;
  private onMicChange: ((enabled: boolean) => void) | null = null;
  private onError: ((message: string) => void) | null = null;

  public configure(handlers: {
    sendSignal: (msg: VoiceSignalMessage) => void;
    sendMicState: (enabled: boolean) => void;
    sendSpeaking: (speaking: boolean) => void;
    onLocalSpeakingChange: (speaking: boolean) => void;
    onMicChange: (enabled: boolean) => void;
    onError: (message: string) => void;
  }) {
    this.sendSignal = handlers.sendSignal;
    this.sendMicState = handlers.sendMicState;
    this.sendSpeaking = handlers.sendSpeaking;
    this.onLocalSpeakingChange = handlers.onLocalSpeakingChange;
    this.onMicChange = handlers.onMicChange;
    this.onError = handlers.onError;
  }

  public isMicEnabled(): boolean {
    return this.micEnabled;
  }

  public async toggleMic(): Promise<boolean> {
    if (this.micEnabled) {
      this.disableMic();
      return false;
    }
    return this.enableMic();
  }

  public async enableMic(): Promise<boolean> {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        this.onError?.('Microphone requires HTTPS or localhost/LAN secure origin.');
        return false;
      }

      if (!this.localStream) {
        try {
          this.localStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          });
        } catch {
          this.localStream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: false,
          });
        }
        this.localTrackIds.clear();
        for (const t of this.localStream.getAudioTracks()) {
          this.localTrackIds.add(t.id);
        }
        this.startVad(this.localStream);
      }

      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = true;
      }

      // Upgrade existing audio transceiver cleanly (avoids duplicate senders/echo)
      const audioTrack = this.localStream.getAudioTracks()[0];
      if (audioTrack) {
        for (const [, rec] of this.peers.entries()) {
          const transceivers = rec.pc.getTransceivers?.() || [];
          const audioTr = transceivers.find(
            (tr) => tr.receiver?.track?.kind === 'audio' || tr.sender?.track?.kind === 'audio',
          );
          if (audioTr) {
            try {
              if (audioTr.direction !== 'sendrecv') {
                audioTr.direction = 'sendrecv';
              }
              if (audioTr.sender.track !== audioTrack) {
                await audioTr.sender.replaceTrack(audioTrack);
              }
            } catch {
              const hasSender = rec.pc.getSenders().some((s) => s.track && s.track.kind === 'audio');
              if (!hasSender) {
                rec.pc.addTrack(audioTrack, this.localStream);
              }
            }
          } else {
            const hasSender = rec.pc.getSenders().some((s) => s.track && s.track.kind === 'audio');
            if (!hasSender) {
              rec.pc.addTrack(audioTrack, this.localStream);
            }
          }
        }
      }

      this.micEnabled = true;
      this.onMicChange?.(true);
      this.sendMicState?.(true);
      return true;
    } catch {
      this.onError?.('Microphone permission denied or unavailable.');
      this.micEnabled = false;
      this.onMicChange?.(false);
      return false;
    }
  }

  public disableMic(): void {
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = false;
      }
    }
    this.micEnabled = false;
    this.lastSpeaking = false;
    this.onLocalSpeakingChange?.(false);
    this.sendSpeaking?.(false);
    this.onMicChange?.(false);
    this.sendMicState?.(false);
  }

  private startVad(stream: MediaStream): void {
    if (this.vadTimer !== null) {
      window.clearInterval(this.vadTimer);
      this.vadTimer = null;
    }
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!this.audioCtx) this.audioCtx = new Ctx();
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
      const source = this.audioCtx.createMediaStreamSource(stream);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      this.vadTimer = window.setInterval(() => {
        if (!this.micEnabled) {
          if (this.lastSpeaking) {
            this.lastSpeaking = false;
            this.onLocalSpeakingChange?.(false);
            this.sendSpeaking?.(false);
          }
          return;
        }
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        const speaking = rms > 0.028;
        if (speaking !== this.lastSpeaking) {
          this.lastSpeaking = speaking;
          this.onLocalSpeakingChange?.(speaking);
          this.sendSpeaking?.(speaking);
        }
      }, 140);
    } catch {
      // VAD is optional UI feedback; ignore if AudioContext restricted
    }
  }

  public syncPeers(peerIds: string[], localId: string): void {
    this.localId = localId;
    if (!localId) return;

    const targetSet = new Set(peerIds.filter((id) => id && id !== localId && !id.startsWith('bot_')));

    // Close removed peers
    for (const [peerId, rec] of this.peers.entries()) {
      if (!targetSet.has(peerId)) {
        rec.pc.close();
        rec.audioEl.srcObject = null;
        rec.audioEl.remove();
        this.peers.delete(peerId);
      }
    }

    // Create missing peers
    for (const peerId of targetSet) {
      if (!this.peers.has(peerId)) {
        this.createPeer(peerId);
      }
    }
  }

  private createPeer(peerId: string): PeerRecord {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.muted = false;
    audioEl.volume = 1;
    audioEl.setAttribute('playsinline', 'true');
    audioEl.style.display = 'none';
    document.body.appendChild(audioEl);

    const rec: PeerRecord = {
      pc,
      makingOffer: false,
      ignoreOffer: false,
      polite: this.localId > peerId,
      audioEl,
    };
    this.peers.set(peerId, rec);

    // Ensure bidirectional audio transceiver even before mic is enabled so we can hear peers
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        pc.addTrack(track, this.localStream);
      }
    } else {
      pc.addTransceiver('audio', { direction: 'recvonly' });
    }

    pc.onicecandidate = ({ candidate }) => {
      if (candidate) {
        this.sendSignal?.({
          type: 'rtc:ice',
          targetId: peerId,
          candidate: candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (event) => {
      if (!event.track || event.track.kind !== 'audio') return;
      if (peerId === this.localId || this.localTrackIds.has(event.track.id)) return;
      const incoming = event.streams[0];
      if (incoming && this.localStream && incoming.id === this.localStream.id) return;
      const stream = incoming || new MediaStream([event.track]);
      if (audioEl.srcObject !== stream) {
        audioEl.srcObject = stream;
        void audioEl.play().catch(() => {});
      }
    };

    pc.onnegotiationneeded = async () => {
      try {
        rec.makingOffer = true;
        await pc.setLocalDescription();
        if (pc.localDescription) {
          this.sendSignal?.({
            type: 'rtc:offer',
            targetId: peerId,
            description: pc.localDescription.toJSON(),
          });
        }
      } catch {
        // ignore transient negotiation errors
      } finally {
        rec.makingOffer = false;
      }
    };

    return rec;
  }

  public async handleSignal(msg: Record<string, unknown>): Promise<void> {
    const fromId = String(msg.fromId || '');
    if (!fromId || fromId === this.localId) return;

    let rec = this.peers.get(fromId);
    if (!rec) {
      rec = this.createPeer(fromId);
    }

    const type = String(msg.type || '');
    try {
      if (type === 'rtc:offer' || type === 'rtc:answer') {
        const description = msg.description as RTCSessionDescriptionInit | undefined;
        if (!description) return;

        const offerCollision =
          description.type === 'offer' &&
          (rec.makingOffer || rec.pc.signalingState !== 'stable');

        rec.ignoreOffer = !rec.polite && offerCollision;
        if (rec.ignoreOffer) return;

        await rec.pc.setRemoteDescription(description);
        if (description.type === 'offer') {
          await rec.pc.setLocalDescription();
          if (rec.pc.localDescription) {
            this.sendSignal?.({
              type: 'rtc:answer',
              targetId: fromId,
              description: rec.pc.localDescription.toJSON(),
            });
          }
        }
      } else if (type === 'rtc:ice') {
        const candidate = msg.candidate as RTCIceCandidateInit | undefined;
        if (candidate) {
          try {
            await rec.pc.addIceCandidate(candidate);
          } catch {
            if (!rec.ignoreOffer) {
              // ignore late ICE candidate race
            }
          }
        }
      }
    } catch {
      // ignore malformed or stale signaling packets
    }
  }

  public updatePeerDistances(
    localPos: { x: number; z: number },
    peerPositions: Record<string, { x: number; z: number }>,
    proximityEnabled: boolean,
  ): void {
    for (const [peerId, rec] of this.peers.entries()) {
      if (!proximityEnabled) {
        rec.audioEl.volume = 1;
        continue;
      }
      const p = peerPositions[peerId];
      if (!p) {
        rec.audioEl.volume = 0.25;
        continue;
      }
      const dist = Math.hypot(p.x - localPos.x, p.z - localPos.z);
      const vol = dist <= 3.5 ? 1 : Math.max(0, 1 - (dist - 3.5) / 14);
      rec.audioEl.volume = vol;
    }
  }

  public leaveAll(): void {
    this.disableMic();
    if (this.vadTimer !== null) {
      window.clearInterval(this.vadTimer);
      this.vadTimer = null;
    }
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
    for (const [, rec] of this.peers.entries()) {
      rec.pc.close();
      rec.audioEl.srcObject = null;
      rec.audioEl.remove();
    }
    this.peers.clear();
  }
}

export const voiceChat = new VoiceChatManager();
