// Player-facing skill descriptions (Resonanz-Pfade, Story-Bibel §6) for HUD tooltips (DESIGN §4). Used when the skill system does not provide its
// own text (G.skills.describe(id) / barInfo entry `desc` win when present).

export const SKILL_TEXT = {
  // Glutwächter
  sunder: 'Ein wuchtiger Hieb mit kristallbeschlagener Waffe, der alles in einem breiten Bogen vor dir trifft. Baut Glut auf; kritische Treffer schleudern Gegner zurück.',
  bulwarkRush: 'Stürme hinter deinem Schild zum Zielpunkt, stoße Gegner beiseite und betäube sie.',
  ironCyclone: 'Wirble mit ausgestreckter Waffe und zerreiße alles um dich herum. Verbraucht Glut, solange du die Taste hältst; du kannst dich dabei bewegen.',
  skyfall: 'Spring zum Zielort und schlage in den Boden ein. Gegner am Landepunkt nehmen Schaden und werden betäubt.',
  warCry: 'Ein Ruf, der durch das Geflecht hallt: härtet deine Rüstung, schärft deine Schläge, baut Glut auf und schlägt schwache Gegner in die Flucht.',
  earthsplitter: 'Reiß eine Bruchlinie vor dir auf. Einen Herzschlag später bricht sie unter deinen Gegnern auf.',
  chainHook: 'Schleudere eine glühende Kette, die den ersten getroffenen Gegner zu dir zieht.',
  anvilDrop: 'Lass ein Siegel aus reiner Glut auf das Zielgebiet niederfahren, das nach kurzer Verzögerung alles zermalmt.',
  wrathOfIron: 'Für 10 Sekunden erwacht das Erbe Uldruns in dir: größer, schneller, und jeder Schlag sendet eine Druckwelle aus.',
  // Fadenweber
  cinderBolt: 'Wirf einen Faden aus Glut, der sein Ziel in Brand setzt. Günstig zu wirken.',
  rimeBurst: 'Entlasse ein Geflecht aus Frost um dich, das Gegner unterkühlt; genug Kälte lässt sie erstarren.',
  arcLash: 'Funken springen von Gegner zu Gegner, treffen bis zu fünf Ziele und schocken sie.',
  veilStep: 'Tritt durch einen Faden des Geflechts und erscheine am Mauszeiger wieder.',
  pyreLine: 'Nähe eine Wand aus Feuer quer zu deiner Zielrichtung, die alles verbrennt, was darin steht.',
  emberComet: 'Ruf einen brennenden Kometen herab. Er schlägt nach einem Moment ein, verwüstet ein großes Gebiet und lässt den Boden brennen.',
  shardstorm: 'Entfessle einen Kegel aus durchbohrenden Eissplittern.',
  stormcall: 'Knüpfe einen Gewitterknoten: 6 Sekunden lang schlagen Blitze zufällig in Gegner um dich ein.',
  heavensBreak: 'Reiß den Himmel auf: Zwölf Kometen regnen auf das Zielgebiet nieder.',
  // Echorufer
  boneShards: 'Feuere einen Fächer aus drei Echosplittern. Jeder Treffer bringt etwas Essenz.',
  bonewake: 'Ruf das Echo eines nahen Gefallenen als Kämpfer an deine Seite (bis zu 8).',
  carrionBlast: 'Die Signaturen Gefallener nahe dem Mauszeiger brechen auf und verursachen Schaden abhängig vom Leben der Kreatur.',
  marrowLance: 'Schleudere eine Lanze aus verdichtetem Echo, die jeden Gegner auf ihrem Weg durchbohrt.',
  wiltingCurse: 'Störe das Geflecht in einem Gebiet: Betroffene Gegner verursachen 30 % weniger Schaden und erleiden 15 % mehr.',
  ossuaryShell: 'Hülle dich in eine Resonanzhülle, die Schaden absorbiert, während kreisende Splitter nahe Gegner treffen.',
  barrowGolem: 'Verdichte viele Echos zu einem Koloss, der Gegner provoziert und niederschmettert.',
  dreadWail: 'Stoße einen Störschrei aus, der die Gegner um dich herum in Panik fliehen lässt.',
  paleLegion: 'Jeder Gefallene in weitem Umkreis kehrt für 15 Sekunden als Echo zurück.',
};

export const RESOURCE_NAMES = { rage: 'Glut', mana: 'Resonanz', essence: 'Essenz' };
