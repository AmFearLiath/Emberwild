// Erzählungen um das Geflecht, den Orden, Uldrun und die verhüllten Reiche. Aufbau wie in volk.js: zuerst die
// verborgene Wahrheit, dann Spuren und Zeugen, die zu ihr passen. Kanon: documents/STORY_BIBEL_EMBERWILD.md. Was dort
// bis Akt III offen ist (wer „U.“ ist, ob er lebt), bleibt auch hier offen.

// ================================================================================================================
// Das zweite Register: jemand warnt Familien, deren Kinder beim Orden aufgeschrieben sind. A → B → C → B → A
// ================================================================================================================
export const register = {
  id: 'register', weight: (c) => (c.realm === 4 ? 1.5 : 1),
  build(S) {
    const A = S.places.A, g = S.local(A, S.v('wirt', 'kraemerin'));
    const kind = S.figure('kind', { age: 'jung' });
    const B = S.place('B'), b = S.local(B, S.v('kraemerin', 'aelteste'));
    const truth = S.v('warner', 'haendler', 'abschrift');
    const C = S.place('C', { near: 'B', where: (p) => p.stateId === (truth === 'haendler' ? 3 : 4) });
    const autor = S.figure('autor', { age: truth === 'haendler' ? 'reisend' : 'orden', title: { warner: 'aus dem Orden der Stille', haendler: 'verkauft, was andere wissen', abschrift: 'Schreibstube des Ordens' }[truth] });
    const drop = S.site(B), haus = S.site(C, 'ruins', 'mine');
    const alt = S.v('acht', 'neun', 'zehn');

    const offer = [
      `${g.n} faltet einen Brief auf und gleich wieder zu. „Der lag unter der Tür. Kein Name, kein Siegel.“`,
      `„‚Ihr Kind steht im Register. Verreisen Sie vor dem ersten Frost.‘ Mehr nicht. ${kind.n} ist ${alt}. ${kind.Er} macht das Licht an, ohne aufzustehen, verstehst du? Wir haben es niemandem erzählt.“`,
      S.story.orden ? `„Man sagt, du kennst die Grauen. Man sagt auch, du standest selbst einmal in ihrem Buch. Dann weißt du, warum ich nicht schlafe.“` : `„Vom Orden der Stille heißt es, er hole Kinder, die Glut in der Aura haben. Verwahren nennen sie das.“`,
      `„In ${B.name} hat eine Familie denselben Brief bekommen, ${S.way(A, B)}. Ist das eine Warnung oder eine Drohung? Finde heraus, wer schreibt.“`,
    ];
    S.leg(B);
    S.talk('familie', { at: B, who: b, obj: `Frag ${b.name} in ${B.name} nach dem zweiten Brief`,
      say: [`${b.n} hat den Brief nicht verbrannt. „Ich wollte. Dann dachte ich: Wer so schöne Schrift hat, gibt sich Mühe.“`,
        { warner: `„Die Familie ist fort, seit drei Wochen. Zwei Tage danach kamen die Grauen. Höflich, mit leerem Wagen. Und sie fuhren mit leerem Wagen.“`, haendler: `„Eine Woche nach dem Brief kam jemand und bot der Familie eine sichere Reise an. Für vierzig Goldstücke. Woher wusste er, dass sie verreisen wollten?“`, abschrift: `„Das Seltsame ist: Das Kind hatte gar nichts. Keine Glut, kein Licht. Es ist vor zwei Jahren am Fieber gestorben. Wer warnt ein totes Kind?“` }[truth],
        `„Der Bote wirft seine Briefe nicht ein. Er holt sie ${drop.am} ab. Das hat mir einer erzählt, der nachts dort nichts zu suchen hatte.“`], log: `Auch in ${B.name} kam ein Brief, in schöner Schrift.` });
    S.search('versteck', { at: B, site: drop, obj: `Such das Briefversteck ${drop.am} bei ${B.name}`,
      foes: S.chance(0.6) ? { theme: 'welk', n: 1, toast: 'Das Versteck ist gut gewählt: Niemand kommt freiwillig her.' } : undefined,
      finds: S.shuffle([
        { prop: 'note', label: 'Ein Bündel Briefe', text: { warner: `Elf Briefe, elf Orte, dieselbe Hand. Auf dem letzten ist die Tinte verwischt, als sei etwas daraufgetropft. Das Papier riecht nach kaltem Weihrauch.`, haendler: `Elf Briefe, elf Orte. Hinter jedem Namen steht klein eine Zahl. Bei den Armen fünf. Bei den Müllern vierzig.`, abschrift: `Elf Briefe, und jeder nennt ein Kind, das längst erwachsen, fortgezogen oder tot ist. Nur zwei stimmen. Einer davon ist der nach ${A.name}.` }[truth],
          clue: { warner: 'Elf Briefe, Papier mit Weihrauchgeruch', haendler: 'Hinter jedem Namen steht ein Preis', abschrift: 'Fast alle Namen sind hoffnungslos veraltet' }[truth] },
        { prop: 'page', label: 'Herausgerissene Seite', text: { warner: `Eine Seite aus dem Register selbst, sauber mit dem Messer gelöst. „Verwahrt: keines. Entkommen: drei.“ Jemand hat hinter „Entkommen“ ein winziges Herz gezeichnet und wieder ausgestrichen.`, haendler: `Eine Abschrift, hastig, mit Fehlern. Am Rand: „Krone zahlt für Glut doppelt, wenn lebend.“`, abschrift: `Eine uralte Seite, immer wieder abgeschrieben. Aus „verwahrt“ ist „verwarnt“ geworden. Ein einziger Buchstabe, dreißig Abschriften lang.` }[truth],
          clue: { warner: 'Eine Seite aus dem echten Register', haendler: '„Krone zahlt für Glut doppelt“', abschrift: 'Aus „verwahrt“ wurde beim Abschreiben „verwarnt“' }[truth] },
        { prop: 'cache', label: 'Botentasche', text: `Ein Laufzettel mit Stempeln. Der erste und der letzte sind immer gleich: ${C.name}.`, clue: `Alle Briefe beginnen in ${C.name}` },
      ]) });
    S.leg(C);
    S.talk('schreiber', { at: C, who: autor, site: haus, obj: `Stell ${autor.name} ${haus.am} bei ${C.name}`,
      say: [{ warner: `${autor.n} legt die Feder hin, als hätte ${autor.er} sie schon lange hinlegen wollen. „Ich schreibe am Tag ihre Namen in das Buch. Nachts schreibe ich ihnen.“`, haendler: `${autor.n} lächelt, bevor du etwas gesagt hast. „Kunde oder Ware? Verzeihung. Bei Leuten mit solchen Augen frage ich immer.“`, abschrift: `Ein Raum voller Papier. ${autor.n} sieht dich über drei Kerzen hinweg an. „Hat endlich jemand geantwortet? Vierzig Jahre schreibe ich diese Briefe, und nie hat jemand geantwortet.“` }[truth],
        { warner: `„Das Register ist älter als ich. Ich kann es nicht verbrennen, es gibt Abschriften. Aber ein leerer Wagen ist ein leerer Wagen.“`, haendler: `„Ich drohe niemandem. Ich teile mit. Dass danach jemand eine Reise kauft oder jemand anderes ein Kind, das sind zwei ehrliche Geschäfte.“`, abschrift: `„Vorschrift. Wer im Register steht, ist zu verwarnen. Einmal im Leben, vor dem Frost. So steht es da.“ Es steht nicht da. Es stand nie da.` }[truth],
        `Und jetzt?`],
      choices: {
        warner: [
          { id: 'weiter', label: 'Schreib weiter. Ich habe dich nie gesehen.', flag: 'weiter', bond: { volk: 1, orden: -1 }, say: [`„Danke“, sagt ${autor.n}. „Das sagt sonst keiner zu mir. In beiden Häusern nicht.“`] },
          { id: 'offen', label: 'Sprich es im Orden laut aus. Du bist dort nicht allein.', flag: 'offen', bond: { orden: 1 }, say: [`${autor.n} wird blass. „Laut. In der Stille.“ Dann, nach einer Weile: „Das wäre einmal etwas.“`], sequel: { arc: 'wiedersehen', chance: 0.7, person: 'autor', how: 'orden' } },
        ],
        haendler: [
          { id: 'ende', label: 'Das Geschäft endet heute.', flag: 'ende', bond: { volk: 1, krone: -1 }, say: [`„Heute“, wiederholt ${autor.n} und greift nach der Glocke auf dem Tisch. „Meine Teilhaber sehen das anders. Sie sind nur nicht sehr gesprächig.“`], next: 'teilhaber' },
          { id: 'liste', label: 'Die Liste. Dann siehst du mich nie wieder.', flag: 'liste', bond: { krone: 1 }, say: [`${autor.n} schiebt das Papier über den Tisch, ohne zu zögern. Wer so schnell hergibt, hat eine Abschrift.`], sequel: { arc: 'schuld', chance: 0.6, person: 'autor', how: 'liste' } },
        ],
        abschrift: [
          { id: 'wahrheit', label: 'Da steht „verwahrt“. Dreißig Abschreiber haben sich geirrt.', flag: 'wahrheit', bond: { orden: 1 }, say: [`${autor.n} hält die alte Seite gegen das Licht. Lange. „Vierzig Jahre“, sagt ${autor.er}. Und dann, überraschend: „Dann war es wohl der einzige Fehler hier, der jemandem genützt hat.“`] },
          { id: 'weiter', label: 'Niemand hat geantwortet. Aber einige sind gegangen. Schreib weiter.', flag: 'weiter', bond: { volk: 1, orden: -1 }, say: [`${autor.n} taucht die Feder ein. Die Hand ist ganz ruhig. „Dann brauche ich neue Namen. Richtige. Meine sind alt.“`] },
        ],
      }[truth].map((c) => ({ next: 'zurueck', ...c })) });
    if (truth === 'haendler') S.guard('teilhaber', { at: C, site: haus, obj: `Überlebe die Teilhaber ${haus.am} bei ${C.name}`, label: 'Das Kassenbuch', prop: 'brazier', waves: 2, foes: { theme: 'glut', n: 1 }, intro: 'Du hältst das Kassenbuch ins Feuer. Die Glocke war nicht zum Läuten da.', done: ['Das Papier ist Asche. Der Platz am Tisch ist leer, und die Hintertür steht offen.'] });
    S.talk('zurueck', { at: B, who: b, obj: `Sag ${b.name} in ${B.name}, dass ${b.g('er', 'sie')} Antwort geben kann`,
      say: [`${b.n} hört zu, ohne dich zu unterbrechen, und legt den Brief dann in die Truhe statt ins Feuer.`, { warner: `„Dann waren das die schönsten Worte, die ich je von einem Grauen gelesen habe.“`, haendler: `„Ich sage der Familie, dass sie heimkommen kann. Und dass sie ihre vierzig Goldstücke nicht wiedersieht.“`, abschrift: `„Ein Schreibfehler.“ ${b.n} fängt an zu lachen und hört lange nicht auf. „Ein Schreibfehler hat mehr Mut als wir alle.“` }[truth]] });
    S.talk('familieA', { at: A, who: g, obj: `Kehr zu ${g.name} nach ${A.name} zurück`,
      say: [`${kind.n} sitzt unter dem Tisch und lässt eine Kerze an- und ausgehen. ${g.n} tut, als wäre das nichts.`, `„Sag schon. Müssen wir weg?“`],
      choices: [
        { id: 'bleibt', label: `Bleibt. Und bringt ${kind.ihm} bei, dass das ein Geschenk ist.`, flag: 'bleibt', bond: { volk: 1 }, next: 'end', say: [`Unter dem Tisch geht die Kerze an. Und bleibt an.`] },
        { id: 'geht', label: 'Geht, solange der Weg frei ist. Nur bis zum Frühjahr.', flag: 'geht', next: 'end', say: [`${g.n} nickt. Der Koffer stand schon hinter der Tür. „Bis zum Frühjahr“, sagt ${g.er}. „Halt mir bis dahin die Luft sauber.“`] },
      ] });
    S.end({ thread: truth === 'haendler' ? 'krone' : 'orden', echo: [{ if: 'bleibt', t: `${kind.n} zündet jetzt abends die Laternen an. Ohne Leiter. Keiner sagt mehr etwas.` }, { if: 'geht', t: `Das Haus mit den geschlossenen Läden wird gelüftet. Im Frühjahr kommen sie wieder.` }] });
    return { title: S.v('Vor dem ersten Frost', 'Das zweite Register', 'Briefe ohne Namen'), giver: g, truth, offer, hook: `${g.n} hat einen Brief bekommen, den niemand geschrieben haben will.`, accept: 'Ich finde heraus, wer schreibt.',
      summary: `Jemand warnt Familien, deren Kinder im Register des Ordens der Stille stehen. Auch ${kind.n} aus ${A.name}.` };
  },
};

