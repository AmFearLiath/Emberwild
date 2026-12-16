/**
 * VAELITH – THE FRACTURED VEIL
 * Official Archives & Interactive Encyclopedia (Die Wiki)
 *
 * Dedicated subpage controller featuring:
 * - Wiki Header with title, live database statistics, and instant global search
 * - Contextual Sidebar with filters (Rarity R1-R6, Category, Subcategory, World/Civilization, Act, Sort)
 * - 4 Major Compendium Areas:
 *   1. Items (1,122+ items + 234 recipes, In-Game Style Hover Tooltips + Full Inspector Modal)
 *   2. NPCs (Full character profiles, schedules, work/alt spots, barks, and linked quests)
 *   3. Quests (Acts I-VI questlines, prerequisites, follow-ups, multi-page dialogues, rewards, world mutations)
 *   4. Lore (The 6 Story Acts, Dual Civilizations, Vaelith Weave & 7 Resonance Stages, Timeline & Curated Chronicles)
 */

import { itemCatalogue } from '../core/catalog/itemCatalogue.js';
import { questCatalogue, STORY_ACTS } from '../core/catalog/questCatalogue.js';
import { npcCatalogue } from '../core/catalog/npcCatalogue.js';
import { TASK_CHAINS } from '../npcs/npcProfiles.js';
import { GIFT_CATALOG } from '../npcs/npcSocial.js';
import { vaelithI18n } from './vaelithI18n.js';

const P = (de, en) => vaelithI18n.pick(de, en);
const L = (v) => vaelithI18n.loc(v);
const qLoc = (q, field) => {
  const gl = vaelithI18n.gameLocale();
  return gl.quests?.[q.id]?.[field] || q[field] || '';
};

export const RARITY_META = {
  R1: { code: 'R1', key: 'common', labelDe: 'Gewöhnlich (R1)', labelEn: 'Common (R1)', color: '#9ca3af', border: 'rgba(156,163,175,0.4)', bg: 'rgba(156,163,175,0.08)' },
  R2: { code: 'R2', key: 'uncommon', labelDe: 'Ungewöhnlich (R2)', labelEn: 'Uncommon (R2)', color: '#4ade80', border: 'rgba(74,222,128,0.45)', bg: 'rgba(74,222,128,0.09)' },
  R3: { code: 'R3', key: 'rare', labelDe: 'Selten (R3)', labelEn: 'Rare (R3)', color: '#38bdf8', border: 'rgba(56,189,248,0.5)', bg: 'rgba(56,189,248,0.10)' },
  R4: { code: 'R4', key: 'epic', labelDe: 'Episch (R4)', labelEn: 'Epic (R4)', color: '#c084fc', border: 'rgba(192,132,252,0.55)', bg: 'rgba(192,132,252,0.11)' },
  R5: { code: 'R5', key: 'legendary', labelDe: 'Legendär (R5)', labelEn: 'Legendary (R5)', color: '#fb923c', border: 'rgba(251,146,60,0.6)', bg: 'rgba(251,146,60,0.12)' },
  R6: { code: 'R6', key: 'unique', labelDe: 'Mythisch / Vaelith-Relikt (R6)', labelEn: 'Mythic / Vaelith Relic (R6)', color: '#2ed3c6', border: 'rgba(46,211,198,0.75)', bg: 'rgba(46,211,198,0.14)' },
};

const rarityLabel = (r) => (vaelithI18n.isEn() ? r.labelEn : r.labelDe);

const LORE_COMPENDIUM_CHAPTERS = [
  {
    id: 'lore_duality',
    category: 'civilizations',
    badge: { de: 'Zivilisationen & Kosmologie', en: 'Civilizations & Cosmology' },
    title: { de: 'Die Zwei Welten: Ardun (Oberwelt) & Uldrun (Unterwelt)', en: 'The Two Worlds: Ardun (Overworld) & Uldrun (Underworld)' },
    subtitle: { de: 'Zwei getrennte Kulturen, vereint durch ein vergessenes Erbe', en: 'Two separated cultures united by a forgotten heritage' },
    summary: {
      de: 'Seit der Großen Katastrophe entwickelten sich die Oberfläche und die Tiefe völlig unabhängig voneinander – und besitzen doch genau das, was der anderen Seite zum Überleben fehlt.',
      en: 'Since the Great Fracture, surface and deep evolved completely apart — yet each holds exactly what the other needs to survive.',
    },
    content: {
      de: `
        <h4>Die Oberwelt – Reich des Sonnenglanzes</h4>
        <p>Die Oberwelt ist geprägt von weiten Wäldern, fruchtbaren Ebenen, mittelalterlichen Wehrstädten wie <strong>Hallstein</strong> und den nebelverhangenen <strong>Wendelauen</strong>. Ihre Bewohner beherrschen Landwirtschaft, Viehzucht, Holzverarbeitung, Naturheilkunde und traditionelle Schmiedekunst. Doch für sie sind die alten Ruinen ihrer Vorfahren bloße Stätten des Aberglaubens.</p>
        <h4>Die Unterwelt – Uldrun, die Stadt unter dem Stein</h4>
        <p>Tief unter der Erdkruste erstrecken sich gigantische, von biolumineszenten Kristallen und Vaelith-Leitungen erleuchtete Kavernen. In <strong>Uldrun</strong> hat eine hochentwickelte Zivilisation überlebt, die Präzisionsmechanik, Kristall-Energietechnik und Resonanz-Schmiedekunst vereint. Doch der Unterwelt mangelt es an organischen Rohstoffen, Saatgut, Holz und frischer Biomasse.</p>
        <h4>Das Gesetz der Symbiose</h4>
        <p>Der Vater des Helden erkannte als Erster: Keine der beiden Welten kann langfristig allein bestehen. Die Oberwelt braucht das Wissen, die Energie und den Schutz der Tiefe – die Unterwelt braucht die lebendige Natur der Oberfläche.</p>
      `,
      en: `
        <h4>The Overworld — Sunlit Realms</h4>
        <p>The Overworld is shaped by deep forests, fertile plains, fortified medieval towns like <strong>Hallstein</strong>, and the mist-veiled <strong>Wendelauen</strong>. Its people master farming, husbandry, timberwork, herbalism, and traditional smithing — yet regard the ancient ruins of their forebears with superstition.</p>
        <h4>The Underworld — Uldrun, City Beneath the Stone</h4>
        <p>Far beneath the crust lie vast caverns lit by bioluminescent crystals and Vaelith conduits. In <strong>Uldrun</strong>, an advanced civilization endures through precision engineering, crystal power, and resonance forging — yet struggles for timber, grain, organic soil, and living seeds.</p>
        <h4>The Law of Symbiosis</h4>
        <p>The hero’s father was the first to understand: neither realm can endure forever alone. The surface needs the knowledge, energy, and shelter of the deep; the deep needs the living ecology of the surface.</p>
      `,
    },
  },
  {
    id: 'lore_vaelith_weave',
    category: 'weave',
    badge: { de: 'Das Magische System', en: 'The Magic System' },
    title: { de: 'Das Vaelith-Geflecht & Die 7 Stufen der Resonanz', en: 'The Vaelith Weave & The 7 Stages of Resonance' },
    subtitle: { de: 'Keine gewöhnliche Zauberei, sondern die Harmonie der Welt selbst', en: 'Not ordinary sorcery, but the living harmony of the world itself' },
    summary: {
      de: 'Vaelith ist ein lebendiges, weltumspannendes Resonanznetzwerk aus Ley-Linien, Obelisken und Kristallknoten, das beide Reiche durchzieht.',
      en: 'Vaelith is a living, world-spanning resonance network of ley lines, obelisks, and crystal nodes threading both realms together.',
    },
    content: {
      de: `
        <h4>Was ist Vaelith?</h4>
        <p>In dieser Welt wirkt der Spieler keine losgelösten Sprüche aus dem Nichts. Stattdessen trägt er das Blut beider Welten in sich und kann dadurch mit <strong>Vaelith</strong> in Resonanz treten. Wo Vaelith geschwächt ist, breiten sich Glut-Dürre und Verfall aus; wo Knotenpunkte geheilt werden, kehren Licht, reine Luft und kristalline Ordnung zurück.</p>
        <h4>Die 7 Stufen der Vaelith-Resonanz</h4>
        <ul>
          <li><strong>Stufe 1 – Das Flüstern:</strong> Erste Wahrnehmung von Ley-Linien und verborgenen Siegeln durch das Amulett der Mutter.</li>
          <li><strong>Stufe 2 – Knoten-Impuls:</strong> Fähigkeit, erloschene Feldschreine und kleinere Obelisken wieder zu entzünden.</li>
          <li><strong>Stufe 3 – Harmonische Brücke:</strong> Öffnen versiegelter Tore und uralter Aufzugsschächte zwischen Ober- und Unterwelt.</li>
          <li><strong>Stufe 4 – Geflecht-Schmiedekunst:</strong> Verschmelzen von Oberwelt-Stahl mit Resonanzkristallen aus Uldrun (Seltenheit R4–R5).</li>
          <li><strong>Stufe 5 – Äther-Transfer:</strong> Aktivierung des antiken Transport- und Schnellreisenetzwerks.</li>
          <li><strong>Stufe 6 – Architekten-Resonanz:</strong> Rekonstruktion ganzer Siedlungen und monumentaler Bauwerke über das Geflecht.</li>
          <li><strong>Stufe 7 – Krone der Wiedervereinigung:</strong> Vollständige Synchronisation beider Zivilisationen im Neuen Zeitalter (R6-Artefakte).</li>
        </ul>
      `,
      en: `
        <h4>What Is Vaelith?</h4>
        <p>In this world, magic is never pulled from thin air. Carrying the blood of both realms, you resonate directly with <strong>Vaelith</strong>. Where the Weave weakens, ember blight and decay spread; where nodes are mended, light, clear air, and crystalline balance return.</p>
        <h4>The 7 Stages of Vaelith Resonance</h4>
        <ul>
          <li><strong>Stage 1 — The Whisper:</strong> First perception of ley lines and hidden seals through your mother’s amulet.</li>
          <li><strong>Stage 2 — Node Impulse:</strong> Rekindling dormant field shrines and minor obelisks.</li>
          <li><strong>Stage 3 — Harmonic Bridge:</strong> Opening sealed thresholds and ancient lift shafts between surface and deep.</li>
          <li><strong>Stage 4 — Weave-Smithing:</strong> Fusing surface steel with Uldrun resonance crystals (R4–R5 gear).</li>
          <li><strong>Stage 5 — Aether Transit:</strong> Reactivating the ancient fast-travel and transit network.</li>
          <li><strong>Stage 6 — Architect’s Resonance:</strong> Rebuilding entire settlements and monuments through the Weave.</li>
          <li><strong>Stage 7 — Crown of Reunion:</strong> Full synchronization of both civilizations in the New Age (R6 relics).</li>
        </ul>
      `,
    },
  },
  {
    id: 'lore_catastrophe_timeline',
    category: 'history',
    badge: { de: 'Chronologie', en: 'Chronology' },
    title: { de: 'Die Große Katastrophe & Die Chronik der Trennung', en: 'The Great Fracture & The Chronicle of Division' },
    subtitle: { de: 'Vom Goldenen Zeitalter der Erbauer bis zum Erwachen des Erben', en: 'From the Golden Age of the Builders to the Heir’s Awakening' },
    summary: {
      de: 'Wie ein Überlastungsbruch im zentralen Vaelith-Kern die Kontinente spaltete und warum der Vater alles riskierte, um den Schleier zu heilen.',
      en: 'How a catastrophic overload in the central Vaelith core split the realms, and why your father risked everything to mend the Veil.',
    },
    content: {
      de: `
        <h4>Zeitalter I: Die Ära der Erbauer</h4>
        <p>Ober- und Unterwelt waren einst durch gewaltige Aufzugstürme und leuchtende Resonanzstraßen verbunden. Das Vaelith-Geflecht versorgte Städte am Himmel wie in der Tiefe gleichermaßen.</p>
        <h4>Zeitalter II: Der Riss des Schleiers (The Fractured Veil)</h4>
        <p>Durch eine katastrophale Resonanz-Überladung zerbrach der Hauptknoten. Um die Welt vor dem völligen Kollaps zu retten, versiegelten die Architekten die Schächte. Die Oberfläche fiel in ein mittelalterliches Zeitalter zurück, während die Tiefe im Verborgenen weiterforschte.</p>
        <h4>Zeitalter III: Die Reise des Vaters</h4>
        <p>Vierhundert Jahre nach dem Bruch stieg <strong>König Ulrek von Uldrun</strong> – dein Vater – durch die alten Stationen nach oben. In Wendelhain lernte er die Kräuterkundige Aleit kennen, deine Mutter, und hinterließ überall in der Welt verschlüsselte Relikte und Tagebücher, die nur ihr gemeinsames Kind aktivieren kann.</p>
      `,
      en: `
        <h4>Age I: Era of the Builders</h4>
        <p>Surface and deep were once united by towering lift shafts and luminous resonance highways. The Vaelith Weave sustained skyward cities and subterranean halls alike.</p>
        <h4>Age II: The Fractured Veil</h4>
        <p>A catastrophic resonance overload shattered the central core. To save the world from collapse, the Architects sealed the shafts. The surface slipped into a medieval age while the deep continued its research in isolation.</p>
        <h4>Age III: The Father’s Journey</h4>
        <p>Four hundred years after the Fracture, <strong>King Ulrek of Uldrun</strong> — your father — ascended through the ancient stations. In Wendelhain he met herbalist Aleit, your mother, leaving encrypted relics and journals across the realm that only their child can awaken.</p>
      `,
    },
  },
  {
    id: 'lore_transport_reconstruction',
    category: 'systems',
    badge: { de: 'Weltmechanik & Fortschritt', en: 'World Systems & Progression' },
    title: { de: 'Hallstein Living Minds: Siedlungs-Wiederaufbau, Gedächtnis & Beziehungen', en: 'Hallstein Living Minds: Reconstruction, Memory & Relationships' },
    subtitle: { de: 'Wie jede Tat die Welt und die Seelen der Bewohner dauerhaft prägt', en: 'How every deed permanently shapes the world and its residents' },
    summary: {
      de: 'In Vaelith sind die Bewohner Hallsteins keine starren Kulissen: Sie besitzen Persönlichkeiten, mehrstufige Berufs-Abläufe, ein Gedächtnis, Dorf-Gerüchte und echte Beziehungen.',
      en: 'Hallstein’s villagers are never static backdrops: each has personality traits, multi-step craft routines, episodic memory, village rumors, and evolving relationships.',
    },
    content: {
      de: `
        <h4>Dynamische Weltveränderung & 3D-Arbeitsplätze</h4>
        <p>Wenn du in Hallstein Werkstätten ausbaust, Gebäude im 3D-Baumodus neu ausrichtest oder Haine in den Wendelauen heilst, passen sich die dynamischen Arbeitsplatz-Sockets automatisch an. Schmiede, Zimmerleute, Heiler und Wachen arbeiten in mehrstufigen Abläufen Hand in Hand.</p>
        <h4>Episodisches Gedächtnis & Dorf-Gerüchteküche</h4>
        <p>Jeder Bewohner erinnert sich an Gespräche, abgewehrte Glutbrut-Invasionen, Bauprojekte, Geschenke und sogar daran, ob du verwundet oder auf einem seltenen Reittier zurückkehrst. Abends am Ratsfeuer tauschen die Bürger Neuigkeiten aus – so verbreiten sich deine Taten organisch in der ganzen Stadt.</p>
        <h4>6 Beziehungsstufen (Zuneigung, Vertrauen & Respekt)</h4>
        <p>Deine Bindung zu jedem Bewohner wächst von <em>Misstrauisch</em> und <em>Fremder</em> über <em>Bekannter</em>, <em>Vertrauter</em> und <em>Freund</em> bis zum <em>Engen Verbündeten</em> – und auch die Bewohner pflegen untereinander Freundschaften, Meister-Gesellen-Bünde und Rivalitäten.</p>
      `,
      en: `
        <h4>Dynamic World Changes & 3D Workstations</h4>
        <p>Whenever you upgrade workshops in Hallstein, rearrange structures in 3D Build Mode, or cleanse groves in the Wendelauen, workstation sockets adapt automatically so smiths, carpenters, healers, and guards carry out multi-step routines together.</p>
        <h4>Episodic Memory & Village Rumors</h4>
        <p>Residents remember conversations, repelled invasions, construction projects, gifts, and even whether you return wounded or riding a rare mount. At dusk around the hearth fire, they exchange news so your reputation spreads organically across town.</p>
        <h4>6 Relationship Tiers (Affection, Trust & Respect)</h4>
        <p>Your bond with each resident grows from <em>Wary</em> and <em>Stranger</em> through <em>Acquaintance</em>, <em>Confidant</em>, and <em>Friend</em> up to <em>Sworn Ally</em> — while villagers also maintain friendships, master-apprentice bonds, and rivalries with one another.</p>
      `,
    },
  },
];

