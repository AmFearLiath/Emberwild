// Emberwild · Test-Werkbank (Alternative zum klassischen F2-DevPanel).
// Spiegelt alle G.dev-Aufrufe (addSection, addButton, addSlider, addToggle, addSelect, addInfo) an beide Panels,
// sodass das klassische devPanel.js unverändert erhalten bleibt und per Klick jederzeit verglichen werden kann.
import { G } from '../core/G.js';
import { el, loadCSS, toggle as makeToggle, segmented, clear } from './dom.js';
import { iconURL } from './icons.js';
import { showItemTooltip, hideItemTooltip } from './inventory/tooltipView.js';
import { BASES, BASE_BY_ID, TYPES } from '../data/items/bases.js';
import { LEGENDARIES, LEGENDARY_BY_ID } from '../data/items/legendaries.js';
import { UNIQUES, UNIQUE_BY_ID } from '../data/items/uniques.js';
import { AFFIXES, AFFIX_BY_ID } from '../data/items/affixes.js';
import { RARITY, rollAffix, itemValue } from '../items/itemGen.js';
import { CLASSES } from '../data/classes.js';
import { ANIMAL_SPECIES, ANIMAL_TIERS, ANIMAL_RARITIES } from '../entities/animals/defs.js';
import { MUTATION_DEFS } from '../entities/animals/genetics.js';
import { MONSTER_TYPES, TYPE_ORDER } from '../entities/monsters/types.js';
import { PACKS } from '../quests/packs/index.js';
import { THREADS, nextFragment } from '../quests/sagas/threads.js';
import { BONDS } from '../quests/packs/vocab.js';
import { RULES, rules, setRule } from '../core/rules.js';
import { UNLOCK_DEFS } from '../core/unlocks.js';
import { loadWorld, provinceById } from '../data/worldIndex.js';
import { provinceNode } from '../data/provinceNodes.js';
import { QUEST_ROUTE_SPECS, ensureAllAct3Targets, getQuestProvince } from '../quests/worldRouter.js';
import { TOWN_POIS } from '../npcs/villagerAI.js?v=83';
import { poiRegistry } from '../npcs/poiRegistry.js';
import { npcMemory } from '../npcs/npcMemory.js';
import { npcSocial } from '../npcs/npcSocial.js';
import { getPersonality } from '../npcs/npcProfiles.js';
import { npcDialogue } from '../npcs/npcDialogueEngine.js';

const PREF_KEY = 'emberwild.f2panel';

/** Bevorzugtes F2-Panel ('devWorkbench' | 'dev'). */
export function preferredDevPanel() {
  try {
    return localStorage.getItem(PREF_KEY) === 'classic' ? 'dev' : 'devWorkbench';
  } catch {
    return 'devWorkbench';
  }
}

function setPreferredDevPanel(mode) {
  try { localStorage.setItem(PREF_KEY, mode); } catch { /* ignore */ }
}

const NAV_GROUPS = [
  {
    cat: 'Durchspielen',
    items: [
      { id: 'play', label: 'Schnellstart & Held', icon: 'wrathOfIron', desc: 'Playthrough-Szenarien, Level, Resonanzgeflecht, Kamera & Schnell-Aktionen.' },
      { id: 'quests', label: 'Quests, Akten & Fäden', icon: 'bloodTithe', desc: 'Questakten live testen, Hauptgeschichte fortschalten, 5 Fäden, Ansehen & Erzählungen.' },
      { id: 'world', label: 'Welt, Provinzen & Bau', icon: 'swiftness', desc: 'Alle 13 Schauplätze, 90 Provinzen nach Reich, Knoten, Tageszeit, Natur & Hallstein.' },
    ],
  },
  {
    cat: 'Kampf & Beute',
    items: [
      { id: 'items', label: 'Item-Schmiede & Katalog', icon: 'greed', desc: 'Gegenstände aller Stufen & Raritäten schmieden, Komplett-Sets anlegen & 3D-Katalog durchsuchen.' },
      { id: 'hero', label: 'Kampf, Skills & 3D-Optik', icon: 'might', desc: 'Schadens-Tests, Fertigkeiten, Klassen-Werkzeuge & 3D-Ausrüstungs-Vorschau.' },
      { id: 'monsters', label: 'Gegner, Bosse & Tiere', icon: 'bonewake', desc: 'Monster, Elite-Packs, Bosse, Rift-Wächter, Reittiere, Begleiter & Herden.' },
    ],
  },
  {
    cat: 'Technik',
    items: [
      { id: 'engine', label: 'Engine, Regeln & Audio', icon: 'stormcall', desc: 'FPS-Verlauf, Grafikqualität, Live-Spielregeln, VFX-Labor, Audio-Mixer & HUD.' },
      { id: 'diag', label: 'Diagnose & Konsole', icon: 'alacrity', desc: 'Live-Zustand von Held, Welt & Quests prüfen sowie direkte Debug-Befehle ausführen.' },
    ],
  },
];

const SECTION_MAP = {
  Player:      { tab: 'play',     icon: 'vitality',        title: 'Spieler & Bewegung' },
  Modes:       { tab: 'play',     icon: 'unholyPact',      title: 'Begleiter & Demo-Bot' },
  Quests:      { tab: 'quests',   icon: 'bloodTithe',      title: 'Grundquests & Finale' },
  Difficulty:  { tab: 'quests',   icon: 'sunder',          title: 'Schwierigkeitsgrad' },
  Teleport:    { tab: 'world',    icon: 'veilStep',        title: 'Registrierte Gebiete & Wegpunkte' },
  World:       { tab: 'world',    icon: 'heavensBreak',    title: 'Wetter, Schreine & Portal' },
  Rift:        { tab: 'world',    icon: 'soulDrain',       title: 'Geflechtrisse (Endgame)' },
  NPCs:        { tab: 'world',    icon: 'warCry',          title: 'Dorfbewohner & NPCs' },
  Inventory:   { tab: 'items',    host: 'items_sys',     icon: 'greed',           title: 'Inventar-Werkzeuge' },
  Loot:        { tab: 'items',    host: 'items_sys',     icon: 'cinderBolt',      title: 'Beute-Drops & Filter' },
  Economy:     { tab: 'items',    host: 'items_sys',     icon: 'anvilDrop',       title: 'Händler & Schmied' },
  Combat:      { tab: 'hero',     icon: 'might',           title: 'Kampf & Status-Effekte' },
  Skills:      { tab: 'hero',     icon: 'wrathOfIron',     title: 'Fertigkeiten & Ressourcen' },
  Talents:     { tab: 'hero',     icon: 'precision',       title: 'Resonanzgeflecht (Debug)' },
  Hexweaver:   { tab: 'hero',     icon: 'stormcall',       title: 'Fadenweber' },
  Gravecaller: { tab: 'hero',     icon: 'armyOfTheDead',   title: 'Echorufer' },
  Equipment:   { tab: 'hero',     icon: 'ironSkin',        title: '3D-Ausrüstungs-Vorschau' },
  Monsters:    { tab: 'monsters', host: 'monsters_sys',  icon: 'boneSpear',       title: 'Monster-Spawner & KI (System)' },
  Bosses:      { tab: 'monsters', host: 'monsters_boss', icon: 'reap',            title: 'Akt-Bosse & Rift-Wächter' },
  Performance: { tab: 'engine',   icon: 'alacrity',        title: 'Performance & Telemetrie' },
  Quality:     { tab: 'engine',   icon: 'shardstorm',      title: 'Grafikqualität' },
  'FX test':   { tab: 'engine',   icon: 'emberComet',      title: 'Partikel & VFX-Labor' },
  Audio:       { tab: 'engine',   icon: 'corpseExplosion', title: 'Audio-Synthesizer' },
  HUD:         { tab: 'engine',   icon: 'bulwarkRush',     title: 'HUD-Tester' },
};

const QUICK_AREAS = [
  { id: 'town',          name: 'Burg Hallstein',        sub: 'Zuflucht, Schmiede, Siedlungsbau', icon: 'vitality',     color: '#ead7ae' },
  { id: 'greyfields',    name: 'Die Wendelauen',        sub: 'Heimatprovinz, Ahnenhain, Haine',  icon: 'swiftness',    color: '#8ce0a8' },
  { id: 'belltower',     name: 'Der Klangturm',         sub: 'Boss: Corvin Thale',              icon: 'sunder',       color: '#d8b47c' },
  { id: 'catacombs',     name: 'Das versunkene Archiv', sub: 'Dungeon · 3 Ebenen',               icon: 'bonewake',     color: '#86c4d8', levels: [1, 2, 3] },
  { id: 'hollow',        name: 'Die Glutschächte',      sub: 'Dungeon · 2 Ebenen',               icon: 'cinderBolt',   color: '#ff965a', levels: [1, 2] },
  { id: 'ashthrone',     name: 'Die stille Station',    sub: 'Boss: Solvar · Station Wendelgrund', icon: 'heavensBreak', color: '#ffc458' },
  { id: 'uldrun',        name: 'Kristallhalle von Uldrun', sub: 'Akt III · Schwelle unter dem Stein', icon: 'heavensBreak', color: '#8fd8ff' },
  { id: 'hallgrub',      name: 'Steinbruch Hallgrub',   sub: 'Schauplatz · Erste Erbauer',       icon: 'anvilDrop',    color: '#c9b496' },
  { id: 'klause',        name: 'Ulreks Klause',         sub: 'Schauplatz · Wendelbach',          icon: 'precision',    color: '#9ecae6' },
  { id: 'welkmoor',      name: 'Das Welkmoor',          sub: 'Schauplatz · Knoten 1',            icon: 'corpseExplosion', color: '#a2c982' },
  { id: 'rabenklamm',    name: 'Die Rabenklamm',        sub: 'Schauplatz · Knoten 2',            icon: 'stormcall',    color: '#b4a5d6' },
  { id: 'huegelgraeber', name: 'Die Hügelgräber',       sub: 'Schauplatz · Knoten 3',            icon: 'boneSpear',    color: '#c7b8a1' },
  { id: 'stillfurt',     name: 'Ordenshaus Stillfurt',  sub: 'Schauplatz · Orden der Stille',    icon: 'ironSkin',     color: '#cbd6ec' },
  { id: 'stromschlund',  name: 'Der Stromschlund',      sub: 'Weltboss: Ormrath',                icon: 'heavensBreak', color: '#4fe6e0' },
  { id: 'rift',          name: 'Geflechtriss',          sub: 'Endgame-Instanz',                  icon: 'soulDrain',    color: '#c894ff' },
];

const RARITIES = [
  { id: 'common',    label: 'Gewöhnlich',  color: '#d6d2c8' },
  { id: 'magic',     label: 'Magisch',     color: '#6f9bff' },
  { id: 'rare',      label: 'Selten',      color: '#ffd54a' },
  { id: 'legendary', label: 'Legendär',    color: '#ff8e36' },
  { id: 'unique',    label: 'Einzigartig', color: '#ebd07a' },
];

const CLS_OPTS = [
  { id: 'current',     label: 'Aktuelle Klasse' },
  { id: 'any',         label: 'Alle / Neutral' },
  { id: 'ironclad',    label: 'Glutwächter' },
  { id: 'hexweaver',   label: 'Fadenweber' },
  { id: 'gravecaller', label: 'Echorufer' },
];

const SLOT_OPTS = [
  { id: 'all',       label: 'Alle Slots / Zufall' },
  { id: 'weapon1h',  label: 'Alle 1H-Waffen' },
  { id: 'weapon2h',  label: 'Alle 2H-Waffen' },
  { id: 'sword1h',   label: 'Einhandschwert' },
  { id: 'axe1h',     label: 'Einhandaxt' },
  { id: 'mace1h',    label: 'Streitkolben' },
  { id: 'dagger',    label: 'Dolch' },
  { id: 'wand',      label: 'Zauberstab' },
  { id: 'sword2h',   label: 'Zweihandschwert' },
  { id: 'axe2h',     label: 'Zweihandaxt' },
  { id: 'maul2h',    label: 'Kriegshammer' },
  { id: 'scythe',    label: 'Kriegssense' },
  { id: 'staff',     label: 'Magierstab' },
  { id: 'shield',    label: 'Schild (Off-Hand)' },
  { id: 'helm',      label: 'Helm' },
  { id: 'chest',     label: 'Brustpanzer' },
  { id: 'shoulders', label: 'Schultern' },
  { id: 'gloves',    label: 'Handschuhe' },
  { id: 'boots',     label: 'Stiefel' },
  { id: 'belt',      label: 'Gürtel' },
  { id: 'ring',      label: 'Ring' },
  { id: 'amulet',    label: 'Amulett' },
];