// ================================================================================================================
// Der Steinmetz mit den grauen Augen: Zeichen „U.“ in drei Dörfern. A → B → C → B → A
// ================================================================================================================
export const steinmetz = {
  id: 'steinmetz', weight: (c) => (c.story.bauer ? 1.4 : 0.8),
  build(S) {
    const A = S.places.A, g = S.local(A, 'aelteste');
    const B = S.place('B'), b = S.local(B, 'wirt'), C = S.place('C', { near: 'B' });
    const truth = S.v('flicken', 'warnung', 'nachahmer');
    const w = S.figure('w', { age: truth === 'nachahmer' ? 'mittel' : 'jung', title: truth === 'nachahmer' ? 'Steinmetz auf Wanderschaft' : 'Lehrling ohne Meister' });
    const s1 = S.site(A), s2 = S.site(B), s3 = S.site(C, 'mine');
    const wann = S.v('vor zwanzig Jahren', 'vor achtzehn Jahren', 'kurz nach dem großen Hagel');

    const offer = [
      `„${S.v('Im Frühjahr ist der halbe Hang abgegangen', 'Im Winter hat der Sturm alles umgelegt, was höher war als ein Hund')}. Alles weg. Nur eine Mauer steht, ${s1.am}. Kein Riss. Kein Moos. Die Schafe schlafen davor, als wäre sie ein Ofen.“`,
      `„Gebaut hat sie ein Wanderer, ${wann}. Ein Steinmetz mit grauen Augen. Wollte kein Geld, nur Brot und dass keiner zusieht. In den Schlussstein hat er einen Buchstaben geschlagen.“`,
      S.story.bauer ? `${g.n} zeichnet ihn in den Staub: ein U. Dein Splitter wird warm, ehe ${g.er} fertig ist.` : `${g.n} zeichnet ihn in den Staub: ein U.`,
      `„Die Nachbarn wollen auch so eine Mauer. Ich möchte wissen, was ich da eigentlich stehen habe.“`,
    ];
    S.search('mauer', { at: A, site: s1, obj: `Untersuch die Mauer ${s1.am} bei ${A.name}`,
      finds: [
        { prop: 'marker', label: 'Der Schlussstein', text: { flicken: `Ein U, darunter ein Strich und eine Zahl: 3. Hinter dem Stein läuft ein Faden aus Kristall durch den Mörtel, dünn wie Nähgarn. Er hält nicht die Mauer. Er hält den Boden.`, warnung: `Ein U, und darunter ein Pfeil nach unten. Wer das Ohr anlegt, hört den Strom, dicht unter der Haut der Erde. Hier sollte niemand graben.`, nachahmer: `Ein U, aber die Kanten sind frisch. Jemand hat es nachgezogen, schlecht. Darunter sitzt ein älteres, feineres.` }[truth],
          clue: { flicken: 'Ein Faden aus Kristall im Mörtel, und die Zahl 3', warnung: 'Ein Pfeil nach unten: Hier liegt der Strom flach', nachahmer: 'Das U wurde vor Kurzem nachgezogen' }[truth] },
        { prop: 'note', label: 'Zettel in der Fuge', text: `Altes Papier, gefaltet zu einem Keil. „${S.v('Hält, bis jemand Besseres kommt. U.', 'Nicht schön, aber es singt nicht mehr. U.', 'Der Junge hätte das gerader gemacht. Eines Tages. U.')}“ Auf der Rückseite, als Merkzettel: „Danach ${B.name}.“`, clue: `Ein alter Zettel, gezeichnet „U.“: „Danach ${B.name}“` },
      ] });
    S.leg(B);
    S.talk('wirt', { at: B, who: b, obj: `Frag ${b.name} in ${B.name} nach dem Steinmetz`,
      say: [`„Graue Augen?“ ${b.n} stellt den Krug ab. „Welcher von beiden? Es gab einen, ${wann}. Und dann ${truth === 'nachahmer' ? `${w.g('einen, der', 'eine, die')} letzten Monat hier war. ${w.Er} nimmt Geld dafür.“` : `${w.g('einen Jungen', 'ein Mädchen')} mit denselben Werkzeugen, letzten Monat. Aber mit braunen Augen und viel zu großen Stiefeln.“`}`,
        `„Beide waren ${s2.am}. Der Alte hat dort drei Tage geklopft. Danach hat das Vieh wieder geschlafen.“`], log: `Nach dem Alten war noch jemand da, letzten Monat.` });
    S.search('zeichen2', { at: B, site: s2, ordered: true, obj: `Folge den Zeichen ${s2.am} bei ${B.name}`, foes: { theme: truth === 'warnung' ? 'erde' : 'welk', n: 1 },
      finds: [
        { prop: 'marker', label: 'Erstes Zeichen', text: `Ein U und eine 2. Wieder der Kristallfaden, diesmal gerissen. Jemand hat versucht, ihn mit Draht zu flicken.`, clue: 'Der zweite Faden ist gerissen und laienhaft geflickt' },
        { prop: 'marker', label: 'Zweites Zeichen', text: `Kein U. Ein kleines ${w.n[0]}, unsicher geschlagen, neben dem großen Vorbild. Wer hier übt, ${truth === 'nachahmer' ? 'wollte wissen, ob es auffällt' : 'will niemanden täuschen'}.`, clue: `Jemand übt: ein „${w.n[0]}“ neben dem „U“` },
        { prop: 'note', label: 'Liste im Stein', text: `„${A.name} 3, ${B.name} 2, ${C.name} 1. Von innen nach außen. Wenn der erste reißt, reißen alle.“ Die Schrift ist alt. Das Häkchen hinter ${C.name} fehlt.`, clue: `Drei Orte, eine Naht. ${C.name} ist der erste Stich` },
      ] });
    S.leg(C);
    S.guard('naht', { at: C, site: s3, obj: `Halte die Naht ${s3.am} bei ${C.name} geschlossen`, label: 'Der erste Stich', prop: 'crystal', waves: 3, foes: { theme: truth === 'warnung' ? 'erde' : 'welk', n: 1 },
      intro: `Am Stein kniet jemand und hält mit beiden Händen einen Faden aus Licht zusammen. „Nicht reden!“, ruft ${w.er}. „Halt mir die vom Leib!“`, done: [`Der Faden schließt sich mit einem Ton wie ein gespanntes Glas. ${w.n} sinkt gegen den Stein.`] });
    S.talk('lehrling', { at: C, who: w, site: s3, obj: `Sprich mit ${w.name} ${s3.am} bei ${C.name}`,
      say: [{ flicken: `„Er hat mir das Brot gegeben und gesagt: Wenn der Faden reißt, zieh. Da war ich sechs.“ ${w.n} zeigt ${w.seine} Hände, voller feiner Schnitte. „Drei Stiche. Darunter ist eine Wunde, und er hat sie genäht, damit oben Kartoffeln wachsen.“`, warnung: `„Alle denken, die Steine halten etwas fest. Tun sie nicht. Sie sagen Bescheid. Er hat überall dort einen hingestellt, wo der Strom dünn unter der Wiese liegt. Damit niemand gräbt. Und dann haben sie Mauern daraus gemacht.“`, nachahmer: `„Schon gut, ich gebe es zu. Ich verkaufe Mauern mit einem U darauf. Sie glauben daran, ich esse davon.“ ${w.n} sieht auf den Faden in ${w.seinen} Händen. „Und dann stand ich hier, und der echte fing an zu reißen. Ich konnte doch nicht weggehen.“` }[truth],
        `„Und der Alte? Den habe ich nie wiedergesehen. Aber im Frühjahr lag hier frischer Mörtel. Ich war das nicht.“`],
      choices: [
        { id: 'meister', label: `Dann bist du jetzt ${w.g('der Steinmetz', 'die Steinmetzin')}. Such dir einen besseren Mantel.`, flag: 'meister', bond: { volk: 1, tiefe: 1 }, say: [`${w.n} sieht auf die zu großen Stiefel. „Ich stopfe sie mit Stroh“, sagt ${w.er}. „Bis sie passen.“`], sequel: { arc: 'wiedersehen', chance: 0.7, person: 'w', how: 'stein' } },
        { id: 'orden', label: 'Das ist zu groß für dich allein. Der Orden muss davon wissen.', flag: 'orden', bond: { orden: 1 }, say: [`„Die Grauen? Die würden eine Kammer darum bauen und den Schlüssel verlieren.“ Aber ${w.er} schreibt dir die drei Orte auf.`] },
      ], next: 'wirt2' });
    S.talk('wirt2', { at: B, who: b, obj: `Bring ${b.name} in ${B.name} Bescheid, bevor jemand den Draht entfernt`,
      say: [`„Nicht anfassen. Nicht ausbessern. Nicht dahinter graben.“ ${b.n} wiederholt es wie ein Rezept. „Und das soll ich den Leuten sagen, ohne Grund?“`, `${b.Er} überlegt. „Ich sage, es bringt Unglück. Das verstehen sie sofort.“`] });
    S.talk('bericht', { at: A, who: g, obj: `Erklär ${g.name} in ${A.name}, was dort steht`,
      say: [{ flicken: `„Ein Stich“, wiederholt ${g.n}. „Meine Mauer ist ein Stich in einer Wunde.“ ${g.Er} nimmt den Hut ab, vor einer Mauer.`, warnung: `„Ein Schild also. ‚Hier nicht graben.‘“ ${g.n} denkt an etwas. „Nächste Woche wollten wir den Brunnen setzen. Genau dort.“`, nachahmer: `„Dann ist meine echt und die in der Nachbarschaft falsch.“ ${g.n} kämpft sichtlich mit sich und verliert. „Darf ich das weitererzählen?“` }[truth],
        `„Eines noch. Als er ging, der Alte, hat er sich umgedreht und gesagt: ‚Wenn mein Kind hier durchkommt, gebt ihm zu essen.‘ Ich habe seither jedem Fremden etwas gegeben. Man weiß ja nie.“`, S.story.bauer ? `${g.n} stellt dir einen Teller hin und sieht dir etwas zu lange in die Augen.` : `${g.n} stellt dir einen Teller hin.`], next: 'end' });
    S.end({ thread: 'stein', echo: [{ t: `An der Mauer mit dem Buchstaben lehnt keiner mehr seine Karre an. Aus Respekt.` }, { if: 'meister', t: `${w.n} war hier und hat nach der Mauer gesehen. Neue Stiefel. Sie passen.` }] });
    return { title: S.v('Drei Stiche', 'Gezeichnet: U.', 'Der Steinmetz mit den grauen Augen'), giver: g, truth, offer, hook: `${g.n} hat eine Mauer, die nicht umfallen will.`, accept: 'Zeig mir die Mauer.',
      summary: `Ein Steinmetz mit grauen Augen hinterließ ${wann} Zeichen in drei Dörfern.` };
  },
};

