import { SETTLEMENT_BALANCE } from '../data/settlementBalance.js';

export const WORKER_RANKS = SETTLEMENT_BALANCE.xp.ranks;
export const PROMOTION_COSTS = SETTLEMENT_BALANCE.xp.promotionCosts;

export const TOWN_WORKERS = {
  // --- Sofort verfügbare Handwerker in Emberwatch ---
  kael: {
    id: 'kael',
    name: 'Kael',
    job: 'Holzfäller & Zimmermann',
    icon: '',
    portrait: 'assets/icons/portraits/characters/human/Human_9.png',
    bonus: '+35% Holz-Ertrag',
    prefBuilding: 'lumber_mill',
    masterTitle: 'Oberster Holzfällermeister',
    masterTrait: {
      name: 'Waldspürer',
      desc: '+20% Chance auf edles Hartholz & geringerer Axtverschleiß',
      bonus: '+20% Hartholz',
      icon: ''
    },
    quotes: {
      greeting: '„Seid gegrüßt, Herr von Emberwatch. Der Forst um die Mauern steht bereit.“',
      optimal: '„Die Gesellen arbeiten Hand in Hand. Unsere Axtschläge hallen bis zu den Toren und das Bauholz stapelt sich trocken!“',
      lowWorkers: '„Wir bräuchten dringend noch ein paar kräftige Hände, Herr. Das geschlagene Holz stapelt sich ungekappt am Waldrand.“',
      lowResources: '„Gebt uns etwas Eisen für neue Sägeblätter und Keile, sonst stockt der Schnitt!“',
      lowTier: '„Ein Ausbau unseres Schuppens würde die Stämme vor der Asche schützen und Raum für Hobelbänke schaffen.“'
    }
  },
  boran: {
    id: 'boran',
    name: 'Boran Felsbrecher',
    job: 'Steinbrecher & Bergmann',
    icon: '',
    portrait: 'assets/icons/portraits/characters/dwarf/Dwarf_3.png',
    bonus: '+35% Stein- & Erz-Ertrag',
    prefBuilding: 'mason_guild',
    masterTitle: 'Vorarbeiter der Steinbrüche',
    masterTrait: {
      name: 'Adernblick',
      desc: '+15% zusätzliche Roheisen- & Silberausbeute aus dem Fels',
      bonus: '+15% Erz-Ader',
      icon: ''
    },
    quotes: {
      greeting: '„Glückauf, Wanderer. Der Granit hier ist hart wie Zwergenstolz.“',
      optimal: '„Die Meißel klingen im Takt! Wir brechen heute die besten Quader seit dem Ascheregen aus der Wand.“',
      lowWorkers: '„Allein kann ich die schweren Blöcke kaum heben. Ein oder zwei Gesellen würden die Ausbeute glatt verdoppeln!“',
      lowResources: '„Uns fehlen geschmiedete Spitzhacken. Schickt Werkzeuge, sonst schlagen wir auf bloßen Kies.“',
      lowTier: '„Mit stabilen Flaschenzügen und einer ordentlichen Lore könnten wir doppelt so viel Gestein heranschaffen.“'
    }
  },
  aldric: {
    id: 'aldric',
    name: 'Aldric Venn',
    job: 'Großschmiedemeister',
    icon: '',
    portrait: 'assets/icons/portraits/characters/knight/Knight_1.png',
    bonus: '+45% Eisen & Glutstahl-Veredelung',
    prefBuilding: 'arcane_forge',
    masterTitle: 'Erzschmied von Emberwatch',
    masterTrait: {
      name: 'Ewige Esse',
      desc: '+25% schnellere Barren-Verarbeitung & meisterhafte Klingen-Härtung',
      bonus: '+25% Glutstahl-Effizienz',
    },
    quotes: {
      greeting: '„Bringt mir Stahl, keine Geschichten. Die Esse brennt, solange ich atme.“',
      optimal: '„Das Feuer ist weißglühend und der Amboss singt von früh bis spät. So muss eine Schmiede klingen!“',
      lowWorkers: '„Darin schlägt sich wacker, aber an den Blasebälgen brauche ich mehr Schmackes. Weist mir Gesellen zu!“',
      lowResources: '„Ohne Roheisen und Kohle bleibt selbst der beste Amboss stumm. Schafft Erz heran!“',
      lowTier: '„Diese Esse reicht für Hufeisen, nicht für Runenwaffen. Baut die Schmiede aus, wenn ihr echte Rüstungen wollt.“'
    }
  },
  darin: {
    id: 'darin',
    name: 'Darin Eisenarm',
    job: 'Schmiedegeselle',
    icon: '',
    portrait: 'assets/icons/portraits/characters/human/Human_1.png',
    bonus: '+30% Eisen & Waffenveredelung',
    prefBuilding: 'arcane_forge',
    masterTitle: 'Hüttenschmied & Zeugwart',
    masterTrait: {
      name: 'Hitzegewöhnung',
      desc: '+20% schnellere Barren-Verarbeitung & scharfe Klingen',
      bonus: '+20% Schmiedetempo',
      icon: ''
    },
    quotes: {
      greeting: '„Die Essen glühen Tag und Nacht, mein Lord. Was darf es sein?“',
      optimal: '„Die Blasebälge schnaufen kräftig, die Schlacke fließt rein ab. Wir schmieden heute die besten Klingen von Emberwatch!“',
      lowWorkers: '„Am Amboss stehe ich noch allein. Gebt mir einen Gesellen für den schweren Vorschlaghammer!“',
      lowResources: '„Das Roheisen wird knapp! Ohne Erz aus dem Steinbruch erkalten die Essen.“',
      lowTier: '„Eine Esse mit doppelter Feuerkammer würde uns erlauben, auch Aschestahl und Runenbarren zu gießen.“'
    }
  },
  senna: {
    id: 'senna',
    name: 'Senna',
    job: 'Hain-Hüterin & Kräuterfrau',
    icon: '',
    portrait: 'assets/icons/portraits/characters/elf/Elf_3.png',
    bonus: '+35% Natur-Essenz & Regeneration',
    prefBuilding: 'druid_sanctuary',
    masterTitle: 'Hüterin der Heiligen Haine',
    masterTrait: {
      name: 'Wurzelbündnis',
      desc: '+25% schnellere Kräuterzucht & naturmagische Salben',
      bonus: '+25% Essenz-Ertrag',
      icon: ''
    },
    quotes: {
      greeting: '„Hört Ihr, wie die Erde unter der Asche wieder atmet? Willkommen im Hain.“',
      optimal: '„Die Tautropfen an den Silbermoosen glänzen rein. Unsere Salben lindern selbst den dunkelsten Aschebrand.“',
      lowWorkers: '„Der Garten wächst schneller, als ich ernten kann. Ein Helfer für die Kräutertrocknung wäre ein Segen.“',
      lowResources: '„Wir brauchen reine Glasphiolen und Quellwasser, um die Tinkturen haltbar zu machen.“',
      lowTier: '„Ein schützendes Baldachin-Dach würde die zarten Heilpflanzen vor saurem Ascheregen bewahren.“'
    }
  },
  garrick: {
    id: 'garrick',
    name: 'Garrick',
    job: 'Stallbursche & Tierhüter',
    icon: '',
    portrait: 'assets/icons/portraits/characters/knight/Knight_7.png',
    bonus: '+30% Zucht & Reittempo',
    prefBuilding: 'royal_stables',
    masterTitle: 'Stallmeister & Zuchtleiter',
    masterTrait: {
      name: 'Pferdeflüsterer',
      desc: '+20% Reittier-Ausdauer & ruhiges Gemüt im Gefecht',
      bonus: '+20% Reittier-Stamina',
      icon: ''
    },
    quotes: {
      greeting: '„Tiere spüren die Reinheit des Herzens, Herr. Unsere Rösser sind bereit für den Ausritt.“',
      optimal: '„Die Rösser glänzen gestriegelt, die Hufe sind frisch beschlagen. Kein Wolf wird unsere Kuriere einholen!“',
      lowWorkers: '„Die Stallungen ausmisten und Jungtiere trainieren ist zu viel für einen Mann. Schickt mir einen Burschen!“',
      lowResources: '„Das Hafer- und Heulager schrumpft. Ohne gutes Futter verlieren die Mounts ihre Ausdauer.“',
      lowTier: '„Größere Koppeln und überdachte Boxen würden den Fohlen helfen, stärkere Knochen zu entwickeln.“'
    }
  },
  elise: {
    id: 'elise',
    name: 'Elise',
    job: 'Schankmaid & Brauerin',
    icon: '',
    portrait: 'assets/icons/portraits/characters/human/Human_2.png',
    bonus: '+35% Gold & Bürger-Moral',
    prefBuilding: 'grand_tavern',
    masterTitle: 'Wirtin & Herbergsmutter',
    masterTrait: {
      name: 'Herzerwärmend',
      desc: '+35% Siedler-Zufriedenheit & reger Goldfluss',
      bonus: '+35% Tavernen-Gold',
      icon: ''
    },
    quotes: {
      greeting: '„Tretet ein an den warmen Kamin! Der Aschesturm bleibt draußen.“',
      optimal: '„Das Starkbier schäumt, die Lauten klingen und die Humpen klirren! Ein voller Schankraum bringt die besten Gerüchte und Gold ins Dorf.“',
      lowWorkers: '„Allein schaffe ich es kaum, die Gäste zu bedienen und die Fässer anzustechen. Schickt mir eine Schankhilfe!“',
      lowResources: '„Uns gehen Hopfen und Malz aus! Ohne Nachschub trinken die Pioniere bald nur noch warmes Wasser.“',
      lowTier: '„Ein zweiter Stock mit warmen Gästebetten würde reisende Händler für Wochen in Emberwatch halten.“'
    }
  },
  torin: {
    id: 'torin',
    name: 'Torin',
    job: 'Schildwache der Bastion',
    icon: '',
    portrait: 'assets/icons/portraits/characters/knight/Knight_2.png',
    bonus: '+30% Verteidigung & Wachsamkeit',
    prefBuilding: 'watch_bastion',
    masterTitle: 'Wachhauptmann der Bastion',
    masterTrait: {
      name: 'Unbeugsamer Wall',
      desc: '+30% Siedlungs-Verteidigung & Signalfeuer-Reichweite',
      bonus: '+30% Bastions-Schutz',
      icon: ''
    },
    quotes: {
      greeting: '„Ruhig an den Zäunen, mein Lord. Meine Späher haben die Hügel im Blick.“',
      optimal: '„Die Wachablösung funktioniert tadellos. Pfeilköcher sind gefüllt, die Pechnasen beheizt. Keine Aschekreatur überrascht uns!“',
      lowWorkers: '„Die Mauerkronen sind zu dünn besetzt. Ich brauche mehr Wachposten an den Zinnen!“',
      lowResources: '„Schickt uns Sehnen und Holz für neue Armbrüste – die alten Wehren sind spröde geworden.“',
      lowTier: '„Ein befestigter Zinnenturm würde unseren Schützen freies Schussfeld bis zu den Provinzwäldern gewähren.“'
    }
  },
  gerwin: {
    id: 'gerwin',
    name: 'Bauer Gerwin',
    job: 'Gutsverwalter & Kornbauer',
    icon: '',
    portrait: 'assets/icons/portraits/characters/human/Human_4.png',
    bonus: '+40% Nahrungs- & Ernteertrag',
    prefBuilding: 'ember_farm',
    questReq: 'theAshHarvest',
    questTitle: 'Die Rettung der Asche-Ernte',
    masterTitle: 'Gutsverwalter des Kornhofs',
    masterTrait: {
      name: 'Goldene Ähre',
      desc: '+40% Ernteausbeute & Widerstandskraft gegen Frost',
      bonus: '+40% Getreideertrag',
      icon: ''
    },
    quotes: {
      greeting: '„Möge die Asche den Boden düngen, statt ihn zu ersticken. Willkommen auf dem Hof.“',
      optimal: '„Die Weizenhalme stehen dicht und goldgelb! Die Kornspeicher von Emberwatch werden diesen Winter wohlgefüllt sein.“',
      lowWorkers: '„Die Ähren biegen sich unter der Last. Wenn wir nicht bald abernten, verdirbt das Korn im Regen!“',
      lowResources: '„Wir brauchen neues Saatgut und Holz für Pflüge, um die brachliegenden Felder zu bestellen.“',
      lowTier: '„Eine Scheune mit trockenem Speicherboden würde verhindern, dass die Ernte durch Feuchte fault.“'
    }
  },
  martha: {
    id: 'martha',
    name: 'Bäuerin Martha',
    job: 'Viehhirtin & Tierpflegerin',
    icon: '',
    portrait: 'assets/icons/portraits/characters/human/Human_6.png',
    bonus: '+35% Nahrung & Tierzucht-Wachstum',
    prefBuilding: 'ember_farm',
    questReq: 'lostLivestock',
    questTitle: 'Das verlorene Vieh',
    masterTitle: 'Oberste Viehhirtin',
    masterTrait: {
      name: 'Sanfte Hand',
      desc: '+35% Milch-, Woll- & Tierfutter-Ertrag',
      bonus: '+35% Weide-Ertrag',
      icon: ''
    },
    quotes: {
      greeting: '„Die Tiere sind ruhig, Herr. Solange der Schrein brennt, fürchten sie die Wölfe nicht.“',
      optimal: '„Die Kühe geben reichlich Milch, die Schafe tragen dichte Wolle. Unsere Weiden gedeihen prächtig!“',
      lowWorkers: '„Die Jungtiere müssen von Hand getränkt werden. Ich brauche dringend eine Magd zur Hilfe!“',
      lowResources: '„Das Heu reicht nur noch für wenige Tage. Wir müssen zusätzliches Gras im Umland mähen.“',
      lowTier: '„Ein überdachter Unterstand würde die Herde im Winter vor Ascheschnee und Frost schützen.“'
    }
  },

  // --- Freispielbare Spezialisten durch Quests ---
  wren: {
    id: 'wren',
    name: 'Wren',
    job: 'Meisterschützin & Jägerin',
    icon: '',
    portrait: 'assets/icons/portraits/characters/human/Human_7.png',
    bonus: '+45% Späh-Ertrag & +15% Krit-Chance',
    prefBuilding: 'watch_bastion',
    questReq: 'lostInGrey',
    questTitle: 'Die verlorene Tochter',
    masterTitle: 'Meister-Jägerin & Kundschafterin',
    masterTrait: {
      name: 'Falkenauge',
      desc: '+45% Späh-Ertrag & frühe Warnung vor Aschestürmen',
      bonus: '+45% Weitsicht',
      icon: ''
    },
    quotes: {
      greeting: '„Aus dem Schatten beobachtet es sich am besten. Die Asche trübt meinen Blick nicht.“',
      optimal: '„Meine Späher kontrollieren jeden Pfad. Wer sich Emberwatch nähert, hat einen Pfeil auf der Brust, ehe er den Wall sieht.“',
      lowWorkers: '„Ich kann nicht gleichzeitig im Ausguck sitzen und das Umland durchstreifen. Gebt mir Bogenschützen!“',
      lowResources: '„Wir brauchen gehärtete Stahlspitzen und Gänsefedern für Scharfschützen-Pfeile.“',
      lowTier: '„Ein hoher Adlerhorst auf der Bastion würde uns Sicht auf die Provinzen schenken.“'
    }
  },
  voran: {
    id: 'voran',
    name: 'Meister Voran',
    job: 'Meister-Steinmetz & Architekt',
    icon: '',
    portrait: 'assets/icons/portraits/characters/dwarf/Dwarf_2.png',
    bonus: '+50% Stein & -25% Baukosten',
    prefBuilding: 'mason_guild',
    questReq: 'trappedInTheCrypt',
    questTitle: 'Der verschollene Steinmetz',
    masterTitle: 'Meister-Steinmetz & Hofarchitekt',
    masterTrait: {
      name: 'Akkurates Maßwerk',
      desc: '-25% Baukosten & unverwüstliche Mauern',
      bonus: '-25% Baukosten',
      icon: ''
    },
    quotes: {
      greeting: '„Seid gegrüßt, Bauherr. Stein erinnert sich an alles – wir bauen für die Ewigkeit.“',
      optimal: '„Perfekter Fugenschluss! Kein Aschewind wird diese Mauern je durchdringen. Die Gesellen leisten Meisterarbeit.“',
      lowWorkers: '„Große Architektur verlangt viele geschickte Hände. Teilt mir weitere Steinmetze zu!“',
      lowResources: '„Wir brauchen feinen Mörtel und Bauholz für Lehrgerüste, um die Bögen zu vollenden.“',
      lowTier: '„Ein Zunfthaus mit Zeichensaal würde begabte Steinmetze aus ganz Aethelgard anlocken.“'
    }
  },
  lyra: {
    id: 'lyra',
    name: 'Lyra Nachtschatten',
    job: 'Erz-Alchemistin & Botanikerin',
    icon: '',
    portrait: 'assets/icons/portraits/characters/elf/Elf_5.png',
    bonus: '+50% Essenz & +30% Bestiarium-Zucht',
    prefBuilding: 'druid_sanctuary',
    questReq: 'theForgottenGreenhouse',
    questTitle: 'Das vergessene Gewächshaus',
    masterTitle: 'Erz-Alchemistin von Aethelgard',
    masterTrait: {
      name: 'Transmutation',
      desc: '+30% seltene Alchemie-Essenzen & verlängerte Trankwirkung',
      bonus: '+30% Essenz-Reinheit',
      icon: ''
    },
    quotes: {
      greeting: '„Vorsicht beim Eintreten – die Destillationsblasen stehen unter erheblichem Druck!“',
      optimal: '„Faszinierend! Die Asche-Rückstände verbinden sich perfekt mit dem Mondwurz-Extrakt. Unser Elixier ist von seltener Reinheit.“',
      lowWorkers: '„Ich benötige Laborgehilfen, die den Mörser bedienen, ohne die Reagenzien zu verunreinigen.“',
      lowResources: '„Bringt mir Toxindrüsen und Aschestaub aus den Provinzen – die Vorratsgläser leeren sich!“',
      lowTier: '„Ein Alchemie-Turm mit alembischen Kühlern würde uns erlauben, die Essenz der Flamme selbst zu destillieren.“'
    }
  },
  theron: {
    id: 'theron',
    name: 'Theron Eisenfaust',
    job: 'Groß-Bestienmeister',
    icon: '',
    portrait: 'assets/icons/portraits/characters/human/Human_8.png',
    bonus: '+50% Zuchttempo & Reittier-Tempo',
    prefBuilding: 'royal_stables',
    questReq: 'theIronHound',
    questTitle: 'Die Jagd nach der Eisenbestie',
    masterTitle: 'Groß-Bestienmeister',
    masterTrait: {
      name: 'Urtrieb-Bändigung',
      desc: '+50% Zuchttempo & Kampfkraft aller Reittiere',
      bonus: '+50% Zuchttempo',
      icon: ''
    },
    quotes: {
      greeting: '„Keine Kreatur ist unzähmbar – man muss nur ihren Stolz brechen oder ihren Respekt verdienen.“',
      optimal: '„Ein prächtiger Zuchterfolg! Die Muskelstränge dieser Nachkommen sind von unerreichter Kraft.“',
      lowWorkers: '„Raubtiere und Aschebestien fordern ständige Wachsamkeit. Ich brauche erfahrene Fährtensucher an meiner Seite.“',
      lowResources: '„Wir brauchen Frischfleisch und Kraftfutter für die Zuchttiere – Stroh allein genügt nicht.“',
      lowTier: '„Eine befestigte Koppel für Kampftrainings würde unsere Bestien zu unaufhaltsamen Kriegsreittieren formen.“'
    }
  },
  kaelen: {
    id: 'kaelen',
    name: 'Kaelen der Glutwächter',
    job: 'Flammen-Akolyth & Runengießer',
    icon: '',
    portrait: 'assets/icons/portraits/characters/knight/Knight_6.png',
    bonus: '+50% Glutstahl-Schaden & +35% Eisen',
    prefBuilding: 'arcane_forge',
    questReq: 'kindleTheFlame',
    questTitle: 'Die ewige Glut',
    masterTitle: 'Flammen-Akolyth & Runengießer',
    masterTrait: {
      name: 'Glut-Weihe',
      desc: '+50% Glutstahl-Schaden & Verzauberungschance beim Schmieden',
      bonus: '+50% Glut-Macht',
      icon: ''
    },
    quotes: {
      greeting: '„Möge die Erste Flamme Euren Geist und Euren Stahl härten.“',
      optimal: '„Die Flammen tanzen im Rhythmus uralter Worte. Jede Waffe, die wir hier fertigen, birgt einen Funken des Lichts.“',
      lowWorkers: '„Um das heilige Feuer zu hüten, brauche ich Akolythen, die den Geist der Flamme verstehen.“',
      lowResources: '„Uns fehlt reine Glut-Essenz. Reinigt weitere Schreine, um die Esse zu speisen!“',
      lowTier: '„Ein geweihter Hochaltar wird die Schmiede in ein echtes Heiligtum der Kriegskunst verwandeln.“'
    }
  },
  veda: {
    id: 'veda',
    name: 'Veda Grünfinger',
    job: 'Meister-Pflanzerin & Pomologin',
    icon: '',
    portrait: 'assets/icons/portraits/characters/elf/Elf_4.png',
    bonus: '+40% Plantagen-Ertrag & Früchte',
    prefBuilding: 'ember_plantation',
    masterTitle: 'Meister-Pomologin & Rebenhüterin',
    masterTrait: {
      name: 'Sonnensegen',
      desc: '+40% Trauben- & Obstertrag für edle Weine und Proviant',
      bonus: '+40% Plantagen-Ausbeute',
      icon: ''
    },
    quotes: {
      greeting: '„Jede Rebe braucht Geduld, Liebe und den richtigen Schnitt. Seht nur diese Knospen!“',
      optimal: '„Die Rebstöcke tragen schwere, süße Trauben! Der Saft für den nächsten Jahrgang wird unvergleichlich mundig.“',
      lowWorkers: '„Die Lese erfordert viele flinke Finger, sonst faulen die reifen Beeren an den Stöcken!“',
      lowResources: '„Wir brauchen neue Holzspaliere und Schnüre, um die Triebe hochzubinden.“',
      lowTier: '„Ein befestigtes Glashaus würde es uns ermöglichen, auch exotische Südfrüchte in Emberwatch zu kultivieren.“'
    }
  },

  // =========================================================================
  // GESELLEN & HILFSARBEITER (Handwerks-Belegschaft für Betriebe)
  // =========================================================================
  cedric: {
    id: 'cedric',
    name: 'Cedric Holzhacker',
    job: 'Zimmermannsgeselle',
    icon: '',
    portrait: 'assets/icons/portraits/characters/human/Human_3.png',
    bonus: '+20% Holz-Ertrag',
    prefBuilding: 'lumber_mill',
    defaultRank: 2,
    isJourneyman: true,
  },
  bruno: {
    id: 'bruno',
    name: 'Bruno Felskeil',
    job: 'Steinbrecher-Geselle',
    icon: '',
    portrait: 'assets/icons/portraits/characters/dwarf/Dwarf_5.png',
    bonus: '+20% Stein-Ertrag',
    prefBuilding: 'mason_guild',
    defaultRank: 2,
    isJourneyman: true,
  },
  gorm: {
    id: 'gorm',
    name: 'Gorm Hammerfaust',
    job: 'Schmiedegeselle',
    icon: '',
    portrait: 'assets/icons/portraits/characters/dwarf/Dwarf_7.png',
    bonus: '+20% Eisen-Verarbeitung',
    prefBuilding: 'arcane_forge',
    defaultRank: 2,
    isJourneyman: true,
  },
  hanna: {
    id: 'hanna',
    name: 'Hanna Ährenleserin',
    job: 'Erntehelferin',
    icon: '',
    portrait: 'assets/icons/portraits/characters/human/Human_5.png',
    bonus: '+20% Nahrung & Feldertrag',
    prefBuilding: 'ember_farm',
    defaultRank: 2,
    isJourneyman: true,
  },
  milo: {
    id: 'milo',
    name: 'Milo Obstpflücker',
    job: 'Garten-Gehilfe',
    icon: '',
    portrait: 'assets/icons/portraits/characters/human/Human_6.png',
    bonus: '+20% Plantagen-Ernte',
    prefBuilding: 'ember_plantation',
    defaultRank: 2,
    isJourneyman: true,
  },
  elena: {
    id: 'elena',
    name: 'Elena Moosweberin',
    job: 'Heilkräuter-Schülerin',
    icon: '',
    portrait: 'assets/icons/portraits/characters/elf/Elf_2.png',
    bonus: '+20% Essenz & Kräuter',
    prefBuilding: 'druid_sanctuary',
    defaultRank: 2,
    isJourneyman: true,
  },
  falk: {
    id: 'falk',
    name: 'Falk Zügelhalter',
    job: 'Gestüts-Knecht',
    icon: '',
    portrait: 'assets/icons/portraits/characters/human/Human_8.png',
    bonus: '+20% Zucht & Stallertrag',
    prefBuilding: 'royal_stables',
    defaultRank: 2,
    isJourneyman: true,
  },
  rowan: {
    id: 'rowan',
    name: 'Rowan Schankbursche',
    job: 'Tavernen-Gehilfe',
    icon: '',
    portrait: 'assets/icons/portraits/characters/human/Human_10.png',
    bonus: '+20% Tavernen-Umsatz',
    prefBuilding: 'grand_tavern',
    defaultRank: 2,
    isJourneyman: true,
  },
};
