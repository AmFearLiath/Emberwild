// Healer panel: Sister Oda's services — restore life (free), refill the potion belt (first refill free, then the
// merchant's potion price each) and unlearn every talent for gold (G.talents.respec). Its own centred sheet in the same
// wrought-iron frame as the inventory panels.
import { G } from '../../core/G.js';
import { el, injectCSS } from '../dom.js';
import { priceTag, setPrice, makeLedger, floatText } from './style.js';

const CSS = `
#eco-heal-sheet { position: absolute; left: 50%; top: var(--eh-top, 60px); transform: translateX(-50%) scale(var(--eh-s, 1)); transform-origin: 50% 0; z-index: 25; pointer-events: none; }
#eco-heal-sheet.empty { display: none; }
#eco-healer { width: 640px; height: 500px; }
#eco-healer .hl-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 6px 4px 0; }
#eco-healer .hl-card { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 14px 10px 12px; text-align: center; border: 1px solid rgba(160,110,60,.4); border-radius: 3px;
  background: radial-gradient(ellipse at 50% 0%, rgba(255,170,90,.12), rgba(0,0,0,0) 60%), linear-gradient(180deg, rgba(0,0,0,.5), rgba(0,0,0,.25));
  box-shadow: inset 0 1px 0 rgba(255,220,170,.06), inset 0 0 18px rgba(0,0,0,.6); }
#eco-healer .hl-sig { width: 64px; height: 64px; border-radius: 50%; display: flex; align-items: center; justify-content: center; position: relative;
  background: radial-gradient(circle at 50% 40%, var(--c1), var(--c2) 60%, #0a0605 100%); border: 2px solid #7a5532; box-shadow: 0 0 18px var(--cg), inset 0 0 12px rgba(0,0,0,.6); }
#eco-healer .hl-sig::before { content: ""; position: absolute; width: 10px; height: 34px; background: rgba(255,240,210,.85); border-radius: 2px; box-shadow: 0 0 8px rgba(255,220,160,.8); }
#eco-healer .hl-sig::after { content: ""; position: absolute; width: 34px; height: 10px; background: rgba(255,240,210,.85); border-radius: 2px; box-shadow: 0 0 8px rgba(255,220,160,.8); }
#eco-healer .hl-sig.flask::before { width: 20px; height: 26px; top: 26px; border-radius: 4px 4px 10px 10px; background: rgba(255,120,100,.9); }
#eco-healer .hl-sig.flask::after { width: 8px; height: 12px; top: 15px; background: rgba(230,210,180,.85); }
#eco-healer .hl-sig.rune::before { width: 6px; height: 36px; transform: rotate(25deg); }
#eco-healer .hl-sig.rune::after { width: 6px; height: 36px; transform: rotate(-25deg); background: rgba(200,170,255,.85); box-shadow: 0 0 8px rgba(180,150,255,.8); }
#eco-healer .hl-card .nm { font-family: var(--font-display); font-size: 15px; letter-spacing: .08em; color: #f0e2c4; }
#eco-healer .hl-card .ds { font-size: 12.5px; color: var(--parch-dim); line-height: 1.4; min-height: 52px; }
#eco-healer .hl-card .st { font-size: 12.5px; color: #c9b48c; min-height: 17px; }
#eco-healer .hl-card.done { animation: hlDone .8s ease-out; }
@keyframes hlDone { 0% { box-shadow: 0 0 30px rgba(255,220,140,.8), inset 0 0 30px rgba(255,200,120,.4); } 100% { } }
`;

const LINES = [
  'The ember still burns in you. Let me tend the rest.',
  'Sit, child of the ash. Nothing here asks for more than you can give.',
  'Every wound is a door the dark tries to open. I close them.',
];

