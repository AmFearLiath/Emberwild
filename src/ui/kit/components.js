// Arkanes UI-Kit, Bausteine: kleine DOM-Fabriken, die jedes Fenster und jede Anzeige wiederverwenden kann. Jede gibt
// { el, … } mit einer schmalen Schnittstelle zurück; Werte werden nur geschrieben, wenn sie sich wirklich ändern.
// Aussehen: src/ui/kit/kit.css (Klassen .ewk-*), Bilder: src/ui/kit/art.js.
//
//   gauge({ kind, anchor, label })      flüssige Leiste mit Schadensschleppe und Glutperle   → set(frac, text), low(on)
//   slot({ size, key, round })          Fertigkeits- / Verbrauchsplatz mit Abklingschleier   → icon(), cooldown(), count(), …
//   medallion({ size, runes, seed })    runder Rahmen mit drehendem Runenkreis und Fortschrittsring → ring(frac)
//   banner({ tone, glyph })             Ereignistafel (Kopf, Titel, Zeilen, Fortschritt, Fuß) → title(), line(), progress()
//   roots(opts) / runeStrip(n) / divider() / plaque(text)
import { el } from '../dom.js';
import { rootsSVG, runeSVG, runeRingSVG, glyphSVG, rng } from './art.js';

const clamp01 = (v) => (v > 1 ? 1 : v < 0 || !Number.isFinite(v) ? 0 : v);

// ------------------------------------------------------------------------------------------------ Leiste
/**
 * Flüssige Leiste. kind: hp | mp | rage | essence | xp | ally | energy | event.
 * anchor: 'left' füllt von links, 'right' von rechts (gespiegelte Flügel), 'center' wächst zu beiden Seiten.
 * Abnahme: die helle Schleppe bleibt kurz stehen und rinnt dann nach; Zunahme: die Schleppe springt sofort mit.
 */
export function gauge({ kind = 'hp', anchor = 'left', label = true, cls = '' } = {}) {
  const fill = el('i', { class: 'ewk-g-fill' }, el('s', { class: 'ewk-g-flow' }));
  const trail = el('i', { class: 'ewk-g-trail' });
  const bead = el('b', { class: 'ewk-g-bead' });
  const txt = label ? el('span', { class: 'ewk-g-txt' }) : null;
  const root = el('div', { class: `ewk-gauge k-${kind} a-${anchor} ${cls}`.trim() },
    el('div', { class: 'ewk-g-track' }, trail, fill, bead), txt);
  let f = -1, tf = -1, t = '', lowOn = false, trailTimer = 0;
  const clip = (v) => {
    const p = ((1 - v) * 100).toFixed(2);
    if (anchor === 'right') return `inset(0 0 0 ${p}%)`;
    if (anchor === 'center') { const h = ((1 - v) * 50).toFixed(2); return `inset(0 ${h}% 0 ${h}%)`; }
    return `inset(0 ${p}% 0 0)`;
  };
  const setTrail = (v) => { tf = v; trail.style.clipPath = clip(v); };
  return {
    el: root, fill, trail, bead, txt,
    /** frac 0..1, text optional (nur bei Änderung geschrieben) */
    set(frac, text) {
      const v = Math.round(clamp01(frac) * 1000) / 1000;
      if (v !== f) {
        const drop = f >= 0 && v < f - 0.002;
        f = v;
        fill.style.clipPath = clip(v);
        bead.style.left = anchor === 'right' ? `${((1 - v) * 100).toFixed(2)}%` : anchor === 'center' ? '50%' : `${(v * 100).toFixed(2)}%`;
        root.classList.toggle('empty', v <= 0.001);
        root.classList.toggle('full', v >= 0.999);
        if (drop) {
          root.classList.add('hurt');
          clearTimeout(trailTimer);
          trailTimer = setTimeout(() => { root.classList.remove('hurt'); setTrail(f); }, 420);
        } else if (v > tf || tf < 0) { clearTimeout(trailTimer); setTrail(v); }
      }
      if (txt && text !== undefined && text !== t) { t = text; txt.textContent = text; }
    },
    low(on) { on = !!on; if (on !== lowOn) { lowOn = on; root.classList.toggle('low', on); } },
    kind(k) { root.className = root.className.replace(/\bk-[\w-]+/, `k-${k}`); },
  };
}

