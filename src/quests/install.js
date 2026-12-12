// Progression install (pass 5 "progression"): G.difficulty, G.quests (+ Grey Fields quest objects and markers), the
// quest log (J), the HUD quest tracker, the difficulty selector and the ending sequence. One call from main.js.
import { G } from '../core/G.js';
import { ORDER } from '../engine/core/gameLoop.js';
import { installDifficulty } from '../game/difficulty.js';
import { installQuests } from './index.js?v=4';
import { DifficultyPanel } from '../ui/difficulty.js';
import { QuestLog } from '../ui/quests.js?v=4';
import { QuestTracker } from '../ui/questTracker.js?v=4';
import { Ending } from '../ui/ending.js';
import { installSagas } from './sagas/runtime.js';
import { installPacks } from './packs/packRunner.js';

export function installProgression(loop) {
  installDifficulty();
  installQuests(loop);
  installSagas(loop, ORDER.quests);   // Erzählungen: prozedurale Ortsaufträge der Dörfer (G.sagas)
  installPacks(loop, ORDER.quests);   // Questakten: handgeschriebene Quests aus Dateien (G.packs)
  const diffPanel = new DifficultyPanel(); diffPanel.init();
  const log = new QuestLog(); log.init();
  const tracker = new QuestTracker(); tracker.init();
  const ending = new Ending(); ending.init(loop);
  loop.add('questUi', ORDER.ui - 4, (rdt) => { log.handleInput(); tracker.update(rdt); }, { real: true });
  return G.quests;
}
