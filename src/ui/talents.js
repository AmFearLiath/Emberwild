// Talent panel (Brief #43, #44; DESIGN §4 "Talents", §13 key N; contract pass3 "G.talents").
// Three branches per class, each a 3 × 4 grid: stat talents are round medallions, behaviour talents (they change how a
// skill works) are hexagonal plates showing the skill's emblem with a sigil. Lines connect prerequisites, an iron spine
// on the left of each branch shows the points spent against the row gates (2 / 5 / 8). Hover = tooltip with the current
// and next rank, gates and prerequisites; click = learn one rank (sound `ui_talent`, ignite flash); Respec (with confirm)
// refunds everything. Non-modal and non-pausing like the skills panel; N / Esc / × close it. The unspent-points badge on
// the HUD bar (src/ui/talents/badge.js) opens it too.
import { G } from '../core/G.js';
import { el, loadCSS, clear } from './dom.js';
import { ROW_REQ } from '../data/talents.js';
import { SKILL_BY_ID } from '../data/classes.js';
import { emblemURL, crestURL, elementGlow } from './talents/emblems.js';
import { TalentBadge } from './talents/badge.js';

const COL_X = [74, 168, 262];   // node centres inside a branch grid (px)
const ROW_Y = [54, 152, 250, 348];
const GRID_W = 316, GRID_H = 400;
const R_STAT = 30, R_BEH = 35;
const W = 1024;

