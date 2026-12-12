// Questakte → Spielform. normalize() setzt Vorgaben ein, toQuest() macht den Eintrag für QUESTS (Chronik, Tracker,
// Katalog), dictionary() die Texte für die Sprachdateien.
import { needs, minLevel } from './cond.js';
import { SIZES } from './vocab.js';
import { xpToNext } from '../../data/progression.js';

/** Wie oft ein Abschnitt zählt (Anzeige „2/4“). */
export const countOf = (s) => (s.kind === 'search' ? s.finds?.length || 1 : s.kind === 'hunt' || s.kind === 'deed' ? s.count || 1 : 1);

/** '@bote' → 'waagegeld_bote'; Dorfbewohner 'vil:elder' löst erst das Spiel auf. */
export const figureId = (qid, who) => (who?.[0] === '@' ? `${qid}_${who.slice(1)}` : who || null);

/** Vorgaben einsetzen: Reihenfolge als „next“, Ort vom Vorgänger, Antworten ohne Ziel. Verändert die Akte nicht. */
export function normalize(q) {
  let place = {};
  const steps = (q.steps || []).map((src, i) => {
    const s = { ...src };
    const flow = s.anywhere || ['end', 'branch', 'deed', 'wait'].includes(s.kind);   // ohne eigenen Ort: gilt überall
    if (s.area) place = { area: s.area, level: s.level };
    else if (s.province) place = { province: s.province };
    else if (!flow) Object.assign(s, place);
    if (s.kind !== 'end' && !s.next) s.next = q.steps[i + 1]?.id || null;
    if (s.province) { s.pid = s.province; s.area = 'province'; }
    if (s.at) s.site = s.at;
    if (s.choices) s.choices = s.choices.map((c) => ({ ...c, next: c.ask ? null : c.next || s.next }));
    if (s.foes || s.boss) {
      const f = s.foes || { mix: [] };
      s.foes = { n: 1, ...f, ...(f.mix ? { mix: f.mix.map(([type, n]) => ({ type, n })) } : {}) };
    }
    return s;
  });
  return { start: 'talk', size: 'mittel', level: Math.max(1, minLevel(q.when)), figures: {}, ...q, steps, beats: steps };
}

/** Lohn aus Größe und Stufe; einzelne Werte dürfen in reward überschrieben werden, item: null = kein Gegenstand. */
export function rewardOf(q) {
  const z = SIZES[q.size] || SIZES.mittel, lv = q.level, r = q.reward || {};
  return {
    xp: r.xp ?? Math.round((xpToNext(Math.min(29, lv)) * z.xp) / 10) * 10,
    gold: r.gold ?? Math.round((z.w * (1.6 + lv * 0.3)) / 5) * 5,
    ...(r.item === null ? {} : { item: { rarity: z.rarity, ...(r.item || {}) } }),
  };
}

/** Eintrag für QUESTS (data/text/quests.js). q = normalisierte Akte. */
export function toQuest(q) {
  const first = q.steps.find((s) => s.area);
  return {
    id: q.id, pack: true, kind: q.kind, act: q.act || 1, order: q.order ?? 500, title: q.title.en, title_de: q.title.de, title_en: q.title.en, giver: figureId(q.id, q.giver),
    requires: needs(q.when), autoStart: q.start === 'auto', summary: q.summary.en, summary_de: q.summary.de, summary_en: q.summary.en,
    description: q.description.en, description_de: q.description.de, description_en: q.description.en,
    area: first?.area || 'town', minLevel: q.level, recommendedLevel: q.level, questline: q.chapter?.de,
    objectives: q.steps.filter((s) => s.obj).map((s) => ({ id: s.id, type: 'pack', target: '', count: countOf(s), area: s.area, level: s.level || 1, text: s.obj.en, text_de: s.obj.de, text_en: s.obj.en })),
    rewards: rewardOf(q), turnIn: null, completeText: '',
  };
}

/** Texte für i18n: { quests: { id: { title, summary, description, objectives } } }. */
export function dictionary(q, lang) {
  const t = (v) => v?.[lang] || v?.de || '';
  return { quests: { [q.id]: {
    title: t(q.title), summary: t(q.summary), description: t(q.description), completeText: '',
    objectives: Object.fromEntries(q.steps.filter((s) => s.obj).map((s) => [s.id, t(s.obj)])),
  } } };
}
