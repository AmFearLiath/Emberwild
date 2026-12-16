// Gegenstandskarte: Name, Art und Macht, Grundwerte, Eigenschaften mit Wurfgüte, legendäre Wirkung und direkt darunter der
// Vergleich mit dem angelegten Stück samt echter Änderung am Helden. Umschalt zeigt das angelegte Stück daneben.
// Überall gleich: Inventar, Truhe, Läden und Beute am Boden.
//   showItemTooltip(item, anchor ({x, y} | DOMRect), {context, compare, hint})
//   hideItemTooltip()   (auch als G.ui.itemTooltip.show / hide / visible)
import { G } from '../../core/G.js';
import { el } from '../dom.js';
import { legendaryText } from '../../data/text/legendaryMods.js';
import { tooltipModel, compare } from '../../items/tooltip.js';
import { AFFIX_BY_ID } from '../../data/items/affixes.js';
import { statMeta, formatStat } from '../../data/items/stats.js';
import { SKILL_BY_ID } from '../../data/classes.js';
import { affixRange, flatDmgMax, itemPower } from '../../items/itemStats.js';

const t = (k, p) => G.t?.(k, p) ?? k;
const isEn = () => G.i18n?.locale === 'en';
const loc = (s) => (isEn() ? String(s) : String(s).replace(/(\d)\.(\d)/g, '$1,$2'));
export const nf = (v, d = 0) => Number(v).toLocaleString(isEn() ? 'en-US' : 'de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const skillName = (id) => G.t?.(`skills.${id}.name`) || SKILL_BY_ID[id]?.name || id;
const statText = (k, v) => loc(formatStat(k, v, skillName));
const statLabel = (k) => (k === 'dps' ? t('inventory.dps') : k.startsWith('skill_') ? skillName(k.slice(6)) : G.t?.(`stats.${k}`) || statMeta(k, skillName).label);
export const typeName = (item) => t(`item.types.${item.type}`);
export const rarityName = (item) => t(`item.rarity.${item.rarity}`);

let root = null, current = null, coinUrl = '';

function ensure() {
  if (root) return root;
  root = el('div', { id: 'item-tip', class: 'hidden' });
  (document.getElementById('ui') || document.body).appendChild(root);
  const re = (e) => { if (e.key === 'Shift' && current) render(); };
  window.addEventListener('keydown', re);
  window.addEventListener('keyup', re);
  return root;
}

/** Platz, in den der Gegenstand käme, und was er verdrängt. */
export function comparisonTarget(item) {
  const eq = G.equipment;
  if (!eq || !item || !G.character) return null;
  const slot = G.upgrades?.info?.(item)?.slot || eq.slotFor(item);
  if (!slot || eq.slotOf(item.uid)) return null;
  const displaced = eq.displacedBy(item, slot);
  return { slot, main: eq.get(slot) || null, displaced };
}

/** Ausrüstung, wie sie mit dem Gegenstand aussähe. */
export function equipmentWith(item, target = comparisonTarget(item)) {
  const eq = { ...(G.character?.equipment || {}) };
  if (!target) return eq;
  for (const d of target.displaced) delete eq[d.slot];
  eq[target.slot] = item;
  return eq;
}

/** Eine Eigenschaft als Textzeile in der eingestellten Sprache. */
export function affixLine(a) {
  const def = AFFIX_BY_ID[a.id];
  return !def ? '' : a.id === 'dmgFlat' ? `+${a.value}–${flatDmgMax(a.value)} ${t('inventory.damage')}` : statText(def.stat, a.value);
}

function affixRow(a) {
  const text = affixLine(a);
  if (!text) return '';
  const r = affixRange(a);
  const q = r ? (r.max > r.min ? Math.max(0, Math.min(1, (a.value - r.min) / (r.max - r.min))) : 1) : 0;
  return `<li><span>${esc(text)}</span>${r && r.max > r.min ? `<em title=""><i style="width:${Math.round(q * 100)}%"${q >= 0.999 ? ' class="max"' : ''}></i></em><small>${loc(r.min)}–${loc(r.max)}</small>` : ''}</li>`;
}

function box(item, { tag = '', cmp = '', hint = '', delta = null } = {}) {
  const m = tooltipModel(item, { level: G.player?.level || 1 }), pw = itemPower(item), d = m.durability;
  const tmp = Math.max(0, Math.min(10, item.temper || 0));
  const wMul = 1 + tmp * 0.06, aMul = 1 + tmp * 0.05;
  const base = [];
  if (item.dmgMin != null) base.push(`${nf(Math.round(item.dmgMin * wMul))}–${nf(Math.round(item.dmgMax * wMul))} ${t('inventory.damage')}`, `${nf(item.aps, 2)} ${t('item.per_second')}`);
  if (item.blockChance) base.push(`${nf(item.blockChance)} % ${t('inventory.block_chance')}`);
  if (tmp > 0) base.push(t('inventory.temper_line', { n: tmp, pct: tmp * (item.dmgMin != null ? 6 : 5) }));
  const hero = item.dmgMin != null ? [loc(m.hero.value), t('inventory.dps')] : item.armor ? [nf(Math.round(item.armor * aMul)), t('inventory.armor')] : null;
  const L = m.legendary;
  return `<article class="it r-${esc(item.rarity)}">${tag ? `<div class="it-tag">${esc(tag)}</div>` : ''}
    <header><img class="it-pic" alt="" data-uid="${esc(item.uid)}"><div><h4>${esc(m.name)}${tmp > 0 ? ` +${tmp}` : ''}</h4><p>${esc(rarityName(item))} · ${esc(typeName(item))}${item.hands === 2 ? ` · ${t('item.two_hand')}` : ''}</p></div></header>
    <div class="it-top">${hero ? `<div class="it-hero"><b>${esc(hero[0])}</b><span>${esc(hero[1])}</span></div>` : '<div class="it-hero"></div>'}
      <div class="it-pow"><b>${pw}</b>${delta ? `<i class="${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '+' : '−'}${Math.abs(delta)}</i>` : ''}<span>${t('item.power')}</span></div></div>
    ${base.length ? `<p class="it-base">${base.map(esc).join('<br>')}</p>` : ''}
    ${(item.implicits || []).map((i) => `<p class="it-imp">${esc(statText(i.stat, i.value))}</p>`).join('')}
    ${(item.affixes || []).length ? `<ul>${item.affixes.map(affixRow).join('')}</ul>` : ''}
    ${L ? `<div class="it-leg">${esc(legendaryText(L.mod, L.text))}${L.lore && isEn() ? `<cite>${esc(L.lore)}</cite>` : ''}</div>` : ''}
    <footer><span class="${m.req.met ? '' : 'bad'}">${t('item.req_level', { lvl: m.req.level })}</span>
      <span class="${d?.broken ? 'bad' : d?.low ? 'low' : ''}">${d ? (d.broken ? t('item.broken_repair') : `${t('item.durability')} ${d.cur}/${d.max}`) : t('item.indestructible')}</span>
      <span class="it-sell"><i style="background-image:url(${coinUrl})"></i>${nf(m.sell)}</span></footer>
    ${cmp}${hint ? `<div class="it-hint">${esc(hint)}</div>` : ''}</article>`;
}

function compareBox(item, target) {
  const vs = target.main, lines = compare(item, vs).lines.filter((l) => l.delta);
  const row = (l) => {
    const pct = l.fmt === 'pct' || l.key === 'lifeSteal', v = nf(Math.abs(l.delta), Number.isInteger(l.delta) ? 0 : 1);
    return `<li class="${l.delta > 0 ? 'up' : 'down'}"><b>${l.delta > 0 ? '+' : '−'}${v}${pct ? ' %' : ''}</b> ${esc(statLabel(l.key))}</li>`;
  };
  const head = vs ? t('item.compared_to', { name: esc(vs.name) }) : t('item.empty_slot', { slot: esc(t(`item.slots.${target.slot}`)) });
  let h = `<section class="it-cmp"><h5>${head}</h5><ul>${lines.slice(0, 10).map(row).join('') || `<li>${t('item.no_stat_diff')}</li>`}</ul>`;
  if (G.player?.stats && G.stats?.preview) {
    const a = G.stats.preview(G.character.equipment || {}), b = G.stats.preview(equipmentWith(item, target));
    const part = (label, d, dec = 0) => (Math.abs(d) < 0.05 ? '' : `<span class="${d > 0 ? 'up' : 'down'}"><b>${d > 0 ? '+' : '−'}${nf(Math.abs(d), dec)}</b> ${esc(label)}</span>`);
    const parts = part(t('inventory.dps_short'), b.dps - a.dps, 1) + part(t('inventory.life'), b.maxHp - a.maxHp) + part(t('inventory.armor'), b.armor - a.armor);
    h += `<div class="it-you"><em>${t('item.your_character')}</em>${parts || `<span>${t('item.no_change')}</span>`}</div>`;
  }
  const other = target.displaced.filter((d) => d.slot !== target.slot);
  for (const d of other) h += `<p class="it-note">${t('item.also_off', { name: esc(d.item.name) })}</p>`;
  if (vs && !G.input?.shift) h += `<p class="it-note dim">${t('item.hold_shift')}</p>`;
  return h + '</section>';
}

function render() {
  const r = ensure();
  if (!current) return;
  const { item, opts } = current;
  const target = opts.context !== 'equipped' && opts.compare !== false ? comparisonTarget(item) : null;
  const shown = [item];
  const key = { ground: 'inventory.hint.ground' }[opts.context];
  let html = box(item, {
    tag: opts.context === 'equipped' ? t('item.equipped') : '', hint: opts.hint ?? (key ? t(key) : ''),
    cmp: target ? compareBox(item, target) : '', delta: target?.main ? itemPower(item) - itemPower(target.main) : null,
  });
  if (G.input?.shift && target?.main) { html += box(target.main, { tag: t('item.equipped') }); shown.push(target.main); }
  r.innerHTML = html;
  r.querySelectorAll('.it-pic').forEach((img, i) => G.ui?.inventory?.icons?.apply(img, shown[i]));
  r.classList.remove('hidden');
  place();
}

function place() {
  const a = current.anchor || { x: 0, y: 0 }, W = window.innerWidth, H = window.innerHeight, z = Math.max(0.9, Math.min(1.5, H / 900));
  root.style.zoom = z;   // wächst mit dem Bildschirm wie die übrige Ansicht
  const b = root.getBoundingClientRect(), w = b.width, h = b.height;
  const rect = a.right !== undefined, l = rect ? a.left - 12 : a.x - 22, r = rect ? a.right + 12 : a.x + 22;
  const left = r + w > W - 6;
  root.style.flexDirection = left ? 'row-reverse' : 'row';
  const x = Math.max(6, Math.min(W - w - 6, left ? l - w : r)), y = Math.max(6, Math.min(H - h - 6, rect ? a.top : a.y + 14));
  root.style.transform = `translate(${(x / z).toFixed(1)}px, ${(y / z).toFixed(1)}px)`;
}

export function showItemTooltip(item, anchor, opts = {}) {
  if (!item) return hideItemTooltip();
  current = { item, anchor, opts };
  render();
}

export function hideItemTooltip() { current = null; if (root) root.classList.add('hidden'); }
export function setTooltipCoin(url) { coinUrl = url; }

export const itemTooltip = {
  show: showItemTooltip, hide: hideItemTooltip, comparisonTarget,
  get visible() { return !!current; }, get item() { return current ? current.item : null; }, get context() { return current ? current.opts.context || null : null; },
};
