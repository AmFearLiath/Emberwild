// Health potions (Brief #49, DESIGN §13 key Q): a big instant chunk (35 % max life) plus a short heal over time (25 % over
// 3 s), 6 s cooldown, count on the save character (new characters start with 4, max 8; a respawn refills to 4).
// potionPct scales the healing. Monsters drop potions: src/game/potionDrops.js.
//   G.potions.drink() · .add(n) → added · .count · .max · .cd · .cdMax · .ready
// Emits 'potion:drink' {count} (legendary potionNova hooks it) and 'potion:changed' {count}.
import { G } from '../core/G.js';
import { POTION } from '../combat/tuning.js';

export class Potions {
  constructor() {
    this.cd = 0;
    this.cdMax = POTION.cooldown;
    this.hot = null;       // {left, perSec}
    this.drunk = 0;

    // Mana Potions
    this.manaCd = 0;
    this.manaCdMax = POTION.cooldown;
    this.manaMot = null;   // mana over time
    this.manaDrunk = 0;

    this._msgT = 0;
  }

  init() {
    G.potions = this;
    G.events.on('area:enter', () => this._initCharacter());
    // rising again refills the belt to the starting count (the death costs gold; it must not also strand the hero
    // without potions)
    G.events.on('player:respawn', () => {
      this.cd = 0; this.hot = null;
      this.manaCd = 0; this.manaMot = null;
      const c = G.character;
      if (c && (c.potions | 0) < POTION.start) { c.potions = POTION.start; G.events.emit('potion:changed', { count: c.potions }); }
      if (c && (c.manaPotions | 0) < POTION.start) { c.manaPotions = POTION.start; G.events.emit('manaPotion:changed', { count: c.manaPotions }); }
    });
  }

  _initCharacter() {
    const c = G.character;
    if (!c || c._potionsInit) return;
    c._potionsInit = true;
    c.potions = Math.max(POTION.start, Math.min(this.max, c.potions | 0));
    if (c.manaPotions === undefined) c.manaPotions = POTION.start;
    c.manaPotions = Math.max(POTION.start, Math.min(this.max, c.manaPotions | 0));
    G.events.emit('potion:changed', { count: c.potions });
    G.events.emit('manaPotion:changed', { count: c.manaPotions });
  }

  /** Plätze im Gürtel; Elixier-Rezepte (core/unlocks.js) geben zwei dazu. */
  get max() { return POTION.max + (G.unlocks?.bonus('potionCap') || 0); }

  get count() { return G.character ? G.character.potions | 0 : 0; }
  get ready() { return this.cd <= 0 && this.count > 0; }

  get manaCount() { return G.character ? G.character.manaPotions | 0 : 0; }
  get manaReady() { return this.manaCd <= 0 && this.manaCount > 0; }

  /** Add potions (pickups, merchant). Returns how many fit. */
  add(n = 1, type = 'health') {
    const c = G.character;
    if (!c) return 0;
    if (type === 'mana') {
      const before = c.manaPotions | 0;
      c.manaPotions = Math.min(this.max, before + n);
      const got = c.manaPotions - before;
      if (got) G.events.emit('manaPotion:changed', { count: c.manaPotions });
      return got;
    }
    const before = c.potions | 0;
    c.potions = Math.min(this.max, before + n);
    const got = c.potions - before;
    if (got) G.events.emit('potion:changed', { count: c.potions });
    return got;
  }

  addMana(n = 1) {
    return this.add(n, 'mana');
  }

  _say(text, sound = 'ui_error') {
    const now = G.time ? G.time.realNow : 0;
    if (now - this._msgT < 0.8) return;
    this._msgT = now;
    G.ui?.toast?.(text, 1.4);
    G.audio?.play(sound);
  }

