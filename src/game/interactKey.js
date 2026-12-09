// Interaktionstaste (Standard F, Aktion 'interact'): benutzt das nächste Ziel in Reichweite, ohne zu zielen oder zu
// klicken. Gedacht vor allem für die Third-Person-Ansicht mit eingefangener Maus, funktioniert aber in jeder Ansicht.
//
// Kandidaten (innerhalb RANGE Metern, das in Blickrichtung liegende gewinnt):
//   Bodenbeute (G.loot.items, Gold, Rollen) · NPCs und Stadtobjekte (G.npcs) · Weltobjekte (G.interact: Truhen,
//   Schreine, Stationen, Tiere …)
// Liegt das Ziel außerhalb der Benutzreichweite, läuft der Held hin und benutzt es bei Ankunft (die vorhandenen
// Lauf-Aufträge der jeweiligen Systeme). Unten in der Bildmitte steht ein Hinweis „[F] Name“.
import { G } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';

const RANGE = 4.5;

function keyLabel() {
  const code = G.settings?.data?.keybinds?.interact?.[0] || 'KeyF';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Mouse')) return 'M' + (+code.slice(5) + 1);
  return code;
}

class InteractKey {
  constructor() {
    this.current = null;
    this._el = null;
    this._shown = '';
  }

  _forward() {
    const p = G.player;
    if (G.cam?.activeView === 'third' && G.camera) {
      const e = G.camera.matrixWorld.elements;           // Kamerablick = -Z-Achse
      const fx = -e[8], fz = -e[10], l = Math.hypot(fx, fz) || 1;
      return { x: fx / l, z: fz / l };
    }
    const r = p?.rot || 0;
    return { x: Math.sin(r), z: Math.cos(r) };
  }

  /** Bestes Ziel in Reichweite: {kind, label, x, z, run()} oder null. */
  find() {
    const p = G.player;
    if (!p || !p.alive || G.state !== 'playing') return null;
    const px = p.pos.x, pz = p.pos.z, f = this._forward();
    let best = null, bestS = Infinity;
    const consider = (x, z, r, label, kind, run) => {
      const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
      const edge = Math.max(0, d - (r || 0));
      if (edge > RANGE) return;
      const dot = d > 0.05 ? (dx * f.x + dz * f.z) / d : 1;
      const s = edge - dot * 1.1 + (kind === 'loot' ? -0.15 : 0);
      if (s < bestS) { bestS = s; best = { kind, label, x, z, run }; }
    };

    const loot = G.loot;
    if (loot) {
      for (const L of [loot.items, loot.golds]) {
        for (const rec of L || []) {
          if (rec.removed || rec.phase === 'wait' || rec.phase === 'pick') continue;
          if (rec.kind !== 'gold' && loot.isShown && !loot.isShown(rec)) continue;
          const name = rec.kind === 'gold' ? `${rec.amount} ${G.t?.('controls.gold') ?? 'Gold'}`
            : rec.kind === 'scroll' ? (G.t?.('controls.scroll') ?? 'Teleportrolle')
              : (rec.item?.name || rec.label || '?');
          consider(rec.x, rec.z, 0, name, 'loot', () => loot.walkToPickup(rec));
        }
      }
    }

    const npcs = G.npcs;
    if (npcs) {
      for (const n of npcs.list || []) {
        if ((n.root && !n.root.visible) || n.still) continue;
        consider(n.pos.x, n.pos.z, n.radius || 0.4, n.name, 'npc', () => npcs._start(npcs._target(n)));
      }
      for (const ob of npcs.objects || []) {
        consider(ob.x, ob.z, ob.r || 0.6, ob.label, 'obj', () => npcs._start(npcs._target(ob)));
      }
    }

    const ia = G.interact;
    if (ia) {
      // eigene Begleittiere laufen ständig mit: nur per Klick, sonst stünde der Hinweis dauernd da
      const pets = new Set((G.animals?.animals || []).filter((a) => a.isPet || a.following).map((a) => `animal_${a.id}`));
      for (const h of ia.list) {
        if (!ia.isEnabled(h) || pets.has(h.id)) continue;
        consider(h.x, h.z, h.r || 0.6, h.label, 'interact', () => ia.walkUse(h));
      }
    }
    return best;
  }

  update() {
    const inp = G.input;
    const free = G.state === 'playing' && !(G.ui?.stack?.length) && !G.ui?.photo?.active && !G.buildMode?.active;
    this.current = free ? this.find() : null;
    if (free && this.current && inp?.pressed('interact')) {
      inp.consume('interact');
      try { this.current.run(); } catch (e) { console.error('[interactKey]', e); }
    }
    this._prompt(this.current);
  }

  _prompt(t) {
    const text = t ? `[${keyLabel()}] ${String(t.label || '').replace(/^[\p{Extended_Pictographic}️\s]+/u, '')}` : '';
    if (text === this._shown) return;
    this._shown = text;
    if (!this._el) {
      const el = document.createElement('div');
      el.id = 'ew-interact-prompt';
      el.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);pointer-events:none;z-index:40;'
        + 'padding:5px 14px;border:1px solid rgba(200,160,90,.7);border-radius:3px;background:rgba(10,8,7,.8);'
        + 'color:#f0dcb4;font:600 14px Georgia,"Times New Roman",serif;text-shadow:0 1px 2px #000;display:none;white-space:nowrap;';
      document.body.append(el);
      this._el = el;
    }
    this._el.textContent = text;
    this._el.style.display = text ? 'block' : 'none';
  }
}

export function installInteractKey(loop) {
  const k = G.interactKey = new InteractKey();
  loop.add('interactKey', ORDER.ui - 0.4, () => k.update(), { real: true });
  return k;
}
