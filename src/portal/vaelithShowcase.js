/**
 * VAELITH – THE FRACTURED VEIL
 * „Das Spiel“: Schaufenster-Seiten über Emberwild (#/spiel, #/spiel/<seite>)
 *
 * Alles, was hier an Inhalt steht, kommt aus den Spieldaten: Hauptquests und Akte (data/text/quests.js über den
 * Quest-Katalog), Intro und Abspann (data/locales/de.js, data/text/ending.js), Klassen (data/classes.js), Bosse
 * (data/text/bossBanners.js), Reisekarte (data/regions.js), Unterwelt-Netz (data/uldrunNetwork.js), Tagesablauf und
 * Arbeitsketten der Bewohner (npcs/villagerAI.js, npcs/npcProfiles.js), Baukatalog (worldsys/buildCatalog.js),
 * Dungeon-Themen (dungeon/themes) und Musik (data/music, audio/score). Schwere Module werden erst geladen, wenn
 * eine Seite sie braucht.
 */

import { questCatalogue, STORY_ACTS } from '../core/catalog/questCatalogue.js';
import { npcCatalogue } from '../core/catalog/npcCatalogue.js';
import { TASK_CHAINS } from '../npcs/npcProfiles.js';
import { CLASSES, CLASS_IDS, SKILLS } from '../data/classes.js';
import { BOSS_BANNERS, RIFT_GUARDIANS, localizeBanner } from '../data/text/bossBanners.js';
import { endingFor } from '../data/text/ending.js';
import { REGIONS } from '../data/regions.js';
import { DISTRICTS, STATIONS, LINES, ULDRUN_SIZE, ENTRY_STATION } from '../data/uldrunNetwork.js';
import { VAELITH_WORLD_ZONES, localizeZone } from './vaelithWorldZones.js';
import { vaelithI18n } from './vaelithI18n.js';

const SHOT = (n) => `assets/portal/shots/${n}.webp`;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
const P = (de, en) => vaelithI18n.pick(de, en);
const L = (v) => vaelithI18n.loc(v);
const gloc = () => vaelithI18n.gameLocale();

/** Stufen der großen Gegner, wie in bosses/index.js (BOSS_LEVEL) – dort nicht importierbar, weil es die Engine lädt. */
const BOSS_LEVEL = { bellWarden: 8, motherDrowned: 16, varkhul: 22, ormrath: 12 };
const BOSS_SHOTS = { bellWarden: ['boss_thale_0', 'boss_thale_1'], motherDrowned: ['boss_nereth_1', 'archiv_0'], varkhul: ['boss_ystra_0', 'boss_ystra_1'], ormrath: ['boss_ormrath_1', 'wendelauen_0'] };
/** Gebiet → Zonen-Unterseite des Portals. */
const ZONE_OF_AREA = { town: 'emberwatch', greyfields: 'greyfields', belltower: 'belltower', catacombs: 'catacombs', hollow: 'hollow', ashthrone: 'ashthrone', uldrun: 'kaelor', rift: 'rift', stromschlund: 'stromschlund', stillfurt: 'stillfurt', welkmoor: 'welkmoor', rabenklamm: 'welkmoor', huegelgraeber: 'welkmoor', hallgrub: 'welkmoor', klause: 'welkmoor' };
const QUEST_SHOTS = {
  aleitsHint: 'wendelauen_0', ashAtTheGate: 'welt3d_hud_0', silentBell: 'boss_thale_0', beneathChapel: 'archiv_0', whatSleeps: 'boss_nereth_1',
  intoHollow: 'glutschaechte_2', ashKing: 'boss_ystra_0', threeNodes: 'welkmoor_0', orderOfSilence: 'stillfurt_0', silentStation: 'boss_ystra_1',
  brokenWeave: 'provinz_0', crownListens: 'town_market', beyondTheVeil: 'map_ardun_view', songFromTheDeep: 'uldrun_0', uldrunChorus: 'ui_uldrun', handUnderArdun: 'riss_0',
};
const THREADS = {
  stein: [{ de: 'Stein', en: 'Stone' }, '#d4b879'],
  orden: [{ de: 'Orden', en: 'Order' }, '#b9c3d6'],
  krone: [{ de: 'Krone', en: 'Crown' }, '#e0a050'],
  schleier: [{ de: 'Schleier', en: 'Veil' }, '#b07aff'],
  tiefe: [{ de: 'Tiefe', en: 'Depth' }, '#2ed3c6'],
};

const DAY_PHASE_EN = {
  morning: { label: 'Morning Shift', sub: 'Gates open, hearths kindle, and workers walk to their yards.' },
  midday: { label: 'Midday Market', sub: 'Stalls fill the square, smithies ring out, and rumors travel fast.' },
  evening: { label: 'Evening Fires', sub: 'Tools rest, lanterns wake along the walls, and folk gather by the fire.' },
  night: { label: 'Night Watch', sub: 'Doors bolt shut while sentries patrol the ramparts under the Veil.' },
};

export const SHOWCASE_PAGES = [
  {
    id: 'geschichte', icon: '📜', shot: 'boss_ystra_0',
    nav: { de: 'Die Geschichte', en: 'The Story' },
    title: { de: 'Die ganze Geschichte', en: 'The Complete Story' },
    eyebrow: { de: 'SAGA · VOM PROLOG BIS ULDRUN', en: 'SAGA · FROM PROLOGUE TO ULDRUN' },
    teaser: {
      de: 'Vom letzten Wort deiner Mutter bis zum König unter dem Stein – alle Kapitel der Hauptgeschichte.',
      en: 'From your mother’s last word to the king beneath the stone — every chapter of the main chronicle.',
    },
  },
  {
    id: 'helden', icon: '⚔️', shot: 'class_fadenweber_6',
    nav: { de: 'Die drei Erben', en: 'The Three Heirs' },
    title: { de: 'Die drei Erben', en: 'The Three Heirs' },
    eyebrow: { de: 'KLASSEN · GLUT, RESONANZ, ESSENZ', en: 'CLASSES · EMBER, RESONANCE, ESSENCE' },
    teaser: {
      de: 'Glutwächter, Fadenweber, Echorufer: drei Wege, das Erbe zweier Welten zu tragen.',
      en: 'Ember Warden, Threadweaver, Echo Caller: three paths to bear the legacy of two worlds.',
    },
  },
  {
    id: 'welt3d', icon: '🌄', shot: 'welt3d_hud_0',
    nav: { de: 'Lebendige Welt in 3D', en: 'Living 3D World' },
    title: { de: 'Eine Welt, die ohne dich weiterlebt', en: 'A World That Lives On Without You' },
    eyebrow: { de: '3D-MODUS · LEBENDIGE WELT', en: '3D MODE · LIVING WORLD' },
    teaser: {
      de: 'Third-Person-Kamera, Tag und Nacht, und Bewohner mit Gedächtnis, Arbeit und Gerüchten.',
      en: 'Third-person camera, day and night, and townsfolk with memory, routines, and rumors.',
    },
  },
  {
    id: 'karten', icon: '🗺️', shot: 'map_ardun_view',
    nav: { de: 'Karten', en: 'Maps' },
    title: { de: 'Karten von Ardun & Uldrun', en: 'Maps of Ardun & Uldrun' },
    eyebrow: { de: 'OBERWELT & UNTERWELT', en: 'SURFACE & UNDERWORLD' },
    teaser: {
      de: 'Die Reisekarte der Wendelauen und das Netz der Stationen unter dem Stein – zum Erkunden.',
      en: 'The travel map of the Wendelauen and the station network beneath the stone — interactive to explore.',
    },
  },
  {
    id: 'bosse', icon: '💀', shot: 'boss_nereth_1',
    nav: { de: 'Die großen Gegner', en: 'The Great Foes' },
    title: { de: 'Die großen Gegner', en: 'The Great Foes' },
    eyebrow: { de: 'BOSSE · ZWISCHENGEGNER · RISSWÄCHTER', en: 'BOSSES · MINI-BOSSES · RIFT GUARDIANS' },
    teaser: {
      de: 'Corvin Thale, Nereth, Solvar, Ormrath – und alles, was zwischen ihnen lauert.',
      en: 'Corvin Thale, Nereth, Solvar, Ormrath — and everything lurking between them.',
    },
  },
  {
    id: 'bauen', icon: '🏗️', shot: 'bau_modus_0',
    nav: { de: 'Bausysteme', en: 'Building Systems' },
    title: { de: 'Bauen & Siedeln', en: 'Building & Settlement' },
    eyebrow: { de: 'BAU-MODUS · BAUKATALOG · AUSBAUSTUFEN', en: 'BUILD MODE · CATALOG · TIERS' },
    teaser: {
      de: 'Vom Weiler-Lager zur Provinz-Herrschaft: Gebäude setzen, Wege pflastern, Hallstein wachsen lassen.',
      en: 'From hamlet camp to provincial stronghold: place buildings, pave roads, and let Hallstein grow.',
    },
  },
  {
    id: 'gebaeude-studio', icon: '🏛️', shot: 'studio_ui_0',
    nav: { de: '3D-Gebäudestudio', en: '3D Building Studio' },
    title: { de: 'Das 3D-Gebäudestudio', en: 'The 3D Building Studio' },
    eyebrow: { de: 'WERKZEUG · LÄUFT IM BROWSER', en: 'TOOL · RUNS IN THE BROWSER' },
    teaser: {
      de: 'Eigene Häuser Wand für Wand entwerfen – direkt im Browser, ohne das Spiel zu starten.',
      en: 'Design custom buildings wall by wall — straight in the browser, without starting the game.',
    },
  },
  {
    id: 'dungeon-editor', icon: '🕯️', shot: 'dungeon_editor_0',
    nav: { de: 'Dungeon-Editor', en: 'Dungeon Editor' },
    title: { de: 'Der Dungeon-Editor', en: 'The Dungeon Editor' },
    eyebrow: { de: 'WERKZEUG · BAUE DEINE EIGENE TIEFE', en: 'TOOL · CARVE YOUR OWN DEPTHS' },
    teaser: {
      de: 'Räume malen, Fallen stellen, Gegner setzen – und den Dungeon sofort selbst spielen.',
      en: 'Paint rooms, place traps, stage enemies — and playtest your dungeon immediately.',
    },
  },
  {
    id: 'audio-studio', icon: '🎼', shot: 'audio_studio_0',
    nav: { de: 'Audio-Studio', en: 'Audio Studio' },
    title: { de: 'Das Audio-Studio', en: 'The Audio Studio' },
    eyebrow: { de: 'WERKZEUG · MUSIK, DIE MITSPIELT', en: 'TOOL · ADAPTIVE SCORE ENGINE' },
    teaser: {
      de: 'Die Musik von Emberwild entsteht im eigenen Studio – hör hier direkt hinein.',
      en: 'Emberwild’s soundtrack is crafted in its own live browser studio — listen in right here.',
    },
  },
];

