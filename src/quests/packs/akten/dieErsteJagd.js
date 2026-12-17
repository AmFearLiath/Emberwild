import { defineQuest, L } from '../define.js';

export default defineQuest({
  id: 'dieErsteJagd', kind: 'side', size: 'klein', chapter: L('Bestien & Geflecht', 'Beasts & Weave'),
  when: 'quest:theIronHound & level>=10',
  giver: 'theron',
  title: L('Bewährungsprobe im Riss', 'Trial Inside the Rift'),
  summary: L('Bestienmeister Theron will wissen, ob dein Gefährte auch dem Druck eines geschlossenen Geflechtrisses standhält.', 'Beastmaster Theron wants to know whether your companion can withstand the pressure inside a Weave Rift.'),
  description: L(
    'Theron Eisenfaust hält nichts von zahmen Prüfungen. Bezwinge Wachwerke und schließe einen Geflechtriss durch Hallsteins Obelisken.',
    'Theron Ironfist has no patience for tame trials. Defeat sentinels and seal a Weave Rift through Hallstein’s obelisk.'),
  offer: {
    say: [
      L('Ein Tier, das nur im Stall glänzt, taugt für keinen Sturm. Geh an den Rissobelisken, stelle dich einem Geflechtriss und zeig mir, dass ihr beide aus demselben Eisen seid.', 'A beast that only shines in a stable is no use in a storm. Go to the rift obelisk, face a Weave Rift, and show me you two are forged from the same iron.'),
    ],
    accept: L('Wir stellen uns dem Riss', 'We will face the rift'),
    later: L('Noch nicht, Theron', 'Not yet, Theron'),
  },
  steps: [
    { id: 'riss', kind: 'deed', on: 'rift', count: 1,
      obj: L('Schließe einen Geflechtriss über den Rissobelisken in Hallstein', 'Seal a Weave Rift via the rift obelisk in Hallstein'),
      hint: L('Der Rissobelisk steht auf dem Platz in Hallstein.', 'The rift obelisk stands on the square in Hallstein.') },
    { id: 'theron', kind: 'talk', area: 'town', who: 'theron',
      obj: L('Kehre zu Theron Eisenfaust nach Hallstein zurück', 'Return to Theron Ironfist in Hallstein'),
      say: [
        L('Kein Zittern in den Händen und kein Staub im Fell. Gut. Nimm dieses Halsband – es wurde geschmiedet, bevor die ersten Mauern standen.', 'No tremor in your hands and no dust in the coat. Good. Take this collar—it was forged before the first walls were raised.'),
      ] },
    { id: 'ende', kind: 'end',
      title: L('Geprüfte Gefährten', 'Tested Companions'),
      text: L('Theron nickt dir und deinem Tier anerkennend zu.', 'Theron gives you and your beast a rare nod of respect.'),
      do: { bond: { volk: 2 }, materials: { embers: 6 } } },
  ],
  echo: [
    { by: 'theron', say: L('Wer durch einen Riss geht, fürchtet keine Straße mehr.', 'Anyone who walks through a rift fears no road anymore.') },
  ],
});
