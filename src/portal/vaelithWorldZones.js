/**
 * VAELITH – THE FRACTURED VEIL
 * World Zones & Interactive Region Subpage Atlas ("Die Zonen der Spielwelt")
 *
 * Provides rich lore, climate/weather profiles, interactive exploration points,
 * indigenous resources, local NPCs, and regional questlines for every major zone.
 */

import { itemCatalogue } from '../core/catalog/itemCatalogue.js';
import { questCatalogue } from '../core/catalog/questCatalogue.js';
import { npcCatalogue } from '../core/catalog/npcCatalogue.js';

export const VAELITH_WORLD_ZONES = [
  {
    id: 'emberwatch',
    name: 'Emberwatch & Die Büßer-Kapelle',
    subtitle: 'Das befestigte Herz der Oberwelt & Zuflucht der Heimatsuchenden',
    realm: 'oberwelt',
    realmLabel: '☀️ Oberwelt (Sonnenglanz)',
    dangerLevel: 'Stufe 1–10 (Sicherer Hafen & Umland)',
    weatherMode: 'sunlit_pollen',
    climate: 'Milde Höhenwinde, goldenes Sonnenlicht & wärmende Essen',
    heroImage: 'assets/portal/overworld.jpg',
    questAreaKey: 'town',
    summary: 'Eine wehrhafte mittelalterliche Siedlung rund um eine uralte Kapelle und das Elternhaus des Helden. Hier kreuzen sich die Wege von Handwerkern, Chronisten und Fernhändlern.',
    fullLore: `
      <p><strong>Emberwatch</strong> bildet die letzte große Bastion vor den nebelverhangenen Weiten der Grauen Felder. Hinter den massiven Bruchsteinmauern und Fachwerkgiebeln schlägt das Herz der traditionellen Oberwelt-Kultur: Die Esse von Meisterschmied Aldric Venn glüht Tag und Nacht, während Schwester Oda im Sanktuarium der Büßer-Kapelle geweihtes Quellwasser und Heilkräuter hütet.</p>
      <p>Am Rande der Siedlung steht das alte Haus deiner Mutter. Unter seinen Dielen begann deine Reise – mit einem Amulett aus Bernstein und Tiefenbasalt, das beweist, dass die Legenden über ein Reich unter der Erde wahr sind.</p>
    `,
    landmarks: [
      { name: 'Das Haus der Mutter', desc: 'Verbirgt das erste Siegel des Vaters und den Schlüssel zur Resonanz.' },
      { name: 'Schmiede des Glut-Ordens', desc: 'Aldric Venns Werkstatt, in der erstmals Oberwelt-Stahl mit Vaelith-Splittern verbunden wird.' },
      { name: 'Der Wegstein-Obelisk', desc: 'Ein ruhender Knotenpunkt des antiken Reisenetzwerks im Zentrum des Marktplatzes.' },
      { name: 'Glockenturm der Chronistin', desc: 'Wachturm von Elena, deren Glockenschlag den Asche-Nebel zurückdrängt.' },
    ],
    resourceFilter: (it) => it.civilization === 'oberwelt' && (it.category === 'resources' || it.category === 'food' || it.category === 'tools'),
  },
  {
    id: 'greyfields',
    name: 'Die Grauen Felder & Der Weinende Schrein',
    subtitle: 'Nebelverhangene Grenzlande voller vergessener Obelisken',
    realm: 'oberwelt',
    realmLabel: '☀️ Oberwelt · Grenzregion',
    dangerLevel: 'Stufe 5–20 (Umkämpftes Grenzland)',
    weatherMode: 'ash_storm',
    climate: 'Dichter Asche-Nebel, kühle Dämmerung & erstes Vaelith-Leuchten',
    heroImage: 'assets/portal/hero_veil.jpg',
    questAreaKey: 'greyfields',
    summary: 'Einst fruchtbares Ackerland der ersten Siedler, heute von feinem Asche-Nebel überzogen und von den verwitterten Ruinen der Erbauer durchzogen.',
    fullLore: `
      <p>Sobald man das Haupttor von Hauptmann Bram Holt passiert, öffnen sich <strong>Die Grauen Felder</strong>. Wo vor Jahrhunderten goldene Ähren wogten, ragen heute geborstene Resonanzpfeiler aus dem nebligen Boden. Die Bewohner der Oberwelt meiden diese Steine aus abergläubischer Furcht – doch für jeden, der das Blut beider Welten in sich trägt, summen sie wie ein erwachendes Instrument.</p>
      <p>Im Zentrum der Ebene erhebt sich der <strong>Weinende Schrein</strong>, die erste Prüfungsstätte, die dein Vater vor Jahrzehnten kalibrierte, um seinen Nachkommen den Weg in die Tiefe zu weisen.</p>
    `,
    landmarks: [
      { name: 'Der Weinende Schrein', desc: 'Erster aktiver Vaelith-Resonanzknoten in den Grenzlanden.' },
      { name: 'Die Alte Handelsstraße', desc: 'Verfallene Pflasterstraße, die nach der Heilung des Knotens wieder von Karawanen genutzt wird.' },
      { name: 'Wachposten am Nordwall', desc: 'Verteidigungslinie der Krone gegen Kreaturen aus den Rissen.' },
    ],
    resourceFilter: (it) => it.civilization === 'oberwelt' && (it.category === 'weapon' || it.category === 'armor' || it.category === 'resources'),
  },
  {
    id: 'catacombs',
    name: 'Die Ertrunkenen Katakomben & Der Aufzugsschacht',
    subtitle: 'Das versiegelte Bindeglied zwischen Oberfläche und Unterwelt',
    realm: 'vaelith',
    realmLabel: '✨ Übergangsreich & Vaelith-Schacht',
    dangerLevel: 'Stufe 15–30 (Uralte Ruinen & Wächter)',
    weatherMode: 'veil_mist',
    climate: 'Hallende Gewölbe, kondensierender Äther-Dunst & türkisfarbene Runen',
    heroImage: 'assets/portal/weave.jpg',
    questAreaKey: 'catacombs',
    summary: 'Ein labyrinthisches System aus Vorkammern, Schleusen und antiken Inschriften, das zum monumentalen Vaelith-Aufzug hinabführt.',
    fullLore: `
      <p>Unter den Fundamenten der ältesten Tempelanlagen erstrecken sich <strong>Die Ertrunkenen Katakomben</strong>. Sie sind kein gewöhnliches Grabmal, sondern die obere Verankerung eines gigantischen vertikalen Transportschachts, den die Erbauer vor der Großen Katastrophe errichteten.</p>
      <p>Hier finden sich die ersten unversehrten Wandtafeln in der Schrift der Tiefe sowie das zweite Tagebuch-Fragment deines Vaters, das dokumentiert, wie er die mechanischen Sperren überbrückte, um an das Sonnenlicht zu gelangen.</p>
    `,
    landmarks: [
      { name: 'Halle der Ersten Inschriften', desc: 'Steintafeln, die die ursprüngliche Einheit von Ober- und Unterwelt bezeugen.' },
      { name: 'Der Große Vaelith-Aufzug', desc: 'Techno-magische Plattform, die nur durch synchronisierte Resonanzkristalle betrieben werden kann.' },
      { name: 'Die Versunkene Schleuse', desc: 'Schutzmechanismus, der das Grundwasser der Oberwelt von den Kavernen Kaelors fernhält.' },
    ],
    resourceFilter: (it) => it.rarityGrade === 'R3' || it.rarityGrade === 'R4',
  },
  {
    id: 'kaelor',
    name: 'Kaelor & Die Brennende Senke',
    subtitle: 'Die leuchtende Metropole der Unterwelt-Zivilisation',
    realm: 'unterwelt',
    realmLabel: '🔥 Unterwelt (Tiefenglut & Kaelor)',
    dangerLevel: 'Stufe 25–45 (Tiefenreich & Manufakturen)',
    weatherMode: 'underworld_embers',
    climate: 'Geothermale Wärme, biolumineszente Kristallkuppeln & Resonanz-Funken',
    heroImage: 'assets/portal/underworld.jpg',
    questAreaKey: 'hollow',
    summary: 'In gigantischen unterirdischen Kavernen blüht Kaelor: Eine Zivilisation aus Kristall-Ingenieuren, Tiefenschmieden und Gelehrten, die seit Jahrhunderten vom Himmel abgeschnitten war.',
    fullLore: `
      <p>Wer mit dem Vaelith-Aufzug die Wolkendecke der tiefen Kavernen durchbricht, erblickt kein Reich des Todes, sondern ein atemberaubendes Panorama: <strong>Kaelor</strong>, die Stadt der tausend Kristallkuppeln. Angetrieben von geothermalen Strömen aus der <strong>Brennenden Senke</strong> und präzisen Vaelith-Leitungen, haben die Menschen der Unterwelt eine techno-magische Hochkultur bewahrt.</p>
      <p>Doch der Preis der Isolation ist hoch: Den Manufakturen und Gärten von Kaelor fehlen echtes Holz, frisches Saatgut, Heilpflanzen und organische Fasern der Oberwelt. Erst durch deine Ankunft beginnt der historische Austausch zwischen beiden Reichen.</p>
    `,
    landmarks: [
      { name: 'Die Große Resonanz-Manufaktur', desc: 'Hochöfen, in denen Mithril und Dunkelstahl mit Vaelith-Kristallen verschmolzen werden.' },
      { name: 'Das Archiv des Vaters', desc: 'Die ehemalige Forschungskammer deines Vaters im Gelehrtenviertel von Kaelor.' },
      { name: 'Der Tiefenmarkt der Symbiose', desc: 'Handelsplatz, an dem Oberwelt-Holz gegen Kaelor-Präzisionswerkzeuge getauscht wird.' },
    ],
    resourceFilter: (it) => it.civilization === 'unterwelt',
  },
  {
    id: 'ashthrone',
    name: 'Der Aschethron & Das Herz des Geflechts',
    subtitle: 'Das Epizentrum der Großen Katastrophe & Schauplatz des Neuen Zeitalters',
    realm: 'vaelith',
    realmLabel: '👑 Vaelith-Kern & Finale Konvergenz',
    dangerLevel: 'Stufe 45–60 (Endgame & Mythische Prüfungen)',
    weatherMode: 'weave_synapse',
    climate: 'Reine harmonische Äther-Strahlung, schwebende Monolithen & Ley-Konvergenz',
    heroImage: 'assets/portal/weave.jpg',
    questAreaKey: 'throne',
    summary: 'Der innerste Knotenpunkt des weltumspannenden Vaelith-Netzwerks, an dem alle Ley-Linien von Ober- und Unterwelt zusammenlaufen.',
    fullLore: `
      <p>Am tiefsten Punkt zwischen beiden Welten liegt <strong>Das Herz des Geflechts</strong> – von den Chronisten der Oberfläche ehrfürchtig als <em>Der Aschethron</em> bezeichnet. Hier ereignete sich einst die Überladung, die den Schleier zerriss.</p>
      <p>Im sechsten Akt führt dein Weg gemeinsam mit den Abgesandten aus Emberwatch und Kaelor an diesen Ort, um die <strong>Krone der Wiedervereinigung</strong> zu vollenden und das Vaelith-Netzwerk für ein neues Zeitalter zu stabilisieren.</p>
    `,
    landmarks: [
      { name: 'Der Primäre Konvergenz-Kern', desc: 'Zentraler Resonator aller sieben Vaelith-Stufen.' },
      { name: 'Brücke der Zwei Welten', desc: 'Monumentale Verbindungshalle, in der der Friedens- und Handelsvertrag besiegelt wird.' },
    ],
    resourceFilter: (it) => it.rarityGrade === 'R5' || it.rarityGrade === 'R6',
  },
];

