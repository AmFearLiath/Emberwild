import { defineQuest, L } from '../define.js';

export default defineQuest({
  id: 'glutImStall', kind: 'side', size: 'klein', chapter: L('Leute von Hallstein', 'People of Hallstein'),
  when: 'quest:ashAtTheGate',
  giver: 'garrick',
  title: L('Unruhe im Stall', 'Restless Stables'),
  summary: L('Garricks Fohlen scheuen seit dem Sturm vor dem Geruch nach Asche aus dem Südwesten.', 'Garrick’s colts have shied away from the scent of ash drifting in from the southwest since the assault.'),
  description: L(
    'Stallmeister Garrick kennt jedes Zittern seiner Tiere. Seit den Gefechten am Tor riechen die Pferde eine Spur am alten Wolfslager in den Wendelauen.',
    'Stablemaster Garrick knows every tremor in his horses. Since the fighting at the gate, the mares have caught a scent drifting from the old wolf den in the Wendelauen.'),
  offer: {
    say: [
      L('Sie stampfen die ganze Nacht gegen die Bohlen. Nicht aus Hunger – da draußen schleicht etwas ums alte Wolfslager, und der Wind trägt den Geruch direkt in die Boxen.', 'They have been stamping against the planks all night. Not from hunger—something is prowling near the old wolf den, and the wind carries the stench straight into the stalls.'),
      L('Schau bitte nach, bevor mir eines der Fohlen ausbricht.', 'Go and have a look before one of the colts bolts.'),
    ],
    accept: L('Ich sehe am Wolfslager nach', 'I will check the wolf den'),
    later: L('Später, Garrick', 'Later, Garrick'),
  },
  steps: [
    { id: 'spur', kind: 'fight', area: 'greyfields', at: 'wolfDen',
      foes: { theme: 'welk', n: 2 },
      obj: L('Vertreibe die Welklinge am Wolfslager in den Wendelauen', 'Drive off the witherlings at the wolf den in the Wendelauen'),
      log: L('Am Wolfslager hockten mehrere Welklinge im Unterholz.', 'Several witherlings were crouching in the brush by the wolf den.') },
    { id: 'bericht', kind: 'talk', area: 'town', who: 'garrick',
      obj: L('Berichte Garrick am Stall in Hallstein', 'Report back to Garrick at the stables in Hallstein'),
      say: [
        L('Der Wind hat gedreht, und die Stuten stehen wieder ruhig. Hier, nimm das für deine Mühe – und meine Pferde merken sich, wer ihnen Ruhe verschafft.', 'The wind has shifted and the mares are standing calm again. Here, take this for your trouble—and my horses remember who brings them peace.'),
      ] },
    { id: 'ende', kind: 'end',
      title: L('Ruhige Boxen', 'Quiet Stalls'),
      text: L('Garricks Stall atmet auf. Die jungen Tiere lassen sich wieder anstandslos satteln.', 'Garrick’s stables breathe easy again. The young horses take the saddle without a flinch.'),
      do: { bond: { volk: 1 }, resources: { food: 45, wood: 25 } } },
  ],
  echo: [
    { by: 'garrick', say: L('Die Fohlen stehen wieder ruhig in den Boxen.', 'The colts are standing calm in their stalls again.') },
  ],
});
