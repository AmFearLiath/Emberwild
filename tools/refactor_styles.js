const fs = require('fs');

const configs = [
  {
    file: 'src/ui/settlementPanel.js',
    cssName: 'crown.css',
    cssId: 'settlement-crown',
  },
  {
    file: 'src/ui/buildingWindow.js',
    cssName: 'buildingWindow.css',
    cssId: 'building-window',
  },
  {
    file: 'src/ui/mountPanel.js',
    cssName: 'mountPanel.css',
    cssId: 'mount-panel',
  },
  {
    file: 'src/ui/breedingPanel.js',
    cssName: 'breedingPanel.css',
    cssId: 'breeding-panel',
  },
  {
    file: 'src/worldsys/director.js',
    cssName: 'director.css',
    cssId: 'director-crisis',
  },
];

configs.forEach(({ file, cssName, cssId }) => {
  const fullPath = 'f:/Emberwild/' + file;
  let content = fs.readFileSync(fullPath, 'utf8');
  const lines = content.split('\n');

  const startIdx = lines.findIndex((l) => l.includes('const CSS = `'));
  if (startIdx === -1) {
    console.log(file + ': const CSS = ` already removed or not found.');
    return;
  }

  let endIdx = -1;
  for (let i = startIdx + 1; i < lines.length; i++) {
    if (lines[i].trim() === '`;') {
      endIdx = i;
      break;
    }
  }

  if (endIdx === -1) {
    console.error(file + ': Could not find closing `; for CSS.');
    return;
  }

  const newLines = [...lines.slice(0, startIdx), ...lines.slice(endIdx + 1)];
  let res = newLines.join('\n');

  // Replace injectCSS with loadCSS
  res = res.replace(/injectCSS/g, 'loadCSS');
  res = res.replace(
    new RegExp(`loadCSS\\(['"]${cssId}['"],\\s*CSS\\);`, 'g'),
    `loadCSS('${cssId}', './src/ui/styles/${cssName}');`
  );

  fs.writeFileSync(fullPath, res, 'utf8');
  console.log(
    `Successfully refactored ${file}: reduced from ${lines.length} to ${
      res.split('\n').length
    } lines (saved ${endIdx - startIdx + 1} lines).`
  );
});

