// Emberwild audio recipes — class skills (DESIGN §4). Naming: skill_<skillId>[_impact|_loop|_<phase>].
import {
  thump, burst, crack, whoosh, riser, metal, bell, wood, bone, boneRattle, shatter, chain, thud, crumble, rumble,
  crackle, fire, ice, zap, lightning, squelch, explosion, shimmer, swirl, darkSwell, whisper, choir, chord, tone,
  growl, boom, hiss, fm, hz,
} from '../instruments.js';

/** Ground slam: thump + boom + crumble. */
function slam(s, { dur = 1.2, size = 1, crumbleN = 14, metalAmt = 0 } = {}) {
  const o = s.buf(dur);
  s.add(o, thump(s, { f0: 150, f1: 36, drop: 0.1, dur: Math.min(dur, 0.9), t60: 0.55 * size, click: 0.6, drive: 2 }), 0, 1);
  s.add(o, burst(s, { dur: 0.4, color: 'white', lp: 3500, t60: 0.15 }), 0, 0.6);
  s.add(o, crumble(s, { dur: dur - 0.02, count: crumbleN, f: 260, rumbleAmt: 0.6 * size }), 0.02, 0.6);
  if (metalAmt) s.add(o, metal(s, { f: 520, dur: Math.min(dur, 1), t60: 0.6, n: 7 }), 0, metalAmt);
  return s.drive(o, 1.5);
}

/** Heavy weapon swing. */
function heavySwing(s, dur = 0.5) {
  const o = whoosh(s, { dur, f0: 220, f1: 1700 * s.j(0.1), q: 1.4, at: 0.55, t60: 0.1 });
  s.add(o, whoosh(s, { dur, f0: 100, f1: 380, q: 0.9, at: 0.55, color: 'brown' }), 0, 0.8);
  return o;
}

/** Fireball-ish launch. */
function fireLaunch(s, dur = 0.45) {
  const o = whoosh(s, { dur, f0: 300, f1: 2400, q: 1.1, at: 0.25, t60: 0.15 });
  s.add(o, fire(s, { dur, att: 0.01, t60: 0.25, crack: 0.6, roar: 0.4 }), 0, 0.8);
  return o;
}

