// 3D Boss Showcase Stage for the Title Screen:
// Displays ONLY the 4 newest, graphically flagship bosses in full glory with their complete
// procedural/rigged bodies and live combat animation choreographies:
//   1. Solvar, der Schwellenrichter (SolvarBody – 3 Astrolabe rings, crystal heart, 4.9m Seal Halberd & 6 floating Verdict Shards)
//   2. Nereth, die Flutwächterin    (NerethBody – 13-joint water shader, inner sleeper & candle, floating books, combat arm strikes)
//   3. Corvin Thale, Fadenzieher    (ThaleBody – velvet cloth robe, porcelain mask, needle halo, 4 puppet hands & glowing threads)
//   4. Ormrath, der Stromfresser    (OrmrathBody – 46 armored basalt rings, split-jaw skull, scorpion tail blade & combat lunges)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { G } from '../core/G.js';
import { FX_UNIFORMS } from '../render/fx/common.js';
import { SolvarBody, SOLVAR_GLB, extractSolvarGeos } from '../bosses/solvarBody.js';
import { ThaleBody, GOLDEN as THALE_GOLD, CRIMSON as THALE_CRIMSON } from '../bosses/thaleBody.js';
import { NerethBody } from '../bosses/nerethBody.js';
import { OrmrathBody } from '../bosses/ormrathBody.js';

export const SHOWCASE_BOSSES = [
  {
    id: 'solvar',
    name: 'Solvar',
    title: 'Der Schwellenrichter',
    title_en: 'Judge of the Threshold',
    realm: 'Die Stille Station · Siegelherz',
    realm_en: 'The Silent Station · Seal Heart',
    glb: SOLVAR_GLB,
    palette: 'gold',
    primaryHex: 0xffc458,
    secondaryHex: 0x4ef2f0,
    rimHex: 0xff6822,
    accentCss: '#ffd06e',
    camDist: 9.8,
    camY: 2.5,
    lookY: 1.85,
    rotSpeed: 0.17,
    story: 'Einst der oberste Kristallschmied von Uldrun, der nach dem Großen Bruch gemeinsam mit Hesmet Stillwasser die Stille Station versiegelte. Seit vierhundert Jahren wacht sein Reliquiar-Leib mit drei kreisenden Siegelringen und sechs Richtsplittern über die Schwelle zur Tiefe.',
    story_en: 'Once Uldrun’s chief crystal smith, who sealed the Silent Station alongside Hesmet Stillwater after the Great Breaking. For four hundred years his reliquary body has guarded the threshold to the depths with three orbiting seal rings and six Verdict Shards.',
  },
  {
    id: 'nereth',
    name: 'Nereth',
    title: 'Die Flutwächterin',
    title_en: 'The Flood Warden',
    realm: 'Versunkenes Archiv · Tiefe Wasser',
    realm_en: 'Sunken Archive · Deep Waters',
    glb: 'assets/models/rigs/nereth.glb',
    palette: 'abyss',
    primaryHex: 0x3ce0dc,
    secondaryHex: 0xffa850,
    rimHex: 0x1688a8,
    accentCss: '#52e8e0',
    camDist: 9.6,
    camY: 2.35,
    lookY: 1.52,
    rotSpeed: 0.16,
    story: 'Aus versunkenen Chroniken und stillem Wasser geformt, bewacht Nereth das Archiv unter den Wendelauen. Tief in ihrer wogenden Brust brennt noch immer die einzige Kerze, die das Wasser nie zu löschen vermochte.',
    story_en: 'Shaped from sunken chronicles and still water, Nereth watches over the archive beneath the Wendelauen. Deep within her surging chest still burns the single candle the tide could never extinguish.',
  },
  {
    id: 'thale',
    name: 'Corvin Thale',
    title: 'Der Fadenzieher',
    title_en: 'The Threadpuller',
    realm: 'Der Klangturm · Oberste Kammer',
    realm_en: 'The Chiming Tower · Upper Chamber',
    glb: 'assets/models/rigs/thale.glb',
    palette: 'crimson',
    primaryHex: 0xffbe5c,
    secondaryHex: 0xff2c46,
    rimHex: 0x7b3ad8,
    accentCss: '#ffbf64',
    camDist: 9.2,
    camY: 2.55,
    lookY: 1.85,
    rotSpeed: 0.15,
    story: 'Hinter einer rissigen Porzellanmaske webt der ehemalige Archivar goldene Resonanzfäden durch das Geflecht. Wer seinem Klang zu lange lauscht, wird selbst zur stummen Figur in seinem ewigen Spiel.',
    story_en: 'Behind a cracked porcelain mask, the former archivist weaves golden resonance threads through the Weave. Whoever listens too long becomes another silent marionette in his endless play.',
  },
  {
    id: 'ormrath',
    name: 'Ormrath',
    title: 'Der Stromfresser',
    title_en: 'The Stream Devourer',
    realm: 'Stromschlund · Kristalltiefe',
    realm_en: 'Stream Maw · Crystal Depths',
    glb: 'assets/models/rigs/ormrath.glb',
    palette: 'storm',
    primaryHex: 0xff9b38,
    secondaryHex: 0x52e2ff,
    rimHex: 0xc84818,
    accentCss: '#ffa648',
    camDist: 10.6,
    camY: 2.85,
    lookY: 1.7,
    rotSpeed: 0.18,
    story: 'Sechsundvierzig Panzerringe aus geschwärztem Basalt, gespalten wie ein uralter Riss in der Erde. Ormrath trinkt die Resonanz der zwölf Knoten und bricht durch Gestein, als wäre es trockener Staub.',
    story_en: 'Forty-six armored rings of blackened basalt, split like an ancient fissure in the earth. Ormrath drinks the resonance of the twelve nodes and tears through bedrock as though it were dry dust.',
  },
];

