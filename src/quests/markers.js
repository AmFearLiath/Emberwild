// Quest markers (Brief #92): resolves objective targets to world positions in the current area (zones, entrances,
// NPCs, live bosses / elites, quest world objects; targets in another area → the entrance that leads there), feeds
// G.ui.map.setMarkers (minimap + Tab map) and shows a floating in-world marker (ember diamond + light shaft over the
// objective) plus a ground chevron at the hero's feet pointing toward it.
import * as THREE from 'three';
import { G } from '../core/G.js';
import { firstStep, placeOf, DEPTH } from '../data/regions.js';

/** Named quest locations → candidate zone / entrance ids in the area builds (DESIGN §10, quests.js header). */
const ALIAS = {
  chapel: ['chapelYard', 'chapel'],
  gateHorde: ['gateHill', 'gateHorde'],
  marrowFarm: ['wrenHouse', 'marrowFarm', 'westFarm'],
  belltowerDoor: ['belltower'],
  catacombStairs: ['catacombs'],
  morrowGrimtallow: ['morrowGrimtallow', 'graveyard'],
  cistern: ['cistern', 'cisternArena', 'arena', 'mother', 'motherDrowned'],
  deepStair: ['deepStair', 'stairsDown', 'down', 'stairs'],
  throneGate: ['throneGate', 'ashthrone'],
  bellWarden: ['bellWarden', 'arena', 'bossArena'],
  motherDrowned: ['motherDrowned', 'cistern', 'arena', 'bossArena'],
  varkhul: ['varkhul', 'throne', 'arena', 'bossArena'],
  siltAbbot: ['siltAbbot', 'abbot', 'chapelHall', 'miniboss'],
  slagjaw: ['slagjaw', 'forge', 'miniboss'],
  cryptRuins: ['cryptRuins'],
  voran: ['voran', 'cryptRuins'],
  greenhouse: ['greenhouse'],
  lyra: ['lyra', 'greenhouse'],
  theron: ['theron', 'graveyard'],
  pureCinder: ['pureCinder', 'graveyard', 'weepingShrine'],
  weepingShrine: ['weepingShrine', 'graveyard'],
  alphaWolfDen: ['alphaWolfDen'],
  alphaAshWolf: ['alphaAshWolf', 'alphaWolfDen'],
  alphaWolfSkull: ['alphaWolfSkull', 'alphaWolfDen'],
};
const NAMED_MONSTERS = { morrowGrimtallow: 'Brakk Erdfresser', alphaAshWolf: 'Alpha-Glutwolf' };
const BOSS_TARGETS = new Set(['bellWarden', 'motherDrowned', 'varkhul', 'siltAbbot', 'slagjaw', 'harrowgast', 'ormrath']);

export const QUEST_LOCATIONS = {
  cryptRuins: { x: -44, z: -52, r: 6, label: 'Alte Gruftruinen', area: 'greyfields' },
  voran: { x: -44, z: -52, r: 4, label: 'Meister Voran', area: 'greyfields' },
  greenhouse: { x: 38, z: -46, r: 6, label: 'Verlassenes Gewächshaus', area: 'greyfields' },
  lyra: { x: 38, z: -46, r: 4, label: 'Alchemistin Lyra', area: 'greyfields' },
  theron: { x: -55, z: -35, r: 5, label: 'Bestienmeister Theron', area: 'greyfields' },
  pureCinder: { x: -61, z: -60, r: 4, label: 'Reiner Glutstein', area: 'greyfields' },
  weepingShrine: { x: -61, z: -60, r: 4, label: 'The Weeping Shrine', area: 'greyfields' },
  alphaWolfDen: { x: -68, z: 22, r: 8, label: 'Lager des Alpha-Wolfs', area: 'greyfields' },
  alphaAshWolf: { x: -68, z: 22, r: 6, label: 'Alpha-Glutwolf', area: 'greyfields' },
  alphaWolfSkull: { x: -68, z: 22, r: 4, label: 'Schädel des Alpha-Wolfs', area: 'greyfields' },
};

// Routing über Gebiete: Reisegraph aus src/data/regions.js (Eingänge zu Fuß, Wegweiser zwischen Reiseorten)
const areaName = (id) => {
  const k = `areas.${id}`, t = G.t?.(k);
  return (t && t !== k ? t : null) || G.world?.registry?.get?.(id)?.name || id;
};

