// ============================================================================
// Tag und Nacht in den Außengebieten
// ----------------------------------------------------------------------------
// Die Uhrzeit kommt aus der Dorfuhr (G.clock, die Uhr unter der Minikarte), damit Licht, HUD und Tagesablauf der
// Bewohner zusammenpassen. Die Palette eines Gebiets (world.applyPalette) ist seine Nachtstimmung; tagsüber wird
// zu einer Tagespalette überblendet (Standard unten, je Gebiet über palette.day anpassbar), morgens und abends mit
// warmem Licht. Innenräume und Dungeons behalten ihre eigene Palette unverändert.
// ============================================================================

import * as THREE from 'three';
import { G } from '../../core/G.js';

export const DAY_PHASES = { DAWN: 'dawn', DAY: 'day', DUSK: 'dusk', NIGHT: 'night' };

/** Gebiete unter freiem Himmel; die Schauplätze (areas/site.js) kommen dazu. */
const OUTDOOR = new Set(['town', 'greyfields', 'province']);

/** Tagesstimmung: klarer, leicht diesiger Himmel über dem Tal (ein Gebiet kann einzelne Werte über palette.day ändern). */
const DAY = {
  hemiSky: 0xb2cbe6, hemiGround: 0x5c5840, hemiIntensity: 1.45,
  sun: 0xffecca, sunIntensity: 4.7,
  fog: 0xa6bacb, fogDensity: 0.0068,
  horizon: 0xc3d6e6, zenith: 0x3b72b6,
  saturation: 1.04, vignette: 0.26,
};
/** Morgen- und Abendrot. */
const WARM = { sun: 0xff9a55, hemiSky: 0xc9a494, fog: 0xa5846f, horizon: 0xf0a670, zenith: 0x4f5c9c };

const _a = new THREE.Color(), _b = new THREE.Color(), _w = new THREE.Color();
const _v = new THREE.Vector3(), _m = new THREE.Vector3();
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

export class DayNightCycle {
  /** @param {{dayDurationMinutes?: number, startHour?: number, paused?: boolean}} [config] */
  constructor(config = {}) {
    this.dayDurationMinutes = config.dayDurationMinutes ?? 20;   // nur ohne Dorfuhr
    this.currentHour = config.startHour ?? 10.0;
    this.paused = !!config.paused;
    this.timeScale = 1.0;
    this.currentPhase = DAY_PHASES.DAY;
    this._lastPhase = null;
    this.daylight = 1;      // 0 Nacht … 1 voller Tag
    this.warmth = 0;        // Morgen-/Abendrot
    this.subscribers = new Set();
  }

  update(dtSeconds) {
    if (this.paused) return;
    const t = G.clock?.getTime?.();
    if (t) this.currentHour = t.hour + t.minute / 60;
    else if (dtSeconds > 0) this.currentHour = (this.currentHour + dtSeconds * 24 / (this.dayDurationMinutes * 60) * this.timeScale) % 24;
    this._evaluate();
    this._apply();
  }

  _evaluate() {
    const h = this.currentHour;
    // hell ab 5 Uhr, voller Tag 8–17 Uhr, Abenddämmerung bis 21:30
    this.daylight = h < 12 ? smooth(4.8, 8, h) : 1 - smooth(17, 21.5, h);
    this.warmth = Math.max(Math.exp(-(((h - 6.6) / 1.2) ** 2)), Math.exp(-(((h - 19.2) / 1.4) ** 2)));
    const phase = h >= 5 && h < 8 ? DAY_PHASES.DAWN : h >= 8 && h < 17.5 ? DAY_PHASES.DAY : h >= 17.5 && h < 21.5 ? DAY_PHASES.DUSK : DAY_PHASES.NIGHT;
    this.currentPhase = phase;
    if (this._lastPhase !== phase) {
      this._lastPhase = phase;
      G.events?.emit?.('daynight:phase_changed', { phase, hour: h });
    }
  }

