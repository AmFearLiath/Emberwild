// Die Bühne einer Erzählung: alles, womit eine Vorlage (arcs/*.js) ihre Geschichte zusammensetzt. Reine Daten in
// reinen Funktionen, ohne G, ohne Welt, ohne three.js, damit tools/check_sagas.mjs zehntausende Erzählungen ohne
// Browser prüfen kann. Gleicher Samen und gleicher Weltzustand ergeben immer dieselbe Erzählung.
//
//   S.v(a, b, …)          eine Fassung wählen            S.chance(p)           mit Wahrscheinlichkeit p
//   S.place(key, opts)    Provinz besetzen (A = Ursprung) S.local(key, role)    Bewohner eines Dorfes (gibt es wirklich)
//   S.figure(key, opts)   eigene Figur der Erzählung      S.site(place)         noch unbenutzter Schauplatz dort
//   S.leg(place)          hier wird gereist: der Planer darf eine Begegnung einschieben (encounters.js)
//   S.talk / search / fight / guard / escort / node / end  Abschnitte (beats), verkettet in Schreibreihenfolge
//
// Ein Abschnitt: { id, kind, pid|area, site, obj (Aufgabe), next, … }. Seiten sind Text oder { if: 'flag', t: '…' };
// Bedingungen kennen '!flag' und 'a&b' und werden erst beim Anzeigen ausgewertet (Entscheidungen des Spielers).
import { MEN, WOMEN, SURNAMES, seeded, villager, elderRole, villageName, innName } from '../../data/villagers.js';

/** Wie man von den Reichen spricht. */
export const REALMS = {
  1: { name: 'Brannmark', in: 'in der Brannmark', aus: 'aus der Brannmark', wache: 'Herzogswache', herr: 'der Herzog' },
  3: { name: 'Malsken', in: 'in Malsken', aus: 'aus Malsken', wache: 'Kronwache', herr: 'der König' },
  4: { name: 'Stille Lande', in: 'in den Stillen Landen', aus: 'aus den Stillen Landen', wache: 'Ordenswache', herr: 'der Orden' },
  6: { name: 'Mondrach', in: 'in Mondrach', aus: 'aus Mondrach', wache: 'Bergmiliz', herr: 'der Fürstbischof' },
};

/** Schauplätze einer Provinz (provinceZone: poiSpots und Dorfplätze). wild = außerhalb des Dorfes. */
export const SITES = {
  mine: { am: 'im alten Steinbruch', zum: 'zum alten Steinbruch', wild: true },
  ruins: { am: 'in der Kapellenruine', zum: 'zur Kapellenruine', wild: true },
  farm: { am: 'am verlassenen Gehöft', zum: 'zum verlassenen Gehöft', wild: true },
  champ: { am: 'auf der Lichtung abseits der Wege', zum: 'zur Lichtung abseits der Wege', wild: true },
  camp: { am: 'am Holzfällerlager', zum: 'zum Holzfällerlager' },
  waystone: { am: 'an der Grenz-Station', zum: 'zur Grenz-Station' },
  node: { am: 'am Knoten', zum: 'zum Knoten' },
  plaza: { am: 'auf dem Dorfplatz', zum: 'zum Dorfplatz' },
  inn: { am: 'am Gasthaus', zum: 'zum Gasthaus' },
  lane: { am: 'in der Seitengasse', zum: 'in die Seitengasse' },
};

