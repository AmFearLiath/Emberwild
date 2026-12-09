// Akt II, Kapitel 1 – „Inschriften der ersten Erbauer“ (Quest firstBuilders, Story-Bibel §4, Entwicklungsplan 10.2).
// Im versunkenen Archiv sind auf jeder Ebene, seit das Wasser gesunken ist, Inschriften der ersten Erbauer sichtbar.
// Neben jeder liegt eine Notiz des Vaters (gezeichnet „U.“). Der Held liest sie mit F (Dialogfenster mit den Zeilen
// der Sprecher builderStone1..3 aus data/text/dialogue.js), das Quest-Ziel rückt vor, danach geht es zu Gerlach.
// Die Tafeln stehen im Raum, der am weitesten von der Treppe nach oben entfernt ist (die Ebenen sind fest geseedet,
// derselbe Raum bei jedem Besuch); Ebene 3 neben der Zisterne.
import * as THREE from 'three';
import { G } from '../core/G.js';

const QUEST = 'firstBuilders';
const STONES = { 1: 'builderStone1', 2: 'builderStone2', 3: 'builderStone3' };
const LABEL = 'Inschrift der Erbauer';

export class FirstBuilders {
  constructor(world) {
    this.w = world;          // WorldQuests (für _interactable und den Quest-Zugriff)
    this.q = world.q;
    this.stone = null;       // { id, group, light, handle, x, z }
    this._t = 0;
  }

  /** Tafel der aktuellen Archiv-Ebene, solange sie noch nicht gelesen wurde. */
  enter(area, level) {
    this.exit();
    if (area !== 'catacombs' || this.q.state(QUEST) !== 'active') return;
    const lv = level || G.world?.current?.level || 1;
    const id = STONES[lv];
    if (!id || this.q.flag(`${id}Read`)) return;
    try { this._build(id, lv); } catch (e) { console.error('[act2] stone', e); }
  }

  exit() {
    const s = this.stone;
    if (!s) return;
    try { s.handle?.remove?.(); } catch (e) { /* worldsys handle */ }
    try { s.light?.remove?.(); } catch (e) { /* light pool cleared */ }
    s.group.parent?.remove(s.group);
    G.assets?.disposeObject?.(s.group);
    this.stone = null;
  }

  handles(target) { return Object.values(STONES).includes(target); }

  locate(target) {
    if (!this.handles(target)) return null;
    const s = this.stone;
    if (!s || s.id !== target) return null;
    return { x: s.x, z: s.z, r: 3, label: LABEL };
  }

  update(dt) {
    const s = this.stone;
    if (!s) return;
    this._t += dt;
    const k = 0.75 + 0.25 * Math.sin(this._t * 2.1);
    s.runes.material.opacity = 0.55 + 0.4 * k;
    s.ring.rotation.z += dt * 0.35;
  }

  // ------------------------------------------------------------------------------------------------ Aufbau
  _spot(lv) {
    const built = G.world?.current?.built || {};
    const zones = built.zones || [];
    const up = (built.entrances || []).find((e) => e.id === 'up') || { x: 0, z: 0 };
    let p = null;
    if (lv === 3) {
      const c = zones.find((z) => z.id === 'cistern');
      if (c) p = { x: c.x, z: c.z + (c.r || 15) * 0.8 };   // am Rand der Zisterne, auf der Seite zum Eingang
    }
    if (!p) {
      let best = null, bd = -1;
      for (const z of zones) {
        if (!z.tags || z.tags.includes('secret') || z.tags.includes('arena') || z.tags.includes('stairs')) continue;
        const d = Math.hypot(z.x - up.x, z.z - up.z);
        if (d > bd) { bd = d; best = z; }
      }
      p = best ? { x: best.x, z: best.z } : { x: up.x + 4, z: up.z + 4 };
    }
    return G.nav?.nearestWalkable?.(p.x, p.z, 0.6, 8) || p;
  }

