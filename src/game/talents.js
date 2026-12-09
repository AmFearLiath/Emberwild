// G.talents — passive talent trees (Brief #43, #44, #89; DESIGN §4 "Talents"; docs/contracts/pass3.md "G.talents").
//   points()            unspent points = 1 per level from level 2 (+ debug bonus) − spent
//   total() / spent()   points earned / spent
//   rank(nodeId)        learned rank (0 = not learned)
//   canLearn(nodeId)    → {ok, reason}: class, max rank, a free point, row gate (ROW_REQ points in the branch above the
//                       node's row), prerequisite nodes (`requires`)
//   learn(nodeId)       → bool; saves character.talents (debounced), emits 'talents:changed' → G.stats recomputes
//                       (stat nodes via talentEffects, behaviour nodes add their mod to player.mods → G.skills.hasMod)
//   respec()            → points refunded (free in this pass; pass 6 may add a gold cost: respecCost(level))
//   state(nodeId)       'locked' | 'available' | 'learned' | 'maxed' (UI)
//   tree(), branchPoints(branchId), gate(nodeId), effects(), mods(), nodeForMod(mod), modSources(mod), skillMods(id)
// The allocation lives in the save character (`character.talents` = {nodeId: rank}); debug bonus points in
// `character.talentBonus`. installTalents(loop) creates G.talents, the talent panel (N) + HUD badge, debug hooks and F2.
import { G } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';
import {
  talentTree, TALENT_BY_ID, pointsSpent, branchPoints, canLearn, canUnlearn, talentEffects, talentEffectText, nodeGate,
  respecCost, TALENT_MOD_SKILL, ROW_REQ,
} from '../data/talents.js';
import { talentPointsAt, MAX_LEVEL } from '../data/progression.js';
import { LEGENDARY_MODS, LEGENDARIES } from '../data/items/legendaries.js';
import { TalentPanel } from '../ui/talents.js';

const SAVE_DELAY = 350;   // ms: learning several ranks quickly writes once

export class TalentSystem {
  constructor() {
    this._saveT = null;
    this._charId = null;
    this.counters = { learned: 0, respecs: 0, refused: 0 };
  }

  init() {
    G.talents = this;
    // a character is loaded (new / continue): clean its allocation (unknown ids, ranks above max)
    G.events.on('area:enter', () => this._sync());
    G.events.on('state:changed', ({ to }) => { if (to === 'menu') this._charId = null; });
  }

  // ------------------------------------------------------------------------------------------------ queries
  get cls() { return G.character?.cls || G.player?.cls || 'ironclad'; }
  get alloc() {
    const c = G.character;
    if (!c) return {};
    if (!c.talents || typeof c.talents !== 'object' || Array.isArray(c.talents)) c.talents = {};
    return c.talents;
  }
  get level() { return Math.max(1, Math.min(MAX_LEVEL, G.player?.level || G.character?.level || 1)); }

  tree(cls = this.cls) { return talentTree(cls); }
  /** Points earned: 1 per level from level 2 (29 at level 30) + debug bonus. */
  total() { return talentPointsAt(this.level) + Math.max(0, G.character?.talentBonus | 0); }
  spent() { return pointsSpent(this.alloc); }
  /** Unspent points (never negative, e.g. after a debug level-down). */
  points() { return Math.max(0, this.total() - this.spent()); }
  rank(nodeId) { return this.alloc[nodeId] | 0; }
  node(nodeId) { return TALENT_BY_ID[nodeId] || null; }
  branchPoints(branchId) { return branchPoints(this.cls, this.alloc, branchId); }
  gate(nodeId) { return nodeGate(this.cls, this.alloc, nodeId); }

  canLearn(nodeId) {
    if (!G.character) return { ok: false, reason: 'No character.' };
    return canLearn(this.cls, this.alloc, nodeId, this.level, this.total());
  }
  canUnlearn(nodeId) { return canUnlearn(this.cls, this.alloc, nodeId); }

  /** UI state of a node. */
  state(nodeId) {
    const n = this.node(nodeId);
    if (!n) return 'locked';
    const r = this.rank(nodeId);
    if (r >= n.maxRank) return 'maxed';
    if (r > 0) return 'learned';
    const g = this.gate(nodeId);
    return g && g.ok ? 'available' : 'locked';
  }

  /** Aggregate effects of the current allocation → {stats, mods}. */
  effects() { return talentEffects(this.cls, this.alloc); }
  /** Behaviour mods granted by learned talents. */
  mods() { return this.effects().mods; }
  nodeForMod(mod) { return this.tree().nodes.find((n) => n.mod === mod) || null; }

  /** Effect line of a node at a rank (1 = first rank). */
  effectText(nodeId, rank = 1) { return talentEffectText(nodeId, rank); }

