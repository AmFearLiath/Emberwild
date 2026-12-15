/**
 * ============================================================================
 * EMBERWILD CENTRAL NPC CATALOGUE & HALLSTEIN LIVING MINDS REGISTRY
 * ============================================================================
 * Vollständiger Kern-Katalog aller Hallstein-Bewohner & Story-Figuren (Namen und Titel aus data/text/dialogue.js)
 * inklusive Stammdaten, dynamischer 3D-Arbeitsplatz-Sockets, 5-Achsen-Persönlichkeit,
 * Angewohnheiten, Berufs-Ablaufketten (Task-Chains), Vorlieben, Dorf-Beziehungen,
 * Quest-Verknüpfungen und Live-Synchronisation zwischen Admin-Panel, Spiel & Portal.
 * ============================================================================
 */

import { G } from '../G.js';
import { questCatalogue } from './questCatalogue.js';
import { NPC_PERSONALITIES, TASK_CHAINS, setPersonalityOverride } from '../../npcs/npcProfiles.js';
import { npcSocial } from '../../npcs/npcSocial.js';
import { NPCS as GAME_NPCS } from '../../data/text/dialogue.js';

const STORAGE_KEY = 'emberwild_custom_npcs_v2';
const LEGACY_STORAGE_KEY = 'emberwild_custom_npcs_v1';

/** Helper to enrich a base NPC entry with Living Minds personality, habit, chain & ties. */
function makeResident(def) {
  const p = NPC_PERSONALITIES[def.id] || {};
  return {
    gender: 'male',
    age: 34,
    civilization: 'crown',
    voice: 'gruff',
    workMode: 'work',
    spawnPoint: def.workSpot ? { ...def.workSpot } : { x: 0, z: 0, rot: 0, label: 'Hallstein Platz' },
    despawnPoint: { x: -25, z: 21, rot: 180, label: 'Wohnhaus an der Wohngasse' },
    altSpots: [],
    barks: [],
    ...def,
    socketId: def.socketId || '',
    personality: {
      diligence: p.diligence ?? 75,
      sociability: p.sociability ?? 60,
      curiosity: p.curiosity ?? 60,
      courage: p.courage ?? 70,
      chronotype: p.chronotype || 'balanced',
      ...(def.personality || {}),
    },
    habit: def.habit || p.habit || 'Geht fleißig dem Tagwerk in Hallstein nach.',
    chainId: def.chainId !== undefined ? def.chainId : (p.chainId || ''),
    eveningPoi: def.eveningPoi || p.eveningPoi || 'campfire_s',
    lovedGifts: def.lovedGifts || p.lovedGifts || ['warm_ale'],
    likedGifts: def.likedGifts || p.likedGifts || ['herb_pouch'],
    ties: Array.isArray(def.ties) ? def.ties : [],
  };
}

/** Name und Titel so, wie das Spiel sie zeigt (data/text/dialogue.js). Der Katalog ergänzt nur Profil, Plätze und Bindungen. */
function fromGame(def) {
  const g = GAME_NPCS[def.id];
  return g ? { ...def, name: g.name, title: g.title } : def;
}

