// Wirkung der legendären Verhaltensmods als Anzeigetext. Die Parameter selbst stehen in data/items/legendaries.js.
import { G } from '../../core/G.js';

const TEXT = {
  cycloneFireTrail: ['Glutwirbel hinterlässt eine Spur aus brennendem Boden.', 'Ember Whirl leaves a trail of burning ground.'],
  skyfallAftershock: ['Die Landung von Sturzschlag löst drei Nachbeben aus.', 'The landing of Plunging Strike sends out three aftershock rings.'],
  rushDrag: ['Schildsturm reißt jeden getroffenen Gegner mit und entlädt sich am Ende.', 'Shield Surge drags every enemy it strikes along with you and detonates at the end.'],
  hookCone: ['Glutkette zieht alle Gegner in einem Kegel heran.', 'Ember Chain pulls every enemy in a cone.'],
  anvilTriple: ['Siegelschlag fällt dreimal.', 'Seal Slam falls three times.'],
  quakeTrident: ['Bruchlinie teilt sich in drei Risse, aufgefächert vor dir.', 'Faultline splits into three fissures in a fan.'],
  cometTriple: ['Glutkomet fällt dreimal.', 'Ember Comet falls three times.'],
  boltRicochet: ['Glutfaden springt zwischen bis zu 4 Gegnern weiter.', 'Ember Thread ricochets between up to 4 enemies.'],
  novaFrostField: ['Frostgeflecht hinterlässt ein eisiges Feld.', 'Frost Weave leaves a freezing field behind.'],
  arcStorm: ['Die Funken springen 6-mal öfter und gabeln sich.', 'Spark Lash bounces 6 more times and forks.'],
  blinkNova: ['Fadensprung wirkt Frostgeflecht am Aufbruchsort und am Ziel.', 'Thread Step casts Frost Weave where you leave and where you arrive.'],
  pyreRing: ['Flammennaht wird zu einem Feuerring um dich.', 'Flame Seam becomes a ring of fire around you.'],
  skeletonsExplode: ['Deine Echokämpfer zerspringen, wenn sie fallen.', 'Your echo warriors burst when they fall.'],
  lanceFan: ['Echolanze schleudert fünf Lanzen im Fächer.', 'Echo Lance fires five lances in a fan.'],
  blastPull: ['Signaturbruch zieht Gegner heran, bevor die Signatur aufbricht.', 'Signature Burst pulls enemies in before the signature breaks.'],
  golemTrio: ['Echo-Koloss ruft drei kleinere Kolosse.', 'Echo Colossus raises three smaller colossi.'],
  shellBurst: ['Bricht die Resonanzhülle, zerspringt sie in einen Ring aus Splittern.', 'When Resonance Shell breaks, it bursts into a ring of shards.'],
  killExplode: ['Besiegte Gegner gehen mit 20 % Chance in Flammen auf und treffen alle in der Nähe.', 'Slain enemies have a 20% chance to explode in flame.'],
  fifthHitShock: ['Jeder 5. Treffer löst eine betäubende Druckwelle aus.', 'Every 5th hit releases a stunning shockwave.'],
  lightBurn: ['Gegner in deinem Lichtkreis brennen.', 'Enemies inside your light radius burn.'],
  killChainLightning: ['Besiegte Gegner entladen einen Blitz, der auf bis zu 3 weitere überspringt.', 'Slain enemies release lightning that arcs to up to 3 nearby foes.'],
  critFreeze: ['Kritische Treffer frieren Gegner für 1 Sekunde ein. Bosse sind immun.', 'Critical hits freeze non-boss enemies for 1 second.'],
  lowLifeWard: ['Fällst du unter 30 % Leben, umgibt dich eine schützende Hülle. Einmal alle 30 Sekunden.', 'Falling below 30% life wraps you in a ward that absorbs damage. Once every 30 seconds.'],
  dodgeFlameBurst: ['Deine Ausweichrolle endet in einem Flammenstoß.', 'Your dodge roll ends in a burst of flame.'],
  potionNova: ['Ein Heiltrank löst eine rote Druckwelle aus, die Gegner zurückwirft.', 'Drinking a health potion releases a crimson shockwave that hurls enemies back.'],
};

export function legendaryText(mod, fallback = '') {
  const t = TEXT[mod];
  return t ? t[G.i18n?.getLocale?.() === 'en' ? 1 : 0] : fallback;
}
