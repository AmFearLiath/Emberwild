// Akt I, „Inschriften der ersten Erbauer“ (Quest firstBuilders, Story-Bibel §4, Weltkonzept Ardun 6a).
// Im Steinbruch Hallgrub, aus dem die Erbauer den Stein der Siegel brachen, sind seit dem Erwachen der Station
// Inschriften aufgetaucht: an der Bruchwand, in der Bauhütte, am unvollendeten Siegelstein. Neben jeder liegt eine
// Notiz des Vaters (gezeichnet „U.“). Der Held liest sie mit F (Sprecher builderStone1..3 aus data/text/dialogue.js),
// das Quest-Ziel rückt vor, danach geht es zu Gerlach. Plätze: Landmarken des Schauplatzes (world/areas/site.js).
import * as THREE from 'three';
import { G } from '../core/G.js';
import { MONSTER_TYPES } from '../entities/monsters/types.js';
import { StoryProps } from './storyProps.js?v=3';

const QUEST = 'firstBuilders';
const STONE_AREA = 'hallgrub';
const STONES = { builderStone1: 'face1', builderStone2: 'lodge', builderStone3: 'sealBlock' };
const LABEL = 'Inschrift der Erbauer';

export class FirstBuilders {
  constructor(world) {
    this.w = world;          // WorldQuests (für _interactable und den Quest-Zugriff)
    this.q = world.q;
    this.stones = [];        // [{ id, group, light, handle, x, z }]
    this._t = 0;
  }

  /** Alle Tafeln im Steinbruch (gelesene bleiben stehen, leuchten aber ruhiger). */
  enter(area) {
    this.exit();
    const st = this.q.state(QUEST);
    if (area !== STONE_AREA || (st !== 'active' && st !== 'done')) return;
    for (const id of Object.keys(STONES)) {
      try { this._build(id); } catch (e) { console.error('[act2] stone', e); }
    }
  }

  exit() {
    for (const s of this.stones) {
      try { s.handle?.remove?.(); } catch (e) { /* worldsys handle */ }
      try { s.light?.remove?.(); } catch (e) { /* light pool cleared */ }
      s.group.parent?.remove(s.group);
      G.assets?.disposeObject?.(s.group);
    }
    this.stones = [];
  }

  handles(target) { return target in STONES; }

  locate(target) {
    if (!this.handles(target)) return null;
    const s = this.stones.find((t) => t.id === target);
    if (!s) return null;
    return { x: s.x, z: s.z, r: 3, label: LABEL };
  }

  update(dt) {
    this._t += dt;
    const k = 0.75 + 0.25 * Math.sin(this._t * 2.1);
    for (const s of this.stones) {
      s.runes.material.opacity = this.q.flag(`${s.id}Read`) ? 0.35 : 0.55 + 0.4 * k;
      s.ring.rotation.z += dt * 0.35;
    }
  }

  // ------------------------------------------------------------------------------------------------ Aufbau
  _spot(id) {
    const b = G.world?.current?.built || {};
    const p = b.landmarks?.[STONES[id]] || { x: 0, z: 0 };
    return G.nav?.nearestWalkable?.(p.x, p.z, 0.6, 8) || p;
  }

  _build(id) {
    const p = this._spot(id);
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

    // zur Mitte des Steinbruchs drehen
    group.rotation.y = Math.atan2(0 - p.x, 6 - p.z);

    G.world.current.group.add(group);
    const light = G.lights?.add?.({ x: p.x, y: y + 1.6, z: p.z, color: 0xbfe4ff, intensity: 9, distance: 8, flicker: 0.06, priority: 0.7 }) || null;
    const s = { id, group, light, runes, ring, x: p.x, z: p.z, handle: null };
    this.stones.push(s);
    if (this.q.flag(`${id}Read`)) ring.material.opacity = 0.12;
    s.handle = this.w._interactable({
      id: `act2:${id}`, x: p.x, z: p.z, r: 2.4, y: 1.8,
      label: LABEL, sub: G.t?.('act2.read') ?? 'Lesen [F]', color: '#bfe4ff', object: group, kind: 'use',
      onUse: () => this._read(s),
    });
  }

