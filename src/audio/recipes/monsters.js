// Emberwild audio recipes — monsters (DESIGN §6), elite affixes, telegraph warnings, mini-bosses.
// Naming: mon_<typeId>_<aggro|attack|hurt|death|special>, mini_<name>_<move>.
import {
  thump, burst, crack, whoosh, riser, metal, wood, bone, boneRattle, chain, thud, crumble, rumble, crackle, fire,
  splash, bubbles, squelch, gurgle, hiss, explosion, shimmer, swirl, darkSwell, whisper, chord, tone, growl, roar,
  screech, caw, boom, hz,
} from '../instruments.js';

/** Voice helper: growl with a base profile overridden by contour options. */
const V = (P) => (s, o) => growl(s, Object.assign({}, P, o, { f0: (o.f0 ?? P.f0) * s.j(0.07) }));

const GHOUL = V({ f0: 230, vowel: 'a', rough: 0.7, roughRate: 55, breath: 0.6, sub: 0.1, jitter: 0.08, shift: 1.25, drive: 3 });
const DROWNED = V({ f0: 160, vowel: 'o', rough: 0.8, roughRate: 22, breath: 0.4, sub: 0.3, jitter: 0.1, shift: 1.0, drive: 2.5 });
const CHARRED = V({ f0: 210, vowel: 'a', rough: 0.6, roughRate: 60, breath: 0.9, sub: 0.1, jitter: 0.1, shift: 1.2, drive: 3.2 });
const KNIGHT = V({ f0: 85, vowel: 'o', rough: 0.4, roughRate: 30, breath: 0.2, sub: 0.4, jitter: 0.03, shift: 0.85, drive: 2, helmet: 210, lp: 3000 });
const WARDEN = V({ f0: 78, vowel: 'u', rough: 0.5, roughRate: 28, breath: 0.25, sub: 0.4, jitter: 0.04, shift: 0.8, drive: 2.2, helmet: 170, lp: 2800 });
const IMP = V({ f0: 900, vowel: 'e', rough: 0.5, roughRate: 70, breath: 0.2, sub: 0, jitter: 0.08, shift: 1.7, drive: 2.5, lp: 9000 });
const BLOAT = V({ f0: 62, vowel: 'o', rough: 0.9, roughRate: 16, breath: 0.3, sub: 0.6, jitter: 0.1, shift: 0.75, drive: 2.5, lp: 2500 });
const WORM = V({ f0: 48, vowel: 'o', rough: 0.8, roughRate: 25, breath: 0.4, sub: 0.6, jitter: 0.06, shift: 0.6, drive: 2.8, lp: 3000 });
const GOLEM = V({ f0: 45, vowel: 'o', rough: 0.9, roughRate: 18, breath: 0.2, sub: 0.6, jitter: 0.05, shift: 0.65, drive: 2.5, lp: 2000 });

const claw = (s) => whoosh(s, { dur: 0.22, f0: 900, f1: 3500, q: 2.2, at: 0.4, t60: 0.05 });
const jawRattle = (s, dur = 0.4, rate = 18) => {
  const n = Math.round(dur * rate), o = s.buf(dur + 0.1);
  for (let i = 0; i < n; i++) s.add(o, wood(s, { f: s.r(1300, 1900), dur: 0.05, t60: 0.015, crackAmt: 0.3, n: 2 }), i / rate + s.r(0, 0.01), s.r(0.5, 1));
  return o;
};
const heavyStep = (s, metalAmt = 0.3) => {
  const o = thud(s, { dur: 0.3, f: 55, cloth: 0 });
  if (metalAmt) s.add(o, chain(s, { dur: 0.25, count: 5 }), 0, metalAmt);
  return o;
};