export class VaelithWikiController {
  constructor(portalApp) {
    this.portal = portalApp;
    this.activeSection = 'items'; // 'items' | 'npcs' | 'quests' | 'lore'
    this.searchQuery = '';

    // Item Filters
    this.itemCategory = 'all';
    this.itemSubcategory = 'all';
    this.itemRarity = 'all';
    this.itemCivilization = 'all';
    this.itemQuality = 'all';
    this.itemSort = 'rarity_desc';
    this.itemPage = 1;
    this.itemsPerPage = 48;
    this.showRecipesOnly = false;

    // NPC Filters
    this.npcCivilization = 'all';
    this.npcRoleFilter = 'all';

    // Quest Filters
    this.questAct = 'all';
    this.questKind = 'all';
    this.questArea = 'all';

    // Lore Filters
    this.loreCategory = 'all';

    // Tooltip & Modal state
    this.tooltipEl = null;
  }

  initTooltipContainer() {
    if (document.getElementById('v-wiki-ingame-tooltip')) {
      this.tooltipEl = document.getElementById('v-wiki-ingame-tooltip');
      return;
    }
    const el = document.createElement('div');
    el.id = 'v-wiki-ingame-tooltip';
    el.className = 'v-ingame-tooltip';
    el.style.display = 'none';
    document.body.appendChild(el);
    this.tooltipEl = el;
  }

  setSection(sec) {
    if (['items', 'npcs', 'quests', 'lore'].includes(sec)) {
      this.activeSection = sec;
      this.itemPage = 1;
      this.refreshView();
    }
  }

  refreshView() {
    const container = document.getElementById('v-wiki-mount');
    if (!container) return;
    container.innerHTML = this.renderWikiLayout();
    this.bindEvents(container);
  }

  getRarityInfo(item) {
    const grade = item.rarityGrade || (
      item.rarity === 'unique' ? 'R6' :
      item.rarity === 'legendary' ? 'R5' :
      item.rarity === 'epic' ? 'R4' :
      item.rarity === 'rare' ? 'R3' :
      item.rarity === 'uncommon' || item.rarity === 'magic' ? 'R2' : 'R1'
    );
    return RARITY_META[grade] || RARITY_META.R1;
  }

  getFilteredItems() {
    const q = this.searchQuery.trim().toLowerCase();
    let list = itemCatalogue.getAll();

    if (this.itemCategory !== 'all') {
      list = list.filter(it => it.category === this.itemCategory);
    }
    if (this.itemSubcategory !== 'all') {
      list = list.filter(it => (it.subcategory || it.type) === this.itemSubcategory);
    }
    if (this.itemRarity !== 'all') {
      list = list.filter(it => {
        const r = this.getRarityInfo(it);
        return r.code === this.itemRarity || it.rarity === this.itemRarity;
      });
    }
    if (this.itemCivilization !== 'all') {
      list = list.filter(it => it.civilization === this.itemCivilization || it.civilization === 'both');
    }
    if (this.itemQuality !== 'all') {
      list = list.filter(it => (it.quality || 'Normal') === this.itemQuality);
    }
    if (q) {
      list = list.filter(it =>
        it.name.toLowerCase().includes(q) ||
        it.id.toLowerCase().includes(q) ||
        (it.category && it.category.toLowerCase().includes(q)) ||
        (it.subcategory && it.subcategory.toLowerCase().includes(q)) ||
        (it.lore && it.lore.toLowerCase().includes(q))
      );
    }

    // Sorting
    const rarityRank = { R1: 1, R2: 2, R3: 3, R4: 4, R5: 5, R6: 6 };
    list.sort((a, b) => {
      const ra = rarityRank[this.getRarityInfo(a).code] || 1;
      const rb = rarityRank[this.getRarityInfo(b).code] || 1;
      if (this.itemSort === 'rarity_desc') return rb - ra || a.name.localeCompare(b.name);
      if (this.itemSort === 'rarity_asc') return ra - rb || a.name.localeCompare(b.name);
      if (this.itemSort === 'name_asc') return a.name.localeCompare(b.name);
      if (this.itemSort === 'value_desc') return (b.baseValue || 0) - (a.baseValue || 0);
      return 0;
    });

    return list;
  }

