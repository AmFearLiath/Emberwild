// Bewohner der generierten Dörfer (Weltkonzept Ardun §5): Wirt, Älteste, Händlerin, in größeren Dörfern ein Schmied,
// dazu zwei Leute auf der Straße. Jede Figur bekommt zur Laufzeit eine eigene Id (vil<Provinz>_<Rolle>), ein Aussehen
// nach einem Hallsteiner Vorbild in anderen Farben, Namen aus dem Reich, Dienste und Zeilen, die den Zustand des
// Provinz-Knotens kennen. Registriert in NPC_LOOKS (characterKit), NPCS/DIALOGUE (data/text/dialogue.js) und
// G.npcs.register (Teil-Rig als Rückfall).
import { G } from '../core/G.js';
import { NPC_LOOKS } from '../engine/characters/characterKit.js';
import { NPCS, DIALOGUE } from '../data/text/dialogue.js';
import { nodeState } from '../data/provinceNodes.js';
import { villager, elderRole, innName, villageName } from '../data/villagers.js';

const lang = () => (G.i18n?.locale || G.lang || 'de').startsWith('en') ? 'en' : 'de';

/** Rollen: Vorbild (Aussehen), Geschlecht, Dienste, Teil-Rig. */
const ROLES = {
  innkeeper: { base: 'balin', female: false, rig: 'npcMerchant', services: [['rest', 'Rasten']] },
  elder: { base: 'hesk', female: false, rig: 'npcElder', services: [] },
  elderF: { base: 'martha', female: true, rig: 'npcHealer', services: [] },
  merchant: { base: 'mirela', female: true, rig: 'npcMerchant', services: [['trade', 'Handeln']] },
  smith: { base: 'darin', female: false, rig: 'npcSmith', services: [['blacksmith', 'Schmied']] },
  farmer: { base: 'tobin', female: false, rig: 'npcVillagerMan', services: [] },
  maid: { base: 'elise', female: true, rig: 'npcMerchant', services: [] },
};

function hashRng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/** Farbe leicht verschieben (Kleidung/Haar unterscheiden sich von Dorf zu Dorf). */
function shift(hex, r, amt = 0.28) {
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v * (1 + (r() - 0.5) * amt * 2))));
  const R = ch((hex >> 16) & 255), Gc = ch((hex >> 8) & 255), B = ch(hex & 255);
  return (R << 16) | (Gc << 8) | B;
}

/**
 * Eine Figur zur Laufzeit anmelden: Aussehen nach einem Hallsteiner Vorbild in leicht anderen Farben, Name, Titel,
 * Dienste. Danach kann G.npcs.spawn(id, …) sie aufstellen. Auch für die Figuren der Erzählungen (quests/sagas).
 */
export function registerFigure({ id, name, title, base, rig = null, services = [] }, r = hashRng(id.length * 97 + id.charCodeAt(id.length - 1))) {
  const look = NPC_LOOKS[base];
  if (look) {
    const l = { ...look, tint: shift(look.tint, r) };
    if (look.hair) l.hair = { ...look.hair, color: shift(look.hair.color, r, 0.4) };
    NPC_LOOKS[id] = l;
  }
  G.npcs?.register?.(id, rig || 'npcVillagerMan', rig ? null : base);
  NPCS[id] = { id, name, title: title || '', panel: null, idle: 'standing', voice: 'plain', services, portraitOf: base };
  return id;
}

/** Dorfbewohner anmelden, den das Dorf nicht selbst aufgestellt hat (Platz fehlt): für die Erzählungen. */
export function registerVillager(province, role) {
  const pid = province.id | 0, R = ROLES[role], v = villager(pid, role), en = lang() === 'en';
  if (!R || NPCS[v.id]) return v.id;
  const t = { innkeeper: ['Wirt', 'Innkeeper'], elder: ['Ältester', 'Elder'], elderF: ['Älteste', 'Elder'], merchant: ['Krämerin', 'Chandler'], smith: ['Dorfschmied', 'Village smith'] }[role] || ['', ''];
  registerFigure({ id: v.id, name: v.name, title: t[en ? 1 : 0], base: R.base, rig: R.rig, services: R.services });
  const c = { provinceId: pid, seed: pid + role.length, village: villageName(province), province: province.name, realm: province.stateName, nodeName: province.node?.name || 'Knoten', inn: innName(pid, en) };
  DIALOGUE[v.id] = [{ when: 'default', get lines() { return [...(G.sagas?.echoes?.(pid, role) || []), ...linesFor(role, c)]; } }];
  return v.id;
}

