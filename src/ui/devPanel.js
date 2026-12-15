// Developer panel (F2, Brief #30 / #89) — Overhauled Ornate Tabbed Command Center & Item Forge ("Item-Schmiede").
// Exposes G.dev.{addSection, addButton, addSlider, addToggle, addSelect, addInfo} for all game systems.
import { G } from '../core/G.js';
import { el, injectCSS, toggle as makeToggle, segmented, clear } from './dom.js';
import {
  frameURL, leatherURL, plaqueURL, flourishURL, slotFrameURL, coinURL, materialURL,
} from './inventory/art.js';
import { iconURL } from './icons.js';
import { showItemTooltip, hideItemTooltip } from './inventory/tooltipView.js';
import { BASES, BASE_BY_ID, TYPES } from '../data/items/bases.js';
import { LEGENDARIES, LEGENDARY_BY_ID } from '../data/items/legendaries.js';
import { UNIQUES, UNIQUE_BY_ID } from '../data/items/uniques.js';
import { RARITY } from '../items/itemGen.js';
import { CLASSES } from '../data/classes.js';

const TAB_DEFS = [
  {
    id: 'items',
    label: 'Item-Schmiede & Beute',
    icon: 'greed',
    desc: 'Beliebige Items aller Klassen, Slots & Raritäten (Common bis Unique) ins Inventar legen, ausrüsten oder im 3D-Katalog durchsuchen.',
  },
  {
    id: 'hero',
    label: 'Held & Klassen',
    icon: 'wrathOfIron',
    desc: 'Spieler-Status, God-Mode, Level, Klassenwechsel, Kampfwerte, Fertigkeiten, Talente & 3D-Ausrüstungsvorschau.',
  },
  {
    id: 'world',
    label: 'Welt, Teleport & Quests',
    icon: 'swiftness',
    desc: 'Schnell-Teleport in alle Gebiete & Dungeon-Ebenen, Tageszeit, Wetter, Quests, Schwierigkeitsgrad, Rifts & NPCs.',
  },
  {
    id: 'monsters',
    label: 'Gegner & Bosse',
    icon: 'bonewake',
    desc: 'Monster & Bosse spawnen, KI einfrieren, Friedlicher Modus, Begleiter & autonomer Demo-Bot.',
  },
  {
    id: 'engine',
    label: 'Engine, FX & Audio',
    icon: 'stormcall',
    desc: 'Echtzeit-Performance & Telemetrie, Grafikqualität, Partikel-/VFX-Tester, Sound-Synthesizer & HUD.',
  },
];

// Map every section registered via G.dev.addSection(name) across the codebase to its logical tab & metadata
const SECTION_META = {
  // Hero & Classes
  Player:      { tab: 'hero',     icon: 'vitality',        title: 'Spieler & Attribute',       sub: 'God-Mode, Level-Stufe & WASD-Steuerung' },
  Combat:      { tab: 'hero',     icon: 'might',           title: 'Kampf & Status-Effekte',    sub: 'Schadens-Tests, Ailments, Schrein-Buffs & Trainings-Dummy' },
  Skills:      { tab: 'hero',     icon: 'wrathOfIron',     title: 'Fertigkeiten & Ressourcen', sub: 'Skill-Bar, Wut/Mana/Essenz, Cooldowns & Skill-Mods' },
  Talents:     { tab: 'hero',     icon: 'precision',       title: 'Talentbaum',                sub: 'Talentpunkte vergeben, Baum füllen oder zurücksetzen' },
  Hexweaver:   { tab: 'hero',     icon: 'stormcall',       title: 'Fadenweber (Magierin)',      sub: 'Klassenspezifische Zauber-Tests & Elementar-Mods' },
  Gravecaller: { tab: 'hero',     icon: 'armyOfTheDead',   title: 'Echorufer (Nekromant)',   sub: 'Skelette, Golem, Leichen & Fluch-Werkzeuge' },
  Equipment:   { tab: 'hero',     icon: 'ironSkin',        title: '3D-Ausrüstungs-Vorschau',   sub: 'Visuelle Slot-Tester direkt am 3D-Charaktermodell' },

  // Items & Economy
  Inventory:   { tab: 'items',    icon: 'greed',           title: 'Inventar & Schnell-Beute',  sub: 'Taschen-Aktionen, Komplett-Sets & Währungs-Hilfen' },
  Loot:        { tab: 'items',    icon: 'cinderBolt',      title: 'Beute-Drops & Truhen',      sub: 'Boden-Drops, Beute-Regen, Beutefilter & Pickup-Hilfen' },
  Economy:     { tab: 'items',    icon: 'anvilDrop',       title: 'Händler & Schmied (Stadt)', sub: 'Shop, Glücksspiel (Gamble), Schmieden & Aufwerten direkt öffnen' },

  // World, Teleport & Quests
  Teleport:    { tab: 'world',    icon: 'veilStep',        title: 'Gebiets- & Wegpunkt-Sprung', sub: 'Direkter Sprung in alle registrierten Gebiete und Wegpunkte' },
  World:       { tab: 'world',    icon: 'heavensBreak',    title: 'Welt, Wetter & Objekte',     sub: 'Wetter-Presets, Wegpunkte, Schreine, Truhen & Stadtportal' },
  Quests:      { tab: 'world',    icon: 'bloodTithe',      title: 'Quest-Steuerung',            sub: 'Akt-Fortschritt, Quest-Schritte überspringen & Finale testen' },
  Difficulty:  { tab: 'world',    icon: 'sunder',          title: 'Schwierigkeitsgrad & NG+',   sub: 'Stufen freischalten und Schwierigkeitsgrad wechseln' },
  Rift:        { tab: 'world',    icon: 'soulDrain',       title: 'Weave Rifts (Endgame)',      sub: 'Endgame-Rifts öffnen, Ebenen wechseln & Wächter beschwören' },
  NPCs:        { tab: 'world',    icon: 'warCry',          title: 'Dorfbewohner & NPCs',        sub: 'Stadt-NPCs in Hallstein inspizieren und verwalten' },

  // Monsters & Bosses
  Monsters:    { tab: 'monsters', icon: 'boneSpear',       title: 'Monster-Spawner & KI',       sub: 'Gegner-Typen, Elite-Packs (Champion/Rare), Horden & KI-Kontrolle' },
  Bosses:      { tab: 'monsters', icon: 'reap',            title: 'Akt-Bosse & Rift-Wächter',   sub: 'Bosskämpfe in der Arena oder direkt vor dem Helden starten' },
  Modes:       { tab: 'monsters', icon: 'unholyPact',      title: 'Begleiter & Demo-Bot',       sub: 'KI-Begleiter (B) & autonomer Demo-Modus (F3)' },

  // Engine, FX & Audio
  Performance: { tab: 'engine',   icon: 'alacrity',        title: 'Performance & Telemetrie',   sub: 'Echtzeit-FPS, Frame-Time, Draw-Calls, Lichter & Partikel' },
  Quality:     { tab: 'engine',   icon: 'shardstorm',      title: 'Grafik-Qualitätsstufe',      sub: 'Schnellwahl zwischen Low, Medium und High Preset' },
  'FX test':   { tab: 'engine',   icon: 'emberComet',      title: 'Partikel & VFX-Labor',       sub: 'Bursts, Telegraphen, Ringe, Beams, Decals, Shake & Slow-Mo' },
  Audio:       { tab: 'engine',   icon: 'corpseExplosion', title: 'Audio & Synthesizer',        sub: 'Prozedurale Soundeffekte, Boss-Musik & Wetter-Ambience testen' },
  HUD:         { tab: 'engine',   icon: 'bulwarkRush',     title: 'Benutzeroberfläche (HUD)',   sub: 'Skill-Bar, Killstreak, Boss-Bar, Karte aufdecken & Banner' },
};

const RARITY_LIST = [
  { id: 'common',    label: 'Gewöhnlich',  sub: 'Common',    color: '#d6d2c8', glow: 'rgba(214,210,200,0.22)' },
  { id: 'magic',     label: 'Magisch',     sub: 'Magic',     color: '#6f8dff', glow: 'rgba(111,141,255,0.34)' },
  { id: 'rare',      label: 'Selten',      sub: 'Rare',      color: '#ffd54a', glow: 'rgba(255,213,74,0.36)' },
  { id: 'legendary', label: 'Legendär',    sub: 'Legendary', color: '#ff8a2a', glow: 'rgba(255,138,42,0.44)' },
  { id: 'unique',    label: 'Einzigartig', sub: 'Unique',    color: '#e8c266', glow: 'rgba(232,194,102,0.50)' },
];

const CLASS_LIST = [
  { id: 'current',     label: 'Aktuelle Klasse', color: '#f2d9a6' },
  { id: 'any',         label: 'Alle / Neutral',  color: '#b8ae99' },
  { id: 'ironclad',    label: 'Glutwächter',        color: '#e0724a' },
  { id: 'hexweaver',   label: 'Fadenweber',       color: '#6eb0ff' },
  { id: 'gravecaller', label: 'Echorufer',     color: '#8ce6b0' },
];

const SLOT_FILTER_OPTIONS = [
  { id: 'all',       label: 'Alle Slots / Zufall' },
  { id: 'weapon1h',  label: '⚔ Alle 1H-Waffen' },
  { id: 'weapon2h',  label: '⚔ Alle 2H-Waffen' },
  { id: 'sword1h',   label: 'Einhandschwert (Sword 1H)' },
  { id: 'axe1h',     label: 'Einhandaxt (Axe 1H)' },
  { id: 'mace1h',    label: 'Streitkolben (Mace 1H)' },
  { id: 'dagger',    label: 'Dolch (Dagger)' },
  { id: 'wand',      label: 'Zauberstab (Wand)' },
  { id: 'sword2h',   label: 'Zweihandschwert (Greatsword)' },
  { id: 'axe2h',     label: 'Zweihandaxt (Greataxe)' },
  { id: 'maul2h',    label: 'Kriegshammer (Maul 2H)' },
  { id: 'scythe',    label: 'Kriegssense (Scythe 2H)' },
  { id: 'staff',     label: 'Magierstab (Staff 2H)' },
  { id: 'shield',    label: '🛡 Schild (Off-Hand)' },
  { id: 'helm',      label: '🪖 Helm (Kopf)' },
  { id: 'chest',     label: '🥋 Brustpanzer (Chest)' },
  { id: 'shoulders', label: '🦾 Schulterplatten (Shoulders)' },
  { id: 'gloves',    label: '🧤 Handschuhe (Gloves)' },
  { id: 'boots',     label: '🥾 Stiefel (Boots)' },
  { id: 'belt',      label: '🧷 Gürtel (Belt)' },
  { id: 'ring',      label: '💍 Ring' },
  { id: 'amulet',    label: '📿 Amulett' },
];

const QUICK_AREAS = [
  { id: 'town',       name: 'Hallstein (Stadt)',      sub: 'Sichere Zuflucht, Händler, Schmied & Truhe', icon: 'vitality',     color: '#e8c266' },
  { id: 'greyfields', name: 'The Wendelauen',         sub: 'Akt I · Außenwelt & Ruinen',                 icon: 'swiftness',    color: '#95d0a8' },
  { id: 'belltower',  name: 'The Chiming Tower',          sub: 'Akt I · Boss-Arena (Corvin Thale)',           icon: 'sunder',       color: '#d8b07a' },
  { id: 'catacombs',  name: 'The Sunken Archive',   sub: 'Akt II · Dungeon (3 Ebenen)',                icon: 'bonewake',     color: '#86c4d8', levels: [1, 2, 3] },
  { id: 'hollow',     name: 'The Ember Shafts',      sub: 'Akt III · Vulkan-Schlucht (2 Ebenen)',       icon: 'cinderBolt',   color: '#ff8a48', levels: [1, 2] },
  { id: 'ashthrone',  name: 'The Silent Station',          sub: 'Finale · Boss-Arena (Ystra)',              icon: 'heavensBreak', color: '#ff5a46' },
  { id: 'uldrun',     name: 'Kristallhalle von Uldrun',    sub: 'Akt III · Schwelle unter dem Stein',       icon: 'heavensBreak', color: '#8fd8ff' },
  { id: 'rift',       name: 'The Rift (Endgame)',      sub: 'Prozeduraler Endgame-Dungeon',               icon: 'soulDrain',    color: '#c48aff' },
];

