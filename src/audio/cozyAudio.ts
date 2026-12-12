import { AudioMixSettings, MusicTrackId } from '../types/game';

interface MusicTrackDef {
  id: MusicTrackId;
  label: string;
  tempoMs: number;
  chords: number[][];
}

const TRACKS: Record<MusicTrackId, MusicTrackDef> = {
  fireside: {
    id: 'fireside',
    label: 'Fireside Nocturne',
    tempoMs: 3600,
    chords: [
      [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
      [146.83, 220.0, 261.63, 329.63, 349.23], // Dm9
      [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
      [116.54, 174.61, 220.0, 261.63, 293.66], // Bbmaj7#11-ish warm
    ],
  },
  rainCedar: {
    id: 'rainCedar',
    label: 'Rain on Cedar',
    tempoMs: 4000,
    chords: [
      [164.81, 246.94, 293.66, 369.99, 440.0], // Em11
      [130.81, 196.0, 246.94, 293.66, 392.0], // Cmaj9
      [196.0, 246.94, 293.66, 369.99, 440.0], // Gmaj9
      [146.83, 220.0, 277.18, 329.63, 392.0], // D6/9
    ],
  },
  midnightLibrary: {
    id: 'midnightLibrary',
    label: 'Velvet Pages',
    tempoMs: 4200,
    chords: [
      [138.59, 207.65, 246.94, 311.13, 369.99], // C#m11 soft
      [110.0, 164.81, 207.65, 246.94, 329.63], // Amaj9
      [123.47, 185.0, 233.08, 277.18, 369.99], // B6/9
      [164.81, 207.65, 246.94, 311.13, 369.99], // Emaj9
    ],
  },
};

export const MUSIC_TRACK_LIST: { id: MusicTrackId; label: string }[] = [
  { id: 'fireside', label: TRACKS.fireside.label },
  { id: 'rainCedar', label: TRACKS.rainCedar.label },
  { id: 'midnightLibrary', label: TRACKS.midnightLibrary.label },
];

export class CozyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private fireGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicDelay: DelayNode | null = null;
  private sfxGain: GainNode | null = null;

  private crackleTimer: number | null = null;
  private musicTimer: number | null = null;
  private chordIndex = 0;

  private fireProximity = 0.85;
  private rainProximity = 0.45;
  private fireStokeBoost = 0;

  private settings: AudioMixSettings = {
    muted: false,
    masterVolume: 0.78,
    fireVolume: 0.72,
    rainVolume: 0.65,
    musicVolume: 0.55,
    musicEnabled: true,
    trackId: 'fireside',
  };

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    const now = this.ctx.currentTime;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.settings.muted ? 0 : this.settings.masterVolume, now);
    this.masterGain.connect(this.ctx.destination);

    this.fireGain = this.ctx.createGain();
    this.fireGain.gain.setValueAtTime(0.001, now);
    this.fireGain.connect(this.masterGain);

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.setValueAtTime(0.001, now);
    this.rainGain.connect(this.masterGain);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.setValueAtTime(
      this.settings.musicEnabled ? this.settings.musicVolume * 0.45 : 0.0001,
      now,
    );

    // Warm tape-style stereo feedback delay for ambient music
    const musicLowpass = this.ctx.createBiquadFilter();
    musicLowpass.type = 'lowpass';
    musicLowpass.frequency.setValueAtTime(1750, now);

    this.musicDelay = this.ctx.createDelay(1.5);
    this.musicDelay.delayTime.setValueAtTime(0.42, now);
    const feedback = this.ctx.createGain();
    feedback.gain.setValueAtTime(0.36, now);
    const delayFilter = this.ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.setValueAtTime(1100, now);

    this.musicGain.connect(musicLowpass);
    musicLowpass.connect(this.masterGain);
    musicLowpass.connect(this.musicDelay);
    this.musicDelay.connect(delayFilter);
    delayFilter.connect(feedback);
    feedback.connect(this.musicDelay);
    delayFilter.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.setValueAtTime(0.5, now);
    this.sfxGain.connect(this.masterGain);

    this.startFireBed();
    this.startRainBed();
    this.startMusicLoop();
    this.applyVolumes();
  }

  private createNoiseBuffer(seconds: number, pink: boolean): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (!pink) {
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    // Paul Kellet's refined pink noise filter
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private startFireBed(): void {
    if (!this.ctx || !this.fireGain) return;
    const noiseBuf = this.createNoiseBuffer(4, true);

    // Deep cozy hearth rumble
    const rumbleSrc = this.ctx.createBufferSource();
    rumbleSrc.buffer = noiseBuf;
    rumbleSrc.loop = true;

    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 240;

    const rumbleGain = this.ctx.createGain();
    rumbleGain.gain.value = 0.72;

    rumbleSrc.connect(lowpass);
    lowpass.connect(rumbleGain);
    rumbleGain.connect(this.fireGain);
    rumbleSrc.start();

    // Soft flame breath
    const flameSrc = this.ctx.createBufferSource();
    flameSrc.buffer = noiseBuf;
    flameSrc.loop = true;

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 520;
    bandpass.Q.value = 0.7;

    const flameGain = this.ctx.createGain();
    flameGain.gain.value = 0.22;

    flameSrc.connect(bandpass);
    bandpass.connect(flameGain);
    flameGain.connect(this.fireGain);
    flameSrc.start();

    // Randomized wood crackle & pop scheduler
    const scheduleCrackle = () => {
      if (!this.ctx || !this.fireGain) return;
      if (!this.settings.muted && this.ctx.state === 'running') {
        this.triggerCracklePop();
      }
      const nextDelay = 110 + Math.random() * (this.fireStokeBoost > 0.1 ? 220 : 520);
      this.crackleTimer = window.setTimeout(scheduleCrackle, nextDelay);
    };
    scheduleCrackle();
  }

  private triggerCracklePop(): void {
    if (!this.ctx || !this.fireGain) return;
    const now = this.ctx.currentTime;
    const dur = 0.018 + Math.random() * 0.032;
    const buf = this.createNoiseBuffer(dur, false);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400 + Math.random() * 2800;
    filter.Q.value = 2.5 + Math.random() * 3.5;

    const env = this.ctx.createGain();
    const amp = (0.06 + Math.random() * 0.14) * (1 + this.fireStokeBoost * 0.9);
    env.gain.setValueAtTime(0.001, now);
    env.gain.exponentialRampToValueAtTime(amp, now + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.fireGain);
    src.start(now);
    src.stop(now + dur + 0.01);
  }

  private startRainBed(): void {
    if (!this.ctx || !this.rainGain) return;
    const noiseBuf = this.createNoiseBuffer(5, true);

    const src = this.ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;

    // Window-glass muffled rain sheen
    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 1450;

    const highpass = this.ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 260;

    const g = this.ctx.createGain();
    g.gain.value = 0.36;

    src.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(g);
    g.connect(this.rainGain);
    src.start();
  }

  private startMusicLoop(): void {
    if (this.musicTimer) window.clearTimeout(this.musicTimer);

    const playNextChord = () => {
      const track = TRACKS[this.settings.trackId];
      if (this.ctx && this.musicGain && this.settings.musicEnabled && !this.settings.muted && this.ctx.state === 'running') {
        const chord = track.chords[this.chordIndex % track.chords.length];
        this.chordIndex = (this.chordIndex + 1) % track.chords.length;
        this.playWarmChord(chord, track.tempoMs / 1000);
      }
      this.musicTimer = window.setTimeout(playNextChord, track.tempoMs);
    };

    // Start gently after a tiny delay
    this.musicTimer = window.setTimeout(playNextChord, 400);
  }

  private playWarmChord(freqs: number[], durationSec: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;

    freqs.forEach((freq, idx) => {
      if (!this.ctx || !this.musicGain) return;
      const start = now + idx * 0.14;
      const osc = this.ctx.createOscillator();
      const subOsc = this.ctx.createOscillator();
      osc.type = 'sine';
      subOsc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      subOsc.frequency.setValueAtTime(freq * 2, start);

      const noteGain = this.ctx.createGain();
      const peak = idx === 0 ? 0.11 : 0.065;
      noteGain.gain.setValueAtTime(0.0001, start);
      noteGain.gain.linearRampToValueAtTime(peak, start + 0.38);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec * 1.15);

      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.14;

      osc.connect(noteGain);
      subOsc.connect(subGain);
      subGain.connect(noteGain);
      noteGain.connect(this.musicGain);

      osc.start(start);
      subOsc.start(start);
      osc.stop(start + durationSec * 1.2 + 0.05);
      subOsc.stop(start + durationSec * 1.2 + 0.05);
    });
  }

  public updateSpatialProximity(playerX: number, playerZ: number, dt: number): void {
    // Fireplace is at (-6.4, 0)
    const distFire = Math.hypot(playerX - -6.4, playerZ - 0);
    // Rainy window nook is centered around (4.5, 5.8)
    const distRain = Math.hypot(playerX - 4.5, playerZ - 5.8);

    this.fireProximity = Math.max(0.28, Math.min(1.25, 1.35 - distFire * 0.095));
    this.rainProximity = Math.max(0.22, Math.min(1.3, 1.4 - distRain * 0.11));
    this.fireStokeBoost = Math.max(0, this.fireStokeBoost - dt * 0.25);

    this.applyVolumes();
  }

  public updateSettings(patch: Partial<AudioMixSettings>): AudioMixSettings {
    const prevTrack = this.settings.trackId;
    this.settings = { ...this.settings, ...patch };
    this.applyVolumes();
    if (patch.trackId && patch.trackId !== prevTrack) {
      this.chordIndex = 0;
      this.startMusicLoop();
    }
    return this.settings;
  }

  public getSettings(): AudioMixSettings {
    return { ...this.settings };
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.settings.muted ? 0 : this.settings.masterVolume,
        now,
        0.08,
      );
    }
    if (this.fireGain) {
      const target = this.settings.fireVolume * this.fireProximity * (1 + this.fireStokeBoost * 0.55) * 0.55;
      this.fireGain.gain.setTargetAtTime(target, now, 0.12);
    }
    if (this.rainGain) {
      const target = this.settings.rainVolume * this.rainProximity * 0.55;
      this.rainGain.gain.setTargetAtTime(target, now, 0.12);
    }
    if (this.musicGain) {
      const target = this.settings.musicEnabled ? this.settings.musicVolume * 0.45 : 0.0001;
      this.musicGain.gain.setTargetAtTime(target, now, 0.15);
    }
  }

  public playPageTurn(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.16;
    const src = this.ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(dur, true);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(2800, now + dur);
    filter.Q.value = 1.6;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.28, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public playLampSwitch(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.035);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.18, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playWoodFootstep(onRug: boolean): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const baseFreq = onRug ? 82 : 118;
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 14, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.065);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(onRug ? 0.05 : 0.09, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playClockChime(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const notes = [392.0, 329.63, 293.66, 196.0];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + i * 0.42;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      const overtone = this.ctx.createOscillator();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2.0, t);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.2, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);

      const overGain = this.ctx.createGain();
      overGain.gain.value = 0.25;

      osc.connect(env);
      overtone.connect(overGain);
      overGain.connect(env);
      env.connect(this.sfxGain);

      osc.start(t);
      overtone.start(t);
      osc.stop(t + 1.7);
      overtone.stop(t + 1.7);
    });
  }

  public playTeacupClink(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1960, now);
    osc.frequency.exponentialRampToValueAtTime(1880, now + 0.22);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.11, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playLadderSlide(): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.48;
    const src = this.ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(dur, true);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.linearRampToValueAtTime(640, now + dur * 0.5);
    filter.frequency.linearRampToValueAtTime(340, now + dur);
    filter.Q.value = 2.0;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.22, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public triggerStokeFire(): void {
    this.fireStokeBoost = 1.0;
    if (!this.ctx || !this.fireGain || this.settings.muted) return;
    for (let i = 0; i < 4; i++) {
      window.setTimeout(() => this.triggerCracklePop(), i * 75);
    }
  }

  public dispose(): void {
    if (this.crackleTimer) window.clearTimeout(this.crackleTimer);
    if (this.musicTimer) window.clearTimeout(this.musicTimer);
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
