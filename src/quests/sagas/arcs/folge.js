// Fortsetzungen: Wer in einer früheren Erzählung überlebt hat, meldet sich wieder. S.heir trägt die Person und den
// Ausgang von damals ({ person, how, from: { name }, title }). Der Anlass liegt in jedem Dorf, nicht nur im alten.

/** Was aus der Person geworden ist, je Ausgang von damals. */
const SEITHER = {
  unten: (p) => [`${p.n} trägt ein dunkles Tuch über den Augen und schiebt es hoch, als ${p.er} dich erkennt. „Unten singt alles, wie ich gesagt habe. Ich habe nur vergessen, wie der Regen geht.“`, 'aus der Tiefe zurück'],
  versteckt: (p) => [`${p.n} hat die Haare kurz geschnitten und einen anderen Namen an der Tür. „Du hast niemandem etwas gesagt. Ich weiß es, weil ich noch hier bin.“`, 'unter anderem Namen'],
  frei: (p) => [`${p.n} hat Mehl an den Händen und eine eigene Tür. „Meine Tür“, sagt ${p.er} und klopft dagegen. „Ich klopfe manchmal an, nur so.“`, 'mit eigener Tür'],
  posten: (p) => [`${p.n} steht sehr gerade und merkt es und stellt sich krumm hin. „Ich übe noch“, sagt ${p.er}. „Mit dem Sitzen geht es schon.“`, 'außer Dienst'],
  echo: (p) => [`Das Echo hat jetzt Schwielen. Es zeigt sie dir als Erstes. „Siehst du? Meine. Die hat mir keiner abgeschrieben.“`, 'mit eigenen Händen'],
  orden: (p) => [`${p.n} trägt den grauen Mantel offen. „Ich habe es laut gesagt“, sagt ${p.er}. „Erst war es sehr still. Dann hat jemand genickt. Dann noch jemand.“`, 'aus dem Orden der Stille'],
  stein: (p) => [`${p.n} hat neue Stiefel und einen Riss im Daumennagel. „Elf Steine inzwischen. Den zwölften habe ich nicht geschafft. Darum habe ich nach dir gefragt.“`, p.g('Steinmetz', 'Steinmetzin')],
  lied: (p) => [`${p.n} summt, bevor ${p.er} spricht. „Sie singen es jetzt überall. Mit neuen Strophen. In einer davon kommst du vor, aber größer.“`, 'singt'],
  schleier: (p) => [`${p.n} hat den Sattel wieder über der Schulter, und diesmal auch das Pferd dabei. „Sie haben es mir nicht geglaubt, das mit dem Himmel. Also bin ich noch einmal los.“`, 'von jenseits des Schleiers'],
};

