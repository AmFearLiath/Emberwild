// G.fieldProps — alles, was schon in der Landschaft steht (Bäume, Felsen, Zäune, Karren, Fackeln, Fässer, Blumen ...),
// im eigenen Baugebiet versetzen oder entfernen. Das Gebiet entsteht aus dem Seed immer gleich; gespeichert werden nur
// die Abweichungen: settlement.fieldProps[area][key] = {x, z, rot} | {gone: 1}. Der Schlüssel ist der ursprüngliche Platz.
//
// Zwei Arten von Einträgen:
//   adopt(kit, area, opts)  Kulisse aus dem PropKit: steckt in InstancedMeshes und ist ins Wegenetz gerastert
//   add({key, name, ...})   einzelne Objekte anderer Systeme (Fässer, Truhen, Heiligtümer, gewachsene Bäume); move(e) setzt sie um
//
//   hit(raycaster) · at(x, z) → Ziel für den Baumodus · set(key, {x, z, rot} | {gone}) · lift(key) / drop(key) · sync()
import * as THREE from 'three';
import { G } from '../core/G.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

const NAMES = {
  deadTree: 'Toter Baum', stump: 'Baumstumpf', log: 'Umgestürzter Stamm', rock: 'Felsbrocken', cliff: 'Steilfels', thorns: 'Dornengestrüpp',
  haystack: 'Heuhaufen', hayBale: 'Heuballen', gravestone: 'Grabstein', ruinWall: 'Verfallene Mauer', mausoleum: 'Mausoleum', graveyardGate: 'Friedhofstor',
  fence: 'Morscher Zaun', cart: 'Zerbrochener Karren', well: 'Alter Brunnen', scarecrow: 'Vogelscheuche', houseRuin: 'Hausruine', barn: 'Alte Scheune',
  torch: 'Fackel', brazier: 'Feuerschale', banner: 'Banner', waypointStone: 'Stationsstein', grass: 'Grasbüschel', bush: 'Dürrer Busch', bones: 'Alte Knochen',
  signpost: 'Wegweiser', shrine: 'Wegschrein', bench: 'Bank', aleitHut: 'Aleits Kräuterhütte', gate: 'Stadttor', palisade: 'Palisade',
};

/** Abstand, in dem ein Klick auf den Boden das Objekt noch meint (m). */
const GRAB = 0.45;

class FieldProps {
  constructor() {
    this.area = null;
    this.entries = new Map();
    this.nav = null;
    this._batch = 0;       // > 0: Wegenetz erst am Ende neu rechnen
    this._navBox = null;
  }

  /** Gespeicherte Abweichungen eines Gebiets. create: anlegen, wenn es noch keine gibt. */
  saved(area = this.area, create = false) {
    const c = G.character;
    if (!c || !area) return {};
    const s = c.settlement || (create ? (G.settlement?.getState?.() || (c.settlement = {})) : null);
    if (!s) return {};
    if (!s.fieldProps) { if (!create) return {}; s.fieldProps = {}; }
    if (!s.fieldProps[area]) { if (!create) return {}; s.fieldProps[area] = {}; }
    return s.fieldProps[area];
  }

  clear() {
    for (const e of this.entries.values()) this._dropGhost(e);
    this.entries.clear();
    this.area = null; this.nav = null; this._navBox = null;
  }

  // ------------------------------------------------------------------------------------------------ Aufnahme

  /**
   * Alle Stücke eines PropKits übernehmen und die gespeicherten Abweichungen einrechnen. Aufrufen, wenn alles verteilt
   * ist und bevor kit.build() die Netze baut: so bleibt die Verteilung aus dem Seed von den Änderungen unberührt.
   * opts: {locked(rec) → Grund | null, keep(rec) → darf nur versetzt werden, onMove(rec, e)}
   */
  adopt(kit, area, opts = {}) {
    this.clear();
    this.area = area;
    this.nav = kit.nav;
    this._batch++;
    for (const rec of kit.placed) {
      if (!rec.slot) continue;                       // verschmolzene Ersatzmodelle ohne Baukasten
      const piece = rec.slot.g.piece, [sx, sy, sz] = rec.dim;
      let rx = piece.size[0] * sx / 2, rz = piece.size[2] * sz / 2, col = 0;
      for (const c of piece.colliders) col = Math.max(col, c.type === 'circle' ? c.r * Math.max(sx, sz) : Math.min(c.hw * sx, c.hd * sz));
      if (!rec.solid) col = 0;
      if (rec.kind === 'deadTree') rx = rz = Math.max(0.9, col);   // die Krone zählt nicht als Standfläche
      const e = this._entry({
        key: `${rec.piece}@${rec.x.toFixed(2)},${rec.z.toFixed(2)}`, kind: rec.kind, name: NAMES[rec.kind] || 'Gegenstand',
        x: rec.x, z: rec.z, rot: rec.rot, radius: Math.max(0.5, Math.min(8, Math.max(rx, rz))), col,
        linear: rec.kind === 'fence' || rec.kind === 'ruinWall',
        locked: () => opts.locked?.(rec) || null, removable: () => !opts.keep?.(rec), onMove: opts.onMove ? (en) => opts.onMove(rec, en) : null,
      });
      e.rec = rec; rec.entry = e;
      e.lights = (rec.lights || []).map((L) => ({ L, dx: L.x - rec.x, dz: L.z - rec.z }));
      e.flames = (rec.flames || []).map((L) => ({ L, dx: L.x - rec.x, dz: L.z - rec.z }));
      this._load(e);
    }
    this._batch--;
    this._flushNav(false);
  }

