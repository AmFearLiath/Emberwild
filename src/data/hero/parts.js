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
  glutwacht: { cls: 'ironclad', palette: 'ember' },     // dunkler Stahl, ochsenblutrotes Tuch, Glut in den Fugen
  sternfaden: { cls: 'hexweaver', palette: 'indigo' },  // Indigo-Samt, Silberborten, leuchtende Stickerei
};

export const PARTS = {
  // ── Grundkleidung: sichtbar, solange der Platz leer ist ──
  base_shirt: { slot: 'chest', set: 'base', cls: null, tier: 0, hides: ['chest', 'belly', 'upperarm'], mats: ['linen', 'linen', 'iron', 'leather'], dye: ['#b9a68a', '#e2d6bc', '#8a8d92', '#6b4a2e'] },
  base_trousers: { slot: 'legs', set: 'base', cls: null, tier: 0, hides: ['thigh'], mats: ['wool', 'linen', 'iron', 'leather'], dye: ['#5e5446', '#8a7a62', '#8a8d92', '#4a3424'] },
  base_shoes: { slot: 'boots', set: 'base', cls: null, tier: 0, hides: ['foot'], mats: ['leather', 'leather', 'iron', 'leather'], dye: ['#6a4c32', '#3a2a1e', '#8a8d92', '#5a3e28'] },

  // ── Glutwacht (Glutwächter): Kanäle 0 Tuch · 1 Saum · 2 Stahl · 3 Leder ──
  glw_helm: { slot: 'helm', set: 'glutwacht', cls: 'ironclad', tier: 3, hides: ['head', 'hair'], mats: ['wool', 'linen', 'steel', 'leather'], dye: ['#7a2a22', '#c9b48a', '#8a8f99', '#4a3020'], glow: '#ff6a1a', glowI: 2.6, flow: 0.4 },
  glw_chest: { slot: 'chest', set: 'glutwacht', cls: 'ironclad', tier: 3, hides: ['chest', 'belly', 'upperarm', 'forearmA', 'pelvis'], mats: ['wool', 'linen', 'steel', 'leather'], dye: ['#8a2c22', '#d2bc8e', '#8a8f99', '#4a3020'], glow: '#ff6a1a', glowI: 2.4, flow: 0.5 },
  glw_legs: { slot: 'legs', set: 'glutwacht', cls: 'ironclad', tier: 3, hides: ['thigh', 'calfA'], mats: ['wool', 'linen', 'steel', 'leather'], dye: ['#6e2620', '#c9b48a', '#8a8f99', '#4a3020'], glow: '#ff6a1a', glowI: 2.2 },
  glw_boots: { slot: 'boots', set: 'glutwacht', cls: 'ironclad', tier: 3, hides: ['foot', 'calfB'], mats: ['leather', 'leather', 'steel', 'leather'], dye: ['#3a2a20', '#2a201a', '#8a8f99', '#4a3020'], glow: '#ff6a1a', glowI: 2.4, flow: 0.6 },
  glw_gloves: { slot: 'gloves', set: 'glutwacht', cls: 'ironclad', tier: 3, hides: ['hand', 'forearmB'], mats: ['leather', 'leather', 'steel', 'leather'], dye: ['#3a2a20', '#2a201a', '#8a8f99', '#3e2a1c'], glow: '#ff6a1a', glowI: 2.4 },
  glw_sword: { slot: 'weapon', set: 'glutwacht', cls: 'ironclad', tier: 3, rigid: true, mats: ['leather', 'leather', 'steel', 'leather'], dye: ['#3a2a20', '#2a201a', '#7d828c', '#4a3020'], glow: '#ff7a24', glowI: 3.0, flow: 0.8 },

  // ── Sternfaden (Fadenweber): Kanäle 0 Samt · 1 Silber · 2 Seide/Futter · 3 Leder ──
  fdw_hat: { slot: 'helm', set: 'sternfaden', cls: 'hexweaver', tier: 3, hides: ['hair'], mats: ['velvet', 'silver', 'silk', 'leather'], dye: ['#2c2a6e', '#c8ccd8', '#6a4fa8', '#3a2a22'], glow: '#7fd6ff', glowI: 2.4, flow: 0.6 },
  fdw_robe: { slot: 'chest', set: 'sternfaden', cls: 'hexweaver', tier: 3, hides: ['chest', 'belly', 'upperarm', 'forearmA', 'pelvis'], mats: ['velvet', 'silver', 'silk', 'leather'], dye: ['#2e2c78', '#c8ccd8', '#5a3f98', '#3a2a22'], glow: '#7fd6ff', glowI: 2.2, flow: 0.8 },
  fdw_leggings: { slot: 'legs', set: 'sternfaden', cls: 'hexweaver', tier: 3, hides: ['thigh', 'calfA', 'calfB'], mats: ['wool', 'silver', 'silk', 'leather'], dye: ['#22203e', '#c8ccd8', '#2a2850', '#3a2a22'] },
  fdw_boots: { slot: 'boots', set: 'sternfaden', cls: 'hexweaver', tier: 3, hides: ['foot'], mats: ['velvet', 'silver', 'silk', 'leather'], dye: ['#26245e', '#c8ccd8', '#5a3f98', '#2a201a'], glow: '#7fd6ff', glowI: 2.0 },
  fdw_gloves: { slot: 'gloves', set: 'sternfaden', cls: 'hexweaver', tier: 3, hides: ['forearmB'], mats: ['linen', 'silver', 'silk', 'leather'], dye: ['#d8ceb8', '#c8ccd8', '#bdb4a2', '#3a2a22'], glow: '#7fd6ff', glowI: 2.4 },
  fdw_staff: { slot: 'weapon', set: 'sternfaden', cls: 'hexweaver', tier: 3, rigid: true, mats: ['wood', 'silver', 'leather', 'wood'], dye: ['#4a3426', '#c8ccd8', '#3a2a22', '#5a3e2a'], glow: '#8fe0ff', glowI: 3.2, flow: 1.0 },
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
