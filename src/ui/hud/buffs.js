// Buff / debuff row above the skill bar: timed buffs from G.stats.buffs ([{id, name, icon, dur, t}]) and the
// player's active statuses (player.status StatusSet: burn, chill, freeze, shock, weaken, stun, slow, fear…).
// DOM icons; text and the remaining-time veil are only touched when their quantised value changes.
import { G } from '../../core/G.js';
import { iconURL, resolveIcon } from '../icons.js';
import { el } from '../dom.js';
import { BUFFS } from './layout.js';

const STATUS_KEYS = ['freeze', 'stun', 'fear', 'burn', 'chill', 'shock', 'weaken', 'slow', 'poison', 'bleed'];
const STATUS_NAMES = {
  burn: 'Burning', chill: 'Chilled', freeze: 'Frozen', shock: 'Shocked', weaken: 'Weakened', stun: 'Stunned',
  slow: 'Slowed', fear: 'Terrified', poison: 'Poisoned', bleed: 'Bleeding',
};
const STATUS_TEXT = {
  burn: 'Taking fire damage over time.', chill: 'Moving and attacking more slowly.', freeze: 'Frozen solid.',
  shock: 'Taking 25% more damage.', weaken: 'Dealing less damage and taking more.', stun: 'Cannot act.',
  slow: 'Moving more slowly.', fear: 'Fleeing in terror.', poison: 'Taking poison damage over time.', bleed: 'Bleeding.',
};

function statusEntry(st, k) {
  let on = false;
  try { on = typeof st.has === 'function' ? !!st.has(k) : !!st[k]; } catch (e) { on = false; }
  if (!on) return null;
  let e = null;
  try { e = (typeof st.get === 'function' && st.get(k)) || st.map?.[k] || st.active?.[k] || st.list?.find?.((x) => x.key === k) || st[k] || null; } catch (err) { e = null; }
  const t = +(e && (e.t ?? e.remaining ?? e.time ?? e.dur)) || 0;
  const dur = +(e && (e.dur ?? e.duration ?? e.max)) || t;
  return { id: 'status_' + k, icon: k, name: STATUS_NAMES[k] || k, t, dur, debuff: true, text: STATUS_TEXT[k] };
}

export class BuffBar {
  constructor() { this.items = new Map(); this.list = []; }

  mount(barEl, rootEl) {
    this.row = el('div', { class: 'hud-buffs' });
    barEl.appendChild(this.row);
    this.tip = el('div', { class: 'hud-tip small hidden' });
    rootEl.appendChild(this.tip);
  }

  collect() {
    const out = this.list; out.length = 0;
    const buffs = G.stats?.buffs;
    if (Array.isArray(buffs)) {
      for (const b of buffs) {
        if (!b || b.hidden) continue;
        out.push({ id: 'buff_' + b.id, icon: resolveIcon(b.icon) || resolveIcon(b.id) || (b.debuff ? 'debuff' : 'buff'), name: b.name || b.id, t: +b.t || 0, dur: +b.dur || 0, debuff: !!b.debuff, stacks: b.stacks, text: b.desc || b.text || '' });
      }
    }
    const st = G.player?.status;
    if (st) for (const k of STATUS_KEYS) { const e = statusEntry(st, k); if (e) out.push(e); }
    if (G.player?.god && G.state !== 'menu') out.push({ id: 'god', icon: 'warding', name: 'God Mode', t: 0, dur: 0, debuff: false, text: 'Developer: no damage taken.' });
    return out;
  }

  update() {
    const list = this.collect();
    const seen = new Set();
    let bi = 0, di = 0;
    for (const b of list) {
      seen.add(b.id);
      let it = this.items.get(b.id);
      if (!it) {
        const img = el('img', { src: iconURL(b.icon, 64), draggable: false });
        const veil = el('div', { class: 'veil' });
        const time = el('div', { class: 'time' });
        const stack = el('div', { class: 'stack' });
        const node = el('div', { class: `hud-buff interactive${b.debuff ? ' debuff' : ''}` }, img, veil, time, stack);
        node.addEventListener('pointerenter', () => { this.tipFor = b.id; this._tipNode = node; this._tipSig = ''; this._placedFor = null; this.tip.classList.remove('hidden'); this._tip(); });
        node.addEventListener('pointerleave', () => { if (this.tipFor === b.id) { this.tipFor = null; this.tip.classList.add('hidden'); } });
        it = { node, veil, time, stack, lastT: '', lastV: -1, lastX: -1, lastS: '' };
        this.items.set(b.id, it);
        this.row.appendChild(node);
        node.classList.add('pop');
      }
      it.data = b;
      // position: buffs grow from the left, debuffs from the right
      const x = b.debuff ? BUFFS.right - BUFFS.size - di++ * (BUFFS.size + BUFFS.gap) : BUFFS.x + bi++ * (BUFFS.size + BUFFS.gap);
      if (x !== it.lastX) { it.node.style.left = `${x}px`; it.lastX = x; }
      const tt = b.t > 0 ? (b.t >= 60 ? `${Math.ceil(b.t / 60)}m` : b.t >= 10 ? `${Math.ceil(b.t)}` : b.t.toFixed(1)) : '';
      if (tt !== it.lastT) { it.time.textContent = tt; it.lastT = tt; }
      const v = b.dur > 0 ? Math.round((1 - Math.max(0, Math.min(1, b.t / b.dur))) * 40) / 40 : 0;
      if (v !== it.lastV) { it.veil.style.background = v > 0 ? `conic-gradient(rgba(0,0,0,0.62) ${v * 360}deg, transparent 0)` : 'none'; it.lastV = v; }
      const st = b.stacks > 1 ? String(b.stacks) : '';
      if (st !== it.lastS) { it.stack.textContent = st; it.lastS = st; }
      const warn = b.t > 0 && b.t < 3 && !b.debuff;
      if (warn !== it.warn) { it.node.classList.toggle('expiring', warn); it.warn = warn; }
    }
    for (const [id, it] of this.items) if (!seen.has(id)) { it.node.remove(); this.items.delete(id); if (this.tipFor === id) { this.tipFor = null; this.tip.classList.add('hidden'); } }
    if (this.tipFor) this._tip();
  }

  _tip() {
    const it = this.items.get(this.tipFor);
    if (!it) return;
    const b = it.data;
    const sig = `${b.name}|${Math.ceil(b.t)}`;
    if (sig !== this._tipSig) {
      this._tipSig = sig;
      this.tip.innerHTML = `<div class="tt-name" style="color:${b.debuff ? '#ff7a60' : '#ffd77a'}">${b.name}</div>`
        + (b.text ? `<div class="tt-desc">${b.text}</div>` : '')
        + (b.t > 0 ? `<div class="tt-line dim"><span>${Math.ceil(b.t)} s remaining</span></div>` : '');
    }
    if (this._placedFor === this.tipFor && this._placedSig === sig) return;
    this._placedFor = this.tipFor; this._placedSig = sig;
    const r = this._tipNode.getBoundingClientRect();
    const tw = this.tip.offsetWidth || 200, th = this.tip.offsetHeight || 60;
    this.tip.style.left = `${Math.max(8, Math.min(window.innerWidth - tw - 8, r.left + r.width / 2 - tw / 2))}px`;
    this.tip.style.top = `${Math.max(8, r.top - th - 10)}px`;
  }
}
