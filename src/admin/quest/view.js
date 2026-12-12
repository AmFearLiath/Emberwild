// Eine Quest lesbar machen: Ablaufbild und Drehbuch. Für Questakten (packs) und Erzählungen (sagas), beide mit
// Abschnitten { id, kind, obj, say, finds, choices, next, … } in einer Sprache.
import { el, add, clear, tag } from '../kit.js';
import { villager } from '../../data/villagers.js';
import { exits } from '../../quests/packs/engine.js';
import { AREAS, PROVINCE_SPOTS, PERSONS, FOES, THEMES, BONDS, PHASES, DEEDS } from '../../quests/packs/vocab.js';

export const KIND_NAMES = { talk: 'Gespräch', search: 'Suche', use: 'Gegenstand', guard: 'Wache', fight: 'Kampf', hunt: 'Jagd', escort: 'Geleit', reach: 'Weg', node: 'Knoten', deed: 'Tat', wait: 'Warten', branch: 'Weiche', end: 'Ausgang' };
const tone = (k) => ({ guard: 'k-fight', fight: 'k-fight', hunt: 'k-fight', talk: 'k-talk', end: 'k-end', branch: 'k-branch' }[k] || 'k-do');
const W = 208, H = 74, GX = 26, GY = 62;

/** Kanten mit Beschriftung: [ziel, text, art] */
function edges(s) {
  const out = [];
  if (s.kind === 'branch') { s.cases.forEach((c) => out.push([c.next, c.if, 'if'])); out.push([s.next, 'sonst', 'if']); } else {
    const ch = (s.choices || []).filter((c) => !c.ask);
    if (ch.length) ch.forEach((c) => out.push([c.next, c.label, 'wahl'])); else if (s.next) out.push([s.next, '', '']);
    if (s.if) out.push([s.else || s.next, 'übersprungen', 'if']);
    if (s.fail) out.push([s.fail.next, 'gescheitert', 'fail']);
  }
  const by = new Map();
  for (const [to, t, k] of out) { if (!to) continue; const e = by.get(to + k) || { to, kind: k, texts: [] }; if (t) e.texts.push(t); by.set(to + k, e); }
  return [...by.values()];
}

/** Ablaufbild. o: { bad: Map(id → 'fehler'|'warnung'), pick(id), active } */
export function graph(steps, o = {}) {
  const by = new Map(steps.map((s) => [s.id, s])), depth = new Map(), busy = new Set();
  const visit = (id, d) => {                         // längster Weg vom Anfang bestimmt die Zeile
    if (!by.has(id) || busy.has(id) || (depth.get(id) ?? -1) >= d) return;
    depth.set(id, d); busy.add(id);
    for (const n of [...exits(by.get(id)), by.get(id).else].filter(Boolean)) visit(n, d + 1);
    busy.delete(id);
  };
  if (steps[0]) visit(steps[0].id, 0);
  let max = Math.max(0, ...depth.values());
  for (const s of steps) if (!depth.has(s.id)) depth.set(s.id, ++max);     // unerreichbar: unten anhängen
  const rows = [];
  for (const s of steps) (rows[depth.get(s.id)] ||= []).push(s);
  const wide = Math.max(1, ...rows.filter(Boolean).map((r) => r.length)), width = wide * (W + GX) + 60, pos = new Map();
  rows.forEach((r, y) => r.forEach((s, i) => pos.set(s.id, { x: 30 + (width - 60 - r.length * (W + GX) + GX) / 2 + i * (W + GX), y: 14 + y * (H + GY) })));
  const height = rows.length * (H + GY) + 10, NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', width); svg.setAttribute('height', height);
  const box = el('div', { class: 'adm-flow', style: { width: `${width}px`, height: `${height}px` } }, svg);
  for (const s of steps) {
    const a = pos.get(s.id), es = edges(s).filter((e) => pos.has(e.to));
    es.forEach((e, i) => {
      const b = pos.get(e.to), x1 = a.x + (W * (i + 1)) / (es.length + 1), y1 = a.y + H, x2 = b.x + W / 2, y2 = b.y, far = b.y - a.y > H + GY + 4;
      const side = a.x + W / 2 <= width / 2 ? Math.min(a.x, b.x) - 16 - i * 7 : Math.max(a.x, b.x) + W + 16 + i * 7;
      const p = document.createElementNS(NS, 'path');
      const skip = far && rows.slice(depth.get(s.id) + 1, depth.get(e.to)).some((r) => r?.some((m) => { const q = pos.get(m.id), lo = Math.min(x1, x2), hi = Math.max(x1, x2); return q.x < hi + 4 && q.x + W > lo - 4; }));
      p.setAttribute('d', skip ? `M${x1} ${y1} C${x1} ${y1 + 34} ${side} ${y1 + 10} ${side} ${y1 + 56} L${side} ${y2 - 56} C${side} ${y2 - 10} ${x2} ${y2 - 34} ${x2} ${y2}` : `M${x1} ${y1} C${x1} ${y1 + GY * 0.6} ${x2} ${y2 - GY * 0.6} ${x2} ${y2}`);
      p.setAttribute('class', `e ${e.kind}`); svg.append(p);
      if (e.texts.length) box.append(el('span', { class: `lab ${e.kind}`, title: e.texts.join('\n'), text: e.texts.length > 1 ? `${e.texts.length} Antworten` : e.texts[0], style: { left: `${Math.max(2, x1 - 66)}px`, top: `${y1 + 5 + (i % 2) * 17}px` } }));
    });
  }
  for (const s of steps) {
    const p = pos.get(s.id), bad = o.bad?.get(s.id);
    box.append(el('button', { type: 'button', class: `n ${tone(s.kind)} ${bad || ''} ${o.active === s.id ? 'on' : ''}`, dataset: { id: s.id }, style: { left: `${p.x}px`, top: `${p.y}px`, width: `${W}px`, height: `${H}px` }, onclick: () => { box.querySelector('.n.on')?.classList.remove('on'); box.querySelector(`[data-id="${s.id}"]`).classList.add('on'); o.pick?.(s.id); } },
      el('em', { text: KIND_NAMES[s.kind] || s.kind }), el('b', { text: s.obj || s.title || (s.kind === 'branch' ? 'Weiche nach Merkern' : s.id) })));
  }
  return el('div', { class: 'adm-flowwrap' }, box);
}

