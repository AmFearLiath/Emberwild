// Hero x-ray (readability inside a crowd, Brief "hordes", DESIGN §1): wherever the hero — or the ground ring under him —
// is hidden behind something else (a pack of bone-white ghouls, a knight, a gravestone), a flat warm silhouette of him
// shows through, so the player always finds his hero at a glance.
//
// How: every hero material writes stencil = 1 where the hero is visible (applyHeroRim, heroMarker.js; the hero meshes
// draw after all other opaque objects so "visible" is final). Every hero mesh
// gets an x-ray twin (same geometry, same skeleton, identity transform under it) drawn LAST in the same scene render
// (renderOrder 990+) with depthFunc GREATER (only fragments hidden behind something) and the stencil test "1 > stencil":
// never over the hero's own visible pixels (no self-x-ray of an arm behind the torso), and the first x-ray fragment
// writes 1 so overlapping parts do not stack alpha. It has to live inside the one scene render: the composer's MSAA
// target drops colour and depth after each resolve, so a separate pass could not depth-test against the scene.
import * as THREE from 'three';

const STENCIL = {
  stencilWrite: true, stencilRef: 1, stencilFunc: THREE.GreaterStencilFunc,
  stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.ReplaceStencilOp,
  stencilFuncMask: 0xff, stencilWriteMask: 0xff,
};

/** Look of the silhouette (warm hero colour, below the bloom threshold). */
export const XRAY = { color: 0xff7a2c, opacity: 0.55, ringColor: 0xffc080, ringOpacity: 0.85, gap: 0.4, ringGap: 0.3 };

/**
 * Pull the twin `XRAY.gap` metres toward the camera in view space: GREATER then passes only where the occluder stands
 * at least that far in front of the hero's surface — a body or a gravestone, not the grass tuft at his feet.
 */
function pullToCamera(m, gap) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
	mvPosition.z += ${gap.toFixed(3)};
	gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => 'heroXrayPull' + gap;
  return m;
}

const HERO_ORDER = 20;
let _mat = null;
function bodyMat() {
  if (!_mat) {
    _mat = pullToCamera(new THREE.MeshBasicMaterial({
      color: XRAY.color, transparent: true, opacity: XRAY.opacity, depthTest: true, depthWrite: false,
      depthFunc: THREE.GreaterDepth, fog: false, toneMapped: false, ...STENCIL,
    }), XRAY.gap);
    _mat.name = 'heroXray';
  }
  return _mat;
}

/** Stencil setup for a visible hero material: writes 1 wherever the hero passes the depth test. */
export function heroStencil(m) {
  m.stencilWrite = true;
  m.stencilRef = 1;
  m.stencilFunc = THREE.AlwaysStencilFunc;
  m.stencilZPass = THREE.ReplaceStencilOp;
  m.stencilFail = THREE.KeepStencilOp;
  m.stencilZFail = THREE.KeepStencilOp;
  m.stencilWriteMask = 0xff;
  return m;
}

function makeTwin(mesh) {
  let twin;
  if (mesh.isSkinnedMesh) {
    twin = new THREE.SkinnedMesh(mesh.geometry, bodyMat());
    twin.bindMode = mesh.bindMode;
    twin.bind(mesh.skeleton, mesh.bindMatrix);
  } else twin = new THREE.Mesh(mesh.geometry, bodyMat());
  twin.name = mesh.name + '_xray';
  twin.userData.xrayTwin = true;
  twin.renderOrder = 990;
  twin.castShadow = false; twin.receiveShadow = false;
  twin.frustumCulled = false;
  twin.raycast = () => {};
  mesh.add(twin);
  mesh.userData.xray = twin;
  return twin;
}

let _ringTex = null;
/** Ring-only texture for the x-ray (the visible ring's map also carries a dark contact shadow, which must not show). */
function ringTex() {
  if (_ringTex) return _ringTex;
  const S = 256, C = S / 2, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(C, C, C * 0.7, C, C, C * 0.96);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  gr.addColorStop(0.6, 'rgba(255,255,255,1)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(C, C, C, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,1)';
  g.beginPath(); g.moveTo(C, S - 6); g.lineTo(C - 15, S - 30); g.lineTo(C, S - 23); g.lineTo(C + 15, S - 30); g.closePath(); g.fill();
  _ringTex = new THREE.CanvasTexture(c);
  _ringTex.colorSpace = THREE.SRGBColorSpace;
  return _ringTex;
}

function ringTwin(ring) {
  const m = pullToCamera(new THREE.MeshBasicMaterial({
    // alphaTest: the plane's empty texels must not write the stencil (they would mask the body silhouette)
    map: ringTex(), color: XRAY.ringColor, transparent: true, opacity: XRAY.ringOpacity, alphaTest: 0.04, depthTest: true,
    depthWrite: false, depthFunc: THREE.GreaterDepth, toneMapped: false, fog: false, ...STENCIL,
  }), XRAY.ringGap);
  const twin = new THREE.Mesh(ring.geometry, m);
  twin.name = 'heroRing_xray';
  twin.userData.xrayTwin = true;
  twin.renderOrder = 989;                // before the body twin: the body silhouette wins where both overlap
  twin.frustumCulled = false;
  twin.raycast = () => {};
  ring.add(twin);
  ring.userData.xray = twin;
  return twin;
}

/** Per-frame upkeep (Player.update): twins for new meshes (equipment swaps), visibility by game state. */
export class HeroXray {
  constructor(player) {
    this.player = player;
    this.enabled = true;
    this._scanT = 0;
    this._model = null;
    this._on = null;
    this.count = 0;
  }

  update(dt, on) {
    const p = this.player;
    const model = p.model;
    this._scanT -= dt;
    if (model && (model !== this._model || this._scanT <= 0)) {
      this._model = model;
      this._scanT = 0.25;
      let n = 0;
      model.root.traverse((o) => {
        if (!o.isMesh || o.userData.xrayTwin) return;
        // the hero draws LAST among the opaque objects, so his stencil marks only pixels where he really is visible
        // (instanced monster meshes sort by one huge bounding sphere and could otherwise cover him after he marked them)
        if (!o.material || !o.material.transparent) o.renderOrder = Math.max(o.renderOrder, HERO_ORDER);
        if (!o.userData.xray || o.userData.xray.parent !== o) makeTwin(o);
        const tw = o.userData.xray;
        // a skinned mesh re-bound to another skeleton (model swap) needs a fresh twin
        if (o.isSkinnedMesh && tw.skeleton !== o.skeleton) { o.remove(tw); makeTwin(o); }
        n++;
      });
      if (p.ring && !p.ring.userData.xray) ringTwin(p.ring);
      this.count = n;
      this._on = null;
    }
    const want = !!(on && this.enabled);
    if (want !== this._on && model) {
      this._on = want;
      model.root.traverse((o) => { if (o.userData.xrayTwin) o.visible = want; });
      if (p.ring && p.ring.userData.xray) p.ring.userData.xray.visible = want;
    }
  }
}
