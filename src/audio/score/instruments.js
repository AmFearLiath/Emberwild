// Die Instrumente der Spielmusik. Alle entstehen rechnerisch aus Saite, Bogen, Luftsäule, Stimme, Fell und Metall
// (audio/dsp.js), es gibt keine Klangdateien. Jeder Ton wird einmal im Worker gerechnet (score/worker.js), im Spiel nur
// noch abgespielt und um höchstens zwei Halbtöne verstimmt.
//
//   { id, name, fam, type, range, players, step?, voice(s, f, p, ctx), body?(s, x, p, f), knobs? }
//     type     hold  klingt, solange die Note dauert (Schleife)   ring  verklingt von selbst   kit  Schlagwerk mit Reihen
//     players  übliche Zahl der Spieler; jeder wird einzeln gerechnet (Stimmung, Einsatz und Platz weichen leicht ab)
//     voice    ein Spieler, ein Ton (mono); bei hold endet der Ton bei ctx.len und hat eine Schleife ab ctx.loop
//     body     Resonanz des Korpus über die Summe aller Spieler
// Regler, die in den Ton eingerechnet werden (p): players, bright (Helligkeit), vib (Vibrato), noise (Atem, Bogen, Finger), wide
import { midiHz } from '../dsp.js';
import { thump, burst, crack, metal, wood, boneRattle, chain, taiko, boom, hiss } from '../instruments.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const FAMILIES = { wind: 'Holzbläser', string: 'Streicher', pluck: 'Saiten, gezupft und geschlagen', voice: 'Stimmen', brass: 'Blech und Hörner', bell: 'Glocken und Glas', keys: 'Orgel und Tasten', drum: 'Trommeln und Schlagwerk' };
export const BAKED = { players: [1, 1, 16, 1], bright: [0.5, 0, 1, 0.05], vib: [0.5, 0, 1, 0.05], noise: [0.5, 0, 1, 0.05], wide: [0.6, 0, 1, 0.05] };

// ---------------------------------------------------------------------------------------------- gemeinsame Bausteine
/** Eine Schwingung als Tabelle aus Teiltönen. amp(h, hz) → Stärke. */
function table(s, f, amp, max = 60) {
  const N = 2048, t = new Float32Array(N), top = Math.min(max, Math.floor(s.sr * 0.46 / f));
  for (let h = 1; h <= top; h++) {
    const a = amp(h, h * f); if (Math.abs(a) < 1e-4) continue;
    const ph = s.rand() * TAU, w = TAU * h / N;
    for (let i = 0; i < N; i++) t[i] += a * Math.sin(w * i + ph);
  }
  return t;
}
/**
 * Gehaltener Ton aus zwei Tabellen (weich, hell), die der Anblasdruck mischt. Vibrato setzt verzögert ein. Die Länge der
 * Schleife ist ein Vielfaches von Schwingung und Vibrato, damit sie ohne Bruch läuft (siehe renderNote).
 */
function tone(s, f, ctx, o) {
  const n = ctx.n, out = new Float32Array(n), sr = s.sr, A = table(s, f, o.soft), B = o.hard ? table(s, f, o.hard) : null;
  const vr = ctx.vibRate, vd = o.vib * 0.000578, dly = o.vibAt ?? 0.35, att = o.att ?? 0.1, scoop = o.scoop || 0, tr = (o.trem || 0);
  let ph = s.rand() * 2048;
  for (let i = 0; i < n; i++) {
    const t = i / sr, vk = clamp((t - dly) / 0.5, 0, 1), v = Math.sin(TAU * vr * t);
    const ff = f * (1 + vd * vk * v - scoop * Math.exp(-t / 0.05));
    ph += ff * 2048 / sr; if (ph >= 2048) ph -= 2048;
    const k = ph | 0, fr = ph - k, k2 = (k + 1) & 2047;
    let env = t < att ? Math.sin(t / att * Math.PI / 2) : 1; env *= env;
    let y = A[k] + (A[k2] - A[k]) * fr;
    if (B) { const pr = clamp((o.press ?? 0.5) * env + (o.kick || 0) * Math.exp(-t / 0.12) + 0.08 * vk * v, 0, 1); y += ((B[k] + (B[k2] - B[k]) * fr) - y) * pr; }
    out[i] = y * env * (1 + tr * vk * v);
  }
  return out;
}
/** Atem- oder Bogengeräusch um die Frequenz f. */
function breath(s, ctx, f, q, amt, att = 0.03, chiff = 0, kind = 'white') {
  const x = s.noise(ctx.n / s.sr, kind); s.bp(x, Math.min(f, s.sr * 0.42), q);
  for (let i = 0; i < x.length; i++) { const t = i / s.sr; x[i] *= amt * (Math.min(1, t / att) + chiff * Math.exp(-t / 0.035)); }
  return x;
}
const ring = (s, x, o, g = 1) => s.add(x, o, 0, g);

