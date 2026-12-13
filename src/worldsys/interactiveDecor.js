// Benutzbare & bewegliche Dekorationsobjekte (Blender-GLBs in assets/models/custom/)
// sowie begehbare Mauer-Patrouillen für Hallstein.
// Kapselt Laden, Animation (update), Interaktion (G.interact) und sauberes Aufräumen (dispose).
import * as THREE from 'three';
import { G } from '../core/G.js';
import { loadNpcFigure } from '../npcs/index.js';

const PATHS = {
  wind_vane: 'assets/models/custom/decor_wind_vane.glb',
  bell_stand: 'assets/models/custom/decor_bell_stand.glb',
  grindstone: 'assets/models/custom/decor_grindstone.glb',
  lantern: 'assets/models/custom/decor_resonance_lantern.glb',
  ornate_bench: 'assets/models/custom/decor_ornate_bench.glb',
  tavern_table: 'assets/models/custom/decor_tavern_table.glb',
  flower_planter: 'assets/models/custom/decor_flower_planter.glb',
  herb_rack: 'assets/models/custom/decor_herb_rack.glb',
  stone_fountain: 'assets/models/custom/decor_stone_fountain.glb',
  weapon_rack: 'assets/models/custom/decor_weapon_rack.glb',
  market_cart: 'assets/models/custom/decor_market_cart.glb',
  waystone_arch: 'assets/models/custom/decor_waystone_arch.glb',
  training_dummy: 'assets/models/custom/decor_training_dummy.glb',
  sundial: 'assets/models/custom/decor_sundial_pedestal.glb',
};

/**
 * Erzeugt die benutzbaren & beweglichen Dekorationsobjekte in Hallstein.
 * Rückgabe: { update(dt, realDt), dispose() }
 */