const hexPts = (r, cx, cy) => Array.from({ length: 6 }, (_, i) => { const a = (-90 + 60 * i) * Math.PI / 180; return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`; }).join(' ');
const rgbOf = (hex) => { const n = parseInt(String(hex).replace('#', ''), 16); return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`; };
const svgEl = (tag, attrs = {}) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

export class TalentPanel {
  init() {
    loadCSS('talents-panel', './src/ui/styles/talents.css');
    this.cls = null;
    this.nodeEls = new Map();    // nodeId → {el, pips[], node}
    this.lineEls = [];           // [{el, from, to}]
    this.branchEls = new Map();  // branchId → {pts, spine, gates[]}
    this.hoverId = null;
    this.pointsEl = el('div', { class: 'tp-points' }, el('div', { class: 'num', text: '0' }), el('div', { class: 'lbl', html: G.t?.('talents.unspent') || 'Unspent points<small>1 per level from level 2</small>' }));
    this.summaryEl = el('div', { class: 'tp-summary' });
    this.respecBtn = el('button', { class: 'btn small tp-respec', text: G.t?.('talents.respec') || 'Respec', title: G.t?.('talents.respec_tip') || 'Unlearn every talent and get the points back', onclick: () => this.askRespec() });
    this.branchesEl = el('div', { class: 'tp-branches' });
    this.confirmEl = el('div', { class: 'tp-confirm hidden' });
    this.titleCls = el('span', { class: 'tp-cls' });
    this.titleText = el('span', {}, G.t?.('talents.title') || 'Talents');
    this.footEl = el('div', { class: 'tp-foot', html: G.t?.('talents.foot') || 'Click a talent to learn it. Hexagons are <b>behaviour talents</b> — they change how a skill works. A row opens once enough points are spent in its branch. <kbd>N</kbd> toggles this page.' });
    this.el = el('div', { id: 'talents-panel', class: 'panel interactive' },
      el('div', { class: 'panel-title' }, this.titleText, ' ', this.titleCls),
      el('button', { class: 'panel-close', text: '×', title: 'Close (N / Esc)', onclick: () => G.ui.close('talents') }),
      el('div', { class: 'tp-head' }, this.pointsEl, this.summaryEl, this.respecBtn),
      this.branchesEl,
      this.footEl,
      this.confirmEl);
    this.tip = el('div', { id: 'talent-tip', class: 'hidden' });
    G.ui.register('talents', {
      el: this.el, modal: false, pauses: false,
      onOpen: () => this.onOpen(),
      onClose: () => { this.hideTip(); this.confirmEl.classList.add('hidden'); G.audio?.play('ui_close'); },
    });
    document.getElementById('ui').appendChild(this.tip);
    this.badge = new TalentBadge();
    this.badge.init();
    G.events.on('talents:changed', (e) => { if (G.ui.isOpen('talents')) this.refresh(e); this.badge.refresh(); });
    G.events.on('player:levelup', () => { this.badge.refresh(true); if (G.ui.isOpen('talents')) this.refresh(); this._levelToast(); });
    G.events.on('stats:changed', () => { if (G.ui.isOpen('talents') && this.hoverId) this.showTip(this.hoverId); });
    G.events.on('locale:changed', () => { this.refreshLabels(); if (G.ui.isOpen('talents')) { this.cls = null; this.build(); this.refresh(); } });
    G.events.on('state:changed', ({ to }) => { if (to === 'menu' && G.ui.isOpen('talents')) G.ui.close('talents'); this.badge.refresh(); });
    G.events.on('player:death', () => G.ui.close('talents'));
    window.addEventListener('resize', () => this.fit());
  }

  refreshLabels() {
    if (this.titleText) this.titleText.textContent = G.t?.('talents.title') || 'Talents';
    if (this.pointsEl) {
      const lbl = this.pointsEl.querySelector('.lbl');
      if (lbl) lbl.innerHTML = G.t?.('talents.unspent') || 'Unspent points<small>1 per level from level 2</small>';
    }
    if (this.respecBtn) {
      this.respecBtn.textContent = G.t?.('talents.respec') || 'Respec';
      this.respecBtn.title = G.t?.('talents.respec_tip') || 'Unlearn every talent and get the points back';
    }
    if (this.footEl) {
      this.footEl.innerHTML = G.t?.('talents.foot') || 'Click a talent to learn it. Hexagons are <b>behaviour talents</b> — they change how a skill works. A row opens once enough points are spent in its branch. <kbd>N</kbd> toggles this page.';
    }
  }

  onOpen() {
    // the talents page replaces the other centre / bag pages (classic ARPG layout: one big page at a time)
    for (const id of ['skills', 'inventory', 'character', 'stash']) if (G.ui.isOpen(id)) G.ui.close(id);
    G.audio?.play('ui_open');
    this.refreshLabels();
    this.build();
    this.refresh();
    this.fit();
  }

  fit() {
    const h = this.el.offsetHeight || 640;
    // grows with the HUD scale on big screens (capped), shrinks to fit small ones
    const grow = Math.max(1, Math.min(1.25, G.ui?.hud?.scale || 1));
    const s = Math.min(grow, (window.innerWidth - 24) / W, (window.innerHeight - 24) / h);
    this.el.style.setProperty('--tp-s', s.toFixed(4));
  }

  // ------------------------------------------------------------------------------------------------ build
  build() {
    const T = G.talents;
    if (!T || !G.character) return;
    const cls = T.cls;
    if (this.cls === cls) return;
    this.cls = cls;
    const tree = T.tree(cls);
    clear(this.branchesEl);
    this.nodeEls.clear(); this.lineEls.length = 0; this.branchEls.clear();
    const clsName = G.t?.(`create.classes.${cls}.name`) || ({ ironclad: 'Glutwächter', hexweaver: 'Fadenweber', gravecaller: 'Echorufer' }[cls] || cls);
    this.titleCls.textContent = `— ${clsName}`;
    const ptsWord = G.t?.('talents.points') || 'POINTS';
    for (const b of tree.branches) {
      const bc = rgbOf(b.color);
      const bName = G.t?.(`talents.branches.${b.id}.name`) || b.name;
      const bBlurb = G.t?.(`talents.branches.${b.id}.blurb`) || b.blurb;
      const ptsEl = el('div', { class: 'pts', html: `0<small>${ptsWord}</small>` });
      const head = el('div', { class: 'tp-bhead' },
        el('img', { src: crestURL(b, 84), draggable: false }),
        el('div', {}, el('div', { class: 'nm', text: bName }), el('div', { class: 'bl', text: bBlurb })), ptsEl);
      const grid = el('div', { class: 'tp-grid' });
      const svg = svgEl('svg', { class: 'lines', viewBox: `0 0 ${GRID_W} ${GRID_H}` });
      grid.appendChild(svg);
      // row separators + gate badges + spine
      const spineFill = el('i');
      grid.appendChild(el('div', { class: 'tp-spine' }, spineFill));
      const gates = [];
      for (let r = 1; r < ROW_REQ.length; r++) {
        const y = (ROW_Y[r - 1] + ROW_Y[r]) / 2;
        grid.appendChild(el('div', { class: 'tp-rowline', style: { top: `${y}px` } }));
        const gateTitle = G.t?.('talents.gate_title', { need: ROW_REQ[r], branch: b.name }) || `Spend ${ROW_REQ[r]} points in ${b.name} to open this row`;
        const g = el('div', { class: 'tp-gate', text: String(ROW_REQ[r]), title: gateTitle, style: { top: `${ROW_Y[r]}px` } });
        grid.appendChild(g);
        gates.push({ el: g, need: ROW_REQ[r] });
      }
      const nodes = tree.nodes.filter((n) => n.branch === b.id);
      // lines first (under the nodes)
      for (const n of nodes) {
        for (const rq of n.requires) {
          const m = nodes.find((x) => x.id === rq);
          if (!m) continue;
          const x1 = COL_X[m.col], y1 = ROW_Y[m.row], x2 = COL_X[n.col], y2 = ROW_Y[n.row];
          const d = Math.hypot(x2 - x1, y2 - y1) || 1;
          const r1 = (m.mod ? R_BEH : R_STAT) + 4, r2 = (n.mod ? R_BEH : R_STAT) + 4;
          const a = { x: x1 + (x2 - x1) * r1 / d, y: y1 + (y2 - y1) * r1 / d }, z = { x: x2 - (x2 - x1) * r2 / d, y: y2 - (y2 - y1) * r2 / d };
          svg.appendChild(svgEl('line', { class: 'ln-base', x1: a.x, y1: a.y, x2: z.x, y2: z.y }));
          const ln = svgEl('line', { class: 'ln', x1: a.x, y1: a.y, x2: z.x, y2: z.y });
          svg.appendChild(ln);
          this.lineEls.push({ el: ln, from: m.id, to: n.id });
        }
      }
      for (const n of nodes) {
        const beh = !!n.mod;
        const r = beh ? R_BEH : R_STAT;
        const size = r * 2;
        const fr = svgEl('svg', { class: 'fr', viewBox: `0 0 ${size + 10} ${size + 10}` });
        const c = (size + 10) / 2;
        if (beh) { fr.appendChild(svgEl('polygon', { class: 'o', points: hexPts(r + 0.5, c, c) })); fr.appendChild(svgEl('polygon', { class: 'f', points: hexPts(r + 0.5, c, c) })); }
        else { fr.appendChild(svgEl('circle', { class: 'o', cx: c, cy: c, r: r + 0.5 })); fr.appendChild(svgEl('circle', { class: 'f', cx: c, cy: c, r: r + 0.5 })); }
        const pips = el('div', { class: 'tp-pips' });
        for (let i = 0; i < n.maxRank; i++) pips.appendChild(el('i'));
        const img = el('img', { src: emblemURL(n, 128), draggable: false });
        const ne = el('div', {
          class: `tp-node ${beh ? 'beh' : 'stat'}`, dataset: { node: n.id },
          style: { left: `${COL_X[n.col]}px`, top: `${ROW_Y[n.row]}px`, width: `${size}px`, height: `${size}px` },
          onpointerenter: () => this.showTip(n.id),
          onpointerleave: () => { if (this.hoverId === n.id) this.hideTip(); },
          onclick: () => this.clickNode(n.id),
        }, img, fr, pips);
        ne.dataset.sound = 'none';
        grid.appendChild(ne);
        this.nodeEls.set(n.id, { el: ne, pips: [...pips.children], node: n });
      }
      const be = el('div', { class: 'tp-branch', dataset: { branch: b.id }, style: { '--bc': bc } }, head, grid);
      be.style.setProperty('--bc', bc);
      this.branchesEl.appendChild(be);
      this.branchEls.set(b.id, { pts: ptsEl, spine: spineFill, gates, el: be });
    }
  }

  // ------------------------------------------------------------------------------------------------ state
  refresh() {
    const T = G.talents;
    if (!T || !G.character) return;
    if (this.cls !== T.cls) this.build();
    const pts = T.points();
    this.pointsEl.classList.toggle('has', pts > 0);
    this.pointsEl.querySelector('.num').textContent = String(pts);
    const fx = T.effects();
    const modNames = fx.mods.map((m) => {
      const node = T.nodeForMod(m);
      return node ? (G.t?.(`talents.nodes.${node.id}.name`) || node.name) : m;
    });
    const msg = this._msg && performance.now() < this._msg.until ? this._msg.text : null;
    const behHead = G.t?.('talents.behaviour_header') || 'Behaviour:';
    const noBeh = G.t?.('talents.no_behaviour') || 'No behaviour talents yet.';
    const line2 = msg ? `<span class="tp-msg">${msg.replace(/</g, '&lt;')}</span>`
      : modNames.length ? `${behHead} <span class="mods">${modNames.join(' · ')}</span>` : noBeh;
    const spentText = G.t?.('talents.spent_summary', { spent: T.spent(), total: T.total(), level: T.level })
      || `Spent <b>${T.spent()}</b> of <b>${T.total()}</b> points earned (level ${T.level}).`;
    this.summaryEl.innerHTML = `${spentText}<br>${line2}`;
    if (msg) { clearTimeout(this._msgT); this._msgT = setTimeout(() => { if (G.ui.isOpen('talents')) this.refresh(); }, 4100); }
    this.respecBtn.disabled = T.spent() === 0;
    const ptsWord = G.t?.('talents.points') || 'POINTS';
    for (const [bid, b] of this.branchEls) {
      const bp = T.branchPoints(bid);
      b.pts.innerHTML = `${bp}<small>${ptsWord}</small>`;
      // spine: piecewise between the row gates (0 → row 0 … 8 → row 3)
      let h = 0;
      const span = ROW_Y[3] - ROW_Y[0];
      for (let r = 1; r < ROW_REQ.length; r++) {
        const a = ROW_REQ[r - 1], z = ROW_REQ[r];
        if (bp >= z) h = ROW_Y[r] - ROW_Y[0];
        else { h += (Math.max(0, bp - a) / (z - a)) * (ROW_Y[r] - ROW_Y[r - 1]); break; }
      }
      b.spine.style.height = `${Math.min(span, h)}px`;
      for (const g of b.gates) g.el.classList.toggle('ok', bp >= g.need);
    }
    for (const [id, ne] of this.nodeEls) {
      const st = T.state(id);
      const r = T.rank(id);
      const can = T.canLearn(id).ok;
      const e = ne.el;
      e.classList.toggle('locked', st === 'locked');
      e.classList.toggle('open', st === 'available');
      e.classList.toggle('can', can && st === 'available');
      e.classList.toggle('learned', st === 'learned');
      e.classList.toggle('maxed', st === 'maxed');
      if (can && st === 'learned') e.classList.add('can');
      e.dataset.state = st;
      ne.pips.forEach((p, i) => p.classList.toggle('on', i < r));
    }
    for (const l of this.lineEls) {
      const a = T.rank(l.from) > 0, b = T.rank(l.to) > 0;
      l.el.classList.toggle('lit', a && !b);
      l.el.classList.toggle('full', a && b);
    }
    if (this.hoverId) this.showTip(this.hoverId);
  }

  clickNode(id) {
    const T = G.talents;
    if (!T) return;
    const ok = T.learn(id);
    if (ok) {
      const ne = this.nodeEls.get(id);
      if (ne) {
        const burst = el('div', { class: 'burst' });
        ne.el.appendChild(burst);
        setTimeout(() => burst.remove(), 650);
        ne.el.classList.remove('ignite'); void ne.el.offsetWidth; ne.el.classList.add('ignite');
      }
      const n = T.node(id);
      if (n && n.mod && T.rank(id) === 1) { this.message(`${n.name} learned — ${n.desc}`); this._heroFx(n); }
      else if (n) this.message(`${n.name} ${T.rank(id)} / ${n.maxRank} — ${T.effectText(id, T.rank(id))}`);
    } else if (T.lastRefusal) {
      this.showTip(id);
    }
  }

  /** A behaviour talent takes hold: a ring of the branch's colour and embers rise around the hero (panel is see-through at the edges). */
  _heroFx(n) {
    const p = G.player, fx = G.fx;
    if (!p || !fx || G.state !== 'playing') return;
    try {
      const col = parseInt(String(elementGlow(n.element)).replace('#', ''), 16);
      fx.ring?.(p.pos.x, p.pos.z, col, 2.4, 0.7, { startRadius: 0.4, thickness: 0.16, intensity: 0.8 });
      fx.burst?.('ember', p.pos.x, 1.0, p.pos.z, { count: 10, light: false });
      p.model?.flash?.(col, 0.25);
    } catch (e) { /* cosmetic only */ }
  }

  /** Short feedback line in the header (toasts sit behind this wide page). */
  message(text) {
    this._msg = { text, until: performance.now() + 4000 };
    this.refresh();
  }

  // ------------------------------------------------------------------------------------------------ tooltip
  showTip(id) {
    const T = G.talents;
    const ne = this.nodeEls.get(id);
    if (!T || !ne) return;
    this.hoverId = id;
    const n = ne.node;
    const r = T.rank(id);
    const gate = T.gate(id);
    const tip = this.tip;
    clear(tip);
    const skill = n.skill ? SKILL_BY_ID[n.skill] : null;
    const behText = G.t?.('talents.behaviour_talent') || 'Behaviour talent';
    const chgText = G.t?.('talents.changes_skill', { skill: skill ? skill.name : 'a skill' }) || `changes ${skill ? skill.name : 'a skill'}`;
    const pasText = G.t?.('talents.passive_talent') || 'Passive talent';
    const rkText = G.t?.('talents.rank_info', { rank: r, max: n.maxRank }) || `rank ${r} / ${n.maxRank}`;
    const type = n.mod
      ? el('div', { class: 'ty' }, el('span', { class: 'beh', text: behText }), ` · ${chgText}`)
      : el('div', { class: 'ty', text: `${pasText} · ${rkText}` });
    const nodeName = G.t?.(`talents.nodes.${n.id}.name`) || n.name;
    const nodeDesc = G.t?.(`talents.nodes.${n.id}.desc`) || n.desc;
    tip.appendChild(el('div', { class: 'hd' }, el('img', { src: emblemURL(n, 128), class: n.mod ? '' : 'stat' }), el('div', {}, el('div', { class: 'nm', text: nodeName }), type)));
    if (n.mod) {
      tip.appendChild(el('div', { class: 'sec' }, el('div', { class: r > 0 ? 'cur' : 'nxt', text: nodeDesc })));
      const lv = G.player?.level || 1;
      const sName = skill?.name || 'Skill';
      if (skill && skill.unlock > lv) {
        const unlText = G.t?.('talents.unlocks_at_level', { skill: sName, unlock: skill.unlock }) || `${sName} unlocks at level ${skill.unlock}.`;
        tip.appendChild(el('div', { class: 'rq no', text: unlText }));
      } else if (r > 0) {
        tip.appendChild(el('div', { class: 'rq ok', text: G.t?.('talents.active') || 'Active.' }));
      }
    } else {
      const sec = el('div', { class: 'sec' });
      const curLabel = G.t?.('talents.current') || 'Current  ';
      const nextLabel = r > 0 ? (G.t?.('talents.next_rank') || 'Next rank  ') : (G.t?.('talents.rank_1') || 'Rank 1  ');
      if (r > 0) sec.appendChild(el('div', {}, el('span', { class: 'lab', text: curLabel }), el('span', { class: 'cur', text: T.effectText(id, r) })));
      if (r < n.maxRank) sec.appendChild(el('div', {}, el('span', { class: 'lab', text: nextLabel }), el('span', { class: 'nxt', text: T.effectText(id, r + 1) })));
      tip.appendChild(sec);
      tip.appendChild(el('div', { class: 'fl', text: nodeDesc }));
    }
    // gates + prerequisites
    if (gate && (gate.rowNeed > 0 || gate.requires.length) && r === 0) {
      const sec = el('div', { class: 'sec' });
      const bName = G.t?.(`talents.branches.${n.branch}.name`) || gate.branchName;
      if (gate.rowNeed > 0) {
        const reqPtsText = G.t?.('talents.requires_points', { rowNeed: gate.rowNeed, branchName: bName, have: Math.min(gate.rowHave, gate.rowNeed), need: gate.rowNeed })
          || `Requires ${gate.rowNeed} points in ${bName} (${Math.min(gate.rowHave, gate.rowNeed)} / ${gate.rowNeed})`;
        sec.appendChild(el('div', { class: `rq ${gate.rowOk ? 'ok' : 'no'}`, text: reqPtsText }));
      }
      for (const q of gate.requires) {
        const reqNodeName = G.t?.(`talents.nodes.${q.id}.name`) || q.name;
        const reqNodeText = G.t?.('talents.requires_node', { name: reqNodeName }) || `Requires ${reqNodeName}`;
        sec.appendChild(el('div', { class: `rq ${q.ok ? 'ok' : 'no'}`, text: reqNodeText }));
      }
      tip.appendChild(sec);
    }
    const chk = T.canLearn(id);
    const act = r >= n.maxRank ? (G.t?.('talents.mastered') || 'Mastered')
      : chk.ok ? (G.t?.('talents.click_to_learn') || 'Click to learn')
      : gate && !gate.ok ? (G.t?.('talents.locked') || 'Locked')
      : T.points() <= 0 ? (G.t?.('talents.no_unspent') || 'No unspent talent points')
      : chk.reason || (G.t?.('talents.locked') || 'Locked');
    tip.appendChild(el('div', { class: `act${chk.ok ? '' : ' no'}`, text: act }));
    tip.classList.remove('hidden');
    // place right of the node (left when there is no room), clamped to the viewport
    const rc = ne.el.getBoundingClientRect();
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = rc.right + 14, y = rc.top + rc.height / 2 - th / 2;
    if (x + tw > window.innerWidth - 8) x = rc.left - 14 - tw;
    y = Math.max(8, Math.min(window.innerHeight - th - 8, y));
    tip.style.left = `${Math.round(x)}px`;
    tip.style.top = `${Math.round(y)}px`;
  }

  hideTip() { this.hoverId = null; this.tip.classList.add('hidden'); }

  // ------------------------------------------------------------------------------------------------ respec
  askRespec() {
    const T = G.talents;
    if (!T || T.spent() === 0) return;
    clear(this.confirmEl);
    const n = T.spent();
    const title = G.t?.('talents.respec_confirm_title') || 'Unlearn all talents?';
    const msg = G.t?.('talents.respec_confirm_msg', { n }) || `Every talent of this ${this.titleCls.textContent.replace('— ', '')} is forgotten and all ${n} point${n === 1 ? '' : 's'} return to you. ${respecCostText()}`;
    const btnYes = G.t?.('talents.respec_btn_confirm') || 'Respec';
    const btnNo = G.t?.('talents.respec_btn_cancel') || 'Cancel';
    this.confirmEl.appendChild(el('div', { class: 'box' },
      el('div', { class: 't', text: title }),
      el('div', { class: 's', text: `${msg} ${respecCostText()}` }),
      el('div', { class: 'btns' },
        el('button', { class: 'btn primary tp-yes', text: btnYes, onclick: () => this.doRespec() }),
        el('button', { class: 'btn tp-no', text: btnNo, onclick: () => this.confirmEl.classList.add('hidden') }))));
    this.confirmEl.classList.remove('hidden');
    this.hideTip();
  }

  doRespec() {
    // pass 5 economy: same price as Sister Oda's service (first respec free, then gold); without G.economy it stays free
    let n;
    if (G.economy && typeof G.economy.respec === 'function') {
      const r = G.economy.respec();
      if (!r.ok) { this.confirmEl.classList.add('hidden'); if (r.reason) this.message(r.reason); return; }
      n = r.n;
    } else n = G.talents.respec();
    this.confirmEl.classList.add('hidden');
    this.message(`Talents forgotten — ${n} point${n === 1 ? '' : 's'} returned.`);
  }

  _levelToast() {
    const T = G.talents;
    if (!T || G.state !== 'playing') return;
    const p = T.points();
    if (p > 0) setTimeout(() => G.ui.toast(`${p} unspent talent point${p === 1 ? '' : 's'} — press ${this._key()} to spend`, 3.5), 900);
  }

  _key() {
    const kb = G.settings?.data?.keybinds?.talents;
    return (kb && kb[0] ? kb[0].replace(/^Key/, '').replace(/^Digit/, '') : 'N');
  }

  // ------------------------------------------------------------------------------------------------ frame
  update() {
    const inp = G.input;
    if (inp && inp.pressed('talents')) {
      const open = G.ui.isOpen('talents');
      if (open) { inp.consume('talents'); G.ui.close('talents'); }
      else if (G.state === 'playing' && !G.ui.anyModalOpen() && G.character) { inp.consume('talents'); G.ui.open('talents'); }
    }
    if (G.ui.isOpen('talents') && G.state === 'menu') G.ui.close('talents');
    this.badge.update();
  }
}

/** Respec price line for the confirm box (pass 5: G.economy decides — first respec free, then gold like the healer). */
function respecCostText() {
  const E = G.economy;
  if (!E || typeof E.respecCost !== 'function') return 'Respeccing is free.';
  const c = E.respecCost();
  return c > 0 ? `It costs ${c.toLocaleString('en-US')} gold (Maren Lichtweg asks the same).` : 'Your first respec is free; later ones cost gold.';
}
