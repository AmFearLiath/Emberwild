// Demo mode (Brief #110, key F3): the shared bot brain (brain.js) drives the hero — finds the nearest pack, walks in,
// uses the class's real skills through G.skills, rolls out of telegraphs, drinks potions, picks up loot — while the
// camera flies slow cinematic orbits around the hero (three shot types, eased). The HUD hides for clean trailer
// footage (H toggles it). F3 again (or Esc → pause) gives control back; the player's own gameplay input is ignored
// while it runs. Works for all three classes in any area.
//
//   G.demo.toggle() · start() · stop() · active · brain.stats {casts, byId, dodges, potions, pickups, kills}
import { G } from '../core/G.js';
import { BotBrain, playerAgent } from './brain.js';
import { el, injectCSS } from '../ui/dom.js';

const GAMEPLAY = new Set(['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6', 'dodge', 'potion', 'forceStand', 'moveUp', 'moveDown', 'moveLeft', 'moveRight', 'portal']);
/** Camera shots: radius (m), height (m), fov, orbit speed (rad/s), duration (s). */
const SHOTS = [
  { r: 12.5, h: 7.5, fov: 36, w: 0.11, dur: 14, lift: 1.2 },
  { r: 8.5, h: 3.6, fov: 42, w: -0.15, dur: 10, lift: 1.4 },
  { r: 19, h: 13.5, fov: 32, w: 0.07, dur: 12, lift: 0.8 },
];

const CSS = `
#demo-hint { position: fixed; left: 50%; top: 22px; transform: translateX(-50%); z-index: 60; pointer-events: none;
  font: 13px var(--font-body, Georgia, serif); letter-spacing: .18em; text-transform: uppercase; color: rgba(235,225,200,.85);
  background: rgba(0,0,0,.45); padding: 6px 16px; border-radius: 2px; transition: opacity 1.2s; }
`;

export class DemoMode {
  constructor() {
    this.active = false;
    this.held = new Set();      // bot-held virtual actions (channels)
    this.holdT = 0;
    this.hudHidden = false;
    this.shot = 0; this.shotT = 0;
    this.ang = 0;
    this.camPos = null; this.camLook = null;
    this.brain = new BotBrain(playerAgent((s) => { this.held.add('botChannel'); this.holdT = Math.max(this.holdT, s); }), { lootPickup: true, explore: true });
    this.sessions = 0;
    this.kills = 0;
  }

  init() {
    G.demo = this;
    injectCSS('demo-mode', CSS);
    this.hint = el('div', { id: 'demo-hint', class: 'hidden', text: 'Demo mode · F3 to take control · H toggles the HUD' });
    document.body.appendChild(this.hint);
    G.events.on('monster:killed', (e) => { if (this.active && e && e.heroKill) { this.kills++; this.brain.stats.kills++; } });
    G.events.on('loot:picked', () => { if (this.active) this.brain.stats.pickups++; });
    // Esc (pause menu) hands control back too: the menu lives in the hidden HUD layer
    G.events.on('state:changed', ({ to }) => { if (this.active && (to === 'menu' || to === 'create' || to === 'paused')) this.stop(); });
    G.events.on('area:exit', () => this.brain.reset());
  }

  toggle() { if (this.active) this.stop(); else this.start(); return this.active; }

  start(opts = {}) {
    if (this.active || !G.character || !G.player || (G.state !== 'playing' && G.state !== 'dead')) return false;
    if (G.ui?.photo?.active) G.ui.photo.exit();
    G.ui?.closeAll?.();
    this.active = true;
    this.sessions++;
    this.brain.reset();
    this.brain.stats = { casts: 0, byId: {}, dodges: 0, potions: 0, pickups: 0, kills: 0, moves: 0 };
    this._wrapInput();
    this.shot = 0; this.shotT = 0;
    const p = G.player.pos, c = G.camera.position;
    this.ang = Math.atan2(c.x - p.x, c.z - p.z);
    this.camPos = c.clone(); this.camLook = G.cam.focus.clone(); this.camFov = G.camera.fov;
    this.setHud(opts.hud === undefined ? false : !!opts.hud);
    this.hint.classList.remove('hidden'); this.hint.style.opacity = '1';
    clearTimeout(this._ht); this._ht = setTimeout(() => { this.hint.style.opacity = '0'; }, 3500);
    G.audio?.play?.('ui_toggle');
    return true;
  }

  stop() {
    if (!this.active) return false;
    this.active = false;
    this._unwrapInput();
    this.held.clear(); this.holdT = 0;
    G.skills?.endChannel?.('released');
    G.player?.stop?.();
    this.setHud(true);
    this.hint.classList.add('hidden');
    G.cam.mode = 'follow'; G.cam.follow(G.player); G.cam.snap();
    if (G.camera.fov !== G.cam.fov) { G.camera.fov = G.cam.fov; G.camera.updateProjectionMatrix(); }
    G.audio?.play?.('ui_toggle');
    return true;
  }

