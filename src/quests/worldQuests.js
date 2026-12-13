// Quest world objects in the Grey Fields (Brief #93, DESIGN §10):
//  * Wren — Tobin's daughter hides (cowering) in the ruined Marrow farmhouse (npcWren.glb, AnimationMixer). Using her
//    → "found" (Talk/Wave + subtitles), flags.wrenFound / flags.wrenRescued, then she RUNS home along a nav path to the
//    Emberwatch gate and disappears there (the town shows her next to Tobin once flags.wrenRescued is set).
//  * The Weeping Shrine — a cursed stone in the graveyard weeping blood. Using it → 3 waves of the thirsting dead rise
//    around it (G.monsters.spawnPack, emerge); each cleared wave advances 'survive shrineWaves'; after the third the
//    shrine is cleansed (flags.shrineCleansed, visual change, a small cache of loot). Leaving / dying resets the waves.
// Interaction through G.interact (worldsys) when present; fallback: walk up to the object (dwell 0.5 s).
import * as THREE from 'three';
import { G } from '../core/G.js';
import { loadNpcFigure } from '../npcs/index.js';
import { spawnGateHorde } from '../world/spawns.js';
import { Rng } from '../core/rng.js';
import { QUEST_ITEMS } from '../data/text/quests.js';
import { Act2 } from './act2.js?v=10';

const SHRINE_POS = { x: -61, z: -60 };      // graveyard path crossing (greyfields zone 'graveyard')
const GATE = { x: 27.5, z: 118.5 };          // Emberwatch gate (greyfields entrance 'town')
const WREN_LINES_FOUND = [
  'Ilka: "You\'re not a witherling... You\'re not a witherling! Papa sent you, didn\'t he?"',
  'Ilka: "I\'ll run home. I know every fence between here and the gate — they won\'t catch me!"',
];
const WAVES = [
  { mix: [['ghoul', 14]], text: 'The stone weeps blood. The thirsting dead claw out of the graves!' },
  { mix: [['ghoul', 12], ['archer', 4], ['bloater', 1]], text: 'Wave 2 of 3 — more of them, drawn by the blood.' },
  { mix: [['ghoul', 12], ['knight', 3], ['archer', 3]], text: 'Wave 3 of 3 — the oldest dead answer the shrine.', champion: true },
];

export class WorldQuests {
  constructor(quests) {
    this.q = quests;
    this.area = null;
    this.wren = null;
    this.shrine = null;
    this.rescues = new Map();
    this.handles = [];
    this.cinderGroup = null;
    this.cinderLight = null;
    this.cinderHandle = null;
    this.cattleAnimals = [];
    this.bountyWolves = [];
    this.skullGroup = null;
    this.skullHandle = null;
    this._v = new THREE.Vector3();
    this.act2 = new Act2(this);   // Akt II: Inschriften der Erbauer, Kreuz der Ströme (quests/act2.js)
    G.ui?.overlay?.add?.((ctx) => this._drawSpeech(ctx), 8);
    // Prolog: alle Sätze Aleits gelesen → Abschied
    G.events?.on?.('npc:talk', (p) => {
      const id = p?.id || p?.npcId;
      if (id === 'aleit') this._aleitFarewell();
      else if (id === 'wanderer' || id === 'wandererStation' || id === 'wandererCrossing') this._wandererLeave(id);
      else if (id === 'vaelith') this.act2.unbound.spoken();
    });
    // Taktgeber besiegt: der Wanderer tritt kurz danach neben die verstummte Glocke
    G.events?.on?.('boss:defeated', (e) => {
      if (!e || (e.id !== 'bellWarden' && e.boss !== 'bellWarden') || this.area !== 'belltower') return;
      setTimeout(() => {
        if (this.area !== 'belltower' || this.wanderer) return;
        this._spawnWanderer('belltower').then(() => {
          if (this.wanderer) G.fx?.column?.(this.wanderer.pos.x, this.wanderer.pos.z, { color: 0xbfe4ff, height: 6, dur: 0.9, radius: 0.6 });
        }).catch((err) => console.error('[quests] wanderer', err));
      }, 7000);
    });
    G.events?.on?.('quest:accepted', (p) => {
      if (p?.questId === 'lostLivestock' && this.area === 'greyfields') {
        this._spawnLostCattle();
      }
      if (p?.questId === 'theAshHarvest' && this.area === 'greyfields') {
        try { this._buildAncientSeeds(); } catch (e) {}
      }
      if (p?.questId === 'bounty_wolves_hunger' && this.area === 'greyfields') {
        try { this._spawnWolfBounty(); } catch (e) {}
      }
    });
  }

  /** Subtitle speech lines float over the speakers' heads while they speak. */
  _drawSpeech(ctx) {
    if (G.state !== 'playing') return;
    const speakers = [this.wren, ...this.rescues.values()].filter((s) => s && s.say && s.say.t > 0);
    for (const w of speakers) {
      const v = this._v.set(w.x, 1.75, w.z).project(G.camera);
      if (v.z > 1) continue;
      const x = (v.x * 0.5 + 0.5) * window.innerWidth, y = (-v.y * 0.5 + 0.5) * window.innerHeight;
      const a = Math.min(1, w.say.t * 2, (w.say.dur - w.say.t) * 4 + 0.2);
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.font = 'italic 15px "Palatino Linotype", Palatino, Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      const words = w.say.text.split(' '), lines = [];
      let cur = '';
      for (const wd of words) { const t = cur ? cur + ' ' + wd : wd; if (ctx.measureText(t).width > 300 && cur) { lines.push(cur); cur = wd; } else cur = t; }
      if (cur) lines.push(cur);
      const lh = 19, wMax = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 24, hBox = lines.length * lh + 12;
      const W = window.innerWidth;
      const cx = Math.max(wMax / 2 + 10, Math.min(W - wMax / 2 - 10, x)), cy = Math.max(hBox + 18, y);
      ctx.fillStyle = 'rgba(8,8,10,0.72)';
      ctx.strokeStyle = 'rgba(224,96,74,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.rect(cx - wMax / 2, cy - hBox - 8, wMax, hBox); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f1e4c6';
      lines.forEach((l, i) => ctx.fillText(l, cx, cy - hBox - 8 + 6 + (i + 1) * lh - 2));
      ctx.restore();
    }
  }

  _say(text, dur = 4) { if (this.wren) this.wren.say = { text, t: dur, dur }; }