const page = (id) => SHOWCASE_PAGES.find((p) => p.id === id);
const areaName = (id) => gloc().areas?.[id] || id;
const npcName = (id) => npcCatalogue.getAll().find((n) => n.id === id)?.name || id;
// Hauptgeschichte wie im Spiel (data/text/quests.js); die alten Katalog-Akte (ew_*) spielt das Spiel nicht
const mainQuests = () => questCatalogue.getAll().filter((q) => q.kind === 'main' && typeof q.order === 'number' && !q.id.startsWith('ew_')).sort((a, b) => a.order - b.order);
/** Questtexte in der aktiven Portal-Sprache (data/locales/{de,en}.js). */
const qText = (q, k) => gloc().quests?.[q.id]?.[k] || (k === 'title' ? questCatalogue.getTitle(q) : k === 'summary' ? questCatalogue.getSummary(q) : questCatalogue.getDescription(q)) || '';
const shotImg = (name, alt, cls = '') => `<img class="vs-shot ${cls}" src="${SHOT(name)}" alt="${esc(alt)}" loading="lazy">`;

export class VaelithShowcase {
  constructor() {
    this.data = {};          // nachgeladene Module je Seite
    this.audio = null;       // laufende Hörprobe
    this._observer = null;
  }

  // -------------------------------------------------------------------------------------------- Laden
  /** Lädt, was eine Seite braucht. Fehler lassen die Seite trotzdem erscheinen (mit weniger Inhalt). */
  async prepare(id) {
    const want = [];
    if ((id === 'bauen' || !id) && !this.data.build) want.push(Promise.all([import('../worldsys/buildCatalog.js'), import('../worldsys/buildingBlueprints.js')]).then(([m, bp]) => { this.data.build = { ...m, getBlueprintById: bp.getBlueprintById }; }));
    if (id === 'welt3d' && !this.data.phases) want.push(import('../npcs/villagerAI.js').then((m) => { this.data.phases = m.TIME_PHASES; }));
    if (id === 'dungeon-editor' && !this.data.themes) want.push(import('../dungeon/themes/index.js').then((m) => { this.data.themes = m.BUILTIN; }));
    if ((id === 'audio-studio' || !id) && !this.data.music) want.push(import('../data/music/index.js').then((m) => { this.data.music = m; }));
    await Promise.all(want.map((p) => p.catch((e) => console.warn('[portal] Daten für „Das Spiel“ nicht geladen', e))));
  }

  // -------------------------------------------------------------------------------------------- Rahmen
  render(id) {
    const p = page(id);
    const body = !p ? this.renderHub() : ({
      geschichte: () => this.renderStory(),
      helden: () => this.renderHeroes(),
      welt3d: () => this.renderLivingWorld(),
      karten: () => this.renderMaps(),
      bosse: () => this.renderBosses(),
      bauen: () => this.renderBuilding(),
      'gebaeude-studio': () => this.renderStudio(),
      'dungeon-editor': () => this.renderDungeonEditor(),
      'audio-studio': () => this.renderAudioStudio(),
    }[p.id])();
    return `<div class="vs-root" data-vs-page="${p ? p.id : 'hub'}">${p ? this.renderPageHero(p) : ''}${body}${p ? this.renderPager(p) : ''}</div>`;
  }

  renderPageHero(p) {
    return `
      <section class="vs-page-hero">
        <div class="vs-page-hero-bg" style="background-image:url('${SHOT(p.shot)}')"></div>
        <div class="vs-page-hero-inner">
          <nav class="vs-crumbs">
            <a href="#/spiel" onclick="window.vaelithPortal.navigateTo('spiel'); return false;">${P('← Das Spiel', '← The Game')}</a>
            <span>/</span><span class="vs-crumb-curr">${esc(L(p.nav))}</span>
          </nav>
          <div class="v-eyebrow">${esc(L(p.eyebrow))}</div>
          <h1 class="vs-page-title">${esc(L(p.title))}</h1>
          <p class="vs-page-lead">${esc(L(p.teaser))}</p>
          <div class="vs-page-tabs">
            ${SHOWCASE_PAGES.map((x) => `<a class="vs-page-tab ${x.id === p.id ? 'active' : ''}" href="#/spiel/${x.id}">${x.icon} ${esc(L(x.nav))}</a>`).join('')}
          </div>
        </div>
      </section>`;
  }

  renderPager(p) {
    const i = SHOWCASE_PAGES.indexOf(p), prev = SHOWCASE_PAGES[i - 1], next = SHOWCASE_PAGES[i + 1];
    const card = (x, dir) => x ? `
      <a class="vs-pager-card vs-pager-${dir}" href="#/spiel/${x.id}" style="background-image:linear-gradient(${dir === 'prev' ? 90 : 270}deg, rgba(13,12,11,0.92), rgba(13,12,11,0.45)), url('${SHOT(x.shot)}')">
        <span class="vs-pager-dir">${dir === 'prev' ? P('← Zurück', '← Previous') : P('Weiter →', 'Next →')}</span>
        <strong>${x.icon} ${esc(L(x.nav))}</strong>
      </a>` : `<a class="vs-pager-card vs-pager-${dir} vs-pager-hub" href="#/spiel"><span class="vs-pager-dir">${P('Übersicht', 'Overview')}</span><strong>🎮 ${P('Das Spiel', 'The Game')}</strong></a>`;
    return `<div class="v-container"><nav class="vs-pager">${card(prev, 'prev')}${card(next, 'next')}</nav></div>`;
  }

  // -------------------------------------------------------------------------------------------- Übersicht
  stats() {
    const loc = gloc();
    const quests = questCatalogue.getAll();
    const bosses = Object.values(BOSS_BANNERS);
    const blueprints = this.data.build ? this.data.build.DEPARTMENTS.reduce((n, d) => n + d.groups.reduce((m, [, ids]) => m + ids.length, 0), 0) : null;
    return [
      { n: mainQuests().length, l: P('Kapitel der Hauptgeschichte', 'Main Story Chapters') },
      { n: quests.filter((q) => q.kind !== 'main').length, l: P('Neben-Quests & Erzählungen', 'Side Quests & Tales') },
      { n: npcCatalogue.getAll().length, l: P('Bewohner & Figuren', 'Townsfolk & Characters') },
      { n: Object.keys(loc.areas || {}).length, l: P('Spielgebiete in Ardun & Uldrun', 'Regions in Ardun & Uldrun') },
      { n: bosses.length, l: P('Bosse, Wächter & Elite', 'Bosses, Wardens & Elites') },
      { n: Object.keys(STATIONS).length, l: P('Stationen im Netz von Uldrun', 'Stations in Uldrun’s Network') },
      ...(blueprints ? [{ n: blueprints, l: P('Baupläne im Baukatalog', 'Blueprints in Build Catalog') }] : []),
      ...(this.data.music ? [{ n: this.data.music.DEFS.length, l: P('Stücke im Soundtrack', 'Soundtrack Compositions') }] : []),
    ];
  }

  renderHub() {
    const loc = gloc();
    const mosaic = ['town_panorama', 'boss_thale_0', 'uldrun_0', 'class_echorufer_0', 'bau_modus_0', 'boss_ormrath_1', 'glutschaechte_2'];
    return `
      <section class="vs-hub-hero">
        <div class="vs-hub-mosaic">
          ${mosaic.map((m, i) => `<div class="vs-mosaic-tile vs-mosaic-${i}" style="background-image:url('${SHOT(m)}')"></div>`).join('')}
        </div>
        <div class="vs-hub-veil"></div>
        <div class="vs-hub-copy">
          <div class="v-eyebrow">${P('EMBERWILD · EIN ACTION-RPG IM BROWSER', 'EMBERWILD · AN ACTION-RPG IN YOUR BROWSER')}</div>
          <h1 class="vs-hub-title">${P('Das Spiel', 'The Game')}</h1>
          <p class="vs-hub-lead">${esc(loc.intro?.lines?.[0] || '')} ${esc(loc.intro?.lines?.[1] || '')}</p>
          <div class="vs-hub-actions">
            <button class="v-btn-launch" onclick="window.vaelithPortal.openLaunchModal()"><span>⚔️</span><span>${P('Spiel starten', 'Play Game')}</span></button>
            <a class="vs-btn-ghost" href="#/spiel/geschichte">📜 ${P('Die Geschichte lesen', 'Read the Story')}</a>
          </div>
        </div>
      </section>

      <section class="vs-stats-band">
        <div class="v-container vs-stats-row">
          ${this.stats().map((s) => `<div class="vs-stat"><strong class="vs-stat-n" data-vs-count="${s.n}">${s.n}</strong><span>${esc(s.l)}</span></div>`).join('')}
        </div>
        <p class="vs-stats-note">${P('Alle Zahlen werden live aus den Spieldaten gelesen.', 'All numbers are read live directly from the game data.')}</p>
      </section>

      <section class="vs-section">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">${P('NEUN WEGE INS SPIEL', 'NINE WAYS INTO THE GAME')}</div>
            <h2 class="v-title-monumental v-title-compact">${P('Was dich in Emberwild erwartet', 'What Awaits You in Emberwild')}</h2>
          </div>
          <div class="vs-hub-grid">
            ${SHOWCASE_PAGES.map((p, i) => `
              <a class="vs-hub-card ${i === 0 ? 'vs-hub-card-wide' : ''}" href="#/spiel/${p.id}">
                <div class="vs-hub-card-img" style="background-image:url('${SHOT(p.shot)}')"></div>
                <div class="vs-hub-card-body">
                  <span class="vs-hub-card-eyebrow">${esc(L(p.eyebrow))}</span>
                  <h3>${p.icon} ${esc(L(p.title))}</h3>
                  <p>${esc(L(p.teaser))}</p>
                  <span class="vs-hub-card-cta">${P('Entdecken →', 'Explore →')}</span>
                </div>
              </a>`).join('')}
          </div>
        </div>
      </section>`;
  }