// ================================================================================================================
// Das Dorf, das nicht schläft: ein Ton hält alle wach. A → Knoten → B → C → A
// ================================================================================================================
export const klang = {
  id: 'klang', weight: (c) => (c.node === 'ringing' ? 0.7 : 1.3),
  build(S) {
    const A = S.places.A, g = S.local(A, S.v('wirt', 'aelteste'));
    const truth = S.v('glocke', 'kind', A.node === 'ringing' ? 'glocke' : 'knoten');
    const B = S.place('B'), C = S.place('C', { near: 'A' });
    const b = S.local(B, 'aelteste');
    const z = S.figure('z', { age: truth === 'kind' ? 'jung' : 'alt', title: '' });
    z.title = truth === 'kind' ? 'singt im Schlaf' : z.g('Glockengießer', 'Glockengießerin');
    const s1 = S.site(A), s2 = S.site(B);
    const n = S.v('neun', 'elf', 'zwölf');

    const offer = [
      `${g.n} hat Augen wie zwei Löcher im Schnee. „Hörst du das? Nein. Noch nicht. Schlaf eine Nacht hier, dann hörst du es.“`,
      `„Seit ${n} Nächten. Ein Ton, ganz tief, immer um dieselbe Stunde. Die Kinder weinen nicht einmal mehr. Der Bäcker hat gestern Salz statt Mehl genommen.“`,
      `„Es kommt von draußen, ${s1.am}. Geh hin. Wenn es ein Tier ist, erschlag es. Wenn es keines ist, dann sag mir wenigstens, wie es heißt.“`,
    ];
    S.search('quelle', { at: A, site: s1, obj: `Geh dem Ton ${s1.am} bei ${A.name} nach`, foes: { theme: 'welk', n: 1, toast: 'Der Ton hat auch andere angelockt.' },
      finds: [
        { prop: 'crystal', label: 'Schwingender Kristall', text: { knoten: `Er zittert im Takt, aber er macht den Ton nicht. Er hört ihn nur. Der Ton kommt aus der Richtung des Knotens, und er klingt wie jemand, der sehr lange die Luft angehalten hat.`, glocke: `Er zittert, wie ein Glas zittert, wenn im Nebenzimmer gesungen wird. Er antwortet auf etwas, das weit weg ist: ${S.way(A, B)}.`, kind: `Er zittert, setzt aus, holt Luft. Holt Luft! Was da summt, muss atmen.` }[truth],
          clue: { knoten: 'Der Kristall antwortet dem Knoten', glocke: 'Der Kristall antwortet auf etwas Fernes', kind: 'Der Ton macht Atempausen' }[truth] },
        { prop: 'tracks', label: 'Plattgelegenes Gras', text: `Im Kreis liegen hier die Abdrücke von Füchsen, Rehen, einem Wolf. Nebeneinander. Sie haben zugehört und einander in Ruhe gelassen.`, clue: 'Die Tiere fürchten den Ton nicht' },
      ] });
    S.leg(B);
    S.talk('gegenklang', { at: B, who: b, obj: `Frag ${b.name} in ${B.name}, ob man dort denselben Ton hört`,
      say: [`„Hören? Wir schlafen wie die Steine.“ ${b.n} sagt es fast entschuldigend. „Seit genau ${n} Nächten. Vorher hat hier niemand ruhig geschlafen.“`,
        { knoten: `„Wir hatten denselben Ton. Bis hier der Knoten aufgegangen ist, vor langer Zeit, ein Stück nur. Er war nur verstopft, sagte unser alter Priester. Wie eine Flöte.“`, glocke: `„Seit die neue Glocke hängt! ${z.name} hat sie gegossen, ${s2.am}. Mit etwas im Erz, das ${z.er} nicht verraten wollte. Ein schöner Ton. Nur ein bisschen tief.“`, kind: `„Seit ${z.name} von hier fort ist, um ehrlich zu sein. Armes Ding. Singt im Schlaf, und die Scheiben singen mit. Die Verwandten wohnen in ${C.name}. Wir waren nicht nett zu ${z.ihm}.“` }[truth]], log: `In ${B.name} schläft man seit ${n} Nächten gut.` });
    if (truth === 'glocke') {
      S.search('gussgrube', { at: B, site: s2, obj: `Untersuch die Gussgrube ${s2.am} bei ${B.name}`, finds: [{ prop: 'cache', label: 'Reste vom Guss', text: `Schlacke, Bronze und Splitter von klarem Kristall. Jemand hat eine Ader des Geflechts mit eingeschmolzen. Die Glocke läutet oben, und unten läutet der Strom mit, bis nach ${A.name}.`, clue: 'In der Glocke steckt Kristall aus einer Ader' }], foes: { theme: 'glut', n: 1 } });
    }
    S.leg(C);
    S.talk('person', { at: C, who: z, site: 'plaza', obj: `Such ${z.name} in ${C.name}`,
      say: { knoten: [`${z.n} hat die alten Glocken der halben Gegend gestimmt. „Ein tiefer Ton, immer zur selben Stunde? Das ist kein Schrei. Das ist einer, der den Einsatz verpasst hat und ihn jede Nacht noch einmal versucht.“`, `„Ein Knoten muss klingen, wie eine Lunge atmen muss. Lasst ihn. Dann ist Ruhe. Keine Stille, das ist etwas anderes.“`],
        glocke: [`„Er ist zu schön geworden, ich weiß.“ ${z.n} sieht auf ${z.seine} Hände. „Ich bin fast taub. Diesen Ton höre ich. Den einzigen seit Jahren. Den Kristall habe ich gefunden, er lag einfach da und summte.“`, `„Wenn ich sie umgieße, höre ich wieder nichts. Und wenn nicht, schläft dein Dorf nicht. Das ist eine schlechte Rechnung.“`],
        kind: [`${z.n} hat die Decke bis zum Kinn gezogen, mitten am Tag, mitten auf der Bank. „Ich mache das nicht mit Absicht. Ich träume von einem, der unter der Erde liegt und nicht schlafen kann. Da singe ich ihm etwas vor.“`, `„Überall, wo ich hinkomme, sagen sie: Sei still. Er sagt das nie.“`] }[truth],
      choices: { knoten: [{ id: 'auf', label: 'Ich bringe den Knoten zum Klingen.', flag: 'auf', bond: { tiefe: 1 }, next: 'loesung', say: [`„Dann hör auf den zweiten Schlag, nicht auf den ersten“, sagt ${z.n}. „Auf den ersten erschrickt er.“`] }],
        glocke: [{ id: 'umguss', label: 'Gieß sie um. Ein ganzes Dorf schläft nicht.', flag: 'umguss', bond: { volk: 1 }, next: 'loesung', say: [`${z.n} nickt, als hätte ${z.er} es längst gewusst. „Einmal noch läuten. Dann.“ Den Kristall gibt ${z.er} dir mit. „Bring ihn heim.“`] }, { id: 'stunde', label: 'Läutet sie mittags. Nie wieder nachts.', flag: 'stunde', bond: { volk: 1 }, next: 'loesung', say: [`„Mittags“, sagt ${z.n}. „Auf das Einfachste kommt man nicht, wenn man nichts hört.“ Für den Strom gibt ${z.er} dir den letzten Splitter mit.`] }],
        kind: [{ id: 'singen', label: 'Sing ruhig weiter. Aber sing ihm etwas Fröhliches.', flag: 'singen', bond: { tiefe: 1, volk: 1 }, next: 'loesung', say: [`${z.n} denkt ernsthaft nach. „Ich kann das mit den Ziegen.“`], sequel: { arc: 'wiedersehen', chance: 0.7, person: 'z', how: 'lied' } }, { id: 'stille', label: 'Der Orden kennt Wege, so etwas leiser zu machen.', flag: 'stille', bond: { orden: 1 }, next: 'loesung', say: [`„Leiser“, sagt ${z.n}. „Nicht aus?“ Du versprichst es. Du hoffst, dass du es versprechen kannst.`] }] }[truth] });
    if (A.node === 'ringing') S.guard('loesung', { at: A, site: s1, obj: `Bring den Kristall ${s1.am} bei ${A.name} zur Ruhe`, label: 'Schwingender Kristall', prop: 'crystal', waves: 2, foes: { theme: 'welk', n: 1 }, intro: 'Du legst die Hand auf den Kristall und wartest auf den zweiten Schlag.', done: ['Der Ton steigt, wird hell und löst sich auf wie Atem in der Kälte.'] });
    else S.node('loesung', { at: A, obj: `Bring den Knoten von ${A.prov} zum Klingen, damit der Ton einen Weg hat`, done: ['Der Knoten klingt. Der tiefe Ton hat seinen Platz gefunden: Er war die Grundstimme. Es fehlte nur der Rest.'] });
    S.talk('schlaf', { at: A, who: g, obj: `Sieh nach ${g.name} in ${A.name}`, say: [`${g.n} schläft. Im Stehen, gegen den Türstock gelehnt. Das ganze Dorf schläft, am hellen Nachmittag, und ein Hund schnarcht.`, `Als ${g.n} ein Auge öffnet, sagt ${g.er} nur: „Wie hieß es?“`, { knoten: `„Es hieß: Hier bin ich“, sagst du. ${g.n} nickt, als sei das eine gute Antwort, und schläft weiter.`, glocke: `„Es hieß ${z.n} und wollte nur etwas hören.“ ${g.n} nickt und schläft weiter.`, kind: `„Es heißt ${z.n}. Und es singt für jemanden, der nicht schlafen kann.“ – „Das kenne ich“, murmelt ${g.n} und schläft weiter.` }[truth]], next: 'end' });
    S.end({ thread: truth === 'kind' ? 'orden' : 'tiefe', echo: [{ t: 'Der Bäcker nimmt wieder Mehl. Wir schlafen. Das kannst du dir nicht vorstellen, wie das ist.' }] });
    return { title: S.v('Das Dorf, das nicht schläft', `${n[0].toUpperCase() + n.slice(1)} Nächte`, 'Der zweite Schlag'), giver: g, truth, offer, hook: `${g.n} hat seit Tagen kein Auge zugetan.`, accept: 'Ich gehe dem Ton nach.', summary: `Ein tiefer Ton hält ${A.name} seit ${n} Nächten wach.` };
  },
};