/** Zeilen je Rolle; als Getter, damit sie den Knoten-Zustand beim Öffnen lesen. */
function linesFor(role, ctx) {
  const L = lang(), en = L === 'en';
  const st = nodeState(ctx.provinceId);
  const node = ctx.nodeName;
  const v = ctx.village;
  if (role === 'innkeeper') {
    return en ? [
      `Welcome to ${ctx.inn}, the best roof in ${v} and the only one that doesn't leak.`,
      st === 'ringing' ? 'Since the node rings again, folk sleep through the night. I hear it myself, faint, like a glass held to the ear.'
        : 'Travellers talk of a place beneath the roads. Uldrun, they call it. Old men\'s stories, I say, but they pay in coin.',
      'Sit, rest. The road waits.',
    ] : [
      `Willkommen! Das hier ist das Gasthaus „${ctx.inn}“, das beste Dach in ${v} und das einzige, das nicht tropft.`,
      st === 'ringing' ? 'Seit der Knoten wieder klingt, schlafen die Leute durch. Ich hör ihn selbst, leise, wie ein Glas am Ohr.'
        : 'Reisende erzählen von einem Ort unter den Straßen. Uldrun, sagen sie. Altmännergeschichten, sag ich, aber sie zahlen in Münze.',
      'Setz dich, ruh dich aus. Die Straße wartet.',
    ];
  }
  if (role === 'elder' || role === 'elderF') {
    if (st === 'ringing') {
      return en ? [
        `You struck the ${node}. I felt it in my bones before I heard it.`,
        `${v} has lived beside a silent stone for four hundred years. Now the fields remember what to do.`,
        'Whatever you are looking for, you will find more nodes. Most of them are broken. Be careful with the broken ones.',
      ] : [
        `Du hast den ${node} angeschlagen. Ich hab es in den Knochen gespürt, bevor ich es hörte.`,
        `${v} hat vierhundert Jahre neben einem stummen Stein gelebt. Jetzt wissen die Felder wieder, was sie tun sollen.`,
        'Was du auch suchst, du wirst mehr Knoten finden. Die meisten sind gebrochen. Hüte dich vor den gebrochenen.',
      ];
    }
    return en ? [
      `I am the eldest of ${v}. Not the wisest, but the one who remembers.`,
      `In the heart of the province stands the ${node}. ${st === 'broken' ? 'Cracked since the Breaking. At night something moves inside it.' : 'Sealed with stone since the Breaking. My grandmother said it used to sing.'}`,
      'If you carry a shard of the weave, take it there. We have waited long enough.',
    ] : [
      role === 'elder' ? `Ich bin der Älteste von ${v}. Nicht der Klügste, aber der, der sich erinnert.` : `Ich bin die Älteste von ${v}. Nicht die Klügste, aber die, die sich erinnert.`,
      `Mitten in der Provinz steht der ${node}. ${st === 'broken' ? 'Gesprungen seit dem Bruch. Nachts regt sich etwas darin.' : 'Mit Stein versiegelt seit dem Bruch. Meine Großmutter sagte, er habe früher gesungen.'}`,
      'Wenn du einen Splitter des Geflechts trägst, bring ihn dorthin. Wir haben lange genug gewartet.',
    ];
  }
  if (role === 'merchant') {
    return en ? ['Salt, rope, lamp oil, and whatever the carters left behind. Have a look.', `Prices in ${v} are fair. Mostly.`]
      : ['Salz, Seil, Lampenöl, und was die Fuhrleute dagelassen haben. Schau ruhig.', `Die Preise in ${v} sind gerecht. Meistens.`];
  }
  if (role === 'smith') {
    return en ? ['Hinges, nails, ploughshares. A blade, if you insist.', 'Bring me something broken. I like a challenge.']
      : ['Angeln, Nägel, Pflugscharen. Eine Klinge, wenn du drauf bestehst.', 'Bring mir was Kaputtes. Ich mag Herausforderungen.'];
  }
  // Leute auf der Straße
  const pool = en ? [
    'Don\'t walk the old roads after dark. The ash gets restless.',
    st === 'ringing' ? 'The crops came up green this week. Green! I\'d forgotten the colour.' : 'Nothing grows right here. Hasn\'t for years.',
    `They say the ${ctx.realm} watch is spread too thin to come this far.`,
    'A man came through, asking about a mason with grey eyes. Ulrek, he said. Never heard of him.',
  ] : [
    'Geh nachts nicht über die alten Wege. Die Asche wird unruhig.',
    st === 'ringing' ? 'Diese Woche kam das Korn grün raus. Grün! Ich hatte die Farbe vergessen.' : 'Hier wächst nichts richtig. Seit Jahren nicht.',
    `Man sagt, die Wache von ${ctx.realm} ist zu dünn, um bis hierher zu kommen.`,
    'Neulich kam einer durch und fragte nach einem Steinmetz mit grauen Augen. Ulrek, sagte er. Nie gehört.',
  ];
  const a = ctx.seed % pool.length;
  return [pool[a], pool[(a + 1) % pool.length]];
}

