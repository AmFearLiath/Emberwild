// Merchant panel (Brief #85, #86, #87): Mirela Sorn's stall, left of the bag. Tabs:
//  • Wares    — health potions (+1 to the belt, cap 8), town portal scrolls, a small seeded rotating stock (click to buy);
//               sell by dragging a bag item onto the panel or right-clicking it in the bag (price = economy value).
//  • Buy-back — the last items sold, for what she paid.
//  • Gamble   — pick a slot, pay (scales with level), the unknown item is revealed: silhouette → rarity flash → item.
import { G } from '../../core/G.js';
import { el, injectCSS } from '../dom.js';
import { ShopGrid } from './shopGrid.js';
import { priceTag, setPrice, makeLedger, makeTabs, floatText } from './style.js';
import { GAMBLE_OPTIONS, GAMBLE_ODDS } from '../../data/economy.js';
import { sellValue } from '../../items/economy.js';
import { itemSize } from '../../inventory/grid.js';

const CSS = `
#eco-merchant .mc-stock { flex: none; }
#eco-merchant .mc-side { width: 238px; flex: none; }
#eco-merchant .mc-side .eco-card { display: grid; grid-template-columns: 44px 1fr auto; grid-template-rows: auto auto; gap: 2px 10px; align-items: center; }
#eco-merchant .mc-side .eco-card .ic { grid-row: 1 / 3; }
#eco-merchant .mc-side .eco-card .nm { grid-column: 2 / 4; white-space: nowrap; font-size: 13px; }
#eco-merchant .mc-side .eco-card .eco-btn { padding: 6px 10px; }
#eco-merchant .mc-sell { margin-top: 2px; padding: 12px 10px; text-align: center; border: 1px dashed rgba(200,140,80,.45); border-radius: 3px;
  background: radial-gradient(ellipse at 50% 40%, rgba(120,70,20,.22), rgba(0,0,0,.3)); }
#eco-merchant .mc-sell .t { font-family: var(--font-display); font-size: 12.5px; letter-spacing: .18em; text-transform: uppercase; color: #e8c890; margin-bottom: 4px; }
#eco-merchant .mc-sell .d { font-size: 12px; color: var(--parch-dim); line-height: 1.4; }
#eco-merchant .mc-sell .last { margin-top: 6px; font-size: 12px; color: #c9b48c; min-height: 16px; }
#eco-merchant .mc-foot { display: flex; justify-content: space-between; align-items: center; margin: 8px 2px 0; font-size: 12px; color: #8f7f66; font-style: italic; }
#eco-merchant .gm-opts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; width: 448px; flex: none; }
#eco-merchant .gm-opt { display: flex; align-items: center; gap: 7px; padding: 5px 7px; cursor: pointer; border: 1px solid rgba(160,110,60,.4); border-radius: 2px; text-align: left;
  background: linear-gradient(180deg, rgba(40,28,18,.85), rgba(14,10,8,.9)); box-shadow: inset 0 1px 0 rgba(255,220,170,.06); color: var(--parch); font: inherit; }
#eco-merchant .gm-opt:hover:not(:disabled) { border-color: var(--ember); box-shadow: 0 0 10px var(--ember-glow); }
#eco-merchant .gm-opt:disabled { opacity: .5; cursor: default; }
#eco-merchant .gm-opt .gl { width: 34px; height: 40px; flex: none; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,.45); border: 1px solid #2a2018; }
#eco-merchant .gm-opt .gl img { max-width: 32px; max-height: 38px; object-fit: contain; }
#eco-merchant .gm-opt .lb { font-size: 12.5px; line-height: 1.2; color: #e8d8b8; }
#eco-merchant .gm-stage { position: relative; width: 236px; height: 318px; flex: none; overflow: hidden; border: 1px solid #5a3e24; border-radius: 3px;
  background: radial-gradient(ellipse at 50% 46%, rgba(70,40,20,.5), rgba(8,6,5,.95) 72%); box-shadow: inset 0 0 30px #000, 0 2px 10px rgba(0,0,0,.7); }
#eco-merchant .gm-stage::before { content: ""; position: absolute; left: 50%; bottom: 66px; width: 150px; height: 24px; transform: translateX(-50%); border-radius: 50%;
  background: radial-gradient(ellipse, rgba(255,150,60,.28), rgba(0,0,0,0) 70%); }
#eco-merchant .gm-glow { position: absolute; left: 50%; top: 42%; width: 10px; height: 10px; border-radius: 50%; transform: translate(-50%, -50%); opacity: 0;
  background: radial-gradient(circle, var(--rc, #fff) 0%, rgba(0,0,0,0) 70%); }
#eco-merchant .gm-imgs { position: absolute; left: 0; right: 0; top: 30px; height: 200px; display: flex; align-items: center; justify-content: center; }
#eco-merchant .gm-imgs img { position: absolute; max-width: 150px; max-height: 190px; object-fit: contain; opacity: 0; }
#eco-merchant .gm-q { position: absolute; left: 0; right: 0; top: 96px; text-align: center; font-family: var(--font-display); font-size: 64px; color: rgba(200,150,90,.22);
  text-shadow: 0 0 20px rgba(255,140,40,.2); }
#eco-merchant .gm-name { position: absolute; left: 8px; right: 8px; bottom: 40px; text-align: center; font-family: var(--font-display); font-size: 15px; letter-spacing: .04em;
  color: var(--rc, #ddd); text-shadow: 0 0 12px var(--rc, transparent), 0 1px 2px #000; opacity: 0; }
#eco-merchant .gm-type { position: absolute; left: 8px; right: 8px; bottom: 20px; text-align: center; font-size: 12px; color: var(--parch-dim); opacity: 0; }
#eco-merchant .gm-stage.veil .gm-q { display: none; }
#eco-merchant .gm-stage.veil .gm-sil { opacity: 1; animation: gmVeil .9s ease-in-out both; }
#eco-merchant .gm-stage.flash .gm-sil { opacity: 1; filter: brightness(3) drop-shadow(0 0 16px var(--rc)); }
#eco-merchant .gm-stage.flash .gm-glow { animation: gmFlash .55s ease-out both; }
#eco-merchant .gm-stage.flash .gm-q, #eco-merchant .gm-stage.show .gm-q { display: none; }
#eco-merchant .gm-stage.show .gm-item { opacity: 1; animation: gmPop .5s cubic-bezier(.2,1.6,.4,1) both; filter: drop-shadow(0 0 14px var(--rc)) drop-shadow(0 6px 8px rgba(0,0,0,.8)); cursor: help; pointer-events: auto; }
#eco-merchant .gm-stage.show .gm-name, #eco-merchant .gm-stage.show .gm-type { opacity: 1; transition: opacity .3s; }
#eco-merchant .gm-stage.show .gm-glow { opacity: .55; width: 220px; height: 220px; animation: gmPulse 2.4s ease-in-out infinite; }
@keyframes gmVeil { 0% { transform: scale(.7); opacity: 0; filter: blur(6px); } 40% { opacity: 1; filter: blur(0); } 70% { transform: scale(1.03) rotate(-2deg); } 100% { transform: scale(1) rotate(2deg); } }
@keyframes gmFlash { 0% { width: 10px; height: 10px; opacity: 1; } 60% { opacity: 1; } 100% { width: 420px; height: 420px; opacity: 0; } }
@keyframes gmPop { 0% { transform: scale(.4); } 100% { transform: scale(1); } }
@keyframes gmPulse { 50% { opacity: .3; } }
#eco-merchant .gm-info { font-size: 12px; color: #8f7f66; margin-top: 8px; line-height: 1.45; }
#eco-merchant .gm-info b { font-weight: 400; }
#eco-merchant .bb-side { width: 238px; flex: none; }
`;