  /** Abschnitt für die Startseite: ein Filmstreifen zu allen Seiten. */
  renderHomeTeaser() {
    return `
      <section class="vs-home-strip" id="sec-game">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">${P('DAS SPIEL · GESCHICHTE, HELDEN, WERKZEUGE', 'THE GAME · STORY, HEROES, TOOLS')}</div>
            <h2 class="v-title-monumental v-title-compact">${P('Emberwild in Bildern', 'Emberwild in Pictures')}</h2>
            <p class="v-lead-text">${P(
              'Neun Seiten über das Spiel: die ganze Geschichte, die drei Klassen, die lebendige 3D-Welt, Karten beider Welten, die großen Gegner, das Bauen – und die drei Studios, in denen Emberwild entsteht.',
              'Nine pages showcasing the game: the full story, all three classes, the living 3D world, maps of both realms, the great bosses, settlement building — and the three studios powering Emberwild.'
            )}</p>
          </div>
          <div class="vs-film">
            ${SHOWCASE_PAGES.map((p) => `
              <a class="vs-film-frame" href="#/spiel/${p.id}">
                <img src="${SHOT(p.shot)}" alt="${esc(L(p.title))}" loading="lazy">
                <span class="vs-film-label"><em>${p.icon}</em>${esc(L(p.nav))}</span>
              </a>`).join('')}
          </div>
          <div class="vs-home-strip-cta"><a class="v-btn-launch" href="#/spiel"><span>🎮</span><span>${P('Alles über das Spiel →', 'Everything About the Game →')}</span></a></div>
        </div>
      </section>`;
  }

  // -------------------------------------------------------------------------------------------- Geschichte
  renderStory() {
    const loc = gloc();
    const lang = vaelithI18n.getLang();
    const qs = mainQuests();
    const PART_TWO = 7;   // wie ui/quests.js: ab dieser Hauptaufgabe „Die vergessene Vergangenheit“
    const chapterOf = (q) => (q.act || 1) === 1 ? (q.order < PART_TWO ? 'p1' : 'p2') : `a${q.act}`;
    const actInfo = (n) => STORY_ACTS.find((a) => a.id === n);
    const CHAPTERS = {
      p1: {
        num: 'I',
        title: loc.quests_ui?.part_one || P('Das Vermächtnis', 'The Legacy'),
        text: P(
          'Aleit stirbt und hinterlässt einen Splitter. Der Klangturm läutet ohne Hand, unter ihm liegt ein Archiv unter Wasser, darunter brennen die Glutschächte – und am Ende wartet Solvar, der Schwellenrichter, an der Stillen Station.',
          'Aleit dies and leaves behind a shard. The Chiming Tower rings untouched, beneath it lies a flooded archive, deeper still burn the Ember Shafts — and at the end waits Solvar, Judge of the Threshold, at the Silent Station.'
        ),
      },
      p2: {
        num: 'II',
        title: loc.quests_ui?.part_two || P('Die vergessene Vergangenheit', 'The Forgotten Past'),
        text: P(
          'Wer waren die ersten Erbauer? Die Spur führt in den Steinbruch, zur Klause deines Vaters und zu drei Knoten, die zugleich klingen müssen. Im Ahnenhain erwacht Vaelith – und der Orden der Stille will ihn wieder einschließen.',
          'Who were the First Builders? The trail leads to the quarry, your father’s hermitage, and three nodes that must sound in unison. In the Ancestors’ Grove Vaelith awakens — while the Order of Silence moves to seal it away again.'
        ),
      },
      a3: {
        num: 'III',
        title: P(actInfo(3)?.title?.replace(/^Akt [IVX]+ – /, '') || 'Die verborgene Welt', 'The Hidden World'),
        text: P(
          'Das Geflecht ist auch außerhalb der Brannmark gebrochen. Fünf Fäden – Stein, Orden, Krone, Schleier und Tiefe – führen durch die Provinzen bis an die Schwelle zur Kristallhalle.',
          'The Weave is fractured far beyond Brannmark as well. Five threads — Stone, Order, Crown, Veil, and Depth — lead across the provinces right to the threshold of the Crystal Hall.'
        ),
      },
      a4: {
        num: 'IV',
        title: P(actInfo(4)?.title?.replace(/^Akt [IVX]+ – /, '') || 'Vaelith erwacht', 'Vaelith Awakens'),
        text: P(
          'In Uldrun bleibt es hell, weil die Bewohner reihum singen. Doch eine Stimme fehlt – und in der Tiefenkammer liegt die Wahrheit über König Ulrek.',
          'Down in Uldrun the light endures because its citizens take turns singing. Yet one voice is missing — and in the Deep Chamber rests the truth of King Ulrek.'
        ),
      },
    };
    const threshold = endingFor(lang, 'threshold'), finale = endingFor(lang, 'finale');
    let last = null, side = 0, n = 0;
    const entries = qs.map((q) => {
      const ch = chapterOf(q); let head = '';
      if (ch !== last) {
        if (last === 'p1') head += this.renderInterlude(threshold.lines, threshold.card);
        const c = CHAPTERS[ch] || { num: '', title: '', text: '' };
        head += `
          <div class="vs-chapter-head" data-vs-reveal>
            <span class="vs-chapter-num">${c.num}</span>
            <div><div class="v-eyebrow">${ch.startsWith('p') ? P('TEIL', 'PART') : P('AKT', 'ACT')} ${c.num}</div><h2>${esc(c.title)}</h2><p>${esc(c.text)}</p></div>
          </div>`;
        last = ch;
      }
      n++; side++;
      const shot = QUEST_SHOTS[q.id], thread = THREADS[q.thread];
      const zones = [...new Set((q.objectives || []).map((o) => o.area).filter((a) => a && a !== 'town'))];
      return `${head}
        <article class="vs-tl-item ${side % 2 ? 'left' : 'right'} ${shot ? '' : 'vs-tl-text'}" data-vs-reveal>
          <span class="vs-tl-dot" style="${thread ? `--vs-thread:${thread[1]}` : ''}">${n}</span>
          <div class="vs-tl-card">
            ${shot ? `<div class="vs-tl-media">${shotImg(shot, qText(q, 'title'))}</div>` : ''}
            <div class="vs-tl-body">
              <div class="vs-tl-meta">
                ${thread ? `<span class="vs-thread" style="--vs-thread:${thread[1]}">${P('Faden:', 'Thread:')} ${esc(L(thread[0]))}</span>` : ''}
                ${q.giver ? `<span>${P('von', 'from')} ${esc(npcName(q.giver))}</span>` : ''}
                ${zones.slice(0, 3).map((a) => ZONE_OF_AREA[a] ? `<a href="#/world/${ZONE_OF_AREA[a]}">📍 ${esc(areaName(a))}</a>` : `<span>📍 ${esc(areaName(a))}</span>`).join('')}
              </div>
              <h3>${esc(qText(q, 'title'))}</h3>
              <p>${esc(qText(q, 'description') || qText(q, 'summary'))}</p>
              <button class="vs-link-btn" onclick="window.vaelithPortal.openWikiQuest('${q.id}')">${P('Im Archiv ansehen →', 'View in Archives →')}</button>
            </div>
          </div>
        </article>`;
    }).join('');

    return `
      <section class="vs-prologue">
        <div class="v-container vs-prologue-inner">
          <div class="v-eyebrow">${P('PROLOG · WIE DAS SPIEL BEGINNT', 'PROLOGUE · HOW THE JOURNEY BEGINS')}</div>
          ${(loc.intro?.lines || []).map((l, i) => `<p class="vs-prologue-line" data-vs-reveal style="--vs-d:${i * 80}ms">${esc(l)}</p>`).join('')}
        </div>
      </section>
      <section class="vs-section vs-timeline-wrap">
        <div class="v-container">
          <div class="vs-timeline">${entries}</div>
          ${this.renderInterlude(finale.lines, finale.card, true)}
        </div>
      </section>`;
  }

  renderInterlude(lines, card, final = false) {
    return `
      <div class="vs-interlude ${final ? 'vs-interlude-final' : ''}" data-vs-reveal>
        <div class="vs-interlude-glow"></div>
        <div class="v-eyebrow">${esc(card?.panel || '')}</div>
        ${lines.filter((l) => l.style !== 'title').map((l) => `<p>${esc(l.text)}</p>`).join('')}
        <h3>${esc(card?.title || '')}</h3>
        <p class="vs-interlude-next">${esc((card?.next || '').replace('{name}', P('Held', 'Hero')))}</p>
      </div>`;
  }

