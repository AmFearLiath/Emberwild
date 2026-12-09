// Blacksmith panel (Brief #84, #87): Aldric Venn's forge, left of the bag. Tabs:
//  • Salvage — put an item on the anvil (right-click it in the bag or drag it onto the forge) → scrap / dust / embers by
//              rarity, with sparks; bulk buttons salvage every common / magic / rare item (never ▲ upgrades).
//  • Repair  — worn and bagged items with lost durability; repair one or all for gold.
//  • Temper  — reroll ONE chosen affix of a magic / rare / legendary item (bag or worn) for gold + materials.
import { G } from '../../core/G.js';
import { el, injectCSS, clear } from '../dom.js';
import { priceTag, setPrice, matChip, makeLedger, makeTabs, floatText } from './style.js';
import { SALVAGE } from '../../data/economy.js';
import { affixText } from '../../items/tooltip.js';
import { EQUIP_SLOTS, SLOT_LABELS } from '../../inventory/equipment.js';

const CSS = `
#eco-smith .bs-left { width: 236px; flex: none; align-items: center; }
#eco-smith .bs-right { flex: 1; }
#eco-smith .bs-anvil { position: relative; width: 224px; height: 214px; border: 1px solid #5a3e24; border-radius: 3px; overflow: hidden;
  background: radial-gradient(ellipse at 50% 100%, rgba(255,110,30,.28), rgba(0,0,0,0) 60%), radial-gradient(ellipse at 50% 45%, rgba(60,44,30,.5), rgba(8,6,5,.95) 75%);
  box-shadow: inset 0 0 30px #000, 0 2px 10px rgba(0,0,0,.7); }
#eco-smith .bs-anvil::after { content: ""; position: absolute; left: 22px; right: 22px; bottom: 26px; height: 30px; border-radius: 4px 4px 14px 14px;
  background: linear-gradient(180deg, #4a4642, #1a1816); box-shadow: inset 0 2px 0 rgba(255,240,220,.18), 0 4px 10px #000; }
#eco-smith .bs-anvil .slotimg { position: absolute; left: 50%; top: 18px; transform: translateX(-50%); max-width: 130px; max-height: 150px; object-fit: contain; z-index: 2;
  filter: drop-shadow(0 6px 8px rgba(0,0,0,.85)); cursor: help; }
#eco-smith .bs-anvil .empty { position: absolute; left: 14px; right: 14px; top: 58px; text-align: center; font-size: 12.5px; color: #7d705c; font-style: italic; line-height: 1.5; z-index: 2; }
#eco-smith .bs-anvil.hit { animation: bsHit .35s ease-out; }
@keyframes bsHit { 0% { transform: translate(0,0); filter: brightness(2); } 25% { transform: translate(-4px, 2px); } 50% { transform: translate(4px, -2px); } 100% { transform: none; filter: none; } }
#eco-smith .bs-anvil .spark { position: absolute; left: 50%; top: 64%; width: 4px; height: 4px; border-radius: 50%; background: #ffd27a; z-index: 3; pointer-events: none;
  box-shadow: 0 0 6px #ff9a2a, 0 0 12px #ff6a10; animation: bsSpark .8s ease-out forwards; }
@keyframes bsSpark { 0% { transform: translate(-50%, -50%); opacity: 1; } 100% { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(.3); opacity: 0; } }
#eco-smith .bs-anvil .flare { position: absolute; left: 50%; top: 60%; width: 20px; height: 20px; border-radius: 50%; transform: translate(-50%, -50%); z-index: 3; pointer-events: none;
  background: radial-gradient(circle, rgba(255,230,160,.95), rgba(255,120,30,.5) 40%, rgba(0,0,0,0) 70%); animation: bsFlare .5s ease-out forwards; }
@keyframes bsFlare { to { width: 300px; height: 300px; opacity: 0; } }
#eco-smith .bs-selname { font-family: var(--font-display); font-size: 14px; text-align: center; min-height: 18px; margin-top: 2px; }
#eco-smith .bs-yield { display: flex; gap: 10px; justify-content: center; min-height: 22px; }
#eco-smith .bs-bulk { display: grid; grid-template-columns: 1fr auto auto; gap: 6px 10px; align-items: center; }
#eco-smith .bs-bulk .r { font-family: var(--font-display); font-size: 13px; letter-spacing: .06em; }
#eco-smith .bs-bulk .y { display: flex; gap: 8px; }
#eco-smith .bs-table { display: grid; grid-template-columns: 1fr auto auto auto; gap: 3px 14px; font-size: 12.5px; color: var(--parch-dim); margin-top: 4px; }
#eco-smith .bs-table .h { font-family: var(--font-display); font-size: 10.5px; letter-spacing: .14em; text-transform: uppercase; color: #8f7f66; }
#eco-smith .rp-list { display: flex; flex-direction: column; gap: 5px; max-height: 300px; overflow-y: auto; padding-right: 4px; }
#eco-smith .rp-row { display: flex; align-items: center; gap: 10px; padding: 5px 8px; border: 1px solid rgba(160,110,60,.3); border-radius: 2px; background: rgba(0,0,0,.35); }
#eco-smith .rp-row img { width: 38px; height: 38px; object-fit: contain; flex: none; }
#eco-smith .rp-row .tx { flex: 1; min-width: 0; }
#eco-smith .rp-row .nm { font-family: var(--font-display); font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#eco-smith .rp-row .wh { font-size: 11px; color: #8f7f66; letter-spacing: .06em; }
#eco-smith .rp-bar { height: 6px; margin-top: 3px; background: #1a1210; border: 1px solid #3a2a1a; position: relative; }
#eco-smith .rp-bar i { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(90deg, #a03a10, #e08a30); }
#eco-smith .rp-bar.broken i { background: #ff3a20; }
#eco-smith .rp-foot { display: flex; justify-content: space-between; align-items: center; margin-top: 10px; }
#eco-smith .tp-worn { display: grid; grid-template-columns: repeat(6, 34px); gap: 4px; justify-content: center; }
#eco-smith .tp-worn .w { width: 34px; height: 34px; box-sizing: border-box; border: 1px solid #3a2a1a; background: rgba(0,0,0,.45); cursor: pointer; position: relative; }
#eco-smith .tp-worn .w img { position: absolute; inset: 2px; width: 28px; height: 28px; object-fit: contain; }
#eco-smith .tp-worn .w.on { border-color: var(--ember); box-shadow: 0 0 8px var(--ember-glow); }
#eco-smith .tp-worn .w.none { opacity: .3; cursor: default; }
#eco-smith .tp-affixes { display: flex; flex-direction: column; gap: 4px; min-height: 120px; }
#eco-smith .tp-aff { display: flex; align-items: center; gap: 8px; padding: 6px 9px; cursor: pointer; border: 1px solid rgba(111,141,255,.25); border-radius: 2px; background: rgba(10,14,40,.35);
  color: #9cb2ff; font-size: 13.5px; }
#eco-smith .tp-aff:hover { border-color: rgba(140,170,255,.6); }
#eco-smith .tp-aff.on { border-color: #ffb050; background: rgba(60,34,10,.55); color: #c8d6ff; box-shadow: 0 0 10px rgba(255,150,60,.3); }
#eco-smith .tp-aff .dot { width: 10px; height: 10px; border-radius: 50%; border: 1px solid #8a7050; flex: none; }
#eco-smith .tp-aff.on .dot { background: radial-gradient(circle, #ffd27a, #c06010); border-color: #ffb050; }
#eco-smith .tp-aff.fresh { animation: tpFresh 1.3s ease-out; }
@keyframes tpFresh { 0% { background: rgba(255,200,90,.6); box-shadow: 0 0 22px rgba(255,180,60,.8); } 100% { } }
#eco-smith .tp-cost { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin: 8px 0; }
#eco-smith .tp-result { min-height: 38px; font-size: 12.5px; color: var(--parch-dim); line-height: 1.5; }
#eco-smith .tp-result .old { color: #8f7f66; text-decoration: line-through; }
#eco-smith .tp-result .new { color: #aee08a; }
#eco-smith .tp-block { color: #e8b060; font-style: italic; font-size: 12.5px; }
.inv-item.eco-anvil { box-shadow: 0 0 0 2px #ff9a3a, inset 0 0 18px rgba(255,140,50,.55), 0 0 12px rgba(255,120,40,.6); }
`;