export function renderWorldZoneSubpage(zoneId, activeTab = 'all', searchQuery = '') {
  const zone = VAELITH_WORLD_ZONES.find(z => z.id === zoneId) || VAELITH_WORLD_ZONES[0];
  const regionalQuests = questCatalogue.getAll().filter(q => q.area === zone.questAreaKey);
  const allNpcs = npcCatalogue.getAll();
  const regionalNpcs = zone.id === 'emberwatch' || zone.id === 'greyfields'
    ? allNpcs
    : allNpcs.slice(0, 4);
  const sampleItems = itemCatalogue.getAll(zone.resourceFilter).slice(0, 16);

  return `
    <div class="v-zone-subpage" id="v-zone-subpage-root" data-zone-id="${zone.id}">
      <!-- ZONE HERO BANNER WITH LIVE WEATHER CANVAS -->
      <section class="v-zone-hero" style="background-image: linear-gradient(180deg, rgba(13,12,11,0.45) 0%, rgba(13,12,11,0.96) 100%), url('${zone.heroImage}');">
        <canvas id="v-zone-weather-canvas" class="v-hero-weather-canvas"></canvas>
        <div class="v-zone-hero-content">
          <div class="v-wiki-breadcrumb">
            <button class="v-wiki-back-btn" onclick="window.vaelithPortal.navigateTo('world')">
              ← Zurück zur Weltübersicht (The World)
            </button>
            <span class="v-wiki-crumb-sep">/</span>
            <span class="v-wiki-crumb-curr">${zone.realmLabel}</span>
          </div>

          <div class="v-zone-badges">
            <span class="v-zone-badge-realm">${zone.realmLabel}</span>
            <span class="v-zone-badge-danger">⚔️ ${zone.dangerLevel}</span>
            <span class="v-zone-badge-climate">🌦️ Klima: ${zone.climate}</span>
          </div>

          <h1 class="v-zone-title">${zone.name}</h1>
          <p class="v-zone-subtitle">${zone.subtitle}</p>

          <!-- Quick Zone Switcher Pills -->
          <div class="v-zone-switcher-bar">
            ${VAELITH_WORLD_ZONES.map(z => `
              <button
                class="v-zone-switch-pill ${z.id === zone.id ? 'active' : ''}"
                onclick="window.vaelithPortal.openZonePage('${z.id}')"
              >
                ${z.name.split(' & ')[0]}
              </button>
            `).join('')}
          </div>
        </div>
      </section>

      <!-- REGION CATEGORY & FILTER NAVIGATION BAR -->
      <div class="v-zone-nav-sticky">
        <div class="v-zone-nav-container">
          <div class="v-zone-tabs-list" id="v-zone-tabs-list">
            <button class="v-zone-tab-btn active" data-tab="all">
              🌐 Alle Bereiche
            </button>
            <button class="v-zone-tab-btn" data-tab="lore">
              📖 Chronik & Geografie
            </button>
            <button class="v-zone-tab-btn" data-tab="landmarks">
              📍 Orte & Resonanzknoten (${zone.landmarks.length})
            </button>
            <button class="v-zone-tab-btn" data-tab="quests">
              📜 Quests & Missionen (${regionalQuests.length})
            </button>
            <button class="v-zone-tab-btn" data-tab="resources">
              ⚒️ Ressourcen & Ausrüstung (${sampleItems.length})
            </button>
            <button class="v-zone-tab-btn" data-tab="npcs">
              👥 Persönlichkeiten (${regionalNpcs.length})
            </button>
          </div>

          <!-- Quick Search Filter in Region -->
          <div class="v-zone-search-box">
            <span class="v-zsb-icon">🔍</span>
            <input
              type="text"
              class="v-zone-search-input"
              id="v-zone-search-input"
              placeholder="In dieser Region suchen..."
              oninput="window.vaelithPortal.filterZoneContent(this.value)"
            />
          </div>
        </div>
      </div>

      <!-- ZONE CONTENT BODY -->
      <div class="v-zone-body-container">
        <!-- 1. CHRONIK & LORE SECTION -->
        <section class="v-zone-panel" data-panel="lore">
          <div class="v-zone-card">
            <div class="v-zone-card-head">
              <h2>📖 Chronik & Bedeutung der Region</h2>
              <span class="v-zone-badge-realm">${zone.realmLabel}</span>
            </div>
            <div class="v-zone-rich-lore">${zone.fullLore}</div>
            <div class="v-zone-climate-box" style="margin-top:20px; padding:14px; background:rgba(0,0,0,0.3); border-radius:4px; border:1px solid rgba(212,184,121,0.2);">
              <div style="font-weight:700; color:var(--v-pale-gold); margin-bottom:4px;">🌦️ Klimatische Bedingungen & Äther-Resonanz:</div>
              <p style="margin:0; font-size:13.5px; color:var(--v-text-secondary);">${zone.climate}</p>
            </div>
          </div>
        </section>

        <!-- 2. BEDEUTENDE ORTE & POIS SECTION -->
        <section class="v-zone-panel" data-panel="landmarks">
          <div class="v-zone-card">
            <div class="v-zone-card-head">
              <h2>🏛️ Bedeutende Orte & Vaelith-Knotenpunkte (${zone.landmarks.length})</h2>
              <div class="v-zone-subcat-pills">
                <span class="v-zsp-pill active" onclick="window.vaelithPortal.filterLandmarkType('all')">Alle</span>
                <span class="v-zsp-pill" onclick="window.vaelithPortal.filterLandmarkType('settlement')">Siedlungen</span>
                <span class="v-zsp-pill" onclick="window.vaelithPortal.filterLandmarkType('node')">Resonanzknoten</span>
                <span class="v-zsp-pill" onclick="window.vaelithPortal.filterLandmarkType('ruin')">Ruinen</span>
              </div>
            </div>
            <div class="v-zone-landmarks-grid" id="v-zone-landmarks-grid">
              ${zone.landmarks.map((lm, idx) => `
                <div class="v-zone-landmark-item" data-lm-idx="${idx}">
                  <h4>📍 ${lm.name}</h4>
                  <p>${lm.desc}</p>
                  <div style="display:flex; gap:8px; margin-top:10px;">
                    <span class="v-rlp-chip">Knotenpunkt</span>
                    <span class="v-rlp-chip" style="color:var(--v-accent-energy);">Stufe 1–${idx + 2}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </section>

        <!-- 3. QUESTS & MISSIONEN SECTION -->
        <section class="v-zone-panel" data-panel="quests">
          <div class="v-zone-card">
            <div class="v-zone-card-head">
              <h2>📜 Quests & Handlungsstränge (${regionalQuests.length})</h2>
              <button class="v-btn v-btn-secondary v-btn-sm" onclick="window.vaelithPortal.openWikiSection('quests')">Im Archiv öffnen →</button>
            </div>
            <div class="v-zone-quests-list" id="v-zone-quests-list">
              ${regionalQuests.length > 0 ? regionalQuests.map(q => `
                <div class="v-zone-quest-row" onclick="window.vaelithPortal.openWikiQuest('${q.id}')">
                  <div>
                    <span class="v-wqc-act-badge">Akt ${q.act || 1}</span>
                    <strong class="v-zqr-title">${q.title}</strong>
                    <p class="v-zqr-desc">${q.summary || q.description || ''}</p>
                  </div>
                  <span class="v-wic-inspect-link">Details ansehen →</span>
                </div>
              `).join('') : `
                <div style="padding:24px; text-align:center; color:var(--v-text-muted);">In dieser Region liegen aktuell keine Hauptquests.</div>
              `}
            </div>
          </div>
        </section>

        <!-- 4. RESSOURCEN & AUSRÜSTUNG SECTION -->
        <section class="v-zone-panel" data-panel="resources">
          <div class="v-zone-card">
            <div class="v-zone-card-head">
              <h2>⚒️ Regionale Ressourcen, Beute & Artefakte (${sampleItems.length})</h2>
              <button class="v-btn v-btn-secondary v-btn-sm" onclick="window.vaelithPortal.openWikiSection('items')">Item-Katalog öffnen →</button>
            </div>
            <div class="v-zone-items-mini-grid" id="v-zone-items-grid">
              ${sampleItems.map(it => `
                <div class="v-zone-mini-item" onclick="window.vaelithPortal.openWikiItem('${it.id}')">
                  <span class="v-zmi-icon">${it.icon || '📦'}</span>
                  <div class="v-zmi-info">
                    <strong class="v-zmi-name">${it.name}</strong>
                    <span>${it.rarityGrade || 'R1'} · ${itemCatalogue.getCategoryName(it.category)}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </section>

        <!-- 5. NPCS & PERSÖNLICHKEITEN SECTION -->
        <section class="v-zone-panel" data-panel="npcs">
          <div class="v-zone-card">
            <div class="v-zone-card-head">
              <h2>👥 Ansässige Persönlichkeiten & Fraktionen (${regionalNpcs.length})</h2>
              <button class="v-btn v-btn-secondary v-btn-sm" onclick="window.vaelithPortal.openWikiSection('npcs')">Alle NPCs im Wiki →</button>
            </div>
            <div class="v-zone-npcs-list" id="v-zone-npcs-list">
              ${regionalNpcs.map(n => `
                <div class="v-zone-npc-row" onclick="window.vaelithPortal.openWikiSection('npcs')">
                  <span class="v-znr-avatar">${n.gender === 'female' ? '🧝‍♀️' : '🧙‍♂️'}</span>
                  <div>
                    <strong class="v-znr-name">${n.name}</strong>
                    <span>${n.jobTitle || n.title} · ${n.workSpot?.label || 'Emberwatch'}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </section>
      </div>
    </div>
  `;
}