  enter(id, level) {
    this.exit();
    this.area = id;
    this._hordeArmed = false;
    this._spawnWanderer(id).catch((e) => console.error('[quests] wanderer', e));
    this.act2.enter(id, level);
    if (id !== 'greyfields') return;
    if (this.q.state('aleitsHint') !== 'done') this._spawnAleit().catch((e) => console.error('[quests] aleit', e));
    try { this._buildShrine(); } catch (e) { console.error('[quests] shrine', e); }
    const st = this.q.state('lostInGrey');
    // Gerettete/gesuchte Figuren erst, wenn ihre Quest angenommen ist (vorher stehen sie nicht schon draußen herum)
    if (st === 'active' && !this.q.flag('wrenFound')) this._spawnWren().catch((e) => console.error('[quests] wren', e));

    const stVoran = this.q.state('trappedInTheCrypt');
    if (stVoran === 'active' && !this.q.flag('voranFound')) {
      this._spawnRescueNpc('voran', 'npcSmith', { x: -44, z: -52 }, 'Meister Voran', [
        'Voran: "Die Welklinge hatten mich umzingelt! Ich danke dir, Wanderer!"',
        'Voran: "Ich nehme mein Werkzeug und eile nach Hallstein zur Steinmetzgilde!"',
      ]).catch(() => {});
    }

    const stLyra = this.q.state('theForgottenGreenhouse');
    if (stLyra === 'active' && !this.q.flag('lyraFound')) {
      this._spawnRescueNpc('lyra', 'npcHealer', { x: 38, z: -46 }, 'Lyra Nachtschatten', [
        'Lyra: "Meine seltenen Sporen sind gerettet! Du kommst aus Hallstein, nicht wahr?"',
        'Lyra: "Ich eile nach Hallstein! Ich bringe die Keime direkt in den Druiden-Hain!"',
      ]).catch(() => {});
    }

    const stTheron = this.q.state('theIronHound');
    if (stTheron === 'active' && !this.q.flag('theronFound')) {
      this._spawnRescueNpc('theron', 'npcCaptain', { x: -55, z: -35 }, 'Theron Eisenfaust', [
        'Theron: "Ha! Ein tapferer Kämpfer! Diese Glutbestien hier draußen sind wild, aber zähmbar!"',
        'Theron: "Wir sehen uns an den Stallungen in Hallstein. Wir züchten Reittiere von wahrer Größe!"',
      ]).catch(() => {});
    }

    // Spawn ancient seeds on Holloway farm if theAshHarvest quest is active
    if (this.q.state('theAshHarvest') === 'active' && !this.q.flag('ancientSeedsCollected')) {
      try { this._buildAncientSeeds(); } catch (e) { console.error('[quests] ancientSeeds', e); }
    }

    // Spawn lost cattle if lostLivestock quest is active
    if (this.q.state('lostLivestock') === 'active') {
      try { this._spawnLostCattle(); } catch (e) { console.error('[quests] lostCattle', e); }
    }

    // Spawn Alpha wolf bounty pack if bounty_wolves_hunger quest is active
    if (this.q.state('bounty_wolves_hunger') === 'active' && !this.q.flag('alphaAshWolfSlain')) {
      try { this._spawnWolfBounty(); } catch (e) { console.error('[quests] wolfBounty', e); }
    } else if (this.q.state('bounty_wolves_hunger') === 'active' && this.q.flag('alphaAshWolfSlain') && !this.q.flag('alphaWolfSkullCollected')) {
      try { this._buildWolfSkull(-68, 22); } catch (e) { console.error('[quests] wolfSkull', e); }
    }
  }

  exit() {
    this.act2?.exit();
    this.aleit = null;
    this.wanderer = null; this._wandererGone = 0;
    for (const h of this.handles) { try { h?.remove?.(); } catch (e) { /* worldsys handle */ } }
    this.handles = [];
    if (this.shrine && this.shrine.waveActive) this._failWaves(true);
    // remove + free our own objects (GLB geometry of Wren is shared and skipped by disposeObject)
    if (this.wren) { this.wren.mixer?.stopAllAction(); this.wren.root.parent?.remove(this.wren.root); G.assets?.disposeObject?.(this.wren.root); }
    if (this.shrine) { if (this.shrine.light) { try { this.shrine.light.remove?.(); } catch (e) { /* light pool cleared */ } } this.shrine.group.parent?.remove(this.shrine.group); G.assets?.disposeObject?.(this.shrine.group); }
    if (this.cinderLight) { try { this.cinderLight.remove?.(); } catch (e) {} this.cinderLight = null; }
    if (this.cinderGroup) { this.cinderGroup.parent?.remove(this.cinderGroup); G.assets?.disposeObject?.(this.cinderGroup); this.cinderGroup = null; }
    this.cinderHandle = null;
    if (this.seedsGroup) { this.seedsGroup.parent?.remove(this.seedsGroup); this.seedsGroup = null; }
    this.seedsHandle = null;
    for (const [id, rec] of this.rescues) {
      rec.mixer?.stopAllAction?.();
      rec.root?.parent?.remove?.(rec.root);
      G.assets?.disposeObject?.(rec.root);
    }
    this.rescues.clear();
    if (this.cattleAnimals) {
      for (const a of this.cattleAnimals) {
        if (a && a.alive && a.isQuestTarget) {
          try { a.destroy?.(); } catch (e) {}
        }
      }
      this.cattleAnimals = [];
    }
    if (this.bountyWolves) {
      for (const w of this.bountyWolves) {
        if (w && w.actor) G.spatial?.remove?.(w.actor);
        if (w && w.animal) { try { w.animal.destroy?.(); } catch (e) {} }
      }
      this.bountyWolves = [];
    }
    if (this.skullHandle) { try { this.skullHandle.remove(); } catch (e) {} this.skullHandle = null; }
    if (this.skullGroup) { this.skullGroup.parent?.remove(this.skullGroup); this.skullGroup = null; }
    this.wren = null; this.shrine = null; this.area = null;
  }

  handlesTarget(target) {
    if (this.act2.handles(target)) return true;
    return [
      'weepingShrine', 'pureCinder', 'wren', 'marrowFarm',
      'cryptRuins', 'voran', 'greenhouse', 'lyra', 'theron',
      'ancientSeeds', 'lostCow',
      'alphaWolfDen', 'alphaAshWolf', 'alphaWolfSkull',
    ].includes(target);
  }

  /** Position of a quest world object (markers). */
  locate(target) {
    if (this.act2.handles(target)) return this.act2.locate(target);
    if (target === 'alphaWolfDen' || target === 'alphaAshWolf' || target === 'alphaWolfSkull') {
      if (this.q.state('bounty_wolves_hunger') === 'done') return null;
      if (this.q.flag('alphaWolfSkullCollected')) return null;
      if (this.skullGroup) return { x: this.skullGroup.position.x, z: this.skullGroup.position.z, r: 4, label: 'Schädel des Alpha-Wolfs' };
      const alpha = this.bountyWolves?.find((w) => w.isAlpha && w.actor?.alive);
      if (alpha && alpha.animal?.pos) return { x: alpha.animal.pos.x, z: alpha.animal.pos.z, r: 6, label: 'Alpha-Glutwolf' };
      return { x: -68, z: 22, r: 8, label: 'Lager des Alpha-Wolfs' };
    }
    if (target === 'ancientSeeds') {
      if (this.q.flag('ancientSeedsCollected') || this.q.state('theAshHarvest') === 'done') return null;
      return { x: 42.0, z: 58.0, r: 4.5, label: 'Uraltes Saatgut' };
    }
    if (target === 'wren') {
      if (this.q.flag('wrenFound') || this.q.flag('wrenRescued') || this.q.state('lostInGrey') === 'done') return null;
      if (this.wren && this.wren.state === 'hiding') return { x: this.wren.x, z: this.wren.z, r: 4, label: 'Ilka' };
      return null;
    }
    if (target === 'marrowFarm') {
      if (this.q.state('theAshHarvest') === 'active' && !this.q.flag('ancientSeedsCollected')) {
        return { x: 42.0, z: 58.0, r: 4.5, label: 'Holloway-Farm (Saatgut)' };
      }
      if (this.q.state('lostInGrey') !== 'done' && !this.q.flag('wrenFound')) {
        if (this.wren && this.wren.state === 'hiding') return { x: this.wren.x, z: this.wren.z, r: 4, label: 'Ilka' };
        return { x: 42.0, z: 58.0, r: 4.5, label: 'Marrow-Farm' };
      }
      return null;
    }
    if (target === 'lostCow') {
      if (this.q.state('lostLivestock') === 'done') return null;
      const cattleSpots = [
        { x: 28.0, z: 78.0, label: 'Verirrte Milchkuh' },
        { x: -48.0, z: 82.0, label: 'Entlaufenes Wollschaf' },
        { x: 62.0, z: 72.0, label: 'Verängstigtes Jungrind' },
      ];
      const p = G.player?.pos;
      let best = null, bestDist = 1e9;
      for (let i = 0; i < cattleSpots.length; i++) {
        if (!this.q.flag(`lostCattleRescued_${i}`)) {
          const sp = cattleSpots[i];
          const animal = this.cattleAnimals?.[i];
          const pos = (animal && animal.alive && animal.pos) ? animal.pos : sp;
          const d = p ? Math.hypot(pos.x - p.x, pos.z - p.z) : 0;
          if (d < bestDist) {
            bestDist = d;
            best = { x: pos.x, z: pos.z, r: 5.5, label: sp.label };
          }
        }
      }
      return best;
    }
    if (target === 'pureCinder') {
      if (this.q.flag('pureCinderCollected') || this.q.state('kindleTheFlame') === 'done') return null;
      return { x: this.shrine ? this.shrine.x : -61, z: (this.shrine ? this.shrine.z : -60) + 0.55, r: 2.5, label: 'Reiner Glutstein' };
    }
    if (target === 'weepingShrine') {
      if (this.shrine) return { x: this.shrine.x, z: this.shrine.z, r: 3, label: 'The Weeping Shrine' };
      return { x: -61, z: -60, r: 3, label: 'The Weeping Shrine' };
    }
    if (target === 'cryptRuins' || target === 'voran') {
      if (this.q.flag('voranFound') || this.q.flag('voranRescued') || this.q.state('trappedInTheCrypt') === 'done') return null;
      const rec = this.rescues.get('voran');
      if (rec && rec.state === 'hiding') return { x: rec.x, z: rec.z, r: 4, label: rec.name || 'Meister Voran' };
      return { x: -44, z: -52, r: 4, label: 'Alte Gruftruinen' };
    }
    if (target === 'greenhouse' || target === 'lyra') {
      if (this.q.flag('lyraFound') || this.q.flag('lyraRescued') || this.q.state('theForgottenGreenhouse') === 'done') return null;
      const rec = this.rescues.get('lyra');
      if (rec && rec.state === 'hiding') return { x: rec.x, z: rec.z, r: 4, label: rec.name || 'Lyra Nachtschatten' };
      return { x: 38, z: -46, r: 4, label: 'Verlassenes Gewächshaus' };
    }
    if (target === 'theron') {
      if (this.q.flag('theronFound') || this.q.flag('theronRescued') || this.q.state('theIronHound') === 'done') return null;
      const rec = this.rescues.get('theron');
      if (rec && rec.state === 'hiding') return { x: rec.x, z: rec.z, r: 4, label: rec.name || 'Bestienmeister Theron' };
      return { x: -55, z: -35, r: 4, label: 'Bestienmeister Theron' };
    }
    return null;
  }