/** Was man in einer Landschaft als Erstes bemerkt. */
const LAND = {
  coastal_waters: ['Der Wind schmeckt nach Salz.', 'Irgendwo schlägt eine Leine gegen einen Mast.'],
  scorched_wastes: ['Der Staub knirscht zwischen den Zähnen.', 'Hier hat es seit Wochen nicht geregnet.'],
  barren_crags: ['Jedes Wort kommt vom Fels zurück.', 'Zwischen den Felsen steht die Kälte.'],
  grey_steppes: ['Das Gras legt sich im Wind und steht nicht mehr auf.', 'Man sieht hier jeden kommen, einen halben Tag im Voraus.'],
  grey_fields: ['Nebel liegt auf den Auen.', 'Die Weiden stehen bis zum Knie im Wasser.'],
  ember_woods: ['Zwischen den Stämmen glimmt etwas, das kein Feuer ist.', 'Das Laub ist warm, wenn man die Hand darauf legt.'],
  dark_forest: ['Unter den Bäumen ist schon Abend.', 'Der Wald hört zu.'],
  whispering_groves: ['Die alten Bäume knarren, obwohl kein Wind geht.', 'In diesem Hain spricht man von selbst leiser.'],
  moss_fens: ['Der Boden gibt nach und schließt sich hinter jedem Schritt.', 'Es riecht nach Torf und nassem Holz.'],
  iron_taiga: ['Harz und Schnee, sonst riecht man nichts.', 'Die Nadeln schlucken jeden Schritt.'],
  cinder_tundra: ['Der Frost hält den Boden fest wie eine Faust.', 'Der Atem bleibt in der Luft stehen.'],
  frost_peaks: ['Die Luft ist so dünn, dass man sich jedes Wort überlegt.', 'Über dem Dorf steht die weiße Wand der Berge.'],
  blight_fen: ['Das Schilf ist grau bis zur Wurzel.', 'Das Wasser hier hat eine Haut.'],
};

const DIRS = ['Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten', 'Norden', 'Nordosten'];
const DAYS = ['', 'einen Tag', 'zwei Tage', 'drei Tage', 'vier Tage', 'fünf Tage', 'sechs Tage', 'sieben Tage'];

/** Aussehen eigener Figuren: Vorbilder aus NPC_LOOKS, nach Geschlecht und Art. */
const LOOKS = {
  m: { jung: ['tobin', 'darin'], alt: ['hesk', 'boran'], mittel: ['kael', 'gerwin', 'balin'], wache: ['varek', 'torin'], orden: ['anselm'], reisend: ['garrick', 'theron', 'voran'] },
  f: { jung: ['elise', 'veda'], alt: ['martha'], mittel: ['martha', 'mirela'], wache: ['senna'], orden: ['brida'], reisend: ['senna', 'lyra'] },
};

export class Stage {
  /**
   * o: { seed, arc, origin (Provinz), provinces (offene Provinzen), veil ([{pole}] verhüllte Provinzen),
   *      nodeState(pid), story { … }, bonds { volk, orden, krone, tiefe }, heir (Erbe einer früheren Erzählung) }
   */
  constructor(o) {
    this.o = o;
    this.r = seeded(o.seed);
    this.story = o.story || {};
    this.bonds = { volk: 0, orden: 0, krone: 0, tiefe: 0, ...(o.bonds || {}) };
    this.heir = o.heir || null;
    this.places = {};
    this.people = {};
    this.beats = [];
    this.route = [];
    this._names = new Set();
    this._sites = new Map();
    this._budget = 0;
    this.encounters = null;      // vom Planer gesetzt: (stage, place) → schiebt Abschnitte ein
    this.place('A', { province: o.origin });
  }

  // ------------------------------------------------------------------------------------------------ Zufall
  v(...a) { return a[Math.floor(this.r() * a.length)]; }
  chance(p) { return this.r() < p; }
  int(a, b) { return a + Math.floor(this.r() * (b - a + 1)); }
  shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ------------------------------------------------------------------------------------------------ Orte
  /**
   * Besetzt einen Ort. near: Ortsschlüssel, in dessen Nähe er liegen soll; where: Bedingung an die Provinz (weich:
   * erfüllt sie niemand, gilt sie nicht); by: eigene Rangfolge (kleiner = besser); spread: aus wie vielen Besten
   * gewählt wird.
   */
  place(key, { province, near = 'A', where = null, by = null, spread = 5 } = {}) {
    let p = province;
    if (!p) {
      const used = new Set(Object.values(this.places).map((x) => x.pid));
      const at = this.places[near].pole;
      const d = (q) => Math.hypot(q.pole[0] - at[0], q.pole[1] - at[1]);
      const free = this.o.provinces.filter((q) => !used.has(q.id) && q.id !== 1);
      const fit = where ? free.filter(where) : free;
      const list = (fit.length ? fit : free).slice().sort((a, b) => (by ? by(a) - by(b) : 0) || d(a) - d(b) || a.id - b.id);
      p = list[Math.floor(this.r() * Math.min(spread, list.length))];
    }
    const R = REALMS[p.stateId] || REALMS[1];
    const P = {
      key, pid: p.id, name: villageName(p), prov: p.name, full: p.fullName || p.name, pole: p.pole, biome: p.biome, danger: p.dangerLevel || 1,
      realm: R.name, realmId: p.stateId, inRealm: R.in, ausRealm: R.aus, wache: R.wache, herr: R.herr,
      node: this.o.nodeState?.(p.id) || 'sealed', inn: innName(p.id),
      land: this.v(...(LAND[p.biome] || ['Der Weg liegt still da.'])),
    };
    this.places[key] = P;
    return P;
  }

