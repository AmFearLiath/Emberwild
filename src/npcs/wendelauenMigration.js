// Hallstein → Wendelauen Resident Migration System (G.wendelauenMigration).
// Relieves Hallstein crowding by automatically relocating specialized rural/frontier
// residents into matching player-built buildings & homes in the Wendelauen ('greyfields'),
// where they live, work, and retain their full Living Minds memories & relationships.
import { G } from '../core/G.js';
import { localToWorld, faceAngle } from './poiRegistry.js';

/**
 * Residents eligible to relocate from Hallstein to player-built Wendelauen buildings.
 * Core citadel residents (aldric/Hedda, bram, oda, mirela, balin, elise, hesk, lys, darin, voran, torin)
 * remain anchored in Hallstein so essential story & town services are always available.
 */
export const MIGRATABLE_RESIDENTS = [
  { id: 'gerwin',  role: 'Kornbauer',        keywords: ['farm', 'barn', 'mill', 'granary', 'silo', 'hof', 'mühle', 'scheune', 'korn'] },
  { id: 'martha',  role: 'Viehhirtin',       keywords: ['farm', 'barn', 'paddock', 'coop', 'stall', 'hof', 'scheune', 'vieh'] },
  { id: 'veda',    role: 'Pflanzerin',       keywords: ['garden', 'orchard', 'plantation', 'herb', 'bakery', 'garten', 'plantage', 'bäckerei'] },
  { id: 'kael',    role: 'Zimmermann',       keywords: ['lumber', 'sawmill', 'wood', 'carpenter', 'säge', 'holz', 'zimmermann', 'cabin'] },
  { id: 'garrick', role: 'Stallmeister',     keywords: ['stable', 'paddock', 'ranch', 'gestüt', 'stall', 'koppel'] },
  { id: 'senna',   role: 'Hain-Hüterin',     keywords: ['greenhouse', 'druid', 'herb', 'apothecary', 'shrine', 'gewächshaus', 'kräuter'] },
  { id: 'boran',   role: 'Steinbrecher',     keywords: ['quarry', 'mine', 'mason', 'smithy', 'forge', 'stein', 'schmiede', 'werkstatt'] },
  { id: 'theron',  role: 'Bestienmeister',   keywords: ['stable', 'kennel', 'hunter', 'lodge', 'bestie', 'jäger', 'gestüt'] },
  { id: 'lyra',    role: 'Erz-Alchemistin',  keywords: ['alchemy', 'apothecary', 'greenhouse', 'tower', 'alchemie', 'turm', 'labor'] },
  { id: 'wren',    role: 'Grenzspäherin',    keywords: ['watch', 'tower', 'guard', 'outpost', 'wacht', 'turm', 'posten', 'palisade'] },
  { id: 'tobin',   role: 'Dorfhelfer',       keywords: ['house', 'cottage', 'home', 'cabin', 'tavern', 'inn', 'haus', 'hütte', 'wohnhaus'] },
];

const HOUSING_KEYWORDS = ['house', 'cottage', 'home', 'cabin', 'villa', 'farmhouse', 'residence', 'tavern', 'inn', 'haus', 'hütte', 'wohnhaus', 'gutshof'];

function getSavedGreyfieldsBuildings() {
  const sm = G.settlement?.getState?.();
  const list = sm?.customBuildings || G.character?.settlement?.customBuildings || [];
  if (!Array.isArray(list)) return [];
  return list.filter((b) => (b.areaId === 'greyfields' || !b.areaId) && Number.isFinite(b.x) && Number.isFinite(b.z));
}

function buildingSearchText(b) {
  return `${b.blueprintId || ''} ${b.id || ''} ${b.name || ''} ${b.category || ''}`.toLowerCase();
}

export class WendelauenMigration {
  constructor() {
    G.wendelauenMigration = this;
  }