function buildDevCSS() {
  const frame = frameURL();
  const leather = leatherURL();
  const plaque = plaqueURL();
  const flourish = flourishURL();
  const slotBg = slotFrameURL();

  return `
/* Ensure item tooltips always float above the DevPanel */
#item-tip { z-index: 140 !important; }

#dev {
  position: fixed;
  left: 50%;
  top: 50%;
  right: auto;
  transform: translate(-50%, -50%);
  width: min(1140px, 95vw);
  height: min(810px, 90vh);
  max-height: 92vh;
  z-index: 65;
  display: flex;
  flex-direction: column;
  color: var(--parch);
  font-family: var(--font-body);
  font-size: 13px;
  background-image: url("${leather}"), radial-gradient(ellipse at 50% 0%, rgba(72, 46, 26, 0.45), rgba(8, 6, 5, 0.98));
  background-size: 256px 256px, 100% 100%;
  border: 24px solid transparent;
  border-image: url("${frame}") 36 fill / 24px stretch;
  box-shadow: 0 26px 75px rgba(0, 0, 0, 0.92), 0 0 0 1px rgba(255, 195, 110, 0.16), 0 0 42px rgba(0, 0, 0, 0.85);
  transition: width 0.2s ease, height 0.2s ease, left 0.2s ease, top 0.2s ease, transform 0.2s ease;
  overflow: hidden;
  user-select: none;
  padding: 0;
}

/* Docked compact mode on the right side so the hero stays visible in the center */
#dev.dev-docked {
  left: auto;
  right: 10px;
  top: 10px;
  transform: none;
  width: min(580px, 50vw);
  height: calc(100vh - 20px);
  max-height: calc(100vh - 20px);
}

#dev.hidden { display: none !important; }

/* ---- Top Ornate Title Header ---- */
.dev-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 14px 10px;
  background: linear-gradient(180deg, rgba(28, 20, 14, 0.95), rgba(14, 10, 8, 0.92));
  border-bottom: 1px solid #4a3b2c;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.55);
  flex-shrink: 0;
}

.dev-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.dev-plaque {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 5px 18px;
  background-image: url("${plaque}");
  background-size: 100% 100%;
  border-radius: 3px;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.7);
}

.dev-plaque .fl {
  width: 36px;
  height: 14px;
  background-image: url("${flourish}");
  background-size: 100% 100%;
  opacity: 0.85;
}
.dev-plaque .fl.r { transform: scaleX(-1); }

.dev-title-text {
  font-family: var(--font-display);
  font-size: 15.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #f6e3ba;
  text-shadow: 0 2px 6px #000, 0 0 14px rgba(255, 150, 60, 0.35);
  white-space: nowrap;
}

.dev-badge {
  font-family: var(--font-mono);
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 3px;
  background: rgba(255, 138, 42, 0.14);
  border: 1px solid rgba(255, 138, 42, 0.45);
  color: var(--ember-hot);
  letter-spacing: 0.06em;
}

.dev-header-tools {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: nowrap;
}

.dev-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.dev-search {
  width: 195px;
  padding: 5px 24px 5px 10px;
  background: rgba(8, 6, 5, 0.88);
  border: 1px solid #564534;
  border-radius: 3px;
  color: var(--parch);
  font-family: var(--font-body);
  font-size: 12.5px;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s, width 0.2s;
}
.dev-search:focus {
  border-color: var(--ember-hot);
  box-shadow: 0 0 10px rgba(255, 138, 42, 0.28);
  width: 235px;
}
.dev-search-clear {
  position: absolute;
  right: 6px;
  background: none;
  border: none;
  color: var(--parch-dim);
  cursor: pointer;
  font-size: 13px;
  padding: 0 2px;
  display: none;
}
.dev-search-wrap.has-val .dev-search-clear { display: block; }

.dev-hdr-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  font-family: var(--font-display);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--parch);
  background: linear-gradient(180deg, #2d241c, #17120e);
  border: 1px solid #564534;
  border-radius: 3px;
  cursor: pointer;
  transition: all 0.12s;
  white-space: nowrap;
}
.dev-hdr-btn:hover {
  border-color: var(--ember-hot);
  color: var(--parch-bright);
  background: linear-gradient(180deg, #3c2f23, #211913);
}
.dev-hdr-btn.close-btn {
  padding: 5px 9px;
  color: #f0a898;
  border-color: rgba(210, 80, 60, 0.45);
}
.dev-hdr-btn.close-btn:hover {
  background: linear-gradient(180deg, #5a221a, #2e110d);
  border-color: #ff6a52;
  color: #fff;
}

/* ---- Navigation Tabs Bar ---- */
.dev-tabs {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
  padding: 8px 12px;
  background: linear-gradient(180deg, rgba(16, 12, 9, 0.95), rgba(10, 8, 6, 0.92));
  border-bottom: 1px solid #4a3b2c;
  flex-shrink: 0;
}

.dev-tab-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 7px 10px;
  background: linear-gradient(180deg, rgba(38, 30, 23, 0.78), rgba(19, 15, 11, 0.88));
  border: 1px solid rgba(196, 154, 82, 0.25);
  border-radius: 4px;
  color: var(--parch-dim);
  cursor: pointer;
  transition: all 0.15s ease;
  position: relative;
  overflow: hidden;
}
.dev-tab-btn:hover {
  color: var(--parch);
  border-color: rgba(216, 168, 74, 0.55);
  background: linear-gradient(180deg, rgba(52, 40, 29, 0.9), rgba(26, 20, 15, 0.95));
}
.dev-tab-btn.active {
  color: #fff3d6;
  border-color: var(--ember-hot);
  background: radial-gradient(ellipse at 50% 0%, rgba(224, 112, 48, 0.32), transparent 75%),
              linear-gradient(180deg, #3c2a1a, #1d140d);
  box-shadow: 0 0 18px rgba(224, 112, 48, 0.25), inset 0 1px 0 rgba(255, 230, 175, 0.25);
}
.dev-tab-btn.active::after {
  content: "";
  position: absolute;
  left: 12%;
  right: 12%;
  bottom: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--ember), var(--ember-hot), var(--ember), transparent);
  box-shadow: 0 0 8px var(--ember);
}
.dev-tab-icon {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  flex-shrink: 0;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.7);
  border: 1px solid rgba(255, 215, 145, 0.3);
}
.dev-tab-label {
  font-family: var(--font-display);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ---- Tab Content Area ---- */
.dev-body {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 12px 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dev-tab-pane {
  display: none;
  flex-direction: column;
  gap: 12px;
}
.dev-tab-pane.active {
  display: flex;
}

.dev-tab-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 7px 12px;
  background: linear-gradient(90deg, rgba(216, 168, 74, 0.12), rgba(224, 112, 48, 0.05), transparent);
  border-left: 3px solid var(--ember);
  border-radius: 0 4px 4px 0;
  color: var(--parch-dim);
  font-size: 12.5px;
}

/* ---- Two-Column Section Card Grid ---- */
.dev-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(390px, 1fr));
  gap: 12px;
  align-items: start;
}
#dev.dev-docked .dev-grid {
  grid-template-columns: 1fr;
}

/* ---- Ornate Section Card ---- */
.dev-sec {
  background: linear-gradient(180deg, rgba(24, 19, 15, 0.92), rgba(13, 10, 8, 0.94));
  border: 1px solid rgba(196, 154, 82, 0.32);
  border-radius: 5px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 225, 175, 0.06);
  overflow: hidden;
}
.dev-sec.closed .dev-sec-b { display: none; }
.dev-sec.search-hidden { display: none !important; }

.dev-sec-h {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  background: linear-gradient(90deg, rgba(58, 42, 26, 0.65), rgba(26, 19, 14, 0.75));
  border-bottom: 1px solid rgba(196, 154, 82, 0.24);
  cursor: pointer;
}
.dev-sec-h:hover {
  background: linear-gradient(90deg, rgba(74, 54, 34, 0.78), rgba(34, 25, 18, 0.85));
}
.dev-sec-h-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.dev-sec-icon {
  width: 26px;
  height: 26px;
  border-radius: 4px;
  border: 1px solid rgba(216, 168, 74, 0.45);
  box-shadow: 0 2px 6px #000;
  flex-shrink: 0;
}
.dev-sec-titles {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.dev-sec-title {
  font-family: var(--font-display);
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ember-hot);
  text-shadow: 0 1px 3px #000;
}
.dev-sec-sub {
  font-size: 11px;
  color: var(--parch-dim);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dev-sec-chev {
  font-size: 11px;
  color: var(--ember-hot);
  transition: transform 0.15s;
}
.dev-sec.closed .dev-sec-chev {
  transform: rotate(-90deg);
}

.dev-sec-b {
  padding: 10px 12px 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

/* ---- Standard Controls inside Sections ---- */
#dev .lrow {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  justify-content: space-between;
  min-height: 24px;
}
#dev .lrow input[type=range] {
  flex: 1;
  accent-color: var(--ember);
  cursor: pointer;
}
#dev .lrow .v {
  min-width: 38px;
  text-align: right;
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--ember-hot);
}
#dev select, .dev-select {
  background: #14100d;
  color: var(--parch);
  border: 1px solid #564534;
  padding: 4px 8px;
  border-radius: 3px;
  font-family: var(--font-body);
  font-size: 12.5px;
  outline: none;
  cursor: pointer;
}
#dev select:focus, .dev-select:focus {
  border-color: var(--ember-hot);
}

#dev .info {
  width: 100%;
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: #e0d4bc;
  white-space: pre-wrap;
  line-height: 1.45;
  padding: 7px 9px;
  background: rgba(0, 0, 0, 0.38);
  border: 1px solid rgba(255, 210, 140, 0.1);
  border-radius: 3px;
}

#dev canvas.graph {
  width: 100%;
  height: 64px;
  background: #0a0807;
  border: 1px solid #3c2f23;
  border-radius: 3px;
}

/* ---- Quick Hero & Monster Strips ---- */
.dev-quick-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  padding: 9px 12px;
  background: linear-gradient(180deg, rgba(36, 26, 18, 0.92), rgba(18, 13, 9, 0.95));
  border: 1px solid rgba(216, 168, 74, 0.38);
  border-radius: 5px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5);
}

.dev-qbtn {
  flex: 1 1 auto;
  padding: 6px 10px;
  font-size: 12px;
  font-family: var(--font-body);
  font-weight: 600;
  background: linear-gradient(180deg, #2d231b, #17120e);
  color: var(--parch);
  border: 1px solid rgba(196, 154, 82, 0.34);
  border-radius: 3px;
  cursor: pointer;
  transition: all 0.12s;
  text-align: center;
}
.dev-qbtn:hover {
  border-color: var(--ember-hot);
  color: #fff5dc;
  background: linear-gradient(180deg, #3e3023, #221a13);
  box-shadow: 0 2px 8px rgba(216, 168, 74, 0.2);
}
.dev-qbtn.ember {
  background: linear-gradient(180deg, #5c2a14, #2e1409);
  border-color: #d86b32;
  color: #ffe7c8;
}
.dev-qbtn.ember:hover {
  background: linear-gradient(180deg, #78371a, #3f1c0d);
  border-color: #ff9c54;
  color: #fff;
}

/* ---- World Quick Teleport Cards ---- */
.dev-area-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(225px, 1fr));
  gap: 8px;
}
.dev-area-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  background: linear-gradient(180deg, rgba(30, 23, 18, 0.9), rgba(15, 12, 9, 0.95));
  border: 1px solid rgba(196, 154, 82, 0.3);
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.14s;
}
.dev-area-card:hover {
  border-color: var(--ember-hot);
  background: linear-gradient(180deg, rgba(48, 36, 26, 0.95), rgba(24, 18, 13, 0.98));
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6);
}
.dev-area-card img {
  width: 32px;
  height: 32px;
  border-radius: 4px;
  border: 1px solid rgba(255, 220, 160, 0.35);
  flex-shrink: 0;
}
.dev-area-info {
  flex: 1;
  min-width: 0;
}
.dev-area-name {
  font-family: var(--font-display);
  font-size: 12.5px;
  color: var(--parch);
  font-weight: 600;
}
.dev-area-sub {
  font-size: 11px;
  color: var(--parch-dim);
}
.dev-area-floors {
  display: flex;
  gap: 4px;
  margin-top: 4px;
}
.dev-floor-pill {
  padding: 2px 7px;
  font-family: var(--font-mono);
  font-size: 10.5px;
  background: rgba(255, 138, 42, 0.16);
  border: 1px solid rgba(255, 138, 42, 0.45);
  border-radius: 3px;
  color: var(--ember-hot);
  cursor: pointer;
}
.dev-floor-pill:hover {
  background: var(--ember);
  color: #fff;
}

/* ============================================================================
   ITEM-SCHMIEDE (ITEM FORGE & 3D CATALOG)
   ============================================================================ */
.forge-wrap {
  display: flex;
  flex-direction: column;
  gap: 11px;
  background: linear-gradient(180deg, rgba(28, 21, 15, 0.96), rgba(12, 9, 7, 0.98));
  border: 1px solid rgba(216, 168, 74, 0.48);
  border-radius: 6px;
  padding: 12px 14px 14px;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 225, 170, 0.1);
}

.forge-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(196, 154, 82, 0.25);
}

.forge-title-group {
  display: flex;
  align-items: center;
  gap: 10px;
}
.forge-title-group img {
  width: 34px;
  height: 34px;
  border-radius: 5px;
  border: 1px solid var(--ember-hot);
  box-shadow: 0 2px 8px #000;
}
.forge-title {
  font-family: var(--font-display);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ember-hot);
  text-shadow: 0 2px 4px #000;
}
.forge-subtitle {
  font-size: 12px;
  color: var(--parch-dim);
}

/* Currency & Materials Quick-Bar */
.forge-wallet-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.forge-curr-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  background: linear-gradient(180deg, #2b2118, #15100c);
  border: 1px solid rgba(216, 168, 74, 0.38);
  border-radius: 3px;
  color: #f3dfb6;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.12s;
}
.forge-curr-btn:hover {
  border-color: var(--ember-hot);
  background: linear-gradient(180deg, #3d2e20, #211811);
  transform: translateY(-1px);
}
.forge-curr-btn i {
  width: 15px;
  height: 15px;
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
  display: inline-block;
}

/* Custom Item Builder Controls */
.forge-builder {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 10px;
  padding: 10px 12px;
  background: rgba(8, 6, 5, 0.55);
  border: 1px solid rgba(196, 154, 82, 0.22);
  border-radius: 5px;
}

.forge-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.forge-field-label {
  font-family: var(--font-display);
  font-size: 11px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--parch-dim);
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.forge-field-label b {
  color: var(--ember-hot);
  font-family: var(--font-mono);
}

/* Rarity Selector Pills */
.forge-rarities {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 5px;
}
.forge-rar-btn {
  padding: 6px 4px;
  background: linear-gradient(180deg, rgba(30, 24, 19, 0.9), rgba(14, 11, 9, 0.95));
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 4px;
  color: var(--rc, #c8c2b4);
  font-family: var(--font-display);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-align: center;
  cursor: pointer;
  transition: all 0.14s;
}
.forge-rar-btn:hover {
  border-color: var(--rc);
  background: rgba(255, 255, 255, 0.06);
}
.forge-rar-btn.active {
  border-color: var(--rc);
  background: radial-gradient(ellipse at 50% 0%, var(--rg, rgba(255,255,255,0.2)), rgba(18, 14, 10, 0.95));
  box-shadow: 0 0 12px var(--rg), inset 0 0 6px var(--rg);
  color: #fff;
  text-shadow: 0 1px 3px #000;
}

/* Class Selector Pills */
.forge-classes {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.forge-cls-btn {
  flex: 1 1 auto;
  padding: 5px 8px;
  background: linear-gradient(180deg, rgba(28, 22, 17, 0.9), rgba(14, 11, 9, 0.95));
  border: 1px solid rgba(196, 154, 82, 0.25);
  border-radius: 4px;
  color: var(--cc, var(--parch));
  font-size: 11.5px;
  font-weight: 600;
  text-align: center;
  cursor: pointer;
  transition: all 0.12s;
}
.forge-cls-btn:hover {
  border-color: var(--cc, var(--ember-hot));
}
.forge-cls-btn.active {
  border-color: var(--cc, var(--ember-hot));
  background: linear-gradient(180deg, rgba(64, 46, 28, 0.85), rgba(26, 18, 12, 0.95));
  box-shadow: 0 0 10px rgba(216, 168, 74, 0.25);
  color: #fff;
}

/* Action Bar inside Forge */
.forge-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  padding-top: 4px;
}
.forge-act-btn {
  flex: 1 1 140px;
  padding: 7px 10px;
  font-family: var(--font-display);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.14s;
  text-align: center;
  border: 1px solid rgba(216, 168, 74, 0.42);
  background: linear-gradient(180deg, #33261b, #1a130e);
  color: var(--parch);
}
.forge-act-btn:hover {
  border-color: var(--ember-hot);
  color: #fff;
  background: linear-gradient(180deg, #473525, #251b13);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6);
}
.forge-act-btn.primary {
  flex: 1.4 1 180px;
  background: linear-gradient(180deg, #6e3115, #381709);
  border-color: #f0823d;
  color: #fff1d6;
  box-shadow: 0 0 16px rgba(224, 112, 48, 0.28);
}
.forge-act-btn.primary:hover {
  background: linear-gradient(180deg, #8a3e1b, #4a1f0c);
  border-color: #ffaa66;
  color: #fff;
  box-shadow: 0 0 22px rgba(255, 138, 42, 0.5);
}

/* Catalog Filter Bar */
.forge-cat-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(196, 154, 82, 0.24);
}
.forge-cat-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.forge-cat-tab {
  padding: 5px 11px;
  font-family: var(--font-display);
  font-size: 11.5px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  background: rgba(20, 15, 11, 0.85);
  border: 1px solid rgba(196, 154, 82, 0.28);
  border-radius: 3px;
  color: var(--parch-dim);
  cursor: pointer;
}
.forge-cat-tab:hover {
  color: var(--parch);
  border-color: var(--ember-hot);
}
.forge-cat-tab.active {
  background: linear-gradient(180deg, #422e1d, #21170e);
  border-color: var(--ember-hot);
  color: var(--ember-hot);
}

.forge-cat-search {
  flex: 1 1 200px;
  max-width: 280px;
  padding: 5px 10px;
  background: #110d0a;
  border: 1px solid #564534;
  border-radius: 3px;
  color: var(--parch);
  font-size: 12.5px;
  outline: none;
}
.forge-cat-search:focus {
  border-color: var(--ember-hot);
}

/* Visual 3D Item Catalog Grid */
.forge-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(235px, 1fr));
  gap: 8px;
  max-height: 340px;
  overflow-y: auto;
  padding: 4px 2px;
}

.forge-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 7px;
  padding: 8px 10px;
  background: linear-gradient(180deg, rgba(26, 20, 16, 0.94), rgba(12, 9, 7, 0.97));
  border: 1px solid rgba(196, 154, 82, 0.3);
  border-radius: 4px;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.55);
  transition: transform 0.12s, border-color 0.12s, box-shadow 0.12s;
  position: relative;
}
.forge-card:hover {
  transform: translateY(-1px);
  border-color: var(--rc, var(--ember-hot));
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.75), 0 0 12px var(--rg, rgba(216, 168, 74, 0.2));
}

.forge-card-top {
  display: flex;
  gap: 9px;
  align-items: flex-start;
}

.forge-icon-box {
  width: 50px;
  height: 50px;
  flex-shrink: 0;
  background-image: url("${slotBg}");
  background-size: 100% 100%;
  border: 1px solid var(--rc, rgba(196, 154, 82, 0.45));
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  box-shadow: inset 0 0 12px var(--rg, transparent);
}
.forge-icon-box img {
  width: 44px;
  height: 44px;
  object-fit: contain;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.85));
}

.forge-card-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.forge-card-name {
  font-family: var(--font-display);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--rc, var(--parch));
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.forge-card-sub {
  font-size: 11px;
  color: var(--parch-dim);
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}
.forge-cls-tag {
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.15);
  font-weight: 600;
}
.forge-card-desc {
  font-size: 11px;
  color: #d6c39b;
  line-height: 1.3;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.forge-card-btns {
  display: flex;
  gap: 5px;
}
.forge-card-btns button {
  flex: 1;
  padding: 4px 6px;
  font-size: 11px;
  font-weight: 600;
  border-radius: 3px;
  cursor: pointer;
  border: 1px solid rgba(196, 154, 82, 0.35);
  background: linear-gradient(180deg, #2d2219, #17110d);
  color: var(--parch);
  transition: all 0.12s;
}
.forge-card-btns button:hover {
  border-color: var(--ember-hot);
  color: #fff;
  background: linear-gradient(180deg, #453324, #241a12);
}
.forge-card-btns button.give {
  background: linear-gradient(180deg, #4f2512, #291208);
  border-color: rgba(240, 130, 61, 0.6);
  color: #ffe8cc;
}
.forge-card-btns button.give:hover {
  background: linear-gradient(180deg, #6e3318, #3b1a0b);
  border-color: #ff9f59;
  color: #fff;
}
`;
}

