// ============================================================================
// EMBERWILD UNIFIED AAA UI KIT (Design System, Vector Icons, Ingame-Tooltips & Draggable Windows)
// Reusable across Building Workshop, Village/Province Build Mode, and all game dialogs/popups.
// ============================================================================

const LAYOUT_STORAGE_KEY = 'emberwild_ui_layout_v1';
const _registeredPanels = new Map(); // panelId -> { panelEl, resetFn }
let _tooltipEl = null;
let _tooltipBound = false;
let _activeTooltipTarget = null;

// ---------------------------------------------------------------------------
// 1. REUSABLE HIGH-CRAFT VECTOR SVG ICON LIBRARY (Explicit dimensions, Zero Emojis)
// ---------------------------------------------------------------------------
export const UI_ICONS = {
  undo: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M3 13a9 9 0 1 0 2.6-6.3L3 9"/></svg>`,
  redo: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 7v6h-6"/><path d="M21 13a9 9 0 1 1-2.6-6.3L21 9"/></svg>`,
  magnet: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15v-6a6 6 0 1 1 12 0v6"/><path d="M6 15h4v4H6zM14 15h4v4h-4z" fill="rgba(56,189,248,0.25)"/><path d="M9 5l1.5 2M15 5l-1.5 2"/></svg>`,
  grid: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="18" height="18" rx="2" fill="rgba(245,205,112,0.08)"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>`,
  rotate_left: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`,
  rotate_right: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>`,
  rotate_cw: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>`,
  reset_rot: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="7" fill="rgba(245,205,112,0.12)"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="2" fill="currentColor"/></svg>`,
  duplicate: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2" fill="rgba(245,205,112,0.14)"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  delete: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" fill="rgba(239,68,68,0.15)"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>`,
  demolish: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" fill="rgba(239,68,68,0.18)"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>`,
  focus: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/></svg>`,
  eye_open: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" fill="rgba(245,205,112,0.12)"/><circle cx="12" cy="12" r="3"/></svg>`,
  eye_cutaway: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
  layers: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2" fill="rgba(245,205,112,0.2)"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
  add_floor: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  remove_floor: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  full_wall: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="16" rx="1.5" fill="rgba(245,205,112,0.18)"/><path d="M3 10h18M3 15h18M9 4v6M15 4v6M12 10v5M7 15v5M17 15v5"/></svg>`,
  half_wall: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 4h18v7H3z" stroke-dasharray="2 2" opacity="0.45"/><rect x="3" y="12" width="18" height="8" rx="1.5" fill="rgba(56,189,248,0.22)"/><path d="M3 16h18M9 12v4M15 12v4M12 16v4"/></svg>`,
  catalog: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5" fill="rgba(245,205,112,0.2)"/><rect x="14" y="3" width="7" height="7" rx="1.5" fill="rgba(245,205,112,0.1)"/><rect x="14" y="14" width="7" height="7" rx="1.5" fill="rgba(245,205,112,0.2)"/><rect x="3" y="14" width="7" height="7" rx="1.5" fill="rgba(245,205,112,0.1)"/></svg>`,
  library: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" fill="rgba(245,205,112,0.14)"/><path d="M9 7h6M9 11h4"/></svg>`,
  new_file: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="rgba(245,205,112,0.12)"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>`,
  save: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" fill="rgba(74,222,128,0.14)"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>`,
  share: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3" fill="rgba(245,205,112,0.2)"/><circle cx="6" cy="12" r="3" fill="rgba(245,205,112,0.2)"/><circle cx="18" cy="19" r="3" fill="rgba(245,205,112,0.2)"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`,
  import_code: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  close: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  hammer: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 12l-8.5 8.5c-.83.83-2.17.83-3 0a2.12 2.12 0 0 1 0-3L12 9"/><path d="M17.64 15L22 10.64"/><path d="M20.91 11.7l-1.25-1.25c-.6-.6-.93-1.4-.93-2.25v-.86L16.01 4.6a5.56 5.56 0 0 0-3.94-1.64H9l.92.82A6.18 6.18 0 0 1 12 8.4v1.56l2 2h2.47l2.26 1.91"/></svg>`,
  move: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="5 9 2 12 5 15"/><polyline points="9 5 12 2 15 5"/><polyline points="15 19 12 22 9 19"/><polyline points="19 9 22 12 19 15"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/></svg>`,
  path_brush: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" fill="rgba(245,205,112,0.18)"/><path d="M3 21h18"/></svg>`,
  path: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" fill="rgba(245,205,112,0.18)"/><path d="M3 21h18"/></svg>`,
  palette: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r="1" fill="currentColor"/><circle cx="17.5" cy="10.5" r="1" fill="currentColor"/><circle cx="8.5" cy="7.5" r="1" fill="currentColor"/><circle cx="6.5" cy="12.5" r="1" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" fill="rgba(245,205,112,0.12)"/></svg>`,
  purpose: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z" fill="rgba(245,205,112,0.16)"/><circle cx="12" cy="10" r="2"/></svg>`,
  cube: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" fill="rgba(245,205,112,0.14)"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
  drag_grip: `<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><circle cx="5" cy="3.5" r="1.3"/><circle cx="11" cy="3.5" r="1.3"/><circle cx="5" cy="8" r="1.3"/><circle cx="11" cy="8" r="1.3"/><circle cx="5" cy="12.5" r="1.3"/><circle cx="11" cy="12.5" r="1.3"/></svg>`,
  collapse: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>`,
  expand: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
  reset_layout: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" fill="rgba(245,205,112,0.1)"/><path d="M9 3v18M3 9h6"/><path d="M14 15l3-3-3-3"/></svg>`,
  swap_deck: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
  rings_on: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><ellipse cx="12" cy="7" rx="9" ry="4" fill="rgba(245,205,112,0.2)"/><ellipse cx="12" cy="17" rx="9" ry="4"/><line x1="3" y1="7" x2="3" y2="17"/><line x1="21" y1="7" x2="21" y2="17"/></svg>`,
  rings_off: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><ellipse cx="12" cy="7" rx="9" ry="4"/><ellipse cx="12" cy="17" rx="9" ry="4"/><line x1="3" y1="7" x2="3" y2="17"/><line x1="21" y1="7" x2="21" y2="17"/><line x1="2" y1="2" x2="22" y2="22" stroke="#ef4444" stroke-width="2.2"/></svg>`,
  orientation_h: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="7" width="20" height="10" rx="2" fill="rgba(245,205,112,0.15)"/><line x1="7" y1="7" x2="7" y2="17"/><line x1="12" y1="7" x2="12" y2="17"/><line x1="17" y1="7" x2="17" y2="17"/></svg>`,
  orientation_v: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="7" y="2" width="10" height="20" rx="2" fill="rgba(245,205,112,0.15)"/><line x1="7" y1="7" x2="17" y2="7"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="7" y1="17" x2="17" y2="17"/></svg>`,
  undock: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
  dock: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="M14 9l-3 3 3 3"/></svg>`,
  plot_size: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" fill="rgba(245,205,112,0.12)"/><circle cx="12" cy="12" r="4"/><line x1="12" y1="3" x2="12" y2="1"/><line x1="12" y1="23" x2="12" y2="21"/><line x1="3" y1="12" x2="1" y2="12"/><line x1="23" y1="12" x2="21" y2="12"/></svg>`,
  door: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16" fill="rgba(245,205,112,0.12)"/><circle cx="15" cy="12" r="1.5" fill="currentColor"/></svg>`,
  compass: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10" fill="rgba(245,205,112,0.1)"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" fill="rgba(212,175,55,0.4)"/></svg>`,
  shield: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="rgba(245,205,112,0.16)"/></svg>`,
  users: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  gear: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  scroll: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><line x1="7" y1="8" x2="13" y2="8"/></svg>`,
  warning: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#eab308" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  ban: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>`,
  download: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  upload: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  discord: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>`,
  unlink: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18.84 12.25l1.41-1.41a5 5 0 0 0-7.07-7.07l-1.41 1.41"/><path d="M5.16 11.75l-1.41 1.41a5 5 0 0 0 7.07 7.07l1.41-1.41"/><line x1="2" y1="2" x2="22" y2="22"/></svg>`,
};