// Alle Hallstein-Bewohner & Story-Figuren mit kalibrierten Arbeitsplätzen & Living-Minds-Profilen
export const DEFAULT_NPCS = [
  makeResident({
    id: 'bram', name: 'Hauptmann Oswin Hagen', title: 'Torhauptmann von Hallstein', gender: 'male', age: 48, civilization: 'crown', voice: 'gruff',
    jobId: 'guard_captain', jobTitle: 'Wachkommandant', workMode: 'patrol', socketId: 'north_gate',
    lore: 'Steht seit zwanzig Jahren am Tor von Hallstein und zählt jeden Abend die Leute hinter den Mauern. Verriegelt das Tor, als die Welklinge kommen – und vertraut nur jenen, die Taten folgen lassen.',
    workSpot: { x: 3.4, z: -39.2, rot: -60, label: 'Nordtor-Wachposten' },
    despawnPoint: { x: -11.5, z: -34.0, rot: 0, label: 'Nordtor-Bastion' },
    altSpots: [
      { id: 'bram_west', type: 'inspection', name: 'Westliche Torwache', x: -3.4, z: -38.8, rot: 65 },
      { id: 'bram_board', type: 'inspection', name: 'Schwarzes Brett', x: 4.3, z: -14.4, rot: 165 },
    ],
    barks: ['Haltet die Klingen scharf, die Wendelauen schlafen nie.', 'Zwanzig Jahre stehe ich an diesem Tor. Zum ersten Mal möchte ich es aufmachen.'],
    ties: [{ npcId: 'torin', affinity: 62, label: 'Schildbrüder' }, { npcId: 'lys', affinity: 55, label: 'Schützling' }],
  }),
  makeResident({
    id: 'aldric', name: 'Hedda Brunnhart', title: 'Großschmiedemeisterin & Waffenmeisterin', gender: 'female', age: 46, civilization: 'crown', voice: 'low',
    jobId: 'blacksmith', jobTitle: 'Erzschmiedin', workMode: 'work', socketId: 'anvil',
    lore: 'Meisterin des Glutstahls. Ihre dreistationige Runen-Schmiede im Westviertel von Hallstein erlosch selbst in den dunkelsten Nächten nicht.',
    workSpot: { x: -22.5, z: 0.0, rot: -90, label: 'Schmiede-Amboss (Mitte)' },
    altSpots: [
      { id: 'aldric_grind', type: 'grindstone', name: 'Schleifstein & Waffenregal', x: -22.6, z: 2.65, rot: -90 },
      { id: 'aldric_bellows', type: 'anvil', name: 'Schmelzofen & Blasebalg', x: -22.6, z: -2.85, rot: -90 },
    ],
    barks: ['Glühender Stahl verlangt ruhige Schläge!', 'Bringt mir reines Erz, und ich schmiede euch Legenden.'],
    ties: [{ npcId: 'darin', affinity: 58, label: 'Meisterin & Geselle' }, { npcId: 'mirela', affinity: 38, label: 'Geschäftspartner' }],
  }),
  makeResident({
    id: 'oda', name: 'Maren Lichtweg', title: 'Heilerin, Freundin Aleits', gender: 'female', age: 44, civilization: 'crown', voice: 'soft',
    jobId: 'healer', jobTitle: 'Heilerin', workMode: 'work', socketId: 'healer_hut',
    lore: 'Aleits engste Freundin und die Heilerin von Hallstein. Erkennt den Kristallsplitter deiner Mutter sofort, schickt dich zum Klangturm und hütet Kräutertische, Elixier-Rezepte und die alte Kunst der Prägung.',
    workSpot: { x: 15.6, z: -15.6, rot: 10, label: 'Heiler-Altar' },
    altSpots: [
      { id: 'oda_herbs', type: 'bush', name: 'Kräutertisch an der Hütte', x: 13.8, z: -16.4, rot: -135 },
      { id: 'oda_garden', type: 'bush', name: 'Kräuterbeet', x: 12.2, z: -17.2, rot: -90 },
    ],
    barks: ['Ruh dich aus, Kind. Uldrun wartet seit vierhundert Jahren. Es wartet auch noch einen Abend.', 'Frische Silbermoose lindern jeden Glutbrand.'],
    ties: [{ npcId: 'senna', affinity: 66, label: 'Kräuterschwestern' }, { npcId: 'hesk', affinity: 54, label: 'Alte Weggefährten' }],
  }),
  makeResident({
    id: 'mirela', name: 'Tamsin Weel', title: 'Fernhändlerin & Reliquienjägerin', gender: 'female', age: 34, civilization: 'both', voice: 'sly',
    jobId: 'merchant', jobTitle: 'Handelsherrin', workMode: 'work', socketId: 'market_stall',
    lore: 'Reist zwischen Hallstein und den alten Handelswegen. Zahlt gutes Gold für Artefakte und kennt die Preise jeder Provinz.',
    workSpot: { x: 14.2, z: -6.7, rot: 20, label: 'Marktstand am Platz' },
    altSpots: [
      { id: 'mirela_cart', type: 'chest', name: 'Handelskarren', x: 21.7, z: -5.5, rot: 82 },
      { id: 'mirela_crates', type: 'chest', name: 'Vorratskisten', x: 13.8, z: -9.5, rot: 90 },
    ],
    barks: ['Alles hat seinen Preis in Emberwild. Wirklich alles.', 'Hübsche Fundstücke aus den Wendelauen? Lasst mich sehen!'],
    ties: [{ npcId: 'balin', affinity: 46, label: 'Handelsfreunde' }, { npcId: 'aldric', affinity: 38, label: 'Geschäftspartner' }],
  }),
  makeResident({
    id: 'darin', name: 'Darin Eisenarm', title: 'Schmiedegeselle & Zeugwart', gender: 'male', age: 26, civilization: 'crown', voice: 'gruff',
    jobId: 'blacksmith', jobTitle: 'Schmiedegeselle', workMode: 'work', socketId: 'forge_wood',
    lore: 'Heddas treuer Geselle an Blasebalg und Schleifstein. Träumt davon, eines Tages eine eigene Runenklinge zu schmieden.',
    workSpot: { x: -22.6, z: -2.85, rot: -90, label: 'Schmelzofen & Blasebalg' },
    barks: ['Die Blasebälge schnaufen kräftig!', 'Unter Heddas Anleitung lerne ich jeden Tag dazu.'],
    ties: [{ npcId: 'aldric', affinity: 58, label: 'Meisterin & Geselle' }],
  }),
  makeResident({
    id: 'kael', name: 'Kael', title: 'Holzfäller & Zimmermann', gender: 'male', age: 33, civilization: 'crown', voice: 'gruff',
    jobId: 'woodcutter', jobTitle: 'Zimmermann', workMode: 'work', socketId: 'building_lumber_mill',
    lore: 'Führt das Sägewerk im Nordwesten Hallsteins und liefert trockene Eichenbalken für Dächer, Wehrgänge und Häuser.',
    workSpot: { x: -25.1, z: -28.1, rot: -135, label: 'Sägewerk-Werkbank' },
    barks: ['Saubere Schnitte für stabile Dächer und Palisaden.', 'Gutes Holz will sauber gestapelt sein.'],
    ties: [{ npcId: 'tobin', affinity: 44, label: 'Holz- & Feuerkameraden' }],
  }),
  makeResident({
    id: 'boran', name: 'Boran Felsbrecher', title: 'Steinbrecher & Tiefenbergmann', gender: 'male', age: 44, civilization: 'unterwelt', voice: 'gruff',
    jobId: 'miner', jobTitle: 'Bergmann', workMode: 'work', socketId: 'building_mason_guild',
    lore: 'Raubeiniger Steinbrecher mit unfehlbarem Gespür für Erzadern. Geraten regelmäßig mit dem pingeligen Meister Voran aneinander.',
    workSpot: { x: -24.5, z: -11.5, rot: -135, label: 'Steinmetz-Werkbank' },
    barks: ['Der Granit hier ist hart wie Zwergenstolz.', 'Meister Voran redet zu viel – der Meißel entscheidet!'],
    ties: [{ npcId: 'voran', affinity: -18, label: 'Handwerks-Rivalen' }],
  }),
  makeResident({
    id: 'voran', name: 'Meister Voran', title: 'Meister-Steinmetz & Festungsarchitekt', gender: 'male', age: 55, civilization: 'crown', voice: 'low',
    jobId: 'stonemason', jobTitle: 'Festungsarchitekt', workMode: 'work', socketId: 'mason_yard',
    lore: 'Einst Chefarchitekt der Zitadelle Hallstein. Vermisst jeden Quader auf den Millimeter und achtet streng auf saubere Statik.',
    workSpot: { x: -24.5, z: -11.5, rot: -135, label: 'Steinmetz-Werkplatz' },
    barks: ['Ein Fundament aus Granit hält tausend Jahre!', 'Boran schlägt zu grob – der Winkel muss stimmen!'],
    ties: [{ npcId: 'boran', affinity: -18, label: 'Handwerks-Rivalen' }],
  }),
  makeResident({
    id: 'senna', name: 'Senna', title: 'Hain-Hüterin & Kräuterkundige', gender: 'female', age: 27, civilization: 'vaelith', voice: 'soft',
    jobId: 'gatherer', jobTitle: 'Hain-Hüterin', workMode: 'work', socketId: 'building_druid_sanctuary',
    lore: 'Hütet das Druiden-Gewächshaus im Nordosten und spürt die lebendige Resonanz der geheilten Haine.',
    workSpot: { x: 23.0, z: -19.0, rot: 135, label: 'Druiden-Gewächshaus' },
    barks: ['Hört ihr, wie die Erde unter dem Glasdach wieder atmet?', 'Jeder Keim trägt neue Hoffnung für Hallstein.'],
    ties: [{ npcId: 'oda', affinity: 66, label: 'Kräuterschwestern' }, { npcId: 'lyra', affinity: 50, label: 'Alchemie-Vertraute' }],
  }),
  makeResident({
    id: 'garrick', name: 'Garrick', title: 'Stallmeister & Tierhüter', gender: 'male', age: 38, civilization: 'crown', voice: 'low',
    jobId: 'beastmaster', jobTitle: 'Stallmeister', workMode: 'work', socketId: 'building_royal_stables',
    lore: 'Versteht Pferde, Wölfe und wilde Reittiere besser als die meisten Menschen. Führt das Königliche Gestüt im Südosten.',
    workSpot: { x: 28.5, z: 11.0, rot: 0, label: 'Gestüt-Eingang & Striegelplatz' },
    barks: ['Tiere spüren ein ruhiges Herz sofort.', 'Frisches Heu und weite Koppeln machen edle Rösser!'],
    ties: [{ npcId: 'theron', affinity: 56, label: 'Bestienmeister-Bund' }, { npcId: 'lys', affinity: 52, label: 'Pferde-Liebling' }],
  }),
  makeResident({
    id: 'balin', name: 'Balin', title: 'Schankwirt & Braumeister', gender: 'male', age: 45, civilization: 'crown', voice: 'gruff',
    jobId: 'merchant', jobTitle: 'Schankwirt', workMode: 'work', socketId: 'building_grand_tavern',
    lore: 'Herz und Ohr des „Goldenen Funken“. Kein Gerücht verlässt Hallstein, ohne zuvor über Balins Tresen gegangen zu sein.',
    workSpot: { x: 22.5, z: -4.0, rot: 90, label: 'Tavernen-Tresen' },
    barks: ['Kommt rein ans Feuer – der Glut-Met ist frisch gezapft!', 'Bei einem warmen Becher lösen sich selbst die schwersten Zungen.'],
    ties: [{ npcId: 'elise', affinity: 72, label: 'Tavernen-Gefährten' }, { npcId: 'mirela', affinity: 46, label: 'Handelsfreunde' }],
  }),
  makeResident({
    id: 'elise', name: 'Elise', title: 'Schankmaid & Herbergsmutter', gender: 'female', age: 30, civilization: 'crown', voice: 'soft',
    jobId: 'merchant', jobTitle: 'Herbergsmutter', workMode: 'work', socketId: 'tavern_porch',
    lore: 'Sorgt mit heißem Eintopf, klugen Worten und ansteckender Wärme dafür, dass niemand am Ratsfeuer einsam bleibt.',
    workSpot: { x: 21.5, z: -2.5, rot: -90, label: 'Tavernen-Veranda' },
    barks: ['Nehmt euch noch eine Kelle Eintopf, die Nacht wird kühl!', 'Wenn alle zusammenrücken, verliert die Dunkelheit ihren Schrecken.'],
    ties: [{ npcId: 'balin', affinity: 72, label: 'Tavernen-Gefährten' }],
  }),
  makeResident({
    id: 'torin', name: 'Torin', title: 'Schildwache der Nordtor-Bastion', gender: 'male', age: 29, civilization: 'crown', voice: 'gruff',
    jobId: 'guard_captain', jobTitle: 'Schildwache', workMode: 'patrol', socketId: 'building_watch_bastion',
    lore: 'Einst als „der Gestolperte“ verspottet, hält Torin heute standhaft die Wache an der Nordtor-Bastion an Hauptmann Brams Seite.',
    workSpot: { x: -11.5, z: -34.0, rot: -68, label: 'Bastion-Wachposten' },
    barks: ['Schild hoch, Blick auf den Horizont!', 'Auf unsere Schicht kann sich Hauptmann Bram verlassen.'],
    ties: [{ npcId: 'bram', affinity: 62, label: 'Schildbrüder' }],
  }),
  makeResident({
    id: 'gerwin', name: 'Bauer Gerwin', title: 'Gutsverwalter & Kornbauer', gender: 'male', age: 49, civilization: 'crown', voice: 'low',
    jobId: 'farmer', jobTitle: 'Kornbauer', workMode: 'work', socketId: 'building_ember_farm',
    lore: 'Bewirtschaftet den Ember-Gutshof im Südosten und liest das Wetter zuverlässiger als jeder Gelehrte aus den Wolken.',
    workSpot: { x: 26.2, z: 30.6, rot: 58, label: 'Kornhof-Feldstation' },
    barks: ['Die Ähren stehen voll im Licht – gute Ernte voraus!', 'Ein voller Kornspeicher ist die beste Mauer gegen den Winter.'],
    ties: [{ npcId: 'martha', affinity: 76, label: 'Gutshof-Partner' }, { npcId: 'veda', affinity: 48, label: 'Ernte-Nachbarn' }],
  }),
  makeResident({
    id: 'martha', name: 'Bäuerin Martha', title: 'Viehhirtin & Tierpflegerin', gender: 'female', age: 43, civilization: 'crown', voice: 'soft',
    jobId: 'farmer', jobTitle: 'Viehhirtin', workMode: 'work', socketId: 'farm_paddock',
    lore: 'Kümmert sich mit ruhiger Hand um Kühe, Schafe und Schweine am Gutshof und backt das beste Brot der Siedlung.',
    workSpot: { x: 24.4, z: 32.8, rot: 77, label: 'Viehgehege am Gutshof' },
    barks: ['Satte Tiere, ruhiger Hof.', 'Habt ihr heute schon ein warmes Stück Brot gegessen?'],
    ties: [{ npcId: 'gerwin', affinity: 76, label: 'Gutshof-Partner' }],
  }),
  makeResident({
    id: 'veda', name: 'Veda Grünfinger', title: 'Meister-Pflanzerin & Pomologin', gender: 'female', age: 36, civilization: 'vaelith', voice: 'soft',
    jobId: 'gatherer', jobTitle: 'Meister-Pflanzerin', workMode: 'work', socketId: 'building_ember_plantation',
    lore: 'Zieht an den sonnigen Süd-Spalieren süße Beeren, Obst und edle Würzkräuter für Küche und Alchemie.',
    workSpot: { x: 10.0, z: 30.5, rot: 53, label: 'Plantage-Gartenstation' },
    barks: ['Ein sauberer Schnitt verdoppelt die nächste Ernte!', 'Die Beeren sind heute so süß wie selten.'],
    ties: [{ npcId: 'gerwin', affinity: 48, label: 'Ernte-Nachbarn' }],
  }),
  makeResident({
    id: 'tobin', name: 'Jorin', title: 'Bauer', gender: 'male', age: 38, civilization: 'crown', voice: 'worried',
    jobId: 'woodcutter', jobTitle: 'Bauer & Dorfhelfer', workMode: 'wander', socketId: 'woodpile_sq',
    lore: 'Bauer aus den Wendelauen und Vater der kleinen Ilka. Packt in Hallstein überall mit an – und bittet dich, seine Tochter vom alten Markhof heimzuholen, als die Welklinge kommen.',
    workSpot: { x: -3.6, z: -1.6, rot: -116, label: 'Holzplatz am Feuer' },
    barks: ['Immer genug Scheite fürs Ratsfeuer!', 'Ich kann nicht kämpfen. Ich kann nur bitten.'],
    ties: [{ npcId: 'kael', affinity: 44, label: 'Holz- & Feuerkameraden' }],
  }),
  makeResident({
    id: 'hesk', name: 'Gerlach', title: 'Alter Gelehrter', gender: 'male', age: 68, civilization: 'crown', voice: 'old',
    jobId: 'elder', jobTitle: 'Gelehrter', workMode: 'wander', socketId: 'notice_board',
    lore: 'Alter Gelehrter mit der größten Karte von Hallstein. Verbindet die Mulden der Steinmetze zu Spuren, liest Geflechtrisse wie Schrift und erinnert sich an die Zeit vor den ersten Verwerfungen.',
    workSpot: { x: 4.3, z: -14.4, rot: 165, label: 'Schwarzes Brett' },
    barks: ['Hallstein hat schon schlimmere Stürme überdauert.', 'Wer seine Wurzeln kennt, verliert im Nebel nicht den Weg.'],
    ties: [{ npcId: 'elena', affinity: 64, label: 'Chronisten-Gefährten' }, { npcId: 'oda', affinity: 54, label: 'Alte Weggefährten' }],
  }),
  makeResident({
    id: 'lys', name: 'Pim', title: 'Kind aus Hallstein', gender: 'female', age: 10, civilization: 'crown', voice: 'child',
    jobId: 'elder', jobTitle: 'Entdeckerin', workMode: 'wander', socketId: 'campfire_n',
    lore: 'Stets dort zu finden, wo Funken fliegen, ein Reittier ankommt oder ein neuer Held durch das Tor reitet.',
    workSpot: { x: -0.2, z: -0.4, rot: 0, label: 'Lagerfeuer (Nord)' },
    barks: ['Boah, hast du gesehen wie hoch die Funken geflogen sind?!', 'Wenn ich groß bin, kämpfe ich auch gegen Verwerfungen. Gegen kleinere.'],
    ties: [{ npcId: 'bram', affinity: 55, label: 'Vorbild' }, { npcId: 'aldric', affinity: 48, label: 'Funken-Staunen' }, { npcId: 'garrick', affinity: 52, label: 'Pferde-Freund' }],
  }),
  makeResident({
    id: 'wren', name: 'Ilka', title: 'Jorins Tochter', gender: 'female', age: 9, civilization: 'crown', voice: 'child',
    jobId: 'elder', jobTitle: 'Dorfkind', workMode: 'wander', socketId: 'waypoint',
    lore: 'Jorins Tochter. Schleicht sich in der Dämmerung zum alten Markhof, um das Tuch ihrer Mutter zu holen – und summt seitdem am Feuer das Lied, das ihre Mutter immer sang.',
    workSpot: { x: 1.5, z: 12.3, rot: -52, label: 'Runen-Station' },
    barks: ['Papa sagt, ich soll nicht mit Fremden reden. Du bist nicht fremd. Oder?', 'Ich summe manchmal, damit das Feuer sich erinnert.'],
    ties: [{ npcId: 'tobin', affinity: 80, label: 'Vater & Tochter' }, { npcId: 'lys', affinity: 60, label: 'Spielgefährten' }],
  }),
  makeResident({
    id: 'lyra', name: 'Lyra Nachtschatten', title: 'Erz-Alchemistin & Botanikerin', gender: 'female', age: 35, civilization: 'vaelith', voice: 'mystic',
    jobId: 'gatherer', jobTitle: 'Erz-Alchemistin', workMode: 'work', socketId: 'greenhouse',
    lore: 'Erforschet bei Mondschein leuchtende Essenzen und Mutagene im Alchemie-Flügel des Gewächshauses.',
    workSpot: { x: 23.5, z: -17.5, rot: -68, label: 'Alchemie-Gewächshaus' },
    barks: ['Bei Nacht entfalten die Sporen ihre reinste Resonanz.', 'Ein einziger Tropfen genügt – wenn man ihn richtig destilliert.'],
    ties: [{ npcId: 'senna', affinity: 50, label: 'Alchemie-Vertraute' }],
  }),
  makeResident({
    id: 'theron', name: 'Theron Eisenfaust', title: 'Groß-Bestienmeister', gender: 'male', age: 42, civilization: 'crown', voice: 'low',
    jobId: 'beastmaster', jobTitle: 'Groß-Bestienmeister', workMode: 'work', socketId: 'south_pasture',
    lore: 'Ausbilder wilder Begleiter und Reittiere. Erkennt sofort, welche genetische Linie in einer gezähmten Kreatur schlummert.',
    workSpot: { x: 22.0, z: 22.0, rot: 180, label: 'Süd-Weide & Koppel' },
    barks: ['Kraft ohne Disziplin ist blind – ein gutes Reittier vertraut seinem Reiter!', 'Zeig mir dein Tier, und ich sage dir, wozu es fähig ist.'],
    ties: [{ npcId: 'garrick', affinity: 56, label: 'Bestienmeister-Bund' }],
  }),
  makeResident({
    id: 'kaelen', name: 'Kaelen', title: 'Glutpfleger, einst Novize des Ordens der Stille', gender: 'male', age: 39, civilization: 'vaelith', voice: 'mystic',
    jobId: 'blacksmith', jobTitle: 'Flammen-Akolyth', workMode: 'work', socketId: 'weapon_rack',
    lore: 'Einst Novize des Ordens der Stille, heute Hüter der Glut in Heddas Schmiede. Kennt das Register am Stillschrein – und die Wahrheit über die Kinder, die der Orden „verwahrt“ hat.',
    workSpot: { x: -22.6, z: 2.65, rot: -90, label: 'Schleifstein & Waffenregal' },
    barks: ['Die Runen summen im Takt der Esse.', 'Stahl und Geflecht sind zwei Seiten derselben Flamme.'],
    ties: [{ npcId: 'aldric', affinity: 42, label: 'Hüter der Esse' }],
  }),
  makeResident({
    id: 'elena', name: 'Elena von Hallstein', title: 'Glockenhüterin & Chronistin', gender: 'female', age: 31, civilization: 'crown', voice: 'soft',
    jobId: 'chronicler', jobTitle: 'Chronistin', workMode: 'idle', socketId: 'monument_plaza',
    lore: 'Hütet die Chroniken der Krone und verzeichnet die Helden, Bündnisse und großen Ereignisse von Hallstein und den Wendelauen.',
    workSpot: { x: 0.0, z: 21.8, rot: 0, label: 'Monument des Ordens' },
    barks: ['Jede Tat wird in den Pergamenten der Krone festgehalten.', 'Solange die Glocke läutet, schwindet die Finsternis.'],
    ties: [{ npcId: 'hesk', affinity: 64, label: 'Chronisten-Gefährten' }, { npcId: 'oda', affinity: 52, label: 'Ordensschwestern' }],
  }),

  // ── Story-Figuren: erscheinen in Quest-Szenen (quests/worldQuests.js, act2.js, storyProps.js), nicht im Tagesablauf ──
  makeResident({
    id: 'aleit', name: 'Aleit', title: 'Kräuterkundige, deine Mutter', gender: 'female', age: 47, civilization: 'crown', voice: 'soft',
    jobId: 'story', jobTitle: 'Kräuterkundige', workMode: 'idle', story: true, chainId: null,
    lore: 'Deine Mutter. Gibt dir am Sterbebett den Kristallsplitter deines Vaters, gefasst in Holz aus ihrem Garten, und verrät dir, wer er war: einer von unten, aus Uldrun.',
    workSpot: { x: 0, z: 0, rot: 0, label: 'Bank vor der Kräuterhütte' },
    barks: ['Geh zum Turm, der von selbst läutet. Maren in Hallstein weiß, welchen ich meine.'],
    ties: [{ npcId: 'oda', affinity: 90, label: 'Engste Freundinnen' }],
  }),
  makeResident({
    id: 'vaelith', name: 'Vaelith', title: 'Der Wanderer, befreit', gender: 'male', age: 400, civilization: 'vaelith', voice: 'soft',
    jobId: 'story', jobTitle: 'Der Wanderer', workMode: 'idle', story: true, chainId: null,
    lore: 'Ein Fremder mit hellen Augen, der an Orten wartet, an denen die Welt dünn geworden ist. Vor vierhundert Jahren zerbrach er die Welt – heute bindet er sich mit einem Schwur am Siegel.',
    workSpot: { x: 0, z: 0, rot: 0, label: 'Klangturm, stille Station & Ahnenhain' },
    barks: ['Dein Splitter wird warm, wenn ich spreche. Merk dir das. Nicht jeder Wärme ist zu trauen, auch meiner nicht.'],
    ties: [],
  }),
  makeResident({
    id: 'brida', name: 'Brida Stillmann', title: 'Siegelhüterin des Ordens der Stille', gender: 'female', age: 39, civilization: 'crown', voice: 'low',
    jobId: 'story', jobTitle: 'Siegelhüterin', workMode: 'idle', story: true, chainId: null,
    lore: 'Siegelhüterin des Ordens der Stille. Kommt nicht, um zu drohen, sondern um zu bitten: Der Splitter soll zurück, damit das Siegel im Ahnenhain wieder schläft.',
    workSpot: { x: 0, z: 0, rot: 0, label: 'Ahnenhain, Wendelauen' },
    barks: ['In Stillfurt laden unsere Brüder bereits die Stillsteine.'],
    ties: [{ npcId: 'anselm', affinity: 70, label: 'Prior & Siegelhüterin' }],
  }),
  makeResident({
    id: 'anselm', name: 'Prior Anselm Grauwald', title: 'Prior des Ordens der Stille', gender: 'male', age: 71, civilization: 'crown', voice: 'old',
    jobId: 'story', jobTitle: 'Prior', workMode: 'idle', story: true, chainId: null,
    lore: 'Prior des Ordens der Stille im Ordenshaus Stillfurt. Hat sein Leben lang Siegel gehütet, ohne zu fragen, was hinter ihnen atmet – und wollte die Station verstummen lassen.',
    workSpot: { x: 0, z: 0, rot: 0, label: 'Ordenshaus Stillfurt' },
    barks: ['Ein Wort, das man hören kann, wenn es bricht.'],
    ties: [{ npcId: 'brida', affinity: 70, label: 'Prior & Siegelhüterin' }, { npcId: 'kaelen', affinity: -20, label: 'Abtrünniger Novize' }],
  }),
  makeResident({
    id: 'varek', name: 'Hauptmann Varek', title: 'Expeditionsleiter & Kommandant', gender: 'male', age: 45, civilization: 'crown', voice: 'gruff',
    jobId: 'guard_captain', jobTitle: 'Expeditionsleiter', workMode: 'idle', story: true, chainId: null,
    lore: 'Führt die Garnison der Provinzen. Steht im Feldlager der Provinz-Zonen und leitet mit Torin Ausfälle gegen die Glutbrut.',
    workSpot: { x: 0, z: 0, rot: 0, label: 'Feldlager der Provinz' },
    barks: ['Garnison, Formation halten!'],
    ties: [{ npcId: 'torin', affinity: 50, label: 'Waffenbrüder' }],
  }),
].map(fromGame);

