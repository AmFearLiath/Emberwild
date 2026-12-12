// Spielregeln: entsteht aus RULES in core/rules.js.
import { RULES, rules, setRule, changedRules } from '../../core/rules.js';
import { el, add, clear, button, card, tag } from '../kit.js';

export default {
  mount(root, ctx) {
    const show = (r) => `${rules[r.id].toLocaleString('de-DE')} ${r.unit}`;
    const draw = () => {
      clear(root);
      const n = changedRules().length;
      ctx.actions(button('Alle auf Vorgabe', () => { for (const r of RULES) setRule(r.id, null); draw(); }, { icon: 'undo', disabled: !n }));
      for (const g of new Set(RULES.map((r) => r.group))) add(root, card(g, RULES.filter((r) => r.group === g).map((r) => {
        const val = el('output', { text: show(r) }), reset = button('', () => { setRule(r.id, null); draw(); }, { icon: 'undo', title: `Vorgabe: ${r.def.toLocaleString('de-DE')} ${r.unit}`, quiet: true });
        const i = el('input', { type: 'range', min: r.min, max: r.max, step: r.step, value: rules[r.id], oninput: () => { setRule(r.id, i.value); val.textContent = show(r); line.classList.toggle('changed', rules[r.id] !== r.def); }, onchange: draw, attrs: { 'aria-label': r.label } });
        const line = el('div', { class: `adm-rule${rules[r.id] !== r.def ? ' changed' : ''}` }, el('div', {}, el('b', { text: r.label }), el('p', { text: r.help })), i, val, reset);
        return line;
      })));
      add(root, el('p', { class: 'adm-hint' }, n ? tag(`${n} geändert`, 'warn') : null, ' Änderungen gelten sofort, auch in einem Spiel, das in einem anderen Fenster dieses Browsers läuft.'));
    };
    draw();
  },
};
