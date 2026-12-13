// Emberwild audio — event hooks: maps the canonical game events (ARCHITECTURE §4) to sounds, follows the
// listener (player + camera), keeps the low-health heartbeat, loot beam hums and automatic music intensity.
// Integration (one line, after G.events / G.player exist):  attachAudioHooks(G, G.audio);
// Every group can be disabled when a system already plays its own sounds, e.g. {hits: false}.
// Duplicate triggers of the same id in the same frame are harmless: the per-id min interval drops them.

const ARMORED = /knight|shieldbearer|warden|golem/i;
const BONY = /archer|skeleton/i;
const EXPLOSIVE = new Set(['carrionBlast', 'emberComet', 'skyfall', 'anvilDrop', 'heavensBreak', 'bulwarkRush', 'earthsplitter', 'killExplode']);
const SHRINES = { speed: 'speed', haste: 'speed', damage: 'damage', fury: 'damage', gold: 'gold', fortune: 'gold', goldFind: 'gold',
  invulnerable: 'invuln', invuln: 'invuln', warding: 'invuln', cursed: 'cursed', weeping: 'cursed', cleansed: 'cleansed' };
const STREAK_TIERS = [[100, 'killstreak_4'], [50, 'killstreak_3'], [25, 'killstreak_2'], [10, 'killstreak_1']];

/** Position {x, z} from an actor / ground item / prop / plain object (or {} if none). */
function posOf(a) {
  if (!a) return {};
  const p = a.pos || a.position || (a.mesh && a.mesh.position) || (a.object && a.object.position) || a;
  return p && Number.isFinite(p.x) ? { x: p.x, z: Number.isFinite(p.z) ? p.z : 0 } : {};
}
const typeOf = (a) => (a && (a.type || a.typeId || a.def?.id || a.id)) || '';
const isFrozen = (a) => !!(a && (a.frozen || a.status?.frozen || (typeof a.status?.has === 'function' && a.status.has('freeze'))));

/** Death style sound for a killed monster (ARCHITECTURE §6 death styles). */
export function deathSoundFor(m, p = {}) {
  const t = String(typeOf(m));
  const style = p.style;   // the death style the monster manager actually plays (when known) wins over guesses
  if (style === 'shatter' || (!style && (p.frozen || isFrozen(m)))) return 'death_shatter';
  if (/bloater/i.test(t)) return 'mon_bloater_explode';
  if (style === 'ash' || (!style && p.element === 'fire' && !/imp/i.test(t))) return /molten|charred/i.test(t) ? 'death_molten' : 'death_burn_ash';
  if (style === 'embers') return 'death_embers';
  const max = m && (m.maxHp || m.hpMax) || 0;
  const big = style ? style === 'explode' : ((p.overkill && max && p.overkill > max * 0.6) || EXPLOSIVE.has(p.skillId));
  if (BONY.test(t)) return 'death_bone_scatter';
  if (big) return ARMORED.test(t) ? 'death_explode' : (Math.random() < 0.5 ? 'death_gib' : 'death_explode');
  if (/imp/i.test(t)) return 'death_embers';
  if (/molten|charred/i.test(t)) return 'death_molten';
  if (/drowned/i.test(t)) return 'death_splash';
  if (/shieldbearer|warden/i.test(t)) return 'death_shield_drop';
  if (/knight/i.test(t)) return 'death_armor_clatter';
  if (/burrower|worm/i.test(t)) return 'death_segments';
  if (/golem/i.test(t)) return 'mon_golem_death';
  return 'death_collapse';
}

/** Impact sound for a damage event on a non-player target. */
export function hitSoundFor(target, p = {}) {
  if (isFrozen(target)) return 'hit_frozen';
  const el = p.element || 'physical';
  if (el === 'fire') return 'hit_fire';
  if (el === 'frost') return 'hit_frost';
  if (el === 'lightning') return 'hit_lightning';
  if (el === 'shadow') return 'hit_shadow';
  const t = String(typeOf(target));
  if (ARMORED.test(t)) return 'hit_armor';
  if (BONY.test(t)) return 'hit_bone';
  return 'hit_flesh';
}