  // ---------------------------------------------------------------------------------------------- interaction
  _interactable(spec) {
    if (G.interact && typeof G.interact.add === 'function') {
      try {
        const h = G.interact.add(spec);
        if (h) { this.handles.push(h); return h; }
      } catch (e) { console.error('[quests] G.interact.add', e); }
    }
    // fallback: walk up to it
    const h = { spec, fallback: true, dwell: 0, removed: false, remove() { this.removed = true; } };
    this.handles.push(h);
    return h;
  }

  _updateFallbacks(dt) {
    const p = G.player;
    if (!p || G.state !== 'playing') return;
    for (const h of this.handles) {
      if (!h || !h.fallback || h.removed) continue;
      const s = h.spec;
      const d = Math.hypot(p.pos.x - s.x, p.pos.z - s.z);
      if (d < (s.r || 2) + 1.2) { h.dwell += dt; if (h.dwell > 0.5) { h.dwell = -999; s.onUse?.(); } }
      else if (h.dwell > -999) h.dwell = 0;
      else if (d > (s.r || 2) + 3) h.dwell = 0;     // re-arm after walking away
    }
  }

  // ---------------------------------------------------------------------------------------------- Der Wanderer
  /**
   * Der Wanderer (Vaelith, Story-Bibel §3.2/§4): erscheint an Knoten, weiß zu viel, hilft nie direkt.
   *  1. Klangturm: nach dem Taktgeber (silentBell beim Bericht an Maren) im Turm neben der Glocke – oder am Turmhof
   *     der Wendelauen, falls der Held den Turm schon verlassen hat. Flag wandererTowerMet.
   *  2. Station von Hallstein: nach „Die stille Station“ (Ende Akt I), Hinweis auf die Inschriften der Erbauer
   *     (Akt II). Flag wandererStationMet.
   * Nach dem Gespräch löst er sich auf, sobald der Dialog geschlossen ist.
   */
  async _spawnWanderer(area) {
    const c = G.character, f = this.q.flags;
    if (!c || !f || !G.npcs?.spawn) return;
    const bell = this.q.state('silentBell');
    const towerDue = !f.wandererTowerMet && ((bell === 'active' && !!c.flags?.bellWarden)
      || (bell === 'done' && this.q.state('beneathChapel') !== 'done' && this.q.state('beneathChapel') !== 'active'));
    const snap = (x, z) => (G.nav?.nearestWalkable?.(x, z, 0.4, 5)) || { x, z };
    let id = null, pos = null, face = null;
    if (towerDue && area === 'belltower') {
      id = 'wanderer'; pos = snap(-3.4, -6.0); face = { x: 0, z: 0 };
    } else if (towerDue && area === 'greyfields') {
      const z = (G.world.current?.built?.zones || []).find((zz) => zz.id === 'belltowerDoor');
      if (z) { id = 'wanderer'; pos = snap(z.x + 3.2, z.z + 3.2); face = G.player ? { x: G.player.pos.x, z: G.player.pos.z } : null; }
    } else if (area === 'town' && !f.wandererStationMet && this.q.state('ashKing') === 'done') {
      const W = G.townStructures?.getStructureDef?.('town_waypoint') || { x: 0, z: 13.5 };
      id = 'wandererStation'; pos = snap(W.x + 4.6, W.z - 2.2); face = { x: W.x, z: W.z };   // neben dem Stationsstein, blickt auf ihn
    } else if (area === 'greyfields' && f.crossingSealTouched && !f.wandererCrossingMet && this.q.state('crossingStreams') === 'active') {
      // Akt II, Kapitel 2: am Siegel im Ahnenhain, wo sich die Ströme kreuzen
      const c = this.act2.crossing;
      id = 'wandererCrossing'; pos = c.wandererSpot(); face = c.crossing();
    }
    if (!id) return;
    const rot = face ? Math.atan2(face.x - pos.x, face.z - pos.z) : 0;
    const n = await G.npcs.spawn(id, pos.x, pos.z, rot, { mode: 'idle', noAI: true });
    if (this.area !== area) { G.npcs.remove(id); return; }
    this.wanderer = n;
    this._wandererGone = 0;
  }

  _wandererLeave(id) {
    const key = id === 'wanderer' ? 'wandererTowerMet' : id === 'wandererCrossing' ? 'wandererCrossingMet' : 'wandererStationMet';
    if (this.q.flags[key]) return;
    this.q.setFlag(key, true);
    G.save?.write?.('wanderer');
    this._wandererGone = 0.8;
  }

  /** Nach dem Gespräch: sobald der Dialog zu ist, löst er sich in kaltes Licht auf. */
  _updateWanderer(dt) {
    const n = this.wanderer;
    if (!n || !(this._wandererGone > 0)) return;
    if (G.ui?.isOpen?.('dialogue')) return;
    this._wandererGone -= dt;
    if (this._wandererGone > 0) return;
    const x = n.pos.x, z = n.pos.z;
    G.fx?.burst?.('beam_sparkle', x, 1.2, z, { count: 26, color: '#d8f0ff', light: false, scale: 1.1 });
    G.fx?.column?.(x, z, { color: 0xbfe4ff, height: 6, dur: 0.9, radius: 0.6 });
    G.audio?.play?.('world_shrine_cleansed', { x, z });
    G.npcs.remove(n.id);
    this.wanderer = null;
    G.ui?.toast?.(G.t?.('wanderer.gone') ?? 'Als du wieder hinsiehst, ist der Fremde fort. Der Splitter in deiner Tasche ist noch warm.', 5);
  }

