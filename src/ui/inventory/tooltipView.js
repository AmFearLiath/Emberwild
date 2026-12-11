// Item tooltip (Brief #78; pass-3 contract "Tooltip"): name in rarity colour, type, item level, required level (red when
// too high), base stats with a big DPS / armour figure, implicit + affixes (with roll ranges), legendary effect (orange)
// + lore (italic), durability, sell value. When an item of the same slot is equipped: per-stat green ▲ / red ▼ deltas plus
// the real character change (DPS / armour / life from computeStats); Shift shows the equipped item side by side.
// Used for bag / stash / paper-doll items and — exported — for items on the ground (loot labels):
//   import { showItemTooltip, hideItemTooltip } from '../ui/inventory/tooltipView.js'
//   showItemTooltip(item, anchor ({x, y} client px | DOMRect), {context: 'bag'|'stash'|'equipped'|'ground', slot})
//   (also G.ui.itemTooltip.show / hide / visible)
import { G } from '../../core/G.js';
import { el, injectCSS } from '../dom.js';
import { legendaryText } from '../../data/text/legendaryMods.js';
import { tooltipModel, compareItems } from '../../items/tooltip.js';
import { computeStats } from '../../game/stats.js';
import { SLOT_LABELS } from '../../inventory/equipment.js';