export default [
  // ================================================================ IRONCLAD
  ['skill_sunder', 'Glutwächter Sunder: heavy weapon arc swing', (s) => heavySwing(s, 0.45), { vars: 3, lufs: -17 }],
  ['skill_sunder_impact', 'Sunder connects: crushing impact with ground crunch', (s) => {
    const o = s.buf(0.7);
    s.add(o, thump(s, { f0: 160, f1: 40, dur: 0.5, t60: 0.3, click: 0.6, drive: 2 }), 0, 1);
    s.add(o, burst(s, { dur: 0.25, color: 'white', lp: 4000, t60: 0.08 }), 0, 0.7);
    s.add(o, metal(s, { f: s.r(600, 800), dur: 0.5, t60: 0.3 }), 0, 0.35);
    s.add(o, crumble(s, { dur: 0.5, count: 6, rumbleAmt: 0.2 }), 0.02, 0.35);
    return s.drive(o, 1.5);
  }, { vars: 3, lufs: -14, cap: 3 }],
  ['skill_sunder_shockwave', 'Every 3rd Sunder: ground shockwave rolls forward', (s) => {
    const o = s.buf(1.1);
    s.add(o, rumble(s, { dur: 1.0, f: 120, t60: 0.8, att: 0.03 }), 0, 0.8);
    for (let i = 0; i < 6; i++) s.add(o, crack(s, { dur: 0.08, hp: 600, bp: 900, q: 0.7, t60: 0.03 }), 0.05 + i * 0.12, 0.7 - i * 0.08);
    s.add(o, whoosh(s, { dur: 0.9, f0: 150, f1: 600, q: 0.8, color: 'brown', at: 0.3 }), 0, 0.6);
    s.add(o, thump(s, { f0: 120, f1: 40, dur: 0.5, t60: 0.35 }), 0, 0.7);
    return o;
  }],
  ['skill_bulwarkRush', 'Bulwark Rush: shield charge with armour rattle and pounding steps', (s) => {
    const o = s.buf(0.8);
    s.add(o, whoosh(s, { dur: 0.7, f0: 200, f1: 1200, q: 0.9, at: 0.5 }), 0, 0.8);
    s.add(o, chain(s, { dur: 0.6, count: 12 }), 0, 0.3);
    for (let i = 0; i < 4; i++) s.add(o, thud(s, { dur: 0.15, f: 80, cloth: 0 }), i * 0.14, 0.5);
    return o;
  }],
  ['skill_bulwarkRush_impact', 'Bulwark Rush slams into enemies: shield clang', (s) => {
    const o = s.buf(0.7);
    s.add(o, metal(s, { f: 420, dur: 0.6, t60: 0.35, n: 7, bright: 0.6 }), 0, 0.9);
    s.add(o, thump(s, { f0: 150, f1: 45, dur: 0.4, t60: 0.2, click: 0.5, drive: 2 }), 0, 1);
    return o;
  }, { lufs: -14, cap: 3 }],
  ['skill_bulwarkRush_explode', 'Bulwark Rush (drag legendary) detonates at the end', (s) => {
    const o = explosion(s, { dur: 1.3, size: 0.9, debris: 0.4, fire: 0 });
    s.add(o, metal(s, { f: 380, dur: 1.0, t60: 0.7, n: 7 }), 0, 0.4);
    return o;
  }, { lufs: -12 }],
  ['skill_ironCyclone_start', 'Iron Cyclone spin-up whoosh', (s) => {
    const o = whoosh(s, { dur: 0.5, f0: 200, f1: 2000, q: 1.3, at: 0.8, pow: 1.2 });
    return s.add(o, metal(s, { f: 1400, dur: 0.5, t60: 0.4, n: 4 }), 0.3, 0.15);
  }],
  ['skill_ironCyclone_loop', 'Iron Cyclone channel loop: rhythmic blade whooshes and metal hum', (s) => {
    const P = 1 / 3, dur = 6 * P + 0.3, o = s.buf(dur);
    for (let k = -1; k < 8; k++) s.add(o, whoosh(s, { dur: 0.32, f0: 350, f1: 1900 * s.j(0.06), q: 1.6, at: 0.5, t60: 0.06 }), k * P, 0.9);
    const hum = s.saws(dur, 220, { voices: 3, detune: 0.01 }); s.bp(hum, 1100, 4); s.am(hum, 3, 0.6, 'sine');
    s.add(o, hum, 0, 0.08);
    return o;
  }, { lufs: -21 }],
  ['skill_ironCyclone_end', 'Iron Cyclone spin-down', (s) => whoosh(s, { dur: 0.45, f0: 1600, f1: 300, q: 1.3, at: 0.2, t60: 0.15 })],
  ['skill_skyfall', 'Skyfall leap: effort grunt and rising whoosh', (s) => {
    const o = s.buf(0.7);
    s.add(o, growl(s, { dur: 0.3, f0: 150, f1: 180, vowel: 'a', rough: 0.4, breath: 0.6, sub: 0, drive: 1.6, shift: 1.1 }), 0, 0.5);
    s.add(o, whoosh(s, { dur: 0.65, f0: 200, f1: 1800, q: 1.2, at: 0.6 }), 0, 0.9);
    return o;
  }],
  ['skill_skyfall_impact', 'Skyfall lands: massive ground slam', (s) => slam(s, { dur: 1.4, size: 1.2, crumbleN: 18, metalAmt: 0.25 }), { lufs: -12 }],
  ['skill_skyfall_aftershock', 'Skyfall aftershock ring (legendary)', (s) => {
    const o = s.buf(0.9);
    s.add(o, thump(s, { f0: 110, f1: 38, dur: 0.6, t60: 0.4, click: 0.2 }), 0, 0.8);
    s.add(o, rumble(s, { dur: 0.8, f: 110, t60: 0.5 }), 0, 0.6);
    s.add(o, crack(s, { dur: 0.08, hp: 700, t60: 0.03 }), 0, 0.5);
    return o;
  }, { lufs: -16, cap: 3 }],
  ['skill_warCry', 'Iron Roar: war cry, shield bang and low boom', (s) => {
    const o = s.buf(1.8);
    s.add(o, metal(s, { f: 330, dur: 0.6, t60: 0.4 }), 0, 0.5);
    s.add(o, growl(s, { dur: 1.1, f0: 130, fpeak: 175, f1: 120, vowel: ['a', 'o'], rough: 0.5, roughRate: 30, breath: 0.4, sub: 0.2, att: 0.04, drive: 2.2, shift: 1.0 }), 0.05, 0.9);
    s.add(o, growl(s, { dur: 1.1, f0: 98, fpeak: 130, f1: 90, vowel: 'a', rough: 0.6, breath: 0.3, sub: 0.3, att: 0.06, drive: 2 }), 0.05, 0.5);
    s.add(o, boom(s, { f0: 80, f1: 38, dur: 1.3, t60: 1.0 }), 0, 0.6);
    return s.reverb(o, { room: 0.75, wet: 0.25 });
  }, { lufs: -14 }],
  ['skill_earthsplitter', 'Earthsplitter: weapon driven into the ground', (s) => {
    const o = s.buf(0.7);
    s.add(o, thump(s, { f0: 140, f1: 45, dur: 0.5, t60: 0.3, click: 0.5, drive: 1.8 }), 0, 1);
    s.add(o, crack(s, { dur: 0.1, hp: 500, t60: 0.04 }), 0, 0.6);
    s.add(o, crumble(s, { dur: 0.6, count: 6, rumbleAmt: 0.3 }), 0.02, 0.4);
    return o;
  }],
  ['skill_earthsplitter_rumble', 'Fissure tearing along the line before it erupts', (s) => {
    const o = s.buf(0.9);
    s.add(o, rumble(s, { dur: 0.9, f: 100, t60: 1.2, att: 0.2 }), 0, 0.8);
    for (let i = 0; i < 8; i++) s.add(o, crack(s, { dur: 0.06, hp: 500, bp: s.r(600, 1400), q: 0.8, t60: 0.02 }), i * 0.09 + s.r(0, 0.03), 0.4 + i * 0.05);
    return o;
  }],
  ['skill_earthsplitter_erupt', 'Fissure erupts: rock explosion along the line', (s) => {
    const o = slam(s, { dur: 1.3, size: 1, crumbleN: 22 });
    return s.add(o, burst(s, { dur: 0.6, color: 'pink', bp: 700, q: 0.6, att: 0.01, t60: 0.3 }), 0, 0.5);
  }, { lufs: -13 }],
  ['skill_chainHook', 'Chain Hook throw: whirring chain', (s) => {
    const o = s.buf(0.6);
    s.add(o, chain(s, { dur: 0.55, count: 16 }), 0, 0.6);
    s.add(o, whoosh(s, { dur: 0.45, f0: 600, f1: 3000, q: 2.5, at: 0.3 }), 0, 0.8);
    return o;
  }],
  ['skill_chainHook_hit', 'Hook bites into an enemy', (s) => {
    const o = s.buf(0.4);
    s.add(o, metal(s, { f: 1300, dur: 0.3, t60: 0.15, n: 5 }), 0, 0.6);
    s.add(o, thump(s, { f0: 170, f1: 60, dur: 0.25, t60: 0.12, click: 0.5 }), 0, 0.8);
    s.add(o, squelch(s, { dur: 0.18 }), 0, 0.4);
    return o;
  }, { cap: 4 }],
  ['skill_chainHook_pull', 'Chain yanks enemies in: rattle and drag', (s) => {
    const o = s.buf(0.7);
    s.add(o, chain(s, { dur: 0.6, count: 20 }), 0, 0.7);
    s.add(o, whoosh(s, { dur: 0.5, f0: 2000, f1: 500, q: 1.2, at: 0.3 }), 0, 0.6);
    s.add(o, burst(s, { dur: 0.5, color: 'pink', bp: 600, q: 0.7, att: 0.05, t60: 0.3 }), 0.1, 0.4);
    return o;
  }],
  ['skill_anvilDrop', 'Anvil Drop cast: spectral anvil summoned above', (s) => {
    const o = s.buf(0.8);
    s.add(o, darkSwell(s, { dur: 0.7, f: 110, at: 0.8, cutoff: 1500, whisperAmt: 0 }), 0, 0.6);
    s.add(o, fm(s, { dur: 0.8, f: 220, ratio: 2.76, index: 3, t60: 0.7, att: 0.3 }), 0, 0.3);
    return o;
  }],
  ['skill_anvilDrop_fall', 'Spectral anvil whistles down', (s) => {
    const o = tone(s, { dur: 0.7, f0: 1800, f1: 500, type: 'sine', att: 0.2, t60: 2, hold: 0.3 });
    return s.add(o, whoosh(s, { dur: 0.7, f0: 400, f1: 2500, q: 1, at: 0.95, pow: 2 }), 0, 0.9);
  }],
  ['skill_anvilDrop_impact', 'Anvil slams down: huge ringing clang and boom', (s) => {
    const o = slam(s, { dur: 1.8, size: 1.1, crumbleN: 12 });
    s.add(o, metal(s, { f: 690, dur: 1.8, t60: 1.4, n: 6, ratios: [1, 2.76, 5.40, 8.93, 13.3, 17.1], bright: 0.5, lowCut: 300 }), 0, 0.6);
    return o;
  }, { lufs: -12 }],
  ['skill_wrathOfIron', 'Wrath of Iron: avatar transformation roar and metal surge', (s) => {
    const o = s.buf(2.3);
    s.add(o, riser(s, { dur: 0.6, f0: 100, f1: 900 }), 0, 0.4);
    s.add(o, boom(s, { f0: 90, f1: 34, dur: 1.7, t60: 1.3 }), 0.55, 0.9);
    s.add(o, growl(s, { dur: 1.2, f0: 110, fpeak: 150, f1: 95, vowel: ['a', 'o'], rough: 0.7, breath: 0.4, sub: 0.4, att: 0.05, drive: 2.5, helmet: 160 }), 0.5, 0.7);
    s.add(o, metal(s, { f: 260, dur: 1.5, t60: 1.2, n: 7 }), 0.55, 0.4);
    s.add(o, fire(s, { dur: 1.2, att: 0.05, t60: 0.8, crack: 0.3 }), 0.55, 0.5);
    return s.reverb(o, { room: 0.8, wet: 0.25 });
  }, { lufs: -13 }],
  ['skill_wrathOfIron_loop', 'Wrath of Iron avatar aura: throbbing metallic hum', (s) => {
    const o = s.saws(2.8, 55, { voices: 4, detune: 0.012 }); s.lp(o, 400, 2);
    s.am(o, 1.5, 0.5);
    const r = s.modal(2.8, [{ f: 330, a: 0.3, t60: 9 }, { f: 911, a: 0.15, t60: 9 }]);
    return s.add(o, r, 0, 0.3);
  }, { lufs: -28 }],
  ['skill_wrathOfIron_shockwave', 'Wrath of Iron hit shockwave', (s) => {
    const o = thump(s, { f0: 130, f1: 38, dur: 0.5, t60: 0.3, click: 0.3, drive: 1.6 });
    return s.add(o, rumble(s, { dur: 0.5, f: 120, t60: 0.35 }), 0, 0.6);
  }, { lufs: -17, cap: 3 }],
  ['skill_wrathOfIron_end', 'Wrath of Iron fades: descending metal sigh', (s) => {
    const o = whoosh(s, { dur: 0.9, f0: 1500, f1: 200, q: 1, at: 0.2, t60: 0.4 });
    return s.add(o, tone(s, { dur: 0.9, f0: 220, f1: 110, type: 'saw', t60: 0.6 }), 0, 0.15);
  }, { lufs: -20 }],

  // ================================================================ HEXWEAVER
  ['skill_cinderBolt', 'Cinder Bolt cast: fast fire whoosh', (s) => fireLaunch(s, 0.4), { vars: 3, lufs: -18 }],
  ['skill_cinderBolt_impact', 'Cinder Bolt hits: small fiery burst', (s) => {
    const o = s.buf(0.6);
    s.add(o, thump(s, { f0: 180, f1: 60, dur: 0.3, t60: 0.15, click: 0.4 }), 0, 0.8);
    s.add(o, fire(s, { dur: 0.55, att: 0.005, t60: 0.3, crack: 0.6, f1: 2600 }), 0, 0.9);
    return o;
  }, { vars: 3, lufs: -16, cap: 5 }],
  ['skill_rimeBurst', 'Rime Burst: frost nova blasts outward', (s) => {
    const o = s.buf(1.1);
    s.add(o, thump(s, { f0: 150, f1: 50, dur: 0.5, t60: 0.3, click: 0.4 }), 0, 0.7);
    s.add(o, whoosh(s, { dur: 0.6, f0: 3000, f1: 6000, f2: 1500, q: 0.8, color: 'white', at: 0.15 }), 0, 0.8);
    s.add(o, ice(s, { dur: 1.0, pings: 18, crunch: 0.8, hiss: 0.3 }), 0.02, 0.9);
    s.add(o, shimmer(s, { dur: 1.0, count: 20, fmin: 3500, fmax: 9000, t60: 0.3 }), 0.05, 0.4);
    return o;
  }, { lufs: -14 }],
  ['skill_rimeBurst_field_loop', 'Freezing field (legendary): icy wind and twinkles', (s) => {
    const o = s.noise(3.3, 'white'); s.bp(o, 6000, 0.7); s.mul(o, s.randomWalk(3.3, 3, 0.5, 1, 0.2));
    s.add(o, shimmer(s, { dur: 3.3, count: 24, fmin: 3000, fmax: 9000, t60: 0.3 }), 0, 0.6);
    return o;
  }, { lufs: -28 }],
  ['skill_arcLash', 'Arc Lash cast: crackling lightning release', (s) => {
    const o = s.buf(0.6);
    s.add(o, zap(s, { dur: 0.5, t60: 0.3, fmin: 100, fmax: 1600, rate: 80 }), 0, 1);
    s.add(o, crack(s, { dur: 0.05, hp: 1500, t60: 0.015 }), 0, 0.8);
    return o;
  }, { vars: 3 }],
  ['skill_arcLash_bounce', 'Arc Lash jumps to the next target', (s) => {
    const o = zap(s, { dur: 0.18, t60: 0.08, fmin: 300, fmax: 2500, rate: 120 });
    return s.add(o, crack(s, { dur: 0.03, hp: 2500, t60: 0.008 }), 0, 0.7);
  }, { vars: 3, cap: 6, interval: 0.02, lufs: -15 }],
  ['skill_veilStep', 'Veil Step departure: inward whoosh and warp pop', (s) => {
    const o = whoosh(s, { dur: 0.3, f0: 600, f1: 4000, q: 2, at: 0.9, pow: 2.5, t60: 0.02 });
    s.add(o, tone(s, { dur: 0.25, f0: 1200, f1: 200, type: 'tri', t60: 0.15 }), 0.05, 0.4);
    return s.add(o, thump(s, { f0: 300, f1: 100, dur: 0.1, t60: 0.05 }), 0.27, 0.5);
  }, { lufs: -18 }],
  ['skill_veilStep_arrive', 'Veil Step arrival: outward shimmer burst', (s) => {
    const o = s.buf(0.6);
    s.add(o, whoosh(s, { dur: 0.35, f0: 3500, f1: 800, q: 1.5, at: 0.05 }), 0, 0.8);
    s.add(o, shimmer(s, { dur: 0.5, count: 12, fmin: 2500, fmax: 7000, t60: 0.15 }), 0, 0.5);
    return o;
  }, { lufs: -18 }],
  ['skill_pyreLine', 'Pyre Line ignition: wall of fire whooms up', (s) => {
    const o = s.buf(1.1);
    s.add(o, thump(s, { f0: 120, f1: 45, dur: 0.4, t60: 0.25, click: 0.2 }), 0, 0.6);
    s.add(o, fire(s, { dur: 1.1, att: 0.1, t60: 0.7, crack: 0.6, roar: 0.8, f1: 2000 }), 0, 1);
    return o;
  }, { lufs: -15 }],
  ['skill_pyreLine_loop', 'Pyre Line wall burning loop', (s) => {
    const o = fire(s, { dur: 3.3, att: 0.01, t60: 60, crack: 0.7, roar: 0.8, f0: 700, f1: 900 });
    return s.mul(o, s.randomWalk(3.3, 4, 0.7, 1, 0.15));
  }, { lufs: -25 }],
  ['skill_emberComet', 'Ember Comet cast: chant swell and building roar', (s) => {
    const o = s.buf(1.0);
    s.add(o, darkSwell(s, { dur: 0.9, f: 82, at: 0.85, cutoff: 1200, whisperAmt: 0.3 }), 0, 0.6);
    s.add(o, fire(s, { dur: 0.9, att: 0.6, t60: 0.2, crack: 0.3 }), 0, 0.5);
    return o;
  }],
  ['skill_emberComet_fall', 'Ember Comet falling: descending roar (0.85 s, ends at impact)', (s) => {
    const o = s.buf(0.9);
    const r = s.noise(0.9, 'pink'); s.bp(r, [[0, 3000], [0.85, 500, 'e']], 0.8); s.mul(r, s.swell(0.9, 0.95, 2.2, 0.05));
    s.add(o, r, 0, 1);
    s.add(o, tone(s, { dur: 0.9, f0: 900, f1: 180, type: 'saw', att: 0.6, t60: 0.5, hold: 0.25 }), 0, 0.08);
    s.add(o, fire(s, { dur: 0.9, att: 0.8, t60: 0.1, crack: 0.4 }), 0, 0.5);
    return o;
  }],
  ['skill_emberComet_impact', 'Ember Comet impact: huge fiery explosion', (s) => {
    const o = explosion(s, { dur: 2.0, size: 1.3, debris: 0.5, fire: 0.6 });
    return s.add(o, boom(s, { f0: 70, f1: 30, dur: 1.8, t60: 1.4 }), 0, 0.5);
  }, { lufs: -11, cap: 3 }],
  ['skill_iceSpear', 'Ice Spear: a heavy spear of ice tears loose', (s) => {
    const o = s.buf(0.6);
    s.add(o, whoosh(s, { dur: 0.4, f0: 900, f1: 4200, q: 2, at: 0.3, t60: 0.08 }), 0, 0.9);
    s.add(o, ice(s, { dur: 0.5, pings: 5, crunch: 0.8, hiss: 0.2 }), 0, 0.6);
    return o;
  }],
  ['skill_iceSpear_impact', 'Ice Spear strikes: heavy thunk and shatter', (s) => {
    const o = thump(s, { f0: 180, f1: 60, dur: 0.25, t60: 0.12, click: 0.5 });
    return s.add(o, shatter(s, { dur: 0.5, count: 8, fmin: 1800, fmax: 7000, crackAmt: 0.8 }), 0, 0.9);
  }, { vars: 2, lufs: -14 }],
  ['skill_threadWard', 'Thread Ward: threads close around the caster', (s) => {
    const o = s.buf(0.9);
    s.add(o, whoosh(s, { dur: 0.5, f0: 500, f1: 2600, q: 2, at: 0.7, t60: 0.1 }), 0, 0.6);
    s.add(o, shimmer(s, { dur: 0.9, count: 16, fmin: 1400, fmax: 5000, t60: 0.3 }), 0.1, 0.6);
    return o;
  }, { lufs: -18 }],
  ['skill_threadWard_break', 'Thread Ward tears: outward snap', (s) => {
    const o = thump(s, { f0: 260, f1: 70, dur: 0.3, t60: 0.14, click: 0.4 });
    return s.add(o, shatter(s, { dur: 0.45, count: 7, fmin: 1500, fmax: 6000, crackAmt: 0.6 }), 0, 0.7);
  }, { lufs: -15 }],
  ['skill_lightningStitch', 'Lightning Stitch: charge before the strike', (s) => zap(s, { dur: 0.3, t60: 0.18, fmin: 200, fmax: 1800, rate: 90 }), { lufs: -18 }],
  ['skill_shardstorm', 'Shardstorm: cone of piercing ice shards', (s) => {
    const o = s.buf(0.8);
    for (let i = 0; i < 6; i++) s.add(o, whoosh(s, { dur: 0.25, f0: 2000, f1: 6000, q: 3, at: 0.3, color: 'white', t60: 0.05 }), i * 0.04 + s.r(0, 0.02), 0.5);
    s.add(o, ice(s, { dur: 0.7, pings: 10, crunch: 0.5, hiss: 0.2 }), 0, 0.7);
    return o;
  }],
  ['skill_shardstorm_impact', 'Ice shard strikes: ping and thunk', (s) => {
    const o = thump(s, { f0: 260, f1: 120, dur: 0.12, t60: 0.05, click: 0.5 });
    return s.add(o, shatter(s, { dur: 0.3, count: 3, fmin: 3000, fmax: 8000, crackAmt: 0.5 }), 0, 0.8);
  }, { vars: 3, cap: 6, interval: 0.02, lufs: -19 }],
  ['skill_shardstorm_orbit_loop', 'Shards orbiting the caster (talent): whirring tinkle', (s) => {
    const P = 0.25, dur = 8 * P + 0.3, o = s.buf(dur);
    for (let k = -1; k < 10; k++) s.add(o, whoosh(s, { dur: 0.22, f0: 2500, f1: 6000, q: 3, color: 'white', at: 0.5, t60: 0.04 }), k * P, 0.5);
    s.add(o, shimmer(s, { dur, count: 20, fmin: 4000, fmax: 9000, t60: 0.1 }), 0, 0.4);
    return o;
  }, { lufs: -27 }],
  ['skill_stormcall', 'Stormcall cast: thunder swell and rising wind', (s) => {
    const o = s.buf(1.4);
    s.add(o, rumble(s, { dur: 1.4, f: 130, t60: 1.6, att: 0.4 }), 0, 0.9);
    s.add(o, whoosh(s, { dur: 1.2, f0: 300, f1: 2500, q: 0.7, at: 0.75 }), 0, 0.6);
    s.add(o, zap(s, { dur: 0.3, t60: 0.15 }), 0.9, 0.4);
    return o;
  }],
  ['skill_stormcall_loop', 'Stormcall active: rumbling static storm loop', (s) => {
    const o = rumble(s, { dur: 3.3, f: 140, t60: 99, att: 0.01, motion: 0.7 });
    s.add(o, crackle(s, { dur: 3.3, rate: 18, fmin: 2500, fmax: 9000 }), 0, 0.5);
    return o;
  }, { lufs: -27 }],
  ['skill_stormcall_strike', 'Stormcall lightning strike on an enemy', (s) => lightning(s, { dur: 1.1, size: 0.8 }), { cap: 3, lufs: -14 }],
  ['skill_heavensBreak', "Heaven's Break cast: sky tears open with choir and roar", (s) => {
    const o = s.buf(2.2);
    s.add(o, riser(s, { dur: 1.2, f0: 150, f1: 1500 }), 0, 0.6);
    s.add(o, choir(s, { notes: [hz(50), hz(57), hz(62), hz(63)], dur: 2.0, vowel: 'a', att: 0.6, rel: 0.6 }), 0, 0.7);
    s.add(o, rumble(s, { dur: 2.0, f: 100, t60: 1.6, att: 0.5 }), 0.2, 0.7);
    s.add(o, boom(s, { f0: 80, f1: 32, dur: 1.0, t60: 0.8 }), 1.15, 0.7);
    return s.reverb(o, { room: 0.85, wet: 0.3 });
  }, { lufs: -13 }],
  ['skill_heavensBreak_fall', "Heaven's Break small comet whistle", (s) => {
    const r = s.noise(0.5, 'pink'); s.bp(r, [[0, 4000], [0.5, 900, 'e']], 1.2);
    return s.mul(r, s.swell(0.5, 0.95, 2, 0.04));
  }, { cap: 4, interval: 0.05, lufs: -20 }],
  ['skill_heavensBreak_impact', "Heaven's Break comet impact", (s) => explosion(s, { dur: 1.0, size: 0.7, debris: 0.4, fire: 0.5 }), { cap: 4, interval: 0.05, lufs: -14 }],
  // Hexweaver sub-sounds added with the class (pass 3+4)
  ['skill_heavensBreak_frost', "Heaven's Break frost comet (talent): icy crash and shattering crystals", (s) => {
    const o = s.buf(1.0);
    s.add(o, thump(s, { f0: 170, f1: 48, dur: 0.5, t60: 0.3, click: 0.6, drive: 1.5 }), 0, 0.9);
    s.add(o, shatter(s, { dur: 0.7, count: 9, fmin: 2500, fmax: 9000, crackAmt: 0.8 }), 0, 0.8);
    s.add(o, ice(s, { dur: 0.9, pings: 12, crunch: 0.9, hiss: 0.4 }), 0.02, 0.7);
    return o;
  }, { vars: 2, cap: 4, interval: 0.05, lufs: -14 }],
  ['skill_cinderBolt_split', 'Cinder Bolt splits into three (talent): crackling ember pop', (s) => {
    const o = s.buf(0.4);
    s.add(o, crack(s, { dur: 0.04, hp: 1800, t60: 0.012 }), 0, 0.8);
    s.add(o, fire(s, { dur: 0.35, att: 0.005, t60: 0.15, crack: 0.9, f1: 3200 }), 0, 0.8);
    s.add(o, whoosh(s, { dur: 0.25, f0: 800, f1: 3000, q: 1.2, at: 0.1, t60: 0.08 }), 0.01, 0.5);
    return o;
  }, { vars: 2, cap: 4, interval: 0.03, lufs: -19 }],

  // ================================================================ GRAVECALLER
  ['skill_boneShards', 'Bone Shards: fan of three whistling bone shards', (s) => {
    const o = s.buf(0.5);
    for (let i = 0; i < 3; i++) s.add(o, whoosh(s, { dur: 0.25, f0: 900, f1: 3500, q: 2.5, at: 0.3, t60: 0.05 }), i * 0.035, 0.6);
    s.add(o, bone(s, { f: 1500, dur: 0.2, rattle: 2 }), 0, 0.5);
    return o;
  }, { vars: 3, lufs: -15 }],
  ['skill_boneShards_impact', 'Bone shard hits: crack and thunk', (s) => {
    const o = thump(s, { f0: 200, f1: 80, dur: 0.15, t60: 0.06, click: 0.5 });
    return s.add(o, bone(s, { f: s.r(1200, 1800), dur: 0.2, rattle: 1 }), 0, 0.9);
  }, { vars: 3, cap: 6, interval: 0.02, lufs: -18 }],
  ['skill_bonewake', 'Bonewake: skeleton claws out of a corpse and assembles', (s) => {
    const o = s.buf(1.4);
    s.add(o, darkSwell(s, { dur: 0.9, f: 70, at: 0.6, whisperAmt: 0.4 }), 0, 0.5);
    s.add(o, crumble(s, { dur: 0.8, count: 8, f: 220, rumbleAmt: 0.3 }), 0.1, 0.5);
    s.add(o, s.reverse(boneRattle(s, { dur: 0.7, count: 14, f: 1200 })), 0.25, 0.8);
    s.add(o, bone(s, { f: 1000, dur: 0.25, rattle: 3 }), 0.95, 0.6);
    return o;
  }],
  ['skill_carrionBlast', 'Carrion Blast cast: dark pulse', (s) => {
    const o = darkSwell(s, { dur: 0.5, f: 65, at: 0.7, cutoff: 1200, whisperAmt: 0.5 });
    return s.add(o, thump(s, { f0: 90, f1: 140, drop: 0.3, dur: 0.4, t60: 0.3, click: 0 }), 0.1, 0.5);
  }],
  ['skill_carrionBlast_explode', 'Corpse explodes: wet shadow blast', (s) => {
    const o = explosion(s, { dur: 1.2, size: 0.9, debris: 0.3, fire: 0 });
    for (let i = 0; i < 3; i++) s.add(o, squelch(s, { dur: 0.3, f0: s.r(1500, 2500), f1: 300 }), s.r(0, 0.1), 0.6);
    s.add(o, darkSwell(s, { dur: 0.5, f: 60, at: 0.05, whisperAmt: 0.3 }), 0, 0.5);
    s.add(o, boneRattle(s, { dur: 0.8, count: 8 }), 0.1, 0.3);
    return o;
  }, { lufs: -13, cap: 4, interval: 0.04, vars: 3 }],
  ['skill_marrowLance', 'Marrow Lance launch: heavy bone spear whoosh', (s) => {
    const o = s.buf(0.6);
    s.add(o, whoosh(s, { dur: 0.45, f0: 400, f1: 2500, q: 2, at: 0.25 }), 0, 0.9);
    s.add(o, bone(s, { f: 900, dur: 0.25, rattle: 2 }), 0, 0.6);
    s.add(o, darkSwell(s, { dur: 0.3, f: 90, at: 0.1, whisperAmt: 0.2 }), 0, 0.3);
    return o;
  }, { vars: 3 }],
  ['skill_marrowLance_impact', 'Marrow Lance pierces: crack through flesh', (s) => {
    const o = thump(s, { f0: 170, f1: 55, dur: 0.3, t60: 0.15, click: 0.5, drive: 1.6 });
    s.add(o, bone(s, { f: 1100, dur: 0.25, rattle: 2 }), 0, 0.8);
    return s.add(o, squelch(s, { dur: 0.2 }), 0, 0.4);
  }, { vars: 3, cap: 5, interval: 0.02 }],
  ['skill_wiltingCurse', 'Wilting Curse: whispering descending curse', (s) => {
    const o = s.buf(1.2);
    s.add(o, whisper(s, { dur: 1.1, vowels: ['i', 'u'], shift: 1.1 }), 0, 0.8);
    s.add(o, chord(s, { notes: [hz(46), hz(47), hz(53)], dur: 1.1, timbre: 'pad', att: 0.15, rel: 0.6, cutoff: 900 }), 0, 0.4);
    s.add(o, tone(s, { dur: 1.0, f0: 600, f1: 200, type: 'tri', att: 0.05, t60: 0.8 }), 0, 0.2);
    return o;
  }],
  ['skill_ossuaryShell', 'Ossuary Shell forms: bones swirl into armour', (s) => {
    const o = s.buf(1.1);
    s.add(o, whoosh(s, { dur: 0.9, f0: 400, f1: 1800, q: 1.4, at: 0.7 }), 0, 0.6);
    s.add(o, s.reverse(boneRattle(s, { dur: 0.8, count: 16, f: 1300 })), 0.1, 0.8);
    s.add(o, bone(s, { f: 800, dur: 0.25, rattle: 3 }), 0.88, 0.7);
    s.add(o, darkSwell(s, { dur: 0.6, f: 80, at: 0.3, whisperAmt: 0 }), 0.5, 0.3);
    return o;
  }],
  ['skill_ossuaryShell_loop', 'Ossuary Shell active: orbiting bones whir and click', (s) => {
    const P = 0.4, dur = 5 * P + 0.3, o = s.buf(dur);
    for (let k = -1; k < 7; k++) {
      s.add(o, whoosh(s, { dur: 0.35, f0: 500, f1: 1500, q: 2, at: 0.5, t60: 0.06 }), k * P, 0.5);
      s.add(o, wood(s, { f: s.r(1200, 1800), dur: 0.05, t60: 0.02, crackAmt: 0.2, n: 2 }), k * P + s.r(0.1, 0.3), 0.3);
    }
    return o;
  }, { lufs: -28 }],
  ['skill_ossuaryShell_hit', 'Orbiting bone strikes an enemy', (s) => bone(s, { f: s.r(1000, 1600), dur: 0.2, rattle: 1 }), { vars: 3, cap: 4, lufs: -20 }],
  ['skill_ossuaryShell_break', 'Ossuary Shell breaks (bursts into spears with the legendary)', (s) => {
    const o = s.buf(1.0);
    s.add(o, boneRattle(s, { dur: 0.9, count: 20, f: 1200 }), 0, 0.9);
    s.add(o, whoosh(s, { dur: 0.5, f0: 2500, f1: 600, q: 1.2, at: 0.1 }), 0, 0.6);
    s.add(o, thump(s, { f0: 160, f1: 55, dur: 0.3, t60: 0.15 }), 0, 0.6);
    return o;
  }],
  ['skill_barrowGolem', 'Barrow Golem summoned: earth heaves, flesh and bone grind, heavy landing', (s) => {
    const o = s.buf(2.3);
    s.add(o, rumble(s, { dur: 2.0, f: 90, t60: 1.8, att: 0.4 }), 0, 0.8);
    s.add(o, crumble(s, { dur: 1.5, count: 16, f: 200, rumbleAmt: 0 }), 0.3, 0.6);
    for (let i = 0; i < 3; i++) s.add(o, squelch(s, { dur: 0.35, f0: 900, f1: 200 }), 0.4 + i * 0.25, 0.4);
    s.add(o, growl(s, { dur: 1.0, f0: 55, fpeak: 70, f1: 45, vowel: 'o', rough: 0.8, roughRate: 20, sub: 0.5, att: 0.2, drive: 2.5, shift: 0.7 }), 0.8, 0.7);
    s.add(o, slam(s, { dur: 1.0, size: 0.9, crumbleN: 8 }), 1.3, 0.8);
    return o;
  }, { lufs: -14 }],
  ['skill_dreadWail', 'Dread Wail: banshee shriek blasting outward', (s) => {
    const o = s.buf(1.6);
    for (let i = 0; i < 3; i++) {
      const v = s.voice(1.4, (t) => 620 * (1 + i * 0.26) * (1 + 0.04 * Math.sin(t * 6)) * (1 - t * 0.25), { jitter: 0.02, breath: 0.2, vibrato: 0.01 });
      s.add(o, s.mul(s.formant(v, ['i', 'u'], { shift: 1.3 }), s.env(1.4, [[0, 0], [0.08, 1], [1.0, 0.6], [1.4, 0]])), 0, 0.35);
    }
    s.add(o, whoosh(s, { dur: 1.0, f0: 300, f1: 2000, f2: 400, q: 0.8, at: 0.2 }), 0, 0.6);
    s.add(o, darkSwell(s, { dur: 1.0, f: 55, at: 0.15, whisperAmt: 0.3 }), 0, 0.5);
    return s.reverb(o, { room: 0.8, wet: 0.35 });
  }, { lufs: -14 }],
  ['skill_paleLegion', 'Pale Legion: every corpse rises in a storm of bones and dissonant choir', (s) => {
    const o = s.buf(2.6);
    s.add(o, darkSwell(s, { dur: 1.2, f: 49, at: 0.9, cutoff: 1500, whisperAmt: 0.5 }), 0, 0.7);
    s.add(o, choir(s, { notes: [hz(45), hz(46), hz(52), hz(57)], dur: 2.3, vowel: 'o', att: 0.8, rel: 0.8 }), 0.2, 0.6);
    s.add(o, boom(s, { f0: 80, f1: 30, dur: 1.4, t60: 1.1 }), 1.05, 0.8);
    for (let i = 0; i < 3; i++) s.add(o, boneRattle(s, { dur: 1.0, count: 16 }), 1.05 + i * 0.2, 0.5);
    return s.reverb(o, { room: 0.85, wet: 0.3 });
  }, { lufs: -13 }],
];
