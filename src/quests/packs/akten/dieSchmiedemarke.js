import { defineQuest, L } from '../define.js';

export default defineQuest({
  id: 'dieSchmiedemarke', kind: 'side', size: 'klein', chapter: L('Stimmen der Auen', 'Voices of the Auen'),
  when: 'quest:firstBuilders',
  start: 'find', find: { area: 'hallgrub', at: { spot: 'lodge', dx: -3, dz: 4 }, prop: 'note', label: L('Eine gestempelte Eisenmarke auf dem Balken', 'A stamped iron mark on the beam') },
  title: L('Die alte Schmiedemarke', 'The Old Smith’s Mark'),
  summary: L('In der Bauhütte von Hallgrub klemmt eine verrostete Eisenmarke mit Heddas altem Lehrzeichen.', 'In the builders’ lodge of Hallgrub, a rusted iron mark bears Hedda’s old apprentice stamp.'),
  description: L(
    'Hedda Brunnhart hat nie erzählt, dass sie in jungen Jahren Werkzeuge für die Steinbrecher von Hallgrub geschmiedet hat.',
    'Hedda Brunnhart never mentioned forging tools for the quarrymen of Hallgrub in her younger years.'),
  offer: {
    say: [
      L('Auf dem Eisen ist ein kleiner Amboss mit zwei gekreuzten Zangen eingeschlagen – genau dasselbe Zeichen, das Hedda noch heute auf ihre besten Klingen setzt.', 'Stamped into the iron is a small anvil with two crossed tongs—the exact mark Hedda still strikes onto her finest blades.'),
    ],
    accept: L('Die Marke einstecken', 'Pocket the mark'),
    later: L('Liegen lassen', 'Leave it there'),
  },
  steps: [
    { id: 'hedda', kind: 'talk', area: 'town', who: 'aldric',
      obj: L('Zeige Hedda die Eisenmarke an der Schmiede', 'Show Hedda the iron mark at the smithy'),
      say: [
        L('Wo hast du die denn her? Aus der alten Bauhütte in Hallgrub? Vierzig Jahre ist das her – damals habe ich Borans Vater noch die Spitzhacken gestählt.', 'Where did you dig that up? From the old lodge in Hallgrub? That was forty years ago—back when I tempered pickaxes for Boran’s father.'),
        L('Hier, nimm den Schrott aus meiner Kiste. Wer altes Eisen ehrt, darf es auch neu schmieden.', 'Here, take the scrap from my chest. Anyone who honours old iron earns the right to forge it anew.'),
      ] },
    { id: 'ende', kind: 'end',
      title: L('Altes Eisen', 'Old Iron'),
      text: L('Hedda poliert die Marke und hängt sie über ihren eigenen Amboss.', 'Hedda polishes the mark and hangs it above her own anvil.'),
      do: { materials: { scrap: 24, dust: 10 }, resources: { iron: 55 } } },
  ],
  echo: [
    { by: 'aldric', say: L('Die alte Eisenmarke hängt über meinem Amboss. Passt genau dorthin.', 'The old iron mark hangs above my anvil. Belongs right there.') },
  ],
});
