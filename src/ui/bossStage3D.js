// 3D Boss Showcase Stage for the Title Screen (replaces the old Wendelauen church camera):
// Loads one of Vaelith's real 3D boss rigs (assets/models/rigs/*.glb), normalizes it onto a
// glowing Obsidian Rune Altar with counter-rotating arcane rings, floating monolith shards,
// rising 3D magic embers, dramatic boss-specific 3-point lighting, GLB animations & gentle
// continuous rotation + mouse parallax.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const SHOWCASE_BOSSES = [
  {
    id: 'varkhul',
    name: 'Varkhul',
    title: 'Der Aschenkönig',
    realm: 'Stille Station · Glutthron',
    glb: 'assets/models/rigs/varkhul.glb',
    palette: 'ember',
    primaryHex: 0xff6e24,
    secondaryHex: 0xffcf70,
    rimHex: 0xff3b18,
    accentCss: '#ff8a36',
    targetHeight: 3.55,
    yOffset: 0.0,
    rotSpeed: 0.24,
    hoverAmp: 0.02,
    story: 'Einst der letzte Feldherr der alten Krone, verbrannt im Atem des Großen Bruchs. Auf dem zerborstenen Glutthron schmiedet Varkhul aus geschmolzenem Stein und verlorenen Eiden ein Reich ewiger Asche.',
  },
  {
    id: 'nereth',
    name: 'Nereth',
    title: 'Die Flutwächterin',
    realm: 'Versunkenes Archiv · Tiefe Wasser',
    glb: 'assets/models/rigs/nereth.glb',
    palette: 'abyss',
    primaryHex: 0x3ce0dc,
    secondaryHex: 0xffa850,
    rimHex: 0x1688a8,
    accentCss: '#52e8e0',
    targetHeight: 3.65,
    yOffset: 0.06,
    rotSpeed: 0.20,
    hoverAmp: 0.09,
    story: 'Aus versunkenen Chroniken und stillem Wasser geformt, bewacht Nereth das Archiv unter den Wendelauen. Tief in ihrer wogenden Brust brennt noch immer die einzige Kerze, die das Wasser nie zu löschen vermochte.',
  },
  {
    id: 'thale',
    name: 'Corvin Thale',
    title: 'Der Fadenzieher',
    realm: 'Der Klangturm · Oberste Kammer',
    glb: 'assets/models/rigs/thale.glb',
    palette: 'crimson',
    primaryHex: 0xffbe5c,
    secondaryHex: 0xff2c46,
    rimHex: 0x7b3ad8,
    accentCss: '#ffbf64',
    targetHeight: 3.55,
    yOffset: 0.22,
    rotSpeed: 0.22,
    hoverAmp: 0.14,
    story: 'Hinter einer rissigen Porzellanmaske webt der ehemalige Archivar goldene Resonanzfäden durch das Geflecht. Wer seinem Klang zu lange lauscht, wird selbst zur stummen Figur in seinem ewigen Spiel.',
  },
  {
    id: 'ormrath',
    name: 'Ormrath',
    title: 'Der Stromfresser',
    realm: 'Stromschlund · Kristalltiefe',
    glb: 'assets/models/rigs/ormrath.glb',
    palette: 'storm',
    primaryHex: 0xff9b38,
    secondaryHex: 0x52e2ff,
    rimHex: 0xc84818,
    accentCss: '#ffa648',
    targetHeight: 3.25,
    yOffset: 0.16,
    rotSpeed: 0.26,
    hoverAmp: 0.07,
    story: 'Sechsundvierzig Panzerringe aus geschwärztem Basalt, gespalten wie ein uralter Riss in der Erde. Ormrath trinkt die Resonanz der zwölf Knoten und bricht durch Gestein, als wäre es trockener Staub.',
  },
  {
    id: 'harrowgast',
    name: 'Harrowgast',
    title: 'Der Klagegeist',
    realm: 'Hügelgräber · Schleiergrenze',
    glb: 'assets/models/rigs/harrowgast.glb',
    palette: 'spectral',
    primaryHex: 0x5ef0b2,
    secondaryHex: 0x84d4ff,
    rimHex: 0x208878,
    accentCss: '#6cf0b8',
    targetHeight: 3.45,
    yOffset: 0.14,
    rotSpeed: 0.23,
    hoverAmp: 0.12,
    story: 'Geboren aus den unvollendeten Schwüren der Gefallenen wandert Harrowgast dort, wo der Schleier zwischen Oberwelt und Tiefe am dünnsten ist. Sein Ruf lässt selbst warme Glut zu kaltem Nebel erstarren.',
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
    this.raf = 0;
    this.bossIdx = -1;
    this.currentBoss = null;
    this.bossRoot = null;
    this.mixer = null;
    this.actions = [];
    this._roarTimer = 6;
    this._mouseX = 0;
    this._mouseY = 0;
    this._drag = false;
    this._dragX = 0;
    this._userYaw = 0;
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
    this.scene.fog = new THREE.FogExp2(0x07060a, 0.055);

    this.camera = new THREE.PerspectiveCamera(36, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 80);
    this.camera.position.set(0.2, 2.35, 7.6);
    this.camera.lookAt(0, 1.75, 0);

    // Beleuchtung (wird je Boss dynamisch umgefärbt)
    this.hemiLight = new THREE.HemisphereLight(0xffe8c8, 0x1a1422, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe4bc, 2.55);
    this.keyLight.position.set(4.2, 6.2, 6.2);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.PointLight(0xff6e24, 16, 18, 1.6);
    this.rimLight.position.set(-3.8, 3.6, -3.2);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.PointLight(0x3ce0dc, 10, 16, 1.6);
    this.fillLight.position.set(3.4, 2.2, -2.5);
    this.scene.add(this.fillLight);

    this.underLight = new THREE.PointLight(0xff8a30, 14, 10, 1.8);
    this.underLight.position.set(0, 0.35, 0.4);
    this.scene.add(this.underLight);

    // Bühne: Obsidian-Altar + leuchtende Runenringe + schwebende Monolithen
    this.stageGroup = new THREE.Group();
    this.scene.add(this.stageGroup);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x151318, roughness: 0.72, metalness: 0.28 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x2c231a, roughness: 0.42, metalness: 0.72 });

    const base1 = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.95, 0.32, 32), stoneMat);
    base1.position.y = -0.34;
    this.stageGroup.add(base1);

    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.32, 0.22, 32), trimMat);
    base2.position.y = -0.09;
    this.stageGroup.add(base2);

    // Zwei gegeneinander rotierende glühende Runen-Ringe
    this.ringMat1 = new THREE.MeshBasicMaterial({ color: 0xff8a36, transparent: true, opacity: 0.78, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    this.ringMat2 = new THREE.MeshBasicMaterial({ color: 0xffcf70, transparent: true, opacity: 0.48, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });

    this.ringOuter = new THREE.Mesh(new THREE.RingGeometry(2.22, 2.36, 48), this.ringMat1);
    this.ringOuter.rotation.x = -Math.PI / 2;
    this.ringOuter.position.y = 0.03;
    this.stageGroup.add(this.ringOuter);

    this.ringInner = new THREE.Mesh(new THREE.RingGeometry(1.52, 1.6, 36), this.ringMat2);
    this.ringInner.rotation.x = -Math.PI / 2;
    this.ringInner.position.y = 0.04;
    this.stageGroup.add(this.ringInner);

    // 6 schwebende Obsidian-Monolith-Splitter im Hintergrund
    this.shards = [];
    const shardGeo = new THREE.OctahedronGeometry(0.42, 0);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.35;
      const dist = 4.6 + (i % 2) * 1.15;
      const m = new THREE.Mesh(shardGeo, stoneMat);
      m.scale.set(0.55, 2.3 + (i % 3) * 0.65, 0.55);
      m.position.set(Math.cos(ang) * dist, 1.3 + (i % 3) * 0.75, Math.sin(ang) * dist - 1.5);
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
      const r = 1.1 + Math.random() * 3.4;
      const y = Math.random() * 5.2;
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
    // Leichter horizontaler Versatz bei breiten Monitoren, damit der Boss harmonisch rechts vom Menü steht
    this.camera.setViewOffset(w, h, w > 960 ? -w * 0.045 : 0, 0, w, h);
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
  }

  async _loadGlb(url) {
    if (this.cache.has(url)) return this.cache.get(url);
    return new Promise((resolve, reject) => {
      this.loader.load(
        url,
        (gltf) => {
          this.cache.set(url, gltf);
          resolve(gltf);
        },
        undefined,
        (err) => reject(err)
      );
    });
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
    this.onBossChange?.(def, idx);

    // Vorheriges Modell sauber entfernen
    if (this.mixer) { this.mixer.stopAllAction(); this.mixer = null; }
    this.actions = [];
    while (this.bossHolder.children.length) {
      this.bossHolder.remove(this.bossHolder.children[0]);
    }
    this.bossRoot = null;

    try {
      const gltf = await this._loadGlb(def.glb);
      if (this.bossIdx !== idx) return; // Falls Nutzer inzwischen weitergeklickt hat

      const root = gltf.scene.clone(true);
      // Materialien leicht veredeln (sanfte Rim-Lesbarkeit auf dunklem Hintergrund)
      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.frustumCulled = false;
          if (obj.material && !Array.isArray(obj.material)) {
            const mat = obj.material.clone();
            if ('envMapIntensity' in mat) mat.envMapIntensity = 1.15;
            if (def.id === 'nereth' && mat.isMeshStandardMaterial) {
              mat.color.setHex(0x52c8cc);
              mat.emissive = new THREE.Color(0x114c54);
              mat.emissiveIntensity = 0.75;
              mat.roughness = 0.22;
              mat.metalness = 0.15;
              mat.transparent = true;
              mat.opacity = 0.88;
            }
            obj.material = mat;
          }
        }
      });

      // Exakte Bounding-Box-Normierung auf den Altar
      const box = new THREE.Box3().setFromObject(root);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.y, size.x * 0.72, size.z * 0.72, 0.01);
      const scale = def.targetHeight / maxDim;

      const wrapper = new THREE.Group();
      root.scale.setScalar(scale);
      root.position.set(-center.x * scale, -box.min.y * scale + def.yOffset, -center.z * scale);
      wrapper.add(root);

      // Für Nereth ein warmes Kerzen-Herzlicht in der Brust ergänzen
      if (def.id === 'nereth') {
        const candle = new THREE.PointLight(0xffa850, 9, 6, 1.5);
        candle.position.set(0, def.targetHeight * 0.56, 0.15);
        wrapper.add(candle);
      }

      this.bossHolder.add(wrapper);
      this.bossRoot = wrapper;

      // Echte GLB-Animationen starten (falls vorhanden, z. B. Varkhul Idle / Roar!)
      if (gltf.animations && gltf.animations.length) {
        this.mixer = new THREE.AnimationMixer(root);
        const idleClip = gltf.animations.find((a) => /idle|stand|breath|hover/i.test(a.name)) || gltf.animations[0];
        const roarClip = gltf.animations.find((a) => /roar|cast|taunt|attack|cleave/i.test(a.name) && a !== idleClip);
        if (idleClip) {
          const act = this.mixer.clipAction(idleClip);
          act.play();
          this.actions.push({ kind: 'idle', action: act });
        }
        if (roarClip) {
          const rAct = this.mixer.clipAction(roarClip);
          rAct.setLoop(THREE.LoopOnce, 1);
          rAct.clampWhenFinished = false;
          this.actions.push({ kind: 'accent', action: rAct });
          this._roarTimer = 5.5;
        }
      }
    } catch (err) {
      console.warn('[bossStage3D] Modell konnte nicht geladen werden:', def.glb, err);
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

      if (this.mixer) {
        this.mixer.update(dt);
        const accent = this.actions.find((a) => a.kind === 'accent');
        const idle = this.actions.find((a) => a.kind === 'idle');
        if (accent && idle) {
          this._roarTimer -= dt;
          if (this._roarTimer <= 0) {
            this._roarTimer = 9.5 + Math.random() * 4.5;
            accent.action.reset().fadeIn(0.35).play();
            setTimeout(() => {
              if (this.active && accent.action) accent.action.fadeOut(0.45);
            }, Math.max(1200, (accent.action.getClip().duration || 2.2) * 1000 - 350));
          }
        }
      }

      // Majestätische Boss-Rotation + organisches Atmen/Schweben
      if (this.bossRoot && this.currentBoss) {
        this.bossHolder.rotation.y += dt * this.currentBoss.rotSpeed;
        this.bossRoot.rotation.y = this._userYaw;
        this.bossRoot.position.y = Math.sin(t * 1.45) * this.currentBoss.hoverAmp;
      }

      // Runen-Ringe & schwebende Monolithen
      this.ringOuter.rotation.z = t * 0.22;
      this.ringInner.rotation.z = -t * 0.36;
      this.underLight.intensity = 12 + Math.sin(t * 2.6) * 3.5;

      for (const s of this.shards) {
        s.position.y = s.userData.baseY + Math.sin(t * s.userData.speed + s.userData.phase) * 0.28;
        s.rotation.y = t * 0.18 + s.userData.phase;
      }

      // Spiralförmig aufsteigende 3D-Funken
      const posAttr = this.embers.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const a0 = this._emberSeeds[i * 3];
        const r = this._emberSeeds[i * 3 + 1];
        const sp = this._emberSeeds[i * 3 + 2];
        let y = posAttr.getY(i) + dt * sp * 0.85;
        if (y > 5.4) y = 0.05;
        const a = a0 + t * (0.28 + sp * 0.2);
        posAttr.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
      }
      posAttr.needsUpdate = true;

      // Sanfte Kamera-Parallaxe
      const targetX = 0.2 + this._mouseX * 0.65 + Math.sin(t * 0.35) * 0.18;
      const targetY = 2.32 - this._mouseY * 0.32 + Math.cos(t * 0.28) * 0.08;
      this.camera.position.x += (targetX - this.camera.position.x) * Math.min(1, dt * 3.2);
      this.camera.position.y += (targetY - this.camera.position.y) * Math.min(1, dt * 3.2);
      this.camera.lookAt(0, 1.72, 0);

      this.renderer.render(this.scene, this.camera);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.active = false;
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
  }
}