// ================================================================================================================
// Die Kiste aus Uldrun: drei wollen sie, einer weiß, was darin ist. A → B → C → B oder A
// ================================================================================================================
export const karawane = {
  id: 'karawane', weight: () => 1,
  build(S) {
    const A = S.places.A, g = S.local(A, 'kraemerin');
    const truth = S.v('asche', 'saat', 'brief');
    const B = S.place('B', { where: (p) => p.stateId === 3 }), C = S.place('C', { near: 'B', where: (p) => p.stateId === 6 });
    const kron = S.figure('kron', { age: 'wache', title: 'im Auftrag der Krone von Malsken' });
    const tief = S.figure('tief', { age: 'reisend', names: [['Orrun', 'Veldrik', 'Ismar', 'Dorrek'], ['Velke', 'Issra', 'Undine', 'Orla']] });
    tief.title = tief.g('Händler aus Uldrun', 'Händlerin aus Uldrun');
    const s1 = S.site(A, 'champ', 'farm'), s3 = S.site(C, 'mine'), bw = S.local(B, 'wirt');

    const offer = [
      `„Ein Wagen ist überfällig. Kein gewöhnlicher. Die Fuhrleute reisen nur nachts und blinzeln bei Kerzenlicht. Sie zahlen mit Steinen, die von selbst leuchten, und sie handeln nie nach.“`,
      S.story.tiefe ? `${g.n} senkt die Stimme. „Man sagt, sie kommen von unten. Aus Uldrun. Ich sage das nicht. Ich sage nur: Ich mag Kunden, die nicht nachhandeln.“` : `${g.n} senkt die Stimme. „Man sagt, sie kommen von unten. Unter den Bergen, meine ich. Darunter.“`,
      `„Zuletzt sah man ihn ${s1.am}. Sieh nach. Wenn die Leute tot sind, begrab sie. Wenn die Ware noch da ist: Mach nichts auf.“`,
    ];
    S.search('wagen', { at: A, site: s1, obj: `Such den Wagen ${s1.am} bei ${A.name}`, foes: { theme: 'erde', n: 2, toast: 'Was den Wagen umgeworfen hat, ist noch da.' },
      finds: [
        { prop: 'cache', label: 'Kiste mit fremdem Siegel', text: `Schwarzes Holz, das kein Holz ist. Das Siegel zeigt zwei Hände, eine von oben, eine von unten. ${{ asche: 'Sie ist leicht. Als du sie kippst, rieselt es.', saat: 'Sie ist warm, und wenn du sie ins Dunkle trägst, scheint Licht durch die Fugen.', brief: 'Sie ist leer, möchte man meinen. Aber wenn du sie schüttelst, flüstert sie.' }[truth]}`, clue: { asche: 'In der Kiste rieselt es', saat: 'Die Kiste ist warm und leuchtet', brief: 'Die Kiste flüstert, wenn man sie schüttelt' }[truth] },
        { prop: 'note', label: 'Frachtbrief', text: `Zwei Spalten, zwei Schriften. Eine kannst du lesen: „Abzugeben in ${C.name}. Nicht ins Feuer. Nicht ins Wasser. ${{ asche: 'Einmal in die Sonne, bitte.', saat: 'Nicht vor der Zeit öffnen.', brief: 'Nicht zuhören.' }[truth]}“`, clue: `Empfänger in ${C.name}` },
        { prop: 'cairn', label: 'Zwei frische Gräber', text: 'Ordentlich angelegt, mit Steinen in einem Muster, das du nicht kennst. Der Dritte hat die ersten beiden begraben. Dann ist er weitergegangen, ohne die Kiste. Er hat sie wohl nicht tragen können.', clue: 'Ein Fuhrmann hat überlebt' },
      ] });
    S.leg(B);
    S.talk('krone', { at: B, who: kron, site: 'plaza', obj: `In ${B.name} hat jemand nach der Kiste gefragt. Hör dir an, was ${kron.name} will`,
      say: [`„Eine schöne Kiste“, sagt ${kron.n}, ohne sie anzusehen. „Seine Majestät sammelt solche Kisten. Seine Majestät zahlt zweihundert dafür und stellt keine Fragen. Die Fragen stelle ich.“`, `„Wo sind die Knoten, die du zum Klingen gebracht hast? Nein, antworte nicht. Wir führen eine Karte. Wer das Geflecht hat, hat Ardun. Es wäre nur schade, wenn es jemand wie der Orden wäre.“`],
      choices: [
        { id: 'verkauf', label: 'Zweihundert. Nimm sie.', flag: 'verkauf', bond: { krone: 1, tiefe: -1 }, gold: 200, next: 'waise', say: [`${kron.n} zählt das Gold auf den Brunnenrand, Stück für Stück, damit es jeder sieht. Das gehört wohl zum Preis.`] },
        { id: 'nein', label: 'Sie gehört jemandem.', flag: 'nein', bond: { krone: -1, tiefe: 1 }, next: 'haendler', say: [`„Alles gehört jemandem“, sagt ${kron.n} freundlich. „Meistens kurz.“ Am Gasthaus nickt dir ${bw.n} zu: Hinterausgang.`] },
      ] });
    S.leg(C);
    S.talk('haendler', { at: C, who: tief, site: s3, obj: `Bring die Kiste ${s3.zum} bei ${C.name}`,
      say: [`${tief.n} trägt ein Tuch über den Augen und weint, als ${tief.er} das Siegel ertastet. „Ganz. Sie ist ganz.“`,
        { asche: `„Das ist ${S.v('mein Vater', 'meine Mutter')}. Achtzig Jahre unter dem Stein. Ein einziger Wunsch: einmal in der Sonne liegen. Nur das. Ihr steht jeden Tag darin und merkt es nicht.“`, saat: `„Lichtsaat. Unsere Lampen gehen aus, seit der Strom stockt. Aus einem solchen Korn wächst eine Laterne, groß wie ein Haus. Oben macht ihr Schmuck daraus. Oder Waffen.“`, brief: `„Ein Brief. Bei uns schreibt man nicht, man spricht in den Stein. Dieser ist an jemanden hier oben. Er hat zwanzig Jahre gewartet, bis einer den Weg kannte.“ Die Kiste flüstert. Es klingt, als übe eine Stimme ein einziges Wort.` }[truth],
        `„Du hättest sie verkaufen können. Man hat dir sicher viel geboten. Sag mir, was du willst.“`],
      choices: [
        { id: 'nichts', label: { asche: 'Nichts. Komm, wir gehen nach draußen.', saat: 'Nichts. Macht es hell bei euch.', brief: 'Nichts. Bring ihn dem, der wartet.' }[truth], flag: 'nichts', bond: { tiefe: 1 }, next: 'weg', say: [{ asche: 'Ihr steht auf der Halde, bis die Sonne weg ist. Keiner redet. Es weht kein Wind, und trotzdem ist die Schale am Ende leer.', saat: `${tief.n} legt dir ein einzelnes Korn in die Hand. Es leuchtet, als freue es sich.`, brief: `${tief.n} legt das Ohr an den Stein und lächelt. „Darf ich dir sagen, wie er anfängt? ‚Hab keine Angst vor dem Licht.‘ So fangen bei uns alle Briefe an.“` }[truth]] },
        { id: 'frage', label: 'Eine Antwort: Wer kauft bei euch Kristallfassungen?', flag: 'frage', bond: { tiefe: 0 }, next: 'weg', say: [`${tief.n} hält den Kopf schief. „Einer mit grauen Augen. Er zahlt immer, er fragt immer nach dem Wetter oben. Er sagt nie, für wen.“ Mehr ist nicht zu holen. Aber das war schon mehr, als du erwartet hast.`] },
      ] });
    S.escort('weg', { at: C, who: tief, from: s3, to: 'waystone', obj: `Bring ${tief.name} sicher zur Grenz-Station von ${C.name}`, foes: { theme: 'glut', n: 1 }, next: 'abrechnung', done: [`„Bei uns sagt man zum Abschied: Möge die Decke halten“, sagt ${tief.n}. „Was sagt man, wenn man keine Decke hat?“`] });
    S.talk('waise', { at: C, who: tief, site: s3, obj: `Sag dem Empfänger in ${C.name}, dass die Kiste verkauft ist`, next: 'abrechnung',
      say: [`${tief.n} trägt ein Tuch über den Augen. Als du fertig bist, nimmt ${tief.er} es ab, obwohl es wehtun muss, und sieht dich an.`, { asche: `„Das war ${S.v('mein Vater', 'meine Mutter')}“, sagt ${tief.er}. „Asche. Dein König hat für zweihundert Goldstücke Asche gekauft.“`, saat: `„Daraus machen sie Waffen“, sagt ${tief.er}. „Bei uns wäre es eine Lampe geworden.“`, brief: `„Das war ein Brief“, sagt ${tief.er}. „Jetzt liest ihn der Falsche.“` }[truth], `„Geh bitte wieder ins Licht. Dort kennst du dich aus.“`] });
    S.talk('abrechnung', { at: A, who: g, obj: `Kehr zu ${g.name} nach ${A.name} zurück`, say: [{ if: 'nein', t: `„Zugestellt? Bis vor die Tür?“ ${g.n} streicht den Posten in ${g.seinem} Buch durch, ganz langsam, mit Genuss. „Weißt du, was das in meinem Gewerbe wert ist? Dass man sagt: ${A.name}, da kommt es an.“` }, { if: 'verkauf', t: `${g.n} sieht das Gold und dann dich. „Sie haben nie nachgehandelt“, sagt ${g.er}. „Jetzt werden sie gar nicht mehr handeln. Behalt es. Ich will es nicht in der Kasse haben.“` }], next: 'end' });
    S.end({ thread: 'tiefe', threads: [{ if: 'verkauf', id: 'krone' }], echo: [{ if: 'nein', t: 'Nachts hält wieder ein Wagen vor dem Laden. Er handelt nicht nach.' }, { if: 'verkauf', t: 'Der Nachtwagen kommt nicht mehr. Man sagt, jemand hat seine Ware verkauft.' }] });
    return { title: S.v('Die Kiste, die man nicht öffnet', 'Einmal in die Sonne', 'Zwei Hände'), giver: g, truth, offer, hook: `${g.n} wartet auf einen Wagen, der nur nachts fährt.`, accept: 'Ich suche den Wagen. Und mache nichts auf.', summary: `Ein Wagen aus der Tiefe ging bei ${A.name} verloren. An Bord: eine Kiste, die viele haben wollen.` };
  },
};

