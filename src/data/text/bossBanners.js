// Boss / mini-boss / rift guardian banners (Brief #63–#67, #91, DESIGN §6–§7).
// {id, name, title, kind, area, intro, phases: {2, 3}, death, color}
//   intro:  one line shown under the name banner during the camera swoop
//   phases: banner text at phase transitions (bosses with phases)
//   death:  line shown with the slow-motion death

export const BOSS_BANNERS = {
  // ── Knotenwächter (Story-Bosse, siehe documents/STORY_BIBEL_EMBERWILD.md §5.2) ──
  bellWarden: {
    id: 'bellWarden', name: 'Corvin Thale', title: 'der Fadenzieher', kind: 'boss', area: 'belltower',
    intro: 'Seit vierhundert Jahren läutet er dieselbe Frage. Niemand hat ihm je geantwortet.',
    phases: { 2: 'Zwei weitere Hände greifen in die Fäden.', 3: 'Die Maske bricht. Darunter ist niemand.' },
    death: 'Die Fäden reißen. Zum ersten Mal hört er, dass es still ist.',
    color: '#c9a46a',
  },
  motherDrowned: {
    id: 'motherDrowned', name: 'Nereth', title: 'die Flutwächterin', kind: 'boss', area: 'catacombs',
    intro: 'Sie brachte ihm jeden Abend eine Kerze. Dann bat er sie, das Wasser zu rufen.',
    phases: { 2: 'Die Flutkammer läuft voll.', 3: 'Alle Lichter gehen aus. Nur ihre Kerze brennt noch.' },
    death: 'Das Wasser kommt zur Ruhe. Zum ersten Mal seit dem Bruch sinkt der Pegel.',
    color: '#7fd0c0',
  },
  varkhul: {
    id: 'varkhul', name: 'Solvar', title: 'der Schwellenrichter', kind: 'boss', area: 'ashthrone',
    intro: 'Vor vierhundert Jahren schmiedete ich dieses Siegel mit eigener Hand. Niemand tritt hinab, dessen Signatur den Richtspruch nicht trägt.',
    phases: { 2: 'Die Siegelringe glühen auf – der Boden der Station bricht ein.', 3: 'Das Kristallherz bricht auf. Die Leitungen von Uldrun erwachen.' },
    death: 'Solvar kniet nieder und senkt die Siegelklinge. Die Station spricht einen Namen aus: deinen.',
    color: '#ffc458',
  },
  varkhulLegacy: {
    id: 'varkhulLegacy', name: 'Varkhul (Archiv)', title: 'der alte Aschenkönig', kind: 'boss', area: 'ashthrone',
    intro: 'Ein verbranntes Echo aus einer längst untergegangenen Chronik.',
    phases: { 2: 'Der Boden bricht auf.', 3: 'Die Glut steigt.' },
    death: 'Das Echo zerfällt zu kalter Asche.',
    color: '#ff5a2a',
  },
  // ── Weltbosse (kein Teil der Hauptquest) ──
  ormrath: {
    id: 'ormrath', name: 'Ormrath', title: 'der Stromfresser', kind: 'boss', area: 'stromschlund',
    intro: 'Vierhundert Jahre hat er am Strom getrunken. Was einst ein Grabtier war, trägt jetzt Kristall statt Haut.',
    phases: { 2: 'Der Strom bricht durch seinen Panzer.', 3: 'Ormrath brennt von innen.' },
    death: 'Der Wurm wird zu Stein. Unter dem Krater fließt der Strom wieder frei.',
    color: '#4fe6e0',
  },
  // ── Nebenbosse ──
  harrowgast: {
    id: 'harrowgast', name: 'Dornmahd', title: 'der wandernde Weidenbaum', kind: 'miniboss', area: 'greyfields',
    intro: 'Eine Weide, die die Glut zu laufen gelehrt hat. Sie sucht die Felder ab.',
    phases: { 2: 'Seine Wurzeln reißen den Boden auf.' },
    death: 'Die Weide sinkt in sich zusammen. Aus dem Stumpf treibt ein grüner Schössling.',
    color: '#b8a070',
  },
  siltAbbot: {
    id: 'siltAbbot', name: 'Archivar Morvel', title: 'Echo des alten Archivs', kind: 'miniboss', area: 'catacombs',
    intro: 'Er katalogisiert noch immer. Was nicht ins Verzeichnis passt, wird entfernt.',
    phases: { 2: 'Die Archivmaschine glüht grün auf.' },
    death: 'Das Echo verstummt mitten im Satz. Ein Schlüssel fällt in den Schlick.',
    color: '#8fd0a0',
  },
  slagjaw: {
    id: 'slagjaw', name: 'Der Schachtbrecher', title: 'Grabmaschine von Uldrun', kind: 'miniboss', area: 'hollow',
    intro: 'Seit dem Bruch gräbt sie blind weiter. Niemand hat ihr gesagt, dass sie aufhören darf.',
    phases: { 2: 'Die Panzerung platzt auf, darunter glüht der Kern.' },
    death: 'Der Kern erlischt mit einem Laut wie ein Seufzer.',
    color: '#ff8a3a',
  },
  // ── Wächter der Geflechtrisse ──
  ninefoldMaw: {
    id: 'ninefoldMaw', name: 'Der Neunfache Schlund', title: 'Risswächter', kind: 'guardian', area: 'rift',
    intro: 'Neun Mäuler. Ein Hunger nach Glut.',
    phases: { 2: 'Alle Mäuler öffnen sich zugleich.' },
    death: 'Die Mäuler schließen sich eins nach dem anderen, und der Riss beginnt zu heilen.',
    color: '#b07aff',
  },
  grievingColossus: {
    id: 'grievingColossus', name: 'Der Trauernde Koloss', title: 'Risswächter', kind: 'guardian', area: 'rift',
    intro: 'Er weint Stein um eine Welt, die vor dem Bruch unterging.',
    phases: { 2: 'Seine Trauer schlägt in Zorn um.' },
    death: 'Der Koloss kniet nieder, wird still und ist nur noch Fels.',
    color: '#9a8aff',
  },
  ashenHierophant: {
    id: 'ashenHierophant', name: 'Der Glutprediger', title: 'Risswächter', kind: 'guardian', area: 'rift',
    intro: 'Er predigt die Rückkehr des Bruchs. Seine Gemeinde ist aus Funken.',
    phases: { 2: 'Die Predigt wird zum Schrei.' },
    death: 'Die Predigt endet mitten im Wort.',
    color: '#c08aff',
  },
  // ── Benannter Elite-Gegner (Nebenquest) ──
  morrowGrimtallow: {
    id: 'morrowGrimtallow', name: 'Brakk Erdfresser', title: 'der Gierige', kind: 'elite', area: 'catacombs',
    intro: 'Ein Welkling, der nie satt wird. Er frisst Erde, Stein und alles dazwischen.',
    phases: {},
    death: 'Brakk bricht zusammen. Der Boden um ihn wird wieder fest.',
    color: '#ffd54a',
  },
};

