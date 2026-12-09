// Emberwild audio recipes — hits, deaths, status effects.
// Hits are punchy: transient + pitch-dropping thump + noise. Crits add a metallic ring.
import {
  thump, burst, crack, metal, wood, stone, bone, boneRattle, shatter, clinks, chain, thud, crumble, rumble,
  crackle, fire, ice, zap, splash, bubbles, squelch, gurgle, hiss, explosion, shimmer, swirl, darkSwell, whisper,
  tone, growl, whoosh, boom,
} from '../instruments.js';

/** Common hit core: thump + click + lowpassed noise burst. */
function hitCore(s, { f0 = 150, f1 = 50, dur = 0.3, t60 = 0.18, nz = 0.7, nlp = 4500, drive = 1.6 } = {}) {
  const o = s.buf(dur);
  s.add(o, thump(s, { f0: f0 * s.j(0.08), f1, drop: 0.06, dur, t60, click: 0.5 }), 0, 1);
  const n = s.noise(Math.min(dur, 0.2), 'white');
  s.lp(n, [[0, nlp], [0.15, 600, 'e']]); s.mul(n, s.ad(Math.min(dur, 0.2), 0.0005, 0.08));
  s.add(o, n, 0, nz);
  return s.drive(o, drive);
}

export default [
  // ------------------------------------------------------------------ hits
  ['hit_flesh', 'Weapon into flesh: wet thwack (default monster hit)', (s) => {
    const o = hitCore(s, { f0: 155, f1: 48 });
    s.add(o, squelch(s, { dur: 0.2, f0: 2200, f1: 500 }), 0.005, 0.45);
    return o;
  }],
  ['hit_armor', 'Weapon on armour: clank over a thump (knights, shield bearers)', (s) => {
    const o = hitCore(s, { f0: 190, f1: 70, dur: 0.45, nz: 0.4 });
    s.add(o, metal(s, { f: s.r(650, 1000), dur: 0.45, t60: 0.28, n: 7, bright: 0.7 }), 0, 0.9);
    s.add(o, crack(s, { dur: 0.04, hp: 2500, t60: 0.01 }), 0, 0.5);
    return o;
  }],
  ['hit_bone', 'Weapon on bone: dry crack and rattle (skeletons, archers)', (s) => {
    const o = hitCore(s, { f0: 210, f1: 90, dur: 0.3, nz: 0.3, t60: 0.1 });
    s.add(o, bone(s, { f: s.r(1100, 1700), dur: 0.28, rattle: 3 }), 0, 1);
    return o;
  }],
  ['hit_crit', 'Critical hit: heavier thump, crack and a metallic ring', (s) => {
    const o = s.buf(0.9);
    s.add(o, hitCore(s, { f0: 175, f1: 40, dur: 0.5, t60: 0.3, nz: 0.9, drive: 2.2 }), 0, 1);
    s.add(o, crack(s, { dur: 0.06, hp: 1800, t60: 0.015 }), 0, 0.8);
    const f = s.r(1700, 2100);
    s.add(o, s.modal(0.9, [{ f, a: 1, t60: 0.7 }, { f: f * 1.48, a: 0.6, t60: 0.5 }, { f: f * 2.13, a: 0.45, t60: 0.35 }, { f: f * 2.98, a: 0.3, t60: 0.25 }]), 0.003, 0.35);
    return o;
  }, { lufs: -12, vars: 2, cap: 4 }],
  ['hit_block', 'Attack blocked by a shield: dull heavy metal dunk and scrape', (s) => {
    const o = s.buf(0.5);
    s.add(o, metal(s, { f: s.r(380, 460), dur: 0.5, t60: 0.2, n: 6, bright: 0.45 }), 0, 1);
    s.add(o, thump(s, { f0: 130, f1: 60, dur: 0.25, t60: 0.12, click: 0.3 }), 0, 0.8);
    s.add(o, burst(s, { dur: 0.15, color: 'white', bp: 2800, q: 1.5, att: 0.01, t60: 0.06 }), 0.02, 0.3);
    return s.drive(o, 1.4);
  }],
  ['hit_frozen', 'Hit on a frozen enemy: brittle ice clink', (s) => {
    const o = hitCore(s, { f0: 220, f1: 110, dur: 0.3, nz: 0.3, t60: 0.08 });
    s.add(o, ice(s, { dur: 0.45, pings: 6, crunch: 0.7, hiss: 0.15 }), 0, 1);
    return o;
  }],
  ['hit_magic', 'Generic spell impact: thump with a shimmering burst', (s) => {
    const o = hitCore(s, { f0: 160, f1: 55, dur: 0.45, nz: 0.4 });
    s.add(o, swirl(s, { dur: 0.35, f0: 900, f1: 400, att: 0.005, t60: 0.2, noiseAmt: 0.6 }), 0, 0.6);
    s.add(o, shimmer(s, { dur: 0.4, count: 8, fmin: 2000, fmax: 6000, t60: 0.12 }), 0, 0.4);
    return o;
  }],
  ['hit_fire', 'Fire damage impact: whoomp and crackle', (s) => {
    const o = hitCore(s, { f0: 140, f1: 50, dur: 0.45, nz: 0.4 });
    s.add(o, fire(s, { dur: 0.45, att: 0.01, t60: 0.25, crack: 0.5 }), 0, 0.9);
    return o;
  }],
  ['hit_frost', 'Frost damage impact: icy crunch and hiss', (s) => {
    const o = hitCore(s, { f0: 170, f1: 70, dur: 0.4, nz: 0.3 });
    s.add(o, ice(s, { dur: 0.4, pings: 5, crunch: 0.5, hiss: 0.35 }), 0, 0.8);
    return o;
  }],
  ['hit_lightning', 'Lightning damage impact: crackling zap', (s) => {
    const o = hitCore(s, { f0: 160, f1: 60, dur: 0.35, nz: 0.3 });
    s.add(o, zap(s, { dur: 0.25, t60: 0.12 }), 0, 0.7);
    return o;
  }],
  ['hit_shadow', 'Shadow damage impact: hollow thud and dark whisper', (s) => {
    const o = hitCore(s, { f0: 120, f1: 40, dur: 0.45, nz: 0.3 });
    s.add(o, darkSwell(s, { dur: 0.35, f: 70, at: 0.15, cutoff: 900, whisperAmt: 0.5 }), 0, 0.7);
    return o;
  }],
  ['hit_heavy', 'Heavy blow (slams, big skills): deep thump and debris', (s) => {
    const o = s.buf(0.8);
    s.add(o, hitCore(s, { f0: 130, f1: 34, dur: 0.6, t60: 0.4, nz: 0.9, drive: 2.2 }), 0, 1);
    s.add(o, crumble(s, { dur: 0.6, count: 8, rumbleAmt: 0.4 }), 0.02, 0.4);
    return o;
  }, { lufs: -12.5 }],
  ['hit_wood', 'Hit on a wooden prop (barrel, crate, fence)', (s) => {
    const o = wood(s, { f: s.r(220, 320), dur: 0.3, t60: 0.1, crackAmt: 0.6 });
    return s.add(o, thump(s, { f0: 160, f1: 80, dur: 0.2, t60: 0.08 }), 0, 0.6);
  }, { lufs: -16 }],
  ['hit_stone', 'Hit on stone (walls, gravestones, golem)', (s) => {
    const o = stone(s, { f: s.r(240, 340), dur: 0.3, t60: 0.06, grit: 0.6 });
    return s.add(o, thump(s, { f0: 170, f1: 70, dur: 0.25, t60: 0.1 }), 0, 0.7);
  }, { lufs: -16 }],

  // ------------------------------------------------------------------ deaths
  ['death_collapse', 'Body collapses to the ground (default death)', (s) => {
    const o = s.buf(0.8);
    s.add(o, thud(s, { dur: 0.5, f: 62, cloth: 0.35 }), 0.05, 1);
    s.add(o, thud(s, { dur: 0.3, f: 80, cloth: 0.2 }), 0.22, 0.5);
    s.add(o, bone(s, { f: 900, dur: 0.2, rattle: 1 }), 0.08, 0.25);
    return o;
  }],
  ['death_gib', 'Overkill: body bursts into wet pieces', (s) => {
    const o = s.buf(0.9);
    s.add(o, thump(s, { f0: 170, f1: 45, dur: 0.4, t60: 0.2, click: 0.5, drive: 2 }), 0, 1);
    for (let i = 0; i < 4; i++) s.add(o, squelch(s, { dur: 0.25, f0: s.r(1500, 3000), f1: s.r(300, 600) }), s.r(0, 0.25), s.r(0.4, 0.8));
    for (let i = 0; i < 5; i++) s.add(o, thud(s, { dur: 0.15, f: s.r(90, 160), lp: 900, cloth: 0 }), 0.15 + s.r(0, 0.5), s.r(0.2, 0.4));
    s.add(o, bone(s, { f: 1200, dur: 0.2, rattle: 2 }), 0.02, 0.4);
    return o;
  }, { lufs: -15 }],
  ['death_shatter', 'Killed while frozen: shatters into ice shards', (s) => {
    const o = s.buf(1.2);
    s.add(o, thump(s, { f0: 220, f1: 90, dur: 0.2, t60: 0.08, click: 0.6 }), 0, 0.6);
    s.add(o, shatter(s, { dur: 1.15, count: 34, fmin: 2000, fmax: 9500, t60min: 0.05, t60max: 0.35, crackAmt: 1 }), 0, 1);
    s.add(o, burst(s, { dur: 0.8, color: 'white', hp: 6000, att: 0.005, t60: 0.5 }), 0, 0.15);
    return o;
  }, { lufs: -15 }],
  ['death_burn_ash', 'Killed by fire: flare-up, crackle and collapse into ash', (s) => {
    const o = s.buf(1.5);
    s.add(o, fire(s, { dur: 0.8, att: 0.02, t60: 0.5, crack: 0.6, f1: 2500 }), 0, 1);
    const ash = s.noise(1.3, 'pink'); s.lp(ash, [[0, 2500], [1.3, 500, 'e']]); s.mul(ash, s.env(1.3, [[0, 0], [0.25, 1], [1.3, 0]]));
    s.add(o, ash, 0.2, 0.5);
    s.add(o, crackle(s, { dur: 1.2, rate: 30, fmin: 2000, fmax: 7000, decay: 0.5 }), 0.25, 0.4);
    s.add(o, thud(s, { dur: 0.3, f: 90, lp: 800, cloth: 0 }), 0.35, 0.3);
    return o;
  }],
  ['death_explode', 'Explosive death: body blown apart into parts', (s) => {
    const o = explosion(s, { dur: 1.3, size: 0.8, debris: 0.5, fire: 0.15 });
    s.add(o, squelch(s, { dur: 0.3 }), 0.01, 0.6);
    for (let i = 0; i < 5; i++) s.add(o, thud(s, { dur: 0.15, f: s.r(90, 160), cloth: 0 }), 0.3 + s.r(0, 0.6), s.r(0.15, 0.3));
    return o;
  }, { lufs: -14 }],
  ['death_bone_scatter', 'Skeleton falls apart in a clatter of bones', (s) => {
    const o = boneRattle(s, { dur: 1.0, count: 18, f: 1100 });
    return s.add(o, thump(s, { f0: 180, f1: 90, dur: 0.15, t60: 0.06, click: 0.3 }), 0, 0.5);
  }],
  ['death_splash', 'Drowned enemy collapses into water', (s) => {
    const o = splash(s, { dur: 1.0, size: 1.5, bubblesN: 14 });
    return s.add(o, thud(s, { dur: 0.3, f: 70, cloth: 0 }), 0, 0.5);
  }],
  ['death_armor_clatter', 'Armoured knight collapses: plates clatter', (s) => {
    const o = s.buf(1.3);
    s.add(o, thud(s, { dur: 0.5, f: 55, cloth: 0.1 }), 0.1, 1);
    [0.1, 0.25, 0.42, 0.6, 0.75].forEach((t, i) => s.add(o, metal(s, { f: s.r(450, 1300), dur: 0.5, t60: s.r(0.15, 0.35), n: 6 }), t, 0.8 - i * 0.12));
    s.add(o, chain(s, { dur: 0.5, count: 10 }), 0.15, 0.3);
    return o;
  }],
  ['death_embers', 'Imp bursts into embers', (s) => {
    const o = s.buf(0.9);
    s.add(o, thump(s, { f0: 300, f1: 120, dur: 0.15, t60: 0.06, click: 0.4 }), 0, 0.6);
    s.add(o, fire(s, { dur: 0.6, att: 0.005, t60: 0.3, crack: 0.8, roar: 0.2, f1: 3000 }), 0, 0.8);
    s.add(o, crackle(s, { dur: 0.8, rate: 50, fmin: 3000, fmax: 9000, decay: 0.35 }), 0.05, 0.6);
    s.add(o, hiss(s, { dur: 0.7, f: 5000, att: 0.02, t60: 0.4 }), 0.05, 0.3);
    return o;
  }],
  ['death_molten', 'Molten enemy collapses: hiss, sizzle and slosh', (s) => {
    const o = s.buf(1.4);
    s.add(o, thud(s, { dur: 0.4, f: 60, cloth: 0 }), 0, 0.8);
    s.add(o, hiss(s, { dur: 1.3, f: 3500, att: 0.05, t60: 0.9 }), 0, 0.6);
    s.add(o, gurgle(s, { dur: 1.0, f: 70 }), 0.1, 0.4);
    s.add(o, crackle(s, { dur: 1.2, rate: 40, fmin: 2000, fmax: 6000, decay: 0.6 }), 0, 0.5);
    return o;
  }],
  ['death_segments', 'Burrower worm segments collapse one after another', (s) => {
    const o = s.buf(1.4);
    for (let i = 0; i < 5; i++) s.add(o, thud(s, { dur: 0.3, f: 55 + i * 6, cloth: 0 }), i * 0.16, 0.9 - i * 0.1);
    s.add(o, crumble(s, { dur: 1.2, count: 10, f: 200, rumbleAmt: 0.5 }), 0.1, 0.4);
    s.add(o, squelch(s, { dur: 0.4, f0: 1200, f1: 300 }), 0, 0.4);
    return o;
  }],
  ['death_shield_drop', 'Tomb Warden dies: shield drops and clangs twice', (s) => {
    const o = s.buf(1.2);
    s.add(o, metal(s, { f: 360, dur: 0.8, t60: 0.5, n: 7, bright: 0.6 }), 0.05, 1);
    s.add(o, metal(s, { f: 365, dur: 0.6, t60: 0.3, n: 6, bright: 0.5 }), 0.32, 0.5);
    s.add(o, metal(s, { f: 370, dur: 0.5, t60: 0.2, n: 6, bright: 0.4 }), 0.48, 0.25);
    s.add(o, thud(s, { dur: 0.4, f: 60 }), 0, 0.7);
    return o;
  }],
  ['death_dissolve', 'Summoned minion expires: bones crumble into dust', (s) => {
    const o = boneRattle(s, { dur: 0.7, count: 8, f: 1300 });
    s.add(o, burst(s, { dur: 0.8, color: 'pink', hp: 1500, att: 0.05, t60: 0.5 }), 0, 0.4);
    return s.add(o, darkSwell(s, { dur: 0.6, f: 90, at: 0.2, whisperAmt: 0.2 }), 0, 0.3);
  }, { lufs: -21 }],

  // ------------------------------------------------------------------ status effects
  ['status_burn', 'Target ignites (burn applied)', (s) => fire(s, { dur: 0.5, att: 0.03, t60: 0.3, crack: 0.5, roar: 0.4 })],
  ['status_burn_loop', 'Burning crackle loop on a burning enemy', (s) => {
    const o = s.noise(2.6, 'pink'); s.lp(o, 900); s.mul(o, s.randomWalk(2.6, 5, 0.5, 1, 0.1));
    s.add(o, crackle(s, { dur: 2.6, rate: 25, fmin: 1500, fmax: 6000 }), 0, 0.7);
    return o;
  }, { lufs: -27, cap: 3 }],
  ['status_chill', 'Chill applied: soft frost hiss', (s) => {
    const o = burst(s, { dur: 0.5, color: 'white', hp: 5000, att: 0.05, t60: 0.3 });
    return s.add(o, shimmer(s, { dur: 0.4, count: 4, fmin: 4000, fmax: 8000, t60: 0.1 }), 0, 0.4);
  }, { lufs: -24 }],
  ['status_freeze', 'Enemy frozen solid: crackling ice forming', (s) => {
    const o = s.buf(0.9);
    s.add(o, crackle(s, { dur: 0.6, rate: 120, fmin: 3000, fmax: 9000, decay: 0.3 }), 0, 0.7);
    const cr = s.osc('saw', 0.5, s.randomWalk(0.5, 40, 300, 900, 0.005)); s.bp(cr, 2400, 4); s.mul(cr, s.ad(0.5, 0.05, 0.3));
    s.add(o, cr, 0.05, 0.3);
    s.add(o, ice(s, { dur: 0.8, pings: 6, crunch: 0.4, hiss: 0.2 }), 0.1, 0.8);
    return o;
  }, { lufs: -19 }],
  ['status_thaw', 'Frozen enemy breaks free: ice cracks off', (s) => {
    const o = shatter(s, { dur: 0.5, count: 8, fmin: 2500, fmax: 7000, crackAmt: 0.6 });
    return s.add(o, crack(s, { dur: 0.05, hp: 1500 }), 0, 0.5);
  }, { lufs: -22 }],
  ['status_shock', 'Shock applied: short static zap', (s) => zap(s, { dur: 0.2, t60: 0.1, fmin: 200, fmax: 1500 }), { lufs: -19 }],
  ['status_weaken', 'Weaken applied: dark descending whisper', (s) => {
    const o = darkSwell(s, { dur: 0.6, f: 80, at: 0.3, cutoff: 700, whisperAmt: 0.6 });
    return s.add(o, tone(s, { dur: 0.6, f0: 300, f1: 150, type: 'tri', t60: 0.4 }), 0, 0.3);
  }],
  ['status_stun', 'Stunned: dull thump and ringing tinnitus', (s) => {
    const o = s.buf(0.9);
    s.add(o, thump(s, { f0: 160, f1: 70, dur: 0.2, t60: 0.1 }), 0, 0.6);
    const r = s.modal(0.9, [{ f: 2650, a: 1, t60: 0.8 }, { f: 2700, a: 0.8, t60: 0.8 }, { f: 3900, a: 0.3, t60: 0.5 }]);
    s.add(o, s.am(r, 9, 0.5), 0.02, 0.5);
    return o;
  }],
  ['status_fear', 'Feared: ghostly wail swoosh', (s) => {
    const v = s.osc('sine', 0.7, (t) => 700 + 250 * Math.sin(t * 9) - t * 400);
    s.mul(v, s.env(0.7, [[0, 0], [0.1, 1], [0.7, 0]]));
    const o = s.add(whisper(s, { dur: 0.7, vowels: ['u', 'o'] }), v, 0, 0.35);
    return s.add(o, whoosh(s, { dur: 0.6, f0: 1500, f1: 400, q: 2 }), 0, 0.5);
  }],
  ['status_slow', 'Slowed: low descending glide', (s) => {
    const o = tone(s, { dur: 0.5, f0: 260, f1: 110, type: 'tri', t60: 0.35 });
    return s.add(o, whoosh(s, { dur: 0.5, f0: 900, f1: 300, q: 1.5 }), 0, 0.4);
  }, { lufs: -23 }],
];