  _days(a, b) { return Math.max(1, Math.min(7, Math.round(Math.hypot(b.pole[0] - a.pole[0], b.pole[1] - a.pole[1]) / 28))); }
  /** „zwei Tage nach Südosten“ */
  way(a, b) {
    const i = Math.round(Math.atan2(b.pole[1] - a.pole[1], b.pole[0] - a.pole[0]) / (Math.PI / 4));
    return `${DAYS[this._days(a, b)]} nach ${DIRS[(i + 8) % 8]}`;
  }

  /** „zwei Tage weiter im Südosten“ */
  lies(a, b) { const [d, n] = this.way(a, b).split(' nach '); return `${d} weiter im ${n}`; }

  /** Noch unbenutzter Schauplatz im Umland eines Ortes; prefer: bevorzugte Schlüssel. */
  site(place, ...prefer) {
    const used = this._sites.get(place.key) || this._sites.set(place.key, new Set()).get(place.key);
    const wild = Object.keys(SITES).filter((k) => SITES[k].wild && !used.has(k));
    const pool = prefer.filter((k) => wild.includes(k));
    const id = this.v(...(pool.length ? pool : wild.length ? wild : ['champ']));
    used.add(id);
    return { id, ...SITES[id] };
  }

  // ------------------------------------------------------------------------------------------------ Figuren
  _person(p) {
    const f = p.female;
    const s = f ? 'ihr' : 'sein';
    const cap = (t) => t[0].toUpperCase() + t.slice(1);
    return {
      ...p, f, n: p.first, g: (m, w) => (f ? w : m),
      er: f ? 'sie' : 'er', Er: f ? 'Sie' : 'Er', ihn: f ? 'sie' : 'ihn', ihm: f ? 'ihr' : 'ihm', Ihm: f ? 'Ihr' : 'Ihm',
      sein: s, Sein: cap(s), seine: `${s}e`, Seine: cap(`${s}e`), seinen: `${s}en`, seinem: `${s}em`, seiner: `${s}er`, seines: `${s}es`,
      der: f ? 'die' : 'der', Der: f ? 'Die' : 'Der', den: f ? 'die' : 'den', dem: f ? 'der' : 'dem',
      mein: f ? 'meine' : 'mein', Mein: f ? 'Meine' : 'Mein', meinen: f ? 'meine' : 'meinen', meinem: f ? 'meiner' : 'meinem',
      ein: f ? 'eine' : 'ein', Ein: f ? 'Eine' : 'Ein', einen: f ? 'eine' : 'einen', einem: f ? 'einer' : 'einem',
    };
  }

  /** Ein Bewohner, der dort wirklich lebt: 'wirt' | 'aelteste' | 'kraemerin' | 'schmied'. */
  local(place, role) {
    const pid = place.pid;
    const R = { wirt: 'innkeeper', aelteste: elderRole(pid), kraemerin: 'merchant', schmied: 'smith' }[role];
    const key = `${place.key}:${role}`;
    if (this.people[key]) return this.people[key];
    const p = villager(pid, R);
    this._names.add(p.first);
    const title = { innkeeper: 'Wirt', elder: 'Ältester', elderF: 'Älteste', merchant: 'Krämerin', smith: 'Dorfschmied' }[R];
    return (this.people[key] = this._person({ ...p, key, role: R, title, pid }));
  }

  /** Wie local, aber der Erste der Rollen, der nicht heißt wie first (Fortsetzungen: Absender und Bote). */
  localNot(place, roles, first) {
    const R = { wirt: 'innkeeper', aelteste: elderRole(place.pid), kraemerin: 'merchant' };
    return this.local(place, roles.find((r) => villager(place.pid, R[r]).first !== first) || roles[0]);
  }