export async function spawnHallsteinInteractiveDecor(group, nav) {
  const handles = [];
  const lights = [];
  const anims = [];
  let time = 0;

  const load = async (key) => {
    try {
      const gltf = await G.assets.loadGLB(PATHS[key]);
      return gltf?.scene ? gltf.scene.clone(true) : null;
    } catch (e) {
      console.warn(`[interactiveDecor] ${key}`, e);
      return null;
    }
  };

  const prep = (obj, x, z, rot = 0, scale = 1, blockR = 0.65, moveMeta = null) => {
    const wrap = new THREE.Group();
    wrap.name = moveMeta?.id ? `town_struct_${moveMeta.id}` : 'interactive_decor';
    obj.position.set(0, 0, 0);
    obj.rotation.set(0, 0, 0);
    obj.scale.setScalar(scale);
    obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    wrap.add(obj);
    wrap.position.set(x, 0, z);
    wrap.rotation.y = rot;
    group.add(wrap);

    const pos = { x, z, rot };
    const registerMovable = (interactHandle = null, objLights = []) => {
      if (moveMeta?.id && G.townStructures?.registerExternalStructure) {
        const def = G.townStructures.registerExternalStructure({
          id: moveMeta.id,
          name: moveMeta.name || moveMeta.id,
          category: 'decor',
          x,
          z,
          rot,
          radius: moveMeta.radius ?? Math.max(1.1, blockR + 0.45),
          colliderRadius: blockR,
          group: wrap,
          interactHandle,
          lights: objLights,
          onMove: (nx, nz, nrot) => {
            pos.x = nx;
            pos.z = nz;
            pos.rot = nrot;
          },
        });
        if (def) { pos.x = def.x; pos.z = def.z; pos.rot = def.rot; }
      } else if (nav && blockR > 0) {
        nav.blockCircle(x, z, blockR);
      }
    };
    return { wrap, obj, pos, registerMovable };
  };

  // 1. Bewegliche Resonanz-Wetterfahne am Torplatz
  const vane = await load('wind_vane');
  if (vane) {
    const { wrap, pos, registerMovable } = prep(vane, 7.6, -29.5, 0, 1.0, 0, {
      id: 'town_decor_wind_vane', name: 'Resonanz-Wetterfahne', radius: 1.2,
    });
    const spinner = vane.getObjectByName('VaneSpinner');
    let gust = 0;
    anims.push((dt) => {
      if (!spinner) return;
      gust = Math.max(0, gust - dt * 1.4);
      spinner.rotation.y = Math.sin(time * 0.65) * 0.55 + Math.cos(time * 0.27) * 0.35 + gust * 2.4;
    });
    const h = G.interact?.add?.({
      id: 'decor_wind_vane', x: pos.x, z: pos.z, r: 2.0, y: 1.6,
      label: 'Resonanz-Wetterfahne', sub: 'Wind prüfen [F]', color: '#9fd8ff', object: wrap,
      onUse: () => {
        gust = 1.6;
        G.fx?.burst?.('beam_sparkle', pos.x, 3.6, pos.z, { count: 14, color: '#9fd8ff', light: false });
        G.ui?.toast?.('Ein trockener Wind weht vom westlichen Schleier herüber.');
      },
    });
    if (h) handles.push(h);
    registerMovable(h);
  }

  // 2. Benutzbare Hallsteiner Dorfglocke am Marktplatz (physikalisches Pendel)
  const bellStand = await load('bell_stand');
  if (bellStand) {
    const { wrap, pos, registerMovable } = prep(bellStand, -8.5, -6.5, 0.35, 1.0, 0.35, {
      id: 'town_decor_bell_stand', name: 'Hallsteiner Dorfglocke', radius: 1.5,
    });
    const bell = bellStand.getObjectByName('SwingingBell');
    let angle = 0, vel = 0;
    anims.push((dt) => {
      if (!bell) return;
      const acc = -16.0 * angle - 1.35 * vel;
      vel += acc * dt;
      angle += vel * dt;
      bell.rotation.x = angle;
    });
    const h = G.interact?.add?.({
      id: 'decor_bell_stand', x: pos.x, z: pos.z, r: 2.2, y: 1.6,
      label: 'Hallsteiner Dorfglocke', sub: 'Läuten [F]', color: '#ffd27d', object: wrap,
      onUse: () => {
        vel += 3.8;
        G.audio?.play?.('world_shrine_cleansed', { x: pos.x, z: pos.z });
        G.fx?.burst?.('beam_sparkle', pos.x, 1.8, pos.z, { count: 18, color: '#ffd27d', light: false });
        G.ui?.toast?.('Ein klarer Bronzeklang hallt über den Burghof von Hallstein.');
      },
    });
    if (h) handles.push(h);
    registerMovable(h);
  }

  // 3. Benutzbarer Schleifstein neben Heddas Schmiede (Schwungrad + Funken)
  const grind = await load('grindstone');
  if (grind) {
    const { wrap, pos, registerMovable } = prep(grind, -19.5, 4.2, -0.4, 1.0, 0, {
      id: 'town_decor_grindstone', name: 'Schleifstein der Schmiede', radius: 1.3,
    });
    const wheel = grind.getObjectByName('GrindWheel');
    let spin = 0;
    anims.push((dt) => {
      if (!wheel || spin <= 0.01) return;
      wheel.rotation.z -= spin * dt;
      spin = Math.max(0, spin - dt * 2.2);
      if (spin > 2.5 && Math.random() < dt * 12) {
        G.fx?.burst?.('ember', pos.x, 1.25, pos.z, { count: 4 });
      }
    });
    const h = G.interact?.add?.({
      id: 'decor_grindstone', x: pos.x, z: pos.z, r: 2.1, y: 1.1,
      label: 'Schleifstein der Schmiede', sub: 'Waffe schärfen [F]', color: '#ffaa55', object: wrap,
      onUse: () => {
        spin = 11.0;
        G.audio?.play?.('item_equip', { x: pos.x, z: pos.z });
        G.fx?.burst?.('ember', pos.x, 1.3, pos.z, { count: 16 });
        G.ui?.toast?.('Funken stieben – deine Klinge ist geschärft!');
      },
    });
    if (h) handles.push(h);
    registerMovable(h);
  }

  // 4. Zwei umschaltbare Resonanz-Laternen (Ardun-Feuer <-> Uldrun-Kristall)
  const lanternSpots = [
    { id: 'decor_lantern_plaza', structId: 'town_decor_lantern_plaza', x: 6.2, z: -1.8, rot: -2.4, mode: 'ember' },
    { id: 'decor_lantern_healer', structId: 'town_decor_lantern_healer', x: 13.8, z: -16.2, rot: -0.9, mode: 'crystal' },
  ];
  for (const sp of lanternSpots) {
    const lant = await load('lantern');
    if (!lant) continue;
    const { wrap, pos, registerMovable } = prep(lant, sp.x, sp.z, sp.rot, 1.0, 0, {
      id: sp.structId, name: 'Resonanz-Laterne', radius: 1.1,
    });
    const cage = lant.getObjectByName('LanternCage');
    const coreMesh = lant.getObjectByName('Lantern_Core');
    let mode = sp.mode;
    const applyCore = () => {
      const hex = mode === 'ember' ? 0xff9a38 : 0x6cd0ff;
      if (coreMesh?.material) {
        coreMesh.material = coreMesh.material.clone();
        coreMesh.material.color?.setHex(hex);
        coreMesh.material.emissive?.setHex(hex);
        coreMesh.material.emissiveIntensity = 0.62;
      }
      if (lightRef?.light) lightRef.light.color?.setHex?.(hex);
    };
    const lightRef = G.lights?.add?.({
      x: pos.x, y: 2.5, z: pos.z,
      color: mode === 'ember' ? 0xff9a38 : 0x6cd0ff,
      intensity: 5.5, distance: 9, flicker: 0.08, priority: 0.5,
    }) || null;
    if (lightRef) lights.push(lightRef);
    applyCore();

    let swayBoost = 0;
    anims.push((dt) => {
      if (!cage) return;
      swayBoost = Math.max(0, swayBoost - dt * 1.2);
      cage.rotation.z = Math.sin(time * 1.6 + pos.x) * (0.045 + swayBoost * 0.22);
    });
    const h = G.interact?.add?.({
      id: sp.id, x: pos.x, z: pos.z, r: 2.0, y: 1.6,
      label: 'Resonanz-Laterne', sub: 'Licht wechseln [F]', color: '#ffd27d', object: wrap,
      onUse: () => {
        mode = mode === 'ember' ? 'crystal' : 'ember';
        swayBoost = 1.0;
        applyCore();
        G.fx?.burst?.('beam_sparkle', pos.x, 2.4, pos.z, { count: 12, color: mode === 'ember' ? '#ffaa44' : '#7ad8ff', light: false });
        G.ui?.toast?.(mode === 'ember' ? 'Laterne: Warmes Ardun-Feuer' : 'Laterne: Kühles Uldrun-Kristalllicht');
      },
    });
    if (h) handles.push(h);
    registerMovable(h, lightRef ? [lightRef] : []);
  }

  // 5. Geschnitzte Parkbänke (benutzbar: kurz ausruhen & Lebenspunkte regenerieren)
  for (const [id, x, z, rot] of [
    ['decor_bench_plaza_w', -6.8, 7.8, 0.55],
    ['decor_bench_garden', 11.4, -12.6, -2.35],
  ]) {
    const bench = await load('ornate_bench');
    if (!bench) continue;
    const { wrap, pos, registerMovable } = prep(bench, x, z, rot, 1.0, 0, {
      id: `town_${id}`, name: 'Geschnitzte Parkbank', radius: 1.4,
    });
    const h = G.interact?.add?.({
      id, x: pos.x, z: pos.z, r: 2.0, y: 1.0,
      label: 'Geschnitzte Parkbank', sub: 'Kurz ausruhen [F]', color: '#e8d098', object: wrap,
      onUse: () => {
        if (G.player && G.player.maxHp) G.player.hp = Math.min(G.player.maxHp, (G.player.hp || 0) + Math.round(G.player.maxHp * 0.25));
        G.fx?.burst?.('beam_sparkle', pos.x, 1.1, pos.z, { count: 12, color: '#a8f0c0', light: false });
        G.ui?.toast?.('Du ruhst einen Moment auf der Bank aus (+25 % Leben).');
      },
    });
    if (h) handles.push(h);
    registerMovable(h);
  }

  // 6. Runder Tavernen-Tisch mit Krügen & Tischlaterne am Marktplatz
  const tTable = await load('tavern_table');
  if (tTable) {
    const { pos, registerMovable } = prep(tTable, 12.6, 5.8, 0.3, 1.0, 0.50, {
      id: 'town_decor_tavern_table', name: 'Tavernen-Tisch mit Laterne', radius: 1.6,
    });
    const tl = G.lights?.add?.({ x: pos.x, y: 1.4, z: pos.z, color: 0xffb257, intensity: 4.0, distance: 7, flicker: 0.08, priority: 0.4 });
    if (tl) lights.push(tl);
    registerMovable(null, tl ? [tl] : []);
  }

  // 7. Steintröge mit Blumen & Kräutern an Wegen und Platzrändern
  const planterSpots = [
    ['town_decor_planter_1', -4.2, -13.2, 0],
    ['town_decor_planter_2', 4.2, -13.2, Math.PI],
    ['town_decor_planter_3', 15.4, -15.2, -0.5],
    ['town_decor_planter_4', -11.8, 12.0, 0.4],
  ];
  for (const [structId, x, z, rot] of planterSpots) {
    const planter = await load('flower_planter');
    if (planter) {
      const { registerMovable } = prep(planter, x, z, rot, 1.0, 0, {
        id: structId, name: 'Blumen-Steintrog', radius: 1.3,
      });
      registerMovable();
    }
  }

  // 8. Kräuter-Trockengestell bei Maren (benutzbar)
  const herbRack = await load('herb_rack');
  if (herbRack) {
    const { wrap, pos, registerMovable } = prep(herbRack, 15.8, -18.5, -0.45, 1.0, 0, {
      id: 'town_decor_herb_rack', name: 'Kräuter-Trockengestell', radius: 1.3,
    });
    const h = G.interact?.add?.({
      id: 'decor_herb_rack', x: pos.x, z: pos.z, r: 2.0, y: 1.4,
      label: 'Kräuter-Trockengestell', sub: 'Kräuterduft prüfen [F]', color: '#a8e6b4', object: wrap,
      onUse: () => {
        G.fx?.burst?.('beam_sparkle', pos.x, 1.5, pos.z, { count: 14, color: '#a8e6b4', light: false });
        G.ui?.toast?.('Lavendel, Salbei und getrocknetes Glutblatt – Marens Vorrat duftet frisch.');
      },
    });
    if (h) handles.push(h);
    registerMovable(h);
  }

  // 9. Achteckiger Zierbrunnen mit Kristallspitze (benutzbar: volle Heilung!)
  const fountain = await load('stone_fountain');
  if (fountain) {
    const { wrap, pos, registerMovable } = prep(fountain, 8.8, 12.8, 0.2, 1.0, 0.90, {
      id: 'town_decor_stone_fountain', name: 'Quellbrunnen von Hallstein', radius: 2.2,
    });
    const wCry = fountain.getObjectByName('WaterCrystal');
    anims.push((dt) => {
      if (!wCry) return;
      wCry.rotation.y += dt * 0.7;
      wCry.position.y = 2.86 + Math.sin(time * 1.9) * 0.06;
    });
    const fl = G.lights?.add?.({ x: pos.x, y: 2.9, z: pos.z, color: 0x7ad8ff, intensity: 5.5, distance: 9, flicker: 0.04, priority: 0.5 });
    if (fl) lights.push(fl);
    const h = G.interact?.add?.({
      id: 'decor_stone_fountain', x: pos.x, z: pos.z, r: 2.6, y: 1.5,
      label: 'Quellbrunnen von Hallstein', sub: 'Frisches Wasser trinken [F]', color: '#8fd8ff', object: wrap,
      onUse: () => {
        if (G.player && G.player.maxHp) G.player.hp = G.player.maxHp;
        G.audio?.play?.('world_shrine_cleansed', { x: pos.x, z: pos.z });
        G.fx?.burst?.('beam_sparkle', pos.x, 2.2, pos.z, { count: 22, color: '#8fd8ff', light: false });
        G.ui?.toast?.('Klares Quellwasser belebt dich vollständig (100 % Leben).');
      },
    });
    if (h) handles.push(h);
    registerMovable(h, fl ? [fl] : []);
  }

  // 10. Waffenständer der Garde am Torplatz
  const wRack = await load('weapon_rack');
  if (wRack) {
    const { registerMovable } = prep(wRack, 5.8, -36.8, -0.35, 1.0, 0, {
      id: 'town_decor_weapon_rack', name: 'Waffenständer der Garde', radius: 1.3,
    });
    registerMovable();
  }

  // 11. Händlerkarren mit Stoffplane nahe Tamsins Markt
  const cart = await load('market_cart');
  if (cart) {
    const { registerMovable } = prep(cart, 21.8, -2.5, -1.15, 1.0, 0.60, {
      id: 'town_decor_market_cart', name: 'Händlerkarren', radius: 1.9,
    });
    registerMovable();
  }

  // 12. Blüten- & Ranken-Torbogen (Pergola) über dem Südweg (begehbar!)
  const arch = await load('waystone_arch');
  if (arch) {
    const { pos, registerMovable } = prep(arch, 0, 21.5, 0, 1.05, 0, {
      id: 'town_decor_waystone_arch', name: 'Blüten-Pergola', radius: 2.0,
    });
    const al = G.lights?.add?.({ x: pos.x, y: 3.1, z: pos.z, color: 0xffb257, intensity: 5.5, distance: 9, flicker: 0.06, priority: 0.4 });
    if (al) lights.push(al);
    registerMovable(null, al ? [al] : []);
  }

  // 13. Bewegliche Trainingspuppe der Garde am Torplatz (physikalisches Wippen auf [F]!)
  const dummy = await load('training_dummy');
  if (dummy) {
    const { wrap, pos, registerMovable } = prep(dummy, -7.8, -31.5, 0.4, 1.0, 0, {
      id: 'town_decor_training_dummy', name: 'Trainingspuppe der Garde', radius: 1.2,
    });
    const pivot = dummy.getObjectByName('DummyPivot');
    let dAng = 0, dVel = 0;
    anims.push((dt) => {
      if (!pivot) return;
      const acc = -24.0 * dAng - 2.6 * dVel;
      dVel += acc * dt;
      dAng += dVel * dt;
      pivot.rotation.x = dAng;
    });
    const h = G.interact?.add?.({
      id: 'decor_training_dummy', x: pos.x, z: pos.z, r: 2.0, y: 1.3,
      label: 'Trainingspuppe der Garde', sub: 'Schlag üben [F]', color: '#ffaa55', object: wrap,
      onUse: () => {
        dVel += 5.2;
        G.audio?.play?.('item_equip', { x: pos.x, z: pos.z });
        G.fx?.burst?.('ember', pos.x, 1.3, pos.z, { count: 10 });
        G.ui?.toast?.('Sauberer Treffer! Die Trainingspuppe schwingt kräftig zurück.');
      },
    });
    if (h) handles.push(h);
    registerMovable(h);
  }

  // 14. Sonnenuhr auf Steinsockel am Platz (liest aktuelle Tageszeit ab!)
  const sundial = await load('sundial');
  if (sundial) {
    const { wrap, pos, registerMovable } = prep(sundial, -2.5, 13.8, 0, 1.0, 0, {
      id: 'town_decor_sundial', name: 'Hallsteiner Sonnenuhr', radius: 1.2,
    });
    const h = G.interact?.add?.({
      id: 'decor_sundial', x: pos.x, z: pos.z, r: 2.0, y: 1.4,
      label: 'Hallsteiner Sonnenuhr', sub: 'Tageszeit ablesen [F]', color: '#ffd27d', object: wrap,
      onUse: () => {
        const hrs = Math.floor((G.dayNight?.timeOfDay ?? 0.5) * 24) % 24;
        const mins = Math.floor((((G.dayNight?.timeOfDay ?? 0.5) * 24) % 1) * 60);
        const ts = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')} Uhr`;
        G.ui?.toast?.(`Die Bronze-Sonnenuhr zeigt etwa ${ts} in den Wendelauen.`);
      },
    });
    if (h) handles.push(h);
    registerMovable(h);
  }

  // 15. Live-Animation für die neuen Blender-Portale (passgenauer Glut-Torbogen-Schleier + Rift + Station)
  let idleArchMesh = null;
  let idleArchMat = null;
  const ensureIdleArch = (tp) => {
    const oldVortex = tp.getObjectByName('PortalVortex');
    if (oldVortex) oldVortex.visible = false;
    if (idleArchMesh) return;
    idleArchMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
        void main(){
          vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
          float ay = 0.65;
          float d = p.y > ay ? length(vec2(p.x, (p.y - ay) / (1.0 - ay))) - 1.0 : max(abs(p.x) - 1.0, -p.y);
          if (d > 0.0) discard;
          float inside = smoothstep(0.0, -0.10, d);
          float rim = smoothstep(-0.14, -0.02, d) * inside;
          float n1 = noise(vec2(p.x * 3.0 + sin(uTime * 0.6 + p.y * 4.0) * 0.3, p.y * 4.2 - uTime * 0.75));
          float n2 = noise(vec2(p.x * 6.0 - uTime * 0.4, p.y * 7.0 - uTime * 1.1));
          float veil = smoothstep(0.25, 0.85, n1 * 0.65 + n2 * 0.5);
          float spark = smoothstep(0.95, 0.995, noise(vec2(p.x * 12.0, p.y * 16.0 - uTime * 2.0)));
          vec3 col = mix(vec3(0.22, 0.08, 0.04), vec3(1.0, 0.58, 0.18), veil);
          col += vec3(1.0, 0.84, 0.50) * rim * 1.65 + vec3(1.0, 0.92, 0.72) * spark * 1.4;
          float a = inside * (0.42 + 0.30 * veil + 0.35 * rim) * smoothstep(0.0, 0.14, p.y);
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.88));
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    idleArchMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.34, 3.54), idleArchMat);
    idleArchMesh.name = 'ArchPortalIdleCurtain';
    idleArchMesh.position.set(0, 2.24, 0);
    idleArchMesh.renderOrder = 2;
    tp.add(idleArchMesh);
  };

  anims.push((dt) => {
    const insts = G.townStructures?.instances;
    if (!insts) return;
    const tp = insts.get('town_portal')?.group;
    if (tp) {
      ensureIdleArch(tp);
      if (idleArchMesh) {
        // Wenn das aktive Rückkehr-Portal (G.portal.back) offen ist, übernimmt dessen kräftiger blauer Torbogen-Schleier
        idleArchMesh.visible = !G.portal?.back;
        if (idleArchMat) idleArchMat.uniforms.uTime.value = time;
      }
    }
    const rp = insts.get('town_rift_obelisk')?.group;
    if (rp) {
      const ro = rp.getObjectByName('RiftRingOuter');
      const ri = rp.getObjectByName('RiftRingInner');
      const rc = rp.getObjectByName('RiftCore');
      if (ro) ro.rotation.y += dt * 0.65;
      if (ri) { ri.rotation.y -= dt * 0.95; ri.rotation.x += dt * 0.35; }
      if (rc) { rc.rotation.y += dt * 0.55; rc.position.y = 2.25 + Math.sin(time * 2.0) * 0.12; }
    }
    const wp = insts.get('town_waypoint')?.group;
    if (wp) {
      const sc = wp.getObjectByName('StationCrystal');
      if (sc) { sc.rotation.y += dt * 0.5; sc.position.y = 3.85 + Math.sin(time * 1.6) * 0.08; }
    }
  });

  return {
    update(dt, realDt) {
      const d = Math.min(0.05, realDt || dt || 0.016);
      time += d;
      for (const fn of anims) fn(d);
    },
    dispose() {
      for (const h of handles) h?.remove?.();
      for (const l of lights) l?.remove?.();
      if (idleArchMesh) {
        idleArchMesh.parent?.remove?.(idleArchMesh);
        idleArchMesh.geometry?.dispose?.();
        idleArchMesh = null;
      }
      if (idleArchMat) {
        idleArchMat.dispose?.();
        idleArchMat = null;
      }
    },
  };
}

