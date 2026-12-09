// High-resolution vector SVG icons for the Emberwild "Crown" Settlement Top-HUD-Bar.
// Crafted in medieval dark-fantasy aesthetic with warm ember & gold tones (Meilenstein 4).

export const CROWN_MEDALLION_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="crownGold" x1="6" y1="7" x2="26" y2="26" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#fff4b8"/>
      <stop offset="45%" stop-color="#f5c242"/>
      <stop offset="80%" stop-color="#bf821a"/>
      <stop offset="100%" stop-color="#693e09"/>
    </linearGradient>
  </defs>
  <!-- Crown body -->
  <path d="M5 23L7 11.5L12 17L16 8L20 17L25 11.5L27 23H5Z" fill="url(#crownGold)" stroke="#3d2105" stroke-width="1.1" stroke-linejoin="round"/>
  <!-- Base rim -->
  <rect x="5" y="23" width="22" height="3" rx="0.8" fill="url(#crownGold)" stroke="#3d2105" stroke-width="0.9"/>
  <!-- Crown pearls on peaks -->
  <circle cx="16" cy="8" r="1.5" fill="#fff7cc" stroke="#5c3809" stroke-width="0.6"/>
  <circle cx="7" cy="11.5" r="1.2" fill="#fff7cc" stroke="#5c3809" stroke-width="0.6"/>
  <circle cx="25" cy="11.5" r="1.2" fill="#fff7cc" stroke="#5c3809" stroke-width="0.6"/>
  <!-- Inlaid gemstones on base band -->
  <circle cx="9" cy="24.5" r="0.9" fill="#27ae60"/>
  <circle cx="13.5" cy="24.5" r="0.9" fill="#c0392b"/>
  <circle cx="18.5" cy="24.5" r="0.9" fill="#2980b9"/>
  <circle cx="23" cy="24.5" r="0.9" fill="#e67e22"/>
</svg>`;

export const MORALE_SUN_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="sunGold" cx="16" cy="16" r="12" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#fff8cc"/>
      <stop offset="50%" stop-color="#f5be38"/>
      <stop offset="100%" stop-color="#a6680c"/>
    </radialGradient>
  </defs>
  <!-- 8 Cardinal & Diagonal Radiant Rays -->
  <path d="M16 2.5V6M16 26V29.5M2.5 16H6M26 16H29.5M6.5 6.5L9 9M23 23L25.5 25.5M6.5 25.5L9 23M23 9L25.5 6.5" stroke="#f5be38" stroke-width="1.8" stroke-linecap="round"/>
  <!-- Arrow Ray Peaks -->
  <path d="M16 4.5L17.5 8L16 9.5L14.5 8Z M16 27.5L17.5 24L16 22.5L14.5 24Z M4.5 16L8 17.5L9.5 16L8 14.5Z M27.5 16L24 17.5L22.5 16L24 14.5Z" fill="#ffdf73"/>
  <!-- Central Sun Disc -->
  <circle cx="16" cy="16" r="6" fill="url(#sunGold)" stroke="#6b3e04" stroke-width="1.1"/>
  <circle cx="16" cy="16" r="4.2" stroke="rgba(255,255,255,0.45)" stroke-width="0.8"/>
</svg>`;

export const RES_WOOD_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="treeGold" x1="16" y1="4" x2="16" y2="28" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffd580"/>
      <stop offset="55%" stop-color="#c98a32"/>
      <stop offset="100%" stop-color="#73440e"/>
    </linearGradient>
  </defs>
  <!-- Pine Tier 1 (top) -->
  <path d="M16 4L21 11H18L23 18H19L24 25H8L13 18H9L14 11H11L16 4Z" fill="url(#treeGold)" stroke="#422505" stroke-width="1.1" stroke-linejoin="round"/>
  <!-- Trunk -->
  <rect x="14" y="25" width="4" height="4" rx="0.5" fill="#542e08" stroke="#361c02" stroke-width="0.9"/>
</svg>`;

export const RES_STONE_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Faceted slate rock -->
  <path d="M8 23L5 15L12 7L21 6L27 13L26 22L17 26L8 23Z" fill="#6d7684" stroke="#31363e" stroke-width="1.1" stroke-linejoin="round"/>
  <!-- Light highlighted top facets -->
  <path d="M12 7L16 16L27 13L21 6Z" fill="#aab5c6" stroke="#4a525d" stroke-width="0.8"/>
  <path d="M12 7L5 15L8 23L16 16Z" fill="#848e9c" stroke="#4a525d" stroke-width="0.8"/>
  <!-- Dark shadow bottom facet -->
  <path d="M16 16L26 22L17 26L8 23Z" fill="#4b525d" stroke="#31363e" stroke-width="0.8"/>
</svg>`;

export const RES_IRON_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="ironSheen" x1="5" y1="10" x2="27" y2="24" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#f1f5f9"/>
      <stop offset="45%" stop-color="#94a3b8"/>
      <stop offset="100%" stop-color="#475569"/>
    </linearGradient>
  </defs>
  <!-- Top Face (specular light) -->
  <path d="M10 10L24 10L21 16L7 16Z" fill="#cbd5e1" stroke="#334155" stroke-width="1.1" stroke-linejoin="round"/>
  <!-- Front Face (gradient) -->
  <path d="M7 16L21 16L19 23L5 23Z" fill="url(#ironSheen)" stroke="#334155" stroke-width="1.1" stroke-linejoin="round"/>
  <!-- Right Bevel Face (shadow) -->
  <path d="M21 16L24 10L22 17L19 23Z" fill="#58667a" stroke="#334155" stroke-width="1.1" stroke-linejoin="round"/>
</svg>`;

export const RES_ESSENCE_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="essGlow" cx="16" cy="17" r="13" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#fce7ff"/>
      <stop offset="35%" stop-color="#c060ff"/>
      <stop offset="75%" stop-color="#7012d0"/>
      <stop offset="100%" stop-color="#2a0455"/>
    </radialGradient>
  </defs>
  <!-- Flame Outer Silhouette -->
  <path d="M16 3C16 3 19 9 16 14C18 12 21 11 21 15C21 20.5 17 26 13 26C8 26 6 21 8 16C9 13 12 11 12 7C12 7 14 10 14 12C14 12 15 6 16 3Z" fill="url(#essGlow)" stroke="#3e076e" stroke-width="1.1"/>
  <!-- Flame Inner Core -->
  <path d="M16 12C16 12 18 15 16 17C17 16 18.5 16 18 18C17.5 21 15 22.5 13.5 22.5C11 22.5 10 20 11 17.5C11.5 15.5 13 14.5 13 12.5C13.5 14 14.5 14.5 14.5 14.5C14.5 14.5 15 13 16 12Z" fill="#ffffff" opacity="0.8"/>
</svg>`;

export const RES_FOOD_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="wheatGold" x1="16" y1="4" x2="16" y2="28" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#fff0aa"/>
      <stop offset="50%" stop-color="#e5b32e"/>
      <stop offset="100%" stop-color="#8a5e0b"/>
    </linearGradient>
  </defs>
  <!-- Stem -->
  <path d="M16 28V6" stroke="#8a5e0b" stroke-width="1.4" stroke-linecap="round"/>
  <!-- Left Grain Ears -->
  <path d="M16 9C12 8 9.5 10 9.5 12C12.5 13 15 12 16 11Z M16 14C11.5 13 9 15 9 17C12 18 15 17 16 16Z M16 19C11.5 18 9 20 9 22C12 23 15 22 16 21Z" fill="url(#wheatGold)" stroke="#593b04" stroke-width="0.8"/>
  <!-- Right Grain Ears -->
  <path d="M16 9C20 8 22.5 10 22.5 12C19.5 13 17 12 16 11Z M16 14C20.5 13 23 15 23 17C20 18 17 17 16 16Z M16 19C20.5 18 23 20 23 22C20 23 17 22 16 21Z" fill="url(#wheatGold)" stroke="#593b04" stroke-width="0.8"/>
  <!-- Tip Grain -->
  <path d="M16 4.5C14 3.5 14 6.5 16 7.5C18 6.5 18 3.5 16 4.5Z" fill="#fff5bf" stroke="#593b04" stroke-width="0.7"/>
</svg>`;

export const RES_GOLD_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="coinGold" x1="10" y1="8" x2="26" y2="26" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#fff6b8"/>
      <stop offset="50%" stop-color="#f5c228"/>
      <stop offset="100%" stop-color="#996a04"/>
    </linearGradient>
  </defs>
  <!-- Bottom Coin -->
  <ellipse cx="14" cy="23" rx="9" ry="4.5" fill="url(#coinGold)" stroke="#5e3f01" stroke-width="0.9"/>
  <ellipse cx="14" cy="21" rx="9" ry="4.5" fill="url(#coinGold)" stroke="#5e3f01" stroke-width="0.9"/>
  <!-- Middle Coin -->
  <ellipse cx="13" cy="17" rx="8.5" ry="4.2" fill="url(#coinGold)" stroke="#5e3f01" stroke-width="0.9"/>
  <ellipse cx="13" cy="15" rx="8.5" ry="4.2" fill="url(#coinGold)" stroke="#5e3f01" stroke-width="0.9"/>
  <!-- Top Stack Coin -->
  <ellipse cx="20" cy="13" rx="7.5" ry="3.8" fill="url(#coinGold)" stroke="#5e3f01" stroke-width="0.9"/>
  <ellipse cx="20" cy="11" rx="7.5" ry="3.8" fill="url(#coinGold)" stroke="#5e3f01" stroke-width="0.9"/>
</svg>`;

export const BTN_MOUNT_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Noble horse head profile -->
  <path d="M8 26C10 21 11 17 12 13L14 6L17 8L17 11C19 11 22 12 24 15C26 18 25 21 22 21L20 20L19 24C15 26.5 11 26.5 8 26Z" fill="#ffcf5a" stroke="#4f3107" stroke-width="1.2" stroke-linejoin="round"/>
  <!-- Mane and eye details -->
  <circle cx="18" cy="14" r="1.2" fill="#2d1a03"/>
  <path d="M14 6L11 11M15 9L12 14M16 12L13 17" stroke="#996b15" stroke-width="1" stroke-linecap="round"/>