function entranceTo(built, to, curId, curLevel, wantLevel) {
  const ents = built.entrances || [];
  if (to !== curId) {
    if (built.passages?.[to]) return built.passages[to];   // Durchgänge zum Benutzen (kein Eingang, der beim Betreten auslöst)
    const e = ents.find((en) => en.to === to && !en.hidden) || ents.find((en) => en.id === to);
    if (e) return e;
  }
  // same area, other level (dungeon stairs) or an exit only reachable deeper down
  const deeper = wantLevel == null || wantLevel > curLevel;
  const stairs = ents.filter((en) => en.to === curId || /stair|down|up|deeper|level/i.test(String(en.id)));
  const pick = stairs.find((en) => (en.level != null ? (deeper ? en.level > curLevel : en.level < curLevel) : (deeper ? /down|deeper/i.test(en.id) : /up/i.test(en.id))));
  return pick || null;
}

function npcPos(id) {
  const N = G.npcs;
  if (!N) return null;
  const a = (typeof N.get === 'function' && N.get(id)) || N.byId?.[id] || (Array.isArray(N.list) ? N.list.find((n) => n.id === id) : null)
    || (typeof N.list === 'function' ? (N.list() || []).find((n) => n.id === id) : null);
  if (!a) return null;
  const p = a.pos || a.position || a.group?.position || a.root?.position;
  return p ? { x: p.x, z: p.z, r: 3, kind: 'npc' } : (Number.isFinite(a.x) ? { x: a.x, z: a.z, r: 3, kind: 'npc' } : null);
}

function liveActor(target) {
  const name = NAMED_MONSTERS[target];
  const B = G.bosses;
  if (BOSS_TARGETS.has(target) && B) {
    const b = B.active || B.current || B.boss || (typeof B.get === 'function' ? B.get(target) : null);
    const list = Array.isArray(b) ? b : b ? [b] : [];
    for (const a of list) if (a && a.pos && (a.alive !== false) && (!a.id || a.id === target || a.bossId === target || a.type === target)) return { x: a.pos.x, z: a.pos.z, r: 6, kind: 'boss' };
  }
  const list = G.monsters?.list;
  if (!list) return null;
  for (const m of list) {
    if (!m || !m.alive || m.faction === 'hero') continue;
    if (name ? (m.elite && m.elite.name === name) : (m.type === target || m.bossId === target)) return { x: m.pos.x, z: m.pos.z, r: 5, kind: name ? 'rare' : 'boss' };
  }
  return null;
}

/**
 * World position of a quest target in the current area: {x, z, r, label?, kind?, route?} or null.
 * target in another area/level → the entrance that leads toward it (route: true).
 */
export function locate(target, area, level, quests) {
  const cur = G.world?.current;
  if (!cur || !cur.built) return null;
  const built = cur.built;
  const curLevel = cur.level || 1;
  // In einen Geflechtriss führt nur der Rissobelisk in Hallstein
  if (area === 'rift' && cur.id !== 'rift') {
    if (cur.id !== 'town') return locate(target, 'town', null, quests);
    const at = G.townStructures?.getStructureDef?.('town_rift_obelisk') || G.rift?.obelisk;
    if (!at) return null;
    return { x: at.x, z: at.z, r: 2.5, label: G.i18n?.getLocale?.() === 'en' ? 'Rift Obelisk' : 'Rissobelisk', kind: 'entrance', route: true };
  }
  if (area && (area !== cur.id || (level && level !== curLevel))) {
    const step = area === cur.id ? { to: cur.id, via: 'walk' } : firstStep(cur.id, area);
    if (!step) {
      // Aus einer Provinz führt nur der Wegstein heim
      const w = cur.id === 'province' ? built.poiSpots?.waystone : null;
      return w ? { x: w.x, z: w.z, r: 3, label: `${G.i18n?.getLocale?.() === 'en' ? 'To' : 'Nach'} ${areaName(area)}`, kind: 'entrance', route: true } : null;
    }
    const hop = step.to;
    const to = G.i18n?.locale === 'en' || G.settings?.get?.('language') === 'en' ? 'To' : 'Nach';
    // per Wegweiser: Marker auf den Wegweiser dieses Gebiets („Reise nach …“, Ziel ist der Ort, nicht der Zwischenhalt)
    if (step.via === 'travel') {
      const sp = G.signposts?.here?.[0];
      if (!sp) return null;
      const dest = placeOf(area)?.travel ? area : hop;
      const travelTo = G.t?.('travel.marker') && G.t('travel.marker') !== 'travel.marker' ? G.t('travel.marker') : (to === 'To' ? 'Travel to {name}' : 'Reise nach {name}');
      return { x: sp.x, z: sp.z, r: 2, label: travelTo.replace('{name}', areaName(dest)), kind: 'entrance', route: true };
    }
    let e = entranceTo(built, hop, cur.id, curLevel, area === cur.id ? level : null);
    // no direct exit on this level: take the stairs toward it (deeper areas: down, the surface: up)
    if (!e && hop !== cur.id) e = entranceTo(built, cur.id, cur.id, curLevel, (DEPTH[hop] ?? 0) > (DEPTH[cur.id] ?? 0) ? 99 : 0);
    if (!e) return null;
    const label = hop === cur.id ? `${to} ${areaName(cur.id)} ${level ? `(${level})` : ''}`.trim() : `${to} ${areaName(hop)}`;
    return { x: e.x, z: e.z, r: e.r || 2, label, kind: 'entrance', route: true };
  }
  // quest world objects (Wren, the Weeping Shrine, pureCinder, rescues)
  if (quests?.world?.handlesTarget?.(target)) {
    return quests.world.locate(target);
  }
  const wq = quests?.world?.locate?.(target);
  if (wq) return wq;
  // specific quest world targets fallback
  if (QUEST_LOCATIONS[target]) {
    const loc = QUEST_LOCATIONS[target];
    if (!loc.area || loc.area === cur.id) {
      return { x: loc.x, z: loc.z, r: loc.r || 4, label: loc.label || target, kind: 'quest' };
    }
  }
  // NPCs (town)
  const n = npcPos(target);
  if (n) return n;
  // live bosses / named elites
  const live = liveActor(target);
  if (live) return live;
  const ids = ALIAS[target] || [target];
  for (const id of ids) {
    const z = (built.zones || []).find((zz) => zz.id === id);
    if (z) return { x: z.x, z: z.z, r: z.r || 4 };
    const e = (built.entrances || []).find((en) => en.id === id || en.to === id);
    if (e) return { x: e.x, z: e.z, r: e.r || 2, kind: 'entrance' };
  }
  if (built.arena && BOSS_TARGETS.has(target) && Number.isFinite(built.arena.x)) return { x: built.arena.x, z: built.arena.z, r: built.arena.r || 8, kind: 'boss' };
  if (built.landmarks && built.landmarks[target]) { const l = built.landmarks[target]; return { x: l.x, z: l.z, r: l.r || 4 }; }
  return null;
}

