/**
 * tools/compile_uldrun.js
 *
 * Hintergrund des Netzplans von Uldrun (Weltkonzept Ardun 6c) aus dem Azgaar-Export downloads/assets/uldrun.map:
 *  1. zieht die eingebettete Nachtkarte (SVG) heraus und blendet Namen, Burgsymbole und Wege aus,
 *  2. rendert sie mit Edge (headless) auf 1920×917,
 *  3. hellt sie mit Python/PIL etwas auf und schreibt assets/maps/uldrun_night.jpg,
 *  4. listet Burgen (Stationen) mit Kartenposition in Prozent, als Vorlage für src/data/uldrunNetwork.js.
 * Die Namen der Stationen und die Linien stehen von Hand in uldrunNetwork.js; ein neuer Export überschreibt sie nicht.
 *
 * Aufruf: node tools/compile_uldrun.js
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const MAP = path.join(ROOT, 'downloads/assets/uldrun.map');
const OUT = path.join(ROOT, 'assets/maps/uldrun_night.jpg');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'uldrun-'));
const EDGE = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find((p) => fs.existsSync(p));

const lines = fs.readFileSync(MAP, 'utf8').split(/\r?\n/);
const start = lines.findIndex((l) => l.startsWith('<svg'));
const end = lines.findIndex((l, i) => i > start && l.includes('id="viewbox"'));
if (start < 0 || end < 0) throw new Error('Keine eingebettete Karte gefunden');
const HIDE = '#labels,#burgIcons,#burgLabels,#anchors,#icons,#routes,#markers,#emblems,#compass,#scaleBar,#legend,#ruler';
let svg = lines.slice(start, end + 1).join('\n');
svg = svg.replace('<defs>', `<defs><style>${HIDE}{display:none!important}</style>`) + '\n</svg>\n';
const svgFile = path.join(TMP, 'uldrun.svg');
const pngFile = path.join(TMP, 'uldrun.png');
fs.writeFileSync(svgFile, svg);

if (!EDGE) throw new Error('Edge oder Chrome nicht gefunden');
execFileSync(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${path.join(TMP, 'profile')}`,
  '--window-size=1920,917', '--virtual-time-budget=5000', `--screenshot=${pngFile}`, 'file:///' + svgFile.replace(/\\/g, '/')]);
// Edge gibt den Startprozess oft zurück, bevor das Bild geschrieben ist: kurz warten
for (let i = 0; i < 60 && !fs.existsSync(pngFile); i++) execFileSync(process.execPath, ['-e', 'setTimeout(() => {}, 500)']);
if (!fs.existsSync(pngFile)) throw new Error('Edge hat kein Bild geschrieben');

fs.mkdirSync(path.dirname(OUT), { recursive: true });
execFileSync('python', ['-c', `
from PIL import Image, ImageEnhance
im = Image.open(r'${pngFile}').convert('RGB')
lut = [min(255, int(((i / 255) ** 0.62) * 255 * 1.05)) for i in range(256)]
im = ImageEnhance.Color(im.point(lut * 3)).enhance(1.25)
im.save(r'${OUT}', quality=86, optimize=True)
`]);
console.log('[uldrun] Hintergrund:', path.relative(ROOT, OUT));

// Stationen (Burgen) als Vorlage
const burgsLine = lines.find((l) => l.startsWith('[0,{"cell"'));
const burgs = JSON.parse(burgsLine).filter((b) => b && b.i && !b.removed);
for (const b of burgs) {
  console.log(`  ${b.i}\t${b.name}\tReich ${b.state}${b.capital ? ' (Hauptstadt)' : ''}\tmap: [${(b.x / 19.2).toFixed(1)}, ${(b.y / 9.17).toFixed(1)}]`);
}
fs.rmSync(TMP, { recursive: true, force: true });
