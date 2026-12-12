// wenzelsLampe: Der Held hat die Glocke zum Schweigen gebracht. Jemand hat nach ihr gelebt.
// Kern: Wenzel zündete vierzig Jahre lang beim dritten Schlag die Lampe am Torhügel an. Ohne Schlag weiß er nicht mehr, wann.
// Wahrheit: Die Glocke schlug jede Nacht ein wenig früher. Er wusste es, führte Buch und sagte nichts, aus Angst, man nehme
//   ihm die Aufgabe. Wer das Buch liest, merkt es vor ihm.
// Entscheidung: Darf er die Glocke noch einmal schlagen (gefährlich, aber ein Abschied)? Und wer sagt künftig, wann Nacht ist?
// Dient zugleich als Musterakte für das Handbuch: search, hunt, talk mit Nachfragen, guard, escort, use, branch, drei Ausgänge.
import { defineQuest, L } from '../define.js';

export default defineQuest({
  id: 'wenzelsLampe', kind: 'side', size: 'mittel', chapter: L('Leute von Hallstein', 'People of Hallstein'),
  when: 'quest:silentBell & level>=4',
  giver: 'elise',
  title: L('Wenzels Lampe', 'Wenzel’s Lamp'),
  summary: L('Seit die Glocke schweigt, brennt am Torhügel kein Licht mehr. Und Wenzel ist fort.', 'Since the bell fell silent, no light burns on the gate hill. And Wenzel is gone.'),
  description: L(
    'Vierzig Jahre lang hat der alte Wenzel beim dritten Glockenschlag die Lampe am Torhügel angezündet. Du hast die Glocke zum Schweigen gebracht. Niemand hat daran gedacht, was Wenzel jetzt macht. Elise schon.',
    'For forty years old Wenzel lit the lamp on the gate hill at the third toll. You silenced the bell. Nobody stopped to think what Wenzel would do now. Elise did.'),

  offer: {
    say: [
      L('Du hast den Turm still gemacht. Alle schlafen besser, sagen sie. Ich stelle seitdem jeden Abend einen Teller hin, und er bleibt voll.',
        'You quieted the tower. Everyone sleeps better, they say. Every evening since, I have set out a plate, and it stays full.'),
      L('Wenzel. Der mit der Lampe. Beim dritten Schlag ging er hinaus auf den Torhügel, vierzig Jahre lang, auch mit Fieber. Jetzt schlägt nichts mehr, und seit drei Tagen hat ihn keiner gesehen.',
        'Wenzel. The one with the lamp. At the third toll he walked out to the gate hill, forty years, fever or no. Now nothing tolls, and nobody has seen him for three days.'),
      L('Gestern ist ein Fuhrmann im Dunkeln in den Graben gefahren. Da haben die Leute gefragt, wo das Licht bleibt. Nach Wenzel hat keiner gefragt.',
        'Last night a carter drove into the ditch in the dark. So people asked where the light was. Nobody asked where Wenzel was.'),
    ],
    accept: L('Ich sehe auf dem Torhügel nach.', 'I will look on the gate hill.'),
    later: L('Er wird schon wiederkommen.', 'He will turn up.'),
    thanks: [L('Sein Teller steht heute Abend wieder da. Sag ihm das, wenn du ihn findest.', 'His plate will be out again tonight. Tell him that, if you find him.')],
  },

  figures: {
    wenzel: {
      name: L('Wenzel', 'Wenzel'), title: L('Lampenwärter', 'Lamp keeper'), look: 'hesk',
      nod: L('Früher hätte ich dir sagen können, wie spät es ist.', 'There was a time I could have told you the hour.'),
      stand: [{ area: 'greyfields', at: { spot: 'gateHill', dx: 3, dz: -2 }, after: true, if: 'selbst' }],
    },
  },

  steps: [
    { id: 'huegel', kind: 'search', area: 'greyfields', at: 'gateHill', label: L('Torhügel', 'Gate hill'),
      obj: L('Sieh auf dem Torhügel nach Wenzels Lampe', 'Look for Wenzel’s lamp on the gate hill'),
      hint: L('Der Hügel liegt gleich vor dem Burgtor in den Wendelauen.', 'The hill lies just outside the castle gate, in the Wendelauen.'),
      log: L('Am Torhügel lag Wenzels Buch, aber keine Lampe.', 'Wenzel’s book lay on the gate hill, but no lamp.'),
      finds: [
        { prop: 'bundle', label: L('Ölkanne und Decke', 'Oil can and blanket'),
          text: L('Eine Decke, sauber gefaltet. Eine Ölkanne, bis zum Rand voll. Er ist nicht gegangen, weil ihm das Öl fehlte. Der Haken, an dem die Lampe hing, ist leer.', 'A blanket, neatly folded. An oil can, filled to the brim. He did not leave for want of oil. The hook where the lamp hung is empty.'),
          clue: L('Wenzel hat die Lampe mitgenommen.', 'Wenzel took the lamp with him.') },
        { prop: 'page', label: L('Ein Buch voller Striche', 'A book full of tally marks'),
          text: L('Vierzig Jahre Striche, für jede Nacht einen, daneben die Stunde des dritten Schlags. Du blätterst. Die Stunde wandert. Jede Nacht ein wenig früher. Am Rand steht, klein: „Nicht sagen. Sonst schicken sie einen Jüngeren.“', 'Forty years of marks, one for each night, and beside each the hour of the third toll. You turn the pages. The hour drifts. Every night a little earlier. In the margin, small: “Do not tell. They would send someone younger.”'),
          clue: L('Die Glocke ging seit vierzig Jahren falsch. Wenzel wusste es.', 'The bell had been wrong for forty years. Wenzel knew.') },
        { prop: 'tracks', label: L('Spuren eines alten Mannes', 'An old man’s tracks'),
          text: L('Kurze Schritte, der rechte Fuß schleift. Sie führen nicht heim. Sie führen den Feldweg hinauf, dorthin, wo am Himmel der Turm steht.', 'Short steps, the right foot dragging. They do not lead home. They lead up the field road, towards the place where the tower stands against the sky.'),
          clue: L('Seine Spur führt zum Klangturm.', 'His trail leads to the Chiming Tower.') },
      ] },

    { id: 'strasse', kind: 'hunt', area: 'greyfields', at: 'road', target: 'ghoul', count: 6, label: L('Feldweg', 'Field road'),
      obj: L('Mach den dunklen Feldweg wieder sicher', 'Make the dark field road safe again'),
      log: L('Wo früher das Licht hinreichte, standen Welklinge.', 'Where the light used to reach, witherlings stood.'),
      foes: { theme: 'welk', n: 2, toast: L('Sie stehen genau dort, wo früher Wenzels Licht aufhörte.', 'They stand exactly where Wenzel’s light used to end.') },
      done: [L('Als der letzte liegt, fällt dir auf, wie dunkel es hier ist. Eine Lampe auf einem Hügel. Mehr war es nie. Es hat gereicht.', 'When the last one falls, you notice how dark it is here. One lamp on one hill. It was never more than that. It was enough.')] },

    { id: 'turm', kind: 'talk', area: 'belltower', at: 'hall', who: '@wenzel',
      obj: L('Finde Wenzel im Klangturm', 'Find Wenzel in the Chiming Tower'),
      log: L('Wenzel saß im Klangturm und wartete auf den dritten Schlag.', 'Wenzel sat in the Chiming Tower, waiting for the third toll.'),
      say: [
        L('Leise. Ich horche. Wenn man lange genug horcht, hört man, dass da nichts ist.', 'Quiet. I am listening. Listen long enough and you can hear that nothing is there.'),
        L('Du bist das also gewesen. Ich bin dir nicht böse. Es ist nur so: Ich weiß nicht mehr, wann Nacht ist. Dunkel wird es von allein. Aber wann ist es meine Nacht?', 'So it was you. I am not angry. It is only this: I no longer know when it is night. It gets dark by itself. But when is it my night?'),
        L('Ich bin heraufgekommen, um sie noch einmal zu schlagen. Mit der Hand. Dann trage ich die Lampe heim und lösche sie, und dann war es das.', 'I came up to strike it one more time. By hand. Then I carry the lamp home and put it out, and that will be that.'),
      ],
      choices: [
        { id: 'warum', ask: true, label: L('Warum die Lampe, all die Jahre?', 'Why the lamp, all those years?'),
          say: [L('Meine Frau kam von Wendelhain herauf, im Herbst, mit dem Korb. Beim dritten Schlag wollte sie da sein. Es war dunkel am Hügel. Am nächsten Abend habe ich ein Licht hingehängt. Man hört mit so etwas nicht auf, nur weil es zu spät ist.', 'My wife was coming up from Wendelhain, in autumn, with her basket. She meant to be home by the third toll. It was dark on the hill. The next evening I hung a light there. You do not stop a thing like that merely because it is too late.')] },
        { id: 'buch', ask: true, label: L('Ich habe dein Buch gelesen. Die Glocke ging falsch.', 'I read your book. The bell was wrong.'), set: 'offen',
          say: [L('Jede Nacht ein bisschen. Zuletzt habe ich die Lampe am hellen Nachmittag angezündet, wenn niemand hinsah, und am Abend so getan, als käme ich gerade. Vierzig Jahre habe ich einer Glocke geglaubt statt meinen Augen. Sag es nicht Elise.', 'A little each night. Towards the end I lit the lamp in broad afternoon, when nobody looked, and in the evening I pretended to have just arrived. Forty years I believed a bell over my own eyes. Do not tell Elise.')] },
        { id: 'schlagen', label: L('Schlag sie an. Einmal noch. Ich passe auf.', 'Strike it. Once more. I will keep watch.'), set: 'geschlagen', next: 'schlag',
          say: [L('Wirklich? Dann stell dich zwischen mich und die Tür. Was früher auf sie gehört hat, hört vielleicht noch immer.', 'Truly? Then stand between me and the door. Whatever used to listen to it may be listening still.')] },
        { id: 'gehen', label: L('Die Lampe braucht keine Glocke. Komm mit heim.', 'The lamp needs no bell. Come home with me.'), next: 'heimweg',
          say: [L('Du redest wie sie. Na gut. Aber du gehst vorn, und wenn ich stehen bleibe, dann nicht, weil ich müde bin.', 'You talk like her. Very well. But you walk ahead, and if I stop, it is not because I am tired.')] },
      ] },

    { id: 'schlag', kind: 'guard', area: 'belltower', at: 'arena', prop: 'shrine', label: L('Die verstummte Glocke', 'The silent bell'), waves: 2,
      obj: L('Steh Wache, während Wenzel die Glocke schlägt', 'Stand guard while Wenzel strikes the bell'),
      log: L('Wenzel schlug die Glocke ein letztes Mal.', 'Wenzel struck the bell one last time.'),
      intro: L('Ein Schlag, unsauber, von Menschenhand. Unten in den Gängen hebt etwas den Kopf.', 'One stroke, uneven, by a human hand. Down in the passages something raises its head.'),
      foes: { theme: 'werke' }, do: [{ fragment: 'tiefe' }],
      done: [
        L('Der Ton geht durch den Stein und durch dich und hört irgendwann auf. Wenzel hält die Hand an die Bronze, bis sie stillsteht.', 'The note passes through the stone and through you and at some point it ends. Wenzel keeps his hand on the bronze until it is still.'),
        L('Dann hört ihr es beide. Darunter, sehr tief, ist noch ein Ton. Der war immer da. Man konnte ihn nur nie hören, solange die Glocke schlug.', 'Then you both hear it. Beneath, very deep, there is another note. It was always there. You could never hear it while the bell was ringing.'),
      ] },

    { id: 'heimweg', kind: 'escort', area: 'greyfields', who: '@wenzel', at: 'road', to: 'gateHill',
      obj: L('Bring Wenzel über den Feldweg zum Torhügel', 'See Wenzel along the field road to the gate hill'),
      log: L('Ihr seid den Feldweg gemeinsam gegangen, er mit der Lampe.', 'You walked the field road together, he with the lamp.'),
      foes: { theme: 'welk' },
      done: [L('Hier ist der Haken. Siehst du? Vom Seil ganz blank. Das war ich.', 'Here is the hook. See? Worn bright by the rope. That was me.')] },

    { id: 'docht', kind: 'use', area: 'greyfields', at: 'gateHill', prop: 'brazier', label: L('Die kalte Lampe', 'The cold lamp'),
      obj: L('Entscheide mit Wenzel, wann die Lampe brennt', 'Decide with Wenzel when the lamp should burn'),
      log: L('Die Lampe am Torhügel brennt wieder.', 'The lamp on the gate hill burns again.'),
      do: [{ phase: 'evening' }, { toast: L('Ihr wartet, bis es Abend wird. Dann brennt das Licht.', 'You wait until evening comes. Then the light burns.') }],
      say: [
        { if: 'geschlagen', t: L('Wenzel hängt die Lampe an den Haken. Seine Hände zittern noch vom Schlag. „Das war sie“, sagt er. „Jetzt ist es gut.“', 'Wenzel hangs the lamp on its hook. His hands still tremble from the stroke. “That was her,” he says. “Now it is all right.”') },
        { if: '!geschlagen', t: L('Wenzel hängt die Lampe an den Haken und sieht nicht zum Turm zurück. Es kostet ihn etwas.', 'Wenzel hangs the lamp on its hook and does not look back at the tower. It costs him something.') },
        L('„Und wann?“, fragt er. „Einer muss doch sagen, wann.“ Der Docht ist neu. Er hält dir die Zunderdose hin.', '“And when?” he asks. “Someone has to say when.” The wick is new. He holds out the tinderbox to you.'),
      ],
      choices: [
        { id: 'augen', label: L('„Wenn du deine Hand nicht mehr erkennst. Trau deinen Augen.“', '“When you can no longer make out your hand. Trust your eyes.”'), set: 'selbst',
          say: [
            { if: 'offen', t: L('Er lacht, zum ersten Mal. „Meinen Augen. Nach vierzig Jahren.“ Er nimmt das Buch, schlägt eine leere Seite auf und schreibt keine Stunde hinein. Nur: „dunkel“.', 'He laughs, for the first time. “My eyes. After forty years.” He takes the book, opens a blank page and writes no hour in it. Only: “dark”.') },
            { if: '!offen', t: L('Er hält die Hand vor das Gesicht, lange. „Jetzt“, sagt er dann und klingt überrascht, dass er das darf.', 'He holds his hand before his face for a long while. “Now,” he says then, and sounds surprised that he is allowed to.') },
          ] },
        { id: 'wache', label: L('„Das Tor übernimmt sie. Du hast genug Nächte gewacht.“', '“The gate will take it over. You have watched enough nights.”'), set: 'wache', cost: { gold: 40 },
          say: [L('Du legst Geld für das Öl dazu, genug für einen Winter. Er zählt es nicht. „Torin soll den Docht kurz halten. Alle halten ihn zu lang.“ Er gibt dir die Zunderdose und behält die Hand noch einen Augenblick an deiner.', 'You add coin for the oil, enough for a winter. He does not count it. “Torin must keep the wick short. They all leave it too long.” He gives you the tinderbox and leaves his hand on yours a moment longer.')] },
        { id: 'pim', label: L('„Frag Pim. Pim fragt ohnehin jeden Abend, ob schon Nacht ist.“', '“Ask Pim. Pim asks every evening whether it is night yet.”'), set: 'kind',
          say: [L('„Das Kind, das mich gefragt hat, wohin das Licht geht, wenn ich es ausmache?“ Er denkt nach. „Darauf habe ich bis heute keine Antwort. Gut. Dann kann Pim sie suchen.“', '“The child who asked me where the light goes when I put it out?” He thinks about it. “I still have no answer to that. Good. Then Pim can look for one.”')] },
      ] },

    { id: 'bericht', kind: 'talk', area: 'town', who: 'elise',
      obj: L('Erzähl Elise von Wenzel', 'Tell Elise about Wenzel'),
      say: [
        L('Ich habe es gesehen, vom Fenster aus. Das Licht. Ich habe den Krug fallen lassen. Der geht auf mich.', 'I saw it from the window. The light. I dropped the jug. That one is on me.'),
        { if: 'selbst', t: L('Er war eben hier. Hat den Teller leer gegessen und gefragt, ob es draußen schon dunkel sei. Dann hat er selbst nachgesehen.', 'He was just here. Cleared his plate and asked whether it was dark out yet. Then he went and looked for himself.') },
        { if: 'wache', t: L('Er sitzt hinten am Ofen. Zum ersten Mal, seit ich hier arbeite, sitzt er am Abend. Er weiß nicht, wohin mit den Händen. Das lernt er noch.', 'He is sitting in the back by the stove. For the first time since I started here, he is sitting down of an evening. He does not know what to do with his hands. He will learn.') },
        { if: 'kind', t: L('Pim ist mit der Zunderdose durch die Schankstube gerannt, als hätte man einen König ernannt. Wenzel hinterher, langsamer. Er hat geredet. Wenzel! Den ganzen Weg.', 'Pim ran through the taproom with the tinderbox as if someone had been crowned. Wenzel behind, slower. He was talking. Wenzel! The whole way.') },
      ] },

    { id: 'weiche', kind: 'branch', cases: [{ if: 'wache', next: 'endeWache' }, { if: 'kind', next: 'endePim' }], next: 'endeAugen' },
    { id: 'endeAugen', kind: 'end', title: L('Die eigene Nacht', 'His Own Night'), do: [{ bond: { volk: 2 } }],
      text: L('Wenzel zündet die Lampe an, wenn es dunkel ist. Nicht früher. Es klingt einfach. Er hat vierzig Jahre dafür gebraucht.', 'Wenzel lights the lamp when it is dark. No sooner. It sounds simple. It took him forty years.') },
    { id: 'endeWache', kind: 'end', title: L('Feierabend', 'Day’s End'), do: [{ bond: { volk: 1 } }, { resources: { food: 20 } }],
      text: L('Die Torwache hält das Licht. Wenzel schläft zum ersten Mal seit vierzig Jahren eine Nacht durch und beschwert sich am Morgen über den Docht.', 'The gate watch keeps the light. For the first time in forty years Wenzel sleeps the night through, and in the morning he complains about the wick.') },
    { id: 'endePim', kind: 'end', title: L('Wohin das Licht geht', 'Where the Light Goes'), do: [{ bond: { volk: 2 } }],
      text: L('Zwei gehen jetzt abends zum Torhügel, ein alter Mann und ein Kind. Über die Frage, wohin das Licht geht, sind sie sich noch nicht einig.', 'Two of them now walk to the gate hill at dusk, an old man and a child. On the question of where the light goes, they have yet to agree.') },
  ],

  echo: [
    { who: 'elise', if: 'ending:wenzelsLampe=endeAugen', say: L('Wenzel hat gestern gesagt, es sei noch nicht dunkel genug. Einfach so. Als hätte er das schon immer entschieden.', 'Wenzel said yesterday it was not dark enough yet. Just like that. As if he had always been the one to decide.') },
    { who: 'torin', if: 'wache', say: L('Der alte Wenzel war heute dreimal da und hat meinen Docht kürzer geschnitten. Dreimal. Er hatte recht, aber sag ihm das nicht.', 'Old Wenzel came by three times today to trim my wick. Three times. He was right, but do not tell him so.') },
    { who: 'lys', if: 'kind', say: L('Wenn man die Lampe ausmacht, geht das Licht in die Augen von dem, der zuletzt hingesehen hat. Das haben Wenzel und ich herausgefunden.', 'When you put the lamp out, the light goes into the eyes of whoever looked last. Wenzel and I worked that out.') },
  ],
  traces: [
    { prop: 'brazier', area: 'greyfields', at: 'gateHill', label: L('Wenzels Lampe', 'Wenzel’s lamp'),
      text: L('Sie brennt. Von hier sieht man den Feldweg bis zur Biegung, und wer von dort kommt, sieht dich.', 'It burns. From here you can see the field road as far as the bend, and whoever comes from there can see you.') },
  ],
});