/**
 * Subscribe audio to G.events and install audio.onUpdate (listener follow, heartbeat, auto intensity).
 * Returns detach().
 */
export function attachAudioHooks(G, audio = G.audio, opts = {}) {
  const o = Object.assign({ hits: true, deaths: true, skills: true, loot: true, ui: true, world: true, music: true, player: true,
    listener: true, autoIntensity: true, settings: true, monsterHurt: 0.3 }, opts);
  const ev = G.events, offs = [];
  const on = (name, fn) => offs.push(ev.on(name, (p) => { try { fn(p || {}); } catch (e) { audio.warnOnce?.('hook ' + name + ': ' + e.message); } }));
  const beams = new Map();   // item uid / ground → loop handle
  let heat = 0, lastTier = 0, lastRift = 0, heartbeat = null, acc = 0;

  // ---------------------------------------------------------------- areas, states, settings
  on('area:enter', (p) => {
    const a = p.area || {};
    if (o.music) {
      const cistern = p.id === 'catacombs' && p.level === 3;
      audio.music.setArea(a.music || p.id, { place: cistern ? 'cistern' : p.id, biome: p.id === 'province' ? G.playerZone?.biome : null });
      audio.ambience.setArea(a.ambience || (cistern ? 'cistern' : p.id));
    }
    if (a.footstep) audio.setSurface?.(a.footstep);
  });
  on('state:changed', (p) => {
    if (o.music && (p.to === 'menu' || p.to === 'create')) { audio.music.setArea('title'); audio.ambience.setArea('title'); }
    audio.setPaused?.(p.to === 'paused');
    if (p.to === 'dead') audio.music.setIntensity(0);
  });
  if (o.settings) on('settings:changed', (p) => {
    const k = String(p.key || '');
    if (k === 'volume' && p.value && typeof p.value === 'object') audio.applySettings({ volume: p.value });
    else if (k.startsWith('volume.')) audio.setVolume(k.slice(7), p.value);
  });
  if (G.settings) audio.applySettings(G.settings);
  // adopt the current state immediately (hooks may be attached after the menu is already up)
  if (o.music && (G.state === 'menu' || G.state === 'create')) { audio.music.setArea('title'); audio.ambience.setArea('title'); }

  // ---------------------------------------------------------------- combat
  if (o.hits) on('actor:damaged', (p) => {
    const t = p.target;
    if (!t || t === G.player || t.kind === 'player' || p.isDot || p.dot || !(p.amount > 0)) return;
    const pos = posOf(t);
    if (t.faction === 'hero') { if (t.kind === 'minion' || t.kind === 'companion') audio.play('hit_flesh', { ...pos, vol: 0.6 }); return; }
    audio.play(hitSoundFor(t, p), pos);
    if (p.crit) audio.play('hit_crit', pos);
    if (!p.killed && !t.boss && Math.random() < o.monsterHurt) audio.monster(typeOf(t), 'hurt', pos.x, pos.z);   // G.bosses actors groan on their own cadence
    if (!p.warmup) heat = Math.min(0.5, heat + 0.02);   // warmup: muted throw-away kills (combat/warmup.js)
  });
  if (o.deaths) on('monster:killed', (p) => {
    const m = p.monster, pos = p.pos && Number.isFinite(p.pos.x) ? { x: p.pos.x, z: p.pos.z } : posOf(m);
    audio.play(deathSoundFor(m, p), pos);
    if (Math.random() < 0.7) audio.monster(typeOf(m), 'death', pos.x, pos.z);
    if (!p.warmup) heat = Math.min(0.5, heat + 0.03);
  });
  if (o.player) {
    let hurtT = -9;
    on('player:damaged', (p) => {
      const pl = G.player, max = pl && (pl.maxHp || pl.stats?.maxHp) || 0;
      const heavy = max && p.amount > max * 0.15;
      heat = Math.min(0.6, heat + 0.06);
      // a grunt for every 1-damage swipe is noise: chip hits (< 2 % life) stay silent, others at most every 0.4 s
      const now = performance.now() / 1000;
      if (!heavy && ((max && p.amount < max * 0.02) || now - hurtT < 0.4)) return;
      hurtT = now;
      audio.play(heavy ? 'player_hurt_heavy' : 'player_hurt', posOf(pl));
    });
    on('player:death', () => { audio.play('player_death', posOf(G.player)); if (o.music) audio.music.stinger('death'); if (heartbeat) { heartbeat.stop(1); heartbeat = null; } });
    on('player:respawn', () => audio.play('player_respawn'));
    on('player:levelup', () => audio.play('player_levelup'));
  }
  if (o.skills) on('skill:cast', (p) => {
    const c = p.caster;
    if (c && c.faction === 'enemy') return;
    const id = 'skill_' + p.skillId;
    const pos = posOf(c);
    if (audio.catalog[id]) audio.play(id, pos);
    else if (audio.catalog[id + '_start']) audio.play(id + '_start', pos);
  });
  on('killstreak', (p) => {
    const n = p.count | 0;
    let tier = 0;
    STREAK_TIERS.forEach(([min], i) => { if (!tier && n >= min) tier = 4 - i; });
    if (tier > lastTier) audio.play(STREAK_TIERS[4 - tier][1]);
    lastTier = n < 10 ? 0 : Math.max(lastTier, tier);
  });

  // ---------------------------------------------------------------- loot
  if (o.loot) {
    on('item:dropped', (p) => {
      const g = p.ground || {}, it = g.item || g, pos = posOf(g);
      const kind = String(g.kind || it.kind || it.type || it.base || '');
      if (g.gold || kind === 'gold') { audio.play('loot_gold_drop', pos); return; }
      if (/potion/i.test(kind)) { audio.play('loot_potion_drop', pos); return; }
      const r = it.rarity || 'common';
      audio.play('loot_drop_' + (['common', 'magic', 'rare', 'legendary', 'unique'].includes(r) ? r : 'common'), pos);
      audio.play('loot_land', { ...pos, delay: 0.5 });
      if (r === 'rare' || r === 'legendary' || r === 'unique') {
        const key = it.uid || g;
        const h = audio.loop(r === 'rare' ? 'loot_beam_hum_loop' : 'loot_beam_hum_legendary_loop', { ...pos, vol: 0.9, fadeIn: 1.2 });
        beams.set(key, h);
      }
    });
    on('item:pickup', (p) => {
      const it = p.item || {};
      audio.play(/potion/i.test(String(it.type || it.base || it.kind || '')) ? 'loot_potion_pickup' : 'loot_item_pickup');
      const h = beams.get(it.uid) || beams.get(p.ground);
      if (h) { h.stop(0.4); beams.delete(it.uid); beams.delete(p.ground); }
    });
    on('gold:pickup', () => audio.play('loot_gold_pickup'));
  }
  if (o.ui) {
    on('item:equipped', () => audio.play('ui_equip'));
    on('item:unequipped', () => audio.play('ui_unequip'));
    on('quest:completed', () => audio.play('ui_quest_complete'));
    on('ui:open', (p) => {
      if (p.id === 'death' || p.id === 'create') return;
      audio.play(p.id === 'dialogue' ? 'ui_dialogue' : p.id === 'stash' ? 'ui_stash' : 'ui_open');
    });
    on('ui:close', (p) => { if (p.id !== 'death' && p.id !== 'create' && p.id !== 'dialogue') audio.play('ui_close'); });
  }

  // ---------------------------------------------------------------- world
  if (o.world) {
    on('chest:opened', (p) => {
      const k = String(p.kind || 'normal');
      audio.play(k === 'ornate' ? 'world_chest_ornate' : k === 'cursed' ? 'world_chest_cursed' : 'world_chest_open', posOf(p.chest));
    });
    on('prop:broken', (p) => {
      const pr = p.prop || {}, k = String(pr.kind || pr.type || pr.piece || pr.id || '');
      const id = /urn|pot|jar|vase|amphora/i.test(k) ? 'world_break_pottery' : /bone|skull/i.test(k) ? 'world_break_bone'
        : /wall|stone|grave|rubble|statue|pillar/i.test(k) ? 'world_break_stone' : 'world_break_wood';
      audio.play(id, posOf(pr));
    });
    on('shrine:activated', (p) => { const k = SHRINES[p.kind] || 'speed'; audio.play('world_shrine_' + k, posOf(p.shrine)); });
    on('waypoint:discovered', () => audio.play('world_waypoint_activate', posOf(G.player)));
  }
  if (o.music) {
    on('boss:intro', (p) => { audio.music.stinger('boss_intro'); audio.music.boss(1, p.id); });
    on('boss:phase', (p) => { audio.music.boss(p.phase || 2); audio.play('boss_phase'); });
    on('boss:killed', (p) => {
      audio.music.boss(null); audio.music.stinger('boss_defeated');
      const b = p.boss; if (b) audio.monster(typeOf(b), 'death', posOf(b).x, posOf(b).z);
    });
    on('rift:start', () => { audio.play('rift_open'); lastRift = 0; });
    on('rift:progress', (p) => { const m = Math.floor((p.pct || 0) * 4 + 1e-6); if (m > lastRift && m < 4) audio.play('rift_milestone'); lastRift = Math.max(lastRift, m); });
    on('rift:guardian', () => audio.play('rift_guardian'));
    on('rift:complete', () => audio.play('rift_complete'));
    on('rift:failed', () => audio.play('rift_failed'));
  }

  // ---------------------------------------------------------------- per-frame
  const near = [];
  audio.onUpdate = (dt) => {
    const pl = G.player;
    if (o.listener && pl && pl.pos) {
      audio.setListener(pl.pos.x, pl.pos.z);
      const e = G.camera && G.camera.matrixWorld && G.camera.matrixWorld.elements;
      if (e) audio.setListenerRight(e[0], e[2]);
    }
    if (o.player && pl && pl.maxHp > 0) {
      const low = pl.alive !== false && pl.hp > 0 && pl.hp / pl.maxHp < 0.25;
      if (low && !heartbeat) heartbeat = audio.loop('player_low_health_loop', { vol: 0.9, fadeIn: 0.8 });
      else if (!low && heartbeat) { heartbeat.stop(1.2); heartbeat = null; }
    }
    acc += dt || 0;
    if (o.autoIntensity && acc >= 0.25) {
      heat *= Math.pow(0.7, acc);
      let n = 0;
      if (pl && pl.pos) {
        if (G.spatial && typeof G.spatial.queryCircle === 'function') {
          near.length = 0;
          const r = G.spatial.queryCircle(pl.pos.x, pl.pos.z, 16, 'enemy', near);
          n = (r || near).length;
        } else if (G.monsters && Array.isArray(G.monsters.list)) {
          for (const m of G.monsters.list) if (m.alive && m.faction === 'enemy' && Math.hypot(m.pos.x - pl.pos.x, m.pos.z - pl.pos.z) < 16) n++;
        }
      }
      audio.music.autoIntensity(Math.min(1, n / 22 + heat));
      if (G.dayNight) audio.music.setNight(/night|nacht/i.test(String(G.dayNight.currentPhase)));
      acc = 0;
    }
    for (const [k, h] of beams) if (!h.playing) beams.delete(k);
  };

  return function detach() {
    for (const off of offs) off();
    audio.onUpdate = null;
    for (const h of beams.values()) h.stop(0.3);
    if (heartbeat) heartbeat.stop(0.5);
  };
}