  // ---------------------------------------------------------------------------------------------- Prolog: Aleit
  /** Aleit sitzt auf der Bank vor ihrer Kräuterhütte in Wendelhain (greyfields built.aleitHut). */
  async _spawnAleit() {
    const hut = G.world.current?.built?.aleitHut;
    if (!hut || !G.npcs?.spawn) return;
    const n = await G.npcs.spawn('aleit', hut.bench.x, hut.bench.z, hut.bench.rot, { mode: 'idle', noAI: true });
    if (this.area !== 'greyfields') { G.npcs.remove('aleit'); return; }
    this.aleit = n;
  }

  /** Alle Sätze gelesen: Quest erfüllt, Erbstück, Aleit schläft ein (die Animation kommt langsam zur Ruhe). */
  _aleitFarewell() {
    if (this.q.state('aleitsHint') === 'done') return;
    const f = this.q.flags;
    if (!f.aleitShard) {
      f.aleitShard = true;
      const it = QUEST_ITEMS.aleitShard;
      if (it) G.ui?.toast?.(`${it.name}: ${it.text}`, 5);
      const p = G.player;
      if (p) G.fx?.burst?.('ember', p.pos.x, 1.1, p.pos.z, { count: 14, scale: 0.6 });
    }
    this.q.notify({ type: 'interact', target: 'aleit', area: 'greyfields' });
    this._aleitFade = 1.6;   // kurz nachklingen lassen, dann legt sie sich hin
  }

  _updatePrologue(dt) {
    if (this.area !== 'greyfields') return;
    // Aleit schläft ein
    if (this._aleitFade > 0 && this.aleit) {
      this._aleitFade -= dt;
      if (this._aleitFade <= 0) { this._aleitFade = 0; this.aleit.lieDown?.({ shift: 0.35 }); }
    }
    // die erste Horde: kommt, sobald der Held nach dem Abschied in die Nähe des Tors kommt
    if (this._hordeArmed) return;
    const c = G.character, M = G.monsters, p = G.player;
    if (!c || c.firstHordeCleared || !M || !p || M.spawnsEnabled === false) return;
    if (this.q.state('aleitsHint') !== 'done' || M.packs?.has?.('firstHorde')) return;
    if (Math.hypot(p.pos.x - GATE.x, p.pos.z - GATE.z) > 24) return;   // Aleits Hütte liegt ~32 m vom Tor: erst unterwegs
    this._hordeArmed = true;
    spawnGateHorde({ M, rng: new Rng(`gateHorde:${G.world.current?.seed}:${Date.now()}`), level: G.world.current?.level || 1 });
  }

  // ---------------------------------------------------------------------------------------------- Wren
  async _spawnWren() {
    if (!G.assets?.has?.('assets/models/rigs/npcWren.glb')) return;
    const z0 = (G.world.current.built.zones || []);
    const zone = z0.find((z) => z.id === 'wrenHouse') || z0.find((z) => z.id === 'westFarm') || { x: -66, z: 44 };
    const fig = await loadNpcFigure('wren', 'npcWren');
    if (this.area !== 'greyfields' || !G.world.current) return;
    const spot = G.nav?.nearestWalkable(zone.x, zone.z, 0.3, 6) || { x: zone.x, z: zone.z };
    const root = fig.kit ? fig.root : G.assets.clone(fig.scene);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    root.position.set(spot.x, 0, spot.z);
    root.rotation.y = Math.atan2(GATE.x - spot.x, GATE.z - spot.z) + 1.2;
    G.world.current.group.add(root);
    const mixer = new THREE.AnimationMixer(root);
    const clips = {};
    for (const c of fig.animations) clips[c.name] = c;
    const w = this.wren = { root, mixer, clips, x: spot.x, z: spot.z, state: 'hiding', t: 0, path: null, pi: 0, action: null, speedRun: 4.3, animRun: fig.speedRun || 3.09 };
    this._wrenPlay(clips.Cower ? 'Cower' : 'Idle');
    const h = this._interactable({
      id: 'wren', x: spot.x, z: spot.z, r: 0.9, y: 1.3, label: 'Ilka', sub: 'Jorin\'s daughter — hiding', object: root, highlight: root, kind: 'npc',
      onUse: () => this._wrenFound(),
    });
    w.handle = h;
  }

