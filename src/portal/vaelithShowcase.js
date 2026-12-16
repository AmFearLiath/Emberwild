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

import de from '../data/locales/de.js';
import { questCatalogue, STORY_ACTS } from '../core/catalog/questCatalogue.js';
import { npcCatalogue } from '../core/catalog/npcCatalogue.js';
import { TASK_CHAINS } from '../npcs/npcProfiles.js';
import { CLASSES, CLASS_IDS, SKILLS } from '../data/classes.js';
import { BOSS_BANNERS, RIFT_GUARDIANS } from '../data/text/bossBanners.js';
import { endingFor } from '../data/text/ending.js';
import { REGIONS } from '../data/regions.js';
import { DISTRICTS, STATIONS, LINES, ULDRUN_SIZE, ENTRY_STATION } from '../data/uldrunNetwork.js';
import { VAELITH_WORLD_ZONES } from './vaelithWorldZones.js';

const SHOT = (n) => `assets/portal/shots/${n}.webp`;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];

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
const THREADS = { stein: ['Stein', '#d4b879'], orden: ['Orden', '#b9c3d6'], krone: ['Krone', '#e0a050'], schleier: ['Schleier', '#b07aff'], tiefe: ['Tiefe', '#2ed3c6'] };

export const SHOWCASE_PAGES = [
  { id: 'geschichte', icon: '📜', nav: 'Die Geschichte', title: 'Die ganze Geschichte', eyebrow: 'SAGA · VOM PROLOG BIS ULDRUN', shot: 'boss_ystra_0',
    teaser: 'Vom letzten Wort deiner Mutter bis zum König unter dem Stein – alle Kapitel der Hauptgeschichte.' },
  { id: 'helden', icon: '⚔️', nav: 'Die drei Erben', title: 'Die drei Erben', eyebrow: 'KLASSEN · GLUT, RESONANZ, ESSENZ', shot: 'class_fadenweber_6',
    teaser: 'Glutwächter, Fadenweber, Echorufer: drei Wege, das Erbe zweier Welten zu tragen.' },
  { id: 'welt3d', icon: '🌄', nav: 'Lebendige Welt in 3D', title: 'Eine Welt, die ohne dich weiterlebt', eyebrow: '3D-MODUS · LEBENDIGE WELT', shot: 'welt3d_hud_0',
    teaser: 'Third-Person-Kamera, Tag und Nacht, und Bewohner mit Gedächtnis, Arbeit und Gerüchten.' },
  { id: 'karten', icon: '🗺️', nav: 'Karten', title: 'Karten von Ardun & Uldrun', eyebrow: 'OBERWELT & UNTERWELT', shot: 'map_ardun_view',
    teaser: 'Die Reisekarte der Wendelauen und das Netz der Stationen unter dem Stein – zum Erkunden.' },
  { id: 'bosse', icon: '💀', nav: 'Die großen Gegner', title: 'Die großen Gegner', eyebrow: 'BOSSE · ZWISCHENGEGNER · RISSWÄCHTER', shot: 'boss_nereth_1',
    teaser: 'Corvin Thale, Nereth, Solvar, Ormrath – und alles, was zwischen ihnen lauert.' },
  { id: 'bauen', icon: '🏗️', nav: 'Bausysteme', title: 'Bauen & Siedeln', eyebrow: 'BAU-MODUS · BAUKATALOG · AUSBAUSTUFEN', shot: 'bau_modus_0',
    teaser: 'Vom Weiler-Lager zur Provinz-Herrschaft: Gebäude setzen, Wege pflastern, Hallstein wachsen lassen.' },
  { id: 'gebaeude-studio', icon: '🏛️', nav: '3D-Gebäudestudio', title: 'Das 3D-Gebäudestudio', eyebrow: 'WERKZEUG · LÄUFT IM BROWSER', shot: 'studio_ui_0',
    teaser: 'Eigene Häuser Wand für Wand entwerfen – direkt im Browser, ohne das Spiel zu starten.' },
  { id: 'dungeon-editor', icon: '🕯️', nav: 'Dungeon-Editor', title: 'Der Dungeon-Editor', eyebrow: 'WERKZEUG · BAUE DEINE EIGENE TIEFE', shot: 'dungeon_editor_0',
    teaser: 'Räume malen, Fallen stellen, Gegner setzen – und den Dungeon sofort selbst spielen.' },
  { id: 'audio-studio', icon: '🎼', nav: 'Audio-Studio', title: 'Das Audio-Studio', eyebrow: 'WERKZEUG · MUSIK, DIE MITSPIELT', shot: 'audio_studio_0',
    teaser: 'Die Musik von Emberwild entsteht im eigenen Studio – hör hier direkt hinein.' },
];