  getFilteredNpcs() {
    const q = this.searchQuery.trim().toLowerCase();
    let list = npcCatalogue.getAll();
    if (this.npcCivilization !== 'all') {
      list = list.filter(n => n.civilization === this.npcCivilization);
    }
    if (this.npcRoleFilter !== 'all') {
      list = list.filter(n => n.workMode === this.npcRoleFilter || n.jobId === this.npcRoleFilter);
    }
    if (q) {
      list = list.filter(n =>
        n.name.toLowerCase().includes(q) ||
        (n.title && n.title.toLowerCase().includes(q)) ||
        (n.jobTitle && n.jobTitle.toLowerCase().includes(q)) ||
        (n.lore && n.lore.toLowerCase().includes(q))
      );
    }
    return list;
  }

  getFilteredQuests() {
    const q = this.searchQuery.trim().toLowerCase();
    let list = questCatalogue.getAll();
    if (this.questAct !== 'all') {
      list = list.filter(qu => String(qu.act || 1) === String(this.questAct));
    }
    if (this.questKind !== 'all') {
      list = list.filter(qu => qu.kind === this.questKind);
    }
    if (this.questArea !== 'all') {
      // wie im Spiel: über die Ziel-Gebiete der Aufgaben (Basis-Quests tragen als Startgebiet fast immer die Wendelauen)
      const want = this.questArea === 'hollow' ? ['hollow', 'uldrun', 'underworld'] : this.questArea === 'throne' ? ['ashthrone', 'throne'] : [this.questArea];
      list = list.filter(qu => {
        const areas = (qu.objectives || []).map(o => o.area).filter(Boolean);
        return (areas.length ? areas : [qu.area]).some(a => want.includes(a));
      });
    }
    if (q) {
      list = list.filter(qu =>
        (qu.title && qu.title.toLowerCase().includes(q)) ||
        qu.id.toLowerCase().includes(q) ||
        (qu.summary && qu.summary.toLowerCase().includes(q)) ||
        (qu.description && qu.description.toLowerCase().includes(q))
      );
    }
    return list;
  }

  renderWikiLayout() {
    const totalItems = itemCatalogue.getAll().length;
    const totalRecipes = itemCatalogue.getRecipes().length;
    const totalNpcs = npcCatalogue.getAll().length;
    const totalQuests = questCatalogue.getAll().length;

    return `
      <div class="v-wiki-page">
        <!-- WIKI TOP HEADER -->
        <header class="v-wiki-header">
          <div class="v-wiki-header-inner">
            <div class="v-wiki-title-block">
              <div class="v-wiki-breadcrumb">
                <button class="v-wiki-back-btn" onclick="window.vaelithPortal.navigateTo('awakening')">
                  ${P('← Zurück zur Hauptseite', '← Back to Homepage')}
                </button>
                <span class="v-wiki-crumb-sep">/</span>
                <span class="v-wiki-crumb-curr">${P('The Archives · Das Große Kompendium', 'The Archives · The Grand Codex')}</span>
              </div>
              <h1 class="v-wiki-main-title">THE ARCHIVES <span class="v-wiki-title-sub">— ${P('ENZYKLOPÄDIE VON VAELITH', 'ENCYCLOPEDIA OF VAELITH')}</span></h1>
              <p class="v-wiki-main-desc">
                ${P(
                  `Vollständiges, live mit der Spieldatenbank synchronisiertes Wissensarchiv über alle ${vaelithI18n.num(totalItems)} Gegenstände, ${totalRecipes} Handwerksrezepte, ${totalNpcs} Persönlichkeiten, ${totalQuests} Quests und die Chroniken der sechs Akte.`,
                  `Complete knowledge archive synchronized live with the game database covering ${vaelithI18n.num(totalItems)} items, ${totalRecipes} crafting recipes, ${totalNpcs} characters, ${totalQuests} quests, and the chronicles of all six acts.`,
                )}
              </p>
            </div>

            <div class="v-wiki-header-right">
              <div class="v-wiki-global-search">
                <span class="v-wiki-search-icon">🔍</span>
                <input
                  type="text"
                  id="v-wiki-search-input"
                  value="${this._escapeHtml(this.searchQuery)}"
                  placeholder="${P('Archiv durchsuchen (Name, ID, Lore, Beruf, Region...)', 'Search archives (name, ID, lore, craft, region...)')}"
                />
                ${this.searchQuery ? `<button class="v-wiki-search-clear" id="v-wiki-search-clear" title="${P('Suche leeren', 'Clear search')}">✕</button>` : ''}
              </div>

              <div class="v-wiki-stat-pills">
                <div class="v-wiki-stat-pill ${this.activeSection === 'items' ? 'active' : ''}" onclick="window.vaelithPortal.wiki.setSection('items')">
                  <span class="v-wsp-val">${totalItems}</span>
                  <span class="v-wsp-lbl">${P(`Items & ${totalRecipes} Rezepte`, `Items & ${totalRecipes} Recipes`)}</span>
                </div>
                <div class="v-wiki-stat-pill ${this.activeSection === 'npcs' ? 'active' : ''}" onclick="window.vaelithPortal.wiki.setSection('npcs')">
                  <span class="v-wsp-val">${totalNpcs}</span>
                  <span class="v-wsp-lbl">${P('NPCs & Seelen', 'NPCs & Souls')}</span>
                </div>
                <div class="v-wiki-stat-pill ${this.activeSection === 'quests' ? 'active' : ''}" onclick="window.vaelithPortal.wiki.setSection('quests')">
                  <span class="v-wsp-val">${totalQuests}</span>
                  <span class="v-wsp-lbl">${P('Quests (Akte I–VI)', 'Quests (Acts I–VI)')}</span>
                </div>
                <div class="v-wiki-stat-pill ${this.activeSection === 'lore' ? 'active' : ''}" onclick="window.vaelithPortal.wiki.setSection('lore')">
                  <span class="v-wsp-val">${P('6 Akte', '6 Acts')}</span>
                  <span class="v-wsp-lbl">${P('Lore & Chronik', 'Lore & Chronicle')}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="v-wiki-major-tabs">
            <button class="v-wiki-major-tab ${this.activeSection === 'items' ? 'active' : ''}" data-sec="items">
              <span class="v-wmt-icon">⚔️</span>
              <div class="v-wmt-text">
                <strong>${P('ITEMS & ARTEFAKTE', 'ITEMS & ARTIFACTS')}</strong>
                <span>${P(`${totalItems} Gegenstände · ${totalRecipes} Rezepte · R1–R6`, `${totalItems} Items · ${totalRecipes} Recipes · R1–R6`)}</span>
              </div>
            </button>
            <button class="v-wiki-major-tab ${this.activeSection === 'npcs' ? 'active' : ''}" data-sec="npcs">
              <span class="v-wmt-icon">👥</span>
              <div class="v-wmt-text">
                <strong>${P("NPC'S & BEWOHNER", 'NPCS & RESIDENTS')}</strong>
                <span>${P(`${totalNpcs} Charaktere · Berufe & Tagesabläufe`, `${totalNpcs} Characters · Crafts & Routines`)}</span>
              </div>
            </button>
            <button class="v-wiki-major-tab ${this.activeSection === 'quests' ? 'active' : ''}" data-sec="quests">
              <span class="v-wmt-icon">📜</span>
              <div class="v-wmt-text">
                <strong>${P('QUESTS & GESCHICHTEN', 'QUESTS & STORIES')}</strong>
                <span>${P(`${totalQuests} Quests · Questreihen & Weltfolgen`, `${totalQuests} Quests · Chains & World Impact`)}</span>
              </div>
            </button>
            <button class="v-wiki-major-tab ${this.activeSection === 'lore' ? 'active' : ''}" data-sec="lore">
              <span class="v-wmt-icon">🏛️</span>
              <div class="v-wmt-text">
                <strong>${P('LORE & WELTGEFÜGE', 'LORE & COSMOLOGY')}</strong>
                <span>${P('Oberwelt, Unterwelt & Das Vaelith-Geflecht', 'Overworld, Underworld & The Vaelith Weave')}</span>
              </div>
            </button>
          </div>
        </header>

        <!-- WIKI BODY: SIDEBAR + MAIN STAGE -->
        <div class="v-wiki-workspace">
          <aside class="v-wiki-sidebar">
            ${this.renderSidebar()}
          </aside>
          <section class="v-wiki-main-content">
            ${this.renderActiveSectionContent()}
          </section>
        </div>
      </div>
    `;
  }

