import type { GameSettings, RegionId, WeatherType } from '../types';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private envGain: GainNode | null = null;

  private oceanGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private envFilter: BiquadFilterNode | null = null;

  private musicTimer: number | null = null;
  private birdTimer: number | null = null;
  private initialized = false;
  private currentRegion: RegionId = 'sunny_beach';
  private isNight = false;
  private currentWeather: WeatherType = 'sunny';
  private masterVol = 0.9;
  private musicVol = 0.45;
  private sfxVol = 0.72;
  private envVol = 0.6;
  private isPaused = false;
  private musicStep = 0;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => undefined);
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.envGain = this.ctx.createGain();

      this.musicGain.gain.value = this.musicVol * 0.4;
      this.sfxGain.gain.value = this.sfxVol * 0.6;
      this.envGain.gain.value = this.envVol * 0.4;

      this.envFilter = this.ctx.createBiquadFilter();
      this.envFilter.type = 'lowpass';
      this.envFilter.frequency.value = 18000;

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.envGain.connect(this.envFilter);
      this.envFilter.connect(this.masterGain);
      this.masterGain.gain.value = this.masterVol;
      this.masterGain.connect(this.ctx.destination);

      this.setupAmbience();
      this.startMusicLoop();
      this.startBirdLoop();
      this.initialized = true;
    } catch {
      // Audio unavailable
    }
  }

  public applySettings(settings: GameSettings): void {
    this.masterVol = settings.masterVolume ?? 0.9;
    this.musicVol = settings.musicVolume;
    this.sfxVol = settings.sfxVolume;
    this.envVol = settings.envVolume;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(this.masterVol, now, 0.12);
    this.musicGain?.gain.setTargetAtTime(this.musicVol * (this.isPaused ? 0.14 : 0.36), now, 0.25);
    this.sfxGain?.gain.setTargetAtTime(this.sfxVol * 0.65, now, 0.1);
    this.envGain?.gain.setTargetAtTime(this.envVol * (this.isPaused ? 0.15 : 0.42), now, 0.25);
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.musicGain?.gain.setTargetAtTime(this.musicVol * (paused ? 0.14 : 0.36), now, 0.25);
    this.envGain?.gain.setTargetAtTime(this.envVol * (paused ? 0.15 : 0.42), now, 0.25);
  }

  public updateAmbience(
    region: RegionId,
    weather: WeatherType,
    distToLake: number,
    distToOcean: number,
    timeOfDay = 12,
    isUnderwater = false
  ): void {
    this.currentRegion = region;
    this.currentWeather = weather;
    this.isNight = timeOfDay < 6.0 || timeOfDay > 19.5;
    if (!this.ctx || !this.oceanGain || !this.rainGain || !this.windGain) return;
    const now = this.ctx.currentTime;
    const oceanFactor = Math.max(0.08, Math.min(0.65, 1 - distToOcean / 55));
    const waterfallBoost = Math.max(0, 1 - distToLake / 28) * 0.35;
    this.oceanGain.gain.setTargetAtTime(oceanFactor * 0.32 + waterfallBoost * 0.24, now, 0.4);
    this.rainGain.gain.setTargetAtTime(weather === 'rainy' ? 0.44 : weather === 'post_rain' ? 0.08 : 0.0, now, 0.6);
    this.windGain.gain.setTargetAtTime(
      region === 'mountain_peak' ? 0.34 : weather === 'cloudy' || weather === 'foggy' || weather === 'rainy' ? 0.22 : 0.11,
      now,
      0.5
    );
    // Underwater acoustic muffling when swimming
    if (this.envFilter) {
      this.envFilter.frequency.setTargetAtTime(isUnderwater ? 620 : 18000, now, 0.22);
    }
  }

  private createNoiseBuffer(seconds: number, pink = false): AudioBuffer | null {
    if (!this.ctx) return null;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * seconds;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (pink) {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
        b6 = white * 0.115926;
      } else {
        data[i] = white * 0.16;
      }
    }
    return buffer;
  }

  private setupAmbience(): void {
    if (!this.ctx || !this.envGain) return;
    const pink = this.createNoiseBuffer(4, true);
    const white = this.createNoiseBuffer(3, false);
    if (!pink || !white) return;

    // Ocean & waterfall filtered noise with gentle LFO
    const oceanSrc = this.ctx.createBufferSource();
    oceanSrc.buffer = pink;
    oceanSrc.loop = true;
    const oceanFilter = this.ctx.createBiquadFilter();
    oceanFilter.type = 'lowpass';
    oceanFilter.frequency.value = 340;
    this.oceanGain = this.ctx.createGain();
    this.oceanGain.gain.value = 0.25;

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(oceanFilter.frequency);
    lfo.start();

    oceanSrc.connect(oceanFilter);
    oceanFilter.connect(this.oceanGain);
    this.oceanGain.connect(this.envGain);
    oceanSrc.start();

    // Wind
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = pink;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 520;
    windFilter.Q.value = 1.4;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.12;
    windSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.envGain);
    windSrc.start();

    // Rain
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = white;
    rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1600;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.envGain);
    rainSrc.start();
  }

  private startMusicLoop(): void {
    // Calm tropical marimba / plucked synth arpeggios, shifts subtly in Lost Base / Dark Jungle
    const tropicalScale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
    const mysteryScale = [220.0, 261.63, 293.66, 311.13, 392.0, 440.0];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running' || this.musicVol < 0.01) return;
      if (this.isPaused) return;
      const mysterious = this.currentRegion === 'dark_jungle' || this.currentRegion === 'lost_base';
      const scale = mysterious ? mysteryScale : tropicalScale;
      const freq = scale[(this.musicStep * 2 + (this.musicStep % 3)) % scale.length];
      this.musicStep++;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = mysterious ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(mysterious ? 0.09 : 0.11, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (mysterious ? 2.8 : 1.7));

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 3.0);

      // Gentle bass pad every 4 notes
      if (this.musicStep % 4 === 0) {
        const pad = this.ctx.createOscillator();
        const padGain = this.ctx.createGain();
        pad.type = 'sine';
        pad.frequency.setValueAtTime(freq * 0.5, now);
        padGain.gain.setValueAtTime(0.0001, now);
        padGain.gain.linearRampToValueAtTime(0.07, now + 0.5);
        padGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);
        pad.connect(padGain);
        padGain.connect(this.musicGain);
        pad.start(now);
        pad.stop(now + 4.0);
      }
    }, 1050);
  }

  private startBirdLoop(): void {
    this.birdTimer = window.setInterval(() => {
      if (!this.ctx || !this.envGain || this.ctx.state !== 'running' || this.isPaused) return;
      if (this.currentRegion === 'lost_base') return;
      const now = this.ctx.currentTime;

      // Occasional distant soft thunder rumble during rain
      if (this.currentWeather === 'rainy' && Math.random() < 0.18) {
        const rumble = this.ctx.createOscillator();
        const rGain = this.ctx.createGain();
        rumble.type = 'sawtooth';
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 95;
        rumble.frequency.setValueAtTime(52, now);
        rumble.frequency.exponentialRampToValueAtTime(28, now + 2.4);
        rGain.gain.setValueAtTime(0.0001, now);
        rGain.gain.linearRampToValueAtTime(0.075, now + 0.35);
        rGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
        rumble.connect(filter);
        filter.connect(rGain);
        rGain.connect(this.envGain);
        rumble.start(now);
        rumble.stop(now + 2.7);
        return;
      }

      if (Math.random() > 0.48) return;

      if (this.isNight) {
        // Gentle night cricket chirp
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(4100 + Math.random() * 450, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.015, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        osc.connect(gain);
        gain.connect(this.envGain);
        osc.start(now);
        osc.stop(now + 0.11);
      } else if (this.currentWeather !== 'rainy') {
        // Tropical daytime bird song
        const baseFreq = 1800 + Math.random() * 900;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, now + 0.16);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.04, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        osc.connect(gain);
        gain.connect(this.envGain);
        osc.start(now);
        osc.stop(now + 0.25);
      }
    }, 2800);
  }

  public playHover(): void {
    this.playTone(620, 0.04, 'sine', 0.06, 740);
  }

  public playClick(): void {
    this.playTone(460, 0.07, 'triangle', 0.12, 640);
  }

  public playStep(surface: 'sand' | 'grass' | 'stone' | 'water'): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const freq = surface === 'stone' ? 190 : surface === 'water' ? 280 : surface === 'sand' ? 115 : 140;
    this.playTone(freq + Math.random() * 35, 0.065, 'triangle', surface === 'water' ? 0.09 : 0.065, freq * 0.5);
  }

  public playJump(): void {
    this.playTone(190, 0.15, 'sine', 0.12, 390);
  }

  public playCollect(kind?: string): void {
    const pitch = kind === 'crystal' || kind === 'signal_object' ? 680 : 480;
    this.playTone(pitch, 0.09, 'triangle', 0.16, pitch * 1.35);
    setTimeout(() => this.playTone(pitch * 1.5, 0.14, 'sine', 0.13, pitch * 1.85), 65);
  }

  public playCraft(): void {
    this.playTone(392, 0.12, 'triangle', 0.16, 440);
    setTimeout(() => this.playTone(523.25, 0.14, 'triangle', 0.16, 587), 85);
    setTimeout(() => this.playTone(659.25, 0.22, 'sine', 0.18, 783.99), 170);
  }

  public playBuild(): void {
    this.playTone(120, 0.18, 'square', 0.11, 70);
    setTimeout(() => this.playTone(260, 0.12, 'triangle', 0.14, 340), 70);
  }

  public playQuestComplete(): void {
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.28, 'triangle', 0.18, n * 1.02), i * 110);
    });
  }

  public playDiscovery(): void {
    this.playTone(329.63, 0.35, 'sine', 0.16, 392.0);
    setTimeout(() => this.playTone(493.88, 0.45, 'sine', 0.16, 523.25), 140);
  }

  public playError(): void {
    this.playTone(180, 0.14, 'sawtooth', 0.09, 130);
  }

  public playWarning(): void {
    this.playTone(420, 0.14, 'triangle', 0.11, 340);
    setTimeout(() => this.playTone(340, 0.18, 'triangle', 0.1, 280), 140);
  }

  public playAncientDoor(): void {
    this.playTone(82, 0.95, 'sawtooth', 0.11, 56);
    setTimeout(() => this.playTone(220, 0.55, 'sine', 0.12, 330), 320);
    setTimeout(() => this.playTone(440, 0.65, 'triangle', 0.1, 554.37), 560);
  }

  public playTerminalActivate(): void {
    const notes = [293.66, 369.99, 440, 587.33, 739.99];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.22, 'sine', 0.14, n * 1.03), i * 95);
    });
  }

  public playPuzzleSolved(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.28, 'triangle', 0.16, n * 1.01), i * 90);
    });
  }

  public playPuzzleError(): void {
    this.playTone(155, 0.16, 'sawtooth', 0.09, 118);
    setTimeout(() => this.playTone(130, 0.2, 'sawtooth', 0.08, 95), 110);
  }

  public playJournalFlip(): void {
    this.playTone(900, 0.055, 'triangle', 0.05, 420);
  }

  private playTone(freq: number, dur: number, type: OscillatorType, vol: number, endFreq?: number): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  public dispose(): void {
    if (this.musicTimer !== null) clearInterval(this.musicTimer);
    if (this.birdTimer !== null) clearInterval(this.birdTimer);
    if (this.ctx) {
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
    this.initialized = false;
  }
}