// ---------------------------------------------------------------------------
// 2. GLOBAL INGAME-TOOLTIP CONTROLLER (Zero Native Browser Tooltips)
// ---------------------------------------------------------------------------
export function initGlobalTooltips() {
  if (typeof document === 'undefined' || _tooltipBound) return;
  _tooltipBound = true;

  _tooltipEl = document.createElement('div');
  _tooltipEl.className = 'ew-global-tooltip';
  _tooltipEl.style.display = 'none';
  document.body.appendChild(_tooltipEl);

  const positionTooltip = (clientX, clientY) => {
    if (!_tooltipEl || _tooltipEl.style.display === 'none') return;
    const pad = 14;
    const rect = _tooltipEl.getBoundingClientRect();
    const w = rect.width || 240;
    const h = rect.height || 72;

    let x = clientX + 16;
    let y = clientY + 16;

    if (x + w + pad > window.innerWidth) {
      x = Math.max(pad, clientX - w - 14);
    }
    if (y + h + pad > window.innerHeight) {
      y = Math.max(pad, clientY - h - 14);
    }

    _tooltipEl.style.left = `${Math.round(x)}px`;
    _tooltipEl.style.top = `${Math.round(y)}px`;
  };

  document.addEventListener('pointerover', (e) => {
    const target = e.target?.closest?.('[data-ew-tt-title], [title]');
    if (!target) {
      hideGlobalTooltip();
      return;
    }

    // Automatically convert any legacy native [title] inside .ew-ui-panel / .ew-workshop-modal / #build-mode-panel into custom ingame tooltip
    if (target.hasAttribute('title') && !target.hasAttribute('data-ew-tt-title')) {
      const rawTitle = target.getAttribute('title');
      target.removeAttribute('title');
      if (rawTitle) {
        target.setAttribute('data-ew-tt-title', rawTitle);
      }
    } else if (target.hasAttribute('title')) {
      target.removeAttribute('title');
    }

    const ttTitle = target.getAttribute('data-ew-tt-title');
    if (!ttTitle) {
      hideGlobalTooltip();
      return;
    }

    _activeTooltipTarget = target;
    const ttBadge = target.getAttribute('data-ew-tt-badge') || '';
    const ttDesc = target.getAttribute('data-ew-tt-desc') || '';
    const ttKey = target.getAttribute('data-ew-tt-key') || '';
    const ttCost = target.getAttribute('data-ew-tt-cost') || '';

    let html = `<div class="ew-gtt-head"><span class="ew-gtt-title">${ttTitle}</span>`;
    if (ttKey) {
      html += `<span class="ew-gtt-key">${ttKey}</span>`;
    }
    html += `</div>`;
    if (ttBadge) {
      html += `<div class="ew-gtt-badge">${ttBadge}</div>`;
    }
    if (ttDesc) {
      html += `<div class="ew-gtt-desc">${ttDesc}</div>`;
    }
    if (ttCost) {
      html += `<div class="ew-gtt-cost">${ttCost}</div>`;
    }

    _tooltipEl.innerHTML = html;
    _tooltipEl.style.display = 'block';
    positionTooltip(e.clientX, e.clientY);
  }, true);

  document.addEventListener('pointermove', (e) => {
    if (_activeTooltipTarget && _tooltipEl && _tooltipEl.style.display !== 'none') {
      if (!document.body.contains(_activeTooltipTarget)) {
        hideGlobalTooltip();
        return;
      }
      positionTooltip(e.clientX, e.clientY);
    }
  }, { passive: true });

  document.addEventListener('pointerout', (e) => {
    if (_activeTooltipTarget && e.target && _activeTooltipTarget.contains(e.target)) {
      const related = e.relatedTarget;
      if (!related || !_activeTooltipTarget.contains(related)) {
        hideGlobalTooltip();
      }
    }
  }, true);

  document.addEventListener('pointerdown', () => {
    hideGlobalTooltip();
  }, true);
}

