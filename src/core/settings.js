// Persisted user settings ('emberwild.settings'), separate from save games (ARCHITECTURE §16).
import { G } from './G.js';

import { SETTINGS_KEY as KEY } from './storageKeys.js';

/**
 * Every rebindable action, in the order shown in the key-binding UI.
 * Codes are KeyboardEvent.code values, or 'Mouse0' / 'Mouse1' / 'Mouse2' for mouse buttons.
 */
export const ACTIONS = [
  { id: 'slot1', label: 'Skill slot 1 / move', group: 'Combat', keys: ['Mouse0'] },
  { id: 'slot2', label: 'Skill slot 2', group: 'Combat', keys: ['Mouse2'] },
  { id: 'slot3', label: 'Skill slot 3', group: 'Combat', keys: ['Digit1'] },
  { id: 'slot4', label: 'Skill slot 4', group: 'Combat', keys: ['Digit2'] },
  { id: 'slot5', label: 'Skill slot 5', group: 'Combat', keys: ['Digit3'] },
  { id: 'slot6', label: 'Skill slot 6', group: 'Combat', keys: ['Digit4'] },
  { id: 'slot7', label: 'Skill slot 7', group: 'Combat', keys: ['Digit5'] },
  { id: 'slot8', label: 'Skill slot 8', group: 'Combat', keys: ['Digit6'] },
  { id: 'slot9', label: 'Skill slot 9', group: 'Combat', keys: ['Digit7'] },
  { id: 'slot10', label: 'Skill slot 10', group: 'Combat', keys: ['Digit8'] },
  { id: 'dodge', label: 'Dodge roll', group: 'Combat', keys: ['Space'] },
  { id: 'potion', label: 'Health potion', group: 'Combat', keys: ['KeyQ'] },
  { id: 'manaPotion', label: 'Mana potion', group: 'Combat', keys: ['KeyE'] },
  { id: 'interact', label: 'Interagieren / aufheben', group: 'Combat', keys: ['KeyF'] },
  { id: 'forceStand', label: 'Stand still (hold)', group: 'Combat', keys: ['ShiftLeft'] },
  { id: 'moveUp', label: 'Move up (WASD mode)', group: 'Movement', keys: ['KeyW'] },
  { id: 'moveDown', label: 'Move down (WASD mode)', group: 'Movement', keys: ['KeyS'] },
  { id: 'moveLeft', label: 'Move left (WASD mode)', group: 'Movement', keys: ['KeyA'] },
  { id: 'moveRight', label: 'Move right (WASD mode)', group: 'Movement', keys: ['KeyD'] },
  { id: 'cycleView', label: 'Kameraansicht wechseln', group: 'Camera', keys: ['F5'] },
  { id: 'camRotate', label: 'Kamera drehen (halten)', group: 'Camera', keys: ['Mouse1'] },
  { id: 'camLeft', label: 'Kamera links drehen', group: 'Camera', keys: ['ArrowLeft'] },
  { id: 'camRight', label: 'Kamera rechts drehen', group: 'Camera', keys: ['ArrowRight'] },
  { id: 'portal', label: 'Town portal', group: 'Interface', keys: ['KeyT'] },
  { id: 'inventory', label: 'Inventory', group: 'Interface', keys: ['KeyI'] },
  { id: 'character', label: 'Character', group: 'Interface', keys: ['KeyC'] },
  { id: 'skills', label: 'Skills', group: 'Interface', keys: ['KeyK'] },
  { id: 'talents', label: 'Talents', group: 'Interface', keys: ['KeyN'] },
  { id: 'quests', label: 'Quest log', group: 'Interface', keys: ['KeyJ'] },
  { id: 'map', label: 'Map (Zone)', group: 'Interface', keys: ['Tab'] },
  { id: 'worldMap', label: 'Weltkarte (Ardun)', group: 'Interface', keys: ['KeyM'] },
  { id: 'showItems', label: 'Show items on ground', group: 'Interface', keys: ['AltLeft', 'AltRight'] },
  { id: 'lootFilter', label: 'Toggle loot filter', group: 'Interface', keys: ['KeyY'] },
  { id: 'pause', label: 'Pause / close', group: 'Interface', keys: ['Escape'] },
  { id: 'photo', label: 'Photo mode', group: 'Interface', keys: ['KeyP'] },
  { id: 'buildMode', label: '3D-Baumodus (Burg & Dorf)', group: 'Interface', keys: ['KeyB'] },
  { id: 'companion', label: 'Companion toggle', group: 'Interface', keys: ['F4'] },
  { id: 'dev', label: 'Developer panel', group: 'Interface', keys: ['F2'] },
  { id: 'demo', label: 'Demo mode', group: 'Interface', keys: ['F3'] },
  { id: 'breeding', label: 'Tierforschung', group: 'Interface', keys: ['KeyU'] },
  { id: 'mount', label: 'Bestiarium', group: 'Interface', keys: ['KeyH'] },
  { id: 'toggleMount', label: 'Aufsitzen / Absitzen', group: 'Movement', keys: ['KeyX'] },
];

