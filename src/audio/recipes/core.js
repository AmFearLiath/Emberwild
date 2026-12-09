// Emberwild audio recipes — UI, player, footsteps.
// Entry format: [id, description, recipe(s) → Float32Array | [L, R], meta?]
import {
  thump, burst, crack, whoosh, riser, metal, bell, wood, stone, clinks, thud, crackle, fire, splash, bubbles,
  shimmer, chime, swirl, choir, chord, tone, growl, heartbeat, boom, hz,
} from '../instruments.js';

const paper = (s, dur = 0.18, f = 3000) => burst(s, { dur, color: 'white', bp: f, q: 0.7, att: 0.01, t60: dur * 0.5 });

export default [
  // ------------------------------------------------------------------ UI
  ['ui_hover', 'Faint tick when the cursor enters a button or item slot', (s) => {
    const o = tone(s, { dur: 0.05, f0: 2400 * s.j(0.04), t60: 0.02 });
    return s.add(o, crack(s, { dur: 0.02, hp: 4000, t60: 0.004 }), 0, 0.3);
  }, { lufs: -33, vars: 2, interval: 0.03 }],
  ['ui_click', 'Crisp wooden click for buttons', (s) => {
    const o = wood(s, { f: 1500 * s.j(0.03), dur: 0.08, t60: 0.03, crackAmt: 0.4, n: 3 });
    return s.add(o, thump(s, { f0: 300, f1: 160, dur: 0.06, t60: 0.03, click: 0 }), 0, 0.5);
  }, { lufs: -25, vars: 2 }],
  ['ui_confirm', 'Weighty confirm for menu choices (new game, start)', (s) => {
    const o = s.buf(1.6);
    s.add(o, bell(s, { f: hz(50), dur: 1.6, t60: 1.2, bright: 0.4, strike: 0.2 }), 0, 0.7);
    s.add(o, whoosh(s, { dur: 0.5, f0: 300, f1: 1500 }), 0, 0.5);
    s.add(o, thump(s, { f0: 120, f1: 45, dur: 0.6, t60: 0.4 }), 0, 0.6);
    return o;
  }, { lufs: -20 }],
  ['ui_open', 'Leather-and-parchment flap when a panel opens', (s) => {
    const o = s.buf(0.35);
    s.add(o, whoosh(s, { dur: 0.25, f0: 600, f1: 2200, q: 1, at: 0.6 }), 0, 0.8);
    s.add(o, paper(s, 0.2, 3500), 0.05, 0.4);
    s.add(o, thump(s, { f0: 180, f1: 90, dur: 0.12, t60: 0.06, click: 0.1 }), 0.17, 0.6);
    return o;
  }, { lufs: -25 }],
  ['ui_close', 'Softer reverse flap when a panel closes', (s) => {
    const o = s.buf(0.3);
    s.add(o, whoosh(s, { dur: 0.2, f0: 2000, f1: 700, q: 1, at: 0.4 }), 0, 0.8);
    s.add(o, thump(s, { f0: 150, f1: 80, dur: 0.12, t60: 0.05, click: 0.1 }), 0.13, 0.6);
    return o;
  }, { lufs: -26 }],
  ['ui_error', 'Dull double buzz: cannot do that / not enough gold / inventory full', (s) => {
    const o = s.buf(0.32);
    for (const t of [0, 0.14]) {
      const b = s.osc('square', 0.12, 130, { pw: 0.35 }); s.lp(b, 700); s.mul(b, s.ad(0.12, 0.004, 0.09));
      s.add(o, b, t, 1);
    }
    return o;
  }, { lufs: -23, interval: 0.2 }],
  ['ui_equip', 'Gear equipped: metal buckle clink, leather and a thud', (s) => {
    const o = s.buf(0.5);
    s.add(o, metal(s, { f: 1100 * s.j(0.05), dur: 0.4, t60: 0.2, n: 5 }), 0.02, 0.6);
    s.add(o, burst(s, { dur: 0.2, color: 'pink', bp: 1800, q: 0.8, att: 0.01, t60: 0.08 }), 0, 0.5);
    s.add(o, thud(s, { dur: 0.25, f: 90, cloth: 0.2 }), 0, 0.7);
    return o;
  }, { lufs: -22 }],
  ['ui_unequip', 'Gear removed: lighter rustle and clink', (s) => {
    const o = s.buf(0.4);
    s.add(o, burst(s, { dur: 0.25, color: 'pink', bp: 2200, q: 0.8, att: 0.02, t60: 0.08 }), 0, 0.6);
    s.add(o, clinks(s, { dur: 0.3, count: 2, fmin: 1800, fmax: 3000 }), 0.03, 0.4);
    return o;
  }, { lufs: -25 }],
  ['ui_drag', 'Pick up an item in the inventory grid', (s) => {
    const o = burst(s, { dur: 0.12, color: 'pink', bp: 2500, q: 1, att: 0.01, t60: 0.05 });
    return s.add(o, wood(s, { f: 900, dur: 0.06, t60: 0.02, crackAmt: 0.2, n: 2 }), 0, 0.4);
  }, { lufs: -27, vars: 2 }],
  ['ui_drop', 'Place an item into a grid slot', (s) => {
    const o = thump(s, { f0: 220, f1: 110, dur: 0.12, t60: 0.05, click: 0.15 });
    return s.add(o, wood(s, { f: 700, dur: 0.08, t60: 0.03, crackAmt: 0.2, n: 2 }), 0, 0.5);
  }, { lufs: -26, vars: 2 }],
  ['ui_buy', 'Coins poured into the merchant purse', (s) => {
    const o = clinks(s, { dur: 0.7, count: 9, fmin: 2400, fmax: 4800, t60: 0.15 });
    return s.add(o, thump(s, { f0: 160, f1: 80, dur: 0.15, t60: 0.06, click: 0 }), 0.2, 0.4);
  }, { lufs: -22 }],
  ['ui_sell', 'Coins slapped on the counter with a bright ring', (s) => {
    const o = clinks(s, { dur: 0.6, count: 6, fmin: 2800, fmax: 5600, t60: 0.18 });
    s.add(o, chime(s, { notes: [hz(84)], dur: 0.6, t60: 0.4, bright: 0.3, strike: 0 }), 0.05, 0.35);
    return o;
  }, { lufs: -22 }],
  ['ui_salvage', 'Item hammered into scrap at the blacksmith', (s) => {
    const o = s.buf(0.9);
    s.add(o, metal(s, { f: 650, dur: 0.6, t60: 0.35, n: 6 }), 0, 0.8);
    s.add(o, thump(s, { f0: 180, f1: 60, dur: 0.25, t60: 0.12 }), 0, 0.7);
    s.add(o, clinks(s, { dur: 0.7, count: 9, fmin: 1500, fmax: 3800, t60: 0.06 }), 0.08, 0.6);
    s.add(o, crackle(s, { dur: 0.4, rate: 60, fmin: 2000, fmax: 7000, decay: 0.15 }), 0.02, 0.4);
    return o;
  }, { lufs: -20 }],
  ['ui_repair', 'Three quick anvil taps', (s) => {
    const o = s.buf(0.9);
    [0, 0.2, 0.4].forEach((t, i) => s.add(o, metal(s, { f: 980 * s.j(0.02), dur: 0.45, t60: 0.4, n: 5, bright: 0.5 }), t, i === 2 ? 1 : 0.7));
    return o;
  }, { lufs: -21 }],
  ['ui_reroll', 'Enchanting swirl and rising chime when an affix is rerolled', (s) => {
    const o = s.buf(1.2);
    s.add(o, swirl(s, { dur: 0.8, f0: 300, f1: 1400, noiseAmt: 0.4 }), 0, 0.7);
    s.add(o, chime(s, { notes: [hz(76), hz(79), hz(83)], gap: 0.09, dur: 0.9, t60: 0.6 }), 0.45, 0.6);
    return o;
  }, { lufs: -21 }],
  ['ui_gamble_reveal', 'Riser then reveal shimmer when a gambled item is revealed', (s) => {
    const o = s.buf(1.5);
    s.add(o, riser(s, { dur: 0.55, f0: 200, f1: 1200 }), 0, 0.5);
    s.add(o, thump(s, { f0: 140, f1: 55, dur: 0.4, t60: 0.25 }), 0.55, 0.7);
    s.add(o, shimmer(s, { dur: 0.9, count: 18, fmin: 2500, fmax: 7000 }), 0.55, 0.5);
    s.add(o, chime(s, { notes: [hz(81), hz(88)], gap: 0.07, dur: 0.9, t60: 0.6 }), 0.55, 0.5);
    return o;
  }, { lufs: -19 }],
  ['ui_quest_accept', 'Low horn-like chime: quest accepted', (s) => {
    const o = s.buf(1.4);
    s.add(o, chord(s, { notes: [hz(50), hz(57)], dur: 1.2, timbre: 'brass', att: 0.08, rel: 0.6, cutoff: 1400 }), 0, 0.6);
    s.add(o, chime(s, { notes: [hz(74), hz(81)], gap: 0.18, dur: 1.2, t60: 0.8, bright: 0.4 }), 0, 0.5);
    s.add(o, paper(s, 0.3, 2500), 0, 0.2);
    return o;
  }, { lufs: -21 }],
  ['ui_quest_complete', 'Short solemn fanfare: quest completed', (s) => {
    const o = s.buf(2.4);
    s.add(o, chord(s, { notes: [hz(50), hz(57), hz(62), hz(65)], dur: 2.2, timbre: 'brass', att: 0.06, rel: 1.0, cutoff: 2000 }), 0, 0.5);
    s.add(o, chime(s, { notes: [hz(74), hz(77), hz(81), hz(86)], gap: 0.1, dur: 2.0, t60: 1.2, bright: 0.5 }), 0.05, 0.55);
    s.add(o, thump(s, { f0: 130, f1: 45, dur: 0.8, t60: 0.6 }), 0, 0.6);
    s.add(o, shimmer(s, { dur: 1.6, count: 20, fmin: 3000, fmax: 8000 }), 0.3, 0.25);
    return s.reverb(s.pad(o, 0.4), { room: 0.7, wet: 0.25 });
  }, { lufs: -17 }],
  ['ui_tab', 'Paper flick when switching tabs', (s) => paper(s, 0.1, 4000), { lufs: -28, vars: 2 }],
  ['ui_toggle', 'Small mechanical toggle click', (s) => {
    const o = wood(s, { f: 2200, dur: 0.05, t60: 0.015, crackAmt: 0.5, n: 2 });
    return s.add(o, wood(s, { f: 1600, dur: 0.05, t60: 0.015, crackAmt: 0.3, n: 2 }), 0.03, 0.6);
  }, { lufs: -28 }],
  ['ui_talent', 'Rune ignites when a talent point is spent', (s) => {
    const o = s.buf(1.0);
    s.add(o, thump(s, { f0: 110, f1: 55, dur: 0.5, t60: 0.4, click: 0 }), 0, 0.6);
    s.add(o, chime(s, { notes: [hz(69), hz(76)], gap: 0.06, dur: 0.9, t60: 0.7 }), 0.02, 0.5);
    s.add(o, fire(s, { dur: 0.5, att: 0.03, t60: 0.3, crack: 0.3, roar: 0.2 }), 0, 0.3);
    return o;
  }, { lufs: -21 }],
  ['ui_skill_assign', 'Snap of a skill rune into a bar slot', (s) => {
    const o = s.buf(0.5);
    s.add(o, wood(s, { f: 1300, dur: 0.08, t60: 0.03, crackAmt: 0.5 }), 0, 0.7);
    s.add(o, shimmer(s, { dur: 0.4, count: 6, fmin: 3000, fmax: 6000, t60: 0.15 }), 0.02, 0.4);
    return o;
  }, { lufs: -24 }],
  ['ui_dialogue', 'Page turn when NPC dialogue opens/advances', (s) => {
    const o = paper(s, 0.25, 2800);
    return s.add(o, paper(s, 0.12, 4500), 0.08, 0.5);
  }, { lufs: -27, vars: 2 }],
  ['ui_stash', 'Heavy stash chest lid creak and thunk', (s) => {
    const o = s.buf(0.9);
    const cr = s.osc('saw', 0.5, s.randomWalk(0.5, 30, 180, 320, 0.01)); s.bp(cr, 900, 3); s.mul(cr, s.env(0.5, [[0, 0], [0.1, 1], [0.5, 0]]));
    s.add(o, cr, 0, 0.4);
    s.add(o, wood(s, { f: 200, dur: 0.3, t60: 0.1 }), 0.5, 0.9);
    s.add(o, thump(s, { f0: 140, f1: 70, dur: 0.25, t60: 0.1 }), 0.5, 0.6);
    return o;
  }, { lufs: -22 }],

  // ------------------------------------------------------------------ player
  ['player_hurt', 'Hero takes a hit: breath grunt over a body impact', (s) => {
    const o = s.buf(0.45);
    s.add(o, thump(s, { f0: 140, f1: 60, dur: 0.25, t60: 0.12, click: 0.3 }), 0, 0.8);
    s.add(o, growl(s, { dur: 0.3, f0: 170 * s.j(0.08), f1: 120, vowel: 'u', rough: 0.3, breath: 0.6, sub: 0, att: 0.01, drive: 1.5, shift: 1.1 }), 0.01, 0.7);
    s.add(o, metal(s, { f: 900 * s.j(0.1), dur: 0.25, t60: 0.12, n: 4 }), 0, 0.25);
    return o;
  }, { lufs: -18, vars: 3, interval: 0.25, cap: 1 }],
  ['player_hurt_heavy', 'Hero takes a heavy hit: deeper impact, louder grunt', (s) => {
    const o = s.buf(0.7);
    s.add(o, thump(s, { f0: 160, f1: 45, dur: 0.45, t60: 0.25, click: 0.4, drive: 1.5 }), 0, 1);
    s.add(o, growl(s, { dur: 0.45, f0: 190 * s.j(0.06), fpeak: 210, f1: 110, vowel: ['a', 'u'], rough: 0.5, breath: 0.6, att: 0.01, drive: 2 }), 0.01, 0.8);
    s.add(o, metal(s, { f: 700 * s.j(0.1), dur: 0.4, t60: 0.2, n: 5 }), 0, 0.35);
    return o;
  }, { lufs: -16, vars: 2, interval: 0.4, cap: 1 }],
  ['player_death', 'Hero falls: groan, armour collapse, dark boom', (s) => {
    const o = s.buf(3.0);
    s.add(o, growl(s, { dur: 1.1, f0: 160, fpeak: 175, f1: 80, vowel: ['a', 'o'], rough: 0.6, breath: 0.5, att: 0.02, drive: 1.8 }), 0, 0.7);
    s.add(o, thud(s, { dur: 0.5, f: 60 }), 0.7, 0.9);
    s.add(o, metal(s, { f: 600, dur: 0.6, t60: 0.3 }), 0.72, 0.4);
    s.add(o, metal(s, { f: 900, dur: 0.4, t60: 0.2 }), 0.9, 0.25);
    s.add(o, boom(s, { f0: 70, f1: 32, dur: 2.2, t60: 1.8 }), 0.75, 0.8);
    return s.reverb(o, { room: 0.85, wet: 0.3 });
  }, { lufs: -15, interval: 1, cap: 1, vars: 1 }],
  ['player_levelup', 'Level up: rising swell, major choir chord, bell and shimmer', (s) => {
    const o = s.buf(3.2);
    s.add(o, riser(s, { dur: 0.5, f0: 300, f1: 1800, tone: 0.2 }), 0, 0.4);
    s.add(o, boom(s, { f0: 90, f1: 40, dur: 1.5, t60: 1.0 }), 0.5, 0.6);
    s.add(o, choir(s, { notes: [hz(62), hz(66), hz(69), hz(74)], dur: 2.5, vowel: 'a', att: 0.08, rel: 1.2 }), 0.5, 0.9);
    s.add(o, bell(s, { f: hz(74), dur: 2.6, t60: 2.0, bright: 0.6, minor: false }), 0.5, 0.45);
    s.add(o, shimmer(s, { dur: 2.0, count: 40, fmin: 2500, fmax: 9000, rise: true }), 0.5, 0.35);
    return s.reverb(o, { room: 0.8, wet: 0.3 });
  }, { lufs: -14, interval: 1, cap: 1, vars: 1 }],
  ['player_roll', 'Dodge roll: cloth whoosh and gravel scuff', (s) => {
    const o = s.buf(0.5);
    s.add(o, whoosh(s, { dur: 0.35, f0: 300, f1: 1400, q: 1.2, at: 0.4 }), 0, 0.9);
    s.add(o, thud(s, { dur: 0.25, f: 80, cloth: 0.4 }), 0.18, 0.6);
    s.add(o, crackle(s, { dur: 0.25, rate: 70, fmin: 1500, fmax: 5000, decay: 0.1 }), 0.2, 0.4);
    return o;
  }, { lufs: -21, vars: 3, cap: 1, interval: 0.15 }],
  ['player_potion', 'Cork pop, two gulps and a warm healing shimmer', (s) => {
    const o = s.buf(1.4);
    s.add(o, tone(s, { dur: 0.05, f0: 900, f1: 400, t60: 0.03 }), 0, 0.5);
    for (const t of [0.15, 0.38]) {
      const g = s.osc('sine', 0.12, [[0, 180], [0.12, 320, 'e']]); s.mul(g, s.ad(0.12, 0.01, 0.07));
      s.add(o, g, t, 0.8); s.add(o, bubbles(s, { dur: 0.15, count: 3, fmin: 200, fmax: 500 }), t, 0.3);
    }
    s.add(o, shimmer(s, { dur: 0.9, count: 22, fmin: 1200, fmax: 4000, rise: true, t60: 0.3 }), 0.5, 0.5);
    s.add(o, tone(s, { dur: 0.9, f0: hz(62), type: 'tri', att: 0.2, t60: 0.6, hold: 0.2 }), 0.5, 0.3);
    return o;
  }, { lufs: -19, cap: 1, interval: 0.3 }],
  ['player_low_health_loop', 'Low-health heartbeat loop (play while HP < 25%)', (s) => {
    const o = s.buf(1.7);
    s.add(o, heartbeat(s, { f: 52 }), 0, 1);
    s.add(o, heartbeat(s, { f: 52 }), 0.85, 1);
    return o;
  }, { lufs: -22, vars: 1, bus: 'ui', prio: 9 }],
  ['player_resource_empty', 'Spell fizzle: out of Rage / Mana / Essence', (s) => {
    const o = tone(s, { dur: 0.3, f0: 520, f1: 180, type: 'tri', t60: 0.2 });
    s.lp(o, 1500);
    return s.add(o, burst(s, { dur: 0.25, color: 'pink', bp: 1500, q: 0.8, att: 0.01, t60: 0.12 }), 0.02, 0.6);
  }, { lufs: -22, interval: 0.4, cap: 1, pos: false, bus: 'ui' }],
  ['player_cooldown', 'Soft muted thunk: skill still on cooldown', (s) => {
    const o = thump(s, { f0: 260, f1: 140, dur: 0.1, t60: 0.05, click: 0.1 });
    return s.lp(o, 900);
  }, { lufs: -26, interval: 0.3, cap: 1, pos: false, bus: 'ui' }],
  ['player_respawn', 'Respawn in town: warm swell and chime', (s) => {
    const o = s.buf(2.2);
    s.add(o, choir(s, { notes: [hz(57), hz(62), hz(66)], dur: 2.0, vowel: 'o', att: 0.6, rel: 0.8 }), 0, 0.8);
    s.add(o, chime(s, { notes: [hz(78)], dur: 1.8, t60: 1.4 }), 0.6, 0.4);
    return s.reverb(o, { room: 0.8, wet: 0.3 });
  }, { lufs: -18, cap: 1, interval: 1, pos: false, vars: 1 }],
  ['player_heal', 'Healing received (healer NPC, shrine): warm rising shimmer', (s) => {
    const o = shimmer(s, { dur: 1.1, count: 26, fmin: 1000, fmax: 5000, rise: true, t60: 0.3 });
    return s.add(o, tone(s, { dur: 1.0, f0: hz(57), f1: hz(64), type: 'tri', att: 0.25, t60: 0.6, hold: 0.2 }), 0, 0.4);
  }, { lufs: -21, cap: 1, interval: 0.5 }],
  ['player_orb_pickup', 'Health orb absorbed: soft whoomp and rising wet chime', (s) => {
    const o = s.buf(0.8);
    s.add(o, thump(s, { f0: 100, f1: 200, drop: 0.15, dur: 0.25, t60: 0.15, click: 0 }), 0, 0.6);
    s.add(o, tone(s, { dur: 0.5, f0: hz(69), f1: hz(81), t60: 0.3 }), 0.02, 0.4);
    s.add(o, bubbles(s, { dur: 0.4, count: 5, fmin: 600, fmax: 1600 }), 0, 0.3);
    s.add(o, shimmer(s, { dur: 0.6, count: 10, fmin: 2500, fmax: 6000, t60: 0.2 }), 0.05, 0.4);
    return o;
  }, { lufs: -20, cap: 2, interval: 0.06 }],
  ['player_swing', 'Fast weapon swing whoosh (basic attacks)', (s) => whoosh(s, { dur: 0.25, f0: 500 * s.j(0.1), f1: 2600 * s.j(0.1), q: 2, at: 0.45, t60: 0.06 }),
    { lufs: -18, vars: 4, cap: 2, interval: 0.06 }],
  ['player_swing_heavy', 'Heavy two-handed swing whoosh', (s) => {
    const o = whoosh(s, { dur: 0.45, f0: 250, f1: 1500 * s.j(0.1), q: 1.5, at: 0.5, t60: 0.1 });
    return s.add(o, whoosh(s, { dur: 0.45, f0: 120, f1: 400, q: 1, at: 0.5, color: 'brown' }), 0, 0.6);
  }, { lufs: -19, vars: 3, cap: 2, interval: 0.08 }],
  ['player_scroll', 'Town portal scroll read: paper tear and a magic flare', (s) => {
    const o = s.buf(0.9);
    s.add(o, burst(s, { dur: 0.3, color: 'white', bp: 3000, q: 0.6, att: 0.03, t60: 0.1 }), 0, 0.6);
    s.add(o, crackle(s, { dur: 0.3, rate: 120, fmin: 2000, fmax: 6000 }), 0, 0.3);
    s.add(o, swirl(s, { dur: 0.6, f0: 400, f1: 1200, noiseAmt: 0.5 }), 0.2, 0.6);
    return o;
  }, { lufs: -19, cap: 1, interval: 0.5 }],
  ['player_buff_end', 'Buff expired: soft descending shimmer', (s) => {
    const o = tone(s, { dur: 0.6, f0: hz(81), f1: hz(69), att: 0.01, t60: 0.4 });
    return s.add(o, shimmer(s, { dur: 0.5, count: 6, fmin: 1500, fmax: 3500, t60: 0.15 }), 0, 0.4);
  }, { lufs: -24, cap: 1, interval: 0.5, pos: false, bus: 'ui' }],

  // ------------------------------------------------------------------ footsteps
  ['step_grass', 'Footstep on dead grass: soft thud with rustle', (s) => {
    const o = s.buf(0.25);
    s.add(o, burst(s, { dur: 0.12, color: 'pink', lp: 350, t60: 0.05 }), 0, 0.9);
    s.add(o, burst(s, { dur: 0.2, color: 'white', bp: 3500 * s.j(0.15), q: 0.6, att: 0.01, t60: 0.06 }), 0.005, 0.5);
    s.add(o, crackle(s, { dur: 0.12, rate: 60, fmin: 2000, fmax: 6000 }), 0.01, 0.3);
    return o;
  }, { lufs: -31 }],
  ['step_stone', 'Footstep on stone: heel click and dull thud', (s) => {
    const o = s.buf(0.22);
    s.add(o, stone(s, { f: 800 * s.j(0.1), dur: 0.12, t60: 0.025, grit: 0.4 }), 0, 0.7);
    s.add(o, thump(s, { f0: 140, f1: 80, dur: 0.1, t60: 0.04, click: 0.1 }), 0, 0.6);
    s.add(o, burst(s, { dur: 0.08, color: 'white', bp: 2500, q: 1.5, t60: 0.02 }), 0.06, 0.25);
    return o;
  }, { lufs: -31 }],
  ['step_water', 'Footstep in shallow water: small splash and slosh', (s) => {
    const o = splash(s, { dur: 0.35, size: 0.6, bubblesN: 3 });
    return s.add(o, burst(s, { dur: 0.2, color: 'pink', bp: 900, q: 1, att: 0.03, t60: 0.08 }), 0.05, 0.4);
  }, { lufs: -29 }],
  ['step_dirt', 'Footstep on packed dirt: dull thud with grit', (s) => {
    const o = s.buf(0.22);
    s.add(o, burst(s, { dur: 0.12, color: 'pink', lp: 500, t60: 0.04 }), 0, 1);
    s.add(o, crackle(s, { dur: 0.1, rate: 90, fmin: 900, fmax: 3000, gmax: 0.004 }), 0, 0.5);
    return o;
  }, { lufs: -31 }],
  ['step_ash', 'Footstep in ash: powdery puff with faint crunch', (s) => {
    const o = s.buf(0.3);
    s.add(o, burst(s, { dur: 0.25, color: 'pink', lp: 1400, att: 0.012, t60: 0.08 }), 0, 0.9);
    s.add(o, crackle(s, { dur: 0.15, rate: 50, fmin: 1500, fmax: 4000, gmax: 0.004 }), 0.01, 0.25);
    return o;
  }, { lufs: -32 }],
  ['step_wood', 'Footstep on wooden planks: hollow knock', (s) => {
    const o = wood(s, { f: 190 * s.j(0.1), dur: 0.2, t60: 0.07, crackAmt: 0.2 });
    return s.add(o, burst(s, { dur: 0.1, color: 'pink', lp: 400, t60: 0.03 }), 0, 0.6);
  }, { lufs: -31 }],
];
