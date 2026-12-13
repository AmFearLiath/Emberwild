// DIE KRISTALLHALLE VON ULDRUN (Akt III — Erste betretbare Region unter dem Stein).
// Eine tiefe, kristalline Resonanzkammer jenseits der stillen Station: blaue Kristallpfeiler,
// stille Energie-Leitungen, Wächter-Konstrukte und die Schwelle mit Ulreks Zeichen („U.“).
import * as THREE from 'three';
import { G } from '../../core/G.js';
import { NavGrid } from '../nav.js';
import { PropKit, loadEnvLibrary } from '../props.js';
import { buildSky } from '../terrain.js';
import { HOLLOW_GLB, makeMinimap } from './hollowKit.js';
import { SPAWN_PLANS } from '../spawns.js';

const TAU = Math.PI * 2;

// Wächter der Schwelle. Sie kommen erst beim Betreten (world/spawns.js): Beim Bauen gesetzte Gegner räumt das Spiel ab.
const GUARDS = [['shieldbearerObsidian', -7, -6], ['shieldbearerObsidian', 7, -6], ['knight', 0, -11], ['archer', -9, 2], ['archer', 9, 2]];
SPAWN_PLANS.uldrun = ({ M }) => {
  const level = Math.max(12, G.character?.level || 12);
  return GUARDS.filter(([type, x, z]) => {
    const at = G.nav?.nearestWalkable?.(x, z, 0.8, 6) || { x, z };
    return M.spawn(type, at.x, at.z, { level, packId: 'uldrunGuard' });
  }).length;
};