/** Gezupfte oder geschlagene Saite (Wellenleiter mit Dämpfung, genauer Stimmung und Zupfstelle). */
function string(s, f, o) {
  const sr = s.sr, n = s.n(o.dur), out = new Float32Array(n), want = clamp(o.loss ?? 0.35, 0.02, 0.5);
  // Die Höhendämpfung darf den Grundton nicht mit verschlucken (sonst verstummen hohe Saiten sofort)
  const room = Math.min(0.25, 1.4 / (f * o.t60) / (1 - Math.cos(TAU * f / sr))), S = Math.min(want, 0.5 - Math.sqrt(0.25 - room));
  const D = sr / f - S, N = Math.max(2, Math.floor(D - 0.3)), fr = D - N, ap = (1 - fr) / (1 + fr), g = Math.pow(10, -3 / (f * o.t60));
  const line = new Float32Array(N), ex = new Float32Array(N);
  let lp = 0; const br = clamp(o.bright ?? 0.5, 0.03, 1);
  for (let i = 0; i < N; i++) { const u = i / N, w = (s.rand() * 2 - 1) * (o.rough ?? 0.6) + (u < 0.5 ? 1 : -1) * Math.sin(u * TAU) * (1 - (o.rough ?? 0.6)); lp += (w - lp) * br; ex[i] = lp; }
  let m = 0; for (let i = 0; i < N; i++) m += ex[i]; m /= N;
  const pk = Math.max(1, Math.round(N * (o.pos ?? 0.2)));
  for (let i = 0; i < N; i++) line[i] = (ex[i] - m) - (ex[(i + N - pk) % N] - m);
  let k = 0, x1 = 0, a1 = 0, y1 = 0;
  for (let i = 0; i < n; i++) {
    const x = line[k], l = (1 - S) * x + S * x1; x1 = x;
    const y = ap * (l - y1) + a1; a1 = l; y1 = y;
    line[k] = y * g; out[i] = x;
    if (++k >= N) k = 0;
  }
  return out;
}
/** Teiltöne mit Verstimmung (steife Saite, Stab, Glocke). */
const partials = (s, f, dur, list) => s.modal(dur, list.map(([r, a, t, at]) => ({ f: f * r, a, t60: t, at: at || 0, ph: 0 })));
const eq = (s, x, list) => { for (const [f, q, db] of list) s.peak(x, f, q, db); return x; };
const roll = (pow, from = 1) => (h) => (h < from ? 0.2 : 1) / Math.pow(h, pow);
/** Saite klingt tief länger als hoch. */
const ringTime = (f, lo, hi) => clamp(lo * Math.pow(110 / f, 0.45), hi, lo * 1.4);

// ---------------------------------------------------------------------------------------------- Familien
const flute = (o) => (s, f, p, c) => {
  const b = (p.bright - 0.5) * 2, ev = o.even ?? 1;
  const amp = (k) => (h, hz) => (o.h[h - 1] || 0) * (h % 2 ? 1 : ev) * Math.pow(h, b * 0.7 * k) / (1 + Math.pow(hz / 5200, 4));
  const x = tone(s, f, c, { soft: (h, hz) => amp(1)(h, hz) * (h === 1 ? 1 : 0.6), hard: amp(1.4), vib: o.vib * p.vib * 2, vibAt: o.vibAt ?? 0.4, att: o.att, scoop: o.scoop ?? 0.012, trem: 0.1 * p.vib * 2 * (o.trem ?? 1), kick: 0.3 });
  ring(s, x, breath(s, c, f * 2.02, 1.6, o.air * p.noise * 2, 0.06, o.chiff ?? 1.5));
  ring(s, x, breath(s, c, 3200, 0.6, o.air * 0.35 * p.noise * 2, 0.08, 1, 'pink'));
  return x;
};
const bowed = (o) => (s, f, p, c) => {
  // Helmholtz-Bewegung: alle Teiltöne, der Bogenansatz löscht einige aus
  const b = 1.25 - p.bright * 0.55, beta = o.beta ?? 0.11;
  const a = (k) => (h, hz) => Math.abs(Math.sin(Math.PI * h * beta)) / beta / 3 / Math.pow(h, b + k) * (h === 1 ? 0.9 : 1) / (1 + Math.pow(hz / (o.top ?? 6500), 4));
  const x = tone(s, f, c, { soft: a(0.45), hard: a(0), vib: o.vib * p.vib * 2, vibAt: o.vibAt ?? 0.25, att: o.att, scoop: o.scoop ?? 0.004, trem: 0.07 * p.vib * 2, press: o.press ?? 0.6, kick: o.kick ?? 0.3 });
  ring(s, x, breath(s, c, 2400, 0.7, (o.bow ?? 0.07) * p.noise * 2, 0.015, 2.2, 'pink'));
  return x;
};
const VOWEL = { a: [[800, 1], [1150, 0.55], [2850, 0.35], [3500, 0.2]], o: [[430, 1], [800, 0.45], [2700, 0.12], [3300, 0.06]], u: [[330, 1], [700, 0.22], [2600, 0.05]], m: [[260, 1], [900, 0.06], [2200, 0.03]], e: [[480, 1], [1700, 0.4], [2500, 0.3]] };
const sung = (o) => (s, f, p, c) => {
  const F = VOWEL[o.vowel].map(([fr, a]) => [fr * (o.shift ?? 1) * s.j(0.03), a]), b = (p.bright - 0.5) * 1.2;
  const env = (hz) => F.reduce((e, [fr, a], i) => { const w = 70 + i * 45 + fr * 0.05; return e + a / (1 + ((hz - fr) / w) ** 2); }, 0.02);
  const a = (h, hz) => env(hz) / Math.pow(h, 0.75 - b);
  const x = tone(s, f, c, { soft: (h, hz) => a(h, hz) / Math.pow(h, 0.35), hard: a, vib: o.vib * p.vib * 2, vibAt: 0.3, att: o.att, scoop: 0.02, trem: 0.09 * p.vib * 2 });
  const n = s.noise(c.n / s.sr, 'pink'); s.bp(n, F[1][0] * 1.6, 0.8);
  for (let i = 0; i < n.length; i++) x[i] += n[i] * (o.air ?? 0.05) * p.noise * 2 * Math.min(1, i / s.sr / 0.15);
  return x;
};
const brass = (o) => (s, f, p, c) => {
  // Blech wird mit dem Druck heller: der Formant liegt fest, die oberen Teiltöne folgen dem Anstoß
  const b = 0.6 + p.bright * 0.9, g = (k) => (h, hz) => Math.pow(h, 0.35) / (1 + Math.pow(hz / (o.cut * k * b), o.slope ?? 3.4));
  const x = tone(s, f, c, { soft: g(0.6), hard: g(1.5), vib: o.vib * p.vib * 2, vibAt: 0.6, att: o.att, scoop: o.scoop ?? 0.03, trem: 0.05, press: o.press ?? 0.5, kick: o.kick ?? 0.45 });
  ring(s, x, breath(s, c, o.cut * 1.5, 0.8, 0.05 * p.noise * 2, 0.02, 2, 'pink'));
  return o.growl ? s.drive(x, 1 + o.growl) : x;
};
const reed = (o) => (s, f, p, c) => {
  const a = (k) => (h, hz) => { const e = (o.form || []).reduce((q, [fr, w, g]) => q + g / (1 + ((hz - fr) / w) ** 2), 0.12); return e / Math.pow(h, (o.pow ?? 0.5) + k - (p.bright - 0.5) * 0.8) * (h % 2 ? 1 : o.even ?? 1); };
  const x = tone(s, f, c, { soft: a(0.25), hard: a(0), vib: o.vib * p.vib * 2, vibAt: o.vibAt ?? 0.4, att: o.att, scoop: o.scoop ?? 0.015, trem: 0.06, kick: 0.25 });
  return ring(s, x, breath(s, c, 3800, 0.7, 0.025 * p.noise * 2, 0.03, 1.4));
};
const plucked = (o) => (s, f, p) => {
  const t = ringTime(f, o.t60, o.min ?? 0.6), dur = Math.min(o.max ?? 4.5, t * 1.05 + 0.2), x = new Float32Array(s.n(dur));
  for (let k = 0; k < (o.course || 1); k++) {
    const ff = f * (k ? Math.pow(2, (o.course > 2 ? (k - 1) * 2.4 - 1.2 : 2.2) * s.j(0.4) / 1200) : 1) * (k && o.octave && f < 200 ? 2 : 1);
    ring(s, x, string(s, ff, { dur, t60: t * s.j(0.08), loss: o.loss, bright: clamp(o.bright * (0.45 + p.bright * 1.1), 0.03, 1), rough: o.rough, pos: o.pos * s.j(0.06) }), 1 / Math.sqrt(o.course || 1));
  }
  if (o.knock) ring(s, x, burst(s, { dur: 0.05, color: 'pink', bp: o.knock, q: 1.2, t60: 0.02 }), o.knockAmt * p.noise * 2);
  return x;
};
/** Kurz gestrichene oder gezupfte Streicher. */
const shortBow = (o) => (s, f, p) => {
  const n = s.n(o.dur), x = bowed(o)(s, f, p, { n, vibRate: 5.5 });
  for (let i = 0; i < n; i++) { const t = i / s.sr; x[i] *= t < 0.015 ? t / 0.015 : Math.exp(-Math.max(0, t - 0.07) / (o.dur * 0.17)); }
  return x;
};
const struck = (o) => (s, f, p) => {
  const t = (o.t60 ?? 3) * Math.pow(440 / f, o.follow ?? 0.35), dur = Math.min(o.max ?? 5, t * 1.05), b = Math.pow(2, (p.bright - 0.5) * 2.4);
  const x = partials(s, f, dur, o.modes.map(([r, a, k]) => [r, a * (r > 1.5 ? b : 1), t * k]));
  if (o.pair) ring(s, x, partials(s, f * (1 + o.pair), dur, o.modes.map(([r, a, k]) => [r, a * 0.8 * (r > 1.5 ? b : 1), t * k * 0.9])), 0.8);
  if (o.knock) ring(s, x, burst(s, { dur: 0.04, color: 'white', bp: o.knock, q: 1, t60: 0.012 }), (o.knockAmt ?? 0.3) * p.noise * 2);
  return x;
};

