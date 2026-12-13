// Story-Objekte für Quests als Daten (quests/storyPropsData.js): Notizen, Steine, Feuer, Kisten, Funken, Figuren.
// Ein Objekt erscheint nur, solange seine Quest aktiv ist und ihr aktuelles Ziel erreicht hat. Benutzen (F) öffnet
// seinen Dialog und meldet das Ziel; mit `surge` brechen erst Verwerfungen aus, die fallen müssen. Mehrere Objekte
// können ein gemeinsames Ziel zählen (notify + count im Ziel). Gemeldet wird nur das aktuelle Ziel der Quest, damit
// die festen Zielreihenfolgen nie übersprungen werden (_sync).
//   new StoryProps(world) · enter(area, level) · exit() · update(dt) · handles(target) · locate(target)
import * as THREE from 'three';
import { G } from '../core/G.js';
import { MONSTER_TYPES } from '../entities/monsters/types.js';
import { QUEST_BY_ID } from '../data/text/quests.js';
import { STORY_PROPS } from './storyPropsData.js';
import { matchesCurrentProvince } from './worldRouter.js';

const heroLevel = () => Math.max(1, G.character?.level || G.player?.level || 1);
const doneFlag = (p) => `sp_${p.id}`;
const target = (p) => p.notify || p.id;
/** Ein Riss hat die Stufe des Helden: Dort zählt die Gebietsstufe nur, wenn das Objekt ausdrücklich eine verlangt. */
const levelFits = (p, level) => (p.area === 'rift' && p.level == null) || (p.level || 1) === (level || 1);

export class StoryProps {
  constructor(world) {
    this.w = world;
    this.q = world.q;
    this.live = new Map();   // prop id → { p, group, light, handle, x, z, surging, stop, npc }
    this.area = null; this.level = 1;
    this._t = 0;
    const re = () => this._refresh();
    for (const ev of ['quest:accepted', 'quest:updated', 'quest:completed']) G.events.on(ev, re);
  }

  // ---------------------------------------------------------------------------------------------- Zustand
  done(p) { return !!this.q.flag(doneFlag(p)); }
  objIndex(p) {
    const q = QUEST_BY_ID[p.quest];
    if (!q) return -1;
    if (p.npc && p.until) return q.objectives.findIndex((o) => o.id === p.until);
    return q.objectives.findIndex((o) => o.target === (p.npc ? p.npc : target(p)));
  }
  /** Soll das Objekt gerade in der Welt stehen? */
  wanted(p) {
    if (p.area !== this.area || !levelFits(p, this.level)) return false;
    if (p.provinceKey && !matchesCurrentProvince(p.provinceKey)) return false;
    if (this.q.state(p.quest) !== 'active') return false;
    const r = this.q.rec(p.quest);
    const i = this.objIndex(p);
    if (i < 0 || !r) return false;
    if (p.npc) {
      const from = p.from ? QUEST_BY_ID[p.quest].objectives.findIndex((o) => o.id === p.from) : i;
      return r.step >= from && r.step <= i;
    }
    if (this.done(p)) return false;
    if ((p.after || []).some((id) => !this.q.flag(`sp_${id}`))) return false;
    return r.step >= i;
  }

  // ---------------------------------------------------------------------------------------------- Lebenszyklus
  enter(area, level) {
    this.exit();
    this.area = area; this.level = level || G.world?.current?.level || 1;
    // gefundene Objekte aller laufenden Story-Quests nachzählen (auch aus anderen Gebieten)
    for (const qid of new Set(STORY_PROPS.map((p) => p.quest))) this._sync(qid);
    this._refresh(true);
  }

  exit() {
    for (const L of this.live.values()) this._drop(L);
    this.live.clear();
    this.area = null;
  }

  /** Fehlende Objekte bauen, erledigte abbauen (Figuren bleiben bis zum Gebietswechsel stehen). */
  _refresh(entering = false) {
    if (!this.area || !G.world?.current) return;
    for (const p of STORY_PROPS) {
      const want = this.wanted(p);
      const L = this.live.get(p.id);
      if (want && !L) this._build(p).catch((e) => { console.error('[storyProps]', p.id, e); this.live.delete(p.id); });
      else if (!want && L && !p.npc && !L.surging) { this._drop(L); this.live.delete(p.id); }
    }
    if (entering) return;
  }

  _drop(L) {
    try { L.stop?.(); } catch (e) { /* */ }
    try { L.handle?.remove?.(); } catch (e) { /* */ }
    try { L.light?.remove?.(); } catch (e) { /* */ }
    if (L.npc) { try { G.npcs?.remove?.(L.p.npc); } catch (e) { /* */ } }
    if (L.group) { L.group.parent?.remove(L.group); G.assets?.disposeObject?.(L.group); }
  }

