// Skill bar (Brief #41, #98): 6 slots (LMB, RMB, 1–4) + potion socket + segmented XP bar, all drawn on one canvas
// that is redrawn only when something visible changes (cooldowns animate it while they run). Hover zones are DOM
// elements (they also block world clicks) with tooltips: name, cost, cooldown, key, description.
import { G } from '../../core/G.js';
import { keyLabel } from '../../core/settings.js';
import { XP_TABLE, xpToNext, MAX_LEVEL } from '../../data/progression.js';
import { SKILL_BY_ID, SKILLS } from '../../data/classes.js';
import { getIcon, resolveIcon, iconURL, iconColor } from '../icons.js';
import { el } from '../dom.js';
import { SLOTS, POTION, MANA_POTION, XP, SLOT_ACTIONS, FONT_DISPLAY, FONT_BODY, LIQUID } from './layout.js';
import { SKILL_TEXT, RESOURCE_NAMES } from './skillText.js';

const TAU = Math.PI * 2;
const EMPTY = Object.freeze({ id: null, empty: true, cd: 0, cdMax: 0, cost: 0, affordable: true, active: false, locked: false });

// no toLocaleString: its first call per session builds ICU number data (a multi-ms hitch on the first tooltip)
function fmtNum(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function fmtCd(s) { return s >= 10 ? `${Math.ceil(s)}` : s >= 1 ? `${Math.ceil(s)}` : s.toFixed(1); }

/** Normalise one barInfo entry (other systems may omit fields). */
function norm(e) {
  if (!e || !e.id) return EMPTY;
  const cdMax = Math.max(0, +e.cdMax || 0);
  return {
    id: e.id,
    name: e.name || SKILL_BY_ID[e.id]?.name || e.id,
    icon: resolveIcon(e.icon) || resolveIcon(e.id) || 'empty',
    cd: Math.max(0, +e.cd || 0),
    cdMax,
    cost: +e.cost || 0,
    costKind: e.costKind || e.resource || null,
    perSec: !!(e.channel || e.perSecond || e.costPerSec),
    affordable: e.affordable !== false,
    active: !!e.active,
    locked: !!e.locked,
    unlock: e.unlock ?? e.unlockLevel ?? SKILL_BY_ID[e.id]?.unlock,
    desc: e.desc || e.description || null,
    rank: e.rank,
    empty: false,
  };
}

export class SkillBar {
  constructor(hud) {
    this.hud = hud;
    this.entries = SLOTS.map(() => EMPTY);
    this.flash = new Float32Array(6);   // ready flash timers
    this.prevCd = new Float32Array(6);
    this.potion = { count: 0, max: 0, cd: 0, cdMax: 0, flash: 0, prevCd: 0 };
    this.manaPotion = { count: 0, max: 0, cd: 0, cdMax: 0, flash: 0, prevCd: 0 };
    this.xp = { level: 1, into: 0, need: 1, frac: 0, flash: 0 };
    this.keys = SLOT_ACTIONS.map(() => '');
    this.potionKey = '';
    this.manaPotionKey = '';
    this.hover = -1;            // hovered slot index, 6 = potion, 7 = mana potion, 8 = xp
    this.sig = '';
    this.anim = false;
    this.t = 0;
    this.dimCache = new Map();
  }

  /** Build the hover zones + tooltip (inside the scaled bar element). */
  mount(barEl, rootEl) {
    this.zones = [];
    const zone = (x, y, w, h, i) => {
      const z = el('div', { class: 'hud-zone interactive', style: { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` } });
      z.addEventListener('pointerenter', () => { this.hover = i; this.showTip(i, z); this.sig = ''; });
      z.addEventListener('pointerleave', () => { if (this.hover === i) { this.hover = -1; this.hideTip(); this.sig = ''; } });
      z.addEventListener('click', () => {
        if (i < 6 && G.ui?.panels?.has('skills')) G.ui.open('skills', { slot: i });
        else if (i === 6 && typeof G.potions?.drink === 'function') G.potions.drink();
        else if (i === 7 && typeof G.potions?.drinkMana === 'function') G.potions.drinkMana();
      });
      barEl.appendChild(z);
      this.zones.push(z);
      return z;
    };
    SLOTS.forEach((s, i) => zone(s.x - 3, s.y - 3, s.w + 6, s.h + 6, i));
    this.rowEl = this.zones[0];
    zone(POTION.x - 3, POTION.y - 3, POTION.w + 6, POTION.h + 6, 6);
    zone(MANA_POTION.x - 3, MANA_POTION.y - 3, MANA_POTION.w + 6, MANA_POTION.h + 6, 7);
    zone(XP.x - 6, XP.y - 5, XP.w + 12, XP.h + 10, 8);
    this.tip = el('div', { class: 'hud-tip hidden' });
    rootEl.appendChild(this.tip);
    this.refreshKeys();
  }

  refreshKeys() {
    const kb = G.settings?.data?.keybinds || {};
    this.keys = SLOT_ACTIONS.map((a) => (kb[a] && kb[a][0]) || '');
    this.potionKey = (kb.potion && kb.potion[0]) || '';
    this.manaPotionKey = (kb.manaPotion && kb.manaPotion[0]) || '';
    this.sig = '';
  }

  // ------------------------------------------------------------------------------------------ state
  readSkills() {
    let info = null;
    try {
      if (this.hud.fakeBar) info = this.hud.fakeBar();
      else if (G.skills && typeof G.skills.barInfo === 'function') info = G.skills.barInfo();
    } catch (e) {
      if (!this._warned) { this._warned = true; console.warn('[hud] barInfo failed', e); }
    }
    for (let i = 0; i < 6; i++) this.entries[i] = norm(info && info[i]);
  }

  readPotion() {
    const P = G.potions;
    const p = this.potion;
    p.count = Math.max(0, Math.floor(P?.count ?? G.character?.potions ?? 0));
    p.max = P?.max ?? 0;
    p.cd = Math.max(0, +(P?.cd ?? P?.cooldown ?? 0) || 0);
    p.cdMax = Math.max(0, +(P?.cdMax ?? P?.cooldownMax ?? 0) || 0);

    const mp = this.manaPotion;
    mp.count = Math.max(0, Math.floor(P?.manaCount ?? G.character?.manaPotions ?? 0));
    mp.max = P?.max ?? 0;
    mp.cd = Math.max(0, +(P?.manaCd ?? 0) || 0);
    mp.cdMax = Math.max(0, +(P?.manaCdMax ?? 0) || 0);
  }

  readXp() {
    const x = this.xp;
    const level = Math.max(1, Math.min(MAX_LEVEL, G.player?.level || G.character?.level || 1));
    let total = G.progression?.totalXp ?? G.progression?.xp ?? G.character?.xp ?? 0;
    if (!Number.isFinite(total)) total = 0;
    const base = XP_TABLE[level] || 0;
    const need = xpToNext(level);
    let into = total - base;
    if (into < 0) into = total;            // a progression that stores xp within the level
    x.level = level; x.need = need; x.into = Math.max(0, Math.min(need, into));
    x.frac = level >= MAX_LEVEL ? 1 : need > 0 ? x.into / need : 0;
  }

  update(dt) {
    this.t += dt;
    this.readSkills();
    this.readPotion();
    this.readXp();
    let anim = false;
    for (let i = 0; i < 6; i++) {
      const e = this.entries[i];
      if (this.prevCd[i] > 0.05 && e.cd <= 0) this.flash[i] = 1;
      this.prevCd[i] = e.cd;
      if (this.flash[i] > 0) { this.flash[i] = Math.max(0, this.flash[i] - dt * 3.2); anim = true; }
      if (e.cd > 0 || e.active) anim = true;
    }
    const p = this.potion;
    if (p.prevCd > 0.05 && p.cd <= 0) p.flash = 1;
    p.prevCd = p.cd;
    if (p.flash > 0) { p.flash = Math.max(0, p.flash - dt * 3); anim = true; }
    if (p.cd > 0) anim = true;

    const mp = this.manaPotion;
    if (mp.prevCd > 0.05 && mp.cd <= 0) mp.flash = 1;
    mp.prevCd = mp.cd;
    if (mp.flash > 0) { mp.flash = Math.max(0, mp.flash - dt * 3); anim = true; }
    if (mp.cd > 0) anim = true;

    if (this.xp.flash > 0) { this.xp.flash = Math.max(0, this.xp.flash - dt * 1.5); anim = true; }
    // static signature: redraw only when something visible changed
    let sig = `${this.hover}|${p.count}|${mp.count}|${this.xp.level}|${Math.round(this.xp.frac * 2000)}|${this.keys.join(',')}|${this.potionKey}|${this.manaPotionKey}`;
    for (const e of this.entries) sig += `|${e.id}:${e.affordable ? 1 : 0}${e.locked ? 1 : 0}${e.active ? 1 : 0}`;
    const dirty = anim || this.anim || sig !== this.sig;
    this.sig = sig; this.anim = anim;
    if (this.tipFor >= 0) this.updateTip();
    return dirty;
  }

  onXpGain() { this.xp.flash = 1; }

  /**
   * Pre-render every slot state of the class's skills once on a scratch canvas (icon at the slot size, dimmed icon,
   * cooldown digits in both fonts, active glow, ready flash, locked + level label, potion + XP bar): their first draw
   * cost ~4 ms in the frame of the first cast / first Rage shortage (canvas font resolution, CSS filter, icon raster).
   */
  warm(px = this.hud.k || 1) {
    const ids = (SKILLS[G.character?.cls || G.player?.cls] || []).map((s) => s.id);
    if (!ids.length || this._warmKey === ids.join() + px) return;
    this._warmKey = ids.join() + px;
    const c = document.createElement('canvas'); c.width = c.height = 160;
    const ctx = c.getContext('2d');
    ctx.setTransform(px, 0, 0, px, 0, 0);
    const s0 = SLOTS[2], slot = { x: 0, y: 0, w: s0.w, h: s0.h };
    const keep = { hover: this.hover, f: this.flash[2], key: this.keys[2] };
    this.hover = 2; this.flash[2] = 0.5;
    for (const id of ids) {
      for (const st of [{ cd: 4.2, cdMax: 6 }, { cd: 0.6, cdMax: 6 }, { cd: 12, cdMax: 16 }, { affordable: false }, { active: true }, { locked: true }]) {
        this._slot(ctx, slot, norm({ id, icon: id, unlock: SKILL_BY_ID[id]?.unlock, ...st }), 2, px);
      }
    }
    for (const k of ['Mouse0', 'Mouse2', 'Digit1', 'KeyQ']) this._keyLabel(ctx, 0, 0, k, s0.w);
    this.hover = keep.hover; this.flash[2] = keep.f; this.keys[2] = keep.key;
    this.sig = '';
  }

  // ------------------------------------------------------------------------------------------ drawing
  _dim(id, px) {
    const key = id + '@' + px;
    let c = this.dimCache.get(key);
    if (!c) {
      const src = getIcon(id, px);
      c = document.createElement('canvas'); c.width = c.height = px;
      const g = c.getContext('2d');
      g.filter = 'grayscale(0.8) brightness(0.72)';
      g.drawImage(src, 0, 0);
      g.filter = 'none';
      this.dimCache.set(key, c);
    }
    return c;
  }

  /** Draw everything dynamic of the bar (design space; px = device px per design px). */
  draw(ctx, px) {
    for (let i = 0; i < 6; i++) this._slot(ctx, SLOTS[i], this.entries[i], i, px);
    this._potion(ctx, px);
    this._manaPotion(ctx, px);
    this._xp(ctx);
  }

  _slot(ctx, s, e, i, px) {
    const { x, y, w, h } = s;
    const ip = Math.round(w * px);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    if (e.empty) {
      ctx.globalAlpha = 0.9;
      ctx.drawImage(getIcon('empty', ip), x, y, w, h);
      ctx.globalAlpha = 1;
    } else if (e.locked) {
      ctx.drawImage(this._dim(e.icon, ip), x, y, w, h);
      ctx.drawImage(getIcon('locked', ip), x + w * 0.22, y + h * 0.1, w * 0.56, h * 0.56);
    } else {
      ctx.drawImage(e.affordable ? getIcon(e.icon, ip) : this._dim(e.icon, ip), x, y, w, h);
      if (!e.affordable) { ctx.fillStyle = 'rgba(150,16,10,0.3)'; ctx.fillRect(x, y, w, h); }
    }
    // cooldown sweep
    if (!e.empty && !e.locked && e.cd > 0 && e.cdMax > 0) {
      const f = Math.min(1, e.cd / e.cdMax);
      const cx = x + w / 2, cy = y + h / 2, r = w;
      const a0 = -Math.PI / 2 + TAU * (1 - f);
      ctx.fillStyle = 'rgba(0,0,0,0.66)';
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a0, -Math.PI / 2 + TAU); ctx.closePath(); ctx.fill();
      // bright sweep edge
      ctx.strokeStyle = 'rgba(255,214,150,0.9)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r); ctx.stroke();
      ctx.font = `700 ${e.cd < 1 ? 19 : 22}px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.92)'; ctx.lineJoin = 'round';
      const txt = fmtCd(e.cd);
      ctx.strokeText(txt, cx, cy + 1);
      ctx.fillStyle = '#fff3dc'; ctx.fillText(txt, cx, cy + 1);
    }
    // active / channel glow
    if (e.active) {
      const pulse = 0.55 + 0.45 * Math.sin(this.t * 9);
      const col = iconColor(e.icon);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x + w / 2, y + h / 2, w * 0.2, x + w / 2, y + h / 2, w * 0.75);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, col);
      ctx.globalAlpha = 0.35 + 0.35 * pulse; ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    // ready flash
    if (this.flash[i] > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,236,200,${0.55 * this.flash[i]})`; ctx.fillRect(x, y, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    // outer glow for active (outside the clip)
    if (e.active) {
      ctx.save();
      ctx.shadowColor = iconColor(e.icon); ctx.shadowBlur = 14 * px;
      ctx.strokeStyle = iconColor(e.icon); ctx.lineWidth = 2; ctx.globalAlpha = 0.8 + 0.2 * Math.sin(this.t * 9);
      ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
      ctx.restore();
    }
    if (this.hover === i) {
      ctx.save(); ctx.strokeStyle = 'rgba(255,200,130,0.95)'; ctx.lineWidth = 1.6; ctx.shadowColor = '#ff8a2a'; ctx.shadowBlur = 8 * px;
      ctx.strokeRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6); ctx.restore();
    }
    this._keyLabel(ctx, x, y, this.keys[i], w);
    if (e.locked && e.unlock) {
      ctx.save();
      ctx.font = `700 10px ${FONT_DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(`LV ${e.unlock}`, x + w / 2, y + h - 4);
      ctx.fillStyle = '#d8c8a8'; ctx.fillText(`LV ${e.unlock}`, x + w / 2, y + h - 4);
      ctx.restore();
    }
  }

  _keyLabel(ctx, x, y, code, w) {
    if (!code) return;
    ctx.save();
    if (code === 'Mouse0' || code === 'Mouse2' || code === 'Mouse1') {
      // tiny mouse glyph with the pressed button lit
      const mx = x + 4, my = y + 4, mw = 11, mh = 15;
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.beginPath(); ctx.roundRect(mx - 2, my - 2, mw + 4, mh + 4, 4); ctx.fill();
      ctx.strokeStyle = '#d8ccb4'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mx, my + 6); ctx.lineTo(mx + mw, my + 6); ctx.moveTo(mx + mw / 2, my); ctx.lineTo(mx + mw / 2, my + 6); ctx.stroke();
      ctx.fillStyle = '#ff9a3a';
      ctx.beginPath();
      if (code === 'Mouse0') { ctx.moveTo(mx + mw / 2 - 0.6, my + 0.8); ctx.lineTo(mx + mw / 2 - 0.6, my + 5.4); ctx.lineTo(mx + 0.8, my + 5.4); ctx.arcTo(mx + 0.8, my + 0.8, mx + mw / 2, my + 0.8, 4); }
      else if (code === 'Mouse2') { ctx.moveTo(mx + mw / 2 + 0.6, my + 0.8); ctx.lineTo(mx + mw / 2 + 0.6, my + 5.4); ctx.lineTo(mx + mw - 0.8, my + 5.4); ctx.arcTo(mx + mw - 0.8, my + 0.8, mx + mw / 2, my + 0.8, 4); }
      else ctx.rect(mx + mw / 2 - 1, my + 1.5, 2, 3);
      ctx.closePath(); ctx.fill();
    } else {
      const label = keyLabel(code);
      ctx.font = `700 ${label.length > 2 ? 9 : 11}px ${FONT_BODY}`;
      const tw = Math.max(11, ctx.measureText(label).width + 6);
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.beginPath(); ctx.roundRect(x + 2, y + 2, tw, 14, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(200,170,130,0.45)'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = '#efe2c6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, x + 2 + tw / 2, y + 9.5);
    }
    ctx.restore();
  }

  _potion(ctx, px) {
    const { x, y, w, h } = POTION;
    const p = this.potion;
    const ip = Math.round(w * px);
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.clip();
    ctx.fillStyle = '#0a0606'; ctx.fillRect(x, y, w, h);
    const has = p.count > 0;
    const icon = has ? getIcon('potion', ip) : this._dim('potion', ip);
    ctx.drawImage(icon, x, y + (h - w) / 2, w, w);
    if (p.cd > 0 && p.cdMax > 0) {
      const f = Math.min(1, p.cd / p.cdMax);
      // the flask refills from the bottom: dark veil over the not-yet-ready part (top)
      ctx.fillStyle = 'rgba(0,0,0,0.68)'; ctx.fillRect(x, y, w, h * f);
      ctx.fillStyle = 'rgba(255,200,150,0.85)'; ctx.fillRect(x, y + h * f - 0.8, w, 1.6);
      ctx.font = `700 17px ${FONT_DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.92)'; ctx.lineJoin = 'round';
      const txt = fmtCd(p.cd);
      ctx.strokeText(txt, x + w / 2, y + h / 2); ctx.fillStyle = '#fff3dc'; ctx.fillText(txt, x + w / 2, y + h / 2);
    }
    if (p.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,120,100,${0.5 * p.flash})`; ctx.fillRect(x, y, w, h); }
    ctx.restore();
    if (this.hover === 6) {
      ctx.save(); ctx.strokeStyle = 'rgba(255,200,130,0.95)'; ctx.lineWidth = 1.6; ctx.shadowColor = '#ff8a2a'; ctx.shadowBlur = 8 * px;
      ctx.beginPath(); ctx.roundRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6, 8); ctx.stroke(); ctx.restore();
    }
    // count
    ctx.save();
    ctx.font = `700 15px ${FONT_DISPLAY}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.95)'; ctx.lineJoin = 'round';
    ctx.strokeText(String(p.count), x + w - 3, y + h - 4);
    ctx.fillStyle = has ? '#fff0d8' : '#ff6a50'; ctx.fillText(String(p.count), x + w - 3, y + h - 4);
    ctx.restore();
    if (this.potionKey) {
      const label = keyLabel(this.potionKey);
      ctx.save();
      ctx.font = `700 10px ${FONT_BODY}`;
      const tw = Math.max(11, ctx.measureText(label).width + 6);
      ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.beginPath(); ctx.roundRect(x + 3, y + 5, tw, 13, 3); ctx.fill();
      ctx.fillStyle = '#efe2c6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + 3 + tw / 2, y + 12);
      ctx.restore();
    }
  }

  _manaPotion(ctx, px) {
    const { x, y, w, h } = MANA_POTION;
    const p = this.manaPotion;
    const ip = Math.round(w * px);
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.clip();
    ctx.fillStyle = '#050711'; ctx.fillRect(x, y, w, h);
    const has = p.count > 0;
    const icon = has ? getIcon('manaPotion', ip) : this._dim('manaPotion', ip);
    ctx.drawImage(icon, x, y + (h - w) / 2, w, w);
    if (p.cd > 0 && p.cdMax > 0) {
      const f = Math.min(1, p.cd / p.cdMax);
      // the flask refills from bottom: dark veil over not-yet-ready top
      ctx.fillStyle = 'rgba(0,0,0,0.68)'; ctx.fillRect(x, y, w, h * f);
      ctx.fillStyle = 'rgba(140,200,255,0.85)'; ctx.fillRect(x, y + h * f - 0.8, w, 1.6);
      ctx.font = `700 17px ${FONT_DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.92)'; ctx.lineJoin = 'round';
      const txt = fmtCd(p.cd);
      ctx.strokeText(txt, x + w / 2, y + h / 2); ctx.fillStyle = '#d8ecff'; ctx.fillText(txt, x + w / 2, y + h / 2);
    }
    if (p.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(100,180,255,${0.5 * p.flash})`; ctx.fillRect(x, y, w, h); }
    ctx.restore();
    if (this.hover === 7) {
      ctx.save(); ctx.strokeStyle = 'rgba(140,200,255,0.95)'; ctx.lineWidth = 1.6; ctx.shadowColor = '#3a8aff'; ctx.shadowBlur = 8 * px;
      ctx.beginPath(); ctx.roundRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6, 8); ctx.stroke(); ctx.restore();
    }
    // count
    ctx.save();
    ctx.font = `700 15px ${FONT_DISPLAY}`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.95)'; ctx.lineJoin = 'round';
    ctx.strokeText(String(p.count), x + w - 3, y + h - 4);
    ctx.fillStyle = has ? '#d8ecff' : '#4a80ff'; ctx.fillText(String(p.count), x + w - 3, y + h - 4);
    ctx.restore();
    if (this.manaPotionKey) {
      const label = keyLabel(this.manaPotionKey);
      ctx.save();
      ctx.font = `700 10px ${FONT_BODY}`;
      const tw = Math.max(11, ctx.measureText(label).width + 6);
      ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.beginPath(); ctx.roundRect(x + 3, y + 5, tw, 13, 3); ctx.fill();
      ctx.fillStyle = '#cfe4ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + 3 + tw / 2, y + 12);
      ctx.restore();
    }
  }

  _xp(ctx) {
    const { x, y, w, h } = XP;
    const fw = w * Math.max(0, Math.min(1, this.xp.frac));
    if (fw <= 0.5) return;
    ctx.save();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#ffe7a0'); g.addColorStop(0.45, '#e0a030'); g.addColorStop(1, '#6a3a08');
    ctx.fillStyle = g; ctx.fillRect(x, y, fw, h);
    // moving sheen + glowing leading edge
    ctx.globalCompositeOperation = 'lighter';
    const sx = x + ((this.t * 60) % (w + 80)) - 40;
    const sg = ctx.createLinearGradient(sx - 30, 0, sx + 30, 0);
    sg.addColorStop(0, 'rgba(255,240,200,0)'); sg.addColorStop(0.5, 'rgba(255,240,200,0.22)'); sg.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.beginPath(); ctx.rect(x, y, fw, h); ctx.clip();
    ctx.fillStyle = sg; ctx.fillRect(x, y, fw, h);
    ctx.fillStyle = `rgba(255,230,170,${0.35 + this.xp.flash * 0.6})`; ctx.fillRect(x + fw - 3, y, 3, h);
    ctx.restore();
  }

  // ------------------------------------------------------------------------------------------ tooltips
  showTip(i, zone) { this.tipFor = i; this.tipZone = zone; this._tipSig = ''; this.tip.classList.remove('hidden'); this.updateTip(); }
  hideTip() { this.tipFor = -1; this.tip.classList.add('hidden'); }

  updateTip() {
    const i = this.tipFor;
    if (i === undefined || i < 0) return;
    let html = '', sig = '';
    if (i < 6) {
      const e = this.entries[i];
      const key = keyLabel(this.keys[i]);
      sig = `${e.id}|${e.cost}|${e.cdMax}|${e.locked}|${e.affordable}|${key}`;
      if (sig === this._tipSig) return;
      if (e.empty) {
        const emptyTitle = G.t?.('hud.empty_slot') || 'Empty Slot';
        const keyLabelTxt = G.t?.('hud.key') || 'Key';
        const emptyDesc = G.ui?.panels?.has('skills') ? (G.t?.('hud.empty_slot_desc') || 'Click to choose a skill for this slot.') : (G.t?.('hud.empty_slot_locked') || 'Skills unlock as you gain levels and can be placed in any slot.');
        html = `<div class="tt-name">${emptyTitle}</div><div class="tt-line dim">${keyLabelTxt}: <b>${key}</b></div>`
          + `<div class="tt-desc">${emptyDesc}</div>`;
      } else {
        const kind = e.costKind || G.player?.resourceKind || 'rage';
        const resName = G.t?.(`hud.${kind}`) || RESOURCE_NAMES[kind] || kind;
        const resCol = (LIQUID[kind] || LIQUID.rage).top;
        const lines = [];
        const costTxt = G.t?.('hud.cost') || 'Cost';
        const genTxt = G.t?.('hud.generates') || 'Generates';
        const cdTxt = G.t?.('hud.cooldown') || 'Cooldown';
        const keyTxt = G.t?.('hud.key') || 'Key';
        const rankTxt = G.t?.('hud.rank') || 'Rank';
        if (e.cost > 0) lines.push(`<span>${costTxt}: <b style="color:${resCol}">${fmtNum(e.cost)} ${resName}${e.perSec ? ' / s' : ''}</b></span>`);
        else if (kind === 'rage' && (e.id === 'sunder')) lines.push(`<span>${genTxt} <b style="color:${resCol}">${resName}</b></span>`);
        if (e.cdMax > 0) lines.push(`<span>${cdTxt}: <b>${e.cdMax < 10 ? +e.cdMax.toFixed(1) : Math.round(e.cdMax)} s</b></span>`);
        const desc = this._desc(e);
        const col = iconColor(e.icon);
        html = `<div class="tt-head"><img src="${iconURL(e.icon, 96)}"><div><div class="tt-name" style="color:${col}">${e.name}</div>`
          + `<div class="tt-sub">${e.rank ? `${rankTxt} ${e.rank} · ` : ''}${keyTxt} <b>${key}</b></div></div></div>`
          + (lines.length ? `<div class="tt-line">${lines.join('')}</div>` : '')
          + (desc ? `<div class="tt-desc">${desc}</div>` : '')
          + (e.locked ? `<div class="tt-warn">${G.t?.('hud.unlocks_at_level', { lvl: e.unlock ?? '?' }) || `Unlocks at level ${e.unlock ?? '?'}`}</div>` : !e.affordable ? `<div class="tt-warn">${G.t?.('hud.not_enough_res', { res: resName }) || `Not enough ${resName}`}</div>` : '');
      }
    } else if (i === 6) {
      const p = this.potion;
      sig = `p|${p.count}|${p.cdMax}|${this.potionKey}`;
      if (sig === this._tipSig) return;
      const potName = G.t?.('hud.potions') || 'Health Potion';
      const keyStr = keyLabel(this.potionKey);
      html = `<div class="tt-head"><img src="${iconURL('potion', 96)}"><div><div class="tt-name" style="color:#ff6a50">${potName}</div>`
        + `<div class="tt-sub">Key <b>${keyStr}</b> · ${p.count} ${G.t?.('hud.carried') || 'carried'}</div></div></div>`
        + `<div class="tt-desc">${G.t?.('hud.potion_desc') || 'Drink (or click) to restore a large part of your life at once.'}${p.cdMax ? ` Cooldown ${Math.round(p.cdMax)} s.` : ''}</div>`;
    } else if (i === 7) {
      const mp = this.manaPotion;
      sig = `mp|${mp.count}|${mp.cdMax}|${this.manaPotionKey}`;
      if (sig === this._tipSig) return;
      const resKind = G.player?.resourceKind || 'mana';
      const potName = resKind === 'essence' ? (G.t?.('hud.essence_potion') || 'Essence Potion') : (G.t?.('hud.mana_potion') || 'Mana Potion');
      const keyStr = keyLabel(this.manaPotionKey);
      html = `<div class="tt-head"><img src="${iconURL('manaPotion', 96)}"><div><div class="tt-name" style="color:#5aa0ff">${potName}</div>`
        + `<div class="tt-sub">Key <b>${keyStr}</b> · ${mp.count} ${G.t?.('hud.carried') || 'carried'}</div></div></div>`
        + `<div class="tt-desc">${G.t?.('hud.mana_potion_desc') || 'Drink (or click) to restore 45% of your resource immediately and another 30% over 3s.'}${mp.cdMax ? ` Cooldown ${Math.round(mp.cdMax)} s.` : ''}</div>`;
    } else {
      const x = this.xp;
      sig = `x|${x.level}|${Math.round(x.into)}`;
      if (sig === this._tipSig) return;
      const lvLabel = G.t?.('common.level') || 'Level';
      const xpLabel = G.t?.('common.xp') || 'Experience';
      html = x.level >= MAX_LEVEL
        ? `<div class="tt-name">${lvLabel} ${x.level}</div><div class="tt-desc">${G.t?.('hud.max_level_reached') || 'You have reached the highest level.'}</div>`
        : `<div class="tt-name">${lvLabel} ${x.level}</div><div class="tt-line"><span>${xpLabel}: <b>${fmtNum(x.into)} / ${fmtNum(x.need)}</b></span><span><b>${(x.frac * 100).toFixed(1)}%</b></span></div>`
          + `<div class="tt-desc">${fmtNum(x.need - x.into)} ${xpLabel} ${G.t?.('hud.to_level') || 'to level'} ${x.level + 1}.</div>`;
    }
    this._tipSig = sig;
    this.tip.innerHTML = html;
    this._placeTip();
  }

  _desc(e) {
    if (e.desc) return e.desc;
    const S = G.skills;
    try {
      if (S && typeof S.describe === 'function') { const d = S.describe(e.id); if (d) return typeof d === 'string' ? d : (d.text || d.desc || ''); }
      const def = S && (S.get?.(e.id) || S.defs?.get?.(e.id) || S.defs?.[e.id]);
      if (def && typeof def.describe === 'function') { const d = def.describe({ caster: G.player, stats: G.player?.stats, rank: e.rank || 1, mods: G.player?.mods }); if (d) return d; }
    } catch (err) { /* fall back to the design text */ }
    return SKILL_TEXT[e.id] || '';
  }

  _placeTip() {
    const z = this.tipZone;
    if (!z) return;
    const r = z.getBoundingClientRect();
    const tw = this.tip.offsetWidth || 280, th = this.tip.offsetHeight || 100;
    let left = r.left + r.width / 2 - tw / 2;
    left = Math.max(8, Math.min(window.innerWidth - tw - 8, left));
    const row = this.rowEl ? this.rowEl.getBoundingClientRect().top : r.top;
    const top = Math.max(8, Math.min(r.top, row) - th - 12);
    this.tip.style.left = `${left}px`; this.tip.style.top = `${top}px`;
  }
}