// ---------------------------------------------------------------------------------------------- Verzeichnis
const VIOLIN = [[280, 2, 4], [460, 2.5, 4], [1000, 1.4, -3], [2700, 1, 5], [5200, 1, -5]], CELLO = [[110, 2, 3], [220, 2, 4], [420, 2, 2], [900, 1.2, -3], [2000, 1.1, 4]];
const L = [];
const add = (fam, type, id, name, about, range, players, voice, x = {}) => L.push({ fam, type, id, name, about, range, players, voice, ...x });

add('wind', 'hold', 'altfloete', 'Alte Flöte', 'Die Flöte aus der bisherigen Musik, unverändert im Charakter.', [55, 96], 1, (s, f, p, c) => {
  const b = p.bright * 2;
  return tone(s, f, c, { soft: (h) => (h % 2 ? 1 / (h * h) : h === 2 ? 0.25 : 0) * Math.pow(h, (b - 1) * 0.5), vib: 9 * p.vib * 2, vibAt: 0, att: 0.14, trem: 0 });
});
add('wind', 'hold', 'holzfloete', 'Waldflöte', 'Warme Holzflöte mit hörbarem Atem. Die Hauptstimme der Wendelauen.', [55, 91], 1, flute({ h: [1, 0.5, 0.28, 0.09, 0.07, 0.03, 0.02], air: 0.1, vib: 16, att: 0.09 }));
add('wind', 'hold', 'bassfloete', 'Tiefe Flöte', 'Dunkel, hauchig, nah am Ohr.', [43, 76], 1, flute({ h: [1, 0.62, 0.34, 0.16, 0.08, 0.04], air: 0.17, vib: 13, att: 0.13, chiff: 2 }));
add('wind', 'hold', 'blechfloete', 'Hirtenpfeife', 'Helle Pfeife für Tänze und schnelle Läufe.', [67, 103], 1, flute({ h: [1, 0.72, 0.2, 0.16, 0.04], air: 0.06, vib: 9, att: 0.03, scoop: 0.006, chiff: 2 }));
add('wind', 'hold', 'panfloete', 'Rohrflöte', 'Gedeckte Rohre, viel Luft, fast kein Vibrato.', [55, 88], 1, flute({ h: [1, 0.1, 0.36, 0.04, 0.12, 0.02, 0.03], air: 0.26, vib: 7, att: 0.05, scoop: 0.03, chiff: 3 }));
add('wind', 'hold', 'okarina', 'Okarina', 'Rund und einsam, beinahe ein reiner Ton.', [60, 91], 1, flute({ h: [1, 0.07, 0.04, 0.01], air: 0.07, vib: 17, att: 0.07, scoop: 0.025 }));
add('wind', 'hold', 'schalmei', 'Schalmei', 'Näselndes Rohrblatt, trägt über einen ganzen Platz.', [55, 84], 1, reed({ form: [[1150, 380, 1.3], [2700, 700, 0.9], [4200, 900, 0.35]], vib: 14, att: 0.05, pow: 0.25 }));
add('wind', 'hold', 'krummhorn', 'Krummhorn', 'Schnarrend und höfisch.', [43, 72], 1, reed({ form: [[700, 400, 1], [1900, 700, 0.6]], vib: 2, att: 0.04, pow: 0.45, even: 0.55 }));
add('wind', 'hold', 'hirtenhorn', 'Altes Rohr', 'Sanftes tiefes Rohrblatt, klagend.', [48, 79], 1, reed({ form: [[560, 260, 1.4], [1050, 320, 0.7], [2400, 700, 0.18]], vib: 13, att: 0.09, pow: 0.6 }));
add('wind', 'hold', 'sackpfeife', 'Sackpfeife', 'Spielpfeife und zwei Bordune aus demselben Sack.', [57, 84], 1, (s, f, p, c) => reed({ form: [[1250, 500, 1.2], [3100, 800, 0.8]], vib: 3, att: 0.02, pow: 0.15 })(s, f, p, c));