// ------------------------------------------------------------------------------------------------ Platz
/**
 * Fertigkeits- oder Verbrauchsplatz (ein <button>). size: 'skill' | 'cons' | 'mini'; round: runde Fassung.
 * Abklingzeit als Kegel-Schleier (nur bei geänderter Zehntelsekunde neu), Taste oben links, Anzahl unten rechts.
 */
export function slot({ size = 'skill', key = '', round = false, rune = 0, cls = '', onClick, onContext } = {}) {
  const img = el('img', { class: 'ewk-s-img', alt: '', draggable: false });
  const empty = el('span', { class: 'ewk-s-empty', html: runeSVG(rune) });
  const veil = el('i', { class: 'ewk-s-cd' });
  const cdTxt = el('span', { class: 'ewk-s-cdt' });
  const keyEl = el('i', { class: 'ewk-s-key', text: key });
  const countEl = el('b', { class: 'ewk-s-count' });
  const lockEl = el('span', { class: 'ewk-s-lock' });
  const root = el('button', {
    type: 'button',
    class: `ewk-slot s-${size}${round ? ' round' : ''} is-empty ${cls}`.trim(),
    onclick: onClick ? (e) => { e.stopPropagation(); onClick(e); } : null,
    oncontextmenu: onContext ? (e) => { e.preventDefault(); e.stopPropagation(); onContext(e); } : null,
  }, el('span', { class: 'ewk-s-well' }), empty, img, veil, cdTxt, keyEl, countEl, lockEl, el('span', { class: 'ewk-s-glint' }));
  let src = '', cdQ = -1, cdMaxQ = -1, cnt = null, st = '';
  const fmt = (s) => (s >= 1 ? String(Math.ceil(s)) : s.toFixed(1));
  const api = {
    el: root, img, keyEl, countEl,
    icon(url) {
      url = url || '';
      if (url === src) return;
      src = url;
      if (url) img.src = url; else img.removeAttribute('src');
      root.classList.toggle('is-empty', !url);
    },
    key(text) { if (keyEl.textContent !== text) keyEl.textContent = text; },
    cooldown(cd, max) {
      const q = cd > 0.05 && max > 0 ? Math.round(cd * 10) : 0;
      const mq = Math.round((max || 0) * 10);
      if (q === cdQ && mq === cdMaxQ) return;
      const was = cdQ;
      cdQ = q; cdMaxQ = mq;
      if (q > 0) {
        root.style.setProperty('--cd', `${Math.min(360, (cd / max) * 360).toFixed(1)}deg`);
        root.classList.add('on-cd');
        cdTxt.textContent = fmt(cd);
      } else {
        root.classList.remove('on-cd');
        cdTxt.textContent = '';
        if (was > 0) api.flash('ready');
      }
    },
    count(n, max) {
      if (n === cnt) return;
      const prev = cnt;
      cnt = n;
      countEl.textContent = n == null ? '' : String(n);
      root.classList.toggle('is-out', n != null && n <= 0);
      if (prev != null && n > prev) api.flash('gain');
      if (max) root.title = `${n} / ${max}`;
    },
    /** Zustände: locked, unaffordable, active, element (Farbe), lock (Text) */
    state({ locked = false, unaffordable = false, active = false, color = '', lock = '' } = {}) {
      const s = `${locked}|${unaffordable}|${active}|${color}|${lock}`;
      if (s === st) return;
      st = s;
      root.classList.toggle('is-locked', locked);
      root.classList.toggle('is-poor', unaffordable && !locked);
      root.classList.toggle('is-active', active);
      if (color) root.style.setProperty('--el', color);
      lockEl.textContent = lock;
    },
    /** kurze Animation: 'cast' | 'ready' | 'gain' | 'deny' */
    flash(kind = 'cast') {
      const c = `fx-${kind}`;
      root.classList.remove(c);
      void root.offsetWidth;
      root.classList.add(c);
      clearTimeout(root._fxT);
      root._fxT = setTimeout(() => root.classList.remove(c), 700);
    },
  };
  return api;
}

