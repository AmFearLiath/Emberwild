// Ein Dungeon als Gebiet des Spiels (G.world): Gebiet „dgn:<id>“, Gebietsstufe n = Ebene n. Baut die Ebene und übergibt die
// Dinge an den Ablauf (run.js).
import { G } from '../core/G.js';
import { library, areaId } from './library.js';
import { Stage } from './build.js';
import { Lamps } from './lamps.js';
import { Run } from './run.js';

/** Die Klassenzauber rechnen auf ebenem Boden: ihre Gruppen wandern auf die Höhe, auf der der Held steht. */
const skillRoots = () => [G.skills?.fx?.root, G.skills?.hexFx?.root, G.debug?.graveFx?.root].filter(Boolean);
/** Testlauf aus dem Editor: { doc, leave } statt der gespeicherten Fassung. */
export const trial = { doc: null, leave: null };

export function areaModule(id) {
  return {
    id: areaId(id), name: '', subtitle: '', footstep: 'stone', dungeon: id,
    async build(ctx) {
      const doc = trial.doc?.id === id ? trial.doc : library.doc(id), n = Math.max(0, Math.min(doc.floors.length - 1, (ctx.level || 1) - 1)), floor = doc.floors[n];
      const stage = new Stage(floor), t = stage.t;
      Object.assign(this, { name: doc.name, subtitle: doc.floors.length > 1 ? floor.name : t.name, music: floor.set.music || t.music, ambience: floor.set.ambience || t.ambience, place: floor.set.music || t.music, palette: stage.palette() });
      await ctx.progress?.(0.05, 'Trage Steine zusammen …');
      const run = new Run(doc, n, stage); if (trial.doc === doc) run.onLeave = trial.leave;
      await Promise.all([stage.load(), run.load()]);
      await ctx.progress?.(0.3, 'Baue die Hallen …');
      stage.hide(run.veiled());
      await stage.buildAll((p) => ctx.progress?.(0.3 + p * 0.6, 'Baue die Hallen …'));
      stage.makeNav(); stage.nav.veil = run.veilCells();
      ctx.group.add(stage.group);
      const lamps = new Lamps(stage); lamps.sync(); run.lamps = lamps;
      const s = run.arrival(ctx.entry);
      const built = {
        nav: stage.nav, spawn: s, entrances: run.entrances(), lightSources: [], flames: [], run, stage,
        surfaceAt: (x, z) => stage.surfaceAt(x, z),
        update(dt, rdt) { run.update(dt, rdt); stage.update(dt); const gy = stage.heightAt(G.player.pos.x, G.player.pos.z); for (const r of skillRoots()) r.position.y = gy; const third = G.cam.activeView === 'third'; stage.viewFromCamera(!third); },
        dispose() { for (const r of skillRoots()) r.position.y = 0; run.dispose(); lamps.dispose(); stage.dispose(); },
      };
      return built;
    },
  };
}