add('string', 'hold', 'fiedel', 'Fiedel', 'Eine einzelne Geige: singend, mit Bogengeräusch.', [55, 96], 1, bowed({ vib: 22, att: 0.08 }), { body: (s, x) => eq(s, x, VIOLIN) });
add('string', 'hold', 'cello', 'Cello', 'Solocello, dunkel und nah.', [36, 72], 1, bowed({ vib: 17, att: 0.11, top: 4200 }), { body: (s, x) => eq(s, x, CELLO) });
add('string', 'hold', 'schluesselfidel', 'Schlüsselfidel', 'Fiedel mit mitschwingenden Saiten: eigener Hall aus Metall.', [55, 88], 1, bowed({ vib: 8, att: 0.06, beta: 0.09, bow: 0.1 }), { body: (s, x, p, f) => { eq(s, x, [[330, 2, 4], [780, 2, 3], [2200, 1, 4]]); const r = s.resonate(x, [1, 1.4983, 2, 2.6697, 3].map((k, i) => ({ f: f * k * (1 + i * 0.0006), a: 0.02, t60: 1.6 }))); return s.add(x, r, 0, 0.9); } });
add('string', 'hold', 'drehleier', 'Drehleier', 'Das Rad schnarrt, die Saiten enden nie.', [48, 79], 1, (s, f, p, c) => {
  const x = bowed({ vib: 1, att: 0.03, beta: 0.07, bow: 0.13, press: 0.9 })(s, f, p, c), sr = s.sr, w = TAU * c.vibRate / 2;
  for (let i = 0; i < x.length; i++) x[i] *= 0.86 + 0.14 * Math.sin(w * i / sr);
  return x;
}, { body: (s, x) => eq(s, x, [[520, 2, 5], [1400, 1.6, 4], [3000, 1, 4]]) });
add('string', 'hold', 'streicher', 'Streicher, hoch', 'Geigen und Bratschen als Gruppe.', [52, 96], 10, bowed({ vib: 15, att: 0.2, bow: 0.04, press: 0.35, kick: 0 }), { body: (s, x) => eq(s, x, VIOLIN) });
add('string', 'hold', 'celli', 'Streicher, tief', 'Celli und Bässe als Gruppe.', [28, 64], 8, bowed({ vib: 11, att: 0.22, top: 3800, bow: 0.04, press: 0.35, kick: 0 }), { body: (s, x) => eq(s, x, CELLO) });
add('string', 'ring', 'streicherkurz', 'Streicher, kurz', 'Abgesetzte Striche für Antrieb und Unruhe.', [33, 88], 8, shortBow({ dur: 0.6, vib: 4, att: 0.008, kick: 0.6, bow: 0.16 }), { body: (s, x, p, f) => eq(s, x, f > 180 ? VIOLIN : CELLO) });
add('string', 'ring', 'pizzicato', 'Streicher, gezupft', 'Viele Finger auf kurzen Saiten.', [33, 84], 8, plucked({ t60: 0.75, min: 0.3, loss: 0.5, bright: 0.28, pos: 0.28, rough: 0.35, knock: 300, knockAmt: 0.2 }), { body: (s, x) => eq(s, x, CELLO) });

add('pluck', 'ring', 'laute', 'Laute', 'Darmsaiten, mit den Fingern gezupft.', [38, 84], 1, plucked({ t60: 2.1, loss: 0.46, bright: 0.42, pos: 0.16, rough: 0.5, course: 2, octave: true, knock: 420, knockAmt: 0.22 }), { body: (s, x) => eq(s, x, [[130, 2, 4], [260, 2, 3], [900, 1, 1], [4200, 1, -5]]) });
add('pluck', 'ring', 'harfe', 'Harfe', 'Weich, lang, mit warmem Grund.', [33, 96], 1, plucked({ t60: 4.2, loss: 0.42, bright: 0.26, pos: 0.42, rough: 0.25, knock: 250, knockAmt: 0.1 }), { body: (s, x) => eq(s, x, [[200, 1.5, 3], [3500, 1, -3]]) });
add('pluck', 'ring', 'leier', 'Leier', 'Sechs trockene Saiten, sehr alt.', [40, 81], 1, plucked({ t60: 1.1, loss: 0.5, bright: 0.5, pos: 0.12, rough: 0.6, knock: 600, knockAmt: 0.3 }), { body: (s, x) => eq(s, x, [[340, 2.5, 6], [760, 2, 4], [3000, 1, -4]]) });
add('pluck', 'ring', 'cister', 'Cister', 'Doppelte Stahlsaiten, hell und silbrig.', [43, 88], 1, plucked({ t60: 3, loss: 0.16, bright: 0.72, pos: 0.13, rough: 0.6, course: 2, knock: 2500, knockAmt: 0.15 }), { body: (s, x) => eq(s, x, [[210, 2, 3], [1800, 1, 2]]) });
add('pluck', 'ring', 'hackbrett', 'Hackbrett', 'Mit Klöppeln geschlagene Saitenchöre.', [45, 96], 1, plucked({ t60: 3.6, loss: 0.12, bright: 0.85, pos: 0.09, rough: 0.35, course: 3, knock: 1500, knockAmt: 0.45 }), { body: (s, x) => eq(s, x, [[300, 1.5, 3], [1200, 1, 2]]) });
add('pluck', 'ring', 'psalter', 'Psalter', 'Feine Metallsaiten, gläsern.', [55, 100], 1, plucked({ t60: 4, loss: 0.08, bright: 0.95, pos: 0.24, rough: 0.7, course: 2 }), { body: (s, x) => s.hp(x, 200) });

