const fs = require('fs');

const path = 'f:/Emberwild/src/ui/hud.js';
const content = fs.readFileSync(path, 'utf8');
const lines = content.split('\n');

const startIdx = lines.findIndex(l => l.includes('const CSS = `'));
let endIdx = -1;
for (let i = startIdx + 1; i < lines.length; i++) {
  if (lines[i].trim() === '`;') {
    endIdx = i;
    break;
  }
}

if (startIdx !== -1 && endIdx !== -1) {
  const cssLines = lines.slice(startIdx + 1, endIdx);
  fs.writeFileSync('f:/Emberwild/src/ui/styles/hud.css', cssLines.join('\n') + '\n', 'utf8');
  console.log('hud.css written with ' + cssLines.length + ' lines.');

  const newLines = [
    ...lines.slice(0, startIdx),
    ...lines.slice(endIdx + 1)
  ];
  let res = newLines.join('\n');
  res = res.replace("import { el, injectCSS } from './dom.js';", "import { el, loadCSS } from './dom.js';");
  res = res.replace("injectCSS('hud', CSS);", "loadCSS('hud', './src/ui/styles/hud.css');");

  fs.writeFileSync(path, res, 'utf8');
  console.log(`hud.js refactored: reduced from ${lines.length} to ${res.split('\n').length} lines.`);
}

