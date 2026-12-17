import { defineQuest, L } from '../define.js';

export default defineQuest({
  id: 'schattenImSchankhaus', kind: 'side', size: 'mittel', chapter: L('Leute von Hallstein', 'People of Hallstein'),
  when: 'night & quest:silentBell',
  giver: 'elise',
  title: L('Klopfen am Brunnen', 'Knocking at the Well'),
  summary: L('Nachts hört Elise seltsame Klopfzeichen aus dem Stadtbrunnen, die in Richtung der Gruftruinen verhallen.', 'At night, Elise hears strange knocking from the town well that fades toward the crypt ruins.'),
  description: L(
    'Wenn Hallstein schläft, trägt der Brunnenschacht jeden Laut unter der Erde weiter. Elise bittet dich, der Sache in den Gruftruinen nachzugehen.',
    'When Hallstein sleeps, the well shaft carries every sound below ground. Elise asks you to trace the noise to the crypt ruins.'),
  offer: {
    say: [
      L('Erst dachte ich, ein Eimer schlägt an den Stein. Aber das war ein Takt – drei Schläge, Pause, drei Schläge. Seit der Klangturm schweigt, hört man es jede Nacht.', 'At first I thought a bucket was banging against the stone. Then I heard the rhythm—three taps, pause, three taps. Every night since the Chiming Tower fell silent.'),
    ],
    accept: L('Ich prüfe den Brunnen', 'I will check the well'),
    later: L('Heute Nacht nicht', 'Not tonight'),
  },
  steps: [
    { id: 'brunnen', kind: 'reach', area: 'town', at: 'well', r: 5,
      obj: L('Lausche am Stadtbrunnen in Hallstein', 'Listen at the town well in Hallstein'),
      log: L('Aus der Tiefe drang kaltes Summen, das nach Westen in die Gruftruinen wies.', 'A cold hum rose from the shaft, pointing west toward the crypt ruins.') },
    { id: 'gruft', kind: 'fight', area: 'greyfields', at: 'cryptRuins',
      foes: { theme: 'erde', n: 2 },
      obj: L('Räume die Gruftruinen in den Wendelauen', 'Clear the crypt ruins in the Wendelauen') },
    { id: 'bericht', kind: 'talk', area: 'town', who: 'elise',
      obj: L('Berichte Elise am Schankhaus', 'Report back to Elise at the tavern'),
      say: [L('Kein Klopfen mehr? Dann kann ich heute Nacht endlich die Läden schließen, ohne zu lauschen.', 'No more knocking? Then tonight I can finally bolt the shutters without listening.')] },
    { id: 'ende', kind: 'end',
      title: L('Stilles Wasser im Schacht', 'Still Water in the Shaft'),
      text: L('Der Brunnen von Hallstein gibt wieder klares Wasser ohne Widerhall.', 'Hallstein’s well draws clear water without an echo again.'),
      do: { bond: { volk: 1 }, resources: { essence: 35, stone: 30 } } },
  ],
  echo: [
    { by: 'elise', say: L('Am Brunnen herrscht wieder Ruhe bis zum Morgen.', 'The well stays quiet until morning now.') },
  ],
});