add('voice', 'hold', 'frauenchor', 'Frauenchor', 'Hohe Stimmen auf „a“.', [55, 84], 10, sung({ vowel: 'a', shift: 1.12, vib: 22, att: 0.28 }));
add('voice', 'hold', 'maennerchor', 'Männerchor', 'Tiefe Stimmen auf „o“.', [36, 67], 10, sung({ vowel: 'o', vib: 17, att: 0.26 }));
add('voice', 'hold', 'stillechor', 'Stiller Chor', 'Verhaltene Stimmen auf „u“, fast nur Luft.', [48, 83], 12, sung({ vowel: 'u', shift: 1.06, vib: 14, att: 0.45, air: 0.14 }));
add('voice', 'hold', 'summen', 'Summen', 'Geschlossene Lippen, wie am Feuer.', [40, 72], 5, sung({ vowel: 'm', vib: 12, att: 0.2, air: 0.03 }));
add('voice', 'hold', 'sopran', 'Solostimme', 'Eine Frau, die allein singt.', [57, 86], 1, sung({ vowel: 'a', shift: 1.16, vib: 34, att: 0.16, air: 0.06 }));

add('brass', 'hold', 'waldhorn', 'Waldhorn', 'Weit und edel.', [41, 77], 2, brass({ cut: 750, vib: 5, att: 0.09 }));
add('brass', 'hold', 'posaunen', 'Posaunen', 'Breites tiefes Blech.', [31, 67], 4, brass({ cut: 1300, vib: 4, att: 0.06, kick: 0.6 }));
add('brass', 'hold', 'kriegshorn', 'Kriegshorn', 'Roh und gefährlich, kündigt Unheil an.', [26, 60], 2, brass({ cut: 900, vib: 8, att: 0.14, scoop: 0.09, growl: 1.6, kick: 0.5 }));
add('brass', 'hold', 'trompeten', 'Trompeten', 'Signale und Glanz.', [52, 86], 3, brass({ cut: 2300, vib: 6, att: 0.035, slope: 2.8, scoop: 0.015 }));

add('bell', 'ring', 'glockenspiel', 'Glockenspiel', 'Kleine Stahlstäbe.', [67, 103], 1, struck({ t60: 2.4, modes: [[1, 1, 1], [2.756, 0.45, 0.45], [5.404, 0.2, 0.2], [8.933, 0.08, 0.1]], knock: 6000 }));
add('bell', 'ring', 'celesta', 'Celesta', 'Glockenspiel hinter Filz: träumerisch.', [60, 100], 1, struck({ t60: 2, modes: [[1, 1, 1], [2, 0.12, 0.5], [4, 0.28, 0.35], [10, 0.03, 0.1]], knock: 900, knockAmt: 0.2 }));
add('bell', 'ring', 'roehrenglocken', 'Röhrenglocken', 'Feierlicher Schlag mit langem Atem.', [53, 84], 1, struck({ t60: 5, max: 5.5, follow: 0.2, pair: 0.0007, modes: [[0.5, 0.25, 1], [1, 0.75, 1], [1.5, 0.45, 0.7], [2, 0.8, 0.8], [2.67, 0.35, 0.5], [3.38, 0.3, 0.35], [4.2, 0.18, 0.25]], knock: 2600 }));
add('bell', 'ring', 'turmglocke', 'Turmglocke', 'Gegossene Bronze mit Mollterz, wie im Klangturm.', [36, 72], 1, struck({ t60: 6, max: 6.5, follow: 0.35, pair: 0.0011, modes: [[0.5, 0.65, 1], [1, 0.7, 0.8], [1.2, 0.6, 0.7], [1.5, 0.25, 0.5], [2, 0.9, 0.5], [2.52, 0.25, 0.3], [2.66, 0.25, 0.28], [3.01, 0.3, 0.22], [4.17, 0.25, 0.15], [5.43, 0.15, 0.1]], knock: 1800, knockAmt: 0.5 }));
add('bell', 'ring', 'klangschale', 'Klangschale', 'Angeschlagen, schwebt lange.', [41, 79], 1, struck({ t60: 6, max: 6.5, follow: 0.2, pair: 0.0035, modes: [[1, 1, 1], [2.71, 0.4, 0.6], [5.1, 0.16, 0.3], [8.1, 0.05, 0.15]], knock: 400, knockAmt: 0.15 }));
add('bell', 'ring', 'holzspiel', 'Holzspiel', 'Klingende Holzplatten über hohlen Rohren.', [41, 88], 1, struck({ t60: 0.75, follow: 0.5, modes: [[1, 1, 1], [3.93, 0.28, 0.3], [9.4, 0.08, 0.12]], knock: 700, knockAmt: 0.5 }));
add('bell', 'ring', 'zungenspiel', 'Zungenspiel', 'Kleine Stahlzungen, mit dem Daumen gezupft.', [48, 88], 1, struck({ t60: 1.6, modes: [[1, 1, 1], [2, 0.1, 0.5], [5.8, 0.16, 0.12], [6.3, 0.1, 0.1]], knock: 1200, knockAmt: 0.5 }));
add('bell', 'hold', 'glasharfe', 'Glasharfe', 'Feuchte Finger auf Glasrändern.', [60, 96], 2, (s, f, p, c) => {
  const x = tone(s, f, c, { soft: (h) => [1, 0.1, 0.05, 0.012][h - 1] || 0, hard: (h) => [1, 0.22, 0.1, 0.04][h - 1] || 0, vib: 4 * p.vib * 2, att: 0.4, trem: 0.18 * p.vib * 2, vibAt: 0.2 });
  return ring(s, x, breath(s, c, f * 3, 4, 0.05 * p.noise * 2, 0.3));
});

