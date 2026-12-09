// Upgrade markers (pass 3 lead): cached `upgradeVs` answers for the active character, invalidated whenever the equipment
// or the hero's level changes. Read by the ground labels (green ▲ before the name), the bag grid (corner arrow) and the
// first-upgrade hint ("press I — right-click to equip"). G.upgrades = {info(item), isUpgrade(item), version}.
import { G } from '../core/G.js';
import { upgradeVs } from '../items/upgrade.js';
import { keyLabel } from '../core/settings.js';

export class Upgrades {
  constructor() {
    this.version = 1;
    this._cache = new Map();   // uid → result
    this.hinted = false;
  }

  init() {
    G.upgrades = this;
    const bump = () => this.bump();
    for (const ev of ['item:equipped', 'item:unequipped', 'player:levelup', 'area:enter', 'state:changed']) G.events.on(ev, bump);
    // the first upgrade a new hero picks up: tell them how to wear it (the loot itch must lead somewhere)
    G.events.on('loot:picked', ({ item } = {}) => this._hint(item));
  }

  bump() { this.version++; this._cache.clear(); }

  /** {up, req, slot, delta, power, against} for an item against the active character's equipment. */
  info(item) {
    if (!item || !G.character) return null;
    let r = this._cache.get(item.uid);
    if (!r) {
      r = upgradeVs(item, G.character.equipment, (G.player && G.player.level) || G.character.level || 1);
      if (this._cache.size > 600) this._cache.clear();
      this._cache.set(item.uid, r);
    }
    return r;
  }

  isUpgrade(item) { const r = this.info(item); return !!(r && r.up); }

  _hint(item) {
    const c = G.character;
    if (!c || !item || c.upgradeHinted || G.state !== 'playing') return;
    if (!this.isUpgrade(item)) return;
    c.upgradeHinted = true;
    const code = G.settings && G.settings.data && G.settings.data.keybinds && G.settings.data.keybinds.inventory && G.settings.data.keybinds.inventory[0];
    const key = code ? keyLabel(code) : 'I';
    setTimeout(() => G.ui?.toast?.(`Upgrade found: ${item.name} — press ${key}, then right-click it to equip`), 450);
  }
}
