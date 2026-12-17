import { defineQuest, L } from '../define.js';

export default defineQuest({
  id: 'dasKalteFeuer', kind: 'side', size: 'klein', chapter: L('Stimmen der Auen', 'Voices of the Auen'),
  when: 'quest:whatSleeps',
  start: 'find', find: { area: 'welkmoor', at: { spot: 'westPools', dx: 3, dz: 2 }, prop: 'brazier', label: L('Eine Steinschale mit kalter Flamme', 'A stone basin with a cold flame') },
  title: L('Das kalte Feuer im Moor', 'The Cold Fire in the Fen'),
  summary: L('An den westlichen Tümpeln des Welkmoors brennt eine blaue Flamme ohne Hitze und zieht Schlickwelklinge an.', 'By the western pools of the Witherfen, a blue flame burns without heat and draws silt witherlings.'),
  description: L(
    'Wer diese Schale ins Moor gestellt hat, wollte den Nebel zurückhalten – doch seit der Flut unter dem Archiv schlägt die Flamme nach außen.',
    'Whoever set this basin in the fen meant to hold back the mist—yet since the flood beneath the archive, the flame has flared outward.'),
  offer: {
    say: [
      L('Deine Hand spürt keine Wärme über der Schale, nur ein trockenes Ziehen in den Fingerspitzen. Rund um den Tümpel raschelt es im Schilf.', 'Your hand feels no warmth above the basin, only a dry tug at your fingertips. All around the pool, reeds rustle.'),
    ],
    accept: L('Die Schale untersuchen', 'Inspect the basin'),
    later: L('Vorerst meiden', 'Leave it for now'),
  },
  steps: [
    { id: 'kampf', kind: 'fight', area: 'welkmoor', at: 'westPools',
      foes: { theme: 'erde', n: 2 },
      obj: L('Bezwinge die Schlickwelklinge an den westlichen Tümpeln', 'Defeat the silt witherlings at the western pools') },
    { id: 'senna', kind: 'talk', area: 'town', who: 'senna',
      obj: L('Berichte Hain-Hüterin Senna im Kräutergarten', 'Report to Grovekeeper Senna in the herb garden'),
      say: [
        L('Eine kalte Schale? Die alten Kräuterfrauen nutzten solche Becken gegen Sumpffäule. Danke, dass du die Schlickwelklinge vertrieben hast – ich nehme Asche und Moos für die Beete.', 'A cold basin? The old herb-women used basins like that against fen-rot. Thank you for driving off the silt witherlings—I will gather the ash and moss for our beds.'),
      ] },
    { id: 'ende', kind: 'end',
      title: L('Beruhigte Tümpel', 'Calmed Pools'),
      text: L('Sennas Kräuter wachsen kräftiger, und der Nebel über dem westlichen Moor sinkt.', 'Senna’s herbs grow stronger, and the mist over the western fen settles.'),
      do: { bond: { volk: 1 }, resources: { essence: 50, food: 40 } } },
  ],
  echo: [
    { by: 'senna', say: L('Das Moos von den Tümpeln schlägt gut an.', 'The moss from the pools is taking root well.') },
  ],
});
