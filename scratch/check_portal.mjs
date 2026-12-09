import { vaelithI18n } from '../src/portal/vaelithI18n.js';
import { vaelithTheme } from '../src/portal/vaelithTheme.js';
import { vaelithSoundscape } from '../src/portal/vaelithSoundscape.js';

console.log('✓ vaelithI18n:', vaelithI18n.getLang());
console.log('✓ vaelithTheme:', vaelithTheme.getTheme());
console.log('✓ vaelithSoundscape:', typeof vaelithSoundscape.playResonanceChime === 'function');

