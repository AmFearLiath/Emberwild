// Schauplätze der Questakten in jedem Gebiet: erweitert die Szenentechnik der Erzählungen (sagas/scene.js: suchen,
// wachen, kämpfen, Geleit, Figuren) um Orte außerhalb der Provinzen (vocab.js AREAS), Gegenstände mit eigener Szene
// (use), Ziele zum Hingehen (reach), Fundstücke, die eine Quest beginnen (start: 'find'), stehende Figuren (figures.x.stand)
// und bleibende Spuren (traces). Flüchtig: Alles entsteht beim Betreten neu aus dem Stand der Quests.
import { G } from '../../core/G.js';
import { SagaScene } from '../sagas/scene.js';
import { AREAS, PROVINCE_SPOTS } from './vocab.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const tr = (key, de, p) => { const t = G.t?.(`saga.${key}`, p); return t && t !== `saga.${key}` ? t : de; };
/** Räume eines Dungeons, vom Ankunftspunkt aus nach Entfernung (0 = der fernste); ohne Arena, Treppen, Gänge. */
const NO_ROOM = ['corridor', 'arrival', 'exit', 'secret', 'arena', 'boss', 'miniboss', 'stairs', 'npc', 'gate', 'start'];
function rooms(b) {
  const s = b.spawn || { x: 0, z: 0 };
  return (b.zones || []).filter((z) => (/^room/.test(z.id) || (z.tags || []).some((t) => t === 'pack' || t === 'rare' || t === 'champion')) && !(z.tags || []).some((t) => NO_ROOM.includes(t)))
    .sort((a, c) => dist(c, s) - dist(a, s));
}

/** Platz aus dem Wortschatz → Weltposition im aktuellen Gebiet, oder null, wenn es ihn dort nicht gibt. */
export function resolveSpot(area, name) {
  const b = G.world?.current?.built || {}, d = AREAS[area]?.spots?.[name];
  if (!d) return null;
  if (d.x != null) return { x: d.x, z: d.z };
  if (d.zone) { const z = (b.zones || []).find((q) => q.id === d.zone); return z ? { x: z.x, z: z.z } : null; }
  if (d.mark) { const l = b.landmarks?.[d.mark]; return l ? { x: l.x, z: l.z } : null; }
  if (d.structure) { const s = G.townStructures?.getStructureDef?.(d.structure); return s ? { x: s.x, z: s.z } : null; }
  if (d.room != null) { const l = rooms(b), r = l[Math.min(d.room, l.length - 1)]; return r ? { x: r.x, z: r.z } : null; }
  return null;
}

export class PackScene extends SagaScene {
  /** at: Name eines Platzes oder { spot, dx, dz } oder { x, z }. */
  site(at) {
    const o = typeof at === 'object' && at ? at : { spot: at };
    let p = null;
    if (o.x != null) p = { x: o.x, z: o.z };
    else if (G.world?.id === 'province') p = super.site(PROVINCE_SPOTS[o.spot] ? o.spot : 'plaza');
    else p = resolveSpot(G.world?.id, o.spot);
    if (!p) { const s = G.world?.current?.built?.spawn || { x: 0, z: 0 }; p = { x: s.x, z: s.z }; }
    return { x: p.x + (o.dx || 0), z: p.z + (o.dz || 0) };
  }

  danger() {
    if (G.world?.id === 'province') return super.danger();
    return Math.max(1, Math.min(4, 1 + Math.floor((G.player?.level || 1) / 8)));
  }

  // ------------------------------------------------------------------------------------------------ Abgleich
  refresh() {
    const S = this.s;
    if (!G.world?.current?.built || !G.character) { if (this.live.size || this.figs.size) this.clear(); return; }
    const want = new Map(), figs = new Map();
    for (const s of S.data.active) {
      const b = S.beat(s);
      if (!b || !S.here(s)) continue;
      want.set(`${s.id}:${b.id}`, { s, b });
      if (b.who) figs.set(S.npcId(s, b.who), { s, who: b.who, site: b.site || 'arrival' });
    }
    for (const { s, key, b } of S.extras()) want.set(key, { s, b });
    for (const f of S.stands()) { const id = S.npcId(f.s, f.who); if (!figs.has(id)) figs.set(id, f); }
    for (const [k, L] of this.live) if (!want.has(k)) { L.drop(); this.live.delete(k); }
    // wer nicht mehr gebraucht wird, geht, sobald der Held ein Stück entfernt ist
    for (const [id, f] of this.figs) f.leave = !figs.has(id);
    for (const [id, f] of figs) this._figure(id, f);
    for (const [k, { s, b }] of want) if (!this.live.has(k)) this._build(k, s, b);
  }