  _read(s) {
    if (!s || !this.stones.includes(s)) return;
    const flag = `${s.id}Read`;
    G.audio?.play?.('world_shrine_cleansed', { x: s.x, z: s.z });
    G.fx?.burst?.('beam_sparkle', s.x, 1.4, s.z, { count: 18, color: '#d8f0ff', light: false });
    G.dialogue?.open?.(s.id);
    if (this.q.flag(flag)) return;
    this.q.setFlag(flag, true);
    // der Reihe nach melden (die Ziele sind fest geordnet), bis zur ersten ungelesenen Tafel
    for (const id of Object.keys(STONES)) {
      if (!this.q.flag(`${id}Read`)) break;
      this.q.notify({ type: 'interact', target: id, area: STONE_AREA, quiet: id !== s.id });
    }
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

// ================================================================================================================
// Akt II, Kapitel 2 – „Wo kreuzen sich die Ströme?“ (Quest crossingStreams)
// Gerlach kennt aus alten Flurkarten drei „Grenzsteine“ in den Wendelauen, die nie zu einer Grenze passten. Es sind
// Peilsteine der Erbauer: Stein mit Kristallkappe, gesetzt über einem Strom. Liest der Held einen (F), zeigt ihm die
// Geflechtsicht den Strom darunter als Kette kalter Lichtpunkte, die in eine Richtung zieht. Die drei Linien treffen
// sich im Ahnenhain: dort liegt, unter Gras, ein Siegel aus Stein und Kristall. Berührt der Held es, antwortet etwas
// tief darunter, und der Wanderer steht plötzlich neben ihm (quests/worldQuests.js, Flag wandererCrossingMet).
// ================================================================================================================
const CROSS_QUEST = 'crossingStreams';
const PEIL = {
  peilStone1: { x: 24, z: 66, label: 'Peilstein am Feldweg' },
  peilStone2: { x: -62, z: 30, label: 'Peilstein am Westhof' },
  peilStone3: { x: 31, z: -36, label: 'Peilstein am Glashaus' },
};
const CROSSING = { id: 'crossingSeal', x: -58, z: -60, label: 'Siegel im Ahnenhain' };
const MOTE_SPACING = 2.6;

export class CrossingStreams {
  constructor(world) {
    this.w = world;
    this.q = world.q;
    this.stones = new Map();   // id → { id, group, crystal, light, handle, x, z }
    this.seal = null;          // { group, crystal, ring, light, handle, x, z }
    this.streams = null;       // InstancedMesh der Lichtpunkte aller gelesenen Steine
    this.lines = [];           // { x, z, dx, dz, len, n, from }
    this._t = 0;
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3();
    this._p = new THREE.Vector3();
  }

  get active() { return this.q.state(CROSS_QUEST) === 'active'; }
  read(id) { return !!this.q.flag(`${id}Read`); }
  allRead() { return Object.keys(PEIL).every((id) => this.read(id)); }

  /** Kreuzungspunkt (begehbar eingerastet, sobald die Wendelauen geladen sind). */
  crossing() {
    if (!this._cross && G.world?.id === 'greyfields') this._cross = G.nav?.nearestWalkable?.(CROSSING.x, CROSSING.z, 1.2, 10) || { x: CROSSING.x, z: CROSSING.z };
    return this._cross || { x: CROSSING.x, z: CROSSING.z };
  }

  enter(area) {
    this.exit();
    if (area !== 'greyfields' || !this.active) return;
    try {
      for (const id of Object.keys(PEIL)) this._buildStone(id);
      if (this.allRead()) this._buildSeal();
      this._rebuildStreams();
    } catch (e) { console.error('[act2] crossing', e); }
  }

  exit() {
    for (const s of this.stones.values()) this._dispose(s);
    this.stones.clear();
    if (this.seal) { this._dispose(this.seal); this.seal = null; }
    if (this.streams) { this.streams.parent?.remove(this.streams); this.streams.geometry.dispose(); this.streams.material.dispose(); this.streams = null; }
    this.lines = [];
    this._cross = null;
  }

  _dispose(s) {
    try { s.handle?.remove?.(); } catch (e) { /* */ }
    try { s.light?.remove?.(); } catch (e) { /* */ }
    s.group.parent?.remove(s.group);
    G.assets?.disposeObject?.(s.group);
  }

  handles(target) { return target in PEIL || target === CROSSING.id; }

  locate(target) {
    if (!this.active) return null;
    if (target in PEIL) {
      if (this.read(target)) return null;
      const s = this.stones.get(target);
      const p = s || PEIL[target];
      return { x: p.x, z: p.z, r: 3, label: PEIL[target].label };
    }
    if (target === CROSSING.id) {
      if (!this.allRead() || this.q.flag('crossingSealTouched')) return null;
      const c = this.crossing();
      return { x: c.x, z: c.z, r: 4, label: CROSSING.label };
    }
    return null;
  }

  update(dt) {
    if (!this.stones.size && !this.seal) return;
    this._t += dt;
    for (const s of this.stones.values()) {
      s.crystal.rotation.y += dt * (s.read ? 0.9 : 0.35);
      s.crystal.position.y = 1.55 + Math.sin(this._t * 1.6 + s.x) * 0.05;
    }
    if (this.seal) {
      this.seal.ring.rotation.z -= dt * 0.25;
      this.seal.crystal.rotation.y += dt * 0.5;
      this.seal.ring.material.opacity = 0.35 + 0.2 * Math.sin(this._t * 2.2);
    }
    this._updateStreams();
  }

  // -------------------------------------------------------------------------------------------- Peilsteine
  _buildStone(id) {
    const def = PEIL[id];
    const p = G.nav?.nearestWalkable?.(def.x, def.z, 0.9, 10) || def;
    const group = new THREE.Group();
    group.name = `act2_${id}`;
    group.position.set(p.x, 0, p.z);
    group.rotation.y = (p.x * 7 + p.z * 3) % (Math.PI * 2);

    // verwitterter Stein, schief ins Gras gesunken
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6d6a62, roughness: 0.95 });
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 1.4, 6), stoneMat);
    stone.position.y = 0.6;
    stone.rotation.z = 0.12; stone.rotation.x = -0.06;
    stone.castShadow = true; stone.receiveShadow = true;
    group.add(stone);
    // die Kristallkappe (Uldrun) auf dem Stein (Ardun): das Zeichen der Erbauer
    const read = this.read(id);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), new THREE.MeshStandardMaterial({
      color: 0x9fd4ff, emissive: 0x6ab8ff, emissiveIntensity: read ? 1.6 : 0.5, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.92,
    }));
    crystal.scale.set(1, 1.6, 1);
    crystal.position.y = 1.55;
    group.add(crystal);
    G.world.current.group.add(group);

    const light = G.lights?.add?.({ x: p.x, y: 1.8, z: p.z, color: 0xbfe4ff, intensity: read ? 7 : 3, distance: 6, flicker: 0.05, priority: 0.5 }) || null;
    const s = { id, group, crystal, light, x: p.x, z: p.z, read, handle: null };
    s.handle = this.w._interactable({
      id: `act2:${id}`, x: p.x, z: p.z, r: 2.4, y: 1.6,
      label: def.label, sub: G.t?.('act2.read') ?? 'Lesen [F]', color: '#bfe4ff', object: group, kind: 'use',
      onUse: () => this._readStone(s),
    });
    this.stones.set(id, s);
  }

  _readStone(s) {
    G.audio?.play?.('world_shrine_cleansed', { x: s.x, z: s.z });
    G.fx?.burst?.('beam_sparkle', s.x, 1.5, s.z, { count: 20, color: '#d8f0ff', light: false });
    G.fx?.column?.(s.x, s.z, { color: 0xbfe4ff, height: 5, dur: 0.8, radius: 0.4 });
    G.dialogue?.open?.(s.id);
    if (this.read(s.id)) return;
    this.q.setFlag(`${s.id}Read`, true);
    s.read = true;
    s.crystal.material.emissiveIntensity = 1.6;
    if (s.light) try { s.light.intensity = 7; } catch (e) { /* */ }
    this._rebuildStreams();
    // Questziele laufen der Reihe nach (ein späteres Ziel würde frühere überspringen): gelesene Steine in
    // Reihenfolge melden, bis zum ersten ungelesenen
    for (const id of Object.keys(PEIL)) {
      if (!this.read(id)) break;
      this.q.notify({ type: 'interact', target: id, area: 'greyfields' });
    }
    if (this.allRead() && !this.seal) {
      this._buildSeal();
      G.ui?.toast?.(G.t?.('act2.streams_meet') ?? 'Die drei Linien laufen im Ahnenhain zusammen.', 4.5);
    }
    G.save?.write?.('act2_peil');
  }

  // -------------------------------------------------------------------------------------------- Ströme
  /** Je gelesenem Peilstein eine Kette von Lichtpunkten vom Stein zum Kreuzungspunkt. */
  _rebuildStreams() {
    if (this.streams) { this.streams.parent?.remove(this.streams); this.streams.geometry.dispose(); this.streams.material.dispose(); this.streams = null; }
    const c = this.crossing();
    this.lines = [];
    let total = 0;
    for (const s of this.stones.values()) {
      if (!s.read) continue;
      const dx = c.x - s.x, dz = c.z - s.z, len = Math.hypot(dx, dz);
      if (len < 1) continue;
      const n = Math.floor(len / MOTE_SPACING);
      this.lines.push({ x: s.x, z: s.z, dx: dx / len, dz: dz / len, len, n, from: total });
      total += n;
    }
    if (!total) return;
    const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({
      color: 0xbfe4ff, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending,
    }), total);
    mesh.name = 'act2_streams';
    mesh.frustumCulled = false;
    G.world.current.group.add(mesh);
    this.streams = mesh;
    this._updateStreams();
  }

  _updateStreams() {
    const m = this.streams;
    if (!m) return;
    const t = this._t;
    for (const L of this.lines) {
      for (let i = 0; i < L.n; i++) {
        // die Punkte ziehen langsam zum Kreuz; eine Welle läuft mit, damit die Richtung lesbar ist
        const d = (i * MOTE_SPACING + t * 1.6) % L.len;
        const wave = 0.5 + 0.5 * Math.sin(d * 0.35 - t * 3.2);
        const fade = Math.min(1, d / 4, (L.len - d) / 3);
        this._p.set(L.x + L.dx * d, 0.45 + Math.sin(t * 2 + i) * 0.08 + wave * 0.25, L.z + L.dz * d);
        const sc = (0.55 + wave * 0.75) * Math.max(0.05, fade);
        this._s.set(sc, sc * 1.4, sc);
        this._m.compose(this._p, this._q, this._s);
        m.setMatrixAt(L.from + i, this._m);
      }
    }
    m.instanceMatrix.needsUpdate = true;
  }

  // -------------------------------------------------------------------------------------------- Siegel
  _buildSeal() {
    if (this.seal) return;
    const c = this.crossing();
    const group = new THREE.Group();
    group.name = 'act2_crossingSeal';
    group.position.set(c.x, 0, c.z);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6a675f, roughness: 0.95 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.22, 28), stoneMat);
    disc.position.y = 0.06;
    disc.receiveShadow = true;
    group.add(disc);
    const runes = new THREE.Mesh(new THREE.CircleGeometry(1.95, 40), new THREE.MeshBasicMaterial({
      map: runeTexture('crossingSeal'), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    runes.rotation.x = -Math.PI / 2;
    runes.position.y = 0.18;
    group.add(runes);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.25, 2.55, 48), new THREE.MeshBasicMaterial({
      color: 0xbfe4ff, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false,
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    group.add(ring);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), new THREE.MeshStandardMaterial({
      color: 0x9fd4ff, emissive: 0x6ab8ff, emissiveIntensity: 1.2, roughness: 0.2, transparent: true, opacity: 0.9,
    }));
    crystal.scale.set(1, 1.5, 1);
    crystal.position.y = 0.55;
    group.add(crystal);
    G.world.current.group.add(group);
    const light = G.lights?.add?.({ x: c.x, y: 1.4, z: c.z, color: 0xbfe4ff, intensity: 10, distance: 9, flicker: 0.06, priority: 0.7 }) || null;
    const s = this.seal = { group, crystal, ring, light, x: c.x, z: c.z, handle: null };
    s.handle = this.w._interactable({
      id: 'act2:crossingSeal', x: c.x, z: c.z, r: 3, y: 1.2,
      label: CROSSING.label, sub: G.t?.('act2.touch') ?? 'Berühren [F]', color: '#bfe4ff', object: group, kind: 'use',
      onUse: () => this._touchSeal(),
    });
  }

  _touchSeal() {
    const s = this.seal;
    if (!s) return;
    G.audio?.play?.('world_shrine_cleansed', { x: s.x, z: s.z });
    G.fx?.burst?.('beam_sparkle', s.x, 0.8, s.z, { count: 34, color: '#d8f0ff', light: false, scale: 1.2 });
    G.cam?.shake?.(0.25, 0.5);
    G.dialogue?.open?.('crossingSeal');
    if (this.q.flag('crossingSealTouched')) return;
    this.q.setFlag('crossingSealTouched', true);
    this.q.notify({ type: 'interact', target: CROSSING.id, area: 'greyfields' });
    G.save?.write?.('act2_seal');
    // der Wanderer steht danach neben dem Siegel (worldQuests._spawnWanderer, Fall „wandererCrossing“)
    this.w._spawnWanderer('greyfields').then(() => {
      const n = this.w.wanderer;
      if (n) G.fx?.column?.(n.pos.x, n.pos.z, { color: 0xbfe4ff, height: 6, dur: 0.9, radius: 0.6 });
    }).catch((e) => console.error('[act2] wanderer', e));
  }

  /** Platz für den Wanderer neben dem Siegel. */
  wandererSpot() {
    const c = this.crossing();
    return G.nav?.nearestWalkable?.(c.x + 3.4, c.z + 2.2, 0.4, 5) || { x: c.x + 3.4, z: c.z + 2.2 };
  }
}