add('keys', 'hold', 'portativ', 'Kleine Orgel', 'Tragbare Pfeifenorgel mit Balg.', [48, 91], 1, flute({ h: [1, 0.55, 0.3, 0.22, 0.1, 0.08, 0.03, 0.05], air: 0.05, vib: 2, att: 0.035, scoop: 0.01, trem: 0.4, chiff: 3 }));
add('keys', 'hold', 'kathedralorgel', 'Große Orgel', 'Prinzipale von tief bis gläsern.', [24, 84], 1, (s, f, p, c) => {
  const x = new Float32Array(c.n); const b = p.bright * 2;
  for (const [r, g] of [[0.5, 0.5], [1, 1], [2, 0.7], [3, 0.28 * b], [4, 0.4 * b], [8, 0.12 * b]]) if (f * r < 5000) ring(s, x, tone(s, f * r, c, { soft: (h, hz) => (1 / Math.pow(h, 1.35)) / (1 + (hz / 6000) ** 4), vib: 0, att: 0.05, scoop: 0.004 }), g);
  return ring(s, x, breath(s, c, 2000, 0.6, 0.03 * p.noise * 2, 0.02, 2));
});
add('keys', 'hold', 'harmonium', 'Harmonium', 'Schwingende Metallzungen, leicht verstimmt.', [36, 84], 2, reed({ form: [[480, 300, 1], [1400, 600, 0.5]], vib: 1, att: 0.12, pow: 0.6 }));
add('keys', 'ring', 'filzklavier', 'Filzklavier', 'Leises Klavier mit Filz vor den Hämmern.', [28, 96], 1, (s, f, p) => {
  const t = clamp(4.5 * Math.pow(220 / f, 0.5), 0.9, 6), B = 0.00035 * Math.pow(f / 220, 1.3), b = 1.75 - p.bright * 1.3, m = [];
  for (let h = 1; h <= 14 && h * f < s.sr * 0.42; h++) for (const d of [-0.00035, 0.0004]) m.push([h * Math.sqrt(1 + B * h * h) * (1 + d * s.j(0.5)), Math.abs(Math.sin(Math.PI * h / 8.3)) / Math.pow(h, b) * 0.5 + (h === 1 ? 0.35 : 0), t / (1 + h * 0.32)]);
  const x = partials(s, f, Math.min(5, t), m);
  return ring(s, x, thump(s, { f0: 190, f1: 80, dur: 0.16, t60: 0.06, click: 0.04 }), 0.16 * p.noise * 2);
}, { body: (s, x) => { for (let i = 0; i < 160; i++) x[i] *= i / 160; return s.lp(x, 4200); } });

add('drum', 'ring', 'pauken', 'Pauken', 'Gestimmte Kesselpauken.', [36, 60], 1, struck({ t60: 1.7, follow: 0.3, modes: [[1, 1, 1], [1.5, 0.7, 0.7], [1.98, 0.4, 0.5], [2.44, 0.28, 0.35], [2.9, 0.15, 0.3], [0.64, 0.5, 0.12]], knock: 260, knockAmt: 1.4 }));

// Schlagwerk: [Tonnummer, Name, Rechenweg(s)]
const kit = (id, name, about, rows) => L.push({ id, name, about, fam: 'drum', type: 'kit', range: [rows[0][0], rows[rows.length - 1][0]], players: 1, rows: rows.map(([note, label, voice, gain = 0]) => ({ note, label, voice, gain })) });
const skin = (s, f, t, tap, hzTap = 1200, snare = 0) => {
  const x = s.modal(Math.max(0.5, t * 1.2), [[1, 1, 1], [1.594, 0.5, 0.6], [2.136, 0.35, 0.45], [2.296, 0.25, 0.4], [2.653, 0.2, 0.3], [2.918, 0.14, 0.25], [3.6, 0.08, 0.2]].map(([r, a, k]) => ({ f: f * r * s.j(0.006), a, t60: t * k, ph: 0 })));
  const g = s.osc('sine', 0.12, [[0, f * 1.7], [0.06, f, 'e']], { phase: 0 }); s.add(x, s.mul(g, s.ad(0.12, 0.001, 0.07)), 0, 0.7);
  s.add(x, burst(s, { dur: 0.06, color: 'pink', bp: hzTap, q: 0.7, t60: 0.02 }), 0, tap);
  if (snare) { const n = s.noise(0.3, 'white'); s.bp(n, 3800, 0.6); s.add(x, s.mul(n, s.ad(0.3, 0.002, 0.16)), 0.002, snare); }
  return x;
};
const rollOf = (s, fn, dur, rate, rise = true) => { const o = s.buf(dur + 0.6); for (let t = 0; t < dur; t += 1 / (rate * s.j(0.08))) s.add(o, fn(), t, rise ? 0.08 + 0.92 * Math.pow(t / dur, 1.7) : 0.5 + 0.3 * s.rand()); return o; };
const tambour = (s, d = 0.35) => { const o = s.buf(d); for (let i = 0; i < 9; i++) s.add(o, metal(s, { f: s.r(3800, 7200), dur: 0.14, t60: 0.09, n: 4, lowCut: 3000 }), Math.pow(s.rand(), 2) * 0.07, s.r(0.3, 1)); return o; };
const shaker = (s, d, f = 5200) => { const n = s.noise(d + 0.05, 'white'); s.bp(n, f, 0.9); return s.mul(n, s.env(d + 0.05, [[0, 0], [d * 0.45, 1], [d, 0.05], [d + 0.05, 0]])); };
const cymbal = (s, d, f, bright) => { const x = metal(s, { f, dur: d, t60: d * 0.8, n: 26, bright, lowCut: 260, excite: 0.01, spread: 0.12 }); const n = s.noise(d, 'white'); s.hp(n, 4500); s.mul(n, s.ad(d, 0.004, d * 0.45)); return s.add(x, n, 0, 0.3); };

