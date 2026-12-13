// Standardized Blueprint Schema, Validation & Serialization Engine for Emberwild
// Fully implements Section 5 of "Building Workshop & Community Building Library"
import { PART_REGISTRY, MATERIAL_PALETTES } from '../worldsys/buildingBlueprints.js';

export const BLUEPRINT_FORMAT_VERSION = 1;
export const MAX_COMPLEXITY_SCORE = 4000;
export const MAX_COMPONENT_COUNT = 800;
export const MAX_WORKSHOP_RADIUS = 32; // größter Bauplatz im Studio

export const BLUEPRINT_CATEGORIES = [
  { id: 'housing', name: 'Wohnraum & Volk' },
  { id: 'production', name: 'Werkstätten & Ernte' },
  { id: 'defense', name: 'Befestigung & Wehr' },
  { id: 'citadel', name: 'Zitadelle & Schloss' },
  { id: 'husbandry', name: 'Gehege & Weiden' },
  { id: 'sanctuary', name: 'Heiligtum & Glut' },
  { id: 'decor', name: 'Natur & Zierde' },
];

/** Höhe eines Bauteils in Metern, für Bauhöhe und Kameraausschnitt, solange das Modell noch nicht da ist. */
const ROOF_HEIGHTS = [[/tower/, 6.8], [/8x/, 6.1], [/6x|_6$/, 4.9], [/4x|_4$/, 3.7], [/2x|dormer/, 2.5]];
export function partHeight(part) {
  if (!part) return 1.2;
  if (part.height) return part.height;
  if (part.category === 'wall' || part.category === 'structure') return 3.0;
  if (part.category === 'roof') return ROOF_HEIGHTS.find(([re]) => re.test(part.family || part.id))?.[1] || 2.4;
  if (part.category === 'foundation') return 0.1;
  if (part.id.includes('tree')) return 5;
  if (part.id.includes('chimney')) return 3.2;
  if (part.category === 'sanctuary') return 4;
  return 1.5;
}

export const DEFAULT_FLOORS = [
  { id: 'floor_0', name: 'Erdgeschoss (EG)', height: 3.0 },
  { id: 'floor_1', name: '1. Obergeschoss (1. OG)', height: 3.0 },
  { id: 'floor_2', name: '2. Obergeschoss (2. OG)', height: 3.0 },
  { id: 'floor_3', name: 'Dachgeschoss (DG)', height: 3.0 },
];

export function getFloorElevation(floors, floorIndex) {
  if (!floors || floorIndex <= 0) return 0;
  let elev = 0;
  const maxIdx = Math.min(floorIndex, floors.length);
  for (let i = 0; i < maxIdx; i++) {
    elev += Number(floors[i]?.height || 3.0);
  }
  return Number(elev.toFixed(2));
}

export function getFloorHeight(floors, floorIndex) {
  if (!floors || !floors[floorIndex]) return 3.0;
  return Number((floors[floorIndex].height || 3.0).toFixed(2));
}

export function getFloorAtElevation(floors, y) {
  if (!floors || floors.length === 0) return 0;
  let elev = 0;
  for (let i = 0; i < floors.length; i++) {
    const h = Number(floors[i]?.height || 3.0);
    if (y < elev + h - 0.05) return i;
    elev += h;
  }
  return floors.length - 1;
}

/**
 * Creates a blank, valid blueprint document.
 */
export function createEmptyBlueprint({
  name = 'Neuer Bauplan',
  description = 'Ein individueller Entwurf aus dem Building Workshop.',
  category = 'housing',
  authorId = 'local_player',
  authorName = 'Wanderer',
} = {}) {
  const now = Date.now();
  const id = `cbp_${now}_${Math.floor(Math.random() * 100000).toString(36)}`;

  return {
    id,
    metadata: {
      name: String(name).slice(0, 48),
      description: String(description).slice(0, 256),
      category,
      tags: ['workshop', category],
      authorId,
      authorName,
      createdAt: now,
      updatedAt: now,
      visibility: 'private', // 'private' | 'public' | 'guild'
      version: 1,
    },
    blueprint: {
      formatVersion: BLUEPRINT_FORMAT_VERSION,
      plotRadius: 12.0,
      floors: JSON.parse(JSON.stringify(DEFAULT_FLOORS)),
      entry: {
        direction: 0, // Radians (0 = South / Front / +Z, Math.PI/2 = East, Math.PI = North, -Math.PI/2 = West)
        point: { x: 0, y: 0, z: 3.5 }, // Entrance door threshold
        spawnPoint: { x: 0, y: 0, z: 5.5 }, // Settler de/spawn point
        visible: true,
      },
      components: [],
      bounds: {
        min: { x: 0, y: 0, z: 0 },
        max: { x: 0, y: 0, z: 0 },
        size: { x: 0, y: 0, z: 0 },
        radius: 1.5,
        height: 1.0,
      },
      stats: {
        complexityScore: 0,
        componentCount: 0,
        estimatedCost: { wood: 0, stone: 0, iron: 0, gold: 0 },
        workSteps: 1,
        population: 0,
        defense: 0,
      },
    },
  };
}