  // -------------------------------------------------------------------------------------------- Klassen
  renderHeroes() {
    const loc = gloc();
    const SHOTS = { ironclad: ['class_glutwaechter_0', 'class_glutwaechter_1'], hexweaver: ['class_fadenweber_6', 'class_fadenweber_0'], gravecaller: ['class_echorufer_0', 'class_echorufer_1'] };
    const max = { life: 140, armor: 30, moveSpeed: 6, critChance: 10 };
    const label = { life: P('Leben', 'Life'), armor: P('Rüstung', 'Armor'), moveSpeed: P('Tempo', 'Speed'), critChance: P('Krit-Chance', 'Crit Chance') };
    const ELEM = { physical: '⚔️', fire: '🔥', frost: '❄️', lightning: '⚡', shadow: '🌑' };
    return `
      <section class="vs-section">
        <div class="v-container">
          <p class="vs-intro-quote">${esc(loc.saga?.veilLore || P('„Glutwächter, Fadenweber, Echorufer. Ihr habt drei Wörter für dieselbe Sache.“', '“Ember Warden, Threadweaver, Echo Caller. You have three words for the same thing.”'))}</p>
          <div class="vs-heroes">
            ${CLASS_IDS.map((id) => {
              const c = CLASSES[id], t = loc.create?.classes?.[id] || {}, [heir, rest] = String(t.desc || '').split(/:\s*/);
              return `
                <article class="vs-hero-card" style="--vs-cls:${c.color}; --vs-cls-light:${c.lightColor}">
                  <div class="vs-hero-media">
                    ${shotImg(SHOTS[id][0], t.name || c.name)}
                    ${shotImg(SHOTS[id][1], t.name || c.name, 'vs-hero-alt')}
                    <span class="vs-hero-res">${esc(t.res || c.resource?.name)}</span>
                  </div>
                  <div class="vs-hero-body">
                    <span class="vs-hero-heir">${esc(heir)}</span>
                    <h2>${esc(t.name || c.name)}</h2>
                    <p>${esc(rest || t.desc || c.blurb)}</p>
                    <div class="vs-hero-stats">
                      ${Object.keys(max).map((k) => `
                        <div class="vs-bar"><span>${label[k]}</span><i style="--vs-v:${Math.min(1, (c.base[k] || 0) / max[k])}"></i><b>${c.base[k]}${k === 'critChance' ? ' %' : ''}</b></div>`).join('')}
                    </div>
                    <h4>${P('Fertigkeiten nach Stufe', 'Skills by Level')}</h4>
                    <ol class="vs-skill-ladder">
                      ${SKILLS[id].map((s) => `<li><span class="vs-skill-lv">${s.unlock}</span><span class="vs-skill-el">${ELEM[s.element] || '✦'}</span>${esc(loc.skills?.[s.id]?.name || s.name)}</li>`).join('')}
                    </ol>
                  </div>
                </article>`;
            }).join('')}
          </div>
        </div>
      </section>
      <section class="vs-section vs-band">
        <div class="v-container vs-split">
          <div>
            <div class="v-eyebrow">${P('TALENTE, AUSRÜSTUNG, INVENTAR', 'TALENTS, EQUIPMENT, INVENTORY')}</div>
            <h2 class="v-title-monumental v-title-compact">${P('Jeder Held wird anders', 'Every Hero Grows Differently')}</h2>
            <p class="v-lead-text">${P(
              'Talentbäume pro Klasse, Ausrüstung in sechs Seltenheitsstufen mit Affixen, Set-Boni und einer Fertigkeitenleiste mit bis zu acht Plätzen. Was du findest, verändert, wie du spielst.',
              'Class talent trees, gear across six rarity tiers with affixes, set bonuses, and an expandable action bar with up to eight skill slots. Everything you uncover reshapes how you fight.'
            )}</p>
          </div>
          <div class="vs-stack">
            ${shotImg('ui_talents', P('Talentbaum', 'Talent Tree'))}
            ${shotImg('ui_inventory', P('Inventar', 'Inventory'))}
          </div>
        </div>
      </section>`;
  }

  // -------------------------------------------------------------------------------------------- Lebendige Welt
  renderLivingWorld() {
    const phases = this.data.phases || [];
    const HOURS = ['06:00 – 12:00', '12:00 – 18:00', '18:00 – 22:00', '22:00 – 06:00'];
    const ICON = { morning: '🌅', midday: '☀️', evening: '🔥', night: '🌙' };
    const chains = Object.entries(TASK_CHAINS);
    const residents = npcCatalogue.getAll().filter((n) => !n.story);
    return `
      <section class="vs-section">
        <div class="v-container">
          <figure class="vs-frame vs-frame-wide">
            ${shotImg('welt3d_hud_0', P('Third-Person-Ansicht mit HUD', 'Third-Person View with HUD'))}
            <figcaption>${P('Third-Person-Ansicht in Hallstein: Kompass, Questverfolgung, Fertigkeitenleiste und Lebens- und Ressourcenkugeln.', 'Third-person view in Hallstein: compass, quest tracker, action bar, and integrated vitality & resonance gauges.')}</figcaption>
          </figure>
          <div class="vs-feature-row">
            ${[
              ['🎥', P('Zwei Kameras', 'Two Cameras'), P('Klassische Iso-Sicht für den Überblick im Kampf oder Third-Person direkt hinter dem Helden – jederzeit umschaltbar.', 'Classic isometric view for tactical combat clarity or third-person right behind your hero — toggleable at any moment.')],
              ['🖱️', P('Die Welt anfassen', 'Touch the World'), P('In der Third-Person-Sicht klickst du Türen, Truhen, Bewohner und Gegner direkt an und kannst den Blick bis in den Himmel heben.', 'In third-person mode you interact directly with doors, chests, townsfolk, and foes, and look freely up to the sky.')],
              ['🌦️', P('Tag, Nacht, Wetter', 'Day, Night & Weather'), P('Vier Tagesabschnitte, Gewitter, Nebel und Glut im Regen verändern Licht, Stimmung und Musik.', 'Four daily phases, thunderstorms, fog, and glowing rain reshape lighting, mood, and live music.')],
              ['🧠', P('Bewohner mit Gedächtnis', 'Townsfolk With Memory'), P('Die Leute von Hallstein erinnern sich, was du getan hast, tragen Gerüchte weiter und pflegen Freundschaften untereinander.', 'Hallstein’s residents remember your deeds, spread rumors, and form lasting relationships with one another.')],
            ].map(([i, h, t]) => `<div class="vs-feature"><span>${i}</span><h3>${h}</h3><p>${t}</p></div>`).join('')}
          </div>
        </div>
      </section>

      <section class="vs-section vs-band">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">${P('TAGESABLAUF · npcs/villagerAI.js', 'DAILY RHYTHM · npcs/villagerAI.js')}</div>
            <h2 class="v-title-monumental v-title-compact">${P('Ein Tag in Hallstein', 'A Day in Hallstein')}</h2>
          </div>
          <div class="vs-day">
            ${phases.map((ph, i) => {
              const phEn = vaelithI18n.isEn() ? DAY_PHASE_EN[ph.id] : null;
              return `
              <div class="vs-day-phase vs-day-${ph.id}">
                <span class="vs-day-icon">${ICON[ph.id] || '•'}</span>
                <span class="vs-day-hours">${HOURS[i] || ''}</span>
                <h3>${esc(phEn?.label || ph.label)}</h3>
                <p>${esc(phEn?.sub || ph.sub)}</p>
              </div>`;
            }).join('') || `<p class="vs-muted">${P('Der Tagesablauf konnte nicht geladen werden.', 'Could not load daily schedule.')}</p>`}
          </div>
        </div>
      </section>

      <section class="vs-section">
        <div class="v-container vs-split vs-split-rev">
          <div class="vs-stack">
            ${shotImg('town_forge', P('Schmiede in Hallstein', 'Forge in Hallstein'))}
            ${shotImg('town_market', P('Markt in Hallstein', 'Market in Hallstein'))}
          </div>
          <div>
            <div class="v-eyebrow">${chains.length} ${P('ARBEITSKETTEN', 'WORK CHAINS')}</div>
            <h2 class="v-title-monumental v-title-compact">${P('Jeder hat zu tun', 'Everyone Has a Craft')}</h2>
            <p class="v-lead-text">${P(
              'Bewohner arbeiten nicht auf der Stelle: Sie laufen von Station zu Station, und jede Kette hat ihre eigenen Schritte und Sätze.',
              'Residents don’t stand idle in place: they walk from station to station, carrying out multi-step crafts with their own barks and routines.'
            )}</p>
            <div class="vs-chains">
              ${chains.slice(0, 8).map(([, c]) => `
                <details class="vs-chain">
                  <summary>${esc(c.name)} <small>${c.steps.length} ${P('Schritte', 'steps')}</small></summary>
                  <ol>${c.steps.map((s) => `<li>${esc(s.label)}${s.bark ? `<em>„${esc(s.bark)}“</em>` : ''}</li>`).join('')}</ol>
                </details>`).join('')}
            </div>
          </div>
        </div>
      </section>

      <section class="vs-section vs-band">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">${residents.length} ${P('BEWOHNER', 'RESIDENTS')}</div>
            <h2 class="v-title-monumental v-title-compact">${P('Die Leute von Hallstein', 'The Folk of Hallstein')}</h2>
          </div>
          <div class="vs-people">
            ${residents.map((n) => `
              <button class="vs-person" onclick="window.vaelithPortal.openWikiSection('npcs')">
                <span class="vs-person-mark">${esc((n.name || '?').replace(/^(Hauptmann|Meister|Bauer|Bäuerin|Prior)\s+/, '').charAt(0))}</span>
                <strong>${esc(n.name)}</strong><small>${esc(n.jobTitle || n.title || '')}</small>
              </button>`).join('')}
          </div>
          <figure class="vs-frame vs-frame-narrow">
            ${shotImg('npc_maren', 'Maren Lichtweg')}
            <figcaption>${P(
              'Maren Lichtweg, Heilerin und Freundin Aleits – sie erkennt den Splitter deiner Mutter sofort.',
              'Maren Lichtweg, healer and friend of Aleit — she recognizes your mother’s shard the instant she sees it.'
            )}</figcaption>
          </figure>
        </div>
      </section>`;
  }

