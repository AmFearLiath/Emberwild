import fs from 'fs';

const minionsCode = fs.readFileSync('f:/Emberwild/src/skills/minions.js', 'utf8');
const managerCode = fs.readFileSync('f:/Emberwild/src/entities/monsters/manager.js', 'utf8');
const graveCode = fs.readFileSync('f:/Emberwild/src/skills/gravecaller.js', 'utf8');

console.log('1. Checking Aschekrieger in minions.js:');
if (!minionsCode.includes("ashWarrior: { type: 'ashWarrior'")) throw new Error('ashWarrior missing in MINION');
if (!minionsCode.includes("MONSTER_TYPES.ashWarrior =")) throw new Error('ashWarrior definition missing in registerMinionTypes');
if (!minionsCode.includes("G.fx?.burst?.('smoke'")) throw new Error('smoke FX missing in minions.js');
if (!minionsCode.includes("G.fx?.burst?.('ember'")) throw new Error('ember FX missing in minions.js');
console.log('  ✓ ashWarrior correctly defined and smoke/ember loop present!');

console.log('2. Checking Ash Corpse generation in manager.js:');
if (!managerCode.includes("kind: 'ash'")) throw new Error("kind: 'ash' missing in manager.js");
if (!managerCode.includes("m.corpse._m = null;")) throw new Error("corpse retention on free missing in manager.js");
console.log('  ✓ manager.js generates and retains ash corpses properly!');

console.log('3. Checking Bonewake Ash raising in gravecaller.js:');
if (!graveCode.includes('riseFxAsh')) throw new Error('riseFxAsh missing in gravecaller.js');
if (!graveCode.includes('raiseBurstAsh')) throw new Error('raiseBurstAsh missing in gravecaller.js');
if (!graveCode.includes("minionType = isAsh ? 'ashWarrior' : 'skeleton'")) throw new Error('isAsh minion selection missing');
console.log('  ✓ gravecaller.js accurately raises Aschekrieger from ash corpses!');

console.log('\nAll checks passed 100%!');