export function defaultKeybinds() {
  const kb = {};
  for (const a of ACTIONS) kb[a.id] = a.keys.slice();
  return kb;
}

export const DEFAULTS = {
  language: 'de',                  // de | en
  quality: 'medium',               // low | medium | high
  volume: { master: 0.8, music: 0.6, sfx: 0.85, ambience: 0.7, ui: 0.7 },
  muteUnfocused: false,            // Ton pausieren, wenn der Browser-Tab im Hintergrund liegt
  wasd: false,                     // camera-relative WASD movement
  cameraView: 'iso',               // iso | third (engine/camera/viewCamera.js)
  tpMouseLook: true,               // Third-Person: Kamera folgt der Maus (Pointer Lock)
  mouseSensitivity: 1,             // Faktor für die Maussteuerung der Kamera
  camZoomSpeed: 1,                 // Faktor für die Zoom-Geschwindigkeit
  invertCamX: false,               // Horizontale Kameradrehung umkehren
  damageNumbers: true,
  showFps: false,
  showMinimap: true,               // Minimap & Kompass im HUD anzeigen
  showQuestTracker: true,          // Chronik-Aufgabenliste rechts im HUD anzeigen
  showNameplates: true,            // Namensschilder & Lebensbalken über Gegnern
  uiAnimations: true,              // UI-Bewegungen & Licht-Animationen
  hudScale: 1,                     // 0.8..1.25 Skalierungsfaktor für HUD-Elemente
  screenShake: 1,                  // 0..1 multiplier
  brightness: 1,                   // 0.6..1.6 gamma/exposure on top of the area grading (1 = neutral)
  bloomIntensity: 1,               // 0..1.5 Multiplikator auf den Magie-/Bloom-Glanz
  shadows: true,                   // Dynamische Echtzeit-Schatten
  renderScale: 1,                  // 0.5..1 multiplier on the preset's pixel ratio
  autoResolution: true,            // lower the resolution automatically while frames take too long
  lootFilter: false,               // hide common items on the ground
  autosaveInterval: 30,            // 0 (Aus), 30, 60, 180 oder 300 Sekunden
  dungeonResetTimer: 15,           // Dungeon reset timer in minutes (15, 30, 60 or 0 for instant)
  keybinds: defaultKeybinds(),
};

function deepMerge(base, over) {
  const out = Array.isArray(base) ? base.slice() : { ...base };
  if (!over || typeof over !== 'object') return out;
  for (const k of Object.keys(over)) {
    const b = base ? base[k] : undefined;
    const o = over[k];
    if (b && typeof b === 'object' && !Array.isArray(b) && o && typeof o === 'object' && !Array.isArray(o)) out[k] = deepMerge(b, o);
    else if (o !== undefined) out[k] = o;
  }
  return out;
}

export class Settings {
  constructor() {
    this.data = deepMerge(DEFAULTS, null);
  }