  /**
   * Eine eigene Figur der Erzählung. like: { first, last, female, look } übernimmt eine bekannte Person
   * (Fortsetzungen, Doppelgänger).
   */
  figure(key, { female, age = 'mittel', title = '', last = null, like = null, look = null, name = null, names = null } = {}) {
    const f = like ? like.female : female ?? this.chance(0.5);
    const pool = names ? names[f ? 1 : 0] : f ? WOMEN : MEN;
    let first = like?.first || pool[Math.floor(this.r() * pool.length)];
    if (!like) { for (let i = 0; i < pool.length && this._names.has(first); i++) first = pool[(pool.indexOf(first) + 1) % pool.length]; }
    this._names.add(first);
    const l = names ? '' : like?.last ?? last ?? SURNAMES[Math.floor(this.r() * SURNAMES.length)];
    const base = like?.look || look || this.v(...LOOKS[f ? 'f' : 'm'][age]);
    return (this.people[key] = this._person({ key, own: true, first, last: l, name: name || `${first} ${l}`.trim(), female: f, title, look: base, like: !!like }));
  }

  /** Tragen zwei verschiedene Leute denselben Vornamen? Dann besetzt der Planer neu. */
  clash() {
    const seen = new Set();
    for (const p of Object.values(this.people)) { if (p.key === 'p2') continue; if (seen.has(p.first)) return true; seen.add(p.first); }
    return false;
  }

  // ------------------------------------------------------------------------------------------------ Abschnitte
  _push(kind, id, o) {
    const at = o.at;
    const b = { id, kind, obj: o.obj || '', next: o.next || null };
    if (typeof at === 'string') b.area = at;             // Gebiet mit fester Besetzung ('town')
    else if (at) { b.pid = at.pid; b.place = at.key; this._visit(at); }
    for (const k of ['site', 'from', 'to']) if (o[k]) b[k] = o[k].id || o[k];
    for (const k of ['log', 'say', 'choices', 'finds', 'ordered', 'foes', 'boss', 'intro', 'done', 'waves', 'label', 'prop', 'set', 'bond', 'hint', 'danger']) if (o[k] !== undefined) b[k] = o[k];
    if (o.who) b.who = o.who.own ? `@${o.who.key}` : o.who.id;
    this.beats.push(b);
    return b;
  }

  _visit(place) { if (this.route[this.route.length - 1] !== place.key) this.route.push(place.key); }

  /** Reise zu einem Ort. Der Planer darf hier eine Begegnung einschieben. */
  leg(place) { if (this._budget > 0 && this.encounters && this.encounters(this, place)) this._budget--; }

  talk(id, o) { return this._push('talk', id, o); }
  search(id, o) { return this._push('search', id, o); }
  fight(id, o) { return this._push('fight', id, o); }
  guard(id, o) { return this._push('guard', id, o); }
  escort(id, o) { return this._push('escort', id, o); }
  node(id, o) { return this._push('node', id, { site: 'node', ...o }); }
  /** Schluss. thread: Faden der großen Erzählung, deren nächstes Bruchstück der Held erhält. */
  end(o) { const b = { id: 'end', kind: 'end', next: null, ...o }; this.beats.push(b); return b; }

  /**
   * Schlussfolgerung: aus mehreren Deutungen die wahre wählen. options: { id: Text } aller Wahrheiten; gezeigt werden
   * die wahre und n falsche, gemischt.
   */
  deduce(truth, options, { right, wrong, sayRight, sayWrong, n = 2 }) {
    const lies = this.shuffle(Object.keys(options).filter((k) => k !== truth)).slice(0, n);
    return this.shuffle([truth, ...lies]).map((k) => (k === truth
      ? { id: k, label: options[k], right: true, flag: 'erkannt', say: [].concat(sayRight), next: right }
      : { id: k, label: options[k], flag: 'verrannt', say: [].concat(sayWrong), next: wrong }));
  }
}

/** Bedingung 'a&!b' gegen die Merker einer laufenden Erzählung. */
export function holds(expr, flags) {
  if (!expr) return true;
  return expr.split('&').every((t) => (t[0] === '!' ? !flags[t.slice(1)] : !!flags[t]));
}
/** Seiten mit Bedingungen zu Text auflösen. */
export const pages = (list, flags = {}) => [].concat(list || []).filter(Boolean)
  .filter((p) => typeof p === 'string' || holds(p.if, flags)).map((p) => (typeof p === 'string' ? p : p.t));