// ------------------------------------------------------------------------------------------------ Drehbuch
const names = (o, m) => Object.entries(o || {}).map(([k, v]) => `${m[k] || k} ${v > 0 ? '+' : ''}${v}`).join(', ');
const effect = (e) => {
  if (e.bond) return `Ansehen: ${names(e.bond, BONDS)}`;
  if (e.gold) return `${e.gold > 0 ? '+' : ''}${e.gold} Gold`; if (e.xp) return `${Math.round(e.xp * 100)} % einer Stufe`;
  if (e.flag) return `Weltmerker ${e.flag}`; if (e.fragment) return `Bruchstück „${e.fragment}“`; if (e.item) return `Gegenstand (${e.item.rarity})`;
  if (e.resources) return `Güter: ${names(e.resources, {})}`; if (e.materials) return `Material: ${names(e.materials, {})}`;
  if (e.phase) return `Es wird ${PHASES[e.phase] || e.phase}`; if (e.heal) return 'Heilung'; if (e.shake) return 'Erschütterung'; if (e.toast) return `„${e.toast}“`;
  return JSON.stringify(e);
};
const price = (c) => [c.gold && `${c.gold} Gold`, c.resources && names(c.resources, {}), c.materials && names(c.materials, {})].filter(Boolean).join(', ').replace(/\+/g, '');
const pages = (v, cls = 'say') => [].concat(v || []).map((p) => el('p', { class: cls }, p.if && tag(`wenn ${p.if}`, 'if'), typeof p === 'string' ? p : p.t));
const chips = (o) => { const l = [...[].concat(o.set || []).map((f) => tag(`merkt: ${f}`)), ...[].concat(o.do || []).map((e) => tag(effect(e), 'fx')), o.cost && tag(`kostet ${price(o.cost)}`, 'cost')].filter(Boolean); return l.length ? el('div', { class: 'chips' }, l) : null; };

export function placeName(s, ctx = {}) {
  if (s.place && ctx.places) { const p = ctx.places[s.place]; return p ? `${p.name}${s.site ? `, ${PROVINCE_SPOTS[s.site] || s.site}` : ''}` : ''; }
  const at = typeof s.at === 'object' && s.at ? s.at.spot : s.at;
  if (s.pid || s.province) { const p = ctx.provinces?.[s.pid || s.province]; return `${p ? `${p.burg || p.name}` : `Provinz ${s.pid || s.province}`}${at ? `, ${PROVINCE_SPOTS[at] || at}` : ''}`; }
  const a = AREAS[s.area];
  return a ? `${a.name}${s.level ? `, Ebene ${s.level}` : ''}${at ? `, ${a.spots[at]?.de || at}` : ''}` : 'überall';
}
export function personName(who, figures = {}) {
  if (!who) return '';
  if (typeof who === 'object') return who.name || who.id || '';
  const v = /^vil(\d+)_(\w+)$/.exec(who), f = figures[who.replace(/^@/, '')];
  return f?.name || (v && villager(+v[1], v[2])?.name) || PERSONS[who]?.de?.split(/[,.:]/)[0] || who;
}
const foes = (s) => [s.boss && s.boss.name, s.foes?.theme && THEMES[s.foes.theme], s.foes?.mix?.length && s.foes.mix.map((m) => `${m.n} × ${FOES[m.type] || m.type}`).join(', '), s.waves && `${s.waves} Wellen`].filter(Boolean).join(' · ');

