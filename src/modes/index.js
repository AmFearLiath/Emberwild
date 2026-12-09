// Modes (Brief #110 demo mode F3, #112 companion bot B): both are driven by the shared bot brain (brain.js).
//   installModes(loop) → G.demo, G.companion; debug hooks demo(on), demoStats(), companion(on), companionInfo()
import { G } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';
import { DemoMode } from './demo.js';
import { Companion } from './companion.js';

export function installModes(loop = G.loop) {
  const demo = new DemoMode(); demo.init();
  const comp = new Companion(); comp.init();
  loop.add('companion', ORDER.companion, (dt) => comp.update(dt));
  loop.add('demo', ORDER.demo, (dt, rdt) => demo.update(dt, rdt));
  loop.add('demoCam', ORDER.camera + 0.5, () => demo.applyCamera(), { real: true });   // after the rig, before occlusion
  Object.assign(G.debug, {
    /** demo(true|false|undefined=toggle, {hud}) → active */
    demo: (on, opts = {}) => (on === undefined ? demo.toggle() : on ? (demo.start(opts), demo.active) : (demo.stop(), demo.active)),
    demoStats: () => ({ active: demo.active, mode: demo.brain.mode, kills: demo.kills, ...demo.brain.stats, skillCasts: G.skills ? { ...G.skills.counters.byId } : null, shot: demo.shot, camMode: G.cam.mode }),
    companion: (on) => (on === undefined ? G.companion.toggle() : G.companion.enable(!!on)),
    companionInfo: () => G.companion.info(),
  });
  if (G.dev && typeof G.dev.addSection === 'function') {
    try {
      const s = G.dev.addSection('Modes');
      G.dev.addButton(s, 'Demo mode (F3)', () => demo.toggle());
      G.dev.addButton(s, 'Companion (B)', () => comp.toggle());
      G.dev.addInfo(s, () => `demo ${demo.active ? 'on · ' + demo.brain.mode : 'off'} · companion ${comp.actor ? comp.brain?.mode || 'on' : 'off'}`);
    } catch (e) { /* dev panel optional */ }
  }
  return { demo, comp };
}
