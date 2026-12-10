// Netzplan von Uldrun (Weltkonzept Ardun 6c): Stationen, Bezirke und Linien der Unterwelt. Grundlage ist die
// Azgaar-Karte downloads/assets/uldrun.map (Reiche = Bezirke, Burgen = Stationen, Wege = Linien), die Namen sind
// eigene. Hintergrund: assets/maps/uldrun_night.jpg (tools/compile_uldrun.js). map = Prozent der Kartenbreite/-höhe.
// Linien: main = Hauptlinie, gallery = Stollen, stream = Strömungsbahn; broken = gebrochen, erst später befahrbar.
// Namen: Locale-Blöcke uldrun.stations / uldrun.districts.

export const ULDRUN_SIZE = [1920, 917];

/** Bezirke: unter welchem Reich Arduns sie liegen, Farbe für Beschriftung und Linien. */
export const DISTRICTS = {
  erzhalden: { under: 'mondrach', color: '#d9a35b', label: [22, 28] },
  koenigshallen: { under: 'brannmark', color: '#e6cf8a', label: [60, 42] },
  kristallschmieden: { under: 'stillelande', color: '#8fd0e6', label: [16, 91] },
  tiefenwerke: { under: 'malsken', color: '#e07a4a', label: [84, 12] },
  stillelinien: { under: 'okumira', color: '#8a8fa8', label: [15, 12], sealed: true },
};

export const STATIONS = {
  erzhalden: { district: 'erzhalden', map: [29.4, 39.6], hub: true },
  koenigshalle: { district: 'koenigshallen', map: [76.8, 56.9], hub: true },
  prismenschmiede: { district: 'kristallschmieden', map: [5.1, 77.4], hub: true },
  letzterhalt: { district: 'stillelinien', map: [1.6, 4.7], hub: true },
  hammerwerk: { district: 'tiefenwerke', map: [85.5, 30.3], hub: true },
  pumpenhaus: { district: 'tiefenwerke', map: [89.4, 44.5] },
  uferstollen: { district: 'erzhalden', map: [38.9, 21.5] },
  wendelgrund: { district: 'koenigshallen', map: [38.5, 57.8] },
  kristallmarkt: { district: 'koenigshallen', map: [83.4, 58.7] },
  fernleitung: { district: 'tiefenwerke', map: [98.6, 20.9] },
  brueckenhall: { district: 'koenigshallen', map: [78.9, 37.8] },
  suessbrunn: { district: 'koenigshallen', map: [76.2, 11.9] },
  schlackenwall: { district: 'erzhalden', map: [25.3, 48.5] },
  spiegelsteg: { district: 'kristallschmieden', map: [6.1, 56.5] },
  bruchkante: { district: 'stillelinien', map: [8.2, 7.8] },
  stollenhaupt: { district: 'koenigshallen', map: [95.1, 65.8] },
  glimmgasse: { district: 'koenigshallen', map: [57.4, 52.2] },
  aschenhof: { district: 'koenigshallen', map: [41.9, 53.2] },
  kesselfeld: { district: 'tiefenwerke', map: [92.2, 26] },
  schuppenhall: { district: 'kristallschmieden', map: [0.2, 66] },
  klarquell: { district: 'kristallschmieden', map: [9.2, 80.3] },
  goldkammer: { district: 'koenigshallen', map: [49.9, 74.4] },
  zollstation: { district: 'erzhalden', map: [28, 46.1] },
  hohewacht: { district: 'koenigshallen', map: [46.3, 32.5] },
  dampfkammer: { district: 'tiefenwerke', map: [83.8, 51] },
  tiefenglas: { district: 'kristallschmieden', map: [3.5, 96.5] },
  moosgrotte: { district: 'koenigshallen', map: [37.3, 66.4] },
};

export const LINES = [
  ['erzhalden', 'zollstation', 'main'],
  ['erzhalden', 'uferstollen', 'stream'],
  ['erzhalden', 'bruchkante', 'main', true],
  ['koenigshalle', 'kristallmarkt', 'gallery'],
  ['koenigshalle', 'brueckenhall', 'main'],
  ['koenigshalle', 'dampfkammer', 'main'],
  ['koenigshalle', 'glimmgasse', 'main'],
  ['prismenschmiede', 'klarquell', 'main'],
  ['prismenschmiede', 'schuppenhall', 'gallery'],
  ['prismenschmiede', 'tiefenglas', 'gallery'],
  ['prismenschmiede', 'spiegelsteg', 'main'],
  ['letzterhalt', 'bruchkante', 'main', true],
  ['hammerwerk', 'kesselfeld', 'gallery'],
  ['hammerwerk', 'brueckenhall', 'main'],
  ['hammerwerk', 'pumpenhaus', 'gallery'],
  ['hammerwerk', 'dampfkammer', 'main'],
  ['pumpenhaus', 'dampfkammer', 'gallery'],
  ['uferstollen', 'hohewacht', 'gallery'],
  ['wendelgrund', 'moosgrotte', 'gallery'],
  ['wendelgrund', 'aschenhof', 'main'],
  ['wendelgrund', 'zollstation', 'main'],
  ['kristallmarkt', 'dampfkammer', 'gallery'],
  ['kristallmarkt', 'stollenhaupt', 'gallery'],
  ['fernleitung', 'kesselfeld', 'gallery'],
  ['brueckenhall', 'dampfkammer', 'main'],
  ['brueckenhall', 'suessbrunn', 'gallery'],
  ['schlackenwall', 'zollstation', 'main'],
  ['schlackenwall', 'spiegelsteg', 'main'],
  ['schlackenwall', 'klarquell', 'main'],
  ['schlackenwall', 'bruchkante', 'main', true],
  ['spiegelsteg', 'schuppenhall', 'gallery'],
  ['spiegelsteg', 'bruchkante', 'main', true],
  ['glimmgasse', 'goldkammer', 'main'],
  ['glimmgasse', 'aschenhof', 'main'],
  ['glimmgasse', 'hohewacht', 'main'],
  ['aschenhof', 'goldkammer', 'main'],
  ['aschenhof', 'hohewacht', 'main'],
];

/** Die Station unter den Wendelauen: Gegenstück der stillen Station bei Hallstein (Gebiet ashthrone). */
export const ENTRY_STATION = 'wendelgrund';
export const ENTRY_AREA = 'ashthrone';
