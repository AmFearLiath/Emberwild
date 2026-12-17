import { defineQuest, L } from '../define.js';

export default defineQuest({
  id: 'abendwacheAmTor', kind: 'side', size: 'klein', chapter: L('Leute von Hallstein', 'People of Hallstein'),
  when: 'evening & quest:roadToWendelhain',
  giver: 'torin',
  title: L('Die späte Wache', 'The Late Watch'),
  summary: L('In der Abenddämmerung bittet Torin dich um einen raschen Gang am zerbrochenen Karren und hinaus auf die Straße.', 'At dusk, Torin asks you to check the broken cart and the road just outside the gate.'),
  description: L(
    'Torin übernimmt die Abendwache am Burgtor, doch am zerbrochenen Karren vor den Mauern knackt das Holz im Dunkeln verdächtig.',
    'Torin takes the evening watch at the castle gate, yet by the broken cart outside the walls, timber creaks suspiciously in the dusk.'),
  offer: {
    say: [
      L('Ich darf meinen Posten am Tor nicht verlassen, aber draußen am zerbrochenen Karren bewegt sich etwas zwischen den Speichen. Kannst du kurz nachsehen?', 'I cannot leave my post at the gate, yet something is shifting between the spokes of the broken cart. Could you take a quick look?'),
    ],
    accept: L('Ich gehe die Straße ab', 'I will walk the road'),
    later: L('Nicht heute Abend', 'Not this evening'),
  },
  steps: [
    { id: 'karren', kind: 'reach', area: 'town', at: 'cart', r: 6,
      obj: L('Prüfe den zerbrochenen Karren in Hallstein', 'Check the broken cart in Hallstein'),
      log: L('Am Karren lagen frische Schleifspuren im Staub.', 'Fresh drag marks lay in the dust beside the cart.') },
    { id: 'strasse', kind: 'fight', area: 'greyfields', at: 'road',
      foes: { theme: 'welk', n: 1 },
      obj: L('Vertreibe die Späher am Feldweg', 'Clear the scouts along the field road') },
    { id: 'wache', kind: 'talk', area: 'town', who: 'torin',
      obj: L('Melde Torin am Tor, dass der Weg frei ist', 'Tell Torin at the gate that the road is clear'),
      say: [L('Danke! Ich hatte schon befürchtet, der Hauptmann sieht mich hier schwitzen.', 'Thank you! I was already afraid the Captain would see me sweating here.')],
      choices: [
        { id: 'lob', label: L('Gute Augen für eine späte Schicht.', 'Sharp eyes for a late shift.'), do: { bond: { volk: 1 } },
          say: [L('Das höre ich selten hier. Danke dir.', 'I do not hear that often here. Thank you.')] },
        { id: 'mahnung', label: L('Nächstes Mal meldest du es sofort Oswin.', 'Next time report it to Oswin at once.'), do: { resources: { wood: 15 } },
          say: [L('Jawohl. Versprochen.', 'Yes, understood. I promise.')] },
      ] },
    { id: 'ende', kind: 'end',
      title: L('Stille vor dem Tor', 'Quiet Before the Gate'),
      text: L('Torin richtet den Speer auf. Bis zum Morgengrauen bleibt der Feldweg ruhig.', 'Torin straightens his spear. Until dawn, the field road stays quiet.'),
      do: { bond: { volk: 1 } } },
  ],
  echo: [
    { by: 'torin', say: L('Der Karren steht ruhig. Kein Knacken mehr am Abend.', 'The cart sits quiet. No more creaking at dusk.') },
  ],
});