// ================================================================================================================
// Akt I, „Wo das Wasser zuerst stand“ (Quest firstWater, Weltkonzept Ardun 6a)
// Das Wasser, das das Archiv füllte, kam vom Quelltopf des Wendelbachs. An der Klause dort hat der Vater gearbeitet:
// der Quelltopf (F: lesen) und sein Pult in der Werkstatt mit einem Brief an sein Kind (Landmarke workshop des
// Schauplatzes klause). Danach zu Maren.
// ================================================================================================================
const WATER_QUEST = 'firstWater';
const WATER_AREA = 'klause';
const SPRING = 'firstWaterSpring';
const DESK = 'fatherDesk';

export class FirstWater {
  constructor(world) {
    this.w = world;
    this.q = world.q;
    this.spot = null;     // { x, z, ix, iz, lx, lz } Mitte der Kammer, Richtung hinein, seitlich
    this.items = [];      // [{ id, group, light, handle, x, z }]
    this.glow = null;
    this._t = 0;
  }

  get active() { return this.q.state(WATER_QUEST) === 'active'; }

  enter(area, level) {
    this.exit();
    // nach der Quest bleiben Quelltopf und Pult als Einrichtung der Werkstatt stehen (ohne Interaktion)
    const st = this.q.state(WATER_QUEST);
    if (area !== WATER_AREA || (st !== 'active' && st !== 'done')) return;
    try { this._build(); } catch (e) { console.error('[act2] firstWater', e); }
  }

