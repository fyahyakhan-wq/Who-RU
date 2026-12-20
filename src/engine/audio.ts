import type { GameSettings, MapId, WeatherMode } from '../types/game';

type SurfaceKind = 'wood' | 'metal' | 'sand';
type SampleKey =
  | 'footstep_wood'
  | 'footstep_metal'
  | 'footstep_sand'
  | 'ship_bell'
  | 'ocean_hull_ambience'
  | 'storm_ambience'
  | 'sub_sonar_ambience';

function resolveAudioAsset(relPath: string): string {
  const base =
    typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${relPath.replace(/^\/+/, '')}`;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambientRunning = false;
  private ambientKey: string | null = null;
  private ambientNodes: AudioNode[] = [];
  private settings: GameSettings | null = null;
  private sampleCache = new Map<SampleKey, AudioBuffer>();
  private loadingSamples = new Set<SampleKey>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();

        const limiter = this.ctx.createDynamicsCompressor();
        limiter.threshold.setValueAtTime(-12, this.ctx.currentTime);
        limiter.knee.setValueAtTime(18, this.ctx.currentTime);
        limiter.ratio.setValueAtTime(8, this.ctx.currentTime);
        limiter.attack.setValueAtTime(0.005, this.ctx.currentTime);
        limiter.release.setValueAtTime(0.15, this.ctx.currentTime);

        this.sfxGain.connect(this.masterGain);
        this.musicGain.connect(this.masterGain);
        this.masterGain.connect(limiter);
        limiter.connect(this.ctx.destination);
        this.applySettings();
        this.preloadFoleySamples();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private preloadFoleySamples() {
    const keys: SampleKey[] = [
      'footstep_wood',
      'footstep_metal',
      'footstep_sand',
      'ship_bell',
      'ocean_hull_ambience',
      'storm_ambience',
      'sub_sonar_ambience',
    ];
    keys.forEach((k) => {
      void this.loadSample(k);
    });
  }

  private async loadSample(key: SampleKey): Promise<AudioBuffer | null> {
    const cached = this.sampleCache.get(key);
    if (cached) return cached;
    if (!this.ctx || this.loadingSamples.has(key)) return null;
    this.loadingSamples.add(key);
    try {
      const res = await fetch(resolveAudioAsset(`assets/audio/${key}.wav`));
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(arr);
      this.sampleCache.set(key, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      this.loadingSamples.delete(key);
    }
  }

  public updateSettings(settings: GameSettings) {
    this.settings = settings;
    this.applySettings();
  }

  private applySettings() {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain || !this.settings) return;
    const now = this.ctx.currentTime;
    const clamp01 = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.7);
    const master = this.settings.muted ? 0 : clamp01(this.settings.masterVolume);
    this.masterGain.gain.setTargetAtTime(master, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(clamp01(this.settings.sfxVolume), now, 0.05);
    this.musicGain.gain.setTargetAtTime(clamp01(this.settings.musicVolume), now, 0.05);
  }

  public playSplashChime() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const freqs = [220, 329.63, 440, 554.37, 659.25];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.09 + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 1.4);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 1.5);
    });
  }

  public playUiClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.06);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playFlashlightClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.03);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  public playFuelPour() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const baseFreq = 185 + Math.random() * 140;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, now + 0.075);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playFootstep(surface: SurfaceKind | boolean = 'wood', sprinting = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const kind: SurfaceKind =
      typeof surface === 'boolean' ? (surface ? 'wood' : 'metal') : surface;
    const sampleKey: SampleKey =
      kind === 'metal'
        ? 'footstep_metal'
        : kind === 'sand'
          ? 'footstep_sand'
          : 'footstep_wood';

    const buf = this.sampleCache.get(sampleKey);
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = (sprinting ? 1.06 : 0.96) + (Math.random() - 0.5) * 0.14;
      const g = ctx.createGain();
      g.gain.value = sprinting ? 0.34 : 0.24;
      src.connect(g);
      g.connect(this.sfxGain);
      src.start();
      return;
    }

    // Immediate zero-latency procedural fallback while WAV decodes
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'wood' ? 'triangle' : 'sine';
    const baseFreq =
      kind === 'metal'
        ? 195 + Math.random() * 30
        : kind === 'sand'
          ? 85 + Math.random() * 20
          : 115 + Math.random() * 25;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.07);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playKnifeSting() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    const gain2 = ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(1400, now);
    osc1.frequency.exponentialRampToValueAtTime(2600, now + 0.15);
    osc1.frequency.exponentialRampToValueAtTime(900, now + 0.6);
    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.linearRampToValueAtTime(0.14, now + 0.05);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(95, now);
    osc2.frequency.exponentialRampToValueAtTime(38, now + 0.9);
    gain2.gain.setValueAtTime(0.28, now);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

    osc1.connect(gain1);
    osc2.connect(gain2);
    gain1.connect(this.sfxGain);
    gain2.connect(this.sfxGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.7);
    osc2.stop(now + 1.0);
  }

  public playShipBell() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const bellBuf = this.sampleCache.get('ship_bell');
    if (bellBuf) {
      const src = ctx.createBufferSource();
      src.buffer = bellBuf;
      const g = ctx.createGain();
      g.gain.value = 0.55;
      src.connect(g);
      g.connect(this.sfxGain);
      src.start();
      return;
    }

    const now = ctx.currentTime;
    const partials = [587.33, 1174.66, 1760, 2489];
    partials.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.22 / (i + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.6);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 1.65);
    });
  }

  public playTaskComplete() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.14, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.25);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.28);
    });
  }

  public playAlarm() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, now + i * 0.25);
      osc.frequency.linearRampToValueAtTime(640, now + i * 0.25 + 0.12);
      gain.gain.setValueAtTime(0.09, now + i * 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.25 + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + i * 0.25);
      osc.stop(now + i * 0.25 + 0.24);
    }
  }

  public startOceanAmbience(mapId: MapId = 'sovereign', weatherMode: WeatherMode = 'clear') {
    const targetSample: SampleKey =
      mapId === 'submersible'
        ? 'sub_sonar_ambience'
        : weatherMode === 'storm' || weatherMode === 'rain'
          ? 'storm_ambience'
          : 'ocean_hull_ambience';

    if (this.ambientRunning && this.ambientKey === targetSample) return;
    if (this.ambientRunning) {
      this.stopOceanAmbience();
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    this.ambientRunning = true;
    this.ambientKey = targetSample;

    const cached = this.sampleCache.get(targetSample);
    if (cached) {
      const src = ctx.createBufferSource();
      src.buffer = cached;
      src.loop = true;
      const g = ctx.createGain();
      g.gain.value = 0.26;
      src.connect(g);
      g.connect(this.musicGain);
      src.start();
      this.ambientNodes = [src, g];
      return;
    }

    // Immediate procedural surf bed while high-res stereo WAV loads async
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.25;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.16;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const waveGain = ctx.createGain();
    waveGain.gain.value = 0.18;

    noise.connect(filter);
    filter.connect(waveGain);
    waveGain.connect(this.musicGain);

    const drone = ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = 54;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.04;
    drone.connect(droneGain);
    droneGain.connect(this.musicGain);

    noise.start();
    lfo.start();
    drone.start();

    this.ambientNodes = [noise, lfo, drone, filter, lfoGain, waveGain, droneGain];

    void this.loadSample(targetSample).then((loaded) => {
      if (!loaded || !this.ambientRunning || this.ambientKey !== targetSample || !this.ctx || !this.musicGain) {
        return;
      }
      this.stopOceanAmbience();
      this.ambientRunning = true;
      this.ambientKey = targetSample;
      const src = this.ctx.createBufferSource();
      src.buffer = loaded;
      src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = 0.26;
      src.connect(g);
      g.connect(this.musicGain);
      src.start();
      this.ambientNodes = [src, g];
    });
  }

  public stopOceanAmbience() {
    this.ambientRunning = false;
    this.ambientKey = null;
    this.ambientNodes.forEach((n) => {
      try {
        if ('stop' in n && typeof (n as AudioScheduledSourceNode).stop === 'function') {
          (n as AudioScheduledSourceNode).stop();
        }
        n.disconnect();
      } catch {
        // ignore
      }
    });
    this.ambientNodes = [];
  }
}

export const soundEngine = new SoundEngine();