// ================================================================================================================
// Wiedersehen: ein alter Bekannter bittet um Hilfe. A (Brief) → B → C → B
// ================================================================================================================
export const wiedersehen = {
  id: 'wiedersehen', sequel: true, weight: () => 0,
  build(S) {
    const H = S.heir, A = S.places.A, g = S.localNot(A, ['wirt', 'kraemerin'], H.person.first);
    const p = S.figure('p', { like: H.person });
    const [gruss, title] = (SEITHER[H.how] || SEITHER.frei)(p);
    p.title = title;
    const B = S.place('B'), C = S.place('C', { near: 'B' }), c = S.local(C, 'aelteste');
    const truth = S.v('verfolgt', 'andere', 'fund');
    const s1 = S.site(B), s3 = S.site(C);
    const offer = [
      `${g.n} zieht einen Brief unter dem Tresen hervor. „Für dich. Lag schon hier, ehe du kamst. ‚Für die Person mit dem Splitter‘, stand darauf. Davon gibt es wohl nicht viele.“`,
      `„Du erinnerst dich an mich und an ${H.from.name}. Ich bin in ${B.name}. Es geht mir gut, aber ${{ verfolgt: 'jemand zählt meine Schritte', andere: 'ich bin nicht mehr allein, und das ist das Problem', fund: 'ich habe etwas gefunden, das ich nicht behalten darf' }[truth]}. Du hast damals nicht viel gefragt. Komm und frag. ${p.n}.“`,
      `${g.n} tut, als hätte ${g.er} nicht mitgelesen. „${B.name} liegt ${S.lies(A, B)}. Falls du fragst.“`,
    ];
    S.leg(B);
    S.talk('treffen', { at: B, who: p, site: 'lane', obj: `Triff ${p.name} in ${B.name}`,
      say: [gruss, { verfolgt: `„Seit drei Wochen steht nachts eine Laterne auf dem Hügel. Immer eine. Sie kommt nicht näher, sie geht nicht weg. Geh ich, geht sie auch.“`, andere: `„Sie haben gehört, was du für mich getan hast. Jetzt kommen sie zu mir. Fünf waren es, dann neun. Leute, die verschwinden müssen. Ich habe Platz für vier.“`, fund: `„Ich grabe nicht. Ich bin eingebrochen. Unter dem Boden war eine Kammer, und in der Kammer ein Stein, der meinen Namen sagte. Und danach deinen.“` }[truth], `„Hilfst du mir noch einmal?“`] });
    S.search('nachsehen', { at: B, site: s1, obj: `Sieh ${s1.am} bei ${B.name} nach`, foes: { theme: { verfolgt: 'werke', andere: 'welk', fund: 'erde' }[truth], n: 1 },
      finds: [
        { prop: 'brazier', label: { verfolgt: 'Die Laterne', andere: 'Ein kaltes Lagerfeuer', fund: 'Der Einbruch' }[truth], text: { verfolgt: `Sie hängt an einem Ast, sauber geputzt, frisches Öl. Darunter ein Stuhl. Wer so lange sitzt, will nicht zugreifen. Der will wissen, ob es dir gut geht.`, andere: `Neun Decken, eine Suppe, ein Verband. Hier hat eine ganze Gruppe übernachtet. Zwei Spuren führen fort und nicht wieder zurück.`, fund: `Ein Loch, eben groß genug für ein Pech. Darunter glatte Wände. Ein Mensch hat diese Kammer gebaut, für jemanden, den er erwartete.` }[truth], clue: { verfolgt: 'Jemand wacht, statt zu jagen', andere: 'Neun schliefen hier, zwei gingen voraus', fund: 'Die Kammer war für jemanden bestimmt' }[truth] },
        { prop: 'note', label: 'Ein Zettel', text: { verfolgt: `„Schläft. Isst. Lacht wieder. Nichts zu tun.“ Jeden Tag derselbe Eintrag. Unterschrieben in ${C.name}.`, andere: `„In ${C.name} ist ein leeres Haus. Wir fragen dort. Wenn wir bis Vollmond nicht zurück sind, hat man nein gesagt.“`, fund: `Eine Wegbeschreibung, in Stein geritzt statt auf Papier: ${C.name}. Und zwei Striche, wie zwei Menschen nebeneinander.` }[truth], clue: `Die Spur führt nach ${C.name}` },
      ] });
    S.leg(C);
    S.talk('antwort', { at: C, who: c, obj: `Frag ${c.name} in ${C.name}`,
      say: [{ verfolgt: `„Ja“, sagt ${c.n} ruhig. „Wir lassen aufpassen. ${H.from.name} hat uns geschrieben. Man hat dort ein schlechtes Gewissen und keine Adresse. Da haben wir gesagt: Wir sehen nach.“`, andere: `„Die zwei? Sitzen hinten und essen mir den Keller leer.“ ${c.n} verschränkt die Arme. „Ein leeres Haus haben wir. Mut haben wir keinen. Was machen wir, wenn einer fragt, wer das ist?“`, fund: `„Der zweite Stein steht ${s3.am}. Schon immer. Er sagt manchmal einen Namen. Wir dachten, es sei der Wind, bis du hereingekommen bist. Es war deiner.“` }[truth]],
      choices: { verfolgt: [{ id: 'sagen', label: `Hört auf zu wachen. Schreibt ${p.ihm}.`, flag: 'sagen', bond: { volk: 1 }, say: [`${c.n} holt Papier. „Was schreibt man da?“ – „Dass die Tür offen ist.“ – „Ist sie das?“ – „Schreib es, dann ist sie es.“`] }, { id: 'still', label: `Wacht weiter. Aber löscht die Laterne.`, flag: 'still', bond: { volk: 1 }, say: [`${c.n} grinst. „Die Laterne war meine Idee. Damit ${p.er} weiß, dass jemand da ist. Das war wohl falsch herum.“`] }],
        andere: [{ id: 'haus', label: 'Sagt: Verwandte. Jeder hat Verwandte.', flag: 'haus', bond: { volk: 1, orden: -1 }, say: [`${c.n} zählt an den Fingern ab. „Neun Vettern. Mein Bruder wird sich wundern.“ Dann nimmt ${c.er} den Schlüssel vom Haken.`] }, { id: 'orden', label: 'Ich spreche mit dem Orden. Dann müssen sie sich nicht verstecken.', flag: 'orden', bond: { orden: 1 }, say: [`„Mit den Grauen? Offen?“ ${c.n} wiegt den Schlüssel in der Hand. „Gut. Aber den Schlüssel bekommen sie vorher.“`] }],
        fund: [{ id: 'hoeren', label: 'Ich höre mir an, was er sagt.', flag: 'hoeren', bond: { tiefe: 1 }, say: [`„Dann allein“, sagt ${c.n}. „Er redet nur mit einem zur Zeit. Sagt man.“`] }] }[truth] });
    S.guard('stein', { at: C, site: s3, obj: { verfolgt: `Vertreib, was die Wächter ${s3.am} bei ${C.name} festhält`, andere: `Mach den Weg ${s3.am} bei ${C.name} frei`, fund: `Hör den Stein ${s3.am} bei ${C.name} an` }[truth], label: { verfolgt: 'Das Wachfeuer', andere: 'Der Wegstein', fund: 'Der sprechende Stein' }[truth], prop: { verfolgt: 'brazier', andere: 'marker', fund: 'crystal' }[truth], waves: 2, foes: { theme: 'welk', n: 1 },
      intro: { verfolgt: 'Die Wächter kommen nicht heim, weil auch sie jemand umkreist.', andere: 'Neun Menschen mit Gepäck kommen hier nicht durch. Noch nicht.', fund: 'Der Stein holt Luft. Andere hören es auch.' }[truth],
      done: [{ verfolgt: 'Das Feuer brennt wieder ruhig. Zwei verlegene Gestalten löschen ihre Laternen und gehen heim.', andere: 'Der Weg ist frei, breit genug für einen Karren und neun Vettern.', fund: 'Er sagt deinen Namen, dann den anderen, dann: „Ihr habt euch gefunden. Gut. Allein hättet ihr es mir nicht geglaubt.“ Mehr nicht. Die Stimme ist müde und freundlich, und der Splitter wird warm.' }[truth]] });
    S.talk('ende', { at: B, who: p, site: 'lane', obj: `Kehr zu ${p.name} nach ${B.name} zurück`, say: [{ verfolgt: `${p.n} liest den Brief dreimal. Beim dritten Mal steht ${p.er} dabei auf. „Sie haben jemanden geschickt, der aufpasst.“ ${p.Er} lacht, bis es keines mehr ist. „Auf mich.“`, andere: `„Neun Vettern.“ ${p.n} packt schon Brote ein. „Weißt du, was ich gelernt habe? Einem zu helfen ist leicht. Danach wissen es die anderen.“`, fund: `${p.n} hört dir zu und sieht dabei nicht dich an, sondern die Wand, hinter der die Kammer liegt. „Dann war das damals kein Zufall“, sagt ${p.er}. „Dass ausgerechnet du gekommen bist.“` }[truth], `„Bis zum nächsten Mal“, sagt ${p.n}. Es klingt nicht wie eine Redensart.`], next: 'end' });
    S.end({ thread: { verfolgt: 'krone', andere: 'orden', fund: 'stein' }[truth], echo: [{ t: `Der Brief unter meinem Tresen hat dich also gefunden. Das freut mich.` }] });
    return { title: S.v(`Ein Brief von ${p.n}`, 'Für die Person mit dem Splitter', `${p.n} noch einmal`), giver: g, truth, offer, hook: `${g.n} hält einen Brief für dich bereit.`, accept: `Ich gehe nach ${B.name}.`, summary: `${p.name}, ${p.den} du aus der Sache „${H.title}“ kennst, bittet um Hilfe.` };
  },
};