export function hideGlobalTooltip() {
  _activeTooltipTarget = null;
  if (_tooltipEl) {
    _tooltipEl.style.display = 'none';
  }
}

/**
 * Attaches structured Ingame-Tooltip metadata to a DOM element and strips any native browser title.
 */
export function attachTooltip(element, { title = '', badge = '', desc = '', shortcut = '', cost = '' } = {}) {
  if (!element) return element;
  element.removeAttribute?.('title');
  if (title) element.setAttribute?.('data-ew-tt-title', title);
  if (badge) element.setAttribute?.('data-ew-tt-badge', badge);
  if (desc) element.setAttribute?.('data-ew-tt-desc', desc);
  if (shortcut) element.setAttribute?.('data-ew-tt-key', shortcut);
  if (cost) element.setAttribute?.('data-ew-tt-cost', cost);
  initGlobalTooltips();
  return element;
}

// ---------------------------------------------------------------------------
// 3. DRAGGABLE & COLLAPSIBLE TOOL WINDOW MANAGER (With Auto-Save in localStorage)
// ---------------------------------------------------------------------------
function _readSavedLayouts() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function _writeSavedLayout(panelId, state) {
  try {
    if (typeof localStorage === 'undefined') return;
    const all = _readSavedLayouts();
    all[panelId] = { ...(all[panelId] || {}), ...state };
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(all));
  } catch (e) {}
}