// ================================================================================================================
// Das Lied mit der fehlenden Strophe: drei Dörfer, drei Strophen. A → B → C → B → A
// ================================================================================================================
export const lied = {
  id: 'lied', weight: () => 0.9,
  build(S) {
    const A = S.places.A, g = S.local(A, 'wirt');
    const barde = S.figure('barde', { age: 'alt', title: '' });
    barde.title = barde.g('Sänger ohne letzte Strophe', 'Sängerin ohne letzte Strophe');
    const B = S.place('B'), C = S.place('C', { near: 'B' }), b = S.local(B, 'kraemerin'), c = S.local(C, 'aelteste');
    const truth = S.v('weg', 'wiege', 'abschied');
    const s2 = S.site(B, 'ruins', 'farm'), s3 = S.site(C, 'ruins', 'champ');
    const strophe = {
      weg: ['Drei Steine stehn im hohen Gras, / der erste kalt, der zweite nass.', 'Geh, wo das Wasser aufwärts rinnt, / und frag den Dritten nach dem Wind.', 'Dort leg die Hand auf Stein und Licht / und weck ihn, aber ruf ihn nicht.'],
      wiege: ['Schlaf, du Großer, unterm Feld, / wir halten über dir die Welt.', 'Der Roggen steht, die Mühle geht, / dein Atem ist, was sie bewegt.', 'Und wirst du wach in fremder Zeit, / verzeih uns. Wir sind auch noch weit.'],
      abschied: ['Ein Licht ging aus in jedem Haus, / da gingen sieben Schwestern aus.', 'Sie trugen Stein, sie trugen Glas / und schwiegen still, bis einer las.', 'Was wir verschlossen, war kein Feind. / Wir haben nur zu spät geweint.'],
    }[truth].map((s) => s.replace(' / ', '\n'));
    const offer = [
      `${g.n} nickt zum Fenster hinaus. „${barde.name} singt seit vier Tagen auf dem Platz. Immer dasselbe Lied, und immer hört ${barde.er} an derselben Stelle auf. Die Leute können nicht mehr.“`,
      `„Nicht, weil es schlecht wäre. Es ist schön. Darum ja! Keiner kann schlafen, wenn eine Geschichte nicht aufhört.“`,
      `„Rede mit ${barde.ihm}. Find das Ende oder einen anderen Platz für ${barde.ihn}.“`,
    ];
    S.talk('saenger', { at: A, who: barde, site: 'plaza', obj: `Sprich mit ${barde.name} auf dem Dorfplatz von ${A.name}`,
      say: [`${barde.n} singt leise zu Ende, was ${barde.er} zu Ende singen kann:\n\n${strophe[0]}`, `„Das hat mir ${S.v('meine Großmutter', 'ein Schäfer', 'eine blinde Hebamme')} beigebracht. Es gibt drei Strophen. In ${B.name} kennt man die zweite, hieß es. Für die Wege bin ich zu alt. Für das Ende noch nicht.“`], log: `Erste Strophe: „${strophe[0].replace('\n', ' / ')}“` });
    S.leg(B);
    S.talk('zweite', { at: B, who: b, obj: `Frag ${b.name} in ${B.name} nach der zweiten Strophe`,
      say: [`${b.n} wird rot. „Das singt man bei uns nur ${{ weg: 'beim Wasserholen', wiege: 'an der Wiege', abschied: 'am offenen Grab' }[truth]}. Aber gut. Dreh dich um, sonst kann ich es nicht.“`, strophe[1], `„Die dritte war an die Wand geschrieben, ${s2.am}. Meine Tante hat sie noch gesehen. Dann kamen Leute mit Meißeln.“`], log: `Zweite Strophe: „${strophe[1].replace('\n', ' / ')}“` });
    S.search('wand', { at: B, site: s2, obj: `Such die Wand ${s2.am} bei ${B.name}`, foes: S.chance(0.6) ? { theme: 'werke', n: 1, toast: 'Jemand hat die Wand nicht nur leer gemacht, sondern auch bewacht.' } : undefined,
      finds: [
        { prop: 'marker', label: 'Ausgemeißelte Zeilen', text: `Sorgfältig, Wort für Wort. Wer so gründlich löscht, hat gelesen, was er löscht. Nur das Versmaß ist stehen geblieben. Zwei Zeilen.`, clue: 'Jemand hat die dritte Strophe mit Absicht gelöscht' },
        { prop: 'note', label: 'Kinderkreide', text: `Darunter hat ein Kind mit Kreide gemalt: eine Figur mit einem großen Mund und einen Pfeil. Daneben steht: „${C.name}, ${c.g('Opa', 'Oma')} ${c.n} kann es noch.“`, clue: `In ${C.name} kennt jemand den Schluss` },
      ] });
    S.leg(C);
    S.talk('dritte', { at: C, who: c, obj: `Bitte ${c.name} in ${C.name} um die letzte Strophe`,
      say: [`„Nein“, sagt ${c.n} sofort. Und dann, weil du stehen bleibst: „Der Orden hat meiner Mutter Geld gegeben, damit sie es vergisst. Sie hat das Geld genommen und es mir beigebracht.“`, strophe[2], { weg: `„Drei Steine, siehst du? Der dritte steht hier, ${s3.am}. Als Kind habe ich einmal die Hand daraufgelegt. Ich habe es keinem erzählt.“`, wiege: `„Es ist ein Wiegenlied. Aber nicht für ein Kind. Ich habe mich immer gefragt, wem man so etwas singt. ${S.story.glut ? 'Du siehst aus, als wüsstest du es.“ Du denkst an Vaelith, vierhundert Jahre im Dunkeln.' : 'Groß muss er gewesen sein.“'}`, abschied: `„Es ist ein Klagelied. Von denen, die damals zugeschlossen haben. Sie sagen darin, dass es ihnen leidtut. Das durfte wohl keiner wissen.“` }[truth]], log: `Dritte Strophe: „${strophe[2].replace('\n', ' / ')}“` });
    if (truth === 'weg') S.guard('stein', { at: C, site: s3, obj: `Leg die Hand auf den dritten Stein ${s3.am} bei ${C.name}`, label: 'Der dritte Stein', prop: 'marker', waves: 2, foes: { theme: 'welk', n: 1 }, intro: 'Wecken, aber nicht rufen. Du legst die Hand auf und sagst nichts. Andere haben es trotzdem gehört.', done: ['Unter dem Stein dreht sich etwas Altes um, wie ein Schläfer, der eine bequemere Seite findet. Das Wasser im Graben läuft einen Atemzug lang bergauf.'] });
    S.talk('zurueckB', { at: B, who: b, obj: `Sing ${b.name} in ${B.name} die fehlenden Zeilen vor, wie versprochen`, say: [`${b.n} schreibt mit, und die Feder kratzt sehr schnell.`, `„Jetzt hat es ein Ende. Weißt du, was komisch ist? Ich dachte immer, es sei ein trauriges Lied, ${{ weg: 'dabei ist es eine Wegbeschreibung', wiege: 'dabei will es nur jemanden trösten', abschied: 'und jetzt weiß ich wenigstens, warum' }[truth]}.“`] });
    S.talk('schluss', { at: A, who: barde, site: 'plaza', obj: `Bring ${barde.name} in ${A.name} das Ende des Liedes`,
      say: [`${barde.n} hat die Laute schon in der Hand. „Sag nichts. Summ es nur.“ Dann doch: „Nein. Sag es. Alles. Auch das, was man nicht singen soll.“`],
      choices: [
        { id: 'wahr', label: 'Sing es, wie es war.', flag: 'wahr', bond: { orden: -1, volk: 1 }, next: 'wirt', say: [strophe.join('\n\n'), `Danach klatscht niemand. Sie stehen nur da, und jemand nimmt die Mütze ab. ${barde.n} legt die Laute in den Kasten. „So“, sagt ${barde.er}. „Jetzt kann ich aufhören.“`] },
        { id: 'neu', label: 'Sing ihnen ein Ende, das wir selbst schreiben.', flag: 'neu', bond: { volk: 1 }, next: 'wirt', say: [`Ihr sitzt bis zum Abend auf dem Brunnenrand. Drei Fassungen landen im Wasser. Die vierte bleibt:`, S.v(`Und war es auch die längste Nacht,\nwir haben sie zu zweit verbracht.`, `Wer immer dort noch sitzt und wacht:\nEs wird schon hell. Gib auf dich acht.`, `Das Lied ist aus, der Krug ist leer.\nEs war einmal. Und kommt noch mehr.`)], sequel: { arc: 'wiedersehen', chance: 0.6, person: 'barde', how: 'lied' } },
      ] });
    S.talk('wirt', { at: A, who: g, obj: `Hol dir bei ${g.name} den versprochenen Lohn`, say: [`${g.n} schenkt dir ein, ohne zu fragen. Draußen summen die Kinder es schon.`, `„Es hört auf“, sagt ${g.er} glücklich. „Endlich hört es auf. Und jetzt will es jeder noch einmal hören.“`], next: 'end' });
    S.end({ thread: { weg: 'stein', wiege: 'tiefe', abschied: 'orden' }[truth], echo: [{ if: 'wahr', t: `Wir singen es jetzt zu Ende. Alle drei Strophen.` }, { if: 'neu', t: `Kennst du das Lied? Das Ende ist von hier!` }] });
    return { title: S.v('Die dritte Strophe', 'Ein Lied ohne Ende', `Was ${barde.n} nicht singen kann`), giver: g, truth, offer, hook: `Vor dem Gasthaus singt jemand immer dasselbe Lied. ${g.n} hält sich die Ohren zu.`, accept: 'Ich suche das Ende.', summary: `Ein altes Lied hat drei Strophen, und jede wohnt in einem anderen Dorf.` };
  },
};