export class DevPanel {
  constructor() {
    this.sections = new Map();
    this.tabGrids = new Map();
    this.tabPanes = new Map();
    this.tabButtons = new Map();
    this.infos = [];
    this._t = 0;
    this.activeTab = 'items';
    this.docked = false;
    this.searchQuery = '';

    // State for the Item-Schmiede (Item Forge)
    this.forgeState = {
      rarity: 'legendary',
      cls: 'current',
      slotOrType: 'all',
      ilvl: 20,
      noReqLevel: true,
      catTab: 'all', // 'all' | 'unique' | 'legendary' | 'base'
      search: '',
    };
    this._previewCache = new Map();
  }

  init() {
    injectCSS('dev', buildDevCSS());

    this.el = el('div', { id: 'dev', class: 'panel interactive hidden' });
    this._buildHeader();
    this._buildTabsBar();

    this.body = el('div', { class: 'dev-body scroll' });
    this.el.appendChild(this.body);

    for (const t of TAB_DEFS) {
      const pane = el('div', { class: 'dev-tab-pane' + (t.id === this.activeTab ? ' active' : ''), dataset: { tab: t.id } });
      pane.appendChild(el('div', { class: 'dev-tab-banner' }, el('span', { text: t.desc })));

      if (t.id === 'items') {
        this._buildItemForge(pane);
      } else if (t.id === 'hero') {
        this._buildHeroQuickBar(pane);
      } else if (t.id === 'world') {
        this._buildWorldQuickCards(pane);
      } else if (t.id === 'monsters') {
        this._buildAnimalQuickBar(pane);
        this._buildMonsterQuickBar(pane);
      }

      const grid = el('div', { class: 'dev-grid' });
      pane.appendChild(grid);
      this.tabGrids.set(t.id, grid);
      this.tabPanes.set(t.id, pane);
      this.body.appendChild(pane);
    }

    G.ui.register('dev', {
      el: this.el,
      modal: false,
      update: (dt) => this.update(dt),
      onOpen: () => {
        this.refreshWorld();
        if (G.player?.level && !this._ilvlTouched) {
          this.forgeState.ilvl = G.player.level;
          if (this._ilvlSlider) this._ilvlSlider.value = String(this.forgeState.ilvl);
          if (this._ilvlLabel) this._ilvlLabel.textContent = `ilvl ${this.forgeState.ilvl}`;
        }
        this._renderForgeCatalog();
      },
      onClose: () => {
        hideItemTooltip();
      },
    });

    G.dev = {
      addSection: (n) => this.section(n),
      addButton: (s, label, fn) => this.button(s, label, fn),
      addSlider: (s, label, o, fn) => this.slider(s, label, o, fn),
      addToggle: (s, label, get, set) => this.toggle(s, label, get, set),
      addSelect: (s, label, opts, fn) => this.select(s, label, opts, fn),
      addInfo: (s, fn) => this.info(s, fn),
      giveItem: (opts) => this.forgeGiveItem(opts),
      panel: this,
    };

    this._builtins();
  }