const LINES = [
  'Coin first, questions never. The withering takes the curious.',
  'Knock twice on the counter, love. It keeps the dead from haggling.',
  'Every sealed parcel holds a fortune or a curse. I sell both at a fair price.',
  'Potions, scrolls, a blade with a past. Mind the price; the past is free.',
];
const RC = { common: '#c8c0b0', magic: '#6f8dff', rare: '#ffd54a', legendary: '#ff8a2a', unique: '#d9b46a' };
const GLYPH = {
  weapon1h: 'wpn_sword1h_b', weapon2h: 'wpn_axe2h_b', offhand: 'shield_b', helm: 'helm_b', chest: 'chest_d', shoulders: 'shoulder_c',
  gloves: 'drop_gloves', boots: 'drop_boots', belt: 'drop_belt', ring: 'drop_ring', amulet: 'drop_amulet',
};
const GLYPH_SIZE = { weapon1h: [1, 3], weapon2h: [2, 4], offhand: [2, 3], chest: [2, 3], belt: [2, 1], ring: [1, 1], amulet: [1, 1] };

export class MerchantPanel {
  constructor(host, panel) {
    injectCSS('eco-merchant', CSS);
    this.host = host;
    this.panel = panel;
    this.root = panel.root;
    const eco = G.economy;
    const icons = host.icons;
    panel.sub.innerHTML = '<b>Tamsin Weel</b> — merchant &amp; gambler';
    this.ledger = makeLedger(G, false);
    this.quote = el('div', { class: 'eco-quote' });
    this.tabs = makeTabs(['Wares', 'Buy-back', 'Gamble'], (i) => this._tab(i));

    // ---------------------------------------------------------------------------- wares
    this.stock = new ShopGrid({
      grid: eco.stockGrid, cell: 44, kind: 'shop', icons, drag: host.drag, context: 'shop',
      price: (it) => eco.stockPrice(it), onPick: (e) => this.buyItem(e),
      hint: (it) => `Click: buy for ${eco.stockPrice(it).toLocaleString('en-US')} gold`,
    });
    this.potion = this._consumable(
      G.t ? G.t('merchant.health_potion', 'Heiltrank') : 'Heiltrank',
      'Stellt sofort 35% Leben wieder her, weitere 25% über 3 s [Taste Q].',
      'drop_potion',
      () => this.buy('potion')
    );
    this.scroll = this._consumable(
      G.t ? G.t('merchant.portal_scroll', 'Teleportrolle') : 'Teleportrolle',
      'Öffnet ein blaues Stadtportal zurück nach Hallstein [Taste T].',
      'drop_scroll',
      () => this.buy('scroll')
    );
    this.lastSold = el('div', { class: 'last' });
    this.sellBox = el('div', { class: 'mc-sell' },
      el('div', { class: 't', text: 'Verkaufen' }),
      el('div', { class: 'd', html: 'Ziehe Gegenstände hierher oder <b>Rechtsklick</b> im Beutel zum Verkaufen.' }),
      this.lastSold,
      this.sellCommon = el('button', { class: 'eco-btn', style: { marginTop: '8px' }, text: 'Alle gewöhnlichen verkaufen', onclick: () => this.sellAll('common') }));
    this.foot = el('div', { class: 'mc-foot' });
    this.pages = [
      el('div', { class: 'eco-page' },
        el('div', { class: 'eco-row' },
          el('div', { class: 'eco-col mc-stock' }, el('div', { class: 'eco-h', text: 'Waren — Klick zum Kaufen' }), this.stock.el, this.foot),
          el('div', { class: 'eco-col mc-side' }, el('div', { class: 'eco-h', text: 'Vorräte & Rollen' }), this.potion.el, this.scroll.el, this.sellBox))),
    ];

    // ---------------------------------------------------------------------------- buy-back
    this.bb = new ShopGrid({
      grid: eco.buybackGrid, cell: 44, kind: 'buyback', icons, drag: host.drag, context: 'shop',
      price: (it) => this._bbPrice(it), onPick: (e) => this.buyBack(e),
      hint: (it) => `Click: buy back for ${this._bbPrice(it).toLocaleString('en-US')} gold`,
    });
    this.bbNote = el('div', { class: 'eco-note' });
    this.pages.push(el('div', { class: 'eco-page hidden' },
      el('div', { class: 'eco-row' },
        el('div', { class: 'eco-col' }, el('div', { class: 'eco-h', text: 'Sold recently' }), this.bb.el),
        el('div', { class: 'eco-col bb-side' }, el('div', { class: 'eco-h', text: 'Buy-back' }), this.bbNote))));

    // ---------------------------------------------------------------------------- gamble
    this.opts = GAMBLE_OPTIONS.map((o) => {
      const img = el('img', { alt: '' });
      const [w, h] = GLYPH_SIZE[o.id] || [2, 2];
      icons.silhouette(GLYPH[o.id], w, h).then((url) => { if (url) img.src = url; });
      const price = priceTag(0, 0);
      const b = el('button', { class: 'gm-opt', dataset: { slot: o.id }, onclick: () => this.gamble(o.id) },
        el('div', { class: 'gl' }, img), el('div', {}, el('div', { class: 'lb', text: o.label }), price));
      b._price = price; b._id = o.id;
      return b;
    });
    this.stage = el('div', { class: 'gm-stage' },
      el('div', { class: 'gm-glow' }),
      el('div', { class: 'gm-imgs' }, this.sil = el('img', { class: 'gm-sil', alt: '' }), this.revImg = el('img', { class: 'gm-item', alt: '' })),
      el('div', { class: 'gm-q', text: '?' }),
      this.revName = el('div', { class: 'gm-name' }), this.revType = el('div', { class: 'gm-type' }));
    this.revImg.addEventListener('mouseenter', () => { if (this.revealed && this.stage.classList.contains('show')) G.ui.itemTooltip.show(this.revealed, this.revImg.getBoundingClientRect(), { context: 'shop', hint: 'In your inventory' }); });
    this.revImg.addEventListener('mouseleave', () => G.ui.itemTooltip.hide());
    this.gmInfo = el('div', { class: 'gm-info' });
    const odds = Object.entries(GAMBLE_ODDS).map(([r, p]) => `<b style="color:${RC[r]}">${r[0].toUpperCase() + r.slice(1)} ${Math.round(p * 100)}%</b>`).join(' · ');
    this.pages.push(el('div', { class: 'eco-page hidden' },
      el('div', { class: 'eco-row' },
        el('div', { class: 'eco-col' }, el('div', { class: 'eco-h', text: 'Choose a mystery item' }), el('div', { class: 'gm-opts' }, ...this.opts),
          this.gmInfo, el('div', { class: 'gm-info', html: `Odds: ${odds}` })),
        el('div', { class: 'eco-col' }, el('div', { class: 'eco-h', text: 'Revealed' }), this.stage))));

    panel.body.append(this.quote, this.ledger.el, this.tabs.el, ...this.pages);
    this.tabs.set(0);
    this._timers = [];
  }

