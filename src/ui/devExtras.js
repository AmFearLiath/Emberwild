// Dev panel sections added at integration (F2): equipment visuals on the hero (Brief #35) and the audio
// mixer state (Brief #105–#109). Built only on the public APIs: G.dev, G.player.model.setEquipment, G.audio.
import { G } from '../core/G.js';

const WEAPON_TYPES = ['sword1h', 'axe1h', 'mace1h', 'dagger', 'wand', 'sword2h', 'axe2h', 'maul2h', 'scythe', 'staff'];
/** equipment.glb visual ids per item slot (docs/ASSETS.md "Heroes & Equipment"). */
export const VISUALS = {
  weapon: WEAPON_TYPES.flatMap((t) => ['a', 'b', 'c'].map((v) => `wpn_${t}_${v}`)),
  offhand: ['shield_a', 'shield_b', 'shield_c', 'shield_d'],
  helm: ['helm_a', 'helm_b', 'helm_c', 'helm_d', 'helm_e', 'helm_f'],
  chest: ['chest_a', 'chest_b', 'chest_c', 'chest_d', 'chest_e'],
  shoulders: ['shoulder_a', 'shoulder_b', 'shoulder_c', 'shoulder_d', 'shoulder_e'],
};

export function installDevExtras() {
  if (!G.dev) return;
  const eq = G.dev.addSection('Equipment');
  const selects = {};
  for (const [slot, ids] of Object.entries(VISUALS)) {
    selects[slot] = G.dev.addSelect(eq, slot, [{ value: '', label: '— none —' }, ...ids], (v) => G.debug.equip(slot, v || null));
  }
  G.dev.addButton(eq, 'Starter gear', async () => {
    const m = G.player.model;
    if (!m) return;
    for (const s of Object.keys(VISUALS)) await m.setEquipment(s, null);
    await m.equipStarter();
  });
  G.dev.addButton(eq, 'Random set', () => {
    for (const [slot, ids] of Object.entries(VISUALS)) G.debug.equip(slot, ids[Math.floor(Math.random() * ids.length)]);
  });
  G.dev.addInfo(eq, () => {
    const m = G.player.model;
    if (!m) return '';
    // keep the selects in sync with what the hero actually wears (starter gear, item events, debug.equip)
    for (const [slot, sel] of Object.entries(selects)) if (document.activeElement !== sel) sel.value = m.equipment[slot] || '';
    return Object.keys(VISUALS).map((s) => `${s}: ${m.equipment[s] || '-'}`).join('   ') + `\nmodel ${m.source}${m.headgear ? `   headgear ${m.headgear.visible ? 'shown' : 'hidden'}` : ''}`;
  });

  if (G.audio.isStub) return;
  const au = G.dev.addSection('Audio');
  G.dev.addInfo(au, () => {
    const s = G.audio.stats();
    return `context ${s.state}   voices ${s.voices}/${s.voiceCap}   loops ${s.loopsActive}+${s.loopsVirtual}v\n`
      + `music ${s.music.area || '-'}  intensity ${s.music.intensity}${s.music.boss ? '  boss ' + s.music.boss : ''}   ambience ${s.ambience.area || '-'}\n`
      + `ready ${s.idsReady} ids   ${s.memoryMB} MB   plays ${s.plays}   peak ${G.audio.meter().peak.toFixed(2)}`;
  });
  G.dev.addSlider(au, 'Music intensity', { min: 0, max: 1, step: 0.05, value: 0 }, (v) => G.audio.music.setIntensity(v));
  G.dev.addButton(au, 'Boss phase 1', () => G.audio.music.boss(1));
  G.dev.addButton(au, 'Boss off', () => G.audio.music.boss(null));
  G.dev.addButton(au, 'Storm on', () => G.audio.ambience.event('storm_on'));
  G.dev.addButton(au, 'Storm off', () => G.audio.ambience.event('storm_off'));
  G.dev.addButton(au, 'Thunder', () => G.audio.ambience.event('thunder'));
  G.dev.addButton(au, 'Legendary drop', () => G.audio.play('loot_drop_legendary'));
  G.dev.addButton(au, 'Hit + crit', () => { const p = G.player.pos; G.audio.play('hit_flesh', { x: p.x + 2, z: p.z }); G.audio.play('hit_crit', { x: p.x + 2, z: p.z }); });
}
