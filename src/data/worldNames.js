// Namensschicht für Ardun (Weltkonzept Ardun §2, §3, §6, §7.1). Legt eigene Namen über world_manifest.json, das
// selbst unverändert bleibt (ein neuer Azgaar-Export überschreibt nichts):
//  * die vier offenen Reiche heißen Brannmark, Malsken, Stille Lande, Mondrach; die verhüllten behalten ihre
//    Azgaar-Namen als Namen vor dem Bruch, nur die Staatsform wird übersetzt,
//  * Provinzen und Burgen der offenen Reiche aus worldNamesTable.js (tools/build_world_names.js),
//  * Staats- und Provinzformen und Biom-Anzeigenamen je Sprache.
// applyWorldNames(manifest) läuft beim Laden des Manifests, nameProvince(p) für gespeicherte Provinzen (playerZone).
import { G } from '../core/G.js';
import { PROVINCE_NAMES, BURG_NAMES } from './worldNamesTable.js';

const lang = () => (G.i18n?.locale || G.lang || 'de').startsWith('en') ? 'en' : 'de';

/** Offene Reiche (Azgaar-Reich-Id). */
export const STATES = {
  1: { name: { de: 'Brannmark', en: 'Brannmark' }, full: { de: 'Herzogtum Brannmark', en: 'Duchy of Brannmark' } },
  3: { name: { de: 'Malsken', en: 'Malsken' }, full: { de: 'Königreich Malsken', en: 'Kingdom of Malsken' } },
  4: { name: { de: 'Stille Lande', en: 'Still Lands' }, full: { de: 'Die Stillen Lande', en: 'The Still Lands' } },
  6: { name: { de: 'Mondrach', en: 'Mondrach' }, full: { de: 'Fürstbistum Mondrach', en: 'Prince-Bishopric of Mondrach' } },
};

/** Staatsformen der verhüllten Reiche (Azgaar „Kingdom of X“ → „Königreich X“). */
const STATE_FORMS_DE = {
  'Grand Duchy': 'Großherzogtum', Kingdom: 'Königreich', Republic: 'Republik', Shogunate: 'Shogunat', Duchy: 'Herzogtum',
  Theocracy: 'Theokratie', Diocese: 'Bistum', Empire: 'Kaiserreich', Principality: 'Fürstentum',
};

/** Provinzformen: deutsch vorangestellt („Grafschaft Lindenau“), englisch nachgestellt („Lindenau County“). */
const PROVINCE_FORMS_DE = {
  Barony: 'Baronie', Seneschalty: 'Seneschallei', County: 'Grafschaft', Earldom: 'Grafschaft', Margrave: 'Markgrafschaft',
  Landgrave: 'Landgrafschaft', Parish: 'Kirchspiel', Governorate: 'Gouvernement', Department: 'Departement',
  Province: 'Provinz', Canton: 'Kanton', Captaincy: 'Kapitanat', Shire: 'Gau', Tribe: 'Stammesland',
  Dependency: 'Schutzgebiet', Land: 'Land', Territory: 'Territorium', Area: 'Gebiet', Region: 'Region', Island: 'Insel',
  Colony: 'Kolonie', Clan: 'Clanland', Islands: 'Inseln',
};

/** Feste Langnamen einzelner Provinzen, und wie man „von …“ sagt. */
const PROVINCE_FULL = { 1: { de: 'Die Wendelauen', en: 'The Wendelauen' } };
const PROVINCE_OF = { 1: { de: 'der Wendelauen', en: 'the Wendelauen' } };

/** Azgaar-Namen der offenen Reiche (für Provinzen aus Spielständen ohne stateId). */
const AZGAAR_STATES = { Bria: 1, Malsckenia: 3, Swavia: 4, Montria: 6 };