  /**
   * Where a skill mod can come from and what currently grants it:
   * → {mod, skill, kind: 'talent'|'legendary'|'generic', text, talent: {id, name, rank} | null,
   *    legendaries: [names], equipped: [item names that grant it now], active, viaTalent, viaItem}
   */
  modSources(mod) {
    const p = G.player;
    const node = Object.values(TALENT_BY_ID).find((n) => n.mod === mod) || null;
    const leg = LEGENDARY_MODS[mod] || null;
    const equipped = [];
    const eq = G.character?.equipment || {};
    for (const slot in eq) { const it = eq[slot]; if (it && it.legendary && it.legendary.mod === mod) equipped.push(it.name || it.legendary.name || slot); }
    const viaTalent = !!(node && node.cls === this.cls && this.rank(node.id) > 0);
    return {
      mod, skill: node ? node.skill : leg ? leg.skill : TALENT_MOD_SKILL[mod] || null,
      kind: node ? 'talent' : leg ? (leg.kind === 'skill' ? 'legendary' : 'generic') : 'other',
      text: node ? node.desc : leg ? leg.text : mod,
      talent: node ? { id: node.id, name: node.name, rank: this.rank(node.id), cls: node.cls } : null,
      legendaries: LEGENDARIES.filter((l) => l.mod === mod).map((l) => l.name),
      equipped, viaTalent, viaItem: equipped.length > 0,
      active: !!(p && p.mods && p.mods.has && p.mods.has(mod)),
    };
  }

  /** Every behaviour mod of a skill (talent first, then legendaries) with its sources. */
  skillMods(skillId) {
    const ids = [];
    for (const n of Object.values(TALENT_BY_ID)) if (n.mod && n.skill === skillId && !ids.includes(n.mod)) ids.push(n.mod);
    for (const [mod, m] of Object.entries(LEGENDARY_MODS)) if (m.kind === 'skill' && m.skill === skillId && !ids.includes(mod)) ids.push(mod);
    return ids.map((m) => this.modSources(m));
  }

  // ------------------------------------------------------------------------------------------------ actions
  /** Learn one rank of a node. Returns true when it was learned. */
  learn(nodeId, opts = {}) {
    const chk = this.canLearn(nodeId);
    if (!chk.ok) {
      this.counters.refused++;
      if (!opts.silent) G.audio?.play('ui_error');
      this.lastRefusal = chk.reason;
      return false;
    }
    const a = this.alloc;
    a[nodeId] = (a[nodeId] | 0) + 1;
    this.counters.learned++;
    if (!opts.silent) G.audio?.play('ui_talent');
    this._changed('learn', nodeId);
    return true;
  }

  /** Remove one rank (used by tests / tools; refused when other nodes depend on it). */
  unlearn(nodeId) {
    const chk = this.canUnlearn(nodeId);
    if (!chk.ok) return false;
    const a = this.alloc;
    a[nodeId] = (a[nodeId] | 0) - 1;
    if (a[nodeId] <= 0) delete a[nodeId];
    this._changed('unlearn', nodeId);
    return true;
  }

  /** Unlearn everything; returns the number of points refunded. Free in this pass (pass 6 may charge respecCost). */
  respec(opts = {}) {
    const c = G.character;
    if (!c) return 0;
    const n = this.spent();
    c.talents = {};
    this.counters.respecs++;
    if (!opts.silent && n > 0) G.audio?.play('ui_confirm');
    this._changed('respec', null);
    return n;
  }

  /** Gold a respec would cost at Sister Oda once pass 6 charges for it (shown as information only). */
  respecCost() { return respecCost(this.level); }

  _changed(reason, nodeId) {
    const rank = nodeId ? this.rank(nodeId) : 0;
    G.events.emit('talents:changed', { reason, nodeId, rank, cls: this.cls, points: this.points() });
    this._scheduleSave();
  }

  _scheduleSave() {
    if (this._saveT) clearTimeout(this._saveT);
    this._saveT = setTimeout(() => { this._saveT = null; if (G.character && G.state !== 'menu') G.save?.write('talents'); }, SAVE_DELAY);
  }

  /** Character entered the world: drop unknown / foreign node ids and clamp ranks (old saves, data changes). */
  _sync() {
    const c = G.character;
    if (!c || c.id === this._charId) return;
    this._charId = c.id;
    const a = this.alloc;
    let dirty = false;
    for (const id of Object.keys(a)) {
      const n = TALENT_BY_ID[id];
      const r = a[id] | 0;
      if (!n || n.cls !== c.cls || r <= 0) { delete a[id]; dirty = true; continue; }
      if (r > n.maxRank) { a[id] = n.maxRank; dirty = true; }
    }
    if (dirty) G.events.emit('talents:changed', { reason: 'sanitize', cls: c.cls, points: this.points() });
  }

  // ------------------------------------------------------------------------------------------------ debug helpers
  /** Grant n bonus points (debug). Returns the unspent points. */
  addBonus(n = 1) {
    const c = G.character;
    if (!c) return 0;
    c.talentBonus = Math.max(0, (c.talentBonus | 0) + Math.round(n));
    G.events.emit('talents:changed', { reason: 'bonus', cls: this.cls, points: this.points() });
    this._scheduleSave();
    return this.points();
  }

