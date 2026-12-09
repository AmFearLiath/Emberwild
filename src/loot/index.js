// Loot pass wiring (one call from main.js at the SYSTEMS loot mark): G.loot (ground drops, beams, labels, pickup,
// gold), its frame update at ORDER.loot, debug hooks and the F2 "Loot" section. See lootSystem.js.
import { G } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';
import { LootSystem } from './lootSystem.js';
import { AutoLootCoordinator } from './autoLootCoordinator.js';
import { installLootDebug } from './debug.js';

export { LootSystem, LOOT } from './lootSystem.js';
export { AutoLootCoordinator } from './autoLootCoordinator.js';

export function installLoot(loop = G.loop) {
  const loot = new LootSystem();
  G.loot = loot;
  G.autoLoot = new AutoLootCoordinator();
  loot.init().catch((e) => console.error('[loot] init failed', e));
  loop.add('loot', ORDER.loot, (dt, rdt) => loot.update(dt, rdt));
  installLootDebug(loot);
  return loot;
}