// ================================================================================================================
// Hinter dem Schleier: jemand kommt aus einem verhüllten Reich. A → B → C (Schleierrand) → A
// ================================================================================================================
export const schleier = {
  id: 'schleier', weight: (c) => (c.veil < 60 ? 1.6 : 0.6),
  build(S) {
    const A = S.places.A, g = S.local(A, S.v('wirt', 'aelteste'));
    const reich = S.v('Yeonewenia', 'Cersia', 'Gimstia', 'Okumira');
    const veil = (p) => Math.min(...S.o.veil.map((v) => Math.hypot(v[0] - p.pole[0], v[1] - p.pole[1])));
    const truth = S.v('zeit', 'bote', 'abdruck');
    const r = S.figure('r', { age: 'reisend', title: `aus ${reich}`, names: [['Haemon', 'Joreun', 'Taelin', 'Casmir'], ['Yeona', 'Seline', 'Mireun', 'Okara']] });
    const B = S.place('B'), C = S.place('C', { near: 'B', by: (p) => veil(p) > 70 ? 1 : 0, spread: 3 });
    const b = S.local(B, 'aelteste'), s1 = S.site(A), s3 = S.site(C, 'champ', 'ruins');
    const offer = [
      `„Gestern kam jemand vom Wald her, zu Fuß, mit einem Sattel über der Schulter. Will zum Markt. Den Markt gibt es seit hundert Jahren nicht mehr.“`,
      `„${r.n} heißt ${r.er} und sagt, ${r.er} sei aus ${reich}.“ ${g.n} lacht nicht. „Hinter dem Schleier. Von dort ist noch nie jemand gekommen. Wir wussten nicht einmal, dass dort noch jemand ist.“`,
      `„${r.Er} sitzt ${s1.am} und poliert den Sattel. Die Leute haben Angst, und Leute mit Angst holen die ${A.wache}. Sprich du zuerst mit ${r.ihm}.“`,
    ];
    S.talk('reiter', { at: A, who: r, site: s1, obj: `Sprich mit ${r.name} ${s1.am} bei ${A.name}`,
      say: [`${r.n} steht auf und verbeugt sich, wie sich heute niemand mehr verbeugt.`,
        { zeit: `„Ich bin am Morgen losgeritten. Da war ein Nebel auf der Straße, und das Pferd wollte nicht. Ich bin abgestiegen und hindurchgegangen. Eine Stunde vielleicht.“ ${r.Er} zeigt dir eine Münze. Der König darauf ist seit vierhundert Jahren tot.`, bote: `„Ich bin geschickt. Ich war ${r.g('der', 'die')} Elfte. Von den zehn vor mir haben wir nichts gehört.“ ${r.Er} mustert den Himmel, als sei er ${r.ihm} zu groß.`, abdruck: `„Ich muss zum Markt“, sagt ${r.n}. Und als du antwortest, noch einmal, im selben Ton, mit derselben Handbewegung: „Ich muss zum Markt.“ Dann blinzelt ${r.er}. „Verzeih. Habe ich das schon gesagt?“` }[truth],
        `„Ich habe einen Brief für ${B.name}. Man kennt mich dort. Würdest du fragen, ob man mich dort noch kennt?“`], log: `${r.n} kommt aus ${reich}, hinter dem Schleier.` });
    S.leg(B);
    S.talk('archiv', { at: B, who: b, obj: `Frag ${b.name} in ${B.name}, ob dort jemand ${r.name} kennt`,
      say: [`${b.n} schlägt ein Buch auf, das so alt ist, dass es in ein Tuch gewickelt ist.`, { zeit: `„Hier. ‚${r.name}, erwartet zum Herbstmarkt. Nicht erschienen.‘ Es ist die letzte Seite vor dem Bruch.“ ${b.n} sieht auf. „Der Herbstmarkt war am nächsten Tag.“`, bote: `„Der Name steht hier nicht. Aber der Sattel, sagst du, mit einem Kranich? Davon haben wir einen. Er hängt in der Scheune. Vor dreißig Jahren lag er am Waldrand. Nur der Sattel.“`, abdruck: `„${r.name}? Erschienen, gehandelt, abgereist. Und wieder erschienen. Und wieder. Alle sieben Jahre ein Eintrag, immer derselbe Satz: ‚Will zum Markt.‘ Meine Vorgänger hielten es für einen Familiennamen.“` }[truth],
        `„Bei ${C.name} kommt der Schleier am nächsten heran, ${S.way(B, C)}. Wenn er irgendwo ein Loch hat, dann dort, ${s3.am}.“`] });
    S.leg(C);
    S.search('riss', { at: C, site: s3, obj: `Such den Riss im Schleier ${s3.am} bei ${C.name}`, ordered: true, foes: { theme: 'werke', n: 1, toast: 'Aus dem Nebel kommt etwas, das einmal die Straße bewacht hat.' },
      finds: [
        { prop: 'tracks', label: 'Hufspuren', text: 'Sie kommen aus der Nebelwand, und das Gras in ihnen ist ein anderes. Höher, heller. Es blüht darin etwas, das es in Ardun nicht mehr gibt.', clue: 'In den Hufspuren wächst fremdes Gras' },
        { prop: 'crystal', label: 'Der Riss', text: { zeit: 'Hinter dem Riss ist Morgen. Derselbe Morgen, immer noch. Ein Pferd steht auf der Straße und wartet. Es hat noch nicht einmal den Kopf gehoben.', bote: 'Hinter dem Riss brennt ein Feuer, und daneben stehen zehn leere Stühle und einer, auf dem ein Mantel liegt. Jemand wartet. Lebende warten dort.', abdruck: 'Im Riss steht eine Gestalt und geht los. Am Rand löst sie sich auf und steht wieder am Anfang. Der Schleier hat sich einen einzigen Augenblick gemerkt und spielt ihn ab.' }[truth], clue: { zeit: `Hinter dem Schleier ist noch der Morgen des Bruchs`, bote: `In ${reich} leben Menschen und warten auf Nachricht`, abdruck: `${r.n} ist ein Augenblick, den der Schleier wiederholt` }[truth] },
      ] });
    S.guard('halten', { at: C, site: s3, obj: `Halte den Riss ${s3.am} bei ${C.name} offen`, label: 'Der Riss', prop: 'shrine', waves: 2, foes: { theme: 'welk', n: 1 }, intro: 'Der Splitter passt in den Riss wie ein Keil in einen Türspalt. Der Schleier mag das nicht.', done: ['Der Riss steht. Schmal, aber er steht. Von der anderen Seite riecht es nach Regen.'] });
    S.talk('antwort', { at: A, who: r, site: s1, obj: `Bring ${r.name} bei ${A.name} die Nachricht`,
      say: [`${r.n} sieht es dir an, bevor du etwas sagst, und rückt auf der Bank ein Stück zur Seite.`],
      choices: [
        { id: 'zurueck', label: { zeit: 'Dein Pferd wartet noch. Es ist dort noch Morgen. Geh heim.', bote: 'Sie warten auf dich. Geh und sag ihnen, dass es uns gibt.', abdruck: 'Der Markt hat geschlossen. Du kannst aufhören zu gehen.' }[truth], flag: 'zurueck', bond: { tiefe: 1 }, next: 'bericht', say: [{ zeit: `„Morgen“, wiederholt ${r.n}. „Und wenn ich heimkomme, weiß ich als Einzige${r.f ? '' : 'r'}, was am Nachmittag passiert.“ ${r.Er} schultert den Sattel. „Dann sollte ich mich beeilen.“`, bote: `${r.n} drückt dir die Hand, zu fest. „Ich sage ihnen, es gibt hier Himmel. Das werden sie mir nicht glauben.“`, abdruck: `„Geschlossen“, sagt ${r.n}. Zum ersten Mal klingt der Satz anders. ${r.Er} setzt den Sattel ab, und das Geräusch, mit dem er aufkommt, kommt nicht mehr.` }[truth]], sequel: truth === 'bote' ? { arc: 'wiedersehen', chance: 0.8, person: 'r', how: 'schleier' } : undefined },
        { id: 'bleib', label: 'Bleib hier. Drüben ist nichts, was man dir versprechen könnte.', flag: 'bleib', bond: { volk: 1 }, next: 'bericht', say: [{ zeit: `„Vierhundert Jahre“, sagt ${r.n}. „Dann sind alle Schulden verjährt.“ Und dann weint ${r.er} doch.`, bote: `„Dann sind es elf leere Stühle.“ ${r.n} sieht lange zum Wald. „Ich schicke den Brief allein. Vielleicht kommt ein Zwölfter.“`, abdruck: `„Bleiben. Ja.“ ${r.n} setzt sich. Am nächsten Morgen wird ${r.er} aufstehen und sagen, dass ${r.er} zum Markt muss. Aber jemand wird ${r.ihn} begleiten, jedes Mal ein kleines Stück.` }[truth]] },
      ] });
    S.talk('bericht', { at: A, who: g, obj: `Sag ${g.name} in ${A.name} Bescheid`, say: [`${g.n} hat die ${A.wache} mit Suppe hingehalten. Zwei Teller pro Kopf.`, { if: 'zurueck', t: `„Fort? Schade. Ich hätte ${r.ihn} gern gefragt, ob sie drüben auch Steuern zahlen.“` }, { if: 'bleib', t: `„Ein Teller mehr am Tisch also. Aus ${reich}! Wenn das mein Großvater wüsste.“` }, `Dann wird ${g.n} ernst. „Es wird dünner, oder? Das da draußen. Der Schleier.“ Du sagst nicht nein.`], next: 'end' });
    S.end({ thread: 'schleier', echo: [{ if: 'bleib', t: `${r.n} bringt den Kindern bei, wie man in ${reich} spricht. Sie fluchen schon.` }, { if: 'zurueck', t: `Am Waldrand steht jetzt immer eine Laterne. Falls noch jemand kommt.` }] });
    return { title: S.v('Will zum Markt', 'Der Sattel ohne Pferd', `Jemand aus ${reich}`), giver: g, truth, offer, hook: `${g.n} hat Besuch, den es nicht geben dürfte.`, accept: 'Ich spreche zuerst mit dem Gast.', summary: `Jemand ist aus ${reich} gekommen, einem Reich hinter dem Schleier.` };
  },
};

