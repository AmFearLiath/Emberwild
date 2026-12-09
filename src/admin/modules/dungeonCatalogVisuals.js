/**
 * ============================================================================
 * EMBERWILD 3D DUNGEON DESIGNER — VISUAL ASSET CATALOGUE, BLUEPRINT STAMPS
 * & DETAILED 3D MESH FACTORY
 * ============================================================================
 * Provides:
 * 1. Crisp Isometric 3D Blueprint & Item SVG Illustrations for the Catalogue
 *    Drawer and Dual Actionbars (matching the Building Designer's showcase).
 * 2. Expandable Room & Corridor Blueprint Stamps (Rooms, Halls, Corridors,
 *    Crossroads, Secret Chambers, Boss Arenas) that decompose into editable
 *    3D walls, floors, pillars, torches, and doors.
 * 3. Detailed 3D Three.js Mesh Builders for every Dungeon piece (Walls,
 *    Candle Niches, Skull Walls, Locked Key-Gates, Cracked Breakable Walls,
 *    Chests, Secret Stashes, Pressure Triggers, Levers, Traps, Spawners, Portals).
 * ============================================================================
 */

import * as THREE from 'three';

// ============================================================================
// 1. ROOM & CORRIDOR BLUEPRINT STAMPS (Freely placeable & expandable in 3D)
// ============================================================================
export const DUNGEON_ROOM_BLUEPRINTS = [
  {
    id: 'stamp_room_crypt_6x6',
    category: 'blueprints',
    isStamp: true,
    name: 'Krypta-Kammer (6×6m Bauplan)',
    footprint: '6×6m',
    w: 3,
    h: 3,
    color: '#38bdf8',
    desc: 'Kompletter 6×6m Gewölberaum mit Steinplatten, Außenmauern, Kerzennischen und offenem Durchgang.',
  },
  {
    id: 'stamp_room_hall_10x10',
    category: 'blueprints',
    isStamp: true,
    name: 'Große Säulenhalle (10×10m Bauplan)',
    footprint: '10×10m',
    w: 5,
    h: 5,
    color: '#f5cd70',
    desc: 'Monumentale 10×10m Halle mit 4 tragenden Säulen, Feuerschalen und 2 Eingängen.',
  },
  {
    id: 'stamp_corridor_straight_2x8',
    category: 'blueprints',
    isStamp: true,
    name: 'Langer Gewölbegang (4×8m Bauplan)',
    footprint: '4×8m',
    w: 2,
    h: 4,
    color: '#94a3b8',
    desc: 'Begehbarer Verbindungsgang mit Seitenwänden und Fackelnischen zum Verbinden von Räumen.',
  },
  {
    id: 'stamp_corridor_cross_6x6',
    category: 'blueprints',
    isStamp: true,
    name: 'Wegekreuzung (6×6m Bauplan)',
    footprint: '6×6m',
    w: 3,
    h: 3,
    color: '#a78bfa',
    desc: 'Vier-Wege-Kreuzung mit Eckpfeilern und zentraler Runenplatte zum Verzweigen des Dungeons.',
  },
  {
    id: 'stamp_secret_chamber_4x4',
    category: 'blueprints',
    isStamp: true,
    name: 'Verborgene Schatzkammer (4×4m Bauplan)',
    footprint: '4×4m',
    w: 2,
    h: 2,
    color: '#2dd4bf',
    desc: 'Geheimraum mit einreißbarer brüchiger Mauer am Eingang und einem Geheimversteck im Inneren.',
  },
  {
    id: 'stamp_boss_arena_12x12',
    category: 'blueprints',
    isStamp: true,
    name: 'Boss-Arena & Zisterne (12×12m Bauplan)',
    footprint: '12×12m',
    w: 6,
    h: 6,
    color: '#ef4444',
    desc: 'Riesige Boss-Kammer mit Lava-/Wasser-Graben, Ritualplattform, Endboss-Spawner und bedingtem Ausgangs-Portal.',
  },
];

