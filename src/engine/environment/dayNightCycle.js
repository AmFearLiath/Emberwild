// ============================================================================
// EMBERENGINE CLEAN-ROOM REWRITE — DAY/NIGHT & ATMOSPHERE ENGINE
// ----------------------------------------------------------------------------
// Deterministic 24-hour celestial progression with smooth interpolation for:
// - Sun & Moon orbital trajectory (directional key light vector)
// - Atmospheric gradients (zenith, horizon, ground bounce, fog)
// - Dynamic lantern / torch ignition triggers for settlements & keeps
// ============================================================================

import * as THREE from 'three';
import { G } from '../../core/G.js';

// Reusable scratch objects to eliminate Garbage Collection allocations in 60Hz tick
const _cTo = new THREE.Color();

export const DAY_PHASES = {
  DAWN: 'dawn',
  DAY: 'day',
  DUSK: 'dusk',
  NIGHT: 'night'
};

const PALETTES = {
  dawn: {
    startHour: 5.0,
    endHour: 7.5,
    dirColor: 0xffa055,
    dirIntensity: 1.1,
    hemiSky: 0x5a6888,
    hemiGround: 0x3a2e24,
    hemiIntensity: 0.8,
    fogColor: 0x484252,
    fogDensity: 0.016,
    ambientWindows: false
  },
  day: {
    startHour: 7.5,
    endHour: 17.5,
    dirColor: 0xffeed8,
    dirIntensity: 1.6,
    hemiSky: 0x7aa5d2,
    hemiGround: 0x4d4234,
    hemiIntensity: 1.0,
    fogColor: 0x556070,
    fogDensity: 0.012,
    ambientWindows: false
  },
  dusk: {
    startHour: 17.5,
    endHour: 20.5,
    dirColor: 0xe85d26,
    dirIntensity: 1.2,
    hemiSky: 0x422f4c,
    hemiGround: 0x2e1a12,
    hemiIntensity: 0.75,
    fogColor: 0x3d2836,
    fogDensity: 0.018,
    ambientWindows: true
  },
  night: {
    startHour: 20.5,
    endHour: 5.0,
    dirColor: 0x5577bb,
    dirIntensity: 0.65,
    hemiSky: 0x161b2e,
    hemiGround: 0x0c0d14,
    hemiIntensity: 0.45,
    fogColor: 0x0c101c,
    fogDensity: 0.022,
    ambientWindows: true
  }
};

export class DayNightCycle {
  /**
   * @param {Object} [config]
   * @param {number} [config.dayDurationMinutes=20] - Real-world minutes for a full 24-hour in-game day
   * @param {number} [config.startHour=10.0] - Starting time in hours (0.0 to 24.0)
   * @param {boolean} [config.paused=false]
   */
  constructor(config = {}) {
    this.dayDurationMinutes = config.dayDurationMinutes ?? 20;
    this.currentHour = config.startHour ?? 10.0;
    this.paused = !!config.paused;
    this.timeScale = 1.0;

    this.currentPhase = DAY_PHASES.DAY;
    this._lastPhase = null;

    // Celestial vector caches
    this.sunVector = new THREE.Vector3();
    this.moonVector = new THREE.Vector3();

    // Interpolated output values
    this.interpolated = {
      dirColor: new THREE.Color(),
      dirIntensity: 1.0,
      dirPosition: new THREE.Vector3(),
      hemiSky: new THREE.Color(),
      hemiGround: new THREE.Color(),
      hemiIntensity: 0.8,
      fogColor: new THREE.Color(),
      fogDensity: 0.015,
      torchesActive: false
    };

    this.subscribers = new Set();
  }

  /**
   * Advance simulation time by delta seconds
   * @param {number} dtSeconds 
   */
  update(dtSeconds) {
    if (this.paused || dtSeconds <= 0) return;

    // 24 game hours / (dayDurationMinutes * 60 seconds)
    const hoursPerSecond = 24.0 / (this.dayDurationMinutes * 60.0);
    this.currentHour = (this.currentHour + dtSeconds * hoursPerSecond * this.timeScale) % 24.0;
    if (this.currentHour < 0) this.currentHour += 24.0;

    this._evaluatePhaseAndInterpolation();
    this._applyToWorld();
  }

