// Messwerkzeug: baut ein voll ausgebautes Dorf in die laufende TESTFIGUR und misst Laden und Bildaufwand.
// In der Browser-Konsole des laufenden Spiels (nur mit Testheld, verändert dessen Siedlung!):
//   const V = await import('/tools/perf_village.js'); V.fill(); await V.measure('greyfields')
import { G } from '../src/core/G.js';
import { BUILDING_BLUEPRINTS } from '../src/worldsys/buildingBlueprints.js';
import { BUILDING_DEFS } from '../src/worldsys/settlement.js?v=137';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Alle Stadtgebäude auf Stufe 3, jeden Bauplan `copies`-mal in den Wendelauen, dazu Deko in Hallstein. */
export function fill({ copies = 1 } = {}) {
  const s = G.settlement.getState();
  for (const d of BUILDING_DEFS) s.buildings[d.id] = 3;
  const list = G.buildMode.getStructuresState();
  list.length = 0;
  const put = (bp, areaId, i, r0) => {
    const ring = Math.floor(i / 12), a = (i % 12) / 12 * Math.PI * 2 + ring * 0.26, r = r0 + ring * 8;
    list.push({ uid: `perf_${areaId}_${i}`, blueprintId: bp.id, areaId, x: Math.cos(a) * r, z: Math.sin(a) * r, rot: a, state: 'built', progress: 3, maxProgress: 3 });
  };
  let i = 0, k = 0;
  for (let c = 0; c < copies; c++) for (const bp of BUILDING_BLUEPRINTS) put(bp, 'greyfields', i++, 14);
  for (const bp of BUILDING_BLUEPRINTS.filter((b) => b.category === 'decor')) put(bp, 'town', k++, 12);
  return { wendelauen: i, hallstein: k, stadtgebaeude: BUILDING_DEFS.length };
}

/** Gebiet frisch laden; Zeiten in ms. `fertig` = Ladebildschirm weg, alle Bauwerke stehen und die Bilder laufen wieder ruhig. */
export async function measure(areaId, { force = true } = {}) {
  const n0 = performance.getEntriesByType('resource').length, t0 = performance.now();
  await G.world.load(areaId, { force });
  const laden = performance.now() - t0;
  const want = G.buildMode.getAreaStructures(areaId).length;
  let stehen = 0, slow = 0, last = performance.now(), calm = 0;
  while (performance.now() - t0 < 120000) {
    await new Promise((r) => requestAnimationFrame(r));
    const n = performance.now(), dt = n - last; last = n;
    slow = Math.max(slow, dt);
    if (!stehen && G.buildMode.spawnedRecords.size >= want) stehen = n - t0;
    calm = stehen && dt < 120 ? calm + 1 : 0;
    if (calm > 20) break;
  }
  const fertig = performance.now() - t0;
  await wait(1500);
  return { areaId, laden: Math.round(laden), bauwerkeStehen: Math.round(stehen), fertig: Math.round(fertig), laengsterRuckler: Math.round(slow), dateien: performance.getEntriesByType('resource').length - n0, ...(await frame()) };
}

/** Aufwand eines Bildes: Zeichenaufrufe, Dreiecke, Lichter, Zeit je Bild (mit gl.finish, also samt Grafikkarte). */
export async function frame(n = 30) {
  const r = G.renderer, gl = r.getContext(), px = new Uint8Array(4);
  const auto = r.info.autoReset; r.info.autoReset = false; r.info.reset();
  const run = () => { G.lights.update(0, 0.016); G.engine.render(0.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  run();
  let calls = 0, tris = 0;   // zwei Bilder mitteln: Mond- und Punktlichtschatten wechseln sich ab
  for (let i = 0; i < 2; i++) { run(); calls += r.info.render.calls / 2; tris += r.info.render.triangles / 2; }
  r.info.autoReset = auto;
  const ts = []; for (let i = 0; i < n; i++) { const t = performance.now(); run(); ts.push(performance.now() - t); }
  const mittel = ts.reduce((a, b) => a + b, 0) / n;
  let lichter = 0, meshes = 0; G.scene.traverseVisible((o) => { if (o.isPointLight) lichter++; if (o.isMesh) meshes++; });
  return { bildMs: +mittel.toFixed(1), calls, tris, lichter, meshes, programme: r.info.programs.length, texturen: r.info.memory.textures, geometrien: r.info.memory.geometries };
}
