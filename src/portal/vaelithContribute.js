/**
 * VAELITH – THE FRACTURED VEIL
 * Community & Mithelfen-Bereich (#/contribute)
 *
 * Präsentiert alle Bereiche, in denen Mitwirkende gesucht werden, und bietet
 * sowohl Direkt-Einstiege in die Demo-Werkzeuge als auch eine interaktive
 * Content-Entwurf-Werkbank zum sofortigen Loslegen.
 */

import { vaelithI18n } from './vaelithI18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const P = (de, en) => vaelithI18n.pick(de, en);
const L = (v) => vaelithI18n.loc(v);

const GITHUB_REPO = 'https://github.com/AmFearLiath/Emberwild';

export const CONTRIBUTE_AREAS = [
  {
    id: 'quests',
    icon: '📜',
    title: { de: 'Quests & Dialoge', en: 'Quests & Dialogue' },
    need: { de: 'Dringend gesucht', en: 'High Priority' },
    hot: true,
    desc: {
      de: 'Schreibe Haupt- und Nebenquests, unerwartete Wegesfunde, Dorfgespräche, moralische Entscheidungen und geheime Entdeckungen für Hallstein, die Wendelauen und Uldrun.',
      en: 'Write main and side quests, roadside discoveries, village banter, moral choices, and hidden encounters across Hallstein, the Wendelauen, and Uldrun.',
    },
    tags: {
      de: ['Hauptgeschichte', 'Nebenquests', 'NPC-Dialoge', 'Auslöser & Funde'],
      en: ['Main Story', 'Side Quests', 'NPC Dialogue', 'Triggers & Finds'],
    },
    toolHref: '#/archives/quests',
    toolLabel: { de: '📖 Bestehende Quests ansehen', en: '📖 Browse Existing Quests' },
    fields: [
      { id: 'region', label: { de: 'Gebiet / Dorf / Provinz', en: 'Region / Village / Province' }, placeholder: { de: 'z. B. Hallstein, Lindenwend, Uldrun-Stille Station', en: 'e.g. Hallstein, Lindenwend, Uldrun Quiet Station' } },
      { id: 'trigger', label: { de: 'Auslöser (NPC, Fund, Gegner, Errungenschaft)', en: 'Trigger (NPC, Discovery, Enemy, Achievement)' }, placeholder: { de: 'z. B. Brief an einer verlassenen Feuerstelle', en: 'e.g. Letter found at an abandoned campfire' } },
      { id: 'summary', label: { de: 'Ablauf & Zielschritte', en: 'Flow & Objectives' }, type: 'textarea', placeholder: { de: '1. Fund untersuchen\n2. Mit Dorfbewohner sprechen\n3. Spur in den Wendelauen folgen …', en: '1. Inspect the discovery\n2. Speak with a villager\n3. Follow the trail through the Wendelauen…' } },
      { id: 'reward', label: { de: 'Belohnung / Freischaltung', en: 'Reward / Unlock' }, placeholder: { de: 'z. B. Neues Gebäude, Rezept, 250 Gold, Lore-Eintrag', en: 'e.g. New building, recipe, 250 Gold, lore entry' } },
    ],
  },
  {
    id: 'dungeons',
    icon: '🕯️',
    title: { de: 'Dungeons & Begegnungen', en: 'Dungeons & Encounters' },
    need: { de: 'Offen', en: 'Open' },
    hot: true,
    desc: {
      de: 'Entwirf atmosphärische Katakomben, Rätselkammern, Fallen-Korridore, Wellen-Begegnungen und Boss-Arenen — direkt testbar im Browser-Dungeon-Editor.',
      en: 'Design atmospheric catacombs, puzzle chambers, trap corridors, wave encounters, and boss arenas — directly testable in the browser Dungeon Editor.',
    },
    tags: {
      de: ['Grundrisse', 'Boss-Mechaniken', 'Fallen & Rätsel', '10 Themen'],
      en: ['Floorplans', 'Boss Mechanics', 'Traps & Puzzles', '10 Themes'],
    },
    toolHref: '#/architect/dungeons',
    toolLabel: { de: '🕯️ Dungeon-Editor Demo öffnen', en: '🕯️ Open Dungeon Editor Demo' },
    fields: [
      { id: 'theme', label: { de: 'Dungeon-Thema', en: 'Dungeon Theme' }, placeholder: { de: 'z. B. Vergessene Gruft, Glutschächte, Versunkenes Archiv', en: 'e.g. Forgotten Crypt, Ember Shafts, Sunken Archive' } },
      { id: 'level', label: { de: 'Empfohlene Stufe & Größe', en: 'Recommended Level & Size' }, placeholder: { de: 'z. B. Stufe 12–16 · 5 Kammern + Bossraum', en: 'e.g. Level 12–16 · 5 chambers + boss arena' } },
      { id: 'summary', label: { de: 'Raumabfolge, Gegner & Boss-Idee', en: 'Room Sequence, Enemies & Boss Concept' }, type: 'textarea', placeholder: { de: 'Beschreibe Kammern, besondere Mechaniken, Geheimräume und den Bosskampf …', en: 'Describe chambers, special mechanics, secret rooms, and the boss encounter…' } },
      { id: 'reward', label: { de: 'Boss-Beute & Besonderheit', en: 'Boss Loot & Special Feature' }, placeholder: { de: 'z. B. Einzigartiges Artefakt, Resonanzstein, Bauplan', en: 'e.g. Unique artifact, resonance stone, blueprint' } },
    ],
  },
  {
    id: 'buildings',
    icon: '🏗️',
    title: { de: 'Gebäude & 3D-Architektur', en: 'Buildings & 3D Architecture' },
    need: { de: 'Offen', en: 'Open' },
    hot: false,
    desc: {
      de: 'Konstruiere Wohnhäuser, Handwerkshöfe, Wachtürme, Markthallen, Brücken und Monumente für Hallstein und die Provinzen mit unserem modularen 3D-Studio.',
      en: 'Construct dwellings, workshops, watchtowers, market halls, bridges, and monuments for Hallstein and the provinces using our modular 3D Studio.',
    },
    tags: {
      de: ['3D-Baupläne', 'EWB1-Code', 'Dorf- & Provinzstile', 'Arbeitsplätze'],
      en: ['3D Blueprints', 'EWB1 Code', 'Village & Province Styles', 'Workstations'],
    },
    toolHref: '#/architect/buildings',
    toolLabel: { de: '🏗️ 3D-Gebäudeeditor öffnen', en: '🏗️ Open 3D Building Editor' },
    fields: [
      { id: 'category', label: { de: 'Gebäude-Kategorie', en: 'Building Category' }, placeholder: { de: 'z. B. Handwerk, Wohnen, Verteidigung, Natur, Monument', en: 'e.g. Crafting, Housing, Defense, Nature, Monument' } },
      { id: 'code', label: { de: 'EWB1-Bauplan-Code (optional aus dem 3D-Studio)', en: 'EWB1 Blueprint Code (optional from 3D Studio)' }, placeholder: { de: 'EWB1:… (oder leer lassen für reines Konzept)', en: 'EWB1:… (or leave blank for a pure concept)' } },
      { id: 'summary', label: { de: 'Funktion, Ausbaustufen & NPC-Arbeitsplätze', en: 'Function, Upgrade Tiers & NPC Workstations' }, type: 'textarea', placeholder: { de: 'Stufe 1: …\nStufe 2: …\nStufe 3: …', en: 'Tier 1: …\nTier 2: …\nTier 3: …' } },
      { id: 'reward', label: { de: 'Ressourcen-Ertrag / Helden-Bonus', en: 'Resource Yield / Hero Bonus' }, placeholder: { de: 'z. B. +12 Stein/Zyklus, +5% Rüstung', en: 'e.g. +12 Stone/cycle, +5% Armor' } },
    ],
  },
  {
    id: 'music',
    icon: '🎼',
    title: { de: 'Musik & Audio-Design', en: 'Music & Audio Design' },
    need: { de: 'Gesucht', en: 'Wanted' },
    hot: true,
    desc: {
      de: 'Komponiere Tag-/Nacht-Melodien, dynamische Kampf-Ebenen, Boss-Themen oder stimmungsvolle Umgebungsgeräusche für unser prozedurales Browser-Audio-Studio.',
      en: 'Compose day/night themes, adaptive combat layers, boss scores, or ambient soundscapes for our procedural browser Audio Studio.',
    },
    tags: {
      de: ['4 Kampf-Schichten', 'Dorf & Tiefen', 'Boss-Themen', 'Soundeffekte'],
      en: ['4 Combat Layers', 'Town & Depths', 'Boss Themes', 'Sound Effects'],
    },
    toolHref: '#/architect/audio',
    toolLabel: { de: '🎼 Audio-Studio Demo anhören', en: '🎼 Listen to Audio Studio Demo' },
    fields: [
      { id: 'place', label: { de: 'Einsatzort / Szene', en: 'Location / Scene' }, placeholder: { de: 'z. B. Uldrun Marktplatz (Nacht) oder Bosskampf Nereth', en: 'e.g. Uldrun Market Square (Night) or Boss Fight Nereth' } },
      { id: 'mood', label: { de: 'Stimmung, Tempo (BPM) & Instrumente', en: 'Mood, Tempo (BPM) & Instruments' }, placeholder: { de: 'z. B. Geheimnisvoll, 86 BPM, Harfe, tiefe Streicher, Glasglocken', en: 'e.g. Mysterious, 86 BPM, harp, low strings, glass chimes' } },
      { id: 'summary', label: { de: 'Aufbau der 4 Schichten (Ruhe → Höhepunkt)', en: '4-Layer Structure (Calm → Climax)' }, type: 'textarea', placeholder: { de: 'Stufe 0 (Ruhe): …\nStufe 1 (Spannung): …\nStufe 2 (Kampf): …\nStufe 3 (Höhepunkt): …', en: 'Level 0 (Calm): …\nLevel 1 (Tension): …\nLevel 2 (Combat): …\nLevel 3 (Climax): …' } },
      { id: 'reward', label: { de: 'Referenz / MIDI / Link (optional)', en: 'Reference / MIDI / Link (optional)' }, placeholder: { de: 'Optionaler Link zu Hörprobe oder Noten-Entwurf', en: 'Optional link to audio sample or score draft' } },
    ],
  },
  {
    id: 'story',
    icon: '📖',
    title: { de: 'Geschichte, Story & Welt-Lore', en: 'Story, Narrative & World Lore' },
    need: { de: 'Dringend gesucht', en: 'High Priority' },
    hot: true,
    desc: {
      de: 'Erweitere die Chronik zweier Welten: Tagebücher, Inschriften, Sagen der Dörfer, Geschichte von König Ulrek, dem Orden der Stille und den fünf Vaelith-Fäden.',
      en: 'Expand the chronicle of two worlds: journals, inscriptions, village legends, King Ulrek’s history, the Order of Silence, and the five Vaelith threads.',
    },
    tags: {
      de: ['Chronik', 'Tagebücher & Bücher', 'Fraktionen', 'Weltgeschichte'],
      en: ['Chronicle', 'Journals & Tomes', 'Factions', 'World History'],
    },
    toolHref: '#/archives/lore',
    toolLabel: { de: '📜 Lore-Archiv lesen', en: '📜 Read Lore Archive' },
    fields: [
      { id: 'thread', label: { de: 'Themenfaden / Epoche', en: 'Story Thread / Era' }, placeholder: { de: 'z. B. Der Große Bruch, Orden der Stille, Uldrun-Lieder', en: 'e.g. The Great Fracture, Order of Silence, Uldrun Songs' } },
      { id: 'format', label: { de: 'Format', en: 'Format' }, placeholder: { de: 'z. B. Buch-Fund, Inschrift, Dorf-Legende, Charakter-Biografie', en: 'e.g. Found book, inscription, village legend, character bio' } },
      { id: 'summary', label: { de: 'Text / Entwurf der Geschichte', en: 'Lore Text / Story Draft' }, type: 'textarea', placeholder: { de: 'Schreibe hier deinen Lore-Text, Dialogauszug oder deine Story-Idee …', en: 'Write your lore excerpt, dialogue snippet, or narrative concept here…' } },
      { id: 'reward', label: { de: 'Fundort im Spiel', en: 'In-Game Discovery Location' }, placeholder: { de: 'z. B. Keller unter der Kirche, Bibliothek in Hallstein', en: 'e.g. Cellar beneath the church, Library in Hallstein' } },
    ],
  },
  {
    id: 'items',
    icon: '⚔️',
    title: { de: 'Items, Ausrüstung & Ressourcen', en: 'Items, Equipment & Resources' },
    need: { de: 'Offen', en: 'Open' },
    hot: false,
    desc: {
      de: 'Erschaffe einzigartige Waffen, Rüstungssets, Artefakte, Rezepte, Tränke, Handwerksmaterialien und Reittier-Ausrüstung mit stimmigen Geschichten.',
      en: 'Create unique weapons, armor sets, artifacts, recipes, potions, crafting materials, and mount gear with evocative flavor.',
    },
    tags: {
      de: ['Waffen & Rüstungen', 'Set-Boni', 'Rezepte', 'Tier-Ausrüstung'],
      en: ['Weapons & Armor', 'Set Bonuses', 'Recipes', 'Beast Gear'],
    },
    toolHref: '#/archives/items',
    toolLabel: { de: '⚔️ Item-Katalog durchstöbern', en: '⚔️ Browse Item Catalog' },
    fields: [
      { id: 'slot', label: { de: 'Item-Typ & Rarität', en: 'Item Type & Rarity' }, placeholder: { de: 'z. B. Zweihandwaffe / Legendär · oder Rezept / Selten', en: 'e.g. Two-Handed Weapon / Legendary · or Recipe / Rare' } },
      { id: 'stats', label: { de: 'Werte & Spezialeffekt', en: 'Stats & Special Effect' }, placeholder: { de: 'z. B. +42 Schaden, +12% Feuerschaden, löst Glutwelle bei Krit aus', en: 'e.g. +42 Damage, +12% Fire Damage, triggers Ember Wave on crit' } },
      { id: 'summary', label: { de: 'Hintergrundgeschichte & Herkunft', en: 'Lore & Origin' }, type: 'textarea', placeholder: { de: 'Woher stammt der Gegenstand? Welcher Boss, welche Quest oder welches Rezept schaltet ihn frei?', en: 'Where does the item come from? Which boss, quest, or recipe unlocks it?' } },
      { id: 'reward', label: { de: 'Herstellungskosten / Droppool', en: 'Crafting Cost / Drop Source' }, placeholder: { de: 'z. B. 12 Eisen, 6 Essenz, Drop bei Solvar', en: 'e.g. 12 Iron, 6 Essence, drops from Solvar' } },
    ],
  },
  {
    id: 'economy',
    icon: '⚖️',
    title: { de: 'Wirtschaftsmanagement & Balance', en: 'Economy Management & Balance' },
    need: { de: 'Gesucht', en: 'Wanted' },
    hot: false,
    desc: {
      de: 'Hilf uns bei Produktionsketten, Siedlungsmoral, Handelsrouten zwischen Oberwelt und Uldrun, Arbeiter-Rängen, Forschungskosten und Endgame-Fortschritt.',
      en: 'Help refine production chains, settlement morale, surface-to-Uldrun trade routes, worker ranks, research costs, and endgame progression.',
    },
    tags: {
      de: ['Produktionsketten', 'Handel & Preise', 'Siedlungsmoral', 'Progression'],
      en: ['Production Chains', 'Trade & Prices', 'Settlement Morale', 'Progression'],
    },
    toolHref: '#/spiel/bauen',
    toolLabel: { de: '🏰 Siedlungssystem ansehen', en: '🏰 Explore Settlement System' },
    fields: [
      { id: 'system', label: { de: 'Betroffenes System', en: 'Affected System' }, placeholder: { de: 'z. B. Rohstoff-Zyklen, Handel, Forschungskosten, Garnison-Unterhalt', en: 'e.g. Resource cycles, trade, research costs, garrison upkeep' } },
      { id: 'problem', label: { de: 'Beobachtung / Ziel', en: 'Observation / Goal' }, placeholder: { de: 'z. B. Essenz im Mittelspiel zu knapp / Holz-Überschuss ab Stufe 15', en: 'e.g. Essence too scarce mid-game / excess Wood past level 15' } },
      { id: 'summary', label: { de: 'Konkreter Zahlen- oder Mechanik-Vorschlag', en: 'Concrete Numbers or Mechanics Proposal' }, type: 'textarea', placeholder: { de: 'Beschreibe deinen Vorschlag für Produktionsraten, neue Abnehmer oder Handelsmechaniken …', en: 'Describe your proposed production rates, resource sinks, or trade mechanics…' } },
      { id: 'reward', label: { de: 'Erwartete Auswirkung auf das Spielgefühl', en: 'Expected Impact on Gameplay Feel' }, placeholder: { de: 'z. B. Spannendere Entscheidungen beim Dorfausbau', en: 'e.g. More meaningful decisions while expanding the town' } },
    ],
  },
  {
    id: 'art',
    icon: '🎨',
    title: { de: 'Grafiken, 3D-Modelle & Animationen', en: 'Art, 3D Models & Animations' },
    need: { de: 'Dringend gesucht', en: 'High Priority' },
    hot: true,
    desc: {
      de: 'Gestalte Blender-Modelle (.glb), PBR-Texturen, Item-Icons, Charakter-Porträts, neue Bosse, Monster, Reittiere oder flüssige Kampf- und Alltagsanimationen.',
      en: 'Craft Blender models (.glb), PBR textures, item icons, character portraits, new bosses, creatures, mounts, or fluid combat and daily-life animations.',
    },
    tags: {
      de: ['Blender (.glb)', 'Texturen', '2D-Icons & Art', 'Rigging & Animation'],
      en: ['Blender (.glb)', 'Textures', '2D Icons & Art', 'Rigging & Animation'],
    },
    toolHref: '#/spiel/bosse',
    toolLabel: { de: '👹 Aktuelle Bosse & Stil ansehen', en: '👹 View Current Bosses & Style' },
    fields: [
      { id: 'assetType', label: { de: 'Asset-Art', en: 'Asset Type' }, placeholder: { de: 'z. B. 3D-Gebäude (.glb), Boss-Modell, Icon-Set, Animation, Bodentextur', en: 'e.g. 3D building (.glb), boss model, icon set, animation, ground texture' } },
      { id: 'style', label: { de: 'Stil / Zielobjekt & Polycount', en: 'Style / Target Object & Polycount' }, placeholder: { de: 'z. B. Low-to-Mid-Poly Dark Fantasy, PBR 1024px, passend zu Hallstein', en: 'e.g. Low-to-Mid-Poly Dark Fantasy, PBR 1024px, matching Hallstein' } },
      { id: 'summary', label: { de: 'Beschreibung & geplante Animationen / Details', en: 'Description & Planned Animations / Details' }, type: 'textarea', placeholder: { de: 'Welche Details, Texturen oder Animationen (Idle, Walk, Attack, Death) planst du?', en: 'Which details, textures, or animations (Idle, Walk, Attack, Death) do you plan?' } },
      { id: 'reward', label: { de: 'Portfolio / Vorschau-Link (optional)', en: 'Portfolio / Preview Link (optional)' }, placeholder: { de: 'z. B. GitHub, ArtStation, Sketchfab oder Google Drive', en: 'e.g. GitHub, ArtStation, Sketchfab, or Google Drive' } },
    ],
  },
  {
    id: 'qa',
    icon: '🧭',
    title: { de: 'Testing, QA & Übersetzung', en: 'Testing, QA & Translation' },
    need: { de: 'Immer willkommen', en: 'Always Welcome' },
    hot: false,
    desc: {
      de: 'Teste neue Quests, Bosse, Balancings und UI-Dialoge, melde Fehler sauber reproduzierbar oder hilf bei der deutschen & englischen Lokalisierung.',
      en: 'Playtest new quests, bosses, balance passes, and UI dialogs, file crisp reproduction reports, or help polish German & English localization.',
    },
    tags: {
      de: ['Playtesting', 'Fehlerberichte', 'DE / EN Texte', 'Barrierefreiheit'],
      en: ['Playtesting', 'Bug Reports', 'DE / EN Localization', 'Accessibility'],
    },
    toolHref: 'play.html',
    toolLabel: { de: '⚔️ Direkt ins Spiel & testen', en: '⚔️ Jump In-Game & Test' },
    fields: [
      { id: 'area', label: { de: 'Bereich / Ort im Spiel', en: 'Area / In-Game Location' }, placeholder: { de: 'z. B. Forschungslabor (U), Wendelauen Emergenz, Portal', en: 'e.g. Research Lab (U), Wendelauen Emergence, Web Portal' } },
      { id: 'severity', label: { de: 'Art der Rückmeldung', en: 'Feedback Type' }, placeholder: { de: 'z. B. Bug, Übersetzung, Balancing-Feedback, UI-Verbesserung', en: 'e.g. Bug, translation, balance feedback, UI improvement' } },
      { id: 'summary', label: { de: 'Schritte zur Reproduktion / Textvorschlag', en: 'Reproduction Steps / Text Suggestion' }, type: 'textarea', placeholder: { de: 'Was genau ist passiert? Wie lässt es sich nachstellen?', en: 'What happened exactly? How can we reproduce it?' } },
      { id: 'reward', label: { de: 'Browser / Gerät (optional)', en: 'Browser / Device (optional)' }, placeholder: { de: 'z. B. Chrome Desktop 1920×1080', en: 'e.g. Chrome Desktop 1920×1080' } },
    ],
  },
];