/**
 * Bewohner eines Dorfes anlegen (einmal je Provinz und Sitzung) und spawnen.
 * o: { province, village (buildVillage-Rückgabe), parent }
 * Rückgabe: Liste der gespawnten Ids (zum Aufräumen).
 */
export async function spawnVillagers({ province, village, parent }) {
  if (!G.npcs?.spawn || !G.npcs.register) return [];
  const pid = province.id | 0;
  const r = hashRng(pid * 31 + 7);
  const L = lang();
  const vName = villageName(province);
  const ctx = {
    provinceId: pid, seed: pid, village: vName, province: province.name, realm: province.stateName,
    nodeName: province.node?.name || (L === 'en' ? 'node' : 'Knoten'),
    inn: innName(pid, L === 'en'),
  };
  const sp = village.spots;
  const cast = [];
  if (sp.inn) cast.push(['innkeeper', sp.inn]);
  if (sp.elder) cast.push([elderRole(pid), sp.elder]);
  if (sp.merchant) cast.push(['merchant', sp.merchant]);
  if (sp.smith) cast.push(['smith', sp.smith]);
  const w = sp.wander || [];
  if (w.length > 1) { cast.push(['farmer', { x: w[0][0], z: w[0][1], wander: true }]); cast.push(['maid', { x: w[2][0], z: w[2][1], wander: true }]); }

  const titles = {
    de: { innkeeper: `Wirt des „${ctx.inn}“`, elder: `Ältester von ${vName}`, elderF: `Älteste von ${vName}`, merchant: 'Krämerin', smith: 'Dorfschmied', farmer: 'Bauer', maid: 'Magd' },
    en: { innkeeper: `Keeper of ${ctx.inn}`, elder: `Elder of ${vName}`, elderF: `Elder of ${vName}`, merchant: 'Chandler', smith: 'Village smith', farmer: 'Farmer', maid: 'Farmhand' },
  }[L];

  const ids = [];
  for (const [role, spot] of cast) {
    const R = ROLES[role];
    const id = `vil${pid}_${role}`;
    if (!NPCS[id]) {
      registerFigure({ id, name: villager(pid, role).name, title: titles[role], base: R.base, rig: R.rig, services: R.services }, r);
      const c = { ...ctx, seed: ctx.seed + role.length };
      DIALOGUE[id] = [{ when: 'default', get lines() { return [...(G.sagas?.echoes?.(pid, role) || []), ...linesFor(role, c)]; } }];
    }
    const face = spot.face || { x: village.plaza.x, z: village.plaza.z };
    const rot = Math.atan2(face.x - spot.x, face.z - spot.z);
    try {
      const opts = spot.wander
        ? { mode: 'wander', wander: w, noAI: true, parent }
        : { mode: 'idle', noAI: true, parent };
      await G.npcs.spawn(id, spot.x, spot.z, rot, opts);
      ids.push(id);
    } catch (e) { console.warn('[village] npc', id, e); }
  }
  return ids;
}

const FEMALE_NAMES = new Set(['Astrid', 'Freja', 'Helga', 'Lyra', 'Sylvi', 'Elira', 'Morwen', 'Branka', 'Mara', 'Evelyn', 'Lorina']);

/**
 * Kommandant eines Provinz-Vorpostens als eigene Figur (cmd_p<Provinz>): eigener Name und Titel statt der Figur eines
 * Hallsteiner Bewohners, Aussehen passend zum Geschlecht, Gespräch öffnet die Provinz-Aufträge. Gibt die Id zurück.
 */
export function registerCommander(province, cmd) {
  const pid = province.id | 0;
  const id = `cmd_p${pid}`;
  const first = String(cmd.name || '').split(' ').pop();
  const female = FEMALE_NAMES.has(first) || /in$/.test(String(cmd.rank || ''));
  const isFemale = (k) => String(NPC_LOOKS[k]?.body || '').startsWith('female');
  let base = cmd.rigId;
  if (!NPC_LOOKS[base] || isFemale(base) !== female) base = female ? ['lyra', 'senna', 'brida'][pid % 3] : ['varek', 'torin', 'garrick'][pid % 3];
  const r = hashRng(pid * 13 + 5);
  const look = NPC_LOOKS[base];
  if (look) {
    const l = { ...look, tint: shift(look.tint, r, 0.2) };
    if (look.hair) l.hair = { ...look.hair, color: shift(look.hair.color, r, 0.3) };
    NPC_LOOKS[id] = l;
  }
  G.npcs?.register?.(id, 'npcCaptain', base);
  NPCS[id] = {
    id, name: cmd.name, title: cmd.rank || cmd.title || '', panel: null, idle: 'standing', voice: 'plain', portraitOf: base,
    onTalk: () => G.provinceQuests?.open?.(province),
  };
  DIALOGUE[id] = [{ when: 'default', lines: [`${cmd.name}: „Haltet die Augen offen, Reisender!“`] }];
  return id;
}