  // ===========================================================================
  // HEADER & TAB NAVIGATION
  // ===========================================================================
  _buildHeader() {
    const searchInput = el('input', {
      class: 'dev-search',
      type: 'text',
      placeholder: 'Werkzeug oder Sektion suchen…',
      oninput: (e) => this._onSearch(e.target.value),
    });
    const clearBtn = el('button', {
      class: 'dev-search-clear',
      title: 'Suche löschen',
      onclick: () => {
        searchInput.value = '';
        this._onSearch('');
      },
    }, '✕');
    this.searchWrap = el('div', { class: 'dev-search-wrap' }, searchInput, clearBtn);

    this.dockBtn = el('button', {
      class: 'dev-hdr-btn',
      title: 'Zwischen zentrierter Großansicht und rechtem Dock-Modus wechseln',
      onclick: () => this.toggleDockMode(),
    }, '◫ Kompakt-Dock');

    const bagBtn = el('button', {
      class: 'dev-hdr-btn',
      title: 'Spieler-Inventar öffnen/schließen (I)',
      onclick: () => G.ui.toggle('inventory'),
    }, '🎒 Inventar (I)');

    const closeBtn = el('button', {
      class: 'dev-hdr-btn close-btn',
      title: 'Developer Panel schließen (F2)',
      onclick: () => G.ui.close('dev'),
    }, '✕ Schließen [F2]');

    const header = el('div', { class: 'dev-header' },
      el('div', { class: 'dev-brand' },
        el('div', { class: 'dev-plaque' },
          el('span', { class: 'fl l' }),
          el('span', { class: 'dev-title-text', text: 'Emberwild · Entwickler-Schmiede' }),
          el('span', { class: 'fl r' }),
        ),
        el('span', { class: 'dev-badge', text: 'F2 · DEV' }),
      ),
      el('div', { class: 'dev-header-tools' },
        this.searchWrap,
        bagBtn,
        this.dockBtn,
        closeBtn,
      ),
    );
    this.el.appendChild(header);
  }

  _buildTabsBar() {
    const bar = el('div', { class: 'dev-tabs' });
    for (const t of TAB_DEFS) {
      const btn = el('button', {
        class: 'dev-tab-btn tab' + (t.id === this.activeTab ? ' active' : ''),
        onclick: () => this.switchTab(t.id),
      },
        el('img', { class: 'dev-tab-icon', src: iconURL(t.icon, 48), alt: '' }),
        el('span', { class: 'dev-tab-label', text: t.label }),
      );
      this.tabButtons.set(t.id, btn);
      bar.appendChild(btn);
    }
    this.el.appendChild(bar);
  }

  switchTab(tabId) {
    if (!this.tabPanes.has(tabId)) return;
    this.activeTab = tabId;
    hideItemTooltip();
    for (const [id, btn] of this.tabButtons) {
      btn.classList.toggle('active', id === tabId);
    }
    for (const [id, pane] of this.tabPanes) {
      pane.classList.toggle('active', id === tabId);
    }
    if (tabId === 'items') {
      this._renderForgeCatalog();
    }
  }

  toggleDockMode() {
    this.docked = !this.docked;
    this.el.classList.toggle('dev-docked', this.docked);
    this.dockBtn.textContent = this.docked ? '⛶ Großansicht' : '◫ Kompakt-Dock';
    hideItemTooltip();
  }

  _onSearch(q) {
    this.searchQuery = (q || '').trim().toLowerCase();
    this.searchWrap.classList.toggle('has-val', this.searchQuery.length > 0);

    if (!this.searchQuery) {
      for (const sec of this.sections.values()) {
        sec.classList.remove('search-hidden');
      }
      return;
    }

    let activeHasMatch = false;
    let firstMatchTab = null;

    for (const sec of this.sections.values()) {
      const hay = `${sec._name || ''} ${sec._title || ''} ${sec._sub || ''} ${sec.body.textContent}`.toLowerCase();
      const match = hay.includes(this.searchQuery);
      sec.classList.toggle('search-hidden', !match);
      if (match) {
        sec.classList.remove('closed');
        if (sec._tab === this.activeTab) activeHasMatch = true;
        if (!firstMatchTab) firstMatchTab = sec._tab;
      }
    }

    if (!activeHasMatch && firstMatchTab) {
      this.switchTab(firstMatchTab);
    }
  }

  // ===========================================================================
  // TAB 1: ITEM-SCHMIEDE & BEUTE (ITEM FORGE & 3D CATALOG)
  // ===========================================================================
  _buildItemForge(pane) {
    const st = this.forgeState;
    const wrap = el('div', { class: 'forge-wrap' });

    // 1. Top Header + Gold & Materials Quick-Bar
    const walletBar = el('div', { class: 'forge-wallet-bar' },
      this._makeCurrencyBtn('+5.000 Gold', coinURL(), () => {
        if (G.debug?.addGold) G.debug.addGold(5000);
        else if (G.character) { G.character.gold = (G.character.gold || 0) + 5000; G.events.emit('gold:changed', G.character.gold); }
        G.audio?.play?.('gold_pickup');
        G.ui?.toast?.('+5.000 Gold erhalten');
      }),
      this._makeCurrencyBtn('+100 Scrap', materialURL('scrap'), () => this._giveMat('scrap', 100, 'Iron Scrap')),
      this._makeCurrencyBtn('+100 Dust', materialURL('dust'), () => this._giveMat('dust', 100, 'Arcane Dust')),
      this._makeCurrencyBtn('+50 Embers', materialURL('embers'), () => this._giveMat('embers', 50, 'Chaos Embers')),
      el('button', {
        class: 'forge-curr-btn',
        onclick: () => {
          G.ui?.open?.('stash');
          G.ui?.toast?.('Beutetruhe (Stash) geöffnet');
        },
      }, '📦 Truhe öffnen'),
      el('button', {
        class: 'forge-curr-btn',
        onclick: () => {
          G.inventory?.sort?.();
          G.ui?.toast?.('Inventar sortiert');
        },
      }, '⇅ Sortieren'),
      el('button', {
        class: 'forge-curr-btn',
        onclick: () => {
          if (G.debug?.clearInventory) G.debug.clearInventory();
          else G.inventory?.clear?.();
          G.ui?.toast?.('Inventar geleert');
        },
      }, '🗑 Leeren'),
    );

    const top = el('div', { class: 'forge-top' },
      el('div', { class: 'forge-title-group' },
        el('img', { src: iconURL('greed', 56), alt: '' }),
        el('div', {},
          el('div', { class: 'forge-title', text: 'Meister-Schmiede & 3D-Item-Katalog' }),
          el('div', { class: 'forge-subtitle', text: 'Erzeuge beliebige Gegenstände jeder Klasse, Rarität und Stufe direkt ins Inventar.' }),
        ),
      ),
      walletBar,
    );
    wrap.appendChild(top);

    // 2. Custom Item Builder Controls
    const builder = el('div', { class: 'forge-builder' });

    // 2a. Rarity buttons
    const raritiesEl = el('div', { class: 'forge-rarities' });
    this._rarityBtns = new Map();
    for (const r of RARITY_LIST) {
      const b = el('button', {
        class: 'forge-rar-btn' + (st.rarity === r.id ? ' active' : ''),
        style: { '--rc': r.color, '--rg': r.glow },
        text: r.label,
        onclick: () => {
          st.rarity = r.id;
          for (const [id, btn] of this._rarityBtns) btn.classList.toggle('active', id === r.id);
          this._previewCache.clear();
          this._renderForgeCatalog();
        },
      });
      this._rarityBtns.set(r.id, b);
      raritiesEl.appendChild(b);
    }
    builder.appendChild(el('div', { class: 'forge-field' },
      el('div', { class: 'forge-field-label' }, el('span', { text: '1. Rarität wählen' }), el('b', { text: 'Common → Unique' })),
      raritiesEl,
    ));

    // 2b. Class Pool buttons
    const classesEl = el('div', { class: 'forge-classes' });
    this._clsBtns = new Map();
    for (const c of CLASS_LIST) {
      const b = el('button', {
        class: 'forge-cls-btn' + (st.cls === c.id ? ' active' : ''),
        style: { '--cc': c.color },
        text: c.label,
        onclick: () => {
          st.cls = c.id;
          for (const [id, btn] of this._clsBtns) btn.classList.toggle('active', id === c.id);
          this._previewCache.clear();
          this._renderForgeCatalog();
        },
      });
      this._clsBtns.set(c.id, b);
      classesEl.appendChild(b);
    }
    builder.appendChild(el('div', { class: 'forge-field' },
      el('div', { class: 'forge-field-label' }, el('span', { text: '2. Klassen-Affinität & Affixe' }), el('b', { text: 'Alle Klassen nutzbar' })),
      classesEl,
    ));

    // 2c. Slot / Item Type selector + reqLevel toggle
    const slotSelect = el('select', {
      class: 'dev-select',
      onchange: (e) => {
        st.slotOrType = e.target.value;
        this._renderForgeCatalog();
      },
    }, SLOT_FILTER_OPTIONS.map((o) => el('option', { value: o.id, text: o.label })));

    const reqToggle = makeToggle(
      'Level-Anforderung = 1 (sofort tragbar)',
      () => st.noReqLevel,
      (v) => {
        st.noReqLevel = v;
        this._previewCache.clear();
      },
    );

    builder.appendChild(el('div', { class: 'forge-field' },
      el('div', { class: 'forge-field-label' }, el('span', { text: '3. Slot / Waffentyp' }), el('b', { text: '19 Typen' })),
      slotSelect,
      el('div', { class: 'lrow', style: 'margin-top:4px' }, reqToggle),
    ));

    // 2d. Item Level slider + Action buttons
    this._ilvlLabel = el('b', { text: `ilvl ${st.ilvl}` });
    this._ilvlSlider = el('input', {
      type: 'range',
      min: 1,
      max: 50,
      step: 1,
      value: st.ilvl,
      oninput: (e) => {
        this._ilvlTouched = true;
        st.ilvl = Number(e.target.value);
        this._ilvlLabel.textContent = `ilvl ${st.ilvl}`;
        this._previewCache.clear();
        this._renderForgeCatalog();
      },
    });

    const syncLvlBtn = el('button', {
      class: 'dev-qbtn',
      style: 'padding:3px 8px;font-size:11px;flex:0 0 auto',
      title: 'Item-Level auf aktuelles Helden-Level setzen',
      text: 'Auf Helden-Lvl',
      onclick: () => {
        st.ilvl = G.player?.level || G.character?.level || 1;
        this._ilvlSlider.value = String(st.ilvl);
        this._ilvlLabel.textContent = `ilvl ${st.ilvl}`;
        this._previewCache.clear();
        this._renderForgeCatalog();
      },
    });

    builder.appendChild(el('div', { class: 'forge-field' },
      el('div', { class: 'forge-field-label' }, el('span', { text: '4. Gegenstands-Stufe (Item-Level)' }), this._ilvlLabel),
      el('div', { class: 'lrow' }, this._ilvlSlider, syncLvlBtn),
      el('div', { class: 'forge-actions' },
        el('button', {
          class: 'forge-act-btn primary',
          text: '✚ 1× Ins Inventar legen',
          onclick: () => this.forgeGiveCustom({ count: 1, equip: false }),
        }),
        el('button', {
          class: 'forge-act-btn',
          text: '✚ 5× Ins Inventar',
          onclick: () => this.forgeGiveCustom({ count: 5, equip: false }),
        }),
        el('button', {
          class: 'forge-act-btn',
          text: '⚔ Direkt Ausrüsten',
          onclick: () => this.forgeGiveCustom({ count: 1, equip: true }),
        }),
        el('button', {
          class: 'forge-act-btn',
          text: '✨ Vor Spieler droppen',
          onclick: () => this.forgeDropCustom(),
        }),
        el('button', {
          class: 'forge-act-btn',
          text: '🎒 Komplettes Set (11 Slots) ins Inventar',
          onclick: () => this.forgeFullSet({ equip: false }),
        }),
        el('button', {
          class: 'forge-act-btn',
          text: '👑 Komplettes Set direkt anlegen',
          onclick: () => this.forgeFullSet({ equip: true }),
        }),
      ),
    ));

    wrap.appendChild(builder);

    // 3. Visual 3D Catalog Filter Bar
    const catTabs = [
      { id: 'all',       label: `Alle Vorlagen (${UNIQUES.length + LEGENDARIES.length + BASES.length})` },
      { id: 'unique',    label: `Uniques (${UNIQUES.length})` },
      { id: 'legendary', label: `Legendaries (${LEGENDARIES.length})` },
      { id: 'base',      label: `Basis-Items T1–T4 (${BASES.length})` },
    ];
    this._catTabBtns = new Map();
    const catTabBar = el('div', { class: 'forge-cat-tabs' });
    for (const ct of catTabs) {
      const b = el('button', {
        class: 'forge-cat-tab' + (st.catTab === ct.id ? ' active' : ''),
        text: ct.label,
        onclick: () => {
          st.catTab = ct.id;
          for (const [id, btn] of this._catTabBtns) btn.classList.toggle('active', id === ct.id);
          this._renderForgeCatalog();
        },
      });
      this._catTabBtns.set(ct.id, b);
      catTabBar.appendChild(b);
    }

    this._catCountLabel = el('span', { style: 'font-size:11.5px;color:var(--parch-dim)', text: '' });
    const catSearch = el('input', {
      class: 'forge-cat-search',
      type: 'text',
      placeholder: 'Item-Name, Effekt, Slot suchen…',
      oninput: (e) => {
        st.search = e.target.value.trim().toLowerCase();
        this._renderForgeCatalog();
      },
    });

    wrap.appendChild(el('div', { class: 'forge-cat-bar' },
      catTabBar,
      this._catCountLabel,
      catSearch,
    ));

    // 4. Visual 3D Item Catalog Grid
    this.forgeGrid = el('div', { class: 'forge-grid scroll' });
    wrap.appendChild(this.forgeGrid);

    pane.appendChild(wrap);
  }

