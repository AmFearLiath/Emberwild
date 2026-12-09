import fs from 'fs';

const markersCode = fs.readFileSync('f:/Emberwild/src/quests/markers.js', 'utf8');
const questsCode = fs.readFileSync('f:/Emberwild/src/data/text/quests.js', 'utf8');
const greyfieldsCode = fs.readFileSync('f:/Emberwild/src/world/areas/greyfields.js', 'utf8');

const targets = ['cryptRuins', 'voran', 'greenhouse', 'lyra', 'theron', 'pureCinder', 'weepingShrine'];
console.log('1. Checking QUEST_LOCATIONS in markers.js:');
for (const t of targets) {
  if (!markersCode.includes(t)) {
    throw new Error(`Target ${t} missing in markers.js`);
  }
  console.log(`  ✓ Found ${t} in markers.js`);
}

console.log('2. Checking ALIAS in markers.js:');
for (const t of targets) {
  const re = new RegExp(`${t}:\\s*\\[`);
  if (!re.test(markersCode)) {
    throw new Error(`ALIAS missing for ${t}`);
  }
  console.log(`  ✓ ALIAS mapped for ${t}`);
}

console.log('3. Checking zones in greyfields.js:');
for (const z of ['cryptRuins', 'greenhouse']) {
  if (!greyfieldsCode.includes(`id: '${z}'`)) {
    throw new Error(`Zone ${z} missing in greyfields.js`);
  }
  console.log(`  ✓ Zone ${z} present in greyfields.js`);
}

console.log('\nAll integrity checks passed 100%!');
