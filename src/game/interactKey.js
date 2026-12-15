// Interaktionstaste (Standard F, Aktion 'interact'): benutzt das nächste Ziel in Reichweite, ohne zu zielen oder zu
// klicken. Gedacht vor allem für die Third-Person-Ansicht mit eingefangener Maus, funktioniert aber in jeder Ansicht.
//
// Kandidaten (innerhalb RANGE Metern, das in Blickrichtung liegende gewinnt):
//   Bodenbeute (G.loot.items, Gold, Rollen) · NPCs und Stadtobjekte (G.npcs) · Weltobjekte (G.interact: Truhen,
//   Schreine, Stationen, Tiere …)
// Liegt das Ziel außerhalb der Benutzreichweite, läuft der Held hin und benutzt es bei Ankunft (die vorhandenen
// Lauf-Aufträge der jeweiligen Systeme). Unten in der Bildmitte steht ein Hinweis „[F] Name“.
//
// Third-Person mit Zielmarke: ein Linksklick auf ein anvisiertes NPC, Weltobjekt oder Beuteschild benutzt es wie die
// Interaktionstaste (statt die Linksklick-Fertigkeit auszulösen). Läuft vor dem Helden (ORDER.player - 1), verbraucht
// den Klick und lässt die Maustaste los, damit weder Bewegung noch Fertigkeit denselben Klick noch einmal sehen.
// Liegt etwas Benutzbares unter der Zielmarke, leuchtet sie (#ew-crosshair.hot).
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
    const label = t ? String(t.label || '').replace(/^[\p{Extended_Pictographic}️\s]+/u, '') : '';
    const text = t ? `${keyLabel()}|${label}` : '';
    if (text === this._shown) return;
    this._shown = text;
    if (!this._el) {
      const el = document.createElement('div');
      el.id = 'ew-interact-prompt';
      el.className = 'ewk-prompt';
      el.innerHTML = '<kbd></kbd><span></span>';
      document.body.append(el);
      this._el = el;
    }
    if (t) { this._el.firstChild.textContent = keyLabel(); this._el.lastChild.textContent = label; }
    this._el.classList.toggle('on', !!t);
  }

  /** Third-Person: was liegt unter der Zielmarke? (kein Gegner – der wird angegriffen) */
  aimTarget() {
    const inp = G.input;
    if (!inp?.aiming || G.cam?.activeView !== 'third' || G.state !== 'playing' || G.ui?.hover) return null;
    return G.loot?.labels?.hovered || G.npcs?.hover || G.interact?.hovered || null;
  }

  /** Vor dem Helden: Linksklick auf ein anvisiertes Ziel benutzt es. */
  aimClick() {
    const inp = G.input;
    const t = this.aimTarget();
    const cross = document.getElementById('ew-crosshair');
    if (cross && cross.classList.contains('hot') !== !!t) cross.classList.toggle('hot', !!t);
    if (!t || !inp.pressed('slot1') || inp.mouse.overUI || G.ui?.stack?.length) return;
    const p = G.player;
    if (!p || !p.alive) return;
    const e = { x: inp.ground.x, z: inp.ground.z, button: 0, held: false };
    let used = false;
    for (const h of p.clickHandlers || []) { try { if (h.fn(e)) { used = true; break; } } catch (err) { console.error('[interactKey] aim click', err); } }
    if (!used) return;
    inp.consume('slot1');
    inp.mouse.worldDown[0] = false;
    if ('_heldT' in p) p._heldT = -1e9;
  }
}

export function installInteractKey(loop) {
  const k = G.interactKey = new InteractKey();
  loop.add('interactKey', ORDER.ui - 0.4, () => k.update(), { real: true });
  loop.add('aimClick', ORDER.player - 1, () => k.aimClick());   // Spielschritt: sieht den Klick im selben Teilschritt wie der Held
  return k;
}