  _makeCurrencyBtn(label, iconDataUrl, onClick) {
    return el('button', { class: 'forge-curr-btn', onclick: onClick },
      el('i', { style: `background-image:url("${iconDataUrl}")` }),
      el('span', { text: label }),
    );
  }

  _giveMat(key, amount, label) {
    if (!G.character) return;
    if (!G.character.materials) G.character.materials = { scrap: 0, dust: 0, embers: 0 };
    G.character.materials[key] = (G.character.materials[key] || 0) + amount;
    G.events.emit('materials:changed', G.character.materials);
    G.audio?.play?.('item_pickup');
    G.ui?.toast?.(`+${amount} ${label} erhalten`);
  }

  _resolveSelectedClass() {
    const c = this.forgeState.cls;
    if (c === 'current') return G.character?.cls || G.player?.cls || 'ironclad';
    if (c === 'any') return null;
    return c;
  }

  /**
   * Generate a single item matching the current Item-Schmiede settings or a specific catalog entry.
   */
  forgeCreateItem(spec = {}) {
    if (!G.items?.generate) return null;
    const st = this.forgeState;
    const rarity = spec.rarity || st.rarity || 'legendary';
    const cls = spec.cls !== undefined ? spec.cls : this._resolveSelectedClass();
    const ilvl = Math.max(1, Math.min(50, Number(spec.ilvl || st.ilvl || G.player?.level || 20)));
    const stSlot = spec.slotOrType || st.slotOrType || 'all';

    let item = null;

    if (spec.uniqueId && UNIQUE_BY_ID[spec.uniqueId]) {
      const u = UNIQUE_BY_ID[spec.uniqueId];
      item = G.items.generate({ uniqueId: u.id, ilvl: Math.max(ilvl, u.minLevel) });
    } else if (spec.legendaryId && LEGENDARY_BY_ID[spec.legendaryId]) {
      const leg = LEGENDARY_BY_ID[spec.legendaryId];
      item = G.items.generate({
        legendaryId: leg.id,
        ilvl,
        cls: leg.cls || cls,
      });
      if (rarity === 'unique') {
        this._promoteToUnique(item);
      }
    } else if (spec.baseId && BASE_BY_ID[spec.baseId]) {
      const base = BASE_BY_ID[spec.baseId];
      const genRarity = rarity === 'unique' ? 'legendary' : rarity;
      item = G.items.generate({
        base: base.id,
        type: base.type,
        rarity: genRarity,
        cls,
        ilvl,
      });
      if (rarity === 'unique') {
        this._promoteToUnique(item);
      }
    } else {
      const opts = { ilvl, rarity, cls };
      if (stSlot === 'weapon1h' || stSlot === 'weapon2h') {
        opts.slot = stSlot;
      } else if (stSlot !== 'all') {
        if (TYPES[stSlot]) opts.type = stSlot;
        else opts.slot = stSlot;
      }

      if (rarity === 'unique') {
        let pool = UNIQUES.slice();
        if (opts.type) pool = pool.filter((u) => BASE_BY_ID[u.base]?.type === opts.type);
        else if (opts.slot === 'weapon1h' || opts.slot === 'weapon2h') {
          const hands = opts.slot === 'weapon1h' ? 1 : 2;
          pool = pool.filter((u) => BASE_BY_ID[u.base]?.slot === 'weapon' && BASE_BY_ID[u.base]?.hands === hands);
        } else if (opts.slot) {
          pool = pool.filter((u) => BASE_BY_ID[u.base]?.slot === opts.slot);
        }
        if (cls) {
          const clsFit = pool.filter((u) => !u.cls || u.cls === cls);
          if (clsFit.length) pool = clsFit;
        }
        if (pool.length) {
          const picked = pool[Math.floor(Math.random() * pool.length)];
          item = G.items.generate({ uniqueId: picked.id, ilvl: Math.max(ilvl, picked.minLevel) });
        } else {
          item = G.items.generate({ ...opts, rarity: 'legendary' });
          this._promoteToUnique(item);
        }
      } else {
        item = G.items.generate(opts);
      }
    }

    if (item && st.noReqLevel) {
      item.reqLevel = 1;
    }
    return item;
  }

  _promoteToUnique(item) {
    if (!item) return;
    item.rarity = 'unique';
    if (item.legendary) {
      item.legendary.unique = true;
    }
    if (item.dmgMin) {
      item.dmgMin = Math.round(item.dmgMin * 1.12);
      item.dmgMax = Math.round(item.dmgMax * 1.12);
    }
    if (item.armor) {
      item.armor = Math.round(item.armor * 1.12);
    }
  }

  forgeGiveItem(spec = {}) {
    const item = spec.uid ? spec : this.forgeCreateItem(spec);
    if (!item) return null;
    const equip = !!spec.equip;

    if (equip && G.equipment) {
      const slot = G.equipment.slotFor(item);
      const res = G.equipment.equip(item, slot, { from: 'none', force: true });
      if (res.ok) {
        G.audio?.play?.('item_equip');
        G.ui?.toast?.(`⚔ Ausgerüstet: ${item.name}`);
        G.ui?.inventory?.renderAll?.();
        return item;
      }
    }

    if (G.debug?.give) {
      const res = G.debug.give(item, { equip: false });
      G.audio?.play?.('item_pickup');
      const where = res?.where === 'bag' ? 'ins Inventar gelegt'
        : res?.where === 'stash' ? 'in die Truhe gelegt (Inventar voll)'
        : 'vor dem Spieler abgelegt';
      G.ui?.toast?.(`🎒 ${item.name} (${RARITY[item.rarity]?.name || item.rarity}) ${where}`);
      G.ui?.inventory?.renderAll?.();
    } else if (G.inventory) {
      G.inventory.add(item);
      G.ui?.toast?.(`🎒 ${item.name} ins Inventar gelegt`);
    }
    return item;
  }

  forgeGiveCustom({ count = 1, equip = false } = {}) {
    let last = null;
    for (let i = 0; i < count; i++) {
      last = this.forgeGiveItem({ equip: equip && i === 0 });
    }
    if (count > 1 && last) {
      G.ui?.toast?.(`🎒 ${count}× Gegenstände (${this.forgeState.rarity.toUpperCase()}) ins Inventar gelegt!`);
    }
  }