  /** Einzelnes Objekt eines anderen Systems anmelden. Ist es gespeichert versetzt oder entfernt, läuft move(e) sofort. */
  add(o) {
    if (!this.area || (G.world?.id !== this.area && G.state !== 'loading')) return null;
    const e = this._entry(o);
    if (e.obj) e.obj.fieldEntry = e;
    this._load(e);
    return e;
  }

  _entry(o) {
    let key = o.key;
    for (let n = 2; this.entries.has(key) && !o.replace; n++) key = `${o.key}#${n}`;
    const e = {
      radius: 0.8, col: 0, linear: false, removable: () => true, locked: () => null, move: null, onMove: null, obj: null, parts: null,
      ...o, key, ox: o.x, oz: o.z, orot: o.rot || 0, rot: o.rot || 0, gone: false, lifted: false, skin: null, target: null, ghost: null,
    };
    this.entries.set(key, e);
    return e;
  }

  _load(e) {
    const s = this.saved()[e.key];
    if (!s) return;
    if (s.gone) e.gone = true; else { e.x = s.x; e.z = s.z; e.rot = s.rot || 0; }
    this._apply(e);
  }

  /** Einträge eines Systems vergessen (es baut seine Objekte neu auf). Der Spielstand bleibt. */
  forget(prefix) {
    for (const [k, e] of this.entries) if (k.startsWith(prefix)) { this._dropGhost(e); this.entries.delete(k); }
  }

  /** Alles an den Spielstand angleichen (anderer Held im schon gebauten Gebiet, verworfene Bausitzung). */
  sync() {
    if (!this.area) return;
    const all = this.saved();
    this._batch++;
    for (const e of this.entries.values()) {
      const s = all[e.key], gone = !!s?.gone;
      const x = s && !gone ? s.x : e.ox, z = s && !gone ? s.z : e.oz, rot = s && !gone ? s.rot || 0 : e.orot;
      if (e.lifted || e.gone !== gone || e.x !== x || e.z !== z || e.rot !== rot) { Object.assign(e, { gone, x, z, rot, lifted: false }); this._apply(e); }
    }
    this._batch--;
    this._flushNav();
  }

  // ------------------------------------------------------------------------------------------------ Ändern

  /** Neuer Platz oder {gone: true}. Zurück an den Ursprung löscht den Eintrag im Spielstand. */
  set(key, to) {
    const e = this.entries.get(key);
    if (!e) return false;
    const all = this.saved(this.area, true);
    e.lifted = false;
    if (to.gone) { e.gone = true; all[key] = { gone: 1 }; } else {
      e.gone = false; e.x = to.x; e.z = to.z; e.rot = to.rot || 0;
      if (e.x === e.ox && e.z === e.oz && e.rot === e.orot) delete all[key]; else all[key] = { x: e.x, z: e.z, rot: e.rot };
    }
    this._apply(e);
    return true;
  }

  /** In die Hand nehmen: verschwindet aus der Welt und gibt den Boden frei, bis set() oder drop() folgt. */
  lift(key) { const e = this.entries.get(key); if (e && !e.lifted) { e.lifted = true; this._apply(e); } }
  drop(key) { const e = this.entries.get(key); if (e && e.lifted) { e.lifted = false; this._apply(e); } }