  // -------------------------------------------------------------------------------------------- Karten
  renderMaps() {
    const loc = gloc();
    const R = REGIONS.wendelauen, places = R.places;
    const pos = (id) => places.find((p) => p.id === id)?.map || [0, 0];
    const X = (v) => v * 1.5;
    const KIND = { town: '🏰', fields: '🌾', tower: '🔔', crypt: '🌊', shaft: '🔥', station: '💠', quarry: '⛏️', hermitage: '🛖', moor: '🌫️', gorge: '🐦', barrows: '🪦', abbey: '⛪', maw: '🌀' };
    const travel = places.filter((p) => p.travel);
    const [W, H] = ULDRUN_SIZE;
    const sx = (p) => p[0] / 100 * W, sy = (p) => p[1] / 100 * H;
    const U = loc.uldrun || {};
    return `
      <section class="vs-section">
        <div class="v-container">
          <div class="vs-map-switch" role="tablist">
            <button class="vs-map-tab active" data-vs-map="ardun">☀️ ${esc(U.tab_ardun || 'Ardun')} · ${P('Oberwelt', 'Surface')}</button>
            <button class="vs-map-tab" data-vs-map="uldrun">💠 ${esc(U.tab_uldrun || 'Uldrun')} · ${P('Unterwelt', 'Underworld')}</button>
          </div>

          <div class="vs-map-panel active" data-vs-map-panel="ardun">
            <div class="vs-split">
              <div>
                <div class="v-eyebrow">${P('DIE WELTKARTE', 'THE WORLD MAP')}</div>
                <h2 class="v-title-monumental v-title-compact">Ardun</h2>
                <p class="v-lead-text">${P(
                  'Die Oberwelt besteht aus Provinzen: Brannmark mit Hallstein und den Wendelauen, Mondrach, Malsken, die Stillen Lande und Okumira. Auf der Weltkarte reist du zwischen ihnen; jede Provinz hat eigene Landschaften, Dörfer und Erzählungen.',
                  'The surface spans vast provinces: Brannmark with Hallstein and the Wendelauen, Mondrach, Malsken, the Quiet Lands, and Okumira. You travel between them on the world map — each province holding its own terrain, villages, and tales.'
                )}</p>
                <p class="vs-muted">${P('Später zeigt dieselbe Karte auch den Netzplan von Uldrun – sobald deine Signatur dort registriert ist.', 'Later, the same map reveals Uldrun’s transit network — once your signature is registered below.')}</p>
              </div>
              <figure class="vs-frame">${shotImg('map_ardun_view', P('Weltkarte von Ardun im Spiel', 'Ardun World Map in-game'))}<figcaption>${P('Die Weltkarte im Spiel.', 'The world map in-game.')}</figcaption></figure>
            </div>

            <div class="vs-atlas">
              <div class="vs-atlas-map">
                <svg viewBox="0 0 150 100" class="vs-wend-svg" aria-label="${P('Reisekarte der Wendelauen', 'Travel map of the Wendelauen')}">
                  <defs>
                    <radialGradient id="vsParch" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#3a2d1c"/><stop offset="1" stop-color="#140f0a"/></radialGradient>
                    <filter id="vsGlow"><feGaussianBlur stdDeviation="0.8"/></filter>
                  </defs>
                  <rect width="150" height="100" fill="url(#vsParch)"/>
                  <path d="M ${X(20)} 64 C 30 55, 45 60, ${X(49)} 53 S 90 62, ${X(64)} 69" class="vs-wend-river"/>
                  ${travel.filter((p) => p.id !== 'town').map((p) => `<line x1="${X(pos('greyfields')[0])}" y1="${pos('greyfields')[1]}" x2="${X(p.map[0])}" y2="${p.map[1]}" class="vs-wend-road"/>`).join('')}
                  ${R.links.map(([a, b]) => `<line x1="${X(pos(a)[0])}" y1="${pos(a)[1]}" x2="${X(pos(b)[0])}" y2="${pos(b)[1]}" class="vs-wend-link ${places.find((p) => p.id === b)?.travel ? '' : 'deep'}"/>`).join('')}
                  ${places.map((p) => `
                    <g class="vs-wend-place ${p.travel ? 'travel' : 'deep'}" data-vs-place="${p.id}" tabindex="0" transform="translate(${X(p.map[0])} ${p.map[1]})">
                      <circle r="${p.kind === 'town' ? 4.2 : 3}" class="vs-wend-halo"/>
                      <circle r="${p.kind === 'town' ? 2.6 : 1.8}" class="vs-wend-core"/>
                      <text y="${p.map[1] > 80 ? -5 : 6.5}" text-anchor="middle">${esc(areaName(p.area))}</text>
                    </g>`).join('')}
                </svg>
              </div>
              <aside class="vs-atlas-card" id="vs-atlas-card">
                <div class="v-eyebrow">${P('REISEKARTE · DIE WENDELAUEN', 'TRAVEL MAP · THE WENDELAUEN')}</div>
                <h3>${P('Fahre über einen Ort', 'Select or Hover a Location')}</h3>
                <p>${P(
                  'Goldene Punkte erreichst du über Wegweiser und die Reisekarte. Türkise Punkte liegen in der Tiefe und sind nur zu Fuß erreichbar: vom Klangturm hinab ins Archiv, in die Glutschächte, zur stillen Station und weiter nach Uldrun.',
                  'Golden markers are reachable via signposts and the travel map. Teal markers lie deep underground and must be reached on foot: down from the Chiming Tower into the Archive, the Ember Shafts, the Silent Station, and onward to Uldrun.'
                )}</p>
                <ul class="vs-atlas-legend">
                  ${places.map((p) => `<li data-vs-place-li="${p.id}"><span>${KIND[p.kind] || '•'}</span>${esc(areaName(p.area))}</li>`).join('')}
                </ul>
              </aside>
            </div>
          </div>

          <div class="vs-map-panel" data-vs-map-panel="uldrun">
            <div class="vs-split">
              <div>
                <div class="v-eyebrow">${esc((U.sub || '').toUpperCase())}</div>
                <h2 class="v-title-monumental v-title-compact">${esc(U.title || 'Uldrun')}</h2>
                <p class="v-lead-text">${P(
                  `Unter jeder Provinz Arduns liegt ein Bezirk von Uldrun. ${Object.keys(STATIONS).length} Stationen, verbunden durch Hauptlinien, Stollen und Strömungsbahnen – viele davon seit dem Bruch gebrochen.`,
                  `Beneath every province of Ardun lies a district of Uldrun. ${Object.keys(STATIONS).length} stations linked by main lines, galleries, and stream tracks — many fractured since the Breaking.`
                )} ${esc(U.foot || '')}</p>
                <p class="vs-muted">${P('Einstieg:', 'Entry:')} ${esc(U.stations?.[ENTRY_STATION] || ENTRY_STATION)} – ${esc(U.entry_hint || '')}</p>
              </div>
              <figure class="vs-frame">${shotImg('ui_uldrun', P('Unterwelt-Karte im Spiel', 'Underworld Map in-game'))}<figcaption>${P('Der Netzplan im Spiel.', 'The transit network in-game.')}</figcaption></figure>
            </div>
            <div class="vs-uldrun">
              <div class="vs-uldrun-map">
                <img src="assets/maps/uldrun_night.jpg" alt="Uldrun" loading="lazy">
                <svg viewBox="0 0 ${W} ${H}" class="vs-uldrun-svg" preserveAspectRatio="none">
                  ${LINES.map(([a, b, type, broken]) => STATIONS[a] && STATIONS[b] ? `<line x1="${sx(STATIONS[a].map)}" y1="${sy(STATIONS[a].map)}" x2="${sx(STATIONS[b].map)}" y2="${sy(STATIONS[b].map)}" class="vs-ul-line ${type} ${broken ? 'broken' : ''}"/>` : '').join('')}
                  ${Object.entries(STATIONS).map(([id, s]) => `
                    <g class="vs-ul-station ${s.hub ? 'hub' : ''} ${id === ENTRY_STATION ? 'entry' : ''}" data-vs-station="${id}" transform="translate(${sx(s.map)} ${sy(s.map)})" style="--vs-dc:${DISTRICTS[s.district]?.color || '#ccc'}">
                      <circle r="${s.hub ? 15 : 9}"/>
                    </g>`).join('')}
                  ${Object.entries(DISTRICTS).map(([id, d]) => `<text class="vs-ul-district ${d.sealed ? 'sealed' : ''}" x="${d.label[0] / 100 * W}" y="${d.label[1] / 100 * H}" text-anchor="middle" style="fill:${d.color}">${esc(U.districts?.[id] || id)}</text>`).join('')}
                </svg>
                <div class="vs-ul-tip" id="vs-ul-tip"></div>
              </div>
              <div class="vs-ul-legend">
                <span><i class="main"></i>${esc(U.legend_main || P('Hauptlinie', 'Main line'))}</span>
                <span><i class="gallery"></i>${esc(U.legend_gallery || P('Stollen', 'Gallery'))}</span>
                <span><i class="stream"></i>${esc(U.legend_stream || P('Strömungsbahn', 'Streamway'))}</span>
                <span><i class="broken"></i>${esc(U.legend_broken || P('gebrochen', 'broken'))}</span>
              </div>
              <div class="vs-districts">
                ${Object.entries(DISTRICTS).map(([id, d]) => `
                  <div class="vs-district" style="--vs-dc:${d.color}">
                    <strong>${esc(U.districts?.[id] || id)}</strong>
                    <span>${esc(U.under?.[id] || '')}${d.sealed ? P(' · gesperrt', ' · sealed') : ''}</span>
                    <small>${Object.values(STATIONS).filter((s) => s.district === id).length} ${P('Stationen', 'Stations')}</small>
                  </div>`).join('')}
              </div>
            </div>
          </div>
        </div>
      </section>`;
  }