const PLAY_PRESETS = [
  {
    id: 'act1_start',
    title: 'Akt I · Neubeginn',
    sub: 'Stufe 1 · Hallstein · Basis-Ausstattung',
    run: () => {
      G.debug?.setLevel?.(1);
      G.debug?.teleport?.('town');
      G.ui?.toast?.('Szenario: Akt I Start (Stufe 1, Hallstein)');
    },
  },
  {
    id: 'after_bell',
    title: 'Nach Klangturm',
    sub: 'Stufe 6 · Archiv & Questakten offen · +1.000 Gold',
    run: () => {
      G.debug?.setLevel?.(6);
      ['aleitsHint', 'ashAtTheGate', 'silentBell'].forEach((q) => { if (G.quests?.rec?.(q)) G.quests.rec(q).state = 'done'; });
      G.quests?.refresh?.();
      G.character && (G.character.gold = Math.max(G.character.gold || 0, 1000));
      G.debug?.teleport?.('town');
      G.ui?.toast?.('Szenario: Nach Klangturm (Stufe 6) geladen');
    },
  },
  {
    id: 'after_station',
    title: 'Nach Stiller Station',
    sub: 'Stufe 12 · Alle 6 Schauplätze offen · +3.000 Gold',
    run: () => {
      G.debug?.setLevel?.(12);
      ['aleitsHint', 'ashAtTheGate', 'silentBell', 'beneathChapel', 'whatSleeps', 'intoHollow', 'ashKing'].forEach((q) => {
        if (G.quests?.rec?.(q)) G.quests.rec(q).state = 'done';
      });
      G.quests?.refresh?.();
      G.character && (G.character.gold = Math.max(G.character.gold || 0, 3000));
      G.debug?.teleport?.('town');
      G.ui?.toast?.('Szenario: Nach Stiller Station (Stufe 12) geladen');
    },
  },
  {
    id: 'after_oath',
    title: 'Nach Schwur · Vor Akt II',
    sub: 'Stufe 18 · Vaelith befreit · Faden offen · +8.000 Gold',
    run: () => {
      G.debug?.setLevel?.(18);
      ['aleitsHint', 'ashAtTheGate', 'silentBell', 'beneathChapel', 'whatSleeps', 'intoHollow', 'ashKing',
        'firstBuilders', 'crossingStreams', 'firstWater', 'threeNodes', 'vaelithUnbound', 'orderOfSilence', 'silentStation', 'oathAtTheSeal',
      ].forEach((q) => { if (G.quests?.rec?.(q)) G.quests.rec(q).state = 'done'; });
      G.quests?.refresh?.();
      G.debug?.openVaelith?.(true);
      G.quests?.setFlag?.('vaelithFreed', true);
      G.character && (G.character.gold = Math.max(G.character.gold || 0, 8000));
      G.debug?.teleport?.('town');
      G.ui?.toast?.('Szenario: Nach Schwur am Siegel (Stufe 18) bereit');
    },
  },
  {
    id: 'act3_uldrun',
    title: 'Akt III · Schwelle Uldrun',
    sub: 'Stufe 24 · 4 Reiche bereist · Kristallhalle offen',
    run: () => {
      G.debug?.setLevel?.(24);
      ['aleitsHint', 'ashAtTheGate', 'silentBell', 'beneathChapel', 'whatSleeps', 'intoHollow', 'ashKing',
        'firstBuilders', 'crossingStreams', 'firstWater', 'threeNodes', 'vaelithUnbound', 'orderOfSilence', 'silentStation', 'oathAtTheSeal',
        'brokenWeave', 'eightNames', 'crownListens', 'beyondTheVeil',
      ].forEach((q) => {
        if (G.quests?.rec?.(q)) G.quests.rec(q).state = 'done';
        G.unlocks?.grantForQuest?.(q, { silent: true });
      });
      G.quests?.refresh?.();
      G.debug?.openVaelith?.(true);
      G.quests?.setFlag?.('vaelithFreed', true);
      G.character && (G.character.gold = Math.max(G.character.gold || 0, 15000));
      G.debug?.teleport?.('uldrun');
      G.ui?.toast?.('Szenario: Akt III · Kristallhalle von Uldrun (Stufe 24)');
    },
  },
  {
    id: 'act4_ulrek',
    title: 'Akt IV · König unter dem Stein',
    sub: 'Stufe 28 · Uldrun offen · Ulreks Pult aktiv',
    run: () => {
      G.debug?.setLevel?.(28);
      ['aleitsHint', 'ashAtTheGate', 'silentBell', 'beneathChapel', 'whatSleeps', 'intoHollow', 'ashKing',
        'firstBuilders', 'crossingStreams', 'firstWater', 'threeNodes', 'vaelithUnbound', 'orderOfSilence', 'silentStation', 'oathAtTheSeal',
        'brokenWeave', 'eightNames', 'crownListens', 'beyondTheVeil', 'songFromTheDeep',
        'uldrunChorus', 'handUnderArdun', 'tactmasterChoir',
      ].forEach((q) => {
        if (G.quests?.rec?.(q)) G.quests.rec(q).state = 'done';
        G.unlocks?.grantForQuest?.(q, { silent: true });
      });
      G.quests?.refresh?.();
      G.debug?.openVaelith?.(true);
      G.quests?.setFlag?.('vaelithFreed', true);
      G.character && (G.character.gold = Math.max(G.character.gold || 0, 22000));
      G.debug?.teleport?.('uldrun');
      G.ui?.toast?.('Szenario: Akt IV · König unter dem Stein (Stufe 28)');
    },
  },
  {
    id: 'endgame_max',
    title: 'Endgame · Voll-Ausbau',
    sub: 'Stufe 30 · Alle Talente · Legendäres Set · +25.000 Gold',
    run: (wb) => {
      G.debug?.setLevel?.(30);
      G.debug?.learnAll?.();
      G.debug?.openVaelith?.(true);
      G.quests?.setFlag?.('vaelithFreed', true);
      G.character && (G.character.gold = Math.max(G.character.gold || 0, 25000));
      wb.classic?.forgeFullSet?.({ equip: true });
      G.ui?.toast?.('Szenario: Endgame Stufe 30 & Legendäres Set aktiv');
    },
  },
];

export class DevWorkbench {
  constructor(classicPanel) {
    this.classic = classicPanel;
    this.activeTab = 'play';
    this.docked = false;
    this.searchQuery = '';
    this.sections = new Map();
    this.secContainers = new Map();
    this.navBtns = new Map();
    this.panes = new Map();
    this.infos = [];
    this._t = 0;
    this._provinces = [];
    this._provRealm = 'all';
    this._provQuery = '';
    this._forgeCat = 'all';
    this._forgeSearch = '';
    this._cmdHistory = [];
    this._cmdIdx = -1;
  }

  init() {
    loadCSS('devWorkbench', 'src/ui/styles/devWorkbench.css?v=1');

    this.el = el('div', { id: 'dev-wb', class: 'wb interactive hidden' });
    this._buildHeader();
    this._buildLayout();

    // Register as independent UI panel alongside classic 'dev'
    G.ui.register('devWorkbench', {
      el: this.el,
      modal: false,
      update: (dt) => this.update(dt),
      onOpen: () => {
        this._refreshDynamicViews();
        this._refreshUnlocksAndRoutes?.();
      },
      onClose: () => {
        hideItemTooltip();
      },
    });

    // Inject subtle switch button into classic DevPanel header so both can be compared in 1 click
    this._injectClassicSwitch();

    // Mirror future G.dev calls to BOTH classic DevPanel and this DevWorkbench
    this._wrapDevAPI();

    // Mirror sections already built inside classic._builtins()
    this._importBuiltins();
  }

  _injectClassicSwitch() {
    const tools = this.classic?.el?.querySelector('.dev-header-tools');
    if (!tools || tools.querySelector('.wb-switch-pill')) return;
    const btn = el('button', {
      class: 'wb-switch-pill',
      title: 'Zur neuen Test-Werkbank wechseln (vergleichen)',
      text: '⇄ Neue Werkbank',
      onclick: () => this.switchTo('workbench'),
    });
    tools.insertBefore(btn, tools.firstChild);
  }

  switchTo(mode) {
    const target = mode === 'classic' ? 'dev' : 'devWorkbench';
    const other = mode === 'classic' ? 'devWorkbench' : 'dev';
    setPreferredDevPanel(mode);
    if (G.ui.isOpen(other)) G.ui.close(other);
    if (!G.ui.isOpen(target)) G.ui.open(target);
  }

  _wrapDevAPI() {
    const base = G.dev;
    if (!base) return;
    const wb = this;
    const proxy = {
      addSection(name) {
        const cSec = base.addSection(name);
        const wSec = wb.section(name);
        return { __dual: true, c: cSec, w: wSec, name };
      },
      addButton(s, label, fn) {
        const cBtn = base.addButton(s?.__dual ? s.c : s, label, fn);
        wb.button(s?.__dual ? s.w : s, label, fn);
        return cBtn;
      },
      addSlider(s, label, o, fn) {
        const cSl = base.addSlider(s?.__dual ? s.c : s, label, o, fn);
        wb.slider(s?.__dual ? s.w : s, label, o, fn);
        return cSl;
      },
      addToggle(s, label, get, set) {
        const cTg = base.addToggle(s?.__dual ? s.c : s, label, get, set);
        wb.toggle(s?.__dual ? s.w : s, label, get, set);
        return cTg;
      },
      addSelect(s, label, opts, fn) {
        const cSel = base.addSelect(s?.__dual ? s.c : s, label, opts, fn);
        wb.select(s?.__dual ? s.w : s, label, opts, fn);
        return cSel;
      },
      addInfo(s, fn) {
        const cInf = base.addInfo(s?.__dual ? s.c : s, fn);
        wb.info(s?.__dual ? s.w : s, fn);
        return cInf;
      },
      giveItem: (opts) => base.giveItem(opts),
      panel: base.panel,
      workbench: wb,
    };
    G.dev = proxy;
  }

  _importBuiltins() {
    // Performance + Graph
    const perf = this.section('Performance');
    this.graph = el('canvas', { class: 'wb-graph', width: 460, height: 82 });
    perf.body.appendChild(this.graph);
    this.info(perf, () => {
      const s = G.loop?.stats, r = G.engine?.info?.(), l = G.lights?.info?.(), f = G.fx?.info?.();
      if (!s || !r) return 'Engine initialisiert …';
      return `FPS ${s.fps.toFixed(1)} · Frame ${s.frameMs.toFixed(1)} ms (Worst ${s.worstMs.toFixed(1)} ms) · Update ${s.cpuUpdate.toFixed(2)} ms · Render ${s.cpuRender.toFixed(2)} ms\n`
        + `Draw Calls ${r.calls} · Tris ${(r.tris / 1000).toFixed(0)}k · Shader ${r.programs} · Lichter ${l?.used ?? 0}/${l?.pool ?? 0} · Partikel ${f?.particles ?? 0}`;
    });
    this.toggle(perf, 'FPS im HUD anzeigen', () => G.settings.get('showFps'), (v) => G.settings.set('showFps', v));

    const qual = this.section('Quality');
    qual.body.appendChild(segmented(
      [{ value: 'low', label: 'Niedrig' }, { value: 'medium', label: 'Mittel' }, { value: 'high', label: 'Hoch' }],
      () => G.quality.name,
      (v) => G.debug.setQuality(v),
    ));

    const pl = this.section('Player');
    this.toggle(pl, 'God-Mode', () => !!G.player?.god, (v) => G.debug.god(v));
    this.levelSlider = this.slider(pl, 'Helden-Stufe', { min: 1, max: 30, step: 1, value: 1 }, (v) => G.debug.setLevel(v));
    this.toggle(pl, 'WASD-Steuerung', () => G.settings.get('wasd'), (v) => G.settings.set('wasd', v));

    this.tpSec = this.section('Teleport');
    this.tpBody = el('div', { class: 'wb-row', style: 'width:100%' });
    this.tpSec.body.appendChild(this.tpBody);
    this.info(this.tpSec, () => {
      const p = G.player;
      return p ? `Gebiet: ${G.world?.id || '-'} · Position: ${p.pos.x.toFixed(1)}, ${p.pos.z.toFixed(1)}` : '';
    });

    const fx = this.section('FX test');
    let preset = 'sparks';
    const presets = Object.keys(G.fx?.particles?.presets || { sparks: 1 });
    this.select(fx, 'Partikel-Preset', presets, (v) => { preset = v; });
    const at = () => G.player?.pos || { x: 0, z: 0 };
    this.button(fx, 'Burst', () => G.fx.burst(preset, at().x, 1, at().z));
    this.button(fx, 'Telegraph', () => G.fx.telegraph('cone', { x: at().x, z: at().z, r: 6, dir: G.player.rot, angle: 1.4, delay: 1.2 }));
    this.button(fx, 'Ring', () => G.fx.ring(at().x, at().z, 0xffc070, 6, 0.6));
    this.button(fx, 'Beam', () => { const b = G.fx.beam(at().x + 2, at().z, 0xff8a2a, { light: true }); setTimeout(() => b.remove(), 4000); });
    this.button(fx, 'Decals', () => { G.fx.decal('blood', at().x + 1.5, at().z); G.fx.decal('scorch', at().x - 1.5, at().z); G.fx.decal('crack', at().x, at().z + 2); });
    this.button(fx, 'Trümmer', () => G.fx.debris('stone', at().x, 1, at().z, { strength: 6, count: 14 }));
    this.button(fx, 'Schadenszahlen', () => { G.fx.damageNumber(at().x, 2, at().z, 180, { element: 'fire' }); G.fx.damageNumber(at().x, 2.3, at().z, 512, { crit: true }); });
    this.button(fx, 'Shake', () => G.cam.shake(0.6, 0.5));
    this.button(fx, 'Hit-Stop', () => G.time.hitStop(0.12));
    this.button(fx, 'Slow-Mo', () => G.time.slowMo(0.25, 1.5));
  }