  _apply(e) {
    const off = e.gone || e.lifted;
    if (e.rec) this._applyKit(e, off);
    else if (e.move) e.move(e, off);
    else if (e.obj) { e.obj.visible = !off; e.obj.position.x = e.x; e.obj.position.z = e.z; e.obj.rotation.y = e.rot; }
    e.onMove?.(e);
    if (e.target) Object.assign(e.target.record, { x: e.x, z: e.z, rot: e.rot });
    if (e.ghost) { e.ghost.position.set(e.x, 0, e.z); e.ghost.rotation.y = e.rot; }
  }

  _matrix(e, hidden) {
    const [sx, sy, sz] = e.rec.dim, k = hidden ? 0 : 1;
    return new THREE.Matrix4().compose(_p.set(e.x, e.rec.y, e.z), _q.setFromAxisAngle(UP, e.rot), _s.set(sx * k, sy * k, sz * k));
  }

  _applyKit(e, off) {
    const { g, i } = e.rec.slot, M = this._matrix(e, off || !!e.skin);
    if (!g.meshes) { g.mats[i] = M; e.rec.hidden = off; } else for (const mesh of g.meshes) {
      if (mesh.isInstancedMesh) { mesh.setMatrixAt(i, M); mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); }
      else { mesh.matrix.copy(this._matrix(e, false)); mesh.matrixWorldNeedsUpdate = true; mesh.visible = !(off || e.skin); }
    }
    // der gewachsene Baum eines geheilten Hains steht an derselben Stelle
    if (e.skin?.obj) { const o = e.skin.obj; o.visible = !off; o.position.x = e.x; o.position.z = e.z; o.rotation.y = e.skin.rot + e.rot - e.orot; }