const page = (id) => SHOWCASE_PAGES.find((p) => p.id === id);
const areaName = (id) => de.areas?.[id] || id;
const npcName = (id) => npcCatalogue.getAll().find((n) => n.id === id)?.name || id;
// Hauptgeschichte wie im Spiel (data/text/quests.js); die alten Katalog-Akte (ew_*) spielt das Spiel nicht
const mainQuests = () => questCatalogue.getAll().filter((q) => q.kind === 'main' && typeof q.order === 'number' && !q.id.startsWith('ew_')).sort((a, b) => a.order - b.order);
/** Questtexte auf Deutsch, so wie das Spiel sie zeigt (unabhängig von der Spielsprache im Browser). */
const qText = (q, k) => de.quests?.[q.id]?.[k] || (k === 'title' ? questCatalogue.getTitle(q) : k === 'summary' ? questCatalogue.getSummary(q) : questCatalogue.getDescription(q)) || '';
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
            <a href="#/spiel" onclick="window.vaelithPortal.navigateTo('spiel'); return false;">← Das Spiel</a>
            <span>/</span><span class="vs-crumb-curr">${esc(p.nav)}</span>
          </nav>
          <div class="v-eyebrow">${esc(p.eyebrow)}</div>
          <h1 class="vs-page-title">${esc(p.title)}</h1>
          <p class="vs-page-lead">${esc(p.teaser)}</p>
          <div class="vs-page-tabs">
            ${SHOWCASE_PAGES.map((x) => `<a class="vs-page-tab ${x.id === p.id ? 'active' : ''}" href="#/spiel/${x.id}">${x.icon} ${esc(x.nav)}</a>`).join('')}
          </div>
        </div>
      </section>`;
  }

  renderPager(p) {
    const i = SHOWCASE_PAGES.indexOf(p), prev = SHOWCASE_PAGES[i - 1], next = SHOWCASE_PAGES[i + 1];
    const card = (x, dir) => x ? `
      <a class="vs-pager-card vs-pager-${dir}" href="#/spiel/${x.id}" style="background-image:linear-gradient(${dir === 'prev' ? 90 : 270}deg, rgba(13,12,11,0.92), rgba(13,12,11,0.45)), url('${SHOT(x.shot)}')">
        <span class="vs-pager-dir">${dir === 'prev' ? '← Zurück' : 'Weiter →'}</span>
        <strong>${x.icon} ${esc(x.nav)}</strong>
      </a>` : `<a class="vs-pager-card vs-pager-${dir} vs-pager-hub" href="#/spiel"><span class="vs-pager-dir">Übersicht</span><strong>🎮 Das Spiel</strong></a>`;
    return `<div class="v-container"><nav class="vs-pager">${card(prev, 'prev')}${card(next, 'next')}</nav></div>`;
  }

  // -------------------------------------------------------------------------------------------- Übersicht
  stats() {
    const quests = questCatalogue.getAll();
    const bosses = Object.values(BOSS_BANNERS);
    const blueprints = this.data.build ? this.data.build.DEPARTMENTS.reduce((n, d) => n + d.groups.reduce((m, [, ids]) => m + ids.length, 0), 0) : null;
    return [
      { n: mainQuests().length, l: 'Kapitel der Hauptgeschichte' },
      { n: quests.filter((q) => q.kind !== 'main').length, l: 'Neben-Quests & Erzählungen' },
      { n: npcCatalogue.getAll().length, l: 'Bewohner & Figuren' },
      { n: Object.keys(de.areas || {}).length, l: 'Spielgebiete in Ardun & Uldrun' },
      { n: bosses.length, l: 'Bosse, Wächter & Elite' },
      { n: Object.keys(STATIONS).length, l: 'Stationen im Netz von Uldrun' },
      ...(blueprints ? [{ n: blueprints, l: 'Baupläne im Baukatalog' }] : []),
      ...(this.data.music ? [{ n: this.data.music.DEFS.length, l: 'Stücke im Soundtrack' }] : []),
    ];
  }

  renderHub() {
    const mosaic = ['town_panorama', 'boss_thale_0', 'uldrun_0', 'class_echorufer_0', 'bau_modus_0', 'boss_ormrath_1', 'glutschaechte_2'];
    return `
      <section class="vs-hub-hero">
        <div class="vs-hub-mosaic">
          ${mosaic.map((m, i) => `<div class="vs-mosaic-tile vs-mosaic-${i}" style="background-image:url('${SHOT(m)}')"></div>`).join('')}
        </div>
        <div class="vs-hub-veil"></div>
        <div class="vs-hub-copy">
          <div class="v-eyebrow">EMBERWILD · EIN ACTION-RPG IM BROWSER</div>
          <h1 class="vs-hub-title">Das Spiel</h1>
          <p class="vs-hub-lead">${esc(de.intro?.lines?.[0] || '')} ${esc(de.intro?.lines?.[1] || '')}</p>
          <div class="vs-hub-actions">
            <button class="v-btn-launch" onclick="window.vaelithPortal.openLaunchModal()"><span>⚔️</span><span>Spiel starten</span></button>
            <a class="vs-btn-ghost" href="#/spiel/geschichte">📜 Die Geschichte lesen</a>
          </div>
        </div>
      </section>

      <section class="vs-stats-band">
        <div class="v-container vs-stats-row">
          ${this.stats().map((s) => `<div class="vs-stat"><strong class="vs-stat-n" data-vs-count="${s.n}">${s.n}</strong><span>${esc(s.l)}</span></div>`).join('')}
        </div>
        <p class="vs-stats-note">Alle Zahlen werden live aus den Spieldaten gelesen.</p>
      </section>

      <section class="vs-section">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">NEUN WEGE INS SPIEL</div>
            <h2 class="v-title-monumental v-title-compact">Was dich in Emberwild erwartet</h2>
          </div>
          <div class="vs-hub-grid">
            ${SHOWCASE_PAGES.map((p, i) => `
              <a class="vs-hub-card ${i === 0 ? 'vs-hub-card-wide' : ''}" href="#/spiel/${p.id}">
                <div class="vs-hub-card-img" style="background-image:url('${SHOT(p.shot)}')"></div>
                <div class="vs-hub-card-body">
                  <span class="vs-hub-card-eyebrow">${esc(p.eyebrow)}</span>
                  <h3>${p.icon} ${esc(p.title)}</h3>
                  <p>${esc(p.teaser)}</p>
                  <span class="vs-hub-card-cta">Entdecken →</span>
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
            <div class="v-eyebrow">DAS SPIEL · GESCHICHTE, HELDEN, WERKZEUGE</div>
            <h2 class="v-title-monumental v-title-compact">Emberwild in Bildern</h2>
            <p class="v-lead-text">Neun Seiten über das Spiel: die ganze Geschichte, die drei Klassen, die lebendige 3D-Welt, Karten beider Welten, die großen Gegner, das Bauen – und die drei Studios, in denen Emberwild entsteht.</p>
          </div>
          <div class="vs-film">
            ${SHOWCASE_PAGES.map((p) => `
              <a class="vs-film-frame" href="#/spiel/${p.id}">
                <img src="${SHOT(p.shot)}" alt="${esc(p.title)}" loading="lazy">
                <span class="vs-film-label"><em>${p.icon}</em>${esc(p.nav)}</span>
              </a>`).join('')}
          </div>
          <div class="vs-home-strip-cta"><a class="v-btn-launch" href="#/spiel"><span>🎮</span><span>Alles über das Spiel →</span></a></div>
        </div>
      </section>`;
  }

  // -------------------------------------------------------------------------------------------- Geschichte
  renderStory() {
    const qs = mainQuests();
    const PART_TWO = 7;   // wie ui/quests.js: ab dieser Hauptaufgabe „Die vergessene Vergangenheit“
    const chapterOf = (q) => (q.act || 1) === 1 ? (q.order < PART_TWO ? 'p1' : 'p2') : `a${q.act}`;
    const actInfo = (n) => STORY_ACTS.find((a) => a.id === n);
    const CHAPTERS = {
      p1: { num: 'I', title: de.quests_ui?.part_one || 'Das Vermächtnis', text: 'Aleit stirbt und hinterlässt einen Splitter. Der Klangturm läutet ohne Hand, unter ihm liegt ein Archiv unter Wasser, darunter brennen die Glutschächte – und am Ende wartet Solvar, der Schwellenrichter, an der Stillen Station.' },
      p2: { num: 'II', title: de.quests_ui?.part_two || 'Die vergessene Vergangenheit', text: 'Wer waren die ersten Erbauer? Die Spur führt in den Steinbruch, zur Klause deines Vaters und zu drei Knoten, die zugleich klingen müssen. Im Ahnenhain erwacht Vaelith – und der Orden der Stille will ihn wieder einschließen.' },
      a3: { num: 'III', title: actInfo(3)?.title?.replace(/^Akt [IVX]+ – /, '') || 'Die verborgene Welt', text: 'Das Geflecht ist auch außerhalb der Brannmark gebrochen. Fünf Fäden – Stein, Orden, Krone, Schleier und Tiefe – führen durch die Provinzen bis an die Schwelle zur Kristallhalle.' },
      a4: { num: 'IV', title: actInfo(4)?.title?.replace(/^Akt [IVX]+ – /, '') || 'Vaelith erwacht', text: 'In Uldrun bleibt es hell, weil die Bewohner reihum singen. Doch eine Stimme fehlt – und in der Tiefenkammer liegt die Wahrheit über König Ulrek.' },
    };
    const threshold = endingFor('de', 'threshold'), finale = endingFor('de', 'finale');
    let last = null, side = 0, n = 0;
    const entries = qs.map((q) => {
      const ch = chapterOf(q); let head = '';
      if (ch !== last) {
        if (last === 'p1') head += this.renderInterlude(threshold.lines, threshold.card);
        const c = CHAPTERS[ch] || { num: '', title: '', text: '' };
        head += `
          <div class="vs-chapter-head" data-vs-reveal>
            <span class="vs-chapter-num">${c.num}</span>
            <div><div class="v-eyebrow">${ch.startsWith('p') ? 'TEIL' : 'AKT'} ${c.num}</div><h2>${esc(c.title)}</h2><p>${esc(c.text)}</p></div>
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
                ${thread ? `<span class="vs-thread" style="--vs-thread:${thread[1]}">Faden: ${thread[0]}</span>` : ''}
                ${q.giver ? `<span>von ${esc(npcName(q.giver))}</span>` : ''}
                ${zones.slice(0, 3).map((a) => ZONE_OF_AREA[a] ? `<a href="#/world/${ZONE_OF_AREA[a]}">📍 ${esc(areaName(a))}</a>` : `<span>📍 ${esc(areaName(a))}</span>`).join('')}
              </div>
              <h3>${esc(qText(q, 'title'))}</h3>
              <p>${esc(qText(q, 'description') || qText(q, 'summary'))}</p>
              <button class="vs-link-btn" onclick="window.vaelithPortal.openWikiQuest('${q.id}')">Im Archiv ansehen →</button>
            </div>
          </div>
        </article>`;
    }).join('');

    return `
      <section class="vs-prologue">
        <div class="v-container vs-prologue-inner">
          <div class="v-eyebrow">PROLOG · WIE DAS SPIEL BEGINNT</div>
          ${(de.intro?.lines || []).map((l, i) => `<p class="vs-prologue-line" data-vs-reveal style="--vs-d:${i * 80}ms">${esc(l)}</p>`).join('')}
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
        <p class="vs-interlude-next">${esc((card?.next || '').replace('{name}', 'Held'))}</p>
      </div>`;
  }

  // -------------------------------------------------------------------------------------------- Klassen
  renderHeroes() {
    const SHOTS = { ironclad: ['class_glutwaechter_0', 'class_glutwaechter_1'], hexweaver: ['class_fadenweber_6', 'class_fadenweber_0'], gravecaller: ['class_echorufer_0', 'class_echorufer_1'] };
    const max = { life: 140, armor: 30, moveSpeed: 6, critChance: 10 };
    const label = { life: 'Leben', armor: 'Rüstung', moveSpeed: 'Tempo', critChance: 'Krit-Chance' };
    const ELEM = { physical: '⚔️', fire: '🔥', frost: '❄️', lightning: '⚡', shadow: '🌑' };
    return `
      <section class="vs-section">
        <div class="v-container">
          <p class="vs-intro-quote">${esc(de.saga?.veilLore || '„Glutwächter, Fadenweber, Echorufer. Ihr habt drei Wörter für dieselbe Sache.“')}</p>
          <div class="vs-heroes">
            ${CLASS_IDS.map((id) => {
              const c = CLASSES[id], t = de.create?.classes?.[id] || {}, [heir, rest] = String(t.desc || '').split(/:\s*/);
              return `
                <article class="vs-hero-card" style="--vs-cls:${c.color}; --vs-cls-light:${c.lightColor}">
                  <div class="vs-hero-media">
                    ${shotImg(SHOTS[id][0], t.name)}
                    ${shotImg(SHOTS[id][1], t.name, 'vs-hero-alt')}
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
                    <h4>Fertigkeiten nach Stufe</h4>
                    <ol class="vs-skill-ladder">
                      ${SKILLS[id].map((s) => `<li><span class="vs-skill-lv">${s.unlock}</span><span class="vs-skill-el">${ELEM[s.element] || '✦'}</span>${esc(de.skills?.[s.id]?.name || s.name)}</li>`).join('')}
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
            <div class="v-eyebrow">TALENTE, AUSRÜSTUNG, INVENTAR</div>
            <h2 class="v-title-monumental v-title-compact">Jeder Held wird anders</h2>
            <p class="v-lead-text">Talentbäume pro Klasse, Ausrüstung in sechs Seltenheitsstufen mit Affixen, Set-Boni und einer Fertigkeitenleiste mit sechs Plätzen. Was du findest, verändert, wie du spielst.</p>
          </div>
          <div class="vs-stack">
            ${shotImg('ui_talents', 'Talentbaum')}
            ${shotImg('ui_inventory', 'Inventar')}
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
            ${shotImg('welt3d_hud_0', 'Third-Person-Ansicht mit HUD')}
            <figcaption>Third-Person-Ansicht in Hallstein: Kompass, Questverfolgung, Fertigkeitenleiste und Lebens- und Ressourcenkugeln.</figcaption>
          </figure>
          <div class="vs-feature-row">
            ${[
              ['🎥', 'Zwei Kameras', 'Klassische Iso-Sicht für den Überblick im Kampf oder Third-Person direkt hinter dem Helden – jederzeit umschaltbar.'],
              ['🖱️', 'Die Welt anfassen', 'In der Third-Person-Sicht klickst du Türen, Truhen, Bewohner und Gegner direkt an und kannst den Blick bis in den Himmel heben.'],
              ['🌦️', 'Tag, Nacht, Wetter', 'Vier Tagesabschnitte, Gewitter, Nebel und Glut im Regen verändern Licht, Stimmung und Musik.'],
              ['🧠', 'Bewohner mit Gedächtnis', 'Die Leute von Hallstein erinnern sich, was du getan hast, tragen Gerüchte weiter und pflegen Freundschaften untereinander.'],
            ].map(([i, h, t]) => `<div class="vs-feature"><span>${i}</span><h3>${h}</h3><p>${t}</p></div>`).join('')}
          </div>
        </div>
      </section>

      <section class="vs-section vs-band">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">TAGESABLAUF · npcs/villagerAI.js</div>
            <h2 class="v-title-monumental v-title-compact">Ein Tag in Hallstein</h2>
          </div>
          <div class="vs-day">
            ${phases.map((ph, i) => `
              <div class="vs-day-phase vs-day-${ph.id}">
                <span class="vs-day-icon">${ICON[ph.id] || '•'}</span>
                <span class="vs-day-hours">${HOURS[i] || ''}</span>
                <h3>${esc(ph.label)}</h3>
                <p>${esc(ph.sub)}</p>
              </div>`).join('') || '<p class="vs-muted">Der Tagesablauf konnte nicht geladen werden.</p>'}
          </div>
        </div>
      </section>

      <section class="vs-section">
        <div class="v-container vs-split vs-split-rev">
          <div class="vs-stack">
            ${shotImg('town_forge', 'Schmiede in Hallstein')}
            ${shotImg('town_market', 'Markt in Hallstein')}
          </div>
          <div>
            <div class="v-eyebrow">${chains.length} ARBEITSKETTEN</div>
            <h2 class="v-title-monumental v-title-compact">Jeder hat zu tun</h2>
            <p class="v-lead-text">Bewohner arbeiten nicht auf der Stelle: Sie laufen von Station zu Station, und jede Kette hat ihre eigenen Schritte und Sätze.</p>
            <div class="vs-chains">
              ${chains.slice(0, 8).map(([, c]) => `
                <details class="vs-chain">
                  <summary>${esc(c.name)} <small>${c.steps.length} Schritte</small></summary>
                  <ol>${c.steps.map((s) => `<li>${esc(s.label)}${s.bark ? `<em>„${esc(s.bark)}“</em>` : ''}</li>`).join('')}</ol>
                </details>`).join('')}
            </div>
          </div>
        </div>
      </section>

      <section class="vs-section vs-band">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">${residents.length} BEWOHNER</div>
            <h2 class="v-title-monumental v-title-compact">Die Leute von Hallstein</h2>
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
            <figcaption>Maren Lichtweg, Heilerin und Freundin Aleits – sie erkennt den Splitter deiner Mutter sofort.</figcaption>
          </figure>
        </div>
      </section>`;
  }

  // -------------------------------------------------------------------------------------------- Karten
  renderMaps() {
    const R = REGIONS.wendelauen, places = R.places;
    const pos = (id) => places.find((p) => p.id === id)?.map || [0, 0];
    const X = (v) => v * 1.5;
    const KIND = { town: '🏰', fields: '🌾', tower: '🔔', crypt: '🌊', shaft: '🔥', station: '💠', quarry: '⛏️', hermitage: '🛖', moor: '🌫️', gorge: '🐦', barrows: '🪦', abbey: '⛪', maw: '🌀' };
    const travel = places.filter((p) => p.travel);
    const [W, H] = ULDRUN_SIZE;
    const sx = (p) => p[0] / 100 * W, sy = (p) => p[1] / 100 * H;
    const U = de.uldrun || {};
    return `
      <section class="vs-section">
        <div class="v-container">
          <div class="vs-map-switch" role="tablist">
            <button class="vs-map-tab active" data-vs-map="ardun">☀️ ${esc(U.tab_ardun || 'Ardun')} · Oberwelt</button>
            <button class="vs-map-tab" data-vs-map="uldrun">💠 ${esc(U.tab_uldrun || 'Uldrun')} · Unterwelt</button>
          </div>

          <div class="vs-map-panel active" data-vs-map-panel="ardun">
            <div class="vs-split">
              <div>
                <div class="v-eyebrow">DIE WELTKARTE</div>
                <h2 class="v-title-monumental v-title-compact">Ardun</h2>
                <p class="v-lead-text">Die Oberwelt besteht aus Provinzen: Brannmark mit Hallstein und den Wendelauen, Mondrach, Malsken, die Stillen Lande und Okumira. Auf der Weltkarte reist du zwischen ihnen; jede Provinz hat eigene Landschaften, Dörfer und Erzählungen.</p>
                <p class="vs-muted">Später zeigt dieselbe Karte auch den Netzplan von Uldrun – sobald deine Signatur dort registriert ist.</p>
              </div>
              <figure class="vs-frame">${shotImg('map_ardun_view', 'Weltkarte von Ardun im Spiel')}<figcaption>Die Weltkarte im Spiel.</figcaption></figure>
            </div>

            <div class="vs-atlas">
              <div class="vs-atlas-map">
                <svg viewBox="0 0 150 100" class="vs-wend-svg" aria-label="Reisekarte der Wendelauen">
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
                <div class="v-eyebrow">REISEKARTE · DIE WENDELAUEN</div>
                <h3>Fahre über einen Ort</h3>
                <p>Goldene Punkte erreichst du über Wegweiser und die Reisekarte. Türkise Punkte liegen in der Tiefe und sind nur zu Fuß erreichbar: vom Klangturm hinab ins Archiv, in die Glutschächte, zur stillen Station und weiter nach Uldrun.</p>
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
                <p class="v-lead-text">Unter jeder Provinz Arduns liegt ein Bezirk von Uldrun. ${Object.keys(STATIONS).length} Stationen, verbunden durch Hauptlinien, Stollen und Strömungsbahnen – viele davon seit dem Bruch gebrochen. ${esc(U.foot || '')}</p>
                <p class="vs-muted">Einstieg: ${esc(U.stations?.[ENTRY_STATION] || ENTRY_STATION)} – ${esc(U.entry_hint || '')}</p>
              </div>
              <figure class="vs-frame">${shotImg('ui_uldrun', 'Unterwelt-Karte im Spiel')}<figcaption>Der Netzplan im Spiel.</figcaption></figure>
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
                <span><i class="main"></i>${esc(U.legend_main || 'Hauptlinie')}</span>
                <span><i class="gallery"></i>${esc(U.legend_gallery || 'Stollen')}</span>
                <span><i class="stream"></i>${esc(U.legend_stream || 'Strömungsbahn')}</span>
                <span><i class="broken"></i>${esc(U.legend_broken || 'gebrochen')}</span>
              </div>
              <div class="vs-districts">
                ${Object.entries(DISTRICTS).map(([id, d]) => `
                  <div class="vs-district" style="--vs-dc:${d.color}">
                    <strong>${esc(U.districts?.[id] || id)}</strong>
                    <span>${esc(U.under?.[id] || '')}${d.sealed ? ' · gesperrt' : ''}</span>
                    <small>${Object.values(STATIONS).filter((s) => s.district === id).length} Stationen</small>
                  </div>`).join('')}
              </div>
            </div>
          </div>
        </div>
      </section>`;
  }

  // -------------------------------------------------------------------------------------------- Bosse
  renderBosses() {
    const all = Object.values(BOSS_BANNERS);
    const bosses = all.filter((b) => b.kind === 'boss').sort((a, b) => (BOSS_LEVEL[a.id] || 99) - (BOSS_LEVEL[b.id] || 99));
    const minis = all.filter((b) => b.kind === 'miniboss' || b.kind === 'elite');
    const guardians = (RIFT_GUARDIANS || []).map((id) => BOSS_BANNERS[id]).filter(Boolean);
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
                  <span class="vs-boss-lv">Stufe ${BOSS_LEVEL[b.id] || '?'}</span>
                  ${zoneLink(b.area)}
                  ${b.area === 'stromschlund' ? '<span>🌍 Weltboss</span>' : '<span>📜 Hauptgeschichte</span>'}
                </div>
                <h2>${esc(b.name)}</h2>
                <div class="vs-boss-title">${esc(b.title)}</div>
                <blockquote>„${esc(b.intro)}“</blockquote>
                <ol class="vs-boss-phases">
                  <li><b>Phase 1</b>Der Kampf beginnt.</li>
                  ${Object.entries(b.phases || {}).map(([k, v]) => `<li><b>Phase ${k}</b>${esc(v)}</li>`).join('')}
                </ol>
                <details class="vs-spoiler"><summary>Wie es endet (Spoiler)</summary><p>${esc(b.death)}</p></details>
              </div>
            </article>`;
        }).join('')}
      </section>
      <section class="vs-section vs-band">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">ZWISCHENGEGNER & ELITE</div>
            <h2 class="v-title-monumental v-title-compact">Was auf dem Weg lauert</h2>
          </div>
          <div class="vs-foes">
            ${minis.map((b) => `
              <div class="vs-foe" style="--vs-boss:${b.color}">
                <span class="vs-foe-kind">${b.kind === 'elite' ? 'Elite' : 'Zwischengegner'}</span>
                <h3>${esc(b.name)}</h3><div class="vs-boss-title">${esc(b.title)}</div>
                <p>„${esc(b.intro)}“</p>
                ${zoneLink(b.area)}
              </div>`).join('')}
          </div>
          <div class="v-section-head v-section-head-compact" style="margin-top:48px">
            <div class="v-eyebrow">GEFLECHTRISSE</div>
            <h2 class="v-title-monumental v-title-compact">Die Risswächter</h2>
            <p class="v-lead-text">Über den Rissobelisken in Hallstein betrittst du Geflechtrisse. Jeder hat seinen Wächter – und die Schwierigkeit wächst mit dir.</p>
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
          <figure class="vs-frame vs-frame-narrow">${shotImg('riss_0', 'Ein Geflechtriss')}<figcaption>Ein Geflechtriss – Fels über dem Nichts.</figcaption></figure>
        </div>
      </section>`;
  }

  // -------------------------------------------------------------------------------------------- Bauen
  renderBuilding() {
    const B = this.data.build;
    const depts = (B?.DEPARTMENTS || []).filter((d) => d.groups.length);
    const nameOf = (id) => { try { return B?.getBlueprintById?.(id)?.name || id; } catch (e) { return id; } };
    const tiers = [1, 2, 3, 4].map((n) => ({ n, title: de.progression?.[`tier${n}_title`], desc: de.progression?.[`tier${n}_desc`] }));
    const tools = Object.entries(de.buildMode || {}).filter(([k]) => !k.endsWith('_title'));
    const TOOL_ICON = { move_structure: '✋', pipette_structure: '💧', rotate_structure: '↻', center_structure: '🎯', demolish_structure: '🔨', rotate_15: '🧭', grid_snap: '▦', scaffold_mode: '🪜', path_painting: '🛤️', center_hamlet: '🏰', undo: '↶', redo: '↷', exit_build: '🚪' };
    return `
      <section class="vs-section">
        <div class="v-container vs-split">
          <figure class="vs-frame">${shotImg('bau_modus_0', 'Bau-Modus in Hallstein')}<figcaption>Der Bau-Modus: Bauplan wählen, mit Raster setzen, drehen, fertig.</figcaption></figure>
          <div>
            <div class="v-eyebrow">DER BAU-MODUS</div>
            <h2 class="v-title-monumental v-title-compact">Hallstein wächst mit dir</h2>
            <p class="v-lead-text">Im Bau-Modus wird die Welt zur Baustelle: Gebäude aus dem Katalog setzen, Wege pflastern, Mauern ziehen. Bewohner beziehen neue Häuser und Werkstätten und arbeiten dort in ihren eigenen Arbeitsketten.</p>
            <div class="vs-tools">
              ${tools.map(([k, v]) => `<span class="vs-tool"><i>${TOOL_ICON[k] || '•'}</i>${esc(v)}</span>`).join('')}
            </div>
          </div>
        </div>
      </section>

      <section class="vs-section vs-band">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">AUSBAUSTUFEN DER SIEDLUNG</div>
            <h2 class="v-title-monumental v-title-compact">Vom Lager zur Herrschaft</h2>
          </div>
          <div class="vs-tiers">
            ${tiers.map((t) => `<div class="vs-tier"><span class="vs-tier-n">${ROMAN[t.n]}</span><h3>${esc(t.title)}</h3><p>${esc(t.desc)}</p></div>`).join('')}
          </div>
        </div>
      </section>

      <section class="vs-section">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">DER BAUKATALOG · worldsys/buildCatalog.js</div>
            <h2 class="v-title-monumental v-title-compact">${depts.reduce((n, d) => n + d.groups.reduce((m, [, ids]) => m + ids.length, 0), 0)} Baupläne in ${depts.length} Abteilungen</h2>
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
            </div>`).join('')}` : '<p class="vs-muted">Der Baukatalog konnte nicht geladen werden.</p>'}
          <div class="vs-cta-row">
            <a class="v-btn-launch" href="#/spiel/gebaeude-studio"><span>🏛️</span><span>Eigene Gebäude entwerfen →</span></a>
            <a class="vs-btn-ghost" href="#/architect">Direkt ins 3D-Studio</a>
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
            ${shotImg('studio_ui_0', 'Das 3D-Gebäudestudio')}
          </div>
          <div class="vs-feature-row">
            ${[
              ['🧱', 'Bauteil für Bauteil', 'Wände, Böden, Dächer, Fenster, Türen, Treppen und Zierrat auf einem Raster setzen, drehen und stapeln.'],
              ['🎨', 'Materialien & Farben', 'Fachwerk, Quaderstein, Holz, Ziegel – mit Farbtönen für alles aus Holz, Stein und Stoff.'],
              ['📚', 'Vorlagen & eigene Pläne', 'Mit fertigen Vorlagen starten oder eigene Entwürfe speichern, laden und als Datei weitergeben.'],
              ['🏘️', 'Direkt ins Spiel', 'Was du hier entwirfst, landet als Bauplan unter „Entwürfe“ im Baukatalog des Spiels.'],
            ].map(([i, h, t]) => `<div class="vs-feature"><span>${i}</span><h3>${h}</h3><p>${t}</p></div>`).join('')}
          </div>
        </div>
      </section>
      <section class="vs-section vs-band">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">VORLAGEN AUS DEM STUDIO</div>
            <h2 class="v-title-monumental v-title-compact">Drei Häuser, drei Stile</h2>
          </div>
          <div class="vs-polaroids">
            ${[['studio_cottage', 'Fachwerk-Bauernhaus'], ['studio_forge', 'Schmiede'], ['studio_tavern', 'Taverne']].map(([s, t], i) => `
              <figure class="vs-polaroid" style="--vs-rot:${[-3, 1.5, -1][i]}deg">${shotImg(s, t)}<figcaption>${t}</figcaption></figure>`).join('')}
          </div>
          <figure class="vs-frame vs-frame-wide">${shotImg('studio_ui_1', 'Gebäudestudio mit Bauteilen')}<figcaption>Bauteile, Materialien und die Vorschau in Echtzeit.</figcaption></figure>
          <div class="vs-cta-row">
            <a class="v-btn-launch" href="#/architect"><span>🏛️</span><span>3D-Studio jetzt öffnen</span></a>
            <span class="vs-muted">Läuft direkt im Browser – ohne das Spiel zu starten.</span>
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
            ${shotImg('dungeon_editor_2', 'Dungeon im Spiel', 'vs-compare-under')}
            <div class="vs-compare-over">${shotImg('dungeon_editor_ui', 'Dungeon-Editor')}</div>
            <input type="range" min="0" max="100" value="52" class="vs-compare-range" aria-label="Editor und Spiel vergleichen">
            <span class="vs-compare-tag left">Editor</span><span class="vs-compare-tag right">Im Spiel</span>
          </div>
          <p class="vs-muted vs-center">Schieberegler ziehen: links der Editor, rechts derselbe Dungeon im Spiel.</p>
          <div class="vs-feature-row">
            ${[
              ['✏️', 'Räume malen', 'Grundriss Zelle für Zelle zeichnen, Höhen und Treppen setzen, Wasser, Lava oder Abgründe einfüllen.'],
              ['🚪', 'Türen & Fallen', 'Türen, Hebel, Fallen und Geheimgänge an Kanten und Zellen setzen – mit eigenen Einstellungen.'],
              ['👹', 'Gegner & Beute', 'Gegnergruppen, Truhen, Lampen und Requisiten platzieren. Licht und Stimmung kommen vom Thema.'],
              ['▶️', 'Sofort spielen', 'Mit einem Klick vom Editor in den Dungeon – und zurück. Fertige Dungeons lassen sich als Datei sichern.'],
            ].map(([i, h, t]) => `<div class="vs-feature"><span>${i}</span><h3>${h}</h3><p>${t}</p></div>`).join('')}
          </div>
        </div>
      </section>
      <section class="vs-section vs-band">
        <div class="v-container">
          <div class="v-section-head v-section-head-compact">
            <div class="v-eyebrow">${themes.length || 'DIE'} THEMEN</div>
            <h2 class="v-title-monumental v-title-compact">Jede Tiefe hat ihr Gesicht</h2>
          </div>
          <div class="vs-themes">
            ${themes.map((t) => `<div class="vs-theme" style="--vs-tc:${t.color || '#888'}"><i></i><strong>${esc(t.name)}</strong><p>${esc(t.about || '')}</p></div>`).join('')}
          </div>
          <figure class="vs-frame vs-frame-wide">${shotImg('dungeon_editor_0', 'Dungeon von oben')}<figcaption>Die mitgelieferte „Vergessene Gruft“.</figcaption></figure>
          <div class="vs-cta-row">
            <a class="v-btn-launch" href="play.html?dungeon=vergessene-gruft" target="_blank" rel="noopener"><span>🕯️</span><span>Demo: Vergessene Gruft öffnen</span></a>
            <a class="vs-btn-ghost" href="play.html?dungeon=new" target="_blank" rel="noopener">Leeren Dungeon anlegen</a>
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
    const LEVELS = ['Ruhe', 'Spannung', 'Kampf', 'Höhepunkt'];
    return `
      <section class="vs-section">
        <div class="v-container">
          <div class="vs-player" id="vs-player">
            <div class="vs-player-head">
              <div>
                <div class="v-eyebrow">HÖRPROBE · LIVE IM BROWSER GERECHNET</div>
                <h2 id="vs-player-title">Wähle ein Stück</h2>
                <p id="vs-player-about" class="vs-muted">Die Musik wird hier genauso erzeugt wie im Spiel: Instrumente werden im Hintergrund gerechnet, dann spielt der Song in Schichten.</p>
              </div>
              <div class="vs-player-ctrl">
                <button class="vs-play" id="vs-play" disabled aria-label="Abspielen">▶</button>
              </div>
            </div>
            <canvas class="vs-viz" id="vs-viz" width="1200" height="160"></canvas>
            <div class="vs-progress" id="vs-progress"><i></i><span></span></div>
            <div class="vs-levels" role="group" aria-label="Intensität">
              ${LEVELS.map((l, i) => `<button class="vs-level ${i === 0 ? 'active' : ''}" data-vs-level="${i}"><b>${i}</b>${l}</button>`).join('')}
            </div>
            <p class="vs-muted vs-center">Die vier Stufen schalten Spuren zu – genau so steigt die Musik im Spiel, wenn ein Kampf beginnt.</p>
            <div class="vs-songs">
              ${songs.map((s) => `
                <button class="vs-song" data-vs-song="${s.id}">
                  <strong>${esc(s.name)}</strong>
                  <small>${s.kind === 'fight' || s.kind === 'boss' ? '⚔️ Kampf · ' : ''}${s.mood ? esc(s.mood[0].toUpperCase() + s.mood.slice(1)) + ' · ' : ''}${esc(where(s.id).slice(0, 2).join(' · ') || 'Studio')}</small>
                </button>`).join('') || '<p class="vs-muted">Die Musik konnte nicht geladen werden.</p>'}
            </div>
          </div>
        </div>
      </section>
      <section class="vs-section vs-band">
        <div class="v-container vs-split">
          <div>
            <div class="v-eyebrow">DAS STUDIO</div>
            <h2 class="v-title-monumental v-title-compact">Komponieren, wo das Spiel läuft</h2>
            <p class="v-lead-text">Im Audio-Studio entstehen Songs mit Spuren, Abschnitten und Instrumenten, die im Browser gerechnet werden. Jeder Ort bekommt seine Stücke für Tag, Nacht und Kampf, dazu Geräuschkulissen und Hall.</p>
            <ul class="vs-checks">
              <li>Notenraster pro Spur und Abschnitt, Ablauf frei anordnen</li>
              <li>Schichten von Ruhe bis Höhepunkt – die Musik reagiert auf den Kampf</li>
              <li>Orte zuweisen: Hallstein, Wendelauen, Tiefen, Provinzen, Bosse</li>
              <li>Änderungen übernimmt ein laufendes Spiel sofort</li>
            </ul>
            <div class="vs-cta-row">
              <a class="v-btn-launch" href="admin.html#musik" target="_blank" rel="noopener"><span>🎼</span><span>Audio-Studio öffnen</span></a>
            </div>
          </div>
          <div class="vs-stack vs-stack-3">
            ${shotImg('audio_studio_0', 'Audio-Studio: Song-Editor')}
            ${shotImg('audio_studio_1', 'Audio-Studio: Spuren')}
            ${shotImg('audio_studio_2', 'Audio-Studio: Orte')}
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
      const step = (t) => { const k = Math.min(1, (t - t0) / 1100); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))).toLocaleString('de-DE'); if (k < 1) requestAnimationFrame(step); };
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
      const p = REGIONS.wendelauen.places.find((x) => x.id === id); if (!p || !card) return;
      const zone = VAELITH_WORLD_ZONES.find((z) => z.id === ZONE_OF_AREA[p.area]);
      root.querySelectorAll('[data-vs-place]').forEach((g) => g.classList.toggle('on', g.dataset.vsPlace === id));
      root.querySelectorAll('[data-vs-place-li]').forEach((li) => li.classList.toggle('on', li.dataset.vsPlaceLi === id));
      card.innerHTML = `
        ${zone ? `<div class="vs-atlas-img" style="background-image:url('${zone.heroImage}')"></div>` : ''}
        <div class="v-eyebrow">${p.travel ? 'MIT WEGWEISER' : 'NUR ZU FUSS · IN DER TIEFE'}${p.rumor ? ` · AB STUFE ${p.rumor} BEKANNT` : ''}</div>
        <h3>${esc(areaName(p.area))}</h3>
        <p class="vs-atlas-sub">${esc(de.areas_sub?.[p.area] || '')}</p>
        ${zone ? `<p>${esc(zone.summary)}</p><a class="vs-link-btn" href="#/world/${zone.id}">Zur Regions-Seite →</a>` : ''}
        <button class="vs-link-btn vs-atlas-back">← Alle Orte</button>`;
      card.querySelector('.vs-atlas-back')?.addEventListener('click', () => { card.innerHTML = this._atlasDefault || card.innerHTML; bindLegend(); });
    };
    const bindLegend = () => card?.querySelectorAll('[data-vs-place-li]').forEach((li) => { li.addEventListener('mouseenter', () => root.querySelector(`[data-vs-place="${li.dataset.vsPlaceLi}"]`)?.classList.add('on')); li.addEventListener('mouseleave', () => root.querySelector(`[data-vs-place="${li.dataset.vsPlaceLi}"]`)?.classList.remove('on')); li.addEventListener('click', () => showPlace(li.dataset.vsPlaceLi)); });
    this._atlasDefault = card?.innerHTML;
    bindLegend();
    root.querySelectorAll('[data-vs-place]').forEach((g) => {
      g.addEventListener('click', () => showPlace(g.dataset.vsPlace));
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter') showPlace(g.dataset.vsPlace); });
    });

    const tip = root.querySelector('#vs-ul-tip'), U = de.uldrun || {};
    root.querySelectorAll('[data-vs-station]').forEach((g) => {
      g.addEventListener('mouseenter', () => {
        const id = g.dataset.vsStation, s = STATIONS[id]; if (!tip || !s) return;
        const lines = LINES.filter(([a, b]) => a === id || b === id), broken = lines.filter((l) => l[3]).length;
        tip.innerHTML = `<strong>${esc(U.stations?.[id] || id)}</strong><span>${esc(U.districts?.[s.district] || s.district)} · ${esc(U.under?.[s.district] || '')}</span><small>${s.hub ? `${esc(U.hub || 'Knotenstation')} · ` : ''}${lines.length} Verbindungen${broken ? `, ${broken} gebrochen` : ''}${id === ENTRY_STATION ? ` · ${esc(U.entry_hint || '')}` : ''}</small>`;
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
    txt.textContent = 'Instrumente werden gerechnet …';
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
