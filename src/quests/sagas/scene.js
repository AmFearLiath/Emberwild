// Schauplätze der Erzählungen in der aktuellen Provinz: stellt Figuren und Fundstücke auf, löst Kämpfe, Nachtwachen und
// Geleit aus und meldet den Ausgang an runtime.js. Alles hier ist flüchtig: Beim Verlassen des Gebiets wird abgebaut,
// beim Betreten aus dem Stand der laufenden Erzählungen neu aufgebaut.
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { MAKE, surge } from '../storyProps.js?v=3';

const tr = (key, de, p) => { const t = G.t?.(`saga.${key}`, p); return t && t !== `saga.${key}` ? t : de; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Gegner nach Herkunft; d = Gefahrenstufe der Provinz (1–4). */
const THEMES = {
  welk: (d) => [{ type: 'ghoul', n: 4 + d }, { type: 'archer', n: 1 + (d >> 1) }, ...(d >= 2 ? [{ type: 'bloater', n: 1 }] : [])],
  werke: (d) => [{ type: 'shieldbearer', n: 1 + (d >> 1) }, { type: 'archer', n: 2 }, { type: 'knight', n: 1 + (d >> 2) }],
  erde: (d) => [{ type: 'burrower', n: 1 }, { type: 'ghoul', n: 3 + d }],
  glut: (d) => [{ type: 'imp', n: 4 + d }, { type: 'ghoulCharred', n: 2 }, ...(d >= 3 ? [{ type: 'knightMolten', n: 1 }] : [])],
};

/** Formen, die es nur hier gibt; die übrigen kommen aus storyProps.MAKE. */
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...o });
const part = (g, geo, m, x, y, z, ry = 0) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.rotation.y = ry; e.castShadow = e.receiveShadow = true; g.add(e); return e; };
const glow = (g, color, r = 0.9) => {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.72, r, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.04; g.add(m);
  return (t) => { m.material.opacity = 0.22 + 0.16 * Math.sin(t * 2.2); };
};
const SHAPES = {
  tracks() {
    const g = new THREE.Group(), m = mat(0x1c1712);
    for (let i = 0; i < 7; i++) { const s = part(g, new THREE.CylinderGeometry(0.13, 0.13, 0.02, 10), m, (i % 2 ? 0.16 : -0.16), 0.03, i * 0.42 - 1.2); s.scale.set(0.8, 1, 1.5); s.castShadow = false; }
    return { group: g, color: 0xd8b070, lightY: 0.8, labelY: 0.8, intensity: 3, anim: glow(g, 0xd8b070, 1.1) };
  },
  bundle() {
    const g = new THREE.Group();
    const b = part(g, new THREE.SphereGeometry(0.34, 12, 9), mat(0x5a4632), 0, 0.24, 0); b.scale.set(1.25, 0.75, 0.9);
    part(g, new THREE.TorusGeometry(0.3, 0.025, 6, 20), mat(0x2c2018), 0, 0.26, 0, 0.4);
    part(g, new THREE.BoxGeometry(0.34, 0.03, 0.22), mat(0x4a5a78), 0.3, 0.03, 0.22, 0.6);
    return { group: g, color: 0xffc78a, lightY: 0.9, labelY: 0.9, intensity: 4, anim: glow(g, 0xffc78a) };
  },
  cairn() {
    const g = new THREE.Group(), m = mat(0x77746c);
    [[0, 0.16, 0, 0.42], [0.3, 0.13, 0.12, 0.3], [-0.28, 0.13, 0.1, 0.3], [0.02, 0.14, -0.3, 0.32], [0.04, 0.46, 0, 0.26], [0, 0.72, 0.02, 0.17]].forEach(([x, y, z, r], i) => { const s = part(g, new THREE.DodecahedronGeometry(r, 0), m, x, y, z, i); s.scale.y = 0.62; });
    return { group: g, color: 0xcfd8e8, lightY: 1.1, labelY: 1.3, intensity: 4, anim: glow(g, 0xcfd8e8) };
  },
  marker() {
    const g = new THREE.Group();
    part(g, new THREE.BoxGeometry(0.62, 1.35, 0.34), mat(0x6c6a64), 0, 0.66, 0, 0.12);
    part(g, new THREE.CylinderGeometry(0.5, 0.62, 0.16, 7), mat(0x55534e), 0, 0.08, 0);
    const c = part(g, new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshStandardMaterial({ color: 0x9fd4ff, emissive: 0x6ab8ff, emissiveIntensity: 0.8 }), 0.02, 1.0, 0.18);
    return { group: g, color: 0x9fd4ff, lightY: 1.5, labelY: 1.7, intensity: 5, anim: (t) => { c.material.emissiveIntensity = 0.6 + 0.4 * Math.sin(t * 1.7); } };
  },
};