</svg>`;

export const BTN_BREEDING_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Animal paw pad -->
  <path d="M16 16C12.5 16 10 19 11.5 23C13 25.5 19 25.5 20.5 23C22 19 19.5 16 16 16Z" fill="#ffcf5a" stroke="#4f3107" stroke-width="1.2"/>
  <!-- 4 Toes -->
  <ellipse cx="9.5" cy="14" rx="2.5" ry="3.5" transform="rotate(-25 9.5 14)" fill="#ffcf5a" stroke="#4f3107" stroke-width="1"/>
  <ellipse cx="14" cy="10" rx="2.5" ry="3.5" transform="rotate(-8 14 10)" fill="#ffcf5a" stroke="#4f3107" stroke-width="1"/>
  <ellipse cx="18" cy="10" rx="2.5" ry="3.5" transform="rotate(8 18 10)" fill="#ffcf5a" stroke="#4f3107" stroke-width="1"/>
  <ellipse cx="22.5" cy="14" rx="2.5" ry="3.5" transform="rotate(25 22.5 14)" fill="#ffcf5a" stroke="#4f3107" stroke-width="1"/>
</svg>`;

export const BTN_SETTLE_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Classical Town Hall / Guildhall temple -->
  <path d="M6 13L16 6L26 13H6Z" fill="#ffcf5a" stroke="#4f3107" stroke-width="1.2" stroke-linejoin="round"/>
  <!-- Columns -->
  <rect x="8" y="14" width="2.5" height="10" fill="#ffcf5a" stroke="#4f3107" stroke-width="0.9"/>
  <rect x="13" y="14" width="2.5" height="10" fill="#ffcf5a" stroke="#4f3107" stroke-width="0.9"/>
  <rect x="16.5" y="14" width="2.5" height="10" fill="#ffcf5a" stroke="#4f3107" stroke-width="0.9"/>
  <rect x="21.5" y="14" width="2.5" height="10" fill="#ffcf5a" stroke="#4f3107" stroke-width="0.9"/>
  <!-- Pediment Arch / Emblem -->
  <circle cx="16" cy="10.5" r="1.5" fill="#4f3107"/>
  <!-- Foundation steps -->
  <rect x="5" y="24" width="22" height="3" rx="0.5" fill="#ffcf5a" stroke="#4f3107" stroke-width="0.9"/>
</svg>`;

export const FILIGREE_CAP_SVG = `
<svg viewBox="0 0 24 38" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Ornate bracket filigree curl for the outer ends of the bar -->
  <path d="M22 4C14 4 8 10 6 19C4 28 14 34 22 34" stroke="#d4a359" stroke-width="2" stroke-linecap="round"/>
  <path d="M20 7C14 7 10 12 8 19C6 26 14 31 20 31" stroke="#7a501a" stroke-width="1.2"/>
  <path d="M6 19C3 19 1 16 1 14C1 11 5 11 6 14C6 16 3 19 1 19" stroke="#d4a359" stroke-width="1.5"/>
  <circle cx="6" cy="19" r="2.2" fill="#b92b27" stroke="#d4a359" stroke-width="1"/>
</svg>`;

// =============================================================================
// "The Crown" Royal Command Center Icons (Meilenstein 4 Overview Overhaul)
// =============================================================================

export const CROWN_CREST_LAUREL_SVG = `
<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="crestGold" cx="32" cy="28" r="28" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#fff4b8"/>
      <stop offset="50%" stop-color="#d4a359"/>
      <stop offset="100%" stop-color="#7a4e1b"/>
    </radialGradient>
    <radialGradient id="shieldRuby" cx="32" cy="30" r="20" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#a62218"/>
      <stop offset="60%" stop-color="#5a0e08"/>
      <stop offset="100%" stop-color="#240402"/>
    </radialGradient>
  </defs>
  <!-- Laurel Wreath Left -->
  <path d="M14 44C8 36 9 22 18 14M12 36C8 30 11 20 18 14M16 28C14 22 18 16 22 14" stroke="url(#crestGold)" stroke-width="2.2" stroke-linecap="round"/>
  <!-- Laurel Wreath Right -->
  <path d="M50 44C56 36 55 22 46 14M52 36C56 30 53 20 46 14M48 28C50 22 46 16 42 14" stroke="url(#crestGold)" stroke-width="2.2" stroke-linecap="round"/>
  <!-- Laurel Leaves Details -->
  <circle cx="13" cy="40" r="2.2" fill="#d4a359"/>
  <circle cx="11" cy="31" r="2.2" fill="#d4a359"/>
  <circle cx="13" cy="22" r="2.2" fill="#d4a359"/>
  <circle cx="18" cy="15" r="2.2" fill="#d4a359"/>
  <circle cx="51" cy="40" r="2.2" fill="#d4a359"/>
  <circle cx="53" cy="31" r="2.2" fill="#d4a359"/>
  <circle cx="51" cy="22" r="2.2" fill="#d4a359"/>
  <circle cx="46" cy="15" r="2.2" fill="#d4a359"/>
  <!-- Central Heraldic Shield -->
  <path d="M20 16H44V34C44 44 32 52 32 52C32 52 20 44 20 34V16Z" fill="url(#shieldRuby)" stroke="url(#crestGold)" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M23 19H41V33C41 41 32 47.5 32 47.5C32 47.5 23 41 23 33V19Z" stroke="rgba(255,225,160,0.3)" stroke-width="1"/>
  <!-- Golden Crown Sigil Inside Shield -->
  <path d="M26 34L28 25L32 28L36 25L38 34H26Z" fill="url(#crestGold)" stroke="#2b1404" stroke-width="0.9" stroke-linejoin="round"/>
  <circle cx="28" cy="24.5" r="1.1" fill="#fff5cc"/>
  <circle cx="32" cy="27.5" r="1.1" fill="#fff5cc"/>
  <circle cx="36" cy="24.5" r="1.1" fill="#fff5cc"/>
  <rect x="26" y="34" width="12" height="2" rx="0.5" fill="url(#crestGold)"/>
</svg>`;

export const CASTLE_PANORAMA_SVG = `
<svg viewBox="0 0 240 64" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="64" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#180e22"/>
      <stop offset="45%" stop-color="#4a1818"/>
      <stop offset="75%" stop-color="#9e421a"/>
      <stop offset="100%" stop-color="#e08628"/>
    </linearGradient>
    <linearGradient id="castleShade" x1="120" y1="16" x2="120" y2="64" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2d242a"/>
      <stop offset="60%" stop-color="#181318"/>
      <stop offset="100%" stop-color="#0a080b"/>
    </linearGradient>
  </defs>
  <clipPath id="panoClip"><rect width="240" height="64" rx="4"/></clipPath>
  <g clip-path="url(#panoClip)">
    <!-- Twilight Sky -->
    <rect width="240" height="64" fill="url(#skyGrad)"/>
    <!-- Distant Mountain Ridge -->
    <path d="M0 48L30 38L70 44L120 34L170 42L210 36L240 44V64H0Z" fill="#38191c" opacity="0.6"/>
    <!-- Castle Silhouette & Spires -->
    <path d="M10 64V36L16 28L22 36V64H32V42H38V40H42V42H48V40H52V42H58V64H68V30L78 18L88 30V64H98V38H104V36H108V38H114V36H118V38H124V64H136V26L148 12L160 26V64H172V36H176V34H180V36H184V34H188V36H192V64H204V32L214 20L224 32V64H240V64H0Z" fill="url(#castleShade)"/>
    <!-- Glowing Castle Windows & Torchlights -->
    <rect x="76" y="32" width="4" height="7" rx="2" fill="#ffd77a" opacity="0.9"/>
    <rect x="146" y="28" width="4" height="8" rx="2" fill="#ffd77a" opacity="0.95"/>
    <rect x="146" y="42" width="4" height="6" rx="1.5" fill="#ffd77a" opacity="0.8"/>
    <rect x="212" y="34" width="4" height="7" rx="2" fill="#ffd77a" opacity="0.9"/>
    <circle cx="48" cy="48" r="2" fill="#ff9933" opacity="0.8"/>
    <circle cx="112" cy="46" r="2" fill="#ff9933" opacity="0.8"/>
    <circle cx="184" cy="46" r="2" fill="#ff9933" opacity="0.8"/>
    <!-- Rampart Rim -->
    <rect y="60" width="240" height="4" fill="#080608"/>
  </g>
  <rect width="240" height="64" rx="4" stroke="#7a552e" stroke-width="1.2" opacity="0.7"/>
</svg>`;

export const KPI_PEOPLE_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="9" cy="8" r="3.5" fill="#ffcf5a" stroke="#3d2105" stroke-width="1"/>
  <path d="M3 19C3 15.5 5.5 13.5 9 13.5C12.5 13.5 15 15.5 15 19H3Z" fill="#ffcf5a" stroke="#3d2105" stroke-width="1"/>
  <circle cx="16" cy="9" r="2.8" fill="#d4a359" stroke="#3d2105" stroke-width="0.9"/>
  <path d="M14 19C14.2 16.8 15.5 15 18 15C20.5 15 22 16.8 22 19H14Z" fill="#d4a359" stroke="#3d2105" stroke-width="0.9"/>
</svg>`;

export const KPI_HOUSE_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M3 11L12 3.5L21 11V20C21 20.6 20.6 21 20 21H4C3.4 21 3 20.6 3 20V11Z" fill="#ffcf5a" stroke="#3d2105" stroke-width="1.2" stroke-linejoin="round"/>
  <rect x="9.5" y="13" width="5" height="8" rx="1" fill="#4a2c0a" stroke="#3d2105" stroke-width="0.8"/>
  <circle cx="13" cy="17" r="0.8" fill="#ffd77a"/>