  _wrenPlay(name, opts = {}) {
    const w = this.wren;
    if (!w || !w.clips[name]) return null;
    const a = w.mixer.clipAction(w.clips[name]);
    a.reset();
    a.setLoop(opts.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = !!opts.once;
    a.timeScale = opts.timeScale || 1;
    if (w.action && w.action !== a) a.crossFadeFrom(w.action, 0.25, false);
    a.play();
    w.action = a;
    return a;
  }

  _wrenFound() {
    const w = this.wren;
    if (!w || w.state !== 'hiding') return;
    w.state = 'found'; w.t = 0;
    try { w.handle?.remove?.(); } catch (e) { /* ignore */ }
    const p = G.player;
    if (p) w.root.rotation.y = Math.atan2(p.pos.x - w.x, p.pos.z - w.z);
    this._wrenPlay(w.clips.Talk ? 'Talk' : 'Wave');
    G.audio?.play?.('ui_dialogue');
    this._say(WREN_LINES_FOUND[0].replace(/^Wren: /, ''), 2.6);
    this.q.setFlag('wrenFound', true);
    this.q.setFlag('wrenRescued', true);
    this.q.notify({ type: 'reach', target: 'marrowFarm', area: 'greyfields' });
    this.q.notify({ type: 'interact', target: 'wren', area: 'greyfields' });
    G.events.emit('npc:rescued', { id: 'wren' });
  }

  _updateWren(dt) {
    const w = this.wren;
    if (!w) return;
    w.mixer.update(dt);
    w.t += dt;
    if (w.say) w.say.t -= dt;
    if (w.state === 'found' && w.t > 2.6) {
      if (w.t > 2.6 && !w.said2) { w.said2 = true; this._say(WREN_LINES_FOUND[1].replace(/^Wren: /, ''), 4.5); G.audio?.play?.('ui_dialogue'); this._wrenPlay(w.clips.Wave ? 'Wave' : 'Idle', { once: true }); }
      if (w.t > 4.4) {
        w.state = 'running'; w.t = 0;
        const path = G.nav?.findPath?.(w.x, w.z, GATE.x, GATE.z, { radius: 0.3 });
        w.path = path && path.length ? path : [GATE];
        w.pi = 0;
        this._wrenPlay(w.clips.Run ? 'Run' : 'Walk', { timeScale: w.speedRun / w.animRun });
      }
    } else if (w.state === 'running') {
      const tgt = w.path[w.pi];
      if (!tgt) { this._wrenGone(); return; }
      const dx = tgt.x - w.x, dz = tgt.z - w.z, d = Math.hypot(dx, dz);
      const step = w.speedRun * dt;
      if (d <= step) { w.x = tgt.x; w.z = tgt.z; w.pi++; }
      else { w.x += dx / d * step; w.z += dz / d * step; }
      if (d > 0.01) {
        const want = Math.atan2(dx, dz);
        let da = want - w.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
        w.root.rotation.y += da * Math.min(1, dt * 10);
      }
      w.root.position.set(w.x, 0, w.z);
      const p = G.player;
      const far = p ? Math.hypot(p.pos.x - w.x, p.pos.z - w.z) > 45 : true;
      if (w.pi >= w.path.length || far || w.t > 90) this._wrenGone();
    }
  }

  _wrenGone() {
    const w = this.wren;
    if (!w) return;
    G.fx?.burst?.('dust', w.x, 0.2, w.z, { count: 8, scale: 0.8 });
    w.mixer.stopAllAction();
    w.root.parent?.remove(w.root);
    G.assets?.disposeObject?.(w.root);
    this.wren = null;
  }

  // ---------------------------------------------------------------------------------------------- NPC Rescues
  async _spawnRescueNpc(id, rigName, pos, name, lines) {
    if (!G.assets?.has?.(`assets/models/rigs/${rigName}.glb`)) return;
    const fig = await loadNpcFigure(id, rigName);
    if (this.area !== 'greyfields' || !G.world.current) return;
    const spot = G.nav?.nearestWalkable(pos.x, pos.z, 0.3, 6) || { x: pos.x, z: pos.z };
    const root = fig.kit ? fig.root : G.assets.clone(fig.scene);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    root.position.set(spot.x, 0, spot.z);
    root.rotation.y = Math.atan2(GATE.x - spot.x, GATE.z - spot.z) + 1.2;
    G.world.current.group.add(root);
    const mixer = new THREE.AnimationMixer(root);
    const clips = {};
    for (const c of fig.animations) clips[c.name] = c;
    const rec = {
      id, name, root, mixer, clips, x: spot.x, z: spot.z, state: 'hiding', t: 0, path: null, pi: 0,
      action: null, speedRun: 4.2, animRun: fig.speedRun || 3.09, lines,
    };
    if (clips.Cower) {
      const a = mixer.clipAction(clips.Cower); a.play(); rec.action = a;
    } else if (clips.Idle) {
      const a = mixer.clipAction(clips.Idle); a.play(); rec.action = a;
    }
    const h = this._interactable({
      id, x: spot.x, z: spot.z, r: 0.95, y: 1.3, label: name, sub: 'In Not — Sprich mit der Person', object: root, highlight: root, kind: 'npc',
      onUse: () => this._rescueNpcFound(id),
    });
    rec.handle = h;
    this.rescues.set(id, rec);
  }

  _rescueNpcFound(id) {
    const rec = this.rescues.get(id);
    if (!rec || rec.state !== 'hiding') return;
    rec.state = 'found'; rec.t = 0;
    try { rec.handle?.remove?.(); } catch (e) { /* ignore */ }
    const p = G.player;
    if (p) rec.root.rotation.y = Math.atan2(p.pos.x - rec.x, p.pos.z - rec.z);
    if (rec.clips.Talk) {
      const a = rec.mixer.clipAction(rec.clips.Talk); a.play();
      if (rec.action) a.crossFadeFrom(rec.action, 0.25, false);
      rec.action = a;
    }
    G.audio?.play?.('ui_dialogue');
    rec.say = { text: rec.lines[0], t: 3.2, dur: 3.2 };
    this.q.setFlag(id + 'Found', true);
    this.q.setFlag(id + 'Rescued', true);
    this.q.notify({ type: 'interact', target: id, area: 'greyfields' });
    G.events.emit('npc:rescued', { id });
  }

  _updateRescues(dt) {
    for (const [id, rec] of this.rescues) {
      rec.mixer.update(dt);
      rec.t += dt;
      if (rec.say) rec.say.t -= dt;
      if (rec.state === 'found' && rec.t > 3.0) {
        if (!rec.said2 && rec.lines[1]) {
          rec.said2 = true;
          rec.say = { text: rec.lines[1], t: 4.0, dur: 4.0 };
          G.audio?.play?.('ui_dialogue');
        }
        if (rec.t > 4.2) {
          rec.state = 'running'; rec.t = 0;
          const path = G.nav?.findPath?.(rec.x, rec.z, GATE.x, GATE.z, { radius: 0.3 });
          rec.path = path && path.length ? path : [GATE];
          rec.pi = 0;
          if (rec.clips.Run || rec.clips.Walk) {
            const a = rec.mixer.clipAction(rec.clips.Run || rec.clips.Walk);
            a.play();
            if (rec.action) a.crossFadeFrom(rec.action, 0.2, false);
            rec.action = a;
          }
        }
      } else if (rec.state === 'running') {
        const tgt = rec.path[rec.pi];
        if (!tgt) { this._removeRescue(id); continue; }
        const dx = tgt.x - rec.x, dz = tgt.z - rec.z, d = Math.hypot(dx, dz);
        const step = rec.speedRun * dt;
        if (d <= step) { rec.x = tgt.x; rec.z = tgt.z; rec.pi++; }
        else { rec.x += (dx / d) * step; rec.z += (dz / d) * step; }
        if (d > 0.01) {
          const want = Math.atan2(dx, dz);
          let da = want - rec.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
          rec.root.rotation.y += da * Math.min(1, dt * 10);
        }
        rec.root.position.set(rec.x, 0, rec.z);
        const p = G.player;
        const far = p ? Math.hypot(p.pos.x - rec.x, p.pos.z - rec.z) > 55 : true;
        if (rec.pi >= rec.path.length || far || rec.t > 90) this._removeRescue(id);
      }
    }
  }

  _removeRescue(id) {
    const rec = this.rescues.get(id);
    if (!rec) return;
    G.fx?.burst?.('dust', rec.x, 0.2, rec.z, { count: 8, scale: 0.8 });
    rec.mixer.stopAllAction();
    rec.root.parent?.remove(rec.root);
    G.assets?.disposeObject?.(rec.root);
    this.rescues.delete(id);
  }

  // ---------------------------------------------------------------------------------------------- Weeping Shrine
  _buildShrine() {
    const cleansed = !!this.q.flag('shrineCleansed');
    // one spot per nav grid (a reused area build keeps its blocked cells — never re-pick or re-finalize)
    const reused = !!(G.nav && G.nav._weepingShrineSpot);
    const spot = (G.nav && G.nav._weepingShrineSpot) || G.nav?.nearestWalkable(SHRINE_POS.x, SHRINE_POS.z, 0.6, 4) || SHRINE_POS;
    if (G.nav) G.nav._weepingShrineSpot = spot;
    const g = new THREE.Group();
    g.name = 'weepingShrine';
    g.position.set(spot.x, 0, spot.z);
    const stone = new THREE.MeshStandardMaterial({ color: 0x5d5a55, roughness: 0.95, metalness: 0 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2f2c2a, roughness: 1, metalness: 0 });
    const steps = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.35, 8), dark);
    steps.position.y = 0.17;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.4), stone);
    base.position.y = 0.58;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 2.1, 6), stone);
    pillar.position.y = 1.85;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.9, 6), stone);
    head.position.y = 3.3; head.rotation.y = Math.PI / 6;
    // the weeping face: a carved, hollow-eyed mask on the pillar
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), dark);
    mask.position.set(0, 2.35, 0.3); mask.rotation.x = Math.PI / 2;
    const bloodMat = new THREE.MeshStandardMaterial({ color: 0x3a0503, emissive: new THREE.Color(0.9, 0.04, 0.02), emissiveIntensity: cleansed ? 0 : 1.6, roughness: 0.25, metalness: 0.1 });
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.18, 12), bloodMat);
    basin.position.set(0, 0.92, 0.55);
    const streak = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.04), bloodMat);
    streak.position.set(-0.1, 1.65, 0.42);
    const streak2 = streak.clone(); streak2.position.x = 0.1; streak2.scale.y = 0.8; streak2.position.y = 1.8;
    for (const m of [steps, base, pillar, head, mask, basin, streak, streak2]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
    G.world.current.group.add(g);
    // the stone blocks movement (nav cells under its base; clearance + connectivity rebuilt right away)
    if (G.nav && !reused && typeof G.nav.blockCircle === 'function') {
      const t0 = performance.now();
      G.nav.blockCircle(spot.x, spot.z, 1.25);
      G.nav.finalize();
      G.nav.mainRegion?.();
      this.navMs = Math.round((performance.now() - t0) * 10) / 10;
    }
    const sh = this.shrine = { group: g, x: spot.x, z: spot.z, bloodMat, cleansed, wave: -1, waveActive: false, packIds: [], light: null, dripT: 0, nextWaveT: 0 };
    if (!cleansed) {
      sh.light = G.lights?.add?.({ x: spot.x, y: 2.2, z: spot.z + 0.6, color: 0xff2a14, intensity: 14, distance: 9, flicker: 0.15, priority: 0.6 }) || null;
      sh.handle = this._interactable({ id: 'weepingShrine', x: spot.x, z: spot.z, r: 1.6, y: 3.0, label: 'The Weeping Shrine', sub: 'Touch the stone', color: '#ff8070', object: g, highlight: g, kind: 'shrine', enabled: () => !!this.shrine && !this.shrine.waveActive && !this.shrine.cleansed, onUse: () => this._touchShrine() });
    }
    this._buildCinder(spot);
  }

  _buildCinder(spot) {
    if (this.q.flag('pureCinderCollected')) return;
    if (this.cinderGroup) return;

    const cg = new THREE.Group();
    cg.name = 'pureCinderStone';
    cg.position.set(spot.x, 1.25, spot.z + 0.55);

    const cinderMat = new THREE.MeshStandardMaterial({
      color: 0xff4400,
      emissive: new THREE.Color(1.0, 0.3, 0.02),
      emissiveIntensity: 2.6,
      roughness: 0.2,
      metalness: 0.1,
    });
    const mainCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), cinderMat);
    mainCore.scale.set(0.85, 1.35, 0.85);
    cg.add(mainCore);

    const subMat = new THREE.MeshStandardMaterial({
      color: 0xffaa22,
      emissive: new THREE.Color(1.0, 0.6, 0.1),
      emissiveIntensity: 1.8,
      roughness: 0.3,
      transparent: true,
      opacity: 0.85,
    });
    const subShard1 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 5), subMat);
    subShard1.position.set(0.18, -0.05, 0.12);
    subShard1.rotation.set(0.3, 0.4, -0.3);
    cg.add(subShard1);

    const subShard2 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.38, 5), subMat);
    subShard2.position.set(-0.16, -0.08, -0.14);
    subShard2.rotation.set(-0.2, 0.8, 0.35);
    cg.add(subShard2);

    for (const m of [mainCore, subShard1, subShard2]) {
      m.castShadow = true;
    }

    G.world.current.group.add(cg);
    this.cinderGroup = cg;

    this.cinderLight = G.lights?.add?.({
      x: spot.x,
      y: 1.45,
      z: spot.z + 0.55,
      color: 0xff7722,
      intensity: 12,
      distance: 8,
      flicker: 0.18,
      priority: 0.7,
    }) || null;

    this.cinderHandle = this._interactable({
      id: 'pureCinder',
      x: spot.x,
      z: spot.z + 0.55,
      r: 2.4,
      y: 1.5,
      label: 'Reiner Glutstein',
      sub: 'Glutstein bergen [F]',
      color: '#ffa500',
      object: cg,
      highlight: cg,
      kind: 'loot',
      enabled: () => !this.q.flag('pureCinderCollected'),
      onUse: () => this._harvestCinder(),
    });
  }

  _harvestCinder() {
    if (this.q.flag('pureCinderCollected')) return;
    this.q.setFlag('pureCinderCollected', true);

    const cx = this.shrine ? this.shrine.x : -61;
    const cz = (this.shrine ? this.shrine.z : -60) + 0.55;

    G.audio?.play?.('loot_rare', { x: cx, z: cz });
    G.audio?.play?.('world_shrine_cleansed', { x: cx, z: cz });
    G.cam?.shake?.(0.25, 0.4);
    G.fx?.burst?.('fire', cx, 1.25, cz, { count: 30, scale: 1.4 });
    G.fx?.burst?.('gold', cx, 1.35, cz, { count: 20, scale: 1.0 });

    this.q.notify({ type: 'collect', target: 'pureCinder', area: 'greyfields' });
    G.ui?.toast?.('🔥 Reiner Glutstein erfolgreich geborgen!', 4.0);

    if (this.cinderLight) {
      try { this.cinderLight.remove?.(); } catch (e) {}
      this.cinderLight = null;
    }
    if (this.cinderHandle) {
      try { this.cinderHandle.remove?.(); } catch (e) {}
      this.cinderHandle = null;
    }
    if (this.cinderGroup) {
      this.cinderGroup.parent?.remove(this.cinderGroup);
      G.assets?.disposeObject?.(this.cinderGroup);
      this.cinderGroup = null;
    }

    this.q.markers.dirty = true;
    try { this.q.markers.update(0, 0); } catch (e) {}
  }

  _touchShrine() {
    const sh = this.shrine;
    if (!sh || sh.cleansed || sh.waveActive) return;
    sh.waveActive = true; sh.wave = -1; sh.nextWaveT = 1.2;
    G.audio?.play?.('world_shrine_cursed', { x: sh.x, z: sh.z });
    G.cam?.shake?.(0.35, 0.6);
    G.fx?.burst?.('blood', sh.x, 1.2, sh.z, { count: 26, scale: 1.4 });
    this.q.notify({ type: 'reach', target: 'weepingShrine', area: 'greyfields' });
    this.q.notify({ type: 'interact', target: 'weepingShrine', area: 'greyfields' });
    G.ui?.notify?.({ kind: 'danger', title: G.t('herald.shrine_wakes'), text: G.t('herald.shrine_wakes_text'), urgent: true });
  }

  _spawnWave(i) {
    const sh = this.shrine, M = G.monsters;
    if (!sh || !M) return;
    const W = WAVES[i];
    const p = G.player;
    const level = Math.max((G.world.current?.level || 1) + 4, p ? p.level : 1);
    sh.packIds = [];
    const dirs = 3;
    const base = Math.random() * Math.PI * 2;
    const mix = W.mix.map(([type, n]) => ({ type, n }));
    // split each wave over 3 directions so the hero gets surrounded
    for (let k = 0; k < dirs; k++) {
      const a = base + k * (Math.PI * 2 / dirs);
      const x = sh.x + Math.cos(a) * 11, z = sh.z + Math.sin(a) * 11;
      const part = mix.map((e) => ({ type: e.type, n: Math.floor(e.n / dirs) + (k < e.n % dirs ? 1 : 0) })).filter((e) => e.n > 0);
      if (!part.length) continue;
      const packId = `shrineWave${i}_${k}`;
      const arr = M.spawnPack(null, x, z, 0, { mix: part, level, packId, spacing: 1.1, emerge: true, aggro: true });
      if (arr && arr.length) { sh.packIds.push(packId); for (const m of arr) { m.aggroDelay = 0.4 + Math.random() * 0.4; } }
    }
    if (W.champion && M.spawnElitePack) {
      const a = base + Math.PI / 3;
      const arr = M.spawnElitePack(sh.x + Math.cos(a) * 9, sh.z + Math.sin(a) * 9, { rank: 'champion', family: 'ghouls', level: level + 1 });
      if (arr && arr.length) { const id = arr[0].packId; if (id) sh.packIds.push(id); }
    }
    G.ui?.toast?.(W.text, 3.5);
    G.audio?.ambience?.event?.('horde');
    G.fx?.burst?.('blood', sh.x, 1.0, sh.z, { count: 18, scale: 1.2 });
  }

  _waveAlive() {
    const M = G.monsters, sh = this.shrine;
    if (!M || !sh) return 0;
    let n = 0;
    for (const id of sh.packIds) { const pk = M.packs?.get?.(id); if (pk) n += pk.alive; }
    return n;
  }

  _failWaves(silent) {
    const sh = this.shrine;
    if (!sh) return;
    sh.waveActive = false; sh.wave = -1;
    if (!silent) G.ui?.toast?.('The shrine drinks your failure. Touch the stone again when you are ready.', 4);
    if (sh.handle && sh.handle.fallback) sh.handle.dwell = 0;
  }

  _cleanse() {
    const sh = this.shrine;
    if (!sh) return;
    sh.cleansed = true; sh.waveActive = false;
    sh.bloodMat.emissiveIntensity = 0;
    sh.bloodMat.color.set(0x4a4643);
    if (sh.light) { sh.light.remove?.(); sh.light = null; }
    try { sh.handle?.remove?.(); } catch (e) { /* ignore */ }
    this.q.setFlag('shrineCleansed', true);
    G.audio?.play?.('world_shrine_cleansed', { x: sh.x, z: sh.z });
    G.fx?.burst?.('holy', sh.x, 1.5, sh.z, { count: 30, scale: 1.4 });
    G.ui?.notify?.({ kind: 'shrine', title: G.t('herald.shrine_clean'), text: G.t('herald.shrine_clean_text') });
    // the dead left their offerings: a small cache
    try {
      const p = G.player, c = G.character;
      const drops = G.items?.rollChest?.({ kind: 'normal', level: Math.max(1, p?.level || 1), cls: p?.cls, difficulty: c?.difficulty, magicFind: p?.stats?.magicFind || 0 });
      if (drops && G.loot?.spawnDrops) G.loot.spawnDrops(drops, sh.x, sh.z + 1.2);
    } catch (e) { console.error('[quests] shrine cache', e); }
    if (!this.q.flag('pureCinderCollected')) {
      this._harvestCinder();
    }
  }

  _updateShrine(dt) {
    const sh = this.shrine;
    if (!sh) return;
    const now = G.time?.now ?? 0;
    if (this.cinderGroup) {
      this.cinderGroup.rotation.y += dt * 1.5;
      this.cinderGroup.position.y = 1.25 + Math.sin(now * 2.8) * 0.08;
    }
    if (!sh.cleansed) {
      sh.bloodMat.emissiveIntensity = 1.2 + Math.sin(now * 2.4) * 0.5 + (sh.waveActive ? 0.8 : 0);
      sh.dripT -= dt;
      if (sh.dripT <= 0) { sh.dripT = sh.waveActive ? 0.35 : 1.1; G.fx?.burst?.('blood', sh.x + (Math.random() - 0.5) * 0.2, 1.7, sh.z + 0.45, { count: 2, scale: 0.4 }); }
    }
    if (!sh.waveActive) return;
    const p = G.player;
    if (!p || p.alive === false || p.hp <= 0 || G.state === 'dead') { this._failWaves(false); return; }
    if (Math.hypot(p.pos.x - sh.x, p.pos.z - sh.z) > 60) { this._failWaves(false); return; }
    if (sh.nextWaveT > 0) {
      sh.nextWaveT -= dt;
      if (sh.nextWaveT <= 0) { sh.wave++; this._spawnWave(sh.wave); sh.checkT = 1.0; }
      return;
    }
    sh.checkT -= dt;
    if (sh.checkT > 0) return;
    sh.checkT = 0.25;
    if (this._waveAlive() > 0) return;
    // wave cleared
    this.q.notify({ type: 'survive', target: 'shrineWaves', area: 'greyfields', n: 1 });
    if (sh.wave >= WAVES.length - 1) this._cleanse();
    else { sh.nextWaveT = 2.5; G.ui?.toast?.(`Wave ${sh.wave + 1} of ${WAVES.length} broken. The stone is still weeping…`, 2.5); }
  }

  _buildAncientSeeds() {
    if (this.q.flag('ancientSeedsCollected') || this.q.state('theAshHarvest') === 'done') return;
    const spot = { x: 42.0, z: 58.0 };
    const group = new THREE.Group();
    group.name = 'ancientSeedsItem';
    group.position.set(spot.x, 0.35, spot.z);

    const sackGeo = new THREE.CylinderGeometry(0.35, 0.45, 0.7, 8);
    const sackMat = new THREE.MeshStandardMaterial({ color: 0xa87e43, roughness: 0.9 });
    const sack = new THREE.Mesh(sackGeo, sackMat);
    sack.castShadow = true;
    group.add(sack);

    const glowGeo = new THREE.RingGeometry(0.35, 0.75, 16).rotateX(-Math.PI / 2);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(glowGeo, glowMat);
    ring.position.y = 0.05;
    group.add(ring);

    G.world.current.group.add(group);
    this.seedsGroup = group;

    this.seedsHandle = this._interactable({
      id: 'ancientSeeds',
      x: spot.x,
      z: spot.z,
      r: 2.6,
      y: 1.2,
      label: '🌾 Uraltes Saatgut',
      sub: 'Saatgutsack bergen [F]',
      color: '#ffd700',
      object: group,
      kind: 'loot',
      onUse: () => {
        this.q.setFlag('ancientSeedsCollected', true);
        G.audio?.play?.('loot_rare', { x: spot.x, z: spot.z });
        G.fx?.burst?.('gold', spot.x, 1.0, spot.z, { count: 24, scale: 1.2 });
        this.q.notify({ type: 'collect', target: 'ancientSeeds', area: 'greyfields' });
        G.ui?.toast?.('🌾 Uraltes Saatgut erfolgreich geborgen! Bring es zu Bauer Gerwin.', 3.5);
        if (this.seedsHandle) { try { this.seedsHandle.remove(); } catch (e) {} this.seedsHandle = null; }
        if (this.seedsGroup) { this.seedsGroup.parent?.remove(this.seedsGroup); this.seedsGroup = null; }
      },
    });
  }

  _spawnLostCattle() {
    if (this.q.state('lostLivestock') === 'done') return;
    const cattleSpots = [
      { x: 28.0, z: 78.0, species: 'cow', name: 'Verirrte Milchkuh' },
      { x: -48.0, z: 82.0, species: 'sheep', name: 'Entlaufenes Wollschaf' },
      { x: 62.0, z: 72.0, species: 'cow', name: 'Verängstigtes Jungrind' },
    ];
    for (let i = 0; i < cattleSpots.length; i++) {
      const sp = cattleSpots[i];
      const flagKey = `lostCattleRescued_${i}`;
      if (this.q.flag(flagKey)) continue;

      if (G.animals) {
        G.animals.spawn(sp.species, sp.x, sp.z, { tamed: false }).then((animal) => {
          if (!animal) return;
          animal.isQuestTarget = true;
          animal.questLivestockIndex = i;
          animal.name = sp.name;
          this.cattleAnimals[i] = animal;

          animal.onQuestCalm = () => {
            if (this.q.flag(flagKey)) return;
            this.q.setFlag(flagKey, true);
            G.audio?.play?.('ui_confirm');
            G.fx?.burst?.('holy', animal.pos.x, 1.2, animal.pos.z, { count: 25, scale: 1.4 });
            this.q.notify({ type: 'interact', target: 'lostCow', area: 'greyfields' });
            G.ui?.toast?.(`🐾 ${sp.name} beruhigt! Es trottet dankbar nach Hallstein zurück.`, 4.0);
            animal.destroy?.();
            this.cattleAnimals[i] = null;
            this.q.markers.dirty = true;
          };

          if (animal._interactHandle) {
            animal._interactHandle.label = `🐾 [Quest] ${sp.name}`;
            animal._interactHandle.sub = 'Beruhigen & Heimschicken [F] · Zähmen & Ställe [Klick]';
            animal._interactHandle.color = '#77ffaa';
          }
        }).catch(() => {});
      }
    }
  }

  async _spawnWolfBounty() {
    if (this.area !== 'greyfields') return;
    if (this.bountyWolves && this.bountyWolves.length) return;
    const den = { x: -68, z: 22 };
    const spawns = [
      { isAlpha: true, x: den.x, z: den.z, hp: 420, damage: 32, scale: 0.72, name: 'Alpha-Glutwolf', rank: 'boss' },
      { isAlpha: false, x: den.x - 3.5, z: den.z + 2.5, hp: 160, damage: 20, scale: 0.48, name: 'Glutwolf-Pirscher', rank: 'champion' },
      { isAlpha: false, x: den.x + 3.0, z: den.z - 2.0, hp: 160, damage: 20, scale: 0.48, name: 'Glutwolf-Hetzer', rank: 'champion' },
    ];
    this.bountyWolves = [];
    for (const s of spawns) {
      if (!G.animals) continue;
      const animal = await G.animals.spawn('wolf', s.x, s.z, { tamed: false });
      if (!animal) continue;
      animal.isBountyTarget = true;
      animal.name = s.name;
      if (s.isAlpha && animal.root) {
        animal.root.scale.set(s.scale, s.scale, s.scale);
        animal.root.traverse((o) => {
          if (o.isMesh && o.material) {
            try {
              o.material = o.material.clone();
              o.material.color.setRGB(0.55, 0.42, 0.38);
            } catch (e) {}
          }
        });
      }
      const actor = {
        id: 'wolf_bounty_' + Math.random().toString(36).slice(2, 7),
        kind: 'monster',
        faction: 'enemy',
        type: s.isAlpha ? 'alphaAshWolf' : 'wolf',
        displayName: s.name,
        material: 'flesh',
        pos: animal.pos,
        vel: new THREE.Vector3(),
        rot: 0,
        radius: s.isAlpha ? 1.2 : 0.7,
        height: s.isAlpha ? 1.6 : 1.1,
        mass: s.isAlpha ? 2.5 : 1.0,
        level: Math.max(3, (G.player?.level || 1) + (s.isAlpha ? 2 : 0)),
        maxHp: s.hp,
        hp: s.hp,
        alive: true,
        armor: s.isAlpha ? 22 : 6,
        resist: { physical: 0.1, fire: 0.2, frost: -0.1, lightning: 0, shadow: 0.2 },
        status: null,
        rank: s.rank,
        elite: s.isAlpha ? { name: s.name } : null,
        untargetable: false,
        invulnerable: false,
        hitFlash: 0,
        group: animal.root,
        model: {
          flash: (color, dur = 0.12) => {
            if (animal.root) {
              animal.root.traverse((o) => {
                if (o.isMesh && o.material && o.material.color) {
                  const orig = o.material.color.getHex();
                  o.material.color.set(color);
                  setTimeout(() => { try { o.material?.color?.setHex(orig); } catch(e){} }, dur * 1000);
                }
              });
            }
          }
        },
        applyKnockback: (dx, dz, m) => {
          animal.pos.x += dx * m;
          animal.pos.z += dz * m;
          if (animal.root) {
            animal.root.position.x = animal.pos.x;
            animal.root.position.z = animal.pos.z;
          }
        },
        onKilled: () => {
          actor.alive = false;
          G.spatial?.remove?.(actor);
          animal.alive = false;
          animal.play?.('Death', { loop: false, fade: 0.15 });
          if (s.isAlpha) {
            this.q.setFlag('alphaAshWolfSlain', true);
            this.q.notify({ type: 'kill', target: 'alphaAshWolf', area: 'greyfields' });
            G.audio?.play?.('mon_boss_death', { x: actor.pos.x, z: actor.pos.z });
            G.cam?.shake?.(0.4, 0.7);
            G.ui?.toast?.('🐺 Der Alpha-Glutwolf ist bezwungen! Nimm den Schädel als Beweis an dich.', 4.5);
            this._buildWolfSkull(actor.pos.x, actor.pos.z);
          }
        }
      };
      G.spatial?.add?.(actor);
      this.bountyWolves.push({
        animal,
        actor,
        isAlpha: s.isAlpha,
        attackCd: 0,
        aggro: false,
        damage: s.damage,
      });
    }
  }

  _updateWolves(dt) {
    if (!this.bountyWolves || !this.bountyWolves.length) return;
    const p = G.player;
    if (!p || !p.pos) return;
    const pPos = p.pos;

    // Check objective 1: reach alphaWolfDen
    if (this.q.state('bounty_wolves_hunger') === 'active') {
      const dToDen = Math.hypot(pPos.x - (-68), pPos.z - 22);
      if (dToDen < 16) {
        this.q.notify({ type: 'reach', target: 'alphaWolfDen', area: 'greyfields' });
      }
    }

    for (const w of this.bountyWolves) {
      const { animal, actor } = w;
      if (!actor || !actor.alive || !animal || !animal.alive) continue;

      if (w.attackCd > 0) w.attackCd -= dt;

      const dx = pPos.x - animal.pos.x;
      const dz = pPos.z - animal.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 22) {
        if (!w.aggro) {
          w.aggro = true;
          G.audio?.play?.('mon_aggro', { x: animal.pos.x, z: animal.pos.z });
          if (w.isAlpha) G.ui?.notify?.({ kind: 'danger', title: 'Alpha-Glutwolf', text: 'Das Rudel greift an!', urgent: true });
        }
        animal.targetRot = Math.atan2(dx, dz);
        animal.rot = THREE.MathUtils.lerp(animal.rot || 0, animal.targetRot, dt * 6);
        if (animal.root) animal.root.rotation.y = animal.rot;

        if (dist > 2.2) {
          const speed = w.isAlpha ? 6.2 : 5.4;
          animal.pos.x += (dx / dist) * speed * dt;
          animal.pos.z += (dz / dist) * speed * dt;
          animal.play?.('Gallop', { loop: true, fade: 0.15 });
        } else {
          if (w.attackCd <= 0) {
            w.attackCd = w.isAlpha ? 1.6 : 2.0;
            animal.play?.('Attack', { loop: false, fade: 0.1 });
            if (G.combat) {
              G.combat.damage(p, {
                amount: w.damage,
                element: 'physical',
                source: actor,
                knockback: w.isAlpha ? 1.5 : 0.8,
              });
              G.audio?.play?.('hit_flesh', { x: animal.pos.x, z: animal.pos.z });
              G.fx?.burst?.('dust', pPos.x, 0.4, pPos.z, { count: 6, scale: 0.6 });
            }
          }
        }
        if (animal.root) {
          animal.root.position.x = animal.pos.x;
          animal.root.position.z = animal.pos.z;
        }
      }
    }
  }

  _buildWolfSkull(x = -68, z = 22) {
    if (this.skullGroup) return;
    const group = new THREE.Group();
    group.position.set(x, 0.2, z);

    const skullGeo = new THREE.DodecahedronGeometry(0.35, 1);
    const skullMat = new THREE.MeshStandardMaterial({
      color: 0x2b2b2e,
      roughness: 0.4,
      metalness: 0.2,
      emissive: new THREE.Color(0.5, 0.15, 0.05),
    });
    const skullMesh = new THREE.Mesh(skullGeo, skullMat);
    skullMesh.position.y = 0.35;
    group.add(skullMesh);

    const ringGeo = new THREE.RingGeometry(0.4, 0.85, 16).rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xff4422, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.05;
    group.add(ring);

    G.lights?.attach(group, { x: 0, y: 0.8, z: 0, color: 0xff4411, intensity: 2.0, distance: 6 });

    if (G.world?.current?.group) G.world.current.group.add(group);
    this.skullGroup = group;

    this.skullHandle = this._interactable({
      id: 'alphaWolfSkull',
      x,
      z,
      r: 2.8,
      y: 1.2,
      label: '🐺 Schädel des Alpha-Wolfs',
      sub: 'Trophäe an dich nehmen [F]',
      color: '#ff5533',
      object: group,
      kind: 'loot',
      onUse: () => {
        this.q.setFlag('alphaWolfSkullCollected', true);
        G.audio?.play?.('loot_rare', { x, z });
        G.fx?.burst?.('ember', x, 1.0, z, { count: 28, scale: 1.5 });
        this.q.notify({ type: 'collect', target: 'alphaWolfSkull', area: 'greyfields' });
        G.ui?.toast?.('🐺 Schädel des Alpha-Wolfs geborgen! Bring ihn zu Hauptmann Torin.', 4.5);
        if (this.skullHandle) { try { this.skullHandle.remove(); } catch(e){} this.skullHandle = null; }
        if (this.skullGroup) { this.skullGroup.parent?.remove(this.skullGroup); this.skullGroup = null; }
      },
    });
  }

  update(dt, realDt) {
    if (G.state !== 'playing' && G.state !== 'dead') return;
    this._updateWanderer(dt);
    this.act2.update(dt);
    if (this.area !== 'greyfields') return;
    this._updateFallbacks(dt);
    this._updateWren(dt);
    this._updatePrologue(dt);
    this._updateRescues(dt);
    this._updateShrine(dt);
    this._updateWolves(dt);
  }
}