export class HealerPanel {
  constructor(host, panel) {
    injectCSS('eco-healer', CSS);
    this.host = host;
    this.panel = panel;
    this.root = panel.root;
    panel.sub.innerHTML = '<b>Sister Oda</b> — last lay sister of the Ember Order';
    this.quote = el('div', { class: 'eco-quote' });
    this.ledger = makeLedger(G, false);
    this.heal = this._card('Restore Life', 'Mends every wound and cleanses lingering afflictions.', '#ffd0a0', '#a04a20', 'rgba(255,170,90,.4)', '', 'Be healed', () => this.doHeal());
    this.refill = this._card('Refill Potions', 'Fills your belt with health potions.', '#ff9a8a', '#801a10', 'rgba(255,80,60,.4)', 'flask', 'Refill', () => this.doRefill());
    this.respec = this._card('Unlearn Talents', 'Forget every talent and regain all points.', '#d8c8ff', '#3a2a80', 'rgba(150,120,255,.4)', 'rune', 'Unlearn', () => this.doRespec());
    panel.body.append(this.quote, this.ledger.el, el('div', { class: 'hl-cards' }, this.heal.el, this.refill.el, this.respec.el));
    this._confirm = false;
  }

  _card(name, desc, c1, c2, cg, sig, btnText, fn) {
    const st = el('div', { class: 'st' });
    const price = priceTag(0, 0);
    const btn = el('button', { class: 'eco-btn big', text: btnText, onclick: fn });
    const card = el('div', { class: 'hl-card' },
      el('div', { class: 'hl-sig ' + sig, style: { '--c1': c1, '--c2': c2, '--cg': cg } }),
      el('div', { class: 'nm', text: name }), el('div', { class: 'ds', text: desc }), st, price, btn);
    card.style.setProperty('--c1', c1); card.style.setProperty('--c2', c2); card.style.setProperty('--cg', cg);
    return { el: card, st, price, btn, text: btnText };
  }

  _done(card, text) {
    card.el.classList.remove('done'); void card.el.offsetWidth; card.el.classList.add('done');
    if (text) floatText(this.root, text, card.el.offsetLeft + card.el.offsetWidth / 2 + 16, card.el.offsetTop + 120);
  }

  onOpen() {
    this.quote.textContent = `“${LINES[Math.floor(Math.random() * LINES.length)]}”`;
    this._confirm = false;
    this.respec.btn.textContent = this.respec.text;
    this.render();
  }

  doHeal() {
    const r = G.economy.heal();
    if (r.ok) this._done(this.heal, r.healed > 0 ? `+${r.healed} life` : 'Restored');
    this.render();
    return r;
  }

  doRefill() {
    const r = G.economy.refillPotions();
    if (r.ok) this._done(this.refill, `+${r.n} potion${r.n === 1 ? '' : 's'}`);
    this.render();
    return r;
  }

  doRespec(force = false) {
    const T = G.talents;
    if (!force && !this._confirm && T && T.spent && T.spent() > 0 && G.inventory.gold >= G.economy.respecCost()) {
      this._confirm = true;
      this.respec.btn.textContent = 'Confirm';
      setTimeout(() => { this._confirm = false; this.respec.btn.textContent = this.respec.text; }, 3000);
      return null;
    }
    this._confirm = false;
    this.respec.btn.textContent = this.respec.text;
    const r = G.economy.respec();
    if (r.ok) { this._done(this.respec, `${r.n} point${r.n === 1 ? '' : 's'} returned`); G.ui.toast(`Talents forgotten — ${r.n} point${r.n === 1 ? '' : 's'} returned (N)`, 2.5); }
    this.render();
    return r;
  }

  render() {
    const eco = G.economy, p = G.player;
    if (!eco || !G.character) return;
    const gold = G.inventory.gold;
    this.ledger.render();
    const hp = p ? `${Math.round(p.hp)} / ${Math.round(p.maxHp)} life` : '';
    this.heal.st.textContent = hp;
    setPrice(this.heal.price, 0, gold);
    this.heal.btn.disabled = !p || !p.alive;
    const pc = eco.potionCount(), cap = eco.potionCap();
    this.refill.st.textContent = `Belt: ${pc} / ${cap}` + (eco.state().freeRefill ? ' · first refill free' : '');
    setPrice(this.refill.price, eco.refillCost(), gold);
    this.refill.btn.disabled = pc >= cap;
    const spent = G.talents && G.talents.spent ? G.talents.spent() : 0;
    const rc = eco.respecCost();
    this.respec.st.textContent = `${spent} point${spent === 1 ? '' : 's'} spent` + (rc === 0 ? ' · first one free' : '');
    setPrice(this.respec.price, rc, gold);
    this.respec.btn.disabled = !spent;
  }
}