</svg>`;

export const KPI_COG_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="12" cy="12" r="7.5" fill="#ffcf5a" stroke="#3d2105" stroke-width="1.2"/>
  <circle cx="12" cy="12" r="3.2" fill="#2d1703" stroke="#3d2105" stroke-width="1"/>
  <path d="M12 2V5M12 19V22M2 12H5M19 12H22M4.9 4.9L7 7M17 17L19.1 19.1M4.9 19.1L7 17M17 7L19.1 4.9" stroke="#ffcf5a" stroke-width="2" stroke-linecap="round"/>
</svg>`;

export const KPI_COINS_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="9" cy="8" rx="6" ry="3" fill="#ffdf73" stroke="#4a2e05" stroke-width="1"/>
  <path d="M3 8V11C3 12.65 5.68 14 9 14C12.32 14 15 12.65 15 11V8" fill="#f5be38" stroke="#4a2e05" stroke-width="1"/>
  <path d="M3 11V14C3 15.65 5.68 17 9 17C12.32 17 15 15.65 15 14V11" fill="#d99b1a" stroke="#4a2e05" stroke-width="1"/>
  <ellipse cx="15" cy="13" rx="5" ry="2.5" fill="#ffdf73" stroke="#4a2e05" stroke-width="1"/>
  <path d="M10 13V16C10 17.38 12.24 18.5 15 18.5C17.76 18.5 20 17.38 20 16V13" fill="#d99b1a" stroke="#4a2e05" stroke-width="1"/>
</svg>`;

export const KPI_SHIELD_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M12 2.5L4 6V12.5C4 17.5 7.5 21 12 22C16.5 21 20 17.5 20 12.5V6L12 2.5Z" fill="#ffcf5a" stroke="#3d2105" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M12 5.5L6.5 8V12.5C6.5 16 9 18.8 12 19.5C15 18.8 17.5 16 17.5 12.5V8L12 5.5Z" fill="#a86e1e" stroke="#3d2105" stroke-width="0.8"/>
  <circle cx="12" cy="12" r="2.2" fill="#ffd77a"/>
</svg>`;

export const KPI_LAUREL_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M5 18C3 14 4 8 8 5M4 14C3 10 5 6 9 4M7 11C6 8 8 5 11 4" stroke="#ffcf5a" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M19 18C21 14 20 8 16 5M20 14C21 10 19 6 15 4M17 11C18 8 16 5 13 4" stroke="#ffcf5a" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="12" cy="12" r="3" fill="#ffd77a" stroke="#3d2105" stroke-width="1"/>
</svg>`;

export const TAB_OVERVIEW_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M3 10L12 3L21 10V20C21 20.6 20.6 21 20 21H4C3.4 21 3 20.6 3 20V10Z" fill="currentColor" stroke="#3d2105" stroke-width="1.1" stroke-linejoin="round"/>
  <rect x="9" y="13" width="6" height="8" rx="1" fill="#1b120a"/>
</svg>`;

export const TAB_BUILDINGS_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M15 4L20 9L18 11L13 6L15 4Z" fill="currentColor" stroke="#3d2105" stroke-width="1"/>
  <rect x="3" y="15" width="13" height="3" transform="rotate(-45 3 15)" fill="currentColor" stroke="#3d2105" stroke-width="1"/>
  <path d="M18 14L21 17L17 21L14 18L18 14Z" fill="currentColor" stroke="#3d2105" stroke-width="1"/>
</svg>`;

export const TAB_PEOPLE_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="8" cy="8" r="3" fill="currentColor" stroke="#3d2105" stroke-width="1"/>
  <path d="M2 19C2 15.5 4.5 13.5 8 13.5C11.5 13.5 14 15.5 14 19H2Z" fill="currentColor" stroke="#3d2105" stroke-width="1"/>
  <circle cx="16" cy="9" r="2.5" fill="currentColor" opacity="0.75"/>
  <path d="M13 19C13.2 16.8 14.5 15 17 15C19.5 15 21 16.8 21 19H13Z" fill="currentColor" opacity="0.75"/>
</svg>`;

export const TAB_PRODUCTION_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="7" width="18" height="13" rx="1.5" fill="currentColor" stroke="#3d2105" stroke-width="1"/>
  <path d="M3 11H21M8 7V20M16 7V20" stroke="#2a1807" stroke-width="1"/>
  <path d="M7 3L12 6L17 3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
</svg>`;

export const TAB_ECONOMY_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M12 3V20M8 20H16M4 7L12 5L20 7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M4 7L2 12C2 13.5 4 14 4 14C4 14 6 13.5 6 12L4 7ZM20 7L18 12C18 13.5 20 14 20 14C20 14 22 13.5 22 12L20 7Z" fill="currentColor" stroke="#3d2105" stroke-width="1"/>
</svg>`;

export const TAB_DEFENSE_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M12 2L4 5V11C4 16.5 7.5 20.5 12 22C16.5 20.5 20 16.5 20 11V5L12 2Z" fill="currentColor" stroke="#3d2105" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M12 6V18M8 10H16" stroke="#2b1504" stroke-width="1.4" stroke-linecap="round"/>
</svg>`;

export const TAB_PROVINCES_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M3 6L8.5 3.5L15.5 6.5L21 4V18L15.5 20.5L8.5 17.5L3 20V6Z" fill="currentColor" stroke="#3d2105" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M8.5 3.5V17.5M15.5 6.5V20.5" stroke="#2e1906" stroke-width="1"/>
</svg>`;

export const TAB_GUILD_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M5 3H19V17L12 21L5 17V3Z" fill="currentColor" stroke="#3d2105" stroke-width="1.2" stroke-linejoin="round"/>
  <circle cx="12" cy="10" r="3" fill="#2b1504"/>
  <path d="M12 8L12.5 9.5L14 9.5L12.8 10.5L13.2 12L12 11.2L10.8 12L11.2 10.5L10 9.5L11.5 9.5L12 8Z" fill="#ffea9f"/>
</svg>`;

export const TAB_SETTINGS_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="12" cy="12" r="4.5" fill="currentColor" stroke="#3d2105" stroke-width="1.2"/>
  <circle cx="12" cy="12" r="2" fill="#2b1504"/>
  <path d="M12 3V5.5M12 18.5V21M3 12H5.5M18.5 12H21M5.6 5.6L7.4 7.4M16.6 16.6L18.4 18.4M5.6 18.4L7.4 16.6M16.6 7.4L18.4 5.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
</svg>`;

export const HERALDIC_TAPESTRY_SVG = `
<svg viewBox="0 0 140 180" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="clothRed" x1="0" y1="20" x2="0" y2="170" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#6e1410"/>
      <stop offset="60%" stop-color="#460d0a"/>
      <stop offset="100%" stop-color="#220504"/>
    </linearGradient>
    <radialGradient id="goldGleam" cx="70" cy="80" r="40" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffeaa6"/>
      <stop offset="60%" stop-color="#d4a359"/>
      <stop offset="100%" stop-color="#7a4e1b"/>
    </radialGradient>
  </defs>
  <!-- Suspension Cord -->
  <path d="M25 15L70 4L115 15" stroke="#d4a359" stroke-width="1.6" stroke-linecap="round"/>
  <!-- Wooden Crossbar with Brass Finials -->
  <rect x="16" y="14" width="108" height="6" rx="2" fill="#2c1a0e" stroke="#120904" stroke-width="1"/>
  <circle cx="16" cy="17" r="4" fill="#d4a359" stroke="#503310" stroke-width="1"/>
  <circle cx="124" cy="17" r="4" fill="#d4a359" stroke="#503310" stroke-width="1"/>
  <!-- Fabric Pennant Body -->
  <path d="M22 20H118V135L70 165L22 135V20Z" fill="url(#clothRed)" stroke="#1a0604" stroke-width="1.5"/>
  <!-- Gold Embroidered Border -->
  <path d="M27 24H113V131L70 158L27 131V24Z" stroke="#d4a359" stroke-width="1.2" opacity="0.8"/>
  <!-- Embroidered Tree of Life Emblem -->
  <!-- Tree Roots -->
  <path d="M70 120C64 125 54 126 48 128M70 120C76 125 86 126 92 128M70 120V105" stroke="url(#goldGleam)" stroke-width="2.2" stroke-linecap="round"/>
  <!-- Trunk -->
  <path d="M70 105C68 95 67 85 70 75C73 85 72 95 70 105Z" fill="url(#goldGleam)"/>
  <!-- Branches -->
  <path d="M70 85C60 80 50 72 45 60M70 80C58 70 54 55 52 45M70 75V50M70 80C82 70 86 55 88 45M70 85C80 80 90 72 95 60" stroke="url(#goldGleam)" stroke-width="2" stroke-linecap="round"/>
  <!-- Golden Leaves -->
  <circle cx="45" cy="58" r="3" fill="#ffeaa6"/>
  <circle cx="52" cy="43" r="3" fill="#ffeaa6"/>
  <circle cx="70" cy="48" r="3.2" fill="#ffeaa6"/>
  <circle cx="88" cy="43" r="3" fill="#ffeaa6"/>
  <circle cx="95" cy="58" r="3" fill="#ffeaa6"/>
  <!-- Bottom Fringe Tassel -->
  <circle cx="70" cy="168" r="3" fill="#d4a359"/>
  <path d="M70 171V178" stroke="#d4a359" stroke-width="1.5"/>
</svg>`;

// ============================================================================
// BUILDING VIGNETTE ART (Step 2 Overview Grid)
// ============================================================================