  update(dt) {
    this._t += dt;
    for (const L of this.live.values()) {
      if (L.anim) L.anim(this._t, dt, L);
    }
  }

  /** Gebiet des nächsten noch offenen Objekts zu einem Ziel (für Marker über Gebietsgrenzen): {area, level} | null.
   *  Bevorzugt das aktuelle Gebiet, sonst die Reihenfolge in storyPropsData.js. */
  areaOf(t) {
    const open = STORY_PROPS.filter((p) => !p.npc && (p.id === t || target(p) === t) && this.q.state(p.quest) === 'active' && !this.done(p));
    if (!open.length) return null;
    const curLv = G.world?.current?.level || 1;
    const here = open.find((p) => p.area === G.world?.id && levelFits(p, curLv) && (!p.provinceKey || matchesCurrentProvince(p.provinceKey)));
    const p = here || open[0];
    return { area: p.area, level: p === here ? curLv : p.level || 1, provinceKey: p.provinceKey || null };
  }

  /** Provinzen (Schlüssel aus worldRouter.js), in denen noch Objekte zu diesem Ziel offen sind. */
  provincesOf(t) {
    return [...new Set(STORY_PROPS.filter((p) => p.provinceKey && !p.npc && (p.id === t || target(p) === t) && this.q.state(p.quest) === 'active' && !this.done(p)).map((p) => p.provinceKey))];
  }

  handles(t) { return STORY_PROPS.some((p) => p.id === t || target(p) === t || p.npc === t); }

  locate(t) {
    let best = null, bd = 1e9;
    const pl = G.player?.pos || { x: 0, z: 0 };
    for (const L of this.live.values()) {
      const p = L.p;
      if (p.id !== t && target(p) !== t && p.npc !== t) continue;
      if (!p.npc && this.done(p)) continue;
      const x = L.npc ? L.npc.pos.x : L.x, z = L.npc ? L.npc.pos.z : L.z;
      const d = Math.hypot(x - pl.x, z - pl.z);
      if (d < bd) { bd = d; best = { x, z, r: 3, label: p.label }; }
    }
    return best;
  }

  // ---------------------------------------------------------------------------------------------- Ort
  _spot(p) {
    const at = p.at || {};
    const b = G.world?.current?.built || {};
    let x = at.x ?? 0, z = at.z ?? 0;
    if (at.crossing) {
      const c = this.w.act2?.crossing?.crossing?.() || { x: -58, z: -60 };
      x = c.x; z = c.z;
    } else if (at.spot) {
      const l = b.landmarks?.[at.spot];
      if (l) { x = l.x; z = l.z; }
    } else if (at.structure) {
      const d = G.townStructures?.getStructureDef?.(at.structure);
      if (d) { x = d.x; z = d.z; }
    } else if (at.room !== undefined) {
      // Räume eines Dungeons, vom Ankunftspunkt aus nach Entfernung sortiert (0 = der fernste)
      const s = b.spawn || { x: 0, z: 0 };
      const NO = ['corridor', 'arrival', 'exit', 'secret', 'arena', 'boss', 'miniboss', 'stairs', 'npc', 'gate', 'start'];
      const rooms = (b.zones || []).filter((zz) => /^room/.test(zz.id) || (zz.tags || []).some((t) => t === 'pack' || t === 'rare' || t === 'champion'))
        .filter((zz) => !(zz.tags || []).some((t) => NO.includes(t)))
        .sort((a, c) => Math.hypot(c.x - s.x, c.z - s.z) - Math.hypot(a.x - s.x, a.z - s.z));
      const r = rooms[Math.min(at.room, rooms.length - 1)];
      if (r) { x = r.x; z = r.z; }
    }
    x += at.dx || 0; z += at.dz || 0;
    return G.nav?.nearestWalkable?.(x, z, p.npc ? 0.4 : 0.8, 12) || { x, z };
  }

