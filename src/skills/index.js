// Wires the skill pass into the game (one call from main.js at the SYSTEMS marker, after installCombat):
// G.skills (SkillSystem), the Ironclad skill set + its combat hooks, the skills panel (K), debug hooks and F2 "Skills".
import { G } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';
import { SkillSystem, SKILL_DEFS } from './skillSystem.js';
import { installIronclad } from './ironclad.js';
import { installHexweaver } from './hexweaver.js';   // Hexweaver set (pass 3+4, src/skills/hexweaver.js + hexFx.js)
import { installGravecaller } from './gravecaller.js';   // Gravecaller set + G.minions (pass 3+4, gravecaller.js, graveFx.js, minions.js)
import { SkillPanel } from './skillPanel.js';

/** Behaviour-changing Ironclad mods (talents + legendaries, DESIGN §4/§8). */
export const IRONCLAD_MODS = ['sunderShockwave', 'rushDrag', 'cyclonePull', 'cycloneFireTrail', 'skyfallAftershock', 'roarTaunt', 'quakeTrident', 'hookCone', 'anvilTriple', 'wrathEternal'];

export function installSkills(loop = G.loop) {
  const skills = new SkillSystem();
  skills.init();
  installIronclad();
  installHexweaver();
  installGravecaller(loop);
  const panel = new SkillPanel(); panel.init();
  loop.add('skills', ORDER.skills, (dt) => skills.update(dt));
  installDebug(skills);
  installDev(skills);
  return skills;
}

function installDebug(S) {
  Object.assign(G.debug, {
    /** Cast a skill by id at a world point (or the cursor): debug.cast('skyfall', x, z, {force, free}). */
    cast(id, x, z, opts = {}) {
      const p = G.player;
      const pt = Number.isFinite(x) ? { x, z } : (G.input.groundValid ? { x: G.input.ground.x, z: G.input.ground.z } : { x: p.pos.x + Math.sin(p.rot) * 3, z: p.pos.z + Math.cos(p.rot) * 3 });
      const t = opts.target || null;
      return !!S.castSkill(id, pt, t, { force: opts.force !== false, free: !!opts.free, ignoreLevel: !!opts.ignoreLevel, action: opts.action || null });
    },
    /** Fill the class resource (Rage) — test helper. */
    fillResource(f = 1) { const p = G.player; p.resource = p.resourceMax * f; return p.resource; },
    resetCooldowns() { S.cds.clear(); return true; },
    skills() {
      return {
        bar: S.bar.slice(), known: [...(S.known || [])], casts: S.counters.casts, byId: { ...S.counters.byId }, impacts: S.counters.impacts,
        cancelled: S.counters.cancelled, queued: S.counters.queued, busy: S.busy, channel: S.chan ? S.chan.def.id : null,
        attack: S.attack ? { target: S.attack.target ? S.attack.target.id : null } : null,
        cds: Object.fromEntries([...S.cds].filter(([, v]) => v > 0).map(([k, v]) => [k, +v.toFixed(2)])),
        rage: Math.round(G.player.resource), mods: [...(G.player.mods || [])].filter((m) => IRONCLAD_MODS.includes(m)),
      };
    },
    assignSkill(slot, id) { return S.assign(slot, id); },
  });
}

function installDev(S) {
  G.events.on('game:ready', () => {
    const dev = G.dev;
    if (!dev || !dev.addSection) return;
    const sec = dev.addSection('Skills');
    dev.addInfo(sec, () => {
      const p = G.player;
      if (!p || !G.character) return '—';
      const cds = [...S.cds].filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ') || '—';
      return `bar ${S.bar.map((b) => b || '·').join(' | ')}\n${p.resourceKind} ${Math.round(p.resource)}/${p.resourceMax} · casts ${S.counters.casts} · channel ${S.chan ? S.chan.def.id : '—'}\n`
        + `cooldowns ${cds}\nmods ${[...(p.mods || [])].filter((m) => IRONCLAD_MODS.includes(m)).join(', ') || '—'}`;
    });
    dev.addButton(sec, 'Unlock all (level 20)', () => { G.debug.setLevel(Math.max(20, G.player.level)); });
    dev.addButton(sec, 'Fill Rage', () => G.debug.fillResource(1));
    dev.addButton(sec, 'Reset cooldowns', () => G.debug.resetCooldowns());
    dev.addButton(sec, 'Skills panel (K)', () => G.ui.toggle('skills'));
    dev.addSelect(sec, 'Cast at cursor', [{ value: '', label: '— skill —' }, ...[...SKILL_DEFS.values()].filter((d) => d.cls === (G.player?.cls || 'ironclad')).map((d) => ({ value: d.id, label: d.name }))], (v) => {
      if (v) G.debug.cast(v, undefined, undefined, { free: true, ignoreLevel: true });
    });
    dev.addSelect(sec, 'Toggle skill mod', [{ value: '', label: '— mod —' }, ...IRONCLAD_MODS.map((m) => ({ value: m, label: m }))], (v) => {
      if (!v) return;
      if (G.player.mods.has(v)) G.stats.removeMod(v); else G.stats.addMod(v);
      G.ui.toast(`${v}: ${G.player.mods.has(v) ? 'on' : 'off'}`);
    });
  });
}