  // -------------------------------------------------------------------------------------------- Bosse
  renderBosses() {
    const lang = vaelithI18n.getLang();
    const all = Object.values(BOSS_BANNERS).map((b) => localizeBanner(b, lang));
    const bosses = all.filter((b) => b.kind === 'boss').sort((a, b) => (BOSS_LEVEL[a.id] || 99) - (BOSS_LEVEL[b.id] || 99));
    const minis = all.filter((b) => b.kind === 'miniboss' || b.kind === 'elite');
    const guardians = (RIFT_GUARDIANS || []).map((id) => localizeBanner(BOSS_BANNERS[id], lang)).filter(Boolean);
    const zoneLink = (a) => ZONE_OF_AREA[a] ? `<a href="#/world/${ZONE_OF_AREA[a]}">📍 ${esc(areaName(a))}</a>` : `<span>📍 ${esc(areaName(a))}</span>`;
    return `
      <section class="vs-bosses">
        ${bosses.map((b, i) => {
          const shots = BOSS_SHOTS[b.id] || [];
          return `
            <article class="vs-boss ${i % 2 ? 'rev' : ''}" style="--vs-boss:${b.color}" data-vs-reveal>
              <div class="vs-boss-media">
                ${shots[0] ? shotImg(shots[0], b.name) : ''}
                ${shots[1] ? shotImg(shots[1], b.name, 'vs-boss-alt') : ''}
              </div>
              <div class="vs-boss-copy">
                <div class="vs-boss-tags">
                  <span class="vs-boss-lv">${P('Stufe', 'Level')} ${BOSS_LEVEL[b.id] || '?'}</span>
                  ${zoneLink(b.area)}
                  ${b.area === 'stromschlund' ? `<span>🌍 ${P('Weltboss', 'World Boss')}</span>` : `<span>📜 ${P('Hauptgeschichte', 'Main Story')}</span>`}
                </div>
                <h2>${esc(b.name)}</h2>
                <div class="vs-boss-title">${esc(b.title)}</div>
                <blockquote>„${esc(b.intro)}“</blockquote>
                <ol class="vs-boss-phases">
                  <li><b>${P('Phase 1', 'Phase 1')}</b>${P('Der Kampf beginnt.', 'The battle begins.')}</li>
                  ${Object.entries(b.phases || {}).map(([k, v]) => `<li><b>Phase ${k}</b>${esc(v)}</li>`).join('')}
                </ol>
                <details class="vs-spoiler"><summary>${P('Wie es endet (Spoiler)', 'How it ends (Spoiler)')}</summary><p>${esc(b.death)}</p></details>
              </div>
            </article>`;
        }).join('')}
      </section>
      <section class="vs-section vs-band">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">${P('ZWISCHENGEGNER & ELITE', 'MINI-BOSSES & ELITES')}</div>
            <h2 class="v-title-monumental v-title-compact">${P('Was auf dem Weg lauert', 'What Lurks Along the Road')}</h2>
          </div>
          <div class="vs-foes">
            ${minis.map((b) => `
              <div class="vs-foe" style="--vs-boss:${b.color}">
                <span class="vs-foe-kind">${b.kind === 'elite' ? 'Elite' : P('Zwischengegner', 'Mini-Boss')}</span>
                <h3>${esc(b.name)}</h3><div class="vs-boss-title">${esc(b.title)}</div>
                <p>„${esc(b.intro)}“</p>
                ${zoneLink(b.area)}
              </div>`).join('')}
          </div>
          <div class="v-section-head v-section-head-compact" style="margin-top:48px">
            <div class="v-eyebrow">${P('GEFLECHTRISSE', 'WEAVE RIFTS')}</div>
            <h2 class="v-title-monumental v-title-compact">${P('Die Risswächter', 'The Rift Guardians')}</h2>
            <p class="v-lead-text">${P(
              'Über den Rissobelisken in Hallstein betrittst du Geflechtrisse. Jeder hat seinen Wächter – und die Schwierigkeit wächst mit dir.',
              'Through Hallstein’s Rift Obelisk you step into Weave Rifts. Each has its own guardian — and the challenge scales alongside you.'
            )}</p>
          </div>
          <div class="vs-guardians">
            ${guardians.map((b) => `
              <div class="vs-guardian" style="--vs-boss:${b.color}">
                <div class="vs-guardian-sigil"></div>
                <h3>${esc(b.name)}</h3>
                <p>„${esc(b.intro)}“</p>
                <small>${esc(Object.values(b.phases || {})[0] || '')}</small>
              </div>`).join('')}
          </div>
          <figure class="vs-frame vs-frame-narrow">${shotImg('riss_0', P('Ein Geflechtriss', 'A Weave Rift'))}<figcaption>${P('Ein Geflechtriss – Fels über dem Nichts.', 'A Weave Rift — stone suspended above the void.')}</figcaption></figure>
        </div>
      </section>`;
  }

  // -------------------------------------------------------------------------------------------- Bauen
  renderBuilding() {
    const loc = gloc();
    const B = this.data.build;
    const depts = (B?.DEPARTMENTS || []).filter((d) => d.groups.length);
    const nameOf = (id) => { try { return B?.getBlueprintById?.(id)?.name || id; } catch (e) { return id; } };
    const tiers = [1, 2, 3, 4].map((n) => ({ n, title: loc.progression?.[`tier${n}_title`], desc: loc.progression?.[`tier${n}_desc`] }));
    const tools = Object.entries(loc.buildMode || {}).filter(([k]) => !k.endsWith('_title'));
    const TOOL_ICON = { move_structure: '✋', pipette_structure: '💧', rotate_structure: '↻', center_structure: '🎯', demolish_structure: '🔨', rotate_15: '🧭', grid_snap: '▦', scaffold_mode: '🪜', path_painting: '🛤️', center_hamlet: '🏰', undo: '↶', redo: '↷', exit_build: '🚪' };
    const totalBps = depts.reduce((n, d) => n + d.groups.reduce((m, [, ids]) => m + ids.length, 0), 0);
    return `
      <section class="vs-section">
        <div class="v-container vs-split">
          <figure class="vs-frame">${shotImg('bau_modus_0', P('Bau-Modus in Hallstein', 'Build Mode in Hallstein'))}<figcaption>${P('Der Bau-Modus: Bauplan wählen, mit Raster setzen, drehen, fertig.', 'Build Mode: choose a blueprint, snap to grid, rotate, and build.')}</figcaption></figure>
          <div>
            <div class="v-eyebrow">${P('DER BAU-MODUS', 'BUILD MODE')}</div>
            <h2 class="v-title-monumental v-title-compact">${P('Hallstein wächst mit dir', 'Hallstein Grows With You')}</h2>
            <p class="v-lead-text">${P(
              'Im Bau-Modus wird die Welt zur Baustelle: Gebäude aus dem Katalog setzen, Wege pflastern, Mauern ziehen. Bewohner beziehen neue Häuser und Werkstätten und arbeiten dort in ihren eigenen Arbeitsketten.',
              'Build mode turns your settlement into a living construction site: place buildings from the catalog, pave roads, raise walls. Residents move into new homes and workshops and carry out their daily work chains.'
            )}</p>
            <div class="vs-tools">
              ${tools.map(([k, v]) => `<span class="vs-tool"><i>${TOOL_ICON[k] || '•'}</i>${esc(v)}</span>`).join('')}
            </div>
          </div>
        </div>
      </section>

      <section class="vs-section vs-band">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">${P('AUSBAUSTUFEN DER SIEDLUNG', 'SETTLEMENT UPGRADE TIERS')}</div>
            <h2 class="v-title-monumental v-title-compact">${P('Vom Lager zur Herrschaft', 'From Camp to Stronghold')}</h2>
          </div>
          <div class="vs-tiers">
            ${tiers.map((t) => `<div class="vs-tier"><span class="vs-tier-n">${ROMAN[t.n]}</span><h3>${esc(t.title)}</h3><p>${esc(t.desc)}</p></div>`).join('')}
          </div>
        </div>
      </section>

      <section class="vs-section">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">${P('DER BAUKATALOG · worldsys/buildCatalog.js', 'THE BUILD CATALOG · worldsys/buildCatalog.js')}</div>
            <h2 class="v-title-monumental v-title-compact">${P(`${totalBps} Baupläne in ${depts.length} Abteilungen`, `${totalBps} Blueprints across ${depts.length} Categories`)}</h2>
          </div>
          ${depts.length ? `
          <div class="vs-dept-tabs">
            ${depts.map((d, i) => `<button class="vs-dept-tab ${i === 0 ? 'active' : ''}" data-vs-dept="${d.id}">${esc(d.label)}</button>`).join('')}
          </div>
          ${depts.map((d, i) => `
            <div class="vs-dept ${i === 0 ? 'active' : ''}" data-vs-dept-panel="${d.id}">
              <p class="vs-dept-text"><strong>${esc(d.title)}.</strong> ${esc(d.text)}</p>
              ${d.groups.map(([g, ids]) => `
                <h4 class="vs-dept-group">${esc(g)}</h4>
                <div class="vs-bp-grid">
                  ${ids.map((id) => `
                    <div class="vs-bp">
                      <div class="vs-bp-thumb"><img src="assets/thumbnails/buildings/${id}.webp" alt="" loading="lazy" onerror="this.parentNode.classList.add('none')"></div>
                      <span>${esc(nameOf(id))}</span>
                    </div>`).join('')}
                </div>`).join('')}
            </div>`).join('')}` : `<p class="vs-muted">${P('Der Baukatalog konnte nicht geladen werden.', 'Could not load the build catalog.')}</p>`}
          <div class="vs-cta-row">
            <a class="v-btn-launch" href="#/spiel/gebaeude-studio"><span>🏛️</span><span>${P('Eigene Gebäude entwerfen →', 'Design Custom Buildings →')}</span></a>
            <a class="vs-btn-ghost" href="#/architect/buildings">${P('Direkt ins 3D-Studio', 'Open 3D Studio')}</a>
          </div>
        </div>
      </section>`;
  }

  // -------------------------------------------------------------------------------------------- Gebäudestudio
  renderStudio() {
    return `
      <section class="vs-section">
        <div class="v-container">
          <div class="vs-browser">
            <div class="vs-browser-bar"><i></i><i></i><i></i><span>Vaelith-Portal · The Architect</span></div>
            ${shotImg('studio_ui_0', P('Das 3D-Gebäudestudio', 'The 3D Building Studio'))}
          </div>
          <div class="vs-feature-row">
            ${[
              ['🧱', P('Bauteil für Bauteil', 'Piece by Piece'), P('Wände, Böden, Dächer, Fenster, Türen, Treppen und Zierrat auf einem Raster setzen, drehen und stapeln.', 'Place, rotate, and stack walls, floors, roofs, windows, doors, stairs, and props on a precision grid.')],
              ['🎨', P('Materialien & Farben', 'Materials & Colors'), P('Fachwerk, Quaderstein, Holz, Ziegel – mit Farbtönen für alles aus Holz, Stein und Stoff.', 'Timber frame, ashlar stone, wood, brick — with custom palettes for every surface.')],
              ['📚', P('Vorlagen & eigene Pläne', 'Templates & Custom Plans'), P('Mit fertigen Vorlagen starten oder eigene Entwürfe speichern, laden und als Datei weitergeben.', 'Start from official templates or save, load, and share your own drafts as compact codes.')],
              ['🏘️', P('Direkt ins Spiel', 'Straight Into the Game'), P('Was du hier entwirfst, landet als Bauplan unter „Entwürfe“ im Baukatalog des Spiels.', 'Everything you design appears as a blueprint in the game’s settlement catalog.')],
            ].map(([i, h, t]) => `<div class="vs-feature"><span>${i}</span><h3>${h}</h3><p>${t}</p></div>`).join('')}
          </div>
        </div>
      </section>
      <section class="vs-section vs-band">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">${P('VORLAGEN AUS DEM STUDIO', 'STUDIO TEMPLATES')}</div>
            <h2 class="v-title-monumental v-title-compact">${P('Drei Häuser, drei Stile', 'Three Buildings, Three Styles')}</h2>
          </div>
          <div class="vs-polaroids">
            ${[['studio_cottage', P('Fachwerk-Bauernhaus', 'Timber-Frame Cottage')], ['studio_forge', P('Schmiede', 'Forge')], ['studio_tavern', P('Taverne', 'Tavern')]].map(([s, t], i) => `
              <figure class="vs-polaroid" style="--vs-rot:${[-3, 1.5, -1][i]}deg">${shotImg(s, t)}<figcaption>${t}</figcaption></figure>`).join('')}
          </div>
          <figure class="vs-frame vs-frame-wide">${shotImg('studio_ui_1', P('Gebäudestudio mit Bauteilen', 'Building Studio with modular parts'))}<figcaption>${P('Bauteile, Materialien und die Vorschau in Echtzeit.', 'Modular parts, materials, and real-time 3D preview.')}</figcaption></figure>
          <div class="vs-cta-row">
            <a class="v-btn-launch" href="#/architect/buildings"><span>🏛️</span><span>${P('3D-Studio jetzt öffnen', 'Open 3D Studio Now')}</span></a>
            <span class="vs-muted">${P('Läuft direkt im Browser – ohne das Spiel zu starten.', 'Runs straight in your browser — without starting the game.')}</span>
          </div>
        </div>
      </section>`;
  }

