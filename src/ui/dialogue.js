// NPC dialogue panel `dialogue` (Brief #95): bronzener Rahmen über der Leiste, Bildnis im Bogenfenster, Namensschild,
// subtitled lines (typewriter reveal; click to continue) picked by quest progress (src/data/text/dialogue.js →
// pickDialogue with G.quests.state), Seiten als Knoten an einem Faden, and the NPC's services:
// Talk · Trade / Gamble (merchant panel) · Blacksmith · Heal · Quest (accept / turn in) · Farewell.
// Nimmt oder beendet das Gespräch eine Aufgabe, liegt auf der letzten Seite ein Zettel mit Ziel und Belohnung (_renderDeals).
// Economy panels are built in parallel (src/ui/economy/): opened by id when registered.
//
//   G.dialogue.open(npcId, {npc}) · close() · isOpen · npcId
//   open(id, { script }) / script(s): geschriebene Szene mit eigenen Antworten (Erzählungen, src/quests/sagas):
//     { pages: [Text], choices?: [{ id, label, title?, run(panel) }], onRead?() }. Antworten erscheinen auf der letzten
//     Seite; mit offenen Antworten schließt die Tastatur das Fenster nicht.
//   Events: 'dialogue:open' {id}, 'dialogue:close' {id}, 'npc:talk' {id} (all lines of the current set were read)
import { G } from '../core/G.js';
import { el, loadCSS } from './dom.js';
import { drawPortrait, glyph, parchmentURL, deckleURL } from './journal/art.js';
import { injectPanelCSS, setArtVars } from './inventory/panelStyle.js';
import { rewardCards } from './quests.js?v=4';
import { NPCS, pickDialogue } from '../data/text/dialogue.js';
import { QUESTS } from '../data/text/quests.js';
import { npcSocial, GIFT_CATALOG } from '../npcs/npcSocial.js';
import { npcMemory } from '../npcs/npcMemory.js';
import { NPC_PERSONALITIES, getPersonality } from '../npcs/npcProfiles.js';
import { npcDialogue } from '../npcs/npcDialogueEngine.js';

const SERVICES = {
  mirela: [['trade', 'Trade'], ['gamble', 'Gamble']],
  aldric: [['blacksmith', 'Blacksmith']],
  oda: [['heal', 'Heal']],
};
// crest colours per NPC for the drawn portrait background
const CREST = {
  aldric: ['#5a2a12', '#ff8a3a'], mirela: ['#3e1c3a', '#e2a84a'], oda: ['#2c2e30', '#ffb04a'], bram: ['#4a1414', '#d8b46a'],
  builderStone1: ['#1a2430', '#bfe4ff'], builderStone2: ['#1a2430', '#bfe4ff'], builderStone3: ['#1a2430', '#bfe4ff'],
  wanderer: ['#141c2a', '#d8f0ff'], wandererStation: ['#141c2a', '#d8f0ff'], wandererCrossing: ['#141c2a', '#d8f0ff'], vaelith: ['#101826', '#e8f6ff'], brida: ['#1c1d24', '#dfe2ee'], stillStone: ['#1c1d24', '#dfe2ee'], stationFire: ['#1c1d24', '#dfe2ee'], stillShrine: ['#1c1d24', '#dfe2ee'], orderRegister: ['#1c1d24', '#dfe2ee'],
  stationHeartWake: ['#1a2430', '#bfe4ff'], stationHeart: ['#1a2430', '#bfe4ff'], oathStone: ['#101826', '#e8f6ff'], morvelPage1: ['#1a2430', '#bfe4ff'], morvelPage2: ['#1a2430', '#bfe4ff'], morvelPage3: ['#1a2430', '#bfe4ff'], anselm: ['#1c1d24', '#dfe2ee'],
  nodeBell: ['#1a2430', '#bfe4ff'], nodeArchive: ['#1a2430', '#bfe4ff'], nodeShaft: ['#1a2430', '#bfe4ff'], sealWake: ['#1a2430', '#bfe4ff'], sealRelease: ['#101826', '#e8f6ff'],
  peilStone1: ['#1a2430', '#bfe4ff'], peilStone2: ['#1a2430', '#bfe4ff'], peilStone3: ['#1a2430', '#bfe4ff'], crossingSeal: ['#1a2430', '#bfe4ff'],
  firstWaterSpring: ['#1a2430', '#bfe4ff'], fatherDesk: ['#2a2018', '#ffd9a8'],
  tobin: ['#2e3220', '#c9b27a'], hesk: ['#2a2622', '#e8d8b0'], lys: ['#3a3014', '#e6c45a'], wren: ['#3a1a14', '#e0604a'],
};