  _consumable(name, desc, model, onBuy) {
    const img = el('img', { class: 'ic', alt: '' });
    this.host.icons.request(model, null, 1, 1, (e) => { if (e.url) img.src = e.url; });
    const price = priceTag(0, 0);
    const count = el('div', { class: 'ct' });
    const btn = el('button', { class: 'eco-btn', text: G.t ? G.t('merchant.buy', 'Kaufen') : 'Kaufen', onclick: onBuy });
    const card = el('div', { class: 'eco-card', title: desc }, img,
      el('div', { class: 'nm', text: name }), el('div', { class: 'tx' }, count, price), btn);
    return { el: card, price, count, btn };
  }

  _tab(i) {
    this.pages?.forEach((p, k) => p.classList.toggle('hidden', k !== i));
    this.render();
  }

  _bbPrice(item) {
    const b = G.economy.buybackList().find((x) => x.item.uid === item.uid);
    return b ? b.price : sellValue(item);
  }

  /** arg: {tab: 'buy' | 'wares' | 'buyback' | 'gamble'} (dialogue services pass it). */
  onOpen(arg) {
    G.economy.stock();
    this.quote.textContent = `“${LINES[Math.floor(Math.random() * LINES.length)]}”`;
    const t = arg && arg.tab;
    const want = t === 'gamble' ? 2 : t === 'buyback' ? 1 : t ? 0 : (this.tabs.i || 0);
    this.tabs.set(want);
    this.host.preloadIcons(G.economy.stock().map((e) => e.item));
  }