  /** Eigene Figuren und Leute fern von zu Hause stellt die Szene auf; wer schon dasteht, bleibt stehen. */
  async _figure(id, { s, who, site }) {
    const have = this.figs.get(id), sig = JSON.stringify(site);
    if (have) {
      if (have.sig === sig) return;
      if (this.s.keeps(s, who)) { have.sig = sig; return; }     // Geleit: Figur behält ihren Platz
      G.npcs?.remove?.(id); this.figs.delete(id);
    }
    if (G.npcs?.get?.(id)) return;
    const gen = this._gen, f = { site, sig, x: 0, z: 0, npc: null };
    this.figs.set(id, f);
    if (who[0] !== '@' && (G.world.id === 'town' || G.world.id === 'province')) {
      await new Promise((r) => setTimeout(r, 4000));            // das Dorf stellt seine Leute nach und nach auf
      if (gen !== this._gen || this.figs.get(id) !== f) return;
      if (G.npcs?.get?.(id)) { this.figs.delete(id); return; }
    }
    return this._spawn(id, s, who, f, this.spot(site, 0, 1, 1.6, this.salt(s)), gen);
  }

  // ------------------------------------------------------------------------------------------------ Aufbau
  _build(key, s, b) {
    super._build(key, s, b);
    const L = this.live.get(key);
    if (b.kind === 'use') this._use(L);
    else if (b.kind === 'find') this._prop(L, b.prop, this.spot(b.site, 0, 1, 2, this.salt(s)), { label: b.label, sub: tr('look', 'Untersuchen [F]'), onUse: () => this.s.openFind(s.id) });
    else if (b.kind === 'trace') this._prop(L, b.prop, this.spot(b.site, 0, 1, 2.4, this.salt(s) + (b.i || 0)), { label: b.label, sub: tr('look', 'Untersuchen [F]'), onUse: () => this.s._narrate(b.label, s.plan.title, [].concat(b.text)) });
    else if (b.kind === 'hunt' && b.foes) L.ambush = true;
    if (b.kind === 'search') this.s.counted(s, this.found(s, b));
  }

  /** Gegenstand mit eigener kleiner Szene: erst Gegner (foes), dann Text und Antworten. */
  _use(L) {
    const { s, b } = L;
    const open = () => this.s.openUse(s, b);
    this._prop(L, b.prop || 'note', this.spot(b.site, 0, 1, 2, this.salt(s)), { label: b.label, sub: tr(b.foes ? 'touch' : 'look', 'Untersuchen [F]'), onUse: (P) => {
      if (L.fighting) { G.ui?.toast?.(tr('hold', 'Erst müssen die Gegner fallen.'), 2.5); return; }
      if (b.foes && !s.done[`${b.id}:foes`]) {
        if (b.intro) G.ui?.toast?.(b.intro, 6);
        this._foes(L, b.foes, 'wache', () => { s.done[`${b.id}:foes`] = 1; open(); }, { x: P.x, z: P.z, boss: b.boss });
        return;
      }
      open();
    } });
  }
  _find(L, P, i) {
    super._find(L, P, i);
    if (this.found(L.s, L.b) >= L.b.finds.length) this.s.tell(L.s, L.b.done, L.b.label);
    if (this.live.get(L.key) === L) this.s.counted(L.s, this.found(L.s, L.b));
  }

  locate(s, b) {
    if (b.kind === 'reach') return { ...this.site(b.site), r: b.r || 6 };
    if (b.kind === 'deed' || b.kind === 'wait' || (b.kind === 'hunt' && !b.site)) return null;
    return super.locate(s, b);
  }

  // ------------------------------------------------------------------------------------------------ Takt
  update(dt) {
    const tick = this._tick - dt <= 0;
    super.update(dt);
    if (!tick || G.state !== 'playing' || !G.player?.alive) return;
    const p = G.player.pos;
    for (const L of [...this.live.values()]) {
      if (L.b.kind === 'reach' && dist(p, this.site(L.b.site)) <= (L.b.r || 6)) { const { s, b } = L; this.s.advance(s); this.s.tell(s, b.done, b.label); }
    }
    for (const [id, f] of this.figs) {
      if (!f.leave || !f.npc || G.dialogue?.isOpen || dist(p, f.npc.pos) < 16) continue;
      G.npcs?.remove?.(id); this.figs.delete(id);
    }
  }
}