export const BLD_LUMBER_MILL_SVG = `
<svg viewBox="0 0 160 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="lmSky" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2a1f18"/><stop offset="60%" stop-color="#4a3020"/><stop offset="100%" stop-color="#1b120c"/>
    </linearGradient>
    <linearGradient id="lmRoof" x1="0" y1="20" x2="0" y2="55" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#8a4b24"/><stop offset="100%" stop-color="#462412"/>
    </linearGradient>
  </defs>
  <rect width="160" height="100" rx="4" fill="url(#lmSky)"/>
  <!-- Distant Pine Silhouettes -->
  <path d="M15 65L24 40L33 65ZM30 68L42 35L54 68ZM125 65L136 38L147 65ZM138 68L148 44L158 68" fill="#1e2c1a" opacity="0.85"/>
  <!-- Sawmill House Structure -->
  <polygon points="45,45 80,22 115,45" fill="url(#lmRoof)" stroke="#2b1408" stroke-width="1.5"/>
  <rect x="52" y="45" width="56" height="34" fill="#3a2517" stroke="#1f120a" stroke-width="1.5"/>
  <!-- Timber Logs Stack & Waterwheel Arc -->
  <path d="M40 70C36 64 36 54 42 48" stroke="#c48a47" stroke-width="3" stroke-linecap="round"/>
  <rect x="58" y="52" width="12" height="16" rx="1" fill="#ffb84d" opacity="0.85"/>
  <rect x="80" y="55" width="16" height="24" fill="#22140a"/>
  <!-- Wood Log Pile in Foreground -->
  <rect x="110" y="66" width="36" height="5" rx="2" fill="#8c5828" stroke="#4a2c10"/>
  <rect x="113" y="61" width="30" height="5" rx="2" fill="#a46932" stroke="#4a2c10"/>
  <rect x="116" y="56" width="24" height="5" rx="2" fill="#bd7e3e" stroke="#4a2c10"/>
  <!-- Saw Blade Gear -->
  <circle cx="38" cy="62" r="9" stroke="#75828a" stroke-width="2" stroke-dasharray="3 2" fill="#2d3338"/>
  <circle cx="38" cy="62" r="3" fill="#cfd6dc"/>
</svg>`;

export const BLD_MASON_GUILD_SVG = `
<svg viewBox="0 0 160 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="mgSky" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1f2429"/><stop offset="60%" stop-color="#353f47"/><stop offset="100%" stop-color="#15191d"/>
    </linearGradient>
    <linearGradient id="mgStone" x1="0" y1="30" x2="0" y2="80" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#7a8794"/><stop offset="100%" stop-color="#3d464f"/>
    </linearGradient>
  </defs>
  <rect width="160" height="100" rx="4" fill="url(#mgSky)"/>
  <!-- Granite Mountain Cliffs -->
  <polygon points="0,75 25,35 60,65 95,28 140,70 160,50 160,100 0,100" fill="#22282e" opacity="0.7"/>
  <!-- Mason Guildhall & Arches -->
  <polygon points="50,40 80,18 110,40" fill="#4d5761" stroke="#22282e" stroke-width="1.5"/>
  <rect x="55" y="40" width="50" height="38" fill="url(#mgStone)" stroke="#22282e" stroke-width="1.5"/>
  <!-- Stone Masonry Ashlar Lines -->
  <line x1="55" y1="52" x2="105" y2="52" stroke="#2b3238" stroke-width="1"/>
  <line x1="55" y1="64" x2="105" y2="64" stroke="#2b3238" stroke-width="1"/>
  <path d="M72 78V58C72 54 88 54 88 58V78" fill="#1a1e22" stroke="#d4a359" stroke-width="1.2"/>
  <!-- Quadersteine Blocks Pile -->
  <polygon points="18,78 32,70 44,73 30,81" fill="#9aa8b5" stroke="#3b444c"/>
  <polygon points="18,78 30,81 30,89 18,86" fill="#687582" stroke="#3b444c"/>
  <polygon points="30,81 44,73 44,82 30,89" fill="#4f5963" stroke="#3b444c"/>
  <!-- Quarry Derrick Crane Beam -->
  <line x1="120" y1="78" x2="135" y2="35" stroke="#8a5e30" stroke-width="2.5"/>
  <line x1="135" y1="35" x2="150" y2="48" stroke="#8a5e30" stroke-width="2"/>
  <line x1="150" y1="48" x2="150" y2="68" stroke="#d4a359" stroke-dasharray="2 2" stroke-width="1"/>
</svg>`;

export const BLD_DRUID_SANCTUARY_SVG = `
<svg viewBox="0 0 160 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="dsSky" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#142618"/><stop offset="60%" stop-color="#24452a"/><stop offset="100%" stop-color="#0f1f13"/>
    </linearGradient>
    <linearGradient id="dsGlow" cx="80" cy="55" r="30" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#55e691" stop-opacity="0.8"/><stop offset="100%" stop-color="#1a5930" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="160" height="100" rx="4" fill="url(#dsSky)"/>
  <!-- Forest Grove Canopy -->
  <circle cx="25" cy="50" r="28" fill="#132b1a" opacity="0.85"/>
  <circle cx="135" cy="48" r="26" fill="#132b1a" opacity="0.85"/>
  <!-- Magical Essence Glow -->
  <circle cx="80" cy="55" r="28" fill="url(#dsGlow)"/>
  <!-- Glasshouse Conservatory Dome -->
  <path d="M50 75V52C50 35 62 24 80 24C98 24 110 35 110 52V75Z" fill="#1e4d30" stroke="#78cf98" stroke-width="1.5" opacity="0.9"/>
  <!-- Glass Mullions -->
  <line x1="80" y1="24" x2="80" y2="75" stroke="#a4f0be" stroke-width="1.2"/>
  <line x1="50" y1="52" x2="110" y2="52" stroke="#a4f0be" stroke-width="1"/>
  <path d="M60 75C60 44 68 32 80 26C92 32 100 44 100 75" stroke="#78cf98" stroke-width="1"/>
  <!-- Glowing Flora and Sprout Inside -->
  <path d="M80 68V48M80 54C74 50 72 42 76 38C82 40 82 48 80 54M80 54C86 50 88 42 84 38C78 40 78 48 80 54" stroke="#55e691" stroke-width="1.8" stroke-linecap="round"/>
  <!-- Floating Spores / Embers -->
  <circle cx="68" cy="42" r="1.5" fill="#a4f0be"/>
  <circle cx="92" cy="40" r="1.5" fill="#a4f0be"/>
  <circle cx="75" cy="32" r="1.8" fill="#ffffff"/>
</svg>`;

export const BLD_ROYAL_STABLES_SVG = `
<svg viewBox="0 0 160 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="rsSky" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2d1d12"/><stop offset="60%" stop-color="#4d2f19"/><stop offset="100%" stop-color="#1c1109"/>
    </linearGradient>
    <linearGradient id="rsRoof" x1="0" y1="22" x2="0" y2="48" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#8c4723"/><stop offset="100%" stop-color="#4e2510"/>
    </linearGradient>
  </defs>
  <rect width="160" height="100" rx="4" fill="url(#rsSky)"/>
  <!-- Paddock Fences -->
  <line x1="10" y1="76" x2="52" y2="76" stroke="#87532d" stroke-width="2"/>
  <line x1="10" y1="82" x2="52" y2="82" stroke="#87532d" stroke-width="1.5"/>
  <line x1="18" y1="72" x2="18" y2="86" stroke="#523118" stroke-width="2"/>
  <line x1="38" y1="72" x2="38" y2="86" stroke="#523118" stroke-width="2"/>
  <!-- Grand Stable Barn -->
  <polygon points="46,44 80,20 114,44" fill="url(#rsRoof)" stroke="#2b1408" stroke-width="1.5"/>
  <rect x="52" y="44" width="56" height="36" fill="#3d2516" stroke="#221309" stroke-width="1.5"/>
  <!-- Cupola Tower with Weather Vane -->
  <rect x="74" y="14" width="12" height="8" fill="#523118" stroke="#2b1408"/>
  <line x1="80" y1="8" x2="80" y2="14" stroke="#d4a359" stroke-width="1.5"/>
  <!-- Double Arched Barn Doors with Horseshoe -->
  <path d="M68 80V58C68 54 92 54 92 58V80" fill="#24140b" stroke="#754720" stroke-width="1.5"/>
  <path d="M76 49C76 46 84 46 84 49C84 52 76 52 76 49" stroke="#d4a359" stroke-width="2" stroke-linecap="round"/>
  <!-- Noble Steed Silhouette in Paddock -->
  <path d="M26 72C27 67 29 64 34 62C38 61 41 62 43 65C45 68 47 70 48 74" stroke="#d8c5a2" stroke-width="2.5" stroke-linecap="round"/>
</svg>`;

export const BLD_ARCANE_FORGE_SVG = `
<svg viewBox="0 0 160 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="afSky" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2a1410"/><stop offset="60%" stop-color="#4a1812"/><stop offset="100%" stop-color="#190a07"/>
    </linearGradient>
    <radialGradient id="afGlow" cx="80" cy="62" r="30" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ff6b35" stop-opacity="0.9"/><stop offset="60%" stop-color="#d63016" stop-opacity="0.4"/><stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="160" height="100" rx="4" fill="url(#afSky)"/>
  <!-- Forge Stone Architecture -->
  <polygon points="45,45 80,24 115,45" fill="#38302c" stroke="#1d1715" stroke-width="1.5"/>
  <rect x="52" y="45" width="56" height="35" fill="#28221e" stroke="#171210" stroke-width="1.5"/>
  <!-- Chimney with Runic Embers -->
  <rect x="94" y="16" width="12" height="20" fill="#332a26" stroke="#1d1715"/>
  <!-- Molten Fireplace Hearth -->
  <circle cx="80" cy="62" r="26" fill="url(#afGlow)"/>
  <path d="M70 76C68 64 74 54 80 50C86 54 92 64 90 76Z" fill="#ff9f43"/>
  <path d="M74 76C73 68 77 60 80 56C83 60 87 68 86 76Z" fill="#fff275"/>
  <!-- Blacksmith Anvil -->
  <path d="M30 76H46L44 68H48C52 68 54 65 52 63H26C24 65 26 68 30 68H32L30 76Z" fill="#4d5359" stroke="#1c2024" stroke-width="1.2"/>
  <!-- Spark Particles -->
  <circle cx="72" cy="46" r="1.5" fill="#ffbe76"/>
  <circle cx="88" cy="44" r="1.2" fill="#ffbe76"/>
  <circle cx="82" cy="38" r="1.8" fill="#ffffff"/>
  <circle cx="64" cy="52" r="1.2" fill="#ff793f"/>
</svg>`;