  // -------------------------------------------------------------------------------------------- actions
  buy(kind) {
    const r = G.economy.buy(kind);
    if (r.ok) {
      const card = kind === 'potion' ? this.potion.el : this.scroll.el;
      floatText(this.root, `+${r.n} ${kind === 'potion' ? 'Potion' : 'Scroll'}`, card.offsetLeft + card.offsetWidth / 2 + 8, card.offsetTop + 70);
    }
    this.render();
    return r;
  }

  buyItem(entry) {
    const r = G.economy.buy({ uid: entry.item.uid });
    if (r.ok) G.ui.toast(`Bought ${r.item.name} for ${r.cost.toLocaleString('en-US')} gold`, 2);
    this.host.refresh();
    return r;
  }

  buyBack(entry) {
    const r = G.economy.buyback(entry.item.uid);
    if (r.ok) G.ui.toast(`Bought back ${r.item.name}`, 2);
    this.host.refresh();
    return r;
  }

  /** Sell (from the bag by uid, or a loose item dropped from the cursor). */
  sell(itemOrUid, loose = false) {
    const r = G.economy.sell(itemOrUid, { loose });
    if (r.ok) {
      this.lastSold.textContent = `Sold ${r.item.name} · +${r.price.toLocaleString('en-US')} gold`;
      floatText(this.root, `+${r.price.toLocaleString('en-US')} gold`, this.sellBox.offsetLeft + this.sellBox.offsetWidth / 2 + 8, this.sellBox.offsetTop + 60);
    }
    this.host.refresh();
    return r;
  }