  // -------------------------------------------------------------------------------------------- Dungeon-Editor
  renderDungeonEditor() {
    const themes = this.data.themes || [];
    return `
      <section class="vs-section">
        <div class="v-container">
          <div class="vs-compare" id="vs-compare">
            ${shotImg('dungeon_editor_2', P('Dungeon im Spiel', 'Dungeon in-game'), 'vs-compare-under')}
            <div class="vs-compare-over">${shotImg('dungeon_editor_ui', P('Dungeon-Editor', 'Dungeon Editor'))}</div>
            <input type="range" min="0" max="100" value="52" class="vs-compare-range" aria-label="${P('Editor und Spiel vergleichen', 'Compare editor and in-game view')}">
            <span class="vs-compare-tag left">Editor</span><span class="vs-compare-tag right">${P('Im Spiel', 'In-Game')}</span>
          </div>
          <p class="vs-muted vs-center">${P('Schieberegler ziehen: links der Editor, rechts derselbe Dungeon im Spiel.', 'Drag the slider: left shows the editor, right shows the exact same dungeon live in-game.')}</p>
          <div class="vs-feature-row">
            ${[
              ['✏️', P('Räume malen', 'Paint Chambers'), P('Grundriss Zelle für Zelle zeichnen, Höhen und Treppen setzen, Wasser, Lava oder Abgründe einfüllen.', 'Paint floorplans cell by cell, raise elevations and stairs, and fill basins with water, lava, or chasms.')],
              ['🚪', P('Türen & Fallen', 'Doors & Traps'), P('Türen, Hebel, Fallen und Geheimgänge an Kanten und Zellen setzen – mit eigenen Einstellungen.', 'Place doors, levers, traps, and secret passages on edges and tiles — each individually configurable.')],
              ['👹', P('Gegner & Beute', 'Foes & Treasure'), P('Gegnergruppen, Truhen, Lampen und Requisiten platzieren. Licht und Stimmung kommen vom Thema.', 'Stage enemy packs, chests, torches, and props. Lighting and mood adapt automatically to the theme.')],
              ['▶️', P('Sofort spielen', 'Play Immediately'), P('Mit einem Klick vom Editor in den Dungeon – und zurück. Fertige Dungeons lassen sich als Datei sichern.', 'Jump straight from editor to playable dungeon and back with one click, or export finished vaults.')],
            ].map(([i, h, t]) => `<div class="vs-feature"><span>${i}</span><h3>${h}</h3><p>${t}</p></div>`).join('')}
          </div>
        </div>
      </section>
      <section class="vs-section vs-band">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">${themes.length || P('DIE', 'THE')} ${P('THEMEN', 'THEMES')}</div>
            <h2 class="v-title-monumental v-title-compact">${P('Jede Tiefe hat ihr Gesicht', 'Every Depth Has Its Own Face')}</h2>
          </div>
          <div class="vs-themes">
            ${themes.map((t) => `<div class="vs-theme" style="--vs-tc:${t.color || '#888'}"><i></i><strong>${esc(t.name)}</strong><p>${esc(t.about || '')}</p></div>`).join('')}
          </div>
          <figure class="vs-frame vs-frame-wide">${shotImg('dungeon_editor_0', P('Dungeon von oben', 'Dungeon top-down view'))}<figcaption>${P('Die mitgelieferte „Vergessene Gruft“.', 'The bundled "Forgotten Crypt" dungeon.')}</figcaption></figure>
          <div class="vs-cta-row">
            <a class="v-btn-launch" href="#/architect/dungeons"><span>🕯️</span><span>${P('Dungeon-Sandbox im Browser testen', 'Try Browser Dungeon Sandbox')}</span></a>
            <a class="vs-btn-ghost" href="play.html?dungeon=vergessene-gruft" target="_blank" rel="noopener">${P('Demo: Vergessene Gruft spielen', 'Play Demo: Forgotten Crypt')}</a>
          </div>
        </div>
      </section>`;
  }

  // -------------------------------------------------------------------------------------------- Audio-Studio
  renderAudioStudio() {
    const M = this.data.music;
    const songs = M ? M.DEFS.filter((d) => d.kind !== 'signal' && !String(d.id).startsWith('ruf-')) : [];
    const places = M ? M.PLACES : [];
    const where = (id) => places.filter((p) => p.songs.includes(id) || p.night.includes(id) || p.fight === id).map((p) => p.title);
    const LEVELS = P(['Ruhe', 'Spannung', 'Kampf', 'Höhepunkt'], ['Calm', 'Tension', 'Combat', 'Climax']);
    return `
      <section class="vs-section">
        <div class="v-container">
          <div class="vs-player" id="vs-player">
            <div class="vs-player-head">
              <div>
                <div class="v-eyebrow">${P('HÖRPROBE · LIVE IM BROWSER GERECHNET', 'LIVE PREVIEW · SYNTHESIZED IN YOUR BROWSER')}</div>
                <h2 id="vs-player-title">${P('Wähle ein Stück', 'Choose a Track')}</h2>
                <p id="vs-player-about" class="vs-muted">${P(
                  'Die Musik wird hier genauso erzeugt wie im Spiel: Instrumente werden im Hintergrund gerechnet, dann spielt der Song in Schichten.',
                  'Music here is generated exactly as in-game: instruments synthesize in the background, then the score plays back in adaptive layers.'
                )}</p>
              </div>
              <div class="vs-player-ctrl">
                <button class="vs-play" id="vs-play" disabled aria-label="${P('Abspielen', 'Play')}">▶</button>
              </div>
            </div>
            <canvas class="vs-viz" id="vs-viz" width="1200" height="160"></canvas>
            <div class="vs-progress" id="vs-progress"><i></i><span></span></div>
            <div class="vs-levels" role="group" aria-label="${P('Intensität', 'Intensity')}">
              ${LEVELS.map((l, i) => `<button class="vs-level ${i === 0 ? 'active' : ''}" data-vs-level="${i}"><b>${i}</b>${l}</button>`).join('')}
            </div>
            <p class="vs-muted vs-center">${P('Die vier Stufen schalten Spuren zu – genau so steigt die Musik im Spiel, wenn ein Kampf beginnt.', 'These four levels bring in additional tracks — just how the score intensifies when battle breaks out.')}</p>
            <div class="vs-songs">
              ${songs.map((s) => `
                <button class="vs-song" data-vs-song="${s.id}">
                  <strong>${esc(s.name)}</strong>
                  <small>${s.kind === 'fight' || s.kind === 'boss' ? P('⚔️ Kampf · ', '⚔️ Combat · ') : ''}${s.mood ? esc(s.mood[0].toUpperCase() + s.mood.slice(1)) + ' · ' : ''}${esc(where(s.id).slice(0, 2).join(' · ') || 'Studio')}</small>
                </button>`).join('') || `<p class="vs-muted">${P('Die Musik konnte nicht geladen werden.', 'Could not load music tracks.')}</p>`}
            </div>
          </div>
        </div>
      </section>
      <section class="vs-section vs-band">
        <div class="v-container vs-split">
          <div>
            <div class="v-eyebrow">${P('DAS STUDIO', 'THE STUDIO')}</div>
            <h2 class="v-title-monumental v-title-compact">${P('Komponieren, wo das Spiel läuft', 'Compose Right Where the Game Runs')}</h2>
            <p class="v-lead-text">${P(
              'Im Audio-Studio entstehen Songs mit Spuren, Abschnitten und Instrumenten, die im Browser gerechnet werden. Jeder Ort bekommt seine Stücke für Tag, Nacht und Kampf, dazu Geräuschkulissen und Hall.',
              'Inside the Audio Studio, compositions are built from tracks, sections, and synthesized instruments right in the browser. Every location gets its day, night, and combat themes plus ambience and reverb.'
            )}</p>
            <ul class="vs-checks">
              <li>${P('Notenraster pro Spur und Abschnitt, Ablauf frei anordnen', 'Note grid per track and section with free arrangement')}</li>
              <li>${P('Schichten von Ruhe bis Höhepunkt – die Musik reagiert auf den Kampf', 'Layers from Calm to Climax — the score reacts dynamically to combat')}</li>
              <li>${P('Orte zuweisen: Hallstein, Wendelauen, Tiefen, Provinzen, Bosse', 'Assign locations: Hallstein, Wendelauen, depths, provinces, and bosses')}</li>
              <li>${P('Änderungen übernimmt ein laufendes Spiel sofort', 'A running game session picks up changes immediately')}</li>
            </ul>
            <div class="vs-cta-row">
              <a class="v-btn-launch" href="#/architect/audio"><span>🎼</span><span>${P('Audio-Studio Demo öffnen', 'Open Audio Studio Demo')}</span></a>
            </div>
          </div>
          <div class="vs-stack vs-stack-3">
            ${shotImg('audio_studio_0', P('Audio-Studio: Song-Editor', 'Audio Studio: Song Editor'))}
            ${shotImg('audio_studio_1', P('Audio-Studio: Spuren', 'Audio Studio: Tracks'))}
            ${shotImg('audio_studio_2', P('Audio-Studio: Orte', 'Audio Studio: Locations'))}
          </div>
        </div>
      </section>`;
  }