  /**
   * Compute which eligible Hallstein residents currently live/work in Wendelauen based on
   * built structures in `'greyfields'`. Returns a Map<npcId, { building, x, z, rot, wander }>.
   */
  resolvePlacements() {
    const result = new Map();
    const buildings = getSavedGreyfieldsBuildings();
    if (!buildings.length) return result;

    const usedCounts = new Map();
    const pickBuilding = (keywords, allowHousingFallback) => {
      let best = null;
      let bestLoad = Infinity;
      for (const b of buildings) {
        const txt = buildingSearchText(b);
        const matchesRole = keywords.some((kw) => txt.includes(kw));
        const matchesHome = allowHousingFallback && HOUSING_KEYWORDS.some((kw) => txt.includes(kw));
        if (!matchesRole && !matchesHome) continue;
        const load = usedCounts.get(b.uid || b.id) || 0;
        const score = load + (matchesRole ? 0 : 2.5);
        if (score < bestLoad && load < 2) {
          bestLoad = score;
          best = b;
        }
      }
      if (best) {
        const k = best.uid || best.id;
        usedCounts.set(k, (usedCounts.get(k) || 0) + 1);
      }
      return best;
    };

    for (const res of MIGRATABLE_RESIDENTS) {
      const b = pickBuilding(res.keywords, true);
      if (!b) continue;
      const brot = Number(b.rot) || 0;
      const idxAtB = (usedCounts.get(b.uid || b.id) || 1) - 1;
      const lx = idxAtB === 0 ? -1.4 : 1.6;
      const lz = 4.2;
      const w = localToWorld(b.x, b.z, brot, lx, lz, 0);
      const rot = faceAngle(w.x, w.z, b.x, b.z);
      const p1 = localToWorld(b.x, b.z, brot, lx + 2.5, lz + 1.5, 0);
      const p2 = localToWorld(b.x, b.z, brot, lx - 2.2, lz + 2.0, 0);
      result.set(res.id, {
        npcId: res.id,
        role: res.role,
        building: b,
        x: +w.x.toFixed(2),
        z: +w.z.toFixed(2),
        rot: +rot.toFixed(3),
        wander: [
          [+w.x.toFixed(2), +w.z.toFixed(2)],
          [+p1.x.toFixed(2), +p1.z.toFixed(2)],
          [+p2.x.toFixed(2), +p2.z.toFixed(2)],
        ],
      });
    }
    return result;
  }

  /** True if this resident has relocated to a player-built Wendelauen home/workplace. */
  isMigratedToWendelauen(npcId) {
    return this.resolvePlacements().has(npcId);
  }

  /** Spawn all migrated residents when entering `'greyfields'` (Wendelauen). */
  async spawnMigratedInWendelauen(parentGroup) {
    if (!G.npcs) return 0;
    const placements = this.resolvePlacements();
    if (!placements.size) return 0;
    let count = 0;
    for (const [npcId, spot] of placements.entries()) {
      if (G.npcs.get(npcId)) continue;
      const navSpot = G.nav?.nearestWalkable ? (G.nav.nearestWalkable(spot.x, spot.z, 0.4, 3.5) || spot) : spot;
      try {
        await G.npcs.spawn(npcId, navSpot.x, navSpot.z, spot.rot, {
          mode: 'wander',
          wander: spot.wander,
          noAI: true, // Uses clean rural homestead wander + Living Minds memory/dialogue/hover
          parent: parentGroup,
        });
        const spawned = G.npcs.get(npcId);
        if (spawned) {
          spawned.wendelauenHome = spot.building?.name || spot.building?.blueprintId || 'Wendelauen-Gehöft';
          count++;
        }
      } catch (e) {
        console.warn('[migration] spawn in Wendelauen failed:', npcId, e);
      }
    }
    return count;
  }

  /** Called right after the player finishes placing a building in `'greyfields'`. */
  async onBuildingPlacedInWendelauen(building, parentGroup) {
    if (G.world?.id !== 'greyfields' || !G.npcs) return;
    const placements = this.resolvePlacements();
    for (const [npcId, spot] of placements.entries()) {
      if (G.npcs.get(npcId)) continue;
      if (spot.building && (spot.building.uid === building?.uid || (Math.hypot(spot.building.x - (building?.x ?? 0), spot.building.z - (building?.z ?? 0)) < 1))) {
        const navSpot = G.nav?.nearestWalkable ? (G.nav.nearestWalkable(spot.x, spot.z, 0.4, 3.5) || spot) : spot;
        try {
          const npc = await G.npcs.spawn(npcId, navSpot.x, navSpot.z, spot.rot, {
            mode: 'wander',
            wander: spot.wander,
            noAI: true,
            parent: parentGroup || G.world?.current?.built?.group,
          });
          if (npc) {
            npc.wendelauenHome = building?.name || 'Wendelauen-Gehöft';
            G.npcMemory?.remember?.(npcId, {
              type: 'building_upgraded',
              subject: building?.blueprintId || 'wendelauen_home',
              sentiment: 0.9,
              weight: 6,
              text: 'Hat mir ein eigenes Zuhause in den Wendelauen errichtet!',
              tags: ['settlement', 'player', 'gossip'],
            });
            G.npcSocial?.adjustPlayerBond?.(npcId, { affinity: 12, trust: 8, respect: 8 });
            G.ui?.notify?.({
              kind: 'town',
              kicker: 'Neuer Siedler in den Wendelauen',
              title: `${npc.name} ist eingezogen`,
              text: `${npc.name} (${spot.role}) lebt und arbeitet nun an deinem neuen Bauwerk.`,
              dur: 4.5,
            });
          }
        } catch (e) { /* ignore */ }
      }
    }
  }
}

export const wendelauenMigration = new WendelauenMigration();
