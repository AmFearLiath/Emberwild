// Upgrade check (pass 3 lead, Brief #78 / #115 "loot changes the hero"): is an item better than what the hero wears in
// its slot? Armour / jewellery by item power (itemStats.itemPower), weapons by tooltip DPS (a two-hander must also out-power
// weapon + off-hand) — the same rule the balance bot and the sim equip by (tools/test/balance/).
// Pure JS (Node-testable). The game shows the answer as a green ▲ on ground labels and bag items
// (src/inventory/upgrades.js caches it per equipment change).
//
//   upgradeVs(item, equipment {slot: item}, level) → {up, req, slot, delta, power, against}
//     up      — better than the equipped item (or the slot is empty) AND wearable now
//     req     — would be an upgrade but the level requirement is not met yet
//     slot    — the paper-doll slot it would go into (rings: the weaker / empty ring slot)
//     delta   — item power gained (power − against); weapons also carry dps / dpsAgainst
import { itemPower, tooltipDps } from './itemStats.js';

const EQUIPPABLE = new Set(['weapon', 'offhand', 'helm', 'chest', 'legs', 'shoulders', 'gloves', 'boots', 'belt', 'ring', 'amulet']);

export function upgradeVs(item, equipment = {}, level = 1) {
  const out = { up: false, req: false, slot: null, delta: 0, power: 0, against: 0 };
  if (!item || !EQUIPPABLE.has(item.slot)) return out;
  const eq = equipment || {};
  const p = out.power = itemPower(item);
  let slot = item.slot, against = 0;
  if (item.slot === 'ring') {
    const a = eq.ring1, b = eq.ring2;
    slot = !a ? 'ring1' : !b ? 'ring2' : itemPower(a) <= itemPower(b) ? 'ring1' : 'ring2';
    against = eq[slot] ? itemPower(eq[slot]) : 0;
  } else if (item.slot === 'weapon') {
    // weapons: what hits harder — the tooltip DPS (base damage × its own affixes; every skill scales with weapon damage)
    const cur = eq.weapon;
    out.slot = 'weapon';
    out.dps = tooltipDps(item);
    out.dpsAgainst = cur ? tooltipDps(cur) : 0;
    out.against = cur ? itemPower(cur) : 0;
    out.delta = Math.round(p - out.against);
    let better = out.dps > out.dpsAgainst * 1.0001;
    // a two-hander also replaces the off-hand: its item power must beat the mean of weapon + off-hand too
    if (better && item.hands === 2 && eq.offhand) better = p > (out.against + itemPower(eq.offhand)) / 2;
    if (better) { if ((item.reqLevel || 1) > level) out.req = true; else out.up = true; }
    return out;
  } else if (item.slot === 'offhand') {
    // an off-hand would push a worn two-hander into the bag (the hero would be left bare-handed): never an upgrade
    if (eq.weapon && eq.weapon.hands === 2) return out;
    against = eq.offhand ? itemPower(eq.offhand) : 0;
  } else {
    against = eq[slot] ? itemPower(eq[slot]) : 0;
  }
  out.slot = slot;
  out.against = Math.round(against);
  out.delta = Math.round(p - against);
  if (p > against) {
    if ((item.reqLevel || 1) > level) out.req = true;
    else out.up = true;
  }
  return out;
}