// ------------------------------------------------------------------------------------------------ Medaillon
/** Runder Rahmen: Fassung, drehender Runenkreis, Fortschrittsring (conic), Inhalt in der Mitte. */
export function medallion({ size = 'md', runes = 12, seed = 5, cls = '', content = null, title = '', onClick } = {}) {
  const core = el('div', { class: 'ewk-m-core' }, content);
  const root = el('div', {
    class: `ewk-medal m-${size} ${cls}`.trim(),
    title: title || null,
    onclick: onClick || null,
  }, el('div', { class: 'ewk-m-ring' }), el('div', { class: 'ewk-m-runes', html: runeRingSVG({ n: runes, seed }) }), core);
  let rq = -1;
  return {
    el: root, core,
    ring(frac) {
      const q = Math.round(clamp01(frac) * 400);
      if (q === rq) return;
      rq = q;
      root.style.setProperty('--ring', `${(q / 400 * 360).toFixed(1)}deg`);
    },
  };
}

// ------------------------------------------------------------------------------------------------ Tafel
/** Ereignistafel. tone: ember | danger | gold | arcane. Zeilen werden per Schlüssel angelegt und wiederverwendet. */
export function banner({ tone = 'ember', glyph = 'flag', cls = '', id = '' } = {}) {
  const kick = el('div', { class: 'ewk-b-kick' });
  const ttl = el('div', { class: 'ewk-b-title' });
  const lines = el('div', { class: 'ewk-b-lines' });
  const bar = gauge({ kind: 'event', anchor: 'left', label: false });
  const foot = el('div', { class: 'ewk-b-foot' });
  const root = el('div', { id: id || null, class: `ewk-banner t-${tone} ${cls}`.trim() },
    el('div', { class: 'ewk-b-crest', html: glyphSVG(glyph) }),
    el('div', { class: 'ewk-b-body' }, kick, ttl, lines, bar.el, foot),
    el('i', { class: 'ewk-b-edge l' }), el('i', { class: 'ewk-b-edge r' }));
  const rows = new Map();
  const set = (node, v, html) => { if (node._v === v) return; node._v = v; if (html) node.innerHTML = v; else node.textContent = v; };
  return {
    el: root, bar,
    tone(t) { root.className = root.className.replace(/\bt-[\w-]+/, `t-${t}`); },
    kicker(v) { set(kick, v || ''); },
    title(v) { set(ttl, v || ''); },
    /** eine Zeile; html=true erlaubt <b>/<em> aus vertrauenswürdigen Übersetzungen */
    line(key, v, html = false) {
      let n = rows.get(key);
      if (!n) { n = el('div', { class: `ewk-b-line l-${key}` }); rows.set(key, n); lines.append(n); }
      n.classList.toggle('hidden', !v);
      set(n, v || '', html);
    },
    progress(frac) { bar.el.classList.toggle('hidden', frac == null); if (frac != null) bar.set(frac); },
    foot(v, html = false) { set(foot, v || '', html); foot.classList.toggle('hidden', !v); },
  };
}

// ------------------------------------------------------------------------------------------------ Zierrat
/** Wurzelgeflecht als Element (siehe art.js rootsSVG). */
export function roots(opts) {
  return el('div', { class: `ewk-roots-wrap ${opts.wrapCls || ''}`.trim(), html: rootsSVG(opts) });
}

/** Zeile aus n Runen (z. B. auf Leisten eingraviert); jede Rune atmet mit eigener Verzögerung. */
export function runeStrip(n = 8, seed = 11, cls = '') {
  const R = rng(seed);
  const host = el('div', { class: `ewk-runestrip ${cls}`.trim() });
  for (let i = 0; i < n; i++) {
    const s = el('span', { html: runeSVG(Math.floor(R() * 16)) });
    s.style.setProperty('--rd', `${(R() * 4).toFixed(2)}s`);
    host.append(s);
  }
  return host;
}

/** Senkrechter Trenner mit Glutstein. */
export function divider(cls = '') { return el('i', { class: `ewk-divider ${cls}`.trim() }, el('b')); }

/** Titelschild mit Ranken (wie die Fensterköpfe). */
export function plaque(text, cls = '') {
  const t = el('span', { class: 'ewk-plaque-t', text });
  return { el: el('div', { class: `ewk-plaque ${cls}`.trim() }, el('i', { class: 'fl l' }), t, el('i', { class: 'fl r' })), text: t };
}
