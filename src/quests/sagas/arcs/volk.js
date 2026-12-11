// Erzählungen um Menschen und Dörfer. Jede Vorlage würfelt zuerst ihre verborgene Wahrheit (truth). Spuren, Zeugen,
// Schauplatz und Ausgang folgen daraus: Der Spieler kann sie lesen, bevor er sich entscheidet.

const GIVERS = ['wirt', 'aelteste', 'kraemerin'];

// ================================================================================================================
// Verschollen: jemand ging in ein anderes Dorf und kam nicht zurück. A → B (Spuren, Deutung) → C → zurück
// ================================================================================================================
export const verschollen = {
  id: 'verschollen', weight: () => 1.2,
  build(S) {
    const A = S.places.A;
    const g = S.local(A, S.v(...GIVERS));
    const B = S.place('B');
    const truth = S.v('tiefe', 'orden', 'welk', 'flucht');
    const C = S.place('C', { near: 'B', where: truth === 'orden' ? (p) => p.stateId === 4 : truth === 'tiefe' ? (p) => p.stateId === 6 : null, spread: 4 });
    const rel = S.v(['Sohn', 'Tochter'], ['Bruder', 'Schwester'], ['Neffe', 'Nichte']);
    const m = S.figure('m', { age: 'jung', title: S.v('verschollen', 'vermisst') });
    const R = m.g(rel[0], rel[1]);
    const wirt = S.local(B, 'wirt'), elder = S.local(B, 'aelteste');
    const spot = S.site(B), far = S.site(C, truth === 'tiefe' ? 'mine' : 'ruins');
    const token = S.v('eine Pfeife aus Wendelholz', 'ein blaues Halstuch', 'ein Messer mit Horngriff', 'ein Amulett aus Birnholz');
    const back = S.chance(0.5);      // Umweg über B: dort wartet noch jemand auf Antwort

    const offer = [
      S.v(`Du kommst herum, das sieht man an den Stiefeln. Ich suche jemanden, der herumkommt.`, `Setz dich einen Augenblick. Es dauert nicht lange, und ich habe es schon zu vielen erzählt, die nichts taten.`),
      `${m.Mein} ${R} ${m.n} ist nach ${B.name} gegangen, ${S.way(A, B)}. Arbeit für eine Woche, hieß es. Das war ${S.v('vor zwei Monden', 'kurz nach der Saat', 'vor sieben Wochen')}.`,
      S.v(`Die ${A.wache} hat es aufgeschrieben. Aufgeschrieben! Als ob Tinte jemanden nach Hause brächte.`, `Man sagt mir, junge Leute gehen eben. ${m.n} geht nicht, ohne sich zu verabschieden.`),
      `${m.Er} trägt ${token} bei sich. Ohne geht ${m.er} nirgends hin. Wenn du nur das findest und ${m.ihn} nicht, dann will ich auch das wissen.`,
    ];

    S.leg(B);
    S.talk('zeuge', { at: B, who: wirt, obj: `Frag ${wirt.name} im Gasthaus von ${B.name} nach ${m.n}`,
      say: [
        `${B.land} ${wirt.n} wischt sich die Hände ab, als der Name fällt.`,
        `„${m.n}? Hat drei Nächte hier geschlafen und vier bezahlt. Wer geht, ohne sein Geld zurückzuholen?“`,
        { tiefe: `„Am letzten Abend saß ${m.er} bei zwei Fremden. Blass wie Kellerpflanzen. Sie blinzelten in meine Kerze, als wäre sie die Sonne.“`,
          orden: `„Am letzten Abend fragte jemand nach ${m.ihm}. Höflich. Grauer Mantel, saubere Stiefel. Er wusste den Namen schon.“`,
          welk: `„Am letzten Abend rührte ${m.er} das Essen nicht an. Sagte, alles schmecke nach Metall. Die Hände waren eiskalt.“`,
          flucht: `„Am letzten Abend bat ${m.er} mich, niemandem zu sagen, wohin ${m.er} geht. Ich habe nicht gefragt. Das habe ich mir vorzuwerfen.“` }[truth],
        `„${m.Er} ist noch einmal ${spot.zum} gegangen, bevor ${m.er} verschwand. Seitdem geht da keiner mehr hin.“`,
      ], log: `${wirt.n} erinnert sich: ${m.n} zahlte vier Nächte und blieb drei.` });

    const clue = {
      tiefe: [['crystal', 'Splitter einer Lampe', `Das Glas ist keines. Es ist Kristall, hauchdünn geschliffen, und es leuchtet noch schwach. So etwas macht über der Erde niemand.`, 'Kristallglas, das niemand in Ardun schleift'],
        ['tracks', 'Drei Fährten', `Zwei Paar schwere Sohlen mit Eisenkreuz, dazwischen leichte Schuhe. Die leichten gehen voran. Wer geführt wird, geht nicht voran.`, `${m.n} ging freiwillig, und zwar voraus`]],
      orden: [['bundle', 'Abgelegter Mantelbesatz', `Ein Streifen graues Tuch mit einem eingestickten Kreis ohne Anfang. ${S.story.orden ? 'Du kennst das Zeichen: der Orden der Stille.' : 'So zeichnen die Grauen aus dem Orden der Stille ihre Mäntel.'}`, 'Graues Tuch mit dem Zeichen des Ordens der Stille'],
        ['tracks', 'Wagenspur', `Ein Wagen mit umwickelten Rädern. Wer leise fahren will, hat einen Grund. Neben der Spur gehen schwere Schritte im Gleichtakt, als liefen Uhren nebeneinanderher.`, 'Ein leiser Wagen, begleitet von Wachwerken']],
      welk: [['note', 'Angefangener Brief', `„Es summt, wenn ich die Augen schließe. Meine Finger leuchten unter den Nägeln. Ich komme nicht heim, ehe das aufhört. Es hört nicht auf.“`, 'Ein Brief: Die Finger leuchten unter den Nägeln'],
        ['tracks', 'Barfüßige Spur', `Nackte Füße im Frost, und das Gras in jedem Abdruck ist grau. Die Schritte werden zum Ende hin kürzer. Dann länger als bei einem Menschen.`, 'Das Gras stirbt, wo die Füße standen']],
      flucht: [['bundle', 'Verstecktes Bündel', `Ein zweites Paar Schuhe, Brot für vier Tage, sauber gepackt und dann doch zurückgelassen, weil es zu schwer war. Das war lange geplant.`, 'Ein Fluchtbündel, seit Langem gepackt'],
        ['note', 'Zerrissener Brief', `„… und ich werde nicht ${S.v('den heiraten, den du ausgesucht hast', 'die Schulden abarbeiten, die du gemacht hast')}. Such mich nicht. Wenn du jemanden schickst, sag ihm wenigstens die Wahrheit.“ Den Namen des Empfängers hat jemand herausgerissen.`, `${m.n} wollte nicht gefunden werden`]],
    }[truth];
    const red = S.v(
      ['cache', 'Aufgebrochene Kiste', `Werkzeug, verrostet, ein leerer Geldbeutel. Der Rost ist älter als zwei Monde. Das hat mit ${m.n} nichts zu tun.`, 'Eine alte Kiste, älter als die Geschichte'],
      ['cairn', 'Steinhaufen', `Aufgeschichtet von Kindern, dem Blumenkranz nach. Kein Grab. Du atmest wieder.`, 'Ein Steinhaufen, aber kein Grab']);
    S.search('spuren', { at: B, site: spot, obj: `Such ${spot.am} bei ${B.name} nach Spuren von ${m.n}`,
      finds: S.shuffle([...clue, red]).map(([prop, label, text, clueText]) => ({ prop, label, text, clue: clueText })),
      foes: S.chance(0.5) ? { theme: truth === 'orden' ? 'werke' : 'welk', n: 1, toast: 'Etwas hat die Spuren vor dir gefunden.' } : undefined });

    S.talk('deutung', { at: B, who: elder, obj: `Berate dich mit ${elder.name} in ${B.name}`,
      say: [`${elder.n} betrachtet, was du mitgebracht hast, und legt jedes Stück einzeln hin.`, `„Ich könnte dir sagen, was ich denke. Aber du warst dort. Also: Was ist mit ${m.n} geschehen?“`],
      choices: S.deduce(truth, {
        tiefe: `${m.n} ist freiwillig mit Leuten aus der Tiefe gegangen.`,
        orden: `Der Orden der Stille hat ${m.ihn} geholt.`,
        welk: `Die lose Glut hat ${m.ihn} erwischt. ${m.Er} welkt.`,
        flucht: `${m.n} ist geflohen. Vor jemandem in ${A.name}.`,
      }, {
        right: 'fund', wrong: 'irrweg',
        sayRight: [`${elder.n} nickt langsam. „Ja. So liest es sich, wenn man nicht hofft, sondern liest.“`,
          { tiefe: `„Dann geht der Weg weiter nach ${C.name}. Dort steigen sie hinunter, sagt man. Man sagt es leise.“`, orden: `„Dann nach ${C.name}. Dort steht ein Haus der Stille, das auf keiner Karte steht.“`, welk: `„Was welkt, zieht dorthin, wo es summt. Im Umland von ${C.name} haben sie etwas gesehen, das ${token} trug.“`, flucht: `„Dann frag in ${C.name}. Dort fragt keiner, woher man kommt. Genau deshalb gehen sie hin.“` }[truth],
          `${C.name} liegt ${S.lies(B, C)}.`],
        sayWrong: [`${elder.n} schweigt einen Moment zu lange. „Wenn du meinst. Dann musst du ${S.v('auf der Lichtung', 'draußen am Waldrand')} nachsehen. Dort würde ich suchen, wenn das stimmte.“`],
      }) });
    S.search('irrweg', { at: B, site: 'champ', obj: `Geh der Vermutung auf der Lichtung bei ${B.name} nach`, next: 'fund',
      finds: [{ prop: 'bundle', label: `Ein Zeichen von ${m.n}`, text: `Hier war niemand, der zu deiner Deutung passt. Aber unter einem Stein liegt ein Zettel mit einem einzigen Wort: „${C.name}“. Du hast dich geirrt, und das Glück hat es ausgebügelt. ${C.name} liegt ${S.lies(B, C)}.`, clue: `Ein Zettel: „${C.name}“` }],
      foes: { theme: 'welk', n: 2, toast: 'Die Lichtung ist nicht leer.' } });

    // ---------------------------------------------------------------- C: je Wahrheit ein anderer Schauplatz
    if (truth === 'welk') {
      S.fight('fund', { at: C, site: far, obj: `Finde ${m.n} ${far.am} bei ${C.name}`,
        intro: `Zwischen den Welklingen steht eine Gestalt und trägt ${token}.`,
        foes: { theme: 'welk', n: 2 }, boss: { type: 'ghoul', name: `${m.n}, vom Glutfieber verzehrt` },
        done: [`Als es vorbei ist, liegt ${token} im grauen Gras. Das Glimmen unter den Fingernägeln erlischt zuletzt. Einen Atemzug lang sieht das Gesicht wieder aus wie eines.`, `Was du ${g.n} davon erzählst, weiß nur, wer hier war. Also du.`],
        log: `${m.n} gehörte schon zu den Welklingen.` });
    } else {
      S.leg(C);
      if (truth === 'orden') {
        S.guard('fund', { at: C, site: far, obj: `Öffne das Haus der Stille ${far.am} bei ${C.name}`, label: 'Verriegelte Pforte', prop: 'shrine', waves: 2, foes: { theme: 'werke', n: 1 },
          intro: 'Der Riegel ist alt. Was ihn bewacht, ist älter und hat dich gehört.', done: [`Der Riegel fällt. Dahinter kein Kerker, sondern eine Kammer mit Decken, Büchern und einer Kerze. ${m.n} steht auf, als hätte ${m.er} jeden Tag damit gerechnet und nie daran geglaubt.`] });
      }
      const scene = {
        tiefe: [`${m.n} sitzt auf gepacktem Gepäck und sieht dich an wie jemand, der die Antwort schon kennt.`,
          `„${g.n} schickt dich. Natürlich. Sag ${g.ihm}, ich bin nicht entführt worden. Ich habe die Lichter gesehen, unten. Ganze Hallen, und alles singt. Seit ich Kind bin, höre ich dieses Singen. Ich dachte, ich sei krank.“`,
          `„Morgen steigen sie hinab. Ich auch. Es sei denn, du sagst mir etwas, das ich noch nicht gedacht habe.“`],
        orden: [`„Sie waren freundlich“, sagt ${m.n}. „Das ist das Schlimmste. Sie haben mir Suppe gebracht und gesagt, meine Aura störe die Siegel. Ich solle lernen, still zu sein.“`,
          S.story.schwur ? `„Seit dem Schwur am Siegel heißt es, sie lassen Leute wie mich in Ruhe. Hier draußen hat es ihnen nur keiner gesagt. Oder sie wollten es nicht hören.“` : `„Sie führen ein Buch. Ich stand schon drin, da war ich vier.“`,
          `„Wenn ich heimgehe, kommen sie wieder. Wenn ich verschwinde, suchen sie mich nicht, sie haben es mir fast gesagt. Was soll ich tun?“`],
        flucht: [`${m.n} will aufstehen und weglaufen, überlegt es sich und bleibt.`,
          `„Was hat ${g.n} dir erzählt? Arbeit für eine Woche? Hat ${g.er} auch erzählt, was danach kommen sollte? Nein. Das hast du an meinem Brief gemerkt, hoffe ich.“`,
          `„Ich habe hier ein Bett und eine Arbeit und niemanden, der über mich verfügt. Du kannst sagen, du hast mich gefunden. Oder du sagst es nicht.“`],
      }[truth];
      S.talk(truth === 'orden' ? 'gespraech' : 'fund', { at: C, who: m, site: truth === 'flucht' ? 'inn' : far, obj: `Sprich mit ${m.n} ${truth === 'flucht' ? 'am Gasthaus' : far.am} von ${C.name}`, say: scene,
        choices: [
          { id: 'heim', label: { tiefe: `Komm mit nach Hause. Verabschiede dich wenigstens.`, orden: `Ich bringe dich heim. Sollen sie kommen.`, flucht: `Du musst es ${g.ihm} selbst sagen.` }[truth], flag: 'heim', bond: truth === 'orden' ? { orden: -1, volk: 1 } : { volk: 1 },
            say: [{ tiefe: `${m.n} lacht, aber die Augen nicht. „Verabschieden. Ja. Das bin ich schuldig.“`, orden: `${m.n} löscht die Kerze. „Dann schnell, bevor ich nachdenke.“`, flucht: `„Ins Gesicht.“ ${m.n} atmet aus. „Gut. Aber du stehst daneben.“` }[truth]], next: 'geleit' },
          { id: 'ziehen', label: { tiefe: `Geh. Ich sage ${g.ihm}, dass du lebst.`, orden: `Verschwinde. Ich finde die richtigen Worte.`, flucht: `Ich habe dich nie gesehen.` }[truth], flag: 'ziehen', bond: truth === 'tiefe' ? { tiefe: 1 } : truth === 'orden' ? { orden: 1 } : { volk: 1 },
            say: [`${m.n} drückt dir ${token} in die Hand. „Gib ${g.ihm} das. Dann weiß ${g.er}, dass du mich nicht erfunden hast.“`], next: back ? 'zwischen' : 'bericht',
            sequel: { arc: 'wiedersehen', chance: 0.75, person: 'm', how: { tiefe: 'unten', orden: 'versteckt', flucht: 'frei' }[truth] } },
        ] });
      S.escort('geleit', { at: C, who: m, from: truth === 'flucht' ? 'inn' : far, to: 'waystone', obj: `Bring ${m.n} sicher zur Grenz-Station von ${C.name}`, next: back ? 'zwischen' : 'bericht',
        foes: { theme: truth === 'orden' ? 'werke' : 'welk', n: 1 }, done: [`${m.n} legt die Hand an den Stein der Station. „Von hier kenne ich den Weg. Geh vor. Ich will nicht, dass ${g.er} mich als Erstes sieht, sondern dich.“`] });
    }
    if (back) {
      S.talk('zwischen', { at: B, who: wirt, obj: `Bring ${wirt.name} in ${B.name} die Nachricht, die du versprochen hast`,
        say: [{ if: 'heim', t: `${wirt.n} hat schon gehört, wer gestern mit einer Kapuze durchkam. „${m.n} hat die vierte Nacht abgewohnt. Wir sind quitt.“` }, { if: '!heim', t: `${wirt.n} schiebt dir eine Münze hin. „Die vierte Nacht. Ich habe sie nicht ausgeben können. Gib sie ${g.n}.“` },
          `„Unter uns: Es sind mehr geworden in diesem Jahr. Die gehen. Frag nicht nur nach der einen.“`], next: 'bericht' });
      if (truth === 'welk') S.beats.find((b) => b.id === 'fund').next = 'zwischen';
    } else if (truth === 'welk') S.beats.find((b) => b.id === 'fund').next = 'bericht';

    const bericht = { at: A, who: g, obj: `Kehr zu ${g.name} nach ${A.name} zurück` };
    if (truth === 'welk') {
      S.talk('bericht', { ...bericht, say: [`${g.n} sieht ${token} in deiner Hand und setzt sich.`, `„Sag es. Wie war es am Ende?“`],
        choices: [
          { id: 'wahr', label: `Die Wahrheit: ${m.Er} war ein Welkling. Ich habe es beendet.`, flag: 'wahr', bond: { volk: 1 }, next: 'end',
            say: [`Lange sagt ${g.n} nichts. „Danke“, dann. „Die anderen werden mir sagen, es war das Fieber oder der Fluss. Du hast mir zugetraut, es zu wissen.“`, `„${A.name} soll es auch wissen. Wenn einem die Nägel leuchten, schicken wir ihn nicht mehr fort. Wir bleiben bei ihm.“`] },
          { id: 'luege', label: `Eine Lüge: ${m.Er} ist friedlich eingeschlafen.`, flag: 'luege', next: 'end', sequel: { arc: 'schuld', chance: 0.6, person: 'g', how: 'luege' },
            say: [`${g.n} schließt die Finger um ${token}. „Friedlich. Gut. Das ist gut.“`, `An der Tür sagt ${g.er} noch etwas, ohne sich umzudrehen: „Du lügst freundlich. Ich merke es mir so oder so.“`] },
        ] });
    } else {
      S.talk('bericht', { ...bericht, say: [
        { if: 'heim', t: { tiefe: `Die beiden sitzen schon am Tisch. Niemand schreit. „Eine Woche“, sagt ${g.n}. „Eine Woche hat ${m.er} mir gegeben, bevor ${m.er} wieder geht. Mehr, als ich ohne dich hätte.“`, orden: `${m.n} steht am Fenster, weit weg vom Glas. „Soll der Orden kommen“, sagt ${g.n}. „${A.name} hat neunzig Mistgabeln und ein gutes Gedächtnis.“`, flucht: `Es ist laut gewesen, das hört man an der Stille. „Ich habe ${m.ihm} zugehört“, sagt ${g.n} endlich. „Zum ersten Mal, sagt ${m.er}. Das wird stimmen.“` }[truth] },
        { if: 'ziehen', t: { tiefe: `${g.n} dreht ${token} in den Händen. „Hinunter. Freiwillig.“ ${g.Er} horcht in den Boden, als könnte man es hören. „Dann lebt ${m.er}. Nur eben unter mir.“`, orden: `${g.n} versteht, ohne dass du alles sagst. „Versteckt. Gut. Dann habe ich niemanden gesehen und niemanden geschickt.“`, flucht: `${g.n} wird rot, dann blass. „${m.Er} hat dir den Brief gezeigt.“ Eine lange Pause. „Wenn du ${m.ihn} wieder siehst: Die Tür ist offen. Ohne Bedingung.“` }[truth] },
        { if: 'verrannt', t: `„Du bist nicht auf geradem Weg hingekommen, habe ich gehört. Aber angekommen bist du. Das schaffen die wenigsten.“` },
        `${g.n} legt dir einen Beutel hin. „Nimm. Ich hätte es der ${A.wache} gegeben, wenn sie gegangen wäre.“`], next: 'end' });
    }
    S.end({ thread: { tiefe: 'tiefe', orden: 'orden', welk: 'schleier', flucht: 'stein' }[truth], echo: [
      { if: 'heim', t: `${m.n} ist wieder da. Wegen dir, sagen die Leute.` }, { if: 'ziehen', t: `Du hast nach ${m.n} gesucht. Andere haben nur davon geredet.` },
      { if: 'wahr', t: `Wem die Nägel leuchten, der bleibt jetzt bei uns. Das kommt von dir.` }, { if: 'luege', t: `Friedlich eingeschlafen, hast du gesagt. Wir lassen das so stehen.` }] });

    return { title: S.v(`Vier Nächte bezahlt`, `Wohin ${m.n} ging`, `Der Weg nach ${B.name}`), giver: g, truth, offer, hook: `${g.n} sucht jemanden, der nach ${B.name} geht.`,
      accept: `Ich finde ${m.ihn}.`, summary: `${m.n}, ${R} von ${g.name} aus ${A.name}, ging nach ${B.name} und kam nicht zurück.` };
  },
};

// ================================================================================================================
// Zwei Dörfer, ein Stein: Schlichtung zwischen A und B. A → B → C (Chronik) → B → A
// ================================================================================================================
export const fehde = {
  id: 'fehde', weight: () => 1,
  build(S) {
    const A = S.places.A, B = S.place('B', { spread: 3 }), C = S.place('C', { near: 'B' });
    const a = S.local(A, 'aelteste'), b = S.local(B, 'aelteste');
    const chron = S.figure('chron', { age: 'alt' });
    chron.title = chron.g('Chronist', 'Chronistin');
    const truth = S.v('eins', 'versetzt', 'siegel');
    const spot = S.site(A, 'champ', 'farm'), arch = S.site(C, 'ruins');
    const what = S.v('die Weide', 'das Wasserrecht', 'den Wald');
    const dead = S.v('einen guten Knecht', 'zwei Ochsen', 'einen halben Heustock');

    const offer = [
      `${a.n} zeigt auf eine Beule an der eigenen Stirn. „Von einem Stein aus ${B.name}. Geworfen von einem Mann, dessen Hochzeit ich ausgerichtet habe.“`,
      `„Zwischen unseren Dörfern steht ein Grenzstein, ${spot.am}. Er ist älter als beide Kirchenbücher. ${B.name} sagt, er stehe falsch. Wir sagen, ${B.name} kann nicht lesen. Diesen Sommer hat es ${dead} gekostet.“`,
      `„Schick ich einen von uns, kommt er mit einem blauen Auge zurück. Schick ich dich, kommst du vielleicht mit der Wahrheit zurück. Auch wenn sie mir nicht passt.“`,
    ];
    S.search('stein', { at: A, site: spot, obj: `Sieh dir den Grenzstein ${spot.am} bei ${A.name} an`,
      finds: [
        { prop: 'marker', label: 'Der Grenzstein', text: { eins: `Auf der Seite nach ${A.name} steht ein A, auf der Seite nach ${B.name} auch. Dieselbe Hand, derselbe Meißel. Seltsam für eine Grenze.`, versetzt: `Der Stein ist tief verwittert, aber nur bis eine Handbreit über dem Boden. Darunter ist er frisch wie gebrochen. So tief stand er früher nicht.`, siegel: `Stein bis zur Hüfte, dann eine Kappe aus trübem Kristall. Kein Steinmetz, den du kennst, setzt Kristall auf eine Grenze.` }[truth],
          clue: { eins: 'Beide Seiten tragen dasselbe Zeichen', versetzt: 'Der Stein stand einmal anders im Boden', siegel: 'Der Stein trägt eine Kappe aus Kristall' }[truth] },
        { prop: 'tracks', label: 'Aufgewühlter Boden', text: { eins: `Hier haben sich viele geprügelt. Dazwischen, viel älter und vom Gras verschluckt: die Reste eines Pflasters, das quer über die Grenze läuft.`, versetzt: `Zehn Schritte weiter ist eine viereckige Senke im Gras. Genau so groß wie der Fuß des Steins.`, siegel: `Rund um den Stein wächst nichts. Kein Trampelpfad, kein Feuer. Das Gras hält Abstand.` }[truth],
          clue: { eins: 'Altes Pflaster läuft quer über die Grenze', versetzt: 'Zehn Schritte weiter fehlt ein Stein', siegel: 'Um den Stein wächst kein Gras' }[truth] },
      ] });
    S.leg(B);
    S.talk('gegenseite', { at: B, who: b, obj: `Hör dir in ${B.name} an, was ${b.name} zu sagen hat`,
      say: [`${b.n} lässt dich stehen, bis die Suppe aufgegessen ist. ${B.land}`, `„Hat ${a.n} dir die Beule gezeigt? Zeigt ${a.er} jedem. Frag, wer zuerst geworfen hat.“`,
        { eins: `„Meine Großmutter sagte immer: Vertrag dich mit ${A.name}, die sind von uns. Ich dachte, sie meint es freundlich. Heute denke ich, sie meinte es wörtlich.“`, versetzt: `„Mein Vater hat den Stein noch anders gekannt. Er hat es beschworen. Betrunken, ja. Aber beschworen.“`, siegel: `„Wir wollen den Stein gar nicht haben, wenn du es wissen willst. Seit dem Frühjahr summt er. Wir wollen nur, dass er nicht bei uns steht.“` }[truth],
        `„In ${C.name} sitzt jemand, der die alten Flurbücher hütet. ${chron.name}, ${S.way(B, C)}. Bring mir eine Seite, auf der ein Siegel ist, und ich halte mich daran.“`],
      log: `${b.n} will sich einem gesiegelten Blatt beugen.` });
    S.leg(C);
    S.talk('chronik', { at: C, who: chron, site: 'plaza', obj: `Frag ${chron.name} in ${C.name} nach den alten Flurbüchern`,
      say: [`„Flurbücher? Die letzten, die danach fragten, wollten sie verheizen.“ ${chron.n} mustert dich. „Du nicht. Du hast kalte Hände und trotzdem gefragt.“`,
        `„Die Bücher liegen ${arch.am}. Ich gehe da nicht mehr hin. Nicht wegen der Treppen. Wegen dem, was auf den Treppen sitzt.“`] });
    S.search('buecher', { at: C, site: arch, obj: `Birg die Flurbücher ${arch.am} bei ${C.name}`,
      foes: { theme: 'werke', n: 1, toast: 'Zwischen den Trümmern richtet sich etwas auf, das früher Ordnung hielt.' },
      finds: [
        { prop: 'page', label: 'Flurbuch, letztes Jahr vor dem Bruch', text: { eins: `Ein einziger Ort steht auf dem Blatt: „Groß-${A.name}, zweihundert Feuerstellen.“ Die Gassen enden dort, wo heute ${B.name} liegt. Zwei Dörfer gab es nicht.`, versetzt: `Die Grenze ist eingezeichnet, mit Schritten bemaßt. Sie läuft durch den Graben, nicht über den Hügel.`, siegel: `An der Stelle des Steins ist keine Grenze gezeichnet, sondern ein kleiner Kreis ohne Anfang. Am Rand: „Nicht versetzen. Nicht fragen.“` }[truth],
          clue: { eins: `Vor dem Bruch gab es nur einen Ort: Groß-${A.name}`, versetzt: 'Das alte Maß: Die Grenze lief durch den Graben', siegel: 'Im Flurbuch steht ein Ordenszeichen, keine Grenze' }[truth] },
        { prop: 'page', label: 'Flurbuch, vierzig Jahre nach dem Bruch', text: { eins: `„Auf Rat des Ordens wird der Ort geteilt, auf dass nicht zu viele beisammen wohnen, wo der Strom geht. Man setze einen Stein und erzähle es den Kindern nicht.“`, versetzt: `Dieselbe Grenze, dasselbe Maß. Und eine Randnotiz in frischerer Tinte, unterschrieben vom Großvater von ${a.name}: „Berichtigt.“ Ein Siegel fehlt.`, siegel: `„Der Stein wurde gesetzt durch Schwester Ilvane vom Orden der Stille, über der Ader, und hält.“ Darunter eine Liste von Höfen, die danach verkauft haben.` }[truth],
          clue: { eins: 'Der Orden ließ den Ort teilen, vierzig Jahre nach dem Bruch', versetzt: `Eine „Berichtigung“ ohne Siegel, vom Großvater von ${a.n}`, siegel: 'Der Stein hält eine Ader des Geflechts' }[truth] },
      ] });
    S.talk('urteil', { at: B, who: b, obj: `Kehr mit den Blättern zu ${b.name} nach ${B.name} zurück`,
      say: [`${b.n} legt die Blätter nebeneinander und liest mit dem Finger. Dann schiebt ${b.er} sie dir zurück.`, `„Ich kann Buchstaben. Aber lesen kannst du besser. Was steht da?“`],
      choices: S.deduce(truth, { eins: `${A.name} und ${B.name} waren einmal ein einziges Dorf.`, versetzt: `Der Stein wurde versetzt. Von ${A.name}.`, siegel: `Das ist kein Grenzstein. Er hält etwas unter der Erde.`, gleich: `Die Grenze stimmt. ${B.name} irrt sich.` },
        { right: 'schluss', wrong: 'schluss', sayRight: [`${b.n} schweigt. Dann lacht ${b.er}, kurz und ohne Freude. „Dafür haben wir ${dead} verloren. Dafür.“`, `„Geh zu ${a.n}. Sag es dort genauso, wie du es hier gesagt hast. Ich komme morgen nach, ohne Steine.“`],
          sayWrong: [`${b.n} liest die Stelle noch einmal. „Das steht da nicht“, sagt ${b.er} ruhig. „Aber du hast dich hingesetzt und hingesehen. Wir lesen sie morgen gemeinsam, ${a.n} und ich. Vielleicht ist das schon das Urteil.“`, `„Geh voraus und kündige mich an.“`] }) });
    if (truth === 'siegel') {
      S.guard('schluss', { at: A, site: spot, obj: `Der Stein ${spot.am} bei ${A.name} summt lauter. Beruhige ihn`, label: 'Der summende Stein', prop: 'marker', waves: 2, foes: { theme: 'welk', n: 1 },
        intro: 'Seit Wochen hat man an dem Stein gerüttelt. Jetzt rüttelt etwas zurück.', done: ['Der Kristall wird klar, das Summen sinkt unter die Hörgrenze. Der Stein hält wieder. Er hat nie etwas anderes getan.'] });
    }
    S.talk(truth === 'siegel' ? 'frieden' : 'schluss', { at: A, who: a, obj: `Bring ${a.name} in ${A.name} das Ergebnis`,
      say: [{ eins: `${a.n} liest das Blatt zweimal. „Groß-${A.name}. Zweihundert Feuerstellen.“`, versetzt: `${a.n} liest die Unterschrift. ${a.Seine} Hand zittert nicht, aber sie liegt sehr still. „Das ist die Schrift meines Großvaters.“`, siegel: `${a.n} hat das Summen gehört und das Ende des Summens auch. „Also haben wir uns um einen Deckel gestritten“, sagt ${a.er}. „Und keiner hat gefragt, was im Topf ist.“` }[truth],
        `„Was soll ich den Leuten sagen? Auf dich hören sie. Du gehörst zu keinem von uns.“`],
      choices: [
        { id: 'offen', label: 'Alles. Vor beiden Dörfern, laut.', flag: 'offen', bond: { volk: 1, orden: truth === 'versetzt' ? 0 : -1 }, next: 'end', say: [{ eins: `Am Abend stehen sie auf beiden Seiten des Steins. Jemand aus ${B.name} hat ein Fass mitgebracht. Es ist noch kein Frieden. Aber niemand hat mehr eine Seite.`, versetzt: `Es wird ein hässlicher Abend. Dann steht ${a.n} auf und trägt den ersten Korb Erde selbst zur alten Senke. Danach wird es leichter.`, siegel: `Sie stellen den Zaun um den Stein gemeinsam auf, mit Nägeln aus ${A.name} und Brettern aus ${B.name}.` }[truth]] },
        { id: 'leise', label: 'Nur das Nötige. Teilt, was dahinter liegt.', flag: 'leise', bond: { orden: truth === 'versetzt' ? 0 : 1 }, next: 'end', say: [`${a.n} nickt, erleichtert und ein wenig beschämt. „Geteilt. Jedes zweite Jahr. Und warum, das wissen wir drei.“`, `Es hält. Solange wir drei es wissen.`], sequel: { arc: 'schuld', chance: 0.4, person: 'b', how: 'schweigen' } },
      ] });
    S.end({ thread: truth === 'versetzt' ? 'stein' : 'orden', echo: [{ if: 'offen', t: `Seit du hier warst, kommen die aus ${B.name} zum Markt. Und gehen wieder, ohne Beulen.` }, { if: 'leise', t: `Um ${what} hinter dem Stein streitet keiner mehr. Frag mich nicht, warum.` }] });
    return { title: S.v('Zwei Dörfer, ein Stein', `Was zwischen ${A.name} und ${B.name} steht`), giver: a, truth, offer, hook: `${a.n} sucht jemanden, der zu keiner Seite gehört.`, accept: 'Ich sehe mir den Stein an.',
      summary: `${A.name} und ${B.name} streiten um einen Grenzstein, der älter ist als beide Kirchenbücher.` };
  },
};

// ================================================================================================================
// Der letzte Posten: ein Soldat wartet seit Jahren auf Ablösung. A → B → C → A
// ================================================================================================================
export const posten = {
  id: 'posten', weight: () => 0.9,
  build(S) {
    const A = S.places.A, g = S.local(A, S.v('wirt', 'kraemerin'));
    const sold = S.figure('sold', { female: S.chance(0.35), age: 'wache', title: `Posten der ${A.wache}` });
    const truth = S.v('gestrichen', 'geheim', 'freigelassen');
    const B = S.place('B', { where: (p) => p.stateId === A.realmId }), C = S.place('C', { near: 'B' });
    const schreiber = S.local(B, 'aelteste');
    const haupt = S.figure('haupt', { age: 'alt' });
    haupt.title = haupt.g('Hauptmann a. D.', 'Hauptfrau a. D.');
    const post = S.site(A, 'ruins', 'champ'), versteck = S.site(C);
    const years = S.v('neun', 'elf', 'sieben');

    const offer = [
      `„Draußen ${post.am} steht jemand von der ${A.wache}. Seit ${years} Jahren. Wir bringen Suppe hin. Am Anfang haben wir gefragt, wann die Ablösung kommt. Dann haben wir aufgehört zu fragen, weil es ${sold.ihm} wehtat.“`,
      `„Diesen Winter hustet ${sold.er}. Und ${sold.er} geht nicht rein. Befehl ist Befehl, sagt ${sold.er}. Aber wessen?“`,
      `„Sprich mit ${sold.ihm}. Auf uns hört ${sold.er} nicht mehr. Wir sind nur die mit der Suppe.“`,
    ];
    S.talk('wacht', { at: A, who: sold, site: post, obj: `Sprich mit dem Posten ${post.am} bei ${A.name}`,
      say: [`„Parole.“ Dann ein Lächeln, sehr müde. „Schon gut. Die Parole ist seit ${years} Jahren dieselbe. Die Vögel können sie.“`,
        `„${sold.name}, ${sold.g('Wachmann', 'Wachfrau')} der ${A.wache}. Mein Befehl lautet: halten, bis Ablösung kommt. Sie ist verspätet.“`,
        `„Ich habe jeden Monat einen Bericht geschrieben. Hundertmal: keine Vorkommnisse. Bring sie nach ${B.name}. Dort sitzt, wer die Listen führt. Frag nur, ob sie angekommen sind. Nur das.“`],
      log: `${sold.n} hält den Posten seit ${years} Jahren.` });
    S.leg(B);
    S.talk('listen', { at: B, who: schreiber, obj: `Bring die Berichte zu ${schreiber.name} nach ${B.name}`,
      say: [`${schreiber.n} führt hier auch die Listen der ${B.wache}, seit niemand sonst es tut. Das Bündel wird gewogen, nicht gelesen.`,
        { gestrichen: `„${A.name}? Da steht kein Posten. Schon lange nicht. Siehst du? Gestrichen. Mit Lineal. Daneben steht: ‚Niemand mehr dort.‘“`, geheim: `„${A.name}.“ Die Liste wird sehr schnell zugeklappt. „Über diesen Posten rede ich nicht. Nicht weil ich etwas weiß. Weil man mir gesagt hat, dass ich nichts weiß.“`, freigelassen: `„${A.name}, ${A.name} … hier. Entlassen, in Ehren, vor ${years} Jahren. Mit Sold und Dank. Der Bote hat es quittiert.“ Ein langer Blick. „${sold.Er} steht noch da?“` }[truth],
        `„Unterzeichnet hat ${haupt.name}. Im Ruhestand, in ${C.name}, ${S.way(B, C)}. Wenn du Antworten willst: Dort sitzen sie und züchten Bienen.“`] });
    S.leg(C);
    S.talk('haupt', { at: C, who: haupt, site: 'lane', obj: `Such ${haupt.name} in ${C.name} auf`,
      say: [`„Ich rede nicht über den Dienst.“ Dann fällt der Name ${A.name}, und ${haupt.n} stellt den Bienenkorb sehr vorsichtig ab.`,
        { gestrichen: `„Wir hatten in jenem Jahr dreihundert Namen und Brot für hundert. Ich habe Posten gestrichen, abends, bei schlechtem Licht. Ich habe geglaubt, sie gehen schon heim, wenn kein Sold mehr kommt. Einer ist nicht gegangen?“`, geheim: `„Unter diesem Posten liegt etwas, das man nicht melden durfte. Wir sollten jemanden hinstellen, der nicht fragt, und ihn dann vergessen. Beides habe ich getan. Das eine fiel mir leichter.“`, freigelassen: `„Entlassen habe ich ${sold.ihn}. Mit eigener Hand! Der Bote …“ ${haupt.n} verstummt. „Der Bote kam aus ${C.name}. Er ist in jenem Winter nicht heimgekehrt. Wir dachten, er sei mit dem Sold durchgebrannt.“` }[truth],
        `„Mein alter Dienstkasten liegt ${versteck.am}. Ich habe ihn nicht im Haus ertragen. Was du suchst, ist darin. Was sonst noch dort ist, kann ich dir nicht abnehmen.“`] });
    S.search('kasten', { at: C, site: versteck, obj: `Finde den Dienstkasten ${versteck.am} bei ${C.name}`,
      foes: { theme: truth === 'geheim' ? 'werke' : 'welk', n: 2, toast: 'Der Kasten ist nicht unbewacht geblieben.' },
      finds: [{ prop: 'cache', label: 'Dienstkasten', clue: { gestrichen: 'Eine Liste mit Streichungen, mit Tränen verwischt', geheim: 'Der Befehl: „Man stelle jemanden hin, der nicht fragt“', freigelassen: 'Die Entlassung, blutbefleckt, nie zugestellt' }[truth],
        text: { gestrichen: `Die Streichliste. Neben jedem Namen ein kleines Kreuz, später mit anderer Tinte dazugesetzt, wenn jemand nach Hause gefunden hatte. Neben ${sold.name} steht kein Kreuz.`, geheim: `Ein Befehl mit zwei Siegeln, dem der Wache und einem Kreis ohne Anfang: „Unter dem Posten verläuft eine Ader. Man stelle jemanden hin, der nicht fragt.“`, freigelassen: `Neben dem Kasten liegen die Reste eines Mannes in Botenkleidung. Er hatte es fast bis hierher zurückgeschafft. In seiner Tasche: die Entlassung, ein Beutel Sold, ein Brief mit Entschuldigung für die Verspätung.` }[truth] }] });
    S.guard('nacht', { at: A, site: post, obj: `Lös ${sold.n} für eine Nacht ab: Halte den Posten ${post.am} bei ${A.name}`, label: 'Wachfeuer', prop: 'brazier', waves: 3, foes: { theme: 'welk', n: 1 },
      intro: `${sold.n} schläft zum ersten Mal seit Jahren, im Sitzen. Du hast gesagt: Eine Nacht übernehme ich. Die Nacht hat es gehört.`, done: ['Der Morgen kommt. Keine Vorkommnisse, würde man schreiben.'] });
    S.talk('abloesung', { at: A, who: sold, site: post, obj: `Weck ${sold.name}`,
      say: [`${sold.n} sieht die Spuren der Nacht und salutiert, ehe ${sold.er} merkt, was ${sold.er} tut.`, `„Du hast etwas mitgebracht. Ich sehe es daran, wie du es nicht ansiehst. Also: Sind die Berichte angekommen?“`],
      choices: [
        { id: 'wahr', label: { gestrichen: 'Nein. Man hat dich gestrichen. Es war Brotmangel, nicht Bosheit.', geheim: 'Man hat dich hier hingestellt, damit du nicht fragst.', freigelassen: 'Du bist frei. Seit Jahren. Der Bote starb auf dem Weg.' }[truth], flag: 'wahr', bond: { volk: 1, krone: -1 }, next: 'dorf',
          say: [`${sold.n} sitzt lange da. Dann nimmt ${sold.er} den Helm ab und stellt ihn neben das Feuer, mit der Öffnung nach oben, wie einen Topf.`, { gestrichen: `„Brot also. Das verstehe ich. Das ist fast gut.“`, geheim: `„Ich habe gefragt. Im zweiten Jahr. Nur nicht laut genug.“`, freigelassen: `„Er hat es versucht.“ ${sold.n} liest den Namen des Boten laut. „Dann schulde ich ihm einen Gruß.“` }[truth]] },
        { id: 'befehl', label: 'Alle sind angekommen. Die Ablösung bin ich. Du kannst gehen.', flag: 'befehl', bond: { krone: 1 }, next: 'dorf',
          say: [`${sold.n} steht auf. Der Rücken wird gerade, wie man ihn vor ${years} Jahren gerade gemacht hat. „Posten übergeben“, sagt ${sold.er}. „Keine Vorkommnisse.“`, `Erst am Dorfrand dreht ${sold.er} sich um. Vielleicht weiß ${sold.er} es. Vielleicht ist es ${sold.ihm} lieber so.`], sequel: { arc: 'wiedersehen', chance: 0.5, person: 'sold', how: 'posten' } },
      ] });
    S.talk('dorf', { at: A, who: g, obj: `Geh zu ${g.name} nach ${A.name}`,
      say: [`In der Stube steht ein Stuhl am Ofen, auf dem noch nie jemand saß. Jetzt sitzt jemand darauf und hält die Suppe mit beiden Händen.`, `„Drinnen“, sagt ${g.n} leise. „${years[0].toUpperCase() + years.slice(1)} Jahre, und jetzt sitzt ${sold.er} drinnen.“`], next: 'end' });
    S.end({ thread: truth === 'geheim' ? 'orden' : 'stein', echo: [{ if: 'wahr', t: `${sold.n} hilft jetzt beim Dachdecken. Und fragt. Den ganzen Tag fragt ${sold.er}.` }, { if: 'befehl', t: `${sold.n} grüßt jeden, der vom Posten kommt. Es kommt nur keiner mehr.` }] });
    return { title: S.v('Keine Vorkommnisse', 'Der letzte Posten', `Die Ablösung von ${A.name}`), giver: g, truth, offer, hook: `${g.n} trägt jeden Abend Suppe aus dem Dorf hinaus.`, accept: 'Ich rede mit dem Posten.',
      summary: `Vor ${A.name} hält jemand seit ${years} Jahren Wache und wartet auf eine Ablösung, die nie kam.` };
  },
};

// ================================================================================================================
// Einer zu viel: dieselbe Person kehrt zweimal heim. Eine von beiden ist ein Echo aus dem Stationsnetz. A → B → C → A
// ================================================================================================================
export const zuviel = {
  id: 'zuviel', weight: (c) => (c.story.station ? 1.2 : 0),
  build(S) {
    const A = S.places.A, g = S.local(A, 'aelteste');
    const p1 = S.figure('p1', { age: 'jung', title: 'am ersten Abend heimgekehrt' });
    const p2 = S.figure('p2', { like: p1, title: 'am siebten Abend heimgekehrt' });
    const truth = S.v('erster', 'zweiter');                // welcher von beiden das Echo ist
    const echo = truth === 'erster' ? p1 : p2, real = truth === 'erster' ? p2 : p1;
    const B = S.place('B'), C = S.place('C', { near: 'B' });
    const meister = S.local(B, 'wirt'), st = S.site(C, 'mine', 'ruins'), h1 = S.site(A, 'farm'), n = p1.n;
    const mark = S.v(
      { real: 'Zwei Finger der linken Hand sind krumm verheilt.', echo: 'Die Hände sind glatt und gerade, beide.', b: 'Vor drei Wintern fiel ein Fass auf die linke Hand. Zwei Finger. Ich habe selbst geschient', c: 'krumme Finger' },
      { real: 'Über der Braue sitzt eine helle Narbe.', echo: 'Die Stirn ist glatt wie bei einem Kind.', b: 'Vor drei Wintern sprang eine Sense. Genau über die Braue. Ich habe selbst genäht', c: 'eine Narbe über der Braue' },
      { real: 'Beim Aufstehen schont sich das rechte Knie.', echo: 'Das Aufstehen geht leicht, ohne Hand am Tisch.', b: 'Vor drei Wintern brach das Eis. Das rechte Knie ist nie wieder gut geworden', c: 'ein lahmes Knie' });

    const offer = [
      `${g.n} zieht dich in den Schatten der Wand. „Ich sage das jetzt einmal, und du lachst nicht.“`,
      `„${p1.name} ist heimgekommen, nach sieben Jahren. Wir haben gefeiert. Sieben Tage später ist ${p1.name} heimgekommen. Noch einmal. Dasselbe Gesicht, dieselben Lieder, dieselbe Zahnlücke.“`,
      `„Beide weinen, wenn man zweifelt. Beide wissen, wo der Löffel hing. Ich habe sie getrennt untergebracht. Die Leute reden von Wechselbälgern, und wenn Leute so reden, brennt am Ende etwas.“`,
      `„Finde heraus, wer heimgekommen ist. Und was das andere ist.“`,
    ];
    const askBoth = (p) => (p === echo ? [mark.echo, `„Das Letzte, was ich klar weiß, ist ein Licht in einer Halle. Danach der Weg nach Hause. Dazwischen ist nichts. Ich dachte, das sei die Müdigkeit.“`]
      : [mark.real, `„Wo ich war? Überall, wo es Arbeit gab. Zuletzt in ${B.name}. Frag dort, sie haben mich gehasst und gut bezahlt.“`]);
    S.talk('eins', { at: A, who: p1, site: 'lane', obj: `Sprich mit ${p1.name}, der ersten Heimkehr, in ${A.name}`,
      say: [`${p1.n} sieht auf, als hätte ${p1.er} seit Tagen jeden Schritt gezählt, der an der Tür vorbeiging.`, ...askBoth(p1)], set: 'sahEins', log: `Die erste Heimkehr: ${(p1 === echo ? mark.echo : mark.real)}` });
    S.talk('zwei', { at: A, who: p2, site: h1, obj: `Sprich mit ${p2.name}, der zweiten Heimkehr, ${h1.am} bei ${A.name}`,
      say: [`Dasselbe Gesicht, derselbe Name, ein anderer Schatten an der Wand.`, ...askBoth(p2), `„Sag mir die Wahrheit“, sagt ${p2.n}. „Wenn ich es bin, ${p2.der} nicht echt ist. Ich will es wissen, bevor die anderen es wissen.“`], log: `Die zweite Heimkehr: ${(p2 === echo ? mark.echo : mark.real)}` });
    S.leg(B);
    S.talk('meister', { at: B, who: meister, obj: `Frag ${meister.name} in ${B.name} nach den sieben Jahren`,
      say: [`„${n}? Hat hier gearbeitet, bis zum Frühjahr. Ordentlich, maulfaul, treu.“`, `„${mark.b}, hier auf diesem Tisch.“ ${meister.n} klopft auf das Holz.`,
        `„Davor war ${p1.er} in ${C.name}, bei den alten Anlagen. Hat dort einmal geschlafen, in so einer Halle mit toten Lampen. Sagte, der Boden habe sich ${p1.seinen} Namen geben lassen. Ich habe dann das Bier verdünnt.“`],
      log: `In ${B.name} weiß man: ${mark.c}, seit drei Wintern.` });
    S.leg(C);
    S.search('station', { at: C, site: st, obj: `Such die alte Halle ${st.am} bei ${C.name}`, ordered: true, foes: { theme: 'werke', n: 1, toast: 'Die Halle ist tot. Ihre Wächter haben es nicht bemerkt.' },
      finds: [
        { prop: 'tracks', label: 'Spuren im Staub', text: `Ein Mensch ging hinein. Viele Jahre später kam ein Mensch heraus, ohne hineingegangen zu sein. Die Spuren beginnen mitten im Raum.`, clue: 'Eine Spur, die mitten im Raum beginnt' },
        { prop: 'crystal', label: 'Stein der Station', text: `Der Kristall flackert und zeigt dir, was er behalten hat: eine Gestalt, ${n}, aufgenommen „im fünften Winter vor diesem“. Kein Schaden vermerkt. Er hat eine Signatur verwahrt wie ein Brief, und irgendetwas hat den Brief geöffnet.`, clue: 'Die Station speicherte die Signatur vor fünf Wintern. Die Verletzung ist drei Winter alt' },
      ] });
    S.talk('wer', { at: A, who: g, obj: `Sag ${g.name} in ${A.name}, was du weißt`,
      say: [`${g.n} hat beide an ${g.seinen} Tisch gesetzt, jeden an ein Ende. Keiner sieht den anderen an.`, `„Und?“`],
      choices: [
        { id: 'erster', label: 'Wer zuerst kam, ist das Echo.', right: truth === 'erster', flag: truth === 'erster' ? 'erkannt' : 'verrannt' },
        { id: 'zweiter', label: 'Wer zuletzt kam, ist das Echo.', right: truth === 'zweiter', flag: truth === 'zweiter' ? 'erkannt' : 'verrannt' },
      ].map((c) => ({ ...c, next: 'urteil', say: c.right
        ? [`Stille. Dann hebt ${echo.n}, das Echo, die Hände ins Licht und betrachtet sie. „Nichts dran“, sagt ${echo.er}. „Sieben Jahre Arbeit, und nichts dran. Ich hätte es wissen können.“`]
        : [`Stille. Dann meldet sich die andere Stimme. „Nein“, sagt sie. „Sieh meine Hände an, mein Gesicht, wie ich gehe. ${mark.echo} Ich bin es. Ich habe es auf dem Weg hierher schon gewusst.“ Du hattest dich geirrt. Das Echo hat dich berichtigt.`] })) });
    S.talk('urteil', { at: A, who: echo, site: echo === p1 ? 'lane' : h1, obj: `Sprich allein mit ${echo.name}, dem Echo`,
      say: [`„Ich erinnere mich an ${S.v('den Geruch von Mutters Schürze', 'das Lied, das Vater beim Melken sang', 'den Sommer, in dem der Bach umkippte')}“, sagt das Echo. „Das ist doch meins. Oder ist das auch nur abgeschrieben?“`, `„Die Station hat mich auch aufgeschrieben“, könntest du sagen. Jedes Mal, wenn du fällst und wieder aufstehst.`, `„Was bin ich jetzt?“`],
      choices: [
        { id: 'bleib', label: `Jemand, der heimgekommen ist. Bleib.`, flag: 'bleib', bond: { volk: 1 }, say: [`Das Echo lacht, und es ist genau ${n}s Lachen. „Dann brauche ich einen anderen Namen. Den alten haben wir schon im Haus.“`], next: 'heim' },
        { id: 'geh', label: `Jemand Neues. Such dir dein eigenes Leben.`, flag: 'geh', bond: { tiefe: 1 }, say: [`„Sieben Jahre, die ich nicht hatte“, sagt das Echo. „Dann hole ich sie mir.“ ${echo.Er} nimmt nur einen Mantel mit.`], next: 'heim', sequel: { arc: 'wiedersehen', chance: 0.9, person: echo.key, how: 'echo' } },
        { id: 'ruhe', label: `Etwas Verirrtes. Ich kann dich zur Ruhe bringen.`, flag: 'ruhe', bond: { orden: 1, volk: -1 }, say: [`Das Echo denkt darüber nach, wie man über ein Angebot nachdenkt. „Tut es weh?“ Dann legt ${echo.er} die Hand auf deinen Splitter. Es wird hell, und danach ist das Zimmer kleiner.`], next: 'heim' },
      ] });
    S.talk('heim', { at: A, who: g, obj: `Kehr zu ${g.name} in ${A.name} zurück`,
      say: [{ if: 'bleib', t: `„Zwillinge“, sagt ${g.n} laut genug für die Straße. „Zwillinge, sage ich. Und wer etwas anderes sagt, der hat bei mir keinen Platz mehr auf der Bank.“` }, { if: 'geh', t: `„Fort also.“ ${g.n} blickt den Weg hinunter. „${real.n} steht seit einer Stunde am Fenster. Als hätte ${real.er} einen Arm verloren.“` }, { if: 'ruhe', t: `${g.n} macht kein Schutzzeichen, aber die Hand zuckt. „Es ist besser so. Sag mir, dass es besser so ist.“` },
        { if: 'verrannt', t: `„Du hast falsch gelegen“, sagt ${g.n}. „Und es hat dich trotzdem nicht belogen. Darüber denke ich noch nach.“` }], next: 'end' });
    S.end({ thread: 'tiefe', echo: [{ if: 'bleib', t: `Die Zwillinge streiten sich jeden Morgen, wer melkt. So muss es sein.` }, { if: 'geh', t: `${real.n} deckt manchmal für zwei. Keiner sagt etwas.` }, { if: 'ruhe', t: `In der Seitengasse steht ein leerer Stuhl. Niemand stellt ihn weg.` }] });
    return { title: S.v('Einer zu viel', `Zweimal ${n}`, 'Die siebte Nacht danach'), giver: g, truth, offer, hook: `${g.n} will nicht, dass jemand mithört.`, accept: 'Ich lache nicht. Wo fange ich an?',
      summary: `${p1.name} ist nach ${A.name} heimgekehrt. Zweimal.` };
  },
};