export const BLD_WATCH_BASTION_SVG = `
<svg viewBox="0 0 160 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="wbSky" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1c212a"/><stop offset="60%" stop-color="#323b47"/><stop offset="100%" stop-color="#14181f"/>
    </linearGradient>
  </defs>
  <rect width="160" height="100" rx="4" fill="url(#wbSky)"/>
  <!-- Fortress Rampart Walls -->
  <rect x="15" y="55" width="45" height="30" fill="#3f4852" stroke="#20252b" stroke-width="1.5"/>
  <rect x="100" y="55" width="45" height="30" fill="#3f4852" stroke="#20252b" stroke-width="1.5"/>
  <!-- Wall Crenellations -->
  <path d="M15 55V48H23V55H31V48H39V55H47V48H55V55H60" stroke="#20252b" stroke-width="1.5" fill="#4a5561"/>
  <path d="M100 55V48H108V55H116V48H124V55H132V48H140V55H145" stroke="#20252b" stroke-width="1.5" fill="#4a5561"/>
  <!-- Central Great Bastion Tower -->
  <rect x="60" y="32" width="40" height="53" fill="#525d6b" stroke="#242930" stroke-width="1.5"/>
  <!-- Tower Battlements -->
  <path d="M57 32V24H65V29H73V24H81V29H89V24H97V29H103V32" stroke="#242930" stroke-width="1.5" fill="#626f80"/>
  <!-- Portcullis Gate Arch -->
  <path d="M72 85V68C72 63 88 63 88 68V85" fill="#1b1e22" stroke="#8c6835" stroke-width="1.5"/>
  <!-- Portcullis Grate -->
  <line x1="76" y1="65" x2="76" y2="85" stroke="#4a5561" stroke-width="1"/>
  <line x1="80" y1="63" x2="80" y2="85" stroke="#4a5561" stroke-width="1"/>
  <line x1="84" y1="65" x2="84" y2="85" stroke="#4a5561" stroke-width="1"/>
  <!-- Fluttering Red Banner -->
  <line x1="80" y1="12" x2="80" y2="24" stroke="#d4a359" stroke-width="1.5"/>
  <polygon points="80,12 96,16 80,20" fill="#9e2a2b"/>
</svg>`;

export const BLD_GRAND_TAVERN_SVG = `
<svg viewBox="0 0 160 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="gtSky" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2a1e16"/><stop offset="60%" stop-color="#473121"/><stop offset="100%" stop-color="#1a120c"/>
    </linearGradient>
    <linearGradient id="gtRoof" x1="0" y1="20" x2="0" y2="50" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#994d26"/><stop offset="100%" stop-color="#542813"/>
    </linearGradient>
  </defs>
  <rect width="160" height="100" rx="4" fill="url(#gtSky)"/>
  <!-- Warm Lantern Glow in Windows -->
  <polygon points="40,46 80,18 120,46" fill="url(#gtRoof)" stroke="#2b1408" stroke-width="1.5"/>
  <rect x="48" y="46" width="64" height="38" fill="#422919" stroke="#1f120a" stroke-width="1.5"/>
  <!-- Half-Timbered Beams -->
  <line x1="48" y1="60" x2="112" y2="60" stroke="#221309" stroke-width="1.5"/>
  <line x1="62" y1="46" x2="62" y2="84" stroke="#221309" stroke-width="1.5"/>
  <line x1="98" y1="46" x2="98" y2="84" stroke="#221309" stroke-width="1.5"/>
  <!-- Glowing Leaded Windows -->
  <rect x="52" y="64" width="8" height="12" fill="#ffd369" stroke="#2b1408"/>
  <rect x="100" y="64" width="8" height="12" fill="#ffd369" stroke="#2b1408"/>
  <!-- Arched Oak Tavern Door -->
  <path d="M74 84V66C74 62 86 62 86 66V84" fill="#2b1408" stroke="#d4a359" stroke-width="1"/>
  <!-- Hanging Ale Tankard Sign -->
  <line x1="112" y1="52" x2="124" y2="52" stroke="#d4a359" stroke-width="1.2"/>
  <rect x="118" y="54" width="8" height="8" rx="1" fill="#c48a35" stroke="#542813"/>
  <!-- Ale Barrel on Porch -->
  <ellipse cx="34" cy="78" rx="7" ry="5" fill="#7a4820" stroke="#331c0b"/>
  <line x1="27" y1="78" x2="41" y2="78" stroke="#1a0d05" stroke-width="1"/>
</svg>`;

export const BLD_MONUMENT_SVG = `
<svg viewBox="0 0 160 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="moSky" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#241b12"/><stop offset="60%" stop-color="#4d3720"/><stop offset="100%" stop-color="#17110a"/>
    </linearGradient>
    <radialGradient id="moSun" cx="80" cy="30" r="38" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffeaa6" stop-opacity="0.9"/><stop offset="50%" stop-color="#d4a359" stop-opacity="0.4"/><stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="160" height="100" rx="4" fill="url(#moSky)"/>
  <!-- Golden Aura of the Order of Silence -->
  <circle cx="80" cy="32" r="32" fill="url(#moSun)"/>
  <!-- Stepped Marble Plinth Base -->
  <rect x="42" y="82" width="76" height="6" fill="#4d443b" stroke="#211d18" stroke-width="1.2"/>
  <rect x="52" y="76" width="56" height="6" fill="#665b50" stroke="#211d18" stroke-width="1.2"/>
  <rect x="62" y="70" width="36" height="6" fill="#807365" stroke="#211d18" stroke-width="1.2"/>
  <!-- Great Ember Obelisk Spire -->
  <polygon points="72,70 77,18 80,12 83,18 88,70" fill="#d4a359" stroke="#7a5420" stroke-width="1.5"/>
  <polygon points="77,70 80,18 83,70" fill="#fff0b8"/>
  <!-- Sunburst Finial at Apex -->
  <circle cx="80" cy="12" r="3.5" fill="#ffffff" stroke="#d4a359" stroke-width="1"/>
  <!-- Flanking Torch Braziers -->
  <rect x="36" y="68" width="6" height="14" fill="#3b322a"/>
  <circle cx="39" cy="65" r="4" fill="#ff763b"/>
  <rect x="118" y="68" width="6" height="14" fill="#3b322a"/>
  <circle cx="121" cy="65" r="4" fill="#ff763b"/>
</svg>`;

export const BLD_EMBER_FARM_SVG = `
<svg viewBox="0 0 160 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="efSky" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2b2314"/><stop offset="60%" stop-color="#4a3b1e"/><stop offset="100%" stop-color="#1a150b"/>
    </linearGradient>
  </defs>
  <rect width="160" height="100" rx="4" fill="url(#efSky)"/>
  <!-- Rolling Meadow Pasture -->
  <ellipse cx="80" cy="98" rx="90" ry="24" fill="#33421e"/>
  <!-- Rustic Red Barn House -->
  <polygon points="36,48 66,26 96,48" fill="#7a2a22" stroke="#2b0e0a" stroke-width="1.5"/>
  <rect x="42" y="48" width="48" height="32" fill="#5c1f19" stroke="#240c09" stroke-width="1.5"/>
  <!-- Barn Door with White Cross-Brace -->
  <rect x="56" y="58" width="20" height="22" fill="#2b0e0a"/>
  <line x1="56" y1="58" x2="76" y2="80" stroke="#c4a572" stroke-width="1.5"/>
  <line x1="76" y1="58" x2="56" y2="80" stroke="#c4a572" stroke-width="1.5"/>
  <!-- Golden Haystacks in Paddock -->
  <ellipse cx="122" cy="74" rx="16" ry="12" fill="#c49b39" stroke="#634c14" stroke-width="1.2"/>
  <ellipse cx="122" cy="66" rx="11" ry="8" fill="#e0b84f"/>
  <ellipse cx="122" cy="60" rx="6" ry="4" fill="#fadc7a"/>
  <!-- Split-Rail Wooden Fence -->
  <line x1="96" y1="74" x2="152" y2="74" stroke="#75502c" stroke-width="1.8"/>
  <line x1="96" y1="80" x2="152" y2="80" stroke="#75502c" stroke-width="1.5"/>
  <line x1="106" y1="70" x2="106" y2="84" stroke="#4a3017" stroke-width="2"/>
  <line x1="140" y1="70" x2="140" y2="84" stroke="#4a3017" stroke-width="2"/>
</svg>`;

export const BLD_EMBER_PLANTATION_SVG = `
<svg viewBox="0 0 160 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="epSky" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1f2818"/><stop offset="60%" stop-color="#3b4a2a"/><stop offset="100%" stop-color="#141c10"/>
    </linearGradient>
  </defs>
  <rect width="160" height="100" rx="4" fill="url(#epSky)"/>
  <!-- Terraced Vine Hills -->
  <ellipse cx="40" cy="95" rx="70" ry="24" fill="#2d3f1f"/>
  <ellipse cx="120" cy="95" rx="65" ry="22" fill="#243319"/>
  <!-- Plantation Farmhouse Estate -->
  <polygon points="70,44 98,24 126,44" fill="#5e442c" stroke="#241a10" stroke-width="1.5"/>
  <rect x="76" y="44" width="44" height="30" fill="#45311f" stroke="#1f160e" stroke-width="1.5"/>
  <!-- Vineyard Trellis Rows in Foreground -->
  <line x1="16" y1="76" x2="64" y2="76" stroke="#876136" stroke-width="1.8"/>
  <line x1="16" y1="68" x2="64" y2="68" stroke="#876136" stroke-width="1.5"/>
  <line x1="22" y1="64" x2="22" y2="82" stroke="#52391c" stroke-width="2"/>
  <line x1="40" y1="64" x2="40" y2="82" stroke="#52391c" stroke-width="2"/>
  <line x1="58" y1="64" x2="58" y2="82" stroke="#52391c" stroke-width="2"/>
  <!-- Grape Vine Bunches -->
  <circle cx="26" cy="72" r="3" fill="#6f328a"/>
  <circle cx="44" cy="72" r="3" fill="#6f328a"/>
  <circle cx="50" cy="71" r="2.5" fill="#4d822b"/>
</svg>`;