  exit() {
    for (const it of this.items) {
      try { it.handle?.remove?.(); } catch (e) { /* */ }
      try { it.light?.remove?.(); } catch (e) { /* */ }
      it.group.parent?.remove(it.group);
      G.assets?.disposeObject?.(it.group);
    }
    this.items = [];
    this.glow = null;
    this.spot = null;
  }

  handles(target) { return target === SPRING || target === DESK; }

  locate(target) {
    if (!this.active || !this.handles(target) || this.q.flag(`${target}Read`)) return null;
    const it = this.items.find((i) => i.id === target);
    if (it) return { x: it.x, z: it.z, r: 2.5, label: target === SPRING ? 'Der Quelltopf' : 'Schreibpult deines Vaters' };
    return null;
  }

  update(dt) {
    if (!this.glow) return;
    this._t += dt;
    this.glow.material.opacity = 0.45 + 0.25 * Math.sin(this._t * 1.7);
    this.glow.rotation.z += dt * 0.2;
  }

  /** Die Werkstatt vor der Klause, am Quelltopf (Landmarke des Schauplatzes, mit Blickrichtung). */
  _place() {
    const w = G.world?.current?.built?.landmarks?.workshop;
    return { ix: 0, iz: -1, lx: 1, lz: 0, ...(w || { x: 0, z: 0 }) };
  }

  _build() {
    const S = this.spot = this._place();
    const root = G.world.current.group;
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5a5f5c, roughness: 0.95 });

    // Quelltopf: ein Becken mit Kalkringen, ein Faden kaltes Licht in der Mitte
    const sp = { x: S.x - S.ix * 0.2, z: S.z - S.iz * 0.2 };
    const g1 = new THREE.Group();
    g1.name = 'act2_firstWaterSpring';
    g1.position.set(sp.x, 0, sp.z);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.14, 8, 28), stoneMat);
    rim.rotation.x = -Math.PI / 2; rim.position.y = 0.08; rim.receiveShadow = true;
    g1.add(rim);
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.8, 28), new THREE.MeshStandardMaterial({ color: 0x1d3a44, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.85 }));
    water.rotation.x = -Math.PI / 2; water.position.y = 0.05;
    g1.add(water);
    const glow = this.glow = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.7, 32), new THREE.MeshBasicMaterial({
      color: 0xbfe4ff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.07;
    g1.add(glow);
    root.add(g1);
    this._item(SPRING, g1, sp, 'Der Quelltopf', 'act2.read', 1.0);

    // Schreibpult des Vaters an der Seitenwand, Blick in die Kammer
    const dp = { x: S.x + S.lx * 1.55 + S.ix * 0.5, z: S.z + S.lz * 1.55 + S.iz * 0.5 };
    const g2 = new THREE.Group();
    g2.name = 'act2_fatherDesk';
    g2.position.set(dp.x, 0, dp.z);
    g2.rotation.y = Math.atan2(-S.lx, -S.lz);
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 0.85 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 0.6), wood);
    top.position.y = 0.82; top.rotation.x = -0.18; top.castShadow = true;
    g2.add(top);
    for (const [x, z] of [[-0.48, -0.24], [0.48, -0.24], [-0.48, 0.24], [0.48, 0.24]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.8, 0.07), wood);
      leg.position.set(x, 0.4, z);
      g2.add(leg);
    }
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.01, 0.3), new THREE.MeshStandardMaterial({ color: 0xd8ccae, roughness: 0.9 }));
    paper.position.set(-0.15, 0.87, 0.02); paper.rotation.x = -0.18;
    g2.add(paper);
    const cand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, emissive: 0xffb060, emissiveIntensity: 0.4 }));
    cand.position.set(0.38, 0.93, -0.1);
    g2.add(cand);
    root.add(g2);
    this._item(DESK, g2, dp, 'Schreibpult deines Vaters', 'act2.read', 1.1, 0xffc78a);
  }

  _item(id, group, p, label, sub, y, color = 0xbfe4ff) {
    const light = G.lights?.add?.({ x: p.x, y: 1.4, z: p.z, color, intensity: 6, distance: 6, flicker: 0.08, priority: 0.6 }) || null;
    const it = { id, group, light, x: p.x, z: p.z, handle: null };
    this.items.push(it);
    if (!this.active) return it;
    it.handle = this.w._interactable({
      id: `act2:${id}`, x: p.x, z: p.z, r: 2.0, y: y + 0.6,
      label, sub: G.t?.(sub) ?? 'Lesen [F]', color: '#bfe4ff', object: group, kind: 'use',
      onUse: () => this._use(it),
    });
    return it;
  }

  _use(it) {
    G.audio?.play?.(it.id === SPRING ? 'world_shrine_cleansed' : 'ui_dialogue', { x: it.x, z: it.z });
    if (it.id === SPRING) G.fx?.burst?.('beam_sparkle', it.x, 0.5, it.z, { count: 18, color: '#d8f0ff', light: false });
    G.dialogue?.open?.(it.id);
    const flag = `${it.id}Read`;
    if (!this.q.flag(flag)) { this.q.setFlag(flag, true); G.save?.write?.('act2_firstWater'); }
    // Ziele der Reihe nach melden (erst die Senke, dann das Pult)
    for (const id of [SPRING, DESK]) {
      if (!this.q.flag(`${id}Read`)) break;
      this.q.notify({ type: 'interact', target: id, area: WATER_AREA });
    }
  }
}

