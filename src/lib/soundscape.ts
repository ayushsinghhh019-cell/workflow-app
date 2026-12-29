/**
 * Work Flow AI — Procedural Web Audio Deep-Focus Music & Dual-Layer Soundscape Engine
 * Synthesizes warm acoustic-style Rhodes chords, Theta Drift pads, Kyoto felt piano,
 * hearth crackles, 5 AM dawn breeze, rain, and binaural waves cleanly offline.
 */

export type SoundscapeId =
  | 'rain'
  | 'fireplace'
  | 'dawn'
  | 'gamma40'
  | 'alpha10'
  | 'brown'
  | 'lofi_warm'
  | 'deep_space'
  | 'zen_piano';

class SoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeIntervals: ReturnType<typeof setInterval>[] = [];
  private activeTimeouts: ReturnType<typeof setTimeout>[] = [];
  private activePrimaryId: SoundscapeId | null = null;
  private activeSecondaryId: SoundscapeId | null = null;
  private currentVolume = 0.45;
  private runToken = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(
    ctx: AudioContext,
    type: 'pink' | 'brown' | 'hearth',
    durationSec = 4,
  ): AudioBuffer {
    const bufferSize = ctx.sampleRate * durationSec;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);

    if (type === 'brown') {
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.025 * white) / 1.025;
        lastOut = output[i];
        output[i] *= 2.8;
      }
    } else if (type === 'hearth') {
      let lastOut = 0.0;
      let popEnv = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.03 * white) / 1.03;
        if (Math.random() < 0.00055) {
          popEnv = 0.55 + Math.random() * 0.45;
        }
        const crackle = popEnv > 0.01 ? (Math.random() * 2 - 1) * popEnv * 0.55 : 0;
        popEnv *= 0.992;
        output[i] = lastOut * 2.2 + crackle;
      }
    } else {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
        b6 = white * 0.115926;
      }
    }
    return buffer;
  }

  /**
   * Lush stereo ambient delay/wash bus so harmonic voices bloom like a cozy acoustic room.
   */
  private createAmbientWashBus(ctx: AudioContext, dest: AudioNode, wetLevel = 0.34): AudioNode {
    const input = ctx.createGain();
    input.gain.value = 1;

    const dry = ctx.createGain();
    dry.gain.value = 1 - wetLevel * 0.45;
    input.connect(dry);
    dry.connect(dest);

    const delayL = ctx.createDelay(1.2);
    delayL.delayTime.value = 0.33;
    const delayR = ctx.createDelay(1.2);
    delayR.delayTime.value = 0.47;

    const fbL = ctx.createGain();
    fbL.gain.value = 0.34;
    const fbR = ctx.createGain();
    fbR.gain.value = 0.32;

    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 1150;

    const wetGain = ctx.createGain();
    wetGain.gain.value = wetLevel;

    input.connect(wetFilter);
    wetFilter.connect(delayL);
    wetFilter.connect(delayR);

    delayL.connect(fbL);
    fbL.connect(delayR);
    delayR.connect(fbR);
    fbR.connect(delayL);

    if (typeof ctx.createStereoPanner === 'function') {
      const panL = ctx.createStereoPanner();
      const panR = ctx.createStereoPanner();
      panL.pan.value = -0.55;
      panR.pan.value = 0.55;
      delayL.connect(panL);
      delayR.connect(panR);
      panL.connect(wetGain);
      panR.connect(wetGain);
      this.activeNodes.push(panL, panR);
    } else {
      delayL.connect(wetGain);
      delayR.connect(wetGain);
    }

    wetGain.connect(dest);
    this.activeNodes.push(input, dry, delayL, delayR, fbL, fbR, wetFilter, wetGain);
    return input;
  }

  private playWarmVoice(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    opts: {
      startOffsetSec?: number;
      attackSec: number;
      holdSec: number;
      releaseSec: number;
      gain: number;
      cutoffHz: number;
      detuneCents?: number;
      pan?: number;
      withOvertone?: boolean;
    },
  ): void {
    const t0 = ctx.currentTime + (opts.startOffsetSec || 0);
    const totalDur = opts.attackSec + opts.holdSec + opts.releaseSec;

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(freq, t0);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(freq, t0);
    oscB.detune.setValueAtTime(opts.detuneCents ?? 4, t0);

    const mixA = ctx.createGain();
    mixA.gain.value = 0.72;
    const mixB = ctx.createGain();
    mixB.gain.value = 0.28;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.cutoffHz, t0);
    filter.Q.value = 0.6;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0005, t0);
    env.gain.linearRampToValueAtTime(opts.gain, t0 + opts.attackSec);
    env.gain.setValueAtTime(opts.gain * 0.92, t0 + opts.attackSec + opts.holdSec);
    env.gain.exponentialRampToValueAtTime(0.0004, t0 + totalDur);

    oscA.connect(mixA);
    oscB.connect(mixB);
    mixA.connect(filter);
    mixB.connect(filter);

    if (opts.withOvertone) {
      const bell = ctx.createOscillator();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq * 2, t0);
      const bellEnv = ctx.createGain();
      bellEnv.gain.setValueAtTime(0.0005, t0);
      bellEnv.gain.linearRampToValueAtTime(opts.gain * 0.16, t0 + Math.min(0.04, opts.attackSec));
      bellEnv.gain.exponentialRampToValueAtTime(0.0002, t0 + Math.min(1.4, totalDur * 0.5));
      bell.connect(bellEnv);
      bellEnv.connect(filter);
      bell.start(t0);
      bell.stop(t0 + Math.min(1.45, totalDur * 0.55));
    }

    if (typeof ctx.createStereoPanner === 'function' && typeof opts.pan === 'number') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, opts.pan)), t0);
      filter.connect(env);
      env.connect(panner);
      panner.connect(dest);
    } else {
      filter.connect(env);
      env.connect(dest);
    }

    oscA.start(t0);
    oscB.start(t0);
    oscA.stop(t0 + totalDur + 0.05);
    oscB.stop(t0 + totalDur + 0.05);
  }

  private attachSoundLayer(ctx: AudioContext, id: SoundscapeId, dest: AudioNode, layerScale = 1): void {
    const token = this.runToken;
    const layerGain = ctx.createGain();
    layerGain.gain.value = layerScale;
    layerGain.connect(dest);
    this.activeNodes.push(layerGain);

    if (id === 'brown') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'brown', 4);
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;

      src.connect(filter);
      filter.connect(layerGain);
      src.start();
      this.activeNodes.push(src, filter);
    } else if (id === 'rain') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'pink', 4);
      src.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 1400;

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 260;

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.12;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 280;
      lfo.connect(lfoGain);
      lfoGain.connect(lowpass.frequency);

      src.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(layerGain);
      src.start();
      lfo.start();
      this.activeNodes.push(src, highpass, lowpass, lfo, lfoGain);
    } else if (id === 'fireplace') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'hearth', 5);
      src.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 2100;

      const warmth = ctx.createBiquadFilter();
      warmth.type = 'lowshelf';
      warmth.frequency.value = 180;
      warmth.gain.value = 5;

      src.connect(lowpass);
      lowpass.connect(warmth);
      warmth.connect(layerGain);
      src.start();
      this.activeNodes.push(src, lowpass, warmth);
    } else if (id === 'dawn') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 'pink', 4);
      src.loop = true;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 540;
      bandpass.Q.value = 0.7;

      const windLfo = ctx.createOscillator();
      windLfo.frequency.value = 0.08;
      const windLfoGain = ctx.createGain();
      windLfoGain.gain.value = 160;
      windLfo.connect(windLfoGain);
      windLfoGain.connect(bandpass.frequency);

      const bedGain = ctx.createGain();
      bedGain.gain.value = 0.75;

      src.connect(bandpass);
      bandpass.connect(bedGain);
      bedGain.connect(layerGain);
      src.start();
      windLfo.start();

      const padOsc = ctx.createOscillator();
      padOsc.type = 'sine';
      padOsc.frequency.value = 261.63;
      const padGain = ctx.createGain();
      padGain.gain.value = 0.032;
      padOsc.connect(padGain);
      padGain.connect(layerGain);
      padOsc.start();

      this.activeNodes.push(src, bandpass, windLfo, windLfoGain, bedGain, padOsc, padGain);
    } else if (id === 'gamma40' || id === 'alpha10') {
      const bed = ctx.createBufferSource();
      bed.buffer = this.createNoiseBuffer(ctx, 'brown', 4);
      bed.loop = true;

      const bedFilter = ctx.createBiquadFilter();
      bedFilter.type = 'lowpass';
      bedFilter.frequency.value = 220;

      const bedGain = ctx.createGain();
      bedGain.gain.value = 0.45;
      bed.connect(bedFilter);
      bedFilter.connect(bedGain);
      bedGain.connect(layerGain);
      bed.start();

      const baseFreq = id === 'gamma40' ? 200 : 174;
      const beatHz = id === 'gamma40' ? 40 : 10;

      const leftOsc = ctx.createOscillator();
      const rightOsc = ctx.createOscillator();
      leftOsc.type = 'sine';
      rightOsc.type = 'sine';
      leftOsc.frequency.value = baseFreq;
      rightOsc.frequency.value = baseFreq + beatHz;

      const oscGain = ctx.createGain();
      oscGain.gain.value = 0.14;

      if (typeof ctx.createStereoPanner === 'function') {
        const panL = ctx.createStereoPanner();
        const panR = ctx.createStereoPanner();
        panL.pan.value = -0.8;
        panR.pan.value = 0.8;
        leftOsc.connect(panL);
        rightOsc.connect(panR);
        panL.connect(oscGain);
        panR.connect(oscGain);
        this.activeNodes.push(panL, panR);
      } else {
        leftOsc.connect(oscGain);
        rightOsc.connect(oscGain);
      }

      oscGain.connect(layerGain);
      leftOsc.start();
      rightOsc.start();
      this.activeNodes.push(bed, bedFilter, bedGain, leftOsc, rightOsc, oscGain);
    } else if (id === 'lofi_warm') {
      // Velvet Rhodes — Warm Maj7/m9 electric piano chords + faint vinyl warmth through tape delay
      const vinyl = ctx.createBufferSource();
      vinyl.buffer = this.createNoiseBuffer(ctx, 'pink', 4);
      vinyl.loop = true;
      const vinylFilter = ctx.createBiquadFilter();
      vinylFilter.type = 'lowpass';
      vinylFilter.frequency.value = 900;
      const vinylGain = ctx.createGain();
      vinylGain.gain.value = 0.08;
      vinyl.connect(vinylFilter);
      vinylFilter.connect(vinylGain);
      vinylGain.connect(layerGain);
      vinyl.start();
      this.activeNodes.push(vinyl, vinylFilter, vinylGain);

      const wash = this.createAmbientWashBus(ctx, layerGain, 0.36);

      // Dreamy Fmaj7 -> Em7 -> Dm9 -> Cmaj9 study voicings (frequencies in Hz)
      const chords = [
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [164.81, 196.0, 246.94, 293.66], // Em7
        [146.83, 174.61, 220.0, 329.63], // Dm9
        [130.81, 196.0, 246.94, 293.66], // Cmaj9
      ];
      let step = 0;

      const scheduleChord = () => {
        if (this.runToken !== token) return;
        const notes = chords[step % chords.length];
        step += 1;
        notes.forEach((f, idx) => {
          this.playWarmVoice(ctx, wash, f, {
            startOffsetSec: idx * 0.065,
            attackSec: 0.16,
            holdSec: 2.4,
            releaseSec: 2.3,
            gain: idx === 0 ? 0.14 : 0.095,
            cutoffHz: 780,
            detuneCents: idx % 2 === 0 ? 3.5 : -3.5,
            pan: -0.25 + idx * 0.16,
            withOvertone: idx >= 1,
          });
        });
      };

      scheduleChord();
      const iv = setInterval(scheduleChord, 4500);
      this.activeIntervals.push(iv);
    } else if (id === 'deep_space') {
      // Theta Drift — Lush D Dorian cello/pad harmonic drone + gentle 4.5Hz Theta binaural shimmer
      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 420;
      padFilter.Q.value = 0.7;

      const filterLfo = ctx.createOscillator();
      filterLfo.frequency.value = 0.035;
      const filterDepth = ctx.createGain();
      filterDepth.gain.value = 175;
      filterLfo.connect(filterDepth);
      filterDepth.connect(padFilter.frequency);
      filterLfo.start();

      padFilter.connect(layerGain);
      this.activeNodes.push(padFilter, filterLfo, filterDepth);

      const droneVoices = [
        { f: 73.42, g: 0.14, pan: 0, detune: 0 },     // D2 anchor
        { f: 110.0, g: 0.11, pan: -0.35, detune: 4 },  // A2 fifth
        { f: 146.83, g: 0.09, pan: 0.35, detune: -4 }, // D3 octave
        { f: 174.61, g: 0.055, pan: -0.2, detune: 6 }, // F3 warm minor 3rd
        { f: 220.0, g: 0.05, pan: 0.25, detune: -5 },  // A3 shimmer
      ];

      for (const dv of droneVoices) {
        const osc = ctx.createOscillator();
        osc.type = dv.f < 100 ? 'sine' : 'triangle';
        osc.frequency.value = dv.f;
        osc.detune.value = dv.detune;

        const g = ctx.createGain();
        g.gain.value = dv.g;

        if (typeof ctx.createStereoPanner === 'function') {
          const p = ctx.createStereoPanner();
          p.pan.value = dv.pan;
          osc.connect(g);
          g.connect(p);
          p.connect(padFilter);
          this.activeNodes.push(p);
        } else {
          osc.connect(g);
          g.connect(padFilter);
        }
        osc.start();
        this.activeNodes.push(osc, g);
      }

      // Soft subconscious 4.5Hz Theta entrainment beneath drone
      const thetaL = ctx.createOscillator();
      const thetaR = ctx.createOscillator();
      thetaL.type = 'sine';
      thetaR.type = 'sine';
      thetaL.frequency.value = 110;
      thetaR.frequency.value = 114.5;
      const thetaGain = ctx.createGain();
      thetaGain.gain.value = 0.032;
      if (typeof ctx.createStereoPanner === 'function') {
        const pL = ctx.createStereoPanner();
        const pR = ctx.createStereoPanner();
        pL.pan.value = -0.75;
        pR.pan.value = 0.75;
        thetaL.connect(pL);
        thetaR.connect(pR);
        pL.connect(thetaGain);
        pR.connect(thetaGain);
        this.activeNodes.push(pL, pR);
      } else {
        thetaL.connect(thetaGain);
        thetaR.connect(thetaGain);
      }
      thetaGain.connect(layerGain);
      thetaL.start();
      thetaR.start();
      this.activeNodes.push(thetaL, thetaR, thetaGain);
    } else if (id === 'zen_piano') {
      // Kyoto Felt Piano — Intimate muted piano stillness soaked in warm stereo delay tail
      const wash = this.createAmbientWashBus(ctx, layerGain, 0.48);

      // C major pentatonic + warm open 5ths: sparse, unhurried phrases
      const bassRoots = [130.81, 174.61, 146.83, 196.0]; // C3, F3, D3, G3
      const upperPool = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
      let beat = 0;

      const scheduleFeltNote = () => {
        if (this.runToken !== token) return;
        const barIdx = Math.floor(beat / 4);
        if (beat % 4 === 0) {
          const bassFreq = bassRoots[barIdx % bassRoots.length];
          this.playWarmVoice(ctx, wash, bassFreq, {
            attackSec: 0.055,
            holdSec: 1.8,
            releaseSec: 3.4,
            gain: 0.16,
            cutoffHz: 620,
            detuneCents: 2,
            pan: -0.15,
            withOvertone: false,
          });
        }

        // Play whisper-soft upper felt note on most beats, leaving deliberate silence on ~20%
        if (Math.random() > 0.18) {
          const pick = upperPool[(beat * 2 + Math.floor(Math.random() * 3)) % upperPool.length];
          const jitter = Math.random() * 0.12;
          this.playWarmVoice(ctx, wash, pick, {
            startOffsetSec: jitter,
            attackSec: 0.035,
            holdSec: 0.65,
            releaseSec: 2.8,
            gain: 0.105,
            cutoffHz: 940,
            detuneCents: (Math.random() - 0.5) * 4,
            pan: (Math.random() - 0.5) * 0.55,
            withOvertone: true,
          });
        }
        beat += 1;
      };

      scheduleFeltNote();
      const iv = setInterval(scheduleFeltNote, 1850);
      this.activeIntervals.push(iv);
    }
  }

  public start(
    id: SoundscapeId,
    volume = this.currentVolume,
    secondaryId: SoundscapeId | null = null,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const cleanSecondary = secondaryId && secondaryId !== id ? secondaryId : null;
    this.currentVolume = Math.max(0, Math.min(1, volume));
    if (
      this.activePrimaryId === id &&
      this.activeSecondaryId === cleanSecondary &&
      this.activeNodes.length > 0
    ) {
      this.setVolume(this.currentVolume);
      return;
    }

    this.stop();
    this.activePrimaryId = id;
    this.activeSecondaryId = cleanSecondary;

    // Subtle mastering limiter + warmth filter prevents distortion when dual-layering music + rain
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.25;

    const masterWarmth = ctx.createBiquadFilter();
    masterWarmth.type = 'lowpass';
    masterWarmth.frequency.value = 4800;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(Math.max(0.01, this.currentVolume * 0.58), ctx.currentTime + 0.8);

    compressor.connect(masterWarmth);
    masterWarmth.connect(master);
    master.connect(ctx.destination);
    this.masterGain = master;
    this.activeNodes.push(compressor, masterWarmth);

    this.attachSoundLayer(ctx, id, compressor, cleanSecondary ? 0.84 : 1);
    if (cleanSecondary) {
      this.attachSoundLayer(ctx, cleanSecondary, compressor, 0.45);
    }
  }

  public setVolume(volume: number): void {
    this.currentVolume = Math.max(0, Math.min(1, volume));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        Math.max(0.001, this.currentVolume * 0.58),
        this.ctx.currentTime,
        0.08
      );
    }
  }

  public unlockAudio(): void {
    this.ensureContext();
  }

  public stop(): void {
    this.runToken += 1;
    this.activePrimaryId = null;
    this.activeSecondaryId = null;

    for (const iv of this.activeIntervals) clearInterval(iv);
    this.activeIntervals = [];
    for (const to of this.activeTimeouts) clearTimeout(to);
    this.activeTimeouts = [];

    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {}
    }
    this.activeNodes = [];
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {}
      this.masterGain = null;
    }
  }

  public playCompletionChime(kind: 'focus' | 'break' = 'focus'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const notes =
        kind === 'break'
          ? [587.33, 880.0]
          : [523.25, 659.25, 783.99, 987.77, 1046.5];

      const volPeak = Math.max(0.12, Math.min(0.28, this.currentVolume * 0.36));

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const shimmer = ctx.createOscillator();
        const gain = ctx.createGain();
        const startAt = ctx.currentTime + idx * 0.12;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startAt);

        shimmer.type = 'triangle';
        shimmer.frequency.setValueAtTime(freq * 2, startAt);

        const shimmerGain = ctx.createGain();
        shimmerGain.gain.setValueAtTime(0.08, startAt);

        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(volPeak, startAt + 0.035);
        gain.gain.exponentialRampToValueAtTime(0.0008, startAt + (kind === 'break' ? 1.1 : 1.55));

        osc.connect(gain);
        shimmer.connect(shimmerGain);
        shimmerGain.connect(gain);
        gain.connect(ctx.destination);

        osc.start(startAt);
        shimmer.start(startAt);
        const stopAt = startAt + (kind === 'break' ? 1.15 : 1.6);
        osc.stop(stopAt);
        shimmer.stop(stopAt);
      });
    } catch {}
  }
}

export const soundscapeEngine = new SoundscapeEngine();