const ALIASES = {
  bellwarden: 'bellWarden', warden: 'bellWarden', bell_warden: 'bellWarden',
  mother: 'motherDrowned', motherofthedrowned: 'motherDrowned', mother_drowned: 'motherDrowned', motherdrowned: 'motherDrowned',
  ashking: 'varkhul', varkhul: 'varkhul', solvar: 'varkhul', schwellenrichter: 'varkhul', siegelschmied: 'varkhul', ystra: 'varkhul', varkhullegacy: 'varkhulLegacy', nereth: 'motherDrowned', morvel: 'siltAbbot', schachtbrecher: 'slagjaw', dornmahd: 'harrowgast', taktgeber: 'bellWarden', thale: 'bellWarden', fadenzieher: 'bellWarden', brakk: 'morrowGrimtallow', stromfresser: 'ormrath', lindwurm: 'ormrath',
  harrowgast: 'harrowgast', siltabbot: 'siltAbbot', abbot: 'siltAbbot', slagjaw: 'slagjaw',
  ninefoldmaw: 'ninefoldMaw', grievingcolossus: 'grievingColossus', ashenhierophant: 'ashenHierophant',
  morrowgrimtallow: 'morrowGrimtallow', morrow: 'morrowGrimtallow',
};

/** English translations for boss / mini-boss / rift guardian banners. */
export const BOSS_BANNERS_EN = {
  bellWarden: {
    name: 'Corvin Thale', title: 'the Threadpuller',
    intro: 'For four hundred years he has tolled the same question. No one has ever answered.',
    phases: { 2: 'Two more hands reach into the threads.', 3: 'The mask shatters. Beneath it is no one.' },
    death: 'The threads snap. For the first time, he hears that it is quiet.',
  },
  motherDrowned: {
    name: 'Nereth', title: 'the Flood Warden',
    intro: 'She brought him a candle every evening. Then he asked her to summon the water.',
    phases: { 2: 'The flood chamber fills.', 3: 'Every light goes out. Only her candle still burns.' },
    death: 'The water settles. For the first time since the Breaking, the tide recedes.',
  },
  varkhul: {
    name: 'Solvar', title: 'Judge of the Threshold',
    intro: 'Four hundred years ago I forged this seal with my own hand. None descend whose signature cannot bear the verdict.',
    phases: { 2: 'The seal rings blaze — the station floor gives way.', 3: 'The crystal heart splits open. The conduits of Uldrun awaken.' },
    death: 'Solvar kneels and lowers his seal blade. The station speaks one name: yours.',
  },
  varkhulLegacy: {
    name: 'Varkhul (Archive)', title: 'the Old Ash King',
    intro: 'A scorched echo from a long-vanished chronicle.',
    phases: { 2: 'The floor cracks open.', 3: 'The embers rise.' },
    death: 'The echo crumbles into cold ash.',
  },
  ormrath: {
    name: 'Ormrath', title: 'the Stream Devourer',
    intro: 'For four hundred years it drank from the stream. What was once a burrower now wears crystal for hide.',
    phases: { 2: 'The current erupts through its carapace.', 3: 'Ormrath burns from within.' },
    death: 'The wyrm turns to stone. Beneath the crater, the stream flows free once more.',
  },
  harrowgast: {
    name: 'Thornreap', title: 'the Wandering Willow',
    intro: 'A willow that the ember taught to walk. It combs the fields.',
    phases: { 2: 'Its roots tear open the earth.' },
    death: 'The willow collapses inward. From the stump springs a green shoot.',
  },
  siltAbbot: {
    name: 'Archivist Morvel', title: 'Echo of the Old Archive',
    intro: 'He still catalogues. Whatever does not fit the ledger is removed.',
    phases: { 2: 'The archive engine glows green.' },
    death: 'The echo falls silent mid-sentence. A key drops into the silt.',
  },
  slagjaw: {
    name: 'The Shaftbreaker', title: 'Boring Engine of Uldrun',
    intro: 'Since the Breaking it has dug on blindly. Nobody ever told it to stop.',
    phases: { 2: 'Its plating splits apart; beneath it burns the core.' },
    death: 'The core goes dark with a sound like a sigh.',
  },
  ninefoldMaw: {
    name: 'The Ninefold Maw', title: 'Rift Guardian',
    intro: 'Nine mouths. One hunger for ember.',
    phases: { 2: 'All nine jaws open at once.' },
    death: 'The jaws close one by one, and the rift begins to mend.',
  },
  grievingColossus: {
    name: 'The Grieving Colossus', title: 'Rift Guardian',
    intro: 'It weeps stone for a world lost before the Breaking.',
    phases: { 2: 'Its grief turns to wrath.' },
    death: 'The colossus kneels, grows still, and becomes plain rock.',
  },
  ashenHierophant: {
    name: 'The Ember Preacher', title: 'Rift Guardian',
    intro: 'He preaches the return of the Breaking. His congregation is made of sparks.',
    phases: { 2: 'The sermon rises into a scream.' },
    death: 'The sermon stops mid-word.',
  },
  morrowGrimtallow: {
    name: 'Brakk Earthgnawer', title: 'the Ravenous',
    intro: 'A witherling that is never full. It devours soil, stone, and everything between.',
    phases: {},
    death: 'Brakk collapses. The ground around him grows firm again.',
  },
};

/** Returns a localized copy of a boss banner ('de' | 'en'). */
export function localizeBanner(banner, lang = 'de') {
  if (!banner) return null;
  if (lang !== 'en') return banner;
  const en = BOSS_BANNERS_EN[banner.id];
  return en ? { ...banner, ...en, phases: en.phases || banner.phases } : banner;
}

/** Banner for a boss id (tolerant: 'mother', 'bell_warden', 'Varkhul' …). */
export function getBanner(id, lang = 'de') {
  if (!id) return null;
  const raw = BOSS_BANNERS[id]
    || BOSS_BANNERS[ALIASES[String(id).toLowerCase().replace(/[^a-z_]/g, '')] || ALIASES[String(id).toLowerCase().replace(/[^a-z_]/g, '').replace(/_/g, '')]]
    || null;
  return localizeBanner(raw, lang);
}

/** Rift guardian ids (random pick per rift). */
export const RIFT_GUARDIANS = ['ninefoldMaw', 'grievingColossus', 'ashenHierophant'];
