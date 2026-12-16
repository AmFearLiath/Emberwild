/**
 * VAELITH – THE FRACTURED VEIL
 * World Zones & Interactive Region Subpage Atlas (Fully Multilingual DE / EN)
 */

import { itemCatalogue } from '../core/catalog/itemCatalogue.js';
import { questCatalogue } from '../core/catalog/questCatalogue.js';
import { npcCatalogue } from '../core/catalog/npcCatalogue.js';
import { vaelithI18n } from './vaelithI18n.js';

const SHOT = (n) => `assets/portal/shots/${n}.webp`;
const P = (de, en) => vaelithI18n.pick(de, en);

export const VAELITH_WORLD_ZONES = [
  {
    id: 'emberwatch',
    name: 'Hallstein & Das Feuer am Markt',
    subtitle: 'Das Feuer von Hallstein – Burg, Markt und Zuhause aller, die dir helfen',
    realm: 'oberwelt',
    realmLabel: '☀️ Oberwelt · Ardun',
    dangerLevel: 'Stufe 1+ (Sicherer Hafen)',
    weatherMode: 'sunlit_pollen',
    climate: 'Milde Höhenwinde, Rauch aus der Esse, abends das große Feuer am Markt',
    heroImage: SHOT('town_panorama'),
    gallery: [SHOT('town_market'), SHOT('town_forge'), SHOT('npc_maren')],
    areas: ['town'],
    npcIds: '*',
    summary: 'Burg Hallstein in der Brannmark: Hier leben 24 Bewohner mit eigenem Tagesablauf, hier baust du deine Siedlung aus, und von hier aus brechen alle Wege in die Wendelauen und hinab nach Uldrun auf.',
    fullLore: `
      <p><strong>Hallstein</strong> ist das Herz der Wendelauen. Hinter Bruchsteinmauern und Fachwerkgiebeln glüht die Esse von Schmiedin <strong>Hedda Brunnhart</strong>, Heilerin <strong>Maren Lichtweg</strong> – die alte Freundin deiner Mutter Aleit – versorgt Verwundete, und <strong>Hauptmann Oswin Hagen</strong> hält mit seinen Wachen das Tor.</p>
      <p>Die Bewohner leben ihren eigenen Tag: Morgen-Schicht in Werkstätten und auf den Feldern, Mittags-Markt, Abend am Feuer und Nachtwache. Sie erinnern sich an das, was du tust, tragen Gerüchte weiter und fragen dich um Hilfe. Im Bau-Modus wächst Hallstein mit dir – vom Lager zur Festung.</p>
    `,
    landmarks: [
      { name: 'Das Feuer am Markt', desc: 'Treffpunkt des Dorfes. Abends sammeln sich hier die Bewohner, tauschen Neuigkeiten und Gerüchte.', tag: 'Siedlung' },
      { name: 'Heddas Schmiede', desc: 'Hedda Brunnhart und Geselle Darin Eisenarm schmieden Waffen und verbessern Ausrüstung.', tag: 'Handwerk' },
      { name: 'Marens Heilstube', desc: 'Maren Lichtweg erkennt den Splitter deiner Mutter sofort und schickt dich zum Klangturm.', tag: 'Story' },
      { name: 'Der Rissobelisk', desc: 'Über den Obelisken öffnest du Geflechtrisse – Prüfungen mit eigenen Wächtern.', tag: 'Resonanzknoten' },
      { name: 'Das Burgtor', desc: 'Hier beginnt alles: Im „Sturm auf Hallstein“ zerschlägst du die Welklinge vor dem Tor.', tag: 'Story' },
    ],
    en: {
      name: 'Hallstein & The Market Fire',
      subtitle: 'The hearth of Hallstein — fortress, market square, and home to everyone who stands by you',
      realmLabel: '☀️ Overworld · Ardun',
      dangerLevel: 'Level 1+ (Safe Haven)',
      climate: 'Mild upland winds, forge smoke by day, the great hearth fire by night',
      summary: 'Hallstein Keep in the Brannmark: home to 24 villagers with living daily routines, the heart of your settlement-building, and the departure point to the Wendelauen and down to Uldrun.',
      fullLore: `
        <p><strong>Hallstein</strong> is the beating heart of the Wendelauen. Behind fieldstone walls and timber-framed gables glows the forge of smith <strong>Hedda Brunnhart</strong>; healer <strong>Maren Lichtweg</strong> — your mother Aleit’s old friend — tends the wounded, while <strong>Captain Oswin Hagen</strong> and his watch hold the gate.</p>
        <p>Every resident follows a living rhythm: morning shifts in workshops and fields, midday market, evening by the fire, and night watch. They remember what you do, spread rumors, and ask for your aid. In Build Mode, Hallstein grows with you — from camp to fortress.</p>
      `,
      landmarks: [
        { name: 'The Market Fire', desc: 'Heart of the village. At dusk residents gather here to trade news and rumors.', tag: 'Settlement' },
        { name: 'Hedda’s Forge', desc: 'Hedda Brunnhart and apprentice Darin Eisenarm forge weapons and temper gear.', tag: 'Craft' },
        { name: 'Maren’s Infirmary', desc: 'Maren Lichtweg recognizes your mother’s shard immediately and points you toward the Belltower.', tag: 'Story' },
        { name: 'The Rift Obelisk', desc: 'Opens unstable Weave Rifts — scalable trials with unique Rift Guardians.', tag: 'Resonance Node' },
        { name: 'The Keep Gate', desc: 'Where everything begins: repel the withered assault at the gates of Hallstein.', tag: 'Story' },
      ],
    },
    resourceFilter: (it) => it.civilization === 'oberwelt' && (it.category === 'resources' || it.category === 'food' || it.category === 'tools'),
  },
  {
    id: 'greyfields',
    name: 'Die Wendelauen & Der Ahnenhain',
    subtitle: 'Wo die Ernte nie kam – offenes Land zwischen Hallstein und den Schwellen',
    realm: 'oberwelt',
    realmLabel: '☀️ Oberwelt · Brannmark',
    dangerLevel: 'Stufe 1–12 (Offenes Grenzland)',
    weatherMode: 'ash_storm',
    climate: 'Wind über welken Feldern, Nebel am Wendelbach, Gewitter mit Glut im Regen',
    heroImage: SHOT('wendelauen_0'),
    gallery: [SHOT('provinz_0'), SHOT('map_ardun_view')],
    areas: ['greyfields'],
    npcIds: ['aleit', 'tobin', 'wren', 'gerwin', 'martha', 'veda', 'senna', 'vaelith', 'hesk'],
    summary: 'Felder, Gehöfte und Wälder rund um den Wendelbach. Peilsteine der ersten Erbauer, das Siegel im Ahnenhain und Wegweiser zu allen Schauplätzen der Provinz liegen hier.',
    fullLore: `
      <p>Vor dem Tor von Hallstein öffnen sich <strong>Die Wendelauen</strong>: Weiden, Höfe, das Glashaus, die Kräuterhütte deiner Mutter in Wendelhain. Doch seit Jahren welkt das Land, und Welklinge kriechen aus den Furchen.</p>
      <p>Die <strong>Peilsteine der Erbauer</strong> zeigen, wo die drei Ströme laufen. Im <strong>Ahnenhain</strong> kreuzen sie sich – dort liegt das Siegel, das Stein und Kristall, Wärme und Kälte verbindet, und darunter das, was die ersten Erbauer verschlossen haben.</p>
    `,
    landmarks: [
      { name: 'Kräuterhütte in Wendelhain', desc: 'Aleits Hütte. Ihr letztes Wort ist der Anfang deiner Reise.', tag: 'Story' },
      { name: 'Die Peilsteine', desc: 'Drei Steine am Feldweg, am Westhof und am Glashaus – sie lesen die Ströme der Erbauer.', tag: 'Resonanzknoten' },
      { name: 'Siegel im Ahnenhain', desc: 'Wo die Ströme sich kreuzen. Hier erwacht Vaelith, der Wanderer.', tag: 'Resonanzknoten' },
      { name: 'Wegweiser & Reisekarte', desc: 'Von den Wendelauen aus reist du zu Hallgrub, Klause, Welkmoor, Rabenklamm, Hügelgräbern, Stillfurt und zum Stromschlund.', tag: 'Reise' },
    ],
    en: {
      name: 'The Wendelauen & Ancestral Grove',
      subtitle: 'Where the harvest never came — open borderlands between Hallstein and the thresholds',
      realmLabel: '☀️ Overworld · Brannmark',
      dangerLevel: 'Level 1–12 (Open Borderlands)',
      climate: 'Wind over withered fields, creek mist along the Wendelbach, ember-laced storms',
      summary: 'Meadows, homesteads, and woods around the Wendelbach. Home to the Builders’ survey stones, the Ancestral Grove seal, and wayposts leading across the province.',
      fullLore: `
        <p>Beyond Hallstein’s gate stretch <strong>The Wendelauen</strong>: pastures, farms, the glasshouse, and your mother’s herbalist cottage in Wendelhain. For years the soil has withered while ash-withered beasts creep from the furrows.</p>
        <p>The <strong>Survey Stones of the First Builders</strong> reveal where the three currents run. In the <strong>Ancestral Grove</strong> they converge — binding stone and crystal, warmth and frost, over what the Builders sealed away.</p>
      `,
      landmarks: [
        { name: 'Herb Cottage in Wendelhain', desc: 'Aleit’s home. Her final word sets your journey in motion.', tag: 'Story' },
        { name: 'The Survey Stones', desc: 'Three ancient markers along the path, west farm, and glasshouse that read the Builders’ currents.', tag: 'Resonance Node' },
        { name: 'Ancestral Grove Seal', desc: 'Where the three currents cross and Vaelith, the Wanderer, awakens.', tag: 'Resonance Node' },
        { name: 'Wayposts & Travel Map', desc: 'Links the Wendelauen to Hallgrub, Ulrek’s Hermitage, Welkmoor, Raven Gorge, Barrows, Stillfurt, and the Current Maw.', tag: 'Travel' },
      ],
    },
    resourceFilter: (it) => it.civilization === 'oberwelt' && (it.category === 'weapon' || it.category === 'armor' || it.category === 'resources'),
  },
  {
    id: 'belltower',
    name: 'Der Klangturm',
    subtitle: 'Die Glocke läutet für niemanden – und mit jedem Schlag kommen mehr Verwerfungen',
    realm: 'oberwelt',
    realmLabel: '☀️ Oberwelt · Nordende der Wendelauen',
    dangerLevel: 'Stufe 6–8 · Boss: Corvin Thale',
    weatherMode: 'veil_mist',
    climate: 'Hallende Treppen, Wind in den Schallluken, Fäden aus Licht zwischen den Balken',
    heroImage: SHOT('boss_thale_0'),
    gallery: [SHOT('boss_thale_1')],
    areas: ['belltower'],
    npcIds: ['oda', 'elena'],
    summary: 'Der Turm am Nordende der Wendelauen läutet seit Wochen ohne Hand. Oben wartet Corvin Thale, der Fadenzieher – der erste große Gegner der Hauptgeschichte.',
    fullLore: `
      <p>Maren weiß sofort, welchen Turm Aleit gemeint hat: den <strong>Klangturm</strong>. Seine Glocke schlägt von selbst, und jeder Schlag reißt das Geflecht weiter auf.</p>
      <p>Auf der Spitze zieht <strong>Corvin Thale, der Fadenzieher</strong>, an unsichtbaren Fäden. Wer ihn bezwingt, findet im Turm eine Inschrift mit dem Zeichen deines Vaters – sie weist nach unten.</p>
    `,
    landmarks: [
      { name: 'Die Glockenstube', desc: 'Arena des Fadenziehers, hoch über den Wendelauen.', tag: 'Boss' },
      { name: 'Notiz „U.“ im Turm', desc: 'Eine der verstreuten Notizen deines Vaters Ulrek.', tag: 'Story' },
    ],
    en: {
      name: 'The Belltower',
      subtitle: 'The bell tolls for no one — and every strike widens the rift',
      realmLabel: '☀️ Overworld · North End of the Wendelauen',
      dangerLevel: 'Level 6–8 · Boss: Corvin Thale',
      climate: 'Echoing stairs, wind howling through the louvers, luminous threads woven between beams',
      summary: 'Standing at the northern ridge of the Wendelauen, its bell has rung untouched for weeks. At the belfry waits Corvin Thale, the Puppeteer — the first major boss of the main story.',
      fullLore: `
        <p>Maren recognizes at once which tower Aleit meant: the <strong>Belltower</strong>. Its bell tolls on its own, tearing the Weave wider with every peal.</p>
        <p>At the summit, <strong>Corvin Thale, the Puppeteer</strong>, pulls invisible resonance threads. Defeating him uncovers an inscription bearing your father’s mark — pointing downward.</p>
      `,
      landmarks: [
        { name: 'The Belfry', desc: 'Boss arena of Corvin Thale, high above the Wendelauen.', tag: 'Boss' },
        { name: 'Note “U.” in the Tower', desc: 'One of the scattered notes left behind by your father Ulrek.', tag: 'Story' },
      ],
    },
    resourceFilter: (it) => it.rarityGrade === 'R2' || it.rarityGrade === 'R3',
  },
  {
    id: 'catacombs',
    name: 'Das versunkene Archiv',
    subtitle: 'Unter der Kapelle erinnert sich das Wasser',
    realm: 'vaelith',
    realmLabel: '✨ Schwelle · Unter dem Klangturm',
    dangerLevel: 'Stufe 10–16 · Archivar Morvel & Nereth',
    weatherMode: 'veil_mist',
    climate: 'Kalte, überflutete Gewölbe, türkisfarbene Runen, tropfendes Wasser',
    heroImage: SHOT('boss_nereth_1'),
    gallery: [SHOT('archiv_0')],
    areas: ['catacombs'],
    npcIds: ['hesk', 'oda'],
    summary: 'Ein Archiv aus der Zeit vor dem Bruch, seit Jahrhunderten unter Wasser. Archivar Morvel verwahrt den Schlüssel zur Tiefentreppe, Nereth die Flutwächterin hält die Aufzeichnungen deines Vaters unter Wasser.',
    fullLore: `
      <p><strong>Das versunkene Archiv</strong> liegt unter dem Klangturm. Sein Archivar ist nie gegangen: <strong>Archivar Morvel</strong> hat über jede Flut Buch geführt – seine Seiten verraten später, woher das Wasser kam.</p>
      <p>Hinter der Tiefentreppe hält <strong>Nereth, die Flutwächterin</strong>, die Flutkammer gefüllt, damit niemand liest, was darin steht. Hinter ihr liegen die Pläne deines Vaters – und der Weg in die Glutschächte.</p>
    `,
    landmarks: [
      { name: 'Die Flutkammer', desc: 'Nereths Arena. Das Wasser steigt mit jeder Phase.', tag: 'Boss' },
      { name: 'Die Tiefentreppe', desc: 'Nur mit Morvels Schlüssel zu öffnen.', tag: 'Ruine' },
      { name: 'Morvels Flutbuch', desc: 'Drei verstreute Seiten in Ebene 2 – eine eigene Nebenquest.', tag: 'Story' },
    ],
    en: {
      name: 'The Sunken Archive',
      subtitle: 'Beneath the chapel, the water remembers',
      realmLabel: '✨ Threshold · Beneath the Belltower',
      dangerLevel: 'Level 10–16 · Archivist Morvel & Nereth',
      climate: 'Cold flooded vaults, turquoise resonance runes, echoing drips in the dark',
      summary: 'A pre-Fracture archive drowned for centuries. Archivist Morvel guards the key to the deep stair, while Nereth the Floodwarden keeps your father’s records submerged.',
      fullLore: `
        <p><strong>The Sunken Archive</strong> sleeps beneath the chapel and Belltower. Its keeper never left: <strong>Archivist Morvel</strong> recorded every rising tide — his pages later reveal where the flood truly came from.</p>
        <p>Past the deep stair, <strong>Nereth, the Floodwarden</strong>, keeps the Flood Chamber drowned so no one may read what lies inside. Behind her rest your father’s schematics — and the way down into the Ember Shafts.</p>
      `,
      landmarks: [
        { name: 'The Flood Chamber', desc: 'Nereth’s arena, where the water rises with each phase.', tag: 'Boss' },
        { name: 'The Deep Stair', desc: 'Unlocked only with Archivist Morvel’s key.', tag: 'Ruin' },
        { name: 'Morvel’s Flood Ledger', desc: 'Three scattered pages on Tier 2 — a dedicated side quest.', tag: 'Story' },
      ],
    },
    resourceFilter: (it) => it.rarityGrade === 'R3' || it.rarityGrade === 'R4',
  },
  {
    id: 'hollow',
    name: 'Die Glutschächte',
    subtitle: 'Wo die Welt noch brennt',
    realm: 'vaelith',
    realmLabel: '✨ Schwelle · Energieleitungen aus Uldrun',
    dangerLevel: 'Stufe 16–20 · Der Schachtbrecher',
    weatherMode: 'underworld_embers',
    climate: 'Glühende Leitungen, Funkenregen, Hitze aus offenen Schächten',
    heroImage: SHOT('glutschaechte_2'),
    gallery: [],
    areas: ['hollow'],
    npcIds: ['boran', 'mirela'],
    summary: 'Alte Energieleitungen aus Uldrun liegen seit dem Bruch offen und glühen. Eine Grabmaschine – der Schachtbrecher – arbeitet hier noch immer, blind und ohne Auftrag.',
    fullLore: `
      <p>Die Pläne deines Vaters zeigen den Weg: <strong>Die Glutschächte</strong> sind das Adernetz, das einst Uldrun mit der Oberwelt verband. Seit dem Bruch liegen die Leitungen offen und brennen.</p>
      <p>Mitten in den Stollen gräbt <strong>der Schachtbrecher</strong> weiter, als hätte ihm nie jemand den Auftrag entzogen. Hinter ihm liegt das Tor zur stillen Station. In Ebene 1 findest du eine Kiste mit dem Siegel von Uldrun – Spuren von Händlern aus der Tiefe.</p>
    `,
    landmarks: [
      { name: 'Die offenen Leitungen', desc: 'Glühende Adern aus Uldrun, quer durch den Fels.', tag: 'Ruine' },
      { name: 'Grabstelle des Schachtbrechers', desc: 'Arena der blinden Grabmaschine.', tag: 'Boss' },
      { name: 'Kiste mit Uldrun-Siegel', desc: 'Auftakt der Nebenquest „Händler aus der Tiefe“.', tag: 'Story' },
    ],
    en: {
      name: 'The Ember Shafts',
      subtitle: 'Where the world still burns',
      realmLabel: '✨ Threshold · Energy Conduits from Uldrun',
      dangerLevel: 'Level 16–20 · The Shaftbreaker',
      climate: 'Glowing conduits, showers of sparks, searing heat from ruptured shafts',
      summary: 'Ancient energy veins from Uldrun lie exposed and smoldering since the Fracture. Deep within, a blind excavation construct — the Shaftbreaker — still carves the rock without orders.',
      fullLore: `
        <p>Your father’s plans point straight down: <strong>The Ember Shafts</strong> are the conduit arteries that once linked Uldrun to the surface. Exposed since the Fracture, they burn endlessly.</p>
        <p>Deep in the galleries, <strong>the Shaftbreaker</strong> digs on as if nobody ever countermanded its task. Beyond it stands the gate to the Silent Station, and on Tier 1 lies a crate stamped with Uldrun’s seal.</p>
      `,
      landmarks: [
        { name: 'The Exposed Conduits', desc: 'Glowing energy arteries from Uldrun cutting through solid basalt.', tag: 'Ruin' },
        { name: 'Shaftbreaker’s Pit', desc: 'Arena of the blind subterranean excavator.', tag: 'Boss' },
        { name: 'Uldrun-Sealed Crate', desc: 'Begins the side quest “Merchants from the Deep”.', tag: 'Story' },
      ],
    },
    resourceFilter: (it) => it.civilization === 'unterwelt' && it.category === 'resources',
  },
  {
    id: 'ashthrone',
    name: 'Die stille Station',
    subtitle: 'Sitz Solvars, des Schwellenrichters',
    realm: 'vaelith',
    realmLabel: '✨ Schwelle · Erste Station nach Uldrun',
    dangerLevel: 'Stufe 20–22 · Solvar, der Schwellenrichter',
    weatherMode: 'weave_synapse',
    climate: 'Schweigende Hallen, Stillfeuer, schwebende Splitter im Licht',
    heroImage: SHOT('boss_ystra_0'),
    gallery: [SHOT('boss_ystra_1')],
    areas: ['ashthrone'],
    npcIds: ['vaelith', 'brida', 'anselm'],
    summary: 'Die erste Station auf dem Weg nach Uldrun. Solvar, der einstige oberste Kristallschmied Uldruns, hält die Schwelle seit dem Bruch mit drei kreisenden Siegelringen verschlossen. Später will der Orden der Stille die Station für immer zum Schweigen bringen.',
    fullLore: `
      <p><strong>Die stille Station</strong> ist ein Bahnhof der ersten Erbauer – ein Halt im Netz, das Ardun und Uldrun einst verband. Ihr Richter <strong>Solvar</strong>, ein Reliquiar aus Basalt, Messing und Kristall, lässt niemanden ungestraft passieren. Ob du den Weg nach Uldrun verdienst, entscheidet sein Richtspruch im Kampf.</p>
      <p>Mit seiner Anerkennung endet der erste Teil der Geschichte: „Die Schwelle ist offen“. Später kehrst du zurück – erst, um das Herz der Station gegen den Orden zu verteidigen, dann, um tiefer hinabzusteigen, in die Kristallhalle von Uldrun.</p>
    `,
    landmarks: [
      { name: 'Solvars Siegelhalle', desc: 'Kampf in drei Phasen gegen den Schwellenrichter und seine sechs Richtsplitter.', tag: 'Boss' },
      { name: 'Das Herz der Station', desc: 'In Ketten gelegt. Vergisst es deine Signatur, gibt es keinen Weg mehr nach unten.', tag: 'Resonanzknoten' },
      { name: 'Die tiefere Schwelle', desc: 'Der Abstieg in die Kristallhalle von Uldrun.', tag: 'Reise' },
    ],
    en: {
      name: 'The Silent Station',
      subtitle: 'Seat of Solvar, the Threshold Arbiter',
      realmLabel: '✨ Threshold · First Station to Uldrun',
      dangerLevel: 'Level 20–22 · Solvar, the Threshold Arbiter',
      climate: 'Silent halls, still-flame braziers, suspended crystal shards in cold light',
      summary: 'The first transit hall on the road to Uldrun. Solvar, once Chief Crystalsmith of Uldrun, has kept the threshold sealed since the Fracture with three orbiting seal rings.',
      fullLore: `
        <p><strong>The Silent Station</strong> is a Builder transit station that once united Ardun and Uldrun. Its arbiter <strong>Solvar</strong> — a reliquary of basalt, brass, and crystal — allows no one past untested. Whether you are worthy of Uldrun is decided by his trial in combat.</p>
        <p>Winning his recognition concludes Part I (“The Threshold Opens”). Later you return — first to defend the Station’s Heart from the Order of Silence, then to descend into Uldrun’s Crystal Hall.</p>
      `,
      landmarks: [
        { name: 'Solvar’s Seal Hall', desc: 'Three-phase battle against the Threshold Arbiter and his six judgment shards.', tag: 'Boss' },
        { name: 'Heart of the Station', desc: 'Bound in chains. If it forgets your signature, the descent closes forever.', tag: 'Resonance Node' },
        { name: 'The Deeper Threshold', desc: 'Descent into the Crystal Hall of Uldrun.', tag: 'Travel' },
      ],
    },
    resourceFilter: (it) => it.rarityGrade === 'R5' || it.rarityGrade === 'R6',
  },
  {
    id: 'kaelor',
    name: 'Uldrun & Die Kristallhalle',
    subtitle: 'Die Unterwelt – eine Stadt, die nur hell bleibt, weil ihre Bewohner reihum singen',
    realm: 'unterwelt',
    realmLabel: '🔥 Unterwelt · Uldrun',
    dangerLevel: 'Stufe 22+ · Tiefenwächter & Siegelwächter',
    weatherMode: 'underworld_embers',
    climate: 'Kristalllicht, Chorgesang aus den Schmieden, Wärme aus der Tiefe',
    heroImage: SHOT('uldrun_0'),
    gallery: [SHOT('ui_uldrun')],
    areas: ['uldrun', 'underworld'],
    npcIds: ['boran', 'mirela', 'vaelith'],
    summary: 'Unter dem Stein liegt Uldrun: Erzhalden, Königshallen, Kristallschmieden, Tiefenwerke und die stillen Linien eines verfallenen Bahnnetzes. Hier regierte einst König Ulrek – dein Vater.',
    fullLore: `
      <p>Jenseits der stillen Station führt die tiefere Schwelle in die <strong>Kristallhalle von Uldrun</strong>, die erste Kammer unter dem Stein. Uldrun bleibt hell, weil seine Bewohner reihum singen – doch seit zwei Jahrzehnten fehlt genau eine Stimme, und am äußeren Ring glimmen drei Lampen nur schwach.</p>
      <p>Am nördlichen Pult der Kristallhalle liegt die Wahrheit über <strong>König Ulrek von Uldrun</strong>: warum er nach oben ging, und sein Plan für ein Kind beider Welten. Die Karte der Unterwelt zeigt fünf Bezirke und ein Netz aus Haupt-, Galerie- und Stromlinien, von denen viele noch gebrochen sind.</p>
    `,
    landmarks: [
      { name: 'Die Kristallhalle', desc: 'Erste Kammer unter dem Stein, mit Resonanzkern und den Lampen des äußeren Rings.', tag: 'Siedlung' },
      { name: 'Die Tiefenkammer', desc: 'Versiegelt. Dahinter wartet der Siegelwächter – und Ulreks letztes Pultbuch.', tag: 'Boss' },
      { name: 'Das Netz von Uldrun', desc: 'Stationen und Linien durch fünf Bezirke – auf der Unterwelt-Karte im Spiel und hier im Portal.', tag: 'Reise' },
    ],
    en: {
      name: 'Uldrun & The Crystal Hall',
      subtitle: 'The Underworld — a city kept bright only because its citizens take turns singing',
      realmLabel: '🔥 Underworld · Uldrun',
      dangerLevel: 'Level 22+ · Deepwardens & Seal Guardian',
      climate: 'Crystal luminescence, choral resonance from the forges, geothermal warmth',
      summary: 'Beneath the bedrock lies Uldrun: ore terraces, royal halls, crystal forges, deepworks, and the silent lines of a fractured transit network. Here once ruled King Ulrek — your father.',
      fullLore: `
        <p>Beyond the Silent Station lies the <strong>Crystal Hall of Uldrun</strong>, the first chamber beneath the stone. Uldrun stays bright because its inhabitants sing in shifts — yet for two decades one voice has been missing, leaving three outer lamps dim.</p>
        <p>At the northern lectern rests the truth about <strong>King Ulrek of Uldrun</strong>: why he ascended to the surface and his hope for a child of both worlds. The Underworld map spans five districts connected by main lines, galleries, and stream rails, many still broken.</p>
      `,
      landmarks: [
        { name: 'The Crystal Hall', desc: 'First chamber beneath the stone, housing the Resonance Core and outer ring lamps.', tag: 'Settlement' },
        { name: 'The Deep Chamber', desc: 'Sealed tight. Beyond waits the Seal Guardian — and Ulrek’s final ledger.', tag: 'Boss' },
        { name: 'The Uldrun Transit Network', desc: 'Stations and lines across five districts — viewable in-game and right here in the portal.', tag: 'Travel' },
      ],
    },
    resourceFilter: (it) => it.civilization === 'unterwelt',
  },
  {
    id: 'rift',
    name: 'Der Riss',
    subtitle: 'Eine Wunde in der Welt',
    realm: 'vaelith',
    realmLabel: '✨ Geflecht · Über den Rissobelisken',
    dangerLevel: 'Skaliert mit dir · Risswächter',
    weatherMode: 'weave_synapse',
    climate: 'Verzerrtes Licht, tickende Stille, schwebender Fels',
    heroImage: SHOT('riss_0'),
    gallery: [],
    areas: ['rift'],
    npcIds: ['kaelen', 'vaelith'],
    summary: 'Geflechtrisse sind Prüfungen jenseits der Welt. Über Hallsteins Rissobelisken betrittst du sie und stellst dich den Risswächtern: dem Neunfachen Schlund, dem Trauernden Koloss und dem Aschenen Hierophanten.',
    fullLore: `
      <p>Wo das Geflecht reißt, entstehen <strong>Risse</strong> – Räume, in denen Echos gefangen sind und die Welt anders tickt. In der Hauptgeschichte befreist du hier „den Umriss einer Hand“, das gefangene Echo aus Mondrach.</p>
      <p>Jeder Riss hat seinen Wächter. Wer sie bezwingt, erhält Beute, die es sonst nirgends gibt.</p>
    `,
    landmarks: [
      { name: 'Der Rissobelisk', desc: 'In Hallstein. Öffnet den Weg in den Riss.', tag: 'Resonanzknoten' },
      { name: 'Wächterarenen', desc: 'Drei Risswächter mit eigenen Mustern und Phasen.', tag: 'Boss' },
    ],
    en: {
      name: 'The Rift',
      subtitle: 'A wound torn into the world',
      realmLabel: '✨ The Weave · Via the Rift Obelisk',
      dangerLevel: 'Scales with you · Rift Guardians',
      climate: 'Refracted light, ticking silence, floating stone islands',
      summary: 'Weave Rifts are scalable trials outside ordinary space. Enter through Hallstein’s Rift Obelisk to face three unique Rift Guardians: the Ninefold Maw, the Weeping Colossus, and the Ashen Hierophant.',
      fullLore: `
        <p>Where the Weave tears open, <strong>Rifts</strong> form — pockets where echoes are trapped and time ticks differently. In the main story you enter to free “the outline of a hand”, a captive echo from Mondrach.</p>
        <p>Every Rift ends with a Guardian guarding loot found nowhere else in Ardun or Uldrun.</p>
      `,
      landmarks: [
        { name: 'The Rift Obelisk', desc: 'Stands in Hallstein and opens the gateway into the Rift.', tag: 'Resonance Node' },
        { name: 'Guardian Arenas', desc: 'Three distinct Rift Guardians with unique attack patterns and phases.', tag: 'Boss' },
      ],
    },
    resourceFilter: (it) => it.rarityGrade === 'R4' || it.rarityGrade === 'R5',
  },
  {
    id: 'stromschlund',
    name: 'Der Stromschlund',
    subtitle: 'Etwas trinkt am Strom',
    realm: 'oberwelt',
    realmLabel: '☀️ Oberwelt · Weltboss der Wendelauen',
    dangerLevel: 'Stufe 12 · Ormrath der Stromfresser',
    weatherMode: 'ash_storm',
    climate: 'Rauschendes Wasser, aufgewühlter Grund, Glut im Sprühnebel',
    heroImage: SHOT('boss_ormrath_1'),
    gallery: [],
    areas: ['stromschlund'],
    npcIds: ['bram', 'torin'],
    summary: 'Ab Stufe 5 spricht sich der Ort herum: Am Stromschlund trinkt etwas vom Strom. Ormrath der Stromfresser ist der Weltboss der Wendelauen.',
    fullLore: `
      <p>Im Südosten der Wendelauen stürzt das Wasser in einen Schlund. Seit kurzem fehlt dem Wendelbach Kraft – denn <strong>Ormrath der Stromfresser</strong> trinkt am Strom.</p>
      <p>Die Nebenquest „Was am Strom trinkt“ führt dich hin. Ormrath ist ein Weltboss: groß, langsam, und gefährlich für jeden, der unvorbereitet kommt.</p>
    `,
    landmarks: [
      { name: 'Der Schlund', desc: 'Arena des Weltbosses am Wasserfall.', tag: 'Boss' },
    ],
    en: {
      name: 'The Current Maw',
      subtitle: 'Something drinks from the stream',
      realmLabel: '☀️ Overworld · World Boss of the Wendelauen',
      dangerLevel: 'Level 12 · Ormrath the Stream-Devourer',
      climate: 'Roaring waterfall, churned riverbed, embers drifting through mist',
      summary: 'Rumors spread from level 5 onward: something is draining the current at the Maw. Ormrath the Stream-Devourer awaits as the Wendelauen world boss.',
      fullLore: `
        <p>At the southeastern edge of the Wendelauen, the river plunges into a chasm. Lately the Wendelbach has lost its force — for <strong>Ormrath the Stream-Devourer</strong> drinks directly from the current.</p>
        <p>The side quest “What Drinks the Current” guides you there. Ormrath is a true world boss: colossal, deliberate, and deadly to the unprepared.</p>
      `,
      landmarks: [
        { name: 'The Maw', desc: 'World boss arena at the foot of the waterfall.', tag: 'Boss' },
      ],
    },
    resourceFilter: (it) => it.rarityGrade === 'R3',
  },
  {
    id: 'welkmoor',
    name: 'Welkmoor, Rabenklamm & Hügelgräber',
    subtitle: 'Hier begann das Welken – die drei Knoten der Ströme',
    realm: 'oberwelt',
    realmLabel: '☀️ Oberwelt · Schauplätze der Wendelauen',
    dangerLevel: 'Stufe 8–14 · Lose Glut',
    weatherMode: 'veil_mist',
    climate: 'Moornebel, Rabenschreie in der Klamm, Wind über den Grabhügeln',
    heroImage: SHOT('welkmoor_0'),
    gallery: [],
    areas: ['welkmoor', 'rabenklamm', 'huegelgraeber', 'hallgrub', 'klause'],
    npcIds: ['hesk', 'lys', 'veda'],
    summary: 'Die Schauplätze der Provinz: Steinbruch Hallgrub, Ulreks Klause am Quelltopf, das Welkmoor, die Rabenklamm und die Hügelgräber. Drei von ihnen tragen die Knoten, die gemeinsam klingen müssen.',
    fullLore: `
      <p>Dein Vater schrieb, ein Schlüssel allein genüge nicht: <strong>Die drei Ströme müssen gleichzeitig klingen.</strong> Ihre Knoten liegen im <strong>Welkmoor</strong>, wo das Welken begann, im Kessel der <strong>Rabenklamm</strong> und im Steinkreis der <strong>Hügelgräber</strong>.</p>
      <p>Davor führt dich die Suche nach den ersten Erbauern in den <strong>Steinbruch Hallgrub</strong> – woher der Stein der Siegel kam – und zur <strong>Klause am Quelltopf</strong> des Wendelbachs, in der Ulrek gearbeitet hat.</p>
    `,
    landmarks: [
      { name: 'Steinbruch Hallgrub', desc: 'Woher der Stein der Siegel kam. Drei Inschriften der Erbauer.', tag: 'Ruine' },
      { name: 'Ulreks Klause', desc: 'Am Quelltopf des Wendelbachs – mit dem Schreibpult deines Vaters.', tag: 'Story' },
      { name: 'Knoten im Welkmoor', desc: 'Der erste Strom.', tag: 'Resonanzknoten' },
      { name: 'Knoten in der Rabenklamm', desc: 'Der zweite Strom.', tag: 'Resonanzknoten' },
      { name: 'Knoten unter den Hügelgräbern', desc: 'Der dritte Strom.', tag: 'Resonanzknoten' },
    ],
    en: {
      name: 'Welkmoor, Raven Gorge & The Barrows',
      subtitle: 'Where the blight began — the three nodes of the currents',
      realmLabel: '☀️ Overworld · Landmarks of the Wendelauen',
      dangerLevel: 'Level 8–14 · Loose Embers',
      climate: 'Bog mist, raven calls echoing through the gorge, wind across burial mounds',
      summary: 'Key expedition sites across the province: Hallgrub Quarry, Ulrek’s Hermitage at the spring basin, Welkmoor, Raven Gorge, and the Barrows — three of which hold the nodes that must sound together.',
      fullLore: `
        <p>Your father wrote that a single key is never enough: <strong>the three currents must resonate together.</strong> Their nodes rest in <strong>Welkmoor</strong> where the blight began, in the basin of <strong>Raven Gorge</strong>, and inside the stone ring of the <strong>Barrows</strong>.</p>
        <p>Before that, your search for the First Builders leads through <strong>Hallgrub Quarry</strong> — source of the seal stone — and to <strong>Ulrek’s Hermitage</strong> by the Wendelbach spring.</p>
      `,
      landmarks: [
        { name: 'Hallgrub Quarry', desc: 'Where the stone for the ancient seals was quarried. Holds three Builder inscriptions.', tag: 'Ruin' },
        { name: 'Ulrek’s Hermitage', desc: 'Beside the Wendelbach spring — holding your father’s writing desk.', tag: 'Story' },
        { name: 'Welkmoor Node', desc: 'The first resonance current.', tag: 'Resonance Node' },
        { name: 'Raven Gorge Node', desc: 'The second resonance current.', tag: 'Resonance Node' },
        { name: 'Barrows Node', desc: 'The third resonance current.', tag: 'Resonance Node' },
      ],
    },
    resourceFilter: (it) => it.civilization === 'oberwelt' && it.category === 'resources',
  },
  {
    id: 'stillfurt',
    name: 'Ordenshaus Stillfurt',
    subtitle: 'Ein Haus des Ordens der Stille',
    realm: 'oberwelt',
    realmLabel: '☀️ Oberwelt · An der Furt',
    dangerLevel: 'Stufe 14–20 (Orden der Stille)',
    weatherMode: 'sunlit_pollen',
    climate: 'Stille Kreuzgänge, Glockenlosigkeit, Stillsteine im Hof',
    heroImage: SHOT('stillfurt_0'),
    gallery: [],
    areas: ['stillfurt'],
    npcIds: ['brida', 'anselm', 'kaelen'],
    summary: 'Der Orden der Stille hütet die Siegel seit dem Bruch. In Stillfurt laden die Brüder Stillsteine, die das Siegel wieder schließen sollen – und im Register des Ordens fehlt ein Name.',
    fullLore: `
      <p>Die Kunde vom offenen Siegel verbreitet sich schnell. <strong>Brida Stillmann</strong>, Siegelhüterin des Ordens, kommt nach Hallstein; <strong>Prior Anselm Grauwald</strong> führt das Ordenshaus an der Furt.</p>
      <p>Der Orden will Vaelith wieder einschließen. Ob du ihn aufhältst, mit ihm verhandelst oder ihn überzeugst – im <strong>Stillschrein</strong> liegt das Register, und dort steht, was der Orden über die Frauen weiß, die vor dir kamen.</p>
    `,
    landmarks: [
      { name: 'Der Stillschrein', desc: 'Mit dem Register des Ordens.', tag: 'Story' },
      { name: 'Hof der Stillsteine', desc: 'Die Brüder laden hier die Steine, die das Siegel schließen sollen.', tag: 'Siedlung' },
    ],
    en: {
      name: 'Stillfurt Abbey',
      subtitle: 'Chapterhouse of the Order of Silence',
      realmLabel: '☀️ Overworld · By the Ford',
      dangerLevel: 'Level 14–20 (Order of Silence)',
      climate: 'Hushed cloisters, silent belfries, dampening stones lining the courtyard',
      summary: 'The Order of Silence has watched over the seals since the Fracture. At Stillfurt the brothers charge dampening stones meant to shut the seal again — yet a name is missing from their ledger.',
      fullLore: `
        <p>Word of the opened seal travels fast. <strong>Brida Stillmann</strong>, Seal-Keeper of the Order, arrives in Hallstein; <strong>Prior Anselm Grauwald</strong> commands the chapterhouse by the ford.</p>
        <p>The Order seeks to lock Vaelith away once more. Whether you oppose, negotiate, or persuade them, inside the <strong>Still-Shrine</strong> lies the ledger recording what the Order knows of those who came before you.</p>
      `,
      landmarks: [
        { name: 'The Still-Shrine', desc: 'Houses the guarded register of the Order of Silence.', tag: 'Story' },
        { name: 'Courtyard of Still-Stones', desc: 'Where the brothers charge stones designed to reseal the Weave.', tag: 'Settlement' },
      ],
    },
    resourceFilter: (it) => it.civilization === 'oberwelt' && it.category === 'tools',
  },
];