kit('rahmentrommeln', 'Rahmentrommeln', 'Mit der Hand gespielt: warm, für Dorf und Reise.', [
  [36, 'Tiefer Schlag', (s) => skin(s, 78 * s.j(0.01), 0.75, 0.35, 500)], [37, 'Mittlerer Schlag', (s) => skin(s, 118 * s.j(0.01), 0.5, 0.45, 800)], [38, 'Randschlag', (s) => { const x = skin(s, 250 * s.j(0.02), 0.16, 1.2, 2600); return s.hp(x, 190); }],
  [39, 'Fingertipp', (s) => s.hp(skin(s, 330 * s.j(0.03), 0.09, 0.8, 3400), 260), -5], [40, 'Fingerwirbel', (s) => rollOf(s, () => skin(s, 125 * s.j(0.03), 0.25, 0.4, 1200), 0.9, 15), -2],
  [41, 'Schellenkranz', (s) => tambour(s), -4], [42, 'Rassel, kurz', (s) => shaker(s, 0.07), -8], [43, 'Rassel, lang', (s) => shaker(s, 0.17, 4300), -8], [44, 'Fingerzimbel', (s) => metal(s, { f: 2650, dur: 1.4, t60: 1.2, n: 6, lowCut: 1500, spread: 0.01 }), -8], [45, 'Klatschen', (s) => { const o = s.buf(0.3); for (let i = 0; i < 7; i++) s.add(o, burst(s, { dur: 0.1, color: 'white', bp: s.r(900, 1700), q: 1.1, t60: 0.035 }), s.r(0, 0.028)); return o; }, -3],
]);
kit('kriegstrommeln', 'Kriegstrommeln', 'Große Felle, Wirbel und Becken für Kämpfe.', [
  [36, 'Donnertrommel', (s) => { const x = taiko(s, { f: 46 * s.j(0.01), dur: 1.9, slap: 0.4, t60: 1.2 }); return s.add(x, boom(s, { f0: 72, f1: 36, dur: 1.4, t60: 0.9 }), 0, 0.5); }, 2], [37, 'Große Trommel', (s) => taiko(s, { f: 68 * s.j(0.01), dur: 1.2, slap: 0.55, t60: 0.75 })], [38, 'Mittlere Trommel', (s) => taiko(s, { f: 104 * s.j(0.01), dur: 0.9, slap: 0.65, t60: 0.5 })],
  [39, 'Hohe Trommel', (s) => taiko(s, { f: 165 * s.j(0.01), dur: 0.6, slap: 0.8, t60: 0.28, bright: 1.5 }), -2], [40, 'Randschlag', (s) => wood(s, { f: 900 * s.j(0.02), dur: 0.16, t60: 0.045, crackAmt: 0.8, n: 4 }), -4], [41, 'Marschtrommel', (s) => skin(s, 190 * s.j(0.01), 0.2, 0.9, 2600, 0.9), -2],
  [42, 'Marschwirbel', (s) => rollOf(s, () => skin(s, 190 * s.j(0.02), 0.14, 0.6, 2600, 0.8), 1.1, 22), -2], [43, 'Donnerwirbel', (s) => rollOf(s, () => taiko(s, { f: 60 * s.j(0.02), dur: 0.7, slap: 0.25, t60: 0.5 }), 1.9, 13), 0], [44, 'Becken', (s) => cymbal(s, 3.2, 380, 0.9), -5],
  [45, 'Becken, anschwellend', (s) => { const x = cymbal(s, 2.4, 420, 0.8); return s.reverse(x); }, -6], [46, 'Gong', (s) => s.mul(metal(s, { f: 76, dur: 5.5, t60: 5, n: 12, bright: 0.8, lowCut: 40, excite: 0.02 }), s.env(5.5, [[0, 0.5], [0.35, 1], [5.5, 0.9]])), -1], [47, 'Erdschlag', (s) => boom(s, { f0: 84, f1: 25, dur: 3.2, t60: 2.6 }), 2],
]);
kit('schmiede', 'Schmiede', 'Amboss, Ketten und Dampf für die Glutschächte.', [
  [36, 'Dampfhammer', (s) => { const x = thump(s, { f0: 130, f1: 36, dur: 0.9, t60: 0.55, click: 0.7, drive: 2 }); return s.add(x, metal(s, { f: 210, dur: 0.8, t60: 0.5, n: 7, lowCut: 120 }), 0, 0.35); }, 1], [37, 'Schwerer Amboss', (s) => metal(s, { f: 640 * s.j(0.006), dur: 1.1, t60: 0.8, n: 7, ratios: [1, 2.76, 5.4, 8.93, 13.3], bright: 0.55 }), -3], [38, 'Heller Amboss', (s) => metal(s, { f: 1280 * s.j(0.006), dur: 0.8, t60: 0.55, n: 6, ratios: [1, 2.76, 5.4, 8.93], bright: 0.6 }), -6],
  [39, 'Eisenfass', (s) => { const x = skin(s, 94 * s.j(0.01), 0.5, 0.8, 900); return s.add(x, metal(s, { f: 330, dur: 0.6, t60: 0.35, n: 9 }), 0, 0.35); }, -1], [40, 'Kette', (s) => chain(s, { dur: 0.5, count: 12 }), -6], [41, 'Dampfstoß', (s) => hiss(s, { dur: 0.5, f: 4200, att: 0.01, t60: 0.28 }), -9], [42, 'Holzbalken', (s) => wood(s, { f: 240 * s.j(0.02), dur: 0.4, t60: 0.14, crackAmt: 0.5, n: 4 }), -2], [43, 'Glutrassel', (s) => boneRattle(s, { dur: 0.3, count: 9, f: 2100 }), -7],
]);
kit('kleinzeug', 'Holz und Knochen', 'Feine Geräusche für Moor, Gräber und Archiv.', [
  [36, 'Hohler Baum', (s) => s.modal(0.7, [{ f: 128 * s.j(0.01), a: 1, t60: 0.32, ph: 0 }, { f: 301, a: 0.35, t60: 0.12, ph: 0 }]), 0], [37, 'Holzblock, tief', (s) => wood(s, { f: 430 * s.j(0.02), dur: 0.22, t60: 0.07, crackAmt: 0.3, n: 3 }), -3], [38, 'Holzblock, hoch', (s) => wood(s, { f: 900 * s.j(0.02), dur: 0.16, t60: 0.045, crackAmt: 0.3, n: 3 }), -5], [39, 'Knochenrassel', (s) => boneRattle(s, { dur: 0.3, count: 8, f: 1500 }), -5],
  [40, 'Steine', (s) => { const o = s.buf(0.3); for (let i = 0; i < 3; i++) s.add(o, crack(s, { dur: 0.08, hp: 700, bp: s.r(1700, 3200), q: 2, t60: 0.02 }), i * s.r(0.02, 0.06), s.r(0.4, 1)); return o; }, -6], [41, 'Triangel', (s) => metal(s, { f: 1580, dur: 2.2, t60: 1.9, n: 8, lowCut: 1400, spread: 0.06 }), -9], [42, 'Windspiel', (s) => { const o = s.buf(2.6); for (let i = 0; i < 16; i++) s.add(o, metal(s, { f: 5200 - i * 190 + s.r(-60, 60), dur: 1.1, t60: 0.9, n: 3, lowCut: 1800 }), i * 0.055 * s.j(0.3), s.r(0.4, 0.9)); return o; }, -9], [43, 'Regenrohr', (s) => { const o = s.buf(2); for (let i = 0; i < 130; i++) s.add(o, burst(s, { dur: 0.02, color: 'white', bp: s.r(2400, 6500), q: 5, t60: 0.008 }), s.r(0, 1.9), s.r(0.2, 1)); return s.mul(o, s.env(2, [[0, 0], [0.4, 1], [2, 0]])); }, -8],
  [44, 'Herzschlag', (s) => { const x = s.pad(thump(s, { f0: 62, f1: 40, dur: 0.3, t60: 0.2, click: 0 }), 0.4); return s.add(x, thump(s, { f0: 56, f1: 38, dur: 0.3, t60: 0.18, click: 0 }), 0.22, 0.7); }, 0],
]);