export class NpcCatalogue {
  constructor() {
    this._npcs = new Map();
    this._load();
  }

  _load() {
    let savedList = null;
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) savedList = parsed;
        }
      }
    } catch (e) {
      console.warn('[NpcCatalogue] Fallback to default NPCs due to parse error:', e);
    }

    this._npcs.clear();
    // 1. Seed all default Hallstein residents and story figures with full Living Minds profiles
    for (const def of DEFAULT_NPCS) {
      this._npcs.set(def.id, JSON.parse(JSON.stringify(def)));
    }
    // 2. Merge saved admin customizations cleanly (preserving new Living Minds fields if absent)
    if (savedList) {
      for (const custom of savedList) {
        if (!custom?.id) continue;
        const base = this._npcs.get(custom.id);
        // _save() legt immer die ganze Liste ab: Einträge ohne lastModified wurden nie im Editor geändert und sind nur
        // eine alte Abschrift der Vorgaben. Sie dürfen neue Namen und Texte aus dem Spiel nicht überdecken (Maren hieß dort noch „Oda“).
        if (base && !custom.lastModified) continue;
        const merged = base
          ? {
              ...base,
              ...custom,
              personality: { ...base.personality, ...(custom.personality || {}) },
              habit: custom.habit || base.habit,
              chainId: custom.chainId !== undefined ? custom.chainId : base.chainId,
              eveningPoi: custom.eveningPoi || base.eveningPoi,
              lovedGifts: Array.isArray(custom.lovedGifts) && custom.lovedGifts.length ? custom.lovedGifts : base.lovedGifts,
              likedGifts: Array.isArray(custom.likedGifts) ? custom.likedGifts : base.likedGifts,
              ties: Array.isArray(custom.ties) && custom.ties.length ? custom.ties : base.ties,
              socketId: custom.socketId || base.socketId,
            }
          : makeResident(custom);
        this._npcs.set(custom.id, merged);
      }
    }

    // Propagate runtime overrides to Living Minds engine immediately
    for (const npc of this._npcs.values()) {
      setPersonalityOverride(npc.id, npc);
      if (Array.isArray(npc.ties) && npc.ties.length) npcSocial.applyCatalogueTies(npc);
    }
  }

  _save() {
    try {
      if (typeof localStorage !== 'undefined') {
        const arr = Array.from(this._npcs.values());
        localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
      }
    } catch (e) {
      console.warn('[NpcCatalogue] Could not save to localStorage:', e);
    }
  }

  getAll() {
    return Array.from(this._npcs.values());
  }

  get(id) {
    if (!id) return null;
    return this._npcs.get(id) || null;
  }

  saveNpc(npcData) {
    if (!npcData || !npcData.id) return { success: false, error: 'Keine gültige NPC-ID angegeben.' };
    const cleanId = String(npcData.id).trim().replace(/[^a-zA-Z0-9_-]/g, '');
    const toSave = makeResident({
      ...npcData,
      id: cleanId,
      name: npcData.name || cleanId,
      age: parseInt(npcData.age, 10) || 30,
      lastModified: Date.now(),
    });

    this._npcs.set(cleanId, toSave);
    this._save();

    // Live sync into running Hallstein Living Minds AI & Social Graph
    setPersonalityOverride(cleanId, toSave);
    npcSocial.applyCatalogueTies(toSave);
    const liveNpc = G.npcs?.get?.(cleanId);
    if (liveNpc) {
      liveNpc.name = toSave.name;
      liveNpc.title = toSave.jobTitle || toSave.title;
      if (liveNpc.ai) {
        liveNpc.ai.personality = { ...toSave.personality, habit: toSave.habit, eveningPoi: toSave.eveningPoi, chainId: toSave.chainId, lovedGifts: toSave.lovedGifts, likedGifts: toSave.likedGifts };
        liveNpc.ai.activeChain = TASK_CHAINS[toSave.chainId] || null;
      }
    }
    G.events?.emit?.('npc:catalogueUpdated', { id: cleanId, npc: toSave });
    return { success: true, npc: toSave };
  }

  deleteNpc(id) {
    if (!this._npcs.has(id)) return false;
    this._npcs.delete(id);
    this._save();
    return true;
  }

  /**
   * Findet alle Quests, an denen dieser NPC beteiligt ist (Questgeber, TurnIn, Ziel-NPC oder in Texten erwähnt).
   */
  getQuestsForNpc(npcId) {
    if (!npcId) return [];
    const allQuests = questCatalogue.getAll();
    const results = [];

    for (const q of allQuests) {
      const isGiver = q.giver === npcId;
      const isTurnIn = (q.turnIn || q.giver) === npcId;
      let isObjectiveTarget = false;
      if (Array.isArray(q.objectives)) {
        isObjectiveTarget = q.objectives.some((o) => o.targetNpc === npcId || o.target === npcId);
      }
      let isMentioned = false;
      const textsJson = JSON.stringify(q.texts || {}) + (q.desc || '') + (q.title || '');
      if (textsJson.includes(`npc:${npcId}:`) || textsJson.includes(npcId)) {
        isMentioned = true;
      }

      if (isGiver || isTurnIn || isObjectiveTarget || isMentioned) {
        results.push({
          quest: q,
          isGiver,
          isTurnIn,
          isObjectiveTarget,
          isMentioned,
          roles: [
            isGiver ? 'Questgeber (Start)' : null,
            isTurnIn ? 'Abgabe-NPC (Ziel)' : null,
            isObjectiveTarget ? 'Aufgaben-Ziel' : null,
            isMentioned ? 'In Questtexten erwähnt' : null,
          ].filter(Boolean),
        });
      }
    }

    return results;
  }

  /**
   * Ersetzt dynamische Platzhalter wie {npc:bram:name}, {npc:bram:title}, {npc:bram:job},
   * {npc:bram:area}, {npc:bram:habit}, {npc:bram:chain} automatisch durch die echten NPC-Werte.
   */
  formatTextWithNpcData(text) {
    if (!text || typeof text !== 'string') return text;
    return text.replace(/\{npc:([a-zA-Z0-9_-]+):([a-zA-Z0-9_-]+)\}/g, (match, npcId, field) => {
      const npc = this.get(npcId);
      if (!npc) return match;
      if (field === 'name') return npc.name || match;
      if (field === 'title') return npc.title || match;
      if (field === 'job' || field === 'jobTitle') return npc.jobTitle || match;
      if (field === 'area') return npc.workSpot?.label || match;
      if (field === 'habit') return npc.habit || match;
      if (field === 'chain') return TASK_CHAINS[npc.chainId]?.name || npc.chainId || match;
      return match;
    });
  }
}

export const npcCatalogue = new NpcCatalogue();