/**
 * Erzeugt begehbare Burgmauer-Segmente (wall_hallstein_walkable.glb) entlang einer Linie
 * und zwei patrouillierende Wachen oben auf dem Wehrgang (y = 2.75 m).
 */
export async function buildWalkableHallsteinWalls(group, H) {
  const walkers = [];
  let loaded = false;
  let gateLoaded = false;
  let towersLoaded = false;
  try {
    const [wallGltf, gateGltf, towerGltf] = await Promise.all([
      G.assets.loadGLB('assets/models/custom/wall_hallstein_walkable.glb').catch(() => null),
      G.assets.loadGLB('assets/models/custom/gate_hallstein.glb').catch(() => null),
      G.assets.loadGLB('assets/models/custom/tower_hallstein.glb').catch(() => null),
    ]);
    if (wallGltf?.scene) {
      loaded = true;
      const placeRun = (x1, z1, x2, z2, rotY) => {
        const len = Math.hypot(x2 - x1, z2 - z1);
        const count = Math.max(1, Math.round(len / 4.0));
        const dx = (x2 - x1) / count;
        const dz = (z2 - z1) / count;
        const sx = (len / count) / 4.0;
        // Alle Segmente eines Mauerabschnitts in je einem Zeichenaufruf pro Material
        const quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), scale = new THREE.Vector3(sx, 1, 1);
        wallGltf.scene.updateMatrixWorld(true);
        wallGltf.scene.traverse((src) => {
          if (!src.isMesh) return;
          const run = new THREE.InstancedMesh(src.geometry, src.material, count);
          for (let i = 0; i < count; i++) {
            const at = new THREE.Vector3(x1 + dx * (i + 0.5), 0, z1 + dz * (i + 0.5));
            run.setMatrixAt(i, new THREE.Matrix4().compose(at, quat, scale).multiply(src.matrixWorld));
          }
          run.name = 'hallstein_mauer';
          run.castShadow = true; run.receiveShadow = true;
          run.computeBoundingSphere();
          group.add(run);
        });
      };
      // Nordmauer links & rechts vom Torhaus
      placeRun(-H + 2, -H, -4.4, -H, 0);
      placeRun(4.4, -H, H - 2, -H, 0);
      // Westmauer entlang x = -H
      placeRun(-H, -H + 2, -H, H - 2, Math.PI / 2);

      // Einheitliches Torhaus mit gleicher dunkler Steintextur
      if (gateGltf?.scene) {
        gateLoaded = true;
        const gObj = gateGltf.scene.clone(true);
        gObj.position.set(0, 0, -H);
        gObj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
        group.add(gObj);
      }

      // Einheitliche Ecktürme mit gleicher dunkler Steintextur & Schieferdach
      if (towerGltf?.scene) {
        towersLoaded = true;
        for (const [x, z] of [[-H, -H], [H, -H], [-H, H]]) {
          const tObj = towerGltf.scene.clone(true);
          tObj.position.set(x, 0, z);
          tObj.rotation.y = Math.atan2(-x, -z);
          tObj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
          group.add(tObj);
        }
      }

      // Zwei patrouillierende Hallstein-Wachen oben auf dem Wehrgang (y = 2.75 m)
      const routes = [
        { a: { x: -36, z: -H + 0.1 }, b: { x: -8, z: -H + 0.1 }, speed: 1.35, t: 0.2, dir: 1 },
        { a: { x: -H + 0.1, z: -34 }, b: { x: -H + 0.1, z: 32 }, speed: 1.25, t: 0.5, dir: 1 },
      ];
      for (const r of routes) {
        let fig = null;
        let mixer = null;
        try {
          const loadedNpc = await loadNpcFigure?.('bram');
          if (loadedNpc?.root) {
            fig = loadedNpc.root;
            fig.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
            const clips = loadedNpc.animations || [];
            const walkClip = clips.find((c) => /^walk$/i.test(c.name))
              || clips.find((c) => /walk/i.test(c.name))
              || clips.find((c) => /run/i.test(c.name))
              || clips.find((c) => /idle/i.test(c.name))
              || clips[0];
            if (walkClip) {
              mixer = new THREE.AnimationMixer(fig);
              const act = mixer.clipAction(walkClip);
              act.setLoop(THREE.LoopRepeat, Infinity);
              act.timeScale = Math.max(0.75, Math.min(1.35, r.speed / (fig.userData?.speed_Walk || 1.15)));
              act.time = Math.random() * (walkClip.duration || 1);
              act.play();
              mixer.update(0);
            }
          }
        } catch (e) {}
        if (!fig) {
          fig = new THREE.Group();
          const body = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.28, 0.95, 4, 8),
            new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.75 })
          );
          body.position.y = 0.85;
          const head = new THREE.Mesh(
            new THREE.SphereGeometry(0.22, 8, 8),
            new THREE.MeshStandardMaterial({ color: 0xd9b89c, roughness: 0.7 })
          );
          head.position.y = 1.55;
          fig.add(body, head);
        }
        fig.position.set(r.a.x, 2.75, r.a.z);
        group.add(fig);
        walkers.push({ fig, mixer, ...r, dist: Math.hypot(r.b.x - r.a.x, r.b.z - r.a.z) || 1, phase: Math.random() * 6 });
      }
    }
  } catch (e) {
    console.warn('[town] walkable wall fallback', e);
  }

  return {
    loaded,
    gateLoaded,
    towersLoaded,
    update(dt) {
      const d = Math.min(0.05, dt || 0.016);
      for (const w of walkers) {
        w.t += (w.speed / w.dist) * d * w.dir;
        if (w.t >= 1) { w.t = 1; w.dir = -1; }
        else if (w.t <= 0) { w.t = 0; w.dir = 1; }
        const x = w.a.x + (w.b.x - w.a.x) * w.t;
        const z = w.a.z + (w.b.z - w.a.z) * w.t;
        w.phase += d * 6.5;
        const bob = w.mixer ? 0 : Math.abs(Math.sin(w.phase)) * 0.05;
        w.fig.position.set(x, 2.75 + bob, z);
        const dx = (w.b.x - w.a.x) * w.dir;
        const dz = (w.b.z - w.a.z) * w.dir;
        w.fig.rotation.y = Math.atan2(dx, dz);
        if (w.mixer) w.mixer.update(d);
      }
    },
  };
}