export const INSTRUMENTS = L;
export const INST = Object.fromEntries(L.map((i) => [i.id, i]));
/** Vorgaben der eingerechneten Regler. */
export const bakedDefaults = (inst) => ({ players: inst?.players || 1, bright: 0.5, vib: 0.5, noise: 0.5, wide: 0.6 });

/** Für welchen gerechneten Ton steht Tonnummer m? Gehaltene Töne alle drei, verklingende alle vier Halbtöne. */
export function zoneOf(inst, m) { if (inst.type === 'kit') return m; const st = inst.step || (inst.type === 'hold' ? 3 : 4), lo = inst.range[0] - 12; return clamp(lo + Math.round((m - lo) / st) * st, 24, 108); }
export const VARIANTS = (inst) => (inst.type === 'kit' ? 3 : 1);

/** Schluss auf Anfang blenden, damit die Schleife nicht knackt. solo: phasengleich (gerade Blende), sonst gleiche Leistung. */
function weave(x, a, b, w, solo) { for (let i = 0; i < w; i++) { const u = i / w, k = b - w + i, j = a - w + i; x[k] = solo ? x[k] * (1 - u) + x[j] * u : x[k] * Math.sqrt(1 - u) + x[j] * Math.sqrt(u); } }

/**
 * Einen Ton rechnen. → { ch: [Float32Array, …], loop: [Anfang, Ende] in Sekunden oder null }
 */
export function renderNote(s, id, note, params = {}) {
  const inst = INST[id], p = { ...bakedDefaults(inst), ...params }, players = clamp(Math.round(p.players), 1, 16), f0 = midiHz(note);
  if (inst.type === 'kit') {
    const row = inst.rows.find((r) => r.note === note) || inst.rows[0]; let x = row.voice(s);
    if (Array.isArray(x)) x = x[0];
    if (p.bright !== 0.5) s.hs(x, 2500, (p.bright - 0.5) * 16);
    return { ch: [s.fade(x, 0.0005, 0.02)], loop: null, gain: row.gain };
  }
  const sr = s.sr, hold = inst.type === 'hold';
  let mk, a = 0, b = 0;
  if (hold) {
    // Schleife: ganze Vibrato-Perioden, gerundet auf ganze Schwingungen
    mk = (f) => { const vr = 4.9 + s.rand() * 0.9, per = Math.round(2.4 * vr); const len = Math.max(1, Math.round(per / vr * f)) / f; return { vibRate: per / len, len }; };
    const first = mk(f0); a = 1.15; b = a + first.len;
    const n = Math.round(b * sr); a = n / sr - first.len;
    mk = ((g, one) => (f, k) => ({ n, vibRate: k ? g(f).vibRate : one.vibRate }))(mk, first);
  }
  const chans = players > 1 ? [null, null] : [null];
  for (let k = 0; k < players; k++) {
    const cents = players > 1 ? (s.rand() * 2 - 1) * (5 + Math.min(9, players)) : 0, at = players > 1 ? s.rand() * (hold ? 0.07 : 0.022) : 0, f = f0 * Math.pow(2, cents / 1200);
    const x = inst.voice(s, f, p, hold ? mk(f, k) : {}), pan = players > 1 ? ((k + 0.5) / players * 2 - 1) * p.wide : 0, g = s.r(0.8, 1);
    const ls = Math.cos((pan + 1) * Math.PI / 4) * g, rs = Math.sin((pan + 1) * Math.PI / 4) * g, d = Math.round(at * sr);
    if (!chans[0]) for (let c = 0; c < chans.length; c++) chans[c] = new Float32Array(hold ? x.length : x.length + Math.round(0.04 * sr));
    const lim = Math.min(x.length, chans[0].length - d);
    for (let i = 0; i < lim; i++) { chans[0][i + d] += x[i] * (chans[1] ? ls : 1); if (chans[1]) chans[1][i + d] += x[i] * rs; }
  }
  const ch = chans.map((x) => (inst.body ? inst.body(s, x, p, f0) : x));
  let loop = null;
  if (hold) {
    const n = ch[0].length, A = Math.round(a * sr), w = Math.round((players > 1 ? 0.6 : 0.12) * sr);
    for (const x of ch) weave(x, A, n, w, players === 1);
    loop = [A / sr, n / sr];
    for (const x of ch) for (let i = 0; i < 64; i++) x[i] *= i / 64;
  } else for (const x of ch) s.fade(x, 0.0005, 0.08);
  return { ch, loop, gain: 0 };
}