  renderSidebar() {
    if (this.activeSection === 'items') {
      const categories = itemCatalogue.getCategories();
      const subcategories = itemCatalogue.getSubcategories(this.itemCategory);
      return `
        <div class="v-wiki-sidebar-box">
          <div class="v-wsb-header">
            <h3>🎛️ ${P('ITEM-FILTER & ANSICHT', 'ITEM FILTERS & VIEW')}</h3>
            <button class="v-wsb-reset" id="v-wiki-reset-filters">${P('Zurücksetzen', 'Reset')}</button>
          </div>

          <div class="v-wsb-group">
            <label class="v-wsb-label">${P('Katalog-Modus', 'Catalog Mode')}</label>
            <div class="v-wsb-toggle-row">
              <button class="v-wsb-mode-btn ${!this.showRecipesOnly ? 'active' : ''}" data-recipe-mode="items">
                📦 ${P('Gegenstände', 'Items')} (${itemCatalogue.getAll().length})
              </button>
              <button class="v-wsb-mode-btn ${this.showRecipesOnly ? 'active' : ''}" data-recipe-mode="recipes">
                📜 ${P('Rezepte', 'Recipes')} (${itemCatalogue.getRecipes().length})
              </button>
            </div>
          </div>

          <div class="v-wsb-group">
            <label class="v-wsb-label">${P('Seltenheitsstufe (R1 – R6)', 'Rarity Tier (R1 – R6)')}</label>
            <div class="v-wsb-rarity-pills">
              <button class="v-rarity-pill ${this.itemRarity === 'all' ? 'active' : ''}" data-rarity="all">${P('Alle Stufen', 'All Tiers')}</button>
              ${Object.values(RARITY_META).map(r => `
                <button
                  class="v-rarity-pill ${this.itemRarity === r.code ? 'active' : ''}"
                  data-rarity="${r.code}"
                  style="--r-color: ${r.color}; --r-border: ${r.border}; --r-bg: ${r.bg};"
                >
                  <span class="v-rp-dot" style="background:${r.color}"></span>
                  <span>${rarityLabel(r)}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="v-wsb-group">
            <label class="v-wsb-label">${P('Hauptkategorie', 'Main Category')}</label>
            <select id="v-wiki-item-cat" class="v-wsb-select">
              <option value="all" ${this.itemCategory === 'all' ? 'selected' : ''}>${P('Alle Kategorien', 'All Categories')}</option>
              ${categories.map(cat => `
                <option value="${cat}" ${this.itemCategory === cat ? 'selected' : ''}>
                  ${itemCatalogue.getCategoryName(cat)} (${itemCatalogue.getByCategory(cat).length})
                </option>
              `).join('')}
            </select>
          </div>

          <div class="v-wsb-group">
            <label class="v-wsb-label">${P('Unterkategorie / Typ', 'Subcategory / Type')}</label>
            <select id="v-wiki-item-subcat" class="v-wsb-select">
              <option value="all" ${this.itemSubcategory === 'all' ? 'selected' : ''}>${P('Alle Unterkategorien', 'All Subcategories')} (${subcategories.length})</option>
              ${subcategories.map(sub => `
                <option value="${sub}" ${this.itemSubcategory === sub ? 'selected' : ''}>${sub}</option>
              `).join('')}
            </select>
          </div>

          <div class="v-wsb-group">
            <label class="v-wsb-label">${P('Herkunft / Zivilisation', 'Origin / Civilization')}</label>
            <select id="v-wiki-item-civ" class="v-wsb-select">
              <option value="all" ${this.itemCivilization === 'all' ? 'selected' : ''}>${P('Alle Reiche', 'All Realms')}</option>
              <option value="oberwelt" ${this.itemCivilization === 'oberwelt' ? 'selected' : ''}>${P('☀️ Oberwelt (Sonnenglanz)', '☀️ Overworld (Ardun)')}</option>
              <option value="unterwelt" ${this.itemCivilization === 'unterwelt' ? 'selected' : ''}>${P('🔥 Unterwelt (Uldrun / Tiefenglut)', '🔥 Underworld (Uldrun)')}</option>
              <option value="vaelith" ${this.itemCivilization === 'vaelith' ? 'selected' : ''}>${P('✨ Vaelith-Geflecht', '✨ Vaelith Weave')}</option>
              <option value="both" ${this.itemCivilization === 'both' ? 'selected' : ''}>${P('☯️ Vereinte Reiche', '☯️ United Realms')}</option>
            </select>
          </div>

          <div class="v-wsb-group">
            <label class="v-wsb-label">${P('Sortierung', 'Sort By')}</label>
            <select id="v-wiki-item-sort" class="v-wsb-select">
              <option value="rarity_desc" ${this.itemSort === 'rarity_desc' ? 'selected' : ''}>${P('Seltenheit (R6 → R1)', 'Rarity (R6 → R1)')}</option>
              <option value="rarity_asc" ${this.itemSort === 'rarity_asc' ? 'selected' : ''}>${P('Seltenheit (R1 → R6)', 'Rarity (R1 → R6)')}</option>
              <option value="name_asc" ${this.itemSort === 'name_asc' ? 'selected' : ''}>${P('Alphabetisch (A → Z)', 'Alphabetical (A → Z)')}</option>
              <option value="value_desc" ${this.itemSort === 'value_desc' ? 'selected' : ''}>${P('Handelswert (Höchster zuerst)', 'Trade Value (Highest first)')}</option>
            </select>
          </div>

          <div class="v-wsb-info-card">
            <h4>💡 ${P('In-Game Tooltip & Inspector', 'In-Game Tooltip & Inspector')}</h4>
            <p>${P('Bewege die Maus über ein Item für den <strong>Live In-Game-Tooltip</strong> oder klicke auf eine Karte für das vollständige <strong>Datenblatt inkl. Rezepten & Fundorten</strong>.', 'Hover over any item for its <strong>Live In-Game Tooltip</strong>, or click a card to open its full <strong>datasheet with recipes & sources</strong>.')}</p>
          </div>
        </div>
      `;
    }

    if (this.activeSection === 'npcs') {
      return `
        <div class="v-wiki-sidebar-box">
          <div class="v-wsb-header">
            <h3>👥 ${P('NPC-FILTER', 'NPC FILTERS')}</h3>
            <button class="v-wsb-reset" id="v-wiki-reset-filters">${P('Zurücksetzen', 'Reset')}</button>
          </div>
          <div class="v-wsb-group">
            <label class="v-wsb-label">${P('Zugehörigkeit / Fraktion', 'Affiliation / Faction')}</label>
            <select id="v-wiki-npc-civ" class="v-wsb-select">
              <option value="all" ${this.npcCivilization === 'all' ? 'selected' : ''}>${P('Alle Fraktionen', 'All Factions')}</option>
              <option value="crown" ${this.npcCivilization === 'crown' ? 'selected' : ''}>${P('👑 Krone & Oberwelt-Garnison', '👑 Crown & Overworld Garrison')}</option>
              <option value="oberwelt" ${this.npcCivilization === 'oberwelt' ? 'selected' : ''}>${P('☀️ Freie Siedler der Oberwelt', '☀️ Free Settlers of Ardun')}</option>
              <option value="unterwelt" ${this.npcCivilization === 'unterwelt' ? 'selected' : ''}>${P('⚙️ Uldrun & Unterwelt', '⚙️ Uldrun & Underworld')}</option>
              <option value="vaelith" ${this.npcCivilization === 'vaelith' ? 'selected' : ''}>${P('✨ Geflecht & Hain', '✨ Weave & Grove')}</option>
              <option value="both" ${this.npcCivilization === 'both' ? 'selected' : ''}>${P('🌗 Zwischen beiden Welten', '🌗 Between Both Worlds')}</option>
            </select>
          </div>
          <div class="v-wsb-group">
            <label class="v-wsb-label">${P('Tagesablauf / Arbeitsmodus', 'Daily Routine / Role')}</label>
            <select id="v-wiki-npc-role" class="v-wsb-select">
              <option value="all" ${this.npcRoleFilter === 'all' ? 'selected' : ''}>${P('Alle Tätigkeiten', 'All Roles')}</option>
              <option value="work" ${this.npcRoleFilter === 'work' ? 'selected' : ''}>${P('⚒️ Handwerk & Stationäre Arbeit', '⚒️ Crafts & Workshop')}</option>
              <option value="patrol" ${this.npcRoleFilter === 'patrol' ? 'selected' : ''}>${P('🛡️ Patrouille & Wachdienst', '🛡️ Patrol & Watch')}</option>
              <option value="idle" ${this.npcRoleFilter === 'idle' ? 'selected' : ''}>${P('📖 Chronik, Handel & Studium', '📖 Chronicle, Trade & Study')}</option>
              <option value="wander" ${this.npcRoleFilter === 'wander' ? 'selected' : ''}>${P('🚶 Unterwegs im Dorf', '🚶 Roaming the Town')}</option>
              <option value="story" ${this.npcRoleFilter === 'story' ? 'selected' : ''}>${P('📜 Figuren der Hauptgeschichte', '📜 Main Story Figures')}</option>
            </select>
          </div>
          <div class="v-wsb-info-card">
            <h4>🔗 ${P('Dynamische Seelen-Verknüpfung', 'Living Resident Profiles')}</h4>
            <p>${P('Jeder NPC im Archiv zeigt seine exakten Arbeitsplätze, Ruhepunkte, Zitate und sämtliche mit ihm verknüpften Quests.', 'Every archived NPC displays their exact workstations, habits, quotes, social ties, and linked quests.')}</p>
          </div>
        </div>
      `;
    }

    if (this.activeSection === 'quests') {
      return `
        <div class="v-wiki-sidebar-box">
          <div class="v-wsb-header">
            <h3>📜 ${P('QUEST-FILTER', 'QUEST FILTERS')}</h3>
            <button class="v-wsb-reset" id="v-wiki-reset-filters">${P('Zurücksetzen', 'Reset')}</button>
          </div>
          <div class="v-wsb-group">
            <label class="v-wsb-label">${P('Story-Akt (Akte I – VI)', 'Story Act (Acts I – VI)')}</label>
            <div class="v-wsb-rarity-pills">
              <button class="v-rarity-pill ${this.questAct === 'all' ? 'active' : ''}" data-qact="all">${P('Alle 6 Akte', 'All 6 Acts')}</button>
              ${STORY_ACTS.map(a => `
                <button class="v-rarity-pill ${String(this.questAct) === String(a.id) ? 'active' : ''}" data-qact="${a.id}">
                  <span>${a.title}</span>
                </button>
              `).join('')}
            </div>
          </div>
          <div class="v-wsb-group">
            <label class="v-wsb-label">${P('Quest-Typ', 'Quest Type')}</label>
            <select id="v-wiki-quest-kind" class="v-wsb-select">
              <option value="all" ${this.questKind === 'all' ? 'selected' : ''}>${P('Alle Quest-Arten', 'All Quest Types')}</option>
              <option value="main" ${this.questKind === 'main' ? 'selected' : ''}>${P('🌟 Hauptquest (Story-Linie)', '🌟 Main Quest (Storyline)')}</option>
              <option value="side" ${this.questKind === 'side' ? 'selected' : ''}>${P('🧭 Nebenquest & Welterkundung', '🧭 Side Quest & Exploration')}</option>
            </select>
          </div>
          <div class="v-wsb-group">
            <label class="v-wsb-label">${P('Zielregion', 'Target Region')}</label>
            <select id="v-wiki-quest-area" class="v-wsb-select">
              <option value="all" ${this.questArea === 'all' ? 'selected' : ''}>${P('Alle Regionen', 'All Regions')}</option>
              <option value="town" ${this.questArea === 'town' ? 'selected' : ''}>${P('🏰 Hallstein / Sanktuarium', '🏰 Hallstein / Sanctuary')}</option>
              <option value="greyfields" ${this.questArea === 'greyfields' ? 'selected' : ''}>${P('🌫️ Die Wendelauen', '🌫️ The Wendelauen')}</option>
              <option value="belltower" ${this.questArea === 'belltower' ? 'selected' : ''}>${P('🔔 Der Klangturm', '🔔 The Belltower')}</option>
              <option value="catacombs" ${this.questArea === 'catacombs' ? 'selected' : ''}>${P('🏛️ Das versunkene Archiv', '🏛️ The Sunken Archive')}</option>
              <option value="hollow" ${this.questArea === 'hollow' ? 'selected' : ''}>${P('🔥 Glutschächte & Uldrun', '🔥 Ember Shafts & Uldrun')}</option>
              <option value="throne" ${this.questArea === 'throne' ? 'selected' : ''}>${P('💠 Die stille Station', '💠 The Silent Station')}</option>
              <option value="stillfurt" ${this.questArea === 'stillfurt' ? 'selected' : ''}>${P('⛪ Ordenshaus Stillfurt', '⛪ Stillfurt Abbey')}</option>
              <option value="rift" ${this.questArea === 'rift' ? 'selected' : ''}>${P('🌀 Der Riss', '🌀 The Rift')}</option>
            </select>
          </div>
        </div>
      `;
    }

    return `
      <div class="v-wiki-sidebar-box">
        <div class="v-wsb-header">
          <h3>🏛️ ${P('LORE-KAPITEL', 'LORE CHAPTERS')}</h3>
        </div>
        <div class="v-wsb-rarity-pills">
          <button class="v-rarity-pill ${this.loreCategory === 'all' ? 'active' : ''}" data-lorecat="all">${P('Alle Überlieferungen', 'All Chronicles')}</button>
          <button class="v-rarity-pill ${this.loreCategory === 'acts' ? 'active' : ''}" data-lorecat="acts">📖 ${P('Die 6 Story-Akte', 'The 6 Story Acts')}</button>
          <button class="v-rarity-pill ${this.loreCategory === 'civilizations' ? 'active' : ''}" data-lorecat="civilizations">⚖️ ${P('Oberwelt & Unterwelt', 'Overworld & Underworld')}</button>
          <button class="v-rarity-pill ${this.loreCategory === 'weave' ? 'active' : ''}" data-lorecat="weave">✨ ${P('Das Vaelith-Geflecht', 'The Vaelith Weave')}</button>
          <button class="v-rarity-pill ${this.loreCategory === 'history' ? 'active' : ''}" data-lorecat="history">⏳ ${P('Chronologie & Katastrophe', 'Chronology & Fracture')}</button>
        </div>
      </div>
    `;
  }

  renderActiveSectionContent() {
    if (this.activeSection === 'items') {
      return this.showRecipesOnly ? this.renderRecipesCatalog() : this.renderItemsCatalog();
    }
    if (this.activeSection === 'npcs') {
      return this.renderNpcsCatalog();
    }
    if (this.activeSection === 'quests') {
      return this.renderQuestsCatalog();
    }
    return this.renderLoreCatalog();
  }

  renderItemsCatalog() {
    const filtered = this.getFilteredItems();
    const totalPages = Math.max(1, Math.ceil(filtered.length / this.itemsPerPage));
    if (this.itemPage > totalPages) this.itemPage = totalPages;
    const startIdx = (this.itemPage - 1) * this.itemsPerPage;
    const pageItems = filtered.slice(startIdx, startIdx + this.itemsPerPage);

    return `
      <div class="v-wiki-results-bar">
        <div>
          <strong>${vaelithI18n.num(filtered.length)}</strong> ${P('Gegenstände gefunden', 'items found')}
          <span class="v-wrb-sub">(${P('Zeige', 'Showing')} ${filtered.length ? startIdx + 1 : 0}–${Math.min(startIdx + this.itemsPerPage, filtered.length)} · ${P('Seite', 'Page')} ${this.itemPage} ${P('von', 'of')} ${totalPages})</span>
        </div>
        <div class="v-wiki-pagination">
          <button class="v-page-btn" data-page="${this.itemPage - 1}" ${this.itemPage <= 1 ? 'disabled' : ''}>◀ ${P('Vorherige', 'Prev')}</button>
          <span class="v-page-indicator">${P('Seite', 'Page')} ${this.itemPage} / ${totalPages}</span>
          <button class="v-page-btn" data-page="${this.itemPage + 1}" ${this.itemPage >= totalPages ? 'disabled' : ''}>${P('Nächste', 'Next')} ▶</button>
        </div>
      </div>

      <div class="v-wiki-items-grid">
        ${pageItems.map(item => {
          const r = this.getRarityInfo(item);
          const catLabel = itemCatalogue.getCategoryName(item.category);
          const civLabel = itemCatalogue.getCivilizationName(item.civilization);
          const recipesCount = itemCatalogue.getRecipesForItem(item.id).length;

          return `
            <article
              class="v-wiki-item-card"
              data-item-id="${this._escapeHtml(item.id)}"
              style="--item-r-color: ${r.color}; --item-r-border: ${r.border}; --item-r-bg: ${r.bg};"
            >
              <div class="v-wic-top">
                <div class="v-wic-icon-wrap">
                  <span class="v-wic-icon">${item.icon || '📦'}</span>
                </div>
                <div class="v-wic-badges">
                  <span class="v-wic-rarity-badge">${r.code}</span>
                  ${item.quality && item.quality !== 'Normal' ? `<span class="v-wic-qual-badge">${this._escapeHtml(item.quality)}</span>` : ''}
                </div>
              </div>

              <h3 class="v-wic-name">${this._escapeHtml(item.name)}</h3>
              <div class="v-wic-meta">
                <span>${this._escapeHtml(catLabel)}</span>
                ${item.subcategory ? `<span>• ${this._escapeHtml(item.subcategory)}</span>` : ''}
              </div>

              <p class="v-wic-lore">${this._escapeHtml(item.lore || P('Ein katalogisiertes Objekt aus den Archiven von Vaelith.', 'A catalogued entry from the Archives of Vaelith.'))}</p>

              <div class="v-wic-stats-strip">
                ${item.combatValues?.base_damage ? `<span class="v-wic-stat">⚔️ ${P('Schaden', 'Damage')}: <strong>${item.combatValues.base_damage}</strong></span>` : ''}
                ${item.defenseValues?.physical_protection ? `<span class="v-wic-stat">🛡️ ${P('Schutz', 'Armor')}: <strong>${item.defenseValues.physical_protection}</strong></span>` : ''}
                ${item.durability ? `<span class="v-wic-stat">🔧 ${P('Haltbarkeit', 'Durability')}: <strong>${item.durability}</strong></span>` : ''}
                <span class="v-wic-stat">🪙 ${P('Wert', 'Value')}: <strong>${item.baseValue || 10}</strong></span>
                ${recipesCount > 0 ? `<span class="v-wic-stat v-wic-recipe-tag">📜 ${recipesCount} ${P('Rezept(e)', 'Recipe(s)')}</span>` : ''}
              </div>

              <div class="v-wic-footer">
                <span class="v-wic-civ">${this._escapeHtml(civLabel)}</span>
                <span class="v-wic-inspect-link">${P('Details & Werte →', 'Details & Stats →')}</span>
              </div>
            </article>
          `;
        }).join('')}
      </div>

      ${totalPages > 1 ? `
        <div class="v-wiki-results-bar v-wiki-bottom-bar">
          <div class="v-wiki-pagination">
            <button class="v-page-btn" data-page="1" ${this.itemPage <= 1 ? 'disabled' : ''}>⏮ ${P('Erste', 'First')}</button>
            <button class="v-page-btn" data-page="${this.itemPage - 1}" ${this.itemPage <= 1 ? 'disabled' : ''}>◀ ${P('Zurück', 'Prev')}</button>
            <span class="v-page-indicator">${P('Seite', 'Page')} ${this.itemPage} ${P('von', 'of')} ${totalPages}</span>
            <button class="v-page-btn" data-page="${this.itemPage + 1}" ${this.itemPage >= totalPages ? 'disabled' : ''}>${P('Weiter', 'Next')} ▶</button>
            <button class="v-page-btn" data-page="${totalPages}" ${this.itemPage >= totalPages ? 'disabled' : ''}>${P('Letzte', 'Last')} ⏭</button>
          </div>
        </div>
      ` : ''}
    `;
  }

  renderRecipesCatalog() {
    const q = this.searchQuery.trim().toLowerCase();
    let recipes = itemCatalogue.getRecipes();
    if (q) {
      recipes = recipes.filter(r =>
        (r.recipe_id || '').toLowerCase().includes(q) ||
        (r.station || '').toLowerCase().includes(q) ||
        (r.output?.item_id || '').toLowerCase().includes(q)
      );
    }

    return `
      <div class="v-wiki-results-bar">
        <div><strong>${recipes.length}</strong> ${P('Handwerks- & Resonanzrezepte katalogisiert', 'crafting & resonance recipes catalogued')}</div>
      </div>
      <div class="v-wiki-recipes-grid">
        ${recipes.slice(0, 120).map(r => {
          const outId = r.output?.item_id || r.output?.id;
          const outItem = itemCatalogue.get(outId);
          const inputs = Array.isArray(r.inputs) ? r.inputs : [];
          return `
            <div class="v-wiki-recipe-card" ${outItem ? `data-item-id="${this._escapeHtml(outItem.id)}"` : ''}>
              <div class="v-wrc-head">
                <span class="v-wrc-icon">${outItem?.icon || '⚒️'}</span>
                <div>
                  <h4>${this._escapeHtml(outItem ? outItem.name : (r.recipe_id || P('Rezept', 'Recipe')))}</h4>
                  <span class="v-wrc-station">${P('Station', 'Station')}: ${this._escapeHtml(r.station || P('Werkbank', 'Workbench'))} · ${P('Dauer', 'Time')}: ${r.craft_time_seconds || 5}s</span>
                </div>
              </div>
              <div class="v-wrc-inputs">
                <strong>${P('Benötigte Materialien:', 'Required Materials:')}</strong>
                <ul>
                  ${inputs.map(inp => {
                    const inItem = itemCatalogue.get(inp.item_id || inp.id);
                    return `<li>${inp.amount || inp.quantity || 1}× ${this._escapeHtml(inItem ? inItem.name : (inp.item_id || 'Material'))}</li>`;
                  }).join('')}
                </ul>
              </div>
              <div class="v-wrc-foot">
                <span>${P('Ergebnis', 'Output')}: ${r.output?.amount || r.output?.quantity || 1}×</span>
                ${outItem ? `<span class="v-wic-inspect-link">${P('Ergebnis-Item öffnen →', 'Inspect Output Item →')}</span>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  renderNpcsCatalog() {
    const npcs = this.getFilteredNpcs();
    const chronoLabel = {
      early: P('Frühaufsteher', 'Early Riser'),
      balanced: P('Tag-Rhythmus', 'Day Rhythm'),
      night: P('Nachteule', 'Night Owl'),
    };
    return `
      <div class="v-wiki-results-bar">
        <div><strong>${npcs.length}</strong> ${P('lebendige Bewohner & Persönlichkeiten im Hallstein-Register · Namen wie im Spiel', 'living residents & story characters in the Hallstein Register')}</div>
      </div>
      <div class="v-wiki-npcs-grid">
        ${npcs.map(npc => {
          const linkedQuests = npcCatalogue.getQuestsForNpc(npc.id);
          const p = npc.personality || { diligence: 75, sociability: 60, curiosity: 60, courage: 70, chronotype: 'balanced' };
          const chain = npc.chainId ? TASK_CHAINS[npc.chainId] : null;
          const loved = (npc.lovedGifts || []).map(gid => GIFT_CATALOG[gid]?.label || gid);
          const ties = Array.isArray(npc.ties) ? npc.ties : [];
          return `
            <article class="v-wiki-npc-card" data-npc-id="${this._escapeHtml(npc.id)}">
              <div class="v-wnc-header">
                <div class="v-wnc-avatar">${npc.gender === 'female' ? '🧝‍♀️' : '🧙‍♂️'}</div>
                <div class="v-wnc-identity">
                  <div class="v-wnc-badges">
                    <span class="v-wnc-job-badge">${this._escapeHtml(npc.jobTitle || npc.title || P('Bewohner', 'Resident'))}</span>
                    <span class="v-wnc-chrono-badge">${this._escapeHtml(chronoLabel[p.chronotype] || chronoLabel.balanced)}</span>
                  </div>
                  <h3>${this._escapeHtml(npc.name)}</h3>
                  <span class="v-wnc-subtitle">${this._escapeHtml(npc.title || '')} · ${npc.age || 35} ${P('Jahre', 'yrs')}</span>
                </div>
              </div>

              <p class="v-wnc-lore">${this._escapeHtml(npc.lore || '')}</p>

              <div class="v-wnc-traits">
                ${[
                  [P('Fleiß', 'Diligence'), p.diligence],
                  [P('Geselligkeit', 'Sociability'), p.sociability],
                  [P('Neugier', 'Curiosity'), p.curiosity],
                  [P('Mut', 'Courage'), p.courage],
                ].map(([lbl, val]) => `
                  <div class="v-wnc-trait">
                    <div class="v-wnc-trait-head"><span>${lbl}</span><b>${val ?? 60}</b></div>
                    <div class="v-wnc-trait-track"><i style="width:${Math.max(0, Math.min(100, val ?? 60))}%"></i></div>
                  </div>
                `).join('')}
              </div>

              <div class="v-wnc-schedule-box">
                <div><strong>📍 ${P('Arbeitsplatz', 'Workplace')}:</strong> ${this._escapeHtml(npc.workSpot?.label || 'Hallstein')}${npc.socketId ? ` <span class="v-wnc-socket-tag">${this._escapeHtml(npc.socketId)}</span>` : ''}</div>
                ${npc.habit ? `<div><strong>✨ ${P('Angewohnheit', 'Habit')}:</strong> ${this._escapeHtml(npc.habit)}</div>` : ''}
                ${chain ? `
                  <div class="v-wnc-chain">
                    <strong>⚒️ ${P('Tagesablauf', 'Routine')} (${this._escapeHtml(chain.name)}):</strong>
                    <span>${chain.steps.map(s => this._escapeHtml(s.label)).join(' → ')}</span>
                  </div>
                ` : ''}
                ${loved.length > 0 ? `<div><strong>🎁 ${P('Geschätzte Gaben', 'Favored Gifts')}:</strong> ${loved.map(l => this._escapeHtml(l)).join(', ')}</div>` : ''}
              </div>

              ${ties.length > 0 ? `
                <div class="v-wnc-ties">
                  <strong>🤝 ${P('Dorf-Bindungen', 'Social Ties')}:</strong>
                  <div class="v-wnc-tie-list">
                    ${ties.map(t => {
                      const other = npcCatalogue.get(t.npcId);
                      const isNeg = (t.affinity ?? 0) < 0;
                      return `<span class="v-wnc-tie-pill ${isNeg ? 'neg' : 'pos'}">${this._escapeHtml(other?.name || t.npcId)} <em>(${t.affinity >= 0 ? '+' : ''}${t.affinity} · ${this._escapeHtml(t.label || '')})</em></span>`;
                    }).join('')}
                  </div>
                </div>
              ` : ''}

              ${Array.isArray(npc.barks) && npc.barks.length > 0 ? `
                <blockquote class="v-wnc-bark">„${this._escapeHtml(npc.barks[0])}“</blockquote>
              ` : ''}

              ${linkedQuests.length > 0 ? `
                <div class="v-wnc-quests">
                  <strong>📜 ${P('Verknüpfte Quests', 'Linked Quests')} (${linkedQuests.length}):</strong>
                  <div class="v-wnc-quest-tags">
                    ${linkedQuests.slice(0, 4).map(lq => `
                      <button class="v-wnc-quest-pill" data-open-quest="${this._escapeHtml(lq.quest.id)}">
                        ${this._escapeHtml(qLoc(lq.quest, 'title'))}
                      </button>
                    `).join('')}
                    ${linkedQuests.length > 4 ? `<span class="v-wnc-more">+${linkedQuests.length - 4} ${P('weitere', 'more')}</span>` : ''}
                  </div>
                </div>
              ` : ''}
            </article>
          `;
        }).join('')}
      </div>
    `;
  }

  renderQuestsCatalog() {
    const quests = this.getFilteredQuests();
    return `
      <div class="v-wiki-results-bar">
        <div><strong>${quests.length}</strong> ${P('Quests & Handlungsstränge gefunden', 'quests & storylines found')}</div>
      </div>
      <div class="v-wiki-quests-grid">
        ${quests.map(q => {
          const giverNpc = npcCatalogue.get(q.giver);
          const objectives = Array.isArray(q.objectives) ? q.objectives : [];
          const followUps = questCatalogue.getFollowUpQuests ? questCatalogue.getFollowUpQuests(q.id) : [];

          return `
            <article class="v-wiki-quest-card" data-quest-id="${this._escapeHtml(q.id)}">
              <div class="v-wqc-top">
                <span class="v-wqc-act-badge">${P('Akt', 'Act')} ${q.act || 1} · ${q.kind === 'main' ? P('Hauptquest', 'Main Quest') : P('Nebenquest', 'Side Quest')}</span>
                <span class="v-wqc-area-badge">📍 ${this._escapeHtml(vaelithI18n.gameLocale().areas?.[q.area] || q.area || P('Oberwelt', 'Overworld'))}</span>
              </div>
              <h3 class="v-wqc-title">${this._escapeHtml(qLoc(q, 'title'))}</h3>
              <p class="v-wqc-summary">${this._escapeHtml(qLoc(q, 'summary') || qLoc(q, 'description'))}</p>

              <div class="v-wqc-details">
                <div><strong>👤 ${P('Questgeber', 'Quest Giver')}:</strong> ${this._escapeHtml(giverNpc ? giverNpc.name : (q.giver || P('Unbekannt', 'Unknown')))}</div>
                <div><strong>🎯 ${P('Aufgaben', 'Objectives')} (${objectives.length}):</strong> ${objectives.slice(0, 2).map(o => this._escapeHtml(o.text || o.id)).join(' · ')}</div>
              </div>

              <div class="v-wqc-rewards">
                ${q.rewards?.xp ? `<span class="v-wqc-rew">✨ ${q.rewards.xp} XP</span>` : ''}
                ${q.rewards?.gold ? `<span class="v-wqc-rew">🪙 ${q.rewards.gold} Gold</span>` : ''}
                ${q.rewards?.vaelithResonance ? `<span class="v-wqc-rew v-rew-vaelith">⚡ +${q.rewards.vaelithResonance} ${P('Vaelith-Resonanz', 'Vaelith Resonance')}</span>` : ''}
                ${followUps.length > 0 ? `<span class="v-wqc-rew">🔗 ${followUps.length} ${P('Folgequest(s)', 'Follow-up(s)')}</span>` : ''}
              </div>

              <div class="v-wic-footer">
                <span class="v-wic-civ">ID: ${this._escapeHtml(q.id)}</span>
                <span class="v-wic-inspect-link">${P('Vollständiger Quest-Eintrag →', 'Full Quest Dossier →')}</span>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;
  }

  renderLoreCatalog() {
    const showActs = this.loreCategory === 'all' || this.loreCategory === 'acts';
    const chapters = this.loreCategory === 'all'
      ? LORE_COMPENDIUM_CHAPTERS
      : LORE_COMPENDIUM_CHAPTERS.filter(c => c.category === this.loreCategory);

    return `
      <div class="v-wiki-lore-Wrap">
        ${showActs ? `
          <div class="v-wiki-lore-acts-section">
            <h2 class="v-wla-heading">📖 ${P('Die Sechs Akte von Vaelith – The Fractured Veil', 'The Six Acts of Vaelith – The Fractured Veil')}</h2>
            <p class="v-wla-lead">${P('Die dramatische Struktur der Hauptkampagne vom ersten Hinweis im Haus der Mutter bis zur Wiedervereinigung von Ober- und Unterwelt.', 'The narrative arc of the main campaign from your mother’s final word to the reunion of Overworld and Underworld.')}</p>
            <div class="v-wiki-acts-timeline">
              ${STORY_ACTS.map(act => {
                const actQuests = questCatalogue.getByAct(act.id);
                return `
                  <div class="v-wiki-act-card">
                    <div class="v-wac-num">${P('AKT', 'ACT')} 0${act.id}</div>
                    <div class="v-wac-body">
                      <h3>${this._escapeHtml(act.title)}</h3>
                      <p>${this._escapeHtml(act.summary)}</p>
                      <div class="v-wac-quest-links">
                        <span>${P('Verknüpfte Story-Quests', 'Linked Story Quests')} (${actQuests.length}):</span>
                        ${actQuests.map(aq => `
                          <button class="v-wnc-quest-pill" data-open-quest="${this._escapeHtml(aq.id)}">${this._escapeHtml(qLoc(aq, 'title'))}</button>
                        `).join('')}
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        <div class="v-wiki-lore-articles">
          ${chapters.map(ch => `
            <article class="v-wiki-lore-article">
              <div class="v-wla-badge">${this._escapeHtml(L(ch.badge))}</div>
              <h2>${this._escapeHtml(L(ch.title))}</h2>
              <div class="v-wla-subtitle">${this._escapeHtml(L(ch.subtitle))}</div>
              <p class="v-wla-summary">${this._escapeHtml(L(ch.summary))}</p>
              <div class="v-wla-rich-body">${L(ch.content)}</div>
            </article>
          `).join('')}
        </div>
      </div>
    `;
  }

  // ---------------------------------------------------------------------------
  // IN-GAME STYLE TOOLTIP & DETAIL INSPECTOR MODAL
  // ---------------------------------------------------------------------------

  showItemTooltip(itemId, clientX, clientY) {
    this.initTooltipContainer();
    const item = itemCatalogue.get(itemId);
    if (!item || !this.tooltipEl) return;

    const r = this.getRarityInfo(item);
    const catLabel = itemCatalogue.getCategoryName(item.category);
    const civLabel = itemCatalogue.getCivilizationName(item.civilization);
    const cv = item.combatValues;
    const dv = item.defenseValues;
    const hv = item.handlingValues;

    this.tooltipEl.innerHTML = `
      <div class="v-igt-frame" style="--r-color: ${r.color}; --r-border: ${r.border};">
        <div class="v-igt-header">
          <span class="v-igt-icon">${item.icon || '📦'}</span>
          <div class="v-igt-title-col">
            <div class="v-igt-name" style="color:${r.color}">${this._escapeHtml(item.name)}</div>
            <div class="v-igt-sub">${this._escapeHtml(rarityLabel(r))} · ${this._escapeHtml(catLabel)}</div>
          </div>
        </div>

        <div class="v-igt-divider"></div>

        <div class="v-igt-stats">
          ${item.slot ? `<div class="v-igt-row"><span>${P('Ausrüstungsplatz', 'Equipment Slot')}:</span><strong>${this._escapeHtml(item.slot.toUpperCase())}</strong></div>` : ''}
          ${item.subcategory ? `<div class="v-igt-row"><span>${P('Archetyp / Familie', 'Archetype / Family')}:</span><strong>${this._escapeHtml(item.subcategory)}</strong></div>` : ''}
          ${cv ? `
            <div class="v-igt-row v-igt-highlight"><span>⚔️ ${P('Grundschaden', 'Base Damage')}:</span><strong>${cv.base_damage} (${item.dmg ? `${item.dmg[0]}–${item.dmg[1]}` : cv.base_damage})</strong></div>
            <div class="v-igt-row"><span>⚡ ${P('Angriffsgeschwindigkeit', 'Attack Speed')}:</span><strong>${cv.attack_speed}/s</strong></div>
            <div class="v-igt-row"><span>🎯 ${P('Kritische Trefferchance', 'Crit Chance')}:</span><strong>${Math.round((cv.crit_chance || 0) * 100)}%</strong></div>
            <div class="v-igt-row"><span>💥 ${P('Durchschlag / Stagger', 'Armor Pen / Stagger')}:</span><strong>${cv.armor_penetration || 0} / ${cv.stagger_power || 0}</strong></div>
          ` : ''}
          ${dv ? `
            <div class="v-igt-row v-igt-highlight"><span>🛡️ ${P('Physischer Schutz', 'Physical Armor')}:</span><strong>${dv.physical_protection}</strong></div>
            <div class="v-igt-row"><span>🗡️ ${P('Schnitt / Stich / Wucht', 'Slash / Pierce / Blunt')}:</span><strong>${dv.slash_resistance} / ${dv.pierce_resistance} / ${dv.blunt_resistance}</strong></div>
            <div class="v-igt-row"><span>✨ ${P('Vaelith- & Elementar-Schutz', 'Vaelith & Elemental Ward')}:</span><strong>${dv.elemental_protection}</strong></div>
            <div class="v-igt-row"><span>⚖️ ${P('Stabilität (Poise)', 'Poise')}:</span><strong>${dv.poise || 0}</strong></div>
          ` : ''}
          ${hv ? `
            <div class="v-igt-row"><span>🪶 ${P('Gewicht & Ausdauer-Kosten', 'Weight & Stamina Cost')}:</span><strong>${hv.weight} kg · ${hv.stamina_cost} ${P('Ausdauer', 'Stamina')}</strong></div>
          ` : ''}
          ${item.durability ? `<div class="v-igt-row"><span>🔧 ${P('Haltbarkeit', 'Durability')}:</span><strong>${item.durability} / ${item.durability}</strong></div>` : ''}
          <div class="v-igt-row"><span>🏛️ ${P('Herkunft', 'Origin')}:</span><strong>${this._escapeHtml(civLabel)}</strong></div>
          <div class="v-igt-row"><span>🪙 ${P('Handelswert', 'Trade Value')}:</span><strong>${item.baseValue || 10} Gold (${P('Max. Stapel', 'Max Stack')}: ${item.stackLimit || 1})</strong></div>
        </div>

        ${item.lore ? `
          <div class="v-igt-divider"></div>
          <div class="v-igt-lore">„${this._escapeHtml(item.lore)}“</div>
        ` : ''}

        <div class="v-igt-hint">${P('Klicken für vollständiges Datenblatt & Handwerksrezepte', 'Click for full datasheet & crafting recipes')}</div>
      </div>
    `;

    this.tooltipEl.style.display = 'block';
    this.positionTooltip(clientX, clientY);
  }

  positionTooltip(clientX, clientY) {
    if (!this.tooltipEl || this.tooltipEl.style.display === 'none') return;
    const pad = 18;
    const rect = this.tooltipEl.getBoundingClientRect();
    let left = clientX + pad;
    let top = clientY + pad;

    if (left + rect.width > window.innerWidth - 16) {
      left = Math.max(16, clientX - rect.width - pad);
    }
    if (top + rect.height > window.innerHeight - 16) {
      top = Math.max(16, window.innerHeight - rect.height - 16);
    }
    this.tooltipEl.style.left = `${left}px`;
    this.tooltipEl.style.top = `${top}px`;
  }

  hideTooltip() {
    if (this.tooltipEl) {
      this.tooltipEl.style.display = 'none';
    }
  }

  openItemDetailModal(itemId) {
    this.hideTooltip();
    const item = itemCatalogue.get(itemId);
    if (!item) return;

    const r = this.getRarityInfo(item);
    const recipes = itemCatalogue.getRecipesForItem(item.id);
    const cv = item.combatValues;
    const dv = item.defenseValues;
    const hv = item.handlingValues;

    this._openModal(`
      <div class="v-wiki-detail-modal" style="--r-color: ${r.color}; --r-border: ${r.border};">
        <div class="v-wdm-header">
          <div class="v-wdm-icon">${item.icon || '📦'}</div>
          <div class="v-wdm-title-wrap">
            <span class="v-wdm-rarity" style="color:${r.color}">${this._escapeHtml(rarityLabel(r))} · ${P('Qualitätsstufe', 'Quality')}: ${this._escapeHtml(item.quality || 'Normal')}</span>
            <h2>${this._escapeHtml(item.name)}</h2>
            <span class="v-wdm-id">${P('Katalog-ID', 'Catalog ID')}: <code>${this._escapeHtml(item.id)}</code> · ${P('Kategorie', 'Category')}: ${this._escapeHtml(itemCatalogue.getCategoryName(item.category))}</span>
          </div>
        </div>

        <p class="v-wdm-lore">${this._escapeHtml(item.lore || P('Keine zusätzliche Überlieferung vorhanden.', 'No additional lore recorded.'))}</p>

        <div class="v-wdm-grid">
          <div class="v-wdm-panel">
            <h4>📊 ${P('Grunddaten & Ökonomie', 'Core Data & Economy')}</h4>
            <div class="v-wdm-kv"><span>${P('Zivilisation / Welt', 'Civilization / Realm')}:</span><strong>${this._escapeHtml(itemCatalogue.getCivilizationName(item.civilization))}</strong></div>
            <div class="v-wdm-kv"><span>${P('Unterkategorie', 'Subcategory')}:</span><strong>${this._escapeHtml(item.subcategory || item.type || P('Allgemein', 'General'))}</strong></div>
            <div class="v-wdm-kv"><span>${P('Gegenstandsstufe (iLvl)', 'Item Level (iLvl)')}:</span><strong>${P('Stufe', 'Level')} ${item.ilvl || 10} (Tier ${item.tier || 1})</strong></div>
            <div class="v-wdm-kv"><span>${P('Basis-Handelswert', 'Base Trade Value')}:</span><strong>🪙 ${item.baseValue || 10} Gold</strong></div>
            <div class="v-wdm-kv"><span>${P('Stapelgröße', 'Stack Size')}:</span><strong>${item.stackLimit || 1}</strong></div>
            ${item.durability ? `<div class="v-wdm-kv"><span>${P('Haltbarkeit', 'Durability')}:</span><strong>🔧 ${item.durability}</strong></div>` : ''}
          </div>

          ${cv ? `
            <div class="v-wdm-panel">
              <h4>⚔️ ${P('Kampf- & Waffenparameter', 'Combat & Weapon Stats')}</h4>
              <div class="v-wdm-kv"><span>${P('Grundschaden', 'Base Damage')}:</span><strong>${cv.base_damage}</strong></div>
              <div class="v-wdm-kv"><span>${P('Angriffsgeschwindigkeit', 'Attack Speed')}:</span><strong>${cv.attack_speed} /s</strong></div>
              <div class="v-wdm-kv"><span>${P('Kritische Chance / Multiplikator', 'Crit Chance / Multiplier')}:</span><strong>${Math.round((cv.crit_chance || 0) * 100)}% / ×${cv.crit_multiplier || 1.5}</strong></div>
              <div class="v-wdm-kv"><span>${P('Rüstungsdurchschlag', 'Armor Penetration')}:</span><strong>${cv.armor_penetration || 0}</strong></div>
              <div class="v-wdm-kv"><span>${P('Wucht / Taumel-Kraft', 'Stagger Power')}:</span><strong>${cv.stagger_power || 0}</strong></div>
              ${hv ? `<div class="v-wdm-kv"><span>${P('Gewicht / Reichweite', 'Weight / Reach')}:</span><strong>${hv.weight} kg · ${hv.reach}m</strong></div>` : ''}
            </div>
          ` : ''}

          ${dv ? `
            <div class="v-wdm-panel">
              <h4>🛡️ ${P('Verteidigungs- & Rüstungswerte', 'Defense & Armor Stats')}</h4>
              <div class="v-wdm-kv"><span>${P('Physischer Gesamtschutz', 'Physical Protection')}:</span><strong>${dv.physical_protection}</strong></div>
              <div class="v-wdm-kv"><span>${P('Schnitt- / Stich- / Wucht-Resistenz', 'Slash / Pierce / Blunt Resist')}:</span><strong>${dv.slash_resistance} / ${dv.pierce_resistance} / ${dv.blunt_resistance}</strong></div>
              <div class="v-wdm-kv"><span>${P('Elementar- & Vaelith-Schutz', 'Elemental & Vaelith Ward')}:</span><strong>${dv.elemental_protection}</strong></div>
              <div class="v-wdm-kv"><span>${P('Stabilität (Poise)', 'Poise')}:</span><strong>${dv.poise || 0}</strong></div>
              ${hv ? `<div class="v-wdm-kv"><span>${P('Gewicht / Beweglichkeits-Abzug', 'Weight / Mobility Penalty')}:</span><strong>${hv.weight} kg · ${hv.mobility_penalty}</strong></div>` : ''}
            </div>
          ` : ''}

          <div class="v-wdm-panel">
            <h4>🧭 ${P('Herkunft (Sources) & Verwendung (Uses)', 'Sources & Uses')}</h4>
            <div class="v-wdm-kv">
              <span>${P('Fundorte / Gewinnung', 'Sources / Acquisition')}:</span>
              <strong>${Array.isArray(item.sources) && item.sources.length ? item.sources.join(', ') : P('Weltfunde, Händler & Handwerk', 'World Drops, Merchants & Crafting')}</strong>
            </div>
            <div class="v-wdm-kv">
              <span>${P('Verwendungszwecke', 'Uses')}:</span>
              <strong>${Array.isArray(item.uses) && item.uses.length ? item.uses.join(', ') : P('Ausrüstung, Handel & Resonanz', 'Equipment, Trade & Resonance')}</strong>
            </div>
          </div>
        </div>

        ${recipes.length > 0 ? `
          <div class="v-wdm-recipes-section">
            <h4>📜 ${P('Verknüpfte Handwerksrezepte', 'Linked Crafting Recipes')} (${recipes.length})</h4>
            <div class="v-wdm-recipes-list">
              ${recipes.map(rc => {
                const outId = rc.output?.item_id || rc.output?.id;
                const outIt = itemCatalogue.get(outId);
                return `
                  <div class="v-wdm-recipe-item">
                    <div>
                      <strong>${this._escapeHtml(outIt ? outIt.name : rc.recipe_id)}</strong>
                      <span>(${P('Station', 'Station')}: ${this._escapeHtml(rc.station || P('Werkbank', 'Workbench'))})</span>
                    </div>
                    <div class="v-wdm-recipe-mats">
                      ${(rc.inputs || []).map(inp => {
                        const mIt = itemCatalogue.get(inp.item_id || inp.id);
                        return `<span class="v-wdm-mat-chip">${inp.amount || 1}× ${this._escapeHtml(mIt ? mIt.name : inp.item_id)}</span>`;
                      }).join(' + ')}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `);
  }

  openQuestDetailModal(questId) {
    const q = questCatalogue.get(questId);
    if (!q) return;
    const giverNpc = npcCatalogue.get(q.giver);
    const followUps = questCatalogue.getFollowUpQuests ? questCatalogue.getFollowUpQuests(q.id) : [];

    this._openModal(`
      <div class="v-wiki-detail-modal">
        <div class="v-wdm-header">
          <div class="v-wdm-icon">📜</div>
          <div class="v-wdm-title-wrap">
            <span class="v-wdm-rarity">${P('Akt', 'Act')} ${q.act || 1} · ${q.kind === 'main' ? P('Hauptkampagne', 'Main Campaign') : P('Nebenquest', 'Side Quest')} · ${P('Region', 'Region')}: ${this._escapeHtml(vaelithI18n.gameLocale().areas?.[q.area] || q.area || P('Oberwelt', 'Overworld'))}</span>
            <h2>${this._escapeHtml(qLoc(q, 'title'))}</h2>
            <span class="v-wdm-id">${P('Quest-ID', 'Quest ID')}: <code>${this._escapeHtml(q.id)}</code> · ${P('Questgeber', 'Quest Giver')}: <strong>${this._escapeHtml(giverNpc ? giverNpc.name : (q.giver || P('Unbekannt', 'Unknown')))}</strong></span>
          </div>
        </div>

        <p class="v-wdm-lore">${this._escapeHtml(qLoc(q, 'description') || qLoc(q, 'summary'))}</p>

        <div class="v-wdm-grid">
          <div class="v-wdm-panel">
            <h4>🎯 ${P('Quest-Ziele & Aufgaben', 'Quest Objectives')}</h4>
            <ul class="v-wdm-list">
              ${(q.objectives || []).map(o => `
                <li><strong>${this._escapeHtml(o.text || o.id)}</strong> <span>(${o.type || P('Ziel', 'Goal')} · ${P('Anzahl', 'Count')}: ${o.count || 1})</span></li>
              `).join('')}
            </ul>
          </div>

          <div class="v-wdm-panel">
            <h4>🏆 ${P('Belohnungen & Weltveränderungen', 'Rewards & World Impact')}</h4>
            <div class="v-wdm-kv"><span>${P('Erfahrung (XP)', 'Experience (XP)')}:</span><strong>✨ ${q.rewards?.xp || 0} XP</strong></div>
            <div class="v-wdm-kv"><span>${P('Goldmünzen', 'Gold Coins')}:</span><strong>🪙 ${q.rewards?.gold || 0} Gold</strong></div>
            ${q.rewards?.vaelithResonance ? `<div class="v-wdm-kv"><span>${P('Vaelith-Resonanz', 'Vaelith Resonance')}:</span><strong>⚡ +${q.rewards.vaelithResonance}</strong></div>` : ''}
            ${Array.isArray(q.worldChanges) && q.worldChanges.length > 0 ? `
              <div class="v-wdm-kv"><span>${P('Dauerhafte Weltfolgen', 'World Changes')}:</span><strong>${q.worldChanges.join(', ')}</strong></div>
            ` : ''}
            ${followUps.length > 0 ? `
              <div class="v-wdm-kv"><span>${P('Folge-Quests', 'Follow-up Quests')}:</span><strong>${followUps.map(f => qLoc(f, 'title')).join(', ')}</strong></div>
            ` : ''}
          </div>
        </div>
      </div>
    `);
  }

  _openModal(innerHtml) {
    let modal = document.getElementById('v-wiki-inspector-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'v-wiki-inspector-modal';
      modal.className = 'v-modal-backdrop active';
      document.body.appendChild(modal);
    } else {
      modal.classList.add('active');
    }

    modal.innerHTML = `
      <div class="v-wiki-modal-dialog">
        <button class="v-wiki-modal-close" id="v-wiki-modal-close-btn">✕ ${P('Schließen', 'Close')}</button>
        ${innerHtml}
      </div>
    `;

    modal.onclick = (e) => {
      if (e.target === modal || e.target.closest('#v-wiki-modal-close-btn')) {
        modal.classList.remove('active');
      }
    };
  }

  bindEvents(container) {
    // Search input
    const searchInput = container.querySelector('#v-wiki-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value;
        this.itemPage = 1;
        this.refreshView();
        const newInput = document.getElementById('v-wiki-search-input');
        if (newInput) {
          newInput.focus();
          newInput.setSelectionRange(newInput.value.length, newInput.value.length);
        }
      });
    }

    const clearBtn = container.querySelector('#v-wiki-search-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        this.searchQuery = '';
        this.itemPage = 1;
        this.refreshView();
      });
    }

    // Major Area Tabs
    container.querySelectorAll('.v-wiki-major-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        this.setSection(btn.getAttribute('data-sec'));
      });
    });

    // Reset Filters
    const resetBtn = container.querySelector('#v-wiki-reset-filters');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        this.searchQuery = '';
        this.itemCategory = 'all';
        this.itemSubcategory = 'all';
        this.itemRarity = 'all';
        this.itemCivilization = 'all';
        this.itemQuality = 'all';
        this.showRecipesOnly = false;
        this.npcCivilization = 'all';
        this.npcRoleFilter = 'all';
        this.questAct = 'all';
        this.questKind = 'all';
        this.questArea = 'all';
        this.itemPage = 1;
        this.refreshView();
      });
    }

    // Item vs Recipe mode
    container.querySelectorAll('[data-recipe-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.showRecipesOnly = btn.getAttribute('data-recipe-mode') === 'recipes';
        this.refreshView();
      });
    });

    // Rarity pills
    container.querySelectorAll('[data-rarity]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.itemRarity = btn.getAttribute('data-rarity');
        this.itemPage = 1;
        this.refreshView();
      });
    });

    // Select dropdowns
    const bindSelect = (selId, prop) => {
      const el = container.querySelector(selId);
      if (el) {
        el.addEventListener('change', (e) => {
          this[prop] = e.target.value;
          if (prop === 'itemCategory') this.itemSubcategory = 'all';
          this.itemPage = 1;
          this.refreshView();
        });
      }
    };
    bindSelect('#v-wiki-item-cat', 'itemCategory');
    bindSelect('#v-wiki-item-subcat', 'itemSubcategory');
    bindSelect('#v-wiki-item-civ', 'itemCivilization');
    bindSelect('#v-wiki-item-sort', 'itemSort');
    bindSelect('#v-wiki-npc-civ', 'npcCivilization');
    bindSelect('#v-wiki-npc-role', 'npcRoleFilter');
    bindSelect('#v-wiki-quest-kind', 'questKind');
    bindSelect('#v-wiki-quest-area', 'questArea');

    // Quest Act buttons
    container.querySelectorAll('[data-qact]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.questAct = btn.getAttribute('data-qact');
        this.refreshView();
      });
    });

    // Lore Category buttons
    container.querySelectorAll('[data-lorecat]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.loreCategory = btn.getAttribute('data-lorecat');
        this.refreshView();
      });
    });

    // Pagination buttons
    container.querySelectorAll('.v-page-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetPage = parseInt(btn.getAttribute('data-page'), 10);
        if (!isNaN(targetPage) && targetPage >= 1) {
          this.itemPage = targetPage;
          this.refreshView();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    });

    // Item Cards: In-Game Hover Tooltip + Detail Modal on click
    container.querySelectorAll('[data-item-id]').forEach(card => {
      const itemId = card.getAttribute('data-item-id');
      card.addEventListener('mouseenter', (e) => {
        this.showItemTooltip(itemId, e.clientX, e.clientY);
      });
      card.addEventListener('mousemove', (e) => {
        this.positionTooltip(e.clientX, e.clientY);
      });
      card.addEventListener('mouseleave', () => {
        this.hideTooltip();
      });
      card.addEventListener('click', () => {
        this.openItemDetailModal(itemId);
      });
    });

    // Quest Cards & Quest Jump Pills
    container.querySelectorAll('[data-quest-id]').forEach(card => {
      card.addEventListener('click', () => {
        this.openQuestDetailModal(card.getAttribute('data-quest-id'));
      });
    });
    container.querySelectorAll('[data-open-quest]').forEach(pill => {
      pill.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openQuestDetailModal(pill.getAttribute('data-open-quest'));
      });
    });
  }

  _escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

