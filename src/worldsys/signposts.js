// G.signposts — Wegweiser (Weltkonzept Ardun 6a): an jedem Reiseort einer Provinz (src/data/regions.js) steht ein
// Wegweiser; benutzen → Reisekarte (Panel 'regionMap'). Bekannte Orte: betreten (character.places) oder von einer
// laufenden Quest genannt. Reisen lädt das Zielgebiet und setzt den Helden neben dessen Wegweiser.
//
//   G.signposts.here · known(area) · knownPlaces() · questPlaces() · travel(area) · onEnter(built) · clear()
import { G } from '../core/G.js';
import { cloneNode, loadKit, root, addCollider, removeCollider, FIELDS_GLB, TOWN_GLB } from './common.js';
import { REGIONS, placeOf, regionOf, exists } from '../data/regions.js';

export class Signposts {
  constructor() {
    this.here = [];          // [{x, z, obj, collider, handle}]
    this.arrival = null;     // Zielgebiet einer laufenden Reise
    this.traveling = false;
  }

  _visited() {
    const c = G.character;
    if (!c) return [];
    if (!Array.isArray(c.places)) c.places = [];
    return c.places;
  }

  /** Gebiete, die laufende Quests gerade als Ziel nennen (auch über Story-Objekte in anderen Gebieten). */
  questPlaces() { return new Set(this.questTargets().map((t) => t.area)); }

  /** Laufende Quests mit dem Gebiet, in dem es weitergeht: [{quest, objective, area}]. */
  questTargets() {
    const out = [], Q = G.quests;
    if (!Q?.active) return out;
    for (const q of Q.active()) {
      const o = Q.objective?.(q.id);
      if (!o) continue;
      let area = o.marker?.area || o.area;
      if (o.type === 'interact' && Q.world?.act2?.story?.handles?.(o.target)) area = Q.world.act2.story.areaOf?.(o.target)?.area || area;
      if (area) out.push({ quest: q, objective: o, area });
    }
    return out;
  }

  known(area) { return this._visited().includes(area) || this.questPlaces().has(area); }

  /** Alle Orte der Region des aktuellen Gebiets mit Zustand für die Reisekarte. */
  knownPlaces(regionId) {
    const reg = REGIONS[regionId] || regionOf(G.world?.id) || REGIONS.wendelauen;
    const quest = this.questPlaces(), cur = G.world?.id;
    // ein Dungeon-Ziel markiert auch den Reiseort, von dem aus man hineingeht
    const parentOf = (p) => { let x = p; while (x && !x.travel && x.parent) x = reg.places.find((y) => y.id === x.parent); return x; };
    return reg.places.filter((p) => exists(p.area)).map((p) => {
      const visited = this._visited().includes(p.area);
      const isQuest = quest.has(p.area);
      return { ...p, here: p.area === cur, visited, quest: isQuest, known: visited || isQuest || (p.rumor > 0 && (G.character?.level || 1) >= p.rumor),
        questVia: !p.travel && isQuest ? parentOf(p)?.area : null };
    });
  }

  _spot(place, built) {
    const s = place.signpost;
    if (!s) return null;
    let x = s.x, z = s.z;
    if (s.landmark) {
      const l = built.landmarks?.[s.landmark];
      if (!l) return null;
      x = l.x; z = l.z;
    } else if (s.entrance) {
      const e = (built.entrances || []).find((en) => en.id === s.entrance || en.to === s.entrance);
      const sp = e?.spawn || e;
      if (!sp) return null;
      x = sp.x + (s.dx || 0); z = sp.z + (s.dz || 0);
    }
    const w = G.nav?.nearestWalkable?.(x, z, 0.7, 6);
    return w ? { x: w.x, z: w.z } : { x, z };
  }

  async onEnter(built) {
    const cur = G.world?.current;
    if (!cur || !built) return;
    const area = cur.id, place = placeOf(area);
    if (place && !this._visited().includes(area)) this._visited().push(area);
    if (place?.travel && (cur.level || 1) === 1) {
      const spot = this._spot(place, built);
      if (spot) await this._build(spot, area);
    }
    const a = this.arrival;
    if (a && a.area === area) {
      this.arrival = null;
      const h = this.here[0];
      if (h) this._placeNear(h.x, h.z);
    }
  }

