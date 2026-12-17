import { defineQuest, L } from '../define.js';

export default defineQuest({
  id: 'glanzDesSchankwirts', kind: 'side', size: 'klein', chapter: L('Die offenen Marken', 'The Open Marches'),
  when: 'evening & quest:brokenWeave',
  giver: 'elise',
  title: L('Des Wirts späte Rechnung', 'The Innkeeper’s Late Tally'),
  summary: L('In Malsken beklagt ein Gastwirt verschwundene Vorratsfässer nahe dem alten Steinbruch und der Kapellenruine.', 'In Malsken, an innkeeper mourns missing supply casks near the old quarry and chapel ruin.'),
  description: L(
    'Wer abends durch die Provinzen von Malsken reitet, sieht die Fackeln an den Minen und Ruinen flackern. Finde die Vorräte des Wirts.',
    'Whoever rides through Malsken’s provinces at dusk sees torches flickering by the quarries and ruins. Recover the innkeeper’s stores.'),
  offer: {
    say: [
      L('Drei Fässer Pökelfleisch und zwei Ballen Wolle – alles weg, kaum dass es dunkel wurde. Vom alten Steinbruch her hörte man gestern Metall klirren.', 'Three casks of salt meat and two bales of wool—all gone the moment dusk fell. Yesterday we heard iron clanking from the old quarry.'),
    ],
    accept: L('Ich sehe im Steinbruch nach', 'I will check the quarry'),
    later: L('Heute Abend nicht', 'Not this evening'),
  },
  steps: [
    { id: 'bruch', kind: 'fight', province: 3, at: 'mine',
      foes: { theme: 'werke', n: 2 },
      obj: L('Bezwinge die Wachwerke im alten Steinbruch von Malsken', 'Defeat the sentinels in the old quarry of Malsken') },
    { id: 'ruine', kind: 'reach', province: 3, at: 'ruins', r: 12,
      obj: L('Sichere die gestapelten Fässer in der Kapellenruine', 'Secure the stacked casks at the chapel ruin'),
      log: L('Die Fässer standen unversehrt hinter der eingestürzten Mauer.', 'The casks stood intact behind the fallen wall.') },
    { id: 'wirt', kind: 'talk', province: 3, at: 'inn', who: 'vil:innkeeper',
      obj: L('Kehre ins Gasthaus zurück', 'Return to the inn'),
      say: [L('Alle drei Fässer noch zu! Wie soll ich dir das bloß vergelten?', 'All three casks still sealed! How can I ever repay you?')],
      choices: [
        { id: 'dorf', label: L('Teile die Hälfte mit den Familien im Dorf.', 'Share half with the village families.'), set: 'volk',
          say: [L('Ein großes Herz. Die Leute von Malsken vergessen so etwas nicht.', 'A generous heart. The people of Malsken do not forget that.')] },
        { id: 'krone', label: L('Schicke einen Anteil als Steuerfrieden nach Hallstein.', 'Send a share as a peace-tithe to Hallstein.'),
          say: [L('Dann soll es beiden Orten dienen. Abgemacht.', 'Then let it serve both places. Agreed.')] },
      ] },
    { id: 'weiche', kind: 'branch', cases: [{ if: 'volk', next: 'endeVolk' }], next: 'endeHallstein' },
    { id: 'endeVolk', kind: 'end',
      title: L('Geteilte Tische', 'Shared Tables'),
      text: L('Im Gasthaus von Malsken brennt bis spät ein warmes Feuer für alle Nachbarn.', 'In Malsken’s inn, a warm fire burns late for every neighbour.'),
      do: { bond: { volk: 2, krone: 1 } } },
    { id: 'endeHallstein', kind: 'end',
      title: L('Karawanenfrieden', 'Caravan Peace'),
      text: L('Die Vorräte stärken Hallsteins Lager und sichern die Straße nach Malsken.', 'The stores bolster Hallstein’s stock and secure the road to Malsken.'),
      do: { bond: { krone: 2 }, resources: { food: 110, iron: 45 } } },
  ],
  echo: [
    { by: 'mirela', say: L('Aus Malsken kamen heute wieder frische Fässer und ein Gruß vom Wirt.', 'Fresh casks arrived from Malsken today, with greetings from the innkeeper.') },
  ],
});
