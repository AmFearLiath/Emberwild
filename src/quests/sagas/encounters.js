// Begegnungen am Weg: Der Planer schiebt sie beim Reisen (S.leg) zwischen zwei Abschnitte. Jede ist eine kleine Szene
// am Ankunftsort, hängt sich vor den nächsten Abschnitt und darf den weiteren Verlauf nicht voraussetzen.
// build(S, P, id): legt einen oder mehrere Abschnitte an. when: Bedingung; weight: Gewicht.

const WEG = { id: 'waystone' };

export const ENCOUNTERS = [
  {
    id: 'hinterhalt', weight: () => 1.1,
    build(S, P, id) {
      const site = S.site(P, 'champ', 'farm');
      const t = S.v(['welk', 'Das Gras vor dir ist grau, und es war es gestern noch nicht. Etwas ist dir vorausgegangen.'], ['erde', 'Der Boden atmet. Du merkst es an den Steinen, die rollen, ohne dass du sie berührst.'], ['glut', 'Es riecht nach einem Feuer, das niemand angezündet hat. Dann siehst du die Augen.']);
      S.fight(id, { at: P, site, obj: `Etwas lauert ${site.am} vor ${P.name}. Räum den Weg frei`, foes: { theme: t[0], n: 2 }, intro: t[1],
        done: [S.v('Stille. Der Weg gehört wieder denen, die ihn gehen.', 'Als es vorbei ist, traut sich irgendwo ein Vogel.', 'Du wischst dir das Grau von den Händen und gehst weiter.')] });
    },
  },
  {
    id: 'wanderer', weight: () => 1,
    build(S, P, id) {
      const glut = S.story.glut;
      const v = S.figure('weg', { like: { first: glut ? 'Vaelith' : 'Der Wanderer', last: '', female: false, look: glut ? 'vaelith' : 'wanderer' }, name: glut ? 'Vaelith' : 'Der Wanderer', title: glut ? 'geht ein Stück mit' : 'immer schon da' });
      S.talk(id, { at: P, who: v, site: WEG, obj: `${v.name} wartet an der Grenz-Station bei ${P.name}`,
        say: glut ? [
          S.v('Vaelith steht am Stein und hört ihm zu. „Du hilfst wieder Leuten, die du nicht kennst“, sagt er. „Ich habe vierhundert Jahre überlegt, warum ihr das tut. Ich glaube, ihr wisst es auch nicht.“', `„Ich habe ${P.name} gekannt, als es drei Häuser waren“, sagt Vaelith. „Sie haben sich damals schon gestritten. Das beruhigt mich.“`),
          S.v(S.story.schwur ? '„Ich sage dir nicht, was du tun sollst. Ich habe es geschworen. Aber ich darf sagen, dass ich neugierig bin.“' : '„Ich sage dir nicht, was du tun sollst. Aber ich darf sagen, dass ich neugierig bin.“', '„Wenn zwei dir dasselbe erzählen und es klingt verschieden, hör auf das, was beide weglassen.“'),
        ] : [
          S.v('„Du gehst schnell“, sagt der Wanderer. „Die Leute, die schnell gehen, übersehen das, was sich nicht bewegt.“', `Der Wanderer wärmt die Hände an einem Stein, der nicht warm sein dürfte. „${P.name}“, sagt er. „Dort hat man ein gutes Gedächtnis und eine schlechte Zunge.“`),
          S.v('„Frag nicht, wer lügt. Frag, wem es wehtut, die Wahrheit zu sagen.“', '„Eine Spur, die niemand verwischt hat, wollte gefunden werden. Merk dir das für später.“'),
        ],
        choices: [
          { id: 'frag', label: 'Warum hilfst du mir?', bond: { tiefe: 1 }, say: [glut ? '„Weil du gefragt hast und nicht befohlen“, sagt Vaelith. „Das ist seltener, als du denkst.“' : '„Helfe ich?“ Er scheint ehrlich überrascht. „Ich dachte, wir gehen nur zufällig in dieselbe Richtung.“'] },
          { id: 'weiter', label: 'Ich muss weiter.', say: ['„Natürlich musst du.“ Als du dich umdrehst, steht am Stein niemand mehr.'] },
        ] });
    },
  },
  {
    id: 'verwundet', weight: () => 1,
    build(S, P, id) {
      const w = S.figure('weg', { age: 'wache', title: `von der ${P.wache}, verletzt` });
      S.talk(id, { at: P, who: w, site: WEG, obj: `An der Grenz-Station von ${P.name} lehnt jemand am Stein. Sieh nach`,
        say: [`${w.n} hält die Hand auf der Seite. „Geh weiter. Ich warte nur, bis es aufhört wehzutun. So oder so.“`, `„Da kommt gleich etwas hinter mir her“, sagt ${w.er}. „Ich sage es nur, damit du nicht sagst, ich hätte es nicht gesagt.“`],
        choices: [
          { id: 'bleib', label: 'Dann wartet es auf uns beide.', flag: 'half', bond: { krone: 1, volk: 1 }, next: `${id}b`, say: [`„Dumm“, sagt ${w.n}, und es klingt wie ein Dank.`] },
          { id: 'trank', label: 'Hier, Gold für einen Heiler. Ich habe es eilig.', gold: -10, bond: { krone: 1 }, say: [`${w.n} schließt die Finger um die Münzen. „Das reicht für einen schlechten Heiler“, sagt ${w.er}. „Besser als keiner. Geh schon.“`] },
        ] });
      S.guard(`${id}b`, { at: P, site: WEG, obj: `Halte die Grenz-Station von ${P.name} für ${w.n}`, label: `${w.n} beschützen`, prop: 'brazier', waves: 2, foes: { theme: 'welk', n: 1 }, intro: `„Links“, sagt ${w.n}. „Von links kommen sie immer zuerst.“`, done: [`${w.n} steht, mehr schlecht als recht. „Ich schreibe deinen Namen in den Bericht. Den liest keiner. Aber er steht dann da.“`] });
    },
  },
  {
    id: 'agent', weight: (S) => (S.story.knoten ? 1 : 0.5), when: (S, P) => P.realmId !== 4,
    build(S, P, id) {
      const a = S.figure('weg', { age: 'reisend', title: 'kennt deinen Namen' });
      S.talk(id, { at: P, who: a, site: WEG, obj: `Jemand erwartet dich an der Grenz-Station von ${P.name}`,
        say: [`„Du bist pünktlich“, sagt ${a.n}. Du warst mit niemandem verabredet.`, '„Wir bezahlen Leute, die viel sehen und wenig sagen. Du müsstest nur wenig sagen. Wohin du gehst. Wer dich schickt. Dreißig Goldstücke, und du gehst weiter wie vorher.“'],
        choices: [
          { id: 'nein', label: 'Schreib auf: kein Wort.', bond: { krone: -1, volk: 1 }, say: [`${a.n} schreibt tatsächlich etwas auf. „Das ist auch eine Auskunft“, sagt ${a.er}.`] },
          { id: 'luege', label: 'Ich suche Pilze.', gold: 5, say: [`Ein langer Blick. „Pilze“, wiederholt ${a.n}, schreibt es auf und gibt dir fünf Goldstücke. „Für die Fantasie.“`] },
          { id: 'ja', label: `Nach ${P.name}. Mehr weiß ich selbst nicht.`, bond: { krone: 1, volk: -1 }, gold: 30, say: [`Die Münzen sind neu geprägt und ganz kalt. „Siehst du“, sagt ${a.n}. „Es tut gar nicht weh.“`] },
        ] });
    },
  },
  {
    id: 'grau', weight: () => 0.9,
    build(S, P, id) {
      const o = S.figure('weg', { age: 'orden', title: 'vom Orden der Stille' });
      S.talk(id, { at: P, who: o, site: WEG, obj: `Eine graue Gestalt wartet an der Grenz-Station von ${P.name}`,
        say: [`${o.n} hat die Kapuze abgenommen, bevor du da warst. Das ist bei den Grauen eine Höflichkeit.`, S.story.schwur ? '„Wir haben gehört, was am Siegel geschworen wurde. Einige von uns schlafen seither besser. Einige gar nicht.“' : `„Du läutest Knoten“, sagt ${o.er}. „Wir haben sie zum Schweigen gebracht. Einer von uns hat unrecht, und ich wüsste gern beizeiten, wer.“`],
        choices: [
          { id: 'beide', label: 'Vielleicht haben beide recht. Und beide unrecht.', bond: { orden: 1 }, say: [`${o.n} lächelt beinahe. „Das sage ich auch immer. Man lädt mich nicht mehr oft ein.“`] },
          { id: 'kinder', label: 'Frag die Kinder in eurem Buch.', bond: { orden: -1, volk: 1 }, say: [`Das Lächeln geht aus. „Ja“, sagt ${o.n} nach einer Weile. „Die hätte man fragen sollen.“`] },
        ] });
    },
  },
  {
    id: 'kind', weight: () => 0.8,
    build(S, P, id) {
      const k = S.figure('weg', { age: 'jung', title: 'verlangt Wegzoll' });
      const r = S.v(['Was wird größer, je mehr man davon wegnimmt?', 'Ein Loch.', 'Ein Geheimnis.'], ['Was gehört dir, und die anderen benutzen es öfter?', 'Mein Name.', 'Mein Geld.'], ['Was schläft nie und liegt doch immer im Bett?', 'Der Bach.', 'Der Nachtwächter.']);
      S.talk(id, { at: P, who: k, site: WEG, obj: `Jemand versperrt die Grenz-Station von ${P.name}`,
        say: [`${k.n} hat einen Stock quer über den Weg gelegt. „Zoll“, sagt ${k.er}. „Ein Rätsel oder ein Goldstück.“`, `„${r[0]}“`],
        choices: S.shuffle([
          { id: 'richtig', label: r[1], gold: 8, bond: { volk: 1 }, say: [`${k.n} stöhnt. „Das kannte schon der davor.“ Du bekommst den ganzen Zoll des Tages. Es sind acht Goldstücke.`] },
          { id: 'falsch', label: r[2], gold: -1, say: [`„Ha!“ ${k.n} hält die Hand auf. „Aber schön gesagt. Das nehme ich für den Nächsten.“`] },
          { id: 'gold', label: 'Hier, dein Goldstück.', gold: -1, bond: { volk: 1 }, say: [`${k.n} sieht enttäuscht auf die Münze. „Keiner will mehr raten“, sagt ${k.er}. „Alle haben es eilig.“`] },
        ]) });
    },
  },
];

/** Für den Planer: höchstens jede Begegnung einmal, Figur 'weg' nur einmal je Erzählung. */
export function encounterPicker() {
  const used = new Set();
  let figure = false, n = 0;
  return (S, place) => {
    if (!S.chance(0.62)) return false;
    const list = ENCOUNTERS.filter((e) => !used.has(e.id) && (!e.when || e.when(S, place)) && (e.id === 'hinterhalt' || !figure));
    if (!list.length) return false;
    let x = S.r() * list.reduce((a, e) => a + e.weight(S), 0);
    const e = list.find((q) => (x -= q.weight(S)) <= 0) || list[0];
    used.add(e.id);
    if (e.id !== 'hinterhalt') figure = true;
    const from = S.beats.length;
    e.build(S, place, `weg${++n}`);
    for (let i = from; i < S.beats.length; i++) S.beats[i].enc = true;
    return true;
  };
}
