export type MusicTrack = 'lobby' | 'boss' | 'victory';

// D minor / heroic East-Asian pentatonic frequencies (Hz)
const NOTE = {
  D3: 146.83,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
};

const LOBBY_FLUTE: (number | null)[] = [
  NOTE.D5, null, NOTE.F5, NOTE.G5, NOTE.A5, null, NOTE.G5, NOTE.F5,
  NOTE.D5, null, NOTE.C5, NOTE.D5, NOTE.A4, null, null, null,
  NOTE.F5, null, NOTE.G5, NOTE.A5, NOTE.G5, NOTE.F5, NOTE.D5, NOTE.C5,
  NOTE.D5, null, NOTE.F5, NOTE.D5, NOTE.D5, null, null, null,
];

const LOBBY_KOTO: (number | null)[] = [
  NOTE.D4, NOTE.A4, NOTE.F4, NOTE.A4, NOTE.C4, NOTE.G4, NOTE.D4, NOTE.A4,
  NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D5, NOTE.A3, NOTE.E4, NOTE.A4, null,
  NOTE.F4, NOTE.C5, NOTE.G4, NOTE.D5, NOTE.A4, NOTE.F4, NOTE.D4, NOTE.C4,
  NOTE.D4, NOTE.A4, NOTE.F4, NOTE.D4, NOTE.D4, null, NOTE.A3, null,
];

const BOSS_FLUTE: (number | null)[] = [
  NOTE.D5, NOTE.D5, NOTE.F5, NOTE.D5, NOTE.G5, null, NOTE.F5, NOTE.E5,
  NOTE.D5, NOTE.C5, NOTE.A4, NOTE.C5, NOTE.D5, null, NOTE.A5, null,
  NOTE.A5, NOTE.G5, NOTE.F5, NOTE.G5, NOTE.A5, NOTE.G5, NOTE.F5, NOTE.D5,
  NOTE.C5, NOTE.D5, NOTE.F5, NOTE.G5, NOTE.D5, null, null, null,
];

const BOSS_KOTO: (number | null)[] = [
  NOTE.D3, NOTE.D4, NOTE.D3, NOTE.F4, NOTE.D3, NOTE.G4, NOTE.D3, NOTE.A4,
  NOTE.C4, NOTE.G3, NOTE.A3, NOTE.C4, NOTE.D3, NOTE.A3, NOTE.D4, NOTE.F4,
  NOTE.F3, NOTE.C4, NOTE.G3, NOTE.D4, NOTE.A3, NOTE.E4, NOTE.G3, NOTE.D4,
  NOTE.C4, NOTE.A3, NOTE.G3, NOTE.F3, NOTE.D3, NOTE.D4, NOTE.A3, NOTE.D3,
];