  async _build(spot, area) {
    try { await loadKit(FIELDS_GLB); } catch (e) { /* Ersatzmodell unten */ }
    if (G.world?.id !== area) return;
    const obj = cloneNode('signpost', FIELDS_GLB) || cloneNode('signpost', TOWN_GLB);
    const rot = Math.atan2((G.player?.pos.x ?? spot.x) - spot.x, (G.player?.pos.z ?? spot.z + 1) - spot.z);
    if (obj) { obj.position.set(spot.x, 0, spot.z); obj.rotation.y = rot; root().add(obj); }
    const h = { x: spot.x, z: spot.z, obj, collider: addCollider(spot.x, spot.z, 0.45), handle: null };
    h.handle = G.interact?.add({
      id: 'signpost:' + area, x: spot.x, z: spot.z, r: 1.2, y: 2.6, object: obj || null, color: '#e8c890',
      label: G.t?.('travel.signpost') || 'Wegweiser', sub: G.t?.('travel.signpost_sub') || 'Reisekarte',
      onUse: () => G.ui?.open?.('regionMap'),
    });
    this.here.push(h);
    if (obj) {
      G.fieldProps?.add({
        key: 'travelpost', name: 'Wegweiser der Reisekarte', x: spot.x, z: spot.z, rot, radius: 0.6, col: 0.45, obj, removable: () => false,
        move: (e, off) => {
          h.x = e.x; h.z = e.z;
          obj.visible = !off; obj.position.set(e.x, 0, e.z); obj.rotation.y = e.rot;
          Object.assign(h.collider, { x: e.x, z: e.z, solid: !off });
          if (h.handle) { h.handle.x = e.x; h.handle.z = e.z; }
        },
      });
    }
  }

  /** Warum der Held gerade nicht reisen kann (Text) oder null. */
  blocked() {
    const P = G.player?.pos;
    const foes = P && (G.monsters?.list || []).some((m) => m && m.alive && m.faction !== 'hero' && Math.hypot(m.pos.x - P.x, m.pos.z - P.z) < 14);
    if (foes) return G.t?.('travel.foes') || 'Nicht, solange Feinde in der Nähe sind.';
    if (G.chests?.ambush) return G.t?.('travel.ambush') || 'Nicht, solange der Hinterhalt dich jagt.';
    return null;
  }

  /** Reise zu einem bekannten Reiseort der Provinz. */
  async travel(area) {
    const p = placeOf(area);
    if (!p?.travel || !exists(area) || this.traveling) return false;
    const no = this.known(area) || p.rumor ? this.blocked() : G.t?.('travel.unknown') || 'Diesen Weg kennst du noch nicht.';
    if (no) { G.ui?.toast?.(no, 2.5); G.audio?.play?.('ui_error'); return false; }
    G.ui?.close?.('regionMap');
    if (G.world?.id === area) return false;
    this.arrival = { area };
    this.traveling = true;
    G.events.emit('signpost:travel', { area });
    try { await G.world.load(area, { level: 1, seed: G.character?.seed, entry: 'signpost' }); }
    catch (e) { console.error('[signposts] travel', e); this.arrival = null; }
    finally { this.traveling = false; }
    return true;
  }

  _placeNear(x, z) {
    const p = G.player;
    if (!p || !G.nav) return;
    let spot = null;
    for (const d of [2.2, 3, 4]) {
      for (let k = 0; k < 12 && !spot; k++) {
        const a = k / 12 * Math.PI * 2;
        if (G.nav.isWalkable(x + Math.sin(a) * d, z + Math.cos(a) * d, p.radius + 0.1)) spot = { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d };
      }
      if (spot) break;
    }
    if (!spot) return;
    p.placeAt(spot.x, spot.z, Math.atan2(x - spot.x, z - spot.z));
    p.stop?.();
    G.cam?.snap?.();
    if (G.character) G.character.location = { area: G.world.id, level: 1, x: spot.x, z: spot.z };
  }

  clear() {
    for (const h of this.here) {
      if (h.obj) root().remove(h.obj);
      removeCollider(h.collider);
      h.handle?.remove?.();
    }
    this.here = [];
  }
}