// ================================================================================================================
// Schuld: eine Halbwahrheit von damals holt dich ein. A (Bote) → B → C → B
// ================================================================================================================
export const schuld = {
  id: 'schuld', sequel: true, weight: () => 0,
  build(S) {
    const H = S.heir, A = S.places.A, g = S.localNot(A, ['kraemerin', 'wirt'], H.person.first);
    const p = S.figure('p', { like: H.person, title: { luege: 'will es jetzt hören', schweigen: 'hat nachgelesen', liste: 'hat ein Problem' }[H.how] });
    const truth = H.how in { luege: 1, schweigen: 1, liste: 1 } ? H.how : 'luege';
    const B = S.place('B'), C = S.place('C', { near: 'B' });
    const s2 = S.site(B, 'ruins', 'farm'), s3 = S.site(C), c = S.local(C, 'wirt');
    const offer = [
      `„Jemand hat nach dir gefragt“, sagt ${g.n}. „Höflich. Auf die Art höflich, bei der man die Hand am Geldbeutel lässt.“`,
      `„${p.name}. ${{ luege: `Sagt, du hättest in ${H.from.name} freundlich gelogen und ${p.er} wolle jetzt das andere hören`, schweigen: `Sagt, in ${H.from.name} sei etwas in Ordnung gebracht worden, was nur so aussieht`, liste: `Sagt, du hättest eine Liste, von der es zwei gibt, und das sei neuerdings ungesund` }[truth]}.“`,
      `„${p.Er} ist nach ${B.name} weiter, ${S.way(A, B)}. Wartet dort drei Tage. Danach, sagt ${p.er}, geht ${p.er} allein.“`,
    ];
    S.leg(B);
    S.talk('rede', { at: B, who: p, site: 'inn', obj: `Stell dich ${p.name} in ${B.name}`,
      say: [{ luege: `„Friedlich eingeschlafen“, sagt ${p.n} statt einer Begrüßung. „Ich habe es jeden Abend gesagt, vor dem Licht. Es hat nie geholfen. Eine Lüge wärmt nur, solange man nicht hinfasst.“`, schweigen: `„Wir drei wissen es, hieß es. Jetzt sind es vier.“ ${p.n} legt ein Blatt auf den Tisch. „Jemand in ${C.name} hat eine Abschrift der Flurbücher. Und bietet sie beiden Seiten an.“`, liste: `${p.n} hat sich in die Ecke gesetzt, von der aus man beide Türen sieht. „Ich habe dir die Liste gegeben. Und ich hatte eine zweite. Und die hat jetzt jemand, der nicht verkauft, sondern abholt.“` }[truth]],
      choices: [
        { id: 'zugeben', label: { luege: 'Es war nicht friedlich. Ich erzähle dir alles.', schweigen: 'Ich hätte es damals laut sagen sollen.', liste: 'Ich hätte das Ganze damals beenden sollen.' }[truth], flag: 'zugeben', bond: { volk: 1 }, say: [`${p.n} hört zu, bis du fertig bist, und noch eine Weile länger. „So“, sagt ${p.er}. „Das war schwerer als ein Schwert, oder?“`] },
        { id: 'stehen', label: 'Ich würde es wieder so machen.', flag: 'stehen', say: [`${p.n} sieht dich an wie jemand, der auf etwas beißt, um zu prüfen, ob es echt ist. „Wenigstens das stimmt.“`] },
      ] });
    S.search('spur', { at: B, site: s2, obj: `Geh der Sache ${s2.am} bei ${B.name} nach`, foes: { theme: 'welk', n: 1 }, finds: [
      { prop: { luege: 'cairn', schweigen: 'page', liste: 'cache' }[truth], label: { luege: 'Ein namenloser Stein', schweigen: 'Die Abschrift', liste: 'Leere Schatulle' }[truth], text: { luege: `Jemand hat hier einen Stein gesetzt und keinen Namen daraufgeschrieben. Daneben liegen viele, viele andere ohne Namen. ${p.n} ist nicht die einzige Person, die man belogen hat.`, schweigen: `Nur die erste Hälfte. Darunter in frischer Tinte: „Den Rest gibt es in ${C.name}. Bringt Geld oder Fackeln.“`, liste: `Das Schloss ist nicht aufgebrochen, sondern aufgesungen: Der Kristall im Riegel ist zersprungen. In der Schatulle liegt ein einzelnes graues Haar und ein Fuhrschein nach ${C.name}.` }[truth], clue: { luege: 'Viele Steine ohne Namen', schweigen: `Die zweite Hälfte liegt in ${C.name}`, liste: `Ein Fuhrschein nach ${C.name}` }[truth] }] });
    S.leg(C);
    S.talk('dritter', { at: C, who: c, obj: `Frag ${c.name} in ${C.name}`, say: [{ luege: `„Die Steine? Die setzt bei uns der alte Totengräber, für alle, von denen man nicht sagt, wie sie gestorben sind.“ ${c.n} schiebt dir einen Meißel hin. „Er würde die Namen gern dazuschreiben. Es sagt sie ihm nur keiner.“`, schweigen: `„Der mit den Papieren? Ist gestern hinaus, ${s3.am}. Er wollte dort beide Seiten treffen. Gekommen ist jemand Drittes.“`, liste: `„Ein Wagen mit leisen Rädern, ${s3.am}. Der Kutscher hat eine Liste und liest sie laut, jeden Abend, als wolle er sie auswendig lernen.“` }[truth]] });
    S.fight('abschluss', { at: C, site: s3, obj: { luege: `Mach den Friedhof ohne Namen ${s3.am} bei ${C.name} sicher`, schweigen: `Hol die zweite Hälfte ${s3.am} bei ${C.name}`, liste: `Halte den Wagen ${s3.am} bei ${C.name} auf` }[truth], foes: { theme: truth === 'liste' ? 'werke' : 'welk', n: 2 }, boss: truth === 'liste' ? { type: 'shieldbearerObsidian', name: 'Der Abholer' } : undefined,
      done: [{ luege: 'Du setzt den Meißel an und schreibst den ersten Namen. Es dauert. Es ist der Name, um den es damals ging.', schweigen: 'Das Blatt ist zerrissen und blutig, aber lesbar. Wer es verkaufen wollte, hat es am Ende mit beiden Händen festgehalten.', liste: 'Der Wagen ist leer. Er war unterwegs zum ersten Namen. Die Liste brennt schlecht, aber sie brennt.' }[truth]] });
    S.talk('ende', { at: B, who: p, site: 'inn', obj: `Kehr zu ${p.name} nach ${B.name} zurück`, say: [{ luege: `„Mit Namen“, sagt ${p.n}. „Dann gehe ich hin.“ An der Tür bleibt ${p.er} stehen, wie damals. Diesmal dreht ${p.er} sich um.`, schweigen: `${p.n} legt beide Hälften aneinander. „Morgen lese ich es vor. Beiden Dörfern. Du musst nicht dabei sein.“ Eine Pause. „Es wäre aber gut.“`, liste: `${p.n} betrachtet die Asche auf deinem Ärmel. „Dann bin ich arbeitslos“, sagt ${p.er}. „Ich habe mir das schlimmer vorgestellt.“` }[truth], { if: 'zugeben', t: `„Wir sind quitt“, sagt ${p.n}. Und meint es.` }, { if: 'stehen', t: `„Quitt sind wir nicht“, sagt ${p.n}. „Aber wir sind fertig.“` }], next: 'end' });
    S.end({ thread: { luege: 'schleier', schweigen: 'orden', liste: 'krone' }[truth], echo: [{ t: `${p.Der} Höfliche war noch einmal hier. ${p.Er} hat bezahlt und gelächelt. Beides war neu.` }] });
    return { title: S.v('Was du damals gesagt hast', 'Jemand hat nach dir gefragt', 'Die Rechnung'), giver: g, truth, offer, hook: `${g.n} sieht dich an, als wüsste ${g.er} etwas über dich.`, accept: 'Ich stelle mich dem.', summary: `${p.name} fragt nach dem, was du in ${H.from.name} verschwiegen hast.` };
  },
};