// ------------------------------------------------------------------------------------------------ 3D marker
const GOLD = new THREE.Color(1.5, 0.78, 0.2);

export class QuestMarkers {
  constructor(quests) {
    this.q = quests;
    this.dirty = true;
    this._t = 0;
    this._list = [];
    this.focus = null;   // current focus target {x, z, label}
  }

  init() {
    const g = this.group = new THREE.Group();
    g.name = 'questMarker';
    g.visible = false;
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false };
    // pass 8/9 (atmosphere): per-facet shading baked into vertex colours so the gem reads as a cut ember, not a flat
    // pale quad, on Low (no bloom); upper facets bright, lower facets darker, alternate sides differ a little
    const gemGeo = new THREE.OctahedronGeometry(0.42, 0);
    { const pos = gemGeo.attributes.position, col = new Float32Array(pos.count * 3);
      for (let f = 0; f < pos.count / 3; f++) {
        let cy = 0, cx = 0; for (let k = 0; k < 3; k++) { cy += pos.getY(f * 3 + k); cx += pos.getX(f * 3 + k); }
        const sh = (cy > 0 ? 1.0 : 0.55) * (cx > 0 ? 1.0 : 0.8);
        for (let k = 0; k < 3; k++) { col[(f * 3 + k) * 3] = sh; col[(f * 3 + k) * 3 + 1] = sh * (cy > 0 ? 1.0 : 0.85); col[(f * 3 + k) * 3 + 2] = sh * (cy > 0 ? 1.0 : 0.7); }
      }
      gemGeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    this.gem = new THREE.Mesh(gemGeo, new THREE.MeshBasicMaterial({ color: GOLD, vertexColors: true, toneMapped: false, fog: false }));
    this.gem.scale.set(1, 1.7, 1);
    this.gemHalo = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.45, 0.1), opacity: 0.28, ...add }));
    this.gemHalo.scale.set(1, 1.7, 1);
    const shaftGeo = new THREE.CylinderGeometry(0.05, 0.42, 16, 10, 1, true);
    shaftGeo.translate(0, 8, 0);
    this.shaft = new THREE.Mesh(shaftGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.42, 0.1), opacity: 0.1, side: THREE.DoubleSide, ...add }));
    const ringGeo = new THREE.RingGeometry(1.15, 1.42, 40);
    ringGeo.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.45, 0.1), opacity: 0.45, side: THREE.DoubleSide, ...add }));
    this.ring.position.y = 0.06;
    this.target = new THREE.Group();
    this.target.add(this.gem, this.gemHalo, this.shaft, this.ring);
    this.gem.renderOrder = 5; this.gemHalo.renderOrder = 5;
    g.add(this.target);
    // chevron at the hero's feet
    const s = new THREE.Shape();
    s.moveTo(0, 0.55); s.lineTo(0.42, -0.1); s.lineTo(0.2, -0.1); s.lineTo(0, 0.2); s.lineTo(-0.2, -0.1); s.lineTo(-0.42, -0.1); s.closePath();
    const chevGeo = new THREE.ShapeGeometry(s);
    chevGeo.rotateX(-Math.PI / 2);   // shape +y → world −z
    this.chevron = new THREE.Mesh(chevGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.52, 0.14), opacity: 0.75, side: THREE.DoubleSide, ...add }));
    this.chevron.renderOrder = 4;
    g.add(this.chevron);
    G.scene.add(g);
  }

  hide() { if (this.group) this.group.visible = false; this.focus = null; this._setMine([]); this._list = []; this.dirty = true; }

  /** Replace only the quest markers (ids 'quest:*', m.questId, kind 'quest'/'objective'); markers of other systems (town NPCs, …) stay. */
  _setMine(marks) {
    const map = G.ui?.map;
    if (!map || typeof map.setMarkers !== 'function') return;
    const others = (map.markers || []).filter((m) => {
      if (!m) return false;
      if (m.questId) return false;
      const sid = String(m.id || '');
      if (sid.startsWith('quest:') || sid.startsWith('quest_')) return false;
      if (m.kind === 'quest' || m.kind === 'objective') return false;
      return true;
    });
    map.setMarkers(others.concat(marks));
  }

  update(dt, realDt) {
    if (!this.group) return;
    this._t -= realDt;
    if (this.dirty || this._t <= 0) {
      this._t = 0.4;
      this.dirty = false;
      let list = [];
      try { list = this.q.targets(); } catch (e) { console.error('[quests] targets', e); }
      this._list = list;
      // merge several quests pointing at the same spot into one marker
      const seen = new Map();
      const marks = [];
      for (const t of list) {
        const key = `${Math.round(t.x)}:${Math.round(t.z)}`;
        if (seen.has(key)) { const o = seen.get(key); if (t.focus) { o.kind = 'quest'; o.focus = true; o.color = '#ffb347'; } if (t.glyph === '?' || (t.glyph && !o.glyph)) o.glyph = t.glyph; continue; }
        const m = { id: `quest:${t.questId}`, questId: t.questId, x: t.x, z: t.z, kind: t.focus ? 'quest' : 'objective', label: t.label, glyph: t.glyph || null, focus: !!t.focus, route: !!t.route };
        if (t.focus) m.color = '#ffb347';
        seen.set(key, m);
        marks.push(m);
      }
      this._setMine(marks);
      this.focus = list.find((t) => t.focus) || list[0] || null;
    }
    const f = this.focus, p = G.player;
    const show = !!(f && p && G.state !== 'cinematic' && G.state !== 'photo' && G.settings?.get?.('questMarkers') !== false);
    this.group.visible = show;
    if (!show) return;
    const now = (G.time?.realNow ?? performance.now() / 1000);
    const dx = f.x - p.pos.x, dz = f.z - p.pos.z;
    const dist = Math.hypot(dx, dz);
    this.distance = dist;
    // target marker (only when reasonably close — the minimap rim pointer covers the rest)
    const near = dist < 90;
    this.target.visible = near;
    if (near) {
      const y = G.world?.current?.built?.heightAt ? G.world.current.built.heightAt(f.x, f.z) : 0;
      this.target.position.set(f.x, y || 0, f.z);
      const bob = Math.sin(now * 2.2) * 0.18;
      this.gem.position.y = this.gemHalo.position.y = 3.4 + bob;
      this.gem.rotation.y = this.gemHalo.rotation.y = now * 1.6;
      const pulse = 0.5 + 0.5 * Math.sin(now * 3.1);
      this.ring.scale.setScalar(0.75 + pulse * 0.25 + (f.r ? Math.min(1.2, f.r / 6) : 0));
      // Keep the distant beacon, then reveal the character as the hero approaches.
      const far = THREE.MathUtils.smoothstep(dist, 4, 14);
      const size = 0.54 + 0.46 * far;
      this.gem.scale.set(size, size * 1.7, size);
      this.gemHalo.material.opacity = 0.045 + 0.235 * far;
      this.gem.material.color.copy(GOLD).multiplyScalar(0.52 + 0.48 * far);
      this.ring.material.opacity = (0.22 + 0.25 * (1 - pulse)) * (0.56 + 0.44 * far);
      this.shaft.material.opacity = dist < 6 ? 0.04 : 0.1;
    }
    // chevron: 1.7 m from the hero toward the objective, hidden once close
    const showChev = dist > 9;
    this.chevron.visible = showChev;
    if (showChev) {
      const ux = dx / dist, uz = dz / dist;
      this.chevron.position.set(p.pos.x + ux * 1.75, 0.09, p.pos.z + uz * 1.75);
      this.chevron.rotation.y = Math.atan2(-ux, -uz);
      this.chevron.material.opacity = 0.45 + 0.3 * (0.5 + 0.5 * Math.sin(now * 4));
    }
  }
}