export const BLD_ORCHARD_SVG = `
<svg viewBox="0 0 160 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="ocSky" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#242b1a"/><stop offset="60%" stop-color="#424c29"/><stop offset="100%" stop-color="#171e11"/>
    </linearGradient>
  </defs>
  <rect width="160" height="100" rx="4" fill="url(#ocSky)"/>
  <!-- Rolling Sunlit Meadow -->
  <ellipse cx="80" cy="94" rx="95" ry="24" fill="#384c20"/>
  <!-- Apple Trees with Full Crown Foliage -->
  <!-- Left Tree -->
  <rect x="36" y="56" width="8" height="24" fill="#4f331b"/>
  <circle cx="40" cy="46" r="22" fill="#2d5e23"/>
  <circle cx="32" cy="42" r="3" fill="#e03e3e"/>
  <circle cx="46" cy="38" r="3" fill="#e03e3e"/>
  <circle cx="48" cy="50" r="3" fill="#f05454"/>
  <!-- Right Tree -->
  <rect x="114" y="54" width="9" height="26" fill="#4f331b"/>
  <circle cx="118" cy="42" r="24" fill="#356e29"/>
  <circle cx="110" cy="38" r="3.2" fill="#e03e3e"/>
  <circle cx="124" cy="35" r="3.2" fill="#ffd13b"/>
  <circle cx="126" cy="47" r="3" fill="#e03e3e"/>
  <!-- Center Small Shed -->
  <polygon points="70,58 80,48 90,58" fill="#6b4522" stroke="#291809" stroke-width="1.2"/>
  <rect x="73" y="58" width="14" height="18" fill="#4a2e15" stroke="#291809"/>
  <!-- Woven Apple Baskets -->
  <ellipse cx="60" cy="78" rx="6" ry="4" fill="#996a36" stroke="#473016"/>
  <circle cx="60" cy="76" r="2" fill="#e03e3e"/>
</svg>`;

export const BLD_HERB_GARDEN_SVG = `
<svg viewBox="0 0 160 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="hgSky" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1d261e"/><stop offset="60%" stop-color="#2d4231"/><stop offset="100%" stop-color="#121c13"/>
    </linearGradient>
  </defs>
  <rect width="160" height="100" rx="4" fill="url(#hgSky)"/>
  <!-- Raised Wooden Garden Beds -->
  <polygon points="20,62 70,52 90,62 38,72" fill="#523924" stroke="#26190e" stroke-width="1.2"/>
  <polygon points="20,62 38,72 38,78 20,68" fill="#382516" stroke="#26190e"/>
  <polygon points="38,72 90,62 90,68 38,78" fill="#422d1b" stroke="#26190e"/>
  <!-- Herb Sprigs & Lavender Tufts -->
  <path d="M35 58C34 50 38 45 42 42C44 48 40 54 35 58Z" fill="#7d529e"/>
  <path d="M50 56C49 46 54 40 60 38C62 44 57 52 50 56Z" fill="#8e62b0"/>
  <path d="M68 54C67 44 72 38 78 35C80 42 75 50 68 54Z" fill="#7d529e"/>
  <!-- Chamomile & Green Herbs -->
  <circle cx="48" cy="62" r="3.5" fill="#468735"/>
  <circle cx="62" cy="60" r="3.5" fill="#529e3e"/>
  <circle cx="75" cy="58" r="3.5" fill="#468735"/>
  <!-- Herbalist Drying Rack & Alembic Flask -->
  <line x1="110" y1="76" x2="148" y2="76" stroke="#6b4c27" stroke-width="2"/>
  <line x1="116" y1="52" x2="116" y2="80" stroke="#473016" stroke-width="2"/>
  <line x1="142" y1="52" x2="142" y2="80" stroke="#473016" stroke-width="2"/>
  <line x1="116" y1="56" x2="142" y2="56" stroke="#d4a359" stroke-width="1"/>
  <!-- Hanging Dried Herbs Bundles -->
  <path d="M122 56V66M129 56V68M136 56V65" stroke="#759942" stroke-width="2" stroke-linecap="round"/>
</svg>`;

// ============================================================================
// DEFENSE & TERRITORY VIGNETTES
// ============================================================================

export const DEFENSE_TOWER_SVG = `
<svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="dtSky" x1="0" y1="0" x2="0" y2="120" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2d3642"/><stop offset="100%" stop-color="#14181f"/>
    </linearGradient>
    <linearGradient id="dtStone" x1="0" y1="20" x2="0" y2="110" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#7a8899"/><stop offset="100%" stop-color="#3b444f"/>
    </linearGradient>
  </defs>
  <rect width="120" height="120" rx="4" fill="url(#dtSky)"/>
  <!-- Curtain Wall -->
  <rect x="0" y="70" width="120" height="46" fill="#424c57" stroke="#1d2229" stroke-width="1.5"/>
  <path d="M0 70V60H16V70H32V60H48V70" stroke="#1d2229" stroke-width="1.5" fill="#4e5b69"/>
  <!-- Tower Structure -->
  <rect x="42" y="32" width="56" height="84" fill="url(#dtStone)" stroke="#1d2229" stroke-width="1.5"/>
  <!-- Machicolations and Battlements -->
  <path d="M38 32V20H50V26H62V20H74V26H86V20H98V26H102V32" stroke="#1d2229" stroke-width="1.5" fill="#586675"/>
  <!-- Arrow Slit Loop -->
  <rect x="68" y="44" width="4" height="16" rx="2" fill="#14181f"/>
  <rect x="68" y="72" width="4" height="16" rx="2" fill="#14181f"/>
  <!-- Watchman Red Pennant -->
  <line x1="70" y1="6" x2="70" y2="20" stroke="#d4a359" stroke-width="1.8"/>
  <polygon points="70,6 92,11 70,16" fill="#a82824"/>
</svg>`;

export const TERRITORY_MINIMAP_SVG = `
<svg viewBox="0 0 140 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="mapGlow" cx="65" cy="50" r="45" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#543717"/><stop offset="70%" stop-color="#2d1c0b"/><stop offset="100%" stop-color="#140c05"/>
    </radialGradient>
    <linearGradient id="riverGrad" x1="10" y1="20" x2="130" y2="85" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#3d6b8c"/><stop offset="100%" stop-color="#213d52"/>
    </linearGradient>
  </defs>
  <!-- Parchment Map Background -->
  <rect width="140" height="100" rx="4" fill="url(#mapGlow)"/>
  <!-- Topographic Contour Lines -->
  <path d="M15 30C35 22 65 24 85 18C105 12 125 22 135 35" stroke="#755228" stroke-width="0.8" opacity="0.6"/>
  <path d="M10 65C30 55 55 60 75 52C100 44 120 58 135 70" stroke="#755228" stroke-width="0.8" opacity="0.6"/>
  <!-- Hallstein Territory Boundary (Glowing Gold) -->
  <path d="M25 45L45 28L80 25L110 35L120 60L95 78L55 80L30 68Z" fill="#66441b" fill-opacity="0.35" stroke="#ffd87a" stroke-width="1.8" stroke-dasharray="4 2"/>
  <!-- River Whispers Thread -->
  <path d="M12 25C30 35 48 48 65 52C82 56 105 68 128 85" stroke="url(#riverGrad)" stroke-width="2.5" stroke-linecap="round" opacity="0.75"/>
  <!-- Capital Citadel Crest Shield -->
  <g transform="translate(62, 42)">
    <path d="M0 0H16L18 10L8 18L-2 10Z" fill="#801914" stroke="#ffd87a" stroke-width="1.2"/>
    <!-- Tiny Crown inside crest -->
    <path d="M2 7L4 4L8 6L12 4L14 7Z" fill="#ffd87a"/>
  </g>
</svg>`;

// ============================================================================
// BUILDINGS MANAGEMENT TAB ACTION ICONS (Step 3)
// ============================================================================

export const ICON_VIEW_3D_SVG = `
<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.5"/>
  <circle cx="10" cy="10" r="3" fill="currentColor"/>
  <line x1="10" y1="1" x2="10" y2="4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="10" y1="16" x2="10" y2="19" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="1" y1="10" x2="4" y2="10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="16" y1="10" x2="19" y2="10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

export const ICON_WORKSHOP_SVG = `
<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 16L9 11M6 14L8 16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M12 4L16 8L14 10L10 6L12 4Z" fill="currentColor" stroke="#331806" stroke-width="0.8"/>
  <path d="M10 6L8 8L12 12L14 10" stroke="currentColor" stroke-width="1.5"/>
</svg>`;

export const ICON_UPGRADE_HAMMER_SVG = `
<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M3 17L10 10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  <rect x="9" y="4" width="7" height="6" rx="1.5" transform="rotate(45 9 4)" fill="currentColor" stroke="#221004" stroke-width="1"/>
  <path d="M14 9L17 6" stroke="#ffeaa6" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

export const ICON_MASTERWORK_STAR_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="starGold" cx="12" cy="12" r="10" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#fff4b8"/>
      <stop offset="60%" stop-color="#ffd700"/>
      <stop offset="100%" stop-color="#b8860b"/>
    </radialGradient>
  </defs>
  <polygon points="12,2 14.5,8.5 21,9.5 16,14 17.5,20.5 12,17 6.5,20.5 8,14 3,9.5 9.5,8.5" fill="url(#starGold)" stroke="#66460e" stroke-width="1.2"/>
  <circle cx="12" cy="12" r="3" fill="#ffeaa6"/>