/** Ein Abschnitt als Szene. */
export function scene(s, q, ctx = {}) {
  const names_ = q.figures || {};
  return el('article', { class: 'adm-scene', dataset: { id: s.id } },
    el('header', {}, el('span', { class: `dot ${tone(s.kind)}` }), el('b', { text: s.obj || s.title || 'Weiche' }), el('span', { class: 'meta', text: [KIND_NAMES[s.kind], !['end', 'branch'].includes(s.kind) && placeName(s, ctx), s.who && personName(s.who, names_)].filter(Boolean).join(' · ') })),
    s.if && el('p', { class: 'cond', text: `Nur wenn ${s.if}, sonst weiter bei ${s.else || s.next}.` }),
    s.hint && el('p', { class: 'hint', text: `Hinweis: ${s.hint}` }),
    foes(s) && el('p', { class: 'cond', text: `Gegner: ${foes(s)}` }),
    s.kind === 'hunt' && el('p', { class: 'cond', text: `${s.count} × ${FOES[s.target] || s.target}${s.drop ? `, Beute: ${s.drop.name}` : ''}` }),
    s.kind === 'deed' && el('p', { class: 'cond', text: `${s.count || 1} ×: ${DEEDS[s.on]?.de || s.on}` }),
    pages(s.intro, 'narr'), pages(s.text, 'narr'), pages(s.say),
    (s.finds || []).map((f) => el('div', { class: 'find' }, el('b', { text: f.label }), el('p', { text: f.text }), f.clue && el('small', { text: `Spur: ${f.clue}` }))),
    (s.choices || []).map((c) => el('div', { class: `ans${c.ask ? ' ask' : ''}` }, el('p', { class: 'q' }, c.if && tag(`wenn ${c.if}`, 'if'), c.label), pages(c.say), chips(c), !c.ask && c.next && el('small', { text: `weiter: ${(q.steps || q.beats).find((x) => x.id === c.next)?.obj || c.next}` }))),
    (s.cases || []).map((c) => el('p', { class: 'cond', text: `wenn ${c.if}: ${c.next}` })),
    pages(s.done, 'narr'),
    s.fail && el('p', { class: 'cond', text: `Scheitert${s.fail.after ? ` nach ${s.fail.after} Sekunden` : ''}${s.fail.death ? ' beim Tod des Helden' : ''}${s.fail.text ? `: ${s.fail.text}` : ''}` }),
    chips(s));
}

/** Ganzes Drehbuch. */
export function script(q, ctx = {}) {
  const steps = q.steps || q.beats, o = q.offer;
  const say = Array.isArray(o) ? o : o?.say;
  return el('div', { class: 'adm-script' },
    say && el('article', { class: 'adm-scene', dataset: { id: 'angebot' } }, el('header', {}, el('span', { class: 'dot k-talk' }), el('b', { text: 'Angebot' }), el('span', { class: 'meta', text: q.start === 'find' ? `Fundstück · ${q.find.label}` : personName(q.giver, q.figures) })),
      pages(say), el('div', { class: 'ans' }, el('p', { class: 'q', text: o.accept || q.accept || 'Annehmen' }), pages(o.thanks)), o.later && el('div', { class: 'ans' }, el('p', { class: 'q', text: o.later }))),
    steps.map((s) => scene(s, q, ctx)),
    q.echo?.length && el('article', { class: 'adm-scene' }, el('header', {}, el('span', { class: 'dot k-talk' }), el('b', { text: 'Nachhall' }), el('span', { class: 'meta', text: 'was man später darüber sagt' })),
      q.echo.map((e) => [].concat(e.say).map((t) => el('p', { class: 'say' }, tag(personName(e.who, q.figures)), e.if && tag(`wenn ${e.if}`, 'if'), t)))),
    q.traces?.length && el('article', { class: 'adm-scene' }, el('header', {}, el('span', { class: 'dot k-do' }), el('b', { text: 'Bleibt in der Welt' })), q.traces.map((t) => el('div', { class: 'find' }, el('b', { text: t.label }), el('p', { text: t.text }), el('small', { text: placeName(t, ctx) })))));
}

/** Ablaufbild links, gewählter Abschnitt rechts. */
export function flow(q, ctx = {}, o = {}) {
  const steps = q.steps || q.beats, side = el('div', { class: 'adm-flowside' });
  const pick = (id) => { clear(side); add(side, scene(steps.find((s) => s.id === id), q, ctx)); side.scrollTop = 0; };
  const first = o.active || steps[0]?.id;
  if (first) pick(first);
  return el('div', { class: 'adm-flowgrid' }, graph(steps, { ...o, active: first, pick }), side);
}
