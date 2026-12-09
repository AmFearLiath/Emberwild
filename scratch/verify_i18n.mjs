import de from '../src/data/locales/de.js';
import en from '../src/data/locales/en.js';
import fs from 'fs';

console.log('Verifying i18n locales...');

const deKeys = Object.keys(de.building_window || {});
const enKeys = Object.keys(en.building_window || {});

const missingInEn = deKeys.filter(k => !enKeys.includes(k));
const missingInDe = enKeys.filter(k => !deKeys.includes(k));

if (missingInEn.length > 0) {
  console.error('Keys in DE but missing in EN:', missingInEn);
}
if (missingInDe.length > 0) {
  console.error('Keys in EN but missing in DE:', missingInDe);
}

// Check keys in buildingWindow.js
const bwPath = new URL('../src/ui/buildingWindow.js', import.meta.url);
const bwCode = fs.readFileSync(bwPath, 'utf8');
const keyRegex = /t\(['"]building_window\.([a-zA-Z0-9_]+)['"]/g;
let match;
const usedKeys = new Set();
while ((match = keyRegex.exec(bwCode)) !== null) {
  usedKeys.add(match[1]);
}

const missingUsedInDe = [...usedKeys].filter(k => !deKeys.includes(k));
const missingUsedInEn = [...usedKeys].filter(k => !enKeys.includes(k));

if (missingUsedInDe.length > 0) {
  console.error('Keys used in buildingWindow.js but missing in DE:', missingUsedInDe);
}
if (missingUsedInEn.length > 0) {
  console.error('Keys used in buildingWindow.js but missing in EN:', missingUsedInEn);
}

// Check settlement and settlement_crises parity between DE and EN
function compareDeepKeys(prefix, objDe, objEn) {
  let errCount = 0;
  for (const k of Object.keys(objDe || {})) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (objEn[k] === undefined) {
      console.error(`Key ${fullKey} present in DE but missing in EN!`);
      errCount++;
    } else if (typeof objDe[k] === 'object' && objDe[k] !== null) {
      errCount += compareDeepKeys(fullKey, objDe[k], objEn[k]);
    }
  }
  for (const k of Object.keys(objEn || {})) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (objDe[k] === undefined) {
      console.error(`Key ${fullKey} present in EN but missing in DE!`);
      errCount++;
    }
  }
  return errCount;
}

const settlementErrors = compareDeepKeys('settlement', de.settlement, en.settlement);
const crisesErrors = compareDeepKeys('settlement_crises', de.settlement_crises, en.settlement_crises);
const masterpieceErrors = compareDeepKeys('settlement_masterpieces', de.settlement_masterpieces, en.settlement_masterpieces);
const moraleErrors = compareDeepKeys('settlement_morale', de.settlement_morale, en.settlement_morale);
const commandErrors = compareDeepKeys('settlement_command', de.settlement_command, en.settlement_command);
const economyErrors = compareDeepKeys('settlement_economy', de.settlement_economy, en.settlement_economy);

if (missingInEn.length === 0 && missingInDe.length === 0 && missingUsedInDe.length === 0 && missingUsedInEn.length === 0 && settlementErrors === 0 && crisesErrors === 0 && masterpieceErrors === 0 && moraleErrors === 0 && commandErrors === 0 && economyErrors === 0) {
  console.log(`Success! All ${usedKeys.size} keys in buildingWindow.js and all settlement/crises/masterpiece/morale/command/economy keys exist in both DE and EN.`);
} else {
  process.exit(1);
}