  // ---------------------------------------------------------------------------------------------- Bauen
  async _build(p) {
    const s = this._spot(p);
    if (p.npc) {
      const L = { p, x: s.x, z: s.z, npc: null };
      this.live.set(p.id, L);
      if (!G.npcs?.spawn) return;
      const face = p.faceTo === 'player' && G.player ? G.player.pos : p.faceTo === 'crossing' ? (this.w.act2?.crossing?.crossing?.() || s) : { x: s.x, z: s.z + 1 };
      const rot = p.rot ?? Math.atan2(face.x - s.x, face.z - s.z);
      const area = this.area;
      const n = await G.npcs.spawn(p.npc, s.x, s.z, rot, { mode: 'idle', noAI: true });
      if (!n) return;
      if (this.area !== area || this.live.get(p.id) !== L) { G.npcs.remove(p.npc); return; }
      L.npc = n;
      if (p.arrive !== false) G.fx?.column?.(s.x, s.z, { color: p.color ?? 0xbfe4ff, height: 5, dur: 0.8, radius: 0.5 });
      return;
    }
    const v = MAKE[p.kind || 'note'](p);
    v.group.position.set(s.x, 0, s.z);
    v.group.rotation.y = p.rot ?? 0;
    v.group.name = `story_${p.id}`;
    G.world.current.group.add(v.group);
    const col = p.color ?? v.color ?? 0xffc78a;
    const L = { p, group: v.group, anim: v.anim, parts: v.parts, x: s.x, z: s.z, surging: false, stop: null, light: null, handle: null };
    L.light = G.lights?.add?.({ x: s.x, y: v.lightY ?? 1.4, z: s.z, color: col, intensity: v.intensity ?? 6, distance: 7, flicker: 0.08, priority: 0.6 }) || null;
    L.handle = this.w._interactable({
      id: `story:${p.id}`, x: s.x, z: s.z, r: 2.2, y: v.labelY ?? 1.6,
      label: p.label, sub: G.t?.(p.sub || (p.surge ? 'story.touch' : 'story.read')) ?? (p.surge ? 'Berühren [F]' : 'Lesen [F]'),
      color: '#' + new THREE.Color(col).getHexString(), object: v.group, kind: 'use',
      onUse: () => this._use(L),
    });
    this.live.set(p.id, L);
  }

  // ---------------------------------------------------------------------------------------------- Benutzen
  _use(L) {
    const p = L.p;
    if (this.done(p)) return;
    if (L.surging) { G.ui?.toast?.(G.t?.('story.hold') ?? 'Erst müssen die Gegner fallen.', 2.5); return; }
    if (p.surge) {
      L.surging = true;
      G.cam?.shake?.(0.3, 0.6);
      G.fx?.burst?.('ember', L.x, 1.1, L.z, { count: 26, scale: 0.8 });
      G.audio?.play?.('world_shrine_cleansed', { x: L.x, z: L.z });
      // Text beim Berühren: erst lesen, der Kampf beginnt beim Schließen
      G.dialogue.before(p.dialogStart, () => {
        if (this.live.get(p.id) !== L) { L.surging = false; return; }
        if (p.surge.toast) G.ui?.toast?.(G.t?.(p.surge.toast) ?? '', 3.5);
        L.stop = surge(L.x, L.z, `story_${p.id}`, p.surge, () => { L.stop = null; L.surging = false; this._complete(L); });
      });
      return;
    }
    this._complete(L);
  }

  _complete(L) {
    const p = L.p;
    this.q.setFlag(doneFlag(p), true);
    // erst den Fortschritt sichern, dann Klang, Funken und Dialog (ein Fehler dort darf die Quest nie aufhalten)
    this._sync(p.quest);
    G.save?.write?.('story');
    try {
      G.audio?.play?.(p.surge ? 'world_shrine_cleansed' : 'ui_dialogue', { x: L.x, z: L.z });
      G.fx?.burst?.('beam_sparkle', L.x, 0.9, L.z, { count: 22, color: '#' + new THREE.Color(p.color ?? 0xffd9a8).getHexString(), light: false });
      if (p.dialog !== false) G.ui.whenCalm(() => G.dialogue?.open?.(p.dialog || p.id));
    } catch (e) { console.warn('[storyProps] fx/dialog', p.id, e); }
    // abbauen (Notizen werden eingesteckt, Steine zerfallen)
    try { L.handle?.remove?.(); } catch (e) { /* */ }
    L.handle = null;
    if (p.keep !== true) {
      setTimeout(() => { if (this.live.get(p.id) === L) { this._drop(L); this.live.delete(p.id); } }, 600);
    }
  }

  /** Erledigte Objekte dem aktuellen Ziel der Quest melden, Ziel für Ziel. */
  _sync(qid) {
    const q = QUEST_BY_ID[qid];
    for (let guard = 0; guard < 8; guard++) {
      if (!q || this.q.state(qid) !== 'active') return;
      const r = this.q.rec(qid);
      const o = q.objectives[r.step];
      if (!o || o.type !== 'interact') return;
      const mine = STORY_PROPS.filter((p) => p.quest === qid && !p.npc && target(p) === o.target);
      if (!mine.length) return;
      const n = mine.filter((p) => this.done(p)).length;
      const need = o.count || 1;
      const have = need > 1 ? (r.count || 0) : 0;
      if (n <= have) return;
      const before = r.step;
      this.q.notify({ type: 'interact', target: o.target, area: o.area, level: o.level || 1, n: need > 1 ? n - have : 1 });
      if (this.q.rec(qid)?.step === before) return;
    }
  }
}