const CSS = `
#item-tip { position: fixed; left: 0; top: 0; z-index: 60; display: flex; gap: 8px; align-items: flex-start; pointer-events: none; }
#item-tip.hidden { display: none; }
.itt { width: 322px; position: relative; color: var(--parch); font-size: 13.5px; line-height: 1.38;
  background: linear-gradient(180deg, rgba(24,20,17,.975), rgba(9,8,7,.975)); border: 1px solid var(--rc-dim);
  box-shadow: 0 16px 42px rgba(0,0,0,.88), 0 0 0 1px #000, inset 0 0 0 1px rgba(255,220,170,.05), 0 0 22px var(--rc-glow); }
.itt.r-unique { outline: 1px solid var(--rc-dim); outline-offset: 2px; }
.itt::before, .itt::after { content: ""; position: absolute; width: 10px; height: 10px; border: 2px solid var(--rc); opacity: .75; pointer-events: none; }
.itt::before { left: -2px; top: -2px; border-right: none; border-bottom: none; }
.itt::after { right: -2px; bottom: -2px; border-left: none; border-top: none; }
.itt-tag { position: absolute; top: -10px; left: 50%; transform: translateX(-50%); font-family: var(--font-display); font-size: 10.5px; letter-spacing: .2em;
  padding: 2px 10px; color: #f3e6c8; background: linear-gradient(180deg, #4a3420, #22160c); border: 1px solid #8a5e34; box-shadow: 0 2px 6px #000; white-space: nowrap; }
.itt-head { padding: 11px 14px 9px; text-align: center; border-bottom: 1px solid var(--rc-dim);
  background: radial-gradient(ellipse at 50% 0%, var(--rc-band), transparent 75%), linear-gradient(180deg, rgba(255,255,255,.03), transparent); }
.itt-name { font-family: var(--font-display); font-size: 17.5px; letter-spacing: .05em; color: var(--rc); text-shadow: 0 0 12px var(--rc-glow), 0 1px 2px #000; }
.itt-type { font-size: 12.5px; color: var(--rc); opacity: .82; margin-top: 1px; }
.itt-basename { font-size: 12px; color: var(--parch-dim); font-style: italic; }
.itt-body { padding: 9px 14px 8px; }
.itt-hero { display: flex; align-items: baseline; gap: 9px; margin-bottom: 2px; }
.itt-hero .v { font-family: var(--font-display); font-size: 31px; line-height: 1.05; color: #f8eed6; text-shadow: 0 2px 4px #000; }
.itt-hero .l { font-size: 12.5px; color: var(--parch-dim); text-transform: uppercase; letter-spacing: .08em; }
.itt-base { color: #e6dac2; }
.itt-implicit { color: #d9c79c; }
.itt-affix { color: #9cb2ff; padding-left: 13px; position: relative; }
.itt-affix::before { content: ""; position: absolute; left: 1px; top: .58em; width: 5px; height: 5px; transform: rotate(45deg); background: #5f78d0; box-shadow: 0 0 4px #4a64c0; }
.itt-affix .rng { color: #56638c; font-size: 11.5px; margin-left: 4px; }
.itt-leg { color: var(--leg); margin-top: 2px; text-shadow: 0 0 8px rgba(255,138,42,.25); }
.itt-cls { font-size: 11.5px; margin-top: 1px; letter-spacing: .04em; }
.itt-lore { color: #b39c74; font-style: italic; font-size: 12.5px; margin-top: 5px; }
.itt-sep { height: 1px; margin: 7px -4px; background: linear-gradient(90deg, transparent, rgba(255,200,150,.2), transparent); }
.itt-foot { display: flex; justify-content: space-between; align-items: center; gap: 10px; font-size: 12px; color: var(--parch-dim); }
.itt-foot + .itt-foot { margin-top: 2px; }
.itt-req.bad { color: #ff5a46; font-weight: 600; }
.itt-dur.low { color: #ffb048; } .itt-dur.broken { color: #ff5a46; font-weight: 600; }
.itt-sell { display: inline-flex; align-items: center; gap: 4px; color: #e8c878; }
.itt-sell i { width: 14px; height: 14px; background-size: contain; display: inline-block; }
.itt-cmp { border-top: 1px solid rgba(255,200,150,.14); padding: 8px 14px 9px; background: linear-gradient(180deg, rgba(0,0,0,.32), rgba(0,0,0,.12)); }
.itt-cmp-h { font-family: var(--font-display); font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: var(--parch-dim); margin-bottom: 4px; }
.itt-cmp-h b { color: var(--parch); font-weight: 400; letter-spacing: .04em; text-transform: none; font-family: var(--font-body); font-size: 12.5px; }
.itt-d { font-size: 13px; }
.itt-d.up { color: #82e06c; } .itt-d.down { color: #ff6a52; }
.itt-char { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; margin-top: 7px; padding-top: 6px; border-top: 1px solid rgba(255,200,150,.22); font-size: 12.5px; }
.itt-char .itt-char-h { flex-basis: 100%; font-size: 10.5px; letter-spacing: .14em; text-transform: uppercase; color: var(--parch-dim); }
.itt-char span { white-space: nowrap; } .itt-char .up { color: #82e06c; } .itt-char .down { color: #ff6a52; } .itt-char .eq { color: var(--parch-dim); }
.itt-note { font-size: 11.5px; color: #e8b060; font-style: italic; margin-top: 4px; }
.itt-hint { font-size: 11px; color: #776b58; text-align: center; padding: 0 10px 7px; letter-spacing: .03em; }
`;

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function hexA(hex, a) {
  const h = String(hex).replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

let root = null;
let current = null;   // {item, anchor, opts}
let coinUrl = '';

function ensure() {
  if (root) return root;
  injectCSS('item-tooltip', CSS);
  root = el('div', { id: 'item-tip', class: 'hidden' });
  (document.getElementById('ui') || document.body).appendChild(root);
  const re = (e) => { if ((e.key === 'Shift') && current) render(); };
  window.addEventListener('keydown', re);
  window.addEventListener('keyup', re);
  return root;
}

/** Slot the candidate would go into + the equipped items it would replace. */
export function comparisonTarget(item) {
  const eq = G.equipment;
  if (!eq || !item || !G.character) return null;
  const slot = eq.slotFor(item);
  if (!slot) return null;
  const displaced = eq.displacedBy(item, slot).filter((d) => d.item.uid !== item.uid);
  const main = eq.get(slot) && eq.get(slot).uid !== item.uid ? eq.get(slot) : null;
  return { slot, main, displaced };
}

/** Real character change if `item` were equipped (DPS, armour, life, resist) using the pure stat computation. */
function characterDelta(item, target) {
  const c = G.character, p = G.player;
  if (!c || !p || !p.stats) return null;
  const eq = { ...(c.equipment || {}) };
  for (const d of target.displaced) delete eq[d.slot];
  eq[target.slot] = item;
  const input = { cls: p.cls, level: p.level, talents: c.talents || {}, buffs: G.stats ? G.stats.buffs : [], extraMods: G.stats ? G.stats.extraMods : [], starter: !c.gearInit, memories: G.talents ? G.talents.memoryStats() : null };
  const now = computeStats({ ...input, equipment: c.equipment || {} });
  const next = computeStats({ ...input, equipment: eq });
  const avgRes = (s) => Object.values(s.resist).reduce((a, b) => a + b, 0) / 5;
  return {
    dps: Math.round((next.dps - now.dps) * 10) / 10,
    armor: next.armor - now.armor,
    life: next.maxHp - now.maxHp,
    resist: Math.round((avgRes(next) - avgRes(now)) * 1000) / 10,
    crit: Math.round((next.critChance - now.critChance) * 10) / 10,
  };
}

function boxHTML(item, opts = {}) {
  const lvl = (G.player && G.player.level) || 1;
  const m = tooltipModel(item, { level: lvl });
  const style = `--rc:${m.color};--rc-dim:${hexA(m.color, 0.55)};--rc-glow:${hexA(m.color, item.rarity === 'common' ? 0.06 : 0.24)};--rc-band:${hexA(m.color, item.rarity === 'common' ? 0.08 : 0.2)};--leg:${m.legendary ? m.legendary.color : '#ff8a2a'}`;
  let h = `<div class="itt r-${esc(item.rarity)}" style="${style}">`;
  if (opts.tag) h += `<div class="itt-tag">${esc(opts.tag)}</div>`;
  const twoHandedTxt = G.t?.('item.two_handed') || ' · Two-Handed';
  h += `<div class="itt-head"><div class="itt-name">${esc(m.name)}</div><div class="itt-type">${esc(m.typeLine)}${m.hands === 2 && !/two-handed/i.test(m.typeLine) ? twoHandedTxt : ''}</div>`;
  if (m.baseName) h += `<div class="itt-basename">${esc(m.baseName)}</div>`;
  h += `</div><div class="itt-body">`;
  if (m.hero) h += `<div class="itt-hero"><span class="v">${esc(m.hero.value)}</span><span class="l">${esc(m.hero.label)}</span></div>`;
  for (const b of m.base) h += `<div class="itt-base">${esc(b)}</div>`;
  for (const im of m.implicits) h += `<div class="itt-implicit">${esc(im)}</div>`;
  if (m.affixes.length) {
    h += `<div class="itt-sep"></div>`;
    for (const a of m.affixes) h += `<div class="itt-affix">${esc(a.text)}${a.range ? `<span class="rng">${esc(a.range)}</span>` : ''}</div>`;
  }
  if (m.legendary) {
    h += `<div class="itt-sep"></div><div class="itt-leg">${esc(legendaryText(m.legendary.mod, m.legendary.text))}</div>`;
    if (m.legendary.cls) h += `<div class="itt-cls" style="color:${esc(m.legendary.clsColor)}">${esc(m.legendary.cls)} ${G.t?.('item.effect') || 'effect'}</div>`;
    if (m.legendary.lore) h += `<div class="itt-lore">“${esc(m.legendary.lore)}”</div>`;
  }
  h += `<div class="itt-sep"></div>`;
  const reqTxt = G.t?.('item.req_level', { lvl: m.req.level }) || `Requires Level ${m.req.level}`;
  const ilvlTxt = G.t?.('item.item_level', { lvl: m.ilvl }) || `Item Level ${m.ilvl}`;
  h += `<div class="itt-foot"><span class="itt-req${m.req.met ? '' : ' bad'}">${reqTxt}</span><span>${ilvlTxt}</span></div>`;
  const dur = m.durability;
  const durTxt = dur ? (dur.broken ? (G.t?.('item.broken_repair') || 'Broken — repair at the blacksmith') : `${G.t?.('item.durability') || 'Durability'} ${dur.cur}/${dur.max}`) : (G.t?.('item.indestructible') || 'Indestructible');
  h += `<div class="itt-foot"><span class="itt-dur${dur && dur.broken ? ' broken' : dur && dur.low ? ' low' : ''}">${durTxt}</span>`
    + `<span class="itt-sell"><i style="background-image:url(${coinUrl})"></i>${m.sell}</span></div>`;
  h += `</div>`;
  if (opts.compare) h += opts.compare;
  if (opts.hint) h += `<div class="itt-hint">${esc(opts.hint)}</div>`;
  return h + `</div>`;
}

function deltaSpan(v, label, unit = '', dec = false) {
  if (!v) return '';
  const cls = v > 0 ? 'up' : 'down';
  const n = Math.abs(v);
  return `<span class="${cls}">${v > 0 ? '▲' : '▼'} ${v > 0 ? '+' : '−'}${dec ? n.toFixed(1) : Math.round(n)}${unit} ${esc(label)}</span>`;
}

function compareHTML(item, target) {
  const vs = target.main;
  const cmp = compareItems(item, vs);
  const vsTitle = vs ? (G.t?.('item.compared_to', { name: esc(vs.name) }) || `Compared to <b>${esc(vs.name)}</b>`) : (G.t?.('item.empty_slot', { slot: esc(G.t?.(`item.slots.${target.slot}`) || SLOT_LABELS[target.slot] || target.slot) }) || `Empty slot: <b>${esc(SLOT_LABELS[target.slot] || target.slot)}</b>`);
  let h = `<div class="itt-cmp"><div class="itt-cmp-h">${vsTitle}</div>`;
  const lines = cmp.lines.slice(0, 9);
  for (const l of lines) h += `<div class="itt-d ${l.better ? 'up' : 'down'}">${esc(l.text)}</div>`;
  if (cmp.lines.length > lines.length) h += `<div class="itt-d" style="color:var(--parch-dim)">… ${cmp.lines.length - lines.length} more</div>`;
  if (!cmp.lines.length) h += `<div class="itt-d" style="color:var(--parch-dim)">${G.t?.('item.no_stat_diff') || 'No stat difference'}</div>`;
  const cd = characterDelta(item, target);
  if (cd) {
    const parts = [deltaSpan(cd.dps, 'DPS', '', true), deltaSpan(cd.armor, 'Armor'), deltaSpan(cd.life, 'Life'), deltaSpan(cd.resist, 'Resist', '%', true)].filter(Boolean);
    // labelled + ruled off from the per-stat lines above (with an empty slot both blocks can read '+23 Armor'); when the
    // summary would only repeat the stat lines word for word, it is left out
    const statTxt = new Set(lines.map((l) => l.text.replace(/[▲▼\s]/g, '').toLowerCase()));
    const dupe = !vs && !cd.dps && parts.length && parts.every((p) => statTxt.has(p.replace(/<[^>]+>/g, '').replace(/[▲▼\s]/g, '').toLowerCase()));
    if (!dupe) h += `<div class="itt-char"><span class="itt-char-h">${G.t?.('item.your_character') || 'Your character'}</span>${parts.length ? parts.join('') : `<span class="eq">${G.t?.('item.no_change') || '= no change'}</span>`}</div>`;
  }
  const extra = target.displaced.filter((d) => d.slot !== target.slot);
  for (const d of extra) h += `<div class="itt-note">${d.slot === 'offhand' ? `Two-handed: also unequips ${esc(d.item.name)}` : `Off-hand: also unequips your two-hander ${esc(d.item.name)}`}</div>`;
  if (vs && !(G.input && G.input.shift)) h += `<div class="itt-note" style="color:#7d725f">${G.t?.('item.hold_shift') || 'Hold Shift to see the equipped item'}</div>`;
  return h + `</div>`;
}

const HINTS = {
  bag: 'Right-click: equip · Drag: move · Ctrl-click: to stash',
  stash: 'Right-click / Ctrl-click: to inventory · Drag: move',
  equipped: 'Right-click: unequip · Drag: move to the bag',
  ground: 'Click: pick up',
};

function render() {
  const r = ensure();
  if (!current) return;
  const { item, opts } = current;
  const boxes = [];
  const lvl = (G.player && G.player.level) || 1;
  let target = null;
  if (opts.context !== 'equipped' && opts.compare !== false) target = comparisonTarget(item);
  const hint = opts.hint ?? HINTS[opts.context] ?? '';
  const main = boxHTML(item, {
    compare: target && G.character ? compareHTML(item, target) : '',
    hint: (opts.context === 'bag' && !(G.ui && G.ui.isOpen('stash'))) ? hint.replace(' · Ctrl-click: to stash', '') : hint,
    tag: opts.context === 'equipped' ? (G.t?.('item.equipped') || 'EQUIPPED') : null,
  });
  boxes.push(main);
  const shift = G.input ? G.input.shift : false;
  if (shift && target && target.main) boxes.push(boxHTML(target.main, { tag: 'EQUIPPED' }));
  if (shift && target && target.slot === 'ring1' && G.equipment.get('ring2') && G.equipment.get('ring2') !== target.main) boxes.push(boxHTML(G.equipment.get('ring2'), { tag: 'EQUIPPED' }));
  void lvl;
  r.innerHTML = boxes.join('');
  r.classList.remove('hidden');
  place();
}

function place() {
  if (!current || !root) return;
  const a = current.anchor || { x: 0, y: 0 };
  const W = window.innerWidth, H = window.innerHeight;
  const rw = root.offsetWidth, rh = root.offsetHeight;
  const isRect = a.width !== undefined;
  let x, y;
  if (isRect) {
    x = a.right + 12;
    if (x + rw > W - 6) { x = a.left - 12 - rw; root.style.flexDirection = 'row-reverse'; } else root.style.flexDirection = 'row';
    y = a.top;
  } else {
    x = a.x + 22; y = a.y + 14;
    if (x + rw > W - 6) { x = a.x - 22 - rw; root.style.flexDirection = 'row-reverse'; } else root.style.flexDirection = 'row';
  }
  x = Math.max(6, Math.min(W - rw - 6, x));
  y = Math.max(6, Math.min(H - rh - 6, y));
  root.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

/**
 * Show the tooltip of an item next to an anchor (DOMRect of the hovered cell, or {x, y} client px).
 * opts: {context: 'bag'|'stash'|'equipped'|'ground'|'shop', compare (default true), hint}
 */
export function showItemTooltip(item, anchor, opts = {}) {
  if (!item) return hideItemTooltip();
  current = { item, anchor, opts };
  render();
}

export function hideItemTooltip() {
  current = null;
  if (root) root.classList.add('hidden');
}

/** Item currently shown (tests). */
export function tooltipItem() { return current ? current.item : null; }

export function setTooltipCoin(url) { coinUrl = url; }

export const itemTooltip = {
  show: showItemTooltip, hide: hideItemTooltip, get visible() { return !!current; }, get item() { return tooltipItem(); },
  get context() { return current ? current.opts.context || null : null; }, comparisonTarget,
};