// ================================================================================================================
// Gemeinsame Bausteine für Kapitel 4 und 5: ein Kristallknoten mit Lichtring und ein Wellen-Kampf um ihn.
// ================================================================================================================
function heroLevel() { return Math.max(1, G.character?.level || G.player?.level || 1); }

const NODE_TYPE_SET = new Set(['flame', 'ash', 'iron', 'bone', 'wrath', 'frost', 'storm', 'blood', 'shadow', 'nature', 'light', 'spirit']);
const ACT2_NODE_TYPES = { nodeBell: 'nature', nodeArchive: 'storm', nodeShaft: 'bone' };

/**
 * Hochdetaillierter Resonanz-Knoten des Geflechts (einer der 12 individuellen Blender-PBR-Knoten
 * assets/models/custom/node_<type>.glb mit animierbarem NodeCrystal & NodeRing, plus Lichtring).
 * Synchroner Fallback-Rückgabewert { group, crystal, ring, nodeRing, crystalBaseY } wird beim
 * Eintreffen des GLB nahtlos aufgewertet.
 */
export function buildNode(root, x, z, name, nodeType = null) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, 0, z);

  // Sofortiger leichter Fallback, bis das individuelle Blender-GLB geladen ist
  const fallbackGroup = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5e5d58, roughness: 0.95 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.35, 8), stoneMat);
  base.position.y = 0.17; base.castShadow = true; base.receiveShadow = true;
  fallbackGroup.add(base);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshStandardMaterial({
    color: 0x9fd4ff, emissive: 0x6ab8ff, emissiveIntensity: 0.45, roughness: 0.2, transparent: true, opacity: 0.92,
  }));
  crystal.scale.set(1, 2.1, 1);
  crystal.position.y = 1.5;
  fallbackGroup.add(crystal);
  group.add(fallbackGroup);

  const ring = new THREE.Mesh(new THREE.RingGeometry(1.38, 1.66, 40), new THREE.MeshBasicMaterial({
    color: 0xbfe4ff, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false,
  }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04;
  group.add(ring);
  root.add(group);

  const ret = { group, crystal, ring, nodeRing: null, crystalBaseY: 1.5, ready: Promise.resolve() };

  const resolvedType = NODE_TYPE_SET.has(nodeType)
    ? nodeType
    : (ACT2_NODE_TYPES[String(name || '').replace(/^act2_/, '')] || 'spirit');
  const glbPath = `assets/models/custom/node_${resolvedType}.glb`;
  if (G.assets?.has?.(glbPath) && G.assets?.loadGLB) {
    ret.ready = G.assets.loadGLB(glbPath).then((gltf) => {
      if (!gltf?.scene || !group.parent) return;
      const model = gltf.scene.clone(true);
      let glbCrystal = null;
      let glbRing = null;
      model.traverse((m) => {
        if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; }
        if (m.name === 'NodeCrystal') glbCrystal = m;
        if (m.name === 'NodeRing') glbRing = m;
      });
      if (glbCrystal) {
        // Material klonen, damit emissiveIntensity-Änderungen (surging/tuned) nur diesen Knoten betreffen
        if (glbCrystal.material?.clone) glbCrystal.material = glbCrystal.material.clone();
        glbCrystal.rotation.z = ret.crystal.rotation.z;
        if (ret.crystal.material?.emissiveIntensity && glbCrystal.material && 'emissiveIntensity' in glbCrystal.material) {
          glbCrystal.material.emissiveIntensity = Math.min(1.15, ret.crystal.material.emissiveIntensity);
        }
        ret.crystalBaseY = glbCrystal.position.y || 1.95;
        ret.crystal = glbCrystal;
      }
      if (glbRing) ret.nodeRing = glbRing;
      group.remove(fallbackGroup);
      group.add(model);
    }).catch(() => { /* Fallback bleibt sichtbar */ });
  }
  return ret;
}

/** Wellen von Verwerfungen um einen Punkt; onClear, wenn alle gefallen sind. Gibt eine Abbruch-Funktion zurück. */
export function startSurge(x, z, packId, mix, extras, onClear) {
  const M = G.monsters;
  if (!M) { onClear(); return () => {}; }
  const lv = heroLevel();
  const enemyType = (t) => (MONSTER_TYPES[t]?.faction || 'enemy') === 'enemy';
  mix = mix.filter((e) => enemyType(e.type));
  let n = 0;
  try {
    const ms = M.spawnPack(null, x, z, 0, { mix, level: lv, packId, aggro: true, emerge: true, spacing: 1.1, faction: 'enemy' }) || [];
    n += ms.length;
    for (const e of extras || []) {
      const p = G.nav?.nearestWalkable?.(x + e.dx, z + e.dz, 0.8, 6) || { x: x + e.dx, z: z + e.dz };
      const m = M.spawn(e.type, p.x, p.z, { level: lv + 1, rank: e.rank || 'rare', name: e.name, packId, aggro: true, emerge: true });
      if (m) n++;
    }
  } catch (err) { console.error('[act2] surge', err); }
  if (!n) { onClear(); return () => {}; }
  // fertig, sobald kein feindlicher Gegner dieser Welle mehr lebt (Ereignis oder Nachzählen alle 0,5 s)
  let done = false;
  const living = () => M.list.some((m) => m.alive && m.packId === packId && m.faction === 'enemy');
  const finish = () => { if (done) return; done = true; stop(); onClear(); };
  const offEv = G.events.on('pack:cleared', (ev) => { if (ev.packId === packId) finish(); });
  const iv = setInterval(() => { if (!living()) finish(); }, 500);
  const stop = () => { offEv?.(); clearInterval(iv); };
  return () => { done = true; stop(); };
}