  // ===========================================================================
  // HEADER & SIDEBAR LAYOUT
  // ===========================================================================
  _buildHeader() {
    this.liveStrip = el('span', { class: 'wb-live-strip', text: 'Bereit' });

    const searchInput = el('input', {
      type: 'text',
      placeholder: 'Werkzeug oder Sektion suchen …',
      oninput: (e) => this._onSearch(e.target.value),
    });
    const clrBtn = el('button', {
      class: 'wb-search-clr',
      title: 'Suche leeren',
      text: '✕',
      onclick: () => { searchInput.value = ''; this._onSearch(''); },
    });
    this.searchWrap = el('div', { class: 'wb-search' }, searchInput, clrBtn);

    this.godBtn = el('button', {
      class: 'wb-btn sm',
      title: 'Unverwundbarkeit umschalten',
      text: 'God-Mode',
      onclick: () => {
        const on = G.debug?.god?.(!G.player?.god);
        this._syncHeaderPills();
        G.ui?.toast?.(`God-Mode: ${on ? 'AKTIV' : 'AUS'}`);
      },
    });

    this.peaceBtn = el('button', {
      class: 'wb-btn sm',
      title: 'Friedlicher Modus (keine Gegner-Aggro)',
      text: 'Friedlich',
      onclick: () => {
        const on = G.debug?.peaceful?.(!G.monsters?.peaceful);
        this._syncHeaderPills();
        G.ui?.toast?.(`Friedlicher Modus: ${on ? 'AKTIV' : 'AUS'}`);
      },
    });

    const healBtn = el('button', {
      class: 'wb-btn sm ok',
      title: 'Leben, Ressource & Cooldowns sofort auffüllen',
      text: 'Voll heilen',
      onclick: () => {
        if (G.player) { G.player.hp = G.player.maxHp; G.debug?.fillResource?.(1); G.debug?.resetCooldowns?.(); }
        G.ui?.toast?.('Leben, Ressource und Abklingzeiten aufgefüllt');
      },
    });

    const switchBtn = el('button', {
      class: 'wb-btn sm ghost',
      title: 'Zum klassischen F2-Panel wechseln (Vergleich)',
      text: '⇄ Klassik-Panel',
      onclick: () => this.switchTo('classic'),
    });

    this.dockBtn = el('button', {
      class: 'wb-btn sm ghost',
      title: 'Zwischen zentrierter Ansicht und rechtem Dock wechseln',
      text: '◫ Dock',
      onclick: () => this.toggleDockMode(),
    });

    const adminBtn = el('button', {
      class: 'wb-btn sm ghost',
      title: 'Große Verwaltung öffnen (F9)',
      text: 'Verwaltung [F9]',
      onclick: () => { G.ui.close('devWorkbench'); G.admin?.toggle?.(true); },
    });

    const closeBtn = el('button', {
      class: 'wb-btn sm danger',
      title: 'Schließen (F2)',
      text: '✕ [F2]',
      onclick: () => G.ui.close('devWorkbench'),
    });

    this.el.appendChild(el('div', { class: 'wb-hdr' },
      el('div', { class: 'wb-brand' },
        el('div', { class: 'wb-crest', text: 'EW' }),
        el('div', { class: 'wb-brand-text' },
          el('b', { text: 'Emberwild · Test-Werkbank' }),
          this.liveStrip,
        ),
      ),
      el('div', { class: 'wb-hdr-tools' },
        this.searchWrap,
        this.godBtn,
        this.peaceBtn,
        healBtn,
        switchBtn,
        this.dockBtn,
        adminBtn,
        closeBtn,
      ),
    ));
  }

  _buildLayout() {
    const side = el('nav', { class: 'wb-side' });
    this.main = el('div', { class: 'wb-main' });

    for (const grp of NAV_GROUPS) {
      side.appendChild(el('div', { class: 'wb-side-cat', text: grp.cat }));
      for (const item of grp.items) {
        const navBtn = el('button', {
          type: 'button',
          class: 'wb-nav' + (item.id === this.activeTab ? ' active' : ''),
          onclick: () => this.switchTab(item.id),
        },
          el('img', { src: iconURL(item.icon, 36), alt: '' }),
          el('span', { text: item.label }),
        );
        this.navBtns.set(item.id, navBtn);
        side.appendChild(navBtn);

        const pane = el('section', { class: 'wb-pane' + (item.id === this.activeTab ? ' active' : '') });
        pane.appendChild(el('div', { class: 'wb-pane-hdr' },
          el('h2', { text: item.label }),
          el('p', { text: item.desc }),
        ));

        this._populatePane(item.id, pane);

        const secGrid = el('div', { class: 'wb-cols-2' });
        pane.appendChild(secGrid);
        this.secContainers.set(item.id, secGrid);
        this.panes.set(item.id, pane);
        this.main.appendChild(pane);
      }
    }

    side.appendChild(el('div', { class: 'wb-side-foot' },
      el('button', { class: 'wb-btn sm ghost', text: 'Inventar [I]', onclick: () => G.ui.toggle('inventory') }),
      el('button', { class: 'wb-btn sm ghost', text: 'Chronik [J]', onclick: () => G.ui.toggle('quests') }),
      el('button', { class: 'wb-btn sm ghost', text: 'Karte [M]', onclick: () => G.ui.toggle('worldMap') }),
      el('button', { class: 'wb-btn sm ok', text: 'Speichern', onclick: () => { G.save?.write?.('workbench', { immediate: true }); G.ui?.toast?.('Spielstand gespeichert'); } }),
    ));

    this.el.appendChild(el('div', { class: 'wb-body' }, side, this.main));
  }

  switchTab(tabId) {
    if (!this.panes.has(tabId)) return;
    this.activeTab = tabId;
    hideItemTooltip();
    for (const [id, b] of this.navBtns) b.classList.toggle('active', id === tabId);
    for (const [id, p] of this.panes) p.classList.toggle('active', id === tabId);
    if (tabId === 'items') this._renderForgeCatalog();
    if (tabId === 'quests') this._refreshQuestsPane();
    if (tabId === 'world') this._refreshWorldPane();
    if (tabId === 'engine') this._renderRulesCard();
    if (tabId === 'diag') this._refreshDiagPane();
  }

  toggleDockMode() {
    this.docked = !this.docked;
    this.el.classList.toggle('wb-docked', this.docked);
    this.dockBtn.textContent = this.docked ? '⛶ Groß' : '◫ Dock';
    hideItemTooltip();
  }

  _onSearch(raw) {
    this.searchQuery = (raw || '').trim().toLowerCase();
    this.searchWrap.classList.toggle('has-val', this.searchQuery.length > 0);
    if (!this.searchQuery) {
      for (const s of this.sections.values()) s.classList.remove('search-hidden');
      return;
    }
    let activeMatch = false;
    let firstTab = null;
    for (const s of this.sections.values()) {
      const hay = `${s._name} ${s._title} ${s.body.textContent}`.toLowerCase();
      const ok = hay.includes(this.searchQuery);
      s.classList.toggle('search-hidden', !ok);
      if (ok) {
        s.classList.remove('closed');
        if (s._tab === this.activeTab) activeMatch = true;
        if (!firstTab) firstTab = s._tab;
      }
    }
    if (!activeMatch && firstTab) this.switchTab(firstTab);
  }

  // ===========================================================================
  // WORKSPACE BUILDERS
  // ===========================================================================
  _populatePane(id, pane) {
    if (id === 'play') this._buildPlayPane(pane);
    else if (id === 'quests') this._buildQuestsPane(pane);
    else if (id === 'world') this._buildWorldPane(pane);
    else if (id === 'items') this._buildItemsPane(pane);
    else if (id === 'monsters') this._buildMonstersPane(pane);
    else if (id === 'engine') this._buildEnginePane(pane);
    else if (id === 'diag') this._buildDiagPane(pane);
  }