// ================================================================================================================
// Verwerfungen um einen Punkt: nur feindliche Typen, fertig, sobald keiner mehr lebt.
// ================================================================================================================
export function surge(x, z, packId, spec, onClear) {
  const M = G.monsters;
  if (!M) { onClear(); return () => {}; }
  const lv = heroLevel() + (spec.levelBonus || 0);
  const mix = (spec.mix || []).filter((e) => (MONSTER_TYPES[e.type]?.faction || 'enemy') === 'enemy');
  let n = 0;
  try {
    if (mix.length) n += (M.spawnPack(null, x + (spec.dx || 0), z + (spec.dz || 4), 0, { mix, level: lv, packId, aggro: true, emerge: true, spacing: 1.1, faction: 'enemy' }) || []).length;
    for (const e of spec.extras || []) {
      if ((MONSTER_TYPES[e.type]?.faction || 'enemy') !== 'enemy') continue;
      const p = G.nav?.nearestWalkable?.(x + (e.dx || 0), z + (e.dz || 0), 0.8, 6) || { x, z };
      if (M.spawn(e.type, p.x, p.z, { level: lv + 1, rank: e.rank || 'rare', name: e.name, packId, aggro: true, emerge: true })) n++;
    }
  } catch (err) { console.error('[storyProps] surge', err); }
  if (!n) { onClear(); return () => {}; }
  let done = false;
  const living = () => M.list.some((m) => m.alive && m.packId === packId && m.faction === 'enemy');
  const finish = () => { if (done) return; done = true; stop(); onClear(); };
  const offEv = G.events.on('pack:cleared', (ev) => { if (ev.packId === packId) finish(); });
  const iv = setInterval(() => { if (!living()) finish(); }, 500);
  const stop = () => { offEv?.(); clearInterval(iv); };
  return () => { done = true; stop(); };
}

// ================================================================================================================
// Formen (prozedural, leicht): note · page · stone · brazier · crystal · cache · spark · shrine
// ================================================================================================================
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
const add = (g, geo, m, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; g.add(me); return me; };