function getLocalizedQuestTitle(q) {
  return G.t?.(`quests.${q.id}.title`) || q.title;
}
function getLocalizedQuestSummary(q) {
  return G.t?.(`quests.${q.id}.summary`) || q.summary || '';
}
function getLocalizedQuestComplete(q) {
  return G.t?.(`quests.${q.id}.completeText`) || q.completeText || '';
}

const T = (k, d, p) => { const v = G.t?.(`dialogue.${k}`, p); return v && v !== `dialogue.${k}` ? v : d; };

function questState(id) {
  const Q = G.quests;
  if (!Q || typeof Q.state !== 'function') return 'locked';
  try { return Q.state(id) || 'locked'; } catch (e) { return 'locked'; }
}

export class DialoguePanel {
  init() {
    loadCSS('dialogue', './src/ui/styles/dialogue.css?v=4');
    injectPanelCSS(); setArtVars();
    this.portrait = el('canvas', { class: 'dlg-portrait', width: 224, height: 272 });
    this.nameEl = el('div', { class: 'dlg-name' });
    this.titleEl = el('div', { class: 'dlg-title' });
    this.lineEl = el('span', { class: 'dlg-line' });
    this.moreEl = el('span', { class: 'dlg-more', text: '▸' });
    this.textEl = el('div', { class: 'dlg-text', onclick: () => this.advance() }, this.lineEl, this.moreEl);
    
    // Page turning controls (previous/next and counter)
    this.prevBtn = el('button', { class: 'dlg-nav-btn prev', title: T('prev', 'Vorherige Seite'), onclick: (e) => { e.stopPropagation(); this.prev(); } }, '◀');
    this.pageIndicator = el('div', { class: 'dlg-dots' });
    this.nextBtn = el('button', { class: 'dlg-nav-btn next', title: T('next', 'Nächste Seite (Leertaste)'), onclick: (e) => { e.stopPropagation(); this.advance(); } }, '▶');
    this.pageControls = el('div', { class: 'dlg-page-controls' }, this.prevBtn, this.pageIndicator, this.nextBtn);
    this.pageEl = el('div', { class: 'dlg-page-bar' }, this.pageControls);

    // Mouse wheel support for scrolling/paging dialogue
    this.textEl.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.deltaY > 0) this.advance();
      else if (e.deltaY < 0) this.prev();
    }, { passive: false });

    this.socialEl = el('div', { class: 'dlg-social hidden' });
    this.giftTrayEl = el('div', { class: 'dlg-gift-tray hidden' });
    this.optsEl = el('div', { class: 'dlg-opts' });
    this.dealEl = el('div', { class: 'dlg-deals' });
    this.el = el('div', { id: 'dialogue', class: 'interactive' },
      el('div', { class: 'dlg-box' },
        el('div', { class: 'dlg-head' }, this.nameEl, this.titleEl, this.pageEl),
        this.socialEl,
        this.giftTrayEl,
        this.textEl, this.dealEl, this.optsEl),
      el('div', { class: 'dlg-arch' }, this.portrait),
      el('button', { class: 'ip-close dlg-close', text: '×', title: T('close', 'Schließen'), onclick: () => this.close() }));
    G.ui.register('dialogue', { el: this.el, modal: false, escClose: true, onOpen: () => {}, onClose: () => this._onClose(), update: (rdt) => this.update(rdt) });
    this.npcId = null; this.npc = null; this.lines = []; this.idx = 0; this.shown = 0; this.full = ''; this._readAll = false;
    const api = this;
    G.dialogue = {
      open: (id, o) => api.open(id, o),
      close: () => api.close(),
      /** Seite id zeigen und then() erst nach dem Schließen ausführen (ohne Text sofort). */
      before: (id, then) => {
        if (!id || api.open(id) === false || !G.ui.isOpen('dialogue')) { then(); return; }
        const off = G.events.on('dialogue:close', () => { off?.(); then(); });
      },
      get isOpen() { return G.ui.isOpen('dialogue'); },
      get npcId() { return api.npcId; },
      get line() { return api.full; },
      get page() { return api.idx + 1; },
      get totalPages() { return api.lines.length; },
      advance: () => api.advance(),
      get panel() { return api; },
      prev: () => api.prev(),
      goto: (page) => api._show(page - 1),
      options: () => api._options().map((o) => ({ id: o.id, label: o.label })),
      choose: (id) => { const o = api._options().find((x) => x.id === id); if (o && !o.off) { o.run(); return true; } return false; },
    };
  }

  open(npcId, o = {}) {
    this._openT = 0;
    if (!this._art) { this._art = true; const R = document.documentElement.style; R.setProperty('--jr-paper', `url(${parchmentURL()})`); R.setProperty('--jr-deckle', `url(${deckleURL()})`); }
    const meta = NPCS[npcId];
    if (!meta) return false;
    if (this.npc && this.npc !== o.npc) {
      this.npc.talking = false;
      this.npc.resumeRoutine?.();
    }
    this._script = null;
    this.npcId = npcId;
    this.npc = o.npc || G.npcs?.get?.(npcId) || null;
    if (this.npc) this.npc.talking = true;
    this.nameEl.textContent = meta.name;
    this.titleEl.textContent = meta.title || '';
    drawPortrait(this.portrait, npcId, meta, CREST[npcId]);
    this.el.classList.toggle('tell', npcId === 'sagaTell');
    this._deals = [];
    // lines for the quest state the hero walked up with; talking may turn in / hand out quests (G.quests listens to
    // dialogue:open) — the lines of the new state follow the greeting (e.g. Oda's introduction, then her briefing)
    this._loadLines();
    const before = this.lines.slice();
    // Quests, die bei diesem Gespräch abgegeben werden: dann nicht erst die alte Aufgabe wiederholen, sondern gleich
    // mit dem Abschlusstext beginnen und danach die Zeilen des neuen Stands zeigen
    let turning = [];
    try { turning = (G.quests?.forNpc?.(npcId)?.ready || []).slice(); } catch (e) { turning = []; }
    const known = new Map(QUESTS.map((q) => [q.id, questState(q.id)]));
    G.events.emit('dialogue:open', { id: npcId });
    this._note(known);
    this._loadLines();
    const finished = turning.filter((q) => questState(q.id) === 'done');
    if (finished.length) {
      const ct = finished.map((q) => G.t?.(`quests.${q.id}.completeText`) || q.completeText).filter(Boolean);
      this.lines = [...ct, ...this.lines.filter((l) => !ct.includes(l))];
      this._show(0);
    } else if (this.lines.join('|') !== before.join('|')) { this.lines = before.concat(this.lines.filter((l) => !before.includes(l))); this._show(0); }
    const sc = o.script || meta.script?.() || (!finished.length && (G.packs?.scriptFor(npcId) || G.sagas?.scriptFor?.(npcId)));
    if (sc) this.script(sc);
    G.ui.open('dialogue');
    document.getElementById('ui')?.classList.add('dialogue-open');
    // lean the camera in a little while talking (restored on close unless the player zoomed meanwhile)
    const cam = G.cam;
    if (cam && cam.setZoom && this._zoomFrom == null) { this._zoomFrom = cam.zoomTarget; cam.setZoom(cam.zoomTarget - 3); this._zoomSet = cam.zoomTarget; }
    this._renderSocialRibbon();
    this._renderOptions();
    return true;
  }

  /** Render the Arcane Relationship Ribbon & Daily Social Actions for Hallstein residents. */
  _renderSocialRibbon() {
    this.giftTrayEl.classList.add('hidden');
    this.giftTrayEl.innerHTML = '';
    const id = this.npcId;
    const isResident = !!(id && (this.npc?.ai || NPC_PERSONALITIES[id]));
    if (!isResident || this._script) {
      this.socialEl.classList.add('hidden');
      return;
    }

    const info = npcDialogue.getDialogueGreetingAddon(id);
    const { rank, bond, topMemory, habit } = info;
    const canGift = npcSocial.canGiftToday(id);
    const day = G.clock?.day || 1;
    const canChat = bond.lastChatDay !== day;

    this.socialEl.classList.remove('hidden');
    this.socialEl.innerHTML = '';

    const rankPill = el('span', {
      class: 'dlg-rank-pill',
      style: { '--rk-col': rank.color },
      title: rank.perk,
      text: `✦ ${rank.label}`,
    });

    const mkMeter = (label, val, cls) => el('span', { class: `dlg-meter ${cls}`, title: `${label}: ${val}` },
      el('em', { text: label }),
      el('i', {}, el('b', { style: { width: `${Math.max(0, Math.min(100, val))}%` } }))
    );
    const affPct = Math.round(((bond.affinity + 100) / 200) * 100);
    const meters = el('div', { class: 'dlg-meters' },
      mkMeter('Band', affPct, 'aff'),
      mkMeter('Vertrauen', bond.trust, 'trs'),
      mkMeter('Respekt', bond.respect, 'rsp')
    );

    const memQuote = topMemory?.text
      ? `Erinnerung: „${topMemory.text}“`
      : `Angewohnheit: ${habit}`;
    const memEl = el('div', { class: 'dlg-mem-line', text: memQuote });

    const chatBtn = el('button', {
      type: 'button',
      class: `dlg-soc-btn${canChat ? '' : ' used'}`,
      disabled: !canChat,
      title: canChat ? 'Über Hallstein & Neuigkeiten plaudern (1× täglich)' : 'Heute bereits ausführlich geplaudert',
      text: canChat ? 'Plaudern' : 'Geplaudert',
      onclick: (e) => {
        e.stopPropagation();
        const b = npcSocial.getPlayerBond(id);
        b.lastChatDay = G.clock?.day || 1;
        npcSocial.adjustPlayerBond(id, { affinity: 4, trust: 3, respect: 1 });
        npcMemory.remember(id, {
          type: 'friendly_chat',
          subject: 'player',
          sentiment: 0.6,
          weight: 3,
          text: 'Hatte ein warmherziges Gespräch über das Leben in Hallstein.',
          tags: ['player', 'social'],
        });
        const topGossip = npcMemory.getTop(id, { tag: 'gossip', maxAgeDays: 5 });
        const reply = topGossip
          ? `„Übrigens, hast du schon mitbekommen? ${topGossip.text} Schön, dass du dir Zeit für ein Wort nimmst.“`
          : `„${habit} Es tut gut, wenn jemand wie du Anteil an unserem Alltag nimmt.“`;
        this.lines = [reply];
        this._show(0);
        G.uiEffects?.burst?.(chatBtn, 'gold', 6);
        this._renderSocialRibbon();
      },
    });

    const giftBtn = el('button', {
      type: 'button',
      class: `dlg-soc-btn gift${canGift ? '' : ' used'}`,
      disabled: !canGift,
      title: canGift ? 'Eine kleine Aufmerksamkeit überreichen (1× täglich)' : 'Heute bereits beschenkt',
      text: canGift ? 'Gabe' : 'Beschenkt',
      onclick: (e) => {
        e.stopPropagation();
        this._toggleGiftTray();
      },
    });

    const topRow = el('div', { class: 'dlg-soc-top' },
      rankPill,
      meters,
      el('div', { class: 'dlg-soc-acts' }, chatBtn, giftBtn)
    );
    this.socialEl.append(topRow, memEl);
  }

  _toggleGiftTray() {
    if (!this.giftTrayEl.classList.contains('hidden')) {
      this.giftTrayEl.classList.add('hidden');
      return;
    }
    const id = this.npcId;
    const pers = getPersonality(id);
    this.giftTrayEl.innerHTML = '';
    for (const gift of Object.values(GIFT_CATALOG)) {
      const btn = el('button', {
        type: 'button',
        class: 'dlg-gift-card',
        title: gift.desc,
        onclick: (e) => {
          e.stopPropagation();
          const res = npcSocial.giveGift(id, gift.id, pers.lovedGifts || [], pers.likedGifts || []);
          if (!res.ok) {
            G.ui?.toast?.(res.reason, 2.5);
            G.audio?.play?.('ui_error');
            return;
          }
          this.lines = [res.reaction];
          this._show(0);
          G.uiEffects?.burst?.(this.socialEl, res.isLoved ? 'arcane' : 'gold', res.isLoved ? 12 : 7);
          this._renderSocialRibbon();
        },
      },
        el('b', { text: gift.label }),
        el('span', { text: `${gift.costGold} Gold` })
      );
      this.giftTrayEl.appendChild(btn);
    }
    this.giftTrayEl.classList.remove('hidden');
  }

  /** Was das Gespräch an Aufgaben bewegt hat: für den Zettel auf der letzten Seite. */
  _note(known) {
    for (const q of QUESTS) {
      const st = questState(q.id), was = known.get(q.id);
      if (st === was || this._deals.some((d) => d.q === q && d.st === st)) continue;
      if (st === 'done' || (st === 'active' && q.giver === this.npcId)) this._deals.push({ q, st });
    }
    this._renderDeals();
  }
  _renderDeals() {
    const last = this.idx >= this.lines.length - 1 && !this._script;
    this.dealEl.replaceChildren(...(last ? this._deals || [] : []).map(({ q, st }) => {
      const o = st === 'active' ? G.quests?.objective?.(q.id) : null;
      return el('div', { class: `dlg-deal ${st}` }, el('div', { class: 'tx' },
        el('em', { text: st === 'done' ? T('deal_done', 'Vollendet') : T('deal_new', 'Neue Aufgabe') }), el('b', { text: getLocalizedQuestTitle(q) }),
        o ? el('span', { text: G.t?.(`quests.${q.id}.objectives.${o.id}`) || o.text }) : null), rewardCards(q.rewards));
    }));
  }

  /** Geschriebene Szene zeigen (siehe Kopf). */
  script(s) {
    const list = (s.pages || []).filter(Boolean);
    if (!list.length) { this.close(); return; }
    this._script = s;
    this.lines = list;
    this._readAll = false;
    this._openT = 0;
    this._show(0);
    this._renderOptions();
  }

  close() { G.ui.close('dialogue'); }

  _onClose() {
    document.getElementById('ui')?.classList.remove('dialogue-open');
    const cam = G.cam;
    if (cam && this._zoomFrom != null) { if (Math.abs(cam.zoomTarget - this._zoomSet) < 0.01) cam.setZoom(this._zoomFrom); this._zoomFrom = null; }
    if (this.npc) {
      this.npc.talking = false;
      this.npc.resumeRoutine?.();
    }
    const id = this.npcId;
    if (this._script) { this._script = null; this.npc = null; G.events.emit('dialogue:close', { id }); return; }
    if (id && this._readAll === false && this.lines.length && this.idx >= this.lines.length - 1 && this.shown >= this.full.length) this._finished();
    this.npc = null;
    G.events.emit('dialogue:close', { id });
  }

  _loadLines() {
    const states = {};
    for (const q of QUESTS) states[q.id] = questState(q.id);
    this._sig = JSON.stringify(states) + (G.sagas?.sig || 0) + '/' + (G.packs?.sig || 0);
    this.lines = [...pickDialogue(this.npcId, states), ...(G.packs?.echoes(this.npcId) || [])];
    if (!this.lines.length) this.lines = ['…'];
    this._readAll = false;
    this._show(0);
  }

  _show(i) {
    this.idx = Math.max(0, Math.min(this.lines.length - 1, i));
    this.full = this.lines[this.idx];
    this.shown = 0;
    this.lineEl.textContent = '';
    this.moreEl.style.visibility = 'hidden';
    
    // Update pagination indicator and buttons
    const total = this.lines.length;
    this.pageIndicator.replaceChildren(...(total > 1 ? this.lines.map((_, k) => el('i', { class: k < this.idx ? 'done' : k === this.idx ? 'cur' : '' })) : []));
    this.pageIndicator.title = T('page', `${this.idx + 1} / ${total}`, { n: this.idx + 1, of: total });
    this._renderDeals?.();
    if (this.prevBtn) {
      this.prevBtn.style.visibility = total > 1 ? 'visible' : 'hidden';
      this.prevBtn.disabled = this.idx <= 0;
      this.prevBtn.classList.toggle('disabled', this.idx <= 0);
    }
    if (this.nextBtn) {
      this.nextBtn.style.visibility = total > 1 ? 'visible' : 'hidden';
      this.nextBtn.disabled = this.idx >= total - 1;
      this.nextBtn.classList.toggle('disabled', this.idx >= total - 1);
    }
    if (this.pageControls) {
      this.pageControls.style.display = total > 1 ? 'inline-flex' : 'none';
    }

    if (this.idx > 0) G.audio?.play?.('ui_dialogue');
    if (this.npc && this.idx > 0) G.audio?.play?.('world_npc_talk', { x: this.npc.pos.x, z: this.npc.pos.z, vol: 0.7 });
  }

  /** Step backwards one dialogue page */
  prev() {
    if (this.idx > 0) {
      this._show(this.idx - 1);
      // Immediately display full text on previous pages
      this.shown = this.full.length;
      this.lineEl.textContent = this.full;
      this.moreEl.style.visibility = 'visible';
    }
  }

  /** Click on the text or next: finish typewriter, else next line (wraps around after the last one). */
  advance() {
    if (this.shown < this.full.length) { this.shown = this.full.length; this.lineEl.textContent = this.full; this._typed(); return; }
    if (this.idx < this.lines.length - 1) this._show(this.idx + 1);
    else if (!this._script) this._show(0);
  }

  _typed() {
    this.moreEl.style.visibility = 'visible';
    if (this.idx >= this.lines.length - 1 && !this._readAll) this._finished();
  }

  _finished() {
    this._readAll = true;
    if (this._script) {
      const s = this._script;
      this._renderOptions();
      if (s.onRead) { const f = s.onRead; s.onRead = null; f(); }
      return;
    }
    const known = new Map(QUESTS.map((q) => [q.id, questState(q.id)]));
    G.events.emit('npc:talk', { id: this.npcId });
    this._note(known);
    // a talk objective may have just completed: refresh the quest options
    setTimeout(() => { if (G.ui.isOpen('dialogue')) this._renderOptions(); }, 0);
  }

  // ------------------------------------------------------------------------------------------ options
  _options() {
    const id = this.npcId, out = [];
    if (this._script) {
      const s = this._script;
      if (!this._readAll) out.push({ id: 'more', label: G.t?.('dialogue.more') || 'Weiter', cls: '', run: () => this.advance() });
      else if (s.choices?.length) for (const c of s.choices) out.push({ id: c.id, label: c.label, title: c.title, cls: c.off ? 'choice off' : 'choice', off: c.off, run: () => c.run(this) });
      else out.push({ id: 'bye', label: G.t?.('dialogue.close') || 'Schließen', cls: 'bye', run: () => this.close() });
      return out;
    }
    for (const o of [...(G.packs?.optionsFor(id) || []), ...(G.sagas?.optionsFor?.(id) || [])]) out.push({ id: o.id, label: o.label, title: o.title, cls: 'quest', run: () => o.run(this) });
    out.push({ id: 'talk', label: G.t?.('dialogue.talk') || 'Talk', cls: '', run: () => this.advance() });
    const Q = G.quests;
    const qPrefix = G.t?.('dialogue.quest_prefix') || 'Quest';
    const repPrefix = G.t?.('dialogue.report_prefix') || 'Report';
    for (const q of QUESTS) {
      if (q.pack) continue;
      const st = questState(q.id);
      const qTitle = getLocalizedQuestTitle(q);
      if (q.giver === id && st === 'available') {
        out.push({ id: 'accept:' + q.id, label: `${qPrefix}: ${qTitle}`, cls: 'quest', title: getLocalizedQuestSummary(q), run: () => this._quest('accept', q) });
      } else if (q.turnIn === id && st === 'active' && Q && typeof Q.ready === 'function' && Q.ready(q.id) && Q.objective?.(q.id)?.target === id) {
        out.push({ id: 'turnin:' + q.id, label: `${repPrefix}: ${qTitle}`, cls: 'quest', title: getLocalizedQuestComplete(q), run: () => this._quest('turnIn', q) });
      } else if (q.giver === id && st === 'active') {
        // ask about the task again: the briefing + the current objective, and track it on the HUD / map
        out.push({ id: 'ask:' + q.id, label: `${qPrefix}: ${qTitle}`, cls: 'quest', title: getLocalizedQuestSummary(q), run: () => this._quest('ask', q) });
      }
    }
    for (const [sid, defaultLabel] of SERVICES[id] || NPCS[id]?.services || []) {
      const label = G.t?.(`dialogue.${sid}`) || defaultLabel;
      out.push({ id: sid, label, cls: 'service', run: () => this._service(sid) });
    }
    out.push({ id: 'bye', label: G.t?.('dialogue.farewell') || 'Farewell', cls: 'bye', run: () => this.close() });
    return out;
  }

  _renderOptions() {
    this.optsEl.textContent = '';
    for (const o of this._options()) {
      const g = /^turnin/.test(o.id) ? 'report' : /^(accept|ask|saga|pack)/.test(o.id) ? 'quest' : /^to\d|^map/.test(o.id) ? 'travel' : { talk: 'talk', more: 'more', bye: 'bye', trade: 'trade', gamble: 'gamble', blacksmith: 'blacksmith', heal: 'heal', rest: 'rest' }[o.id];
      const b = el('button', { class: `dlg-opt ${o.cls}`, disabled: !!o.off, dataset: { opt: o.id }, onclick: (e) => { e.stopPropagation(); o.run(); } }, g ? glyph(g) : el('i', { class: 'kn' }), el('span', { text: o.label.replace(/^! /, '') }));
      if (o.title) b.title = o.title;
      this.optsEl.appendChild(b);
    }
  }

  _quest(kind, q) {
    const Q = G.quests;
    if (!Q) return;
    if (kind === 'ask') {
      const o = typeof Q.objective === 'function' ? Q.objective(q.id) : null;
      try { Q.track?.(q.id); } catch (e) { /* tracking is optional */ }
      this._loadLines();
      const task = `${getLocalizedQuestTitle(q)}: ${o ? G.t?.(`quests.${q.id}.objectives.${o.id}`) || o.text : getLocalizedQuestSummary(q)}.`;
      if (!this.lines.includes(task)) this.lines = [...this.lines, task];
      this._readAll = true;
      this._show(0);
      this._renderOptions();
      return;
    }
    const known = new Map(QUESTS.map((x) => [x.id, questState(x.id)]));
    try {
      if (kind === 'accept') {
        if (typeof Q.accept === 'function') Q.accept(q.id);
        else if (typeof Q.start === 'function') Q.start(q.id);
        else if (typeof Q.activate === 'function') Q.activate(q.id);
      } else if (typeof Q.turnIn === 'function') Q.turnIn(this.npcId);
      else if (typeof Q.progress === 'function') Q.progress(q.id, 'report');
    } catch (e) { console.error('[dialogue] quest', kind, q.id, e); }
    G.events.emit('dialogue:quest', { id: this.npcId, quest: q.id, kind });
    // new quest state → new lines (e.g. the briefing for the quest just taken)
    this._note(known);
    this._loadLines();
    this._renderOptions();
  }

  _service(sid) {
    const ui = G.ui;
    const has = (p) => ui.panels && ui.panels.has(p);
    const open = (p, arg) => { this.close(); ui.open(p, arg); };
    if (sid === 'trade') { if (has('merchant')) return open('merchant', { tab: 'buy' }); }
    else if (sid === 'gamble') { if (has('gamble')) return open('gamble'); if (has('merchant')) return open('merchant', { tab: 'gamble' }); }
    else if (sid === 'blacksmith') { if (has('blacksmith')) return open('blacksmith'); }
    else if (sid === 'rest') {
      // Rast im Gasthaus: Leben und Ressource voll, kostenlos
      const p = G.player;
      if (p) {
        p.hp = p.maxHp;
        if (p.resourceMax) p.resource = p.resourceMax;
        G.fx?.burst?.('heal', p.pos.x, 1, p.pos.z, { count: 18 });
        G.audio?.play?.('player_heal', { x: p.pos.x, z: p.pos.z });
        G.events.emit('player:healed', { amount: p.maxHp, source: 'inn' });
      }
      const t = G.t?.('dialogue.rest_done');
      this.lineEl.textContent = this.full = t && t !== 'dialogue.rest_done' ? t : 'Ein Becher Warmes, eine Stunde Ruhe. Du fühlst dich wieder wie du selbst.';
      this.shown = this.full.length;
      return;
    }
    else if (sid === 'heal') {
      if (has('healer')) return open('healer');
      if (G.economy && typeof G.economy.heal === 'function') { G.economy.heal(); this.lineEl.textContent = this.full = T('healed', 'So. Das Welken hat jetzt weniger von dir.'); this.shown = this.full.length; return; }
      // no healer screen yet: Sister Oda still mends wounds (free), so the service always works
      const p = G.player;
      if (p) {
        p.hp = p.maxHp;
        G.fx?.burst?.('heal', p.pos.x, 1, p.pos.z, { count: 24 });
        G.audio?.play?.('player_heal', { x: p.pos.x, z: p.pos.z });
        G.events.emit('player:healed', { amount: p.maxHp, source: 'healer' });
      }
      this.lineEl.textContent = this.full = T('healed', 'So. Das Welken hat jetzt weniger von dir.');
      this.shown = this.full.length;
      return;
    }
    // the economy screens are not registered in this build: say so instead of failing silently
    const msg = T('not_now', 'Gerade nicht. Komm später wieder.');
    ui.toast?.(msg, 3);
  }

  // ------------------------------------------------------------------------------------------ frame
  update(rdt) {
    if (!this.npcId) return;
    // Tastatur: Leertaste / Enter / Interaktionstaste blättern weiter, auf der letzten Seite schließen sie
    this._openT = (this._openT || 0) + rdt;
    const inp = G.input;
    if (inp && this._openT > 0.25 && (inp.keyPressed('Space') || inp.keyPressed('Enter') || inp.pressed('interact'))) {
      inp.consume('dodge'); inp.consume('interact');
      const last = this.idx >= this.lines.length - 1 && this.shown >= this.full.length;
      if (last && this._script?.choices?.length) return;   // eine Wahl trifft man mit einem Klick, nicht aus Versehen
      if (last) { this.close(); return; }
      this.advance();
    }
    if (this.shown < this.full.length) {
      this.shown = Math.min(this.full.length, this.shown + rdt * 55);
      this.lineEl.textContent = this.full.slice(0, Math.floor(this.shown));
      if (this.shown >= this.full.length) this._typed();
    }
    // quest progress changed while talking (e.g. a talk objective completed): refresh the options
    this._refreshT = (this._refreshT || 0) - rdt;
    if (this._refreshT <= 0) {
      this._refreshT = 0.5;
      const states = {};
      for (const q of QUESTS) states[q.id] = questState(q.id);
      const sig = JSON.stringify(states) + (G.sagas?.sig || 0) + '/' + (G.packs?.sig || 0);
      if (sig !== this._sig) { this._sig = sig; this._renderOptions(); }
    }
    // walking away ends the conversation
    const p = G.player, n = this.npc;
    if (p && n && Math.hypot(p.pos.x - n.pos.x, p.pos.z - n.pos.z) > 6) this.close();
    if (G.state === 'dead' || G.state === 'menu') this.close();
  }
}

export function installDialogue() {
  const d = new DialoguePanel();
  d.init();
  return d;
}
