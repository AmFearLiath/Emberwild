// Player-facing skill descriptions (Resonanz-Pfade, Story-Bibel §6) for HUD tooltips (DESIGN §4). Used when the skill system does not provide its
// own text (G.skills.describe(id) / barInfo entry `desc` win when present).
import { G } from '../../core/G.js';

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
  iceSpear: 'Schleudere einen schweren Speer aus Eis auf ein einzelnes Ziel. Gegen unterkühlte oder erstarrte Gegner trifft er um die Hälfte härter.',
  threadWard: 'Webe einen Schild aus Fäden um dich, der Schaden schluckt. Reißt er, stößt er die Angreifer zurück.',
  lightningStitch: 'Ein einziger Blitz fährt in das Ziel am Mauszeiger. Geschockte Gegner trifft er um die Hälfte härter.',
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

const SKILL_TEXT_EN = {
  sunder: 'A heavy blow with a crystal-shod weapon that strikes everything in a wide arc before you. Builds Ember; critical hits hurl enemies back.',
  bulwarkRush: 'Charge behind your shield to the target point, knocking enemies aside and stunning them.',
  ironCyclone: 'Whirl with your weapon outstretched and tear apart everything around you. Drains Ember while held; you can move while whirling.',
  skyfall: 'Leap to the target and slam into the ground. Enemies at the landing point take damage and are stunned.',
  warCry: 'A roar that echoes through the Weave: hardens your armor, sharpens your blows, builds Ember and routs weak enemies.',
  earthsplitter: 'Tear a faultline open before you. A heartbeat later it breaks beneath your enemies.',
  chainHook: 'Hurl a glowing chain that drags the first enemy it hits to you.',
  anvilDrop: 'Bring a seal of pure ember down on the target area. After a short delay it crushes everything below.',
  wrathOfIron: 'For 10 seconds the legacy of Uldrun wakes in you: larger, faster, and every blow sends out a shockwave.',
  cinderBolt: 'Throw a thread of ember that sets its target alight. Cheap to cast.',
  rimeBurst: 'Release a weave of frost around you that chills enemies; enough cold freezes them solid.',
  arcLash: 'Sparks leap from enemy to enemy, striking up to five targets and shocking them.',
  veilStep: 'Step through a thread of the Weave and reappear at the cursor.',
  pyreLine: 'Sew a wall of fire across your aim that burns everything standing in it.',
  emberComet: 'Call down a burning comet. It lands after a moment, devastates a large area and leaves the ground burning.',
  shardstorm: 'Unleash a cone of piercing ice shards.',
  stormcall: 'Tie a storm node: for 6 seconds lightning strikes enemies around you at random.',
  heavensBreak: 'Tear the sky open: twelve comets rain down on the target area.',
  iceSpear: 'Hurl a heavy spear of ice at a single target. It hits chilled or frozen enemies half again as hard.',
  threadWard: 'Weave a ward of threads around you that swallows damage. When it tears, it throws your attackers back.',
  lightningStitch: 'A single bolt drives into the target at the cursor. It hits shocked enemies half again as hard.',
  boneShards: 'Fire a fan of three echo shards. Every hit yields a little Essence.',
  bonewake: 'Call the echo of a nearby fallen creature to fight at your side (up to 8).',
  carrionBlast: 'The signatures of the fallen near the cursor break open and deal damage based on the life of the creature.',
  marrowLance: 'Hurl a lance of condensed echo that pierces every enemy in its path.',
  wiltingCurse: 'Disrupt the Weave in an area: enemies inside deal 30% less damage and take 15% more.',
  ossuaryShell: 'Wrap yourself in a resonance shell that absorbs damage while circling shards strike nearby enemies.',
  barrowGolem: 'Condense many echoes into a colossus that taunts and batters enemies.',
  dreadWail: 'Let out a discordant wail that sends the enemies around you fleeing in panic.',
  paleLegion: 'Every fallen creature in a wide radius returns as an echo for 15 seconds.',
};

/** Beschreibung einer Fähigkeit in der Sprache des Spielers. */
export const skillText = (id) => (G.i18n?.getLocale?.() === 'en' ? SKILL_TEXT_EN : SKILL_TEXT)[id] || '';

export const RESOURCE_NAMES = { rage: 'Glut', mana: 'Resonanz', essence: 'Essenz' };