export const MAKE = {
  note() {
    const g = new THREE.Group();
    add(g, new THREE.BoxGeometry(0.9, 0.55, 0.6), mat(0x6f6c66), 0, 0.27, 0);
    const paper = add(g, new THREE.BoxGeometry(0.42, 0.012, 0.3), mat(0xd8ccae), -0.1, 0.56, 0);
    paper.rotation.y = 0.3;
    add(g, new THREE.CylinderGeometry(0.04, 0.045, 0.16, 8), mat(0xe8dcc0, { emissive: 0xffb060, emissiveIntensity: 0.6 }), 0.28, 0.63, -0.12);
    return { group: g, color: 0xffc78a, lightY: 1.0, labelY: 1.2, intensity: 5 };
  },
  page() {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const p = add(g, new THREE.BoxGeometry(0.36, 0.01, 0.26), mat(0xcfc3a0), (i - 1) * 0.18, 0.02 + i * 0.006, (i % 2) * 0.1);
      p.rotation.y = i * 0.7;
    }
    const glow = add(g, new THREE.RingGeometry(0.2, 0.55, 28), new THREE.MeshBasicMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }), 0, 0.03, 0);
    glow.rotation.x = -Math.PI / 2; glow.castShadow = false;
    return { group: g, color: 0x9fd4ff, lightY: 0.8, labelY: 0.9, intensity: 4,
      anim: (t) => { glow.material.opacity = 0.3 + 0.2 * Math.sin(t * 2); } };
  },
  stone() {
    // Stillstein des Ordens: dunkler Monolith mit fahlem Runenband, dämpft die Ströme
    const g = new THREE.Group();
    add(g, new THREE.BoxGeometry(0.75, 2.1, 0.5), mat(0x3e3d44), 0, 1.05, 0);
    const band = add(g, new THREE.BoxGeometry(0.78, 0.16, 0.53), mat(0xc8ccd8, { emissive: 0x9aa0c0, emissiveIntensity: 0.5 }), 0, 1.4, 0);
    add(g, new THREE.CylinderGeometry(0.75, 0.85, 0.2, 8), mat(0x55545a), 0, 0.1, 0);
    return { group: g, color: 0xb8bcd8, lightY: 2.2, labelY: 2.6, intensity: 4,
      anim: (t) => { band.material.emissiveIntensity = 0.35 + 0.25 * Math.sin(t * 1.3); } };
  },
  brazier() {
    // Stillfeuer: Steinschale mit kalter, weißer Flamme
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.25, 0.35, 1.0, 10), mat(0x4a4850), 0, 0.5, 0);
    add(g, new THREE.CylinderGeometry(0.65, 0.35, 0.3, 14), mat(0x5a5860), 0, 1.15, 0);
    const flame = add(g, new THREE.ConeGeometry(0.4, 1.1, 12), new THREE.MeshBasicMaterial({ color: 0xe8ecff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 1.85, 0);
    flame.castShadow = false;
    return { group: g, color: 0xdfe6ff, lightY: 2.0, labelY: 2.6, intensity: 9,
      anim: (t) => { flame.scale.set(1 + 0.08 * Math.sin(t * 9), 1 + 0.15 * Math.sin(t * 7.3), 1 + 0.08 * Math.cos(t * 8)); } };
  },
  crystal() {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.9, 1.05, 0.4, 8), mat(0x5e5d58), 0, 0.2, 0);
    const c = add(g, new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: 0x9fd4ff, emissive: 0x6ab8ff, emissiveIntensity: 0.4, roughness: 0.2, transparent: true, opacity: 0.85 }), 0, 1.8, 0);
    c.scale.set(1, 2.2, 1);
    // graue Ketten des Ordens um den Kristall
    for (let i = 0; i < 3; i++) {
      const ring = add(g, new THREE.TorusGeometry(0.62, 0.05, 6, 24), mat(0x8a8c96, { metalness: 0.6 }), 0, 1.2 + i * 0.55, 0);
      ring.rotation.x = Math.PI / 2 + (i - 1) * 0.25;
    }
    return { group: g, color: 0x9fd4ff, lightY: 2.2, labelY: 3.4, intensity: 7,
      anim: (t, dt) => { c.rotation.y += dt * 0.4; } };
  },
  cache() {
    const g = new THREE.Group();
    const wood = mat(0x6a4a2c);
    add(g, new THREE.BoxGeometry(1.1, 0.7, 0.75), wood, 0, 0.35, 0);
    add(g, new THREE.BoxGeometry(1.15, 0.08, 0.8), mat(0x3a3a40, { metalness: 0.5 }), 0, 0.72, 0);
    const lamp = add(g, new THREE.OctahedronGeometry(0.14, 0), new THREE.MeshStandardMaterial({ color: 0xffd0a0, emissive: 0xff9a50, emissiveIntensity: 1.2 }), 0.35, 0.95, 0.1);
    lamp.scale.y = 1.6;
    return { group: g, color: 0xffb070, lightY: 1.3, labelY: 1.4, intensity: 6 };
  },
  spark() {
    const g = new THREE.Group();
    const core = add(g, new THREE.SphereGeometry(0.13, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe0a0 }), 0, 1.3, 0);
    const halo = add(g, new THREE.SphereGeometry(0.32, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff9a40, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 1.3, 0);
    core.castShadow = false; halo.castShadow = false;
    return { group: g, color: 0xffb060, lightY: 1.3, labelY: 1.9, intensity: 5,
      anim: (t) => { const y = 1.3 + Math.sin(t * 2.2) * 0.15; core.position.y = y; halo.position.y = y; halo.scale.setScalar(1 + 0.2 * Math.sin(t * 5)); } };
  },
  shrine() {
    // Stillschrein: kleine Steinnische mit einer Glocke ohne Klöppel
    const g = new THREE.Group();
    const stone = mat(0x6a6862);
    add(g, new THREE.BoxGeometry(1.6, 0.25, 1.0), stone, 0, 0.12, 0);
    add(g, new THREE.BoxGeometry(0.25, 1.8, 0.25), stone, -0.65, 1.1, 0);
    add(g, new THREE.BoxGeometry(0.25, 1.8, 0.25), stone, 0.65, 1.1, 0);
    add(g, new THREE.BoxGeometry(1.7, 0.3, 0.5), stone, 0, 2.1, 0);
    add(g, new THREE.CylinderGeometry(0.12, 0.32, 0.45, 12, 1, true), mat(0x8a7a5a, { metalness: 0.6, side: THREE.DoubleSide }), 0, 1.7, 0);
    add(g, new THREE.BoxGeometry(0.5, 0.06, 0.35), mat(0xd0c4a4), 0, 0.27, 0.1);
    return { group: g, color: 0xdfe6ff, lightY: 1.6, labelY: 2.6, intensity: 5 };
  },
};