let _lastBossIdx = -1;

export class BossStage3D {
  constructor(canvas, { onBossChange = null } = {}) {
    this.canvas = canvas;
    this.onBossChange = onBossChange;
    this.loader = new GLTFLoader();
    this.cache = new Map();
    this.active = false;
    G.events?.on?.('locale:changed', () => {
      if (this.currentBoss) this.onBossChange?.(this._localizedDef(this.currentBoss), this.bossIdx);
    });
    this.raf = 0;
    this.bossIdx = -1;
    this.currentBoss = null;
    this.bossRoot = null;
    this.activeBody = null; // ThaleBody | NerethBody | OrmrathBody
    this.mixer = null;
    this.combatClips = [];
    this.idleAction = null;
    this._combatIdx = 0;
    this._combatTimer = 2.8;
    this._choreoT = 0;
    this._mouseX = 0;
    this._mouseY = 0;
    this._drag = false;
    this._dragX = 0;
    this._userYaw = 0;
    this._camDist = 8.8;
    this._camY = 2.4;
    this._lookY = 1.75;
    this._initScene();
  }

  _initScene() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x07060a, 0.036);

    // Prozedurale Studio-Umgebungskarte (PMREM), damit brüniertes Messing, Basalt & Gold realistisch spiegeln
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x0e0c12);
      const addPanel = (col, x, y, z, sx, sy) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(sx, sy),
          new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
        );
        m.position.set(x, y, z);
        m.lookAt(0, 0, 0);
        envScene.add(m);
      };
      addPanel(0xfff0d4,  7,  8,  7, 10, 10);  // Warmes Hauptlicht
      addPanel(0x52dce6, -9,  5, -5, 10,  8);  // Arkanes Cyan-Gegenlicht
      addPanel(0xff9c42,  8,  2, -7,  8,  7);  // Glut-Kantenlicht
      addPanel(0x282438,  0, 11,  0, 14, 14);  // Zenith-Füllung
      this._envRT = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this._envRT.texture;
      pmrem.dispose();
    } catch { /* fallback without PMREM */ }

    this.camera = new THREE.PerspectiveCamera(38, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 100);
    this.camera.position.set(0.15, 2.4, 8.8);
    this.camera.lookAt(0, 1.75, 0);

    // 3-Punkt-Beleuchtung + Unterlicht
    this.hemiLight = new THREE.HemisphereLight(0xffe8c8, 0x1a1422, 0.9);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe4bc, 2.6);
    this.keyLight.position.set(4.5, 6.8, 6.5);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.PointLight(0xff6e24, 18, 22, 1.5);
    this.rimLight.position.set(-4.2, 4.0, -3.5);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.PointLight(0x3ce0dc, 12, 20, 1.5);
    this.fillLight.position.set(4.0, 2.6, -2.8);
    this.scene.add(this.fillLight);

    this.underLight = new THREE.PointLight(0xff8a30, 14, 12, 1.7);
    this.underLight.position.set(0, 0.45, 0.6);
    this.scene.add(this.underLight);

    // Obsidian-Runen-Altar
    this.stageGroup = new THREE.Group();
    this.scene.add(this.stageGroup);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x151318, roughness: 0.72, metalness: 0.28 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x2c231a, roughness: 0.42, metalness: 0.72 });

    const base1 = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 3.15, 0.32, 36), stoneMat);
    base1.position.y = -0.34;
    this.stageGroup.add(base1);

    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.52, 0.22, 36), trimMat);
    base2.position.y = -0.09;
    this.stageGroup.add(base2);

    this.ringMat1 = new THREE.MeshBasicMaterial({ color: 0xff8a36, transparent: true, opacity: 0.78, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    this.ringMat2 = new THREE.MeshBasicMaterial({ color: 0xffcf70, transparent: true, opacity: 0.48, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });

    this.ringOuter = new THREE.Mesh(new THREE.RingGeometry(2.42, 2.56, 48), this.ringMat1);
    this.ringOuter.rotation.x = -Math.PI / 2;
    this.ringOuter.position.y = 0.03;
    this.stageGroup.add(this.ringOuter);

    this.ringInner = new THREE.Mesh(new THREE.RingGeometry(1.68, 1.76, 36), this.ringMat2);
    this.ringInner.rotation.x = -Math.PI / 2;
    this.ringInner.position.y = 0.04;
    this.stageGroup.add(this.ringInner);

    // 6 schwebende Obsidian-Splitter im Hintergrund
    this.shards = [];
    const shardGeo = new THREE.OctahedronGeometry(0.42, 0);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.35;
      const dist = 5.2 + (i % 2) * 1.25;
      const m = new THREE.Mesh(shardGeo, stoneMat);
      m.scale.set(0.55, 2.3 + (i % 3) * 0.65, 0.55);
      m.position.set(Math.cos(ang) * dist, 1.4 + (i % 3) * 0.75, Math.sin(ang) * dist - 1.8);
      m.userData = { baseY: m.position.y, phase: i * 1.15, speed: 0.65 + (i % 3) * 0.18 };
      this.stageGroup.add(m);
      this.shards.push(m);
    }

    // 140 spiralförmig aufsteigende 3D-Magie-Funken
    const count = 140;
    const pos = new Float32Array(count * 3);
    this._emberSeeds = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.2 + Math.random() * 3.8;
      const y = Math.random() * 5.6;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(a) * r;
      this._emberSeeds[i * 3] = a;
      this._emberSeeds[i * 3 + 1] = r;
      this._emberSeeds[i * 3 + 2] = 0.35 + Math.random() * 0.75;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.emberMat = new THREE.PointsMaterial({
      color: 0xffa64d,
      size: 0.085,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.embers = new THREE.Points(pGeo, this.emberMat);
    this.scene.add(this.embers);

    this.bossHolder = new THREE.Group();
    this.scene.add(this.bossHolder);

    this._onResize = () => this.resize();
    this._onMouseMove = (e) => {
      this._mouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      this._mouseY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      if (this._drag) {
        const dx = e.clientX - this._dragX;
        this._dragX = e.clientX;
        this._userYaw += dx * 0.008;
      }
    };
    this._onMouseDown = (e) => {
      if (e.target === this.canvas) {
        this._drag = true;
        this._dragX = e.clientX;
      }
    };
    this._onMouseUp = () => { this._drag = false; };
  }

  resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.setViewOffset(w, h, w > 960 ? -w * 0.04 : 0, 0, w, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _applyBossTheme(def) {
    this.rimLight.color.setHex(def.primaryHex);
    this.fillLight.color.setHex(def.secondaryHex);
    this.underLight.color.setHex(def.rimHex);
    this.ringMat1.color.setHex(def.primaryHex);
    this.ringMat2.color.setHex(def.secondaryHex);
    this.emberMat.color.setHex(def.secondaryHex);
    this._camDist = def.camDist || 8.8;
    this._camY = def.camY || 2.4;
    this._lookY = def.lookY || 1.75;
  }

  async _loadGlb(url) {
    if (this.cache.has(url)) return this.cache.get(url);
    return new Promise((resolve, reject) => {
      this.loader.load(url, (gltf) => { this.cache.set(url, gltf); resolve(gltf); }, undefined, reject);
    });
  }

  _clearCurrentBoss() {
    if (this.mixer) { this.mixer.stopAllAction(); this.mixer = null; }
    this.combatClips = [];
    this.idleAction = null;
    if (this.activeBody) {
      try { this.activeBody.dispose?.(); } catch { /* ignore */ }
      this.activeBody = null;
    }
    while (this.bossHolder.children.length) {
      this.bossHolder.remove(this.bossHolder.children[0]);
    }
    this.bossRoot = null;
  }

  async _buildFullBody(def) {
    // 1. Solvar, der Schwellenrichter: echter SolvarBody (Multi-Material PBR, 3 Siegelringe, Kristallherz, Siegelklinge & 6 Splitter)
    if (def.id === 'solvar') {
      const gltf = await this._loadGlb(def.glb);
      const geo = extractSolvarGeos(gltf.scene);
      const body = new SolvarBody(geo);
      body.setPhase(1);
      body.place(0, 0, 0);
      body.beamLength = 6.2;
      body.group.scale.setScalar(0.47);
      body.group.position.set(0, 0.04, 0);
      return { kind: 'solvar', body, root: body.group };
    }

    // 2. Corvin Thale: echter ThaleBody (Samtrobe, Maske, Nadel-Halo, 4 Puppenhände & Resonanzfäden)
    if (def.id === 'thale') {
      const gltf = await this._loadGlb(def.glb);
      const geo = {};
      gltf.scene.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; });
      const body = new ThaleBody(geo);
      body.lift = 1; body.liftTo = 1;
      for (const h of body.hands) { h.on = true; h.show = 1; }
      body.place(0, 0, 0, false);
      body.group.scale.setScalar(0.46);
      body.group.position.set(0, 0.05, 0);
      return { kind: 'thale', body, root: body.group };
    }

    // 2. Nereth: echter NerethBody (13-Gelenke-Wasser-Shader, schlafende Kerze, Bücher & Arme)
    if (def.id === 'nereth') {
      const gltf = await this._loadGlb(def.glb);
      const geo = {};
      gltf.scene.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; });
      const body = new NerethBody(geo);
      body.level = -0.35;
      body.rise = 1; body.riseTo = 1;
      if (body.U?.uGlass) body.U.uGlass.value = 0.56;
      if (body.U?.uTint) body.U.uTint.value.setRGB(1.22, 1.36, 1.42);
      body.place(0, 0, 0);
      body.group.scale.setScalar(0.41);
      body.group.position.set(0, 0.04, 0);
      return { kind: 'nereth', body, root: body.group };
    }

    // 3. Ormrath: echter OrmrathBody (46 Basalt-Panzerringe, Schädel, gespaltener Kiefer, Skorpionschweif)
    if (def.id === 'ormrath') {
      const gltf = await this._loadGlb(def.glb);
      const geo = {};
      gltf.scene.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; });
      const body = new OrmrathBody(geo);
      body.nest(0, 0, 0);
      body.rise = 1; body.riseTo = 1;
      body.arch.k = 1; body.arch.to = 1;
      body.tail.k = 1; body.tail.to = 1;
      body.group.scale.setScalar(0.28);
      body.group.position.set(0, 0.04, 0.35);
      return { kind: 'ormrath', body, root: body.group };
    }

    // 4. Varkhul: komplettes Rig mit allen echten GLB-Kampfanimationen (Cleave, Breath, Cast, Stomp, Roar)
    const gltf = await this._loadGlb(def.glb);
    const root = gltf.scene.clone(true);
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.frustumCulled = false;
        if (obj.material && !Array.isArray(obj.material)) {
          const mat = obj.material.clone();
          if ('envMapIntensity' in mat) mat.envMapIntensity = 1.2;
          obj.material = mat;
        }
      }
    });
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = 3.5 / Math.max(size.y, size.x * 0.72, size.z * 0.72, 0.01);
    const wrapper = new THREE.Group();
    root.scale.setScalar(scale);
    root.position.set(-center.x * scale, -box.min.y * scale + 0.02, -center.z * scale);
    wrapper.add(root);

    let mixer = null;
    let idleAction = null;
    const combatClips = [];
    if (gltf.animations && gltf.animations.length) {
      mixer = new THREE.AnimationMixer(root);
      const idleClip = gltf.animations.find((a) => /idle|stand/i.test(a.name)) || gltf.animations[0];
      idleAction = mixer.clipAction(idleClip);
      idleAction.play();
      // Alle Kampfclips sammeln (Cleave, Breath, Cast, Stomp, Roar, Attack, Leap, Slam)
      for (const clip of gltf.animations) {
        if (clip === idleClip || /death|die|walk|run/i.test(clip.name)) continue;
        const act = mixer.clipAction(clip);
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = false;
        combatClips.push(act);
      }
    }
    return { kind: 'varkhul', body: null, root: wrapper, mixer, idleAction, combatClips };
  }

  /** Prozedurale Kampfanimations-Choreografie für Solvar, Thale, Nereth & Ormrath. */
  _updateProceduralCombat(dt, t) {
    const b = this.activeBody;
    const def = this.currentBoss;
    if (!b || !def) return;
    this._choreoT += dt;
    const cyc = this._choreoT % 12; // 12-Sekunden-Kampfzyklus

    if (def.id === 'solvar') {
      // 0..4s: Phase 1 (Siegel-Gold) – wuchtiger Hellebarden-Siegelhieb
      // 4..8s: Phase 2 (Glut-Bernstein) – 6 Richtsplitter kreisen im Kampf-Orbit + Richtspruch
      // 8..12s: Phase 3 (Kristall-Cyan) – offenes Brustherz feuert den Prismen-Strahl!
      if (cyc < 4) {
        const u = cyc / 4;
        b.setPhase(1);
        b.applyCombatPose('sweep', (u * 1.5) % 1);
        for (const sh of b.shards) sh.busy = false;
      } else if (cyc < 8) {
        const u = (cyc - 4) / 4;
        b.setPhase(2);
        b.applyCombatPose(u < 0.5 ? 'volley' : 'judgment', (u * 2) % 1);
        for (let i = 0; i < b.shards.length; i++) {
          const sh = b.shards[i];
          sh.busy = true;
          sh.stiff = 10;
          const a = t * 2.8 + (i / b.shards.length) * Math.PI * 2;
          sh.aim(Math.sin(a) * 3.1, 2.7 + Math.sin(t * 4 + i) * 0.45, Math.cos(a) * 3.1, Math.cos(a), 0.25, -Math.sin(a));
        }
      } else {
        const u = (cyc - 8) / 4;
        b.setPhase(3);
        b.applyCombatPose('beam', u);
        for (let i = 0; i < b.shards.length; i++) {
          const sh = b.shards[i];
          sh.busy = true;
          sh.stiff = 9;
          const spX = (2.1 + sh.rank * 0.72) * sh.side;
          sh.aim(spX, 4.7 - sh.rank * 0.75, 0.35, 0, 0.15, 1);
        }
      }
      b.look.set(Math.sin(t * 0.7) * 3, 2.6, 10);
      b.update(dt);
      return;
    }

    if (def.id === 'thale') {
      // Phase 0..4s: Kampf-Dirigat (4 Hände weit nach vorn, Klauen-Pose, Halo gespreizt)
      // Phase 4..8s: Karmesin-Fadenriss (Hände schnippen/greifen abwechselnd, karmesinrotes Leuchten)
      // Phase 8..12s: Erhabene Faden-Haltung
      if (cyc < 4) {
        const u = cyc / 4;
        b.spreadTo = 1.0;
        b.glow.setHex(THALE_GOLD);
        b.tiltTo = Math.sin(u * Math.PI * 2) * 0.16;
        b.hands.forEach((h, i) => {
          h.busy = true;
          const s = h.side, up = i < 2;
          const thrust = Math.sin(u * Math.PI) * 1.8;
          const p = b.at(2.1 + thrust, s * (up ? 2.8 : 3.7), (up ? 3.9 : 5.7) + Math.sin(t * 2.4 + i) * 0.45);
          h.aim(p.x, p.y, p.z, 0.1 * s, -0.15, 1, 0, -1, 0);
          h.pose(up ? 'klaue' : 'offen', 10);
          h.stiff = 7.5;
        });
      } else if (cyc < 8) {
        const u = (cyc - 4) / 4;
        b.spreadTo = 1.35;
        b.glow.setHex(THALE_CRIMSON);
        b.tiltTo = -0.14;
        b.hands.forEach((h, i) => {
          h.busy = true;
          const s = h.side, up = i < 2;
          const slash = Math.sin(u * Math.PI * 2 + i * 1.1) * 1.4;
          const p = b.at(2.8 + (up ? 0.6 : -0.2), s * (2.2 + Math.abs(slash)), (up ? 3.2 : 5.2) + slash * 0.6);
          h.aim(p.x, p.y, p.z, -s * 0.25, -0.2, 0.95, s * 0.3, -1, 0);
          h.pose(u > 0.5 ? 'faust' : 'greifen', 12);
          h.stiff = 9;
        });
      } else {
        b.spreadTo = 0.45;
        b.glow.setHex(THALE_GOLD);
        b.tiltTo = 0;
        for (const h of b.hands) h.busy = false;
      }
      b.look.set(Math.sin(t * 0.7) * 3, 4.2, 10);
      b.update(dt);
    } else if (def.id === 'nereth') {
      // Phase 0..4s: Flut-Beschwörung (beide Wasser-Arme hoch erhoben, Fäuste schwellen an)
      // Phase 4..8s: Rechter & linker Wellen-Hieb nach vorn mit Körperdrehung
      // Phase 8..12s: Majestätische Wächter-Haltung
      if (cyc < 4) {
        b.leanTo = -0.18;
        b.bowTo = -0.12;
        b.twistTo = 0;
        b.U.uFoam.value = 0.75;
        for (const a of b.arms) {
          a.busy = true;
          const p = b.at(1.8, a.side * 2.6, 5.9 + Math.sin(t * 2.5 + a.ph) * 0.35);
          a.aim(p.x, p.y, p.z, a.side * 0.25, 0.85, 0.45, 0, 0, 1);
          a.fatTo = 1.45;
          a.stiff = 6.5;
        }
      } else if (cyc < 8) {
        const u = (cyc - 4) / 4;
        const rightTurn = u < 0.5 ? 1 : -1;
        b.leanTo = 0.26;
        b.bowTo = 0.14;
        b.twistTo = rightTurn * 0.45;
        b.U.uFoam.value = 1.0;
        for (const a of b.arms) {
          a.busy = true;
          const strike = a.side === rightTurn;
          const p = strike
            ? b.at(3.9, a.side * 1.1, 3.1)
            : b.at(0.6, a.side * 3.1, 4.8);
          a.aim(p.x, p.y, p.z, strike ? 0 : a.side * 0.4, strike ? -0.25 : 0.4, 0.9, 0, 1, 0);
          a.fatTo = strike ? 1.6 : 1.05;
          a.stiff = 8.5;
        }
      } else {
        b.leanTo = 0;
        b.bowTo = 0;
        b.twistTo = 0;
        b.U.uFoam.value = 0.25;
        for (const a of b.arms) a.busy = false;
      }
      b.look.set(Math.sin(t * 0.6) * 2.5, 4.5, 10);
      b.update(dt);
    } else if (def.id === 'ormrath') {
      // Phase 0..4s: Brüllen & Aufbäumen (Kopf hoch, gespaltener Unterkiefer weit aufgerissen!)
      // Phase 4..8s: Lauernder Beiß- & Schweif-Schlag (Kopf stößt tief nach vorn-links/rechts, Skorpionschweif schnellt vor)
      // Phase 8..12s: Drohendes Pendeln
      if (cyc < 4) {
        b.want.h = 9.4;
        b.want.f = 3.2;
        b.want.s = Math.sin(t * 2.2) * 0.8;
        b.want.jaw = 1.08;
        b.shiver = 0.12;
        b.tail.free = false;
      } else if (cyc < 8) {
        const u = (cyc - 4) / 4;
        const lunge = Math.sin(u * Math.PI);
        b.want.h = 5.4 + (1 - lunge) * 2.2;
        b.want.f = 4.2 + lunge * 3.6;
        b.want.s = Math.sin(u * Math.PI * 2) * 3.0;
        b.want.jaw = 0.25 + lunge * 0.8;
        b.shiver = 0;
        b.tail.free = true;
        b.tail.tip.set(b.tail.x + Math.sin(u * Math.PI) * 3.2, 7.6 - lunge * 1.8, b.tail.z + 3.4 + lunge * 2.8);
      } else {
        b.want.h = 7.8;
        b.want.f = 3.5;
        b.want.s = Math.sin(t * 1.2) * 1.8;
        b.want.jaw = 0.18;
        b.shiver = 0;
        b.tail.free = false;
      }
      b.look.set(Math.sin(t * 0.8) * 3, 3.2, 12);
      b.update(dt);
    }
  }

  _localizedDef(def) {
    if (!def) return def;
    const isEn = (G.i18n?.getLocale?.() || G.settings?.get?.('language')) === 'en';
    if (!isEn) return def;
    return { ...def, title: def.title_en || def.title, realm: def.realm_en || def.realm, story: def.story_en || def.story };
  }

  async selectBoss(index = null) {
    let idx = index;
    if (idx === null || idx === undefined) {
      const pool = SHOWCASE_BOSSES.map((_, i) => i).filter((i) => i !== _lastBossIdx);
      idx = pool[Math.floor(Math.random() * pool.length)] ?? 0;
    } else {
      idx = ((idx % SHOWCASE_BOSSES.length) + SHOWCASE_BOSSES.length) % SHOWCASE_BOSSES.length;
    }
    _lastBossIdx = idx;
    this.bossIdx = idx;
    const def = SHOWCASE_BOSSES[idx];
    this.currentBoss = def;
    this._applyBossTheme(def);
    this._userYaw = 0;
    this._choreoT = 0;
    this._combatIdx = 0;
    this._combatTimer = 1.6;
    this.onBossChange?.(this._localizedDef(def), idx);

    this._clearCurrentBoss();

    try {
      const built = await this._buildFullBody(def);
      if (this.bossIdx !== idx) {
        built.body?.dispose?.();
        return;
      }
      this.activeBody = built.body || null;
      this.mixer = built.mixer || null;
      this.idleAction = built.idleAction || null;
      this.combatClips = built.combatClips || [];
      this.bossHolder.add(built.root);
      this.bossRoot = built.root;
    } catch (err) {
      console.warn('[bossStage3D] Boss konnte nicht geladen werden:', def.id, err);
    }
  }

  nextBoss() {
    return this.selectBoss((this.bossIdx + 1) % SHOWCASE_BOSSES.length);
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.resize();
    window.addEventListener('resize', this._onResize);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);

    let last = performance.now();
    const loop = (now) => {
      if (!this.active) return;
      const dt = Math.min(0.05, (now - last) * 0.001);
      last = now;
      const t = now * 0.001;

      // Shader-Zeit weiterlaufen lassen (für Nereths Wasser, Thales Fäden & Ormraths Glühen!)
      if (FX_UNIFORMS?.uTime) FX_UNIFORMS.uTime.value += dt;

      // Varkhul: echte GLB-Kampfanimationen abwechselnd abspielen
      if (this.mixer) {
        this.mixer.update(dt);
        if (this.combatClips.length) {
          this._combatTimer -= dt;
          if (this._combatTimer <= 0) {
            const act = this.combatClips[this._combatIdx % this.combatClips.length];
            this._combatIdx += 1;
            const dur = Math.max(1.4, act.getClip().duration || 2.2);
            this._combatTimer = dur + 2.4;
            act.reset().setEffectiveWeight(1).fadeIn(0.28).play();
            setTimeout(() => {
              if (this.active && act) act.fadeOut(0.4);
            }, Math.max(800, (dur - 0.35) * 1000));
          }
        }
      }

      // Thale / Nereth / Ormrath: echte prozedurale Kampfanimationen abspielen
      if (this.activeBody) {
        this._updateProceduralCombat(dt, t);
      }

      // Majestätische Rotation auf dem Altar
      if (this.bossRoot && this.currentBoss) {
        this.bossHolder.rotation.y += dt * this.currentBoss.rotSpeed;
        this.bossRoot.rotation.y = this._userYaw;
      }

      this.ringOuter.rotation.z = t * 0.22;
      this.ringInner.rotation.z = -t * 0.36;
      this.underLight.intensity = 12 + Math.sin(t * 2.6) * 3.5;

      for (const s of this.shards) {
        s.position.y = s.userData.baseY + Math.sin(t * s.userData.speed + s.userData.phase) * 0.28;
        s.rotation.y = t * 0.18 + s.userData.phase;
      }

      const posAttr = this.embers.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const a0 = this._emberSeeds[i * 3];
        const r = this._emberSeeds[i * 3 + 1];
        const sp = this._emberSeeds[i * 3 + 2];
        let y = posAttr.getY(i) + dt * sp * 0.85;
        if (y > 5.6) y = 0.05;
        const a = a0 + t * (0.28 + sp * 0.2);
        posAttr.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
      }
      posAttr.needsUpdate = true;

      // Sanfte Kamera-Parallaxe mit perfektem Abstand je Boss
      const targetX = 0.15 + this._mouseX * 0.6 + Math.sin(t * 0.35) * 0.18;
      const targetY = this._camY - this._mouseY * 0.3 + Math.cos(t * 0.28) * 0.08;
      const targetZ = this._camDist;
      const k = Math.min(1, dt * 3.2);
      this.camera.position.x += (targetX - this.camera.position.x) * k;
      this.camera.position.y += (targetY - this.camera.position.y) * k;
      this.camera.position.z += (targetZ - this.camera.position.z) * k;
      this.camera.lookAt(0, this._lookY, 0);

      this.renderer.render(this.scene, this.camera);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.active = false;
    G.events?.on?.('locale:changed', () => {
      if (this.currentBoss) this.onBossChange?.(this._localizedDef(this.currentBoss), this.bossIdx);
    });
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
  }
}