const VICTORY_FLUTE: (number | null)[] = [
  NOTE.D5, null, NOTE.E5, NOTE.G5, NOTE.A5, null, NOTE.A5, null,
  NOTE.G5, NOTE.E5, NOTE.D5, NOTE.E5, NOTE.G5, null, null, null,
  NOTE.A5, null, NOTE.G5, NOTE.E5, NOTE.D5, NOTE.E5, NOTE.G5, NOTE.A5,
  NOTE.D5, null, null, null, null, null, null, null,
];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private unlocked = false;
  private currentTrack: MusicTrack = 'lobby';
  private step = 0;
  private timerId: number | null = null;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.36;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.65;
    this.sfxGain.connect(this.masterGain);

    // Pre-generate white noise buffer for taiko drums, breathy flute, whooshes
    const sr = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sr * 1.5, sr);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.unlocked = true;
    this.startSequencer();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    if (!this.unlocked) {
      this.unlock();
      this.setMuted(false);
      return false;
    }
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setTrack(track: MusicTrack): void {
    if (this.currentTrack === track) return;
    this.currentTrack = track;
    this.step = 0;
    if (this.unlocked) {
      this.restartSequencer();
    }
  }

  private restartSequencer(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.startSequencer();
  }

  private startSequencer(): void {
    if (this.timerId !== null) return;
    const stepMs = this.currentTrack === 'boss' ? 185 : this.currentTrack === 'victory' ? 260 : 235;
    this.timerId = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      this.tickMusic(this.step);
      this.step = (this.step + 1) % 32;
    }, stepMs);
  }

  private tickMusic(step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;

    const fluteSeq =
      this.currentTrack === 'boss'
        ? BOSS_FLUTE
        : this.currentTrack === 'victory'
        ? VICTORY_FLUTE
        : LOBBY_FLUTE;
    const kotoSeq = this.currentTrack === 'boss' ? BOSS_KOTO : LOBBY_KOTO;

    const fluteFreq = fluteSeq[step];
    if (fluteFreq) {
      this.playFluteNote(fluteFreq, now, this.currentTrack === 'boss' ? 0.34 : 0.48, 0.24);
    }

    const kotoFreq = kotoSeq[step];
    if (kotoFreq) {
      this.playKotoNote(kotoFreq, now, 0.16);
    }

    // Taiko drum patterns
    if (this.currentTrack === 'boss') {
      if (step % 4 === 0 || step % 8 === 6) {
        this.playTaiko(now, true, 0.42);
      } else if (step % 2 === 1) {
        this.playTaikoRim(now, 0.16);
      }
    } else if (this.currentTrack === 'lobby') {
      if (step % 8 === 0 || step % 8 === 5) {
        this.playTaiko(now, false, 0.28);
      } else if (step % 4 === 2) {
        this.playTaikoRim(now, 0.1);
      }
    } else {
      // Victory track: gentle ceremonial taiko
      if (step % 8 === 0) {
        this.playTaiko(now, false, 0.22);
      }
    }
  }

  private playFluteNote(freq: number, start: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, start);

    // Subtle shakuhachi vibrato
    lfo.frequency.value = 5.4;
    lfoGain.gain.value = freq * 0.012;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900, start);

    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.value = 0.16;

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.055);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

    osc.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc.start(start);
    osc2.start(start);
    lfo.start(start);
    osc.stop(start + dur + 0.04);
    osc2.stop(start + dur + 0.04);
    lfo.stop(start + dur + 0.04);
  }

  private playKotoNote(freq: number, start: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, start);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, start);
    filter.frequency.exponentialRampToValueAtTime(420, start + 0.25);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc.start(start);
    osc.stop(start + 0.34);
  }

  private playTaiko(start: number, heavy: boolean, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 135 : 115, start);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 44 : 52, start + 0.24);

    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(start);
    osc.stop(start + 0.35);

    // Drumhead slap transient
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nFilter = this.ctx.createBiquadFilter();
      nFilter.type = 'lowpass';
      nFilter.frequency.value = 600;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(vol * 0.35, start);
      nGain.gain.exponentialRampToValueAtTime(0.001, start + 0.06);
      noise.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(this.musicGain);
      noise.start(start);
      noise.stop(start + 0.08);
    }
  }

  private playTaikoRim(start: number, vol: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 3.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.055);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    noise.start(start);
    noise.stop(start + 0.07);
  }

  // --- COMBAT & UI SOUND EFFECTS ---

  public playSlash(comboStep = 0): void {
    if (!this.ctx || !this.sfxGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = 900 + comboStep * 320;
    filter.frequency.setValueAtTime(baseFreq * 1.6, now);
    filter.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + 0.14);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.18);
  }

  public playElementBall(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.28);

    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playSpinjitzu(): void {
    if (!this.ctx || !this.sfxGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1450, now + 0.35);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.75);
    filter.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.4, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.82);
  }

  public playDeflect(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (const freq of [1046.5, 1567.98]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.18);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  public playDragonRoar(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Resonant low dragon growl + heroic brass-like swell
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(185, now);
    osc1.frequency.exponentialRampToValueAtTime(72, now + 0.95);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(587.33, now);
    osc2.frequency.exponentialRampToValueAtTime(880, now + 0.45);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + 1.0);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.45, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 1.15);
    osc2.stop(now + 1.15);
  }

  public playHit(heavy = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 180 : 250, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + (heavy ? 0.2 : 0.11));

    gain.gain.setValueAtTime(heavy ? 0.45 : 0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.22 : 0.12));

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playPlayerHurt(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.18);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playTransform(isOni: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = isOni ? [146.83, 220, 311.13, 440] : [293.66, 440, 587.33, 880];
    chord.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isOni ? 'sawtooth' : 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  public playUpgrade(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [NOTE.D5, NOTE.F5, NOTE.A5].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.07;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playBossIntro(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Deep temple gong
    [110, 165, 233, 311].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.28 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 1.85);
    });
  }

  public playWuChime(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Serene golden temple chime + warm voice-like harmonic bell sequence for "Sen bir ninja oldun!"
    const notes = [NOTE.D4, NOTE.A4, NOTE.D5, NOTE.E5, NOTE.A5];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = now + idx * 0.14;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(f * 2.0, t);

      const overGain = this.ctx.createGain();
      overGain.gain.value = 0.15;

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.7);

      osc.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(t);
      overtone.start(t);
      osc.stop(t + 1.75);
      overtone.stop(t + 1.75);
    });
  }

  public dispose(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