  forgeDropCustom() {
    const item = this.forgeCreateItem();
    if (!item || !G.player) return;
    if (G.loot?.dropItem) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.2 + Math.random() * 1.2;
      G.loot.dropItem(item, { x: G.player.pos.x + Math.cos(a) * r, z: G.player.pos.z + Math.sin(a) * r });
      G.ui?.toast?.(`✨ ${item.name} vor dem Spieler gedroppt`);
    } else {
      this.forgeGiveItem(item);
    }
  }

  forgeFullSet({ equip = false } = {}) {
    const slots = [
      { slotOrType: 'weapon1h', targetSlot: 'weapon' },
      { slotOrType: 'shield',   targetSlot: 'offhand' },
      { slotOrType: 'helm',     targetSlot: 'helm' },
      { slotOrType: 'chest',    targetSlot: 'chest' },
      { slotOrType: 'shoulders',targetSlot: 'shoulders' },
      { slotOrType: 'gloves',   targetSlot: 'gloves' },
      { slotOrType: 'boots',    targetSlot: 'boots' },
      { slotOrType: 'belt',     targetSlot: 'belt' },
      { slotOrType: 'ring',     targetSlot: 'ring1' },
      { slotOrType: 'ring',     targetSlot: 'ring2' },
      { slotOrType: 'amulet',   targetSlot: 'amulet' },
    ];
    let count = 0;
    for (const s of slots) {
      const it = this.forgeCreateItem({ slotOrType: s.slotOrType });
      if (!it) continue;
      if (equip && G.equipment) {
        G.equipment.equip(it, s.targetSlot, { from: 'none', force: true, silent: true });
      } else if (G.debug?.give) {
        G.debug.give(it, { equip: false });
      }
      count++;
    }
    G.audio?.play?.('loot_drop_legendary');
    G.ui?.inventory?.renderAll?.();
    G.ui?.toast?.(
      equip
        ? `👑 Komplettes ${this.forgeState.rarity.toUpperCase()}-Set (${count} Teile) ausgerüstet!`
        : `🎒 Komplettes ${this.forgeState.rarity.toUpperCase()}-Set (${count} Teile) ins Inventar gelegt!`,
    );
  }

  _baseClassAffinity(type) {
    const matches = [];
    for (const [cid, def] of Object.entries(CLASSES)) {
      if (def.weaponAffinity?.includes(type)) matches.push(cid);
    }
    return matches.length === 1 ? matches[0] : null;
  }

  _matchesSlotFilter(type, slot, filter) {
    if (!filter || filter === 'all') return true;
    if (filter === 'weapon1h') return slot === 'weapon' && TYPES[type]?.hands === 1;
    if (filter === 'weapon2h') return slot === 'weapon' && TYPES[type]?.hands === 2;
    return type === filter || slot === filter;
  }

  _renderForgeCatalog() {
    if (!this.forgeGrid) return;
    clear(this.forgeGrid);
    hideItemTooltip();

    const st = this.forgeState;
    const filterCls = st.cls === 'current' ? (G.character?.cls || G.player?.cls || null)
      : st.cls === 'any' ? null : st.cls;
    const q = st.search;

    const entries = [];

    // 1. Uniques
    if (st.catTab === 'all' || st.catTab === 'unique') {
      for (const u of UNIQUES) {
        const base = BASE_BY_ID[u.base];
        if (!base) continue;
        if (!this._matchesSlotFilter(base.type, base.slot, st.slotOrType)) continue;
        if (filterCls && u.cls && u.cls !== filterCls) continue;
        if (q) {
          const hay = `${u.name} ${base.name} ${u.describe} ${u.cls || 'neutral'} unique ${base.type}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        entries.push({
          kind: 'unique',
          id: u.id,
          name: u.name,
          sub: `${TYPES[base.type]?.label || base.type} · Unique (ab Lv ${u.minLevel})`,
          cls: u.cls,
          desc: u.describe,
          rarity: 'unique',
          spec: { uniqueId: u.id },
        });
      }
    }

    // 2. Legendaries
    if (st.catTab === 'all' || st.catTab === 'legendary') {
      for (const leg of LEGENDARIES) {
        const slotMatch = leg.slots.some((t) => this._matchesSlotFilter(t, TYPES[t]?.slot, st.slotOrType));
        if (!slotMatch) continue;
        if (filterCls && leg.cls && leg.cls !== filterCls) continue;
        if (q) {
          const hay = `${leg.name} ${leg.describe} ${leg.cls || 'neutral'} legendary ${leg.slots.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        entries.push({
          kind: 'legendary',
          id: leg.id,
          name: leg.name,
          sub: `${leg.slots.map((s) => TYPES[s]?.label || s).join(' / ')} · ${st.rarity === 'unique' ? 'Unique' : 'Legendary'}`,
          cls: leg.cls,
          desc: leg.describe,
          rarity: st.rarity === 'unique' ? 'unique' : 'legendary',
          spec: { legendaryId: leg.id },
        });
      }
    }

    // 3. All 82 Base Items (can be spawned in ANY selected rarity & class!)
    if (st.catTab === 'all' || st.catTab === 'base') {
      for (const b of BASES) {
        if (!this._matchesSlotFilter(b.type, b.slot, st.slotOrType)) continue;
        const affCls = this._baseClassAffinity(b.type);
        if (filterCls && affCls && affCls !== filterCls) continue;
        if (q) {
          const hay = `${b.name} ${b.type} ${b.slot} T${b.tier} ${affCls || ''}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        const statSummary = b.slot === 'weapon'
          ? `${b.dmgMin}–${b.dmgMax} Dmg · ${b.aps.toFixed(2)} APS`
          : b.armor
          ? `${b.armor} Rüstung${b.blockChance ? ` · ${b.blockChance}% Block` : ''}`
          : 'Schmuckstück (Ring / Amulett)';
        entries.push({
          kind: 'base',
          id: b.id,
          name: b.name,
          sub: `T${b.tier} ${TYPES[b.type]?.label || b.type} (Lv ${b.minLevel})`,
          cls: affCls,
          desc: `${statSummary} · Wird als ${RARITY[st.rarity]?.name || st.rarity} geschmiedet`,
          rarity: st.rarity,
          spec: { baseId: b.id },
        });
      }
    }

    if (this._catCountLabel) {
      this._catCountLabel.textContent = `${entries.length} Gegenstände gefunden`;
    }

    for (const entry of entries) {
      this.forgeGrid.appendChild(this._createCatalogCard(entry));
    }
  }

  _getPreviewItem(entry) {
    const key = `${entry.kind}:${entry.id}:${this.forgeState.rarity}:${this.forgeState.ilvl}:${this.forgeState.cls}:${this.forgeState.noReqLevel}`;
    let item = this._previewCache.get(key);
    if (!item) {
      item = this.forgeCreateItem(entry.spec);
      if (item) this._previewCache.set(key, item);
    }
    return item;
  }

  _createCatalogCard(entry) {
    const rarDef = RARITY_LIST.find((r) => r.id === entry.rarity) || RARITY_LIST[3];
    const clsDef = entry.cls ? CLASS_LIST.find((c) => c.id === entry.cls) : null;
    const previewItem = this._getPreviewItem(entry);

    const img = el('img', { alt: entry.name });
    if (previewItem && G.ui?.inventory?.icons) {
      G.ui.inventory.icons.apply(img, previewItem);
    }

    const iconBox = el('div', { class: 'forge-icon-box' }, img);

    const clsBadge = el('span', {
      class: 'forge-cls-tag',
      style: { color: clsDef ? clsDef.color : '#b8ae99', borderColor: clsDef ? clsDef.color : 'rgba(255,255,255,0.18)' },
      text: clsDef ? clsDef.label : 'Alle Klassen',
    });

    const card = el('div', {
      class: 'forge-card',
      style: { '--rc': rarDef.color, '--rg': rarDef.glow },
      onmouseenter: () => {
        const it = this._getPreviewItem(entry);
        if (it) showItemTooltip(it, card.getBoundingClientRect(), { context: 'dev' });
      },
      onmouseleave: () => {
        hideItemTooltip();
      },
    },
      el('div', { class: 'forge-card-top' },
        iconBox,
        el('div', { class: 'forge-card-meta' },
          el('div', { class: 'forge-card-name', title: entry.name, text: entry.name }),
          el('div', { class: 'forge-card-sub' },
            el('span', { text: entry.sub }),
            clsBadge,
          ),
          el('div', { class: 'forge-card-desc', title: entry.desc, text: entry.desc }),
        ),
      ),
      el('div', { class: 'forge-card-btns' },
        el('button', {
          class: 'give',
          text: '✚ Ins Inventar',
          onclick: (e) => {
            e.stopPropagation();
            this.forgeGiveItem({ ...entry.spec, equip: false });
          },
        }),
        el('button', {
          text: '⚔ Ausrüsten',
          onclick: (e) => {
            e.stopPropagation();
            this.forgeGiveItem({ ...entry.spec, equip: true });
          },
        }),
      ),
    );

    return card;
  }

  // ===========================================================================
  // TAB 2: HERO & CLASSES QUICK BAR
  // ===========================================================================
  _buildHeroQuickBar(pane) {
    const strip = el('div', { class: 'dev-quick-strip' },
      el('button', {
        class: 'dev-qbtn ember',
        text: '🛡 God-Mode An/Aus',
        onclick: () => {
          const on = G.debug?.god ? G.debug.god(!G.player?.god) : false;
          G.ui?.toast?.(`🛡 God-Mode: ${on ? 'AKTIV' : 'AUS'}`);
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '❤️ Voll heilen & Ressource Max',
        onclick: () => {
          if (G.player) {
            G.player.hp = G.player.maxHp;
            G.debug?.fillResource?.(1);
            G.ui?.toast?.('❤️ Leben & Ressource voll aufgefüllt');
          }
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '⬆ +1 Level',
        onclick: () => {
          const next = Math.min(30, (G.player?.level || 1) + 1);
          G.debug?.setLevel?.(next);
          G.ui?.toast?.(`⬆ Stufe ${next} erreicht!`);
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '👑 Level 30 (Max)',
        onclick: () => {
          G.debug?.setLevel?.(30);
          G.ui?.toast?.('👑 Maximal-Level 30 erreicht!');
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '⚡ Cooldowns Reset',
        onclick: () => {
          G.debug?.resetCooldowns?.();
          G.ui?.toast?.('⚡ Alle Cooldowns zurückgesetzt');
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        style: 'border-color:#e0724a;color:#ffb28a',
        text: '⚔ Neu: Glutwächter',
        onclick: () => G.debug?.newCharacter?.('ironclad'),
      }),
      el('button', {
        class: 'dev-qbtn',
        style: 'border-color:#6eb0ff;color:#b5d6ff',
        text: '✨ Neu: Fadenweber',
        onclick: () => G.debug?.newCharacter?.('hexweaver'),
      }),
      el('button', {
        class: 'dev-qbtn',
        style: 'border-color:#8ce6b0;color:#c2ffda',
        text: '💀 Neu: Echorufer',
        onclick: () => G.debug?.newCharacter?.('gravecaller'),
      }),
    );
    pane.appendChild(strip);
  }

  // ===========================================================================
  // TAB 3: WORLD & TELEPORT VISUAL CARDS
  // ===========================================================================
  _buildWorldQuickCards(pane) {
    const grid = el('div', { class: 'dev-area-grid' });
    for (const a of QUICK_AREAS) {
      const levelPills = a.levels
        ? el('div', { class: 'dev-area-floors' },
            a.levels.map((lvl) => el('span', {
              class: 'dev-floor-pill',
              text: `Ebene ${lvl}`,
              onclick: (e) => {
                e.stopPropagation();
                G.debug?.teleport?.(a.id, { level: lvl });
              },
            })),
          )
        : null;

      const card = el('div', {
        class: 'dev-area-card',
        onclick: () => G.debug?.teleport?.(a.id),
      },
        el('img', { src: iconURL(a.icon, 48), alt: a.name }),
        el('div', { class: 'dev-area-info' },
          el('div', { class: 'dev-area-name', style: { color: a.color }, text: a.name }),
          el('div', { class: 'dev-area-sub', text: a.sub }),
          levelPills,
        ),
      );
      grid.appendChild(card);
    }
    pane.appendChild(grid);
    pane.appendChild(el('div', { class: 'dev-quick-strip', style: 'margin-bottom: 10px; border-color: rgba(143, 216, 255, 0.45);' },
      el('span', { style: 'font-family: var(--font-display); font-size: 11px; color: #8fd8ff; letter-spacing: 0.1em; text-transform: uppercase; width: 100%;' },
        '🔓 Freischaltungen (Baugebiete, Kategorien, Rezepte) & Uldrun:'
      ),
      el('button', {
        class: 'dev-btn main',
        text: 'Alle Freischaltungen AN (Admin)',
        onclick: () => { G.unlocks?.setAll?.(true); G.ui?.toast?.('Alle Baugebiete, Kategorien & Rezepte freigeschaltet'); },
      }),
      el('button', {
        class: 'dev-btn',
        text: 'Admin-Freischaltung AUS',
        onclick: () => { G.unlocks?.setAll?.(false); G.ui?.toast?.('Normale Quest-Freischaltungen aktiv'); },
      }),
      el('button', {
        class: 'dev-btn',
        text: 'Nach Uldrun teleportieren',
        onclick: () => G.debug?.teleport?.('uldrun'),
      }),
    ));
    this._buildNatureQuickBar(pane);
  }

  _buildNatureQuickBar(pane) {
    const spawnNearHero = (assetId, label) => {
      const p = G.player;
      if (!p || !G.nature) return;
      const dist = 3.2;
      const x = p.pos.x + Math.sin(p.rot) * dist + (Math.random() - 0.5) * 1.4;
      const z = p.pos.z + Math.cos(p.rot) * dist + (Math.random() - 0.5) * 1.4;
      G.nature.spawnAsset(assetId, x, z, { growAnim: true, dur: 0.75 });
      G.ui?.toast?.(`🌱 ${label} vor dem Helden gepflanzt!`);
    };

    const strip = el('div', { class: 'dev-quick-strip', style: 'margin-bottom: 10px; border-color: rgba(102, 255, 153, 0.45);' },
      el('span', { style: 'font-family: var(--font-display); font-size: 11px; color: #8ce6b0; letter-spacing: 0.1em; text-transform: uppercase; width: 100%;' },
        '🌲 Meilenstein 2 · Natur-Heilung & Biom-Baukasten (Taste H am Hain: Natur heilen):'
      ),
      el('button', {
        class: 'dev-qbtn ember',
        text: '✨ Nächsten Hain heilen',
        onclick: () => {
          const g = G.nature?.getNearestCorruptedGrove?.(999);
          if (g) G.nature.healGrove(g.id);
          else G.ui?.toast?.('🌲 Alle Haine in diesem Gebiet blühen bereits!');
        },
      }),
      el('button', {
        class: 'dev-qbtn ember',
        text: '🌍 Alle 5 Haine heilen (Welt-Blüte)',
        onclick: () => G.nature?.healAllGroves?.(),
      }),
      el('button', {
        class: 'dev-qbtn',
        style: 'color: #f0a898;',
        text: '🌑 Haine zurücksetzen (Verdorben)',
        onclick: () => G.nature?.resetAllGroves?.(),
      }),
      el('button', {
        class: 'dev-qbtn',
        style: 'border-color: #66ff99; color: #b8ffd0;',
        text: '🧭 Zum nächsten Hain teleportieren',
        onclick: () => {
          const g = G.nature?.getNearestCorruptedGrove?.(999) || G.nature?.groves?.[0];
          if (g) {
            G.debug?.teleport?.({ x: g.x, z: g.z + 4 });
            G.ui?.toast?.(`🧭 Teleportiert zu: ${g.name}`);
          } else {
            G.ui?.toast?.('Wechsle zuerst in die Wendelauen, um die 5 Haine zu besuchen.');
          }
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🌳 Silber-Birke pflanzen',
        onclick: () => spawnNearHero('birch_1', 'Silber-Birke'),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🍁 Gold-Ahorn pflanzen',
        onclick: () => spawnNearHero('maple_1', 'Gold-Ahorn'),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🌲 Sommereiche pflanzen',
        onclick: () => spawnNearHero('oak_1', 'Sommereiche'),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🌲 Hochland-Kiefer',
        onclick: () => spawnNearHero('pine_1', 'Hochland-Kiefer'),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🥀 Knorriger Welkbaum',
        onclick: () => spawnNearHero('twisted_1', 'Knorriger Welkbaum'),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🌼 Wildblumen-Insel',
        onclick: () => spawnNearHero('flowers_a', 'Wildblumen-Insel'),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🌿 Waldfarn & Blütenstrauch',
        onclick: () => {
          spawnNearHero('bush_flowers', 'Blütenstrauch');
          spawnNearHero('fern', 'Waldfarn');
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🍄 Wald-Pilze',
        onclick: () => spawnNearHero('mushroom', 'Wald-Pilze'),
      }),
    );
    pane.appendChild(strip);
    this._buildVillagerQuickBar(pane);
  }

  _buildVillagerQuickBar(pane) {
    const strip = el('div', { class: 'dev-quick-strip', style: 'margin-bottom: 10px; border-color: rgba(255, 195, 100, 0.45);' },
      el('span', { style: 'font-family: var(--font-display); font-size: 11px; color: #f6d9a4; letter-spacing: 0.1em; text-transform: uppercase; width: 100%;' },
        '🏘️ Meilenstein 3 · Intelligente Dorfbewohner, Berufe & Tageszyklus (Hover / Alt: Status & Bedürfnisse):'
      ),
      el('button', {
        class: 'dev-qbtn ember',
        text: '🏰 Nach Hallstein reisen',
        onclick: () => G.debug?.teleport?.('town'),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🌅 Morgen-Schicht',
        onclick: () => G.npcs?.clock?.setPhase?.('morning', true),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '☀️ Mittags-Markt',
        onclick: () => G.npcs?.clock?.setPhase?.('midday', true),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🔥 Abend am Ratsfeuer',
        onclick: () => G.npcs?.clock?.setPhase?.('evening', true),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🌙 Nachtwache & Ruhe',
        onclick: () => G.npcs?.clock?.setPhase?.('night', true),
      }),
      el('button', {
        class: 'dev-qbtn ember',
        text: '📯 Dorf-Versammlung am Ratsfeuer',
        onclick: () => {
          if (!G.npcs?.list?.length) {
            G.ui?.toast?.('Wechsle zuerst nach Hallstein, um die Bewohner zu versammeln.');
            return;
          }
          for (const n of G.npcs.list) n.ai?.gatherAtCampfire?.();
          G.ui?.banner?.('📯 Ratsfeuer-Versammlung in Hallstein', 'Alle Dorfbewohner versammeln sich am großen Feuer!');
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        style: 'border-color: #77ee99; color: #b8ffd0;',
        text: '🍖 Festmahl (Alle Bedürfnisse 100%)',
        onclick: () => {
          if (!G.npcs?.list?.length) return;
          for (const n of G.npcs.list) {
            if (n.ai) {
              n.ai.energy = 100;
              n.ai.warmth = 100;
              n.ai.hunger = 100;
              n.ai.social = 100;
            }
          }
          G.ui?.toast?.('🍖 Festmahl in Hallstein! Energie, Wärme & Moral aller Bewohner auf 100%!');
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        style: 'border-color: #ffd87a; color: #ffe8b0;',
        text: '📍 Arbeitsplatz-Sockets (3D)',
        onclick: () => {
          const on = G.poiRegistry?.toggleDebugMarkers?.(G.npcs?.TOWN_POIS);
          G.ui?.toast?.(on ? '3D-Sockets sichtbar (Grün = Frei, Orange = Reserviert)' : '3D-Sockets ausgeblendet');
        },
      }),
    );
    pane.appendChild(strip);
    this._buildSettlementQuickBar(pane);
  }

  _buildSettlementQuickBar(pane) {
    const strip = el('div', { class: 'dev-quick-strip', style: 'margin-bottom: 10px; border-color: rgba(255, 215, 100, 0.55);' },
      el('span', { style: 'font-family: var(--font-display); font-size: 11px; color: #ffd87a; letter-spacing: 0.1em; text-transform: uppercase; width: 100%;' },
        '👑 Meilenstein 4 · Siedlungsbau („The Crown“) & Wirtschaft in Hallstein (Taste V: Bau-Ansicht):'
      ),
      el('button', {
        class: 'dev-qbtn ember',
        text: '👑 Bau-Ansicht („The Crown“ [V])',
        onclick: () => {
          if (G.world?.id !== 'town') {
            G.ui?.toast?.('Reise zuerst nach Hallstein, um den Siedlungsbau zu öffnen.');
            return;
          }
          this.close();
          G.settlement?.setCrownMode(true);
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        style: 'border-color: #6be08e; color: #b8ffd0;',
        text: '💎 +500 Alle Rohstoffe',
        onclick: () => {
          G.settlement?.addResources({ wood: 500, stone: 500, iron: 500, essence: 500, gold: 1000 });
          G.ui?.toast?.('💎 +500 🪵 Holz, +500 🪨 Stein, +500 ⛏️ Eisen, +500 🌿 Essenz, +1000 💰 Gold!');
        },
      }),
      el('button', {
        class: 'dev-qbtn ember',
        text: '🏰 Alle 8 Gebäude auf Max (Stufe 3)',
        onclick: () => G.settlement?.buildAllMax(),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🪵 Sägewerk +1',
        onclick: () => G.settlement?.buildOrUpgrade('lumber_mill', true),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🪨 Steinmetz +1',
        onclick: () => G.settlement?.buildOrUpgrade('mason_guild', true),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🌿 Heilgarten +1',
        onclick: () => G.settlement?.buildOrUpgrade('druid_sanctuary', true),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🐎 Gestüt +1',
        onclick: () => G.settlement?.buildOrUpgrade('royal_stables', true),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '⚒️ Runen-Schmiede +1',
        onclick: () => G.settlement?.buildOrUpgrade('arcane_forge', true),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🛡️ Bastion +1',
        onclick: () => G.settlement?.buildOrUpgrade('watch_bastion', true),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🍺 Gasthaus +1',
        onclick: () => G.settlement?.buildOrUpgrade('grand_tavern', true),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '✨ Monument +1',
        onclick: () => G.settlement?.buildOrUpgrade('ember_monument', true),
      }),
      el('button', {
        class: 'dev-qbtn',
        style: 'color: #ff9a8a;',
        text: '🔄 Alle Gebäude Reset (Stufe 0)',
        onclick: () => G.settlement?.resetAllBuildings(),
      }),
    );
    pane.appendChild(strip);
  }

  // ===========================================================================
  // LIVING KINGDOMS: ANIMALS, MOUNTS & COMPANIONS QUICK BAR
  // ===========================================================================
  _buildAnimalQuickBar(pane) {
    const strip = el('div', { class: 'dev-quick-strip', style: 'margin-bottom: 6px; border-color: rgba(90, 200, 120, 0.45);' },
      el('span', { style: 'font-family: var(--font-display); font-size: 11px; color: #8ce6b0; letter-spacing: 0.1em; text-transform: uppercase; width: 100%;' }, '🌿 Living Kingdoms · Tierwelt, Reittiere & Begleiter (Taste M: Auf-/Absteigen):'),
      el('button', {
        class: 'dev-qbtn ember',
        text: '🐎 Schimmel aufsitzen (Mount)',
        onclick: () => (G.animals?.activeMount ? G.animals.dismount() : G.animals?.spawnDevMount?.('horse_white')),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🦌 Hirsch aufsitzen (Mount)',
        onclick: () => (G.animals?.activeMount ? G.animals.dismount() : G.animals?.spawnDevMount?.('stag')),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🐂 Stier aufsitzen (Mount)',
        onclick: () => (G.animals?.activeMount ? G.animals.dismount() : G.animals?.spawnDevMount?.('bull')),
      }),
      el('button', {
        class: 'dev-qbtn',
        style: 'color: #f0a898;',
        text: '👢 Absteigen',
        onclick: () => G.animals?.dismount?.(),
      }),
      el('button', {
        class: 'dev-qbtn',
        style: 'border-color: #6eb0ff; color: #b5d6ff;',
        text: '🐺 Glut-Wolf Begleiter',
        onclick: () => G.animals?.setCombatPet?.('wolf'),
      }),
      el('button', {
        class: 'dev-qbtn',
        style: 'border-color: #6eb0ff; color: #b5d6ff;',
        text: '🐕 Husky Begleiter',
        onclick: () => G.animals?.setCombatPet?.('husky'),
      }),
      el('button', {
        class: 'dev-qbtn',
        style: 'border-color: #6eb0ff; color: #b5d6ff;',
        text: '🦊 Fuchs Begleiter',
        onclick: () => G.animals?.setCombatPet?.('fox'),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🦌 4× Reh-Herde',
        onclick: () => {
          const p = G.player;
          if (p) G.animals?.spawnHerd?.('deer', 4, p.pos.x + 8, p.pos.z + 8, 5);
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🐄 3× Weidekühe',
        onclick: () => {
          const p = G.player;
          if (p) G.animals?.spawnHerd?.('cow', 3, p.pos.x + 8, p.pos.z + 8, 5);
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🦙 Alpaka spawnen',
        onclick: () => {
          const p = G.player;
          if (p) G.animals?.spawn?.('alpaca', p.pos.x + 3, p.pos.z + 2);
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '🐴 Lastenesel',
        onclick: () => {
          const p = G.player;
          if (p) G.animals?.spawn?.('donkey', p.pos.x + 3, p.pos.z + 2);
        },
      }),
    );
    pane.appendChild(strip);
  }

  // ===========================================================================
  // TAB 4: MONSTERS & BOSSES QUICK BAR
  // ===========================================================================
  _buildMonsterQuickBar(pane) {
    const strip = el('div', { class: 'dev-quick-strip' },
      el('button', {
        class: 'dev-qbtn ember',
        text: '🕊 Friedlicher Modus (An/Aus)',
        onclick: () => {
          const on = G.debug?.peaceful ? G.debug.peaceful(!G.monsters?.peaceful) : false;
          G.ui?.toast?.(`🕊 Friedlicher Modus: ${on ? 'AKTIV (Keine Aggro)' : 'AUS'}`);
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '💀 Alle Monster töten',
        onclick: () => {
          const n = G.debug?.killAll?.() || 0;
          G.ui?.toast?.(`💀 ${n} Monster getötet`);
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '❄ Alle einfrieren (5s)',
        onclick: () => {
          G.debug?.freezeAll?.(5);
          G.ui?.toast?.('❄ Alle Gegner für 5s eingefroren');
        },
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '⚔ Horde spawnen (30)',
        onclick: () => G.debug?.spawnPack?.('mixed', 30),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '💠 Champion-Pack',
        onclick: () => G.debug?.spawnElite?.('champion'),
      }),
      el('button', {
        class: 'dev-qbtn',
        text: '👑 Rare-Boss-Pack',
        onclick: () => G.debug?.spawnElite?.('rare'),
      }),
    );
    pane.appendChild(strip);
  }

  // ===========================================================================
  // PUBLIC G.dev SECTION & CONTROL BUILDERS (100% BACKWARD COMPATIBLE)
  // ===========================================================================
  _sec(s) {
    if (typeof s === 'string') return this.section(s);
    if (s && s.body) return s;
    if (s instanceof HTMLElement) return { body: s };
    return this.section('Misc');
  }

  section(name) {
    if (this.sections.has(name)) return this.sections.get(name);

    const meta = SECTION_META[name] || {
      tab: 'engine',
      icon: 'stormcall',
      title: name,
      sub: 'Entwickler-Werkzeuge & Parameter',
    };

    const body = el('div', { class: 'b dev-sec-b' });
    const chev = el('span', { class: 'dev-sec-chev', text: '▾' });
    const head = el('div', {
      class: 'h dev-sec-h',
      onclick: () => sec.classList.toggle('closed'),
    },
      el('div', { class: 'dev-sec-h-left' },
        el('img', { class: 'dev-sec-icon', src: iconURL(meta.icon, 48), alt: '' }),
        el('div', { class: 'dev-sec-titles' },
          el('div', { class: 'dev-sec-title', text: `${meta.title} (${name})` }),
          el('div', { class: 'dev-sec-sub', text: meta.sub }),
        ),
      ),
      chev,
    );

    const sec = el('div', { class: 'sec dev-sec', dataset: { section: name } }, head, body);
    sec.body = body;
    sec._name = name;
    sec._title = meta.title;
    sec._sub = meta.sub;
    sec._tab = meta.tab;

    const targetGrid = this.tabGrids.get(meta.tab) || this.tabGrids.get('engine');
    if (targetGrid) targetGrid.appendChild(sec);
    this.sections.set(name, sec);
    return sec;
  }

  button(s, label, fn) {
    const b = el('button', {
      class: 'btn small',
      text: label,
      onclick: () => {
        try { fn?.(); } catch (e) { console.error('[dev]', e); }
      },
    });
    this._sec(s).body.appendChild(b);
    return b;
  }

  slider(s, label, o, fn) {
    const cfg = (typeof o === 'object' && o !== null) ? o : { min: o, max: fn, step: arguments[4] ?? 1, value: arguments[5] ?? o };
    const cb = (typeof o === 'object' && o !== null) ? fn : arguments[6];
    const v = el('span', { class: 'v', text: String(cfg.value ?? cfg.min) });
    const r = el('input', { type: 'range', min: cfg.min, max: cfg.max, step: cfg.step ?? 1, value: cfg.value ?? cfg.min });
    r.addEventListener('input', () => {
      v.textContent = r.value;
      cb?.(parseFloat(r.value));
    });
    const row = el('div', { class: 'lrow' }, el('span', { text: label }), r, v);
    this._sec(s).body.appendChild(row);
    return r;
  }

  toggle(s, label, get, set) {
    let getter = get;
    let setter = set;
    if (typeof get !== 'function') {
      let cur = !!get;
      getter = () => cur;
      setter = (v) => { cur = v; set?.(v); };
    }
    const t = makeToggle(label, getter, setter);
    this._sec(s).body.appendChild(el('div', { class: 'lrow' }, t));
    return t;
  }

  select(s, label, opts, fn) {
    const sel = el('select');
    for (const o of opts) {
      const val = typeof o === 'string' ? o : (o.value ?? o.id ?? '');
      const txt = typeof o === 'string' ? o : (o.label ?? o.value ?? '');
      sel.appendChild(el('option', { value: val, text: txt }));
    }
    sel.addEventListener('change', () => fn?.(sel.value));
    this._sec(s).body.appendChild(el('div', { class: 'lrow' }, el('span', { text: label }), sel));
    return sel;
  }

  info(s, fn) {
    const d = el('div', { class: 'info' });
    this._sec(s).body.appendChild(d);
    this.infos.push({ d, fn });
    return d;
  }

  // ===========================================================================
  // BUILT-IN SECTIONS (Matches original devPanel.js + enhancements)
  // ===========================================================================
  _builtins() {
    const perf = this.section('Performance');
    this.graph = el('canvas', { class: 'graph', width: 320, height: 64 });
    perf.body.appendChild(this.graph);
    this.info(perf, () => {
      const s = G.loop.stats, r = G.engine.info(), l = G.lights.info(), f = G.fx.info();
      return `fps ${s.fps.toFixed(1)}   frame ${s.frameMs.toFixed(1)} ms   worst ${s.worstMs.toFixed(1)}\n`
        + `cpu update ${s.cpuUpdate.toFixed(2)} ms   render ${s.cpuRender.toFixed(2)} ms\n`
        + `draw calls ${r.calls}   tris ${(r.tris / 1000).toFixed(0)}k   programs ${r.programs}\n`
        + `lights ${l.used}/${l.pool} (src ${l.sources})   particles ${f.particles}`;
    });
    this.toggle(perf, 'Show FPS in HUD', () => G.settings.get('showFps'), (v) => G.settings.set('showFps', v));

    const q = this.section('Quality');
    q.body.appendChild(segmented(
      [{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }],
      () => G.quality.name,
      (v) => G.debug.setQuality(v),
    ));

    this.worldSec = this.section('Teleport');
    this.worldBody = el('div', { style: 'display:flex;flex-wrap:wrap;gap:5px;width:100%' });
    this.worldSec.body.appendChild(this.worldBody);
    this.info(this.worldSec, () => {
      const p = G.player;
      return p ? `area ${G.world.id || '-'}   pos ${p.pos.x.toFixed(1)}, ${p.pos.z.toFixed(1)}` : '';
    });

    const pl = this.section('Player');
    this.toggle(pl, 'God mode', () => !!G.player?.god, (v) => G.debug.god(v));
    this.levelSlider = this.slider(pl, 'Level', { min: 1, max: 30, step: 1, value: 1 }, (v) => G.debug.setLevel(v));
    this.toggle(pl, 'WASD movement', () => G.settings.get('wasd'), (v) => G.settings.set('wasd', v));

    const fx = this.section('FX test');
    let preset = 'sparks';
    this.select(fx, 'Burst', Object.keys(G.fx.particles.presets), (v) => { preset = v; });
    const at = () => G.player.pos;
    this.button(fx, 'Burst', () => G.fx.burst(preset, at().x, 1, at().z));
    this.button(fx, 'Telegraph', () => G.fx.telegraph('cone', { x: at().x, z: at().z, r: 6, dir: G.player.rot, angle: 1.4, delay: 1.2 }));
    this.button(fx, 'Ring', () => G.fx.ring(at().x, at().z, 0xffc070, 6, 0.6));
    this.button(fx, 'Beam', () => { const b = G.fx.beam(at().x + 2, at().z, 0xff8a2a, { light: true }); setTimeout(() => b.remove(), 4000); });
    this.button(fx, 'Decals', () => { G.fx.decal('blood', at().x + 1.5, at().z); G.fx.decal('scorch', at().x - 1.5, at().z); G.fx.decal('crack', at().x, at().z + 2); });
    this.button(fx, 'Debris', () => G.fx.debris('stone', at().x, 1, at().z, { strength: 6, count: 14 }));
    this.button(fx, 'Numbers', () => { G.fx.damageNumber(at().x, 2, at().z, 120 + Math.random() * 80, { element: 'fire' }); G.fx.damageNumber(at().x, 2.3, at().z, 512, { crit: true }); });
    this.button(fx, 'Shake', () => G.cam.shake(0.6, 0.5));
    this.button(fx, 'Hit stop', () => G.time.hitStop(0.12));
    this.button(fx, 'Slow-mo', () => G.time.slowMo(0.25, 1.5));
  }

  refreshWorld() {
    const b = this.worldBody;
    if (!b) return;
    b.innerHTML = '';
    for (const a of G.world.list()) {
      b.appendChild(el('button', { class: 'btn small', text: a.name, onclick: () => G.debug.teleport(a.id) }));
    }
    const built = G.world.current?.built;
    if (built) {
      b.appendChild(el('button', { class: 'btn small', text: 'Spawn', onclick: () => G.debug.teleport({ x: built.spawn.x, z: built.spawn.z }) }));
      for (const w of built.waypoints || []) {
        b.appendChild(el('button', { class: 'btn small', text: w.name, onclick: () => G.debug.teleport({ x: w.x, z: w.z + 3 }) }));
      }
    }
    if (this.levelSlider && G.player) this.levelSlider.value = G.player.level;
  }

  update(realDt) {
    this._t -= realDt;
    this._drawGraph();
    if (this._t > 0) return;
    this._t = 0.25;
    for (const i of this.infos) {
      try {
        const res = i.fn();
        i.d.textContent = typeof res === 'string' ? res : JSON.stringify(res);
      } catch (e) {
        i.d.textContent = String(e.message);
      }
    }
  }

  _drawGraph() {
    if (!this.graph || !G.loop?.historyOrdered) return;
    const c = this.graph.getContext('2d');
    const w = this.graph.width, h = this.graph.height;
    c.fillStyle = '#0a0a0b';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.12)';
    for (const ms of [16.7, 33.3]) {
      const y = h - (ms / 50) * h;
      c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
    }
    const hist = G.loop.historyOrdered();
    c.strokeStyle = '#ff8a2a';
    c.beginPath();
    hist.forEach((ms, i) => {
      const x = (i / Math.max(1, hist.length - 1)) * w;
      const y = h - Math.min(1, ms / 50) * h;
      if (i) c.lineTo(x, y); else c.moveTo(x, y);
    });
    c.stroke();
  }
}