  /** Load from localStorage (missing keys fall back to defaults; new actions get default keys). */
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.data = deepMerge(DEFAULTS, JSON.parse(raw));
    } catch (e) {
      console.warn('[settings] could not read settings, using defaults', e);
      this.data = deepMerge(DEFAULTS, null);
    }
    for (const a of ACTIONS) if (!Array.isArray(this.data.keybinds[a.id])) this.data.keybinds[a.id] = a.keys.slice();
    // V gehört dem Siedlungsbau in Hallstein: Kameraansicht aus der ersten E2-Fassung auf F5 umlegen
    if (JSON.stringify(this.data.keybinds.cycleView) === '["KeyV"]') this.data.keybinds.cycleView = ['F5'];
    // Migrate legacy companion 'KeyB' to 'F4' so [B] is dedicated to 3D Build Mode
    if (Array.isArray(this.data.keybinds.companion) && this.data.keybinds.companion.includes('KeyB')) {
      this.data.keybinds.companion = ['F4'];
      this.data.keybinds.buildMode = ['KeyB'];
    }
    // H öffnet das Bestiarium, U die Forschung. Früher lag sie auf KeyZ: das ist auf deutschen Tastaturen das Y.
    if (['["KeyZ"]', '["KeyU"]'].includes(JSON.stringify(this.data.keybinds.breeding))) {
      this.data.keybinds.breeding = ['KeyU'];
      if (this.data.keybinds.mount.includes('KeyU')) this.data.keybinds.mount = this.data.keybinds.mount.filter((k) => k !== 'KeyU');
      if (!this.data.keybinds.mount.length) this.data.keybinds.mount = ['KeyH'];
    }
    if (!['low', 'medium', 'high'].includes(this.data.quality)) this.data.quality = 'medium';
    return this;
  }

  persist() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* storage full / blocked */ }
  }

  /** Read a value by dotted path, e.g. get('volume.music'). */
  get(path) {
    let o = this.data;
    for (const p of path.split('.')) { if (o == null) return undefined; o = o[p]; }
    return o;
  }

  /** Set a value by dotted path, persist and emit 'settings:changed' {key, value}. */
  set(path, value) {
    const parts = path.split('.');
    let o = this.data;
    for (let i = 0; i < parts.length - 1; i++) {
      if (typeof o[parts[i]] !== 'object' || o[parts[i]] === null) o[parts[i]] = {};
      o = o[parts[i]];
    }
    o[parts[parts.length - 1]] = value;
    this.persist();
    G.events?.emit('settings:changed', { key: path, value });
  }

  /**
   * Bind `code` as the only key for `action` (no duplicate codes). An action that used `code` and would be left
   * without any key gets `action`'s previous key(s) instead (a swap), so rebinding never silently strands an
   * action. Returns the actions whose keys changed as [{id, codes}].
   */
  bind(action, code) {
    const kb = this.data.keybinds;
    const prev = (kb[action] || []).filter((c) => c !== code);
    const moved = [];
    for (const id of Object.keys(kb)) {
      if (id === action || !kb[id].includes(code)) continue;
      const rest = kb[id].filter((c) => c !== code);
      if (!rest.length) {
        for (const c of prev) if (!Object.keys(kb).some((o) => o !== action && o !== id && kb[o].includes(c))) rest.push(c);
        prev.length = 0; // previous keys go to one action only
      }
      kb[id] = rest;
      moved.push({ id, codes: rest.slice() });
    }
    kb[action] = [code];
    this.persist();
    G.events?.emit('settings:changed', { key: 'keybinds', value: kb });
    return moved;
  }

  resetKeybinds() {
    this.data.keybinds = defaultKeybinds();
    this.persist();
    G.events?.emit('settings:changed', { key: 'keybinds', value: this.data.keybinds });
  }
}

/** Human-readable label for a key code. */
export function keyLabel(code) {
  if (!code) return '—';
  if (code === 'Mouse0') return 'LMB';
  if (code === 'Mouse1') return 'MMB';
  if (code === 'Mouse2') return 'RMB';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  const map = { Space: 'Space', Escape: 'Esc', ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl',
    ControlRight: 'R-Ctrl', AltLeft: 'L-Alt', AltRight: 'R-Alt', Tab: 'Tab', Enter: 'Enter', Backquote: '`',
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backspace: 'Bksp', CapsLock: 'Caps' };
  return map[code] || code;
}
