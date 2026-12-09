/**
 * VAELITH – THE FRACTURED VEIL
 * Synthesized Ambient Resonance Soundscape Engine
 * 
 * Powered by Web Audio API (Synthesized at runtime, zero external audio asset dependencies).
 * Generates low harmonic ethereal drones, subtle crystalline resonance pulses,
 * and stone-carved interactive feedback.
 * 
 * Strictly follows User Directive §9.3 & §11:
 * - NO autoplay ever!
 * - Sound is disabled by default and only engages upon explicit user interaction.
 */

class VaelithSoundscape {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.droneGain = null;
    this.oscillators = [];
    this.isPlaying = false;
  }

  _initContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.18, this.ctx.currentTime);
    this.masterGain.connect(this.ctx.destination);

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
    this.droneGain.connect(this.masterGain);
  }

  startAmbience() {
    this._initContext();
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    if (this.isPlaying) return;
    this.isPlaying = true;

    // Frequencies representing the ancient root resonance (Sub-bass, harmonic fifth, Vaelith octave)
    const baseFreqs = [55.0, 82.4, 110.0, 164.8]; // A1, E2, A2, E3

    this.oscillators = baseFreqs.map((freq, i) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();

      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280 + i * 70, this.ctx.currentTime);

      // Subtle slow breath LFO for atmospheric living pulse
      lfo.frequency.setValueAtTime(0.08 + i * 0.03, this.ctx.currentTime);
      lfoGain.gain.setValueAtTime(15, this.ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      osc.connect(filter);
      filter.connect(this.droneGain);

      osc.start();
      lfo.start();
      return { osc, lfo };
    });

    // Gentle fade in over 3.5 seconds
    this.droneGain.gain.linearRampToValueAtTime(0.22, this.ctx.currentTime + 3.5);
  }

  stopAmbience() {
    if (!this.ctx || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    this.droneGain.gain.linearRampToValueAtTime(0.0001, now + 1.2);

    setTimeout(() => {
      this.oscillators.forEach(({ osc, lfo }) => {
        try { osc.stop(); lfo.stop(); } catch (e) {}
      });
      this.oscillators = [];
      this.isPlaying = false;
    }, 1300);
  }

  playResonanceChime(freq = 520) {
    if (!this.ctx) this._initContext();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.6);

    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 1.15);
  }

  playStoneClick() {
    if (!this.ctx) this._initContext();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.08);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.1);
  }
}

export const vaelithSoundscape = new VaelithSoundscape();

