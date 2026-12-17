import { defineQuest, L } from '../define.js';

export default defineQuest({
  id: 'kaelsSpuren', kind: 'side', size: 'mittel', chapter: L('Stimmen der Auen', 'Voices of the Auen'),
  when: 'quest:stonesOfHallgrub',
  giver: 'kael',
  title: L('Gezeichnete Stämme', 'Marked Timber'),
  summary: L('Holzfäller Kael findet Splitter aus blauem Kristall tief im Holz nahe dem Wendelbach.', 'Woodcutter Kael finds splinters of blue crystal buried deep in timber near the Wendel brook.'),
  description: L(
    'Alte Eichen am Wendelbach sind um Kristalladern herumgewachsen. Kael braucht Hilfe im Wäldchen, damit keine Säge an den Splittern zerspringt.',
    'Old oaks along the Wendel brook have grown around veins of crystal. Kael needs help in the grove before another saw shatters against the shards.'),
  offer: {
    say: [
      L('Zwei Sägeblätter hat es mir heute zerrissen. Mitten im Kernholz stecken Splitter, als hätte der Boden sie von unten hochgedrückt.', 'It snapped two saw blades on me today. Splinters are buried right in the heartwood, as if the earth pushed them up from below.'),
    ],
    accept: L('Ich sehe mir das Wäldchen an', 'I will inspect the grove'),
    later: L('Ein andermal, Kael', 'Another time, Kael'),
  },
  steps: [
    { id: 'waeldchen', kind: 'fight', area: 'klause', at: 'grove',
      foes: { theme: 'erde', n: 2 },
      obj: L('Vertreibe die Wühler im Wäldchen am Wendelbach', 'Drive off the burrowers in the grove on the Wendel brook') },
    { id: 'wahl', kind: 'talk', area: 'town', who: 'kael',
      obj: L('Bringe Kael Nachricht vom Wäldchen', 'Bring Kael word from the grove'),
      say: [L('Gut, dass die Biester weg sind. Und was mache ich mit den zwei Kristallspänen?', 'Good that those beasts are gone. And what should I do with the two crystal shavings?')],
      choices: [
        { id: 'hedda', label: L('Gib sie Hedda für ihre Amboss-Keile.', 'Give them to Hedda for her anvil wedges.'), set: 'schmiede',
          say: [L('Hedda weiß wenigstens, was hart ist.', 'At least Hedda knows what is hard.')] },
        { id: 'gerlach', label: L('Gerlach soll sie für seine Karten prüfen.', 'Let Gerlach examine them for his charts.'),
          say: [L('Wenn der alte Mann Freude daran hat, meinetwegen.', 'If the old man gets joy from them, fair enough.')] },
      ] },
    { id: 'weiche', kind: 'branch', cases: [{ if: 'schmiede', next: 'endeSchmiede' }], next: 'endeGelehrter' },
    { id: 'endeSchmiede', kind: 'end',
      title: L('Harter Span', 'Hard Shaving'),
      text: L('Hedda schlägt die Kristallspäne in ihre Zangen und zahlt Kael gutes Eisen.', 'Hedda sets the crystal shavings into her tongs and pays Kael in good iron.'),
      do: { materials: { scrap: 18 }, resources: { iron: 45, wood: 50 } } },
    { id: 'endeGelehrter', kind: 'end',
      title: L('Wachsende Adern', 'Growing Veins'),
      text: L('Gerlach zeichnet die Wuchsrichtung der Späne in seine Karte der Wendelauen.', 'Gerlach charts the growth angle of the shavings on his map of the Wendelauen.'),
      do: { bond: { tiefe: 1 }, materials: { dust: 14 }, resources: { essence: 40 } } },
  ],
  echo: [
    { by: 'kael', say: L('Die Sägen laufen wieder durch die Eichen ohne einen Funken.', 'The saws run through the oaks again without a single spark.') },
  ],
});
