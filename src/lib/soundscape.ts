/**
 * Work Flow AI — Procedural Web Audio Focus Soundscape & Dual-Layer Engine
 * Zero external MP3 dependencies; works instantaneously offline.
 */

export type SoundscapeId = 'rain' | 'fireplace' | 'dawn' | 'gamma40' | 'alpha10' | 'brown';

class SoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activePrimaryId: SoundscapeId | null = null;
  private activeSecondaryId: SoundscapeId | null = null;
  private currentVolume = 0.45;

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
      // Deep warm wood-fire bed punctuated by organic gentle cedar crackle transients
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

  private attachSoundLayer(ctx: AudioContext, id: SoundscapeId, dest: AudioNode, layerScale = 1): void {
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
      // Soft morning wind bed + delicate harmonic chime undertone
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
      padOsc.frequency.value = 261.63; // soft C4 warm air shimmer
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

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(Math.max(0.01, this.currentVolume * 0.55), ctx.currentTime + 0.6);
    master.connect(ctx.destination);
    this.masterGain = master;

    this.attachSoundLayer(ctx, id, master, cleanSecondary ? 0.82 : 1);
    if (cleanSecondary) {
      this.attachSoundLayer(ctx, cleanSecondary, master, 0.45);
    }
  }

  public setVolume(volume: number): void {
    this.currentVolume = Math.max(0, Math.min(1, volume));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        Math.max(0.001, this.currentVolume * 0.55),
        this.ctx.currentTime,
        0.08
      );
    }
  }

  public unlockAudio(): void {
    this.ensureContext();
  }

  public stop(): void {
    this.activePrimaryId = null;
    this.activeSecondaryId = null;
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
