/**
 * tools/build_world_names.js
 *
 * Namensschicht für Ardun (Weltkonzept Ardun §2, §6, §7.1): erzeugt src/data/worldNamesTable.js mit festen Namen
 * für Provinzen und Burgen der vier offenen Reiche aus Wortbausteinen je Reich. Die verhüllten Reiche behalten ihre
 * Azgaar-Namen (Namen vor dem Bruch). world_manifest.json bleibt unverändert; die Tabelle wird zur Laufzeit darüber
 * gelegt (src/data/worldNames.js). Die Zuordnung ist fest (gemischt mit dem Reich als Saat, dann nach Provinz-Id),
 * also bei gleichem Manifest immer gleich.
 *
 * Aufruf: node tools/build_world_names.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const manifest = require(path.join(ROOT, 'src/data/world_manifest.json'));
const OUT = path.join(ROOT, 'src/data/worldNamesTable.js');

// Wortbausteine je offenem Reich (Azgaar-Reich-Id). Die ersten fünf stehen so im Weltkonzept §6.
const BLOCKS = {
  1: { // Brannmark
    pre: ['Wendel', 'Hall', 'Grau', 'Linden', 'Moor', 'Birken', 'Eschen', 'Brann', 'Heid', 'Weiden', 'Erlen', 'Hasel'],
    suf: ['hain', 'au', 'stein', 'wend', 'feld', 'bach', 'dorf', 'wald'],
  },
  3: { // Malsken
    pre: ['Stern', 'Königs', 'Salz', 'Weiß', 'Hoch', 'Gold', 'Kron', 'Mark', 'Rosen', 'Silber', 'Neu', 'Möwen', 'Anker', 'Korn'],
    suf: ['hafen', 'burg', 'heim', 'markt', 'brück', 'stadt', 'furt', 'berg'],
  },
  4: { // Die Stillen Lande
    pre: ['Still', 'Schweig', 'Hesmet', 'Grau', 'Kerzen', 'Asch', 'Lichten', 'Glocken', 'Nebel', 'Sanft', 'Kreuz', 'Mönch'],
    suf: ['ruh', 'wacht', 'stille', 'kloster', 'zell', 'kirch', 'moos', 'grund'],
  },
  6: { // Mondrach
    pre: ['Erz', 'Kupfer', 'Frost', 'Kristall', 'Schwarz', 'Eisen', 'Blei', 'Zinn', 'Kalt', 'Hohen', 'Silber', 'Rauh'],
    suf: ['halden', 'grub', 'schacht', 'fels', 'kar', 'horn', 'stieg', 'eck'],
  },
};

// Feste Namen (Weltkonzept §2): Startprovinz und Hauptstädte
const FIXED_PROVINCES = { 1: 'Wendelauen' };
const FIXED_BURGS = { Bulay: 'Hallstein', Steresch: 'Sternhafen', Skipton: 'Hesmetsruh', Rebrechy: 'Erzhalden' };
// Namen, die schon im Spiel vergeben sind (Schauplätze, Uldrun-Stationen), nicht noch einmal ziehen
const RESERVED = new Set(['Hallstein', 'Sternhafen', 'Hesmetsruh', 'Erzhalden', 'Wendelauen', 'Hallgrub', 'Stillfurt',
  'Welkmoor', 'Wendelhain', 'Wendelgrund', 'Graufeld']);

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VOWEL = /[aeiouäöü]$/i;
function pool(stateId) {
  const { pre, suf } = BLOCKS[stateId];
  const out = [];
  for (const p of pre) for (const s of suf) {
    if (VOWEL.test(p) && /^[aeiouäöü]/i.test(s)) continue;          // „Grauau“
    if (p.toLowerCase().endsWith(s)) continue;
    if (p.slice(-1).toLowerCase() === s[0] && p.slice(-1).toLowerCase() === s[1]) continue;
    const n = p + s;
    if (!RESERVED.has(n)) out.push(n);
  }
  const rnd = mulberry(stateId * 7919 + 17);
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

const provinces = {};
const burgs = {};
for (const stateId of Object.keys(BLOCKS).map(Number)) {
  const names = pool(stateId);
  let k = 0;
  const next = () => {
    if (k >= names.length) throw new Error(`Zu wenige Namen für Reich ${stateId}`);
    return names[k++];
  };
  const provs = manifest.provinces.filter((p) => p.stateId === stateId).sort((a, b) => a.id - b.id);
  for (const p of provs) {
    const bOld = p.burg?.name;
    const bNew = bOld && FIXED_BURGS[bOld];
    let pName = FIXED_PROVINCES[p.id];
    if (!pName) pName = bOld && p.name === bOld && bNew ? null : next();
    let bName = bNew || null;
    if (!bName && bOld) bName = p.name === bOld && pName ? pName : next();
    if (!pName) pName = next();
    provinces[p.id] = pName;
    if (bOld) burgs[p.id] = bName;
  }
}

const body = `// Erzeugt von tools/build_world_names.js aus world_manifest.json, nicht von Hand ändern (Regeln dort).
// Feste Namen der Provinzen und ihrer Burgen in den offenen Reichen Arduns, nach Provinz-Id.
export const PROVINCE_NAMES = ${JSON.stringify(provinces)};
export const BURG_NAMES = ${JSON.stringify(burgs)};
`;
fs.writeFileSync(OUT, body);
console.log(`[names] ${Object.keys(provinces).length} Provinzen, ${Object.keys(burgs).length} Burgen → ${path.relative(ROOT, OUT)}`);
