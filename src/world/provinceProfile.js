// Lazy-generierte, pro Charakter gespeicherte Stil- und Siedlungsprofile für Provinzen.
// Wird erst beim ersten Betreten einer Provinz erzeugt und in character.provinceProfiles[pid] gesichert,
// sodass jedes Dorf, jede Stadt und jede Provinz ein eigenes Aussehen erhält, ohne vorab alle zu generieren.
import { G } from '../core/G.js';

export const SETTLEMENT_LAYOUTS = ['crossroads', 'ring', 'twin_lane', 'fortified'];

export const ARCH_PALETTES = {
  timber_warm: {
    id: 'timber_warm',
    label: 'Fachwerk & Ziegel',
    tint: 0xf6ead6,
    lantern: 0xffb764,
    bannerTint: 0xd98245,
  },
  slate_north: {
    id: 'slate_north',
    label: 'Schiefer & Feldstein',
    tint: 0xd8e2ec,
    lantern: 0xcbe4ff,
    bannerTint: 0x6f8faf,
  },
  moss_glen: {
    id: 'moss_glen',
    label: 'Moosdach & Erlenholz',
    tint: 0xdfead8,
    lantern: 0xffc978,
    bannerTint: 0x6a9a68,
  },
  ash_iron: {
    id: 'ash_iron',
    label: 'Eisenholz & Glutstein',
    tint: 0xe6d4cc,
    lantern: 0xff8844,
    bannerTint: 0xb8563c,
  },
  uldrun_seam: {
    id: 'uldrun_seam',
    label: 'Kalkstein & Kristallader',
    tint: 0xe2eef6,
    lantern: 0x8fd8ff,
    bannerTint: 0x5aa8d6,
  },
  ochre_steppe: {
    id: 'ochre_steppe',
    label: 'Ockerlehm & Zeder',
    tint: 0xf4e4c8,
    lantern: 0xffad52,
    bannerTint: 0xc98a42,
  },
};

const BIOME_PALETTE_POOL = {
  whispering_groves: ['moss_glen', 'timber_warm'],
  barren_crags: ['slate_north', 'uldrun_seam', 'ash_iron'],
  scorched_wastes: ['ash_iron', 'ochre_steppe'],
  cinder_tundra: ['slate_north', 'uldrun_seam'],
  frost_peaks: ['slate_north', 'uldrun_seam'],
  iron_taiga: ['moss_glen', 'slate_north'],
  blight_fen: ['moss_glen', 'ash_iron'],
  moss_fens: ['moss_glen', 'timber_warm'],
  coastal_waters: ['slate_north', 'timber_warm', 'uldrun_seam'],
  grey_steppes: ['ochre_steppe', 'timber_warm'],
};

const TIER_LABELS = {
  hamlet: { de: 'Weiler', en: 'Hamlet' },
  village: { de: 'Dorf', en: 'Village' },
  town: { de: 'Marktstadt', en: 'Market Town' },
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Liefert das gespeicherte Aussehen einer Provinz oder erzeugt es beim ersten Betreten zufällig.
 */
export function ensureProvinceProfile(province) {
  const pid = province?.id;
  const c = G.character;
  if (pid != null && c?.provinceProfiles?.[pid]) {
    const saved = c.provinceProfiles[pid];
    return {
      ...saved,
      palette: ARCH_PALETTES[saved.paletteId] || ARCH_PALETTES.timber_warm,
    };
  }

  const seed = ((Math.random() * 0x7fffffff) | 0) ^ ((Number(pid) || 1) * 2654435761);
  const r = mulberry32(seed);

  const danger = Number(province?.dangerLevel || 1);
  const hasBurg = Boolean(province?.burg);
  const tierRoll = r();
  const tier = (hasBurg && (danger >= 3 || tierRoll > 0.55)) ? 'town'
    : (tierRoll < 0.25 && !hasBurg ? 'hamlet' : 'village');
  const houses = tier === 'town' ? (10 + Math.floor(r() * 3))
    : tier === 'hamlet' ? (6 + Math.floor(r() * 2))
    : (7 + Math.floor(r() * 3));

  const layout = tier === 'town' && r() < 0.45
    ? 'fortified'
    : SETTLEMENT_LAYOUTS[Math.floor(r() * SETTLEMENT_LAYOUTS.length)];

  const pool = BIOME_PALETTE_POOL[province?.biome] || Object.keys(ARCH_PALETTES);
  const paletteId = pool[Math.floor(r() * pool.length) % pool.length];
  const palette = ARCH_PALETTES[paletteId] || ARCH_PALETTES.timber_warm;

  const profile = {
    seed: seed >>> 0,
    layout,
    tier,
    houses,
    paletteId,
    lanternColor: palette.lantern,
    bannerCount: layout === 'fortified' ? 4 : (tier === 'town' ? 3 : 2),
    sanctuaryPillars: 4 + Math.floor(r() * 3) * 2,
    createdAt: Date.now(),
  };

  if (pid != null && c) {
    if (!c.provinceProfiles || typeof c.provinceProfiles !== 'object') c.provinceProfiles = {};
    c.provinceProfiles[pid] = profile;
    G.save?.write?.('character');
  }

  return { ...profile, palette };
}

export function provinceTierLabel(profile, lang = 'de') {
  const t = TIER_LABELS[profile?.tier] || TIER_LABELS.village;
  return lang === 'en' ? t.en : t.de;
}