// ================================================================================================================
// Akt II, Kapitel 4 – „Drei Ströme, ein Klang“ (Quest threeNodes)
// Der Brief des Vaters: Die drei Ströme müssen gleichzeitig klingen. Ihre Knoten liegen im Welkmoor, in der
// Rabenklamm und unter den Hügelgräbern (Schauplätze der Wendelauen, Landmarke node). An jedem Knoten legt der Held
// den Splitter an (F). Der Knoten antwortet, lose Glut bricht aus, Verwerfungen formen sich. Sind sie gefallen,
// klingt der Knoten ruhig weiter (Flag nodeXTuned, Dialog nodeX).
// ================================================================================================================
const NODES_QUEST = 'threeNodes';
const NODES = {
  // Ids aus der ersten Fassung (Turm, Archiv, Schächte) bleiben wegen gespeicherter Flags; die Orte sind neu
  nodeBell: { area: 'welkmoor', label: 'Knoten im Welkmoor',
    mix: [{ type: 'ghoulDrowned', n: 8 }, { type: 'bloater', n: 2 }, { type: 'shieldbearer', n: 1 }] },
  nodeArchive: { area: 'rabenklamm', label: 'Knoten in der Rabenklamm',
    mix: [{ type: 'ghoul', n: 6 }, { type: 'archer', n: 3 }, { type: 'burrower', n: 2 }] },
  nodeShaft: { area: 'huegelgraeber', label: 'Knoten unter den Hügelgräbern',
    mix: [{ type: 'ghoul', n: 6 }, { type: 'archer', n: 2 }, { type: 'knight', n: 1 }, { type: 'shieldbearer', n: 1 }] },
};

export class ThreeNodes {
  constructor(world) {
    this.w = world;
    this.q = world.q;
    this.node = null;   // { id, group, crystal, ring, light, handle, x, z, tuned, surging }
    this._off = null;
    this._t = 0;
  }

  get active() { return this.q.state(NODES_QUEST) === 'active'; }
  tuned(id) { return !!this.q.flag(`${id}Tuned`); }

  enter(area, level) {
    this.exit();
    if (!this.active) return;
    const lv = level || G.world?.current?.level || 1;
    const id = Object.keys(NODES).find((k) => NODES[k].area === area && (!NODES[k].level || NODES[k].level === lv));
    this._sync();
    if (!id) return;
    try { this._build(id); } catch (e) { console.error('[act2] node', e); }
  }

  /** Gestimmte Knoten der Reihe nach melden (holt nach, was die feste Zielreihenfolge zurückgehalten hat). */
  _sync() {
    for (const id of Object.keys(NODES)) {
      if (!this.tuned(id)) break;
      this.q.notify({ type: 'interact', target: id, area: NODES[id].area, level: NODES[id].level || 1, quiet: true });
    }
  }

  exit() {
    if (this._off) { this._off(); this._off = null; }
    const n = this.node;
    if (!n) return;
    try { n.handle?.remove?.(); } catch (e) { /* */ }
    try { n.light?.remove?.(); } catch (e) { /* */ }
    n.group.parent?.remove(n.group);
    G.assets?.disposeObject?.(n.group);
    this.node = null;
  }

  handles(target) { return target in NODES; }

  locate(target) {
    if (!this.active || !(target in NODES) || this.tuned(target)) return null;
    const n = this.node;
    if (n && n.id === target) return { x: n.x, z: n.z, r: 3, label: NODES[target].label };
    return null;
  }

  update(dt) {
    const n = this.node;
    if (!n) return;
    this._t += dt;
    n.crystal.rotation.y += dt * (n.tuned ? 1.1 : n.surging ? 2.6 : 0.3);
    n.crystal.position.y = 1.5 + Math.sin(this._t * (n.surging ? 5 : 1.4)) * (n.surging ? 0.12 : 0.05);
    n.ring.material.opacity = n.tuned ? 0.45 + 0.15 * Math.sin(this._t * 2) : n.surging ? 0.3 + 0.3 * Math.abs(Math.sin(this._t * 6)) : 0.22;
    n.ring.rotation.z += dt * (n.tuned ? 0.6 : 0.15);
  }

  _spot() {
    const p = G.world?.current?.built?.landmarks?.node || { x: 0, z: 0 };
    return G.nav?.nearestWalkable?.(p.x, p.z, 0.9, 8) || p;
  }

  _build(id) {
    const p = this._spot(id);
    const v = buildNode(G.world.current.group, p.x, p.z, `act2_${id}`, ACT2_NODE_TYPES[id]);
    const tuned = this.tuned(id);
    const n = this.node = { id, ...v, light: null, handle: null, x: p.x, z: p.z, tuned, surging: false };
    if (tuned) n.crystal.material.emissiveIntensity = 1.8;
    n.light = G.lights?.add?.({ x: p.x, y: 1.9, z: p.z, color: 0xbfe4ff, intensity: tuned ? 9 : 4, distance: 8, flicker: 0.06, priority: 0.7 }) || null;
    n.handle = this.w._interactable({
      id: `act2:${id}`, x: p.x, z: p.z, r: 2.4, y: 2.2,
      label: NODES[id].label, sub: G.t?.('act2.attune') ?? 'Splitter anlegen [F]', color: '#bfe4ff', object: n.group, kind: 'use',
      onUse: () => this._use(n),
    });
  }

  _use(n) {
    if (n.tuned) { G.dialogue?.open?.(n.id); return; }
    if (n.surging) { G.ui?.toast?.(G.t?.('act2.surge_hold') ?? 'Der Knoten bebt. Erst müssen die Verwerfungen fallen.', 2.5); return; }
    n.surging = true;
    n.crystal.material.emissiveIntensity = 1.2;
    G.audio?.play?.('world_shrine_cleansed', { x: n.x, z: n.z });
    G.fx?.column?.(n.x, n.z, { color: 0xbfe4ff, height: 7, dur: 1.1, radius: 0.7 });
    G.fx?.burst?.('ember', n.x, 1.2, n.z, { count: 30, scale: 0.8 });
    G.cam?.shake?.(0.3, 0.6);
    G.ui?.toast?.(G.t?.('act2.surge') ?? 'Der Knoten antwortet, und lose Glut bricht aus dem Boden!', 3.5);
    const cx = n.x, cz = n.z;
    this._off = startSurge(cx, cz + 0.01, `act2_${n.id}`, NODES[n.id].mix, [], () => {
      this._off = null;
      if (this.node !== n) return;
      this._tune(n);
    });
  }

