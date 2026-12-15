// Katalog der Helden-Teile (Kleidung, Rüstung, Waffen). Die Modelle baut tools/hero/build_parts.py nach
// assets/models/hero/parts/<datei>_<m|f>.glb (Körperteile) bzw. <datei>.glb (starre Teile wie Waffen).
// Namen stehen in den Sprachdateien unter hero.part.<id>, Sätze unter hero.set.<id>.
//
// Felder: slot  Ausrüstungsplatz          set   Satz (gleiche Handschrift)     cls  passende Klasse (oder null)
//         hides Körperzonen, die das Teil ganz bedeckt (dort wird keine Haut gezeichnet; 'hair' blendet Haare aus)
//         mats  Werkstoff je Kanal 0..3 (src/entities/hero/dye.js MATERIALS)
//         dye   Grundfarben je Kanal 0..3     glow/glowI/flow  Leuchten (Runen, Adern, Glut)
//         rigid starres Teil an einem Sockel (Waffen, Schilde) statt am Skelett gebunden
//         tier  1..4 wie die Gegenstandsstufen (bases.js)

const S = { m: 'm', f: 'f' };

export const PART_DIR = 'assets/models/hero/parts/';

/** Sätze: Handschrift, Klasse, Farbklang. */
export const SETS = {
  base: { cls: null, palette: 'linen' },
};

export const PARTS = {
  // ── Grundkleidung: sichtbar, solange der Platz leer ist ──
  base_shirt: { slot: 'chest', set: 'base', cls: null, tier: 0, hides: ['chest', 'belly', 'upperarm'], mats: ['linen', 'linen', 'iron', 'leather'], dye: ['#b9a68a', '#e2d6bc', '#8a8d92', '#6b4a2e'] },
  base_trousers: { slot: 'legs', set: 'base', cls: null, tier: 0, hides: ['thigh'], mats: ['wool', 'linen', 'iron', 'leather'], dye: ['#5e5446', '#8a7a62', '#8a8d92', '#4a3424'] },
  base_shoes: { slot: 'boots', set: 'base', cls: null, tier: 0, hides: ['foot'], mats: ['leather', 'leather', 'iron', 'leather'], dye: ['#6a4c32', '#3a2a1e', '#8a8d92', '#5a3e28'] },
};

/** Alte equipment.glb-Namen (bases.js), die schon durch ein Teil ersetzt sind. */
export const LEGACY_PARTS = {};

/** Was ein leerer Platz zeigt (Grundkleidung). */
export const DEFAULT_PARTS = { chest: 'base_shirt', legs: 'base_trousers', boots: 'base_shoes' };

/** Plätze, die über Teile am Körper dargestellt werden. */
export const PART_SLOTS = ['helm', 'chest', 'legs', 'boots', 'gloves', 'shoulders', 'belt'];

export function partFile(id, sex = S.m) {
  const p = PARTS[id];
  return PART_DIR + (p?.file || id) + (p?.rigid ? '' : '_' + sex) + '.glb';
}

/** Farben und Werkstoffe eines Teils; look (vom Gegenstand) überschreibt Farben und Leuchten. */
export function partLook(id, look = null) {
  const p = PARTS[id] || {};
  const dye = [...(p.dye || [])];
  const src = look?.dye;
  if (Array.isArray(src)) src.forEach((c, i) => { if (c) dye[i] = c; });
  else if (src && typeof src === 'object') for (const [k, c] of Object.entries(src)) if (c) dye[+k] = c;
  return {
    dye, mats: p.mats,
    glow: look?.glow ?? p.glow ?? '#ff6a1a', glowI: look?.glowI ?? p.glowI ?? 2.2, flow: look?.flow ?? p.flow ?? 0,
  };
}