export class SagaScene {
  constructor(sagas) {
    this.s = sagas;
    this.live = new Map();     // Schlüssel → Aufbau { drop() }
    this.figs = new Map();     // NPC-Id → { npc, x, z, site, key }
    this._t = 0; this._tick = 0;
    this._gen = 0;
  }

  describe() { return { live: [...this.live.keys()], figs: [...this.figs].map(([id, f]) => ({ id, x: f.x, z: f.z, ready: !!f.npc })) }; }

  clear() {
    this._gen++;
    for (const L of this.live.values()) { try { L.drop(); } catch (e) { console.warn('[sagas] Abbau', e); } }
    this.live.clear();
    for (const id of this.figs.keys()) G.npcs?.remove?.(id);
    this.figs.clear();
  }

  // ------------------------------------------------------------------------------------------------ Orte
  /** Mittelpunkt eines Schauplatzes. */
  site(id) {
    const b = G.world?.current?.built, P = b?.poiSpots || {}, v = b?.village;
    const face = (p) => (p ? { x: p.x, z: p.z } : null);
    const plaza = v?.plaza || P.village || P.camp || { x: 0, z: 8 };
    switch (id) {
      case 'node': return { x: 0, z: 4.5 };
      case 'plaza': return { x: plaza.x + 3, z: plaza.z + 2 };
      case 'inn': { const i = v?.spots?.inn; return i ? { x: i.x + ((i.face?.x ?? i.x) - i.x) * 1.5 + 2, z: i.z + ((i.face?.z ?? i.z) - i.z) * 1.5 + 1 } : face(plaza); }
      case 'lane': { const w = v?.spots?.wander?.[4] || v?.spots?.wander?.[1]; return w ? { x: w[0], z: w[1] } : { x: plaza.x - 4, z: plaza.z - 3 }; }
      case 'waystone': { const w = P.waystone; if (!w) return face(plaza); const l = Math.hypot(w.x, w.z) || 1; return { x: w.x - w.x / l * 6 - w.z / l * 3, z: w.z - w.z / l * 6 + w.x / l * 3 }; }
      default: return face(P[id]) || face(plaza);
    }
  }
  /** Freier Platz um einen Schauplatz: i-ter von n auf einem Ring, fest je Erzählung. */
  spot(site, i = 0, n = 1, r = 4, salt = 0) {
    const c = this.site(site);
    const a = salt * 1.7 + (i / Math.max(1, n)) * Math.PI * 2;
    const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
    return G.nav?.nearestWalkable?.(x, z, 0.8, 14) || { x, z };
  }
  salt(s) { let h = 0; for (const ch of s.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 7; }

  found(s, b) { return b.finds.filter((_, i) => s.done[`${b.id}:${i}`]).length; }

  /** Wohin der Marker dieses Abschnitts zeigt. */
  locate(s, b) {
    const p = G.player?.pos || { x: 0, z: 0 };
    if (b.kind === 'talk' || b.kind === 'escort') {
      const n = G.npcs?.get?.(this.s.npcId(s, b.who));
      const L = this.live.get(`${s.id}:${b.id}`);
      if (b.kind === 'escort' && L?.walking) { const to = this.site(b.to); return { x: to.x, z: to.z, r: 5, label: n ? `${n.name}` : '' }; }
      if (n) return { x: n.pos.x, z: n.pos.z, r: 2.5, label: n.name };
      const c = this.site(b.site || b.from || 'plaza');
      return { ...c, r: 5 };
    }
    if (b.kind === 'node') return { x: 0, z: 0, r: 3 };
    const L = this.live.get(`${s.id}:${b.id}`);
    if (b.kind === 'search' && L?.props?.length) {
      const near = L.props.filter((q) => !q.used).sort((a, c) => dist(a, p) - dist(c, p))[0];
      if (near) return { x: near.x, z: near.z, r: 2.5, label: near.label };
    }
    if (L?.props?.[0]) return { x: L.props[0].x, z: L.props[0].z, r: 3, label: L.props[0].label };
    return { ...this.site(b.site), r: 8 };
  }

  // ------------------------------------------------------------------------------------------------ Aufbau
  /** Gefahrenstufe 1–4: Stärke der Gegnergruppen. */
  danger() { return Math.max(1, Math.min(4, (G.playerZone || G.character?.playerZone)?.dangerLevel || 1)); }

  /** Gleicht die Szene mit dem Stand ab: bauen, was gebraucht wird, abbauen, was vorbei ist. */
  refresh() {
    const S = this.s;
    if (!S.pid || !G.world?.current?.built) { if (this.live.size || this.figs.size) this.clear(); return; }
    const want = new Map(), figs = new Map();
    for (const s of S.data.active) {
      if (!S.here(s)) continue;
      const b = S.beat(s);
      want.set(`${s.id}:${b.id}`, { s, b });
      if (b.who) figs.set(S.npcId(s, b.who), { s, who: b.who, site: b.site || b.from || 'plaza' });
      else {
        // Wer gleich hier angesprochen wird, steht schon da (das Gegenüber einer Nachtwache etwa)
        const n = s.plan.beats.find((x) => x.id === b.next);
        if (n?.kind === 'talk' && n.pid === b.pid && n.site === b.site && n.who?.[0] === '@') figs.set(S.npcId(s, n.who), { s, who: n.who, site: n.site });
      }
    }
    for (const [k, L] of this.live) if (!want.has(k)) { L.drop(); this.live.delete(k); }
    for (const [id, f] of figs) this._figure(id, f);
    for (const [k, { s, b }] of want) if (!this.live.has(k)) this._build(k, s, b);
  }

  /** Figur aufstellen. Dorfbewohner stehen schon im Dorf; fehlt einer, springt der Dorfplatz ein. */
  async _figure(id, { s, who, site }) {
    const gen = this._gen, own = who[0] === '@';
    const have = this.figs.get(id);
    if (have) { if (have.site === site || !own) return; G.npcs?.remove?.(id); this.figs.delete(id); }
    if (!own) {
      if (G.npcs?.get?.(id)) return;
      const f = { site, x: 0, z: 0, npc: null };
      this.figs.set(id, f);
      await new Promise((r) => setTimeout(r, 4000));      // das Dorf stellt seine Leute nach und nach auf
      if (gen !== this._gen) return;
      if (G.npcs?.get?.(id)) { this.figs.delete(id); return; }
      const at = this.spot('plaza', 0, 1, 2, id.length);
      return this._spawn(id, s, who, f, at, gen);
    }
    const f = { site, x: 0, z: 0, npc: null };
    this.figs.set(id, f);
    const at = this.spot(site, 0, 1, site === 'waystone' || site === 'plaza' || site === 'lane' || site === 'inn' ? 0.5 : 4.5, this.salt(s));
    return this._spawn(id, s, who, f, at, gen);
  }
  async _spawn(id, s, who, f, at, gen) {
    f.x = at.x; f.z = at.z;
    try {
      this.s.figure(s, who);
      const p = G.player?.pos || { x: 0, z: 0 };
      const n = await G.npcs.spawn(id, at.x, at.z, Math.atan2(p.x - at.x, p.z - at.z), { mode: 'idle', noAI: true });
      if (gen !== this._gen || this.figs.get(id) !== f) { if (G.npcs.get(id) === n) G.npcs.remove(id); return; }
      f.npc = n;
      if (G.quests?.markers) G.quests.markers.dirty = true;
    } catch (e) { console.error('[sagas] Figur', id, e); this.figs.delete(id); }
  }

  _build(key, s, b) {
    const L = { s, b, key, props: [], stops: [], drop: () => { L.dead = true; L.stops.forEach((f) => f()); L.props.forEach((p) => this._dropProp(p)); } };
    this.live.set(key, L);
    if (b.kind === 'search') this._search(L);
    else if (b.kind === 'guard') this._guard(L);
    else if (b.kind === 'fight') L.armed = true;
    else if (b.kind === 'escort') this._escort(L);
    if (b.foes && b.kind === 'search' && !s.done[`${b.id}:foes`]) L.ambush = true;
  }

  _prop(L, shape, at, o) {
    const v = (SHAPES[shape] || MAKE[shape] || MAKE.note)({});
    v.group.position.set(at.x, 0, at.z);
    v.group.rotation.y = o.rot || 0;
    v.group.name = `saga_${L.b.id}`;
    G.world.current.group.add(v.group);
    const col = v.color ?? 0xffc78a;
    const P = { ...at, label: o.label, group: v.group, anim: v.anim };
    P.light = G.lights?.add?.({ x: at.x, y: v.lightY ?? 1.2, z: at.z, color: col, intensity: v.intensity ?? 5, distance: 7, flicker: 0.08, priority: 0.6 }) || null;
    P.handle = G.interact?.add?.({ id: `saga:${L.key}:${L.props.length}`, x: at.x, z: at.z, r: 2.2, y: v.labelY ?? 1.4, label: o.label, sub: o.sub, color: `#${new THREE.Color(col).getHexString()}`, object: v.group, onUse: () => o.onUse(P) }) || null;
    L.props.push(P);
    return P;
  }
  _dropProp(P) {
    P.handle?.remove?.();
    P.light?.remove?.();
    if (P.group) { P.group.parent?.remove(P.group); G.assets?.disposeObject?.(P.group); P.group = null; }
  }

  _foes(L, f, tag, done, { x, z, boss = null } = {}) {
    const d = this.danger();
    const packs = Math.max(1, f.n || 1);
    const mix = f.mix ? f.mix.map((e) => ({ ...e })) : (THEMES[f.theme] || THEMES.welk)(d).map((e) => ({ ...e, n: Math.round(e.n * (packs > 1 ? 1.6 : 1)) }));
    const extras = boss ? [{ type: boss.type, dx: 3, dz: 3, rank: 'rare', name: boss.name }] : [];
    L.fighting = true;
    G.cam?.shake?.(0.25, 0.5);
    G.fx?.burst?.('ember', x, 1.1, z, { count: 24, scale: 0.8 });
    const stop = surge(x, z, `${L.key}:${tag}`, { mix, extras, dz: 5, levelBonus: d >= 3 ? 1 : 0 }, () => { L.fighting = false; if (!L.dead) done(); });
    L.stops.push(stop);
  }

  // ------------------------------------------------------------------------------------------------ Suchen
  _search(L) {
    const { s, b } = L, n = b.finds.length, salt = this.salt(s);
    b.finds.forEach((f, i) => {
      if (s.done[`${b.id}:${i}`]) return;
      if (b.ordered && b.finds.some((_, k) => k < i && !s.done[`${b.id}:${k}`])) return;
      this._prop(L, f.prop, this.spot(b.site, i, n, 5 + (i % 2) * 2.5, salt), { label: f.label, rot: i * 1.3 + salt, sub: tr('look', 'Untersuchen [F]'), onUse: (P) => this._find(L, P, i) });
    });
  }
  _find(L, P, i) {
    const { s, b } = L, f = b.finds[i];
    if (P.used || s.done[`${b.id}:${i}`]) return;
    if (L.fighting) { G.ui?.toast?.(tr('hold', 'Erst müssen die Gegner fallen.'), 2.5); return; }
    P.used = true;
    s.done[`${b.id}:${i}`] = 1;
    s.clues.push(f.clue);
    G.audio?.play?.('ui_dialogue');
    G.fx?.burst?.('beam_sparkle', P.x, 0.8, P.z, { count: 16, light: false });
    P.handle?.remove?.(); P.handle = null;
    const last = this.found(s, b) >= b.finds.length;
    this.s._narrate(f.label, s.plan.title, [f.text]);
    if (last) { L.dropLater = true; this.s.advance(s); return; }
    G.save?.write?.('character');
    if (b.ordered) { const next = b.finds.findIndex((_, k) => !s.done[`${b.id}:${k}`]); const g = b.finds[next]; this._prop(L, g.prop, this.spot(b.site, next, b.finds.length, 5 + (next % 2) * 2.5, this.salt(s)), { label: g.label, rot: next, sub: tr('look', 'Untersuchen [F]'), onUse: (Q) => this._find(L, Q, next) }); }
    this.s._touch();
  }

  // ------------------------------------------------------------------------------------------------ Wachen
  _guard(L) {
    const { s, b } = L;
    this._prop(L, b.prop || 'stone', this.spot(b.site, 0, 1, 3, this.salt(s) + 2), { label: b.label || s.plan.title, sub: tr('touch', 'Berühren [F]'), onUse: (P) => {
      if (L.busy) { G.ui?.toast?.(tr('hold', 'Erst müssen die Gegner fallen.'), 2.5); return; }
      L.busy = true;
      if (b.intro) G.ui?.toast?.(b.intro, 6);
      const waves = b.waves || 1;
      const next = (k) => {
        if (L.dead) return;
        if (k >= waves) { this.s.advance(s); this.s.tell(s, b.done, b.label); return; }
        if (waves > 1) G.ui?.toast?.(`${tr('wave', 'Welle')} ${k + 1}/${waves}`, 2.2);
        this._foes(L, b.foes, `w${k}`, () => { const t = setTimeout(() => next(k + 1), 1800); L.stops.push(() => clearTimeout(t)); }, { x: P.x, z: P.z });
      };
      next(0);
    } });
  }

  // ------------------------------------------------------------------------------------------------ Geleit
  _escort(L) {
    const { s, b } = L, id = this.s.npcId(s, b.who);
    L.escort = { id, to: this.spot(b.to, 0, 1, 1, 0), half: false };
  }
  _escortTick(L) {
    const { s, b } = L, E = L.escort, n = G.npcs?.get?.(E.id), p = G.player;
    if (!n || !p) return;
    const d = dist(n.pos, p.pos);
    if (!L.walking) {
      if (d < 5 && G.state === 'playing' && !G.dialogue?.isOpen) { L.walking = true; E.from = { x: n.pos.x, z: n.pos.z }; n.say(tr('go', 'Gehen wir.'), 3); if (G.quests?.markers) G.quests.markers.dirty = true; }
      return;
    }
    const left = dist(n.pos, E.to), all = Math.max(1, dist(E.from, E.to));
    if (left < 3.5) {
      n.stopMoving?.();
      if (L.fighting) return;
      this.s.advance(s); this.s.tell(s, b.done, n.name);
      return;
    }
    if (!E.half && left < all * 0.55 && b.foes) {
      E.half = true; n.stopMoving?.(); n.say(tr('look_out', 'Da vorn!'), 3);
      this._foes(L, b.foes, 'weg', () => n.say(tr('thanks', 'Weiter. Schnell.'), 3), { x: n.pos.x, z: n.pos.z });
      return;
    }
    if (L.fighting || d > 13) { if (n.moving) n.stopMoving?.(); if (d > 13 && !L.fighting && (E.call = (E.call || 0) + 1) % 12 === 1) n.say(tr('wait', 'Warte auf mich!'), 3); return; }
    if (!n.moving) {
      // Findet die Figur keinen Weg, gilt das Geleit nach einigen Versuchen als geschafft, sobald der Held am Ziel steht
      n.home = { x: E.to.x, z: E.to.z, rot: n.rot };
      E.tries = (E.tries || 0) + 1;
      n.walkTo(E.to.x, E.to.z, { run: true }).then((ok) => { if (ok) E.tries = 0; });
      if (E.tries > 20 && dist(p.pos, E.to) < 6) { n.pos.x = E.to.x; n.pos.z = E.to.z; n.sync(); }
    }
  }

  // ------------------------------------------------------------------------------------------------ Takt
  update(dt) {
    if (!this.live.size) return;
    this._t += dt;
    for (const L of this.live.values()) for (const P of L.props) if (P.anim && P.group) P.anim(this._t, dt);
    this._tick -= dt;
    if (this._tick > 0 || G.state !== 'playing' || !G.player?.alive) return;
    this._tick = 0.25;
    const p = G.player.pos;
    for (const L of [...this.live.values()]) {
      const { s, b } = L;
      if (L.ambush && dist(p, this.site(b.site)) < 14) {
        L.ambush = false;
        if (b.foes.toast) G.ui?.toast?.(b.foes.toast, 4.5);
        this._foes(L, b.foes, 'hinterhalt', () => { s.done[`${b.id}:foes`] = 1; }, this.site(b.site));
      }
      if (L.armed && dist(p, this.site(b.site)) < 15) {
        L.armed = false;
        if (b.intro) G.ui?.toast?.(b.intro, 6);
        const c = this.spot(b.site, 0, 1, 2, this.salt(s));
        this._foes(L, b.foes, 'kampf', () => { this.s.advance(s); this.s.tell(s, b.done, b.boss?.name); }, { ...c, boss: b.boss });
      }
      if (L.escort) this._escortTick(L);
    }
  }
}
