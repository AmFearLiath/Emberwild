// Node verification test for Building Workshop Styles & Textures
import fs from 'fs';

// Mock minimal browser globals and THREE for headless testing
global.window = {};
global.document = {};

class MockColor {
  constructor(c = 0xffffff) {
    this.hex = c;
  }
  set(c) { this.hex = c; return this; }
  setHex(c) { this.hex = c; return this; }
  getHex() { return this.hex; }
  lerp() { return this; }
}

class MockMaterial {
  constructor(name = '') {
    this.name = name;
    this.color = new MockColor();
    this.roughness = 0.5;
    this.metalness = 0.0;
    this.map = null;
    this.normalMap = null;
    this.roughnessMap = null;
    this.userData = {};
  }
  clone() {
    const m = new MockMaterial(this.name);
    m.color = new MockColor(this.color.hex);
    m.roughness = this.roughness;
    m.metalness = this.metalness;
    m.map = this.map;
    m.userData = { ...this.userData };
    return m;
  }
}

class MockMesh {
  constructor(name = '', materials = []) {
    this.isMesh = true;
    this.name = name;
    this.material = materials;
    this.userData = {};
  }
  traverse(cb) {
    cb(this);
  }
}

global.THREE = {
  Color: MockColor,
  DoubleSide: 2,
  RepeatWrapping: 1000,
  SRGBColorSpace: 'srgb',
  TextureLoader: class {
    load(url, cb) {
      return { url, needsUpdate: false };
    }
  }
};

// Import buildingBlueprints
const bb = await import('../src/worldsys/buildingBlueprints.js');
console.log('✅ buildingBlueprints loaded successfully!');

console.log('Total Architectural Styles:', bb.ARCHITECTURAL_STYLES.length);
console.log('Total Roof Styles:', bb.ROOF_STYLES.length);
console.log('Total Surface Textures:', Object.keys(bb.SURFACE_TEXTURES).length);

if (bb.ARCHITECTURAL_STYLES.length !== 14) {
  throw new Error(`Expected 14 architectural styles, got ${bb.ARCHITECTURAL_STYLES.length}`);
}
if (bb.ROOF_STYLES.length !== 6) {
  throw new Error(`Expected 6 roof styles, got ${bb.ROOF_STYLES.length}`);
}

// 1. Test Wall Multi-Material Mesh with applyArchitecturalStyleToMesh
const wallMesh = new MockMesh('Wall_Plaster_Straight_Base', [
  new MockMaterial('MI_WoodTrim'),
  new MockMaterial('MI_Plaster'),
  new MockMaterial('MI_Brick')
]);

const styleSet1 = bb.getArchitecturalStyleConfig('voll_bruchstein');
console.log('\n--- Testing Style "voll_bruchstein" ---');
console.log('Config:', styleSet1);
bb.applyArchitecturalStyleToMesh(wallMesh, styleSet1);
console.log('Upper material slot appliedSurface:', wallMesh.material[1].userData.appliedSurface);
console.log('Lower material slot appliedSurface:', wallMesh.material[2].userData.appliedSurface);
console.log('Frame material slot appliedSurface:', wallMesh.material[0].userData.appliedSurface);

if (wallMesh.material[1].userData.appliedSurface !== 'unevenbrick') {
  throw new Error('Expected upper to be unevenbrick for voll_bruchstein');
}
if (wallMesh.material[2].userData.appliedSurface !== 'unevenbrick') {
  throw new Error('Expected lower to be unevenbrick for voll_bruchstein');
}

// 2. Test Roof Multi-Material Mesh with applyArchitecturalStyleToMesh
console.log('\n--- Testing Roof Styles ---');
for (const roof of bb.ROOF_STYLES) {
  const roofMesh = new MockMesh('Roof_RoundTiles_4x4', [
    new MockMaterial('MI_WoodTrim'),
    new MockMaterial('MI_RoundTiles')
  ]);

  bb.applyArchitecturalStyleToMesh(roofMesh, null, roof.id);
  const tileMat = roofMesh.material[1];
  const woodMat = roofMesh.material[0];

  console.log(`Roof ${roof.id}: tileColor=0x${tileMat.color.hex.toString(16)}, woodColor=0x${woodMat.color.hex.toString(16)}, appliedRoof=${tileMat.userData.appliedRoofStyle}`);
  
  if (tileMat.userData.appliedRoofStyle !== roof.id) {
    throw new Error(`Expected tileMat appliedRoofStyle to be ${roof.id}`);
  }
}

// 3. Test resolveComponentEffectivePart for roof and wall
console.log('\n--- Testing resolveComponentEffectivePart ---');
const wallComp = { id: 'c1', assetId: 'part_village_wall_plaster' };
const roofComp = { id: 'r1', assetId: 'part_village_roof_round_4x4' };
const bp = { styleSet: 'putz_quaderstein', roofStyle: 'schiefer' };

const effWall = bb.resolveComponentEffectivePart(wallComp, bp);
const effRoof = bb.resolveComponentEffectivePart(roofComp, bp);
console.log('Effective Wall Part:', effWall?.id, effWall?.style);
console.log('Effective Roof Part:', effRoof?.id, effRoof?.style);

if (!effWall) throw new Error('Effective wall part null');
if (!effRoof) throw new Error('Effective roof part null');

// 4. Test resolveComponentStyleConfig for roof vs wall
const wallStyleCfg = bb.resolveComponentStyleConfig(wallComp, bp);
const roofStyleCfg = bb.resolveComponentStyleConfig(roofComp, bp);
console.log('Wall Style Config:', wallStyleCfg?.upper, wallStyleCfg?.lower);
console.log('Roof Style Config (must be null):', roofStyleCfg);

if (!wallStyleCfg) throw new Error('wallStyleCfg should be defined');
if (roofStyleCfg !== null) throw new Error('roofStyleCfg should be null (handled by roofStyleId)');

console.log('\n✨ ALL TESTS PASSED SUCCESSFULLY! ✨');