/**
 * Calculates 3D bounding box, radius and height from components.
 */
export function calculateBlueprintBounds(components = []) {
  if (!components || components.length === 0) {
    return {
      min: { x: 0, y: 0, z: 0 },
      max: { x: 0, y: 0, z: 0 },
      size: { x: 0, y: 0, z: 0 },
      radius: 1.5,
      height: 1.0,
    };
  }

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (const c of components) {
    const part = PART_REGISTRY.find((p) => p.id === c.assetId);
    const fp = (part?.footprint || 1.0) * 0.5 * (c.scale?.x || 1.0);
    const px = c.position?.x || 0;
    const py = c.position?.y || 0;
    const pz = c.position?.z || 0;

    minX = Math.min(minX, px - fp);
    maxX = Math.max(maxX, px + fp);
    minY = Math.min(minY, py);
    maxY = Math.max(maxY, py + (c.wallTemplate ? c.wallTemplate.layers.reduce((h, l) => h + (Number(l.height) || 0.8), 0) : partHeight(part)) * (c.scale?.y || 1.0));
    minZ = Math.min(minZ, pz - fp);
    maxZ = Math.max(maxZ, pz + fp);
  }

  const sizeX = Math.max(0.5, maxX - minX);
  const sizeY = Math.max(0.5, maxY - minY);
  const sizeZ = Math.max(0.5, maxZ - minZ);
  const radius = Math.max(1.2, Math.hypot(sizeX * 0.5, sizeZ * 0.5));

  return {
    min: { x: Number(minX.toFixed(2)), y: Number(minY.toFixed(2)), z: Number(minZ.toFixed(2)) },
    max: { x: Number(maxX.toFixed(2)), y: Number(maxY.toFixed(2)), z: Number(maxZ.toFixed(2)) },
    size: { x: Number(sizeX.toFixed(2)), y: Number(sizeY.toFixed(2)), z: Number(sizeZ.toFixed(2)) },
    radius: Number(radius.toFixed(2)),
    height: Number(sizeY.toFixed(2)),
  };
}

/**
 * Calculates complexity, resource costs, work steps, and settlement stats.
 */
export function calculateBlueprintStats(components = []) {
  const cost = { wood: 0, stone: 0, iron: 0, gold: 0 };
  let complexity = 0;
  let population = 0;
  let defense = 0;

  for (const c of components) {
    const part = PART_REGISTRY.find((p) => p.id === c.assetId);
    complexity += 3; // base cost per piece

    if (part) {
      if (part.category === 'wall' || part.category === 'structure') {
        complexity += 2;
        defense += 8;
      }
      if (part.category === 'furniture') {
        population += 0.25;
      }
      if (part.category === 'decor' || part.category === 'lighting') {
        complexity += 1;
      }
      for (const [res, val] of Object.entries(part.cost || {})) {
        cost[res] = (cost[res] || 0) + val;
      }
    } else {
      cost.wood = (cost.wood || 0) + 15;
    }
  }

  const workSteps = Math.max(1, Math.min(8, Math.ceil(components.length / 5)));

  return {
    complexityScore: Math.round(complexity),
    componentCount: components.length,
    estimatedCost: cost,
    workSteps,
    population: Math.floor(population),
    defense: Math.round(defense),
  };
}

/**
 * Strictest architectural validator according to Section 8 & 20.
 * Returns { valid: boolean, errors: string[] }.
 */