  /** Mischt die Nachtpalette des Gebiets mit der Tagespalette. */
  _apply() {
    const cur = G.world?.current, p = G.world?.palette;
    if (!G.scene || !cur || !p || !(OUTDOOR.has(cur.id) || cur.built?.site) || !G.lights) return;
    const D = p.day ? { ...DAY, ...p.day } : DAY;
    const k = this.daylight, w = this.warmth * 0.85;
    const mix = (night, day, warm) => {
      _a.set(night ?? 0x000000); _b.set(day);
      if (warm !== undefined && w > 0) _b.lerp(_w.set(warm), w);
      return _a.lerp(_b, k);
    };
    const lerp = (a, b) => (a ?? b) + (b - (a ?? b)) * k;

    // Sonnenbahn: Aufgang im Osten (+X), mittags im Süden (+Z), Untergang im Westen
    const ang = ((this.currentHour - 6) / 12) * Math.PI;
    _v.set(Math.cos(ang), Math.max(0.22, Math.sin(ang)) * 1.25, 0.5).normalize();
    const md = p.moonDir || [-0.58, 0.62, 0.6];
    _m.set(md[0], md[1], md[2]).normalize().lerp(_v, k).normalize();

    G.lights.setHemi({ sky: mix(p.hemiSky, D.hemiSky, WARM.hemiSky), ground: _b.set(p.hemiGround ?? 0x222222).lerp(_w.set(D.hemiGround), k), intensity: lerp(p.hemiIntensity, D.hemiIntensity) });
    G.lights.setKey({ color: mix(p.moon, D.sun, WARM.sun), intensity: lerp(p.moonIntensity, D.sunIntensity) * (1 - 0.25 * w), dir: [_m.x, _m.y, _m.z] });

    const fog = G.scene.fog;
    if (fog) {
      fog.color.copy(mix(p.fog, D.fog, WARM.fog));
      fog.density = lerp(p.fogDensity, D.fogDensity);
      if (G.scene.background?.isColor) G.scene.background.copy(fog.color);
    }

    // Himmelskuppel: Farben, und tagsüber steht dort die Sonne statt des Mondes
    if (this._skyFor !== cur) { this._skyFor = cur; this._sky = cur.group?.getObjectByName?.('sky') || null; this._sat = this._vig = undefined; }
    const sky = this._sky;
    const u = sky?.material?.uniforms;
    if (u?.uHorizon) {
      const base = sky.userData.night || (sky.userData.night = { horizon: u.uHorizon.value.clone(), zenith: u.uZenith.value.clone(), moonDir: u.uMoonDir.value.clone(), moon: u.uMoonColor.value.clone() });
      u.uHorizon.value.copy(base.horizon).lerp(_b.set(D.horizon).lerp(_w.set(WARM.horizon), w), k);
      u.uZenith.value.copy(base.zenith).lerp(_b.set(D.zenith).lerp(_w.set(WARM.zenith), w * 0.6), k);
      if (k > 0.5) { u.uMoonDir.value.copy(_v); u.uMoonColor.value.set(0xfff2d0).multiplyScalar(0.35 + 0.65 * w); }
      else { u.uMoonDir.value.copy(base.moonDir); u.uMoonColor.value.copy(base.moon).multiplyScalar(1 - k * 2); }
    }

    // Farbsättigung und Vignette: nachts gedämpft, tagsüber offen (nur bei spürbarer Änderung neu setzen)
    if (G.post?.setGrading && p.grading) {
      const sat = lerp(p.grading.saturation ?? 1, D.saturation), vig = lerp(p.grading.vignette ?? 0.4, D.vignette);
      if (Math.abs(sat - (this._sat ?? -1)) > 0.004 || Math.abs(vig - (this._vig ?? -1)) > 0.004) {
        this._sat = sat; this._vig = vig;
        G.post.setGrading({ saturation: sat, vignette: vig });
      }
    }

    for (const cb of this.subscribers) {
      try { cb(this); } catch (err) { console.error('[DayNightCycle] Callback error:', err); }
    }
  }

  /** Uhrzeit setzen (0–24). Mit Dorfuhr wird deren Phase passend gestellt. */
  setTime(hour) {
    this.currentHour = ((hour % 24) + 24) % 24;
    this._evaluate();
    this._apply();
  }

  subscribe(cb) {
    this.subscribers.add(cb);
    return () => this.subscribers.delete(cb);
  }

  getFormattedTime() {
    const m = Math.floor(this.currentHour * 60);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }

  dispose() { this.subscribers.clear(); }
}