export default [
  // ------------------------------------------------------------------ Ash-ghoul
  ['mon_ghoul_aggro', 'Ember Witherling spots the hero: rising raspy shriek', (s) => GHOUL(s, { dur: 0.7, f0: 210, fpeak: 420, f1: 260 }), { vars: 3, interval: 0.25 }],
  ['mon_ghoul_attack', 'Ember Witherling claw attack: snarl and swipe', (s) => {
    const o = GHOUL(s, { dur: 0.35, f0: 260, fpeak: 330, f1: 200, att: 0.01 });
    return s.add(o, claw(s), 0.05, 0.6);
  }, { vars: 3 }],
  ['mon_ghoul_lunge', 'Ember Witherling lunge (telegraphed leap)', (s) => {
    const o = whoosh(s, { dur: 0.4, f0: 300, f1: 1800, q: 1.4, at: 0.5 });
    return s.add(o, GHOUL(s, { dur: 0.4, f0: 300, fpeak: 380, f1: 300 }), 0, 0.8);
  }],
  ['mon_ghoul_hurt', 'Ember Witherling hurt yelp', (s) => GHOUL(s, { dur: 0.25, f0: 360, f1: 220, att: 0.005 }), { vars: 3, cap: 2, interval: 0.15 }],
  ['mon_ghoul_death', 'Ember Witherling death rattle', (s) => GHOUL(s, { dur: 0.8, f0: 260, f1: 110, vowel: ['a', 'o'], att: 0.01 }), { vars: 3 }],

  // ------------------------------------------------------------------ Drowned ghoul
  ['mon_ghoulDrowned_aggro', 'Drowned witherling aggro: gurgling moan', (s) => {
    const o = DROWNED(s, { dur: 0.9, f0: 150, fpeak: 250, f1: 140 });
    return s.add(o, bubbles(s, { dur: 0.8, count: 8, fmin: 200, fmax: 800 }), 0, 0.5);
  }, { vars: 2, interval: 0.25 }],
  ['mon_ghoulDrowned_attack', 'Drowned witherling swipe: wet snarl', (s) => {
    const o = DROWNED(s, { dur: 0.4, f0: 180, fpeak: 220, f1: 150 });
    return s.add(o, claw(s), 0.05, 0.5);
  }],
  ['mon_ghoulDrowned_grab', 'Drowned witherling grabs and slows the hero: wet slap and gurgle', (s) => {
    const o = s.buf(0.7);
    s.add(o, squelch(s, { dur: 0.3, f0: 1400, f1: 300 }), 0, 0.9);
    s.add(o, thump(s, { f0: 140, f1: 60, dur: 0.2, t60: 0.1 }), 0, 0.6);
    s.add(o, gurgle(s, { dur: 0.6, f: 110 }), 0.08, 0.6);
    return o;
  }],
  ['mon_ghoulDrowned_hurt', 'Drowned witherling hurt: wet choke', (s) => DROWNED(s, { dur: 0.3, f0: 230, f1: 160 }), { vars: 3, cap: 2, interval: 0.15 }],
  ['mon_ghoulDrowned_death', 'Drowned witherling death: drowning gurgle', (s) => {
    const o = DROWNED(s, { dur: 0.9, f0: 190, f1: 90 });
    return s.add(o, bubbles(s, { dur: 0.9, count: 12, fmin: 150, fmax: 700 }), 0.1, 0.6);
  }],

  // ------------------------------------------------------------------ Charred ghoul
  ['mon_ghoulCharred_aggro', 'Charred witherling aggro: crackling rasp', (s) => {
    const o = CHARRED(s, { dur: 0.7, f0: 200, fpeak: 380, f1: 240 });
    return s.add(o, crackle(s, { dur: 0.7, rate: 40 }), 0, 0.4);
  }, { interval: 0.25 }],
  ['mon_ghoulCharred_attack', 'Charred witherling attack: hiss and ember swipe', (s) => {
    const o = CHARRED(s, { dur: 0.35, f0: 250, fpeak: 320, f1: 200 });
    s.add(o, claw(s), 0.05, 0.5);
    return s.add(o, crackle(s, { dur: 0.35, rate: 60, decay: 0.2 }), 0.05, 0.4);
  }],
  ['mon_ghoulCharred_hurt', 'Charred witherling hurt: sizzling yelp', (s) => CHARRED(s, { dur: 0.25, f0: 340, f1: 220 }), { vars: 3, cap: 2, interval: 0.15 }],
  ['mon_ghoulCharred_death', 'Charred witherling death: rasp crumbling into ash', (s) => {
    const o = CHARRED(s, { dur: 0.7, f0: 240, f1: 100 });
    return s.add(o, hiss(s, { dur: 0.7, f: 3000, att: 0.05, t60: 0.5 }), 0.1, 0.4);
  }],

  // ------------------------------------------------------------------ Hollowsworn Knight
  ['mon_knight_aggro', 'Hollowsworn Knight aggro: hollow groan inside the helm, armour shake', (s) => {
    const o = s.buf(1.2);
    s.add(o, KNIGHT(s, { dur: 1.1, f0: 75, fpeak: 95, f1: 80, att: 0.1 }), 0, 1);
    s.add(o, chain(s, { dur: 0.6, count: 10 }), 0.05, 0.3);
    return o;
  }, { interval: 0.3 }],
  ['mon_knight_attack', 'Hollowsworn Knight wind-up grunt and heavy swing', (s) => {
    const o = s.buf(0.7);
    s.add(o, KNIGHT(s, { dur: 0.45, f0: 90, fpeak: 105, f1: 80 }), 0, 0.8);
    s.add(o, whoosh(s, { dur: 0.6, f0: 150, f1: 900, q: 1.2, at: 0.7, color: 'pink' }), 0.05, 0.8);
    return o;
  }],
  ['mon_knight_smash', 'Hollowsworn Knight overhead smash lands', (s) => {
    const o = s.buf(0.9);
    s.add(o, thump(s, { f0: 140, f1: 38, dur: 0.6, t60: 0.35, click: 0.6, drive: 2 }), 0, 1);
    s.add(o, metal(s, { f: 500, dur: 0.6, t60: 0.35 }), 0, 0.4);
    s.add(o, crumble(s, { dur: 0.8, count: 8, rumbleAmt: 0.4 }), 0.02, 0.5);
    return o;
  }, { lufs: -15 }],
  ['mon_knight_step', 'Hollowsworn Knight heavy armoured footstep', (s) => heavyStep(s, 0.35), { lufs: -27, vars: 3, interval: 0.1 }],
  ['mon_knight_hurt', 'Hollowsworn Knight hurt: grunt and plate clank', (s) => {
    const o = KNIGHT(s, { dur: 0.35, f0: 100, f1: 85 });
    return s.add(o, metal(s, { f: 800, dur: 0.3, t60: 0.15 }), 0, 0.3);
  }, { vars: 3, cap: 2, interval: 0.2 }],
  ['mon_knight_death', 'Hollowsworn Knight death: long fading groan', (s) => KNIGHT(s, { dur: 1.3, f0: 95, fpeak: 100, f1: 55, att: 0.02 })],

  // ------------------------------------------------------------------ Molten Hollowsworn
  ['mon_knightMolten_aggro', 'Molten Hollowsworn aggro: groan with roaring fire', (s) => {
    const o = KNIGHT(s, { dur: 1.1, f0: 72, fpeak: 92, f1: 78, att: 0.1 });
    return s.add(o, fire(s, { dur: 1.1, att: 0.1, t60: 0.8, crack: 0.5 }), 0, 0.5);
  }, { interval: 0.3 }],
  ['mon_knightMolten_attack', 'Molten Hollowsworn swing with flame trail', (s) => {
    const o = s.buf(0.7);
    s.add(o, KNIGHT(s, { dur: 0.45, f0: 88, fpeak: 100, f1: 80 }), 0, 0.7);
    s.add(o, fire(s, { dur: 0.6, att: 0.2, t60: 0.3, crack: 0.4 }), 0.05, 0.7);
    return o;
  }],
  ['mon_knightMolten_slam', 'Molten Hollowsworn fire slam (circle)', (s) => {
    const o = explosion(s, { dur: 1.2, size: 0.9, debris: 0.3, fire: 0.8 });
    return s.add(o, metal(s, { f: 480, dur: 0.6, t60: 0.3 }), 0, 0.3);
  }, { lufs: -14 }],
  ['mon_knightMolten_hurt', 'Molten Hollowsworn hurt: grunt and hiss', (s) => {
    const o = KNIGHT(s, { dur: 0.35, f0: 98, f1: 85 });
    return s.add(o, hiss(s, { dur: 0.35, f: 3500, att: 0.01, t60: 0.2 }), 0, 0.4);
  }, { vars: 3, cap: 2, interval: 0.2 }],
  ['mon_knightMolten_death', 'Molten Hollowsworn death: groan dissolving into hiss', (s) => {
    const o = KNIGHT(s, { dur: 1.2, f0: 92, f1: 55 });
    return s.add(o, hiss(s, { dur: 1.2, f: 3000, att: 0.2, t60: 0.8 }), 0, 0.5);
  }],

  // ------------------------------------------------------------------ Bone Archer
  ['mon_archer_aggro', 'Bone Archer aggro: jaw rattle and hollow hiss', (s) => {
    const o = jawRattle(s, 0.45);
    return s.add(o, whisper(s, { dur: 0.5, vowels: ['a', 'i'], shift: 0.9 }), 0, 0.5);
  }, { interval: 0.3 }],
  ['mon_archer_attack', 'Bone Archer looses (alias of bow)', (s) => {
    const o = s.buf(0.4);
    s.add(o, s.mul(s.pluck(0.35, 98, { decay: 0.985, bright: 0.5 }), 1), 0, 0.8);
    s.add(o, whoosh(s, { dur: 0.2, f0: 1500, f1: 4000, q: 3, at: 0.2, t60: 0.04 }), 0, 0.6);
    return o;
  }],
  ['mon_archer_bow', 'Bow draw creak then string twang', (s) => {
    const o = s.buf(0.75);
    const cr = s.osc('saw', 0.4, s.randomWalk(0.4, 40, 90, 160, 0.008)); s.bp(cr, [[0, 700], [0.4, 1300]], 4); s.mul(cr, s.env(0.4, [[0, 0], [0.1, 0.7], [0.38, 1], [0.4, 0]]));
    s.add(o, cr, 0, 0.35);
    s.add(o, s.pluck(0.35, 98, { decay: 0.985, bright: 0.5 }), 0.4, 0.9);
    s.add(o, whoosh(s, { dur: 0.2, f0: 1500, f1: 4000, q: 3, at: 0.2, t60: 0.04 }), 0.4, 0.6);
    return o;
  }],
  ['mon_archer_arrow', 'Arrow whizzing past (attach to projectile)', (s) => {
    const o = s.noise(0.45, 'white');
    s.bp(o, [[0, 4200], [0.45, 1800, 'e']], 4);
    return s.mul(o, s.swell(0.45, 0.45, 1.5, 0.08));
  }, { vars: 3, cap: 4, interval: 0.04, lufs: -22 }],
  ['mon_archer_arrow_hit', 'Arrow thunks into ground / target', (s) => {
    const o = wood(s, { f: 320, dur: 0.2, t60: 0.06, crackAmt: 0.4 });
    return s.add(o, thump(s, { f0: 200, f1: 90, dur: 0.12, t60: 0.05 }), 0, 0.5);
  }, { vars: 3, cap: 4, interval: 0.03, lufs: -20 }],
  ['mon_archer_hurt', 'Bone Archer hurt: bone clack', (s) => bone(s, { f: 1300, dur: 0.2, rattle: 2 }), { vars: 3, cap: 2, interval: 0.15 }],
  ['mon_archer_death', 'Bone Archer death: hollow exhale', (s) => {
    const o = whisper(s, { dur: 0.6, vowels: ['a', 'u'], shift: 0.8 });
    return s.add(o, jawRattle(s, 0.25, 14), 0, 0.5);
  }],

  // ------------------------------------------------------------------ Cinder Imp
  ['mon_imp_aggro', 'Cinder Imp aggro: chittering cackle', (s) => {
    const o = s.buf(0.6);
    for (let i = 0; i < 4; i++) s.add(o, IMP(s, { dur: 0.1, f0: 1100 - i * 80, fpeak: 1300 - i * 80, f1: 950 - i * 80, att: 0.005 }), i * 0.11, 0.9);
    return o;
  }, { interval: 0.3 }],
  ['mon_imp_attack', 'Cinder Imp attack screech', (s) => IMP(s, { dur: 0.3, f0: 900, fpeak: 1300, f1: 800 })],
  ['mon_imp_fireball_cast', 'Cinder Imp hurls a fireball', (s) => {
    const o = s.buf(0.5);
    s.add(o, IMP(s, { dur: 0.25, f0: 1000, fpeak: 1200, f1: 900 }), 0, 0.5);
    s.add(o, whoosh(s, { dur: 0.4, f0: 400, f1: 2400, q: 1.2, at: 0.3 }), 0.05, 0.6);
    s.add(o, fire(s, { dur: 0.4, att: 0.02, t60: 0.2, crack: 0.5 }), 0.05, 0.6);
    return o;
  }],
  ['mon_imp_fireball_impact', 'Imp fireball impact: small fire burst', (s) => {
    const o = s.buf(0.7);
    s.add(o, thump(s, { f0: 160, f1: 55, dur: 0.3, t60: 0.15, click: 0.4 }), 0, 0.7);
    s.add(o, fire(s, { dur: 0.65, att: 0.005, t60: 0.35, crack: 0.6, f1: 2500 }), 0, 0.9);
    return o;
  }, { lufs: -17, cap: 4 }],
  ['mon_imp_flee', 'Cinder Imp flees when hit: panicked squeals', (s) => {
    const o = s.buf(0.6);
    for (let i = 0; i < 3; i++) s.add(o, IMP(s, { dur: 0.15, f0: 1300, fpeak: 1600, f1: 1100 }), i * 0.16, 0.8);
    return o;
  }],
  ['mon_imp_flap_loop', 'Cinder Imp wing flaps (hovering loop)', (s) => {
    const P = 1 / 9, dur = 9 * P + 0.3, o = s.buf(dur);
    for (let k = -1; k < 13; k++) s.add(o, burst(s, { dur: 0.08, color: 'pink', lp: 700, att: 0.01, t60: 0.04 }), k * P, 1);
    return o;
  }, { lufs: -29, cap: 3 }],
  ['mon_imp_hurt', 'Cinder Imp hurt squeal', (s) => IMP(s, { dur: 0.2, f0: 1250, f1: 800 }), { vars: 3, cap: 2, interval: 0.15 }],
  ['mon_imp_death', 'Cinder Imp death squeal', (s) => IMP(s, { dur: 0.45, f0: 1200, fpeak: 1400, f1: 500 })],

  // ------------------------------------------------------------------ Tomb Warden (shield bearer)
  ['mon_shieldbearer_aggro', 'Tomb Warden aggro: war grunt and shield bang', (s) => {
    const o = s.buf(0.9);
    s.add(o, metal(s, { f: 300, dur: 0.6, t60: 0.4 }), 0, 0.6);
    s.add(o, thump(s, { f0: 120, f1: 60, dur: 0.2, t60: 0.1 }), 0, 0.6);
    s.add(o, WARDEN(s, { dur: 0.7, f0: 80, fpeak: 95, f1: 75 }), 0.1, 0.8);
    return o;
  }, { interval: 0.3 }],
  ['mon_shieldbearer_attack', 'Tomb Warden attack grunt', (s) => WARDEN(s, { dur: 0.4, f0: 88, fpeak: 100, f1: 80 })],
  ['mon_shieldbearer_bash', 'Tomb Warden shield bash', (s) => {
    const o = s.buf(0.7);
    s.add(o, whoosh(s, { dur: 0.3, f0: 200, f1: 900, q: 1, at: 0.8 }), 0, 0.5);
    s.add(o, metal(s, { f: 340, dur: 0.5, t60: 0.3, n: 7, bright: 0.5 }), 0.25, 0.9);
    s.add(o, thump(s, { f0: 150, f1: 50, dur: 0.35, t60: 0.18, click: 0.5, drive: 1.8 }), 0.25, 0.9);
    return o;
  }],
  ['mon_shieldbearer_block', 'Tomb Warden blocks a frontal hit with the shield', (s) => {
    const o = metal(s, { f: s.r(470, 520), dur: 0.5, t60: 0.25, n: 7, bright: 0.55 });
    return s.add(o, thud(s, { dur: 0.25, f: 80, cloth: 0 }), 0, 0.6);
  }, { vars: 3, cap: 3, interval: 0.04, lufs: -17 }],
  ['mon_shieldbearer_hurt', 'Tomb Warden hurt grunt', (s) => WARDEN(s, { dur: 0.3, f0: 95, f1: 80 }), { vars: 3, cap: 2, interval: 0.2 }],
  ['mon_shieldbearer_death', 'Tomb Warden death groan', (s) => WARDEN(s, { dur: 1.1, f0: 90, f1: 50 })],

  // ------------------------------------------------------------------ Bloated Corpse
  ['mon_bloater_aggro', 'Bloated Corpse aggro: wet belching groan', (s) => BLOAT(s, { dur: 1.0, f0: 60, fpeak: 80, f1: 55, vowel: ['o', 'a'] }), { interval: 0.3 }],
  ['mon_bloater_attack', 'Bloated Corpse lurching belch', (s) => {
    const o = BLOAT(s, { dur: 0.5, f0: 70, f1: 60 });
    return s.add(o, bubbles(s, { dur: 0.5, count: 6, fmin: 150, fmax: 500 }), 0, 0.5);
  }],
  ['mon_bloater_swell', 'Bloated Corpse swells before exploding (1.2 s warning)', (s) => {
    const o = s.buf(1.3);
    const sq = s.noise(1.2, 'pink'); s.bp(sq, [[0, 300], [1.2, 1600, 'e']], 4); s.mul(sq, s.swell(1.2, 0.95, 1.5, 0.05));
    s.add(o, sq, 0, 0.8);
    s.add(o, BLOAT(s, { dur: 1.2, f0: 55, f1: 110, att: 0.2 }), 0, 0.6);
    s.add(o, bubbles(s, { dur: 1.2, count: 18, fmin: 200, fmax: 900 }), 0, 0.5);
    const cr = s.osc('saw', 1.2, s.randomWalk(1.2, 25, 60, 140, 0.01)); s.bp(cr, 1200, 5); s.mul(cr, s.swell(1.2, 0.9, 2, 0.1));
    s.add(o, cr, 0, 0.25);
    return o;
  }, { lufs: -17, cap: 3 }],
  ['mon_bloater_explode', 'Bloated Corpse bursts: wet explosion of gore and gas', (s) => {
    const o = explosion(s, { dur: 1.4, size: 0.9, debris: 0.2, fire: 0 });
    for (let i = 0; i < 6; i++) s.add(o, squelch(s, { dur: 0.35, f0: s.r(1200, 2800), f1: s.r(250, 500) }), s.r(0, 0.3), s.r(0.5, 0.9));
    s.add(o, hiss(s, { dur: 1.2, f: 2500, att: 0.05, t60: 0.8 }), 0.05, 0.4);
    s.add(o, bubbles(s, { dur: 1.2, count: 14, fmin: 200, fmax: 700 }), 0.2, 0.5);
    return o;
  }, { lufs: -13, cap: 4 }],
  ['mon_bloater_hurt', 'Bloated Corpse hurt: squish and gurgle', (s) => {
    const o = squelch(s, { dur: 0.3 });
    return s.add(o, BLOAT(s, { dur: 0.3, f0: 75, f1: 65 }), 0, 0.6);
  }, { vars: 3, cap: 2, interval: 0.2 }],
  ['mon_bloater_death', 'Bloated Corpse dying gurgle (before it bursts)', (s) => gurgle(s, { dur: 0.6, f: 70 })],

  // ------------------------------------------------------------------ Ashmaw Burrower
  ['mon_burrower_aggro', 'Ashmaw Burrower aggro: subterranean roar', (s) => {
    const o = WORM(s, { dur: 1.2, f0: 45, fpeak: 70, f1: 50, att: 0.15 });
    return s.add(o, rumble(s, { dur: 1.2, f: 90, t60: 1.0 }), 0, 0.6);
  }, { interval: 0.4 }],
  ['mon_burrower_attack', 'Ashmaw Burrower bite: crunching chomp', (s) => {
    const o = s.buf(0.7);
    s.add(o, thump(s, { f0: 150, f1: 50, dur: 0.3, t60: 0.15, click: 0.6, drive: 2 }), 0, 0.9);
    s.add(o, bone(s, { f: 900, dur: 0.25, rattle: 3 }), 0, 0.6);
    s.add(o, squelch(s, { dur: 0.3, f0: 1500, f1: 300 }), 0.02, 0.5);
    s.add(o, WORM(s, { dur: 0.5, f0: 60, fpeak: 75, f1: 50 }), 0, 0.5);
    return o;
  }],
  ['mon_burrower_burrow', 'Ashmaw Burrower digs underground', (s) => {
    const o = s.buf(1.1);
    s.add(o, crumble(s, { dur: 1.0, count: 14, f: 200, rumbleAmt: 0.7 }), 0, 0.9);
    s.add(o, whoosh(s, { dur: 0.8, f0: 900, f1: 150, q: 0.8, color: 'brown', at: 0.3 }), 0.1, 0.6);
    return o;
  }],
  ['mon_burrower_emerge', 'Ashmaw Burrower erupts from the ground', (s) => {
    const o = s.buf(1.3);
    s.add(o, thump(s, { f0: 130, f1: 36, dur: 0.6, t60: 0.4, click: 0.6, drive: 2 }), 0, 1);
    s.add(o, crumble(s, { dur: 1.2, count: 18, f: 220, rumbleAmt: 0.6 }), 0, 0.8);
    s.add(o, WORM(s, { dur: 0.9, f0: 55, fpeak: 85, f1: 50, att: 0.05 }), 0.05, 0.7);
    return o;
  }, { lufs: -14 }],
  ['mon_burrower_tunnel_loop', 'Ashmaw Burrower moving underground: rumble and gravel (loop)', (s) => {
    const o = rumble(s, { dur: 2.3, f: 100, t60: 99, att: 0.01, motion: 0.6 });
    return s.add(o, crackle(s, { dur: 2.3, rate: 40, fmin: 600, fmax: 2500, gmax: 0.01 }), 0, 0.6);
  }, { lufs: -26, cap: 2 }],
  ['mon_burrower_hurt', 'Ashmaw Burrower hurt: low screech', (s) => WORM(s, { dur: 0.4, f0: 80, fpeak: 100, f1: 70 }), { vars: 2, cap: 2, interval: 0.2 }],
  ['mon_burrower_death', 'Ashmaw Burrower death: long descending roar', (s) => WORM(s, { dur: 1.4, f0: 75, fpeak: 85, f1: 35 })],

  // ------------------------------------------------------------------ Bonewalker (ally skeleton)
  ['mon_skeleton_rise', 'Bonewalker minion rises: bones snap together', (s) => {
    const o = s.reverse(boneRattle(s, { dur: 0.6, count: 10, f: 1200 }));
    return s.add(o, darkSwell(s, { dur: 0.6, f: 90, at: 0.8, whisperAmt: 0.2 }), 0, 0.4);
  }, { lufs: -20, cap: 3 }],
  ['mon_skeleton_aggro', 'Bonewalker jaw rattle', (s) => jawRattle(s, 0.3, 20), { lufs: -22 }],
  ['mon_skeleton_attack', 'Bonewalker sword swing with bone clack', (s) => {
    const o = whoosh(s, { dur: 0.25, f0: 600, f1: 2800, q: 2, at: 0.45, t60: 0.05 });
    return s.add(o, wood(s, { f: 1400, dur: 0.06, t60: 0.02, crackAmt: 0.3, n: 2 }), 0, 0.4);
  }, { vars: 3, lufs: -21, cap: 3 }],
  ['mon_skeleton_hurt', 'Bonewalker hurt: bone clack', (s) => bone(s, { f: 1500, dur: 0.15, rattle: 1 }), { vars: 2, lufs: -22 }],
  ['mon_skeleton_death', 'Bonewalker crumbles', (s) => boneRattle(s, { dur: 0.7, count: 10, f: 1300 }), { lufs: -20 }],
  ['mon_skeletonMage_attack', 'Bone mage minion casts a shadow bolt', (s) => {
    const o = darkSwell(s, { dur: 0.35, f: 120, at: 0.3, whisperAmt: 0.3 });
    return s.add(o, whoosh(s, { dur: 0.3, f0: 500, f1: 2500, q: 2, at: 0.4 }), 0.05, 0.6);
  }, { vars: 2, lufs: -21, cap: 3 }],
  ['mon_skeletonMage_impact', 'Bone mage bolt impact', (s) => {
    const o = thump(s, { f0: 170, f1: 70, dur: 0.2, t60: 0.1 });
    return s.add(o, darkSwell(s, { dur: 0.25, f: 80, at: 0.05, whisperAmt: 0.3 }), 0, 0.6);
  }, { vars: 2, lufs: -20, cap: 3 }],

  // ------------------------------------------------------------------ Barrow Golem (ally)
  ['mon_golem_aggro', 'Barrow Golem stone-grinding groan', (s) => {
    const o = GOLEM(s, { dur: 1.0, f0: 45, fpeak: 55, f1: 42, att: 0.1 });
    return s.add(o, crumble(s, { dur: 1.0, count: 6, rumbleAmt: 0.2 }), 0, 0.4);
  }, { lufs: -20 }],
  ['mon_golem_attack', 'Barrow Golem swing', (s) => {
    const o = whoosh(s, { dur: 0.5, f0: 120, f1: 600, q: 1, at: 0.6, color: 'brown' });
    return s.add(o, GOLEM(s, { dur: 0.4, f0: 50, f1: 45 }), 0, 0.5);
  }, { lufs: -19 }],
  ['mon_golem_slam', 'Barrow Golem slam: heavy ground impact', (s) => {
    const o = s.buf(1.1);
    s.add(o, thump(s, { f0: 130, f1: 36, dur: 0.7, t60: 0.45, click: 0.5, drive: 2 }), 0, 1);
    s.add(o, crumble(s, { dur: 1.0, count: 12, rumbleAmt: 0.5 }), 0, 0.6);
    s.add(o, squelch(s, { dur: 0.3, f0: 900, f1: 200 }), 0, 0.3);
    return o;
  }, { lufs: -15 }],
  ['mon_golem_step', 'Barrow Golem heavy footstep', (s) => {
    const o = thud(s, { dur: 0.35, f: 45, cloth: 0 });
    return s.add(o, crumble(s, { dur: 0.3, count: 3, rumbleAmt: 0 }), 0, 0.3);
  }, { lufs: -26, vars: 3, interval: 0.15 }],
  ['mon_golem_hurt', 'Barrow Golem hurt: stone crack', (s) => {
    const o = crack(s, { dur: 0.1, hp: 500, t60: 0.04 });
    return s.add(o, GOLEM(s, { dur: 0.4, f0: 55, f1: 48 }), 0, 0.7);
  }, { lufs: -20, vars: 2, interval: 0.25 }],
  ['mon_golem_death', 'Barrow Golem collapses into rubble and bone', (s) => {
    const o = crumble(s, { dur: 1.8, count: 26, f: 220, rumbleAmt: 0.8 });
    s.add(o, GOLEM(s, { dur: 1.0, f0: 55, f1: 35 }), 0, 0.6);
    return s.add(o, boneRattle(s, { dur: 1.0, count: 10 }), 0.3, 0.4);
  }],

  // ------------------------------------------------------------------ elites & affixes
  ['elite_aggro', 'Champion / rare elite pack spotted: sinister brass hit and shimmer', (s) => {
    const o = s.buf(1.6);
    s.add(o, chord(s, { notes: [hz(38), hz(45), hz(50)], dur: 1.3, timbre: 'brass', att: 0.02, rel: 0.8, cutoff: 1600, drive: 1.5 }), 0, 0.8);
    s.add(o, thump(s, { f0: 120, f1: 40, dur: 0.8, t60: 0.6 }), 0, 0.7);
    s.add(o, shimmer(s, { dur: 1.3, count: 14, fmin: 2000, fmax: 5000, rise: true }), 0.1, 0.3);
    return o;
  }, { pos: false, interval: 3, prio: 7 }],
  ['affix_haste', 'Elite affix "fast": speed surge whoosh', (s) => whoosh(s, { dur: 0.5, f0: 300, f1: 3000, q: 1.5, at: 0.7 }), { lufs: -21 }],
  ['affix_teleport', 'Elite affix "teleporting": warp zip and pop', (s) => {
    const o = tone(s, { dur: 0.35, f0: 1600, f1: 150, type: 'saw', t60: 0.25 }); s.lp(o, 3000);
    s.add(o, whoosh(s, { dur: 0.35, f0: 3000, f1: 400, q: 2, at: 0.2 }), 0, 0.7);
    return s.add(o, thump(s, { f0: 250, f1: 90, dur: 0.15, t60: 0.06 }), 0.3, 0.6);
  }],
  ['affix_shield', 'Elite affix "shielding": arcane bubble hum and chime', (s) => {
    const o = swirl(s, { dur: 0.9, f0: 300, f1: 500, vib: 5, noiseAmt: 0.2, att: 0.2, t60: 0.5 });
    return s.add(o, shimmer(s, { dur: 0.8, count: 8, fmin: 1500, fmax: 3500 }), 0.1, 0.4);
  }],
  ['affix_multiply', 'Elite affix "multiplying": wet split and pop', (s) => {
    const o = squelch(s, { dur: 0.4, f0: 600, f1: 2000 });
    s.add(o, thump(s, { f0: 200, f1: 400, drop: 0.1, dur: 0.15, t60: 0.08, click: 0 }), 0.25, 0.6);
    return s.add(o, thump(s, { f0: 220, f1: 450, drop: 0.1, dur: 0.15, t60: 0.08, click: 0 }), 0.35, 0.5);
  }],
  ['affix_drain', 'Elite affix "vampiric": life-draining slurp', (s) => {
    const o = s.noise(0.7, 'pink'); s.bp(o, [[0, 3000], [0.7, 300, 'e']], 5); s.mul(o, s.env(0.7, [[0, 0], [0.2, 1], [0.7, 0]]));
    return s.add(o, darkSwell(s, { dur: 0.7, f: 70, at: 0.6, whisperAmt: 0.2 }), 0, 0.5);
  }],
  ['affix_frost_pulse', 'Elite affix "frozen aura": icy pulse', (s) => {
    const o = whoosh(s, { dur: 0.6, f0: 6000, f1: 2500, q: 0.8, color: 'white', at: 0.2 });
    return s.add(o, crackle(s, { dur: 0.6, rate: 60, fmin: 4000, fmax: 9000, decay: 0.3 }), 0, 0.6);
  }],
  ['affix_molten', 'Elite affix "molten trail": sizzling lava burst', (s) => {
    const o = hiss(s, { dur: 0.7, f: 3000, att: 0.02, t60: 0.5 });
    s.add(o, bubbles(s, { dur: 0.6, count: 6, fmin: 150, fmax: 500 }), 0, 0.7);
    return s.add(o, crackle(s, { dur: 0.6, rate: 40, decay: 0.3 }), 0, 0.5);
  }],

  // ------------------------------------------------------------------ telegraph warnings
  ['telegraph_warn', 'Red ground marker appears: soft rising warning tone', (s) => {
    const o = s.buf(0.6);
    s.add(o, tone(s, { dur: 0.6, f0: 300, f1: 520, type: 'tri', att: 0.3, t60: 0.25, hold: 0.15 }), 0, 0.5);
    s.add(o, tone(s, { dur: 0.6, f0: 450, f1: 780, type: 'tri', att: 0.3, t60: 0.25, hold: 0.15 }), 0, 0.3);
    s.add(o, whoosh(s, { dur: 0.6, f0: 400, f1: 2000, q: 1.5, at: 0.85 }), 0, 0.4);
    return o;
  }, { cap: 2, interval: 0.15 }],
  ['telegraph_warn_big', 'Boss / big attack marker: low brass swell and riser', (s) => {
    const o = s.buf(1.1);
    s.add(o, chord(s, { notes: [hz(33), hz(40)], dur: 1.0, timbre: 'brass', att: 0.7, rel: 0.2, cutoff: 1200, drive: 2 }), 0, 0.7);
    s.add(o, riser(s, { dur: 1.0, f0: 200, f1: 1500 }), 0, 0.5);
    return o;
  }, { lufs: -18, cap: 2, interval: 0.3, range: 2.5 }],

  // ------------------------------------------------------------------ mini-bosses
  // Harrowgast, the Field-Reaper (Grey Fields)
  ['mini_harrowgast_aggro', 'Dornmahd awakens: raspy cackling roar, crows and rustling straw', (s) => {
    const o = s.buf(2.2);
    s.add(o, growl(s, { dur: 1.6, f0: 120, fpeak: 170, f1: 100, vowel: ['a', 'e'], rough: 0.8, roughRate: 50, breath: 0.7, sub: 0.2, drive: 3, shift: 1.05 }), 0, 0.9);
    for (let i = 0; i < 4; i++) s.add(o, caw(s, { f: s.r(550, 750) }), 0.4 + i * s.r(0.2, 0.35), 0.35);
    s.add(o, burst(s, { dur: 1.5, color: 'white', bp: 3000, q: 0.5, att: 0.3, t60: 0.8 }), 0.2, 0.3);
    return o;
  }],
  ['mini_harrowgast_sweep', 'Dornmahd scythe sweep: wide whoosh with a metallic shing', (s) => {
    const o = s.buf(0.9);
    s.add(o, whoosh(s, { dur: 0.7, f0: 250, f1: 2200, q: 1.3, at: 0.55 }), 0, 1);
    const sh = s.noise(0.5, 'white'); s.bp(sh, [[0, 4000], [0.5, 7000]], 6); s.mul(sh, s.env(0.5, [[0, 0], [0.3, 1], [0.5, 0]]));
    s.add(o, sh, 0.15, 0.4);
    s.add(o, metal(s, { f: 1700, dur: 0.6, t60: 0.5, n: 5 }), 0.4, 0.25);
    return o;
  }],
  ['mini_harrowgast_crows', 'Dornmahd crow swarm: flapping cawing flock', (s) => {
    const o = s.buf(1.8);
    for (let i = 0; i < 12; i++) s.add(o, caw(s, { f: s.r(500, 850), dur: s.r(0.2, 0.35) }), s.r(0, 1.3), s.r(0.3, 0.7));
    for (let k = 0; k < 30; k++) s.add(o, burst(s, { dur: 0.08, color: 'pink', lp: 900, att: 0.01, t60: 0.04 }), k * 0.055, 0.6);
    return o;
  }],
  ['mini_harrowgast_summon', 'Dornmahd summons witherlings from the soil', (s) => {
    const o = s.buf(1.8);
    s.add(o, crumble(s, { dur: 1.6, count: 18, f: 200, rumbleAmt: 0.8 }), 0, 0.8);
    for (let i = 0; i < 3; i++) s.add(o, GHOUL(s, { dur: 0.7, f0: 200, fpeak: 330, f1: 220 }), 0.4 + i * 0.3, 0.4);
    return o;
  }],
  ['mini_harrowgast_hurt', 'Dornmahd hurt rasp', (s) => growl(s, { dur: 0.4, f0: 150, f1: 120, vowel: 'a', rough: 0.8, breath: 0.7, drive: 3 }), { vars: 2, interval: 0.3 }],
  ['mini_harrowgast_death', 'Dornmahd dies: long shriek, crows scatter, straw collapses', (s) => {
    const o = s.buf(2.8);
    s.add(o, growl(s, { dur: 1.8, f0: 160, fpeak: 220, f1: 70, vowel: ['a', 'o'], rough: 0.8, breath: 0.7, drive: 3, shift: 1.1 }), 0, 0.9);
    for (let i = 0; i < 8; i++) s.add(o, caw(s, { f: s.r(500, 800) }), 0.8 + s.r(0, 1.4), 0.35);
    s.add(o, thud(s, { dur: 0.5, f: 60 }), 1.6, 0.8);
    return o;
  }],
  // The Silt Abbot (Catacombs)
  ['mini_siltAbbot_aggro', 'Archivist Morvel: gurgling chant and lantern chime', (s) => {
    const o = s.buf(2.2);
    for (const [f, t] of [[98, 0], [110, 0.6], [92, 1.1]]) s.add(o, DROWNED(s, { dur: 0.8, f0: f, f1: f * 0.95, vowel: 'o', rough: 0.4, shift: 0.85 }), t, 0.7);
    s.add(o, metal(s, { f: 1200, dur: 1.2, t60: 1.0, n: 5 }), 0.1, 0.25);
    s.add(o, bubbles(s, { dur: 2.0, count: 14, fmin: 200, fmax: 700 }), 0, 0.3);
    return s.reverb(o, { room: 0.85, wet: 0.35 });
  }],
  ['mini_siltAbbot_waterbolt', 'Archivist Morvel water bolt volley shot', (s) => {
    const o = whoosh(s, { dur: 0.4, f0: 500, f1: 2000, q: 1.2, at: 0.3 });
    return s.add(o, splash(s, { dur: 0.4, size: 0.5, bubblesN: 4 }), 0, 0.5);
  }, { cap: 4, interval: 0.05 }],
  ['mini_siltAbbot_lantern_slam', 'Archivist Morvel lantern slam: metal, glass and a ghostly water ring', (s) => {
    const o = s.buf(1.5);
    s.add(o, thump(s, { f0: 140, f1: 40, dur: 0.6, t60: 0.4, click: 0.5, drive: 2 }), 0, 1);
    s.add(o, metal(s, { f: 700, dur: 0.8, t60: 0.5 }), 0, 0.5);
    s.add(o, splash(s, { dur: 1.0, size: 1.6, bubblesN: 10 }), 0.02, 0.7);
    s.add(o, swirl(s, { dur: 1.0, f0: 600, f1: 200, noiseAmt: 0.3 }), 0.05, 0.4);
    return o;
  }],
  ['mini_siltAbbot_summon', 'Archivist Morvel pulls drowned witherlings from the water', (s) => {
    const o = s.buf(1.6);
    const ch = s.noise(1.5, 'pink'); s.lp(ch, 800); s.mul(ch, s.randomWalk(1.5, 8, 0.3, 1, 0.05)); s.mul(ch, s.env(1.5, [[0, 0], [0.4, 1], [1.5, 0]]));
    s.add(o, ch, 0, 0.7);
    s.add(o, bubbles(s, { dur: 1.4, count: 20, fmin: 150, fmax: 700 }), 0, 0.6);
    for (let i = 0; i < 2; i++) s.add(o, DROWNED(s, { dur: 0.8, f0: 150, fpeak: 220, f1: 140 }), 0.5 + i * 0.4, 0.5);
    return o;
  }],
  ['mini_siltAbbot_hurt', 'Archivist Morvel hurt: wet grunt', (s) => DROWNED(s, { dur: 0.4, f0: 120, f1: 100 }), { vars: 2, interval: 0.3 }],
  ['mini_siltAbbot_death', 'Archivist Morvel dies: drowning chant collapses, lantern shatters', (s) => {
    const o = s.buf(2.6);
    s.add(o, DROWNED(s, { dur: 1.6, f0: 120, fpeak: 130, f1: 60 }), 0, 0.9);
    s.add(o, bubbles(s, { dur: 2.0, count: 20, fmin: 150, fmax: 600 }), 0.3, 0.5);
    s.add(o, metal(s, { f: 1100, dur: 0.8, t60: 0.5 }), 1.3, 0.4);
    s.add(o, crack(s, { dur: 0.1 }), 1.3, 0.4);
    s.add(o, splash(s, { dur: 1.0, size: 1.5 }), 1.4, 0.8);
    return o;
  }],
  // Slagjaw, the Furnace Brute (Hollow)
  ['mini_slagjaw_aggro', 'Shaftbreaker roars, molten fire flaring', (s) => {
    const o = roar(s, { dur: 1.8, f0: 62, size: 1 });
    return s.add(o, fire(s, { dur: 1.8, att: 0.2, t60: 1.2, crack: 0.5 }), 0, 0.5);
  }],
  ['mini_slagjaw_charge', 'Shaftbreaker charges: pounding steps and a roar', (s) => {
    const o = s.buf(1.4);
    for (let i = 0; i < 6; i++) s.add(o, thud(s, { dur: 0.3, f: 50, cloth: 0 }), i * 0.2, 0.7 + i * 0.05);
    s.add(o, growl(s, { dur: 1.2, f0: 70, fpeak: 90, f1: 65, vowel: 'a', rough: 0.7, sub: 0.5, drive: 2.5, shift: 0.8 }), 0, 0.6);
    return o;
  }],
  ['mini_slagjaw_pound', 'Shaftbreaker ground pound with lava hiss', (s) => {
    const o = s.buf(1.4);
    s.add(o, thump(s, { f0: 140, f1: 34, dur: 0.8, t60: 0.5, click: 0.6, drive: 2 }), 0, 1);
    s.add(o, crumble(s, { dur: 1.2, count: 16, rumbleAmt: 0.6 }), 0, 0.6);
    s.add(o, hiss(s, { dur: 1.2, f: 3000, att: 0.05, t60: 0.8 }), 0.05, 0.4);
    return o;
  }],
  ['mini_slagjaw_spit', 'Shaftbreaker spits a lava glob', (s) => {
    const o = s.buf(1.0);
    s.add(o, growl(s, { dur: 0.3, f0: 90, f1: 70, vowel: 'o', rough: 0.8, breath: 0.6, drive: 3 }), 0, 0.6);
    s.add(o, whoosh(s, { dur: 0.4, f0: 300, f1: 1500, q: 1, at: 0.3 }), 0.15, 0.5);
    s.add(o, fire(s, { dur: 0.6, att: 0.02, t60: 0.4, crack: 0.5 }), 0.2, 0.6);
    s.add(o, hiss(s, { dur: 0.6, f: 2500, att: 0.05, t60: 0.4 }), 0.35, 0.4);
    return o;
  }],
  ['mini_slagjaw_hurt', 'Shaftbreaker hurt grunt', (s) => growl(s, { dur: 0.45, f0: 80, f1: 70, vowel: 'a', rough: 0.7, sub: 0.5, drive: 2.5, shift: 0.8 }), { vars: 2, interval: 0.3 }],
  ['mini_slagjaw_death', 'Shaftbreaker dies: roar collapsing into hissing slag', (s) => {
    const o = s.buf(2.8);
    s.add(o, roar(s, { dur: 1.8, f0: 70 }), 0, 0.9);
    s.add(o, thud(s, { dur: 0.6, f: 45 }), 1.5, 1);
    s.add(o, hiss(s, { dur: 1.3, f: 3000, att: 0.1, t60: 1.0 }), 1.5, 0.5);
    return o;
  }],
];