  _tune(n) {
    n.surging = false; n.tuned = true;
    n.crystal.material.emissiveIntensity = 1.8;
    if (n.light) try { n.light.intensity = 9; } catch (e) { /* */ }
    G.fx?.burst?.('beam_sparkle', n.x, 1.6, n.z, { count: 30, color: '#d8f0ff', light: false, scale: 1.1 });
    G.audio?.play?.('world_shrine_cleansed', { x: n.x, z: n.z });
    this.q.setFlag(`${n.id}Tuned`, true);
    G.ui.whenCalm(() => G.dialogue?.open?.(n.id));
    // Ziele in Reihenfolge melden (Moor, Klamm, Hügelgräber), bis zum ersten ungestimmten Knoten
    this._sync();
    const left = Object.keys(NODES).filter((id) => !this.tuned(id)).length;
    G.ui?.toast?.(left ? (G.t?.('act2.nodes_left', { n: left }) ?? `Noch ${left} Knoten schweigen.`) : (G.t?.('act2.nodes_done') ?? 'Alle drei Knoten klingen. Du hörst sie, wohin du auch gehst.'), 4);
    G.save?.write?.('act2_node');
  }
}

// ================================================================================================================
// Akt II, Kapitel 5 – „Der im Kreuz der Ströme“ (Quest vaelithUnbound, Finale von Akt II)
// Mit drei klingenden Knoten antwortet das Siegel im Ahnenhain. Berührt der Held es mit dem Splitter, erheben sich
// die Siegelwächter (Stein und Kristall) mit ihren Hüllen. Fallen sie, löst er das Siegel (Dialog sealRelease):
// Der Gefangene ist der Wanderer, Vaelith. Er steht danach am Siegel (Gespräch vaelith), dann zu Maren.
// Nach der Befreiung wartet Vaelith in Hallstein am Rissobelisk (Mentor, Story-Bibel §3.2).
// ================================================================================================================
const UNBOUND_QUEST = 'vaelithUnbound';

export class VaelithUnbound {
  constructor(world, crossing) {
    this.w = world;
    this.q = world.q;
    this.cross = crossing;   // CrossingStreams (Kreuzungspunkt)
    this.seal = null;
    this.vaelith = null;     // NPC in den Wendelauen oder in Hallstein
    this._off = null;
    this._t = 0;
  }

  get state() { return this.q.state(UNBOUND_QUEST); }
  get freed() { return !!this.q.flag('vaelithFreed'); }

  enter(area) {
    this.exit();
    try {
      if (area === 'greyfields' && this.state === 'active') this._buildSeal();
      if (area === 'greyfields' && this.state === 'active' && this.freed && !this.q.flag('vaelithSpoken')) this._spawnVaelith('greyfields');
      if (area === 'town' && this.freed) this._spawnVaelith('town');
    } catch (e) { console.error('[act2] unbound', e); }
  }

  exit() {
    if (this._off) { this._off(); this._off = null; }
    if (this.seal) {
      const s = this.seal;
      try { s.handle?.remove?.(); } catch (e) { /* */ }
      try { s.light?.remove?.(); } catch (e) { /* */ }
      s.group.parent?.remove(s.group);
      G.assets?.disposeObject?.(s.group);
      this.seal = null;
    }
    if (this.vaelith) { try { G.npcs?.remove?.('vaelith'); } catch (e) { /* */ } this.vaelith = null; }
  }

  handles(target) { return ['sealWake', 'sealGuardians', 'sealRelease', 'vaelith'].includes(target); }

  locate(target) {
    if (target === 'vaelith') {
      const n = this.vaelith;
      return n ? { x: n.pos.x, z: n.pos.z, r: 3, label: 'Vaelith' } : null;
    }
    if (this.state !== 'active') return null;
    const c = this.cross.crossing();
    return { x: c.x, z: c.z, r: 4, label: 'Siegel im Ahnenhain' };
  }

  update(dt) {
    const s = this.seal;
    if (!s) return;
    this._t += dt;
    s.ring.rotation.z -= dt * (s.fighting ? 1.2 : 0.4);
    s.crystal.rotation.y += dt * (s.open ? 0.2 : 0.8);
    s.ring.material.opacity = s.open ? 0.15 : 0.45 + 0.25 * Math.sin(this._t * (s.fighting ? 6 : 2.4));
    s.column.material.opacity = s.open ? 0 : 0.18 + 0.1 * Math.sin(this._t * 1.8);
  }

