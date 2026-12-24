import { RadioStationId, VehicleType } from '../types';

export const RADIO_STATIONS: Array<{
  id: RadioStationId;
  name: string;
  freq: string;
  genre: string;
  bpm: number;
  color: string;
}> = [
  { id: 'dembow', name: 'Dembow 104.5 FM', freq: '104.5', genre: 'Dembow · La 42', bpm: 118, color: '#f59e0b' },
  { id: 'bachata', name: 'Bachata / Salsa', freq: '98.1', genre: 'Cibao Clásico', bpm: 124, color: '#10b981' },
  { id: 'rap', name: 'Rap Urbano', freq: '92.3', genre: 'Trap / Calle', bpm: 94, color: '#3b82f6' },
  { id: 'off', name: 'Radio Apagada', freq: 'OFF', genre: 'Silencio', bpm: 0, color: '#64748b' },
];

export class DominicanSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private hornOsc1: OscillatorNode | null = null;
  private hornOsc2: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;

  private station: RadioStationId = 'dembow';
  private volume = 0.55;
  private step = 0;
  private beatTimer = 0;
  private sirenPhase = 0;
  private unlocked = false;

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.volume * 0.42;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.35;
      this.sfxGain.connect(this.masterGain);

      // Continuous engine oscillator with dynamic filter for VTEC / V8 / W16 / Superbike tone
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 420;
      this.engineGain.connect(this.engineFilter);
      this.engineFilter.connect(this.sfxGain);

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 60;
      this.engineOsc.connect(this.engineGain);
      this.engineOsc.start();

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 30;
      this.engineSubOsc.connect(this.engineGain);
      this.engineSubOsc.start();

      // Continuous police siren oscillator
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenGain.connect(this.sfxGain);
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 720;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenOsc.start();

      // Dual-tone car horn
      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.value = 0;
      this.hornGain.connect(this.sfxGain);
      this.hornOsc1 = this.ctx.createOscillator();
      this.hornOsc2 = this.ctx.createOscillator();
      this.hornOsc1.type = 'sawtooth';
      this.hornOsc2.type = 'sawtooth';
      this.hornOsc1.frequency.value = 380;
      this.hornOsc2.frequency.value = 478;
      const hornLP = this.ctx.createBiquadFilter();
      hornLP.type = 'lowpass';
      hornLP.frequency.value = 1400;
      this.hornOsc1.connect(hornLP);
      this.hornOsc2.connect(hornLP);
      hornLP.connect(this.hornGain);
      this.hornOsc1.start();
      this.hornOsc2.start();

      this.unlocked = true;
    } catch {
      // Ignore if AudioContext blocked
    }
  }

  setStation(station: RadioStationId) {
    this.station = station;
    this.step = 0;
    this.beatTimer = 0;
  }

  getStation(): RadioStationId {
    return this.station;
  }

  cycleStation(): RadioStationId {
    const idx = RADIO_STATIONS.findIndex((s) => s.id === this.station);
    const next = RADIO_STATIONS[(idx + 1) % RADIO_STATIONS.length];
    this.setStation(next.id);
    return next.id;
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.volume * 0.42, this.ctx.currentTime, 0.05);
    }
  }

  isMusicActive(): boolean {
    return this.unlocked && this.station !== 'off' && this.volume > 0.01;
  }

  toggleIntroMusic(): boolean {
    this.unlock();
    if (this.station === 'off') {
      this.setStation('dembow');
      if (this.volume < 0.2) this.setVolume(0.55);
      return true;
    }
    this.setStation('off');
    return false;
  }

  update(
    dt: number,
    inVehicle: boolean,
    vehicleType: VehicleType | null,
    speedRatio: number,
    isWheelie: boolean,
    hornActive: boolean,
    sirenIntensity: number
  ) {
    if (!this.ctx || !this.unlocked || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (this.engineGain && this.engineOsc && this.engineSubOsc && this.engineFilter) {
      if (inVehicle && vehicleType) {
        const absR = Math.abs(speedRatio);
        let baseFreq = 58;
        let revRange = 135;
        let cutoff = 420;
        let subMult = 0.5;

        if (vehicleType === 'civic') {
          // Iconic dual-stage Honda VTEC kick above 55% RPM!
          const vtecKick = absR > 0.55 ? 85 : 0;
          baseFreq = 78;
          revRange = 240;
          cutoff = absR > 0.55 ? 1450 : 620;
          this.engineOsc.type = 'sawtooth';
          this.engineOsc.frequency.setTargetAtTime(baseFreq + absR * revRange + vtecKick, now, 0.045);
          this.engineSubOsc.frequency.setTargetAtTime((baseFreq + absR * revRange) * 0.5, now, 0.045);
        } else if (vehicleType === 'superbike') {
          // High-revving 1000cc inline-4 sportbike whine
          baseFreq = 135;
          revRange = 410;
          cutoff = 1850;
          subMult = 1.5;
          this.engineOsc.type = 'sawtooth';
          this.engineOsc.frequency.setTargetAtTime(baseFreq + absR * revRange + (isWheelie ? 70 : 0), now, 0.04);
          this.engineSubOsc.frequency.setTargetAtTime((baseFreq + absR * revRange) * subMult, now, 0.04);
        } else if (vehicleType === 'ferrari') {
          // Flat-plane mid-engine V8 scream
          baseFreq = 92;
          revRange = 290;
          cutoff = 1550;
          subMult = 0.75;
          this.engineOsc.type = 'sawtooth';
          this.engineOsc.frequency.setTargetAtTime(baseFreq + absR * revRange, now, 0.04);
          this.engineSubOsc.frequency.setTargetAtTime((baseFreq + absR * revRange) * subMult, now, 0.04);
        } else if (vehicleType === 'bugatti') {
          // Deep quad-turbo W16 hypercar roar
          baseFreq = 66;
          revRange = 220;
          cutoff = 1100;
          subMult = 0.5;
          this.engineOsc.type = 'sawtooth';
          this.engineOsc.frequency.setTargetAtTime(baseFreq + absR * revRange, now, 0.05);
          this.engineSubOsc.frequency.setTargetAtTime((baseFreq + absR * revRange) * subMult, now, 0.05);
        } else if (vehicleType === 'g63') {
          // Aggressive AMG Biturbo V8 rumble
          baseFreq = 48;
          revRange = 130;
          cutoff = 480;
          this.engineOsc.type = 'square';
          this.engineOsc.frequency.setTargetAtTime(baseFreq + absR * revRange, now, 0.055);
          this.engineSubOsc.frequency.setTargetAtTime((baseFreq + absR * revRange) * 0.5, now, 0.055);
        } else if (vehicleType === 'bmwm4') {
          // Punchy twin-turbo inline-6 M4 rasp
          baseFreq = 78;
          revRange = 230;
          cutoff = 1320;
          subMult = 0.5;
          this.engineOsc.type = 'sawtooth';
          this.engineOsc.frequency.setTargetAtTime(baseFreq + absR * revRange, now, 0.045);
          this.engineSubOsc.frequency.setTargetAtTime((baseFreq + absR * revRange) * subMult, now, 0.045);
        } else if (vehicleType === 'clasico') {
          // Deep throaty vintage 1964 American V8 rumble
          baseFreq = 44;
          revRange = 138;
          cutoff = 460;
          this.engineOsc.type = 'square';
          this.engineOsc.frequency.setTargetAtTime(baseFreq + absR * revRange, now, 0.06);
          this.engineSubOsc.frequency.setTargetAtTime((baseFreq + absR * revRange) * 0.5, now, 0.06);
        } else if (vehicleType === 'lamborghini') {
          // High-revving naturally aspirated V10 howl
          baseFreq = 104;
          revRange = 330;
          cutoff = 1750;
          subMult = 0.75;
          this.engineOsc.type = 'sawtooth';
          this.engineOsc.frequency.setTargetAtTime(baseFreq + absR * revRange, now, 0.038);
          this.engineSubOsc.frequency.setTargetAtTime((baseFreq + absR * revRange) * subMult, now, 0.038);
        } else if (vehicleType === 'rolls_royce') {
          // Whisper-smooth luxury twin-turbo V12 hum
          baseFreq = 42;
          revRange = 98;
          cutoff = 360;
          subMult = 0.5;
          this.engineOsc.type = 'triangle';
          this.engineOsc.frequency.setTargetAtTime(baseFreq + absR * revRange, now, 0.07);
          this.engineSubOsc.frequency.setTargetAtTime((baseFreq + absR * revRange) * subMult, now, 0.07);
        } else if (vehicleType === 'amg_suv') {
          // Deep AMG SUV V8 rumble
          baseFreq = 52;
          revRange = 148;
          cutoff = 620;
          this.engineOsc.type = 'square';
          this.engineOsc.frequency.setTargetAtTime(baseFreq + absR * revRange, now, 0.052);
          this.engineSubOsc.frequency.setTargetAtTime((baseFreq + absR * revRange) * 0.5, now, 0.052);
        } else if (
          vehicleType === 'guagua' ||
          vehicleType === 'daihatsu' ||
          vehicleType === 'mercedes_van'
        ) {
          // Utility diesel chug for guagua VICIC / Daihatsu truck / Mercedes Van
          baseFreq = vehicleType === 'daihatsu' ? 40 : 48;
          revRange = 102;
          cutoff = 380;
          this.engineOsc.type = 'sawtooth';
          this.engineOsc.frequency.setTargetAtTime(baseFreq + absR * revRange, now, 0.065);
          this.engineSubOsc.frequency.setTargetAtTime((baseFreq + absR * revRange) * 0.5, now, 0.065);
        } else if (
          vehicleType === 'hilux' ||
          vehicleType === 'toyota_red' ||
          vehicleType === 'mitsubishi' ||
          vehicleType === 'pn_pickup' ||
          vehicleType === 'pn_explorer' ||
          vehicleType === 'pn_suv'
        ) {
          // Muscular 4x4 turbo-diesel / patrol SUV purr
          baseFreq = 54;
          revRange = 135;
          cutoff = 520;
          this.engineOsc.type = 'sawtooth';
          this.engineOsc.frequency.setTargetAtTime(baseFreq + absR * revRange, now, 0.055);
          this.engineSubOsc.frequency.setTargetAtTime((baseFreq + absR * revRange) * 0.5, now, 0.055);
        } else if (
          vehicleType === 'cg150' ||
          vehicleType === 'enduro' ||
          vehicleType === 'motor115' ||
          vehicleType === 'suzuki' ||
          vehicleType === 'motor90' ||
          vehicleType === 'pn_moto'
        ) {
          // Snappy single-cylinder / 2-stroke Dominican street bike
          baseFreq =
            vehicleType === 'motor90'
              ? 112
              : vehicleType === 'suzuki'
              ? 106
              : vehicleType === 'motor115'
              ? 98
              : vehicleType === 'pn_moto'
              ? 118
              : vehicleType === 'enduro'
              ? 102
              : 94;
          revRange = vehicleType === 'pn_moto' ? 280 : vehicleType === 'enduro' ? 245 : 225;
          cutoff = vehicleType === 'motor90' ? 980 : 860;
          this.engineOsc.type = 'sawtooth';
          this.engineOsc.frequency.setTargetAtTime(baseFreq + absR * revRange + (isWheelie ? 68 : 0), now, 0.045);
          this.engineSubOsc.frequency.setTargetAtTime((baseFreq + absR * revRange) * 0.5, now, 0.045);
        } else {
          baseFreq = vehicleType === 'sonata' ? 68 : 54;
          revRange = 125;
          cutoff = 440;
          this.engineOsc.type = 'sawtooth';
          this.engineOsc.frequency.setTargetAtTime(baseFreq + absR * revRange, now, 0.05);
          this.engineSubOsc.frequency.setTargetAtTime((baseFreq + absR * revRange) * 0.5, now, 0.05);
        }

        this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.06);
        const vol = 0.08 + absR * 0.14 + (isWheelie ? 0.07 : 0);
        this.engineGain.gain.setTargetAtTime(vol, now, 0.06);
      } else {
        this.engineGain.gain.setTargetAtTime(0, now, 0.12);
      }
    }

    // Siren wail
    if (this.sirenGain && this.sirenOsc) {
      if (sirenIntensity > 0.02) {
        this.sirenPhase += dt * 4.2;
        const freq = 690 + Math.sin(this.sirenPhase) * 240;
        this.sirenOsc.frequency.setTargetAtTime(freq, now, 0.03);
        this.sirenGain.gain.setTargetAtTime(Math.min(0.24, sirenIntensity * 0.22), now, 0.08);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, now, 0.12);
      }
    }

    // Horn
    if (this.hornGain && this.hornOsc1 && this.hornOsc2) {
      if (hornActive && inVehicle) {
        const isMoto =
          vehicleType === 'cg150' ||
          vehicleType === 'superbike' ||
          vehicleType === 'enduro' ||
          vehicleType === 'motor115' ||
          vehicleType === 'suzuki' ||
          vehicleType === 'motor90' ||
          vehicleType === 'pn_moto';
        this.hornOsc1.frequency.setValueAtTime(isMoto ? 520 : 380, now);
        this.hornOsc2.frequency.setValueAtTime(isMoto ? 660 : 478, now);
        this.hornGain.gain.setTargetAtTime(0.24, now, 0.02);
      } else {
        this.hornGain.gain.setTargetAtTime(0, now, 0.04);
      }
    }

    // Radio 16th-note step sequencer
    if (this.station !== 'off' && this.volume > 0.01) {
      const info = RADIO_STATIONS.find((s) => s.id === this.station);
      const bpm = info?.bpm || 118;
      const stepDur = 60 / bpm / 4;
      this.beatTimer += dt;
      while (this.beatTimer >= stepDur) {
        this.beatTimer -= stepDur;
        this.playStep(this.step, now);
        this.step = (this.step + 1) % 16;
      }
    }
  }

  private playStep(step: number, time: number) {
    if (!this.ctx || !this.musicGain) return;

    if (this.station === 'dembow') {
      if (step === 0 || step === 4 || step === 8 || step === 12) {
        this.triggerKick(time, 125, 44, 0.19, 0.85);
      }
      if (step === 3 || step === 6 || step === 11 || step === 14) {
        this.triggerSnare(time, 210, 0.11, 0.58);
      }
      if (step % 2 === 1) {
        this.triggerHat(time, 0.04, 0.16);
      }
      const melody: Record<number, number> = {
        0: 196,
        2: 233,
        6: 261.6,
        8: 196,
        10: 293.7,
        14: 233,
      };
      if (melody[step]) {
        this.triggerSynth(time, melody[step], 'sawtooth', 0.16, 0.22, 920);
        this.triggerBass(time, melody[step] * 0.25, 0.24, 0.52);
      }
    } else if (this.station === 'bachata') {
      if (step === 0 || step === 6 || step === 12) {
        this.triggerKick(time, 95, 58, 0.14, 0.45);
      }
      if (step === 3 || step === 7 || step === 11 || step === 15) {
        this.triggerHat(time, 0.06, 0.24);
      }
      const notes = [261.6, 329.6, 392.0, 493.9, 392.0, 329.6, 220, 261.6, 329.6, 392.0, 329.6, 261.6, 174.6, 220, 261.6, 329.6];
      if (step % 2 === 0 || step === 3 || step === 11) {
        this.triggerSynth(time, notes[step], 'triangle', 0.22, 0.28, 1800);
      }
      if (step === 0 || step === 8) {
        this.triggerBass(time, step === 0 ? 65.4 : 55.0, 0.42, 0.45);
      }
    } else if (this.station === 'rap') {
      if (step === 0 || step === 7 || step === 10) {
        this.triggerKick(time, 110, 36, 0.28, 0.92);
      }
      if (step === 4 || step === 12) {
        this.triggerSnare(time, 185, 0.14, 0.62);
      }
      if (step % 2 === 0 || step === 13 || step === 15) {
        this.triggerHat(time, 0.03, 0.22);
      }
      if (step === 0 || step === 8) {
        const root = step === 0 ? 130.8 : 116.5;
        this.triggerSynth(time, root * 2, 'sine', 0.45, 0.2, 650);
        this.triggerBass(time, root * 0.5, 0.36, 0.6);
      }
    }
  }

  private triggerKick(time: number, startF: number, endF: number, dur: number, vol: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.frequency.setValueAtTime(startF, time);
    osc.frequency.exponentialRampToValueAtTime(endF, time + dur);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur + 0.04);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private triggerSnare(time: number, freq: number, dur: number, vol: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(95, time + dur);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerHat(time: number, dur: number, vol: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(6400 + Math.random() * 1400, time);
    g.gain.setValueAtTime(vol * 0.28, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.01);
  }

  private triggerSynth(
    time: number,
    freq: number,
    type: OscillatorType,
    dur: number,
    vol: number,
    cutoff: number
  ) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, time);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerBass(time: number, freq: number, dur: number, vol: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  playCortePop() {
    if (!this.ctx || !this.sfxGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240 + Math.random() * 120, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.075);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playBackfirePop() {
    if (!this.ctx || !this.sfxGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.09);
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playCrash() {
    if (!this.ctx || !this.sfxGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.24);
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  playCashChime() {
    if (!this.ctx || !this.sfxGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.075);
      g.gain.setValueAtTime(0.24, now + i * 0.075);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.32);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.34);
    });
  }

  playPunchWhoosh() {
    if (!this.ctx || !this.sfxGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * 0.12);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  playPunchImpact() {
    if (!this.ctx || !this.sfxGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    g.gain.setValueAtTime(0.58, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playKickImpact() {
    if (!this.ctx || !this.sfxGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(128, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.18);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(580, now);
    g.gain.setValueAtTime(0.68, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playDoorLatch() {
    if (!this.ctx || !this.sfxGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.06);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  dispose() {
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
  }
}