const ZONE_ALIAS = { hallstein: 'emberwatch', town: 'emberwatch', wendelauen: 'greyfields', uldrun: 'kaelor', unterwelt: 'kaelor', archiv: 'catacombs', station: 'ashthrone' };
export const findZone = (id) => VAELITH_WORLD_ZONES.find((z) => z.id === (ZONE_ALIAS[id] || id)) || VAELITH_WORLD_ZONES[0];

/** Returns a view of a zone localized to the active portal language. */
export function localizeZone(raw) {
  if (!raw) return raw;
  if (vaelithI18n.isEn() && raw.en) {
    return { ...raw, ...raw.en };
  }
  return raw;
}

export function questsOf(zone) {
  const set = new Set(zone.areas);
  return questCatalogue.getAll().filter((q) => {
    const objAreas = (q.objectives || []).map((o) => o.area).filter(Boolean);
    return objAreas.length ? objAreas.some((a) => set.has(a)) : set.has(q.area);
  });
}

function npcsOf(zone) {
  const all = npcCatalogue.getAll();
  if (zone.npcIds === '*') return all.filter((n) => !n.story);
  return zone.npcIds.map((id) => all.find((n) => n.id === id)).filter(Boolean);
}

export function renderWorldZoneSubpage(zoneId) {
  const rawZone = findZone(zoneId);
  const zone = localizeZone(rawZone);
  const gloc = vaelithI18n.gameLocale();
  const regionalQuests = questsOf(rawZone);
  const regionalNpcs = npcsOf(rawZone);
  const sampleItems = itemCatalogue.getAll(rawZone.resourceFilter).slice(0, 16);

  return `
    <div class="v-zone-subpage" id="v-zone-subpage-root" data-zone-id="${zone.id}">
      <section class="v-zone-hero" style="background-image: linear-gradient(180deg, rgba(13,12,11,0.45) 0%, rgba(13,12,11,0.96) 100%), url('${zone.heroImage}');">
        <canvas id="v-zone-weather-canvas" class="v-hero-weather-canvas"></canvas>
        <div class="v-zone-hero-content">
          <div class="v-wiki-breadcrumb">
            <button class="v-wiki-back-btn" onclick="window.vaelithPortal.navigateTo('world')">
              ${P('← Zurück zur Weltübersicht (The World)', '← Back to World Atlas (The World)')}
            </button>
            <span class="v-wiki-crumb-sep">/</span>
            <span class="v-wiki-crumb-curr">${zone.realmLabel}</span>
          </div>

          <div class="v-zone-badges">
            <span class="v-zone-badge-realm">${zone.realmLabel}</span>
            <span class="v-zone-badge-danger">⚔️ ${zone.dangerLevel}</span>
            <span class="v-zone-badge-climate">🌦️ ${P('Klima', 'Climate')}: ${zone.climate}</span>
          </div>

          <h1 class="v-zone-title">${zone.name}</h1>
          <p class="v-zone-subtitle">${zone.subtitle}</p>

          <div class="v-zone-switcher-bar">
            ${VAELITH_WORLD_ZONES.map((z) => {
              const lz = localizeZone(z);
              return `
                <button class="v-zone-switch-pill ${z.id === zone.id ? 'active' : ''}" onclick="window.vaelithPortal.openZonePage('${z.id}')">
                  ${lz.name.split(' & ')[0].split(', ')[0]}
                </button>`;
            }).join('')}
          </div>
        </div>
      </section>

      <div class="v-zone-nav-sticky">
        <div class="v-zone-nav-container">
          <div class="v-zone-tabs-list" id="v-zone-tabs-list">
            <button class="v-zone-tab-btn active" data-tab="all">🌐 ${P('Alle Bereiche', 'All Sections')}</button>
            <button class="v-zone-tab-btn" data-tab="lore">📖 ${P('Chronik & Geografie', 'Chronicle & Lore')}</button>
            <button class="v-zone-tab-btn" data-tab="landmarks">📍 ${P('Orte & Resonanzknoten', 'Landmarks & Nodes')} (${zone.landmarks.length})</button>
            <button class="v-zone-tab-btn" data-tab="quests">📜 ${P('Quests & Missionen', 'Quests & Missions')} (${regionalQuests.length})</button>
            <button class="v-zone-tab-btn" data-tab="resources">⚒️ ${P('Ressourcen & Ausrüstung', 'Resources & Gear')} (${sampleItems.length})</button>
            <button class="v-zone-tab-btn" data-tab="npcs">👥 ${P('Persönlichkeiten', 'Characters')} (${regionalNpcs.length})</button>
          </div>

          <div class="v-zone-search-box">
            <span class="v-zsb-icon">🔍</span>
            <input type="text" class="v-zone-search-input" id="v-zone-search-input" placeholder="${P('In dieser Region suchen...', 'Search this region...')}" oninput="window.vaelithPortal.filterZoneContent(this.value)" />
          </div>
        </div>
      </div>

      <div class="v-zone-body-container">
        <section class="v-zone-panel" data-panel="lore">
          <div class="v-zone-card">
            <div class="v-zone-card-head">
              <h2>📖 ${P('Chronik & Bedeutung der Region', 'Chronicle & Significance')}</h2>
              <span class="v-zone-badge-realm">${zone.realmLabel}</span>
            </div>
            <div class="v-zone-rich-lore">${zone.fullLore}</div>
            ${zone.gallery?.length ? `
              <div class="v-zone-gallery">
                ${zone.gallery.map((src) => `<a class="v-zone-gallery-shot" href="${src}" target="_blank" rel="noopener"><img src="${src}" alt="${zone.name}" loading="lazy"></a>`).join('')}
              </div>` : ''}
            <div class="v-zone-climate-box" style="margin-top:20px; padding:14px; background:rgba(0,0,0,0.3); border-radius:4px; border:1px solid rgba(212,184,121,0.2);">
              <div style="font-weight:700; color:var(--v-pale-gold); margin-bottom:4px;">🌦️ ${P('Klimatische Bedingungen & Äther-Resonanz:', 'Climate & Resonance Conditions:')}</div>
              <p style="margin:0; font-size:13.5px; color:var(--v-text-secondary);">${zone.climate}</p>
            </div>
          </div>
        </section>

        <section class="v-zone-panel" data-panel="landmarks">
          <div class="v-zone-card">
            <div class="v-zone-card-head">
              <h2>🏛️ ${P('Bedeutende Orte & Vaelith-Knotenpunkte', 'Landmarks & Vaelith Nodes')} (${zone.landmarks.length})</h2>
              <div class="v-zone-subcat-pills">
                <span class="v-zsp-pill active" onclick="window.vaelithPortal.filterLandmarkType('all')">${P('Alle', 'All')}</span>
                <span class="v-zsp-pill" onclick="window.vaelithPortal.filterLandmarkType('settlement')">${P('Siedlungen', 'Settlements')}</span>
                <span class="v-zsp-pill" onclick="window.vaelithPortal.filterLandmarkType('node')">${P('Resonanzknoten', 'Nodes')}</span>
                <span class="v-zsp-pill" onclick="window.vaelithPortal.filterLandmarkType('ruin')">${P('Ruinen', 'Ruins')}</span>
              </div>
            </div>
            <div class="v-zone-landmarks-grid" id="v-zone-landmarks-grid">
              ${zone.landmarks.map((lm, idx) => `
                <div class="v-zone-landmark-item" data-lm-idx="${idx}">
                  <h4>📍 ${lm.name}</h4>
                  <p>${lm.desc}</p>
                  <div style="display:flex; gap:8px; margin-top:10px;">
                    <span class="v-rlp-chip">${lm.tag || P('Ort', 'Site')}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </section>

        <section class="v-zone-panel" data-panel="quests">
          <div class="v-zone-card">
            <div class="v-zone-card-head">
              <h2>📜 ${P('Quests & Handlungsstränge', 'Quests & Storylines')} (${regionalQuests.length})</h2>
              <button class="v-btn v-btn-secondary v-btn-sm" onclick="window.vaelithPortal.openWikiSection('quests')">${P('Im Archiv öffnen →', 'Open in Archives →')}</button>
            </div>
            <div class="v-zone-quests-list" id="v-zone-quests-list">
              ${regionalQuests.length > 0 ? regionalQuests.map((q) => `
                <div class="v-zone-quest-row" onclick="window.vaelithPortal.openWikiQuest('${q.id}')">
                  <div>
                    <span class="v-wqc-act-badge">${P('Akt', 'Act')} ${q.act || 1}</span>
                    <span class="v-wqc-act-badge" style="opacity:.75">${q.kind === 'main' ? P('Hauptquest', 'Main Quest') : P('Nebenquest', 'Side Quest')}</span>
                    <strong class="v-zqr-title">${gloc.quests?.[q.id]?.title || questCatalogue.getTitle(q) || q.title}</strong>
                    <p class="v-zqr-desc">${gloc.quests?.[q.id]?.summary || questCatalogue.getSummary(q) || q.summary || ''}</p>
                  </div>
                  <span class="v-wic-inspect-link">${P('Details ansehen →', 'View Details →')}</span>
                </div>
              `).join('') : `
                <div style="padding:24px; text-align:center; color:var(--v-text-muted);">${P('In dieser Region liegen aktuell keine Hauptquests.', 'There are currently no main quests recorded in this region.')}</div>
              `}
            </div>
          </div>
        </section>

        <section class="v-zone-panel" data-panel="resources">
          <div class="v-zone-card">
            <div class="v-zone-card-head">
              <h2>⚒️ ${P('Regionale Ressourcen, Beute & Artefakte', 'Regional Resources, Loot & Artifacts')} (${sampleItems.length})</h2>
              <button class="v-btn v-btn-secondary v-btn-sm" onclick="window.vaelithPortal.openWikiSection('items')">${P('Item-Katalog öffnen →', 'Open Item Codex →')}</button>
            </div>
            <div class="v-zone-items-mini-grid" id="v-zone-items-grid">
              ${sampleItems.map((it) => `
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

        <section class="v-zone-panel" data-panel="npcs">
          <div class="v-zone-card">
            <div class="v-zone-card-head">
              <h2>👥 ${P('Ansässige Persönlichkeiten & Fraktionen', 'Notable Residents & Factions')} (${regionalNpcs.length})</h2>
              <button class="v-btn v-btn-secondary v-btn-sm" onclick="window.vaelithPortal.openWikiSection('npcs')">${P('Alle NPCs im Wiki →', 'All NPCs in Wiki →')}</button>
            </div>
            <div class="v-zone-npcs-list" id="v-zone-npcs-list">
              ${regionalNpcs.map((n) => `
                <div class="v-zone-npc-row" onclick="window.vaelithPortal.openWikiSection('npcs', '${n.name.replace(/'/g, '')}')">
                  <span class="v-znr-avatar">${n.gender === 'female' ? '🧝‍♀️' : '🧙‍♂️'}</span>
                  <div>
                    <strong class="v-znr-name">${n.name}</strong>
                    <span>${n.jobTitle || n.title}${n.story ? ` · ${P('Hauptgeschichte', 'Main Story')}` : ` · ${n.workSpot?.label || 'Hallstein'}`}</span>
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