    // Wegenetz: eigene Sperrflächen neu setzen, der Rest wird aus dem Protokoll nachgezeichnet
    if (this.nav?.journal && e.rec.solid) {
      this._grow(this.nav.forgetOps(e.rec));
      if (!off) { this.nav.owner = e.rec; e.rec.block(this.nav, e.x, e.z, e.rot); this.nav.owner = null; }
      if (!this._batch) this._flushNav();
    }
    const d = e.rot - e.orot, c = Math.cos(d), s = Math.sin(d);
    const place = (a) => { a.L.x = e.x + a.dx * c + a.dz * s; a.L.z = e.z - a.dx * s + a.dz * c; a.L.off = off; };
    for (const a of e.lights) {
      place(a);
      const W = G.world, live = !!g.meshes;
      if (off) { a.L.handle?.remove(); a.L.handle = null; }
      else if (a.L.handle?.alive) a.L.handle.set({ x: a.L.x, z: a.L.z });
      else if (live) { a.L.handle = G.lights.add(a.L); W.handles.push(a.L.handle); }
    }
    for (const a of e.flames) {
      place(a);
      const W = G.world, live = !!g.meshes, h = a.L.handle;
      if (h) { h.remove(); const k = W.flameHandles.indexOf(h); if (k >= 0) W.flameHandles.splice(k, 1); a.L.handle = null; }
      if (!off && live) { const n = G.fx.flame(a.L.x, a.L.y, a.L.z, { scale: a.L.scale, hue: a.L.hue }); if (n) { a.L.handle = n; W.flameHandles.push(n); } }
    }
  }

  _grow(box) {
    if (!box) return;
    const b = this._navBox;
    this._navBox = b ? { x0: Math.min(b.x0, box.x0), z0: Math.min(b.z0, box.z0), x1: Math.max(b.x1, box.x1), z1: Math.max(b.z1, box.z1) } : box;
  }

  _flushNav(finalize = true) {
    const n = this.nav;
    if (!n || (!this._navBox && n.finalized)) return;
    if (this._navBox) n.redraw(this._navBox);
    this._navBox = null;
    if (finalize && !n.finalized) n.finalize();
  }

  // ------------------------------------------------------------------------------------------------ Geheilte Haine

  /** Ein Hain ersetzt dieses Stück durch lebendes Grün: es bleibt ein und derselbe Gegenstand. */
  skin(e, obj = null, name = '') {
    if (!obj) { e.skin = { obj: null, rot: 0 }; this._apply(e); return; }
    e.skin = { obj, rot: obj.rotation.y };
    obj.fieldEntry = e;
    e.name = name || e.name;
    obj.rotation.y = e.skin.rot + e.rot - e.orot;
    obj.visible = !(e.gone || e.lifted);
    this._dropGhost(e);
  }

  unskin(e) { e.skin = null; e.name = NAMES[e.kind] || e.name; this._dropGhost(e); this._apply(e); }

  // ------------------------------------------------------------------------------------------------ Auswahl im Baumodus

  _inClaim(e) {
    return (this._claims || []).some((c) => Math.abs(e.x - c.x) <= c.halfSize && Math.abs(e.z - c.z) <= c.halfSize);
  }

  _usable(e) { return !e.gone && !e.lifted && this._inClaim(e); }

  /** Vorderstes Objekt unter dem Mauszeiger: {entry, distance} oder null. */
  hit(raycaster, claims) {
    if (!this.area || G.world?.id !== this.area) return null;
    this._claims = claims;
    const list = new Set();
    for (const e of this.entries.values()) {
      if (!this._usable(e)) continue;
      if (e.skin) { if (e.skin.obj) list.add(e.skin.obj); } else if (e.rec) for (const m of e.rec.slot.g.meshes || []) list.add(m); else if (e.obj) list.add(e.obj);
    }
    for (const h of raycaster.intersectObjects([...list], true)) {
      let e = h.instanceId != null ? h.object.fieldRecs?.[h.instanceId]?.entry : null;
      if (!e && h.object.fieldRecs) e = h.object.fieldRecs[0]?.entry;
      for (let o = h.object; !e && o; o = o.parent) e = o.fieldEntry;
      if (e && this._usable(e)) return { entry: e, distance: h.distance };
    }
    return null;
  }

  /** Objekt, auf dessen Standfläche (x, z) liegt. */
  at(x, z, claims) {
    if (!this.area || G.world?.id !== this.area) return null;
    this._claims = claims;
    let best = null, bd = 1;
    for (const e of this.entries.values()) {
      const r = Math.min(e.radius, 3) + GRAB, d = Math.hypot(e.x - x, e.z - z) / r;
      if (d < bd && this._usable(e)) { bd = d; best = e; }
    }
    return best;
  }

  /** Was hier den Baugrund versperrt. */
  blocker(x, z, r) {
    for (const e of this.entries.values()) {
      if (e.gone || e.lifted || !e.col) continue;
      if (Math.hypot(e.x - x, e.z - z) < r + (e.linear ? e.radius : e.col) + 0.5) return e;
    }
    return null;
  }

  /** Auswahlobjekt im Format des Baumodus (wie Bauwerke und Stadtgebäude). */
  target(e) {
    if (!e.target) {
      e.target = {
        isFieldProp: true, propKey: e.key, def: e, group: null, collider: null, interactHandle: null, savedMats: null,
        record: { uid: 'prop_' + e.key, blueprintId: 'prop_' + e.key, x: e.x, z: e.z, rot: e.rot, isFieldProp: true, propKey: e.key, state: 'built' },
      };
    }
    const t = e.target;
    t.locked = e.locked();
    t.removable = !t.locked && e.removable();
    t.blueprint = this.blueprint(e);
    if (!t.locked) t.group = this.ghostOf(e);
    return t;
  }

  blueprint(e) {
    return { id: 'prop_' + e.key, name: e.name, category: 'decor', footprint: { radius: e.radius, colliderRadius: Math.max(0.25, Math.min(e.col, 5)), isLinear: e.linear } };
  }

  /** Eigenständiges Abbild eines Objekts: leuchtet beim Darüberfahren auf und dient als Vorschau beim Versetzen. */
  ghostOf(e) {
    if (e.ghost) return e.ghost;
    const g = new THREE.Group();
    g.name = 'field_prop_ghost';
    const src = e.skin ? e.skin.obj : e.obj;
    if (src) {
      const c = src.clone(true);
      c.position.set(0, src.position.y, 0); c.visible = true;
      c.rotation.y = e.skin ? e.skin.rot - e.orot : 0;
      c.traverse((o) => { o.userData = {}; });
      g.add(c);
    } else {
      const base = e.rec ? _m.compose(_p.set(0, e.rec.y, 0), _q.identity(), _s.set(...e.rec.dim)).clone() : new THREE.Matrix4();
      for (const p of e.rec ? e.rec.slot.g.piece.parts : e.parts || []) {
        const mesh = new THREE.Mesh(p.geo || p.geometry, p.mat || p.material);
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(base);
        if (p.matrix) mesh.matrix.multiply(p.matrix);
        g.add(mesh);
      }
    }
    g.position.set(e.x, 0, e.z);
    g.rotation.y = e.rot;
    g.scale.setScalar(1.015);      // liegt einen Hauch über dem Original
    g.visible = false;
    G.scene.add(g);
    e.ghost = g;
    return g;
  }

  _dropGhost(e) {
    if (e.ghost) e.ghost.parent?.remove(e.ghost);
    e.ghost = null;
    if (e.target) e.target.group = null;
  }
}

export const fieldProps = G.fieldProps = new FieldProps();