// ================================================================================================================
// Die Runde: etwas klopft jede siebte Nacht an. Eine Jagd, deren Wild eine Geschichte hat. A → B → C → A
// ================================================================================================================
export const runde = {
  id: 'runde', weight: (c) => 0.8 + 0.2 * (c.danger || 1),
  build(S) {
    const A = S.places.A, g = S.local(A, S.v('aelteste', 'wirt'));
    const truth = S.v('briefe', 'wachwerk', 'mutter');
    const B = S.place('B', { spread: 3 }), C = S.place('C', { near: 'B', spread: 3 });
    const b = S.local(B, 'wirt'), c = S.local(C, 'kraemerin');
    const s1 = S.site(A), s2 = S.site(B), s3 = S.site(C);
    const last = S.figure('last', { female: truth === 'mutter' ? true : undefined });
    const klopf = S.v('dreimal', 'zweimal lang, einmal kurz');
    const offer = [
      `„Jede siebte Nacht klopft es. ${klopf[0].toUpperCase() + klopf.slice(1)}. An jeder Tür, von unten nach oben durchs Dorf. Wer aufmacht, den …“ ${g.n} bricht ab. „Es hat noch keiner aufgemacht, der es erzählen konnte. Einer. Einer hat aufgemacht.“`,
      `„In ${B.name} klopft es auch. Aber zwei Nächte später. Verstehst du? Es hat einen Weg.“`,
      `„Die ${A.wache} hat ein Kopfgeld ausgesetzt. Zahlen tue ich es. Aber mir wäre lieber, es hört auf, als dass es stirbt. Wenn du den Unterschied kennst.“`,
    ];
    S.search('faehrte', { at: A, site: s1, obj: `Such die Fährte ${s1.am} bei ${A.name}`, foes: { theme: truth === 'wachwerk' ? 'werke' : 'welk', n: 1 },
      finds: [
        { prop: 'tracks', label: 'Die Fährte', text: { briefe: `Schwer, zweibeinig, schleppend. Aber sie umgeht jedes Beet, jede Pfütze. Wer immer das war, kennt den Weg im Schlaf.`, wachwerk: `Runde Abdrücke, alle gleich weit auseinander, auf den Finger genau. Nichts, was lebt, geht so.`, mutter: `Nackte Füße, tief eingesunken. Daneben, immer wieder, ein zweiter, winziger Abdruck, der nicht tiefer ist als ein Blatt. Als hielte man etwas an der Hand, das nichts wiegt.` }[truth], clue: { briefe: 'Es meidet die Beete und kennt den Weg', wachwerk: 'Jeder Schritt ist gleich lang', mutter: 'Neben der großen Spur geht eine kleine' }[truth] },
        { prop: 'bundle', label: 'Etwas Verlorenes', text: { briefe: `Eine Ledertasche, längst hohl. Auf der Klappe ein Horn aus Messing: das Zeichen der alten Post.`, wachwerk: `Eine Niete aus Kristall und Eisen, blank gelaufen. Das Ordenszeichen darauf ist fast weg.`, mutter: `Ein Kinderschuh, an dem jemand die Sohle geflickt hat. Immer wieder, mit Gras.` }[truth], clue: { briefe: 'Eine alte Posttasche', wachwerk: 'Eine Niete mit dem Zeichen des Ordens', mutter: 'Ein Kinderschuh, mit Gras geflickt' }[truth] },
      ] });
    S.leg(B);
    S.talk('zeuge', { at: B, who: b, obj: `Frag ${b.name} in ${B.name} nach dem Klopfen`,
      say: [`„Ich habe aufgemacht“, sagt ${b.n}. ${b.Er} wartet, ob du zurückweichst.`, { briefe: `„Es stand da und hielt mir die leere Hand hin. So.“ ${b.n} streckt die Hand aus, flach, als läge etwas darauf. „Und ich Idiot habe ‚danke‘ gesagt. Da ist es gegangen.“`, wachwerk: `„Es hat mich angesehen mit diesem einen Licht und hat gewartet. Ich habe gesagt: ‚Alles in Ordnung.‘ Da hat es genickt. Genickt! Und ist zum nächsten Haus.“`, mutter: `„Eine Frau, oder was davon übrig ist. Sie hat an mir vorbei in die Stube gesehen. In die Betten. Dann hat sie den Kopf geschüttelt und ist weiter.“` }[truth], `„Getan hat es mir nichts. Aber ${s2.am} liegen zwei Jäger, denen hat es etwas getan. Die hatten zuerst geschossen.“`], log: `${b.n} hat die Tür geöffnet und lebt.` });
    S.search('jaeger', { at: B, site: s2, obj: `Sieh nach den Jägern ${s2.am} bei ${B.name}`, foes: { theme: 'erde', n: 1 },
      finds: [{ prop: 'cairn', label: 'Die beiden Jäger', text: `Tot, aber nicht liegen gelassen: Jemand hat ihnen die Hände gefaltet. Einer trägt einen Fangplan bei sich. Danach kommt es aus ${C.name}. Immer.`, clue: 'Es hat die Jäger bestattet' }] });
    S.leg(C);
    S.talk('ursprung', { at: C, who: c, obj: `Frag ${c.name} in ${C.name}, woher es kommt`,
      say: [{ briefe: `„Das alte Posthorn?“ ${c.n} setzt sich. „${last.name} hat hier die Briefe getragen. Vierzig Jahre. Im letzten Winter kam das Glutfieber, und in der Tasche waren noch drei. Man hat die Tasche gefunden. Die Briefe nicht und ${last.ihn} auch nicht.“`, wachwerk: `„Der Nachtwächter! Meine Großmutter hat davon erzählt. Der Orden hat ihn uns gebaut, damit einer fragt, ob alles in Ordnung ist. Dann hat der Orden ihn vergessen. Und wir haben vergessen, was man antwortet.“`, mutter: `„${last.name}.“ ${c.n} sagt den Namen, als täte er weh. „Sie hat ihr Kind im Nebel verloren und ist hinterher. Wir haben gerufen. Wir hätten gehen sollen statt rufen.“` }[truth], `„Es schläft ${s3.am}. Wir wissen es alle. Keiner sagt es den Jägern.“`] });
    S.talk('wahl', { at: C, who: c, obj: `Entscheide mit ${c.name}, was geschehen soll`, say: [`${c.n} stellt dir eine Laterne hin. „Du gehst sowieso. Sag mir nur, wie.“`],
      choices: [
        { id: 'frieden', label: { briefe: 'Ich bringe die drei letzten Briefe zu Ende.', wachwerk: 'Ich sage ihm, dass alles in Ordnung ist. Und dass er Feierabend hat.', mutter: 'Ich zeige ihr, wo ihr Kind liegt.' }[truth], flag: 'frieden', bond: { volk: 1 }, next: 'frieden', say: [{ briefe: `„Die liegen noch in der Mauer, wo ${last.er} sie vor dem Regen versteckt hat“, sagt ${c.n}. „Das wissen wir. Wir haben uns nur nie getraut, sie zu lesen.“`, wachwerk: `„Sag es laut“, meint ${c.n}. „Und sag es freundlich. Er hat es lange nicht gehört.“`, mutter: `${c.n} nimmt ein Tuch vom Haken. „Unter der Birke. Wir haben es damals begraben und ihr nie sagen können.“` }[truth]] },
        { id: 'jagd', label: 'Es hat getötet. Ich beende es.', flag: 'jagd', bond: { krone: 1 }, next: 'jagd', say: [`${c.n} nimmt die Laterne nicht zurück. „Dann mach es schnell“, sagt ${c.er}. „Und im Dunkeln.“`] },
      ] });
    S.guard('frieden', { at: C, site: s3, obj: `Bring der Gestalt ${s3.am} bei ${C.name} Frieden`, label: { briefe: 'Das Briefversteck', wachwerk: 'Die Wachlaterne', mutter: 'Unter der Birke' }[truth], prop: { briefe: 'cache', wachwerk: 'brazier', mutter: 'cairn' }[truth], waves: 2, foes: { theme: 'welk', n: 1 }, next: 'bericht',
      intro: 'Es steht zwischen den Bäumen und sieht zu. Andere kommen auch, und die wollen keinen Frieden.', done: [{ briefe: 'Du liest die drei Briefe laut vor, einen nach dem anderen. Beim dritten richtet sich die Gestalt auf, tippt an eine Mütze, die nicht mehr da ist, und geht. Sie geht leicht.', wachwerk: '„Alles in Ordnung“, sagst du. Das Licht flackert. „Alles in Ordnung“, sagst du noch einmal, „du kannst schlafen.“ Es nickt. Dann setzt es sich hin, und sein Licht wird so klein wie ein Stern.', mutter: 'Sie kniet. Sie legt den geflickten Schuh auf die Erde und klopft sie fest, wie man eine Decke feststopft. Als der Nebel sich hebt, kniet dort niemand mehr.' }[truth]] });
    S.fight('jagd', { at: C, site: s3, obj: `Stell die Gestalt ${s3.am} bei ${C.name}`, next: 'bericht', foes: { theme: truth === 'wachwerk' ? 'werke' : 'welk', n: 1 }, boss: { type: truth === 'wachwerk' ? 'shieldbearerObsidian' : 'ghoul', name: { briefe: 'Das Klopfende', wachwerk: 'Der Nachtwächter', mutter: 'Die Suchende' }[truth] }, intro: 'Es dreht sich um und hebt die Hand. Zum Klopfen.', done: ['Es fällt, ohne einen Laut. Die Hand ist immer noch zur Faust geschlossen, als stünde eine Tür davor.'] });
    S.talk('bericht', { at: A, who: g, obj: `Kehr zu ${g.name} nach ${A.name} zurück`, say: [{ if: 'frieden', t: `${g.n} bleibt in der siebten Nacht mit dir wach. Es klopft nicht. „Jetzt fehlt es mir fast“, sagt ${g.er}. „Was war es?“ Du erzählst es. Danach brennt in jedem Fenster ein Licht.` }, { if: 'jagd', t: `${g.n} zählt das Kopfgeld ab und hört in der Mitte auf. „Es hat nur geklopft“, sagt ${g.er}. Dann zählt ${g.er} weiter.` }], next: 'end' });
    S.end({ thread: { briefe: 'krone', wachwerk: 'orden', mutter: 'schleier' }[truth], echo: [{ if: 'frieden', t: `Wenn es heute klopft, machen wir auf.` }, { if: 'jagd', t: `Es klopft nicht mehr. Ich liege trotzdem wach.` }] });
    return { title: S.v('Jede siebte Nacht', 'Es klopft', 'Die Runde'), giver: g, truth, offer, hook: `${g.n} hat ${g.seine} Tür von innen vernagelt.`, accept: 'Ich folge seinem Weg.', summary: `Etwas klopft jede siebte Nacht in ${A.name} an die Türen. Es hat einen festen Weg.` };
  },
};