  /** Learn every rank of every node of the class (grants the bonus points it needs). Returns ranks learned. */
  learnAll() {
    const tree = this.tree();
    const need = tree.nodes.reduce((s, n) => s + n.maxRank - this.rank(n.id), 0);
    if (need > this.points()) this.addBonus(need - this.points());
    let learned = 0;
    for (let guard = 0; guard < 400; guard++) {
      const n = [...tree.nodes].sort((x, y) => x.row - y.row).find((x) => this.canLearn(x.id).ok);
      if (!n) break;
      this.alloc[n.id] = this.rank(n.id) + 1;
      learned++;
    }
    if (learned) { G.audio?.play('ui_talent'); this._changed('learnAll', null); }
    return learned;
  }

  /** Short state summary for tests / F2. */
  info() {
    const tree = this.tree();
    const fx = this.effects();
    return {
      cls: this.cls, level: this.level, total: this.total(), spent: this.spent(), points: this.points(), bonus: G.character?.talentBonus | 0,
      branches: Object.fromEntries(tree.branches.map((b) => [b.id, this.branchPoints(b.id)])),
      talents: { ...this.alloc }, stats: fx.stats, mods: fx.mods, rowReq: ROW_REQ.slice(),
      playerMods: [...(G.player?.mods || [])], counters: { ...this.counters },
    };
  }
}

/** Wire talents into the game (one call from main.js after installSkills). */
export function installTalents(loop = G.loop) {
  const sys = new TalentSystem();
  sys.init();
  const panel = new TalentPanel();
  panel.init();
  G.ui.talents = panel;
  loop.add('talents', ORDER.ui - 1, (rdt) => panel.update(rdt), { real: true });
  installDebug(sys);
  installDev(sys, panel);
  return sys;
}

function installDebug(T) {
  Object.assign(G.debug, {
    /** Grant n talent points (debug bonus, saved on the character). Returns the unspent points. */
    talentPoints(n = 1) { return T.addBonus(n); },
    /** Learn one rank of a node (normal rules). */
    learnTalent(id) { return T.learn(id); },
    /** Learn every node of the class to its max rank (grants the points it needs). */
    learnAll() { return T.learnAll(); },
    /** Unlearn everything (free). Returns the refunded points. */
    respec() { return T.respec(); },
    talents() { return T.info(); },
    openTalents() { return G.ui.open('talents'); },
  });
}

function installDev(T, panel) {
  G.events.on('game:ready', () => {
    const dev = G.dev;
    if (!dev || !dev.addSection) return;
    const sec = dev.addSection('Talents');
    // the dev panel info box is ~40 monospace columns wide: wrap the lists
    const wrap = (items, w = 40) => {
      const lines = [];
      let cur = '';
      for (const it of items) {
        if (cur && (cur.length + it.length + 2) > w) { lines.push(cur + ','); cur = it; } else cur = cur ? `${cur}, ${it}` : it;
      }
      if (cur) lines.push(cur);
      return lines.join('\n') || '—';
    };
    dev.addInfo(sec, () => {
      if (!G.character) return '—';
      const i = T.info();
      const tree = T.tree();
      const br = tree.branches.map((b) => `${b.name} ${i.branches[b.id]}`).join(' · ');
      const nodes = wrap(Object.entries(i.talents).map(([id, r]) => `${T.node(id)?.name || id} ${r}`));
      const stats = wrap(Object.entries(i.stats).map(([k, v]) => `${k} ${v}`));
      return `${i.cls} L${i.level} · ${i.points} unspent / ${i.total}${i.bonus ? ` (+${i.bonus} bonus)` : ''}\n${br}\n${nodes}\n${stats}\nmods ${wrap(i.mods, 34)}`;
    });
    dev.addButton(sec, 'Talents panel (N)', () => G.ui.toggle('talents'));
    dev.addButton(sec, '+1 talent point', () => T.addBonus(1));
    dev.addButton(sec, '+5 talent points', () => T.addBonus(5));
    dev.addButton(sec, 'Learn all', () => { const n = T.learnAll(); G.ui.toast(`Learned ${n} talent ranks`); });
    dev.addButton(sec, 'Respec (free)', () => { const n = T.respec(); G.ui.toast(`Refunded ${n} talent points`); });
    dev.addSelect(sec, 'Learn node', [{ value: '', label: '— node —' }, ...T.tree('ironclad').nodes.concat(T.tree('hexweaver').nodes, T.tree('gravecaller').nodes)
      .map((n) => ({ value: n.id, label: `${n.cls.slice(0, 4)} · ${n.name}${n.mod ? ' ★' : ''}` }))], (v) => {
      if (!v) return;
      if (!T.learn(v)) G.ui.toast(`Cannot learn: ${T.lastRefusal || '—'}`);
    });
  });
}