  _buildSeal() {
    const c = this.cross.crossing();
    const root = G.world.current.group;
    const group = new THREE.Group();
    group.name = 'act2_sealFinal';
    group.position.set(c.x, 0, c.z);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6a675f, roughness: 0.95 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.22, 28), stoneMat);
    disc.position.y = 0.06; disc.receiveShadow = true;
    group.add(disc);
    const runes = new THREE.Mesh(new THREE.CircleGeometry(1.95, 40), new THREE.MeshBasicMaterial({
      map: runeTexture('crossingSeal'), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    runes.rotation.x = -Math.PI / 2; runes.position.y = 0.18;
    group.add(runes);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.25, 2.6, 48), new THREE.MeshBasicMaterial({
      color: 0xbfe4ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false,
    }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
    group.add(ring);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), new THREE.MeshStandardMaterial({
      color: 0x9fd4ff, emissive: 0x6ab8ff, emissiveIntensity: 1.6, roughness: 0.2, transparent: true, opacity: 0.9,
    }));
    crystal.scale.set(1, 1.5, 1); crystal.position.y = 0.6;
    group.add(crystal);
    // die drei klingenden Ströme stehen jetzt als Lichtsäule über dem Siegel
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.6, 14, 24, 1, true), new THREE.MeshBasicMaterial({
      color: 0xbfe4ff, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    column.position.y = 7;
    group.add(column);
    root.add(group);
    const open = this.freed;
    if (open) { crystal.visible = false; column.visible = false; runes.material.opacity = 0.25; }
    const light = G.lights?.add?.({ x: c.x, y: 2, z: c.z, color: 0xbfe4ff, intensity: open ? 6 : 14, distance: 12, flicker: 0.06, priority: 0.9 }) || null;
    const s = this.seal = { group, crystal, ring, column, runes, light, x: c.x, z: c.z, fighting: false, open, handle: null };
    s.handle = this.w._interactable({
      id: 'act2:sealFinal', x: c.x, z: c.z, r: 3, y: 1.4,
      label: 'Siegel im Ahnenhain', sub: G.t?.('act2.touch') ?? 'Berühren [F]', color: '#bfe4ff', object: group, kind: 'use',
      onUse: () => this._use(),
    });
  }

  _use() {
    const s = this.seal;
    if (!s || s.fighting) return;
    if (this.freed) { G.dialogue?.open?.('sealRelease'); return; }
    if (!this.q.flag('sealGuardiansDown')) {
      // Siegel weckt seine Wächter (auch nach einem abgebrochenen Kampf wieder)
      if (!this.q.flag('sealWoken')) { this.q.setFlag('sealWoken', true); this.q.notify({ type: 'interact', target: 'sealWake', area: 'greyfields' }); }
      s.fighting = true;
      G.cam?.shake?.(0.4, 0.8);
      G.fx?.burst?.('beam_sparkle', s.x, 1, s.z, { count: 40, color: '#d8f0ff', light: false, scale: 1.3 });
      G.audio?.play?.('world_shrine_cleansed', { x: s.x, z: s.z });
      const ring = 7;
      // erst den Text lesen, die Wächter erheben sich beim Schließen
      G.dialogue.before('sealWake', () => { if (this.seal !== s) return; this._off = startSurge(s.x, s.z + ring, 'act2_sealGuard', [{ type: 'ghoul', n: 6 }, { type: 'archer', n: 2 }], [
        { type: 'knight', dx: -ring, dz: 0, rank: 'rare', name: 'Siegelwächter aus Stein' },
        { type: 'shieldbearerObsidian', dx: ring, dz: 0, rank: 'rare', name: 'Siegelwächter aus Kristall' },
      ], () => {
        this._off = null;
        s.fighting = false;
        this.q.setFlag('sealGuardiansDown', true);
        this.q.notify({ type: 'interact', target: 'sealGuardians', area: 'greyfields' });
        G.ui?.toast?.(G.t?.('act2.guardians_down') ?? 'Die Wächter zerfallen. Das Siegel wartet auf deine Hand.', 4);
        G.save?.write?.('act2_guardians');
      }); });
      return;
    }
    // Wächter gefallen: das Siegel lösen
    this.q.setFlag('vaelithFreed', true);
    s.open = true;
    s.crystal.visible = false;
    G.fx?.column?.(s.x, s.z, { color: 0xd8f0ff, height: 16, dur: 2.2, radius: 1.6 });
    G.fx?.burst?.('beam_sparkle', s.x, 1.5, s.z, { count: 70, color: '#d8f0ff', light: false, scale: 1.6 });
    G.cam?.shake?.(0.6, 1.4);
    G.audio?.play?.('world_shrine_cleansed', { x: s.x, z: s.z });
    if (s.light) try { s.light.intensity = 6; } catch (e) { /* */ }
    setTimeout(() => { if (this.seal === s) { s.column.visible = false; s.runes.material.opacity = 0.25; } }, 2200);
    G.dialogue?.open?.('sealRelease');
    this.q.notify({ type: 'interact', target: 'sealRelease', area: 'greyfields' });
    G.save?.write?.('act2_freed');
    this._spawnVaelith('greyfields').catch?.(() => {});
  }

  /** Vaelith als NPC: am offenen Siegel (bis zum ersten Gespräch) oder in Hallstein am Rissobelisk. */
  async _spawnVaelith(area) {
    if (!G.npcs?.spawn || this.vaelith) return;
    let pos, face;
    if (area === 'greyfields') {
      const c = this.cross.crossing();
      pos = G.nav?.nearestWalkable?.(c.x + 3.2, c.z + 2.4, 0.4, 5) || { x: c.x + 3.2, z: c.z + 2.4 };
      face = G.player ? { x: G.player.pos.x, z: G.player.pos.z } : c;
    } else {
      const O = G.townStructures?.getStructureDef?.('town_rift_obelisk') || { x: -9.5, z: 14.5 };
      pos = G.nav?.nearestWalkable?.(O.x - 2.6, O.z + 1.6, 0.4, 5) || { x: O.x - 2.6, z: O.z + 1.6 };
      face = { x: 0, z: 2 };   // blickt zum Ratsfeuer
    }
    const rot = Math.atan2(face.x - pos.x, face.z - pos.z);
    const n = await G.npcs.spawn('vaelith', pos.x, pos.z, rot, { mode: 'idle', noAI: true });
    if (!n) return;
    if (G.world?.id !== area) { G.npcs.remove('vaelith'); return; }
    this.vaelith = n;
    G.fx?.column?.(pos.x, pos.z, { color: 0xbfe4ff, height: 6, dur: 0.9, radius: 0.6 });
  }

  /** Gespräch mit Vaelith am Siegel erledigt (quests/worldQuests.js, npc:talk). */
  spoken() {
    if (this.state !== 'active' || !this.freed || this.q.flag('vaelithSpoken')) return;
    this.q.setFlag('vaelithSpoken', true);
    G.save?.write?.('act2_vaelith');
  }
}

/** Die Kapitel von Akt II hinter einer Schnittstelle (worldQuests ruft enter/exit/update/handles/locate). */
export class Act2 {
  constructor(world) {
    this.builders = new FirstBuilders(world);
    this.crossing = new CrossingStreams(world);
    this.water = new FirstWater(world);
    this.nodes = new ThreeNodes(world);
    this.unbound = new VaelithUnbound(world, this.crossing);
    this.story = new StoryProps(world);   // datengetriebene Quest-Objekte (quests/storyPropsData.js)
    this.parts = [this.builders, this.crossing, this.water, this.nodes, this.unbound, this.story];
  }
  enter(area, level) { for (const p of this.parts) p.enter(area, level); }
  exit() { for (const p of this.parts) p.exit(); }
  update(dt) { for (const p of this.parts) p.update(dt); }
  handles(target) { return this.parts.some((p) => p.handles(target)); }
  locate(target) { for (const p of this.parts) if (p.handles(target)) { const r = p.locate(target); if (r) return r; } return null; }
}