export default {
  id: 'uldrun',
  name: 'Kristallhalle von Uldrun',
  subtitle: 'Das Reich unter dem Stein · Erste Schwelle',
  music: 'ashthrone',
  ambience: 'hollow',
  footstep: 'stone',
  safe: false,
  palette: {
    fog: 0x0b1624,
    fogDensity: 0.011,
    hemiSky: 0x5898c8,
    hemiGround: 0x0a1018,
    hemiIntensity: 1.25,
    moon: 0x9fd8ff,
    moonIntensity: 1.4,
    moonDir: [-0.25, 0.8, 0.4],
    skyMoonDir: [0, 0.2, -1],
    exposure: 1.08,
    grading: {
      exposure: 1.08, contrast: 1.16, saturation: 0.96,
      lift: [0.004, 0.008, 0.016], gamma: [1.0, 1.0, 1.02], gain: [0.96, 1.0, 1.06],
      tint: 0xeaf6ff, vignette: 0.45, grain: 0.035,
    },
    bloom: { strength: 0.68, radius: 0.55, threshold: 0.72 },
    ash: {
      density: 0.55, color: 0x8fd8ff, opacity: 0.55,
      wind: [0.4, 0, 0.2], fall: 0.15, size: 1.1, flutter: 0.5, emberDensity: 0.65, emberColor: 0x70d4ff,
    },
  },

  async build(ctx) {
    const { rng, group } = ctx;
    const nav = new NavGrid({ minX: -36, minZ: -36, maxX: 36, maxZ: 36, cell: 0.5, walkable: false });
    const kit = new PropKit(group, nav, rng.fork('uldrun_props'));
    const lib = await loadEnvLibrary([HOLLOW_GLB]);
    const has = (id) => !!(lib && lib.has(id));

    await ctx.progress(0.25, 'Öffne die Kristallhalle von Uldrun…');

    // Begehbare Hauptplattform (Radius 22 m) + Süd-Steg (Ankunft von der stillen Station)
    nav.openCircle(0, 0, 22);
    nav.fillRect(-4, 18, 4, 30, 1);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x202a36, roughness: 0.78, metalness: 0.22 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x35495e, roughness: 0.45, metalness: 0.45 });
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x78d2ff, emissive: 0x3898e8, emissiveIntensity: 1.35,
      roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.9,
    });

    // Hauptboden-Plattform
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(23, 24.5, 1.4, 12), stoneMat);
    floor.position.y = -0.7;
    floor.receiveShadow = true;
    group.add(floor);

    // Resonanzring im Zentrum
    const ring = new THREE.Mesh(new THREE.RingGeometry(6.8, 7.4, 36), crystalMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    group.add(ring);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(8, 1.2, 14), trimMat);
    bridge.position.set(0, -0.6, 24);
    bridge.receiveShadow = true;
    group.add(bridge);

    // Kristall-Pfeiler im Kreis
    const lights = [];
    const crystals = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 8;
      const r = 16.5;
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r;
      const pillar = new THREE.Group();
      pillar.position.set(px, 0, pz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.2, 4.4, 6), trimMat);
      base.position.y = 2.2;
      base.castShadow = true;
      base.receiveShadow = true;
      pillar.add(base);

      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), crystalMat);
      shard.scale.set(1, 2.2, 1);
      shard.position.y = 5.4;
      pillar.add(shard);
      crystals.push(shard);
      group.add(pillar);
      nav.blockCircle(px, pz, 1.35);

      const l = G.lights?.add?.({ x: px, y: 5.5, z: pz, color: 0x7ad6ff, intensity: 7.5, distance: 14, flicker: 0.04, priority: 0.6 });
      if (l) lights.push(l);
    }

    // Dekorative Felsen aus hollowKit am Rand
    if (has('obsidian_spike_a')) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        kit.placePiece(lib.piece('obsidian_spike_a'), Math.cos(a) * 25.5, Math.sin(a) * 25.5, { rotY: a, scale: 1.1 });
      }
    }

    // Rückweg-Portal zur stillen Station (Süden)
    const backPos = { x: 0, z: 27.5 };
    const backPortal = G.interact?.add?.({
      id: 'uldrun_to_ashthrone',
      x: backPos.x, z: backPos.z, r: 2.6, y: 1.5,
      label: 'Zurück zur Stillen Station',
      sub: 'Reisen [F]',
      color: '#8fd8ff',
      onUse: () => G.world?.load?.('ashthrone', { from: 'uldrun' }),
    });

    // Schnellrückkehr nach Hallstein (Station)
    const townPos = { x: -3.2, z: 24.5 };
    const townNode = G.interact?.add?.({
      id: 'uldrun_station',
      x: townPos.x, z: townPos.z, r: 2.2, y: 1.5,
      label: 'Uldrun-Transportstation (Burg Hallstein)',
      sub: 'Station nutzen [F]',
      color: '#bfe4ff',
      onUse: () => G.world?.load?.('town', { from: 'uldrun' }),
    });

    nav.finalize();
    const sky = buildSky({
      horizon: 0x102236,
      zenith: 0x060d18,
      moonDir: this.palette.skyMoonDir,
      moonColor: 0x9fd8ff,
    });
    group.add(sky);
    const minimap = makeMinimap(nav, (x, z, w) => (w ? [64, 108, 148] : [10, 18, 30]), 256);
    let t = 0;

    return {
      group,
      nav,
      spawn: { x: 0, z: 23, rot: Math.PI },
      entrances: [
        { id: 'ashthrone', to: 'ashthrone', level: 1, x: 0, z: 28.5, r: 1.8, spawn: { x: 0, z: 23, rot: Math.PI } },
      ],
      zones: [
        { id: 'uldrun_hall', x: 0, z: 0, r: 22, tags: ['uldrun', 'chamber'] },
        { id: 'arrival', x: 0, z: 24, r: 4, tags: ['arrival'] },
      ],
      bounds: { minX: -36, maxX: 36, minZ: -36, maxZ: 36 },
      lightSources: [],
      flames: [],
      surfaceAt: () => 'stone',
      minimap,
      update(dt) {
        t += dt;
        for (let i = 0; i < crystals.length; i++) {
          crystals[i].rotation.y += dt * 0.45;
          crystals[i].position.y = 5.4 + Math.sin(t * 1.5 + i) * 0.12;
        }
      },
      dispose() {
        backPortal?.remove?.();
        townNode?.remove?.();
        for (const l of lights) l?.remove?.();
        stoneMat.dispose();
        trimMat.dispose();
        crystalMat.dispose();
      },
    };
  },
};