  // -------------------------------------------------------------------------------------------- Einbinden
  mount(root, id) {
    if (!root) return;
    // sanftes Einblenden beim Scrollen
    this._observer?.disconnect();
    this._observer = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('vs-in'); this._observer.unobserve(e.target); } }, { rootMargin: '0px 0px -8% 0px' });
    root.querySelectorAll('[data-vs-reveal]').forEach((el) => this._observer.observe(el));

    // Zähler
    root.querySelectorAll('[data-vs-count]').forEach((el) => {
      const n = +el.dataset.vsCount, t0 = performance.now();
      const step = (t) => { const k = Math.min(1, (t - t0) / 1100); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))).toLocaleString(vaelithI18n.localeTag()); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });

    if (id === 'karten') this._mountMaps(root);
    if (id === 'bauen') this._tabs(root, 'data-vs-dept', 'data-vs-dept-panel', '.vs-dept-tab', '.vs-dept');
    if (id === 'dungeon-editor') {
      const box = root.querySelector('#vs-compare'), r = box?.querySelector('.vs-compare-range');
      const set = () => box.style.setProperty('--vs-cut', `${r.value}%`);
      r?.addEventListener('input', set); if (r) set();
    }
    if (id === 'audio-studio') this._mountAudio(root);
  }

  unmount() { this._observer?.disconnect(); this._stopAudio(true); }

  _tabs(root, attr, panelAttr, tabSel, panelSel) {
    root.querySelectorAll(tabSel).forEach((b) => b.addEventListener('click', () => {
      const v = b.getAttribute(attr);
      root.querySelectorAll(tabSel).forEach((x) => x.classList.toggle('active', x === b));
      root.querySelectorAll(panelSel).forEach((p) => p.classList.toggle('active', p.getAttribute(panelAttr) === v));
    }));
  }

  _mountMaps(root) {
    this._tabs(root, 'data-vs-map', 'data-vs-map-panel', '.vs-map-tab', '.vs-map-panel');
    const card = root.querySelector('#vs-atlas-card');
    const showPlace = (id) => {
      const loc = gloc();
      const p = REGIONS.wendelauen.places.find((x) => x.id === id); if (!p || !card) return;
      const rawZone = VAELITH_WORLD_ZONES.find((z) => z.id === ZONE_OF_AREA[p.area]);
      const zone = rawZone ? localizeZone(rawZone) : null;
      root.querySelectorAll('[data-vs-place]').forEach((g) => g.classList.toggle('on', g.dataset.vsPlace === id));
      root.querySelectorAll('[data-vs-place-li]').forEach((li) => li.classList.toggle('on', li.dataset.vsPlaceLi === id));
      card.innerHTML = `
        ${zone ? `<div class="vs-atlas-img" style="background-image:url('${zone.heroImage}')"></div>` : ''}
        <div class="v-eyebrow">${p.travel ? P('MIT WEGWEISER', 'VIA SIGNPOST') : P('NUR ZU FUSS · IN DER TIEFE', 'ON FOOT ONLY · IN THE DEPTHS')}${p.rumor ? P(` · AB STUFE ${p.rumor} BEKANNT`, ` · KNOWN FROM LVL ${p.rumor}`) : ''}</div>
        <h3>${esc(areaName(p.area))}</h3>
        <p class="vs-atlas-sub">${esc(loc.areas_sub?.[p.area] || '')}</p>
        ${zone ? `<p>${esc(zone.summary)}</p><a class="vs-link-btn" href="#/world/${zone.id}">${P('Zur Regions-Seite →', 'Open Region Page →')}</a>` : ''}
        <button class="vs-link-btn vs-atlas-back">${P('← Alle Orte', '← All Locations')}</button>`;
      card.querySelector('.vs-atlas-back')?.addEventListener('click', () => { card.innerHTML = this._atlasDefault || card.innerHTML; bindLegend(); });
    };
    const bindLegend = () => card?.querySelectorAll('[data-vs-place-li]').forEach((li) => { li.addEventListener('mouseenter', () => root.querySelector(`[data-vs-place="${li.dataset.vsPlaceLi}"]`)?.classList.add('on')); li.addEventListener('mouseleave', () => root.querySelector(`[data-vs-place="${li.dataset.vsPlaceLi}"]`)?.classList.remove('on')); li.addEventListener('click', () => showPlace(li.dataset.vsPlaceLi)); });
    this._atlasDefault = card?.innerHTML;
    bindLegend();
    root.querySelectorAll('[data-vs-place]').forEach((g) => {
      g.addEventListener('click', () => showPlace(g.dataset.vsPlace));
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter') showPlace(g.dataset.vsPlace); });
    });

    const tip = root.querySelector('#vs-ul-tip');
    root.querySelectorAll('[data-vs-station]').forEach((g) => {
      g.addEventListener('mouseenter', () => {
        const U = gloc().uldrun || {};
        const id = g.dataset.vsStation, s = STATIONS[id]; if (!tip || !s) return;
        const lines = LINES.filter(([a, b]) => a === id || b === id), broken = lines.filter((l) => l[3]).length;
        tip.innerHTML = `<strong>${esc(U.stations?.[id] || id)}</strong><span>${esc(U.districts?.[s.district] || s.district)} · ${esc(U.under?.[s.district] || '')}</span><small>${s.hub ? `${esc(U.hub || P('Knotenstation', 'Hub Station'))} · ` : ''}${lines.length} ${P('Verbindungen', 'connections')}${broken ? P(`, ${broken} gebrochen`, `, ${broken} broken`) : ''}${id === ENTRY_STATION ? ` · ${esc(U.entry_hint || '')}` : ''}</small>`;
        tip.style.left = `${s.map[0]}%`; tip.style.top = `${s.map[1]}%`; tip.classList.add('on');
      });
      g.addEventListener('mouseleave', () => tip?.classList.remove('on'));
    });
  }

  // -------------------------------------------------------------------------------------------- Hörprobe
  _mountAudio(root) {
    const M = this.data.music; if (!M) return;
    const st = this.audio = this.audio || { level: 0 };
    const title = root.querySelector('#vs-player-title'), about = root.querySelector('#vs-player-about'), play = root.querySelector('#vs-play');
    const prog = root.querySelector('#vs-progress'), canvas = root.querySelector('#vs-viz');
    const pick = async (id) => {
      const def = M.DEFS.find((d) => d.id === id); if (!def) return;
      root.querySelectorAll('[data-vs-song]').forEach((b) => b.classList.toggle('active', b.dataset.vsSong === id));
      title.textContent = def.name; about.textContent = def.about || '';
      await this._play(id, { prog, play, canvas });
    };
    root.querySelectorAll('[data-vs-song]').forEach((b) => b.addEventListener('click', () => pick(b.dataset.vsSong)));
    root.querySelectorAll('[data-vs-level]').forEach((b) => b.addEventListener('click', () => {
      st.level = +b.dataset.vsLevel;
      root.querySelectorAll('[data-vs-level]').forEach((x) => x.classList.toggle('active', x === b));
      st.player?.setLevel(st.level);
    }));
    play.addEventListener('click', () => { if (st.player) this._stopAudio(); else if (st.id) pick(st.id); });
    this._drawIdle(canvas);
  }

  async _play(id, ui) {
    const st = this.audio;
    this._stopAudio();
    st.id = id; const job = st.job = {};
    const [{ library }, { SongPlayer }, { bank }] = await Promise.all([
      import('../audio/score/library.js'), import('../audio/score/player.js'), import('../audio/score/bank.js'),
    ]);
    await library.ready;
    const song = library.song(id); if (!song || st.job !== job) return;
    if (!st.ctx) {
      st.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = st.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
      st.out = st.ctx.createGain(); st.out.gain.value = 0.9; st.out.connect(comp); comp.connect(st.ctx.destination);
    }
    if (st.ctx.state === 'suspended') await st.ctx.resume();
    ui.play.disabled = true; ui.play.textContent = '…'; ui.prog.classList.add('on');
    const bar = ui.prog.querySelector('i'), txt = ui.prog.querySelector('span');
    txt.textContent = P('Instrumente werden gerechnet …', 'Synthesizing instruments…');
    await bank.load(song, { ms: 20000, progress: (k) => { bar.style.width = `${Math.round(k * 100)}%`; } });
    if (st.job !== job) return;
    ui.prog.classList.remove('on');
    const p = st.player = new SongPlayer(st.ctx, st.out, song, { level: st.level, meters: true, repeats: 0 });
    p.start(st.ctx.currentTime + 0.08);
    st.timer = setInterval(() => p.schedule(st.ctx.currentTime + 0.3), 40);
    ui.play.disabled = false; ui.play.textContent = '■'; ui.play.classList.add('on');
    st.ui = ui;
    const c = ui.canvas, g = c.getContext('2d'), data = new Uint8Array(p.meter.frequencyBinCount);
    const draw = () => {
      if (st.player !== p) return;
      p.meter.getByteFrequencyData(data);
      g.clearRect(0, 0, c.width, c.height);
      const n = 96, w = c.width / n;
      for (let i = 0; i < n; i++) {
        const v = data[Math.floor(Math.pow(i / n, 1.7) * data.length * 0.6)] / 255, h = Math.max(2, v * c.height * 0.92);
        const grd = g.createLinearGradient(0, c.height - h, 0, c.height);
        grd.addColorStop(0, `rgba(46,211,198,${0.35 + v * 0.65})`); grd.addColorStop(1, 'rgba(212,184,121,0.35)');
        g.fillStyle = grd; g.fillRect(i * w + 1, c.height - h, w - 2, h);
      }
      st.raf = requestAnimationFrame(draw);
    };
    draw();
  }

  _stopAudio(dispose = false) {
    const st = this.audio; if (!st) return;
    st.job = null;
    if (st.timer) { clearInterval(st.timer); st.timer = null; }
    if (st.raf) { cancelAnimationFrame(st.raf); st.raf = null; }
    if (st.player) { const p = st.player; st.player = null; try { p.stop(0.8); } catch (e) { /* schon gestoppt */ } setTimeout(() => p.dispose(), 1600); }
    if (st.ui) { st.ui.play.textContent = '▶'; st.ui.play.classList.remove('on'); st.ui.play.disabled = !st.id; this._drawIdle(st.ui.canvas); }
    if (dispose && st.ctx) { const c = st.ctx; setTimeout(() => c.close().catch(() => {}), 1800); this.audio = null; }
  }

  _drawIdle(c) {
    if (!c) return; const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
    g.strokeStyle = 'rgba(212,184,121,0.35)'; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x <= c.width; x += 8) g.lineTo(x, c.height / 2 + Math.sin(x / 38) * 10 * Math.sin(x / 300));
    g.stroke();
  }
}

export const vaelithShowcase = new VaelithShowcase();