export class VaelithContributeController {
  constructor(portalApp) {
    this.portal = portalApp;
    this.selectedAreaId = 'quests';
    this.format = 'markdown'; // 'markdown' | 'json'
  }

  render() {
    const area = CONTRIBUTE_AREAS.find((a) => a.id === this.selectedAreaId) || CONTRIBUTE_AREAS[0];
    return `
      <div class="v-contrib-page">
        <section class="vs-page-hero" style="min-height:390px;">
          <div class="vs-page-hero-bg" style="background-image:url('assets/portal/weave.jpg');"></div>
          <div class="vs-page-hero-inner">
            <div class="vs-crumbs"><a href="#/awakening">Portal</a><span>›</span><span class="vs-crumb-curr">${P('Mithelfen & Mitgestalten', 'Contribute & Co-Create')}</span></div>
            <div class="v-eyebrow">${P('COMMUNITY-WERKSTATT · WIR SUCHEN MITBAUER', 'COMMUNITY WORKSHOP · WE ARE LOOKING FOR CREATORS')}</div>
            <h1 class="vs-page-title">${P('Werde Teil von Emberwild', 'Help Shape Emberwild')}</h1>
            <p class="vs-page-lead">
              ${P(
                'Emberwild wächst durch Leidenschaft für handgemachte Welten. Wähle deinen Bereich, probiere unsere Browser-Editoren direkt ohne Berechtigung aus oder verfasse unten sofort deinen ersten Content-Entwurf.',
                'Emberwild grows through passion for handcrafted worlds. Pick your craft, try our browser editors directly without permissions, or draft your very first content submission right below.'
              )}
            </p>
            <div class="vs-cta-row" style="margin-top:18px;">
              <a href="#v-contrib-workbench-sec" class="v-btn-launch" style="text-decoration:none;" onclick="document.getElementById('v-contrib-workbench-sec')?.scrollIntoView({behavior:'smooth'}); return false;">
                <span>✍️</span><span>${P('Direkt Content entwerfen', 'Draft Content Now')}</span>
              </a>
              <a href="#/architect" class="vs-btn-ghost">🏛️ ${P('Zu den Browser-Editoren', 'Open Browser Editors')}</a>
              <a href="${GITHUB_REPO}" target="_blank" rel="noopener" class="vs-btn-ghost">🐙 ${P('GitHub-Repository', 'GitHub Repository')}</a>
            </div>
          </div>
        </section>

        <section class="vs-section">
          <div class="v-container">
            <div class="v-section-head v-section-head-compact">
              <div class="v-eyebrow">${P('NEUN BEREICHE · SOFORT STARTKLAR', 'NINE DISCIPLINES · READY RIGHT AWAY')}</div>
              <h2 class="v-title-monumental v-title-compact">${P('Wo wir deine Unterstützung suchen', 'Where We Need Your Talent')}</h2>
              <p class="v-lead-text">${P(
                'Klicke bei einem beliebigen Bereich auf „Entwurf starten“, um die passende Vorlage in der Werkbank unten zu laden — oder öffne direkt das zugehörige Werkzeug.',
                'Click "Start Draft" on any discipline to load its matching template in the workbench below — or jump straight into the corresponding browser tool.'
              )}</p>
            </div>

            <div class="v-contrib-grid">
              ${CONTRIBUTE_AREAS.map((a) => `
                <article class="v-contrib-card ${a.id === this.selectedAreaId ? 'selected' : ''}" data-contrib-card="${a.id}">
                  <div class="v-contrib-card-top">
                    <div class="v-contrib-icon">${a.icon}</div>
                    <span class="v-contrib-need ${a.hot ? 'hot' : ''}">${esc(L(a.need))}</span>
                  </div>
                  <h3>${esc(L(a.title))}</h3>
                  <p>${esc(L(a.desc))}</p>
                  <div class="v-contrib-tags">
                    ${L(a.tags).map((tag) => `<span>${esc(tag)}</span>`).join('')}
                  </div>
                  <div class="v-contrib-actions">
                    <button type="button" class="v-btn-launch" data-pick-contrib="${a.id}" style="padding:8px 13px; font-size:12px;">
                      <span>✍️</span><span>${P('Entwurf starten', 'Start Draft')}</span>
                    </button>
                    <a href="${a.toolHref}" class="vs-btn-ghost" style="padding:7px 12px; font-size:12px;">${esc(L(a.toolLabel))}</a>
                  </div>
                </article>
              `).join('')}
            </div>
          </div>
        </section>

        <section class="vs-section vs-band" id="v-contrib-workbench-sec">
          <div class="v-container">
            <div class="v-section-head v-section-head-compact">
              <div class="v-eyebrow">${P('INTERAKTIVE CONTENT-WERKBANK · KEIN KONTO NÖTIG', 'INTERACTIVE CONTENT WORKBENCH · NO ACCOUNT NEEDED')}</div>
              <h2 class="v-title-monumental v-title-compact">${P('Inhalt direkt erstellen & einreichen', 'Create & Submit Content Directly')}</h2>
              <p class="v-lead-text">${P(
                'Fülle die strukturierte Vorlage aus. Rechts wird automatisch ein sauber formatierter Beitrag (Markdown oder JSON) erstellt, den du kopieren, speichern oder direkt auf GitHub einreichen kannst.',
                'Fill out the structured template. On the right, a cleanly formatted submission (Markdown or JSON) builds automatically — ready to copy, download, or submit straight to GitHub.'
              )}</p>
            </div>

            <div class="v-contrib-workbench" id="v-contrib-workbench">
              <div class="v-cw-form">
                <div class="v-cw-row">
                  <div class="v-cw-field">
                    <label for="vcw-area">${P('Bereich wählen', 'Choose Discipline')}</label>
                    <select id="vcw-area">
                      ${CONTRIBUTE_AREAS.map((a) => `<option value="${a.id}" ${a.id === area.id ? 'selected' : ''}>${a.icon} ${esc(L(a.title))}</option>`).join('')}
                    </select>
                  </div>
                  <div class="v-cw-field">
                    <label for="vcw-author">${P('Dein Name / Discord-Tag', 'Your Name / Discord Tag')}</label>
                    <input id="vcw-author" type="text" placeholder="${P('z. B. Liath / @name', 'e.g. Liath / @name')}" value="${esc(this.portal?.currentUser?.displayName || this.portal?.currentUser?.username || '')}" />
                  </div>
                </div>

                <div class="v-cw-field">
                  <label for="vcw-title">${P('Titel deines Beitrags', 'Submission Title')}</label>
                  <input id="vcw-title" type="text" placeholder="${P('Kurzer, prägnanter Titel für deine Idee …', 'Short, punchy title for your idea…')}" />
                </div>

                <div id="vcw-dynamic-fields">
                  ${this._renderDynamicFields(area)}
                </div>
              </div>

              <div class="v-cw-preview-wrap">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
                  <strong style="font-family:var(--v-font-display); font-size:12px; letter-spacing:0.14em; color:var(--v-pale-gold); text-transform:uppercase;">${P('Live-Vorschau', 'Live Preview')}</strong>
                  <div style="display:flex; gap:6px;">
                    <button type="button" class="vs-page-tab ${this.format === 'markdown' ? 'active' : ''}" data-vcw-fmt="markdown">Markdown</button>
                    <button type="button" class="vs-page-tab ${this.format === 'json' ? 'active' : ''}" data-vcw-fmt="json">JSON</button>
                  </div>
                </div>
                <pre class="v-cw-preview" id="vcw-preview"></pre>
                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                  <button type="button" class="vs-btn-ghost" id="vcw-copy">📋 ${P('Kopieren', 'Copy')}</button>
                  <button type="button" class="vs-btn-ghost" id="vcw-download">💾 ${P('Herunterladen', 'Download')}</button>
                  <a href="#" target="_blank" rel="noopener" class="v-btn-launch" id="vcw-github" style="text-decoration:none; padding:10px 18px; font-size:12.5px;">
                    <span>🐙</span><span>${P('Auf GitHub einreichen →', 'Submit on GitHub →')}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  _renderDynamicFields(area) {
    return area.fields.map((f) => `
      <div class="v-cw-field">
        <label for="vcw-f-${f.id}">${esc(L(f.label))}</label>
        ${f.type === 'textarea'
          ? `<textarea id="vcw-f-${f.id}" data-vcw-field="${f.id}" placeholder="${esc(L(f.placeholder))}"></textarea>`
          : `<input id="vcw-f-${f.id}" type="text" data-vcw-field="${f.id}" placeholder="${esc(L(f.placeholder))}" />`}
      </div>
    `).join('');
  }

  bindEvents() {
    const areaSel = document.getElementById('vcw-area');
    const dynHost = document.getElementById('vcw-dynamic-fields');
    const previewEl = document.getElementById('vcw-preview');
    const ghLink = document.getElementById('vcw-github');
    if (!areaSel || !dynHost || !previewEl) return;

    const getArea = () => CONTRIBUTE_AREAS.find((a) => a.id === this.selectedAreaId) || CONTRIBUTE_AREAS[0];

    const buildOutput = () => {
      const area = getArea();
      const areaTitle = L(area.title);
      const author = document.getElementById('vcw-author')?.value?.trim() || P('Community-Mitglied', 'Community Member');
      const title = document.getElementById('vcw-title')?.value?.trim() || P(`Neuer Beitrag (${areaTitle})`, `New Contribution (${areaTitle})`);
      const values = {};
      area.fields.forEach((f) => {
        values[f.id] = document.getElementById(`vcw-f-${f.id}`)?.value?.trim() || '';
      });

      let text = '';
      if (this.format === 'json') {
        text = JSON.stringify({
          category: area.id,
          categoryLabel: areaTitle,
          lang: vaelithI18n.getLang(),
          title,
          author,
          createdAt: new Date().toISOString().slice(0, 10),
          content: values,
        }, null, 2);
      } else {
        const lines = [
          `# [${areaTitle}] ${title}`,
          '',
          `- **${P('Bereich', 'Discipline')}:** ${area.icon} ${areaTitle}`,
          `- **${P('Autor', 'Author')}:** ${author}`,
          '',
        ];
        area.fields.forEach((f) => {
          lines.push(`## ${L(f.label)}`);
          lines.push(values[f.id] || P('_(noch auszufüllen)_', '_(to be filled in)_'));
          lines.push('');
        });
        text = lines.join('\n');
      }
      previewEl.textContent = text;

      if (ghLink) {
        const issueTitle = encodeURIComponent(`[${areaTitle}] ${title}`);
        const issueBody = encodeURIComponent(text.slice(0, 3500));
        ghLink.href = `${GITHUB_REPO}/issues/new?title=${issueTitle}&body=${issueBody}`;
      }
      return { text, area, title };
    };

    const bindInputs = () => {
      document.querySelectorAll('#v-contrib-workbench input, #v-contrib-workbench textarea').forEach((inp) => {
        inp.oninput = () => buildOutput();
      });
    };

    const switchArea = (id, scrollToDesk = false) => {
      this.selectedAreaId = id;
      areaSel.value = id;
      document.querySelectorAll('[data-contrib-card]').forEach((c) => c.classList.toggle('selected', c.dataset.contribCard === id));
      dynHost.innerHTML = this._renderDynamicFields(getArea());
      bindInputs();
      buildOutput();
      if (scrollToDesk) {
        document.getElementById('v-contrib-workbench-sec')?.scrollIntoView({ behavior: 'smooth' });
        setTimeout(() => document.getElementById('vcw-title')?.focus(), 420);
      }
    };

    areaSel.onchange = () => switchArea(areaSel.value, false);
    document.querySelectorAll('[data-pick-contrib]').forEach((b) => {
      b.onclick = () => switchArea(b.dataset.pickContrib, true);
    });
    document.querySelectorAll('[data-vcw-fmt]').forEach((b) => {
      b.onclick = () => {
        this.format = b.dataset.vcwFmt;
        document.querySelectorAll('[data-vcw-fmt]').forEach((x) => x.classList.toggle('active', x === b));
        buildOutput();
      };
    });

    document.getElementById('vcw-copy')?.addEventListener('click', async () => {
      const { text } = buildOutput();
      try {
        await navigator.clipboard.writeText(text);
        this.portal?.architect?.showPortalToast?.(P('Beitrag in die Zwischenablage kopiert!', 'Contribution copied to clipboard!'));
      } catch (e) {
        this.portal?.architect?.showPortalToast?.(P('Kopieren fehlgeschlagen — bitte Text manuell kopieren.', 'Copy failed — please copy the text manually.'));
      }
    });

    document.getElementById('vcw-download')?.addEventListener('click', () => {
      const { text, area, title } = buildOutput();
      const ext = this.format === 'json' ? 'json' : 'md';
      const slug = title.toLowerCase().replace(/[^a-z0-9äöüß]+/gi, '-').replace(/^-|-$/g, '').slice(0, 42) || area.id;
      const blob = new Blob([text], { type: ext === 'json' ? 'application/json' : 'text/markdown' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `emberwild-${area.id}-${slug}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      this.portal?.architect?.showPortalToast?.(P(`Entwurf als .${ext}-Datei gespeichert.`, `Draft saved as .${ext} file.`));
    });

    bindInputs();
    buildOutput();
  }
}