const LINES = [
  'Bring me iron. The fire does the talking.',
  'Broken things can be mended. Most of them.',
  'Hold still and let the hammer think.',
  'My boy swung his first blade on this anvil. Make yours count.',
];
const RC = { common: '#c8c0b0', magic: '#6f8dff', rare: '#ffd54a', legendary: '#ff8a2a', unique: '#d9b46a' };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export class BlacksmithPanel {
  constructor(host, panel) {
    injectCSS('eco-smith', CSS);
    this.host = host;
    this.panel = panel;
    this.root = panel.root;
    this.sel = null;          // uid of the item on the anvil
    this.affix = 0;           // temper: chosen affix index
    panel.sub.innerHTML = '<b>Hedda Brunnhart</b> — blacksmith';
    this.ledger = makeLedger(G, true);
    this.quote = el('div', { class: 'eco-quote' });
    this.tabs = makeTabs(['Salvage', 'Repair', 'Temper'], (i) => this._tab(i));

    // ---------------------------------------------------------------------------- salvage
    this.anvilS = this._anvil();
    this.salName = el('div', { class: 'bs-selname' });
    this.salYield = el('div', { class: 'bs-yield' });
    this.salBtn = el('button', { class: 'eco-btn big hot', text: 'Salvage', onclick: () => this.salvage() });
    this.bulk = el('div', { class: 'bs-bulk' });
    this.bulkRows = ['common', 'magic', 'rare'].map((r) => {
      const label = el('div', { class: 'r', style: { color: RC[r] } });
      const y = el('div', { class: 'y' });
      const b = el('button', { class: 'eco-btn', text: `Salvage all ${r}`, onclick: () => this.salvageAll(r) });
      this.bulk.append(label, y, b);
      return { r, label, y, b };
    });
    const table = el('div', { class: 'bs-table' }, el('span', { class: 'h', text: 'Rarity' }), el('span', { class: 'h', text: 'Scrap' }), el('span', { class: 'h', text: 'Dust' }), el('span', { class: 'h', text: 'Embers' }));
    for (const [r, s] of Object.entries(SALVAGE)) table.append(el('span', { text: cap(r), style: { color: RC[r] } }), el('span', { text: String(s.scrap) }), el('span', { text: String(s.dust) }), el('span', { text: String(s.embers) }));
    this.pages = [el('div', { class: 'eco-page' },
      el('div', { class: 'eco-row' },
        el('div', { class: 'eco-col bs-left' }, this.anvilS.el, this.salName, this.salYield, this.salBtn),
        el('div', { class: 'eco-col bs-right' },
          el('div', { class: 'eco-h', text: 'Salvage in bulk' }), this.bulk,
          el('div', { class: 'eco-note', html: 'Upgrades (<b style="color:#6be05a">▲</b>) are never salvaged in bulk.' }),
          el('div', { class: 'eco-h', text: 'Yields' }), table,
          el('div', { class: 'eco-note', html: 'Item level 20+ and 35+ add a scrap and a dust each. Materials pay for tempering.<br><b>Right-click</b> a bag item or drag it onto the forge.' }))))];

    // ---------------------------------------------------------------------------- repair
    this.rpList = el('div', { class: 'rp-list' });
    this.rpAllPrice = priceTag(0, 0);
    this.rpAll = el('button', { class: 'eco-btn big hot', text: 'Repair all', onclick: () => this.repair('all') });
    this.pages.push(el('div', { class: 'eco-page hidden' },
      el('div', { class: 'eco-h', text: 'Damaged gear' }), this.rpList,
      el('div', { class: 'rp-foot' }, el('div', { class: 'eco-note', html: 'Your gear wears down each time you fall. <b>Broken</b> items give no stats.' }),
        el('div', { style: { display: 'flex', gap: '10px', alignItems: 'center' } }, this.rpAllPrice, this.rpAll))));

    // ---------------------------------------------------------------------------- temper
    this.anvilT = this._anvil();
    this.tpName = el('div', { class: 'bs-selname' });
    this.worn = el('div', { class: 'tp-worn' });
    this.wornEls = EQUIP_SLOTS.map((slot) => {
      const img = el('img', { alt: '' });
      const w = el('div', { class: 'w none', title: SLOT_LABELS[slot] || slot, onclick: () => { const it = G.equipment.get(slot); if (it) this.select(it.uid); } }, img);
      w._img = img; w._slot = slot;
      this.worn.appendChild(w);
      return w;
    });
    this.tpAff = el('div', { class: 'tp-affixes' });
    this.tpCost = el('div', { class: 'tp-cost' });
    this.tpBtn = el('button', { class: 'eco-btn big hot', text: 'Reroll affix', onclick: () => this.reroll() });
    this.tpResult = el('div', { class: 'tp-result' });
    this.pages.push(el('div', { class: 'eco-page hidden' },
      el('div', { class: 'eco-row' },
        el('div', { class: 'eco-col bs-left' }, this.anvilT.el, this.tpName, el('div', { class: 'eco-h', text: 'Worn gear' }), this.worn),
        el('div', { class: 'eco-col bs-right' },
          el('div', { class: 'eco-h', text: 'Choose one affix to reroll' }), this.tpAff,
          el('div', { class: 'tp-cost-wrap' }, this.tpCost),
          el('div', { style: { display: 'flex', justifyContent: 'center' } }, this.tpBtn), this.tpResult,
          el('div', { class: 'eco-note', html: 'The chosen affix becomes a new one of the same kind, rolled at the item\'s level. Other affixes stay. <b>Uniques</b> cannot be tempered.' })))));

    panel.body.append(this.quote, this.ledger.el, this.tabs.el, ...this.pages);
    this.tabs.set(0);
    this._sig = '';
  }

  _anvil() {
    const img = el('img', { class: 'slotimg', alt: '' });
    const empty = el('div', { class: 'empty', html: 'Right-click an item in your bag<br>or drag it onto the forge' });
    const a = el('div', { class: 'bs-anvil' }, img, empty);
    img.addEventListener('mouseenter', () => { const it = this.item(); if (it) G.ui.itemTooltip.show(it, img.getBoundingClientRect(), { context: 'shop', compare: false, hint: '' }); });
    img.addEventListener('mouseleave', () => G.ui.itemTooltip.hide());
    return { el: a, img, empty, uid: null };
  }

  _tab(i) {
    this.pages?.forEach((p, k) => p.classList.toggle('hidden', k !== i));
    this._sig = '';
    this.render();
  }

  /** arg: {tab: 'salvage' | 'repair' | 'temper'} */
  onOpen(arg) {
    this.quote.textContent = `“${LINES[Math.floor(Math.random() * LINES.length)]}”`;
    const t = arg && arg.tab;
    if (t) this.tabs.set(t === 'repair' ? 1 : t === 'temper' || t === 'reroll' ? 2 : 0);
    this._sig = '';
    this.render();
  }

  /** The item on the anvil (null when it left the bag / equipment). */
  item() {
    if (!this.sel) return null;
    const loc = G.economy.locate(this.sel);
    if (!loc) { this.sel = null; return null; }
    return loc.item;
  }

  select(uid) {
    if (this.sel !== uid) { this.affix = 0; this.tpResult.innerHTML = ''; }
    this.sel = uid;
    G.audio?.play?.('ui_drop');
    this._sig = '';
    this.render();
    return true;
  }

  /** Right-click on a bag item while the forge is open. */
  onBagRightClick(entry) {
    if (!entry || !entry.item) return false;
    if (this.tabs.i === 1) {
      if (G.economy.repairCost(entry.item) > 0) this.repair(entry.item.uid);
      else { G.audio?.play?.('ui_error'); G.ui.toast('That item is in perfect condition', 1.6); }
      return true;
    }
    return this.select(entry.item.uid);
  }

  // -------------------------------------------------------------------------------------------- actions
  _hit(anvil) {
    const a = anvil.el;
    a.classList.remove('hit'); void a.offsetWidth; a.classList.add('hit');
    a.appendChild(el('div', { class: 'flare' }));
    for (let i = 0; i < 18; i++) {
      const s = el('div', { class: 'spark' });
      const ang = -Math.PI * (0.1 + 0.8 * Math.random());
      const d = 50 + Math.random() * 90;
      s.style.setProperty('--dx', Math.round(Math.cos(ang) * d) + 'px');
      s.style.setProperty('--dy', Math.round(Math.sin(ang) * d) + 'px');
      s.style.animationDelay = Math.round(Math.random() * 90) + 'ms';
      a.appendChild(s);
    }
    setTimeout(() => { for (const n of a.querySelectorAll('.spark, .flare')) n.remove(); }, 1000);
  }

  _matsText(m) {
    return ['scrap', 'dust', 'embers'].filter((k) => m[k] > 0).map((k) => `+${m[k]} ${cap(k)}`).join('  ');
  }

  salvage() {
    const it = this.item();
    if (!it) { G.audio?.play?.('ui_error'); G.ui.toast('Put an item on the anvil first', 1.6); return null; }
    if ((it.rarity === 'legendary' || it.rarity === 'unique') && this._confirm !== it.uid) {
      this._confirm = it.uid;
      this.salBtn.textContent = 'Click again to confirm';
      G.audio?.play?.('ui_error');
      setTimeout(() => { if (this._confirm === it.uid) { this._confirm = null; this.salBtn.textContent = 'Salvage'; } }, 2500);
      return null;
    }
    this._confirm = null;
    this.salBtn.textContent = 'Salvage';
    const r = G.economy.salvage(it.uid);
    if (r.ok) {
      this._hit(this.anvilS);
      floatText(this.root, this._matsText(r.mats), this.anvilS.el.offsetLeft + 120, this.anvilS.el.offsetTop + 150);
      this.sel = null;
    }
    this.host.refresh();
    return r;
  }

  salvageAll(rarity) {
    const r = G.economy.salvageAll(rarity);
    if (r.ok) {
      this._hit(this.anvilS);
      floatText(this.root, this._matsText(r.mats), this.anvilS.el.offsetLeft + 120, this.anvilS.el.offsetTop + 150);
      G.ui.toast(`Salvaged ${r.n} ${rarity} item${r.n === 1 ? '' : 's'}`, 2);
      if (this.sel && !G.economy.locate(this.sel)) this.sel = null;
    }
    this.host.refresh();
    return r;
  }

  repair(target) {
    const r = G.economy.repair(target);
    if (r.ok) G.ui.toast(`Repaired ${r.n} item${r.n === 1 ? '' : 's'} for ${r.cost.toLocaleString('en-US')} gold`, 2);
    this._sig = '';
    this.host.refresh();
    return r;
  }

  reroll() {
    const it = this.item();
    if (!it) { G.audio?.play?.('ui_error'); G.ui.toast('Put an item on the anvil first', 1.6); return null; }
    const r = G.economy.reroll(it.uid, this.affix);
    if (r.ok) {
      this._hit(this.anvilT);
      this.tpResult.innerHTML = `<span class="old">${esc(r.before.text)}</span><br>→ <span class="new">${esc(r.after.text)}</span>`;
      this._freshAffix = r.index;
    }
    this._sig = '';
    this.host.refresh();
    return r;
  }

  // ------------------------------------------------------------------------------------------- rendering
  _drawAnvil(a, it) {
    a.empty.style.display = it ? 'none' : '';
    a.img.style.display = it ? '' : 'none';
    if (it && a.uid !== it.uid + it.name) { a.uid = it.uid + it.name; this.host.icons.apply(a.img, it); }
    if (!it) a.uid = null;
  }

  /** Mark the bag item that sits on the anvil (or clear the mark with null). */
  markBag(uid) {
    const bg = G.ui.inventory?.bagGrid;
    if (bg) for (const [u, d] of bg.els) d.classList.toggle('eco-anvil', !!uid && u === uid);
  }

  render() {
    const eco = G.economy;
    if (!eco || !G.character) return;
    this.ledger.render();
    const it = this.item();
    this.markBag(it ? it.uid : null);
    const gold = G.inventory.gold;
    const i = this.tabs.i;
    if (i === 0) {
      this._drawAnvil(this.anvilS, it);
      this.salName.textContent = it ? it.name : '';
      this.salName.style.color = it ? RC[it.rarity] : '';
      const sig = `${it ? it.uid : ''}|${G.inventory.count}`;
      if (sig !== this._sig) {
        this._sig = sig;
        clear(this.salYield);
        if (it) { const m = eco.salvageYield(it); for (const k of ['scrap', 'dust', 'embers']) if (m[k] > 0) this.salYield.appendChild(matChip(k, m[k])); }
        for (const row of this.bulkRows) {
          const list = eco.salvageCandidates(row.r);
          row.label.textContent = `${cap(row.r)} · ${list.length}`;
          const sum = { scrap: 0, dust: 0, embers: 0 };
          for (const x of list) { const m = eco.salvageYield(x); for (const k in sum) sum[k] += m[k]; }
          clear(row.y);
          for (const k of ['scrap', 'dust', 'embers']) if (sum[k] > 0) row.y.appendChild(matChip(k, sum[k]));
          row.b.disabled = !list.length;
        }
      }
      const equipped = it && G.economy.locate(it.uid)?.where === 'equip';
      this.salBtn.disabled = !it || equipped;
      this.salBtn.title = equipped ? 'Take it off before salvaging it' : '';
    } else if (i === 1) {
      const dmg = eco.damaged();
      const sig = dmg.map((d) => `${d.item.uid}:${d.item.durability}:${d.cost}`).join(',') + '|' + gold;
      if (sig !== this._sig) {
        this._sig = sig;
        clear(this.rpList);
        if (!dmg.length) this.rpList.appendChild(el('div', { class: 'eco-note', style: { marginTop: '40px' }, text: 'Everything you carry is in good repair.' }));
        for (const d of dmg) {
          const img = el('img', { alt: '' });
          this.host.icons.apply(img, d.item);
          const f = Math.max(0, d.item.durability) / d.item.maxDurability;
          const bar = el('div', { class: 'rp-bar' + (d.item.durability <= 0 ? ' broken' : '') }, el('i', { style: { width: Math.round(f * 100) + '%' } }));
          const row = el('div', { class: 'rp-row' }, img,
            el('div', { class: 'tx' }, el('div', { class: 'nm', text: d.item.name, style: { color: RC[d.item.rarity] } }),
              el('div', { class: 'wh', text: `${d.where === 'equip' ? 'Worn · ' + (SLOT_LABELS[d.slot] || d.slot) : 'In your bag'} · durability ${Math.max(0, d.item.durability)}/${d.item.maxDurability}` }), bar),
            priceTag(d.cost, gold), el('button', { class: 'eco-btn', text: 'Repair', onclick: () => this.repair(d.item.uid) }));
          img.addEventListener('mouseenter', () => G.ui.itemTooltip.show(d.item, img.getBoundingClientRect(), { context: 'shop', compare: false, hint: '' }));
          img.addEventListener('mouseleave', () => G.ui.itemTooltip.hide());
          this.rpList.appendChild(row);
        }
        const total = eco.repairAllCost();
        setPrice(this.rpAllPrice, total, gold);
        this.rpAll.disabled = !dmg.length;
      }
    } else {
      this._drawAnvil(this.anvilT, it);
      this.tpName.textContent = it ? it.name : '';
      this.tpName.style.color = it ? RC[it.rarity] : '';
      for (const w of this.wornEls) {
        const wi = G.equipment.get(w._slot);
        w.classList.toggle('none', !wi);
        w.classList.toggle('on', !!(wi && it && wi.uid === it.uid));
        const key = wi ? wi.uid + wi.name : '';
        if (w._key !== key) { w._key = key; if (wi) this.host.icons.apply(w._img, wi); else w._img.removeAttribute('src'); }
      }
      const m = G.materials;
      const sig = `${it ? it.uid + it.name + JSON.stringify(it.affixes) : ''}|${this.affix}|${gold}|${m.scrap}|${m.dust}|${m.embers}`;
      if (sig !== this._sig) {
        this._sig = sig;
        clear(this.tpAff); clear(this.tpCost);
        const block = it ? eco.rerollBlock(it) : 'Put an item on the anvil — from your bag or your worn gear';
        if (block) {
          this.tpAff.appendChild(el('div', { class: 'tp-block', text: block }));
          this.tpBtn.disabled = true;
        } else {
          if (this.affix >= it.affixes.length) this.affix = 0;
          it.affixes.forEach((a, k) => {
            const row = el('div', { class: 'tp-aff' + (k === this.affix ? ' on' : '') + (k === this._freshAffix ? ' fresh' : ''), onclick: () => { this.affix = k; this._freshAffix = -1; this.render(); } },
              el('span', { class: 'dot' }), el('span', { text: affixText(a) }));
            this.tpAff.appendChild(row);
          });
          this._freshAffix = -1;
          const c = eco.rerollCost(it);
          this.tpCost.append(el('span', { class: 'eco-h', style: { margin: 0 }, text: 'Cost' }), priceTag(c.gold, gold));
          for (const k of ['scrap', 'dust', 'embers']) if (c[k] > 0) this.tpCost.appendChild(matChip(k, c[k], m[k] | 0));
          this.tpBtn.disabled = false;
        }
      }
    }
  }
}

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }
