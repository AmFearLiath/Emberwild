// Die großen Fäden: Jede Erzählung endet mit einem Bruchstück, und die Bruchstücke eines Fadens ergeben in fester
// Reihenfolge eine Geschichte, die auf Akt III zuläuft (Story-Bibel). Offen Gelassenes bleibt hier offen: wer „U.“ ist,
// ob er lebt, was hinter dem Schleier geschah. Wer einen Faden vollendet, erhält ein besonderes Stück Ausrüstung.

export const THREADS = {
  stein: { title: 'Der Steinmetz mit den grauen Augen', slot: 'amulet', fragments: [
    ['Der erste Stein', 'Er kam immer zu Fuß, immer allein, immer vor dem Regen. In neun Dörfern erzählt man dasselbe: Er sah jedem Kind in die Augen, als suche er ein bestimmtes.'],
    ['Brot statt Gold', '„Er nahm kein Geld. Er sagte, Geld müsse er erklären, wenn er heimkommt.“ Aufgeschrieben von einer Bäuerin, die ihn erst für einen Dieb hielt und dann für einen Heiligen.'],
    ['Der leere Platz', 'In jeder Mauer, die er baute, fehlt genau ein Stein, auf Brusthöhe. Dahinter ist eine Mulde. Dein Splitter passt hinein. In jede.'],
    ['Das Maß', 'Wer die Mauern auf einer Karte verbindet, erhält keinen Kreis und keine Straße. Er erhält den Umriss einer Hand, die sich von unten gegen Ardun stemmt.'],
    ['Frischer Mörtel', 'Der letzte Stein ist aus diesem Jahr. Im Mörtel steckt der Abdruck eines Daumens. Du legst deinen daneben. Seiner ist größer. Die Linien laufen gleich.'],
  ] },
  orden: { title: 'Das Register', slot: 'ring', fragments: [
    ['Die erste Seite', 'Das Register beginnt nicht mit einem Kind. Es beginnt mit sieben Frauen und einem Satz: „Wir schreiben auf, was wir getan haben, damit es jemand rückgängig machen kann.“'],
    ['Verwahrt', '„Verwahren“ hieß am Anfang: beschützen. Vor den Leuten, die nach dem Bruch jeden erschlugen, dem Licht unter den Nägeln stand. Das Wort blieb. Die Leute vergaßen, vor wem.'],
    ['Die achte Frau', 'Auf den späteren Abschriften stehen sieben Namen. Auf der ältesten sind es acht. Der achte ist nicht gestrichen, sondern herausgeschnitten, so sorgfältig, wie man nur etwas entfernt, das man geliebt hat.'],
    ['Entkommen', 'Es gibt eine Spalte für die Entkommenen. Neben den meisten steht ein Ort. Neben einem steht nur: „Wendelhain. Nicht suchen. Auf meine Verantwortung.“ Jemand im Orden wusste es.'],
    ['Die letzte Seite', 'Sie ist leer bis auf eine Überschrift in alter Tinte: „Die, die es rückgängig machen.“ Darunter ist Platz für viele Namen. Der Stift liegt schwer in der Hand.'],
  ] },
  krone: { title: 'Die Krone hört zu', slot: 'belt', fragments: [
    ['Neue Münzen', 'Überall, wo ein Knoten klingt, tauchen eine Woche später neue Münzen auf. Kalt, sauber, aus Malsken. Jemand bezahlt fürs Zuhören.'],
    ['Die Karte', 'Es gibt in Malsken eine Karte, auf der keine Straßen sind. Nur Knoten. Die klingenden sind mit Nadeln markiert. Deine Nadeln sind rot.'],
    ['Der Taktmeister', 'Ein Mann am Hof behauptet, man könne alle Knoten zugleich anschlagen, wenn man nur genug davon besitze. Er hat es einmal mit dreien versucht. Das Dorf steht auf keiner Karte mehr.'],
    ['Für den Chor', '„Glut, lebend, doppelt.“ Auf den Rechnungen steht nicht, wofür. Aber jede trägt denselben Vermerk: „Für den Chor.“'],
    ['Der leere Stuhl', 'Neben dem Thron von Malsken steht ein zweiter, aus Kristall. Er ist nicht für den König. Man hält ihn warm und wartet, dass sich jemand setzt, der zugestimmt hat. In die Lehne ist schon ein Name geritzt. Deiner.'],
  ] },
  schleier: { title: 'Hinter dem Schleier', slot: 'shoulders', fragments: [
    ['Der Rand', 'Der Schleier ist kein Nebel. Nebel ist nass. Der Schleier ist trocken und warm und riecht, wie ein Zimmer riecht, in dem gerade noch jemand war.'],
    ['Die Uhren', 'Uhren gehen am Schleier nicht nach und nicht vor. Sie ticken lauter. Als wollte die Zeit sichergehen, dass man sie noch hört.'],
    ['Wer ihn zog', 'Niemand in Ardun hat den Schleier gezogen. Alle Aufzeichnungen fragen: Wer hat uns das angetan? Auf der Innenseite eines Sattels aus Yeonewenia steht dieselbe Frage.'],
    ['Nähte', 'Wo drei klingende Knoten nahe genug beieinanderliegen, wird der Schleier dünn, und man sieht auf der anderen Seite Lichter. Sie bewegen sich. Sie winken nicht. Sie suchen.'],
    ['Der Atem', 'Er atmet. Ein, wenn ein Knoten verstummt, aus, wenn einer klingt. Der Schleier ist keine Mauer. Er ist ein angehaltener Atem, seit vierhundert Jahren, und irgendwer wartet darauf, loslassen zu dürfen.'],
  ] },
  tiefe: { title: 'Das Lied aus der Tiefe', slot: 'helm', fragments: [
    ['Der Grundton', 'Unter jedem Dorf liegt derselbe Ton. Die Brunnenbauer kennen ihn und reden nicht darüber. Wenn er aufhört, ziehen sie um.'],
    ['Zwei Hände', 'Das Siegel von Uldrun zeigt zwei Hände, eine von oben, eine von unten. Auf alten Stücken berühren sie einander. Auf neuen ist ein Spalt dazwischen. Er wird breiter.'],
    ['Die Lampen', 'In Uldrun ist es hell, weil jemand singt. Reihum, Tag und Nacht, seit dem Bruch. Wer an der Reihe ist und nicht kann, für den singt der Nachbar. Es hat noch nie jemand gefehlt.'],
    ['Der freie Platz', 'Seit zwanzig Jahren hat der Gesang eine Lücke: einen Takt lang, immer an derselben Stelle. Sie füllen sie nicht. Sie sagen, dort singe jemand, der gerade oben sei.'],
    ['Deine Stimme', 'Du summst, ohne es zu merken, beim Gehen, beim Schärfen der Klinge. Immer denselben Takt. Er passt genau in die Lücke.'],
  ] },
};

/** Nächstes Bruchstück eines Fadens, oder eines anderen offenen, wenn dieser vollendet ist. */
export function nextFragment(progress, id) {
  const ids = [id, ...Object.keys(THREADS).filter((k) => k !== id)];
  for (const k of ids) {
    const n = progress?.[k] || 0;
    if (THREADS[k] && n < THREADS[k].fragments.length) {
      const [title, text] = THREADS[k].fragments[n];
      return { thread: k, n: n + 1, of: THREADS[k].fragments.length, title, text };
    }
  }
  return null;
}