  // ── 1. PLAYTHROUGH & HELD ─────────────────────────────────────────────────
  _buildPlayPane(pane) {
    const presets = el('div', { class: 'wb-presets' });
    for (const p of PLAY_PRESETS) {
      presets.appendChild(el('button', {
        type: 'button',
        class: 'wb-preset',
        onclick: () => p.run(this),
      }, el('b', { text: p.title }), el('small', { text: p.sub })));
    }
    pane.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-card-hdr' },
        el('h3', { text: 'Playthrough-Szenarien (1-Klick-Sprung)' }),
        el('small', { text: 'Setzt Stufe, Queststand und Gold passend zum Testabschnitt' }),
      ),
      presets,
    ));

    pane.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-card-hdr' },
        el('h3', { text: 'Held, Resonanzgeflecht & Kamera' }),
        el('small', { text: 'Sofort-Werkzeuge zum Durchspielen' }),
      ),
      el('div', { class: 'wb-row' },
        el('button', { class: 'wb-btn main', text: '+1 Stufe', onclick: () => G.debug?.setLevel?.(Math.min(30, (G.player?.level || 1) + 1)) }),
        el('button', { class: 'wb-btn', text: '+5 Stufen', onclick: () => G.debug?.setLevel?.(Math.min(30, (G.player?.level || 1) + 5)) }),
        el('button', { class: 'wb-btn warn', text: 'Stufe 30 (Max)', onclick: () => G.debug?.setLevel?.(30) }),
        el('button', { class: 'wb-btn', text: '+5 Geflecht-Punkte', onclick: () => { const pts = G.debug?.talentPoints?.(5); G.ui?.toast?.(`Geflecht-Punkte: ${pts}`); } }),
        el('button', { class: 'wb-btn', text: 'Vaeliths Faden öffnen', onclick: () => { G.debug?.openVaelith?.(true); G.ui?.toast?.('Vaeliths Faden im Resonanzgeflecht geöffnet'); } }),
        el('button', { class: 'wb-btn', text: 'Alle Talente lernen', onclick: () => { G.debug?.learnAll?.(); G.ui?.toast?.('Alle Knoten des Pfads gelernt'); } }),
        el('button', { class: 'wb-btn ghost', text: 'Talente zurücksetzen', onclick: () => { G.debug?.respec?.(); G.ui?.toast?.('Resonanzgeflecht zurückgesetzt'); } }),
      ),
      el('div', { class: 'wb-row' },
        el('button', { class: 'wb-btn', text: 'Ansicht: Isometrie', onclick: () => G.cam?.setView?.('iso') }),
        el('button', { class: 'wb-btn', text: 'Ansicht: Third-Person', onclick: () => G.cam?.setView?.('third') }),
        el('button', { class: 'wb-btn ghost', text: 'Geflecht öffnen [N]', onclick: () => G.ui?.open?.('talents') }),
        el('button', { class: 'wb-btn ghost', text: 'Neu: Glutwächter', onclick: () => G.debug?.newCharacter?.('ironclad') }),
        el('button', { class: 'wb-btn ghost', text: 'Neu: Fadenweber', onclick: () => G.debug?.newCharacter?.('hexweaver') }),
        el('button', { class: 'wb-btn ghost', text: 'Neu: Echorufer', onclick: () => G.debug?.newCharacter?.('gravecaller') }),
      ),
    ));
  }

  // ── 2. QUESTS, AKTEN & FÄDEN ──────────────────────────────────────────────
  _buildQuestsPane(pane) {
    this.packsTableWrap = el('div', { class: 'wb-tbl-wrap' });
    pane.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-card-hdr' },
        el('h3', { text: `Questakten (${PACKS.length})` }),
        el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn sm', text: 'Aktualisieren', onclick: () => this._refreshQuestsPane() }),
          el('button', { class: 'wb-btn sm ghost', text: 'Chronik [J]', onclick: () => G.ui?.open?.('quests') }),
        ),
      ),
      this.packsTableWrap,
    ));

    this.bondsBox = el('div', { class: 'wb-row' });
    this.threadsBox = el('div', { class: 'wb-tbl-wrap' });
    pane.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-card-hdr' },
        el('h3', { text: 'Ansehen (Fraktionen) & Die 5 großen Fäden' }),
        el('small', { text: 'Direkte Steuerung für Erzählungen & Faden-Fortschritt' }),
      ),
      this.bondsBox,
      this.threadsBox,
    ));
  }

  _refreshQuestsPane() {
    if (!this.packsTableWrap) return;
    // 1. Questakten
    clear(this.packsTableWrap);
    const tbl = el('table', { class: 'wb-tbl' },
      el('thead', {}, el('tr', {},
        el('th', { text: 'Akte' }),
        el('th', { text: 'Status' }),
        el('th', { text: 'Abschnitt / Ausgang' }),
        el('th', { text: 'Aktionen' }),
      )),
    );
    const tb = el('tbody');
    for (const q of PACKS) {
      const st = G.quests?.state?.(q.id) || 'locked';
      const rec = G.quests?.rec?.(q.id);
      const tagCls = st === 'done' ? 'ok' : st === 'active' ? 'ember' : st === 'available' ? 'warn' : '';
      tb.appendChild(el('tr', {},
        el('td', {}, el('b', { text: q.title.de }), el('div', { style: 'font-size:11px;color:var(--wb-muted)', text: `${q.id} · Stufe ${q.level} · ${q.start}` })),
        el('td', {}, el('span', { class: `wb-tag ${tagCls}`, text: st })),
        el('td', { text: rec?.ending ? `Ausgang: ${rec.ending}` : (rec?.at || '—') }),
        el('td', {}, el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn sm main', text: 'Starten', onclick: () => { G.debug?.packs?.start?.(q.id); this._refreshQuestsPane(); } }),
          el('button', { class: 'wb-btn sm', text: 'Weiter', disabled: st !== 'active', onclick: () => { G.debug?.packs?.skip?.(q.id); this._refreshQuestsPane(); } }),
          el('button', { class: 'wb-btn sm danger', text: 'Reset', onclick: () => { G.debug?.packs?.reset?.(q.id); this._refreshQuestsPane(); } }),
        )),
      ));
    }
    tbl.appendChild(tb);
    this.packsTableWrap.appendChild(tbl);

    // 2. Bonds
    clear(this.bondsBox);
    const sd = G.sagas?.data;
    if (sd) {
      for (const [k, label] of Object.entries(BONDS)) {
        const val = sd.bonds?.[k] || 0;
        this.bondsBox.appendChild(el('div', { class: 'wb-row', style: 'background:var(--wb-bg3);padding:5px 9px;border-radius:4px;border:1px solid var(--wb-line)' },
          el('span', { text: `${label}: ` }),
          el('b', { style: 'min-width:22px;text-align:center;color:var(--wb-gold-hi)', text: String(val) }),
          el('button', { class: 'wb-btn sm', text: '−', onclick: () => { sd.bonds[k] = Math.max(-10, val - 1); this._refreshQuestsPane(); } }),
          el('button', { class: 'wb-btn sm', text: '+', onclick: () => { sd.bonds[k] = Math.min(10, val + 1); this._refreshQuestsPane(); } }),
        ));
      }
    }

    // 3. Threads
    clear(this.threadsBox);
    const tt = el('table', { class: 'wb-tbl' },
      el('thead', {}, el('tr', {},
        el('th', { text: 'Faden' }),
        el('th', { text: 'Bruchstücke' }),
        el('th', { text: 'Aktionen' }),
      )),
    );
    const ttb = el('tbody');
    for (const [id, th] of Object.entries(THREADS)) {
      const n = sd?.threads?.[id] || 0;
      const of = th.fragments.length;
      ttb.appendChild(el('tr', {},
        el('td', {}, el('b', { text: th.title }), el('div', { style: 'font-size:11px;color:var(--wb-muted)', text: `thread:${id} · Slot: ${th.slot}` })),
        el('td', {}, el('span', { class: `wb-tag ${n >= of ? 'ok' : n > 0 ? 'warn' : ''}`, text: `${n} / ${of}` })),
        el('td', {}, el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn sm', text: '+1 Bruchstück', disabled: !sd || n >= of, onclick: () => {
            const frag = nextFragment(sd.threads, id);
            if (frag) { sd.threads[frag.thread] = frag.n; sd.frags.push({ thread: frag.thread, n: frag.n }); G.ui?.toast?.(`Bruchstück: ${frag.title}`); }
            this._refreshQuestsPane();
          } }),
          el('button', { class: 'wb-btn sm danger', text: '0', disabled: !sd || n === 0, onclick: () => { sd.threads[id] = 0; this._refreshQuestsPane(); } }),
        )),
      ));
    }
    tt.appendChild(ttb);
    this.threadsBox.appendChild(tt);
  }

  // ── 3. WELT, PROVINZEN & SIEDLUNG ─────────────────────────────────────────
  _buildWorldPane(pane) {
    // 1. All 13 areas
    const areaGrid = el('div', { class: 'wb-areas' });
    for (const a of QUICK_AREAS) {
      const floors = a.levels
        ? el('div', { class: 'wb-area-floors' }, a.levels.map((lvl) => el('button', {
            class: 'wb-btn sm',
            text: `E${lvl}`,
            onclick: (e) => { e.stopPropagation(); G.debug?.teleport?.(a.id, { level: lvl }); },
          })))
        : null;
      areaGrid.appendChild(el('div', { class: 'wb-area', onclick: () => G.debug?.teleport?.(a.id) },
        el('img', { src: iconURL(a.icon, 40), alt: '' }),
        el('div', {}, el('b', { style: { color: a.color }, text: a.name }), el('small', { text: a.sub }), floors),
      ));
    }
    pane.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-card-hdr' }, el('h3', { text: 'Schauplätze, Dungeons & Akt-I–III-Orte' }), el('small', { text: 'Direkt-Teleport ohne Wartezeit' })),
      areaGrid,
    ));

    // 1b. Freischaltungen & Akt-III-Zielprovinzen
    const unlockChips = el('div', { class: 'wb-chips' });
    const renderUnlockChips = () => {
      clear(unlockChips);
      for (const def of Object.values(UNLOCK_DEFS)) {
        if (def.starter) continue;
        const on = G.unlocks?.has?.(def.id);
        unlockChips.appendChild(el('button', {
          type: 'button',
          class: `wb-chip${on ? ' on' : ''}`,
          title: def.hint,
          text: `${on ? '✓ ' : ''}${def.name}`,
          onclick: () => {
            if (G.unlocks?.has?.(def.id)) G.unlocks.revoke(def.id);
            else G.unlocks?.grant?.(def.id);
            renderUnlockChips();
          },
        }));
      }
    };
    renderUnlockChips();

    const routeRow = el('div', { class: 'wb-row' });
    const renderRouteRow = () => {
      clear(routeRow);
      for (const key of Object.keys(QUEST_ROUTE_SPECS)) {
        const tgt = getQuestProvince(key);
        routeRow.appendChild(el('button', {
          class: 'wb-btn sm',
          text: tgt ? `${key}: ${tgt.fullName}` : `${key}: (neu zuweisen)`,
          onclick: async () => {
            await ensureAllAct3Targets();
            const t = getQuestProvince(key);
            const p = t ? provinceById(t.pid) : null;
            if (p) G.world?.load?.('province', { province: p, seed: String(p.id * 8941 + 103), force: true });
            else G.ui?.toast?.('Weltmanifest wird geladen – bitte kurz erneut klicken.');
            renderRouteRow();
          },
        }));
      }
    };
    renderRouteRow();
    this._refreshUnlocksAndRoutes = () => { renderUnlockChips(); renderRouteRow(); };

    pane.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-card-hdr' },
        el('h3', { text: 'Freischaltungen & Akt-III-Weltreise' }),
        el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn sm main', text: 'Alle freischalten (Admin)', onclick: () => { G.unlocks?.setAll?.(true); renderUnlockChips(); G.ui?.toast?.('Alle Baugebiete, Kategorien & Rezepte freigeschaltet'); } }),
          el('button', { class: 'wb-btn sm ghost', text: 'Admin-Override aus', onclick: () => { G.unlocks?.setAll?.(false); renderUnlockChips(); G.ui?.toast?.('Normale Quest-Freischaltungen aktiv'); } }),
        ),
      ),
      unlockChips,
      el('div', { class: 'wb-row', style: 'padding-top:6px;border-top:1px solid var(--wb-line)' },
        el('small', { text: 'Akt-III-Zielprovinzen:' }),
        routeRow,
      ),
    ));

    // 2. Province jump
    const realmSel = el('select', { class: 'wb-select', onchange: (e) => { this._provRealm = e.target.value; this._renderProvinces(); } },
      el('option', { value: 'all', text: 'Alle offenen Reiche' }),
      el('option', { value: '1', text: 'Brannmark' }),
      el('option', { value: '3', text: 'Malsken' }),
      el('option', { value: '4', text: 'Stille Lande' }),
      el('option', { value: '6', text: 'Mondrach' }),
    );
    const provInp = el('input', {
      class: 'wb-input',
      type: 'text',
      placeholder: 'Provinz oder Ort suchen …',
      oninput: (e) => { this._provQuery = e.target.value.trim().toLowerCase(); this._renderProvinces(); },
    });
    const ringBtn = el('button', {
      class: 'wb-btn sm ok',
      text: 'Aktuellen Provinzknoten klingen lassen',
      onclick: () => {
        const pid = G.playerZone?.id || G.character?.playerZone?.id;
        if (!pid) { G.ui?.toast?.('Du bist gerade nicht in einer Provinz.'); return; }
        G.character.nodes = G.character.nodes || {};
        G.character.nodes[pid] = 'ringing';
        G.events?.emit?.('node:rung', { provinceId: pid });
        G.ui?.toast?.(`Knoten von Provinz #${pid} klingt jetzt`);
        this._renderProvinces();
      },
    });
    this.provTableWrap = el('div', { class: 'wb-tbl-wrap', style: 'max-height:220px' });
    pane.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-card-hdr' },
        el('h3', { text: 'Provinz-Sprung (Ardun)' }),
        el('div', { class: 'wb-row' }, realmSel, provInp, ringBtn),
      ),
      this.provTableWrap,
    ));

    // 3. Time, Nature & Settlement
    const spawnPlant = (assetId, label) => {
      const p = G.player;
      if (!p || !G.nature) return;
      G.nature.spawnAsset(assetId, p.pos.x + Math.sin(p.rot) * 3, p.pos.z + Math.cos(p.rot) * 3, { growAnim: true, dur: 0.7 });
      G.ui?.toast?.(`${label} gepflanzt`);
    };

    pane.appendChild(el('div', { class: 'wb-cols-2' },
      el('div', { class: 'wb-card' },
        el('div', { class: 'wb-card-hdr' }, el('h3', { text: 'Tageszeit, Dorf & Natur' })),
        el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn sm', text: 'Morgen', onclick: () => G.npcs?.clock?.setPhase?.('morning', true) }),
          el('button', { class: 'wb-btn sm', text: 'Mittag', onclick: () => G.npcs?.clock?.setPhase?.('midday', true) }),
          el('button', { class: 'wb-btn sm', text: 'Abend', onclick: () => G.npcs?.clock?.setPhase?.('evening', true) }),
          el('button', { class: 'wb-btn sm', text: 'Nacht', onclick: () => G.npcs?.clock?.setPhase?.('night', true) }),
          el('button', { class: 'wb-btn sm ok', text: 'Dorf-Festmahl (100%)', onclick: () => {
            for (const n of G.npcs?.list || []) if (n.ai) Object.assign(n.ai, { energy: 100, warmth: 100, hunger: 100, social: 100 });
            G.ui?.toast?.('Alle Bewohner-Bedürfnisse auf 100 %');
          } }),
        ),
        el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn sm ok', text: 'Nächsten Hain heilen', onclick: () => { const g = G.nature?.getNearestCorruptedGrove?.(999); if (g) G.nature.healGrove(g.id); else G.ui?.toast?.('Alle Haine blühen bereits'); } }),
          el('button', { class: 'wb-btn sm ok', text: 'Alle Haine heilen', onclick: () => G.nature?.healAllGroves?.() }),
          el('button', { class: 'wb-btn sm danger', text: 'Haine zurücksetzen', onclick: () => G.nature?.resetAllGroves?.() }),
          el('button', { class: 'wb-btn sm', text: 'Birke', onclick: () => spawnPlant('birch_1', 'Silber-Birke') }),
          el('button', { class: 'wb-btn sm', text: 'Eiche', onclick: () => spawnPlant('oak_1', 'Sommereiche') }),
          el('button', { class: 'wb-btn sm', text: 'Wildblumen', onclick: () => spawnPlant('flowers_a', 'Wildblumen') }),
        ),
      ),
      el('div', { class: 'wb-card' },
        el('div', { class: 'wb-card-hdr' }, el('h3', { text: 'Hallstein · Siedlungsbau' })),
        el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn sm main', text: 'Bau-Ansicht [V]', onclick: () => {
            if (G.world?.id !== 'town') { G.ui?.toast?.('Reise zuerst nach Hallstein.'); return; }
            G.ui.close('devWorkbench');
            G.settlement?.setCrownMode?.(true);
          } }),
          el('button', { class: 'wb-btn sm ok', text: '+500 Alle Rohstoffe', onclick: () => { G.settlement?.addResources?.({ wood: 500, stone: 500, iron: 500, essence: 500, gold: 1000 }); G.ui?.toast?.('+500 Rohstoffe & +1.000 Gold'); } }),
          el('button', { class: 'wb-btn sm warn', text: 'Alle 8 Gebäude Max', onclick: () => G.settlement?.buildAllMax?.() }),
          el('button', { class: 'wb-btn sm danger', text: 'Gebäude Reset', onclick: () => G.settlement?.resetAllBuildings?.() }),
        ),
        el('div', { class: 'wb-row' },
          ['lumber_mill:Sägewerk', 'mason_guild:Steinmetz', 'druid_sanctuary:Heilgarten', 'royal_stables:Gestüt',
            'arcane_forge:Schmiede', 'watch_bastion:Bastion', 'grand_tavern:Gasthaus', 'ember_monument:Monument'].map((s) => {
            const [id, lbl] = s.split(':');
            return el('button', { class: 'wb-btn sm ghost', text: `${lbl} +1`, onclick: () => G.settlement?.buildOrUpgrade?.(id, true) });
          }),
        ),
      ),
    ));

    // ---- Bewohner-KI & Arbeitsplatz-Inspektor (Hallstein Living Minds)
    this._npcMindSel = el('select', { class: 'wb-select', onchange: () => this._renderNpcMindInfo() });
    this._npcMindBody = el('div', { class: 'wb-kv', style: { marginTop: '8px', whiteSpace: 'pre-wrap', fontSize: '12px', lineHeight: '1.45', color: '#e6d8be' } });
    pane.appendChild(el('div', { class: 'wb-card', style: { marginTop: '10px' } },
      el('div', { class: 'wb-card-hdr' }, el('h3', { text: 'Hallstein · Bewohner-KI, Gedächtnis & Arbeitsplätze' })),
      el('div', { class: 'wb-row' },
        this._npcMindSel,
        el('button', { class: 'wb-btn sm main', text: 'Sockets (3D) ein/aus', onclick: () => {
          const on = poiRegistry.toggleDebugMarkers(TOWN_POIS);
          G.ui?.toast?.(on ? '3D Arbeitsplatz-Sockets sichtbar (Grün = Frei, Orange = Reserviert)' : '3D Arbeitsplatz-Sockets ausgeblendet');
        } }),
        el('button', { class: 'wb-btn sm', text: 'Sockets kalibrieren', onclick: () => {
          poiRegistry.syncAll(TOWN_POIS);
          G.ui?.toast?.('Alle Arbeitsplätze an 3D-Gebäuden neu ausgerichtet');
          this._renderNpcMindInfo();
        } }),
        el('button', { class: 'wb-btn sm ok', text: '+20 Zuneigung', onclick: () => {
          const id = this._npcMindSel.value;
          if (!id) return;
          npcSocial.adjustPlayerBond(id, { affinity: 20, trust: 10, respect: 10 });
          this._renderNpcMindInfo();
        } }),
        el('button', { class: 'wb-btn sm', text: 'Gerücht teilen', onclick: () => {
          const id = this._npcMindSel.value;
          if (!id) return;
          npcMemory.remember(id, { type: 'quest_heroics', subject: 'test_rumor', weight: 6, sentiment: 0.85, text: 'Hat den Schatten am Nordtor allein zurückgeschlagen!', tags: ['heroic', 'gossip'] });
          this._renderNpcMindInfo();
          G.ui?.toast?.('Erinnerung & Gerücht eingetragen');
        } }),
        el('button', { class: 'wb-btn sm', text: '2-NPC-Gespräch', onclick: () => {
          const list = (G.npcs?.list || []).filter((n) => n.ai && !n.talking && !n.moving);
          if (list.length >= 2) {
            const a = list.find((n) => n.id === this._npcMindSel.value) || list[0];
            const b = list.find((n) => n !== a);
            if (npcDialogue.startConversation(a, b)) G.ui?.toast?.(`Gespräch gestartet: ${a.name} ↔ ${b.name}`);
          } else G.ui?.toast?.('Mindestens 2 freie Bewohner in Hallstein nötig.');
        } }),
      ),
      this._npcMindBody,
    ));
  }

  _renderNpcMindInfo() {
    if (!this._npcMindSel || !this._npcMindBody) return;
    const npcs = (G.npcs?.list || []).filter((n) => n.ai);
    const prev = this._npcMindSel.value;
    clear(this._npcMindSel);
    for (const n of npcs) {
      this._npcMindSel.appendChild(el('option', { value: n.id, text: `${n.name} (${n.id})` }));
    }
    if (prev && npcs.some((n) => n.id === prev)) this._npcMindSel.value = prev;
    const cur = npcs.find((n) => n.id === this._npcMindSel.value) || npcs[0];
    if (!cur) {
      this._npcMindBody.textContent = 'Reise nach Hallstein, um das Gedächtnis und die Beziehungen der Bewohner live zu prüfen.';
      return;
    }
    const p = getPersonality(cur.id);
    const bond = npcSocial.getPlayerBond(cur.id);
    const rank = npcSocial.getRank(bond.affinity);
    const ties = npcSocial.getTopNpcTies(cur.id, 4);
    const mems = npcMemory.getAll(cur.id).slice(0, 5);
    const lines = [
      `Aufgabe: ${cur.ai.taskLabel || '—'}  |  Socket: ${cur.ai.targetPoiKey || '—'}`,
      `Beziehung zum Spieler: ${rank.label} (Zuneigung ${bond.affinity}, Vertrauen ${bond.trust}, Respekt ${bond.respect})`,
      `Persönlichkeit: Fleiß ${p.diligence} · Geselligkeit ${p.sociability} · Neugier ${p.curiosity} · Mut ${p.courage} · Typ: ${p.chronotype}`,
      `Angewohnheit: ${p.habit}`,
      `Dorf-Bindungen: ${ties.length ? ties.map((t) => `${t.name} (${t.affinity >= 0 ? '+' : ''}${t.affinity} · ${t.label})`).join(' | ') : 'Keine'}`,
      `Gedächtnis (${mems.length}): ${mems.length ? '\n  • ' + mems.map((m) => `[Tag ${m.day}${m.hearsay ? ' · Gerücht' : ''}] ${m.text}`).join('\n  • ') : 'Noch keine Einträge'}`,
    ];
    this._npcMindBody.textContent = lines.join('\n');
  }

  async _refreshWorldPane() {
    this._refreshTeleportList();
    if (!this._provinces.length) {
      try {
        const w = await loadWorld();
        this._provinces = (w.provinces || w || []).filter((p) => [1, 3, 4, 6].includes(p.stateId));
      } catch { /* ignore */ }
    }
    this._renderProvinces();
    this._renderNpcMindInfo();
  }

  _refreshTeleportList() {
    if (!this.tpBody) return;
    clear(this.tpBody);
    for (const a of G.world?.list?.() || []) {
      this.tpBody.appendChild(el('button', { class: 'wb-btn sm', text: a.name, onclick: () => G.debug?.teleport?.(a.id) }));
    }
    const built = G.world?.current?.built;
    if (built?.spawn) {
      this.tpBody.appendChild(el('button', { class: 'wb-btn sm ghost', text: 'Gebiets-Spawn', onclick: () => G.debug?.teleport?.({ x: built.spawn.x, z: built.spawn.z }) }));
    }
  }

  _renderProvinces() {
    if (!this.provTableWrap) return;
    clear(this.provTableWrap);
    const list = this._provinces.filter((p) => {
      if (this._provRealm !== 'all' && String(p.stateId) !== this._provRealm) return false;
      if (this._provQuery && !`${p.id} ${p.name} ${p.stateName} ${p.burg?.name || ''}`.toLowerCase().includes(this._provQuery)) return false;
      return true;
    }).slice(0, 40);

    const tbl = el('table', { class: 'wb-tbl' },
      el('thead', {}, el('tr', {},
        el('th', { text: 'ID' }),
        el('th', { text: 'Provinz & Ort' }),
        el('th', { text: 'Reich' }),
        el('th', { text: 'Knoten' }),
        el('th', { text: '' }),
      )),
    );
    const tb = el('tbody');
    for (const p of list) {
      const node = provinceNode(p);
      const cls = node.state === 'ringing' ? 'ok' : node.state === 'broken' ? 'bad' : 'warn';
      tb.appendChild(el('tr', {},
        el('td', { text: `#${p.id}` }),
        el('td', {}, el('b', { text: p.name }), p.burg?.name ? el('span', { style: 'color:var(--wb-muted);margin-left:6px', text: `(${p.burg.name})` }) : null),
        el('td', { text: p.stateName || '' }),
        el('td', {}, el('span', { class: `wb-tag ${cls}`, text: node.state })),
        el('td', { style: 'text-align:right' }, el('button', {
          class: 'wb-btn sm main',
          text: 'Reisen',
          onclick: () => {
            G.world?.load?.('province', { province: p, seed: String(p.id * 8941 + 103), silent: true, force: true });
            G.ui?.toast?.(`Reise nach ${p.name} (${p.stateName})`);
          },
        })),
      ));
    }
    tbl.appendChild(tb);
    this.provTableWrap.appendChild(tbl);
  }

  // ── 4. ITEM-SCHMIEDE & KATALOG (HORIZONTAL SUB-TABS) ──────────────────────
  _makeSubtabs(pane, defs, onSelect) {
    const bar = el('div', { class: 'wb-subtabs' });
    const btns = new Map();
    const views = new Map();
    const pick = (id) => {
      for (const [k, b] of btns) b.classList.toggle('active', k === id);
      for (const [k, v] of views) v.classList.toggle('active', k === id);
      onSelect?.(id);
    };
    defs.forEach((d, idx) => {
      const b = el('button', { type: 'button', class: 'wb-subtab' + (idx === 0 ? ' active' : ''), text: d.label, onclick: () => pick(d.id) });
      const v = el('div', { class: 'wb-subpane' + (idx === 0 ? ' active' : '') });
      btns.set(d.id, b);
      views.set(d.id, v);
      bar.appendChild(b);
    });
    pane.appendChild(bar);
    for (const v of views.values()) pane.appendChild(v);
    return { views, pick };
  }

  _buildItemsPane(pane) {
    const st = this.classic.forgeState;
    this._customForge = {
      baseId: '',
      legendaryId: '',
      uniqueId: '',
      maxRoll: false,
      customName: '',
      affixes: ['', '', '', ''],
    };

    const { views } = this._makeSubtabs(pane, [
      { id: 'forge', label: 'Schmiede (Konfigurator)' },
      { id: 'catalog', label: `3D-Katalog (${UNIQUES.length + LEGENDARIES.length + BASES.length})` },
      { id: 'sets', label: 'Währung, Truhe & Sets' },
      { id: 'sys', label: 'Beute & Händler' },
    ], (id) => {
      if (id === 'catalog') this._renderForgeCatalog();
    });

    // ── Subtab 1: Schmiede ──────────────────────────────────────────────────
    const pForge = views.get('forge');
    const rarRow = el('div', { class: 'wb-row' });
    this._rarBtns = new Map();
    for (const r of RARITIES) {
      const b = el('button', {
        class: 'wb-btn sm' + (st.rarity === r.id ? ' on' : ''),
        style: { borderColor: st.rarity === r.id ? r.color : undefined, color: r.color },
        text: r.label,
        onclick: () => {
          st.rarity = r.id;
          for (const [id, btn] of this._rarBtns) btn.classList.toggle('on', id === r.id);
          this.classic._previewCache.clear();
        },
      });
      this._rarBtns.set(r.id, b);
      rarRow.appendChild(b);
    }

    const clsSel = el('select', { class: 'wb-select', onchange: (e) => { st.cls = e.target.value; this.classic._previewCache.clear(); } },
      CLS_OPTS.map((c) => el('option', { value: c.id, text: c.label, selected: st.cls === c.id })),
    );
    const slotSel = el('select', { class: 'wb-select', onchange: (e) => { st.slotOrType = e.target.value; } },
      SLOT_OPTS.map((s) => el('option', { value: s.id, text: s.label, selected: st.slotOrType === s.id })),
    );

    const baseSel = el('select', { class: 'wb-select', style: 'max-width:240px', onchange: (e) => { this._customForge.baseId = e.target.value; if (e.target.value) { this._customForge.uniqueId = ''; uniqSel.value = ''; } } },
      el('option', { value: '', text: '— Zufällige Basis (nach Slot) —' }),
      BASES.map((b) => el('option', { value: b.id, text: `${b.name} (T${b.tier} · ${TYPES[b.type]?.label || b.type})` })),
    );
    const legSel = el('select', { class: 'wb-select', style: 'max-width:240px', onchange: (e) => { this._customForge.legendaryId = e.target.value; if (e.target.value) { this._customForge.uniqueId = ''; uniqSel.value = ''; } } },
      el('option', { value: '', text: '— Kein fester Legendär-Effekt —' }),
      LEGENDARIES.map((l) => el('option', { value: l.id, text: `${l.name}${l.cls ? ` (${l.cls})` : ''}` })),
    );
    const uniqSel = el('select', { class: 'wb-select', style: 'max-width:240px', onchange: (e) => { this._customForge.uniqueId = e.target.value; } },
      el('option', { value: '', text: '— Kein festes Unique —' }),
      UNIQUES.map((u) => el('option', { value: u.id, text: `${u.name} (ab Lv ${u.minLevel})` })),
    );

    this._wbIlvlLbl = el('b', { text: `ilvl ${st.ilvl}` });
    this._wbIlvl = el('input', {
      type: 'range', min: 1, max: 50, step: 1, value: Math.min(50, Math.max(1, st.ilvl || 1)), style: 'flex:1;accent-color:var(--wb-ember)',
      oninput: (e) => { st.ilvl = +e.target.value; this._wbIlvlLbl.textContent = `ilvl ${st.ilvl}`; this.classic._previewCache.clear(); },
    });
    const reqTog = makeToggle('Level-Anforderung = 1 (sofort tragbar)', () => st.noReqLevel, (v) => { st.noReqLevel = v; });
    const maxTog = makeToggle('Perfekte Werte (Max-Roll auf Basis & Affixe)', () => this._customForge.maxRoll, (v) => { this._customForge.maxRoll = v; });
    const nameInp = el('input', {
      class: 'wb-input', type: 'text', placeholder: 'Eigener Name (optional)', style: 'width:100%',
      oninput: (e) => { this._customForge.customName = e.target.value.trim(); },
    });

    const affixRows = el('div', { class: 'wb-cols-2', style: 'gap:8px' });
    for (let i = 0; i < 4; i++) {
      const sel = el('select', { class: 'wb-select', style: 'width:100%', onchange: (e) => { this._customForge.affixes[i] = e.target.value; } },
        el('option', { value: '', text: `Affix ${i + 1}: Zufall / Standard` }),
        AFFIXES.map((a) => el('option', { value: a.id, text: `${a.id} (${a.kind === 'prefix' ? 'Präfix' : 'Suffix'} · ${a.stat})` })),
      );
      affixRows.appendChild(sel);
    }

    pForge.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-card-hdr' },
        el('h3', { text: '1. Grundform, Rarität & Vorlage' }),
        el('button', { class: 'wb-btn sm ghost', text: 'Konfiguration leeren', onclick: () => {
          Object.assign(this._customForge, { baseId: '', legendaryId: '', uniqueId: '', maxRoll: false, customName: '', affixes: ['', '', '', ''] });
          baseSel.value = ''; legSel.value = ''; uniqSel.value = ''; nameInp.value = '';
          affixRows.querySelectorAll('select').forEach((s) => { s.value = ''; });
          G.ui?.toast?.('Schmiede-Konfiguration zurückgesetzt');
        } }),
      ),
      el('div', { class: 'wb-forge-grid' },
        el('div', { class: 'wb-forge-grp' },
          el('div', { class: 'wb-forge-lbl' }, el('span', { text: 'Rarität' })),
          rarRow,
          el('div', { class: 'wb-row', style: 'margin-top:4px' }, clsSel, slotSel),
        ),
        el('div', { class: 'wb-forge-grp' },
          el('div', { class: 'wb-forge-lbl' }, el('span', { text: 'Genaue Basis / Effekt (optional)' })),
          baseSel,
          legSel,
          uniqSel,
        ),
        el('div', { class: 'wb-forge-grp' },
          el('div', { class: 'wb-forge-lbl' }, el('span', { text: 'Stufe & Qualität' }), this._wbIlvlLbl),
          el('div', { class: 'wb-row' },
            this._wbIlvl,
            el('button', { class: 'wb-btn sm', text: 'Helden-Lvl', onclick: () => {
              st.ilvl = Math.max(1, Math.min(50, G.player?.level || 1));
              this._wbIlvl.value = String(st.ilvl);
              this._wbIlvlLbl.textContent = `ilvl ${st.ilvl}`;
            } }),
          ),
          reqTog,
          maxTog,
          nameInp,
        ),
      ),
    ));

    pForge.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-card-hdr' },
        el('h3', { text: '2. Gezielte Affixe (optional)' }),
        el('small', { text: 'Leer lassen für automatisches Rollen nach Rarität' }),
      ),
      affixRows,
      el('div', { class: 'wb-row', style: 'padding-top:8px;border-top:1px solid var(--wb-line)' },
        el('button', { class: 'wb-btn main', text: '+ 1× Inventar', onclick: () => this._forgeConfigured({ count: 1, equip: false }) }),
        el('button', { class: 'wb-btn', text: '+ 5× Inventar', onclick: () => this._forgeConfigured({ count: 5, equip: false }) }),
        el('button', { class: 'wb-btn ok', text: 'Direkt ausrüsten', onclick: () => this._forgeConfigured({ count: 1, equip: true }) }),
        el('button', { class: 'wb-btn', text: 'Vor Spieler droppen', onclick: () => this._forgeConfigured({ drop: true }) }),
      ),
    ));

    // ── Subtab 2: 3D-Katalog ────────────────────────────────────────────────
    const pCat = views.get('catalog');
    const cats = [
      ['all', `Alle (${UNIQUES.length + LEGENDARIES.length + BASES.length})`],
      ['unique', `Uniques (${UNIQUES.length})`],
      ['legendary', `Legendaries (${LEGENDARIES.length})`],
      ['base', `Basis T1–T4 (${BASES.length})`],
    ];
    this._catBtns = new Map();
    const catBar = el('div', { class: 'wb-row' });
    for (const [id, lbl] of cats) {
      const b = el('button', {
        class: 'wb-btn sm' + (this._forgeCat === id ? ' on' : ''),
        text: lbl,
        onclick: () => {
          this._forgeCat = id;
          for (const [k, btn] of this._catBtns) btn.classList.toggle('on', k === id);
          this._renderForgeCatalog();
        },
      });
      this._catBtns.set(id, b);
      catBar.appendChild(b);
    }
    this._wbCatCount = el('small', { text: '' });
    const catSearch = el('input', {
      class: 'wb-input', type: 'text', placeholder: 'Item-Name, Effekt, Slot …',
      oninput: (e) => { this._forgeSearch = e.target.value.trim().toLowerCase(); this._renderForgeCatalog(); },
    });
    this.wbForgeGrid = el('div', { class: 'wb-cat-grid' });
    pCat.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-between' }, catBar, el('div', { class: 'wb-row' }, this._wbCatCount, catSearch)),
      this.wbForgeGrid,
    ));

    // ── Subtab 3: Währung, Truhe & Sets ─────────────────────────────────────
    const pSets = views.get('sets');
    pSets.appendChild(el('div', { class: 'wb-cols-2' },
      el('div', { class: 'wb-card' },
        el('div', { class: 'wb-card-hdr' }, el('h3', { text: 'Gold, Materialien & Taschen' })),
        el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn sm warn', text: '+5.000 Gold', onclick: () => { if (G.character) G.character.gold = (G.character.gold || 0) + 5000; G.ui?.toast?.('+5.000 Gold'); } }),
          el('button', { class: 'wb-btn sm warn', text: '+50.000 Gold', onclick: () => { if (G.character) G.character.gold = (G.character.gold || 0) + 50000; G.ui?.toast?.('+50.000 Gold'); } }),
          el('button', { class: 'wb-btn sm', text: '+100 Scrap', onclick: () => { G.debug?.materials?.(100, 0, 0); G.ui?.toast?.('+100 Scrap'); } }),
          el('button', { class: 'wb-btn sm', text: '+100 Dust', onclick: () => { G.debug?.materials?.(0, 100, 0); G.ui?.toast?.('+100 Dust'); } }),
          el('button', { class: 'wb-btn sm', text: '+50 Embers', onclick: () => { G.debug?.materials?.(0, 0, 50); G.ui?.toast?.('+50 Embers'); } }),
          el('button', { class: 'wb-btn sm ok', text: '+1.000 Alle Materialien', onclick: () => { G.debug?.materials?.(1000, 1000, 1000); G.ui?.toast?.('+1.000 Scrap / Dust / Embers'); } }),
        ),
        el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn sm ghost', text: 'Truhe öffnen', onclick: () => G.ui?.open?.('stash') }),
          el('button', { class: 'wb-btn sm ghost', text: 'Inventar [I]', onclick: () => G.ui?.open?.('inventory') }),
          el('button', { class: 'wb-btn sm ghost', text: 'Inventar sortieren', onclick: () => G.inventory?.sort?.() }),
        ),
      ),
      el('div', { class: 'wb-card' },
        el('div', { class: 'wb-card-hdr' }, el('h3', { text: 'Komplett-Sets (11 Slots)' }), el('small', { text: 'Nutzt gewählte Rarität, Klasse & ilvl aus der Schmiede' })),
        el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn main', text: '11-Slot-Set ins Inventar', onclick: () => this.classic.forgeFullSet({ equip: false }) }),
          el('button', { class: 'wb-btn ok', text: '11-Slot-Set direkt anlegen', onclick: () => this.classic.forgeFullSet({ equip: true }) }),
        ),
      ),
    ));

    // ── Subtab 4: Beute & Händler (System-Sektionen) ────────────────────────
    const pSys = views.get('sys');
    const sysGrid = el('div', { class: 'wb-cols-2' });
    pSys.appendChild(sysGrid);
    this.secContainers.set('items_sys', sysGrid);
  }

  _forgeConfigured({ count = 1, equip = false, drop = false } = {}) {
    const cf = this._customForge || {};
    const st = this.classic.forgeState;
    const spec = {};
    if (cf.uniqueId) spec.uniqueId = cf.uniqueId;
    else if (cf.legendaryId) spec.legendaryId = cf.legendaryId;
    else if (cf.baseId) spec.baseId = cf.baseId;

    const makeOne = () => {
      const it = this.classic.forgeCreateItem(spec);
      if (!it) return null;
      const ilvl = it.ilvl || st.ilvl || 1;
      const rng = cf.maxRoll ? { next: () => 0.999999 } : { next: () => Math.random() };
      const mode = cf.maxRoll ? 'unique' : 'normal';
      const pickedAffixes = (cf.affixes || []).filter(Boolean);
      if (pickedAffixes.length && !cf.uniqueId) {
        it.affixes = pickedAffixes.map((aid) => {
          const def = AFFIX_BY_ID[aid];
          return def ? rollAffix(def, ilvl, rng, mode) : null;
        }).filter(Boolean);
      } else if (cf.maxRoll && Array.isArray(it.affixes)) {
        it.affixes = it.affixes.map((a) => {
          const def = AFFIX_BY_ID[a.id];
          return def ? rollAffix(def, ilvl, rng, 'unique') : a;
        });
      }
      if (cf.maxRoll) {
        const b = BASE_BY_ID[it.base];
        if (b?.slot === 'weapon' && it.dmgMax) {
          it.dmgMin = Math.round(it.dmgMin * 1.08);
          it.dmgMax = Math.round(it.dmgMax * 1.08);
        }
        if (it.armor) it.armor = Math.round(it.armor * 1.08);
      }
      if (cf.customName) it.name = cf.customName;
      it.value = itemValue(it);
      return it;
    };

    if (drop) {
      const it = makeOne();
      if (it && G.player && G.loot?.dropItem) {
        G.loot.dropItem(it, { x: G.player.pos.x + 1.4, z: G.player.pos.z + 1.4 });
        G.ui?.toast?.(`${it.name} vor Spieler gedroppt`);
      }
      return;
    }
    let last = null;
    for (let i = 0; i < count; i++) {
      const it = makeOne();
      if (!it) continue;
      last = it;
      if (equip && i === 0 && G.equipment) {
        const slot = G.equipment.slotFor(it);
        const res = G.equipment.equip(it, slot, { from: 'none', force: true });
        if (res.ok) {
          G.audio?.play?.('item_equip');
          G.ui?.toast?.(`⚔ Ausgerüstet: ${it.name}`);
          G.ui?.inventory?.renderAll?.();
          continue;
        }
      }
      this.classic.forgeGiveItem(it);
    }
    if (count > 1 && last) {
      G.ui?.toast?.(`🎒 ${count}× ${last.name} ins Inventar gelegt`);
    }
  }

  _renderForgeCatalog() {
    if (!this.wbForgeGrid) return;
    clear(this.wbForgeGrid);
    hideItemTooltip();

    const st = this.classic.forgeState;
    const filterCls = st.cls === 'current' ? (G.character?.cls || G.player?.cls || null) : st.cls === 'any' ? null : st.cls;
    const q = this._forgeSearch;
    const entries = [];

    if (this._forgeCat === 'all' || this._forgeCat === 'unique') {
      for (const u of UNIQUES) {
        const base = BASE_BY_ID[u.base];
        if (!base || !this.classic._matchesSlotFilter(base.type, base.slot, st.slotOrType)) continue;
        if (filterCls && u.cls && u.cls !== filterCls) continue;
        if (q && !`${u.name} ${base.name} ${u.describe} unique ${base.type}`.toLowerCase().includes(q)) continue;
        entries.push({ kind: 'unique', id: u.id, name: u.name, sub: `${TYPES[base.type]?.label || base.type} · Unique (Lv ${u.minLevel})`, desc: u.describe, rarity: 'unique', spec: { uniqueId: u.id } });
      }
    }
    if (this._forgeCat === 'all' || this._forgeCat === 'legendary') {
      for (const leg of LEGENDARIES) {
        if (!leg.slots.some((t) => this.classic._matchesSlotFilter(t, TYPES[t]?.slot, st.slotOrType))) continue;
        if (filterCls && leg.cls && leg.cls !== filterCls) continue;
        if (q && !`${leg.name} ${leg.describe} legendary ${leg.slots.join(' ')}`.toLowerCase().includes(q)) continue;
        entries.push({ kind: 'legendary', id: leg.id, name: leg.name, sub: `${leg.slots.map((s) => TYPES[s]?.label || s).join(' / ')} · Legendary`, desc: leg.describe, rarity: st.rarity === 'unique' ? 'unique' : 'legendary', spec: { legendaryId: leg.id } });
      }
    }
    if (this._forgeCat === 'all' || this._forgeCat === 'base') {
      for (const b of BASES) {
        if (!this.classic._matchesSlotFilter(b.type, b.slot, st.slotOrType)) continue;
        const aff = this.classic._baseClassAffinity(b.type);
        if (filterCls && aff && aff !== filterCls) continue;
        if (q && !`${b.name} ${b.type} ${b.slot} t${b.tier}`.toLowerCase().includes(q)) continue;
        entries.push({ kind: 'base', id: b.id, name: b.name, sub: `T${b.tier} ${TYPES[b.type]?.label || b.type} (Lv ${b.minLevel})`, desc: `Wird als ${RARITY[st.rarity]?.name || st.rarity} geschmiedet`, rarity: st.rarity, spec: { baseId: b.id } });
      }
    }

    if (this._wbCatCount) this._wbCatCount.textContent = `${entries.length} Treffer`;

    for (const entry of entries.slice(0, 120)) {
      const rarDef = RARITIES.find((r) => r.id === entry.rarity) || RARITIES[3];
      const preview = this.classic._getPreviewItem(entry);
      const img = el('img', { alt: entry.name });
      if (preview && G.ui?.inventory?.icons) G.ui.inventory.icons.apply(img, preview);

      const card = el('div', {
        class: 'wb-item',
        style: { '--rc': rarDef.color },
        onmouseenter: () => { const it = this.classic._getPreviewItem(entry); if (it) showItemTooltip(it, card.getBoundingClientRect(), { context: 'dev' }); },
        onmouseleave: () => hideItemTooltip(),
      },
        el('div', { class: 'wb-item-top' },
          el('div', { class: 'wb-item-ico' }, img),
          el('div', { class: 'wb-item-meta' },
            el('b', { title: entry.name, text: entry.name }),
            el('small', { text: entry.sub }),
            el('div', { class: 'wb-item-desc', title: entry.desc, text: entry.desc }),
          ),
        ),
        el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn sm main', style: 'flex:1', text: '+ Inventar', onclick: () => this.classic.forgeGiveItem({ ...entry.spec, equip: false }) }),
          el('button', { class: 'wb-btn sm', style: 'flex:1', text: 'Ausrüsten', onclick: () => this.classic.forgeGiveItem({ ...entry.spec, equip: true }) }),
        ),
      );
      this.wbForgeGrid.appendChild(card);
    }
  }

  // ── 6. GEGNER, BOSSE & TIERWELT (HORIZONTAL SUB-TABS) ─────────────────────
  _buildMonstersPane(pane) {
    const { views } = this._makeSubtabs(pane, [
      { id: 'spawner', label: 'Monster-Spawner' },
      { id: 'bosses', label: 'Bosse & Wächter' },
      { id: 'animals', label: 'Reittiere, Mutationen & Tierwelt' },
    ]);

    // ── Subtab 1: Monster-Spawner ───────────────────────────────────────────
    const pSpawn = views.get('spawner');
    const spState = { type: 'mixed', rank: 'normal', count: 5, dist: 10, ally: false };

    const mTypeSel = el('select', { class: 'wb-select', onchange: (e) => { spState.type = e.target.value; } },
      el('option', { value: 'mixed', text: 'Gemischte Gruppe (mixed)' }),
      TYPE_ORDER.map((id) => el('option', { value: id, text: `${MONSTER_TYPES[id]?.name || id} (${id})` })),
    );
    const mRankSel = el('select', { class: 'wb-select', onchange: (e) => { spState.rank = e.target.value; } },
      el('option', { value: 'normal', text: 'Normal' }),
      el('option', { value: 'champion', text: 'Champion' }),
      el('option', { value: 'rare', text: 'Rare (Elite)' }),
    );
    const cntLbl = el('b', { text: '5×' });
    const cntSl = el('input', { type: 'range', min: 1, max: 50, step: 1, value: 5, style: 'flex:1;accent-color:var(--wb-ember)', oninput: (e) => { spState.count = +e.target.value; cntLbl.textContent = `${spState.count}×`; } });
    const distLbl = el('b', { text: '10 m' });
    const distSl = el('input', { type: 'range', min: 4, max: 22, step: 1, value: 10, style: 'flex:1;accent-color:var(--wb-ember)', oninput: (e) => { spState.dist = +e.target.value; distLbl.textContent = `${spState.dist} m`; } });
    const allyTog = makeToggle('Als Verbündete spawnen (kämpfen für dich)', () => spState.ally, (v) => { spState.ally = v; });

    const doSpawn = (overrideCount) => {
      const n = overrideCount ?? spState.count;
      if (spState.rank === 'champion' || spState.rank === 'rare') {
        const opts = { dist: spState.dist };
        if (spState.type !== 'mixed') opts.type = spState.type;
        G.debug?.spawnElite?.(spState.rank, opts);
        G.ui?.toast?.(`${spState.rank === 'champion' ? 'Champion' : 'Rare'}-Rudel gespawnt`);
        return;
      }
      if (spState.type === 'mixed' || n >= 12) {
        G.debug?.spawnPack?.(spState.type, n, { dist: spState.dist });
      } else {
        G.debug?.spawn?.(spState.type, n, { dist: spState.dist, faction: spState.ally ? 'hero' : undefined });
      }
      G.ui?.toast?.(`${n}× ${spState.type} gespawnt`);
    };

    pSpawn.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-card-hdr' },
        el('h3', { text: 'Kampf-Kontrolle' }),
        el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn sm main', text: 'Friedlich An/Aus', onclick: () => { const on = G.debug?.peaceful?.(!G.monsters?.peaceful); this._syncHeaderPills(); G.ui?.toast?.(`Friedlich: ${on ? 'AKTIV' : 'AUS'}`); } }),
          el('button', { class: 'wb-btn sm', text: 'Alle einfrieren (5s)', onclick: () => G.debug?.freezeAll?.(5) }),
          el('button', { class: 'wb-btn sm danger', text: 'Alle Gegner töten', onclick: () => G.ui?.toast?.(`${G.debug?.killAll?.() || 0} Gegner getötet`) }),
          el('button', { class: 'wb-btn sm danger', text: 'Alle töten (Feuer)', onclick: () => G.ui?.toast?.(`${G.debug?.killAll?.({ element: 'fire' }) || 0} Gegner verbrannt`) }),
        ),
      ),
      el('div', { class: 'wb-forge-grid' },
        el('div', { class: 'wb-forge-grp' },
          el('div', { class: 'wb-forge-lbl' }, el('span', { text: 'Gegnertyp & Rang' })),
          mTypeSel,
          mRankSel,
          allyTog,
        ),
        el('div', { class: 'wb-forge-grp' },
          el('div', { class: 'wb-forge-lbl' }, el('span', { text: 'Anzahl' }), cntLbl),
          cntSl,
          el('div', { class: 'wb-row' },
            [1, 5, 15, 30].map((v) => el('button', { class: 'wb-btn sm ghost', text: `${v}×`, onclick: () => { spState.count = v; cntSl.value = String(v); cntLbl.textContent = `${v}×`; } })),
          ),
        ),
        el('div', { class: 'wb-forge-grp' },
          el('div', { class: 'wb-forge-lbl' }, el('span', { text: 'Abstand vor Held' }), distLbl),
          distSl,
        ),
      ),
      el('div', { class: 'wb-row', style: 'padding-top:6px;border-top:1px solid var(--wb-line)' },
        el('button', { class: 'wb-btn main', text: 'Auswahl spawnen', onclick: () => doSpawn() }),
        el('button', { class: 'wb-btn warn', text: 'Champion-Rudel', onclick: () => G.debug?.spawnElite?.('champion', { dist: spState.dist }) }),
        el('button', { class: 'wb-btn warn', text: 'Rare-Elite-Rudel', onclick: () => G.debug?.spawnElite?.('rare', { dist: spState.dist }) }),
        el('button', { class: 'wb-btn', text: 'Gemischte Horde (30)', onclick: () => G.debug?.spawnPack?.('mixed', 30, { dist: spState.dist }) }),
        el('button', { class: 'wb-btn', text: 'Große Horde (100)', onclick: () => G.debug?.spawnPack?.('mixed', 100, { dist: spState.dist, spacing: 1.1 }) }),
      ),
    ));

    const spSysGrid = el('div', { class: 'wb-cols-2' });
    pSpawn.appendChild(spSysGrid);
    this.secContainers.set('monsters_sys', spSysGrid);

    // ── Subtab 2: Bosse & Wächter ───────────────────────────────────────────
    const pBoss = views.get('bosses');
    const bossSysGrid = el('div', { class: 'wb-cols-2' });
    pBoss.appendChild(bossSysGrid);
    this.secContainers.set('monsters_boss', bossSysGrid);

    // ── Subtab 3: Reittiere, Mutationen & Tierwelt ──────────────────────────
    const pAni = views.get('animals');
    const rideableSpecies = Object.values(ANIMAL_SPECIES).filter((s) => s.rideable);
    const allSpecies = Object.values(ANIMAL_SPECIES);
    const mutSelected = new Set();

    const mountState = {
      species: rideableSpecies[0]?.id || 'horse_white',
      tier: 2,
      rarity: 'rare',
      name: '',
      petSpecies: 'wolf',
      herdSpecies: 'deer',
      herdCount: 4,
    };

    const spSel = el('select', { class: 'wb-select', onchange: (e) => { mountState.species = e.target.value; } },
      rideableSpecies.map((s) => el('option', { value: s.id, text: `${s.name} (+${Math.round((s.mountSpeedMul - 1) * 100)}% Tempo)` })),
    );
    const tierSel = el('select', { class: 'wb-select', onchange: (e) => { mountState.tier = +e.target.value; } },
      Object.values(ANIMAL_TIERS).map((t) => el('option', { value: t.tier, text: t.name, selected: t.tier === mountState.tier })),
    );
    const aniRarSel = el('select', { class: 'wb-select', onchange: (e) => { mountState.rarity = e.target.value; } },
      Object.values(ANIMAL_RARITIES).map((r) => el('option', { value: r.id, text: `${r.name} (${r.bagSlots} Plätze)`, selected: r.id === mountState.rarity })),
    );
    const mountNameInp = el('input', {
      class: 'wb-input', type: 'text', placeholder: 'Eigener Name (optional)',
      oninput: (e) => { mountState.name = e.target.value.trim(); },
    });

    const mutChips = el('div', { class: 'wb-chips' });
    const mutBtns = new Map();
    const syncMutChips = () => { for (const [id, b] of mutBtns) b.classList.toggle('on', mutSelected.has(id)); };
    for (const m of Object.values(MUTATION_DEFS)) {
      const b = el('button', {
        type: 'button',
        class: 'wb-chip',
        title: G.t(`beasts.mut.${m.id}.desc`),
        text: `${m.icon} ${m.name}`,
        onclick: () => {
          if (mutSelected.has(m.id)) mutSelected.delete(m.id); else mutSelected.add(m.id);
          syncMutChips();
        },
      });
      mutBtns.set(m.id, b);
      mutChips.appendChild(b);
    }

    const spawnConfiguredMount = async (rideNow = true) => {
      const p = G.player;
      if (!p || !G.animals) return;
      if (rideNow && G.animals.activeMount) G.animals.dismount();
      const opts = {
        tameness: rideNow ? 100 : 25,
        isMount: rideNow,
        tier: mountState.tier,
        rarity: mountState.rarity,
        mutations: [...mutSelected],
      };
      if (mountState.name) opts.name = mountState.name;
      const a = await G.animals.spawn(mountState.species, p.pos.x + 1.8, p.pos.z + 1.8, opts);
      if (!a) { G.ui?.toast?.('Tiere können in Dungeons nicht gespawnt werden.'); return; }
      if (rideNow) {
        G.animals.summonedMount = { animal: a, creatureId: null };
        G.animals.mount(a);
      }
      const mutTxt = mutSelected.size ? ` · ${mutSelected.size} Mutation(en)` : '';
      G.ui?.toast?.(`${a.name} (Tier ${mountState.tier}, ${mountState.rarity}${mutTxt}) ${rideNow ? 'aufgesessen' : 'wild gespawnt'}`);
    };

    pAni.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-card-hdr' },
        el('h3', { text: 'Reittier-Konfigurator' }),
        el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn sm ghost', text: 'Alle Mutationen', onclick: () => { Object.keys(MUTATION_DEFS).forEach((k) => mutSelected.add(k)); syncMutChips(); } }),
          el('button', { class: 'wb-btn sm ghost', text: 'Zufall (2)', onclick: () => { mutSelected.clear(); Object.keys(MUTATION_DEFS).sort(() => Math.random() - 0.5).slice(0, 2).forEach((k) => mutSelected.add(k)); syncMutChips(); } }),
          el('button', { class: 'wb-btn sm ghost', text: 'Keine', onclick: () => { mutSelected.clear(); syncMutChips(); } }),
        ),
      ),
      el('div', { class: 'wb-forge-grid' },
        el('div', { class: 'wb-forge-grp' },
          el('div', { class: 'wb-forge-lbl' }, el('span', { text: 'Tierart & Name' })),
          spSel,
          mountNameInp,
        ),
        el('div', { class: 'wb-forge-grp' },
          el('div', { class: 'wb-forge-lbl' }, el('span', { text: 'Stufe & Rarität' })),
          tierSel,
          aniRarSel,
        ),
      ),
      el('div', { class: 'wb-forge-grp' },
        el('div', { class: 'wb-forge-lbl' }, el('span', { text: 'Mutationen (Mehrfachauswahl)' })),
        mutChips,
      ),
      el('div', { class: 'wb-row', style: 'padding-top:6px;border-top:1px solid var(--wb-line)' },
        el('button', { class: 'wb-btn main', text: 'Spawnen & Aufsitzen', onclick: () => spawnConfiguredMount(true) }),
        el('button', { class: 'wb-btn', text: 'Wild spawnen (zum Zähmen)', onclick: () => spawnConfiguredMount(false) }),
        el('button', { class: 'wb-btn danger', text: 'Absteigen', onclick: () => G.animals?.dismount?.() }),
      ),
    ));

    const petSel = el('select', { class: 'wb-select', onchange: (e) => { mountState.petSpecies = e.target.value; } },
      allSpecies.filter((s) => s.petable || s.category === 'predator').map((s) => el('option', { value: s.id, text: s.name })),
    );
    const herdSel = el('select', { class: 'wb-select', onchange: (e) => { mountState.herdSpecies = e.target.value; } },
      allSpecies.map((s) => el('option', { value: s.id, text: s.name, selected: s.id === mountState.herdSpecies })),
    );
    const herdCntLbl = el('b', { text: '4×' });
    const herdCntSl = el('input', { type: 'range', min: 1, max: 10, step: 1, value: 4, style: 'width:110px;accent-color:var(--wb-ember)', oninput: (e) => { mountState.herdCount = +e.target.value; herdCntLbl.textContent = `${mountState.herdCount}×`; } });

    pAni.appendChild(el('div', { class: 'wb-cols-2' },
      el('div', { class: 'wb-card' },
        el('div', { class: 'wb-card-hdr' }, el('h3', { text: 'Kampfbegleiter (übernimmt Mutationen/Tier/Rarität)' })),
        el('div', { class: 'wb-row' },
          petSel,
          el('button', { class: 'wb-btn ok', text: 'Begleiter rufen', onclick: async () => {
            const p = G.player;
            if (!p || !G.animals) return;
            const pet = await G.animals.spawn(mountState.petSpecies, p.pos.x + 2, p.pos.z + 1, {
              tameness: 100, isPet: true, tier: mountState.tier, rarity: mountState.rarity, mutations: [...mutSelected],
            });
            if (pet) { G.animals.adoptPet(pet); G.ui?.toast?.(`Begleiter gerufen: ${pet.name}`); }
          } }),
          el('button', { class: 'wb-btn danger sm', text: 'Entlassen', onclick: () => G.animals?.dismissPet() }),
        ),
      ),
      el('div', { class: 'wb-card' },
        el('div', { class: 'wb-card-hdr' }, el('h3', { text: 'Wildtier-Herde spawnen' })),
        el('div', { class: 'wb-row' },
          herdSel, herdCntSl, herdCntLbl,
          el('button', { class: 'wb-btn', text: 'Herde spawnen', onclick: () => {
            const p = G.player;
            if (p) G.animals?.spawnHerd?.(mountState.herdSpecies, mountState.herdCount, p.pos.x + 8, p.pos.z + 8, 6, { tier: mountState.tier, rarity: mountState.rarity, mutations: [...mutSelected] });
          } }),
        ),
      ),
    ));
  }

  // ── 7. ENGINE & LIVE-SPIELREGELN ──────────────────────────────────────────
  _buildEnginePane(pane) {
    this.rulesBox = el('div');
    pane.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-card-hdr' },
        el('h3', { text: 'Live-Spielregeln (wie in Verwaltung → Betrieb)' }),
        el('button', { class: 'wb-btn sm ghost', text: 'Alle auf Standard', onclick: () => { for (const r of RULES) setRule(r.id, null); this._renderRulesCard(); G.ui?.toast?.('Spielregeln zurückgesetzt'); } }),
      ),
      this.rulesBox,
    ));
    this._renderRulesCard();
  }

  _renderRulesCard() {
    if (!this.rulesBox) return;
    clear(this.rulesBox);
    for (const r of RULES) {
      const out = el('output', { text: `${rules[r.id]}${r.unit || ''}` });
      const inp = el('input', {
        type: 'range', min: r.min, max: r.max, step: r.step, value: rules[r.id],
        oninput: (e) => { const v = setRule(r.id, +e.target.value); out.textContent = `${v}${r.unit || ''}`; },
      });
      const rst = el('button', {
        class: 'wb-btn sm ghost', title: `Zurück auf ${r.def}`, text: '↺',
        onclick: () => { const v = setRule(r.id, null); inp.value = String(v); out.textContent = `${v}${r.unit || ''}`; },
      });
      this.rulesBox.appendChild(el('div', { class: 'wb-rule' },
        el('div', {}, el('b', { text: r.label }), el('small', { text: r.help })),
        inp, out, rst,
      ));
    }
  }

  // ── 8. DIAGNOSE & KONSOLE ─────────────────────────────────────────────────
  _buildDiagPane(pane) {
    this.diagSummary = el('pre', { class: 'wb-info', style: 'margin:0;max-height:220px;overflow:auto' });
    pane.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-card-hdr' },
        el('h3', { text: 'Live-Zustand (Held, Welt & Quests)' }),
        el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn sm', text: 'Aktualisieren', onclick: () => this._refreshDiagPane() }),
          el('button', { class: 'wb-btn sm ok', text: 'Spielstand sichern', onclick: () => { G.save?.write?.('diag', { immediate: true }); G.ui?.toast?.('Gespeichert'); } }),
          el('button', { class: 'wb-btn sm danger', text: 'Seite neu laden', onclick: () => location.reload() }),
        ),
      ),
      this.diagSummary,
    ));

    this.consoleLog = el('div', { class: 'wb-console-log' });
    const cmdInp = el('input', {
      class: 'wb-input',
      style: 'flex:1;font-family:var(--font-mono,monospace)',
      placeholder: 'Befehl eingeben, z. B. G.debug.packs.list() oder G.character.gold',
      onkeydown: (e) => {
        if (e.key === 'Enter' && cmdInp.value.trim()) {
          this._runConsole(cmdInp.value.trim());
          cmdInp.value = '';
        } else if (e.key === 'ArrowUp' && this._cmdHistory.length) {
          this._cmdIdx = Math.max(0, this._cmdIdx - 1);
          cmdInp.value = this._cmdHistory[this._cmdIdx] || '';
        } else if (e.key === 'ArrowDown' && this._cmdHistory.length) {
          this._cmdIdx = Math.min(this._cmdHistory.length, this._cmdIdx + 1);
          cmdInp.value = this._cmdHistory[this._cmdIdx] || '';
        }
      },
    });
    pane.appendChild(el('div', { class: 'wb-card' },
      el('div', { class: 'wb-card-hdr' },
        el('h3', { text: 'Direkt-Konsole (G.*)' }),
        el('div', { class: 'wb-row' },
          el('button', { class: 'wb-btn sm ghost', text: 'packs.list()', onclick: () => this._runConsole('G.debug.packs.list()') }),
          el('button', { class: 'wb-btn sm ghost', text: 'talents()', onclick: () => this._runConsole('G.debug.talents()') }),
          el('button', { class: 'wb-btn sm ghost', text: 'engine.info()', onclick: () => this._runConsole('G.engine.info()') }),
          el('button', { class: 'wb-btn sm ghost', text: 'Leeren', onclick: () => clear(this.consoleLog) }),
        ),
      ),
      this.consoleLog,
      el('div', { class: 'wb-row' },
        cmdInp,
        el('button', { class: 'wb-btn main', text: 'Ausführen', onclick: () => { if (cmdInp.value.trim()) { this._runConsole(cmdInp.value.trim()); cmdInp.value = ''; } } }),
      ),
    ));
  }

  _runConsole(expr) {
    this._cmdHistory.push(expr);
    this._cmdIdx = this._cmdHistory.length;
    this.consoleLog.appendChild(el('div', { class: 'in', text: `> ${expr}` }));
    try {
      const res = new Function('G', `return (${expr});`)(G);
      const out = typeof res === 'string' ? res : JSON.stringify(res, null, 2);
      this.consoleLog.appendChild(el('div', { class: 'out', text: String(out ?? 'undefined') }));
    } catch (e) {
      this.consoleLog.appendChild(el('div', { class: 'err', text: String(e?.message || e) }));
    }
    this.consoleLog.scrollTop = this.consoleLog.scrollHeight;
  }

  _refreshDiagPane() {
    if (!this.diagSummary) return;
    const p = G.player, c = G.character;
    const activeQ = Object.entries(c?.quests || {}).filter(([, v]) => v?.state === 'active').map(([k, v]) => `${k}${v.at ? ` (${v.at})` : ''}`);
    const flags = Object.keys(c?.flags || {}).filter((k) => c.flags[k]);
    this.diagSummary.textContent = [
      `Held:     ${c?.name || '-'} · Klasse: ${c?.cls || '-'} · Stufe ${p?.level || c?.level || 1} · Gold: ${c?.gold || 0}`,
      `Vital:    HP ${Math.round(p?.hp || 0)}/${Math.round(p?.maxHp || 0)} · Ressource ${Math.round(p?.resource || 0)}/${Math.round(p?.maxResource || 0)} · God=${!!p?.god}`,
      `Welt:     ${G.world?.id || '-'} (Ebene ${G.world?.current?.level || 1}) · Pos (${p?.pos?.x?.toFixed?.(1) ?? '-'}, ${p?.pos?.z?.toFixed?.(1) ?? '-'}) · Ansicht: ${G.cam?.activeView || '-'}`,
      `Provinz:  ${G.playerZone ? `#${G.playerZone.id} ${G.playerZone.name} (${G.playerZone.stateName})` : '—'}`,
      `Quests:   ${activeQ.length ? activeQ.join(', ') : 'keine aktiv'}`,
      `Flags:    ${flags.length ? flags.slice(0, 18).join(', ') + (flags.length > 18 ? ` (+${flags.length - 18})` : '') : 'keine'}`,
    ].join('\n');
  }

  // ===========================================================================
  // MIRRORED G.dev SECTION & CONTROL BUILDERS
  // ===========================================================================
  _sec(s) { return typeof s === 'string' ? this.section(s) : s; }

  section(name) {
    if (this.sections.has(name)) return this.sections.get(name);
    const meta = SECTION_MAP[name] || { tab: 'engine', icon: 'alacrity', title: name };
    const box = el('div', { class: 'wb-sec' });
    const chev = el('span', { class: 'wb-sec-chev', text: '▾' });
    const head = el('div', {
      class: 'wb-sec-h',
      onclick: () => {
        box.classList.toggle('closed');
        chev.textContent = box.classList.contains('closed') ? '▸' : '▾';
      },
    },
      el('div', { class: 'wb-sec-hl' },
        el('img', { src: iconURL(meta.icon, 36), alt: '' }),
        el('b', { text: meta.title }),
        meta.title !== name ? el('small', { text: name }) : null,
      ),
      chev,
    );
    const body = el('div', { class: 'wb-sec-b' });
    box.append(head, body);
    box.body = body;
    box._name = name;
    box._title = meta.title;
    box._tab = meta.tab;

    const host = this.secContainers.get(meta.host || meta.tab) || this.secContainers.get('engine');
    host.appendChild(box);
    this.sections.set(name, box);
    return box;
  }

  button(s, label, fn) {
    const b = el('button', { class: 'wb-btn sm', text: label, onclick: fn });
    this._sec(s).body.appendChild(b);
    return b;
  }

  slider(s, label, { min = 0, max = 1, step = 0.01, value = min }, fn) {
    const out = el('span', { style: 'min-width:34px;text-align:right;color:var(--wb-gold-hi)', text: String(value) });
    const inp = el('input', {
      type: 'range', min, max, step, value,
      oninput: () => { out.textContent = inp.value; fn(parseFloat(inp.value)); },
    });
    this._sec(s).body.appendChild(el('div', { class: 'wb-ctrl' }, el('span', { text: label }), inp, out));
    return inp;
  }

  toggle(s, label, get, set) {
    const t = makeToggle(label, get, set);
    this._sec(s).body.appendChild(el('div', { class: 'wb-ctrl' }, t));
    return t;
  }

  select(s, label, opts, fn) {
    const sel = el('select', { class: 'wb-select', onchange: () => fn(sel.value) },
      opts.map((o) => el('option', { value: o.value ?? o, text: o.label ?? o })),
    );
    this._sec(s).body.appendChild(el('div', { class: 'wb-ctrl' }, el('span', { text: label }), sel));
    return sel;
  }

  info(s, fn) {
    const d = el('div', { class: 'wb-info' });
    this._sec(s).body.appendChild(d);
    this.infos.push({ d, fn });
    return d;
  }

  // ===========================================================================
  // LIVE UPDATE LOOP
  // ===========================================================================
  _refreshDynamicViews() {
    this._syncHeaderPills();
    if (this.levelSlider && G.player) this.levelSlider.value = String(G.player.level);
    if (this.activeTab === 'items') this._renderForgeCatalog();
    else if (this.activeTab === 'quests') this._refreshQuestsPane();
    else if (this.activeTab === 'world') this._refreshWorldPane();
    else if (this.activeTab === 'engine') this._renderRulesCard();
    else if (this.activeTab === 'diag') this._refreshDiagPane();
  }

  _syncHeaderPills() {
    this.godBtn?.classList.toggle('on', !!G.player?.god);
    this.peaceBtn?.classList.toggle('on', !!G.monsters?.peaceful);
  }

  update(realDt) {
    this._t -= realDt;
    if (this.activeTab === 'engine') this._drawGraph();
    if (this._t > 0) return;
    this._t = 0.25;

    const fps = G.loop?.stats?.fps ? Math.round(G.loop.stats.fps) : 0;
    const cls = CLASSES[G.character?.cls]?.name || G.character?.cls || '-';
    const area = G.world?.id || '-';
    const lvl = G.player?.level || G.character?.level || 1;
    if (this.liveStrip) this.liveStrip.textContent = `${area} · ${cls} St. ${lvl} · ${fps} FPS`;
    this._syncHeaderPills();

    if (this.activeTab === 'diag') this._refreshDiagPane();

    for (const i of this.infos) {
      try {
        const res = i.fn();
        i.d.textContent = typeof res === 'string' ? res : JSON.stringify(res);
      } catch (e) {
        i.d.textContent = String(e?.message || e);
      }
    }
  }

  _drawGraph() {
    if (!this.graph || !G.loop?.historyOrdered) return;
    const g = this.graph.getContext('2d');
    const w = this.graph.width, h = this.graph.height;
    g.fillStyle = '#0a0b0e';
    g.fillRect(0, 0, w, h);

    // 16.6ms (60 FPS) & 33.3ms (30 FPS) reference lines
    const y60 = h - (16.67 / 40) * h;
    const y30 = h - (33.33 / 40) * h;
    g.strokeStyle = 'rgba(121,210,146,0.28)';
    g.beginPath(); g.moveTo(0, y60); g.lineTo(w, y60); g.stroke();
    g.strokeStyle = 'rgba(240,194,100,0.28)';
    g.beginPath(); g.moveTo(0, y30); g.lineTo(w, y30); g.stroke();

    const hist = G.loop.historyOrdered();
    const bw = w / hist.length;
    for (let i = 0; i < hist.length; i++) {
      const ms = hist[i];
      const bh = Math.min(h, (ms / 40) * h);
      g.fillStyle = ms > 33 ? '#e05848' : ms > 18 ? '#e3a849' : '#65b87a';
      g.fillRect(i * bw, h - bh, Math.max(1, bw - 0.5), bh);
    }
  }
}