/** Biom-Anzeigenamen (die Ids bleiben, Weltkonzept §6). */
export const BIOME_NAMES = {
  coastal_waters: { de: 'Küstenland', en: 'Coastland' },
  scorched_wastes: { de: 'Dürrland', en: 'Drylands' },
  barren_crags: { de: 'Felsland', en: 'Crags' },
  grey_steppes: { de: 'Steppe', en: 'Steppe' },
  grey_fields: { de: 'Auen', en: 'Meadows' },
  ember_woods: { de: 'Glutwald', en: 'Ember Woods' },
  dark_forest: { de: 'Dunkelwald', en: 'Dark Forest' },
  whispering_groves: { de: 'Alter Hain', en: 'Old Grove' },
  moss_fens: { de: 'Moorland', en: 'Moorland' },
  iron_taiga: { de: 'Nadelwald', en: 'Pine Forest' },
  cinder_tundra: { de: 'Tundra', en: 'Tundra' },
  frost_peaks: { de: 'Hochgebirge', en: 'High Mountains' },
  blight_fen: { de: 'Welkmoor', en: 'Witherfen' },
};

export function stateName(stateId, fallback) {
  return STATES[stateId]?.name[lang()] || fallback;
}

function stateFullName(s) {
  const own = STATES[s.id];
  if (own) return own.full[lang()];
  if (lang() === 'en' || !s.fullName) return s.fullName || s.name;
  const m = s.fullName.match(/^(.*?) of (.*)$/);
  if (m && STATE_FORMS_DE[m[1]]) return `${STATE_FORMS_DE[m[1]]} ${m[2]}`;
  const n = s.fullName.match(/^(\S+) (\S+)$/);   // „Swavian Theocracy“
  if (n && STATE_FORMS_DE[n[2]]) return `${STATE_FORMS_DE[n[2]]} ${s.name}`;
  return s.fullName;
}

function provinceFull(id, name, form) {
  const fixed = PROVINCE_FULL[id];
  if (fixed) return fixed[lang()];
  if (!form) return name;
  return lang() === 'en' ? `${name} ${form}` : `${PROVINCE_FORMS_DE[form] || form} ${name}`;
}

/** Eine Provinz (aus dem Manifest oder einem Spielstand) mit den Namen der Namensschicht; ändert sie an Ort und Stelle. */
export function nameProvince(p) {
  if (!p || p.id == null) return p;
  const oldName = p._azgaarName || p.name;
  const oldBurg = p.burg?._azgaarName || p.burg?.name;
  p._azgaarName = oldName;
  const name = PROVINCE_NAMES[p.id] || oldName;
  p.name = name;
  if (!p.form && typeof p.fullName === 'string' && p.fullName.startsWith(oldName + ' ')) {
    const f = p.fullName.slice(oldName.length + 1);
    if (PROVINCE_FORMS_DE[f]) p.form = f;   // „Bulay Barony“ aus älteren Spielständen
  }
  if (p.form || PROVINCE_FULL[p.id]) p.fullName = provinceFull(p.id, name, p.form);
  const sid = p.stateId ?? AZGAAR_STATES[p.stateName];
  if (sid != null) p.stateName = stateName(sid, p.stateName);
  if (p.biome && BIOME_NAMES[p.biome]) p.biomeName = BIOME_NAMES[p.biome][lang()];
  const burgName = BURG_NAMES[p.id];
  if (p.burg && burgName) { p.burg._azgaarName = oldBurg; p.burg.name = burgName; }
  if (typeof p.hub === 'string' && burgName && p.hub === oldBurg) p.hub = burgName;
  if (p.shrine?.name) {
    const of = PROVINCE_OF[p.id]?.[lang()];
    if (of && oldName) p.shrine.name = p.shrine.name.split(`von ${oldName}`).join(of).split(`of ${oldName}`).join(of);
    for (const [a, b] of [[oldName, name], [oldBurg, burgName]]) {
      if (a && b && a !== b) p.shrine.name = p.shrine.name.split(a).join(b);
    }
  }
  return p;
}

/** Legt die Namensschicht über das geladene Manifest. */
export function applyWorldNames(manifest) {
  if (!manifest || manifest._named) return manifest;
  for (const s of manifest.states || []) {
    s._azgaarName = s.name;
    s.name = stateName(s.id, s.name);
    s.fullName = stateFullName({ ...s, name: s._azgaarName });
    const capProv = (manifest.provinces || []).find((p) => p.burg?.id === s.capital?.id && p.burg?.name === s.capital?.name);
    if (s.capital && capProv && BURG_NAMES[capProv.id]) { s.capital._azgaarName = s.capital.name; s.capital.name = BURG_NAMES[capProv.id]; }
  }
  for (const p of manifest.provinces || []) nameProvince(p);
  manifest._named = true;
  return manifest;
}
