// Wer in welchem Dorf lebt (Weltkonzept Ardun §5): Namen und Rollen der Dorfbewohner, allein aus der Provinz-Id.
// Bewusst ohne Welt, ohne G und ohne three.js: Der Questgenerator (quests/sagas) muss „Mechthild Rabenau, Älteste von
// Lindenhain“ nennen können, bevor der Held je dort war, und beim Bau des Dorfes (world/villageFolk.js) muss genau
// diese Person auf dem Platz stehen.

export const MEN = ['Ansgar', 'Bertolt', 'Konrad', 'Dietmar', 'Eckhard', 'Falko', 'Gernot', 'Hartwig', 'Ivo', 'Jost', 'Lambert',
  'Merten', 'Notker', 'Ortwin', 'Rutger', 'Sieghart', 'Thiemo', 'Ulfried', 'Volker', 'Wigand'];
export const WOMEN = ['Adelheid', 'Berthe', 'Clara', 'Dorothea', 'Edda', 'Frauke', 'Gisela', 'Hilde', 'Irmel', 'Jutta', 'Kunigund',
  'Liesel', 'Mechthild', 'Notburga', 'Oda', 'Richenza', 'Swanhild', 'Trude', 'Walburga', 'Ysolde'];
export const SURNAMES = ['Ackermann', 'Brunnhof', 'Dornbach', 'Erlenkamp', 'Feldmark', 'Grauweid', 'Hagedorn', 'Kesselring',
  'Lindmoor', 'Mühlstein', 'Nesselgrund', 'Ottersbach', 'Rabenau', 'Steinkamp', 'Tannhof', 'Weidenbach', 'Wolfsgrub'];
export const INNS = ['Zum Grauen Kessel', 'Zur Stillen Glut', 'Zum Lahmen Raben', 'Zur Alten Furt', 'Zum Krummen Pflug',
  'Zur Letzten Laterne', 'Zum Schwarzen Hammel', 'Zur Wendeltreppe'];
export const INNS_EN = ['The Grey Kettle', 'The Quiet Ember', 'The Lame Raven', 'The Old Ford', 'The Crooked Plough',
  'The Last Lantern', 'The Black Wether', 'The Winding Stair'];

/** FNV-1a über Text, für Samen aus mehreren Teilen. */
export function hashText(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Kleiner Zufallsgenerator (mulberry32): gleicher Samen, gleiche Folge. */
export function seeded(seed) {
  let a = (typeof seed === 'number' ? seed : hashText(seed)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FEMALE = { innkeeper: false, elder: false, elderF: true, merchant: true, smith: false, farmer: false, maid: true };

/** Rolle der Ältesten eines Dorfes: 'elder' (Mann) oder 'elderF' (Frau). */
export const elderRole = (pid) => (seeded(`elder:${pid}`)() < 0.5 ? 'elder' : 'elderF');

/** Anzahl der Häuser eines Dorfes aus der Einwohnerzahl seiner Burg (6–12); ab neun gibt es eine Schmiede. */
export function houseCount(province) {
  const pop = province?.burg?.population || 8000;
  return 6 + Math.round(Math.max(0, Math.min(1, (Math.log10(pop) - 3.6) / 1.0)) * 6);
}

/** Ein Bewohner: { id, role, first, last, name, female }. Im selben Dorf trägt niemand denselben Vornamen. */
export function villager(pid, role) {
  const used = new Set();
  let out = null;
  for (const R of ['innkeeper', elderRole(pid), 'merchant', 'smith', 'farmer', 'maid']) {
    const r = seeded(`villager:${pid}:${R}`);
    const pool = FEMALE[R] ? WOMEN : MEN;
    let first = pool[Math.floor(r() * pool.length)];
    while (used.has(first)) first = pool[(pool.indexOf(first) + 1) % pool.length];
    used.add(first);
    const last = SURNAMES[Math.floor(r() * SURNAMES.length)];
    if (R === role) out = { id: `vil${pid}_${R}`, role: R, first, last, name: `${first} ${last}`, female: FEMALE[R] };
  }
  return out;
}

/** Name des Dorfes (Hauptort der Provinz) und seines Gasthauses. */
export const villageName = (p) => p?.burg?.name || (p?.hub && !/-Zuflucht$/.test(p.hub) ? p.hub : null) || p?.name;
export const innName = (pid, en = false) => (en ? INNS_EN : INNS)[pid % INNS.length];