  _build(id, lv) {
    const p = this._spot(lv);
    const y = G.nav?.heightAt ? G.nav.heightAt(p.x, p.z) : 0;
    const group = new THREE.Group();
    group.name = `act2_${id}`;
    group.position.set(p.x, y, p.z);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4f5a5c, roughness: 0.92, metalness: 0.05 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.0, 0.32), stoneMat);
    slab.position.y = 1.0;
    slab.castShadow = true; slab.receiveShadow = true;
    group.add(slab);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, 0.7), stoneMat);
    base.position.y = 0.11;
    base.receiveShadow = true;
    group.add(base);

    // Schriftzeichen: kaltes, helles Licht (die Farbe des Wanderers / des Geflechts)
    const runes = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.55), new THREE.MeshBasicMaterial({
      map: runeTexture(id), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    runes.position.set(0, 1.05, 0.17);
    group.add(runes);
    const back = runes.clone(); back.rotation.y = Math.PI; back.position.z = -0.17; group.add(back);

    // die Notiz des Vaters: eine Wachstafel am Sockel
    const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.3), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.8 }));
    tablet.position.set(0.45, 0.25, 0.3);
    tablet.rotation.y = -0.4;
    group.add(tablet);

    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 40), new THREE.MeshBasicMaterial({
      color: 0xbfe4ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false,
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);

    // zur Mitte des Raums drehen (zur Treppe nach oben)
    const up = (G.world?.current?.built?.entrances || []).find((e) => e.id === 'up');
    if (up) group.rotation.y = Math.atan2(up.x - p.x, up.z - p.z);

    G.world.current.group.add(group);
    const light = G.lights?.add?.({ x: p.x, y: y + 1.6, z: p.z, color: 0xbfe4ff, intensity: 9, distance: 8, flicker: 0.06, priority: 0.7 }) || null;
    const s = this.stone = { id, lv, group, light, runes, ring, x: p.x, z: p.z, handle: null };
    s.handle = this.w._interactable({
      id: `act2:${id}`, x: p.x, z: p.z, r: 2.4, y: 1.8,
      label: LABEL, sub: G.t?.('act2.read') ?? 'Lesen [F]', color: '#bfe4ff', object: group, kind: 'use',
      onUse: () => this._read(s),
    });
  }

  _read(s) {
    if (!s || this.stone !== s) return;
    const flag = `${s.id}Read`;
    G.audio?.play?.('world_shrine_cleansed', { x: s.x, z: s.z });
    G.fx?.burst?.('beam_sparkle', s.x, 1.4, s.z, { count: 18, color: '#d8f0ff', light: false });
    G.dialogue?.open?.(s.id);
    if (this.q.flag(flag)) return;
    this.q.setFlag(flag, true);
    this.q.notify({ type: 'interact', target: s.id, area: 'catacombs', level: s.lv });
    G.save?.write?.('act2_stone');
    // die Tafel bleibt stehen (man kann sie erneut lesen), leuchtet aber ruhiger
    s.ring.material.opacity = 0.12;
  }
}

/** Leuchtende Zeichen auf transparentem Grund, je Tafel anders (fest aus der Id). */
function runeTexture(seed) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 200;
  const g = c.getContext('2d');
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296; };
  g.strokeStyle = '#d8f0ff';
  g.shadowColor = '#9fd0ff'; g.shadowBlur = 6;
  g.lineWidth = 3; g.lineCap = 'round';
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 3; col++) {
      const x = 22 + col * 40, y = 22 + row * 30;
      g.beginPath();
      g.moveTo(x + rnd() * 14, y + rnd() * 6);
      for (let k = 0; k < 3; k++) g.lineTo(x + rnd() * 22, y + rnd() * 20);
      g.stroke();
      if (rnd() > 0.55) { g.beginPath(); g.arc(x + 11, y + 10, 3 + rnd() * 3, 0, Math.PI * 2); g.stroke(); }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
