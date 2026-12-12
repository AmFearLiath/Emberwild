// derLetzteBrief: Ein Brief aus der Nacht des Sturms ist nie angekommen. Sein Absender ist tot, sein Empfänger unterwegs.
// Kern: Hanno will seinem Bruder Ruven in die Torwache folgen. Der Brief, der ihn davon abhalten soll, lag im Graben.
// Wahrheit: Ruven war schon in Sicherheit. Er lief zurück, um Torin hereinzuholen. Torin hat es niemandem gesagt.
// Entscheidung: Erfährt Hanno, für wen sein Bruder starb? Und bleibt er daheim oder geht er nach Hallstein?
// Musterakte für: start 'find', Provinz, reach, fight mit Zeitdruck (fail), vil:…, stehende Figur nach dem Ende.
import { defineQuest, L } from '../define.js';

export default defineQuest({
  id: 'derLetzteBrief', kind: 'side', size: 'mittel', chapter: L('Leute von Hallstein', 'People of Hallstein'),
  when: 'quest:silentBell & level>=5',
  start: 'find', find: { area: 'greyfields', at: { spot: 'road', dx: -6, dz: 5 }, prop: 'bundle', label: L('Eine Botentasche im Graben', 'A courier’s satchel in the ditch') },
  title: L('Der letzte Brief', 'The Last Letter'),
  summary: L('Ein Brief aus der Nacht des Sturms hat seinen Empfänger nie erreicht.', 'A letter from the night of the assault never reached its reader.'),
  description: L(
    'In einer aufgeweichten Botentasche lag ein einziger Brief: von Ruven, Torwache in Hallstein, an seinen Bruder Hanno in Lindenwend. Geschrieben am Abend, bevor die Welklinge das Tor stürmten.',
    'A sodden courier’s satchel held a single letter: from Ruven, gate watch of Hallstein, to his brother Hanno in Lindenwend. Written on the evening before the witherlings stormed the gate.'),

  offer: {
    say: [
      L('Die Tasche liegt seit Wochen im Graben. Das meiste darin ist Brei. Ein Brief steckte in einem Wachstuch, als hätte jemand gewusst, dass es regnen würde.', 'The satchel has lain in the ditch for weeks. Most of what it held is pulp. One letter was wrapped in oilcloth, as if somebody had known it would rain.'),
      L('„Hanno. Komm nicht her. Sie nehmen hier jeden, der einen Speer halten kann, und das sagt dir alles über die Lage. Das Tor hält, sagen sie. Ich habe es angefasst. Bleib bei den Ziegen. Dein Ruven.“', '“Hanno. Do not come here. They take anyone who can hold a spear, and that tells you how things stand. The gate will hold, they say. I have touched it. Stay with the goats. Your Ruven.”'),
    ],
    accept: L('Den Brief einstecken', 'Take the letter'),
    later: L('Ihn zurücklegen', 'Put it back'),
  },

  figures: {
    hanno: {
      name: L('Hanno', 'Hanno'), title: L('Ziegenhirt aus Lindenwend', 'Goatherd from Lindenwend'), look: 'darin',
      nod: L('Er hat immer gesagt, ich halte den Speer wie eine Mistgabel.', 'He always said I hold a spear like a pitchfork.'),
      stand: [{ area: 'town', at: { spot: 'gate', dx: -3, dz: 3 }, after: true, if: 'kommt' }],
    },
  },

  steps: [
    { id: 'torwache', kind: 'talk', area: 'town', who: 'torin',
      obj: L('Frag am Burgtor nach Ruven', 'Ask about Ruven at the castle gate'),
      log: L('Torin erzählte, wie Ruven starb.', 'Torin told you how Ruven died.'),
      say: [
        L('Woher hast du den? Das ist Ruvens Schrift. Die Schlingen am R. Damit haben wir ihn aufgezogen.', 'Where did you get that? That is Ruven’s hand. The loops on the R. We used to tease him for those.'),
        L('Er ist am Tor gefallen. Das steht auf der Tafel. Was nicht auf der Tafel steht: Er war schon drinnen. Das Gatter war fast unten. Draußen war noch einer, der gestolpert ist. Ruven ist zurückgelaufen.', 'He fell at the gate. That is on the board. What is not on the board: he was already inside. The portcullis was nearly down. One man was still out there, one who had stumbled. Ruven ran back.'),
        L('Der, der gestolpert ist, steht vor dir.', 'The one who stumbled is standing in front of you.'),
      ],
      choices: [
        { id: 'familie', ask: true, label: L('Weiß seine Familie davon?', 'Does his family know?'), say: [L('Sie wissen, dass er tot ist. Der Hauptmann hat geschrieben. Dass er es nicht sein müsste, habe ich dem Hauptmann nicht gesagt.', 'They know he is dead. The Captain wrote. That he did not have to be, I never told the Captain.')] },
        { id: 'versprechen', label: L('Ich sage ihnen nicht, dass du es warst.', 'I will not tell them it was you.'), set: 'schweigen', say: [L('Danke. Nein. Dank mir das nicht, meine ich. Ach, geh einfach.', 'Thank you. No. I mean, I should not be thanking you. Oh, just go.')] },
        { id: 'offen', label: L('Sein Bruder wird fragen. Ich werde antworten.', 'His brother will ask. I will answer.'), say: [L('Dann sag ihm auch, dass ich jede Nacht die Schicht nehme, die Ruven gehabt hätte. Das ist nichts. Aber sag es ihm.', 'Then tell him, too, that every night I take the watch that would have been Ruven’s. It is nothing. But tell him.')] },
      ] },

    { id: 'lindenwend', kind: 'reach', province: 2, at: 'plaza', r: 14, label: L('Lindenwend', 'Lindenwend'),
      obj: L('Bring den Brief nach Lindenwend', 'Carry the letter to Lindenwend'),
      hint: L('Nimm am Wegweiser oder an der Station die Straße in die Provinz Lindenwend.', 'Take the road to the province of Lindenwend from a signpost or the station.') },

    { id: 'wirt', kind: 'talk', province: 2, at: 'inn', who: 'vil:innkeeper',
      obj: L('Frag im Gasthaus nach Hanno', 'Ask for Hanno at the inn'),
      log: L('Hanno war am selben Morgen nach Hallstein aufgebrochen.', 'Hanno had set out for Hallstein that very morning.'),
      say: [
        L('Hanno? Da kommst du einen halben Tag zu spät. Heute früh ist er los, mit dem Speer vom alten Dornbach. Er will nach Hallstein, ans Tor. Dort sei ein Platz frei, hat er gesagt.', 'Hanno? You are half a day late. He set off this morning with old Dornbach’s spear. Bound for Hallstein, for the gate. There was a place free there, he said.'),
        L('Wir haben alle gewusst, welcher Platz. Keiner hat etwas gesagt. Er ist den Weg am Holzfällerlager gegangen, und von dort hat es vorhin gebellt. Wir haben hier keine Hunde.', 'We all knew which place. Nobody said a word. He took the path by the woodcutters’ camp, and a while ago there was barking from there. We have no dogs here.'),
      ] },

    { id: 'lager', kind: 'fight', province: 2, at: 'camp', label: L('Holzfällerlager', 'Woodcutters’ camp'),
      obj: L('Hilf Hanno am Holzfällerlager, bevor es zu spät ist', 'Help Hanno at the woodcutters’ camp before it is too late'),
      log: L('Am Holzfällerlager hatten Welklinge Hanno eingekreist.', 'Witherlings had surrounded Hanno at the woodcutters’ camp.'),
      intro: L('Zwischen den Stämmen steht ein junger Mann und hält einen Speer wie eine Mistgabel.', 'Among the logs stands a young man, holding a spear like a pitchfork.'),
      foes: { theme: 'welk', n: 2 }, next: 'gerettet',
      fail: { after: 150, next: 'verletzt', text: L('Ein Schrei zwischen den Stämmen. Du kommst zu spät, um ihn unversehrt zu finden.', 'A cry among the logs. You come too late to find him unhurt.') } },

    { id: 'gerettet', kind: 'talk', province: 2, at: 'camp', who: '@hanno', next: 'brief',
      obj: L('Sprich mit Hanno', 'Speak with Hanno'),
      say: [L('Einen habe ich erwischt. Glaube ich. Vielleicht ist er auch gestolpert. Danke. Du kommst aus Hallstein, oder? Das sieht man an den Stiefeln. Ruven hatte auch solche.', 'I got one of them. I think. Perhaps it tripped. Thank you. You are from Hallstein, are you not? It shows in the boots. Ruven had a pair like that.')] },
    { id: 'verletzt', kind: 'talk', province: 2, at: 'camp', who: '@hanno', set: 'wunde', next: 'brief',
      obj: L('Sieh nach Hanno', 'See to Hanno'),
      say: [L('Nicht so schlimm. Es blutet nur, wenn ich atme. Das war ein Scherz. Ruven hätte gelacht. Du kommst aus Hallstein, oder? Man sieht es an den Stiefeln.', 'Not so bad. It only bleeds when I breathe. That was a joke. Ruven would have laughed. You are from Hallstein, are you not? It shows in the boots.')] },

    { id: 'brief', kind: 'talk', province: 2, at: 'camp', who: '@hanno',
      obj: L('Gib Hanno den Brief seines Bruders', 'Give Hanno his brother’s letter'),
      log: L('Hanno hat den Brief gelesen.', 'Hanno read the letter.'),
      say: [
        L('Das ist seine Schrift.', 'That is his hand.'),
        L('Er liest lange. Es sind nur fünf Sätze. „Bleib bei den Ziegen“, sagt er dann. „Ich habe die Ziegen verkauft. Für den Speer.“', 'He reads for a long time. It is only five sentences. “Stay with the goats,” he says at last. “I sold the goats. For the spear.”'),
        L('„Du warst dort. Wie ist es gewesen? Nicht, was auf der Tafel steht.“', '“You were there. What was it like? Not what it says on the board.”'),
      ],
      choices: [
        { id: 'wahrheit', label: L('Er war schon in Sicherheit. Er lief zurück, für einen Freund.', 'He was already safe. He ran back for a friend.'), set: 'wahr',
          say: [
            { if: 'schweigen', t: L('„Für wen?“ Du schüttelst den Kopf. Er nickt. „Aber der lebt?“ Der lebt. „Gut“, sagt Hanno, und es dauert, bis er es auch meint. „Dann war es nicht umsonst.“', '“For whom?” You shake your head. He nods. “But he lives?” He lives. “Good,” says Hanno, and it takes him a while to mean it. “Then it was not for nothing.”') },
            { if: '!schweigen', t: L('„Torin. Er hat von ihm geschrieben. Der immer über die eigenen Füße fällt.“ Hanno lacht, und dann lacht er nicht mehr. „Natürlich ist er zurückgelaufen. Er ist immer zurückgelaufen. Für jede Ziege.“', '“Torin. He wrote about him. The one who is always falling over his own feet.” Hanno laughs, and then he is not laughing. “Of course he ran back. He always ran back. For every single goat.”') },
          ] },
        { id: 'tafel', label: L('Er ist am Tor gefallen. Er hat es gehalten.', 'He fell at the gate. He held it.'), set: 'geschont',
          say: [L('„Das steht auf der Tafel“, sagt Hanno. Er faltet den Brief so, wie er gefaltet war. Er fragt nicht weiter, und du merkst, dass er gemerkt hat, dass es etwas zu fragen gäbe.', '“That is what it says on the board,” says Hanno. He folds the letter the way it was folded. He asks no more, and you see that he has seen there was something to ask.')] },
      ] },

    { id: 'heim', kind: 'escort', province: 2, who: '@hanno', at: 'camp', to: 'inn',
      obj: L('Bring Hanno zurück ins Dorf', 'See Hanno back to the village'), log: L('Du hast Hanno zurück ins Dorf gebracht.', 'You saw Hanno back to the village.') },

    { id: 'abend', kind: 'talk', province: 2, at: 'inn', who: '@hanno',
      obj: L('Rate Hanno, was er tun soll', 'Advise Hanno on what to do'),
      log: L('Am Abend hat Hanno sich entschieden.', 'That evening Hanno made up his mind.'),
      say: [
        { if: 'wunde', t: L('Die Wirtin hat mich verbunden. Sie sagt, ich hätte Glück gehabt. Ruven hat das auch immer gesagt, und dann hat er die Arbeit gemacht.', 'They have bandaged me up at the inn. I was lucky, they say. Ruven always said that too, and then he did the work.') },
        L('In der Gaststube ist es still geworden, als wir hereinkamen. Alle sehen den Speer an. Sie haben ja selbst keinen. Wenn heute Nacht wieder etwas bellt, dann macht jeder seine Tür zu und hofft.', 'The taproom went quiet when we came in. They are all looking at the spear. They have none of their own, you see. If something barks again tonight, everyone will shut their door and hope.'),
        L('Er schreibt, ich soll bleiben. Aber er schreibt auch, sie nehmen jeden. Was hättest du an seiner Stelle geschrieben?', 'He writes that I should stay. But he also writes that they take anyone. What would you have written in his place?'),
      ],
      choices: [
        { id: 'bleib', label: L('Bleib. Lindenwend hat auch ein Tor, nur steht noch keiner davor.', 'Stay. Lindenwend has a gate as well. There is just nobody standing at it yet.'), set: 'bleibt',
          say: [L('Er sieht sich in der Gaststube um, einen nach dem anderen, und stellt den Speer so an die Wand, dass jeder ihn erreichen kann. „Wer hat heute die erste Hälfte der Nacht?“, fragt er. Es heben sich vier Hände.', 'He looks around the taproom, from one face to the next, and leans the spear on the wall where anyone can reach it. “Who takes the first half of the night?” he asks. Four hands go up.')] },
        { id: 'komm', label: L('Komm nach Hallstein. Nicht für seinen Platz. Für deinen.', 'Come to Hallstein. Not for his place. For yours.'), set: 'kommt',
          say: [L('„Für meinen“, wiederholt er, als müsste er das Wort erst anprobieren. „Dann lerne ich aber, wie man das Ding hält.“', '“For mine,” he repeats, as if trying the word on for size. “Then I had better learn how to hold this thing.”')] },
      ] },

    { id: 'zurueck', kind: 'talk', area: 'town', who: 'torin',
      obj: L('Kehr zu Torin zurück', 'Return to Torin'),
      say: [
        { if: 'wahr & !schweigen', t: L('Er weiß es also. Und? Er hat gelacht? Über meine Füße? Ruven, du Hund, du hast ihm davon geschrieben.', 'So he knows. And? He laughed? About my feet? Ruven, you dog, you wrote to him about that.') },
        { if: 'wahr & schweigen', t: L('Du hast es ihm erzählt und meinen Namen weggelassen. Dann werde ich ihn wohl selbst sagen müssen. Ich glaube, so herum ist es richtig.', 'You told him and left out my name. Then I suppose I shall have to say it myself. I think that is the right way round.') },
        { if: 'geschont', t: L('Du hast ihm gesagt, was auf der Tafel steht. Ja. Das hätte ich auch. Deshalb schlafe ich ja nicht.', 'You told him what it says on the board. Yes. So would I. That is exactly why I do not sleep.') },
        { if: 'kommt', t: L('Und er steht jetzt unten am Tor und fragt jeden, wie man einen Speer hält. Ich zeige es ihm. Ich fange damit an, wie man nicht stolpert.', 'And now he is down at the gate asking everyone how to hold a spear. I will show him. I will begin with how not to stumble.') },
        { if: 'bleibt', t: L('Eine Dorfwache in Lindenwend. Vier Leute und ein Speer. Weißt du, so hat es hier auch einmal angefangen.', 'A village watch in Lindenwend. Four people and one spear. You know, that is how it once began here.') },
      ] },

    { id: 'weiche', kind: 'branch', cases: [{ if: 'kommt', next: 'endeTor' }], next: 'endeDorf' },
    { id: 'endeDorf', kind: 'end', title: L('Vier Hände', 'Four Hands'), do: [{ bond: { volk: 2 } }],
      text: L('Lindenwend hat eine Wache. Sie besteht aus vier Leuten, einem Speer und einem Brief, der über dem Tresen hängt.', 'Lindenwend has a watch. It consists of four people, one spear, and a letter that hangs above the bar.') },
    { id: 'endeTor', kind: 'end', title: L('Ein eigener Platz', 'A Place of His Own'), do: [{ bond: { volk: 1 } }, { resources: { wood: 15, food: 15 } }],
      text: L('Hanno steht am Tor von Hallstein, zwei Schritte neben dem Platz, an dem sein Bruder stand. Er hat darauf geachtet, dass es zwei Schritte sind.', 'Hanno stands at the gate of Hallstein, two paces from where his brother stood. He has made sure that it is two paces.') },
  ],

  echo: [
    { who: 'torin', if: 'kommt & wahr', say: L('Hanno und ich haben jetzt dieselbe Schicht. Wir reden nicht viel über Ruven. Aber wir lassen ihm den dritten Becher stehen.', 'Hanno and I share a watch now. We do not talk about Ruven much. But we leave the third cup out for him.') },
    { who: 'torin', if: 'kommt & geschont', say: L('Hanno hat mich gefragt, wer damals gestolpert ist. Ich habe gesagt, ich wüsste es nicht. Morgen sage ich es ihm. Morgen.', 'Hanno asked me who it was that stumbled. I said I did not know. Tomorrow I will tell him. Tomorrow.') },
    { who: 'torin', if: 'bleibt', say: L('Aus Lindenwend kam ein Brief. „Alles ruhig.“ Mehr steht nicht drin. Ich habe ihn dreimal gelesen.', 'A letter came from Lindenwend. “All quiet.” That is all it says. I have read it three times.') },
  ],
});