// ============================================================================
// 2. COMPLETE VISUAL SVG BLUEPRINT & ASSET ILLUSTRATIONS
//    (Renders crisp isometric 3D vector art in the Catalogue & Actionbar)
// ============================================================================
export function getDungeonAssetSvgIllustration(item) {
  if (!item) return '';
  const id = item.id || '';
  const cat = item.category || '';

  // Shared dark-fantasy palette
  const cStone = '#6e7681';
  const cStoneLight = '#949da8';
  const cStoneDark = '#3a3f47';
  const cGold = '#f5cd70';
  const cGoldDark = '#9e7624';
  const cWood = '#8b5a2b';
  const cWoodDark = '#4e3014';
  const cFlame = '#ff7b1c';
  const cCyan = '#38bdf8';
  const cRed = '#ef4444';
  const cPurple = '#c084fc';
  const cGreen = '#4ade80';

  // --- ROOM & CORRIDOR BLUEPRINTS (Architectural Isometric Blueprints) ---
  if (cat === 'blueprints' || id.startsWith('stamp_')) {
    if (id.includes('corridor_straight')) {
      return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
        <rect x="6" y="6" width="52" height="52" rx="4" fill="rgba(18,32,52,0.75)" stroke="${cCyan}" stroke-width="1.5" stroke-dasharray="3 2"/>
        <polygon points="22 10 42 10 42 54 22 54" fill="#2b3648" stroke="${cStoneLight}" stroke-width="1.5"/>
        <rect x="18" y="10" width="4" height="44" fill="${cStone}" stroke="${cGold}" stroke-width="1.2"/>
        <rect x="42" y="10" width="4" height="44" fill="${cStone}" stroke="${cGold}" stroke-width="1.2"/>
        <line x1="22" y1="24" x2="42" y2="24" stroke="rgba(56,189,248,0.4)" stroke-width="1"/>
        <line x1="22" y1="38" x2="42" y2="38" stroke="rgba(56,189,248,0.4)" stroke-width="1"/>
        <circle cx="20" cy="32" r="2.5" fill="${cFlame}"/>
        <circle cx="44" cy="32" r="2.5" fill="${cFlame}"/>
      </svg>`;
    }
    if (id.includes('boss_arena')) {
      return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
        <rect x="6" y="6" width="52" height="52" rx="6" fill="rgba(50,14,18,0.8)" stroke="${cRed}" stroke-width="1.8"/>
        <circle cx="32" cy="32" r="21" fill="#1b2430" stroke="${cGold}" stroke-width="1.8"/>
        <circle cx="32" cy="32" r="14" fill="rgba(239,68,68,0.25)" stroke="${cFlame}" stroke-width="1.4" stroke-dasharray="3 2"/>
        <polygon points="32 20 36 28 44 28 38 34 40 42 32 37 24 42 26 34 20 28 28 28" fill="${cRed}" stroke="${cGold}" stroke-width="1.2"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
      <rect x="6" y="6" width="52" height="52" rx="4" fill="rgba(16,28,46,0.85)" stroke="${cCyan}" stroke-width="1.5"/>
      <rect x="12" y="12" width="40" height="40" fill="#253042" stroke="${cGold}" stroke-width="2"/>
      <line x1="12" y1="25" x2="52" y2="25" stroke="rgba(245,205,112,0.3)" stroke-width="1"/>
      <line x1="12" y1="38" x2="52" y2="38" stroke="rgba(245,205,112,0.3)" stroke-width="1"/>
      <line x1="25" y1="12" x2="25" y2="52" stroke="rgba(245,205,112,0.3)" stroke-width="1"/>
      <line x1="38" y1="12" x2="38" y2="52" stroke="rgba(245,205,112,0.3)" stroke-width="1"/>
      <rect x="27" y="49" width="10" height="5" fill="#0d131c" stroke="${cCyan}" stroke-width="1.2"/>
      <circle cx="18" cy="18" r="2.5" fill="${cGold}"/>
      <circle cx="46" cy="18" r="2.5" fill="${cGold}"/>
      <circle cx="18" cy="46" r="2.5" fill="${cGold}"/>
      <circle cx="46" cy="46" r="2.5" fill="${cGold}"/>
    </svg>`;
  }

  // --- FLOORS ---
  if (cat === 'floors') {
    if (id === 'floor_liquid') {
      return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
        <polygon points="32 14 58 28 32 42 6 28" fill="#175c6e" stroke="${cCyan}" stroke-width="2"/>
        <polygon points="32 42 58 28 58 38 32 52" fill="#0e3a47" stroke="#09252e" stroke-width="1.5"/>
        <polygon points="32 42 6 28 6 38 32 52" fill="#124959" stroke="#09252e" stroke-width="1.5"/>
        <path d="M20 27 Q26 23 32 27 T44 27" stroke="#7dd3fc" stroke-width="2" fill="none"/>
        <path d="M24 33 Q30 29 36 33 T46 33" stroke="${cFlame}" stroke-width="1.6" fill="none"/>
      </svg>`;
    }
    if (id === 'floor_ritual') {
      return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
        <polygon points="32 14 58 28 32 42 6 28" fill="#3b2654" stroke="${cPurple}" stroke-width="2"/>
        <polygon points="32 42 58 28 58 38 32 52" fill="#251636" stroke="#180d24" stroke-width="1.5"/>
        <polygon points="32 42 6 28 6 38 32 52" fill="#2e1c42" stroke="#180d24" stroke-width="1.5"/>
        <ellipse cx="32" cy="28" rx="12" ry="6" stroke="${cGold}" stroke-width="1.6" fill="none"/>
        <circle cx="32" cy="28" r="3" fill="${cCyan}"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
      <polygon points="32 14 58 28 32 42 6 28" fill="${cStone}" stroke="${cStoneLight}" stroke-width="2"/>
      <polygon points="32 42 58 28 58 38 32 52" fill="${cStoneDark}" stroke="#22252a" stroke-width="1.5"/>
      <polygon points="32 42 6 28 6 38 32 52" fill="#4d535c" stroke="#22252a" stroke-width="1.5"/>
      <line x1="19" y1="21" x2="45" y2="35" stroke="${cStoneDark}" stroke-width="1.4"/>
      <line x1="45" y1="21" x2="19" y2="35" stroke="${cStoneDark}" stroke-width="1.4"/>
    </svg>`;
  }

  // --- WALLS & PILLARS ---
  if (cat === 'walls') {
    if (id === 'wall_pillar') {
      return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
        <rect x="20" y="8" width="24" height="6" rx="1" fill="${cStoneLight}" stroke="${cStoneDark}" stroke-width="1.5"/>
        <rect x="23" y="14" width="18" height="36" fill="${cStone}" stroke="${cStoneDark}" stroke-width="1.8"/>
        <line x1="28" y1="14" x2="28" y2="50" stroke="${cStoneDark}" stroke-width="1.2"/>
        <line x1="36" y1="14" x2="36" y2="50" stroke="${cStoneDark}" stroke-width="1.2"/>
        <rect x="18" y="50" width="28" height="7" rx="1" fill="${cStoneLight}" stroke="${cGoldDark}" stroke-width="1.5"/>
      </svg>`;
    }
    if (id === 'wall_candles') {
      return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
        <rect x="8" y="10" width="48" height="44" rx="2" fill="${cStone}" stroke="${cStoneDark}" stroke-width="2"/>
        <path d="M22 44V26a10 10 0 0 1 20 0v18z" fill="#1b1f26" stroke="${cGoldDark}" stroke-width="1.8"/>
        <rect x="27" y="34" width="3" height="9" fill="#f3ead8"/>
        <rect x="34" y="36" width="3" height="7" fill="#f3ead8"/>
        <circle cx="28.5" cy="31" r="3" fill="${cFlame}"/>
        <circle cx="35.5" cy="33" r="2.5" fill="${cGold}"/>
      </svg>`;
    }
    if (id === 'wall_bones') {
      return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
        <rect x="8" y="10" width="48" height="44" rx="2" fill="#4a463f" stroke="#282520" stroke-width="2"/>
        <circle cx="22" cy="24" r="4.5" fill="#d8ceb8" stroke="#3a342b" stroke-width="1.2"/>
        <circle cx="32" cy="24" r="4.5" fill="#d8ceb8" stroke="#3a342b" stroke-width="1.2"/>
        <circle cx="42" cy="24" r="4.5" fill="#d8ceb8" stroke="#3a342b" stroke-width="1.2"/>
        <circle cx="27" cy="36" r="4.5" fill="#d8ceb8" stroke="#3a342b" stroke-width="1.2"/>
        <circle cx="37" cy="36" r="4.5" fill="#d8ceb8" stroke="#3a342b" stroke-width="1.2"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
      <rect x="8" y="10" width="48" height="44" rx="2" fill="${cStone}" stroke="${cStoneDark}" stroke-width="2"/>
      <line x1="8" y1="24" x2="56" y2="24" stroke="${cStoneDark}" stroke-width="1.6"/>
      <line x1="8" y1="38" x2="56" y2="38" stroke="${cStoneDark}" stroke-width="1.6"/>
      <line x1="26" y1="10" x2="26" y2="24" stroke="${cStoneDark}" stroke-width="1.5"/>
      <line x1="42" y1="10" x2="42" y2="24" stroke="${cStoneDark}" stroke-width="1.5"/>
      <line x1="34" y1="24" x2="34" y2="38" stroke="${cStoneDark}" stroke-width="1.5"/>
      <line x1="22" y1="38" x2="22" y2="54" stroke="${cStoneDark}" stroke-width="1.5"/>
    </svg>`;
  }

  // --- DOORS & LOCKED GATES ---
  if (cat === 'doors') {
    const isLocked = id === 'door_locked';
    const isBoss = id === 'door_boss_seal';
    const archCol = isBoss ? cPurple : isLocked ? cGold : cStoneLight;
    return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
      <path d="M12 56V26a20 20 0 0 1 40 0v30z" fill="${cStoneDark}" stroke="${archCol}" stroke-width="2.5"/>
      <path d="M18 56V28a14 14 0 0 1 28 0v28z" fill="${isBoss ? '#2e1645' : cWood}" stroke="${cWoodDark}" stroke-width="2"/>
      <line x1="32" y1="14" x2="32" y2="56" stroke="${cWoodDark}" stroke-width="1.8"/>
      ${isLocked ? `
        <rect x="26" y="32" width="12" height="14" rx="2" fill="${cGold}" stroke="${cWoodDark}" stroke-width="1.5"/>
        <circle cx="32" cy="37" r="2" fill="#1a140b"/>
        <path d="M31 38 L30 43 L34 43 L33 38 Z" fill="#1a140b"/>
      ` : isBoss ? `
        <circle cx="32" cy="36" r="7" fill="none" stroke="${cPurple}" stroke-width="2"/>
        <polygon points="32 30 35 36 32 42 29 36" fill="${cFlame}"/>
      ` : `
        <circle cx="27" cy="38" r="2" fill="${cGold}"/>
        <circle cx="37" cy="38" r="2" fill="${cGold}"/>
      `}
    </svg>`;
  }

  // --- BREAKABLE WALLS & DOORS ---
  if (cat === 'breakables') {
    return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
      <rect x="8" y="10" width="48" height="44" rx="2" fill="${cStone}" stroke="${cFlame}" stroke-width="2"/>
      <!-- Glowing cracks -->
      <polyline points="20 10 28 24 22 36 34 44 30 54" stroke="#18120e" stroke-width="3" fill="none"/>
      <polyline points="20 10 28 24 22 36 34 44 30 54" stroke="${cFlame}" stroke-width="1.6" fill="none"/>
      <polyline points="44 16 34 28 42 38" stroke="${cFlame}" stroke-width="1.5" fill="none"/>
      <polygon points="14 48 20 44 23 52" fill="${cStoneDark}"/>
      <polygon points="46 46 52 50 44 54" fill="${cStoneDark}"/>
    </svg>`;
  }

  // --- SECRETS & CHESTS ---
  if (cat === 'secrets' || id.includes('chest')) {
    return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
      <rect x="12" y="26" width="40" height="24" rx="3" fill="${cWood}" stroke="${cGold}" stroke-width="2.2"/>
      <path d="M12 26 C12 16, 52 16, 52 26 Z" fill="#a66c38" stroke="${cGold}" stroke-width="2.2"/>
      <rect x="28" y="23" width="8" height="10" rx="2" fill="${cGold}" stroke="${cWoodDark}" stroke-width="1.5"/>
      <circle cx="32" cy="28" r="1.8" fill="#1a1209"/>
      <circle cx="20" cy="14" r="2.2" fill="${cCyan}"/>
      <circle cx="46" cy="12" r="1.8" fill="${cGold}"/>
    </svg>`;
  }

  // --- TRIGGERS, SWITCHES & TRAPS ---
  if (cat === 'triggers') {
    if (id === 'lever_switch') {
      return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
        <rect x="16" y="44" width="32" height="10" rx="3" fill="${cStoneDark}" stroke="${cStoneLight}" stroke-width="2"/>
        <line x1="32" y1="44" x2="46" y2="16" stroke="${cGold}" stroke-width="4" stroke-linecap="round"/>
        <circle cx="46" cy="16" r="5" fill="${cFlame}" stroke="${cGold}" stroke-width="1.8"/>
      </svg>`;
    }
    if (id === 'spike_trap') {
      return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
        <polygon points="32 22 56 36 32 50 8 36" fill="#2b2f36" stroke="${cRed}" stroke-width="1.8"/>
        <polygon points="22 36 25 18 28 36" fill="#cbd5e1" stroke="${cRed}" stroke-width="1"/>
        <polygon points="32 40 35 16 38 40" fill="#cbd5e1" stroke="${cRed}" stroke-width="1"/>
        <polygon points="40 35 43 20 46 35" fill="#cbd5e1" stroke="${cRed}" stroke-width="1"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
      <polygon points="32 16 56 30 32 44 8 30" fill="#1b2c3b" stroke="${cCyan}" stroke-width="2"/>
      <ellipse cx="32" cy="30" rx="11" ry="5.5" fill="rgba(56,189,248,0.25)" stroke="${cCyan}" stroke-width="1.8"/>
      <circle cx="32" cy="30" r="3" fill="#fff"/>
    </svg>`;
  }

  // --- SPAWNERS (Monsters, Mini-Boss, Boss) ---
  if (cat === 'spawners') {
    const col = id === 'spawner_boss' ? cRed : id === 'spawner_miniboss' ? cFlame : cGold;
    return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
      <ellipse cx="32" cy="48" rx="22" ry="9" fill="rgba(239,68,68,0.18)" stroke="${col}" stroke-width="2" stroke-dasharray="4 2"/>
      <polygon points="32 10 44 28 38 46 26 46 20 28" fill="#2a161a" stroke="${col}" stroke-width="2.2"/>
      <circle cx="27" cy="26" r="2.5" fill="${col}"/>
      <circle cx="37" cy="26" r="2.5" fill="${col}"/>
      ${id === 'spawner_boss' ? `<polygon points="22 14 27 6 32 12 37 6 42 14" fill="${cGold}" stroke="${cWoodDark}" stroke-width="1.2"/>` : ''}
    </svg>`;
  }

  // --- PORTALS & TELEPORTERS ---
  if (cat === 'portals') {
    const pCol = id === 'portal_next' ? cGreen : id === 'portal_prev' ? cCyan : cPurple;
    return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
      <ellipse cx="32" cy="52" rx="20" ry="6" fill="#252c38" stroke="${cGold}" stroke-width="1.8"/>
      <ellipse cx="32" cy="28" rx="14" ry="20" fill="rgba(56,189,248,0.18)" stroke="${pCol}" stroke-width="3"/>
      <ellipse cx="32" cy="28" rx="8" ry="13" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="4 2"/>
      <circle cx="32" cy="28" r="3.5" fill="${pCol}"/>
    </svg>`;
  }

  // --- DECOR ---
  return `<svg viewBox="0 0 64 64" fill="none" class="ew-part-svg-detail">
    <rect x="18" y="36" width="28" height="16" rx="2" fill="${cStone}" stroke="${cGold}" stroke-width="1.8"/>
    <path d="M22 36 L26 16 L38 16 L42 36 Z" fill="${cStoneLight}" stroke="${cStoneDark}" stroke-width="1.6"/>
    <circle cx="32" cy="14" r="4" fill="${cFlame}"/>
  </svg>`;
}

// ============================================================================
// 3. STAMP EXPANSION HELPER (Places a full Room or Corridor onto the 3D Floor)
// ============================================================================
export function applyRoomBlueprintStamp(floor, stampId, centerX, centerZ, rotationDeg = 0) {
  if (!floor || !floor.cells) return 0;

  let w = 3;
  let h = 3;
  if (stampId === 'stamp_room_hall_10x10') { w = 5; h = 5; }
  else if (stampId === 'stamp_corridor_straight_2x8') { w = 2; h = 4; }
  else if (stampId === 'stamp_corridor_cross_6x6') { w = 3; h = 3; }
  else if (stampId === 'stamp_secret_chamber_4x4') { w = 2; h = 2; }
  else if (stampId === 'stamp_boss_arena_12x12') { w = 6; h = 6; }

  if (rotationDeg === 90 || rotationDeg === 270) {
    const tmp = w;
    w = h;
    h = tmp;
  }

  // Auto-expand floor grid if stamp reaches near or beyond current bounds
  const minX = Math.max(0, centerX - Math.floor(w / 2));
  const minZ = Math.max(0, centerZ - Math.floor(h / 2));
  const maxX = minX + w;
  const maxZ = minZ + h;

  if (maxX + 2 > floor.gridW) floor.gridW = maxX + 4;
  if (maxZ + 2 > floor.gridH) floor.gridH = maxZ + 4;

  let placedCount = 0;

  for (let z = minZ; z <= maxZ; z++) {
    for (let x = minX; x <= maxX; x++) {
      const key = `${x},${z}`;
      const isBorderX = x === minX || x === maxX;
      const isBorderZ = z === minZ || z === maxZ;
      const isBorder = isBorderX || isBorderZ;
      const isMidX = x === Math.floor((minX + maxX) / 2);
      const isMidZ = z === Math.floor((minZ + maxZ) / 2);

      // Ensure floor tile
      const isArenaRing = stampId === 'stamp_boss_arena_12x12' && !isBorder &&
        (x === minX + 1 || x === maxX - 1 || z === minZ + 1 || z === maxZ - 1) && !(isMidX || isMidZ);

      floor.cells[key] = floor.cells[key] || { floor: 'floor_stone', rot: 0 };
      floor.cells[key].floor = isArenaRing ? 'floor_liquid' : (stampId === 'stamp_boss_arena_12x12' && isMidX && isMidZ ? 'floor_ritual' : 'floor_stone');

      if (isBorder) {
        // Leave doorways on midpoints so rooms connect naturally
        if ((isMidX && isBorderZ) || (isMidZ && isBorderX)) {
          if (stampId === 'stamp_secret_chamber_4x4' && z === maxZ && isMidX) {
            floor.cells[key].object = {
              type: 'breakable_wall',
              category: 'breakables',
              rot: 0,
              breakableConfig: { maxHp: 200, hitsRequired: 2, damageType: 'any', debrisType: 'stone_rubble' },
            };
          } else {
            // If adjacent room already had a solid wall here, open it into a doorway!
            if (floor.cells[key].object?.category === 'walls') {
              delete floor.cells[key].object;
            }
          }
        } else {
          // Only place wall if cell doesn't already have an interior floor from another room
          const useCandle = (x + z) % 3 === 0;
          floor.cells[key].object = {
            type: useCandle ? 'wall_candles' : 'wall_solid',
            category: 'walls',
            rot: isBorderX ? 90 : 0,
          };
        }
      } else {
        // Interior features
        delete floor.cells[key].object;
        if (stampId === 'stamp_room_hall_10x10' && (x === minX + 1 || x === maxX - 1) && (z === minZ + 1 || z === maxZ - 1)) {
          floor.cells[key].object = { type: 'wall_pillar', category: 'walls', rot: 0 };
        } else if (stampId === 'stamp_secret_chamber_4x4' && isMidX && isMidZ) {
          floor.cells[key].object = {
            type: 'secret_stash',
            category: 'secrets',
            rot: 0,
            secretConfig: { discoveryType: 'behind_breakable', perceptionRadius: 3.5, hintText: 'Geheimtruhe der Alten' },
            lootConfig: { mode: 'random', dropChancePercent: 100, goldMin: 200, goldMax: 500, minRarity: 'rare', manualItems: [] },
          };
        } else if (stampId === 'stamp_boss_arena_12x12' && isMidX && isMidZ) {
          floor.cells[key].object = {
            type: 'spawner_boss',
            category: 'spawners',
            rot: 0,
            spawnerConfig: { creatureId: 'motherDrowned', count: 1, level: 15, hpMultiplier: 15.0, damageMultiplier: 3.5, affixes: ['fire_enchanted'] },
            lootConfig: { mode: 'random', dropChancePercent: 100, goldMin: 800, goldMax: 1600, minRarity: 'epic', manualItems: [] },
          };
        } else if (stampId === 'stamp_corridor_cross_6x6' && isMidX && isMidZ) {
          floor.cells[key].object = {
            type: 'trigger_plate',
            category: 'triggers',
            rot: 0,
            triggerConfig: { triggerId: `trig_${x}_${z}`, targetId: '', activationType: 'step_on', actionType: 'unlock_door' },
          };
        }
      }
      placedCount++;
    }
  }
  return placedCount;
}

// ============================================================================
// 4. DETAILED 3D MESH FACTORY FOR DUNGEON OBJECTS & GHOST PREVIEWS
// ============================================================================
export function createDetailedDungeonObject3D(obj, wallMat, settingDef, isGhost = false) {
  const group = new THREE.Group();
  const type = obj.type || obj.id || 'wall_solid';
  const cat = obj.category || 'walls';

  if (cat === 'walls') {
    if (type === 'wall_pillar') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 1.1), wallMat);
      base.position.y = 0.175;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 2.7, 12), wallMat);
      shaft.position.y = 1.65;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.35, 1.15), wallMat);
      cap.position.y = 3.1;
      group.add(base, shaft, cap);
    } else {
      // Detailed architectural dungeon wall with plinth & cornice
      const mainWall = new THREE.Mesh(new THREE.BoxGeometry(1.96, 2.9, 0.65), wallMat);
      mainWall.position.y = 1.55;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.35, 0.78), wallMat);
      plinth.position.y = 0.175;
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.25, 0.76), wallMat);
      cornice.position.y = 3.1;
      group.add(mainWall, plinth, cornice);

      if (type === 'wall_candles') {
        const nicheMat = new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.9 });
        const niche = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.72), nicheMat);
        niche.position.y = 1.6;
        const flameMat = new THREE.MeshBasicMaterial({ color: settingDef?.torchColor || '#ffb257' });
        const flame1 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), flameMat);
        flame1.position.set(-0.18, 1.55, 0.38);
        const flame2 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), flameMat);
        flame2.position.set(0.18, 1.5, 0.38);
        group.add(niche, flame1, flame2);
      } else if (type === 'wall_bones') {
        const boneMat = new THREE.MeshStandardMaterial({ color: 0xd8ceb8, roughness: 0.65 });
        for (let bx = -0.55; bx <= 0.55; bx += 0.55) {
          for (let by = 1.0; by <= 2.2; by += 0.6) {
            const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), boneMat);
            skull.position.set(bx, by, 0.34);
            group.add(skull);
          }
        }
      }
    }
  } else if (cat === 'doors') {
    const isLocked = type === 'door_locked';
    const isBoss = type === 'door_boss_seal';
    // Stone arch frame
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.1, 0.65), wallMat);
    postL.position.set(-0.78, 1.55, 0);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.1, 0.65), wallMat);
    postR.position.set(0.78, 1.55, 0);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 0.7), wallMat);
    lintel.position.set(0, 2.95, 0);

    const doorColor = isBoss ? 0x6b21a8 : isLocked ? 0xca8a04 : 0x713f12;
    const doorMat = new THREE.MeshStandardMaterial({
      color: doorColor,
      roughness: 0.45,
      metalness: isLocked || isBoss ? 0.65 : 0.2,
      emissive: new THREE.Color(isBoss ? 0x581c87 : isLocked ? 0x713f12 : 0x000000),
      emissiveIntensity: 0.4,
    });
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.22, 2.65, 0.24), doorMat);
    leaf.position.set(0, 1.35, 0);
    leaf.name = 'door_leaf';
    group.add(postL, postR, lintel, leaf);

    if (isLocked || isBoss) {
      const lockPlate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.32, 12),
        new THREE.MeshStandardMaterial({ color: isBoss ? 0xc084fc : 0xfacc15, metalness: 0.85, roughness: 0.2 })
      );
      lockPlate.rotation.x = Math.PI / 2;
      lockPlate.position.set(0, 1.45, 0);
      group.add(lockPlate);
    }
  } else if (cat === 'breakables') {
    const brkMat = new THREE.MeshStandardMaterial({
      color: 0x9a5b32,
      roughness: 0.85,
      emissive: new THREE.Color(0x7c2d12),
      emissiveIntensity: 0.35,
    });
    const block = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.7, 0.55), brkMat);
    block.position.y = 1.35;
    const crackMat = new THREE.MeshBasicMaterial({ color: 0xff6a00 });
    const crack1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 0.6), crackMat);
    crack1.rotation.z = 0.25;
    crack1.position.set(-0.2, 1.4, 0);
    const crack2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.8, 0.6), crackMat);
    crack2.rotation.z = -0.35;
    crack2.position.set(0.25, 1.3, 0);
    group.add(block, crack1, crack2);
  } else if (cat === 'secrets' || type === 'decor_chest') {
    const chestMat = new THREE.MeshStandardMaterial({
      color: cat === 'secrets' ? 0x0284c7 : 0xb45309,
      roughness: 0.4,
      metalness: 0.5,
      emissive: new THREE.Color(cat === 'secrets' ? 0x0369a1 : 0x78350f),
      emissiveIntensity: 0.35,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.75), chestMat);
    base.position.y = 0.275;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 1.1, 12, 1, false, 0, Math.PI), chestMat);
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 0.55;
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.8), goldMat);
    clasp.position.y = 0.52;
    group.add(base, lid, clasp);
  } else if (cat === 'triggers') {
    if (type === 'lever_switch') {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.7), wallMat);
      ped.position.y = 0.3;
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8),
        new THREE.MeshStandardMaterial({ color: 0xf5cd70, metalness: 0.8, roughness: 0.2 })
      );
      handle.position.set(0, 0.85, 0);
      handle.rotation.z = 0.35;
      group.add(ped, handle);
    } else if (type === 'spike_trap') {
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.08, 1.6),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 })
      );
      plate.position.y = 0.04;
      group.add(plate);
      const spikeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });
      for (let sx = -0.45; sx <= 0.45; sx += 0.45) {
        for (let sz = -0.45; sz <= 0.45; sz += 0.45) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 6), spikeMat);
          cone.position.set(sx, 0.32, sz);
          group.add(cone);
        }
      }
    } else {
      // Glowing pressure rune plate
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.78, 0.85, 0.14, 16),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: new THREE.Color(0x0284c7), emissiveIntensity: 0.85 })
      );
      plate.position.y = 0.07;
      group.add(plate);
    }
  } else if (cat === 'spawners') {
    const isBoss = type === 'spawner_boss';
    const isMini = type === 'spawner_miniboss';
    const col = isBoss ? 0xdc2626 : isMini ? 0xf97316 : 0xeab308;
    const radius = isBoss ? 0.95 : isMini ? 0.75 : 0.58;
    const height = isBoss ? 2.6 : isMini ? 2.0 : 1.45;

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.15, 0.06, 12, 28),
      new THREE.MeshBasicMaterial({ color: col })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06;

    const body = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.65, height, 8),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.5, emissive: new THREE.Color(col), emissiveIntensity: 0.45 })
    );
    body.position.y = height / 2 + 0.1;

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.38, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xfff3d1, emissive: new THREE.Color(col), emissiveIntensity: 0.6 })
    );
    head.position.y = height + 0.25;
    group.add(ring, body, head);
  } else if (cat === 'portals') {
    const pCol = type === 'portal_next' ? 0x22c55e : type === 'portal_prev' ? 0x3b82f6 : 0x14b8a6;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 0.22, 18), wallMat);
    base.position.y = 0.11;
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.12, 14, 32),
      new THREE.MeshStandardMaterial({ color: pCol, emissive: new THREE.Color(pCol), emissiveIntensity: 1.2, roughness: 0.2 })
    );
    torus.position.y = 1.25;
    const core = new THREE.Mesh(
      new THREE.CircleGeometry(0.76, 24),
      new THREE.MeshBasicMaterial({ color: pCol, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    core.position.y = 1.25;
    group.add(base, torus, core);
  } else {
    // Decor (Sarcophagus, Brazier, Statue, Altar)
    if (type === 'decor_brazier') {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.3, 1.0, 10), wallMat);
      stand.position.y = 0.5;
      const fire = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 10),
        new THREE.MeshBasicMaterial({ color: settingDef?.torchColor || 0xff7722 })
      );
      fire.position.y = 1.15;
      group.add(stand, fire);
    } else {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.1, 1.5), wallMat);
      box.position.y = 0.55;
      group.add(box);
    }
  }

  if (isGhost) {
    group.traverse((child) => {
      if (child.isMesh && child.material) {
        child.material = child.material.clone();
        child.material.transparent = true;
        child.material.opacity = 0.6;
        if (child.material.emissive) {
          child.material.emissive.setHex(0x38bdf8);
          child.material.emissiveIntensity = 0.45;
        }
      }
    });
  }

  return group;
}