  /** Drink one health potion. Returns true when drunk. */
  drink() {
    const p = G.player, c = G.character;
    if (!p || !c || !p.alive || G.state !== 'playing') return false;
    if (this.cd > 0) { this._say(`Potion ready in ${this.cd.toFixed(1)} s`, 'player_cooldown'); return false; }
    if ((c.potions | 0) <= 0) { this._say('No health potions left'); return false; }
    if (p.hp >= p.maxHp - 0.5) { this._say('Your life is already full', 'player_cooldown'); return false; }
    c.potions = (c.potions | 0) - 1;
    this.cd = this.cdMax;
    this.drunk++;
    const mult = 1 + ((p.stats && p.stats.potionPct) || 0) / 100;
    const instant = p.maxHp * POTION.instantPct * mult;
    G.combat ? G.combat.heal(p, instant, { source: 'potion' }) : (p.hp = Math.min(p.maxHp, p.hp + instant));
    this.hot = { left: POTION.hotDur, perSec: p.maxHp * POTION.hotPct * mult / POTION.hotDur };
    G.audio?.play('player_potion', { x: p.pos.x, z: p.pos.z });
    const fx = G.fx;
    if (fx) {
      fx.burst('heal', p.pos.x, 0.8, p.pos.z, { count: 26 });
      fx.burst('blood', p.pos.x, 1.4, p.pos.z, { count: 8, scale: 0.6, light: false });
      fx.ring(p.pos.x, p.pos.z, 0xff4a3a, 1.8, 0.45, { startRadius: 0.3, thickness: 0.35, intensity: 2.4 });
      fx.flash(p, { color: 0xff6a5a, dur: 0.2 });
    }
    G.events.emit('potion:drink', { count: c.potions });
    G.events.emit('potion:changed', { count: c.potions });
    return true;
  }

  /** Drink one mana / resource potion. Returns true when drunk. */
  drinkMana() {
    const p = G.player, c = G.character;
    if (!p || !c || !p.alive || G.state !== 'playing') return false;
    if (this.manaCd > 0) { this._say(`Mana potion ready in ${this.manaCd.toFixed(1)} s`, 'player_cooldown'); return false; }
    if ((c.manaPotions | 0) <= 0) { this._say('No mana potions left'); return false; }
    const maxRes = p.resourceMax || 100;
    if ((p.resource || 0) >= maxRes - 0.5) { this._say('Your mana/resource is already full', 'player_cooldown'); return false; }
    c.manaPotions = (c.manaPotions | 0) - 1;
    this.manaCd = this.manaCdMax;
    this.manaDrunk++;

    const mult = 1 + ((p.stats && p.stats.potionPct) || 0) / 100;
    const instant = maxRes * 0.45 * mult;
    p.gain ? p.gain(instant) : (p.resource = Math.min(maxRes, (p.resource || 0) + instant));

    this.manaMot = { left: 3.0, perSec: (maxRes * 0.30 * mult) / 3.0 };
    G.audio?.play('player_potion', { x: p.pos.x, z: p.pos.z });

    const fx = G.fx;
    if (fx) {
      fx.burst('spark', p.pos.x, 0.8, p.pos.z, { count: 20, color: 0x3a7aff });
      fx.ring(p.pos.x, p.pos.z, 0x3a7aff, 1.6, 0.4, { startRadius: 0.3, thickness: 0.3, intensity: 2.2 });
      fx.flash(p, { color: 0x5a9aff, dur: 0.2 });
    }
    G.events.emit('manaPotion:drink', { count: c.manaPotions });
    G.events.emit('manaPotion:changed', { count: c.manaPotions });
    return true;
  }

  update(dt) {
    if (this.cd > 0) this.cd = Math.max(0, this.cd - dt);
    if (this.manaCd > 0) this.manaCd = Math.max(0, this.manaCd - dt);
    const p = G.player;
    if (this.hot && p && p.alive && dt > 0) {
      const step = Math.min(dt, this.hot.left);
      this.hot.left -= step;
      p.hp = Math.min(p.maxHp, p.hp + this.hot.perSec * step);
      if (this.hot.left <= 0) this.hot = null;
      else if (Math.random() < dt * 6) {
        const pr = G.fx?.particles?.presets?.beam_sparkle ? 'beam_sparkle' : 'gold';   // 'heal' is a composite with a ring
        G.fx?.burst(pr, p.pos.x, 0.4, p.pos.z, { count: 1, color: 0x7dff8a, light: false });
      }
    }
    if (this.manaMot && p && p.alive && dt > 0) {
      const step = Math.min(dt, this.manaMot.left);
      this.manaMot.left -= step;
      const maxRes = p.resourceMax || 100;
      p.gain ? p.gain(this.manaMot.perSec * step) : (p.resource = Math.min(maxRes, (p.resource || 0) + this.manaMot.perSec * step));
      if (this.manaMot.left <= 0) this.manaMot = null;
      else if (Math.random() < dt * 6) {
        G.fx?.burst('spark', p.pos.x, 0.5, p.pos.z, { count: 1, color: 0x5ab8ff, light: false });
      }
    }
    if (G.state === 'playing' && G.input) {
      if (G.input.pressed('potion')) { G.input.consume?.('potion'); this.drink(); }
      if (G.input.pressed('manaPotion')) { G.input.consume?.('manaPotion'); this.drinkMana(); }
    }
  }
}
