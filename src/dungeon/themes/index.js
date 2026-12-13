// Alle Settings. Ein neues Setting: Datei nach dem Muster der anderen anlegen, hier eintragen, fertig. Oder im Editor unter
// „Setting“ aus einem vorhandenen ableiten; solche Settings liegen als Daten in der Bibliothek (library.js).
//   Felder eines Settings: documents/verwaltung/DUNGEON_EDITOR.md
import gruft from './gruft.js';
import ruine from './ruine.js';
import glut from './glut.js';
import mine from './mine.js';
import frost from './frost.js';
import kristall from './kristall.js';
import zisterne from './zisterne.js';
import tempel from './tempel.js';
import wurzel from './wurzel.js';
import uldrun from './uldrun.js';
import riss from './riss.js';
import { FLOORS, WALLS, CEILINGS } from '../styles.js';

export const BUILTIN = [gruft, ruine, glut, mine, frost, kristall, zisterne, tempel, wurzel, uldrun, riss];
const own = new Map();                        // aus der Bibliothek: { id, base, name, … Abweichungen }
export const setOwnThemes = (list) => { own.clear(); for (const t of list || []) if (t?.id) own.set(t.id, t); };
const merge = (a, b) => { const o = { ...a }; for (const k in b) { const v = b[k]; if (v === undefined) continue; o[k] = v && typeof v === 'object' && !Array.isArray(v) && a?.[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? merge(a[k], v) : v; } return o; };

/** Grundwerte, die ein Setting nicht wiederholen muss. */
const BASE = {
  height: 4, ceiling: null, rim: 'wand', surface: 'stone', frame: null, riser: null, niche: 0, niches: [], liquids: {}, floors: [], walls: [], decor: [], light: { look: 'fackel', color: '#ffad5c' },
  leaf: { door: 'holz' }, foes: { swarm: ['ghoul'], ranged: ['archer'], big: ['knight'] }, music: 'catacombs', ambience: 'catacombs',
  look: {
    fog: '#0a0c10', density: 0.022, sky: '#6a7890', ground: '#14120f', hemi: 1, key: '#a8bcd8', power: 1.2, dir: [-0.35, 0.9, 0.25], exposure: 1.05, hero: 36,
    grade: { exposure: 1.06, contrast: 1.14, saturation: 0.95, lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1, 1, 1], tint: '#ffffff', vignette: 0.48, grain: 0.045 }, bloom: { strength: 0.68, radius: 0.5, threshold: 0.78 },
    ash: { density: 0.25, color: '#9fa8b4', opacity: 0.45, wind: [0.1, 0, 0.06], fall: 0.12, size: 0.9, flutter: 0.4, emberDensity: 0 }, mist: { density: 0.6, opacity: 0.07, color: '#4a5866', wind: [0.12, 0, 0.06], height: [0.05, 1.2] },
  },
};
const ready = new WeakMap();
export function theme(id, depth = 0) {
  const raw = own.get(id) || BUILTIN.find((t) => t.id === id);
  if (!raw) return theme('gruft');
  if (ready.has(raw) && !raw.base) return ready.get(raw);
  const t = merge(raw.base && depth < 4 ? theme(raw.base, depth + 1) : BASE, raw); t.id = raw.id; t.own = own.has(id);
  ready.set(raw, t); return t;
}
export const themes = () => [...BUILTIN.map((t) => theme(t.id)), ...[...own.keys()].map((id) => theme(id))];
export const hasTheme = (id) => own.has(id) || BUILTIN.some((t) => t.id === id);

/** Boden- / Wandart auflösen: '' = Vorgabe des Settings, sonst aus styles.js. → { spec, m, surface } */
const inline = (v, reg, d) => (typeof v === 'string' ? reg[v] : v && v.t ? { spec: v, m: v.m || 'stone', surface: v.surface || 'stone' } : null) || d;
export const floorStyle = (t, id) => (id && FLOORS[id]) || inline(t.floor, FLOORS, FLOORS.stein);
export const wallStyle = (t, id) => (id && WALLS[id]) || inline(t.wall, WALLS, WALLS.quader);
export const ceilingStyle = (t) => inline(t.ceiling, CEILINGS, CEILINGS.gewoelbe);
/** Beschreibung ohne GLB (für Stürze, Rahmen, Sockel, bewegliche Wände). */
export const plain = (style) => (style.spec.t === 'glb' ? { spec: style.spec.like || WALLS.quader.spec, m: style.m } : style);

const n = (h) => (typeof h === 'number' ? h : parseInt(String(h).replace('#', ''), 16));
/** Stimmung → Palette des Spiels (world.applyPalette). over: Abweichungen der Ebene (set.look). */
export function palette(t, over) {
  const l = over ? merge(t.look, over) : t.look;
  return {
    fog: n(l.fog), fogDensity: l.density, background: l.back ? n(l.back) : n(l.fog), hemiSky: n(l.sky), hemiGround: n(l.ground), hemiIntensity: l.hemi, moon: n(l.key), moonIntensity: l.power, moonDir: l.dir, exposure: l.exposure,
    grading: { ...l.grade, tint: n(l.grade.tint) }, bloom: l.bloom, ash: { ...l.ash, color: n(l.ash.color), ...(l.ash.emberColor ? { emberColor: n(l.ash.emberColor) } : {}) }, mist: { ...l.mist, color: n(l.mist.color) }, heroLight: { intensity: l.hero, offsetY: 4 },
  };
}
export { merge };
