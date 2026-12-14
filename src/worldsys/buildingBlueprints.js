// Blueprint Catalog & Modular 3D Kit Composer for the Emberwild 3D Building System ("Zitadelle & Weiler").
// Uses authentic 3D meshes from env_town.glb, env_fields.glb, and env_props.glb, plus pure vector SVG icons.
import * as THREE from 'three';
import { permitted } from '../data/campaign.js';
import { G } from '../core/G.js';
import { cloneNode, PROPS_GLB, TOWN_GLB } from './common.js';
import { buildCustomBlueprintMeshes, buildMergedHouse } from '../workshop/buildingAssembly.js';
import { lampLights } from '../workshop/lamps.js';

export const FIELDS_GLB = 'assets/models/env_fields.glb';

// ---------------------------------------------------------------------------
// PURE VECTOR SVG ICONS (Dark-Fantasy Medieval Aesthetic — Zero Emojis)
// ---------------------------------------------------------------------------
export const BLUEPRINT_SVGS = {
  cat_citadel: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 20h20M4 20V9l3-4 3 4v11M14 20V9l3-4 3 4v11M9 20V12h6v8" fill="rgba(243,201,105,0.18)"/><path d="M10 4h4v3h-4z"/></svg>`,
  cat_housing: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z" fill="rgba(243,201,105,0.15)"/><path d="M9 21v-6h6v6"/></svg>`,
  cat_production: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" fill="rgba(243,201,105,0.15)"/></svg>`,
  cat_defense: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="rgba(243,201,105,0.15)"/><path d="M12 7v9M8.5 10.5h7"/></svg>`,
  cat_decor: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22v-8M7 8a5 5 0 0 1 10 0c0 4-5 8-5 8s-5-4-5-8z" fill="rgba(243,201,105,0.18)"/><path d="M12 14c-2-2-2-4 0-6"/></svg>`,
  cat_sanctuary: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12 2 15.5 9 22 12 15.5 15 12 22 8.5 15 2 12 8.5 9 12 2" fill="rgba(243,201,105,0.18)"/><circle cx="12" cy="12" r="2.5"/></svg>`,
  cat_husbandry: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 18h16M7 18V8l5-4 5 4v10M10 18v-5h4v5" fill="rgba(243,201,105,0.18)"/><circle cx="12" cy="7" r="1.5" fill="#f0ca78"/></svg>`,
  cat_workshop: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" fill="rgba(243,201,105,0.18)"/><path d="M4 20h4M16 4h4" stroke="#f5cd70"/><circle cx="12" cy="12" r="3" fill="#ffb84d"/></svg>`,

  // Husbandry & Animal Accommodations
  mount_hitch: `<svg viewBox="0 0 32 32" fill="none"><path d="M8 28V10l3-3h2l3 3v18H8z" fill="#4d3520" stroke="#deb464" stroke-width="1.8"/><circle cx="12" cy="8" r="2.5" fill="#ffd878"/><path d="M16 14c4 0 6 3 6 6v8h-6v-8" fill="#38281a" stroke="#deb464" stroke-width="1.6"/><path d="M22 22h6v6h-6z" fill="#42556b" stroke="#70b5ff" stroke-width="1.4"/></svg>`,
  mount_paddock: `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="10" width="24" height="17" rx="2" fill="#2b3b24" stroke="#deb464" stroke-width="1.8"/><path d="M4 16h24M4 22h24M12 10v17M20 10v17" stroke="#c49b4c" stroke-width="1.6"/><path d="M8 6l8-3 8 3v4H8V6z" fill="#4a3622" stroke="#deb464" stroke-width="1.4"/></svg>`,
  mount_stable: `<svg viewBox="0 0 32 32" fill="none"><path d="M3 15L16 4l13 11v14H3V15z" fill="#3e2d1d" stroke="#f0ca78" stroke-width="1.8"/><path d="M10 29v-9h12v9" fill="#231a11" stroke="#dcb464" stroke-width="1.6"/><circle cx="16" cy="11" r="3" fill="#ffb84d"/><path d="M6 18h4M22 18h4" stroke="#dcb464" stroke-width="1.5"/></svg>`,
  pet_doghouse: `<svg viewBox="0 0 32 32" fill="none"><path d="M5 16L16 6l11 10v12H5V16z" fill="#4a321e" stroke="#e8c070" stroke-width="1.8"/><path d="M11 28v-7a5 5 0 0 1 10 0v7" fill="#26170c" stroke="#d4a656" stroke-width="1.6"/><circle cx="25" cy="24" r="3" fill="#ffd275"/><ellipse cx="25" cy="24" rx="2" ry="1.2" fill="#3a2514"/></svg>`,
  pet_cushion: `<svg viewBox="0 0 32 32" fill="none"><ellipse cx="16" cy="22" rx="12" ry="6" fill="#6d1b29" stroke="#f5d07c" stroke-width="1.8"/><ellipse cx="16" cy="21" rx="9" ry="4" fill="#8c2335"/><path d="M10 20c3 2 9 2 12 0" stroke="#f5d07c" stroke-width="1.4"/><circle cx="24" cy="24" r="2.5" fill="#f0ca78"/></svg>`,

  // Pastures & Pens
  chicken_coop: `<svg viewBox="0 0 32 32" fill="none"><path d="M4 14l8-7 8 7v13H4V14z" fill="#523820" stroke="#deb464" stroke-width="1.8"/><rect x="20" y="18" width="9" height="9" fill="#2a3d24" stroke="#deb464" stroke-width="1.4"/><circle cx="12" cy="18" r="2" fill="#ffdf7a"/><path d="M8 27v-5h8v5" fill="#26170d"/></svg>`,
  sheep_pen: `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="9" width="24" height="19" rx="2" fill="#33472c" stroke="#deb464" stroke-width="1.8"/><circle cx="12" cy="18" r="4.5" fill="#e8dfd5" stroke="#deb464" stroke-width="1.2"/><circle cx="21" cy="19" r="4" fill="#dfd6cc" stroke="#deb464" stroke-width="1.2"/><path d="M4 15h24M4 22h24" stroke="#c49b4c" stroke-width="1.4"/></svg>`,
  cattle_corral: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="8" width="26" height="21" rx="3" fill="#3a422a" stroke="#f0ca78" stroke-width="1.8"/><path d="M3 15h26M3 22h26M10 8v21M22 8v21" stroke="#d4a856" stroke-width="1.6"/><circle cx="16" cy="18" r="5" fill="#4d301b" stroke="#deb464" stroke-width="1.4"/></svg>`,
  pig_sty: `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="10" width="24" height="18" rx="2" fill="#3a2f24" stroke="#deb464" stroke-width="1.8"/><circle cx="14" cy="19" r="4.5" fill="#d47d88" stroke="#f5b8c0" stroke-width="1.4"/><circle cx="22" cy="18" r="3.5" fill="#ba6a74"/><ellipse cx="14" cy="20" rx="2" ry="1.4" fill="#8c3844"/></svg>`,
  alpaca_meadow: `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="10" width="24" height="18" rx="2" fill="#283d25" stroke="#deb464" stroke-width="1.8"/><circle cx="13" cy="18" r="4" fill="#f4ebd9" stroke="#deb464" stroke-width="1.2"/><circle cx="21" cy="19" r="3.5" fill="#e2d6be"/><path d="M11 14V8l3 1v5" stroke="#f4ebd9" stroke-width="2" stroke-linecap="round"/></svg>`,
  wild_sanctuary: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="#1e3322" stroke="#f0ca78" stroke-width="1.8"/><path d="M16 6v12M12 10l4 4 4-4M10 24c3-3 9-3 12 0" stroke="#deb464" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="14" r="2.5" fill="#70e0a0"/></svg>`,

  // Path Terraforming Brush
  path_brush: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/><path d="M3 21h18"/></svg>`,

  // Citadel Palace Wings
  citadel_forge: `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="14" width="24" height="15" fill="#32363d" stroke="#f0ca78" stroke-width="1.8"/><path d="M12 14V4h8v10" fill="#4a5059" stroke="#e0b862" stroke-width="1.6"/><circle cx="16" cy="22" r="4" fill="#ff7a28" stroke="#ffe085" stroke-width="1.5"/></svg>`,
  citadel_spire: `<svg viewBox="0 0 32 32" fill="none"><polygon points="16 2 24 10 20 28 12 28 8 10 16 2" fill="#2d2542" stroke="#d5b0ff" stroke-width="1.8"/><circle cx="16" cy="15" r="5" fill="#8855ff" stroke="#ffd878" stroke-width="1.5"/></svg>`,
  citadel_barracks: `<svg viewBox="0 0 32 32" fill="none"><path d="M3 14l13-9 13 9v15H3V14z" fill="#383c42" stroke="#e8c070" stroke-width="1.8"/><path d="M16 14v15M10 21h12" stroke="#ffd878" stroke-width="1.8"/></svg>`,
  citadel_vault: `<svg viewBox="0 0 32 32" fill="none"><rect x="5" y="10" width="22" height="18" rx="2" fill="#2e2b26" stroke="#f5d07c" stroke-width="1.8"/><circle cx="16" cy="19" r="4.5" fill="#1b1814" stroke="#ffd878" stroke-width="1.8"/><path d="M16 16v6M13 19h6" stroke="#f5d07c" stroke-width="1.5"/></svg>`,

  // Village Buildings
  cottage: `<svg viewBox="0 0 32 32" fill="none"><path d="M4 15L16 5l12 10v12H4V15z" fill="#3a2b1c" stroke="#e2b86b" stroke-width="1.8"/><path d="M2 16L16 4l14 12" stroke="#f5d285" stroke-width="2.2" stroke-linecap="round"/><rect x="13" y="19" width="6" height="8" fill="#1e150d" stroke="#c89b4b" stroke-width="1.4"/><rect x="7" y="16" width="4" height="4" fill="#ffbe55" opacity="0.8"/></svg>`,
  gable_house: `<svg viewBox="0 0 32 32" fill="none"><path d="M5 14L16 3l11 11v14H5V14z" fill="#423020" stroke="#e8c070" stroke-width="1.8"/><path d="M16 3v25M5 14h22" stroke="#9e7638" stroke-width="1.2"/><rect x="13" y="20" width="6" height="8" fill="#1b130c" stroke="#d4a656" stroke-width="1.4"/><rect x="8" y="9" width="4" height="4" fill="#ffca66"/><rect x="20" y="9" width="4" height="4" fill="#ffca66"/></svg>`,
  longhouse: `<svg viewBox="0 0 32 32" fill="none"><path d="M2 16L8 8h16l6 8v11H2V16z" fill="#48321e" stroke="#f0c875" stroke-width="1.8"/><path d="M1 16L8 7h16l7 9" stroke="#ffd885" stroke-width="2.2"/><rect x="12" y="19" width="8" height="8" fill="#20150d" stroke="#d4a656" stroke-width="1.5"/><path d="M7 16v11M25 16v11" stroke="#b88b42" stroke-width="1.4"/></svg>`,
  healer_hut: `<svg viewBox="0 0 32 32" fill="none"><path d="M5 16L16 6l11 10v11H5V16z" fill="#233829" stroke="#68d89b" stroke-width="1.8"/><path d="M16 11v10M11 16h10" stroke="#7uffb2" stroke-width="2.4" stroke-linecap="round"/><circle cx="16" cy="16" r="6" stroke="#68d89b" stroke-width="1.2" opacity="0.6"/></svg>`,
  market_stall: `<svg viewBox="0 0 32 32" fill="none"><path d="M3 13l4-7h18l4 7H3z" fill="#7c2d23" stroke="#f0c875" stroke-width="1.8"/><path d="M6 13v14M26 13v14M3 21h26" stroke="#d8ad5c" stroke-width="1.8"/><rect x="9" y="16" width="6" height="5" fill="#b8863b"/><rect x="18" y="17" width="5" height="4" fill="#8f682c"/></svg>`,

  sawmill: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="9" fill="#3b2c1d" stroke="#e5bd6e" stroke-width="2"/><circle cx="16" cy="16" r="3" fill="#1a130c" stroke="#e5bd6e" stroke-width="1.5"/><path d="M16 4v4M16 24v4M4 16h4M24 16h4M7.5 7.5l3 3M21.5 21.5l3 3M24.5 7.5l-3 3M10.5 21.5l-3 3" stroke="#f5d388" stroke-width="2" stroke-linecap="round"/></svg>`,
  smithy: `<svg viewBox="0 0 32 32" fill="none"><path d="M6 19h20l-3 6H9l-3-6z" fill="#3a3f47" stroke="#d6b265" stroke-width="1.8"/><path d="M11 25l-2 4h14l-2-4" fill="#282c32" stroke="#b89348" stroke-width="1.6"/><path d="M16 6c2 3 4 5 2 9-1 2-4 2-5 0-1-3 1-6 3-9z" fill="#ff8833" stroke="#ffd275" stroke-width="1.4"/></svg>`,
  stonemason: `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="18" width="11" height="8" fill="#4f565e" stroke="#d8b467" stroke-width="1.7"/><rect x="17" y="18" width="11" height="8" fill="#3e444b" stroke="#d8b467" stroke-width="1.7"/><rect x="10" y="9" width="12" height="8" fill="#606872" stroke="#f0cc7d" stroke-width="1.8"/></svg>`,
  granary: `<svg viewBox="0 0 32 32" fill="none"><path d="M6 26c1-9 5-16 10-18 5 2 9 9 10 18H6z" fill="#6b5126" stroke="#f2ca6d" stroke-width="1.8"/><path d="M16 6v20M11 14l5-3 5 3M10 20l6-3 6 3" stroke="#f7da88" stroke-width="1.5"/></svg>`,
  well: `<svg viewBox="0 0 32 32" fill="none"><rect x="6" y="19" width="20" height="8" rx="1" fill="#495057" stroke="#deb868" stroke-width="1.8"/><path d="M8 19V9M24 19V9M5 9l11-5 11 5H5z" fill="#4a3520" stroke="#e8c374" stroke-width="1.7"/><rect x="14" y="12" width="4" height="4" fill="#70b5ff" stroke="#d8b467" stroke-width="1.2"/></svg>`,

  palisade: `<svg viewBox="0 0 32 32" fill="none"><path d="M6 27V11l3-5 3 5v16H6zM13 27V9l3-5 3 5v18h-6zM20 27V11l3-5 3 5v16h-6z" fill="#4d3622" stroke="#e2ba68" stroke-width="1.6"/><path d="M4 16h24M4 22h24" stroke="#9e7438" stroke-width="1.8"/></svg>`,
  palisade_corner: `<svg viewBox="0 0 32 32" fill="none"><path d="M5 26V10l4-5 4 5v16H5zM19 26V10l4-5 4 5v16h-8z" fill="#4d3622" stroke="#e2ba68" stroke-width="1.6"/><circle cx="16" cy="14" r="3.5" fill="#ff9238" stroke="#ffe08a" stroke-width="1.4"/></svg>`,
  watchtower: `<svg viewBox="0 0 32 32" fill="none"><path d="M9 28l2-15h10l2 15H9z" fill="#3e434a" stroke="#e8c170" stroke-width="1.8"/><path d="M7 13h18V8h-3v2h-3V8h-6v2h-3V8H7v5z" fill="#525861" stroke="#f4d082" stroke-width="1.6"/><rect x="14" y="17" width="4" height="5" fill="#ffae42"/></svg>`,
  stone_wall: `<svg viewBox="0 0 32 32" fill="none"><path d="M3 12h4v3h5v-3h8v3h5v-3h4v15H3V12z" fill="#494f56" stroke="#e4be6c" stroke-width="1.8"/><path d="M3 19h26M11 19v8M21 19v8M16 12v7" stroke="#2c3035" stroke-width="1.5"/></svg>`,
  gatehouse: `<svg viewBox="0 0 32 32" fill="none"><path d="M3 28V8h7v4h12V8h7v20h-7v-8a5 5 0 0 0-10 0v8H3z" fill="#454b52" stroke="#f0ca78" stroke-width="1.8"/><path d="M13 20v8M16 16v12M19 20v8" stroke="#c89e4c" stroke-width="1.3"/></svg>`,
  fence: `<svg viewBox="0 0 32 32" fill="none"><path d="M6 25V11l2-3 2 3v14M22 25V11l2-3 2 3v14M3 15h26M3 21h26" stroke="#d8b265" stroke-width="2" stroke-linecap="round"/></svg>`,

  wardstone: `<svg viewBox="0 0 32 32" fill="none"><polygon points="16 3 23 12 20 26 12 26 9 12 16 3" fill="#ff8c38" stroke="#ffe49e" stroke-width="1.8"/><path d="M6 27h20l2 3H4l2-3z" fill="#495057" stroke="#d4ac5b" stroke-width="1.6"/><circle cx="16" cy="14" r="10" stroke="#ffae42" stroke-width="1.2" stroke-dasharray="3 2"/></svg>`,
  shrine: `<svg viewBox="0 0 32 32" fill="none"><path d="M8 14l8-9 8 9H8z" fill="#4c3824" stroke="#edc672" stroke-width="1.8"/><rect x="11" y="14" width="10" height="13" fill="#3a3f45" stroke="#d4ad5d" stroke-width="1.6"/><circle cx="16" cy="20" r="3" fill="#ff9d3b"/></svg>`,
  brazier: `<svg viewBox="0 0 32 32" fill="none"><path d="M8 17h16l-3 6H11l-3-6z" fill="#383c42" stroke="#e2ba68" stroke-width="1.8"/><path d="M11 23l-3 5M21 23l3 5M16 23v5" stroke="#b89246" stroke-width="1.8"/><path d="M16 5c3 4 5 6 3 10-1 2-5 2-6 0-2-4 0-6 3-10z" fill="#ff852b" stroke="#ffd87a" stroke-width="1.4"/></svg>`,
  banner: `<svg viewBox="0 0 32 32" fill="none"><path d="M8 4v25M6 6h16v15l-7-4-7 4V6z" fill="#8c261e" stroke="#f2cc78" stroke-width="1.8"/><circle cx="15" cy="12" r="2.5" fill="#ffd87a"/></svg>`,
  lamp: `<svg viewBox="0 0 32 32" fill="none"><path d="M12 28V6h8l2 4-2 5h-4" stroke="#d8b265" stroke-width="2" stroke-linecap="round"/><rect x="16" y="10" width="5" height="6" fill="#ffbe4f" stroke="#fff0b8" stroke-width="1.3"/></svg>`,

  // Nature & Decorations
  ancient_oak: `<svg viewBox="0 0 32 32" fill="none"><path d="M14 28v-9c-2-2-4-1-6-3M18 28v-9c2-2 4-1 6-3M16 19v-6" stroke="#5a3d24" stroke-width="2.5" stroke-linecap="round"/><circle cx="16" cy="11" r="9" fill="#2d4224" stroke="#e0ba68" stroke-width="1.8"/><circle cx="10" cy="14" r="5" fill="#38522d" opacity="0.8"/><circle cx="22" cy="14" r="5" fill="#38522d" opacity="0.8"/></svg>`,
  gold_maple: `<svg viewBox="0 0 32 32" fill="none"><path d="M14 28v-9M18 28v-9M16 19v-6" stroke="#5a3d24" stroke-width="2.5" stroke-linecap="round"/><circle cx="16" cy="11" r="9" fill="#c47a18" stroke="#ffe082" stroke-width="1.8"/><circle cx="10" cy="14" r="5" fill="#e09224" opacity="0.9"/><circle cx="22" cy="14" r="5" fill="#d96a1a" opacity="0.9"/></svg>`,
  silver_birch: `<svg viewBox="0 0 32 32" fill="none"><path d="M15 28v-12M17 28v-12" stroke="#d5dbdb" stroke-width="2.2" stroke-linecap="round"/><path d="M14 22h3M15 18h2" stroke="#333" stroke-width="1.2"/><ellipse cx="16" cy="10" rx="7" ry="9" fill="#3b7a34" stroke="#d4f0b2" stroke-width="1.8"/><circle cx="12" cy="12" r="4" fill="#4d9444" opacity="0.9"/><circle cx="20" cy="12" r="4" fill="#4d9444" opacity="0.9"/></svg>`,
  pine_tree: `<svg viewBox="0 0 32 32" fill="none"><polygon points="16 3 24 13 20 13 26 21 19 21 21 26 11 26 13 21 6 21 12 13 8 13 16 3" fill="#1e3828" stroke="#dcb565" stroke-width="1.8"/><rect x="14" y="26" width="4" height="4" fill="#4a321e"/></svg>`,
  weeping_willow: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 28v-12M12 28v-4M20 28v-4" stroke="#4d3520" stroke-width="2.5"/><path d="M16 14c-4-8-12-3-12 8M16 14c4-8 12-3 12 8M16 12c-2-7-6-6-8 10M16 12c2-7 6-6 8 10" stroke="#486e42" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  bush_hedge: `<svg viewBox="0 0 32 32" fill="none"><circle cx="11" cy="20" r="7" fill="#2c4228" stroke="#dcb565" stroke-width="1.8"/><circle cx="21" cy="20" r="7" fill="#365032" stroke="#dcb565" stroke-width="1.8"/><circle cx="16" cy="14" r="6" fill="#3f5d3a" stroke="#f0c872" stroke-width="1.8"/></svg>`,
  flower_bed: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="21" width="26" height="7" rx="2" fill="#3a2f24" stroke="#c49b4c" stroke-width="1.6"/><circle cx="9" cy="16" r="3" fill="#e85d75" stroke="#ffe28a" stroke-width="1.2"/><circle cx="16" cy="13" r="3.5" fill="#70b5ff" stroke="#ffe28a" stroke-width="1.2"/><circle cx="23" cy="16" r="3" fill="#ffb84d" stroke="#ffe28a" stroke-width="1.2"/><path d="M9 19v3M16 16v6M23 19v3" stroke="#487840" stroke-width="1.5"/></svg>`,
  clover: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 26v-9" stroke="#3b6932" stroke-width="2"/><circle cx="12" cy="13" r="4.5" fill="#4ea638" stroke="#a4e88d" stroke-width="1.2"/><circle cx="20" cy="13" r="4.5" fill="#4ea638" stroke="#a4e88d" stroke-width="1.2"/><circle cx="16" cy="9" r="4.5" fill="#439430" stroke="#a4e88d" stroke-width="1.2"/><circle cx="16" cy="17" r="4.5" fill="#3b822a" stroke="#a4e88d" stroke-width="1.2"/></svg>`,
  mushroom: `<svg viewBox="0 0 32 32" fill="none"><path d="M14 26v-9h4v9h-4z" fill="#ddd" stroke="#999" stroke-width="1.2"/><path d="M8 17c0-7 5-11 8-11s8 4 8 11H8z" fill="#d9532f" stroke="#ffe28a" stroke-width="1.8"/><circle cx="12" cy="12" r="1.5" fill="#fff"/><circle cx="19" cy="10" r="1.5" fill="#fff"/><circle cx="16" cy="14" r="1.2" fill="#fff"/></svg>`,
  fountain: `<svg viewBox="0 0 32 32" fill="none"><ellipse cx="16" cy="22" rx="12" ry="5" fill="#3a3f45" stroke="#e8c070" stroke-width="1.8"/><ellipse cx="16" cy="21" rx="10" ry="3.5" fill="#4d9be6" opacity="0.85"/><path d="M16 22v-9M12 13h8v-3h-8v3z" fill="#454b52" stroke="#e8c070" stroke-width="1.6"/><path d="M16 8c-3-4-6 0-6 4M16 8c3-4 6 0 6 4" stroke="#90d0ff" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  campfire: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="22" rx="10" ry="4" fill="#38332d" stroke="#b08a4a" stroke-width="1.6"/><path d="M10 24l12-6M22 24L10 18" stroke="#5a3d24" stroke-width="2.5"/><path d="M16 6c3 4 5 7 2 11-2 2-6 2-7 0-1-4 2-7 5-11z" fill="#ff7a18" stroke="#ffe278" stroke-width="1.5"/><circle cx="16" cy="16" r="3" fill="#ffe255"/></svg>`,
  treasure_chest: `<svg viewBox="0 0 32 32" fill="none"><path d="M5 14h22v12H5V14z" fill="#4a3520" stroke="#e8c070" stroke-width="1.8"/><path d="M5 14c0-4 4-7 11-7s11 3 11 7H5z" fill="#3d2a18" stroke="#e8c070" stroke-width="1.8"/><rect x="14" y="13" width="4" height="5" fill="#ffd464" stroke="#221810" stroke-width="1.2"/><path d="M10 7v19M22 7v19" stroke="#c89e4c" stroke-width="1.6"/></svg>`,
  merchant_cart: `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="11" width="18" height="9" rx="1" fill="#4f3822" stroke="#e2b868" stroke-width="1.8"/><circle cx="8" cy="23" r="4.5" fill="#2d1f12" stroke="#f0c872" stroke-width="1.8"/><circle cx="18" cy="23" r="4.5" fill="#2d1f12" stroke="#f0c872" stroke-width="1.8"/><path d="M22 17h7l-2 5h-5" stroke="#c49948" stroke-width="1.8"/><circle cx="8" cy="23" r="1.5" fill="#ffdd80"/><circle cx="18" cy="23" r="1.5" fill="#ffdd80"/></svg>`,
  supply_barrels: `<svg viewBox="0 0 32 32" fill="none"><path d="M5 13c1-4 4-5 7-5s6 1 7 5v11c-1 4-4 5-7 5s-6-1-7-5V13z" fill="#4d3620" stroke="#deb464" stroke-width="1.8"/><ellipse cx="12" cy="8" rx="7" ry="2.5" fill="#3b2816" stroke="#deb464" stroke-width="1.4"/><path d="M5 18h14M5 21h14" stroke="#c49948" stroke-width="1.4"/><rect x="17" y="14" width="11" height="11" fill="#3d2c1d" stroke="#deb464" stroke-width="1.6"/></svg>`,
  park_bench: `<svg viewBox="0 0 32 32" fill="none"><path d="M5 13h18v4H5v-4zM5 17h18v3H5v-3z" fill="#4d3822" stroke="#deb464" stroke-width="1.6"/><path d="M7 20v7M21 20v7M5 13v-5M23 13v-5" stroke="#332415" stroke-width="2.2" stroke-linecap="round"/><path d="M27 27V9h3l-1.5 4" stroke="#c89e4c" stroke-width="1.8"/><circle cx="28.5" cy="14" r="2" fill="#ffbe4f"/></svg>`,

  // Toolbar Actions
  hammer: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 12l-8.5 8.5c-.83.83-2.17.83-3 0 0 0 0 0 0 0a2.12 2.12 0 0 1 0-3L12 9"/><path d="M17.64 15L22 10.64"/><path d="M20.91 11.7l-1.25-1.25c-.6-.6-.93-1.4-.93-2.25v-.86L16.01 4.6a5.56 5.56 0 0 0-3.94-1.64H9l.92.82A6.18 6.18 0 0 1 12 8.4v1.56l2 2h2.47l2.26 1.91"/></svg>`,
  move: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="5 9 2 12 5 15"/><polyline points="9 5 12 2 15 5"/><polyline points="15 19 12 22 9 19"/><polyline points="19 9 22 12 19 15"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/></svg>`,
  demolish: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>`,
  rotate: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>`,
  grid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>`,
  undo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7v6h6"/><path d="M3 13a9 9 0 1 1 2.68 6.36L3 13"/></svg>`,
  redo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 7v6h-6"/><path d="M21 13a9 9 0 1 0-2.68 6.36L21 13"/></svg>`,
  save: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>`,
  cancel: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2" fill="rgba(30,20,15,0.85)"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/><circle cx="12" cy="16" r="1.5" fill="#f0ca78"/></svg>`,
  palette: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>`,

  // Modular Asset Pack Blueprints
  market_stall: `<svg viewBox="0 0 32 32" fill="none"><path d="M4 14l12-6 12 6v3H4v-3z" fill="#9e2a2b" stroke="#e8c070" stroke-width="1.8"/><path d="M4 14h24v14H4V14z" fill="#3a2717" stroke="#deb464" stroke-width="1.6"/><rect x="8" y="18" width="6" height="5" fill="#4d3520" stroke="#deb464" stroke-width="1.2"/><circle cx="21" cy="21" r="3.5" fill="#c43828" stroke="#f0ca78" stroke-width="1.2"/></svg>`,
  artisan_workbench: `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="14" width="24" height="13" rx="2" fill="#4a321e" stroke="#deb464" stroke-width="1.8"/><path d="M7 27v-6M25 27v-6M16 27v-6" stroke="#26170c" stroke-width="2.2"/><path d="M9 10h6l4 4H5l4-4z" fill="#72777d" stroke="#f0ca78" stroke-width="1.4"/><circle cx="23" cy="10" r="2.5" fill="#c49b4c"/></svg>`,
  grand_library: `<svg viewBox="0 0 32 32" fill="none"><rect x="5" y="5" width="22" height="23" rx="1.5" fill="#382618" stroke="#deb464" stroke-width="1.8"/><path d="M5 12h22M5 19h22" stroke="#c49b4c" stroke-width="1.6"/><path d="M8 8v4M11 7v5M14 9v3M19 7v5M22 8v4" stroke="#e0ba68" stroke-width="1.6"/><path d="M8 14v5M12 15v4M16 14v5M20 15v4" stroke="#d49040" stroke-width="1.6"/></svg>`,
  order_banner: `<svg viewBox="0 0 32 32" fill="none"><path d="M8 4v25M6 6h16v15l-8-5-8 5V6z" fill="#1e4878" stroke="#f2cc78" stroke-width="1.8"/><circle cx="14" cy="12" r="3" fill="#ffd87a"/></svg>`,
  timber_manor: `<svg viewBox="0 0 32 32" fill="none"><path d="M3 15L16 4l13 11v14H3V15z" fill="#4a3522" stroke="#f0ca78" stroke-width="1.8"/><path d="M3 15h26M10 29v-9h12v9" stroke="#deb464" stroke-width="1.6"/><rect x="7" y="17" width="18" height="6" fill="#2b1c12" stroke="#f0ca78" stroke-width="1.3"/><path d="M9 17l4 6M15 17l4 6M21 17l4 6" stroke="#deb464" stroke-width="1.2"/></svg>`,
  fortified_gate: `<svg viewBox="0 0 32 32" fill="none"><path d="M4 28V8l6-3 6 3v20H4zM16 28V8l6-3 6 3v20H16z" fill="#40454d" stroke="#deb464" stroke-width="1.8"/><path d="M10 28v-12a6 6 0 0 1 12 0v12" fill="#26170d" stroke="#f0ca78" stroke-width="1.8"/><circle cx="16" cy="16" r="2.5" fill="#ffb84d"/></svg>`,
  provisions_depot: `<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="14" width="13" height="13" rx="1.5" fill="#45311f" stroke="#deb464" stroke-width="1.8"/><circle cx="23" cy="20" r="6" fill="#3a2817" stroke="#deb464" stroke-width="1.8"/><ellipse cx="23" cy="17" rx="6" ry="2.5" fill="#4f3822" stroke="#deb464" stroke-width="1.4"/><path d="M4 19h13M10 14v13" stroke="#c49b4c" stroke-width="1.4"/></svg>`,
};

// ---------------------------------------------------------------------------
// BLUEPRINT CATEGORIES (Differentiated by Castle vs Village role)
// ---------------------------------------------------------------------------
export const BLUEPRINT_CATEGORIES = [
  {
    id: 'citadel',
    name: 'Zitadelle & Schloss',
    subtitle: 'Herrschaftsflügel, Runenesse, Sanktuarium & Kaserne (Hallstein)',
    svg: BLUEPRINT_SVGS.cat_citadel,
    allowedAreas: ['town', 'province'],
  },
  {
    id: 'housing',
    name: 'Wohnraum & Volk',
    subtitle: 'Häuser, Schenken & Unterkünfte für das Volk (Dorf)',
    svg: BLUEPRINT_SVGS.cat_housing,
    allowedAreas: ['greyfields', 'province'],
  },
  {
    id: 'production',
    name: 'Werkstätten & Ernte',
    subtitle: 'Sägeplätze, Schmieden, Steinmetze & Speicher (Dorf)',
    svg: BLUEPRINT_SVGS.cat_production,
    allowedAreas: ['greyfields', 'province'],
  },
  {
    id: 'defense',
    name: 'Befestigung & Wehr',
    subtitle: 'Palisaden, Steinmauern, Wachtürme & Tore',
    svg: BLUEPRINT_SVGS.cat_defense,
    allowedAreas: ['town', 'greyfields', 'province'],
  },
  {
    id: 'decor',
    name: 'Natur & Zierde',
    subtitle: 'Bäume, Blumen, Brunnen, Lagerfeuer, Truhen & Karren',
    svg: BLUEPRINT_SVGS.cat_decor,
    allowedAreas: ['town', 'greyfields', 'province'],
  },
  {
    id: 'husbandry',
    name: 'Tierzucht & Weiden',
    subtitle: 'Stallungen, Koppeln, Gehege & Tierunterkünfte',
    svg: BLUEPRINT_SVGS.cat_husbandry,
    allowedAreas: ['town', 'greyfields', 'province'],
  },
  {
    id: 'sanctuary',
    name: 'Heiligtümer & Schutz',
    subtitle: 'Glutstein-Monumente, Bannsteine & Wegschreine',
    svg: BLUEPRINT_SVGS.cat_sanctuary,
    allowedAreas: ['town', 'greyfields', 'province'],
  },
  {
    id: 'workshop',
    name: 'Baupläne & Bibliothek',
    subtitle: 'Individuelle Entwürfe aus dem Building Workshop & Community-Bibliothek',
    svg: BLUEPRINT_SVGS.cat_workshop,
    allowedAreas: ['town', 'greyfields', 'province'],
  },
];

// ---------------------------------------------------------------------------
// MATERIAL FINISHES & COLOR PALETTES (Holzbeizen, Stofffärbung & Steinquader)
// ---------------------------------------------------------------------------
export const MATERIAL_PALETTES = {
  // Holz & Beizen
  wood_natural: { id: 'wood_natural', name: 'Natur-Eiche', hex: '#8b6743', color: 0x8b6743, category: 'wood', desc: 'Helle, unbehandelte Eiche' },
  wood_walnut: { id: 'wood_walnut', name: 'Dunkel-Nussbaum', hex: '#442d1c', color: 0x442d1c, category: 'wood', desc: 'Tiefes, edles Walnussholz' },
  wood_ebony: { id: 'wood_ebony', name: 'Ebenholz-Ruß', hex: '#262423', color: 0x262423, category: 'wood', desc: 'Dunkel gebeiztes Kernholz' },
  wood_mahogany: { id: 'wood_mahogany', name: 'Blut-Mahagoni', hex: '#63251e', color: 0x63251e, category: 'wood', desc: 'Rötlich poliertes Edellaubholz' },

  // Stoffe, Baldachine & Banner
  cloth_crimson: { id: 'cloth_crimson', name: 'Glut-Karmesin', hex: '#942224', color: 0x942224, category: 'cloth', desc: 'Wappenfarbe des Ordens der Stille' },
  cloth_azure: { id: 'cloth_azure', name: 'Ordens-Kobalt', hex: '#1e4878', color: 0x1e4878, category: 'cloth', desc: 'Tiefe Saphir-Tuchfärbung' },
  cloth_forest: { id: 'cloth_forest', name: 'Moos-Smaragd', hex: '#295228', color: 0x295228, category: 'cloth', desc: 'Pflanzlicher Waldläufer-Farbstoff' },
  cloth_charcoal: { id: 'cloth_charcoal', name: 'Ruß-Anthrazit', hex: '#3d3e42', color: 0x3d3e42, category: 'cloth', desc: 'Dunkel gewirkte Reisetücher' },
  cloth_gold: { id: 'cloth_gold', name: 'Zitadellen-Gold', hex: '#c9932e', color: 0xc9932e, category: 'cloth', desc: 'Prunkvolles Sonnen-Ocker' },

  // Stein & Mauerwerk
  stone_granite: { id: 'stone_granite', name: 'Feld-Granit', hex: '#72777d', color: 0x72777d, category: 'stone', desc: 'Wettergegerbter Urstein' },
  stone_sandstone: { id: 'stone_sandstone', name: 'Kalk-Sandstein', hex: '#bfaa7e', color: 0xbfaa7e, category: 'stone', desc: 'Warmer Festungs-Quadersandstein' },
  stone_slate: { id: 'stone_slate', name: 'Archiv-Schiefer', hex: '#33373b', color: 0x33373b, category: 'stone', desc: 'Dunkler, feuerfester Basaltschiefer' },

  // Leuchtfarben für Runen und Kristalle
  glow_ember: { id: 'glow_ember', name: 'Glutrot', hex: '#ff7a2e', color: 0xff6a1e, category: 'glow', desc: 'Das Licht der letzten Glut' },
  glow_frost: { id: 'glow_frost', name: 'Frostblau', hex: '#7fdcff', color: 0x6fd2ff, category: 'glow', desc: 'Kaltes Stationslicht' },
  glow_moss: { id: 'glow_moss', name: 'Moosgrün', hex: '#8fe06a', color: 0x86dc5a, category: 'glow', desc: 'Licht der geheilten Haine' },
  glow_violet: { id: 'glow_violet', name: 'Geflechtviolett', hex: '#b77bff', color: 0xa866ff, category: 'glow', desc: 'Schein der Geflechtwunden' },
};

/**
 * Non-destructive material tinting for customizable 3D structures.
 */
export function applyTintToMesh(rootObject, tintId) {
  if (!tintId || !rootObject) return;
  const palette = MATERIAL_PALETTES[tintId];
  if (!palette) return;

  rootObject.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    if (obj.name && /cobble|ground_patch|light|shadow/i.test(obj.name)) return;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const newMats = mats.map((m) => {
      if (!m) return m;
      return _once(`${m.uuid}|tint|${tintId}`, () => {
      if (palette.category === 'glow') {   // nur was leuchtet, der Stein bleibt Stein
        if (!/glow|crystal|rune/i.test(m.name || '') && !(m.emissive?.getHex() > 0)) return m;
        const g = m.clone();
        g.map = g.emissiveMap = null;
        g.color.setHex(palette.color);
        g.emissive?.setHex(palette.color);
        g.emissiveIntensity = Math.max(0.75, m.emissiveIntensity || 0);
        return g;
      }
      const cloned = m.clone();
      if (palette.color) {
        const tintCol = new THREE.Color(palette.color);
        if (cloned.color) {
          cloned.color.lerp(tintCol, 0.55);
        }
        if (palette.category === 'cloth' && cloned.emissive) {
          cloned.emissive.copy(tintCol).multiplyScalar(0.04);
        }
      }
      return cloned;
      });
    });

    obj.material = Array.isArray(obj.material) ? newMats : newMats[0];
  });
}

// ---------------------------------------------------------------------------
// ARCHITECTURAL SURFACE TEXTURES, STYLE SETS & ROOF STYLES
// ---------------------------------------------------------------------------
export const SURFACE_TEXTURES = {
  plaster: {
    id: 'plaster',
    name: 'Heller Kalkputz',
    hex: '#dfd5c3',
    color: 0xffffff,
    roughness: 0.88,
    baseColorUrl: 'assets/village/models/T_Plaster_BaseColor.png',
    normalUrl: 'assets/village/models/T_Plaster_Normal.png',
    ormUrl: 'assets/village/models/T_Plaster_ORM.png',
  },
  plaster_warm: {
    id: 'plaster_warm',
    name: 'Ocker-Lehmputz',
    hex: '#ccb692',
    color: 0xe6cfa8,
    roughness: 0.9,
    baseColorUrl: 'assets/village/models/T_Plaster_BaseColor.png',
    normalUrl: 'assets/village/models/T_Plaster_Normal.png',
    ormUrl: 'assets/village/models/T_Plaster_ORM.png',
  },
  unevenbrick: {
    id: 'unevenbrick',
    name: 'Bruchstein (Feldstein)',
    hex: '#7c7974',
    color: 0xffffff,
    roughness: 0.92,
    baseColorUrl: 'assets/village/models/T_UnevenBrick_BaseColor.png',
    normalUrl: 'assets/village/models/T_UnevenBrick_Normal.png',
    roughnessUrl: 'assets/village/models/T_UnevenBrick_Roughness.png',
  },
  brick: {
    id: 'brick',
    name: 'Quaderstein (Werkstein)',
    hex: '#8f8c86',
    color: 0xffffff,
    roughness: 0.86,
    baseColorUrl: 'assets/village/models/T_Brick_BaseColor.png',
    normalUrl: 'assets/village/models/T_Brick_Normal.png',
    roughnessUrl: 'assets/village/models/T_Brick_Roughness.png',
  },
  redbrick: {
    id: 'redbrick',
    name: 'Roter Backstein (Ziegel)',
    hex: '#9e4b3b',
    color: 0xffffff,
    roughness: 0.85,
    baseColorUrl: 'assets/village/models/T_RedBrick_BaseColor.png',
    normalUrl: 'assets/village/models/T_Brick_Normal.png',
    roughnessUrl: 'assets/village/models/T_Brick_Roughness.png',
  },
  slatebrick: {
    id: 'slatebrick',
    name: 'Dunkelschiefer & Basalt',
    hex: '#434850',
    color: 0x5a6270,
    roughness: 0.78,
    baseColorUrl: 'assets/village/models/T_UnevenBrick_BaseColor.png',
    normalUrl: 'assets/village/models/T_UnevenBrick_Normal.png',
    roughnessUrl: 'assets/village/models/T_UnevenBrick_Roughness.png',
  },
  wood: {
    id: 'wood',
    name: 'Eichenholz (Hell/Natur)',
    hex: '#8f6840',
    color: 0xffffff,
    roughness: 0.82,
    baseColorUrl: 'assets/village/models/T_WoodTrim_BaseColor.png',
    normalUrl: 'assets/village/models/T_WoodTrim_Normal.png',
    roughnessUrl: 'assets/village/models/T_WoodTrim_Roughness.png',
    plain: 'assets/village/models/T_WoodPlanks_',   // Wandflächen: Blockbohlen; die Balkenvorlage passt nur auf Balken
  },
  wood_dark: {
    id: 'wood_dark',
    name: 'Dunkles Gebälk (Nussbaum)',
    hex: '#4f3722',
    color: 0x7a583a,
    roughness: 0.84,
    baseColorUrl: 'assets/village/models/T_WoodTrim_BaseColor.png',
    normalUrl: 'assets/village/models/T_WoodTrim_Normal.png',
    roughnessUrl: 'assets/village/models/T_WoodTrim_Roughness.png',
    plain: 'assets/village/models/T_WoodPlanks_',   // Wandflächen: Blockbohlen; die Balkenvorlage passt nur auf Balken
  },
  rocktrim: {
    id: 'rocktrim',
    name: 'Naturstein-Eckquader',
    hex: '#6d7075',
    color: 0xffffff,
    roughness: 0.88,
    baseColorUrl: 'assets/village/models/T_RockTrim_BaseColor.png',
    normalUrl: 'assets/village/models/T_RockTrim_Normal.png',
    ormUrl: 'assets/village/models/T_RockTrim_ORM.png',
  },
};

export const ARCHITECTURAL_STYLES = [
  // 1. VOLLFLÄCHIGE SETS (Komplettfassaden ohne abweichenden Sockel)
  {
    id: 'fachwerk_putz',
    legacyId: 'fachwerk',
    group: 'Vollflächige Vorlagen',
    name: 'Fachwerk & Putz (Kreuzbalken)',
    desc: 'Vollflächig heller Kalkputz oben & unten mit diagonalem Eichen-Kreuzgebälk',
    color: '#d8ccb8',
    accentColor: '#7a5430',
    upper: 'plaster',
    lower: 'plaster',
    frame: 'wood',
    meshVariant: 'fachwerk',
  },
  {
    id: 'voll_putz',
    group: 'Vollflächige Vorlagen',
    name: 'Vollflächig Glattputz',
    desc: 'Durchgehend verputzte Kalkfassade ohne Steinsockel mit schlichtem Holzrahmen',
    color: '#e5dccb',
    accentColor: '#8f6840',
    upper: 'plaster',
    lower: 'plaster',
    frame: 'wood',
    meshVariant: 'stein_putz',
  },
  {
    id: 'voll_holz',
    group: 'Vollflächige Vorlagen',
    name: 'Vollflächig Massivholz',
    desc: 'Komplette Holzwände, Holztüren & Fenstervorlagen aus warmem Eichenholz',
    color: '#8f6840',
    accentColor: '#4f3722',
    upper: 'wood',
    lower: 'wood',
    frame: 'wood_dark',
    meshVariant: 'stein_putz',
  },
  {
    id: 'voll_bruchstein',
    legacyId: 'bruchstein',
    group: 'Vollflächige Vorlagen',
    name: 'Vollflächig Bruchstein',
    desc: 'Durchgehendes rustikales Feld- und Bruchsteinmauerwerk über die gesamte Wandhöhe',
    color: '#73706b',
    accentColor: '#56585c',
    upper: 'unevenbrick',
    lower: 'unevenbrick',
    frame: 'rocktrim',
    meshVariant: 'bruchstein',
  },
  {
    id: 'voll_quaderstein',
    group: 'Vollflächige Vorlagen',
    name: 'Vollflächig Quaderstein',
    desc: 'Durchgehendes behauenes Festungs-Werksteinmauerwerk von Sockel bis Traufe',
    color: '#8f8c86',
    accentColor: '#6d7075',
    upper: 'brick',
    lower: 'brick',
    frame: 'rocktrim',
    meshVariant: 'stein_putz',
  },
  {
    id: 'voll_backstein',
    group: 'Vollflächige Vorlagen',
    name: 'Vollflächig Roter Backstein',
    desc: 'Durchgehendes gebranntes rotes Ziegelmauerwerk für Zunft- und Bürgerhäuser',
    color: '#9e4b3b',
    accentColor: '#4f3722',
    upper: 'redbrick',
    lower: 'redbrick',
    frame: 'wood_dark',
    meshVariant: 'stein_putz',
  },
  {
    id: 'voll_schiefer',
    group: 'Vollflächige Vorlagen',
    name: 'Vollflächig Dunkelschiefer',
    desc: 'Dunkles Basalt- und Archivschiefer-Mauerwerk für Zitadellen & Wehrbauten',
    color: '#434850',
    accentColor: '#6d7075',
    upper: 'slatebrick',
    lower: 'slatebrick',
    frame: 'rocktrim',
    meshVariant: 'bruchstein',
  },

  // 2. TEILWEISE PUTZ (Oben Putz, unten Holz / Bruchstein / Stein)
  {
    id: 'putz_holz',
    group: 'Teilweise Putz (Kombinationen)',
    name: 'Putz mit Massivholz-Sockel',
    desc: 'Oben heller Kalkputz, unten warme Eichenholz-Vertäfelung',
    color: '#dfd5c3',
    accentColor: '#8f6840',
    upper: 'plaster',
    lower: 'wood',
    frame: 'wood_dark',
    meshVariant: 'stein_putz',
  },
  {
    id: 'putz_bruchstein',
    group: 'Teilweise Putz (Kombinationen)',
    name: 'Putz mit Bruchstein-Sockel',
    desc: 'Oben heller Kalkputz, unten massives rustikales Bruchstein-Fundament',
    color: '#dfd5c3',
    accentColor: '#73706b',
    upper: 'plaster',
    lower: 'unevenbrick',
    frame: 'wood',
    meshVariant: 'stein_putz',
  },
  {
    id: 'putz_quaderstein',
    legacyId: 'stein_putz',
    group: 'Teilweise Putz (Kombinationen)',
    name: 'Putz mit Quaderstein-Sockel',
    desc: 'Oben heller Kalkputz, unten behauener Werkstein-Sockel',
    color: '#dfd5c3',
    accentColor: '#8f8c86',
    upper: 'plaster',
    lower: 'brick',
    frame: 'wood',
    meshVariant: 'stein_putz',
  },
  {
    id: 'putz_backstein',
    group: 'Teilweise Putz (Kombinationen)',
    name: 'Putz mit Backstein-Sockel',
    desc: 'Oben heller Kalkputz, unten gebrannter roter Ziegelstein-Sockel',
    color: '#dfd5c3',
    accentColor: '#9e4b3b',
    upper: 'plaster',
    lower: 'redbrick',
    frame: 'wood',
    meshVariant: 'stein_putz',
  },

  // 3. TEILWEISE HOLZ (Oben Holz, unten Bruchstein / Putz / Stein)
  {
    id: 'holz_bruchstein',
    group: 'Teilweise Holz (Kombinationen)',
    name: 'Holz mit Bruchstein-Sockel',
    desc: 'Oben warme Massivholz-Blockwand, unten wehrhafter Bruchstein-Sockel',
    color: '#8f6840',
    accentColor: '#73706b',
    upper: 'wood',
    lower: 'unevenbrick',
    frame: 'wood_dark',
    meshVariant: 'stein_putz',
  },
  {
    id: 'holz_putz',
    group: 'Teilweise Holz (Kombinationen)',
    name: 'Holz mit Putz-Sockel',
    desc: 'Oben warme Massivholz-Wand, unten hell verputzter Unterbau',
    color: '#8f6840',
    accentColor: '#dfd5c3',
    upper: 'wood',
    lower: 'plaster',
    frame: 'wood_dark',
    meshVariant: 'stein_putz',
  },
  {
    id: 'holz_quaderstein',
    group: 'Teilweise Holz (Kombinationen)',
    name: 'Holz mit Quaderstein-Sockel',
    desc: 'Oben warme Massivholz-Wand, unten behauener Quaderstein-Sockel',
    color: '#8f6840',
    accentColor: '#8f8c86',
    upper: 'wood',
    lower: 'brick',
    frame: 'wood_dark',
    meshVariant: 'stein_putz',
  },
];

export const LEGACY_STYLE_ALIASES = {
  fachwerk: 'fachwerk_putz',
  stein_putz: 'putz_quaderstein',
  bruchstein: 'voll_bruchstein',
};

export const ROOF_STYLES = [
  {
    id: 'ziegel',
    name: 'Ziegeldach (Terrakotta)',
    desc: 'Gebrannte Ton-Rundziegel in warmem Rotbraun',
    color: '#b44e32',
    meshVariant: 'ziegel',
    tileColor: 0xffffff,
    woodColor: 0xffffff,
    roughness: 0.85,
    metalness: 0.0,
    forceWoodTexture: false,
  },
  {
    id: 'holz',
    name: 'Holzdach (Eichenschindeln)',
    desc: 'Geölte dunkle Holzschindeln und Planken',
    color: '#5a3d24',
    meshVariant: 'holz',
    tileColor: 0xffffff,
    woodColor: 0xffffff,
    roughness: 0.82,
    metalness: 0.0,
    forceWoodTexture: true,
  },
  {
    id: 'schiefer',
    name: 'Schieferdach (Archiv-Schiefer)',
    desc: 'Dunkelblauer, wetterfester Festungsschiefer',
    color: '#3b424c',
    meshVariant: 'ziegel',
    tileColor: 0x5c626b,
    woodColor: 0xffffff,
    roughness: 0.62,
    metalness: 0.15,
    forceWoodTexture: false,
  },
  {
    id: 'kupfer',
    name: 'Patina-Kupferdach (Zitadelle)',
    desc: 'Edel oxidierte grüne Kupferplatten der Hochburg',
    color: '#3d6b5e',
    meshVariant: 'ziegel',
    tileColor: 0x689683,
    woodColor: 0xffffff,
    roughness: 0.44,
    metalness: 0.42,
    forceWoodTexture: false,
  },
  {
    id: 'stroh_hell',
    name: 'Helles Schindeldach (Kiefer)',
    desc: 'Goldgelbe helle Nadelholz- und Strohschindeln',
    color: '#c89d54',
    meshVariant: 'holz',
    tileColor: 0xd9b26f,
    woodColor: 0xf0d9ae,
    roughness: 0.88,
    metalness: 0.0,
    forceWoodTexture: true,
  },
  {
    id: 'schwarz_holz',
    name: 'Teer- & Eschenholz-Dach',
    desc: 'Feuerfest geschwärzte Dachschindeln',
    color: '#2a2623',
    meshVariant: 'holz',
    tileColor: 0x4a4038,
    woodColor: 0x6b5a4c,
    roughness: 0.85,
    metalness: 0.0,
    forceWoodTexture: true,
  },
];

export function normalizeStyleId(styleId) {
  if (!styleId) return 'fachwerk_putz';
  return LEGACY_STYLE_ALIASES[styleId] || styleId;
}

export function getArchitecturalStyleConfig(styleId, customMix = null) {
  const normId = normalizeStyleId(styleId);
  const found = ARCHITECTURAL_STYLES.find((s) => s.id === normId || s.legacyId === styleId) || ARCHITECTURAL_STYLES[0];
  const upper = (customMix?.upper && customMix.upper !== 'default') ? customMix.upper : (found.upper || 'plaster');
  const lower = (customMix?.lower && customMix.lower !== 'default') ? customMix.lower : (found.lower || 'plaster');
  const frame = (customMix?.frame && customMix.frame !== 'default') ? customMix.frame : (found.frame || 'wood');
  const cfg = {
    id: found.id,
    name: found.name,
    upper,
    lower,
    frame,
    surfaces: { upper, lower, frame },
    meshVariant: found.meshVariant || 'fachwerk',
  };
  // If customMix creates a two-tone wall (upper !== lower) on a fachwerk mesh that lacks a lower slot,
  // upgrade meshVariant to 'stein_putz' so the 3-zone geometry (upper + lower + frame) is used.
  if (customMix && cfg.upper !== cfg.lower && cfg.meshVariant === 'fachwerk') {
    cfg.meshVariant = 'stein_putz';
  }
  return cfg;
}

// Lazy-loaded PBR Texture Cache for architectural surface swapping
const _surfaceTexCache = new Map();
let _texLoader = null;

function _loadCachedTexture(url, isColor = false) {
  if (!url) return null;
  if (_surfaceTexCache.has(url)) return _surfaceTexCache.get(url);
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null; // Headless Node test environment
  }
  try {
    if (!_texLoader) _texLoader = new THREE.TextureLoader();
    const tex = _texLoader.load(url, (loaded) => {
      loaded.needsUpdate = true;
    });
    tex.flipY = false;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    _surfaceTexCache.set(url, tex);
    G.assets?.markShared?.(tex);   // wird von vielen Bauwerken benutzt: beim Abriss nicht freigeben
    return tex;
  } catch (e) {
    return null;
  }
}

export function preloadArchitecturalTextures() {
  if (typeof window === 'undefined') return;
  for (const surf of Object.values(SURFACE_TEXTURES)) {
    if (surf.baseColorUrl) _loadCachedTexture(surf.baseColorUrl, true);
    if (surf.normalUrl) _loadCachedTexture(surf.normalUrl, false);
    if (surf.roughnessUrl) _loadCachedTexture(surf.roughnessUrl, false);
    if (surf.ormUrl) _loadCachedTexture(surf.ormUrl, false);
  }
  _loadCachedTexture('assets/village/models/T_RoundTiles_BaseColor.png', true);
  _loadCachedTexture('assets/village/models/T_RoundTiles_Normal.png', false);
  _loadCachedTexture('assets/village/models/T_RoundTiles_Roughness.png', false);
}

function _applySurfaceToMaterial(mat, surfaceKey) {
  const surf = SURFACE_TEXTURES[surfaceKey] || SURFACE_TEXTURES.plaster;
  if (!mat || !surf) return mat;
  return _once(`${mat.uuid}|${surfaceKey}`, () => _surfaceMaterial(mat, surf, surfaceKey));
}

/** Umgefärbte Materialien je Vorlage nur einmal anlegen: sonst hätte jedes Wandstück seine eigenen. */
const _styledMats = new Map();
const _greys = new Map();
function _greyTexture(url) {
  if (typeof document === 'undefined') return null;
  if (_greys.has(url)) return _greys.get(url);
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#ccc';
  g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c), like = _loadCachedTexture(url, true);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.flipY = like ? like.flipY : false;
  t.anisotropy = 4;
  _greys.set(url, t);
  G.assets?.markShared?.(t);
  const img = new Image();
  img.onload = () => {
    g.drawImage(img, 0, 0, 512, 512);
    const d = g.getImageData(0, 0, 512, 512), p = d.data;
    let sum = 0;
    for (let i = 0; i < p.length; i += 4) sum += p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11;
    const gain = 190 / Math.max(1, sum / (p.length / 4));
    for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = Math.min(255, (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) * gain);
    g.putImageData(d, 0, 0);
    t.needsUpdate = true;
  };
  img.src = url;
  return t;
}

function _once(key, make) {
  let m = _styledMats.get(key);
  if (!m) { m = make(); _styledMats.set(key, m); }
  return m;
}

function _surfaceMaterial(mat, surf, surfaceKey) {
  const cloned = mat.clone();
  cloned.name = mat.name; // Preserve original slot identifier (MI_Plaster, MI_Brick, etc.)

  if (cloned.color) {
    if (typeof window === 'undefined') {
      // In headless Node tests without DOM image loading, set deterministic color from hex
      cloned.color.set(surf.hex);
    } else {
      cloned.color.setHex(surf.color ?? 0xffffff);
    }
  }
  if (surf.roughness !== undefined && cloned.roughness !== undefined) {
    cloned.roughness = surf.roughness;
  }

  const flat = surf.plain && !/Trim|Frame/i.test(mat.name || '') ? surf.plain : null;
  const baseMap = _loadCachedTexture(flat ? `${flat}BaseColor.png` : surf.baseColorUrl, true);
  if (baseMap) {
    cloned.map = baseMap;
  }
  const normalMap = _loadCachedTexture(flat ? `${flat}Normal.png` : surf.normalUrl, false);
  if (normalMap) {
    cloned.normalMap = normalMap;
  }
  const roughMap = _loadCachedTexture(flat ? `${flat}Roughness.png` : surf.roughnessUrl || surf.ormUrl, false);
  if (roughMap) {
    cloned.roughnessMap = roughMap;
  }

  cloned.side = THREE.DoubleSide;
  cloned.shadowSide = THREE.DoubleSide;
  cloned.userData = { ...(mat.userData || {}), appliedSurface: surfaceKey, appliedSurfaceId: surfaceKey };
  cloned.needsUpdate = true;
  return cloned;
}

/**
 * Dynamically applies the resolved Architectural Style Set (upper wall, lower sockel, frame/trim)
 * and optional Roof Style tinting to a cloned 3D component hierarchy.
 */
export function applyArchitecturalStyleToMesh(rootObject, styleConfig, roofStyleId = null) {
  if (!rootObject) return;

  // Handle roof style tinting and materials if this is a roof mesh
  if (roofStyleId) {
    const roofCfg = ROOF_STYLES.find((r) => r.id === roofStyleId);
    if (roofCfg) {
      rootObject.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const nextMats = mats.map((m) => {
          if (!m) return m;
          const mName = m.name || '';
          const isTileMat = /Roof|RoundTile|Tile/i.test(mName);
          const isWoodMat = /WoodTrim|RockTrim|Frame/i.test(mName);

          // Tile material handling
          if (isTileMat || (!isWoodMat && mats.length === 1)) return _once(`${m.uuid}|roof|${roofStyleId}`, () => {
            const c = m.clone();
            c.name = mName;
            const tileColor = (roofCfg.tileColor !== undefined && roofCfg.tileColor !== null) ? roofCfg.tileColor : 0xffffff;
            if (c.color) {
              if (typeof window === 'undefined') {
                c.color.set(roofCfg.color || '#b44e32');
              } else {
                c.color.setHex(tileColor);
              }
            }
            if (roofCfg.roughness !== undefined && c.roughness !== undefined) c.roughness = roofCfg.roughness;
            if (roofCfg.metalness !== undefined && c.metalness !== undefined) c.metalness = roofCfg.metalness;

            // Eigene Farben brauchen eine graue Vorlage: Grün auf gebranntem Rot ergäbe Schwarz.
            const skin = (url) => (tileColor === 0xffffff ? _loadCachedTexture(url, true) : _greyTexture(url));
            if (roofCfg.forceWoodTexture) {
              const woodTex = skin('assets/village/models/T_WoodShingles_BaseColor.png');
              if (woodTex) c.map = woodTex;
              const grain = _loadCachedTexture('assets/village/models/T_WoodShingles_Normal.png', false);
              if (grain) c.normalMap = grain;
              const dull = _loadCachedTexture('assets/village/models/T_WoodShingles_Roughness.png', false);
              if (dull) c.roughnessMap = dull;
            } else {
              const tileTex = skin('assets/village/models/T_RoundTiles_BaseColor.png');
              if (tileTex) c.map = tileTex;
              const tileNorm = _loadCachedTexture('assets/village/models/T_RoundTiles_Normal.png', false);
              if (tileNorm) c.normalMap = tileNorm;
              const tileRough = _loadCachedTexture('assets/village/models/T_RoundTiles_Roughness.png', false);
              if (tileRough) c.roughnessMap = tileRough;
            }
            c.side = THREE.DoubleSide;
            c.shadowSide = THREE.DoubleSide;
            c.userData = { ...(m.userData || {}), appliedRoofStyle: roofStyleId };
            c.needsUpdate = true;
            return c;
          });

          // Wood frame / rafters on roof components
          if (isWoodMat) return _once(`${m.uuid}|roofwood|${roofStyleId}`, () => {
            const c = m.clone();
            c.name = mName;
            if (c.color) {
              if (roofCfg.woodColor !== undefined && roofCfg.woodColor !== null) {
                c.color.setHex(roofCfg.woodColor);
              } else {
                c.color.setHex(0xffffff); // natural warm oak wood from texture
              }
            }
            const woodTex = _loadCachedTexture('assets/village/models/T_WoodTrim_BaseColor.png', true);
            if (woodTex) c.map = woodTex;
            c.side = THREE.DoubleSide;
            c.shadowSide = THREE.DoubleSide;
            c.userData = { ...(m.userData || {}), appliedRoofWoodStyle: roofStyleId };
            c.needsUpdate = true;
            return c;
          });

          return m;
        });
        obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
      });
      rootObject.userData.appliedRoofStyle = roofStyleId;
      return; // Roof is completely styled, skip facade wall styling
    }
  }

  if (!styleConfig) return;

  // First pass: check if rootObject contains MI_Plaster so we know if MI_Brick is a lower sockel or a standalone stone piece
  let hasPlasterSlot = false;
  rootObject.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m && /MI_Plaster/i.test(m.name || '')) {
        hasPlasterSlot = true;
      }
    }
  });

  rootObject.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const nextMats = mats.map((m) => {
      if (!m) return m;
      const mName = m.name || '';
      if (/MI_Plaster/i.test(mName)) {
        return _applySurfaceToMaterial(m, styleConfig.upper || 'plaster');
      }
      if (/MI_UnevenBrick|MI_Brick|MI_RedBrick/i.test(mName)) {
        // If the mesh has both MI_Plaster and MI_Brick, MI_Brick is the lower sockel.
        // If it only has MI_Brick (like a gable front or corner), use lower for corners/walls or upper for roof gables.
        const targetSurf = hasPlasterSlot ? (styleConfig.lower || 'brick') : (styleConfig.lower || styleConfig.upper || 'brick');
        return _applySurfaceToMaterial(m, targetSurf);
      }
      if (/MI_WoodTrim|MI_RockTrim/i.test(mName)) {
        return _applySurfaceToMaterial(m, styleConfig.frame || 'wood');
      }
      return m;
    });
    obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
  });

  rootObject.userData.appliedStyleConfig = styleConfig;
}

export function resolvePartForStyle(partOrAssetId, targetStyle, customMix = null) {
  if (!partOrAssetId || !targetStyle) return null;
  const part = typeof partOrAssetId === 'string'
    ? PART_REGISTRY.find((p) => p.id === partOrAssetId)
    : partOrAssetId;
  if (!part || !part.family) return part;

  // Direct match on part.style
  if (part.style === targetStyle) return part;
  const directMatch = PART_REGISTRY.find((p) => p.family === part.family && p.style === targetStyle);
  if (directMatch) return directMatch;

  // Roof mesh variant resolution
  if (part.category === 'roof') {
    const roofCfg = ROOF_STYLES.find((r) => r.id === targetStyle);
    const roofVariant = roofCfg?.meshVariant || targetStyle;
    const roofMatch = PART_REGISTRY.find((p) => p.family === part.family && p.style === roofVariant);
    return roofMatch || part;
  }

  // Architectural style meshVariant resolution ('fachwerk' | 'stein_putz' | 'bruchstein')
  const styleCfg = getArchitecturalStyleConfig(targetStyle, customMix);
  const desiredVariant = styleCfg.meshVariant || 'fachwerk';

  const variantMatch = PART_REGISTRY.find((p) => p.family === part.family && p.style === desiredVariant);
  if (variantMatch) return variantMatch;

  // Fallback: if 'bruchstein' doesn't have a dedicated mesh for e.g. flat door or wide round window,
  // use 'stein_putz' which has the 3-zone geometry (upper + lower sockel + frame) for all wall types!
  if (desiredVariant === 'bruchstein') {
    const threeZoneFallback = PART_REGISTRY.find((p) => p.family === part.family && p.style === 'stein_putz');
    if (threeZoneFallback) return threeZoneFallback;
  }

  return part;
}

export function resolveComponentEffectivePart(component, blueprint) {
  if (!component) return null;
  const basePart = PART_REGISTRY.find((p) => p.id === component.assetId);
  if (!basePart) return null;

  const isRoof = basePart.category === 'roof';
  const hasOverride = component.styleOverride && component.styleOverride !== 'default';

  // If neither component override nor explicit blueprint styleSet / roofStyle is configured, preserve exact placed part!
  if (!hasOverride) {
    if (isRoof && !blueprint?.roofStyle) return basePart;
    if (!isRoof && !blueprint?.styleSet) return basePart;
  }

  const globalStyle = isRoof
    ? (blueprint?.roofStyle || 'ziegel')
    : (blueprint?.styleSet || 'fachwerk_putz');
  const targetStyle = hasOverride ? component.styleOverride : globalStyle;
  const customMix = hasOverride ? (component.customSurfaceMix || component.surfaceMix || null) : (blueprint?.surfaceMix || null);

  if (!basePart.family) return basePart;
  return resolvePartForStyle(basePart, targetStyle, customMix) || basePart;
}

/** Dachdeckungen folgen dem Dachstil; Giebelmauern, Traufen und Stützen gehören zur Fassade. */
const ROOF_FACADE = /^(roof_front|roof_overhang|roof_support)/;
export function isRoofCovering(part) {
  return part?.category === 'roof' && !ROOF_FACADE.test(part.family || '');
}

export function resolveComponentStyleConfig(component, blueprint) {
  if (!component) return null;
  const basePart = PART_REGISTRY.find((p) => p.id === component.assetId);
  if (!basePart) return null;
  // Roof coverings are styled exclusively via ROOF_STYLES
  if (isRoofCovering(basePart)) return null;

  const isGable = basePart.category === 'roof';
  const isStructural = basePart.source === 'village' && (
    basePart.category === 'wall' ||
    basePart.category === 'structure' ||
    isGable
  );
  if (!isStructural) return null;

  const hasOverride = component.styleOverride && component.styleOverride !== 'default';
  if (!hasOverride && !blueprint?.styleSet && !blueprint?.surfaceMix) {
    return null;
  }
  const targetStyle = hasOverride ? component.styleOverride : (blueprint?.styleSet || 'fachwerk_putz');
  const compMix = component.surfaceMix || component.customSurfaceMix || null;
  const globalMix = blueprint?.surfaceMix || null;
  const mergedMix = (compMix || globalMix) ? { ...(globalMix || {}), ...(compMix || {}) } : null;
  const cfg = getArchitecturalStyleConfig(targetStyle, mergedMix);
  // Der Giebel sitzt über der Wand: er bekommt die obere Wandfläche, nicht den Sockel.
  return isGable ? { ...cfg, lower: cfg.upper, surfaces: { ...cfg.surfaces, lower: cfg.upper } } : cfg;
}

// ---------------------------------------------------------------------------
// ATOMIC PART REGISTRY (Building Workshop & Community Library Schema)
// ---------------------------------------------------------------------------
export const PART_REGISTRY = [
  // Procedural Multi-Layer Architectural Systems
  {
    id: 'part_multilayer_wall',
    name: 'Multi-Layer Wand (Individuelle Ebenen & PolyHaven)',
    category: 'wall',
    source: 'procedural',
    isMultiLayer: true,
    tintable: false,
    unlock: { type: 'free' },
    footprint: 4.0,
    cost: { wood: 15, stone: 15 }
  },
  // Fantasy Props MegaKit
  { id: 'part_prop_stall', name: 'Marktstand-Gerüst', category: 'furniture', source: 'props', path: 'assets/props/models/Stall_Empty.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'merchant', id: 'bp_market_stall', costGold: 60, label: 'Kaufbar bei Elena der Händlerin (60 Gold)' }, footprint: 1.8, cost: { wood: 25, gold: 20 } },
  { id: 'part_prop_stall_cart', name: 'Markt-Rollkarren', category: 'furniture', source: 'props', path: 'assets/props/models/Stall_Cart_Empty.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.5, cost: { wood: 20, gold: 15 } },
  { id: 'part_prop_anvil', name: 'Schmiedeamboss', category: 'production', source: 'props', path: 'assets/props/models/Anvil.gltf', tintable: false, unlock: { type: 'townTier', minTier: 2, label: 'Erfordert Siedlung Rang II (Weiler)' }, footprint: 0.9, cost: { iron: 20, stone: 15 } },
  { id: 'part_prop_workbench', name: 'Zimmermanns-Werkbank', category: 'production', source: 'props', path: 'assets/props/models/Workbench.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.4, cost: { wood: 30, iron: 10 } },
  { id: 'part_prop_whetstone', name: 'Drehbarer Schleifstein', category: 'production', source: 'props', path: 'assets/props/models/Whetstone.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 10, stone: 15 } },
  { id: 'part_prop_bookcase', name: 'Gelehrten-Buchwand', category: 'citadel', source: 'props', path: 'assets/props/models/Bookcase_2.gltf', tintable: true, tints: ['wood'], unlock: { type: 'quest', id: 'eightNames', label: 'Freigeschaltet durch „Die achte Frau im Register“.' }, footprint: 1.3, cost: { wood: 35, gold: 30 } },
  { id: 'part_prop_banner_1', name: 'Ritterliche Standarte', category: 'decor', source: 'props', path: 'assets/props/models/Banner_1.gltf', tintable: true, tints: ['cloth'], unlock: { type: 'free' }, footprint: 0.6, cost: { wood: 10, gold: 15 } },
  { id: 'part_prop_chest', name: 'Eichentruhe mit Eisenbeschlag', category: 'decor', source: 'props', path: 'assets/props/models/Chest_Wood.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 15, iron: 5 } },
  { id: 'part_prop_crate_apple', name: 'Gefüllte Apfel-Erntekiste', category: 'decor', source: 'props', path: 'assets/props/models/FarmCrate_Apple.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.7, cost: { wood: 8, food: 10 } },
  { id: 'part_prop_barrel_apples', name: 'Cidre- & Apfelfass', category: 'decor', source: 'props', path: 'assets/props/models/Barrel_Apples.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 10, food: 12 } },
  { id: 'part_prop_wall_lantern', name: 'Schmiedeeiserne Wandlaterne', category: 'lighting', source: 'props', path: 'assets/props/models/Lantern_Wall.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.5, cost: { iron: 8, gold: 10 } },
  { id: 'part_prop_weapon_rack', name: 'Waffenständer & Rüstungsablage', category: 'production', source: 'props', path: 'assets/props/models/WeaponStand.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.0, cost: { wood: 15, iron: 8 } },
  { id: 'part_prop_campfire', name: 'Lagerfeuer-Glutstelle', category: 'citadel', source: 'town', node: 'campfire', glb: TOWN_GLB, tintable: false, unlock: { type: 'free' }, footprint: 1.5, cost: { wood: 12, stone: 8 } },
  { id: 'part_prop_woodpile', name: 'Kaminholz-Stapel', category: 'citadel', source: 'town', node: 'woodpile', glb: TOWN_GLB, tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.2, cost: { wood: 20 } },
  { id: 'part_prop_waypoint', name: 'Runen-Station & Teleport-Obelisk', category: 'sanctuary', source: 'town', node: 'waypoint_stone', glb: TOWN_GLB, tintable: true, tints: ['glow'], unlock: { type: 'free' }, footprint: 1.6, cost: { stone: 40, gold: 25 } },
  { id: 'part_prop_portal', name: 'Glut-Portal', category: 'sanctuary', source: 'town', node: 'town_portal', glb: TOWN_GLB, tintable: false, unlock: { type: 'free' }, footprint: 1.8, cost: { stone: 50, gold: 40 } },

  // --- EMBERWILD CUSTOM BLENDER DEKORATIONS- & NUTZOBJEKTE ---
  { id: 'part_custom_ornate_bench', name: 'Geschnitzte Parkbank', category: 'decor', source: 'props', path: 'assets/models/custom/decor_ornate_bench.glb', tintable: false, unlock: { type: 'free' }, footprint: 1.1, cost: { wood: 14, iron: 6 } },
  { id: 'part_custom_tavern_table', name: 'Runder Tavernen-Tisch mit Krügen', category: 'decor', source: 'props', path: 'assets/models/custom/decor_tavern_table.glb', tintable: false, unlock: { type: 'free' }, footprint: 1.4, cost: { wood: 22, gold: 15 } },
  { id: 'part_custom_flower_planter', name: 'Steintrog mit Blumen & Kräutern', category: 'decor', source: 'props', path: 'assets/models/custom/decor_flower_planter.glb', tintable: false, unlock: { type: 'free' }, footprint: 1.0, cost: { stone: 14, wood: 4 } },
  { id: 'part_custom_herb_rack', name: 'Kräuter-Trockengestell', category: 'decor', source: 'props', path: 'assets/models/custom/decor_herb_rack.glb', tintable: false, unlock: { type: 'free' }, footprint: 1.0, cost: { wood: 16, gold: 10 } },
  { id: 'part_custom_stone_fountain', name: 'Quellbrunnen mit Kristallspitze', category: 'sanctuary', source: 'props', path: 'assets/models/custom/decor_stone_fountain.glb', tintable: false, unlock: { type: 'free' }, footprint: 2.0, cost: { stone: 45, gold: 35 } },
  { id: 'part_custom_weapon_rack', name: 'Waffenständer der Garde', category: 'production', source: 'props', path: 'assets/models/custom/decor_weapon_rack.glb', tintable: false, unlock: { type: 'free' }, footprint: 1.0, cost: { wood: 16, iron: 14 } },
  { id: 'part_custom_market_cart', name: 'Händlerkarren mit Leinenplane', category: 'decor', source: 'props', path: 'assets/models/custom/decor_market_cart.glb', tintable: false, unlock: { type: 'free' }, footprint: 1.6, cost: { wood: 28, gold: 20 } },
  { id: 'part_custom_waystone_arch', name: 'Blüten- & Ranken-Torbogen', category: 'decor', source: 'props', path: 'assets/models/custom/decor_waystone_arch.glb', tintable: false, unlock: { type: 'free' }, footprint: 1.8, cost: { stone: 24, wood: 18 } },
  { id: 'part_custom_training_dummy', name: 'Trainingspuppe der Garde', category: 'production', source: 'props', path: 'assets/models/custom/decor_training_dummy.glb', tintable: false, unlock: { type: 'free' }, footprint: 0.9, cost: { wood: 12, iron: 6 } },
  { id: 'part_custom_sundial', name: 'Sonnenuhr auf Steinsockel', category: 'decor', source: 'props', path: 'assets/models/custom/decor_sundial_pedestal.glb', tintable: false, unlock: { type: 'free' }, footprint: 0.9, cost: { stone: 18, gold: 18 } },
  { id: 'part_custom_wind_vane', name: 'Resonanz-Wetterfahne', category: 'decor', source: 'props', path: 'assets/models/custom/decor_wind_vane.glb', tintable: false, unlock: { type: 'free' }, footprint: 0.7, cost: { stone: 10, iron: 10 } },
  { id: 'part_custom_bell_stand', name: 'Hallsteiner Dorfglocke', category: 'decor', source: 'props', path: 'assets/models/custom/decor_bell_stand.glb', tintable: false, unlock: { type: 'free' }, footprint: 1.1, cost: { wood: 18, gold: 25 } },
  { id: 'part_custom_grindstone', name: 'Schleifstein der Schmiede', category: 'production', source: 'props', path: 'assets/models/custom/decor_grindstone.glb', tintable: false, unlock: { type: 'free' }, footprint: 0.9, cost: { wood: 12, stone: 16 } },
  { id: 'part_custom_resonance_lantern', name: 'Resonanz-Laterne', category: 'lighting', source: 'props', path: 'assets/models/custom/decor_resonance_lantern.glb', tintable: false, unlock: { type: 'free' }, footprint: 0.6, cost: { iron: 10, gold: 15 } },
  { id: 'part_custom_travel_gate', name: 'Glut-Reiseportal (Torbogen)', category: 'sanctuary', source: 'props', path: 'assets/models/custom/portal_travel_gate.glb', tintable: false, unlock: { type: 'free' }, footprint: 2.2, cost: { stone: 55, gold: 45 } },
  { id: 'part_custom_rift_obelisk', name: 'Geflechtriss-Obelisk (Rift-Portal)', category: 'sanctuary', source: 'props', path: 'assets/models/custom/portal_rift_obelisk.glb', tintable: true, tints: ['glow'], unlock: { type: 'free' }, footprint: 2.3, cost: { stone: 60, gold: 50 } },
  { id: 'part_custom_station_obelisk', name: 'Uldrun-Station-Obelisk', category: 'sanctuary', source: 'props', path: 'assets/models/custom/portal_station_obelisk.glb', tintable: true, tints: ['glow'], unlock: { type: 'free' }, footprint: 1.8, cost: { stone: 45, gold: 35 } },

  // ===========================================================================
  // MEDIEVAL VILLAGE MEGAKIT - WÄNDE, TORE & STRUKTUR
  // ===========================================================================

  // --- SET 1: FACHWERK MIT KREUZBALKEN (Diagonale Holzbalken unten, Putz oben) ---
  { id: 'part_village_wall_plaster', name: 'Fachwerkwand gerade mit Kreuzbalken', category: 'wall', family: 'wall_straight', style: 'fachwerk', source: 'village', path: 'assets/village/models/Wall_Plaster_Straight.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 15, stone: 10 } },
  { id: 'part_village_wall_win_flat2', name: 'Fachwerkwand mit Zwillingsfenster & Kreuzbalken', category: 'wall', family: 'wall_win_wide', style: 'fachwerk', source: 'village', path: 'assets/village/models/Wall_Plaster_Window_Wide_Flat2.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 22, stone: 10 } },
  { id: 'part_village_wall_wood_win_round', name: 'Fachwerkwand mit Rundfenster & Holzbalken', category: 'wall', family: 'wall_win_round', style: 'fachwerk', source: 'village', path: 'assets/village/models/Wall_Plaster_Wood_Window_Thin_Round.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 18, stone: 10 } },
  { id: 'part_village_wall_wood_win_wide_round', name: 'Fachwerkwand mit breitem Rundfenster & Holzbalken', category: 'wall', family: 'wall_win_wide_round', style: 'fachwerk', source: 'village', path: 'assets/village/models/Wall_Plaster_Wood_Window_Wide_Round.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 20, stone: 10 } },
  { id: 'part_village_wall_wood_door_flat', name: 'Fachwerkwand mit Rechtecktor & Holzbalken', category: 'wall', family: 'wall_door_flat', style: 'fachwerk', source: 'village', path: 'assets/village/models/Wall_Plaster_Wood_Door_Flat.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 18, stone: 8 } },
  { id: 'part_village_wall_wood_door_round', name: 'Fachwerkwand mit Rundbogentor & Holzbalken', category: 'wall', family: 'wall_door_round', style: 'fachwerk', source: 'village', path: 'assets/village/models/Wall_Plaster_Wood_Door_Round.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 20, stone: 8 } },
  { id: 'part_village_wall_wood_door_roundinset', name: 'Fachwerkwand mit Gewölbeportal & Holzbalken', category: 'wall', family: 'wall_door_roundinset', style: 'fachwerk', source: 'village', path: 'assets/village/models/Wall_Plaster_Wood_Door_RoundInset.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 22, stone: 8 } },
  { id: 'part_village_wall_woodgrid', name: 'Fachwerk-Holzgitterwand', category: 'wall', family: 'wall_grid', style: 'fachwerk', source: 'village', path: 'assets/village/models/Wall_Plaster_WoodGrid.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 20, stone: 8 } },
  { id: 'part_village_wood_corner', name: 'Fachwerk-Außenecke', category: 'wall', family: 'corner_exterior', style: 'fachwerk', source: 'village', path: 'assets/village/models/Corner_Exterior_Wood.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.2, cost: { wood: 25, stone: 15 } },
  { id: 'part_village_extwide_wood', name: 'Breite Fachwerk-Hausecke', category: 'wall', family: 'corner_wide', style: 'fachwerk', source: 'village', path: 'assets/village/models/Corner_ExteriorWide_Wood.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.5, cost: { wood: 35 } },
  { id: 'part_village_corner_interior', name: 'Fachwerk-Innenecke (groß)', category: 'wall', family: 'corner_interior', style: 'fachwerk', source: 'village', path: 'assets/village/models/Corner_Interior_Big.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 1.2, cost: { wood: 20, stone: 10 } },
  { id: 'part_village_corner_interior_small', name: 'Fachwerk-Innenecke (kompakt)', category: 'wall', family: 'corner_interior_small', style: 'fachwerk', source: 'village', path: 'assets/village/models/Corner_Interior_Small.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 1.0, cost: { wood: 16, stone: 8 } },

  // --- SET 2: STEIN-PUTZ-SET (Steinsockel unten, Putz oben) ---
  { id: 'part_village_wall_plaster_stone_base', name: 'Putzwand mit Steinsockel gerade (3m)', category: 'wall', family: 'wall_straight', style: 'stein_putz', source: 'village', path: 'assets/village/models/Wall_Plaster_Straight_Base.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 12, stone: 18 } },
  { id: 'part_village_wall_plaster_stone_l', name: 'Putzwand mit Steinsockel (Abschluss links)', category: 'wall', family: 'wall_straight_l', style: 'stein_putz', source: 'village', path: 'assets/village/models/Wall_Plaster_Straight_L.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 12, stone: 18 } },
  { id: 'part_village_wall_plaster_stone_r', name: 'Putzwand mit Steinsockel (Abschluss rechts)', category: 'wall', family: 'wall_straight_r', style: 'stein_putz', source: 'village', path: 'assets/village/models/Wall_Plaster_Straight_R.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 12, stone: 18 } },
  { id: 'part_village_wall_win_wide', name: 'Putzwand mit Breitfenster & Steinsockel', category: 'wall', family: 'wall_win_wide', style: 'stein_putz', source: 'village', path: 'assets/village/models/Wall_Plaster_Window_Wide_Flat.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 18, stone: 16 } },
  { id: 'part_village_wall_win_wide_round', name: 'Putzwand mit breitem Rundfenster & Steinsockel', category: 'wall', family: 'wall_win_wide_round', style: 'stein_putz', source: 'village', path: 'assets/village/models/Wall_Plaster_Window_Wide_Round.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 18, stone: 16 } },
  { id: 'part_village_wall_win_round', name: 'Putzwand mit schmalem Rundfenster & Steinsockel', category: 'wall', family: 'wall_win_round', style: 'stein_putz', source: 'village', path: 'assets/village/models/Wall_Plaster_Window_Thin_Round.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 16, stone: 16 } },
  { id: 'part_village_wall_door_flat', name: 'Putzwand mit Rechtecktor & Steinsockel', category: 'wall', family: 'wall_door_flat', style: 'stein_putz', source: 'village', path: 'assets/village/models/Wall_Plaster_Door_Flat.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 14, stone: 16 } },
  { id: 'part_village_wall_door_round', name: 'Putzwand mit Rundbogentor & Steinsockel', category: 'wall', family: 'wall_door_round', style: 'stein_putz', source: 'village', path: 'assets/village/models/Wall_Plaster_Door_Round.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 16, stone: 16 } },
  { id: 'part_village_wall_door_roundinset', name: 'Putzwand mit Gewölbeportal & Steinsockel', category: 'wall', family: 'wall_door_roundinset', style: 'stein_putz', source: 'village', path: 'assets/village/models/Wall_Plaster_Door_RoundInset.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 18, stone: 16 } },
  { id: 'part_village_brick_corner', name: 'Quaderstein-Außenecke', category: 'wall', family: 'corner_exterior', style: 'stein_putz', source: 'village', path: 'assets/village/models/Corner_Exterior_Brick.gltf', tintable: true, tints: ['stone'], unlock: { type: 'townTier', minTier: 2, label: 'Erfordert Siedlung Rang II (Weiler)' }, footprint: 1.2, cost: { stone: 30 } },
  { id: 'part_village_extwide_brick', name: 'Breite Quaderstein-Außenecke', category: 'wall', family: 'corner_wide', style: 'stein_putz', source: 'village', path: 'assets/village/models/Corner_ExteriorWide_Brick.gltf', tintable: true, tints: ['stone'], unlock: { type: 'townTier', minTier: 2, label: 'Erfordert Siedlung Rang II (Weiler)' }, footprint: 1.5, cost: { stone: 40 } },
  { id: 'part_village_corner_interior_brick', name: 'Stein-Putz-Innenecke', category: 'wall', family: 'corner_interior', style: 'stein_putz', source: 'village', path: 'assets/village/models/Corner_Interior_Big.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 1.2, cost: { wood: 15, stone: 18 } },

  // --- VOLLSTEIN & MAUERBÖGEN ---
  { id: 'part_village_wall_brick', name: 'Bruchsteinmauer gerade', category: 'wall', family: 'wall_straight', style: 'bruchstein', source: 'village', path: 'assets/village/models/Wall_UnevenBrick_Straight.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { stone: 25 } },
  { id: 'part_village_wall_brick_win_wide', name: 'Bruchsteinwand mit Breitfenster', category: 'wall', family: 'wall_win_wide', style: 'bruchstein', source: 'village', path: 'assets/village/models/Wall_UnevenBrick_Window_Wide_Flat.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { stone: 28, iron: 4 } },
  { id: 'part_village_wall_brick_win_thin', name: 'Bruchsteinwand mit Schießscharte', category: 'wall', family: 'wall_win_round', style: 'bruchstein', source: 'village', path: 'assets/village/models/Wall_UnevenBrick_Window_Thin_Round.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { stone: 30 } },
  { id: 'part_village_wall_brick_door_round', name: 'Steinwand mit Rundbogenportal', category: 'wall', family: 'wall_door_round', style: 'bruchstein', source: 'village', path: 'assets/village/models/Wall_UnevenBrick_Door_Round.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { stone: 32 } },
  { id: 'part_village_wall_arch', name: 'Großer Stein-Mauerbogen', category: 'wall', family: 'wall_arch', style: 'bruchstein', source: 'village', path: 'assets/village/models/Wall_Arch.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 2.2, cost: { stone: 35 } },

  // --- HALBHOHE MAUERN & BRÜSTUNGEN (50% Raumhöhe / 1.5m) ---
  { id: 'part_village_halfwall_plaster', name: 'Halbhohe Fachwerkmauer / Brüstung (1.5m)', category: 'wall', family: 'halfwall_straight', style: 'fachwerk', isHalfWall: true, baseScaleY: 0.5, source: 'village', path: 'assets/village/models/Wall_Plaster_Straight.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 8, stone: 6 } },
  { id: 'part_village_halfwall_stone_base', name: 'Halbhohe Putzmauer mit Steinsockel (1.5m)', category: 'wall', family: 'halfwall_straight', style: 'stein_putz', isHalfWall: true, baseScaleY: 0.5, source: 'village', path: 'assets/village/models/Wall_Plaster_Straight_Base.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 6, stone: 10 } },
  { id: 'part_village_halfwall_brick', name: 'Halbhohe Bruchsteinmauer / Zinne (1.5m)', category: 'wall', family: 'halfwall_straight', style: 'bruchstein', isHalfWall: true, baseScaleY: 0.5, source: 'village', path: 'assets/village/models/Wall_UnevenBrick_Straight.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { stone: 14 } },
  { id: 'part_village_halfwall_woodgrid', name: 'Halbhohes Fachwerk-Holzgitter / Geländer (1.5m)', category: 'wall', family: 'halfwall_grid', style: 'fachwerk', isHalfWall: true, baseScaleY: 0.5, source: 'village', path: 'assets/village/models/Wall_Plaster_WoodGrid.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 10, stone: 4 } },

  // ===========================================================================
  // MEDIEVAL VILLAGE MEGAKIT - DÄCHER & GIEBEL
  // ===========================================================================

  // --- DACHZIEGEL-SERIE (Giebel- & Gaubendächer) ---
  { id: 'part_village_roof_round_2x2', name: 'Ziegeldach Giebel 2x2', category: 'roof', family: 'roof_2x2', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTile_2x1.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 15, stone: 15 } },
  { id: 'part_village_roof_round_2x4', name: 'Ziegeldach Giebel 2x4', category: 'roof', family: 'roof_2x4', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_2x4_RoundTile.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 2.2, cost: { wood: 20, stone: 18 } },
  { id: 'part_village_roof_round_2x6', name: 'Ziegeldach Giebel 2x6', category: 'roof', family: 'roof_2x6', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTiles_2x6.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 2.4, cost: { wood: 25, stone: 22 } },
  { id: 'part_village_roof_round_4x4', name: 'Ziegeldach Giebel 4x4', category: 'roof', family: 'roof_4x4', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTiles_4x4.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 2.6, cost: { wood: 25, stone: 25 } },
  { id: 'part_village_roof_round_4x6', name: 'Ziegeldach Giebel 4x6', category: 'roof', family: 'roof_4x6', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTiles_4x6.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 3.0, cost: { wood: 32, stone: 30 } },
  { id: 'part_village_roof_round_6x6', name: 'Großes Ziegeldach 6x6', category: 'roof', family: 'roof_6x6', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTiles_6x6.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 3.4, cost: { wood: 42, stone: 38 } },
  { id: 'part_village_roof_modular', name: 'Modulares Ziegeldach-Element', category: 'roof', source: 'village', path: 'assets/village/models/Roof_Modular_RoundTiles.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 1.5, cost: { wood: 12, stone: 10 } },
  { id: 'part_village_roof_dormer', name: 'Dachgaube mit Ziegeldach', category: 'roof', source: 'village', path: 'assets/village/models/Roof_Dormer_RoundTile.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 1.4, cost: { wood: 18, stone: 12 } },
  { id: 'part_village_roof_tower', name: 'Spitzes Turmdach Ziegel', category: 'roof', source: 'village', path: 'assets/village/models/Roof_Tower_RoundTiles.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'townTier', minTier: 2, label: 'Erfordert Siedlung Rang II (Weiler)' }, footprint: 2.0, cost: { wood: 35, stone: 30, gold: 20 } },
  { id: 'part_village_roof_front_brick4', name: 'Giebelstein-Front 4m', category: 'roof', family: 'roof_front_4', style: 'bruchstein', source: 'village', path: 'assets/village/models/Roof_Front_Brick4.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 2.4, cost: { stone: 25 } },
  { id: 'part_village_roof_front_brick6', name: 'Große Giebelstein-Front 6m', category: 'roof', family: 'roof_front_6', style: 'bruchstein', source: 'village', path: 'assets/village/models/Roof_Front_Brick6.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 3.2, cost: { stone: 35 } },
  { id: 'part_village_overhang_plaster', name: 'Fachwerk-Dachüberhang & Traufe', category: 'roof', family: 'roof_overhang', style: 'fachwerk', source: 'village', path: 'assets/village/models/Overhang_Roof_Plaster.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 1.6, cost: { wood: 14, stone: 8 } },
  { id: 'part_village_overhang_brick', name: 'Mauerstein-Dachüberhang', category: 'roof', family: 'roof_overhang', style: 'bruchstein', source: 'village', path: 'assets/village/models/Overhang_Roof_UnevenBricks.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 1.6, cost: { stone: 16 } },

  // --- HOLZDACH-SERIE (Klassische Holzplanken & Schindeldächer) ---
  { id: 'part_village_roof_wood_2x2', name: 'Holzdach Giebel 2x2', category: 'roof', family: 'roof_2x2', style: 'holz', source: 'village', path: 'assets/village/models/Roof_Wooden_2x2.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 20 } },
  { id: 'part_village_roof_wood_2x4', name: 'Holzdach Giebel 2x4', category: 'roof', family: 'roof_2x4', style: 'holz', source: 'village', path: 'assets/village/models/Roof_Wooden_2x4.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 2.2, cost: { wood: 28 } },
  { id: 'part_village_roof_wood_2x6', name: 'Holzdach Giebel 2x6', category: 'roof', family: 'roof_2x6', style: 'holz', source: 'village', path: 'assets/village/models/Roof_Wooden_2x6.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 2.4, cost: { wood: 36 } },
  { id: 'part_village_roof_wood_4x4', name: 'Holzdach Giebel 4x4', category: 'roof', family: 'roof_4x4', style: 'holz', source: 'village', path: 'assets/village/models/Roof_Wooden_4x4.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 2.6, cost: { wood: 38 } },
  { id: 'part_village_roof_wood_4x6', name: 'Holzdach Giebel 4x6', category: 'roof', family: 'roof_4x6', style: 'holz', source: 'village', path: 'assets/village/models/Roof_Wooden_4x6.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 3.0, cost: { wood: 48 } },
  { id: 'part_village_roof_wood_6x6', name: 'Großes Holzdach 6x6', category: 'roof', family: 'roof_6x6', style: 'holz', source: 'village', path: 'assets/village/models/Roof_Wooden_6x6.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 3.4, cost: { wood: 60 } },
  { id: 'part_village_roof_wood_center', name: 'Holzschindeldach Giebel', category: 'roof', source: 'village', path: 'assets/village/models/Roof_Wooden_2x1_Center.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.8, cost: { wood: 20 } },
  { id: 'part_village_roof_wood_corner', name: 'Holzschindeldach Ecke', category: 'roof', source: 'village', path: 'assets/village/models/Roof_Wooden_2x1_Corner.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.8, cost: { wood: 22 } },

  // Medieval Village MegaKit - Treppen & Aufgänge
  { id: 'part_village_stairs_exterior', name: 'Außentreppe Stein gerade', category: 'stairs', source: 'village', path: 'assets/village/models/Stairs_Exterior_Straight.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 2.0, cost: { stone: 25 } },
  { id: 'part_village_stairs_platform', name: 'Treppen-Zwischenpodest Stein', category: 'stairs', source: 'village', path: 'assets/village/models/Stairs_Exterior_Platform.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 1.6, cost: { stone: 18 } },
  { id: 'part_village_stairs_rails', name: 'Innentreppe Holz mit Geländer', category: 'stairs', source: 'village', path: 'assets/village/models/Stair_Interior_Rails.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.8, cost: { wood: 24 } },
  { id: 'part_village_stairs_solid', name: 'Massivholz-Innentreppe', category: 'stairs', source: 'village', path: 'assets/village/models/Stair_Interior_Solid.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.8, cost: { wood: 22 } },

  // Medieval Village MegaKit - Tore & Portale (Fachwerk & Stein)
  { id: 'part_village_doorframe_wood_flat', name: 'Fachwerk-Holztürrahmen flach', category: 'structure', source: 'village', path: 'assets/village/models/DoorFrame_Flat_WoodDark.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.2, cost: { wood: 15 } },
  { id: 'part_village_doorframe_wood_round', name: 'Fachwerk-Holztürrahmen Rundbogen', category: 'structure', source: 'village', path: 'assets/village/models/DoorFrame_Round_WoodDark.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.2, cost: { wood: 18 } },
  { id: 'part_village_door_flat', name: 'Rechteckige Eichentür einfach', category: 'structure', source: 'village', path: 'assets/village/models/Door_1_Flat.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.0, cost: { wood: 18, iron: 8 } },
  { id: 'part_village_door_4_flat', name: 'Getäfelte Fachwerk-Tür', category: 'structure', source: 'village', path: 'assets/village/models/Door_4_Flat.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.0, cost: { wood: 16 } },
  { id: 'part_village_door_8_flat', name: 'Beschlagene Fachwerk-Tür', category: 'structure', source: 'village', path: 'assets/village/models/Door_8_Flat.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.0, cost: { wood: 20, iron: 5 } },
  { id: 'part_village_round_door', name: 'Gepanzerte Eichentür Rundbogen', category: 'structure', source: 'village', path: 'assets/village/models/Door_1_Round.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.0, cost: { wood: 20, iron: 10 } },
  { id: 'part_village_door_4_round', name: 'Getäfelte Rundbogen-Fachwerktür', category: 'structure', source: 'village', path: 'assets/village/models/Door_4_Round.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.0, cost: { wood: 18 } },
  { id: 'part_village_door_8_round', name: 'Beschlagene Rundbogen-Fachwerktür', category: 'structure', source: 'village', path: 'assets/village/models/Door_8_Round.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.0, cost: { wood: 22, iron: 6 } },
  { id: 'part_village_brick_doorframe', name: 'Rundbogen-Steinportalrahmen', category: 'structure', source: 'village', path: 'assets/village/models/DoorFrame_Round_Brick.gltf', tintable: true, tints: ['stone'], unlock: { type: 'townTier', minTier: 2, label: 'Erfordert Siedlung Rang II (Weiler)' }, footprint: 1.4, cost: { stone: 35, iron: 10 } },
  { id: 'part_village_doorframe_flat', name: 'Rechteck-Steinportalrahmen', category: 'structure', source: 'village', path: 'assets/village/models/DoorFrame_Flat_Brick.gltf', tintable: true, tints: ['stone'], unlock: { type: 'townTier', minTier: 2, label: 'Erfordert Siedlung Rang II (Weiler)' }, footprint: 1.3, cost: { stone: 30, iron: 8 } },
  { id: 'part_village_balcony', name: 'Kreuzstreben-Fachwerkbalkon', category: 'structure', source: 'village', path: 'assets/village/models/Balcony_Cross_Straight.gltf', tintable: true, tints: ['wood'], unlock: { type: 'townTier', minTier: 3, label: 'Erfordert Siedlung Rang III (Feste)' }, footprint: 1.6, cost: { wood: 30 } },
  { id: 'part_village_balcony_corner', name: 'Fachwerk-Eckbalkon', category: 'structure', source: 'village', path: 'assets/village/models/Balcony_Cross_Corner.gltf', tintable: true, tints: ['wood'], unlock: { type: 'townTier', minTier: 3, label: 'Erfordert Siedlung Rang III (Feste)' }, footprint: 1.6, cost: { wood: 35 } },
  { id: 'part_village_balcony_simple', name: 'Einfacher Holzsteg-Balkon', category: 'structure', source: 'village', path: 'assets/village/models/Balcony_Simple_Straight.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.4, cost: { wood: 20 } },

  // Medieval Village MegaKit - Böden, Wege & Fundamente
  { id: 'part_path_cobble_round', name: 'Runder Pflasterstein-Weg', category: 'foundation', source: 'town', node: 'ground_cobble_patch', glb: 'assets/models/env_town.glb', tintable: false, unlock: { type: 'free' }, footprint: 2.2, cost: { stone: 15 }, isWalkable: true },
  { id: 'part_village_floor_brick', name: 'Mauerstein-Pflasterplatte', category: 'foundation', source: 'village', path: 'assets/village/models/Floor_Brick.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 1.8, cost: { stone: 25 }, isWalkable: true },
  { id: 'part_village_floor_redbrick', name: 'Rote Ziegelstein-Pflasterplatte', category: 'foundation', source: 'village', path: 'assets/village/models/Floor_RedBrick.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 1.8, cost: { stone: 20 }, isWalkable: true },
  { id: 'part_village_floor_unevenbrick', name: 'Rustikaler Bruchstein-Gehweg', category: 'foundation', source: 'village', path: 'assets/village/models/Floor_UnevenBrick.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 1.8, cost: { stone: 20 }, isWalkable: true },
  { id: 'part_village_floor_wood', name: 'Dunkle Eichendielen-Platte', category: 'foundation', source: 'village', path: 'assets/village/models/Floor_WoodDark.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.8, cost: { wood: 25 }, isWalkable: true },
  { id: 'part_village_floor_wood_light', name: 'Helle Kieferndielen-Platte', category: 'foundation', source: 'village', path: 'assets/village/models/Floor_WoodLight.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.8, cost: { wood: 20 }, isWalkable: true },
  { id: 'part_village_floor_wood_half', name: 'Schmaler Holzsteg-Gehweg', category: 'foundation', source: 'village', path: 'assets/village/models/Floor_WoodDark_Half1.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.0, cost: { wood: 12 }, isWalkable: true },

  // Medieval Village MegaKit - Fenster & Architektur-Details
  { id: 'part_village_win_thin_round', name: 'Fachwerk-Rundfenster mit Holzsprossen', category: 'decor', source: 'village', path: 'assets/village/models/Window_Thin_Round1.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 6 } },
  { id: 'part_village_win_thin_flat', name: 'Schmales Fachwerk-Fenster flach', category: 'decor', source: 'village', path: 'assets/village/models/Window_Thin_Flat1.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 6 } },
  { id: 'part_village_win_wide_round', name: 'Breites Fachwerk-Rundfenster', category: 'decor', source: 'village', path: 'assets/village/models/Window_Wide_Round1.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.1, cost: { wood: 10 } },
  { id: 'part_village_window_glass', name: 'Großes Butzenscheiben-Fenster mit Holzrahmen', category: 'decor', source: 'village', path: 'assets/village/models/Window_Wide_Flat1.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.9, cost: { wood: 10, gold: 5 } },
  { id: 'part_village_shutters_thin_open', name: 'Fachwerk-Fensterläden Rundbogen offen', category: 'decor', source: 'village', path: 'assets/village/models/WindowShutters_Thin_Round_Open.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 6 } },
  { id: 'part_village_shutters_thin_closed', name: 'Fachwerk-Fensterläden Rundbogen geschlossen', category: 'decor', source: 'village', path: 'assets/village/models/WindowShutters_Thin_Round_Closed.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 6 } },
  { id: 'part_village_window_shutters', name: 'Geöffnete Holzfensterläden Breitfenster', category: 'decor', source: 'village', path: 'assets/village/models/WindowShutters_Wide_Flat_Open.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 8 } },
  { id: 'part_village_shutters_wide_round_open', name: 'Breite Rundbogen-Fensterläden offen', category: 'decor', source: 'village', path: 'assets/village/models/WindowShutters_Wide_Round_Open.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.1, cost: { wood: 8 } },
  { id: 'part_village_prop_chimney', name: 'Mauerwerk-Kamin & Schornstein', category: 'decor', source: 'village', path: 'assets/village/models/Prop_Chimney.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 1.2, cost: { stone: 20, iron: 5 } },
  { id: 'part_village_prop_chimney2', name: 'Rustikaler Schornstein mit Haube', category: 'decor', source: 'village', path: 'assets/village/models/Prop_Chimney2.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 1.2, cost: { stone: 22, iron: 8 } },
  { id: 'part_village_fence_wood', name: 'Einfaches Holzzaun-Element', category: 'decor', source: 'village', path: 'assets/village/models/Prop_WoodenFence_Single.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.4, cost: { wood: 8 } },
  { id: 'part_village_fence_metal', name: 'Schmiedeeisernes Gitterzaun-Element', category: 'decor', source: 'village', path: 'assets/village/models/Prop_MetalFence_Simple.gltf', tintable: false, unlock: { type: 'free' }, footprint: 1.4, cost: { iron: 12 } },

  // Weitere Möbel & Einrichtungs-Elemente
  { id: 'part_prop_chair', name: 'Geschnitzter Holzstuhl', category: 'furniture', source: 'props', path: 'assets/props/models/Chair_1.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.6, cost: { wood: 8 } },
  { id: 'part_prop_table_large', name: 'Große Rittersaal-Tafel', category: 'furniture', source: 'props', path: 'assets/props/models/Table_Large.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.8, cost: { wood: 30 } },
  { id: 'part_prop_bed', name: 'Zwillings-Strohbett', category: 'furniture', source: 'props', path: 'assets/props/models/Bed_Twin1.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 1.4, cost: { wood: 22, food: 5 } },
  { id: 'part_prop_bench', name: 'Gemeinde-Sitzbank', category: 'furniture', source: 'props', path: 'assets/props/models/Bench.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.1, cost: { wood: 14 } },
  { id: 'part_prop_shelf_arch', name: 'Gewölbte Wandnische & Regal', category: 'furniture', source: 'props', path: 'assets/props/models/Shelf_Arch.gltf', tintable: true, tints: ['wood', 'stone'], unlock: { type: 'free' }, footprint: 1.0, cost: { wood: 18, stone: 10 } },
  { id: 'part_prop_weapon_stand', name: 'Krieger-Waffenständer', category: 'production', source: 'props', path: 'assets/props/models/WeaponStand.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.9, cost: { wood: 16, iron: 12 } },
  { id: 'part_prop_cauldron', name: 'Kupferner Braukessel', category: 'production', source: 'props', path: 'assets/props/models/Cauldron.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.8, cost: { iron: 20 } },
  { id: 'part_prop_chandelier', name: 'Schmiedeeiserner Radleuchter', category: 'lighting', source: 'props', path: 'assets/props/models/Chandelier.gltf', tintable: false, unlock: { type: 'townTier', minTier: 2, label: 'Erfordert Siedlung Rang II (Weiler)' }, footprint: 1.2, cost: { iron: 15, gold: 15 } },

  // ===========================================================================
  // NATUR, BÄUME & FLORA
  // ===========================================================================
  { id: 'part_nature_tree_oak', name: 'Mächtige Dorfeiche', category: 'nature', source: 'nature', path: 'assets/nature/CommonTree_1.gltf', tintable: false, unlock: { type: 'free' }, footprint: 3.5, cost: { wood: 20 } },
  { id: 'part_nature_tree_birch', name: 'Schlanke Weißbirke', category: 'nature', source: 'nature', path: 'assets/nature/BirchTree_1.gltf', tintable: false, unlock: { type: 'free' }, footprint: 2.4, cost: { wood: 15 } },
  { id: 'part_nature_tree_pine', name: 'Hochgewachsene Waldkiefer', category: 'nature', source: 'nature', path: 'assets/nature/Pine_1.gltf', tintable: false, unlock: { type: 'free' }, footprint: 2.8, cost: { wood: 18 } },
  { id: 'part_nature_tree_maple', name: 'Schattiger Bergahorn', category: 'nature', source: 'nature', path: 'assets/nature/MapleTree_1.gltf', tintable: false, unlock: { type: 'free' }, footprint: 3.0, cost: { wood: 20 } },
  { id: 'part_nature_bush_flowers', name: 'Blühender Zierstrauch', category: 'nature', source: 'nature', path: 'assets/nature/Bush_Common_Flowers.gltf', tintable: false, unlock: { type: 'free' }, footprint: 1.5, cost: { wood: 6 } },
  { id: 'part_nature_bush_common', name: 'Dichter Heckenstrauch', category: 'nature', source: 'nature', path: 'assets/nature/Bush_Common.gltf', tintable: false, unlock: { type: 'free' }, footprint: 1.4, cost: { wood: 5 } },
  { id: 'part_nature_flowers', name: 'Buntes Wildblumen-Beet', category: 'nature', source: 'nature', path: 'assets/nature/Flower_3_Group.gltf', tintable: false, unlock: { type: 'free' }, footprint: 1.2, cost: { gold: 2 } },
  { id: 'part_nature_fern', name: 'Wald-Farnpflanze', category: 'nature', source: 'nature', path: 'assets/nature/Fern_1.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 2 } },
  { id: 'part_nature_clover', name: 'Sattgrüne Klee- & Rasenfläche', category: 'nature', source: 'nature', path: 'assets/nature/Clover_1.gltf', tintable: false, unlock: { type: 'free' }, footprint: 1.6, cost: { gold: 1 }, isWalkable: true },
  { id: 'part_nature_rock', name: 'Moosbewachsener Zierfelsen', category: 'nature', source: 'nature', path: 'assets/nature/Rock_Medium_1.gltf', tintable: false, unlock: { type: 'free' }, footprint: 1.8, cost: { stone: 15 } },

  // ===========================================================================
  // FARM, AGRAR & FELDER
  // ===========================================================================
  { id: 'part_farm_haystack', name: 'Großer Heuschober', category: 'farm', source: 'fields', node: 'haystack', glb: FIELDS_GLB, tintable: false, unlock: { type: 'free' }, footprint: 2.2, cost: { wood: 15, food: 10 } },
  { id: 'part_farm_hay_bale', name: 'Gebundener Heuballen', category: 'farm', source: 'fields', node: 'hay_bale', glb: FIELDS_GLB, tintable: false, unlock: { type: 'free' }, footprint: 1.2, cost: { wood: 5, food: 4 } },
  { id: 'part_farm_scarecrow', name: 'Traditionelle Vogelscheuche', category: 'farm', source: 'fields', node: 'scarecrow', glb: FIELDS_GLB, tintable: false, unlock: { type: 'free' }, footprint: 1.0, cost: { wood: 12, iron: 2 } },
  { id: 'part_farm_crate_apple', name: 'Erntefrische Apfelkiste', category: 'farm', source: 'props', path: 'assets/props/models/FarmCrate_Apple.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 8, food: 8 } },
  { id: 'part_farm_crate_empty', name: 'Stapelbare Gemüsekiste', category: 'farm', source: 'props', path: 'assets/props/models/FarmCrate_Empty.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 6 } },
  { id: 'part_farm_fence_broken', name: 'Altes Ackerzaun-Segment', category: 'farm', source: 'fields', node: 'fence_field_broken', glb: FIELDS_GLB, tintable: false, unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 8 } },
  { id: 'part_farm_fence_town', name: 'Rustikaler Weide- & Koppelzaun', category: 'farm', source: 'town', node: 'fence_town', glb: 'assets/models/env_town.glb', tintable: false, unlock: { type: 'free' }, footprint: 2.0, cost: { wood: 10 } },
  { id: 'part_path_dirt_stones', name: 'Kies- & Feldweg-Steine', category: 'foundation', source: 'fields', node: 'road_stones', glb: FIELDS_GLB, tintable: false, unlock: { type: 'free' }, footprint: 2.0, cost: { stone: 10 }, isWalkable: true },

  // --- GROSSE DÄCHER, GIEBEL & STÜTZEN ---
  { id: 'part_village_roof_round_4x8', name: 'Ziegeldach Giebel 4x8', category: 'roof', family: 'roof_4x8', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTiles_4x8.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 3.7, cost: { wood: 27, stone: 55 } },
  { id: 'part_village_roof_round_6x4', name: 'Ziegeldach Giebel 6x4', category: 'roof', family: 'roof_6x4', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTiles_6x4.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 3.1, cost: { wood: 25, stone: 50 } },
  { id: 'part_village_roof_round_6x8', name: 'Ziegeldach Giebel 6x8', category: 'roof', family: 'roof_6x8', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTiles_6x8.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 4.3, cost: { wood: 40, stone: 80 } },
  { id: 'part_village_roof_round_6x10', name: 'Ziegeldach Giebel 6x10', category: 'roof', family: 'roof_6x10', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTiles_6x10.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 5.0, cost: { wood: 47, stone: 95 } },
  { id: 'part_village_roof_round_6x12', name: 'Ziegeldach Giebel 6x12', category: 'roof', family: 'roof_6x12', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTiles_6x12.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 5.6, cost: { wood: 55, stone: 110 } },
  { id: 'part_village_roof_round_6x14', name: 'Ziegeldach Giebel 6x14', category: 'roof', family: 'roof_6x14', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTiles_6x14.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 6.2, cost: { wood: 62, stone: 125 } },
  { id: 'part_village_roof_round_8x8', name: 'Ziegeldach Giebel 8x8', category: 'roof', family: 'roof_8x8', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTiles_8x8.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 5.0, cost: { wood: 55, stone: 110 } },
  { id: 'part_village_roof_round_8x10', name: 'Ziegeldach Giebel 8x10', category: 'roof', family: 'roof_8x10', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTiles_8x10.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 5.6, cost: { wood: 65, stone: 130 } },
  { id: 'part_village_roof_round_8x12', name: 'Ziegeldach Giebel 8x12', category: 'roof', family: 'roof_8x12', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTiles_8x12.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 6.2, cost: { wood: 75, stone: 150 } },
  { id: 'part_village_roof_round_8x14', name: 'Ziegeldach Giebel 8x14', category: 'roof', family: 'roof_8x14', style: 'ziegel', source: 'village', path: 'assets/village/models/Roof_RoundTiles_8x14.gltf', tintable: true, tints: ['wood', 'cloth'], unlock: { type: 'free' }, footprint: 6.8, cost: { wood: 85, stone: 170 } },
  { id: 'part_village_roof_front_brick2', name: 'Giebelstein-Front 2m', category: 'roof', family: 'roof_front_2', style: 'bruchstein', source: 'village', path: 'assets/village/models/Roof_Front_Brick2.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 1.6, cost: { stone: 14 } },
  { id: 'part_village_roof_front_brick8', name: 'Giebelstein-Front 8m', category: 'roof', family: 'roof_front_8', style: 'bruchstein', source: 'village', path: 'assets/village/models/Roof_Front_Brick8.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 4.2, cost: { stone: 52 } },
  { id: 'part_village_roof_supports', name: 'Giebelbalken mit Streben', category: 'roof', family: 'roof_support_front', style: 'fachwerk', source: 'village', path: 'assets/village/models/Roof_FrontSupports.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 2.4, cost: { wood: 16 } },
  { id: 'part_village_roof_support', name: 'Dachstrebe', category: 'roof', family: 'roof_support', style: 'fachwerk', source: 'village', path: 'assets/village/models/Roof_Support2.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.6, cost: { wood: 6 } },
  { id: 'part_village_prop_support', name: 'Schräge Vordachstütze', category: 'structure', source: 'village', path: 'assets/village/models/Prop_Support.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 8 } },
  { id: 'part_village_wall_brick_door_flat', name: 'Steinwand mit Rechtecktor', category: 'wall', family: 'wall_door_flat', style: 'bruchstein', source: 'village', path: 'assets/village/models/Wall_UnevenBrick_Door_Flat.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 1.8, cost: { stone: 24 } },
  { id: 'part_village_wall_brick_win_wide_round', name: 'Bruchsteinwand mit breitem Rundfenster', category: 'wall', family: 'wall_win_wide_round', style: 'bruchstein', source: 'village', path: 'assets/village/models/Wall_UnevenBrick_Window_Wide_Round.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 1.8, cost: { stone: 24 } },
  { id: 'part_village_balcony_simple_corner', name: 'Einfacher Eckbalkon', category: 'structure', source: 'village', path: 'assets/village/models/Balcony_Simple_Corner.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.6, cost: { wood: 14 } },
  { id: 'part_village_stairs_sides', name: 'Freitreppe mit Wangen', category: 'stairs', source: 'village', path: 'assets/village/models/Stairs_Exterior_Sides.gltf', tintable: false, unlock: { type: 'free' }, footprint: 2.0, cost: { stone: 24 } },
  { id: 'part_village_win_roof', name: 'Dachfenster schmal', category: 'decor', source: 'village', path: 'assets/village/models/Window_Roof_Thin.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 8, iron: 2 } },
  { id: 'part_village_vine1', name: 'Efeuranke lang', category: 'nature', source: 'village', path: 'assets/village/models/Prop_Vine1.gltf', tintable: false, unlock: { type: 'free' }, footprint: 1.2, cost: { food: 2 } },
  { id: 'part_village_vine2', name: 'Efeuranke breit', category: 'nature', source: 'village', path: 'assets/village/models/Prop_Vine2.gltf', tintable: false, unlock: { type: 'free' }, footprint: 1.2, cost: { food: 2 } },
  { id: 'part_village_vine4', name: 'Efeuranke klein', category: 'nature', source: 'village', path: 'assets/village/models/Prop_Vine4.gltf', tintable: false, unlock: { type: 'free' }, footprint: 1.2, cost: { food: 2 } },
  { id: 'part_village_vine5', name: 'Efeu über Eck', category: 'nature', source: 'village', path: 'assets/village/models/Prop_Vine5.gltf', tintable: false, unlock: { type: 'free' }, footprint: 1.2, cost: { food: 2 } },
  { id: 'part_village_vine6', name: 'Efeuteppich', category: 'nature', source: 'village', path: 'assets/village/models/Prop_Vine6.gltf', tintable: false, unlock: { type: 'free' }, footprint: 1.2, cost: { food: 2 } },
  { id: 'part_village_border', name: 'Steineinfassung gerade', category: 'foundation', source: 'village', path: 'assets/village/models/Prop_ExteriorBorder_Straight1.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 1.4, cost: { stone: 6 } },
  { id: 'part_village_border_corner', name: 'Steineinfassung Ecke', category: 'foundation', source: 'village', path: 'assets/village/models/Prop_ExteriorBorder_Corner.gltf', tintable: true, tints: ['stone'], unlock: { type: 'free' }, footprint: 0.8, cost: { stone: 4 } },
  { id: 'part_village_crate', name: 'Schwere Transportkiste', category: 'decor', source: 'village', path: 'assets/village/models/Prop_Crate.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.1, cost: { wood: 12 } },
  { id: 'part_village_wagon', name: 'Planwagen-Untergestell', category: 'decor', source: 'village', path: 'assets/village/models/Prop_Wagon.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 2.6, cost: { wood: 36, iron: 8 } },

  // --- HAUSRAT, VORRÄTE & LICHT ---
  { id: 'part_prop_barrel', name: 'Eichenfass', category: 'decor', source: 'props', path: 'assets/props/models/Barrel.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 10 } },
  { id: 'part_prop_barrel_holder', name: 'Liegendes Schankfass', category: 'decor', source: 'props', path: 'assets/props/models/Barrel_Holder.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.2, cost: { wood: 18, iron: 4 } },
  { id: 'part_prop_crate_wooden', name: 'Beschlagene Holzkiste', category: 'decor', source: 'props', path: 'assets/props/models/Crate_Wooden.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.1, cost: { wood: 12 } },
  { id: 'part_prop_crate_metal', name: 'Eisenkiste', category: 'decor', source: 'props', path: 'assets/props/models/Crate_Metal.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.9, cost: { iron: 14 } },
  { id: 'part_prop_crate_carrot', name: 'Kiste mit Möhren', category: 'farm', source: 'props', path: 'assets/props/models/FarmCrate_Carrot.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.7, cost: { wood: 8, food: 8 } },
  { id: 'part_prop_bag', name: 'Getreidesack', category: 'farm', source: 'props', path: 'assets/props/models/Bag.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.6, cost: { food: 8 } },
  { id: 'part_prop_bed_single', name: 'Doppelbett mit Decke', category: 'furniture', source: 'props', path: 'assets/props/models/Bed_Twin2.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.8, cost: { wood: 24, gold: 6 } },
  { id: 'part_prop_cabinet', name: 'Anrichte', category: 'furniture', source: 'props', path: 'assets/props/models/Cabinet.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.2, cost: { wood: 18 } },
  { id: 'part_prop_nightstand', name: 'Wandbord mit Fächern', category: 'furniture', source: 'props', path: 'assets/props/models/Nightstand_Shelf.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.7, cost: { wood: 12 } },
  { id: 'part_prop_stool', name: 'Schemel', category: 'furniture', source: 'props', path: 'assets/props/models/Stool.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.5, cost: { wood: 6 } },
  { id: 'part_prop_shelf_simple', name: 'Wandregal', category: 'furniture', source: 'props', path: 'assets/props/models/Shelf_Simple.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.1, cost: { wood: 8 } },
  { id: 'part_prop_shelf_bottles', name: 'Regal mit Flaschen', category: 'furniture', source: 'props', path: 'assets/props/models/Shelf_Small_Bottles.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.1, cost: { wood: 12, gold: 6 } },
  { id: 'part_prop_peg_rack', name: 'Hakenleiste', category: 'furniture', source: 'props', path: 'assets/props/models/Peg_Rack.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 1.1, cost: { wood: 6 } },
  { id: 'part_prop_bookstand', name: 'Lesepult', category: 'furniture', source: 'props', path: 'assets/props/models/BookStand.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.7, cost: { wood: 12, gold: 8 } },
  { id: 'part_prop_book_stack', name: 'Bücherstapel', category: 'decor', source: 'props', path: 'assets/props/models/Book_Stack_1.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.3, cost: { gold: 6 } },
  { id: 'part_prop_book_group', name: 'Bücherreihe', category: 'decor', source: 'props', path: 'assets/props/models/BookGroup_Medium_1.gltf', tintable: false, unlock: { type: 'free' }, footprint: 1.0, cost: { gold: 12 } },
  { id: 'part_prop_scroll', name: 'Schriftrolle', category: 'decor', source: 'props', path: 'assets/props/models/Scroll_1.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.3, cost: { gold: 4 } },
  { id: 'part_prop_mug', name: 'Bierkrug', category: 'decor', source: 'props', path: 'assets/props/models/Mug.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.2, cost: { wood: 2 } },
  { id: 'part_prop_plate', name: 'Teller', category: 'decor', source: 'props', path: 'assets/props/models/Table_Plate.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.4, cost: { iron: 2 } },
  { id: 'part_prop_chalice', name: 'Kelch', category: 'decor', source: 'props', path: 'assets/props/models/Chalice.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.2, cost: { gold: 6 } },
  { id: 'part_prop_vase', name: 'Bauchige Vase', category: 'decor', source: 'props', path: 'assets/props/models/Vase_2.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.7, cost: { stone: 6 } },
  { id: 'part_prop_vase_tall', name: 'Schlanke Vase', category: 'decor', source: 'props', path: 'assets/props/models/Vase_4.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.4, cost: { stone: 5 } },
  { id: 'part_prop_pot', name: 'Kochtopf', category: 'decor', source: 'props', path: 'assets/props/models/Pot_1.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.5, cost: { iron: 5 } },
  { id: 'part_prop_bucket', name: 'Holzeimer', category: 'decor', source: 'props', path: 'assets/props/models/Bucket_Wooden_1.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.5, cost: { wood: 4 } },
  { id: 'part_prop_rope', name: 'Aufgerolltes Seil', category: 'decor', source: 'props', path: 'assets/props/models/Rope_2.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 4 } },
  { id: 'part_prop_banner_2', name: 'Langes Wappenbanner', category: 'decor', source: 'props', path: 'assets/props/models/Banner_2.gltf', tintable: true, tints: ['cloth'], unlock: { type: 'free' }, footprint: 0.6, cost: { wood: 10, gold: 15 } },
  { id: 'part_prop_shield', name: 'Holzschild', category: 'decor', source: 'props', path: 'assets/props/models/Shield_Wooden.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.6, cost: { wood: 8, iron: 4 } },
  { id: 'part_prop_sword', name: 'Bronzeschwert', category: 'decor', source: 'props', path: 'assets/props/models/Sword_Bronze.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.3, cost: { iron: 10 } },
  { id: 'part_prop_dummy', name: 'Übungspuppe', category: 'production', source: 'props', path: 'assets/props/models/Dummy.gltf', tintable: true, tints: ['wood'], unlock: { type: 'free' }, footprint: 0.8, cost: { wood: 14 } },
  { id: 'part_prop_anvil_log', name: 'Amboss auf Eichenblock', category: 'production', source: 'props', path: 'assets/props/models/Anvil_Log.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.9, cost: { iron: 30, wood: 6 } },
  { id: 'part_prop_candle_triple', name: 'Dreiarmiger Kerzenleuchter', category: 'lighting', source: 'props', path: 'assets/props/models/CandleStick_Triple.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.4, cost: { iron: 5, gold: 4 } },
  { id: 'part_prop_candle', name: 'Tischkerze', category: 'lighting', source: 'props', path: 'assets/props/models/CandleStick.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.3, cost: { iron: 2 } },
  { id: 'part_prop_candle_stand', name: 'Standleuchter', category: 'lighting', source: 'props', path: 'assets/props/models/CandleStick_Stand.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.5, cost: { iron: 8, gold: 6 } },
  { id: 'part_prop_torch_wall', name: 'Eiserne Wandfackel', category: 'lighting', source: 'props', path: 'assets/props/models/Torch_Metal.gltf', tintable: false, unlock: { type: 'free' }, footprint: 0.4, cost: { iron: 6, wood: 2 } },
];

// ---------------------------------------------------------------------------
// MODULAR DUNGEON THEME REGISTRY
// ---------------------------------------------------------------------------
export const DUNGEON_THEME_SETS = [
  {
    id: 'dungeon_modular_classic',
    name: 'Klassisches Steinverlies & Gewölbe',
    basePath: 'assets/dungeon/.Updated Modular Dungeon - May 2019/OBJ/',
    stoneType: 'granite',
    features: ['iron_grate', 'torch_sconce', 'mossy_arch', 'dungeon_cell'],
    loreDescription: 'Tief unter den Ruinen erstreckt sich ein Labyrinth aus behauenem Granit und Kerkern.',
  },
  {
    id: 'dungeon_modular_royal_crypt',
    name: 'Königliche Glutgruft',
    basePath: 'assets/dungeon/.Updated Modular Dungeon - May 2019/OBJ/',
    stoneType: 'slate',
    features: ['gilded_pillar', 'tomb_altar', 'ember_brazier'],
    loreDescription: 'Ruhestätte der alten Herrscher von Hallstein mit feuerfesten Basaltarkaden.',
  },
];

// ---------------------------------------------------------------------------
// MODULAR CHARACTER OUTFIT REGISTRY (Heldengewänder)
// ---------------------------------------------------------------------------
export const MODULAR_OUTFIT_SETS = [
  { id: 'outfit_peasant_male', name: 'Siedler-Wams (Männlich)', type: 'full_outfit', path: 'assets/outfits/models/Peasant_Male.gltf', tier: 1, armor: 12 },
  { id: 'outfit_peasant_female', name: 'Siedler-Tracht (Weiblich)', type: 'full_outfit', path: 'assets/outfits/models/Peasant_Female.gltf', tier: 1, armor: 12 },
  { id: 'outfit_ranger_male', name: 'Waldläufer-Rüstzeug (Männlich)', type: 'full_outfit', path: 'assets/outfits/models/Ranger_Male.gltf', tier: 2, armor: 24, critPct: 4 },
  { id: 'outfit_ranger_female', name: 'Waldläufer-Lederharnisch (Weiblich)', type: 'full_outfit', path: 'assets/outfits/models/Ranger_Female.gltf', tier: 2, armor: 24, critPct: 4 },
  { id: 'acc_pauldron_left', name: 'Beschlagene Schulterkappe (Links)', type: 'pauldron', path: 'assets/outfits/models/Pauldron_Left.gltf', tier: 1, armor: 6 },
  { id: 'acc_pauldron_right', name: 'Beschlagene Schulterkappe (Rechts)', type: 'pauldron', path: 'assets/outfits/models/Pauldron_Right.gltf', tier: 1, armor: 6 },
  { id: 'acc_hood', name: 'Kapuze der Schattenwacht', type: 'helmet', path: 'assets/outfits/models/Hood.gltf', tier: 1, armor: 8, evasion: 3 },
];

// ---------------------------------------------------------------------------
// MASTER CATALOG OF BUILDABLE 3D STRUCTURES
// ---------------------------------------------------------------------------
export const BUILDING_BLUEPRINTS = [
  // =========================================================================
  // 1. ZITADELLE & SCHLOSS (NUR IN EMBERWATCH & PROVINZEN)
  // =========================================================================
  {
    id: 'citadel_royal_forge',
    name: 'Königliche Esse & Waffenarsenal',
    subtitle: 'Meisterschmiede der Hochritter',
    category: 'citadel',
    svg: BLUEPRINT_SVGS.citadel_forge,
    allowedAreas: ['town', 'province'],
    cost: { wood: 50, stone: 85, iron: 45, gold: 120 },
    footprint: { radius: 2.85, colliderRadius: 2.3 },
    workSteps: 4,
    stats: {
      population: 2,
      defense: 65,
      production: { iron: 24, gold: 25 },
      heroBuff: { damagePct: 6 },
      bonusLabel: '+65 Festungs-Wehrkraft · +6% Waffenschaden · +24 Eisen',
    },
    interactAction: 'sharpen',
    desc: 'Eine massive Festungsschmiede mit mächtigem Schornstein, zweifachen Waffenständern und Glutfeuer. Schmiedet Waffen für die königliche Garde.',
    foundationScale: 1.25,
    light: { color: 0xff7b29, intensity: 7.2, distance: 11.0, lx: 0, ly: 2.2, lz: 0.4 },
    pieces: [
      { glb: TOWN_GLB, node: 'forge', lx: 0, lz: -0.6, rot: 0, scale: 0.95 },
      { glb: TOWN_GLB, node: 'anvil', lx: 0, lz: 1.2, rot: 0, scale: 1.15 },
      { glb: TOWN_GLB, node: 'weapon_rack', lx: -1.8, lz: 0.2, rot: 0.5, scale: 1.1 },
      { glb: TOWN_GLB, node: 'weapon_rack', lx: 1.8, lz: 0.2, rot: -0.5, scale: 1.1 },
      { glb: PROPS_GLB, node: 'brazier', lx: -1.6, lz: 1.4, rot: 0, scale: 1.1 },
      { glb: PROPS_GLB, node: 'brazier', lx: 1.6, lz: 1.4, rot: 0, scale: 1.1 },
      { glb: TOWN_GLB, node: 'banner_pole', lx: 0, lz: -1.8, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'citadel_arcane_spire',
    name: 'Arkanes Sanktuarium & Observatorium',
    subtitle: 'Astralwarte des Ordens der Stille',
    category: 'citadel',
    svg: BLUEPRINT_SVGS.citadel_spire,
    allowedAreas: ['town', 'province'],
    cost: { wood: 45, stone: 90, essence: 35, gold: 150 },
    footprint: { radius: 2.85, colliderRadius: 2.25 },
    workSteps: 5,
    stats: {
      population: 1,
      defense: 55,
      production: { essence: 22, gold: 30 },
      heroBuff: { xpPct: 8, allStatsPct: 4 },
      bonusLabel: '+22 Essenz · +8% Helden-XP · +4% Alle Werte',
    },
    interactAction: 'wardstone_pulse',
    desc: 'Ein sakraler Steinturm mit rotierendem Schwebekristall, Portalkreis und arkanen Feuern zur Bündelung der Himmelsmagie.',
    foundationScale: 1.25,
    light: { color: 0xa870ff, intensity: 7.8, distance: 12.0, lx: 0, ly: 2.5, lz: 0.4 },
    crystal: { glb: PROPS_GLB, node: 'shrine_crystal', lx: 0, ly: 1.8, lz: 0.4, scale: 1.35 },
    pieces: [
      { glb: FIELDS_GLB, node: 'chapel_tower', lx: 0, lz: -3.9, rot: 0, scale: 0.34 },
      { glb: PROPS_GLB, node: 'portal_ring', lx: 0, lz: 0.4, rot: 0, scale: 0.95 },
      { glb: FIELDS_GLB, node: 'wayside_shrine', lx: 0, lz: 0.4, rot: 0, scale: 1.05 },
      { glb: PROPS_GLB, node: 'brazier', lx: -1.6, lz: 1.2, rot: 0, scale: 1.1 },
      { glb: PROPS_GLB, node: 'brazier', lx: 1.6, lz: 1.2, rot: 0, scale: 1.1 },
    ],
  },
  {
    id: 'citadel_knights_barracks',
    name: 'Ordens-Ritterkaserne & Waffenkammer',
    subtitle: 'Garnisons-Quartier der Paladine',
    category: 'citadel',
    svg: BLUEPRINT_SVGS.citadel_barracks,
    allowedAreas: ['town', 'province'],
    cost: { wood: 80, stone: 110, iron: 35, gold: 160 },
    footprint: { radius: 3.2, colliderRadius: 2.6 },
    workSteps: 5,
    stats: {
      population: 4,
      defense: 120,
      production: { iron: 15, gold: 35 },
      heroBuff: { armorPct: 8, maxHp: 60 },
      bonusLabel: '+120 Wehrkraft · +8% Rüstung · +60 Max-LP',
    },
    desc: 'Ein befestigtes Steinquartier mit schweren Eichentoren, Waffenständern und Wachbannern. Beherbergt die Eliteritter von Hallstein.',
    foundationScale: 1.35,
    light: { color: 0xffa445, intensity: 7.0, distance: 11.5, lx: 0, ly: 2.6, lz: 1.0 },
    pieces: [
      { glb: TOWN_GLB, node: 'house_c', lx: 0, lz: -0.8, rot: 0, scale: 0.75 },
      { glb: TOWN_GLB, node: 'weapon_rack', lx: -1.8, lz: 1.0, rot: 0.3, scale: 1.1 },
      { glb: TOWN_GLB, node: 'banner_pole', lx: -2.0, lz: 1.6, rot: 0, scale: 1.0 },
      { glb: TOWN_GLB, node: 'banner_pole', lx: 2.0, lz: 1.6, rot: 0, scale: 1.0 },
      { glb: PROPS_GLB, node: 'brazier', lx: 1.6, lz: 1.1, rot: 0, scale: 1.1 },
    ],
  },
  {
    id: 'citadel_treasury_vault',
    name: 'Reichs-Schatzkammer & Archiv',
    subtitle: 'Befestigter Tresorbau für Gold & Relikte',
    category: 'citadel',
    svg: BLUEPRINT_SVGS.citadel_vault,
    allowedAreas: ['town', 'province'],
    cost: { wood: 40, stone: 130, iron: 50, gold: 200 },
    footprint: { radius: 2.75, colliderRadius: 2.15 },
    workSteps: 4,
    stats: {
      population: 0,
      defense: 70,
      production: { gold: 65 },
      heroBuff: { goldFindPct: 15 },
      bonusLabel: '+65 Gold pro Zyklus · +15% Goldfund',
    },
    desc: 'Ein aus fugenlosem Granit errichtetes Schatzgewölbe mit gravierten Eisenbeschlägen zur sicheren Verwahrung der Kronkasse.',
    foundationScale: 1.15,
    light: { color: 0xffd060, intensity: 7.2, distance: 11.0, lx: 0, ly: 2.2, lz: 0.8 },
    pieces: [
      { glb: FIELDS_GLB, node: 'mausoleum', lx: 0, lz: -0.6, rot: 0, scale: 0.72 },
      { glb: PROPS_GLB, node: 'chest_ornate', lx: 0, lz: 0.8, rot: 0, scale: 1.15 },
      { glb: TOWN_GLB, node: 'banner_pole', lx: -1.8, lz: 1.2, rot: 0, scale: 0.95 },
      { glb: TOWN_GLB, node: 'banner_pole', lx: 1.8, lz: 1.2, rot: 0, scale: 0.95 },
      { glb: PROPS_GLB, node: 'brazier', lx: 0, lz: 1.8, rot: 0, scale: 1.05 },
    ],
  },

  // =========================================================================
  // 2. WOHNRAUM & VOLK (NUR IM WEILER / DORF & PROVINZEN)
  // =========================================================================
  {
    id: 'village_cottage',
    name: 'Weiler-Bauernkate',
    subtitle: 'Wohnstätte für Siedler & Holzfäller',
    category: 'housing',
    svg: BLUEPRINT_SVGS.cottage,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 25, stone: 10, gold: 30 },
    footprint: { radius: 2.35, colliderRadius: 1.95 },
    workSteps: 3,
    stats: {
      population: 2,
      defense: 5,
      production: { gold: 8 },
      bonusLabel: '+2 Dorfbewohner · +8 Gold/Zyklus',
    },
    desc: 'Ein wetterfestes Fachwerkhaus mit Kaminfeuer und Holzstapel. Bietet zwei Siedlern Schutz vor dem Glutregen.',
    foundationScale: 0.95,
    light: { color: 0xffa855, intensity: 4.5, distance: 8.5, lx: 0, ly: 2.2, lz: 1.1 },
    pieces: [
      { glb: TOWN_GLB, node: 'house_a', lx: 0, lz: -0.4, rot: 0, scale: 0.62 },
      { glb: TOWN_GLB, node: 'woodpile', lx: -1.6, lz: 0.8, rot: 0.3, scale: 0.95 },
      { glb: TOWN_GLB, node: 'lamp_post', lx: 1.5, lz: 1.4, rot: -0.2, scale: 0.88 },
    ],
  },
  {
    id: 'village_gable_house',
    name: 'Großes Giebelhaus',
    subtitle: 'Bürgerhaus der Handwerkerzunft',
    category: 'housing',
    svg: BLUEPRINT_SVGS.gable_house,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 45, stone: 25, gold: 65 },
    footprint: { radius: 2.65, colliderRadius: 2.15 },
    workSteps: 4,
    stats: {
      population: 4,
      defense: 10,
      production: { gold: 16, food: 4 },
      bonusLabel: '+4 Dorfbewohner · +16 Gold & +4 Nahrung',
    },
    desc: 'Zweistöckiges Giebelhaus mit Vorratsfässern und Rastbank. Zieht wohlhabende Handwerker in den Weiler.',
    foundationScale: 1.1,
    light: { color: 0xffb260, intensity: 5.5, distance: 9.5, lx: 0, ly: 2.5, lz: 1.3 },
    pieces: [
      { glb: TOWN_GLB, node: 'house_b', lx: 0, lz: -0.5, rot: 0, scale: 0.64 },
      { glb: TOWN_GLB, node: 'bench', lx: -1.2, lz: 1.4, rot: 0.1, scale: 0.95 },
      { glb: TOWN_GLB, node: 'barrels_stack', lx: 1.6, lz: 0.9, rot: -0.4, scale: 0.92 },
      { glb: TOWN_GLB, node: 'lamp_post', lx: -1.8, lz: 1.5, rot: 0, scale: 0.92 },
    ],
  },
  {
    id: 'village_longhouse',
    name: 'Dorf-Langhaus & Halle',
    subtitle: 'Versammlungshalle & Söldnerquartier',
    category: 'housing',
    svg: BLUEPRINT_SVGS.longhouse,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 75, stone: 45, iron: 15, gold: 120 },
    footprint: { radius: 3.1, colliderRadius: 2.45 },
    workSteps: 5,
    stats: {
      population: 6,
      defense: 25,
      production: { gold: 28, food: 8 },
      heroBuff: { xpPct: 5 },
      bonusLabel: '+6 Bewohner · +28 Gold · +5% Helden-XP',
    },
    desc: 'Eine stolze Halle mit eisenbeschlagenen Toren, Ordensbannern und wärmenden Feuerschalen.',
    foundationScale: 1.25,
    light: { color: 0xffa448, intensity: 6.8, distance: 11.0, lx: 0, ly: 2.6, lz: 1.4 },
    pieces: [
      { glb: TOWN_GLB, node: 'house_c', lx: 0, lz: -0.6, rot: 0, scale: 0.68 },
      { glb: PROPS_GLB, node: 'brazier', lx: -1.8, lz: 1.5, rot: 0, scale: 1.0 },
      { glb: PROPS_GLB, node: 'brazier', lx: 1.8, lz: 1.5, rot: 0, scale: 1.0 },
      { glb: TOWN_GLB, node: 'banner_pole', lx: -2.2, lz: 1.1, rot: 0.2, scale: 0.9 },
      { glb: TOWN_GLB, node: 'banner_pole', lx: 2.2, lz: 1.1, rot: -0.2, scale: 0.9 },
    ],
  },
  {
    id: 'village_healer_hut',
    name: 'Kräuter- & Heilerstube',
    subtitle: 'Alchemie-Kessel & Wundversorgung',
    category: 'housing',
    svg: BLUEPRINT_SVGS.healer_hut,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 40, stone: 20, essence: 12, gold: 55 },
    footprint: { radius: 2.45, colliderRadius: 1.9 },
    workSteps: 4,
    stats: {
      population: 2,
      defense: 10,
      production: { essence: 7, food: 5 },
      heroBuff: { hpRegen: 1.5 },
      bonusLabel: '+7 Essenz/Zyklus · +1.5 LP/s · Interaktive Heilquelle',
    },
    interactAction: 'heal',
    desc: 'Duftende Kräuterbündel trocknen unter dem Vordach. Reisende und der Held können sich hier jederzeit kostenfrei heilen.',
    foundationScale: 0.95,
    light: { color: 0x66ffaa, intensity: 5.0, distance: 9.0, lx: 0, ly: 2.2, lz: 0.9 },
    pieces: [
      { glb: TOWN_GLB, node: 'healer_hut', lx: 0, lz: -0.3, rot: 0, scale: 0.78 },
      { glb: TOWN_GLB, node: 'barrels_stack', lx: -1.5, lz: 0.8, rot: 0.4, scale: 0.88 },
      { glb: PROPS_GLB, node: 'brazier', lx: 1.4, lz: 1.2, rot: 0, scale: 0.92 },
    ],
  },
  {
    id: 'village_market_stall',
    name: 'Marktstand & Kontorzelt',
    subtitle: 'Warentausch & Karawanenposten',
    category: 'housing',
    svg: BLUEPRINT_SVGS.market_stall,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 30, stone: 10, gold: 45 },
    footprint: { radius: 2.15, colliderRadius: 1.65 },
    workSteps: 3,
    stats: {
      population: 1,
      defense: 5,
      production: { gold: 22 },
      heroBuff: { goldFindPct: 5 },
      bonusLabel: '+22 Gold/Zyklus · +5% Goldfund',
    },
    desc: 'Ein bunt betuchter Marktstand voller Handelsgüter, Kisten und Fässer für durchziehende Karawanen.',
    foundationScale: 0.88,
    light: { color: 0xffba5c, intensity: 4.2, distance: 8.0, lx: 0, ly: 2.0, lz: 0.6 },
    pieces: [
      { glb: TOWN_GLB, node: 'merchant_stall', lx: 0, lz: -0.2, rot: 0, scale: 0.82 },
      { glb: PROPS_GLB, node: 'crate', lx: -1.3, lz: 0.9, rot: 0.3, scale: 0.95 },
      { glb: TOWN_GLB, node: 'barrels_stack', lx: 1.4, lz: 0.7, rot: -0.2, scale: 0.9 },
    ],
  },

  // =========================================================================
  // 3. WERKSTÄTTEN & ERNTE (NUR IM WEILER / DORF & PROVINZEN)
  // =========================================================================
  {
    id: 'village_sawmill',
    name: 'Zimmermannsplatz & Holzlager',
    subtitle: 'Stammverarbeitung & Brennholz',
    category: 'production',
    svg: BLUEPRINT_SVGS.sawmill,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 25, stone: 15, gold: 35 },
    footprint: { radius: 2.35, colliderRadius: 1.8 },
    workSteps: 3,
    stats: {
      population: 0,
      defense: 8,
      production: { wood: 16 },
      bonusLabel: '+16 Holz pro Produktionszyklus',
    },
    desc: 'Richtet geschlagene Baumstämme aus den Wäldern zu kantigen Eichenbalken und trockenen Holzscheiten ab.',
    foundationScale: 0.92,
    light: { color: 0xffa855, intensity: 4.0, distance: 7.5, lx: -1.2, ly: 2.0, lz: 1.0 },
    pieces: [
      { glb: TOWN_GLB, node: 'woodpile', lx: -0.9, lz: -0.4, rot: 0.2, scale: 1.2 },
      { glb: FIELDS_GLB, node: 'log_fallen', lx: 0.9, lz: -0.5, rot: 0.5, scale: 0.92 },
      { glb: FIELDS_GLB, node: 'stump_a', lx: -0.2, lz: 0.9, rot: 0, scale: 1.1 },
      { glb: TOWN_GLB, node: 'haycart', lx: 1.4, lz: 0.8, rot: -0.6, scale: 0.82 },
      { glb: TOWN_GLB, node: 'lamp_post', lx: -1.5, lz: 1.1, rot: 0.3, scale: 0.9 },
    ],
  },
  {
    id: 'village_smithy',
    name: 'Feldschmiede & Schmelzesse',
    subtitle: 'Roheisen-Verhüttung & Waffenschärfung',
    category: 'production',
    svg: BLUEPRINT_SVGS.smithy,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 35, stone: 40, iron: 15, gold: 65 },
    footprint: { radius: 2.5, colliderRadius: 1.95 },
    workSteps: 4,
    stats: {
      population: 1,
      defense: 20,
      production: { iron: 12, gold: 10 },
      heroBuff: { damagePct: 4 },
      bonusLabel: '+12 Eisen, +10 Gold · +4% Waffenschaden',
    },
    interactAction: 'sharpen',
    desc: 'Eine lodernde Esse mit schwerem Amboss und Waffenständer. Stärkt die Bewaffnung des Helden und der Dorfwachen.',
    foundationScale: 1.0,
    light: { color: 0xff7b29, intensity: 6.5, distance: 10.0, lx: 0, ly: 1.8, lz: 0.4 },
    pieces: [
      { glb: TOWN_GLB, node: 'forge', lx: 0, lz: -0.6, rot: 0, scale: 0.82 },
      { glb: TOWN_GLB, node: 'anvil', lx: 0, lz: 1.0, rot: 0, scale: 1.05 },
      { glb: TOWN_GLB, node: 'weapon_rack', lx: -1.6, lz: -0.2, rot: 0.4, scale: 1.0 },
      { glb: PROPS_GLB, node: 'brazier', lx: 1.5, lz: 0.8, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'village_stonemason',
    name: 'Steinmetz-Werkplatz',
    subtitle: 'Quaderbruch & Mauerstein-Fertigung',
    category: 'production',
    svg: BLUEPRINT_SVGS.stonemason,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 30, stone: 25, gold: 45 },
    footprint: { radius: 2.4, colliderRadius: 1.85 },
    workSteps: 3,
    stats: {
      population: 0,
      defense: 15,
      production: { stone: 15, iron: 5 },
      heroBuff: { armorPct: 4 },
      bonusLabel: '+15 Stein, +5 Eisen · +4% Helden-Rüstung',
    },
    desc: 'Spaltet rohe Felsbrocken aus dem Umland in maßgenaue Werksteine für Mauern, Türme und Fundamente.',
    foundationScale: 0.95,
    light: { color: 0xffa855, intensity: 4.2, distance: 8.0, lx: 1.1, ly: 1.8, lz: 0.9 },
    pieces: [
      { glb: FIELDS_GLB, node: 'ruin_wall_a', lx: -1.1, lz: -0.5, rot: 0.25, scale: 0.85 },
      { glb: FIELDS_GLB, node: 'rock_a', lx: -1.2, lz: 0.6, rot: 0.4, scale: 0.85 },
      { glb: FIELDS_GLB, node: 'rock_b', lx: 1.1, lz: -0.4, rot: 1.1, scale: 0.85 },
      { glb: TOWN_GLB, node: 'anvil', lx: 0.1, lz: 0.8, rot: 0.5, scale: 0.98 },
      { glb: PROPS_GLB, node: 'brazier', lx: 1.2, lz: 0.9, rot: 0, scale: 0.95 },
    ],
  },
  {
    id: 'village_granary',
    name: 'Erntespeicher & Heuschober',
    subtitle: 'Kornvorrat & Winterfutter für Reittiere',
    category: 'production',
    svg: BLUEPRINT_SVGS.granary,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 30, stone: 10, gold: 35 },
    footprint: { radius: 2.4, colliderRadius: 1.85 },
    workSteps: 3,
    stats: {
      population: 1,
      defense: 5,
      production: { food: 20, gold: 6 },
      bonusLabel: '+20 Nahrung & +6 Gold pro Zyklus',
    },
    desc: 'Duftendes Heu, Kornsäcke und ein beladener Erntewagen sichern die Vorräte für Bürger, Wachen und Tiere.',
    foundationScale: 0.9,
    light: { color: 0xffb85c, intensity: 3.8, distance: 7.5, lx: 0, ly: 2.0, lz: 0.8 },
    pieces: [
      { glb: FIELDS_GLB, node: 'haystack', lx: -0.7, lz: -0.3, rot: 0.2, scale: 0.72 },
      { glb: FIELDS_GLB, node: 'hay_bale', lx: 1.1, lz: 0.5, rot: 0.5, scale: 0.95 },
      { glb: FIELDS_GLB, node: 'hay_bale', lx: 0.9, lz: -0.6, rot: -0.4, scale: 0.9 },
      { glb: TOWN_GLB, node: 'haycart', lx: -0.8, lz: 1.1, rot: 0.4, scale: 0.82 },
    ],
  },
  {
    id: 'village_well',
    name: 'Steinerner Dorfbrunnen',
    subtitle: 'Tiefenwasser & Erfrischungsquelle',
    category: 'production',
    svg: BLUEPRINT_SVGS.well,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 15, stone: 30, gold: 25 },
    footprint: { radius: 1.75, colliderRadius: 1.35 },
    workSteps: 3,
    stats: {
      population: 1,
      defense: 8,
      production: { food: 12 },
      heroBuff: { maxHp: 20 },
      bonusLabel: '+12 Nahrung · +20 Max-LP · Frisches Quellwasser',
    },
    interactAction: 'well_drink',
    desc: 'Fördert klares Grundwasser aus tiefen Felsschichten unter der Glut. Schützt vor Bränden und erfrischt den Helden.',
    foundationScale: 0.82,
    light: { color: 0x88ccff, intensity: 3.5, distance: 7.0, lx: 0, ly: 1.6, lz: 0 },
    pieces: [
      { glb: FIELDS_GLB, node: 'well_ruined', lx: 0, lz: 0, rot: 0, scale: 1.05 },
      { glb: TOWN_GLB, node: 'lamp_post', lx: 1.2, lz: 0.8, rot: -0.4, scale: 0.88 },
    ],
  },

  // =========================================================================
  // 4. BEFESTIGUNG & WEHR (FESTUNG & DORF)
  // =========================================================================
  {
    id: 'defense_palisade',
    name: 'Spitzpfahl-Palisade',
    subtitle: '4m Holzwehr gegen Wölfe & Plünderer',
    category: 'defense',
    svg: BLUEPRINT_SVGS.palisade,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 14, stone: 4, gold: 10 },
    footprint: { radius: 1.55, colliderRadius: 1.25, isLinear: true },
    workSteps: 2,
    stats: {
      population: 0,
      defense: 28,
      production: {},
      bonusLabel: '+28 Dorf-Wehrkraft · Solides Hindernis',
    },
    desc: 'Angespitzte, feuergehärtete Baumstämme. Ideal zum Einzäunen des Dorfes und zum Abriegeln von Flanken.',
    foundationScale: 0,
    pieces: [
      { glb: TOWN_GLB, node: 'palisade_straight', lx: 0, lz: 0, rot: 0, scale: 0.95 },
    ],
  },
  {
    id: 'defense_palisade_corner',
    name: 'Palisaden-Eckbollwerk',
    subtitle: 'Verstärkte Eckverbindung mit Wachfeuer',
    category: 'defense',
    svg: BLUEPRINT_SVGS.palisade_corner,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 18, stone: 8, gold: 15 },
    footprint: { radius: 1.65, colliderRadius: 1.35 },
    workSteps: 2,
    stats: {
      population: 0,
      defense: 35,
      production: {},
      bonusLabel: '+35 Dorf-Wehrkraft · Beleuchtetes Eckwerk',
    },
    desc: 'Verbindet Palisadenreihen im rechten Winkel und spendet durch eine eiserne Feuerschale Wachlicht.',
    foundationScale: 0,
    light: { color: 0xff9d42, intensity: 4.2, distance: 8.5, lx: 0, ly: 2.0, lz: 0 },
    pieces: [
      { glb: TOWN_GLB, node: 'palisade_corner', lx: 0, lz: 0, rot: 0, scale: 0.95 },
      { glb: PROPS_GLB, node: 'brazier', lx: 0.6, lz: 0.6, rot: 0, scale: 0.9 },
    ],
  },
  {
    id: 'defense_watchtower',
    name: 'Wehrturm der Grenzwacht',
    subtitle: 'Befestigter Steinturm für Schützen',
    category: 'defense',
    svg: BLUEPRINT_SVGS.watchtower,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 45, stone: 60, iron: 20, gold: 85 },
    footprint: { radius: 2.45, colliderRadius: 2.0 },
    workSteps: 4,
    stats: {
      population: 0,
      defense: 90,
      production: {},
      heroBuff: { critPct: 3 },
      bonusLabel: '+90 Wehrkraft · +3% Helden-Krit-Chance',
    },
    desc: 'Ein hoch aufragender Wachturm mit Zinnen, Fackelschein und Ordensbanner. Schreckt Wolfsrudel und Banditen ab.',
    foundationScale: 0.95,
    light: { color: 0xffa445, intensity: 6.5, distance: 12.0, lx: 0, ly: 3.4, lz: 1.2 },
    pieces: [
      { glb: TOWN_GLB, node: 'town_wall_tower', lx: 0, lz: 0, rot: 0, scale: 0.68 },
      { glb: TOWN_GLB, node: 'banner_pole', lx: -1.5, lz: 1.3, rot: 0, scale: 0.92 },
      { glb: PROPS_GLB, node: 'brazier', lx: 1.4, lz: 1.3, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'defense_stone_wall',
    name: 'Festungsmauer aus Werkstein',
    subtitle: 'Schwere Burgmauer mit Wehrgang',
    category: 'defense',
    svg: BLUEPRINT_SVGS.stone_wall,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 15, stone: 40, iron: 8, gold: 30 },
    footprint: { radius: 1.75, colliderRadius: 1.4, isLinear: true },
    workSteps: 3,
    stats: {
      population: 0,
      defense: 60,
      production: {},
      bonusLabel: '+60 Wehrkraft · Unüberwindbarer Steinwall',
    },
    desc: 'Aus Granitquadern gefügte Festungsmauer nach dem Vorbild von Hallstein.',
    foundationScale: 0,
    pieces: [
      { glb: TOWN_GLB, node: 'town_wall_straight', lx: 0, lz: 0, rot: 0, scale: 0.92 },
    ],
  },
  {
    id: 'defense_gatehouse',
    name: 'Befestigtes Wehrtor',
    subtitle: 'Torbogen zur Kontrolle der Straßen',
    category: 'defense',
    svg: BLUEPRINT_SVGS.gatehouse,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 50, stone: 70, iron: 25, gold: 95 },
    footprint: { radius: 2.8, colliderRadius: 1.1 },
    workSteps: 5,
    stats: {
      population: 0,
      defense: 115,
      production: {},
      bonusLabel: '+115 Wehrkraft · Bewachter Torbogen',
    },
    desc: 'Ein gewaltiger steinerner Torbogen mit Wachfackeln und Ordensbannern zur Sicherung der Zufahrtswege.',
    foundationScale: 1.05,
    light: { color: 0xffa245, intensity: 6.2, distance: 11.0, lx: 0, ly: 3.0, lz: 1.2 },
    pieces: [
      { glb: TOWN_GLB, node: 'town_gate', lx: 0, lz: 0, rot: 0, scale: 0.78 },
      { glb: PROPS_GLB, node: 'brazier', lx: -2.2, lz: 1.4, rot: 0, scale: 1.0 },
      { glb: PROPS_GLB, node: 'brazier', lx: 2.2, lz: 1.4, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'defense_fence',
    name: 'Weide- & Hofzaun',
    subtitle: 'Einfriedung für Gärten, Höfe & Tierkoppeln',
    category: 'defense',
    svg: BLUEPRINT_SVGS.fence,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 8, stone: 2, gold: 5 },
    footprint: { radius: 1.35, colliderRadius: 0.95, isLinear: true },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 8,
      production: {},
      bonusLabel: '+8 Wehrkraft · Gehege- & Hofbegrenzung',
    },
    desc: 'Solider Holzzaun zur klaren Gliederung von Bauernhöfen, Weideflächen und Dorfwegen.',
    foundationScale: 0,
    pieces: [
      { glb: TOWN_GLB, node: 'fence_town', lx: 0, lz: 0, rot: 0, scale: 0.95 },
    ],
  },

  // =========================================================================
  // 5. HEILIGTÜMER & ZIERDE (FESTUNG & DORF)
  // =========================================================================
  {
    id: 'sanctuary_wardstone',
    name: 'Glutstein des Weilers',
    subtitle: 'Territorial-Kern (+45m Bauradius)',
    category: 'sanctuary',
    svg: BLUEPRINT_SVGS.wardstone,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 40, stone: 55, essence: 20, gold: 90 },
    footprint: { radius: 2.4, colliderRadius: 1.75 },
    workSteps: 4,
    isWardstone: true,
    claimRadius: 45,
    stats: {
      population: 0,
      defense: 45,
      production: { essence: 10 },
      heroBuff: { allStatsPct: 3 },
      bonusLabel: 'Erweitert Dorf-Territorium (+45m Radius) · +10 Essenz',
    },
    interactAction: 'wardstone_pulse',
    desc: 'Das schlagende Herz einer jeden Außensiedlung. Spannt einen 45 Meter weiten Schutzschild auf, in dem neue Häuser und Werkstätten errichtet werden können.',
    foundationScale: 1.15,
    light: { color: 0xffba52, intensity: 7.5, distance: 13.0, lx: 0, ly: 2.4, lz: 0 },
    crystal: { glb: PROPS_GLB, node: 'shrine_crystal', lx: 0, ly: 1.35, lz: 0, scale: 1.2 },
    pieces: [
      { glb: PROPS_GLB, node: 'shrine_base', lx: 0, lz: 0, rot: 0, scale: 1.15 },
      { glb: PROPS_GLB, node: 'brazier', lx: -1.5, lz: 1.1, rot: 0, scale: 1.0 },
      { glb: PROPS_GLB, node: 'brazier', lx: 1.5, lz: 1.1, rot: 0, scale: 1.0 },
      { glb: TOWN_GLB, node: 'banner_pole', lx: 0, lz: -1.6, rot: 0, scale: 0.92 },
    ],
  },
  {
    id: 'sanctuary_wayside_shrine',
    name: 'Wegschrein der Ersten Flamme',
    subtitle: 'Andachtsstätte & Reisesegen',
    category: 'sanctuary',
    svg: BLUEPRINT_SVGS.shrine,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 25, stone: 30, essence: 10, gold: 45 },
    footprint: { radius: 1.85, colliderRadius: 1.4 },
    workSteps: 3,
    stats: {
      population: 0,
      defense: 18,
      production: { essence: 6, gold: 8 },
      bonusLabel: '+6 Essenz, +8 Gold · Interaktiver Flammen-Segen',
    },
    interactAction: 'shrine_blessing',
    desc: 'Ein ehrwürdiger Wegschrein. Wer hier innehält, empfängt die Wärme der Ersten Flamme und stärkt die Hoffnung des Reiches.',
    foundationScale: 0.85,
    light: { color: 0xffaa44, intensity: 4.8, distance: 8.5, lx: 0, ly: 1.8, lz: 0.5 },
    pieces: [
      { glb: FIELDS_GLB, node: 'wayside_shrine', lx: 0, lz: 0, rot: 0, scale: 1.08 },
      { glb: PROPS_GLB, node: 'brazier', lx: 1.1, lz: 0.7, rot: 0, scale: 0.9 },
    ],
  },

  // =========================================================================
  // 5. NATUR & DEKORATION (ÜBERALL IN BURG, WEILER & PROVINZEN PLATZIERBAR)
  // =========================================================================
  {
    id: 'decor_gold_maple',
    name: 'Gold-Ahornbaum',
    subtitle: 'Prächtiger goldroter Kronenbaum',
    category: 'decor',
    svg: BLUEPRINT_SVGS.gold_maple,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 10, essence: 5 },
    footprint: { radius: 1.3, colliderRadius: 0.65 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 3,
      production: { essence: 1 },
      bonusLabel: '+3 Wehrkraft · +1 Essenz · Lebendige Natur',
    },
    desc: 'Ein prächtiger Ahorn mit leuchtend goldenem Laub. Schenkt Festungshöfen und Straßen lebendige Wärme und Schatten.',
    foundationScale: 0.5,
    pieces: [
      { glb: 'assets/nature/MapleTree_1.gltf', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 0.95, recolor: { mat: 'Leaves', from: [320, 50], to: 40, sat: 1.35, light: 0.95 } },
      { glb: FIELDS_GLB, node: 'grass_tuft_a', lx: 0.4, lz: 0.3, rot: 0.4, scale: 1.1 },
    ],
  },
  {
    id: 'decor_silver_birch',
    name: 'Silber-Birke',
    subtitle: 'Schlanker weißstämmiger Laubbaum',
    category: 'decor',
    svg: BLUEPRINT_SVGS.silver_birch,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 8, essence: 4 },
    footprint: { radius: 1.15, colliderRadius: 0.55 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 2,
      production: { essence: 1 },
      bonusLabel: '+2 Wehrkraft · +1 Essenz · Frische Birke',
    },
    desc: 'Schlanke Birke mit weißer Rinde und sanft wiegenden grünen Zweigen. Ideal für Parkanlagen, Alleen und Brunnenränder.',
    foundationScale: 0.45,
    pieces: [
      { glb: 'assets/nature/BirchTree_1.gltf', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 0.95, recolor: { mat: 'Leaves', from: [20, 85], to: 92, sat: 0.8, light: 0.85 } },
      { glb: FIELDS_GLB, node: 'grass_tuft_b', lx: -0.3, lz: 0.3, rot: 0.8, scale: 1.0 },
    ],
  },
  {
    id: 'decor_summer_oak',
    name: 'Mächtige Sommer-Eiche',
    subtitle: 'Ausladende Krone des Lebens',
    category: 'decor',
    svg: BLUEPRINT_SVGS.ancient_oak,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 12, essence: 6 },
    footprint: { radius: 1.4, colliderRadius: 0.7 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 4,
      production: { wood: 1 },
      bonusLabel: '+4 Wehrkraft · Majestätischer Baumriese',
    },
    desc: 'Stolze Eiche mit dichter grüner Blattkrone. Bildet das lebendige Herz jedes Hofes und Gartens.',
    foundationScale: 0.55,
    pieces: [
      { glb: 'assets/nature/CommonTree_1.gltf', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 0.92 },
      { glb: FIELDS_GLB, node: 'rock_a', lx: 0.5, lz: 0.3, rot: 0.4, scale: 0.75 },
    ],
  },
  {
    id: 'decor_highland_pine',
    name: 'Hochland-Wächterkiefer',
    subtitle: 'Immergrüne Nadelkiefer',
    category: 'decor',
    svg: BLUEPRINT_SVGS.pine_tree,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 8, essence: 4 },
    footprint: { radius: 1.15, colliderRadius: 0.55 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 3,
      production: {},
      bonusLabel: '+3 Wehrkraft · Wind- und Sichtschutz',
    },
    desc: 'Widerstandsfähige Kiefer mit dunkelgrünen Nadeln, die selbst eisigen Glutstürmen standhält.',
    foundationScale: 0.45,
    pieces: [
      { glb: 'assets/nature/Pine_1.gltf', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 0.92 },
    ],
  },
  {
    id: 'decor_flower_shrub',
    name: 'Blühender Zierstrauch',
    subtitle: 'Dichter Busch mit Blütenpracht',
    category: 'decor',
    svg: BLUEPRINT_SVGS.bush_hedge,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 5, essence: 3 },
    footprint: { radius: 0.95, colliderRadius: 0.45 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 1,
      production: {},
      bonusLabel: '+1 Wehrkraft · Duftende Blüten',
    },
    desc: 'Ein reich tragender Blütenstrauch, der Hofecken, Gehwege und Mauerhinterhöfe schmückt.',
    foundationScale: 0.4,
    pieces: [
      { glb: 'assets/nature/Bush_Common_Flowers.gltf', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 0.92 },
    ],
  },
  {
    id: 'decor_flower_bed',
    name: 'Blumenbeet des Aschhorns',
    subtitle: 'Blühende Kräuter & Zierblumen',
    category: 'decor',
    svg: BLUEPRINT_SVGS.flower_bed,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { stone: 5, essence: 5, gold: 10 },
    footprint: { radius: 0.95, colliderRadius: 0.4 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 1,
      production: { gold: 2, essence: 2 },
      bonusLabel: '+2 Gold & +2 Essenz · Prachtvoller Schmuck',
    },
    desc: 'Sorgsam gepflegtes Blumenbeet mit leuchtenden Blüten zwischen Natursteinen. Hebt die Laune der Siedler.',
    foundationScale: 0.4,
    pieces: [
      { glb: 'assets/nature/Flower_3_Group.gltf', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 0.72 },
      { glb: FIELDS_GLB, node: 'grass_tuft_a', lx: 0.3, lz: 0.2, rot: 0.4, scale: 1.0 },
    ],
  },
  {
    id: 'decor_wildflowers_gold',
    name: 'Goldenes Wildblumenbeet',
    subtitle: 'Leuchtende Sonnenblüten',
    category: 'decor',
    svg: BLUEPRINT_SVGS.flower_bed,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { stone: 4, essence: 5, gold: 5 },
    footprint: { radius: 0.85, colliderRadius: 0.35 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 1,
      production: { gold: 1, essence: 1 },
      bonusLabel: '+1 Gold · +1 Essenz · Farbenfrohe Pracht',
    },
    desc: 'Eine Gruppe goldener Feldblumen, die Lebensfreude in die Aschlande zurückbringen.',
    foundationScale: 0.35,
    pieces: [
      { glb: 'assets/nature/Flower_4_Group.gltf', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 0.72 },
    ],
  },
  {
    id: 'decor_wildflowers_blue',
    name: 'Blaues Glockenblumenbeet',
    subtitle: 'Sanft schimmernde Himmelsblüten',
    category: 'decor',
    svg: BLUEPRINT_SVGS.flower_bed,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { stone: 4, essence: 5, gold: 5 },
    footprint: { radius: 0.85, colliderRadius: 0.35 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 1,
      production: { gold: 1, essence: 1 },
      bonusLabel: '+1 Gold · +1 Essenz · Beruhigender Duft',
    },
    desc: 'Zauberhafte blaue Waldblumen, die Wege und Gärten in sanftes Azurblau tauchen.',
    foundationScale: 0.35,
    pieces: [
      { glb: 'assets/nature/Flower_4_Group.gltf', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 0.72, recolor: { mat: 'Flowers', from: [20, 75], to: 218, light: 1.1 } },
    ],
  },
  {
    id: 'decor_clover_lawn',
    name: 'Glücksklee-Rasen',
    subtitle: 'Frischer saftiger Wiesenteppich',
    category: 'decor',
    svg: BLUEPRINT_SVGS.clover,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { essence: 4, gold: 4 },
    footprint: { radius: 0.9, colliderRadius: 0.3 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 1,
      production: {},
      bonusLabel: '+1 Zufriedenheit · Weicher Klee',
    },
    desc: 'Ein saftig-grüner Teppich aus vierblättrigem Glücksklee. Bringt Segen und Frische auf jeden Hof.',
    foundationScale: 0.35,
    pieces: [
      { glb: 'assets/nature/Clover_1.gltf', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 0.85 },
    ],
  },
  {
    id: 'decor_gold_mushrooms',
    name: 'Gold-Baumpilze & Moosstein',
    subtitle: 'Natur-Kräuter der Heiler',
    category: 'decor',
    svg: BLUEPRINT_SVGS.mushroom,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { essence: 6, gold: 8 },
    footprint: { radius: 0.85, colliderRadius: 0.35 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 1,
      production: { essence: 2 },
      bonusLabel: '+2 Essenz/Zyklus · Heilkräuter',
    },
    desc: 'Wertvolle goldene Heilpilze, die auf feuchtem Rinden- und Moosboden wachsen.',
    foundationScale: 0.35,
    pieces: [
      { glb: 'assets/nature/Mushroom_Laetiporus.gltf', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.05 },
    ],
  },
  {
    id: 'decor_ancient_oak',
    name: 'Knorrige Schatt-Eiche',
    subtitle: 'Uralter Baum des Aschtals',
    category: 'decor',
    svg: BLUEPRINT_SVGS.ancient_oak,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 10, essence: 5 },
    footprint: { radius: 1.25, colliderRadius: 0.65 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 2,
      production: {},
      bonusLabel: '+2 Wehrkraft · Lebendige Natur',
    },
    desc: 'Ein knorriger Baumriese, der dem Glutregen trotzt und Höfen und Straßen Schatten spendet.',
    foundationScale: 0.5,
    pieces: [
      { glb: FIELDS_GLB, node: 'tree_dead_b', lx: 0, lz: 0, rot: 0, scale: 1.25 },
      { glb: FIELDS_GLB, node: 'grass_tuft_a', lx: 0.4, lz: 0.3, rot: 0.4, scale: 1.1 },
    ],
  },
  {
    id: 'decor_pine_tree',
    name: 'Dunkel-Kiefer',
    subtitle: 'Widerstandsfähiger Nadelbaum',
    category: 'decor',
    svg: BLUEPRINT_SVGS.pine_tree,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 8, essence: 4 },
    footprint: { radius: 1.15, colliderRadius: 0.55 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 2,
      production: {},
      bonusLabel: '+2 Wehrkraft · Schutz gegen Wind',
    },
    desc: 'Schlanke Kiefer mit dunklen Nadeln. Schützt Bauten vor stürmischen Böen und verziert Wehrgänge.',
    foundationScale: 0.45,
    pieces: [
      { glb: 'assets/nature/Pine_1.gltf', node: 'scene', lx: 0, lz: 0, rot: 2.1, scale: 0.78, recolor: { mat: 'Leaves', from: [50, 170], to: 150, sat: 0.55, light: 0.7 } },
    ],
  },
  {
    id: 'decor_bush_hedge',
    name: 'Wilde Hecke & Sträucher',
    subtitle: 'Dichte Gartenabgrenzung',
    category: 'decor',
    svg: BLUEPRINT_SVGS.bush_hedge,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 5, essence: 4 },
    footprint: { radius: 1.05, colliderRadius: 0.5 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 1,
      production: {},
      bonusLabel: '+1 Wehrkraft · Ziergarten',
    },
    desc: 'Wilde Ziersträucher zur Abgrenzung von Wegen, Gärten und Gehöften.',
    foundationScale: 0.4,
    pieces: [
      { glb: 'assets/nature/Bush_Common.gltf', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 0.95, recolor: { mat: 'Leaves', from: [310, 60], to: 102, sat: 0.6, light: 1.15 } },
      { glb: FIELDS_GLB, node: 'grass_tuft_b', lx: 0.35, lz: 0.25, rot: 0.6, scale: 1.0 },
    ],
  },
  {
    id: 'decor_village_fountain',
    name: 'Festungs-Zierbrunnen',
    subtitle: 'Klares Quellwasser & Treffpunkt',
    category: 'decor',
    svg: BLUEPRINT_SVGS.fountain,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { stone: 25, iron: 5, gold: 20 },
    footprint: { radius: 1.75, colliderRadius: 1.3 },
    workSteps: 2,
    stats: {
      population: 0,
      defense: 4,
      production: { gold: 6, food: 3 },
      bonusLabel: '+6 Gold & +3 Nahrung · Quellwasser',
    },
    desc: 'Behauener Steinbrunnen mit kühlem Grundwasser und schmuckvoller Laterne. Herzstück belebter Markt- und Burgplätze.',
    foundationScale: 0.8,
    light: { color: 0xffcc77, intensity: 4.2, distance: 8.0, lx: 1.0, ly: 2.1, lz: 0.6 },
    pieces: [
      { glb: FIELDS_GLB, node: 'well_ruined', lx: 0, lz: 0, rot: 0, scale: 1.05 },
      { glb: TOWN_GLB, node: 'lamp_post', lx: 1.0, lz: 0.6, rot: -0.4, scale: 0.85 },
    ],
  },
  {
    id: 'decor_camp_fire',
    name: 'Glimmendes Lagerfeuer',
    subtitle: 'Rastplatz & knisternde Glut',
    category: 'decor',
    svg: BLUEPRINT_SVGS.campfire,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 8, stone: 6, gold: 5 },
    footprint: { radius: 1.15, colliderRadius: 0.65 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 3,
      production: {},
      bonusLabel: '+3 Wehrkraft · Wärmende Rast',
    },
    desc: 'Ein offenes Holzfeuer in einem Kreis aus Bachsteinen. Lädt Krieger und Handwerker zum Aufwärmen und Erzählen ein.',
    foundationScale: 0.5,
    light: { color: 0xff8833, intensity: 6.5, distance: 11.0, lx: 0, ly: 1.2, lz: 0 },
    pieces: [
      { glb: TOWN_GLB, node: 'campfire', lx: 0, lz: 0, rot: 0.3, scale: 0.95 },
    ],
  },
  {
    id: 'decor_treasure_chest',
    name: 'Beschlagene Schatztruhe',
    subtitle: 'Sichere Verwahrung & Goldhort',
    category: 'decor',
    svg: BLUEPRINT_SVGS.treasure_chest,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 12, iron: 8, gold: 25 },
    footprint: { radius: 0.9, colliderRadius: 0.55 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 2,
      production: { gold: 10 },
      bonusLabel: '+10 Gold/Zyklus · Schatzkiste',
    },
    desc: 'Schwere Eichentruhe mit eisernen Beschlägen und Vorhängeschloss. Symbolisiert Wohlstand und florierenden Handel.',
    foundationScale: 0.45,
    pieces: [
      { glb: PROPS_GLB, node: 'chest_ornate', lx: 0, lz: 0, rot: 0, scale: 1.15 },
    ],
  },
  {
    id: 'decor_merchant_cart',
    name: 'Handelskarren & Planwagen',
    subtitle: 'Karawanenwagen für Vorräte',
    category: 'decor',
    svg: BLUEPRINT_SVGS.merchant_cart,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 20, iron: 5, gold: 15 },
    footprint: { radius: 1.65, colliderRadius: 1.15 },
    workSteps: 2,
    stats: {
      population: 0,
      defense: 3,
      production: { gold: 6 },
      bonusLabel: '+6 Gold/Zyklus · Warentransport',
    },
    desc: 'Zweirädriger Holzkarren mit Vorratsfässern und Mehlsäcken. Ideal für Gassen, Lagerplätze und Marktviertel.',
    foundationScale: 0.75,
    pieces: [
      { glb: TOWN_GLB, node: 'haycart', lx: 0, lz: 0, rot: 0, scale: 0.85 },
      { glb: TOWN_GLB, node: 'barrels_stack', lx: 0.9, lz: 0.7, rot: -0.3, scale: 0.7 },
    ],
  },
  {
    id: 'decor_supply_barrels',
    name: 'Vorratsfässer & Holzkisten',
    subtitle: 'Stapelbare Warenbehälter',
    category: 'decor',
    svg: BLUEPRINT_SVGS.supply_barrels,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 15, stone: 5 },
    footprint: { radius: 1.25, colliderRadius: 0.8 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 2,
      production: { food: 2 },
      bonusLabel: '+2 Nahrung/Zyklus · Vorratslager',
    },
    desc: 'Ein rustikaler Stapel aus Weinfässern, Mehlsäcken und gehauenen Brennholzscheiten für Hinterhöfe und Schenken.',
    foundationScale: 0.55,
    pieces: [
      { glb: TOWN_GLB, node: 'barrels_stack', lx: -0.2, lz: 0, rot: 0, scale: 0.95 },
      { glb: TOWN_GLB, node: 'woodpile', lx: 0.7, lz: 0.3, rot: 0.5, scale: 0.8 },
    ],
  },
  {
    id: 'decor_park_bench',
    name: 'Sitzbank & Laterne',
    subtitle: 'Erholungsort für Bürger',
    category: 'decor',
    svg: BLUEPRINT_SVGS.park_bench,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 8, stone: 4, gold: 5 },
    footprint: { radius: 1.05, colliderRadius: 0.55 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 2,
      production: {},
      bonusLabel: '+2 Zufriedenheit · Ruheplatz',
    },
    desc: 'Eine geschreinerte Holzbank mit einer warm leuchtenden Laterne daneben. Perfekt für Schlossgärten und Alleen.',
    foundationScale: 0.45,
    light: { color: 0xffb858, intensity: 4.2, distance: 8.0, lx: 0.7, ly: 2.1, lz: 0 },
    pieces: [
      { glb: TOWN_GLB, node: 'bench', lx: -0.3, lz: 0, rot: 0, scale: 1.0 },
      { glb: TOWN_GLB, node: 'lamp_post', lx: 0.7, lz: 0, rot: 0, scale: 0.88 },
    ],
  },
  {
    id: 'decor_brazier',
    name: 'Ewige Glut-Feuerschale',
    subtitle: 'Wachfeuer gegen die Finsternis',
    category: 'decor',
    svg: BLUEPRINT_SVGS.brazier,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 8, stone: 10, iron: 4, gold: 12 },
    footprint: { radius: 1.1, colliderRadius: 0.75 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 14,
      production: {},
      bonusLabel: '+14 Wehrkraft · Erhellt die Glutacht',
    },
    desc: 'Schmiedeeisernes Kohlenbecken auf Steinpflaster. Vertreibt den kalten Nebel und beleuchtet Straßen und Plätze.',
    foundationScale: 0.55,
    light: { color: 0xff9838, intensity: 5.5, distance: 9.5, lx: 0, ly: 1.6, lz: 0 },
    pieces: [
      { glb: PROPS_GLB, node: 'brazier', lx: 0, lz: 0, rot: 0, scale: 1.12 },
    ],
  },
  {
    id: 'decor_banner',
    name: 'Heraldisches Ordensbanner',
    subtitle: 'Hoheitszeichen von Hallstein',
    category: 'decor',
    svg: BLUEPRINT_SVGS.banner,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 12, iron: 4, gold: 18 },
    footprint: { radius: 1.0, colliderRadius: 0.65 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 10,
      production: { gold: 4 },
      bonusLabel: '+10 Wehrkraft · +4 Gold · Stärkt die Moral',
    },
    desc: 'Wehendes Banner des Ordens der Stille. Verkündet jedem Eindringling, wessen Gesetz in diesem Landstrich gilt.',
    foundationScale: 0.48,
    pieces: [
      { glb: TOWN_GLB, node: 'banner_pole', lx: 0, lz: 0, rot: 0, scale: 1.05 },
    ],
  },
  {
    id: 'decor_street_lamp',
    name: 'Schmiedeeiserne Burg- & Straßenlaterne',
    subtitle: 'Wegbeleuchtung für Festung & Weiler',
    category: 'decor',
    svg: BLUEPRINT_SVGS.lamp,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 10, iron: 5, gold: 15 },
    footprint: { radius: 0.95, colliderRadius: 0.6 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 8,
      production: {},
      bonusLabel: '+8 Wehrkraft · Warme Weglaterne',
    },
    desc: 'Verzierte Laterne am Holzgalgen, die Reisende sicher durch Nacht und Glutfall leitet.',
    foundationScale: 0.45,
    light: { color: 0xffb858, intensity: 4.5, distance: 8.5, lx: 0, ly: 2.3, lz: 0.3 },
    pieces: [
      { glb: TOWN_GLB, node: 'lamp_post', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },

  // =========================================================================
  // 6. TIERZUCHT & WEIDEN (STALLUNGEN, KOPPELN, UNTERKÜNFTE & TIER-GEHEGE)
  // =========================================================================
  {
    id: 'husbandry_mount_hitch',
    name: 'Anbindepfahl mit Wassertränke',
    subtitle: 'Reittier-Rastplatz & Tränke',
    category: 'husbandry',
    svg: BLUEPRINT_SVGS.mount_hitch,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 16, stone: 8, gold: 15 },
    footprint: { radius: 1.4, colliderRadius: 0.95 },
    workSteps: 2,
    stats: {
      population: 0,
      defense: 6,
      production: {},
      heroBuff: { moveSpeedPct: 3 },
      bonusLabel: '+6 Wehrkraft · +3% Tempo · Reittier-Rastplatz',
    },
    desc: 'Ein massiver Holzpfahl mit Lederringen, Heuballen und Wassertrog. Reittiere erholen sich hier besonders rasch.',
    foundationScale: 0.7,
    pieces: [
      { glb: TOWN_GLB, node: 'lamp_post', lx: 0, lz: -0.6, rot: 0, scale: 0.85 },
      { glb: FIELDS_GLB, node: 'hay_bale', lx: 0.7, lz: 0.2, rot: 0.3, scale: 0.85 },
      { glb: TOWN_GLB, node: 'woodpile', lx: -0.7, lz: 0.2, rot: 0, scale: 0.7 },
    ],
  },
  {
    id: 'husbandry_mount_paddock',
    name: 'Eingezäunte Reitkoppel',
    subtitle: 'Auslauf & Futterplatz für Reittiere',
    category: 'husbandry',
    svg: BLUEPRINT_SVGS.mount_paddock,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 35, stone: 15, gold: 40 },
    footprint: { radius: 2.8, colliderRadius: 2.2 },
    workSteps: 3,
    stats: {
      population: 0,
      defense: 14,
      production: { food: 8 },
      heroBuff: { moveSpeedPct: 5 },
      bonusLabel: '+14 Wehrkraft · +8 Nahrung · +5% Reittiertempo',
    },
    desc: 'Ein geschützter Koppelbereich mit Futterraufe, Quelltrog und Holzgatter, wo Pferde und Lasttiere sicher weiden.',
    foundationScale: 1.15,
    pieces: [
      { glb: TOWN_GLB, node: 'fence_town', lx: -1.6, lz: 0, rot: Math.PI / 2, scale: 1.0 },
      { glb: TOWN_GLB, node: 'fence_town', lx: 1.6, lz: 0, rot: Math.PI / 2, scale: 1.0 },
      { glb: FIELDS_GLB, node: 'haystack', lx: 0, lz: -1.4, rot: 0, scale: 0.7 },
      { glb: FIELDS_GLB, node: 'hay_bale', lx: 0.9, lz: 0.8, rot: 0.4, scale: 0.9 },
      { glb: FIELDS_GLB, node: 'well_ruined', lx: -0.9, lz: 0.8, rot: 0, scale: 0.55 },
    ],
  },
  {
    id: 'husbandry_mount_stable',
    name: 'Ritterlicher Reitstall',
    subtitle: 'Prachtvolle Stallung für Edelpferde & Karawanen',
    category: 'husbandry',
    svg: BLUEPRINT_SVGS.mount_stable,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 65, stone: 50, iron: 20, gold: 85 },
    footprint: { radius: 3.2, colliderRadius: 2.6 },
    workSteps: 4,
    stats: {
      population: 2,
      defense: 30,
      production: { food: 14, gold: 12 },
      heroBuff: { moveSpeedPct: 8 },
      bonusLabel: '+2 Bewohner · +30 Wehrkraft · +14 Nahrung · +8% Tempo',
    },
    desc: 'Massives Holz- und Steingebäude mit Strohboxen, Futterkrippen und Laternen. Stallburschen pflegen die königlichen Rösser.',
    foundationScale: 1.3,
    light: { color: 0xffb555, intensity: 5.0, distance: 9.0, lx: -1.7, ly: 2.1, lz: 1.5 },
    pieces: [
      { glb: TOWN_GLB, node: 'house_b', lx: 0, lz: -1.2, rot: 0, scale: 0.65 },
      { glb: FIELDS_GLB, node: 'haystack', lx: -1.6, lz: 1.0, rot: 0.2, scale: 0.65 },
      { glb: FIELDS_GLB, node: 'hay_bale', lx: 1.4, lz: 0.8, rot: -0.3, scale: 0.9 },
      { glb: TOWN_GLB, node: 'lamp_post', lx: -1.7, lz: 1.5, rot: 0, scale: 0.9 },
      { glb: TOWN_GLB, node: 'banner_pole', lx: 1.7, lz: 1.5, rot: 0, scale: 0.9 },
    ],
  },
  {
    id: 'husbandry_pet_doghouse',
    name: 'Gepolsterte Hundehütte mit Napf',
    subtitle: 'Gemütliche Unterkunft für treue Wachhunde',
    category: 'husbandry',
    svg: BLUEPRINT_SVGS.pet_doghouse,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 14, iron: 4, gold: 10 },
    footprint: { radius: 1.25, colliderRadius: 0.8 },
    workSteps: 2,
    stats: {
      population: 0,
      defense: 5,
      production: {},
      heroBuff: { damagePct: 2 },
      bonusLabel: '+5 Wehrkraft · +2% Waffenschaden · Wachhund-Heim',
    },
    desc: 'Eine wetterfeste Holzhütte mit Strohbett, Futternapf und Vorratskiste. Freilaufende Hofhunde kehren hier zum Schlafen ein.',
    foundationScale: 0.65,
    pieces: [
      { glb: TOWN_GLB, node: 'woodpile', lx: -0.5, lz: -0.3, rot: 0, scale: 0.6 },
      { glb: TOWN_GLB, node: 'barrels_stack', lx: 0.5, lz: -0.3, rot: 0.4, scale: 0.55 },
      { glb: TOWN_GLB, node: 'lamp_post', lx: 0.6, lz: 0.5, rot: 0, scale: 0.65 },
    ],
  },
  {
    id: 'husbandry_pet_cushion',
    name: 'Samtweiches Schlafkissen & Schälchen',
    subtitle: 'Ruhelager für treue Gefährten',
    category: 'husbandry',
    svg: BLUEPRINT_SVGS.pet_cushion,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 8, essence: 5, gold: 12 },
    footprint: { radius: 1.1, colliderRadius: 0.7 },
    workSteps: 1,
    stats: {
      population: 0,
      defense: 2,
      production: {},
      heroBuff: { hpRegen: 0.5 },
      bonusLabel: '+2 Wehrkraft · +0.5 LP/s · Sanfte Ruhe für Begleiter',
    },
    desc: 'Ein gepolstertes Schlaflager mit Trinkschale und wärmender Feuerschale. Der Lieblingsplatz friedlicher Begleiter.',
    foundationScale: 0.55,
    pieces: [
      { glb: TOWN_GLB, node: 'bench', lx: 0, lz: -0.2, rot: 0, scale: 0.75 },
      { glb: PROPS_GLB, node: 'brazier', lx: -0.7, lz: 0.4, rot: 0, scale: 0.65 },
      { glb: FIELDS_GLB, node: 'grass_tuft_a', lx: 0.6, lz: 0.3, rot: 0.5, scale: 0.95 },
    ],
  },
  {
    id: 'pasture_sheep_pen',
    name: 'Schafpferch & Wollweide',
    subtitle: 'Weidezone mit 3 Glut-Wollschafe',
    category: 'husbandry',
    svg: BLUEPRINT_SVGS.sheep_pen,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 28, stone: 10, gold: 35 },
    footprint: { radius: 2.6, colliderRadius: 1.9 },
    workSteps: 3,
    pastureDef: { species: 'sheep', count: 3, radius: 6.5 },
    stats: {
      population: 1,
      defense: 6,
      production: { food: 15, gold: 8 },
      bonusLabel: '3 Weideschafe (Radius 6.5m) · +15 Nahrung · +8 Gold',
    },
    desc: 'Umzäunter Schafpferch mit duftendem Heu. Die 3 Wollschafe weiden friedlich im Umkreis von 6.5m und liefern Wolle und Milch.',
    foundationScale: 1.05,
    pieces: [
      { glb: TOWN_GLB, node: 'fence_town', lx: -1.3, lz: 0, rot: Math.PI / 2, scale: 0.95 },
      { glb: TOWN_GLB, node: 'fence_town', lx: 1.3, lz: 0, rot: Math.PI / 2, scale: 0.95 },
      { glb: FIELDS_GLB, node: 'hay_bale', lx: -0.6, lz: -0.8, rot: 0.3, scale: 0.85 },
      { glb: FIELDS_GLB, node: 'hay_bale', lx: 0.6, lz: -0.8, rot: -0.4, scale: 0.85 },
      { glb: TOWN_GLB, node: 'lamp_post', lx: 0, lz: 1.3, rot: 0, scale: 0.85 },
    ],
  },
  {
    id: 'pasture_cattle_corral',
    name: 'Rindergatter & Futterstelle',
    subtitle: 'Weidezone mit 2 Weidekühen',
    category: 'husbandry',
    svg: BLUEPRINT_SVGS.cattle_corral,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 38, stone: 20, gold: 50 },
    footprint: { radius: 3.1, colliderRadius: 2.3 },
    workSteps: 3,
    pastureDef: { species: 'cow', count: 2, radius: 8.5 },
    stats: {
      population: 1,
      defense: 8,
      production: { food: 22, gold: 10 },
      bonusLabel: '2 Weidekühe (Radius 8.5m) · +22 Nahrung · +10 Gold',
    },
    desc: 'Weitläufiges Rindergatter mit großem Heuschober. Die 2 Weidekühe bewegen sich eigenständig in einem 8.5m Weidebezirk.',
    foundationScale: 1.25,
    pieces: [
      { glb: TOWN_GLB, node: 'fence_town', lx: -1.8, lz: 0, rot: Math.PI / 2, scale: 1.05 },
      { glb: TOWN_GLB, node: 'fence_town', lx: 1.8, lz: 0, rot: Math.PI / 2, scale: 1.05 },
      { glb: FIELDS_GLB, node: 'haystack', lx: 0, lz: -1.3, rot: 0.2, scale: 0.75 },
      { glb: TOWN_GLB, node: 'haycart', lx: 0, lz: 1.2, rot: 0, scale: 0.82 },
    ],
  },
  {
    id: 'pasture_pig_sty',
    name: 'Schweinekoben & Suhle',
    subtitle: 'Gehegezone mit 2 Hausschweinen',
    category: 'husbandry',
    svg: BLUEPRINT_SVGS.pig_sty,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 24, stone: 12, gold: 30 },
    footprint: { radius: 2.4, colliderRadius: 1.7 },
    workSteps: 2,
    pastureDef: { species: 'pig', count: 2, radius: 5.5 },
    stats: {
      population: 1,
      defense: 4,
      production: { food: 18, gold: 12 },
      bonusLabel: '2 Hausschweine (Radius 5.5m) · +18 Nahrung · +12 Gold',
    },
    desc: 'Umgrenzte Schweinesuhle mit Futterkrippe und Fässern. Die 2 Hausschweine stöbern in einem 5.5m Umkreis nach Eicheln und Trüffeln.',
    foundationScale: 0.95,
    pieces: [
      { glb: TOWN_GLB, node: 'fence_town', lx: 0, lz: -1.2, rot: 0, scale: 0.95 },
      { glb: TOWN_GLB, node: 'woodpile', lx: -1.1, lz: 0.4, rot: 0.3, scale: 0.8 },
      { glb: TOWN_GLB, node: 'barrels_stack', lx: 1.1, lz: 0.4, rot: -0.3, scale: 0.8 },
      { glb: FIELDS_GLB, node: 'hay_bale', lx: 0, lz: 1.0, rot: 0, scale: 0.8 },
    ],
  },
  {
    id: 'pasture_alpaca_meadow',
    name: 'Alpaka-Weide & Schurplatz',
    subtitle: 'Weidezone mit 3 Woll-Alpakas',
    category: 'husbandry',
    svg: BLUEPRINT_SVGS.alpaca_meadow,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 30, stone: 12, gold: 40 },
    footprint: { radius: 2.6, colliderRadius: 1.9 },
    workSteps: 3,
    pastureDef: { species: 'alpaca', count: 3, radius: 6.5 },
    stats: {
      population: 1,
      defense: 6,
      production: { food: 12, gold: 16 },
      bonusLabel: '3 Alpakas (Radius 6.5m) · +12 Nahrung · +16 Gold',
    },
    desc: 'Frische Grasweide mit Holzzaun. Die 3 friedlichen Alpakas bleiben innerhalb ihres 6.5m Weidebezirks und bringen wertvolles Vlies.',
    foundationScale: 1.05,
    pieces: [
      { glb: TOWN_GLB, node: 'fence_town', lx: -1.4, lz: 0, rot: Math.PI / 2, scale: 0.95 },
      { glb: TOWN_GLB, node: 'fence_town', lx: 1.4, lz: 0, rot: Math.PI / 2, scale: 0.95 },
      { glb: FIELDS_GLB, node: 'hay_bale', lx: -0.6, lz: -0.7, rot: 0.2, scale: 0.85 },
      { glb: FIELDS_GLB, node: 'grass_tuft_a', lx: 0.7, lz: 0.6, rot: 0.4, scale: 1.1 },
      { glb: TOWN_GLB, node: 'lamp_post', lx: 0, lz: 1.3, rot: 0, scale: 0.85 },
    ],
  },
  {
    id: 'pasture_wild_sanctuary',
    name: 'Hirschhain & Wildreservat',
    subtitle: 'Schutzzone mit 2 Wald-Rehen',
    category: 'husbandry',
    svg: BLUEPRINT_SVGS.wild_sanctuary,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 25, essence: 15, gold: 45 },
    footprint: { radius: 2.8, colliderRadius: 1.8 },
    workSteps: 3,
    pastureDef: { species: 'deer', count: 2, radius: 8.0 },
    stats: {
      population: 0,
      defense: 10,
      production: { essence: 8, food: 10 },
      bonusLabel: '2 Wald-Rehe (Radius 8.0m) · +8 Essenz · +10 Nahrung',
    },
    desc: 'Ein naturbelassenes Wildgehege mit Welkbäumen und Grasinseln. 2 scheue Rehe grasen harmonisch in der 8m Schutzzone.',
    foundationScale: 1.1,
    pieces: [
      { glb: FIELDS_GLB, node: 'tree_dead_b', lx: 0, lz: -0.7, rot: 0.5, scale: 1.1 },
      { glb: FIELDS_GLB, node: 'rock_a', lx: -1.3, lz: 0.6, rot: 0.3, scale: 0.85 },
      { glb: FIELDS_GLB, node: 'grass_tuft_a', lx: 1.0, lz: 0.5, rot: 0.2, scale: 1.15 },
    ],
  },

  // =========================================================================
  // 8. MODULAR ASSET PACK EXTENSIONS (Fantasy Props & Medieval Village)
  // =========================================================================
  {
    id: 'prop_market_stall',
    name: 'Marktstand der Krämerin',
    subtitle: 'Händlerbude mit Baldachin & Auslage',
    category: 'production',
    svg: BLUEPRINT_SVGS.market_stall,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 45, food: 25, gold: 35 },
    footprint: { radius: 2.1, colliderRadius: 1.6 },
    workSteps: 3,
    stats: {
      population: 1,
      defense: 10,
      production: { gold: 18, food: 12 },
      bonusLabel: '+18 Gold · +12 Nahrung · Freier Siedlungshandel',
    },
    desc: 'Ein überdachter Marktstand mit Vorratskisten, Obstfässern und Stoffbaldachin für den florierenden Siedlungshandel.',
    foundationScale: 1.15,
    tintable: true,
    tints: ['wood', 'cloth'],
    defaultTint: 'cloth_crimson',
    unlock: {
      type: 'merchant',
      id: 'bp_market_stall',
      costGold: 60,
      label: 'Der Bauplan ist für 60 Gold zu haben.',
    },
    pieces: [
      { glb: 'assets/props/models/Stall_Empty.gltf', node: 'Stall_Empty', lx: 0, lz: 0, rot: 0, scale: 1.15 },
      { glb: 'assets/props/models/FarmCrate_Apple.gltf', node: 'FarmCrate_Apple', lx: -0.65, lz: 0.5, rot: 0.2, scale: 1.1 },
      { glb: 'assets/props/models/Barrel_Apples.gltf', node: 'Barrel_Apples', lx: 0.7, lz: 0.4, rot: 0, scale: 1.05 },
    ],
  },
  {
    id: 'prop_artisan_workbench',
    name: 'Handwerker- & Rüstmeisterbank',
    subtitle: 'Zunftwerkbank mit Amboss & Schleifstein',
    category: 'production',
    svg: BLUEPRINT_SVGS.artisan_workbench,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 50, stone: 35, iron: 30, gold: 40 },
    footprint: { radius: 2.0, colliderRadius: 1.5 },
    workSteps: 3,
    stats: {
      defense: 25,
      production: { iron: 16, gold: 10 },
      heroBuff: { damagePct: 3 },
      bonusLabel: '+25 Wehrkraft · +16 Eisen · +3% Schaden',
    },
    desc: 'Eine robuste Handwerkerbank mit Amboss, Werkzeugschubladen und Wetzstein zur Veredelung von Waffen und Rüstzeug.',
    foundationScale: 1.15,
    tintable: true,
    tints: ['wood'],
    defaultTint: 'wood_walnut',
    unlock: {
      type: 'townTier',
      minTier: 2,
      label: 'Erfordert Siedlungs-Rang II (Weiler)',
    },
    pieces: [
      { glb: 'assets/props/models/Workbench.gltf', node: 'Workbench', lx: 0, lz: -0.3, rot: 0, scale: 1.2 },
      { glb: 'assets/props/models/Anvil.gltf', node: 'Anvil', lx: 0.9, lz: 0.4, rot: -0.3, scale: 1.1 },
      { glb: 'assets/props/models/Whetstone.gltf', node: 'Whetstone', lx: -0.85, lz: 0.3, rot: 0.4, scale: 1.1 },
    ],
  },
  {
    id: 'prop_grand_library',
    name: 'Gelehrten-Archiv & Kodexwand',
    subtitle: 'Antike Folianten & Skriptorium',
    category: 'citadel',
    svg: BLUEPRINT_SVGS.grand_library,
    allowedAreas: ['town', 'province'],
    cost: { wood: 65, essence: 30, gold: 80 },
    footprint: { radius: 2.2, colliderRadius: 1.7 },
    workSteps: 4,
    stats: {
      population: 1,
      defense: 20,
      production: { essence: 18, gold: 20 },
      heroBuff: { xpPct: 6 },
      bonusLabel: '+18 Essenz · +6% Helden-XP · Wissen des Ordens',
    },
    desc: 'Ein prachtvolles Bücherregal mit uralten Folianten, Lesepult und Schriftrollen zur Konservierung verlorenen Wissens.',
    foundationScale: 1.2,
    tintable: true,
    tints: ['wood', 'cloth'],
    defaultTint: 'wood_mahogany',
    unlock: {
      type: 'quest',
      id: 'eightNames',
      label: 'Freigeschaltet durch „Die achte Frau im Register“.',
    },
    pieces: [
      { glb: 'assets/props/models/Bookcase_2.gltf', node: 'Bookcase_2', lx: 0, lz: -0.4, rot: 0, scale: 1.2 },
      { glb: 'assets/props/models/BookStand.gltf', node: 'BookStand', lx: 0, lz: 0.6, rot: 0, scale: 1.15 },
      { glb: 'assets/props/models/CandleStick_Stand.gltf', node: 'CandleStick_Stand', lx: -0.85, lz: 0.5, rot: 0, scale: 1.1 },
    ],
  },
  {
    id: 'prop_order_banner',
    name: 'Ordens-Kriegsbanner',
    subtitle: 'Standarte der Glutwacht',
    category: 'decor',
    svg: BLUEPRINT_SVGS.order_banner,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 15, gold: 20 },
    footprint: { radius: 1.0, colliderRadius: 0.6 },
    workSteps: 1,
    stats: {
      defense: 15,
      bonusLabel: '+15 Wehrkraft · Wehrhafter Ordensgeist',
    },
    desc: 'Ein hoch aufragendes Banner des Ordens der Stille, das Mut spendet und das Territorium markiert.',
    foundationScale: 0.6,
    tintable: true,
    tints: ['cloth'],
    defaultTint: 'cloth_azure',
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/village/models/Corner_Exterior_Wood.gltf', node: 'Corner_Exterior_Wood', lx: -0.6, lz: 0, rot: 0, scale: 1.14 },
      { glb: 'assets/props/models/Banner_1.gltf', node: 'Banner_1', lx: -0.6, ly: 2.35, lz: 0, rot: 0, scale: 1.25 },
    ],
  },
  {
    id: 'village_timber_manor',
    name: 'Nordisches Fachwerk-Haus',
    subtitle: 'Traditionelles Langhaus mit Giebelbalkon',
    category: 'housing',
    svg: BLUEPRINT_SVGS.timber_manor,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 95, stone: 65, gold: 110 },
    footprint: { radius: 3.4, colliderRadius: 2.7 },
    workSteps: 5,
    stats: {
      population: 6,
      defense: 45,
      production: { gold: 35 },
      bonusLabel: '+6 Bewohner · +45 Wehrkraft · +35 Gold',
    },
    desc: 'Ein repräsentatives Holzfachwerkhaus mit gemauertem Sockel, geschnitztem Balkon unter dem Giebel.',
    foundationScale: 1.4,
    tintable: true,
    tints: ['wood', 'stone', 'cloth'],
    defaultTint: 'wood_natural',
    unlock: {
      type: 'merchant',
      id: 'bp_timber_cottage',
      costGold: 120,
      label: 'Der Bauplan ist für 120 Gold zu haben.',
    },
    pieces: [
      { glb: TOWN_GLB, node: 'house_a', lx: 0, lz: -0.3, rot: 0, scale: 0.95 },
      { glb: 'assets/village/models/Balcony_Cross_Straight.gltf', node: 'Balcony_Cross_Straight', lx: 2.95, ly: 2.75, lz: -0.3, rot: Math.PI / 2, scale: 1.0 },
      { glb: TOWN_GLB, node: 'woodpile', lx: 2.2, lz: 2.9, rot: 0, scale: 0.8 },
      { glb: TOWN_GLB, node: 'lamp_post', lx: -1.6, lz: 3.0, rot: 0, scale: 0.7 },
    ],
  },
  {
    id: 'village_fortified_gate',
    name: 'Wehrhaftes Festungsportal',
    subtitle: 'Zweiflügeliges Eichentor in Quadersteinen',
    category: 'defense',
    svg: BLUEPRINT_SVGS.fortified_gate,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 60, stone: 120, iron: 40, gold: 95 },
    footprint: { radius: 3.1, colliderRadius: 2.5 },
    workSteps: 5,
    stats: {
      defense: 140,
      bonusLabel: '+140 Festungs-Wehrkraft · Unerschütterlicher Schutz',
    },
    desc: 'Ein massives Steinbogenportal mit Eisenbeschlag und verstärkten Eichentorflügeln.',
    foundationScale: 1.35,
    tintable: true,
    tints: ['stone', 'wood'],
    defaultTint: 'stone_granite',
    unlock: {
      type: 'townTier',
      minTier: 3,
      label: 'Erfordert Siedlungs-Rang III (Feste)',
    },
    pieces: [
      { glb: 'assets/village/models/Corner_ExteriorWide_Brick.gltf', node: 'Corner_ExteriorWide_Brick', lx: -1.3, lz: 0, rot: 0, scale: 1.25 },
      { glb: 'assets/village/models/Corner_ExteriorWide_Brick.gltf', node: 'Corner_ExteriorWide_Brick', lx: 1.3, lz: 0, rot: Math.PI, scale: 1.25 },
      { glb: 'assets/village/models/DoorFrame_Round_Brick.gltf', node: 'DoorFrame_Round_Brick', lx: 0, lz: 0, rot: 0, scale: 1.25 },
      { glb: 'assets/village/models/Door_2_Round.gltf', node: 'Door_2_Round', lx: 0, lz: 0, rot: 0, scale: 1.25 },
    ],
  },
  {
    id: 'prop_provisions_depot',
    name: 'Siedler-Vorratsdepot',
    subtitle: 'Eichentruhe, Kornfässer & Erntebehälter',
    category: 'decor',
    svg: BLUEPRINT_SVGS.provisions_depot,
    allowedAreas: ['town', 'greyfields', 'province'],
    cost: { wood: 25, food: 15, gold: 20 },
    footprint: { radius: 1.6, colliderRadius: 1.2 },
    workSteps: 2,
    stats: {
      defense: 8,
      production: { food: 10 },
      bonusLabel: '+8 Wehrkraft · +10 Nahrungsspeicher',
    },
    desc: 'Gepackte Vorratskisten, Getreidefässer und eine beschlagene Holztruhe zur sicheren Lagerung wertvoller Ernte.',
    foundationScale: 1.1,
    tintable: true,
    tints: ['wood'],
    defaultTint: 'wood_natural',
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/props/models/Chest_Wood.gltf', node: 'Chest_Wood', lx: 0, lz: -0.2, rot: 0, scale: 1.2 },
      { glb: 'assets/props/models/Barrel.gltf', node: 'Barrel', lx: -0.7, lz: 0.3, rot: 0.2, scale: 1.1 },
      { glb: 'assets/props/models/FarmCrate_Empty.gltf', node: 'FarmCrate_Empty', lx: 0.7, lz: 0.3, rot: -0.15, scale: 1.15 },
    ],
  },
  // ---------------------------------------------------------------------------
  // WENDELAUEN PROVINZ-GEBÄUDE — KATEGORIE 1: LANDWIRTSCHAFT, ERNÄHRUNG & NATUR
  // ---------------------------------------------------------------------------
  {
    id: 'prov_windmill_bakery',
    name: 'Windmühle & Bäckerei',
    subtitle: 'Provinz-Mühle mit drehenden Flügeln & Steinbackofen',
    category: 'production',
    svg: BLUEPRINT_SVGS.granary,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 55, stone: 45, gold: 80 },
    footprint: { radius: 3.6, colliderRadius: 2.1 },
    workSteps: 4,
    stats: {
      production: { food: 18, gold: 8 },
      bonusLabel: '+18 Nahrung · +8 Gold · +15% Ertragsbonus',
    },
    desc: 'Eine stolze achteckige Windmühle mit sich drehenden Segelflügeln und angebautem Steinbackofen zur Versorgung von Hallstein und den Wendelauen.',
    foundationScale: 0,
    unlock: { type: 'free' },
    light: { lx: 3.4, ly: 1.3, lz: 0.4, color: 0xff8833, intensity: 6.0, distance: 10.0 },
    pieces: [
      { glb: 'assets/models/custom/prov_windmill_bakery.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_grain_farmstead',
    name: 'Kornfeld-Gehöft & Scheune',
    subtitle: 'Fachwerk-Scheune, goldene Getreidebeete & Heuschober',
    category: 'production',
    svg: BLUEPRINT_SVGS.granary,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 45, stone: 25, gold: 60 },
    footprint: { radius: 3.6, colliderRadius: 2.0 },
    workSteps: 3,
    stats: {
      production: { food: 16, gold: 6 },
      bonusLabel: '+16 Nahrung · +6 Gold',
    },
    desc: 'Ein offenes Bauerngehöft mit strohgedeckter Fachwerk-Scheune, zwei wogenden Ur-Getreidefeldern und hohem Heuschober.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_grain_farmstead.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_vineyard_orchard',
    name: 'Weingut & Mosterei',
    subtitle: 'Kelterhaus, Weinpresse, Eichenfässer & Reben-Spaliere',
    category: 'production',
    svg: BLUEPRINT_SVGS.herbalist,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 50, stone: 35, gold: 75 },
    footprint: { radius: 3.5, colliderRadius: 1.9 },
    workSteps: 3,
    stats: {
      production: { food: 10, gold: 12, essence: 4 },
      bonusLabel: '+10 Nahrung · +12 Gold · +4 Essenz',
    },
    desc: 'Sonniges Kelterhaus mit überdachter Spindelpresse, gestapelten Eichenfässern und drei üppigen Weinreben-Spalieren.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_vineyard_orchard.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_apiary_meadow',
    name: 'Imkerei & Kräuterwiese',
    subtitle: 'Bienenstand mit 5 Körben, Honigtisch & Lavendelbeeten',
    category: 'production',
    svg: BLUEPRINT_SVGS.herbalist,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 35, essence: 10, gold: 45 },
    footprint: { radius: 3.0, colliderRadius: 1.4 },
    workSteps: 2,
    stats: {
      production: { food: 8, essence: 10 },
      bonusLabel: '+8 Nahrung · +10 Natur-Essenz',
    },
    desc: 'Offenes Bienenhaus mit geflochtenen Strohkörben, leuchtenden Honigkrügen und duftenden Lavendel- & Heilkräuterbeeten.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_apiary_meadow.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_fishing_pier',
    name: 'Fischereisteg & Räucherhütte',
    subtitle: 'Verwitterter Holzsteg, Räucherofen, Netze & Ruderboot',
    category: 'production',
    svg: BLUEPRINT_SVGS.market_stall,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 45, stone: 20, gold: 55 },
    footprint: { radius: 3.4, colliderRadius: 1.8 },
    workSteps: 3,
    stats: {
      production: { food: 14, gold: 8 },
      bonusLabel: '+14 Nahrung · +8 Gold',
    },
    desc: 'Gemütliche Fischerhütte auf Eichenpfählen mit gemauertem Räucherofen, trocknenden Netzen, Fischfässern und kleinem Ruderboot.',
    foundationScale: 0,
    unlock: { type: 'free' },
    light: { lx: 2.35, ly: 2.7, lz: 2.35, color: 0xffb855, intensity: 5.5, distance: 9.0 },
    pieces: [
      { glb: 'assets/models/custom/prov_fishing_pier.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  // ---------------------------------------------------------------------------
  // WENDELAUEN PROVINZ-GEBÄUDE — KATEGORIE 2: ROHSTOFFE & GROSSHANDWERK
  // ---------------------------------------------------------------------------
  {
    id: 'prov_lumber_camp',
    name: 'Holzfällerlager & Sägemühle',
    subtitle: 'Sägeschuppen mit rotierendem Blatt, Stammstapeln & Brettern',
    category: 'production',
    svg: BLUEPRINT_SVGS.sawmill,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 40, stone: 20, iron: 10, gold: 55 },
    footprint: { radius: 3.5, colliderRadius: 1.9 },
    workSteps: 3,
    stats: {
      production: { wood: 18 },
      bonusLabel: '+18 Bauholz · Lieferant für Hallstein',
    },
    desc: 'Offene Sägemühle mit rotierendem Stahlsägeblatt, gestapelten Kiefern-Stämmen, frisch gesägten Brettern und Hackklotz.',
    foundationScale: 0,
    unlock: { type: 'free' },
    light: { lx: -2.85, ly: 2.4, lz: 0.9, color: 0xffb855, intensity: 5.0, distance: 9.0 },
    pieces: [
      { glb: 'assets/models/custom/prov_lumber_camp.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_stone_quarry',
    name: 'Steinbruch & Steinmetz-Werkhof',
    subtitle: 'Bockkran mit hängendem Quader, Felswand & Werkhütte',
    category: 'production',
    svg: BLUEPRINT_SVGS.smithy,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 50, iron: 15, gold: 65 },
    footprint: { radius: 3.6, colliderRadius: 2.0 },
    workSteps: 3,
    stats: {
      production: { stone: 18 },
      bonusLabel: '+18 Stein & Quader · Festungsbau',
    },
    desc: 'Massiver Steinmetz-Werkhof mit hohem Holzkran, behauenen Steinquadern und überdachtem Meißelplatz vor der Felswand.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_stone_quarry.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_ore_mine',
    name: 'Erzstollen & Köhlerei',
    subtitle: 'Stollenportal im Felsen, Erz-Lore auf Schienen & Kohlenmeiler',
    category: 'production',
    svg: BLUEPRINT_SVGS.smithy,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 55, stone: 35, gold: 80 },
    footprint: { radius: 3.6, colliderRadius: 2.0 },
    workSteps: 4,
    stats: {
      production: { iron: 16, gold: 6 },
      bonusLabel: '+16 Eisen · +6 Gold · Schmiedekohle',
    },
    desc: 'Verzimmerter Stolleneingang mit eiserner Erz-Lore auf Schienen und rauchendem Kohlenmeiler zur Belieferung der Großschmiede.',
    foundationScale: 0,
    unlock: { type: 'free' },
    light: { lx: 0.25, ly: 2.0, lz: 0.52, color: 0xff9944, intensity: 5.5, distance: 9.5 },
    pieces: [
      { glb: 'assets/models/custom/prov_ore_mine.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_tannery_weaver',
    name: 'Gerberei & Weberei',
    subtitle: 'Fell-Spannrahmen, Färbebottiche, Webstuhl & Stoffballen',
    category: 'production',
    svg: BLUEPRINT_SVGS.market_stall,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 45, stone: 25, gold: 70 },
    footprint: { radius: 3.5, colliderRadius: 1.9 },
    workSteps: 3,
    stats: {
      production: { gold: 14 },
      defense: 6,
      bonusLabel: '+14 Gold · +6 Wehrkraft (Leder & Tuch)',
    },
    desc: 'Fachwerk-Werkstatt mit Gerb-Spannrahmen, Karmesin- & Azur-Färbebottichen sowie überdachtem Webstuhl für Banner und Rüstungen.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_tannery_weaver.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  // ---------------------------------------------------------------------------
  // WENDELAUEN PROVINZ-GEBÄUDE — KATEGORIE 3: WOHNRAUM & WEILER-LEBEN
  // ---------------------------------------------------------------------------
  {
    id: 'prov_settler_cottage',
    name: 'Siedler-Kate (Klein)',
    subtitle: 'Fachwerk-Kate mit Kamin, kleinem Gemüsebeet & Holzzaun',
    category: 'housing',
    svg: BLUEPRINT_SVGS.cat_housing,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 30, stone: 15, gold: 35 },
    footprint: { radius: 2.8, colliderRadius: 1.5 },
    workSteps: 2,
    stats: {
      population: 2,
      production: { gold: 4 },
      bonusLabel: '+2 Bewohner · +4 Gold Steuer',
    },
    desc: 'Gemütliche Siedler-Kate mit Strohdach, warmem Kamin und kleinem Gemüsegarten für neue Bewohner der Wendelauen.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_settler_cottage.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_artisan_homestead',
    name: 'Handwerker-Hof (Mittel)',
    subtitle: 'Zweistöckiges Fachwerkhaus mit Überhang & Holzschuppen',
    category: 'housing',
    svg: BLUEPRINT_SVGS.cat_housing,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 55, stone: 35, gold: 75 },
    footprint: { radius: 3.5, colliderRadius: 1.9 },
    workSteps: 3,
    stats: {
      population: 4,
      production: { gold: 10 },
      bonusLabel: '+4 Bewohner · +10 Gold · Werkhof-Bonus',
    },
    desc: 'Zweistöckiger Fachwerk-Hof mit auskragendem Obergeschoss, angebautem Holzschuppen und Werkbank.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_artisan_homestead.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_manor_house',
    name: 'Gutshaus / Herrenhaus (Groß)',
    subtitle: 'Repräsentatives Steinsockel-Herrenhaus mit Erker & Schieferdach',
    category: 'housing',
    svg: BLUEPRINT_SVGS.cat_citadel,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 85, stone: 75, iron: 20, gold: 150 },
    footprint: { radius: 4.2, colliderRadius: 2.3 },
    workSteps: 4,
    stats: {
      population: 6,
      production: { gold: 22 },
      bonusLabel: '+6 Bewohner · +22 Gold Steuerertrag',
    },
    desc: 'Stolzes zweistöckiges Gutshaus mit verglastem Erker, steilem Schieferdach, Doppelkaminen und Eingangslaternen.',
    foundationScale: 0,
    unlock: { type: 'free' },
    light: { lx: 0, ly: 2.3, lz: 2.1, color: 0xffc466, intensity: 5.5, distance: 10.0 },
    pieces: [
      { glb: 'assets/models/custom/prov_manor_house.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_roadside_inn',
    name: 'Weiler-Rasthaus „Am Wegkreuz“',
    subtitle: 'Zweistöckiges Gasthaus mit Veranda, Wirtshausschild & Fässern',
    category: 'housing',
    svg: BLUEPRINT_SVGS.market_stall,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 70, stone: 45, gold: 120 },
    footprint: { radius: 4.0, colliderRadius: 2.2 },
    workSteps: 4,
    stats: {
      population: 2,
      production: { gold: 18 },
      bonusLabel: '+2 Bewohner · +18 Gold · Moral-Bonus',
    },
    desc: 'Einladendes Ausflugsgasthaus mit überdachter Schank-Veranda, goldenem Krug-Aushängeschild und Bierfässern für Reisende.',
    foundationScale: 0,
    unlock: { type: 'free' },
    light: { lx: -0.95, ly: 2.2, lz: 2.65, color: 0xffb24c, intensity: 6.5, distance: 11.0 },
    pieces: [
      { glb: 'assets/models/custom/prov_roadside_inn.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_village_well',
    name: 'Dorfbrunnen & Waschplatz',
    subtitle: 'Überdachter Steinbrunnen mit Seilwinde, Waschtrögen & Wäscheleine',
    category: 'housing',
    svg: BLUEPRINT_SVGS.well,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 25, stone: 35, gold: 40 },
    footprint: { radius: 2.6, colliderRadius: 1.0 },
    workSteps: 2,
    stats: {
      production: { food: 4 },
      bonusLabel: '+4 Versorgung · Moral- & Heilbonus im Weiler',
    },
    desc: 'Zentraler Dorfbrunnen mit Holzschindeldach, Kurbelwinde, zwei wassergefüllten Waschtrögen und flatternder Wäscheleine.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_village_well.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  // ---------------------------------------------------------------------------
  // WENDELAUEN PROVINZ-GEBÄUDE — KATEGORIE 4: TIERZUCHT, GESTÜT & BESTIARIUM
  // ---------------------------------------------------------------------------
  {
    id: 'prov_mount_paddock_lg',
    name: 'Große Reittier- & Pferdekoppel',
    subtitle: 'Weitläufiges Gehege mit Unterstand, Sprunghindernis & Tränke',
    category: 'husbandry',
    svg: BLUEPRINT_SVGS.mount_paddock,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 55, stone: 25, gold: 75 },
    footprint: { radius: 3.8, colliderRadius: 1.9 },
    workSteps: 3,
    stats: {
      production: { gold: 10 },
      heroBuff: { moveSpeedPct: 6 },
      bonusLabel: '+6% Reittempo · +Reittier-Bindung · +10 Gold',
    },
    desc: 'Großzügige Reittierkoppel mit überdachtem Holzunterstand, Trainings-Sprunghindernis, Steintränke und frischem Heu.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_mount_paddock_lg.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_bestiary_outpost',
    name: 'Wildtier-Forschungsstation (Bestiarium)',
    subtitle: 'Beobachtungsturm, Proben-Labor, Glaskolben & Futterstelle',
    category: 'husbandry',
    svg: BLUEPRINT_SVGS.herbalist,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 50, stone: 30, essence: 15, gold: 90 },
    footprint: { radius: 3.5, colliderRadius: 1.8 },
    workSteps: 3,
    stats: {
      production: { essence: 12, gold: 8 },
      bonusLabel: '+12 Essenz · +Bestiarium-EP & Gen-Proben',
    },
    desc: 'Außenposten der Bestiarium-Forschung mit Beobachtungsturm samt Fernrohr, Proben-Werkbank, leuchtenden Essenz-Kolben und Wildtier-Futterstelle.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_bestiary_outpost.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_livestock_pasture',
    name: 'Schaf- & Rinderweide mit Hirtenhütte',
    subtitle: 'Hirtenhütte, überdachte Futterraufe, Weidezaun & Wollballen',
    category: 'husbandry',
    svg: BLUEPRINT_SVGS.sheep_pen,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 45, stone: 20, gold: 60 },
    footprint: { radius: 3.7, colliderRadius: 1.9 },
    workSteps: 3,
    stats: {
      production: { food: 14, gold: 8 },
      bonusLabel: '+14 Nahrung · +8 Gold (Wolle & Milch)',
    },
    desc: 'Idyllische Viehweide mit kleiner strohgedeckter Hirtenhütte, überdachter Heuraufe, Weidezaun und gestapelten Wollballen.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_livestock_pasture.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_falconry_tower',
    name: 'Falknerei & Späher-Voliere',
    subtitle: 'Achteckiger Turm mit offener Voliere, Sitzstangen & Späherbanner',
    category: 'husbandry',
    svg: BLUEPRINT_SVGS.watchtower,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 45, stone: 40, gold: 85 },
    footprint: { radius: 2.8, colliderRadius: 1.4 },
    workSteps: 3,
    stats: {
      defense: 10,
      production: { gold: 6 },
      bonusLabel: '+10 Wehrkraft · +Karten-Aufklärung & Frühwarnung',
    },
    desc: 'Hoher Falknereiturm mit offener Balkon-Voliere, Sitzstangen für Jagdfalken, Falkner-Blöcken und wehendem Späherbanner.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_falconry_tower.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  // ---------------------------------------------------------------------------
  // WENDELAUEN PROVINZ-GEBÄUDE — KATEGORIE 5: HANDEL, REISEN & LOGISTIK
  // ---------------------------------------------------------------------------
  {
    id: 'prov_caravan_depot',
    name: 'Karawanen-Kontor & Handelsdepot',
    subtitle: 'Kontorhalle, überdachte Laderampe, Planwagen & Handelskisten',
    category: 'production',
    svg: BLUEPRINT_SVGS.market_stall,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 75, stone: 45, gold: 130 },
    footprint: { radius: 4.0, colliderRadius: 2.1 },
    workSteps: 4,
    stats: {
      production: { gold: 28 },
      bonusLabel: '+28 Gold · Überregionale Karawanen-Handelsrouten',
    },
    desc: 'Großes Handelskontor mit gedeckter Laderampe, geparktem Planwagen, gestapelten Warenkisten und goldenem Gildenschild.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_caravan_depot.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_field_waystone',
    name: 'Feld-Wegstein (Provinz-Station)',
    subtitle: 'Achteckiges Podest, Runen-Menhir, schwebender Kristall & Laternen',
    category: 'sanctuary',
    svg: BLUEPRINT_SVGS.wardstone,
    allowedAreas: ['greyfields', 'province'],
    cost: { stone: 50, essence: 20, gold: 80 },
    footprint: { radius: 2.3, colliderRadius: 1.0 },
    workSteps: 2,
    stats: {
      production: { essence: 6 },
      bonusLabel: '+6 Essenz · Provinz-Wegpunkt & Orientierungsanker',
    },
    desc: 'Geschnitzter Feld-Wegstein mit Bronze-Ringen, schwebendem Resonanzkristall und zwei Wegeleuchten für weitläufige Weiler.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_field_waystone.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_trade_bridge',
    name: 'Handelsbrücke & Wegkreuz-Bogen',
    subtitle: 'Begehbare Holz-Stein-Brücke mit Torbogen, Laternen & Wegweiser',
    category: 'decor',
    svg: BLUEPRINT_SVGS.gatehouse,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 35, stone: 35, gold: 45 },
    footprint: { radius: 3.0, colliderRadius: 0, isPurelyWalkable: true },
    workSteps: 2,
    stats: {
      bonusLabel: 'Begehbarer Straßen-Torbogen & Wegkreuz-Markierung',
    },
    desc: 'Wetterfeste Handelsbrücke mit Steinbrüstungen, überdachtem Querbalken, Hängelaternen und hölzernem Wegweiser.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_trade_bridge.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  // ---------------------------------------------------------------------------
  // WENDELAUEN PROVINZ-GEBÄUDE — KATEGORIE 6: GRENZSICHERUNG, SCHLEIER & SCHUTZ
  // ---------------------------------------------------------------------------
  {
    id: 'prov_border_watchtower',
    name: 'Grenz-Wachturm mit Signalfeuer',
    subtitle: '8,2 m hoher Steinturm mit Wehrerker, Leuchtfeuer & Ordensbanner',
    category: 'defense',
    svg: BLUEPRINT_SVGS.watchtower,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 55, stone: 75, iron: 25, gold: 110 },
    footprint: { radius: 2.8, colliderRadius: 1.5 },
    workSteps: 4,
    stats: {
      defense: 22,
      bonusLabel: '+22 Wehrkraft · Sicheres Umland & Signal-Leuchtfeuer',
    },
    desc: 'Wehrhafter Grenz-Wachturm aus Bruchstein mit hölzernem Wehrerker, steilem Schieferhelm und loderndem Signal-Kohlebecken.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_border_watchtower.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_field_bastion',
    name: 'Feld-Bastion & Palisaden-Tor',
    subtitle: 'Doppelturm-Vorposten mit Zinnen, Bastionstor & Palisadenflügeln',
    category: 'defense',
    svg: BLUEPRINT_SVGS.gatehouse,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 85, stone: 95, iron: 35, gold: 150 },
    footprint: { radius: 4.2, colliderRadius: 2.0 },
    workSteps: 5,
    stats: {
      defense: 28,
      bonusLabel: '+28 Wehrkraft · Befestigter Vorposten der Garnison',
    },
    desc: 'Massive Feld-Bastion mit zwei zinnenbewehrten Steintürmen, eisenbeschlagenem Tor, Kohlebecken und angespitzten Palisadenflügeln.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_field_bastion.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_veil_observatory',
    name: 'Schleier-Messstation (Resonanz-Obelisk)',
    subtitle: 'Basalt-Plattform mit rotierender Bronze-Armillarsphäre & Riss-Kristall',
    category: 'sanctuary',
    svg: BLUEPRINT_SVGS.wardstone,
    allowedAreas: ['greyfields', 'province'],
    cost: { stone: 65, iron: 25, essence: 35, gold: 135 },
    footprint: { radius: 3.0, colliderRadius: 1.4 },
    workSteps: 3,
    stats: {
      production: { essence: 16 },
      bonusLabel: '+16 Essenz · Schleier-Forschung & Magie-Resonanz',
    },
    desc: 'Filigrane Messstation der Fadenweber mit vier Runen-Pylonen, gegenläufig rotierenden Bronze-Armillarringen und violettem Schleier-Kristall.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_veil_observatory.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
  {
    id: 'prov_sacred_grove',
    name: 'Heiliger Hain & Gedenkschrein',
    subtitle: 'Bemooster Steinkreis, leuchtender Herzbaum, Altar & Gartenlaternen',
    category: 'sanctuary',
    svg: BLUEPRINT_SVGS.shrine,
    allowedAreas: ['greyfields', 'province'],
    cost: { wood: 40, stone: 50, essence: 25, gold: 95 },
    footprint: { radius: 3.4, colliderRadius: 1.1 },
    workSteps: 3,
    stats: {
      production: { essence: 12 },
      bonusLabel: '+12 Essenz · Ruhige Heil- & Segens-Aura im Weiler',
    },
    desc: 'Friedvoller Steinkreis um einen blühenden Herzbaum mit smaragdleuchtenden Blüten, bemoostem Opferaltar und zwei Steinlaternen.',
    foundationScale: 0,
    unlock: { type: 'free' },
    pieces: [
      { glb: 'assets/models/custom/prov_sacred_grove.glb', node: 'scene', lx: 0, lz: 0, rot: 0, scale: 1.0 },
    ],
  },
];

/**
 * Adapts a Building Workshop blueprint JSON document into the standard
 * blueprint interface consumed by buildMode, ghost renderer, and settlement systems.
 */
export function adaptCustomBlueprint(doc) {
  if (!doc) return null;
  const bp = doc.blueprint || {};
  const meta = doc.metadata || {};
  const stats = bp.stats || {};
  const bounds = bp.bounds || {};
  const components = Array.isArray(bp.components) ? bp.components : [];

  // Determine physical collision: if all placed elements are walkable (e.g. paths, ground slabs),
  // colliderRadius is set to 0 so characters walk over freely without obstruction.
  const nonWalkableCount = components.filter((c) => {
    const part = PART_REGISTRY.find((p) => p.id === c.assetId);
    return part && !part.isWalkable;
  }).length;
  const isPurelyWalkable = components.length > 0 && nonWalkableCount === 0;
  const colliderRadius = isPurelyWalkable ? 0 : Math.max(1.0, (bounds.radius || 2.0) * 0.75);

  return {
    id: doc.id,
    name: meta.name || 'Individueller Bauplan',
    category: 'workshop',
    subCategory: meta.category || 'housing',
    subtitle: `Individueller Entwurf (${stats.componentCount || bp.components?.length || 0} Bauteile)`,
    desc: meta.description || 'Ein individueller Entwurf aus dem Building Workshop.',
    cost: {
      wood: stats.estimatedCost?.wood || 0,
      stone: stats.estimatedCost?.stone || 0,
      iron: stats.estimatedCost?.iron || 0,
      gold: stats.estimatedCost?.gold || 0,
    },
    workSteps: Math.max(1, stats.workSteps || Math.ceil((stats.componentCount || bp.components?.length || 1) / 3)),
    footprint: {
      type: 'circle',
      radius: Math.max(1.2, bounds.radius || 2.0),
      colliderRadius,
      height: bounds.height || 2.5,
      size: bounds.size || { x: 3, y: 3, z: 3 },
      isPurelyWalkable,
    },
    stats: {
      bonusLabel: `Komplexität ${stats.complexityScore || 0}`,
    },
    effects: {
      population: stats.population || 0,
      defense: stats.defense || 0,
    },
    entry: bp.entry || {
      direction: 0,
      point: { x: 0, y: 0, z: 3.5 },
      spawnPoint: { x: 0, y: 0, z: 5.5 },
      visible: true,
    },
    customDoc: doc,
    isCustomBlueprint: true,
    unlock: { type: 'free' },
    isDefaultUnlocked: true,
    allowedAreas: ['town', 'greyfields', 'province'],
    pieces: [],
  };
}

let _customBlueprintResolver = null;
export function registerCustomBlueprintResolver(fn) {
  _customBlueprintResolver = fn;
}

export function getBlueprintById(id) {
  if (!id) return null;
  const standard = BUILDING_BLUEPRINTS.find((b) => b.id === id);
  if (standard) return standard;
  if (_customBlueprintResolver) {
    const custom = _customBlueprintResolver(id);
    if (custom) return custom;
  }
  // Automatic fallback to Building Library (custom & official blueprints)
  const lib = (typeof window !== 'undefined' && (window.G?.buildingLibrary || window.__EMBERWILD_BUILDING_LIBRARY__))
           || (typeof globalThis !== 'undefined' && globalThis.__EMBERWILD_BUILDING_LIBRARY__);
  if (lib) {
    const doc = lib.getById?.(id) || lib.blueprints?.get?.(id);
    if (doc) return adaptCustomBlueprint(doc);
  }
  return null;
}

// ---------------------------------------------------------------------------
// UNLOCK & PROGRESSION SYSTEM
// ---------------------------------------------------------------------------

/**
 * Checks whether a blueprint is currently unlocked for the player.
 * Supports: 'free', 'quest', 'merchant', 'townTier', 'found', 'profession'.
 */
export function isBlueprintUnlocked(bpOrId, character = (typeof G !== 'undefined' ? G.character : null), settlement = (typeof G !== 'undefined' ? G.settlement : null)) {
  const bp = typeof bpOrId === 'string' ? getBlueprintById(bpOrId) : bpOrId;
  if (!bp) return false;
  if (!permitted('plan:' + bp.id, character)) return false;
  if (!bp.unlock || bp.unlock.type === 'free') return true;

  // 1. Check if explicitly in character's unlocked list
  const unlocked = character?.unlockedBlueprints;
  if (unlocked) {
    if (unlocked instanceof Set) {
      if (unlocked.has(bp.id) || (bp.unlock.id && unlocked.has(bp.unlock.id))) return true;
    } else if (Array.isArray(unlocked)) {
      if (unlocked.includes(bp.id) || (bp.unlock.id && unlocked.includes(bp.unlock.id))) return true;
    }
  }

  // 2. Automated Quest completion check
  if (bp.unlock.type === 'quest' && bp.unlock.id) {
    const qSystem = typeof G !== 'undefined' ? G.quests : null;
    if (qSystem?.state?.(bp.unlock.id) === 'done' || qSystem?.isComplete?.(bp.unlock.id) || qSystem?.isDone?.(bp.unlock.id)) return true;
    if (['done', 'completed'].includes(character?.quests?.[bp.unlock.id]?.state)) return true;
  }

  // 3. Automated Settlement Town Tier check
  if (bp.unlock.type === 'townTier') {
    const tier = settlement?.getTownTier?.()?.tier ?? settlement?.tier ?? 1;
    if (tier >= (bp.unlock.minTier || 1)) return true;
  }

  return false;
}

/**
 * Unlocks a blueprint for the current character and emits event.
 */
export function unlockBlueprint(bpId, character = (typeof G !== 'undefined' ? G.character : null)) {
  if (!character || !permitted('plan:' + bpId, character)) return false;
  if (!character.unlockedBlueprints) {
    character.unlockedBlueprints = [];
  }
  let added = false;
  if (Array.isArray(character.unlockedBlueprints)) {
    if (!character.unlockedBlueprints.includes(bpId)) {
      character.unlockedBlueprints.push(bpId);
      added = true;
    }
  } else if (character.unlockedBlueprints instanceof Set) {
    if (!character.unlockedBlueprints.has(bpId)) {
      character.unlockedBlueprints.add(bpId);
      added = true;
    }
  }
  if (added && typeof G !== 'undefined' && G.events) {
    G.events.emit('blueprint:unlocked', { blueprintId: bpId });
  }
  return added;
}

/**
 * Returns human-readable German unlock requirement text.
 */
export function getUnlockRequirementText(bpOrId) {
  const bp = typeof bpOrId === 'string' ? getBlueprintById(bpOrId) : bpOrId;
  if (!bp || !bp.unlock || bp.unlock.type === 'free') return null;
  return bp.unlock.label || 'Voraussetzung nicht erfüllt';
}

/**
 * Collects the unique 3D asset paths of the given blueprints (default: all of them, about 66 MB).
 */
export function getBlueprintAssetPaths(blueprints = BUILDING_BLUEPRINTS) {
  const paths = new Set();
  for (const bp of blueprints) {
    if (!bp) continue;
    for (const c of bp.customDoc?.blueprint?.components || []) {
      // Das Stil-Set kann ein anderes Modell wählen als das gesetzte Bauteil: genau dieses wird gebraucht.
      const p = resolveComponentEffectivePart(c, bp.customDoc.blueprint);
      if (p?.path || p?.glb) paths.add(p.path || p.glb);
    }
    for (const p of bp.pieces || []) {
      if (p.glb) paths.add(p.glb);
    }
    if (bp.crystal?.glb) paths.add(bp.crystal.glb);
  }
  return Array.from(paths);
}

// ---------------------------------------------------------------------------
// 3D MESH COMPOSERS (Constructed Building, Scaffolding Site & Hologram Ghost)
// ---------------------------------------------------------------------------

/**
 * Populates `targetGroup` with the complete 3D meshes of a blueprint.
 * Supports optional `tint` color/finish customization.
 * Returns `{ crystalMesh, pointLight }`.
 */
const _recolored = new Map();   // Material + Farbregel → umgefärbtes Material, einmal je Sitzung

/**
 * Laub oder Blüten umfärben: alle Bildpunkte, deren Farbton in `from` liegt (Grad), bekommen den Farbton `to`.
 * `mat` wählt die Materialien nach Namen. So gibt es blaue Blumen und grüne Hecken, auch wenn der Modellkasten sie nur in einer Farbe hat.
 */
function recolorNode(node, { mat, from: [lo, hi], to, sat = 1, light = 1 }) {
  const turn = (m) => {
    const img = m?.map?.image;
    if (!img?.width || !m.name.includes(mat)) return m;
    const key = `${m.uuid}|${lo}|${hi}|${to}|${sat}|${light}`;
    if (_recolored.has(key)) return _recolored.get(key);
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    const x = cv.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    const px = x.getImageData(0, 0, cv.width, cv.height), d = px.data, c = new THREE.Color(), h = {};
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      c.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255).getHSL(h);
      const deg = h.h * 360;
      if (h.s < 0.12 || (lo <= hi ? deg < lo || deg > hi : deg < lo && deg > hi)) continue;
      c.setHSL(to / 360, Math.min(1, h.s * sat), Math.min(1, h.l * light));
      d[i] = c.r * 255; d[i + 1] = c.g * 255; d[i + 2] = c.b * 255;
    }
    x.putImageData(px, 0, 0);
    const map = new THREE.CanvasTexture(cv), out = m.clone();
    for (const k of ['flipY', 'colorSpace', 'wrapS', 'wrapT', 'channel', 'anisotropy', 'magFilter', 'minFilter']) map[k] = m.map[k];
    out.map = map;
    G.assets?.shared?.add(out); G.assets?.shared?.add(map);
    _recolored.set(key, out);
    return out;
  };
  node.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(turn) : turn(o.material); });
}

export function buildBlueprintMeshes(blueprint, targetGroup, { includeLight = true, includeFoundation = true, tint = null, merged = false } = {}) {
  let crystalMesh = null;
  let pointLight = null;

  if (blueprint.isCustomBlueprint && blueprint.customDoc) {
    if (includeLight) for (const l of lampLights(blueprint.customDoc.blueprint?.components)) G.lights?.attach?.(targetGroup, l);
    if (merged) {
      buildMergedHouse(blueprint.customDoc, targetGroup, { includeFoundation, tint: tint || blueprint.defaultTint || null });
      return { crystalMesh: null, pointLight: null, componentNodes: new Map() };
    }
    const res = buildCustomBlueprintMeshes(blueprint.customDoc, targetGroup, {
      includeFoundation,
      tintOverride: tint || blueprint.defaultTint || null,
    });
    return {
      crystalMesh: null,
      pointLight: null,
      componentNodes: res?.componentNodes || new Map(),
    };
  }

  if (includeFoundation && blueprint.foundationScale && blueprint.foundationScale > 0) {
    const cobble = cloneNode('ground_cobble_patch', TOWN_GLB);
    if (cobble) {
      cobble.scale.setScalar(blueprint.foundationScale);
      cobble.position.set(0, 0.01, 0);
      cobble.traverse((o) => {
        if (o.isMesh) {
          o.receiveShadow = true;
        }
      });
      targetGroup.add(cobble);
    }
  }

  for (const p of blueprint.pieces || []) {
    const placeNode = (node) => {
      if (!node) return;
      node.position.set(p.lx || 0, p.ly || 0, p.lz || 0);
      node.rotation.y = p.rot || 0;
      if (p.scale && p.scale !== 1) node.scale.setScalar(p.scale);
      if (p.recolor) recolorNode(node, p.recolor);
      node.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      targetGroup.add(node);
    };
    const node = cloneNode(p.node, p.glb);
    if (node) {
      placeNode(node);
    } else if (p.glb && G.assets?.loadGLB) {
      G.assets.loadGLB(p.glb).then((gltf) => {
        if (!gltf?.scene) return;
        placeNode(gltf.scene.clone(true));
      }).catch(() => {});
    }
  }

  if (blueprint.crystal) {
    const c = blueprint.crystal;
    const node = cloneNode(c.node, c.glb);
    if (node) {
      node.position.set(c.lx || 0, c.ly || 1.35, c.lz || 0);
      if (c.scale) node.scale.setScalar(c.scale);
      targetGroup.add(node);
      crystalMesh = node;
    }
  }

  // Apply tint/dye customization if requested or defaulted
  const effectiveTint = tint || blueprint.defaultTint || null;
  if (effectiveTint) {
    applyTintToMesh(targetGroup, effectiveTint);
  }

  if (includeLight && blueprint.light) {
    const L = blueprint.light;
    pointLight = G.lights?.attach?.(targetGroup, { x: L.lx || 0, y: L.ly || 2.0, z: L.lz || 0, color: L.color || 0xffa855, intensity: L.intensity || 4.5, distance: L.distance || 8.5, decay: 1.8 }) || null;
  }

  return { crystalMesh, pointLight };
}

/**
 * Builds a 3D wooden construction site ("Baustellen-Gerüst") for structures being hammered into place.
 */
export function buildScaffoldingMeshes(blueprint, targetGroup, progressRatio = 0, tint = null) {
  const r = Math.max(0.9, (blueprint.footprint?.radius || 2.0) * 0.72);
  const h = Math.max(1.8, r * 1.15);

  // 1. Cobblestone / dirt construction pad
  const padGeo = new THREE.CylinderGeometry(r * 1.05, r * 1.12, 0.08, 16);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x3b2d20, roughness: 0.95 });
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.y = 0.04;
  pad.receiveShadow = true;
  targetGroup.add(pad);

  // 2. 4 Timber corner posts + horizontal crossbeams
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a5835, roughness: 0.88 });
  const postGeo = new THREE.CylinderGeometry(0.075, 0.09, h, 6);
  const corners = [
    [-r, -r],
    [r, -r],
    [r, r],
    [-r, r],
  ];
  for (const [cx, cz] of corners) {
    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.set(cx, h * 0.5, cz);
    post.castShadow = true;
    targetGroup.add(post);
  }

  // Crossbeams at mid & top height
  const beamLen = r * 2.05;
  const beamGeo = new THREE.BoxGeometry(beamLen, 0.09, 0.09);
  for (const by of [h * 0.45, h * 0.88]) {
    for (const cz of [-r, r]) {
      const b1 = new THREE.Mesh(beamGeo, woodMat);
      b1.position.set(0, by, cz);
      b1.castShadow = true;
      targetGroup.add(b1);
    }
    for (const cx of [-r, r]) {
      const b2 = new THREE.Mesh(beamGeo, woodMat);
      b2.rotation.y = Math.PI / 2;
      b2.position.set(cx, by, 0);
      b2.castShadow = true;
      targetGroup.add(b2);
    }
  }

  // 3. Partially rising building inside the scaffolding
  const innerGroup = new THREE.Group();
  buildBlueprintMeshes(blueprint, innerGroup, { includeLight: false, includeFoundation: false, tint });
  const scaleY = 0.22 + Math.min(1, Math.max(0, progressRatio)) * 0.75;
  innerGroup.scale.set(0.92, scaleY, 0.92);
  targetGroup.add(innerGroup);

  // 4. Progress ring on the ground
  const ringGeo = new THREE.RingGeometry(r * 1.12, r * 1.24, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffba42,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.06;
  targetGroup.add(ring);

  return { innerGroup, ring };
}