</svg>`;

export const RATION_BOWL_MEAGER_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 14C4 22 10 26 16 26C22 26 28 22 28 14H4Z" fill="#7a4b2a" stroke="#4a2810" stroke-width="1.5"/>
  <ellipse cx="16" cy="14" rx="12" ry="4" fill="#543218" stroke="#331808" stroke-width="1.5"/>
  <ellipse cx="16" cy="14" rx="9" ry="2.5" fill="#8c5832"/>
</svg>`;

export const RATION_BOWL_STANDARD_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 13C4 23 10 27 16 27C22 27 28 23 28 13H4Z" fill="url(#bowlGoldGrad)" stroke="#664719" stroke-width="1.5"/>
  <ellipse cx="16" cy="13" rx="12" ry="4.5" fill="#d49b38" stroke="#8c5d18" stroke-width="1.5"/>
  <ellipse cx="16" cy="13" rx="9.5" ry="3" fill="#f0c058"/>
  <defs>
    <linearGradient id="bowlGoldGrad" x1="16" y1="13" x2="16" y2="27" gradientUnits="userSpaceOnUse">
      <stop stop-color="#c98a28"/>
      <stop offset="1" stop-color="#6e440e"/>
    </linearGradient>
  </defs>
</svg>`;

export const RATION_FEAST_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="16" cy="24" rx="14" ry="4" fill="#a87e38" stroke="#5a3d12" stroke-width="1.5"/>
  <ellipse cx="16" cy="23" rx="12" ry="3" fill="#ffd87a"/>
  <path d="M9 20C9 14 13 11 17 11C21 11 23 13 23 17C23 21 21 21 17 21C13 21 9 22 9 20Z" fill="#b85d19" stroke="#5a2305" stroke-width="1.2"/>
  <circle cx="21" cy="14" r="2.5" fill="#e88938"/>
  <path d="M23 14L27 12" stroke="#f1dfbc" stroke-width="2" stroke-linecap="round"/>
</svg>`;

export const CLOCK_SUN_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="12" cy="12" r="5" fill="#ffd87a" stroke="#7a4d10" stroke-width="1.2"/>
  <path d="M12 2V5M12 19V22M2 12H5M19 12H22M4.93 4.93L7.05 7.05M16.95 16.95L19.07 19.07M4.93 19.07L7.05 16.95M16.95 7.05L19.07 4.93" stroke="#ffd87a" stroke-width="1.4" stroke-linecap="round"/>
</svg>`;

export const CLOCK_MOON_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" fill="#aed6f1" stroke="#2874a6" stroke-width="1.2"/>
  <circle cx="16.5" cy="8.5" r="1" fill="#ffffff"/>
  <circle cx="14" cy="14" r="0.8" fill="#ffd87a"/>
</svg>`;

export const ICON_HOURGLASS_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M6 3H18M6 21H18M7 3V7L10.5 12L7 17V21M17 3V7L13.5 12L17 17V21" stroke="#ffd87a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M9 18H15L12 14.5L9 18Z" fill="#ffd87a"/>
</svg>`;

export const ICON_CHEST_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="3" y="6" width="18" height="14" rx="2" stroke="#ffd87a" stroke-width="1.5"/>
  <path d="M3 11H21" stroke="#ffd87a" stroke-width="1.5"/>
  <circle cx="12" cy="11" r="1.5" fill="#ffd87a"/>
</svg>`;

export const ICON_FEED_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M12 2C12 2 13 6 11 9C9 12 5 13 5 13C5 13 8 15 12 14C16 13 19 9 19 9C19 9 15 8 13 5C12 3.5 12 2 12 2Z" fill="#ffd87a" stroke="#875618" stroke-width="1.2"/>
  <path d="M7 17C7 17 9 19 12 22C15 19 17 17 17 17" stroke="#ffd87a" stroke-width="1.6" stroke-linecap="round"/>
  <circle cx="12" cy="10" r="1.5" fill="#ffefa8"/>
</svg>`;

export const ICON_PET_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M12 21.35L10.55 20.03C5.4 15.36 2 12.28 2 8.5C2 5.42 4.42 3 7.5 3C9.24 3 10.91 3.81 12 5.09C13.09 3.81 14.76 3 16.5 3C19.58 3 22 5.42 22 8.5C22 12.28 18.6 15.36 13.45 20.04L12 21.35Z" fill="#ff7675" stroke="#962828" stroke-width="1.2"/>
  <path d="M12 8C11 6 9.5 5 7.5 5" stroke="#ffcccc" stroke-width="1.2" stroke-linecap="round"/>
</svg>`;

export const ICON_MOUNT_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M7 4C5 7 4 11 5 16C6 19 9 21 12 21C15 21 18 19 19 16C20 11 19 7 17 4H14V9H10V4H7Z" fill="#c98a28" stroke="#ffd87a" stroke-width="1.4" stroke-linejoin="round"/>
  <circle cx="7" cy="16" r="1" fill="#fff"/>
  <circle cx="17" cy="16" r="1" fill="#fff"/>
  <circle cx="9" cy="19" r="1" fill="#fff"/>
  <circle cx="15" cy="19" r="1" fill="#fff"/>
</svg>`;

export const ICON_STABLES_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M3 21H21M4 21V9L12 3L20 9V21M9 21V13H15V21" stroke="#ffd87a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="12" cy="8" r="1.5" fill="#ffd87a"/>
</svg>`;

export const ICON_HUNT_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 20L20 4M20 4H14M20 4V10" stroke="#ff6b6b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M19 13C17 19 11 20 5 19C4 13 5 7 11 5" stroke="#ffd87a" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="12" cy="12" r="3" stroke="#ff6b6b" stroke-width="1.2" stroke-dasharray="2 2"/>
</svg>`;

export const ICON_MEAT_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M8 5C5 8 4 13 8 17C12 21 17 20 19 16C21 12 20 7 16 5C13 3 10 3 8 5Z" fill="#c0392b" stroke="#781d14" stroke-width="1.3"/>
  <circle cx="13" cy="11" r="3" fill="#ecf0f1" stroke="#bdc3c7" stroke-width="1"/>
</svg>`;

export const ICON_HIDE_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M8 3L4 6L6 11L3 17L7 21L12 19L17 21L21 17L18 11L20 6L16 3L12 5L8 3Z" fill="#a06020" stroke="#ffd87a" stroke-width="1.2" stroke-linejoin="round"/>
</svg>`;

// =============================================================================
// DEFENSE SYSTEM ICONS (Sub-tabs, KPIs, Doctrines, Facilities & Actions)
// =============================================================================

export const DEFENSE_SUBTAB_OVERVIEW_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 21V9L6 7V4H9V7L12 4L15 7V4H18V7L20 9V21H4Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M10 21V14H14V21" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
  <rect x="7" y="10" width="2" height="3" rx="0.5" fill="currentColor"/>
  <rect x="15" y="10" width="2" height="3" rx="0.5" fill="currentColor"/>
</svg>`;

export const DEFENSE_SUBTAB_GARRISON_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="12" cy="7" r="3" stroke="currentColor" stroke-width="1.5"/>
  <path d="M6 20V17C6 14.8 8.7 13 12 13C15.3 13 18 14.8 18 17V20" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="5" cy="9" r="2" stroke="currentColor" stroke-width="1.2"/>
  <path d="M2 19V17C2 15.3 3.5 14 5 13.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
  <circle cx="19" cy="9" r="2" stroke="currentColor" stroke-width="1.2"/>
  <path d="M22 19V17C22 15.3 20.5 14 19 13.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
</svg>`;

export const DEFENSE_SUBTAB_FACILITIES_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M3 20V8L5 6V4H7V6H9V4H11V8H13V4H15V6H17V4H19V6L21 8V20H3Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M9 20V13C9 11.3 15 11.3 15 13V20" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
  <line x1="3" y1="12" x2="21" y2="12" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2"/>
</svg>`;

export const DEFENSE_SUBTAB_THREATS_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M6 4L9 11L7 20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M12 3L13.5 11L12.5 21" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M18 4L16.5 11L18 20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const DEFENSE_SUBTAB_REACTIONS_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z" stroke="currentColor" stroke-width="1.5"/>
  <path d="M19.4 15A1.65 1.65 0 0 0 19.73 16.82L20.1 17.26A2 2 0 1 1 17.27 20.09L16.83 19.72A1.65 1.65 0 0 0 15 19.39A1.65 1.65 0 0 0 13.88 20.91V21.5A2 2 0 1 1 9.88 21.5V20.91A1.65 1.65 0 0 0 8.76 19.39A1.65 1.65 0 0 0 6.94 19.72L6.5 20.09A2 2 0 1 1 3.67 17.26L4.04 16.82A1.65 1.65 0 0 0 3.72 15A1.65 1.65 0 0 0 2.2 13.88H1.61A2 2 0 1 1 1.61 9.88H2.2A1.65 1.65 0 0 0 3.72 8.76A1.65 1.65 0 0 0 3.39 6.94L3.02 6.5A2 2 0 1 1 5.85 3.67L6.29 4.04A1.65 1.65 0 0 0 8.11 3.72A1.65 1.65 0 0 0 9.23 2.2V1.61A2 2 0 1 1 13.23 1.61V2.2A1.65 1.65 0 0 0 14.35 3.72A1.65 1.65 0 0 0 16.17 3.39L16.61 3.02A2 2 0 1 1 19.44 5.85L19.07 6.29A1.65 1.65 0 0 0 19.4 8.11A1.65 1.65 0 0 0 20.92 9.23H21.51A2 2 0 1 1 21.51 13.23H20.92A1.65 1.65 0 0 0 19.4 15Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const DEFENSE_INFO_CIRCLE_SVG = `
<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="1.3" opacity="0.75"/>
  <line x1="10" y1="9" x2="10" y2="14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="10" cy="6.2" r="1" fill="currentColor"/>
</svg>`;

export const DEFENSE_SWORDS_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M5 19L9 15M9 15L19 5L20 8L16 12L9 15ZM9 15L6 18M3 21L5 19" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M19 19L15 15M15 15L5 5L4 8L8 12L15 15ZM15 15L18 18M21 21L19 19" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const DEFENSE_SKULL_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M12 2C7.58 2 4 5.58 4 10C4 13.4 6.1 16.3 9 17.5V20C9 20.55 9.45 21 10 21H14C14.55 21 15 20.55 15 20V17.5C17.9 16.3 20 13.4 20 10C20 5.58 16.42 2 12 2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
  <circle cx="9" cy="10" r="1.8" fill="currentColor"/>
  <circle cx="15" cy="10" r="1.8" fill="currentColor"/>
  <path d="M11 14L12 13L13 14" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
  <line x1="11" y1="18" x2="11" y2="21" stroke="currentColor" stroke-width="1.2"/>
  <line x1="13" y1="18" x2="13" y2="21" stroke="currentColor" stroke-width="1.2"/>
</svg>`;

export const DEFENSE_PAW_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M12 12.5C9.5 12.5 7.5 14.5 8 18C8.5 21.5 11 22 12 22C13 22 15.5 21.5 16 18C16.5 14.5 14.5 12.5 12 12.5Z" fill="currentColor"/>
  <circle cx="6" cy="11.5" r="2.2" fill="currentColor"/>
  <circle cx="10" cy="7.5" r="2.2" fill="currentColor"/>
  <circle cx="14" cy="7.5" r="2.2" fill="currentColor"/>
  <circle cx="18" cy="11.5" r="2.2" fill="currentColor"/>
</svg>`;

export const DEFENSE_SCALES_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <line x1="12" y1="3" x2="12" y2="21" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="4" y1="7" x2="20" y2="7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M4 7L2 14C2 15.5 4 16 5 16C6 16 8 15.5 8 14L6 7" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M18 7L16 14C16 15.5 18 16 19 16C20 16 22 15.5 22 14L20 7" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M8 21H16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

export const DEFENSE_FORTRESS_WALL_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 21V6L6 4H8V6H10V4H12V6H14V4H16V6H18L20 6V21H4Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M9 21V15C9 13.5 15 13.5 15 15V21" stroke="currentColor" stroke-width="1.5"/>
  <line x1="4" y1="11" x2="20" y2="11" stroke="currentColor" stroke-width="1.2"/>
</svg>`;

export const DEFENSE_SPYGLASS_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 18L10 12L12 14L6 20L4 18Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M9.5 12.5L14.5 7.5L16.5 9.5L11.5 14.5" stroke="currentColor" stroke-width="1.4"/>
  <path d="M14 8L18 4L21 7L17 11L14 8Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
</svg>`;

export const DEFENSE_LIGHTNING_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M13 2L4 14H12L11 22L20 10H12L13 2Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" fill="currentColor" fill-opacity="0.15"/>
</svg>`;

export const DEFENSE_DRILL_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M14.5 17.5L3 6V3H6L17.5 14.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M13 19L19 13M16 16L21 21" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M9.5 17.5L21 6V3H18L6.5 14.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M11 19L5 13M8 16L3 21" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;

export const DEFENSE_PORTCULLIS_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="4" y="4" width="16" height="17" rx="1" stroke="currentColor" stroke-width="1.5"/>
  <line x1="8" y1="4" x2="8" y2="21" stroke="currentColor" stroke-width="1.3"/>
  <line x1="12" y1="4" x2="12" y2="21" stroke="currentColor" stroke-width="1.3"/>
  <line x1="16" y1="4" x2="16" y2="21" stroke="currentColor" stroke-width="1.3"/>
  <line x1="4" y1="9" x2="20" y2="9" stroke="currentColor" stroke-width="1.3"/>
  <line x1="4" y1="14" x2="20" y2="14" stroke="currentColor" stroke-width="1.3"/>
  <path d="M7 21L8 23L9 21M11 21L12 23L13 21M15 21L16 23L17 21" stroke="currentColor" stroke-width="1.2"/>
</svg>`;

export const DEFENSE_DOG_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 18V13L7 10L9 5L12 8L15 7L16 10L20 12V18H17V15H14V18H10V15H7V18H4Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
  <circle cx="8" cy="8" r="1" fill="currentColor"/>
  <path d="M19 12C20.5 11 21 9 20 7" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
</svg>`;

export const DEFENSE_TRAP_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <ellipse cx="12" cy="16" rx="8" ry="4" stroke="currentColor" stroke-width="1.4"/>
  <path d="M5 16L7 9L9 15L11 8L13 15L15 9L17 15L19 16" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>
  <circle cx="12" cy="16" r="2" fill="currentColor"/>
</svg>`;

export const DEFENSE_BRAZIER_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M6 14C6 17.5 8.7 20 12 20C15.3 20 18 17.5 18 14H6Z" stroke="currentColor" stroke-width="1.4"/>
  <path d="M8 20L6 23M16 20L18 23" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M12 4C10 7 8 8 8 11C8 13.2 9.8 14 12 14C14.2 14 16 13.2 16 11C16 8 14 7 12 4Z" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.3"/>
</svg>`;

export const DEFENSE_SCROLL_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M19 17V5C19 3.9 18.1 3 17 3H6C4.9 3 4 3.9 4 5V19C4 20.1 4.9 21 6 21H18C19.1 21 20 20.1 20 19V17H19Z" stroke="currentColor" stroke-width="1.4"/>
  <path d="M8 7H15M8 11H15M8 15H12" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
</svg>`;

export const DEFENSE_STATUS_CHECK_SVG = `
<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="10" cy="10" r="8" stroke="#2ecc71" stroke-width="1.5"/>
  <path d="M6.5 10L9 12.5L14 7" stroke="#2ecc71" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const DEFENSE_STATUS_ALERT_SVG = `
<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M10 3L18 17H2L10 3Z" stroke="#f39c12" stroke-width="1.5" stroke-linejoin="round"/>
  <line x1="10" y1="8" x2="10" y2="12" stroke="#f39c12" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="10" cy="14.5" r="0.9" fill="#f39c12"/>
</svg>`;

export const DEFENSE_STATUS_LOSS_SVG = `
<svg viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="10" cy="10" r="8" stroke="#e74c3c" stroke-width="1.5"/>
  <path d="M7 7L13 13M13 7L7 13" stroke="#e74c3c" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;

export const DEFENSE_UNIT_GUARD_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="12" cy="12" r="10" fill="#20150f" stroke="#a8783e" stroke-width="1.2"/>
  <path d="M8 8C8 5.8 9.8 4 12 4C14.2 4 16 5.8 16 8V11H8V8Z" fill="#3a271b" stroke="#ffd87a" stroke-width="1.2"/>
  <path d="M12 4V13M9 13H15" stroke="#ffd87a" stroke-width="1.2"/>
  <path d="M7 14L12 19L17 14" stroke="#a8783e" stroke-width="1.2"/>
</svg>`;

export const DEFENSE_UNIT_ARCHER_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="12" cy="12" r="10" fill="#141c14" stroke="#48c774" stroke-width="1.2"/>
  <path d="M6 18C12 18 17 13 17 7" stroke="#2ecc71" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M6 18L17 7" stroke="#ffd87a" stroke-width="1.2" stroke-dasharray="2 2"/>
  <path d="M10 5L18 6L17 14" stroke="#ffd87a" stroke-width="1.4" stroke-linejoin="round"/>
</svg>`;

export const DEFENSE_UNIT_SPECIALIST_SVG = `
<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="12" cy="12" r="10" fill="#191322" stroke="#9b59b6" stroke-width="1.2"/>
  <polygon points="12,4 14.5,9.5 20,10.3 16,14.2 17,20 12,17.2 7,20 8,14.2 4,10.3 9.5,9.5" fill="#582a72" stroke="#e0b0ff" stroke-width="1.2"/>
  <circle cx="12" cy="12" r="2" fill="#ffd87a"/>
</svg>`;

export const DEFENSE_ARMOR_LEATHER_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M10 6L6 9L8 16L9 26H23L24 16L26 9L22 6L16 9L10 6Z" fill="#5a3922" stroke="#a8783e" stroke-width="1.4" stroke-linejoin="round"/>
  <line x1="16" y1="9" x2="16" y2="26" stroke="#331e10" stroke-width="1.5"/>
  <circle cx="12" cy="14" r="1" fill="#ffd87a"/>
  <circle cx="20" cy="14" r="1" fill="#ffd87a"/>
  <circle cx="12" cy="20" r="1" fill="#ffd87a"/>
  <circle cx="20" cy="20" r="1" fill="#ffd87a"/>
</svg>`;

export const DEFENSE_ARMOR_IRON_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M10 5L5 9L7 17L9 27H23L25 17L27 9L22 5L16 8L10 5Z" fill="#4a5568" stroke="#cbd5e0" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M12 9C12 12 16 14 16 14C16 14 20 12 20 9" stroke="#ffd87a" stroke-width="1.2"/>
  <path d="M13 18L16 15L19 18L16 23L13 18Z" fill="#2d3748" stroke="#ffd87a" stroke-width="1.2"/>
</svg>`;

export const DEFENSE_ARMOR_RUNE_SVG = `
<svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M10 5L5 9L7 17L9 27H23L25 17L27 9L22 5L16 8L10 5Z" fill="#2c1a32" stroke="#e0aaff" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M16 7V25M11 13L21 21M21 13L11 21" stroke="#ff4757" stroke-width="1.2" stroke-linecap="round"/>
  <circle cx="16" cy="16" r="3.5" fill="#3a1c47" stroke="#ffd87a" stroke-width="1.3"/>
</svg>`;






