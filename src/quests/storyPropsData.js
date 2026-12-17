// Story-Objekte der Quests (Mechanik: quests/storyProps.js). Felder:
//   id, quest, kind (note|page|stone|brazier|crystal|cache|spark|shrine), area, level, at, label
//   notify   Ziel-Target, das gemeldet wird (Standard: id); mehrere Objekte mit demselben notify zählen ein count-Ziel
//   surge    {mix:[{type,n}], extras:[{type,dx,dz,rank,name}], toast} → erst Verwerfungen, dann erledigt
//   dialog   Dialog-Id nach dem Erledigen (Standard: id; false = keiner) · dialogStart Dialog beim Berühren
//   after    Objekt-Ids, die vorher erledigt sein müssen · color, rot
//   npc      Figur statt Objekt (Id aus npcs/index.js): erscheint, solange das Ziel `until` (oder ihr talk-Ziel)
//            erreicht und nicht weiter ist; `from` = frühestes Ziel. faceTo: 'player' | 'crossing'
//   at       {x,z} · {crossing:true,dx,dz} · {structure:'town_well',dx,dz} · {room:n} (n-ter fernster Dungeonraum)
//            Jede Position wird auf begehbaren Boden eingerastet.

const ORDER_GUARD = (extra = []) => ({
  mix: [{ type: 'knight', n: 2 }, { type: 'shieldbearer', n: 2 }, { type: 'archer', n: 3 }], extras: extra, toast: 'story.order_guard',
});