/**
 * Makes any floating UI panel draggable by its header/handle, collapsible, and persists its position in localStorage.
 */
export function makePanelDraggable(panelEl, handleEl, panelId, { collapsible = true, bodyEl = null } = {}) {
  if (!panelEl || !handleEl || !panelId) return;
  initGlobalTooltips();

  handleEl.classList?.add('ew-draggable-handle');

  // Inject subtle drag-grip indicator at the start of handle if not already present
  if (!handleEl.querySelector?.('.ew-drag-grip-icon') && typeof document !== 'undefined' && document.createElement) {
    const grip = document.createElement('span');
    grip.className = 'ew-drag-grip-icon';
    grip.innerHTML = UI_ICONS.drag_grip;
    attachTooltip(grip, {
      title: 'Werkzeugfenster verschieben',
      desc: 'Gedrückt halten und ziehen, um das Fenster frei auf dem Bildschirm anzuordnen. Position wird automatisch gespeichert.',
    });
    if (handleEl.insertBefore && handleEl.firstChild) {
      handleEl.insertBefore(grip, handleEl.firstChild);
    } else {
      handleEl.appendChild?.(grip);
    }
  }

  let collapseBtn = null;
  const applyCollapsedState = (isCollapsed) => {
    panelEl.classList?.toggle?.('ew-panel-collapsed', !!isCollapsed);
    if (bodyEl && bodyEl.style) {
      bodyEl.style.display = isCollapsed ? 'none' : '';
    }
    if (collapseBtn) {
      collapseBtn.innerHTML = isCollapsed ? UI_ICONS.expand : UI_ICONS.collapse;
      attachTooltip(collapseBtn, {
        title: isCollapsed ? 'Fenster aufklappen' : 'Fenster minimieren',
        desc: isCollapsed ? 'Blendet den Fensterinhalt wieder ein.' : 'Minimiert das Werkzeugfenster auf die Kopfleiste für maximale 3D-Sicht.',
      });
    }
  };

  if (collapsible && !handleEl.querySelector?.('.ew-panel-collapse-btn') && typeof document !== 'undefined' && document.createElement) {
    collapseBtn = document.createElement('button');
    collapseBtn.type = 'button';
    collapseBtn.className = 'ew-panel-collapse-btn';
    collapseBtn.innerHTML = UI_ICONS.collapse;
    collapseBtn.addEventListener?.('pointerdown', (e) => e.stopPropagation());
    collapseBtn.addEventListener?.('click', (e) => {
      e.stopPropagation();
      const nextCollapsed = !panelEl.classList?.contains?.('ew-panel-collapsed');
      applyCollapsedState(nextCollapsed);
      _writeSavedLayout(panelId, { collapsed: nextCollapsed });
    });
    handleEl.appendChild?.(collapseBtn);
  }

  // Restore saved coordinates & collapsed state
  const saved = _readSavedLayouts()[panelId];
  if (saved) {
    if (typeof saved.x === 'number' && typeof saved.y === 'number') {
      const maxX = Math.max(40, (typeof window !== 'undefined' ? window.innerWidth : 1920) - 80);
      const maxY = Math.max(40, (typeof window !== 'undefined' ? window.innerHeight : 1080) - 48);
      const cx = Math.max(4, Math.min(maxX, saved.x));
      const cy = Math.max(4, Math.min(maxY, saved.y));
      panelEl.style.position = 'fixed';
      panelEl.style.left = `${cx}px`;
      panelEl.style.top = `${cy}px`;
      panelEl.style.right = 'auto';
      panelEl.style.bottom = 'auto';
      panelEl.style.transform = 'none';
      panelEl.classList.add('ew-panel-floating-custom');
    }
    if (saved.collapsed) {
      applyCollapsedState(true);
    } else if (collapseBtn) {
      applyCollapsedState(false);
    }
  } else if (collapseBtn) {
    applyCollapsedState(false);
  }

  let isDragging = false;
  let startMouseX = 0;
  let startMouseY = 0;
  let startLeft = 0;
  let startTop = 0;

  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('button, input, select, a, .ew-no-drag')) return;

    const rect = panelEl.getBoundingClientRect();
    isDragging = true;
    startMouseX = e.clientX;
    startMouseY = e.clientY;
    startLeft = rect.left;
    startTop = rect.top;

    panelEl.style.position = 'fixed';
    panelEl.style.left = `${startLeft}px`;
    panelEl.style.top = `${startTop}px`;
    panelEl.style.right = 'auto';
    panelEl.style.bottom = 'auto';
    panelEl.style.transform = 'none';
    panelEl.classList.add('ew-panel-dragging', 'ew-panel-floating-custom');

    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    e.preventDefault();
  };

  const onPointerMove = (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startMouseX;
    const dy = e.clientY - startMouseY;

    const rect = panelEl.getBoundingClientRect();
    const maxX = Math.max(20, window.innerWidth - Math.min(rect.width, 120));
    const maxY = Math.max(20, window.innerHeight - 44);

    const nextX = Math.max(4, Math.min(maxX, Math.round(startLeft + dx)));
    const nextY = Math.max(4, Math.min(maxY, Math.round(startTop + dy)));

    panelEl.style.left = `${nextX}px`;
    panelEl.style.top = `${nextY}px`;
  };

  const onPointerUp = () => {
    if (!isDragging) return;
    isDragging = false;
    panelEl.classList.remove('ew-panel-dragging');
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);

    const rect = panelEl.getBoundingClientRect();
    _writeSavedLayout(panelId, {
      x: Math.round(rect.left),
      y: Math.round(rect.top),
    });
  };

  handleEl.addEventListener('pointerdown', onPointerDown);

  _registeredPanels.set(panelId, {
    panelEl,
    resetFn: () => {
      panelEl.style.position = '';
      panelEl.style.left = '';
      panelEl.style.top = '';
      panelEl.style.right = '';
      panelEl.style.bottom = '';
      panelEl.style.transform = '';
      panelEl.classList.remove('ew-panel-floating-custom', 'ew-panel-dragging');
      applyCollapsedState(false);
    },
  });
}

export function resetAllPanelLayouts() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(LAYOUT_STORAGE_KEY);
    }
  } catch (e) {}
  for (const entry of _registeredPanels.values()) {
    if (entry && typeof entry.resetFn === 'function') {
      entry.resetFn();
    }
  }
}
