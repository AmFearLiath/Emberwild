import { defineQuest, L } from '../define.js';

export default defineQuest({
  id: 'verlorenesBuendel', kind: 'side', size: 'mittel', chapter: L('Stimmen der Auen', 'Voices of the Auen'),
  when: 'quest:ashAtTheGate',
  start: 'find', find: { area: 'greyfields', at: { spot: 'eastField', dx: 4, dz: -3 }, prop: 'bundle', label: L('Ein verschnürtes Bündel im Acker', 'A tied bundle in the furrow') },
  title: L('Das vergessene Bündel', 'The Forgotten Bundle'),
  summary: L('Zwischen den Furchen des Ostfelds liegt ein verschnürtes Leinenbündel mit einem geprägten Krugdeckel.', 'Between the furrows of the east field lies a tied linen bundle holding a stamped tankard lid.'),
  description: L(
    'Wer immer dieses Bündel auf der Flucht verloren hat, kam aus Hallsteins Schankhaus – oder aus Gerwins Speicher.',
    'Whoever dropped this bundle while fleeing came either from Hallstein’s tavern or from Gerwin’s storehouse.'),
  offer: {
    say: [
      L('Im Bündel stecken drei silberne Löffel, ein kleiner Krugdeckel mit Schankhaus-Siegel und eine Liste voller Mehlsäcke.', 'Inside the bundle are three silver spoons, a small tankard lid stamped with the tavern seal, and a tally of flour sacks.'),
    ],
    accept: L('Das Bündel mitnehmen', 'Take the bundle'),
    later: L('Es liegen lassen', 'Leave it there'),
  },
  steps: [
    { id: 'wirtin', kind: 'talk', area: 'town', who: 'elise',
      obj: L('Frage Elise am Schankhaus nach dem Krugdeckel', 'Ask Elise at the tavern about the tankard lid'),
      say: [
        L('Das ist mein Deckel – und Gerwins Handschrift auf dem Zettel! Er wollte die Vorräte vor dem Sturm verstecken, hat aber das halbe Bündel auf dem Feld verloren.', 'That is my lid—and Gerwin’s hand on the tally! He meant to hide the stores before the storm, and dropped half the bundle in the field.'),
      ],
      choices: [
        { id: 'eliseGeben', label: L('Behalte du das Silber für das Schankhaus.', 'Keep the silver for the tavern.'), set: 'tavern',
          say: [L('Das vergesse ich dir nicht. Der nächste Krug geht auf mich!', 'I will not forget this. The next round is on me!')] },
        { id: 'gerwinGeben', label: L('Ich bringe die Liste erst noch zu Gerwin.', 'I will bring the tally to Gerwin first.'),
          say: [L('Ein gerechter Zug. Geh nur, er wartet an den Feldern.', 'A fair choice. Go on, he is waiting by the fields.')] },
      ] },
    { id: 'weiche', kind: 'branch', cases: [{ if: 'tavern', next: 'endeTavern' }], next: 'zuGerwin' },
    { id: 'zuGerwin', kind: 'talk', area: 'town', who: 'gerwin',
      obj: L('Übergib Gerwin seine Vorratsliste', 'Hand Gerwin his inventory tally'),
      say: [L('Jeder Sack zählt! Danke, dass du das Bündel nicht hast verrotten lassen.', 'Every sack counts! Thank you for not letting that bundle rot.')],
      next: 'endeGerwin' },
    { id: 'endeTavern', kind: 'end',
      title: L('Dank im Schankhaus', 'Gratitude at the Tavern'),
      text: L('Elise stellt das Silber zurück ins Regal und teilt Vorräte mit den Wachen.', 'Elise returns the silver to the shelf and shares supplies with the watch.'),
      do: { bond: { volk: 1 }, resources: { food: 60 } } },
    { id: 'endeGerwin', kind: 'end',
      title: L('Geordnete Speicher', 'Ordered Storehouses'),
      text: L('Gerwin streicht die fehlenden Säcke ab und spendet Korn und Holz für Hallstein.', 'Gerwin strikes off the missing sacks and donates grain and timber to Hallstein.'),
      do: { bond: { volk: 1 }, resources: { wood: 50, food: 40 } } },
  ],
  echo: [
    { by: 'elise', say: L('Das Silber steht wieder im Regal – diesmal sicher.', 'The silver is back on the shelf—safe this time.') },
  ],
});