export function validateBlueprint(doc) {
  const errors = [];

  if (!doc || typeof doc !== 'object') {
    return { valid: false, errors: ['Ungültiges Blueprint-Dokument: Kein Objekt.'] };
  }

  if (!doc.id || typeof doc.id !== 'string') {
    errors.push('Blueprint besitzt keine eindeutige ID.');
  }

  if (!doc.metadata || typeof doc.metadata !== 'object') {
    errors.push('Blueprint besitzt keine Metadaten.');
  } else {
    if (!doc.metadata.name || typeof doc.metadata.name !== 'string') {
      errors.push('Blueprint erfordert einen gültigen Namen.');
    }
  }

  const bp = doc.blueprint;
  if (!bp || typeof bp !== 'object') {
    errors.push('Blueprint enthält keine Blueprint-Definition.');
    return { valid: false, errors };
  }

  if (bp.formatVersion !== BLUEPRINT_FORMAT_VERSION) {
    errors.push(`Nicht unterstützte Blueprint-Formatversion: ${bp.formatVersion} (erwartet: ${BLUEPRINT_FORMAT_VERSION}).`);
  }

  if (!Array.isArray(bp.components)) {
    errors.push('Blueprint-Komponenten müssen eine Liste sein.');
    return { valid: false, errors };
  }

  if (bp.components.length > MAX_COMPONENT_COUNT) {
    errors.push(`Komponentenanzahl (${bp.components.length}) überschreitet das Maximum von ${MAX_COMPONENT_COUNT}.`);
  }

  const stats = calculateBlueprintStats(bp.components);
  if (stats.complexityScore > MAX_COMPLEXITY_SCORE) {
    errors.push(`Komplexitätswert (${stats.complexityScore}) überschreitet das Limit von ${MAX_COMPLEXITY_SCORE}.`);
  }

  const knownPartIds = new Set(PART_REGISTRY.map((p) => p.id));

  for (let i = 0; i < bp.components.length; i++) {
    const c = bp.components[i];
    if (!c.assetId || !knownPartIds.has(c.assetId)) {
      errors.push(`Komponente #${i + 1} referenziert eine unzulässige oder unbekannte Asset-ID: ${c.assetId}`);
    }

    if (!c.position || typeof c.position.x !== 'number' || typeof c.position.y !== 'number' || typeof c.position.z !== 'number') {
      errors.push(`Komponente #${i + 1} besitzt ungültige Positionskoordinaten.`);
    } else {
      const dist = Math.hypot(c.position.x, c.position.z);
      if (dist > MAX_WORKSHOP_RADIUS) {
        errors.push(`Komponente #${i + 1} liegt außerhalb des erlaubten Studiobereichs (${dist.toFixed(1)}m > ${MAX_WORKSHOP_RADIUS}m).`);
      }
    }

    if (c.tint && !MATERIAL_PALETTES[c.tint]) {
      errors.push(`Komponente #${i + 1} besitzt eine unzulässige Farbtonvariante: ${c.tint}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Serializes a blueprint to a clean, formatted JSON string.
 */
export function exportBlueprintJSON(blueprint) {
  const b = calculateBlueprintBounds(blueprint.blueprint.components);
  const s = calculateBlueprintStats(blueprint.blueprint.components);
  blueprint.blueprint.bounds = b;
  blueprint.blueprint.stats = s;
  blueprint.metadata.updatedAt = Date.now();
  return JSON.stringify(blueprint, null, 2);
}

/**
 * Parses and validates a blueprint from a JSON string.
 */
export function importBlueprintJSON(jsonStr) {
  try {
    const parsed = JSON.parse(jsonStr);
    const val = validateBlueprint(parsed);
    if (!val.valid) {
      return { success: false, blueprint: null, errors: val.errors };
    }
    return { success: true, blueprint: parsed, errors: [] };
  } catch (e) {
    return { success: false, blueprint: null, errors: [`JSON Parse-Fehler: ${e.message}`] };
  }
}

const r2 = (v, d = 0) => Number((v ?? d).toFixed(2));
const r3 = (v) => Number((v || 0).toFixed(3));

/**
 * Bauplan-Code: EWB1:<Base64 eines kurzen JSON>. Enthält den ganzen Entwurf, auch Etagen, Eingang, Stil und Wandschichten;
 * ältere Codes ohne diese Felder bleiben lesbar.
 */
export function serializeToShareCode(blueprint) {
  const bp = blueprint.blueprint;
  const minimal = {
    i: blueprint.id,
    n: blueprint.metadata.name,
    c: blueprint.metadata.category,
    d: blueprint.metadata.description,
    a: blueprint.metadata.authorName,
    v: bp.formatVersion,
    b: blueprint.metadata.buildingSpec || undefined,
    f: (bp.floors || []).map((f) => [f.name, r2(f.height, 3)]),
    e: bp.entry || undefined,
    g: bp.plotRadius || undefined,
    ss: bp.styleSet || undefined,
    rs: bp.roofStyle || undefined,
    sm: bp.surfaceMix || undefined,
    k: bp.components.map((p) => ({
      a: p.assetId,
      p: [r2(p.position?.x), r2(p.position?.y), r2(p.position?.z)],
      r: [r3(p.rotation?.x), r3(p.rotation?.y), r3(p.rotation?.z)],
      s: [r3(p.scale?.x ?? 1), r3(p.scale?.y ?? 1), r3(p.scale?.z ?? 1)],
      t: p.tint || undefined,
      h: p.isHalfWall || undefined,
      o: p.styleOverride || undefined,
      m: p.customSurfaceMix || p.surfaceMix || undefined,
      w: p.wallTemplate || undefined,
    })),
  };
  const json = JSON.stringify(minimal);
  const b64 = typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(json))) : Buffer.from(json).toString('base64');
  return `EWB1:${b64}`;
}

/**
 * Decodes a share code back into a complete, valid blueprint object.
 */
export function deserializeFromShareCode(code) {
  if (!code || typeof code !== 'string' || !code.startsWith('EWB1:')) {
    return { success: false, blueprint: null, errors: ['Ungültiger Bauplan-Code: Er muss mit „EWB1:“ beginnen.'] };
  }
  try {
    const rawB64 = code.slice(5).replace(/\s+/g, '');
    const json = typeof atob === 'function' ? decodeURIComponent(escape(atob(rawB64))) : Buffer.from(rawB64, 'base64').toString('utf8');
    const min = JSON.parse(json);

    const components = (min.k || []).map((p, idx) => ({
      id: `comp_${idx + 1}`,
      assetId: p.a,
      position: { x: p.p?.[0] || 0, y: p.p?.[1] || 0, z: p.p?.[2] || 0 },
      rotation: { x: p.r?.[0] || 0, y: p.r?.[1] || 0, z: p.r?.[2] || 0 },
      scale: { x: p.s?.[0] || 1, y: p.s?.[1] || 1, z: p.s?.[2] || 1 },
      tint: p.t || null,
      ...(p.h ? { isHalfWall: true } : null),
      ...(p.o ? { styleOverride: p.o } : null),
      ...(p.m ? { customSurfaceMix: p.m, surfaceMix: p.m } : null),
      ...(p.w && Array.isArray(p.w.layers) ? { wallTemplate: p.w } : null),
    }));

    const bp = createEmptyBlueprint({
      name: min.n || 'Importierter Bauplan',
      description: min.d || 'Importiert über einen Bauplan-Code.',
      category: min.c || 'housing',
      authorName: min.a || 'Unbekannt',
    });
    if (min.b && typeof min.b === 'object') bp.metadata.buildingSpec = min.b;
    if (Array.isArray(min.f) && min.f.length) bp.blueprint.floors = min.f.map(([name, height], i) => ({ id: `floor_${i}`, name: String(name), height: Number(height) || 3 }));
    if (min.e?.point && min.e?.spawnPoint) bp.blueprint.entry = min.e;
    if (min.g) bp.blueprint.plotRadius = Math.max(4, Math.min(MAX_WORKSHOP_RADIUS, Number(min.g) || 12));
    if (min.ss) bp.blueprint.styleSet = min.ss;
    if (min.rs) bp.blueprint.roofStyle = min.rs;
    if (min.sm) bp.blueprint.surfaceMix = min.sm;
    bp.blueprint.components = components;
    bp.blueprint.bounds = calculateBlueprintBounds(components);
    bp.blueprint.stats = calculateBlueprintStats(components);

    const val = validateBlueprint(bp);
    if (!val.valid) {
      return { success: false, blueprint: null, errors: val.errors };
    }
    return { success: true, blueprint: bp, errors: [] };
  } catch (e) {
    return { success: false, blueprint: null, errors: [`Dekodierungsfehler: ${e.message}`] };
  }
}