  setHud(on) {
    this.hudHidden = !on;
    const ui = document.getElementById('ui');
    if (ui) ui.style.visibility = on ? '' : 'hidden';
    if (G.ui?.nameplates) G.ui.nameplates.enabled = on;
  }

  // the player's own gameplay keys / clicks are ignored while the bot plays; the bot's held channel key is virtual
  _wrapInput() {
    const inp = G.input;
    if (inp._demoWrapped) return;
    const down0 = inp.down, pressed0 = inp.pressed;
    const self = this;
    inp.down = function (action) { if (self.held.has(action)) return true; if (GAMEPLAY.has(action)) return false; return down0.call(this, action); };
    inp.pressed = function (action) { if (GAMEPLAY.has(action)) return false; return pressed0.call(this, action); };
    inp._demoWrapped = true;
  }

  _unwrapInput() {
    const inp = G.input;
    if (!inp._demoWrapped) return;
    delete inp.down; delete inp.pressed;
    inp._demoWrapped = false;
  }

  /** Per frame (ORDER.demo). */
  update(dt, realDt) {
    // F3 toggles (raw key check through the binding so it works while the gameplay actions are blocked)
    if (G.input.pressed('demo')) { G.input.consume('demo'); this.toggle(); }
    if (!this.active) return;
    if (G.input.keyPressed('KeyH')) this.setHud(this.hudHidden);
    if (this.holdT > 0) { this.holdT -= dt; if (this.holdT <= 0) this.held.clear(); }
    // never walk into an area exit during a demo (the gate to Emberwatch sits next to the Grey Fields spawn)
    if (G.world) G.world._triggerArmed = false;
    // the demo never stalls on the death screen: rise at the checkpoint after a moment
    const ps = G.combat && G.combat.player;
    if (ps && ps.dead && !this._respawnT) this._respawnT = 3.5;
    if (this._respawnT) { this._respawnT -= realDt; if (this._respawnT <= 0) { this._respawnT = 0; try { ps?.respawn?.('checkpoint'); G.ui?.close?.('death'); } catch (e) { /* optional */ } } }
    this.brain.update(dt);
    this._camera(realDt);
  }

  /** Slow cinematic orbits around the hero: eased between shot types, the look point leads the hero a little. */
  _camera(rdt) {
    if (G.ui?.photo?.active) return;
    const P = G.player;
    const S = SHOTS[this.shot];
    this.shotT += rdt;
    // indoors (walled dungeons, the rift) the low orbit would dive behind walls: only the raised shots there
    const indoor = G.world && G.world.id && !['greyfields', 'town'].includes(G.world.id);
    if (this.shotT > S.dur || (indoor && S.h < 5)) { this.shotT = 0; this.shot = (this.shot + 1) % SHOTS.length; }
    this.ang += S.w * rdt;
    const breathe = 1 + 0.08 * Math.sin(this.shotT * 0.4);
    const r = S.r * breathe;
    const tx = P.pos.x + Math.sin(this.ang) * r, tz = P.pos.z + Math.cos(this.ang) * r;
    const lx = P.pos.x + P.vel.x * 0.35, lz = P.pos.z + P.vel.z * 0.35;
    const k = 1 - Math.exp(-rdt * 1.6);
    if (!this.camPos) { this.camPos = G.camera.position.clone(); this.camLook = G.cam.focus.clone(); }
    this.camPos.x += (tx - this.camPos.x) * k;
    this.camPos.y += (S.h - this.camPos.y) * k;
    this.camPos.z += (tz - this.camPos.z) * k;
    const kl = 1 - Math.exp(-rdt * 3);
    this.camLook.x += (lx - this.camLook.x) * kl;
    this.camLook.y += (S.lift - this.camLook.y) * kl;
    this.camLook.z += (lz - this.camLook.z) * kl;
    this.camFov = (this.camFov || S.fov) + (S.fov - (this.camFov || S.fov)) * k;
  }

  /**
   * After the camera rig (ORDER.camera + 0.5, before the occlusion pass): the rig stays in 'follow' mode so occluders
   * still dissolve around the hero and his x-ray silhouette keeps working; the orbit pose simply replaces its output.
   */
  applyCamera() {
    if (!this.active || !this.camPos || G.ui?.photo?.active || G.cam.mode !== 'follow') return;
    const cam = G.camera;
    cam.position.copy(this.camPos);
    G.cam.focus.copy(this.camLook);
    cam.lookAt(this.camLook);
    if (this.camFov && Math.abs(cam.fov - this.camFov) > 0.01) { cam.fov = this.camFov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }
}