  /**
   * Calculate active phase and interpolate color/lighting parameters
   */
  _evaluatePhaseAndInterpolation() {
    const h = this.currentHour;

    // Determine current phase
    let phase = DAY_PHASES.NIGHT;
    if (h >= 5.0 && h < 7.5) phase = DAY_PHASES.DAWN;
    else if (h >= 7.5 && h < 17.5) phase = DAY_PHASES.DAY;
    else if (h >= 17.5 && h < 20.5) phase = DAY_PHASES.DUSK;

    this.currentPhase = phase;
    if (this._lastPhase !== phase) {
      this._notifyPhaseChange(phase);
      this._lastPhase = phase;
    }

    // Determine keyframes to interpolate between
    let from, to, t;
    if (h >= 5.0 && h < 7.5) {
      from = PALETTES.night; to = PALETTES.dawn; t = (h - 5.0) / 2.5;
    } else if (h >= 7.5 && h < 11.0) {
      from = PALETTES.dawn; to = PALETTES.day; t = (h - 7.5) / 3.5;
    } else if (h >= 11.0 && h < 17.5) {
      from = PALETTES.day; to = PALETTES.day; t = 1.0;
    } else if (h >= 17.5 && h < 20.5) {
      from = PALETTES.day; to = PALETTES.dusk; t = (h - 17.5) / 3.0;
    } else if (h >= 20.5 && h < 23.0) {
      from = PALETTES.dusk; to = PALETTES.night; t = (h - 20.5) / 2.5;
    } else {
      from = PALETTES.night; to = PALETTES.night; t = 1.0;
    }

    // Smoothstep easing for natural lighting transitions
    const smoothT = t * t * (3 - 2 * t);

    // Color & Intensity lerping (Zero-GC with preallocated scratch color)
    this.interpolated.dirColor.set(from.dirColor).lerp(_cTo.set(to.dirColor), smoothT);
    this.interpolated.dirIntensity = THREE.MathUtils.lerp(from.dirIntensity, to.dirIntensity, smoothT);

    this.interpolated.hemiSky.set(from.hemiSky).lerp(_cTo.set(to.hemiSky), smoothT);
    this.interpolated.hemiGround.set(from.hemiGround).lerp(_cTo.set(to.hemiGround), smoothT);
    this.interpolated.hemiIntensity = THREE.MathUtils.lerp(from.hemiIntensity, to.hemiIntensity, smoothT);

    this.interpolated.fogColor.set(from.fogColor).lerp(_cTo.set(to.fogColor), smoothT);
    this.interpolated.fogDensity = THREE.MathUtils.lerp(from.fogDensity, to.fogDensity, smoothT);

    this.interpolated.torchesActive = (h >= 19.0 || h < 6.0);

    // Celestial orbital arc
    // Sun rises at 6:00 (East, +X), peaks at 12:00 (South, zenith +Y, +Z), sets at 18:00 (West, -X)
    const sunAngle = ((h - 6.0) / 24.0) * Math.PI * 2.0;
    const isDay = (h >= 5.5 && h <= 18.5);

    if (isDay) {
      this.sunVector.set(
        Math.cos(sunAngle) * 50.0,
        Math.max(12.0, Math.sin(sunAngle) * 65.0),
        Math.sin(sunAngle) * 35.0
      );
      this.interpolated.dirPosition.copy(this.sunVector);
    } else {
      // Moon follows opposite trajectory
      const moonAngle = sunAngle + Math.PI;
      this.moonVector.set(
        Math.cos(moonAngle) * 50.0,
        Math.max(15.0, Math.sin(moonAngle) * 60.0),
        Math.sin(moonAngle) * 35.0
      );
      this.interpolated.dirPosition.copy(this.moonVector);
    }
  }

  /**
   * Apply calculated parameters to game lights, fog and sky if available
   */
  _applyToWorld() {
    if (!G.scene) return;

    // Apply to Directional Key Light & Hemisphere Fill
    if (G.lights) {
      if (typeof G.lights.setHemi === 'function') {
        G.lights.setHemi({
          sky: this.interpolated.hemiSky,
          ground: this.interpolated.hemiGround,
          intensity: this.interpolated.hemiIntensity
        });
      }
      if (typeof G.lights.setDir === 'function') {
        G.lights.setDir({
          color: this.interpolated.dirColor,
          intensity: this.interpolated.dirIntensity,
          pos: [
            this.interpolated.dirPosition.x,
            this.interpolated.dirPosition.y,
            this.interpolated.dirPosition.z
          ]
        });
      }
    }

    // Apply to Fog & Background
    if (G.scene.fog && G.scene.fog.color) {
      G.scene.fog.color.copy(this.interpolated.fogColor);
      G.scene.fog.density = this.interpolated.fogDensity;
    }
    if (G.scene.background && G.scene.background.isColor) {
      G.scene.background.copy(this.interpolated.fogColor);
    }

    // Inform subscribers
    for (const callback of this.subscribers) {
      try {
        callback(this);
      } catch (err) {
        console.error('[DayNightCycle] Callback error:', err);
      }
    }
  }

  _notifyPhaseChange(newPhase) {
    if (G.events?.emit) {
      G.events.emit('daynight:phase_changed', { phase: newPhase, hour: this.currentHour });
    }
  }

  /**
   * Set specific time of day in hours (0.0 .. 24.0)
   * @param {number} hour 
   */
  setTime(hour) {
    this.currentHour = Math.max(0, Math.min(24.0, hour)) % 24.0;
    this._evaluatePhaseAndInterpolation();
    this._applyToWorld();
  }

  /**
   * Subscribe to cycle update ticks
   * @param {Function} cb 
   */
  subscribe(cb) {
    this.subscribers.add(cb);
    return () => this.subscribers.delete(cb);
  }

  /**
   * Get human readable 24h clock string e.g. "14:30"
   */
  getFormattedTime() {
    const totalMinutes = Math.floor(this.currentHour * 60);
    const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
    const mm = String(totalMinutes % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  dispose() {
    this.subscribers.clear();
  }
}