export const STORY_PROPS = [
  // ── Hauptquest: Die Hüter der Stille (orderOfSilence) ──────────────────────────────────────────────────────
  { id: 'brida', quest: 'orderOfSilence', npc: 'brida', area: 'town', at: { x: -1.4, z: -35.6 }, faceTo: 'player', label: 'Siegelhüterin Brida', arrive: false },
  { id: 'stillStone1', quest: 'orderOfSilence', notify: 'stillStone', kind: 'stone', area: 'stillfurt', at: { spot: 'stone1' },
    label: 'Stillstein des Ordens', dialog: 'stillStone', surge: ORDER_GUARD(), color: 0xb8bcd8 },
  { id: 'stillStone2', quest: 'orderOfSilence', notify: 'stillStone', kind: 'stone', area: 'stillfurt', at: { spot: 'stone2' },
    label: 'Stillstein des Ordens', dialog: 'stillStone', surge: ORDER_GUARD(), color: 0xb8bcd8 },
  { id: 'stillStone3', quest: 'orderOfSilence', notify: 'stillStone', kind: 'stone', area: 'stillfurt', at: { spot: 'stone3' },
    label: 'Stillstein des Ordens', dialog: 'stillStone', surge: ORDER_GUARD(), color: 0xb8bcd8 },

  // ── Hauptquest: Die Station verstummt (silentStation) ──────────────────────────────────────────────────────
  { id: 'stationFire1', quest: 'silentStation', notify: 'stationFire', kind: 'brazier', area: 'ashthrone', at: { x: -7, z: 2 },
    label: 'Stillfeuer', sub: 'story.douse', dialog: 'stationFire', surge: ORDER_GUARD(), color: 0xdfe6ff },
  { id: 'stationFire2', quest: 'silentStation', notify: 'stationFire', kind: 'brazier', area: 'ashthrone', at: { x: 7, z: 2 },
    label: 'Stillfeuer', sub: 'story.douse', dialog: 'stationFire', surge: ORDER_GUARD(), color: 0xdfe6ff },
  { id: 'stationHeart', quest: 'silentStation', kind: 'crystal', area: 'ashthrone', at: { x: 0, z: -6 },
    label: 'Herz der Station', sub: 'story.unchain', dialogStart: 'stationHeartWake', dialog: 'stationHeart', color: 0x9fd4ff,
    surge: { mix: [{ type: 'knightMolten', n: 2 }, { type: 'shieldbearerObsidian', n: 2 }, { type: 'archer', n: 2 }],
      extras: [{ type: 'knight', dx: 0, dz: 6, rank: 'rare', name: 'Der Schweigende, Wachwerk des Priors' }], toast: 'story.silent_one' } },
  { id: 'anselmStation', quest: 'silentStation', npc: 'anselm', area: 'ashthrone', at: { x: 0, z: 6 }, faceTo: 'player', label: 'Prior Anselm Grauwald', color: 0xdfe6ff },

  // ── Hauptquest: Ein Schwur am Siegel (oathAtTheSeal) ───────────────────────────────────────────────────────
  { id: 'anselmSeal', quest: 'oathAtTheSeal', npc: 'anselm', until: 'oath', area: 'greyfields', at: { crossing: true, dx: -3.4, dz: 3 }, faceTo: 'crossing', label: 'Prior Anselm Grauwald', arrive: false },
  { id: 'vaelithSeal', quest: 'oathAtTheSeal', npc: 'vaelith', until: 'oath', area: 'greyfields', at: { crossing: true, dx: 3.4, dz: 3 }, faceTo: 'crossing', label: 'Vaelith' },
  { id: 'oathStone', quest: 'oathAtTheSeal', kind: 'crystal', area: 'greyfields', at: { crossing: true, dx: 0, dz: -3.2 },
    label: 'Schwurstein am Siegel', sub: 'story.oath', dialog: 'oathStone', color: 0xe8f6ff },

  // ── Nebenquest: Ulreks verstreute Notizen (fatherNotes, Gerlach) ───────────────────────────────────────────
  { id: 'fatherNote1', quest: 'fatherNotes', notify: 'fatherNote', kind: 'note', area: 'greyfields', at: { x: 24, z: 60 }, label: 'Notiz, gezeichnet „U.“' },
  { id: 'fatherNote2', quest: 'fatherNotes', notify: 'fatherNote', kind: 'note', area: 'greyfields', at: { x: -55, z: 22 }, label: 'Notiz, gezeichnet „U.“' },
  { id: 'fatherNote3', quest: 'fatherNotes', notify: 'fatherNote', kind: 'note', area: 'belltower', at: { x: -4, z: 5 }, label: 'Notiz, gezeichnet „U.“' },
  { id: 'fatherNote4', quest: 'fatherNotes', notify: 'fatherNote', kind: 'note', area: 'catacombs', level: 2, at: { room: 1 }, label: 'Notiz, gezeichnet „U.“' },
  { id: 'fatherNote5', quest: 'fatherNotes', notify: 'fatherNote', kind: 'note', area: 'hollow', level: 1, at: { room: 2 }, label: 'Notiz, gezeichnet „U.“' },

  // ── Nebenquest: Das Register der Stille (kaelenRegister, Kaelen) ───────────────────────────────────────────
  { id: 'stillShrine', quest: 'kaelenRegister', kind: 'shrine', area: 'stillfurt', at: { spot: 'shrine' }, label: 'Stillschrein des Ordens', sub: 'story.touch',
    dialog: 'stillShrine', surge: { mix: [{ type: 'ghoul', n: 7 }, { type: 'bloater', n: 1 }, { type: 'shieldbearer', n: 1 }], toast: 'story.shrine_wake' }, color: 0xdfe6ff },
  { id: 'orderRegister', quest: 'kaelenRegister', kind: 'note', area: 'stillfurt', at: { spot: 'register' }, label: 'Register des Ordens', after: ['stillShrine'] },

  // ── Nebenquest: Händler aus der Tiefe (deepTraders, Tamsin) ────────────────────────────────────────────────
  { id: 'traderCache', quest: 'deepTraders', kind: 'cache', area: 'hollow', level: 1, at: { room: 0 }, label: 'Kiste mit Uldrun-Siegel', sub: 'story.open',
    dialog: 'traderCache', surge: { mix: [{ type: 'burrowerMagma', n: 2 }, { type: 'imp', n: 5 }, { type: 'ghoulCharred', n: 4 }], toast: 'story.cache_wake' } },

  // ── Nebenquest: Morvels letzte Seiten (morvelPages, Gerlach) ───────────────────────────────────────────────
  { id: 'morvelPage1', quest: 'morvelPages', notify: 'morvelPage', kind: 'page', area: 'catacombs', level: 2, at: { room: 0 }, label: 'Seite aus Morvels Flutbuch' },
  { id: 'morvelPage2', quest: 'morvelPages', notify: 'morvelPage', kind: 'page', area: 'catacombs', level: 2, at: { room: 2 }, label: 'Seite aus Morvels Flutbuch' },
  { id: 'morvelPage3', quest: 'morvelPages', notify: 'morvelPage', kind: 'page', area: 'catacombs', level: 2, at: { room: 3 }, label: 'Seite aus Morvels Flutbuch' },

  // ── Nebenquest: Pims drei Fragen (pimSparks, Pim) ──────────────────────────────────────────────────────────
  { id: 'pimSpark1', quest: 'pimSparks', notify: 'pimSpark', kind: 'spark', area: 'town', at: { x: -21.2, z: 25.4 }, label: 'Glutfunke am Brunnen', sub: 'story.catch' },
  { id: 'pimSpark2', quest: 'pimSparks', notify: 'pimSpark', kind: 'spark', area: 'town', at: { x: -18.2, z: 3.4 }, label: 'Glutfunke an der Schmiede', sub: 'story.catch' },
  { id: 'pimSpark3', quest: 'pimSparks', notify: 'pimSpark', kind: 'spark', area: 'town', at: { structure: 'town_rift_obelisk', dx: 2.2, dz: -1.6 }, label: 'Glutfunke am Rissobelisk', sub: 'story.catch' },

  // ── Akt III: Die verborgene Welt, die vier Reiche Arduns & der Abstieg nach Uldrun ─────────────────────────
  { id: 'masonHollow1', quest: 'brokenWeave', notify: 'masonHollow', kind: 'stone', area: 'province', provinceKey: 'brokenWeave_1',
    at: { x: 8, z: -8 }, label: 'Mulde des Steinmetzen (Brannmark I)', sub: 'story.touch', dialog: false, color: 0xffe4b8 },
  { id: 'masonHollow2', quest: 'brokenWeave', notify: 'masonHollow', kind: 'stone', area: 'province', provinceKey: 'brokenWeave_2',
    at: { x: -8, z: 8 }, label: 'Mulde des Steinmetzen (Brannmark II)', sub: 'story.touch', dialog: false, color: 0xffe4b8,
    surge: { mix: [{ type: 'golem', n: 1 }, { type: 'ghoul', n: 5 }], toast: 'story.shrine_wake' } },
  { id: 'eighthNameStrip', quest: 'eightNames', kind: 'page', area: 'province', provinceKey: 'eightNames_1',
    at: { x: -10, z: -10 }, label: 'Versiegeltes Reliquiar des Ordens', sub: 'story.touch', dialog: false,
    surge: { mix: [{ type: 'knight', n: 2 }, { type: 'shieldbearer', n: 2 }, { type: 'archer', n: 3 }], toast: 'story.order_guard' }, color: 0xdfe6ff },
  { id: 'malskenLedger', quest: 'crownListens', kind: 'cache', area: 'province', provinceKey: 'crownListens_1',
    at: { x: 10, z: -10 }, label: 'Kuriertruhe des Taktmeisters (Malsken)', sub: 'story.open', dialog: false,
    surge: ORDER_GUARD(), color: 0xffd27d },
  { id: 'veilSeam', quest: 'beyondTheVeil', kind: 'crystal', area: 'province', provinceKey: 'beyondTheVeil_1',
    at: { x: 0, z: 12 }, label: 'Naht im Schleier (Mondrach)', sub: 'story.touch', dialog: false,
    surge: { mix: [{ type: 'knightMolten', n: 2 }, { type: 'burrowerMagma', n: 2 }, { type: 'golem', n: 1 }], toast: 'story.cache_wake' }, color: 0xd8f0ff },
  { id: 'uldrunThreshold', quest: 'songFromTheDeep', kind: 'crystal', area: 'uldrun',
    at: { x: 0, z: -8 }, label: 'Resonanzkern von Uldrun („U.“)', sub: 'story.touch', dialog: false,
    surge: { mix: [{ type: 'shieldbearerObsidian', n: 2 }, { type: 'knightMolten', n: 2 }, { type: 'archer', n: 3 }], toast: 'story.silent_one' }, color: 0x8fd8ff },

  // ── Akt IV: Unter dem Stein (Uldrun, Ulreks Spur & Malskens Taktmeister) ───────────────────────────────────
  { id: 'uldrunLamp1', quest: 'uldrunChorus', notify: 'uldrunLamp', kind: 'crystal', area: 'uldrun',
    at: { x: -11, z: -4 }, label: 'Kristalllampe von Uldrun (West)', sub: 'story.touch', dialog: false, color: 0x7ad6ff },
  { id: 'uldrunLamp2', quest: 'uldrunChorus', notify: 'uldrunLamp', kind: 'crystal', area: 'uldrun',
    at: { x: 11, z: -4 }, label: 'Kristalllampe von Uldrun (Ost)', sub: 'story.touch', dialog: false,
    surge: { mix: [{ type: 'shieldbearerObsidian', n: 2 }, { type: 'archer', n: 3 }], toast: 'story.silent_one' }, color: 0x7ad6ff },
  { id: 'uldrunLamp3', quest: 'uldrunChorus', notify: 'uldrunLamp', kind: 'crystal', area: 'uldrun',
    at: { x: 0, z: -13 }, label: 'Kristalllampe von Uldrun (Nord)', sub: 'story.touch', dialog: false,
    surge: { mix: [{ type: 'knightMolten', n: 2 }, { type: 'golem', n: 1 }], toast: 'story.silent_one' }, color: 0xa6e8ff },

  { id: 'freshMortarStone', quest: 'handUnderArdun', kind: 'stone', area: 'province', provinceKey: 'handUnderArdun_1',
    at: { x: -9, z: -9 }, label: 'Letzter Stein mit frischem Mörtel', sub: 'story.touch', dialog: false, color: 0xffe4b8 },
  { id: 'riftEcho', quest: 'handUnderArdun', kind: 'crystal', area: 'rift',
    at: { room: 0 }, label: 'Gefangenes Echo im Geflechtriss', sub: 'story.touch', dialog: false,
    surge: { mix: [{ type: 'ghoulCharred', n: 4 }, { type: 'imp', n: 4 }, { type: 'knight', n: 2 }], toast: 'story.cache_wake' }, color: 0xc894ff },

  { id: 'tactmasterAnchor1', quest: 'tactmasterChoir', notify: 'tactmasterAnchor', kind: 'brazier', area: 'province', provinceKey: 'tactmasterChoir_1',
    at: { x: 11, z: 6 }, label: 'Resonanz-Anker des Taktmeisters (Ost)', sub: 'story.douse', dialog: false,
    surge: ORDER_GUARD(), color: 0xffb85c },
  { id: 'tactmasterAnchor2', quest: 'tactmasterChoir', notify: 'tactmasterAnchor', kind: 'brazier', area: 'province', provinceKey: 'tactmasterChoir_1',
    at: { x: -11, z: 6 }, label: 'Resonanz-Anker des Taktmeisters (West)', sub: 'story.douse', dialog: false,
    surge: { mix: [{ type: 'knight', n: 2 }, { type: 'shieldbearerObsidian', n: 2 }],
      extras: [{ type: 'knightMolten', dx: 0, dz: 5, rank: 'rare', name: 'Taktmeister-Wachwerk der Krone' }], toast: 'story.order_guard' }, color: 0xff944d },

  { id: 'ulrekLectern', quest: 'kingBeneathStone', kind: 'note', area: 'uldrun',
    at: { x: 0, z: -15 }, label: 'König Ulreks Pult (Tiefenkammer)', sub: 'story.touch', dialog: false,
    surge: { mix: [{ type: 'shieldbearerObsidian', n: 2 }, { type: 'archer', n: 3 }],
      extras: [{ type: 'golem', dx: 0, dz: 6, rank: 'rare', name: 'Siegelwächter der Tiefenkammer' }], toast: 'story.silent_one' }, color: 0x9fd8ff },

  // ── Neue Nebenquests: Tierwelt & Geflechtriss ──────────────────────────────────────────────────────────────
  { id: 'wildTrack', quest: 'wildTamer', kind: 'spark', area: 'province', provinceKey: 'wildTamer_1',
    at: { x: 6, z: 11 }, label: 'Glutspur eines wilden Leithengstes', sub: 'story.touch', dialog: false, color: 0x9ae6b4 },
  { id: 'riftChronometer', quest: 'riftSurvey', kind: 'crystal', area: 'rift',
    at: { room: 1 }, label: 'Schleier-Chronometer (Zeitmessung)', sub: 'story.touch', dialog: false, color: 0xd8f0ff },

  // ── Act V & VI (Der erste Schleier & Die Bruchlande) ──────────────────────────
  { id: 'riftVeilSeam', quest: 'firstVeilSeam', kind: 'crystal', area: 'rift',
    at: { room: 1 }, label: 'Schleier-Nahtanker', sub: 'story.touch', dialog: false, color: 0x99d8ff },
  { id: 'stillwaterVault', quest: 'stillwaterLedger', kind: 'note', area: 'catacombs', level: 3,
    at: { room: 1 }, label: 'Stillwassers Tresor', sub: 'story.read',
    say: '„Wir versiegelten die Station nicht aus Zorn, sondern um Ardun vierhundert Winter Zeit zu erkaufen.“', color: 0x70a8ff },
  { id: 'crownBorderPost', quest: 'crownAndSteam', kind: 'stone', area: 'province',
    at: { spot: 'waystone' }, label: 'Grenzpfosten der Krone', sub: 'story.touch', dialog: false, color: 0xffaa44 },
  { id: 'uldrunDeepChime', quest: 'shatteredLine', kind: 'crystal', area: 'uldrun',
    at: { x: 18, z: -12 }, label: 'Tiefengeläut von Uldrun', sub: 'story.touch', dialog: false, color: 0x77ddff },
  { id: 'uldrunLastHalt', quest: 'lastHaltUldrun', kind: 'brazier', area: 'uldrun',
    at: { x: -18, z: -18 }, label: 'Leuchtfeuer von Letzter Halt', sub: 'story.touch', dialog: false, color: 0xffd070 },
  { id: 'cersiaTablet', quest: 'archiveOfCersia', kind: 'note', area: 'rift',
    at: { room: 2 }, label: 'Glastafel von Cersia', sub: 'story.read',
    say: '„Sieben Reiche wurden nicht verbannt, sondern verborgen – bis Ardun wieder fünfstimmig singt.“', color: 0xb8f0ff },
  { id: 'okumiraAnchor', quest: 'okumiraHeart', kind: 'crystal', area: 'uldrun',
    at: { x: 0, z: -24 }, label: 'Herzanker von Okumira', sub: 'story.touch', dialog: false, color: 0xffb850 },
];
