import { defineQuest, L } from '../define.js';

export default defineQuest({
  id: 'gefluesterInDerProvinz', kind: 'side', size: 'klein', chapter: L('Die offenen Marken', 'The Open Marches'),
  when: 'quest:intoHollow',
  giver: 'mirela',
  title: L('Geflüster am Dorfrand', 'Whispers at the Village Edge'),
  summary: L('Eine Krämerin in der Brannmark fürchtet um ihre Karren, seit Splitterschützen das verlassene Gehöft besetzt halten.', 'A merchant in Brannmark fears for her wagons since shard-archers occupied the abandoned farmstead.'),
  description: L(
    'Ohne die Straße durch die äußeren Höfe bleiben die Provinzen abgeschnitten. Räume das verlassene Gehöft für die Krämerin.',
    'Without the road past the outer farmsteads, the provinces stay cut off. Clear the abandoned farm for the merchant.'),
  offer: {
    say: [
      L('Meine zwei Karren sollten schon seit gestern hier sein! Am verlassenen Gehöft draußen pfeifen Splitter über den Zaun, sobald sich ein Rad dreht.', 'My two wagons should have arrived yesterday! Out at the abandoned farmstead, shards whistle over the fence the moment a wheel turns.'),
    ],
    accept: L('Ich räume den Weg', 'I will clear the road'),
    later: L('Jetzt nicht', 'Not right now'),
  },
  steps: [
    { id: 'gehoeft', kind: 'fight', province: 1, at: 'farm',
      foes: { theme: 'welk', n: 2 },
      obj: L('Vertreibe die Splitterschützen am verlassenen Gehöft', 'Drive off the shard-archers at the abandoned farmstead') },
    { id: 'dank', kind: 'talk', province: 1, at: 'plaza', who: 'vil:merchant',
      obj: L('Berichte der Krämerin auf dem Dorfplatz', 'Report back to the merchant on the village square'),
      say: [
        L('Meine Fahrer winken schon vom Hügel! Nimm diese Vorräte für Hallstein – wir sitzen alle auf derselben Straße.', 'My drivers are waving from the hill already! Take these stores for Hallstein—we all share the same road.'),
      ] },
    { id: 'ende', kind: 'end',
      title: L('Offene Achsen', 'Open Axles'),
      text: L('Die Karren rollen wieder auf den Dorfplatz der Brannmark.', 'The wagons roll into the village square of Brannmark once more.'),
      do: { bond: { volk: 2 }, resources: { wood: 65, food: 65 } } },
  ],
  echo: [
    { by: 'mirela', say: L('Die Karren aus der Brannmark rollen wieder pünktlich ein.', 'The wagons from Brannmark are rolling in on time again.') },
  ],
});