  sellAll(rarity) {
    const r = G.economy.sellAll(rarity);
    if (r.ok) {
      this.lastSold.textContent = `Sold ${r.n} ${rarity} item${r.n === 1 ? '' : 's'} · +${r.gold.toLocaleString('en-US')} gold`;
      floatText(this.root, `+${r.gold.toLocaleString('en-US')} gold`, this.sellBox.offsetLeft + this.sellBox.offsetWidth / 2 + 8, this.sellBox.offsetTop + 60);
    }
    this.host.refresh();
    return r;
  }

  gamble(slot) {
    if (this._revealing) return null;
    const r = G.economy.gamble(slot);
    if (!r.ok) { this.render(); return r; }
    this.reveal(r.item);
    this.host.refresh();
    // keep the new bag item veiled until the reveal finishes (no spoiler next door)
    const be = G.ui.inventory?.bagGrid?.elementOf(r.item.uid);
    if (be && this._revealing) { be.style.opacity = '0'; this._veiled = be; }
    return r;
  }

  /** Reveal animation: silhouette (0.9 s) → rarity flash (0.35 s) → the item. */
  reveal(item) {
    for (const t of this._timers) clearTimeout(t);
    this._timers = [];
    this.revealed = item;
    this._revealing = true;
    const st = this.stage;
    const s = itemSize(item);
    st.style.setProperty('--rc', RC[item.rarity] || '#fff');
    this.sil.removeAttribute('src');
    this.revImg.removeAttribute('src');
    this.host.icons.silhouette(item.visual?.model, s.w, s.h).then((url) => { if (url && this.revealed === item) this.sil.src = url; });
    this.host.icons.apply(this.revImg, item);
    this.revName.textContent = item.name;
    this.revType.textContent = `${item.rarity[0].toUpperCase() + item.rarity.slice(1)} ${G.items?.typeLabel ? G.items.typeLabel(item) : item.type} · ilvl ${item.ilvl}`;
    st.className = 'gm-stage';
    void st.offsetWidth;
    st.classList.add('veil');
    G.audio?.play?.('ui_gamble_reveal');
    this._timers.push(setTimeout(() => { st.className = 'gm-stage flash'; }, 900));
    this._timers.push(setTimeout(() => {
      st.className = 'gm-stage show';
      this._revealing = false;
      if (item.rarity === 'legendary' || item.rarity === 'unique') G.audio?.play?.(item.rarity === 'unique' ? 'loot_drop_unique' : 'loot_drop_legendary');
      if (this._veiled) { this._veiled.style.opacity = ''; this._veiled = null; }
      G.ui.inventory?.bagGrid?.elementOf(item.uid)?.classList.add('fresh');
      G.ui.toast(`Revealed: ${item.name}`, 2.2);
      this.render();
    }, 1250));
    this.render();
  }

  // ------------------------------------------------------------------------------------------- per frame
  render() {
    const eco = G.economy;
    if (!eco || !G.character) return;
    const gold = G.inventory.gold;
    const P = eco.prices();
    this.ledger.render();
    const i = this.tabs.i;
    if (i === 0) {
      this.stock.render();
      setPrice(this.potion.price, P.potion, gold);
      setPrice(this.scroll.price, P.scroll, gold);
      const pc = eco.potionCount(), cap = eco.potionCap();
      this.potion.count.textContent = `Am Gürtel: ${pc} / ${cap}`;
      this.potion.btn.disabled = pc >= cap;
      this.scroll.count.textContent = `Im Besitz: ${eco.scrolls} / 20`;
      this.scroll.btn.disabled = eco.scrolls >= 20;
      const n = eco.stock().length;
      const nc = eco.salvageCandidates('common').length;
      this.sellCommon.disabled = !nc;
      this.sellCommon.textContent = nc ? `Alle gewöhnlichen (${nc}) verkaufen` : 'Alle gewöhnlichen verkaufen';
      this.foot.textContent = n ? `${n} Gegenstände · Neues Angebot nach nächster Reise` : 'Ausverkauft — Neues Angebot nach nächster Reise';
    } else if (i === 1) {
      this.bb.render();
      const n = eco.buybackList().length;
      this.bbNote.innerHTML = n ? `Tamsin keeps the last <b>${n}</b> item${n === 1 ? '' : 's'} you sold. Click one to buy it back for what she paid.`
        : 'Nothing sold yet. Items you sell appear here for a while — buy them back for what she paid.';
    } else {
      for (const b of this.opts) { setPrice(b._price, P.gamble[b._id], gold); b.disabled = !!this._revealing; }
      this.gmInfo.innerHTML = `Item level <b>${eco.ilvl()}</b> · never common · the item goes straight into your bag.`;
    }
  }
}
