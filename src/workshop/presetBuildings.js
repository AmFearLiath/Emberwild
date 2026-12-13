// Die mitgelieferten Bauwerke der Werkstatt.
//
// Jedes Haus entsteht auf dem 2-Meter-Raster aus denselben Handgriffen: Wandring, Geschossdecke, Dach, Kamin, Einrichtung.
// Koordinaten: Vorderseite +z, Boden y = 0, Geschosshöhe 3 m. Ein Wandring wird je Seite als Zeichenkette beschrieben,
// ein Zeichen je 2 m, von außen gesehen von links nach rechts:
//   #  geschlossen     w  breites Fenster     r  breites Rundbogenfenster     t  schmales Fenster
//   D  Tür gerade      R  Rundbogentür        A  offener Rundbogen            g  Holzgitter       .  offen

const PI = Math.PI, H = PI / 2;
const r3 = (v) => Math.round(v * 1000) / 1000;

const WALLS = {
  // Fachwerk über alle Höhe
  timber: { '#': 'wall_plaster', w: 'wall_win_flat2', r: 'wall_wood_win_wide_round', t: 'wall_wood_win_round', D: 'wall_wood_door_flat', R: 'wall_wood_door_round', A: 'wall_wood_door_round', g: 'wall_woodgrid', corner: 'wood_corner' },
  // Steinsockel, darüber Putz
  base: { '#': 'wall_plaster_stone_base', w: 'wall_win_wide', r: 'wall_win_wide_round', t: 'wall_win_round', D: 'wall_door_flat', R: 'wall_door_round', A: 'wall_door_round', corner: 'brick_corner' },
  stone: { '#': 'wall_brick', w: 'wall_brick_win_wide', r: 'wall_brick_win_wide_round', t: 'wall_brick_win_thin', D: 'wall_brick_door_flat', R: 'wall_brick_door_round', A: 'wall_brick_door_round', corner: 'brick_corner' },
};
const PANES = { w: 'window_glass', r: 'win_wide_round', t: 'win_thin_round' };
const SHUTTERS = { w: 'window_shutters', r: 'shutters_wide_round_open', t: 'shutters_thin_open' };

class House {
  constructor() { this.list = []; }

  /** Ein Bauteil. `a` ohne Vorsatz meint das Dorf-Set, sonst prop:…, custom:…, nature:…, farm:…, path:… */
  put(a, x, y, z, rot = 0, o = {}) {
    const id = a.includes(':') ? `part_${a.replace(':', '_')}` : `part_village_${a}`, s = o.s ?? 1;
    const scale = typeof s === 'number' ? { x: s, y: s, z: s } : { x: s[0], y: s[1], z: s[2] };
    this.list.push({ id: `b${this.list.length + 1}`, assetId: id, position: { x: r3(x), y: r3(y), z: r3(z) }, rotation: { x: 0, y: r3(rot), z: 0 }, scale, tint: o.tint || null });
    return this;
  }

  /** Wandring um w × d Meter. sides: { s, n, e, w } = vorn, hinten, rechts, links. */
  ring(kind, w, d, y, sides, { shutters = true, corners = true, door = 'door_4', cx = 0, cz = 0 } = {}) {
    const set = WALLS[kind], brick = kind !== 'timber';
    const frame = { s: [cx, cz + d / 2, 0, w], e: [cx + w / 2, cz, H, d], n: [cx, cz - d / 2, PI, w], w: [cx - w / 2, cz, -H, d] };
    for (const [k, text] of Object.entries(sides)) {
      const [ox, oz, rot, len] = frame[k], c = Math.cos(rot), s = Math.sin(rot);
      [...text].forEach((ch, i) => {
        if (ch === '.') return;
        const at = (lx) => [ox + lx * c, oz - lx * s], mid = -len / 2 + 1 + i * 2, [x, z] = at(mid);
        this.put(set[ch], x, y, z, rot);
        if (PANES[ch]) { this.put(PANES[ch], x, y, z, rot); if (shutters) this.put(SHUTTERS[ch], x, y, z, rot); }
        if (ch === 'D' || ch === 'R') {
          const flat = ch === 'D', [dx, dz] = at(mid - 0.5);
          this.put(brick ? (flat ? 'doorframe_flat' : 'brick_doorframe') : flat ? 'doorframe_wood_flat' : 'doorframe_wood_round', x, y, z, rot);
          this.put(`${door}_${flat ? 'flat' : 'round'}`, dx, y, dz, rot);
        }
      });
    }
    if (corners) for (const [sx, sz, rot] of [[-1, 1, 0], [1, 1, H], [1, -1, PI], [-1, -1, -H]]) this.put(set.corner, cx + sx * w / 2, y, cz + sz * d / 2, rot);
    return this;
  }

  /** Boden in 2-Meter-Platten; skip(x, z) lässt Öffnungen frei. */
  floor(tile, w, d, y, skip = null, cx = 0, cz = 0) {
    for (let x = -w / 2 + 1; x < w / 2; x += 2) for (let z = -d / 2 + 1; z < d / 2; z += 2) if (!skip?.(x + cx, z + cz)) this.put(tile, x + cx, y, z + cz);
    return this;
  }

  /** Satteldach, First in z-Richtung, mit gemauerten Giebeln an beiden Enden. */
  roof(w, d, y, { supports = false } = {}) {
    this.put(`roof_round_${w}x${d}`, 0, y, 0);
    this.put(`roof_front_brick${w}`, 0, y, d / 2, 0);
    this.put(`roof_front_brick${w}`, 0, y, -d / 2, PI);
    if (supports) this.put('roof_supports', 0, y, d / 2 + 0.1, 0, { s: [w / 5.48, 1, 1] });
    return this;
  }

  /** Schornstein aus ineinandergesteckten Stücken von y0 bis mindestens y1. rot zeigt mit der hohen Kante zum Raum. */
  chimney(x, z, rot, y0, y1) {
    let y = y0, s = 1.25;
    for (let i = 0; i < 12; i++) {
      this.put('prop_chimney', x, y, z, rot, { s: [s, 1, s] });
      if (y + 3.15 >= y1) break;
      y += 1.85; s *= 0.975;
    }
    return this;
  }

  /** Offene Feuerstelle an einer Wand. rot = Blickrichtung in den Raum. */
  hearth(x, z, rot, top) {
    const c = Math.cos(rot), s = Math.sin(rot), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    for (const side of [-1, 1]) { const [px, pz] = at(side * 0.82, 0.42); this.put('halfwall_brick', px, 0, pz, rot + H, { s: [0.46, 0.92, 0.8] }); }
    const [fx, fz] = at(0, 0.5);
    this.put('prop:campfire', fx, 0.02, fz, rot, { s: 0.5 });
    const [mx, mz] = at(0, 0.6);   // der Schlot bleibt innerhalb der Wand
    this.put('border', ...[at(0, 0)[0], 1.38, at(0, 0)[1]], rot, { s: [0.98, 1.2, 1.35] });
    return this.chimney(mx, mz, rot - H, 1.45, top);
  }

  /** Gerade Treppe über ein Geschoss; (x, z) ist der Fuß, rot = 0 steigt nach hinten (−z). */
  stairs(x, y, z, rot = 0) { return this.put('stairs_solid', x, y, z, rot); }

  /** Dinge, die auf einem Tisch stehen. */
  onTable(x, y, z, things) { for (const [a, dx, dz, rot = 0, o] of things) this.put(a, x + dx, y, z + dz, rot, o); return this; }

  /** Laterne an einer Außenwand mit Blickrichtung rot. */
  lantern(x, y, z, rot) { return this.put('prop:wall_lantern', x, y, z, rot); }
}

// ---- Nordische Holzfällerhütte ------------------------------------------------------------------------------------
function cabin() {
  const h = new House();
  h.ring('base', 6, 6, 0, { s: 'wDw', n: '#t#', e: '#w#', w: 'w##' }, { door: 'door_8' });
  h.floor('floor_wood', 6, 6, 0.02);
  h.roof(6, 6, 3);
  h.hearth(2.85, -1, -H, 8.4);
  // Schlafen, essen, verstauen
  h.put('prop:bed_single', -1.95, 0, -1.65, 0);
  h.put('prop:nightstand', -0.55, 0, -2.6, 0).put('prop:candle', -0.5, 1.21, -2.6);
  h.put('prop:chest', -1.95, 0, 0.2, 0, { tint: 'wood_walnut', s: 0.9 });
  h.put('prop:table_large', -0.9, 0, 1.6, 0, { s: [0.75, 1, 1] }).onTable(-0.9, 0.81, 1.6, [['prop:plate', -0.4, 0.15], ['prop:mug', -0.1, 0.2, 0.6], ['prop:plate', 0.45, -0.12], ['prop:candle_triple', 0.15, -0.12]]);
  h.put('prop:stool', -1.3, 0, 0.75).put('prop:chair', -2.35, 0, 1.65, H);
  h.put('prop:shelf_simple', 1.4, 1.75, -2.9, 0).put('prop:pot', 1.2, 1.86, -2.7).put('prop:vase_tall', 1.65, 1.86, -2.7, 0, { s: 0.7 });
  h.put('prop:crate_wooden', 1.1, 0.07, -2.3, 0.1, { s: 0.8 }).put('prop:bag', 1.95, 0, -2.45, 0.6);
  h.put('prop:peg_rack', 2.9, 1.8, 1.6, -H);
  // Holzplatz
  h.lantern(1.15, 1.35, 3.1, 0);
  h.put('prop:woodpile', -4.3, 0, 0.6, -H).put('prop:woodpile', -4.3, 0, -1.6, -H);
  h.put('prop:workbench', 4.1, 0, 1.3, H).put('prop:bucket', 4.3, 0.89, 1.8, 0.4).put('prop:rope', 4.2, 0.89, 0.85);
  h.put('prop:whetstone', 4.3, 0, -0.9, H + 0.2);
  h.put('prop:bench', -2.2, 0, 3.75, 0, { s: [0.8, 1, 1] }).put('prop:barrel', 2.6, 0, 3.65).put('crate', 3.45, 0, 3.6, 0.3, { s: 0.75 });
  h.put('path:cobble_round', 0, 0.01, 4.9, 0, { s: [0.8, 1, 0.8] });
  h.put('nature:bush_common', -4.6, 0, -3.3, 0.5, { s: 0.8 }).put('nature:fern', 3.9, 0, -3.1, 0, { s: 0.6 });
  return h.list;
}

// ---- Gelehrten-Pavillon der Zitadelle -----------------------------------------------------------------------------
function pavilion() {
  const h = new House();
  h.ring('stone', 6, 6, 0, { s: 'AAA', n: '#r#', e: 'AAA', w: 'AAA' }, { shutters: false });
  for (const s of [-1, 1]) for (const z of [-2, 2]) h.put('halfwall_woodgrid', s * 3, 0, z, s * H, { s: [0.72, 0.62, 0.6] });
  h.floor('floor_brick', 6, 6, 0.02);
  h.roof(6, 6, 3);
  // Buchwand
  for (const x of [-2.05, 2.05]) h.put('prop:bookcase', x, 0.02, -2.72, 0, { tint: 'wood_mahogany' });
  h.put('prop:cabinet', 0, 0.02, -2.72, 0, { tint: 'wood_mahogany' }).put('prop:book_stack', -0.35, 1.02, -2.7, 0.3).put('prop:vase_tall', 0.35, 1.02, -2.7, 0, { s: 0.8 });
  // Schreibtische
  h.put('prop:table_large', 0, 0.02, -0.5, 0, { tint: 'wood_mahogany' }).onTable(0, 0.83, -0.5, [['prop:book_group', -0.85, -0.2], ['prop:scroll', 0.1, 0.1, 0.4], ['prop:scroll', 0.4, 0.22, -0.3], ['prop:book_stack', 0.95, -0.15, 0.7], ['prop:candle_triple', 0.25, -0.28], ['prop:chalice', -0.3, 0.2]]);
  h.put('prop:chair', -0.6, 0.02, 0.45, PI, { tint: 'wood_mahogany' }).put('prop:chair', 0.65, 0.02, 0.5, PI - 0.25, { tint: 'wood_mahogany' }).put('prop:chair', 0, 0.02, -1.45, 0, { tint: 'wood_mahogany' });
  for (const s of [-1, 1]) h.put('prop:bookstand', s * 2.1, 0.02, 0.9, -s * 0.7, { tint: 'wood_mahogany' }).put('prop:candle_stand', s * 2.35, 0.02, -1.5);
  h.put('prop:chandelier', 0, 4.4, 0.3);
  // Außen
  for (const s of [-1, 1]) {
    h.lantern(s * 1, 1.5, 3.12, 0);
    h.put('prop:banner_2', s * 3.05 + (s > 0 ? 0.1 : -0.1), 2.35, 0, s > 0 ? 0 : PI, { tint: 'cloth_azure', s: 0.7 });
    h.put('custom:flower_planter', s * 2.3, 0, 4.1);
    h.put('custom:ornate_bench', s * 4.4, 0, 1.9, s * H);
    h.put('nature:bush_flowers', s * 3.9, 0, -3.4, s, { s: 0.7 });
  }
  h.put('custom:sundial', 0, 0, 6.2).put('path:cobble_round', 0, 0.01, 5.2);
  return h.list;
}

// ---- Fachwerk-Bauernhaus ------------------------------------------------------------------------------------------
function farmhouse() {
  const h = new House();
  const hole = (x, z) => x > 1.9 && z > -3 && z < 1;
  h.ring('base', 6, 8, 0, { s: 'wRw', n: '#w#', e: 'w##w', w: 'w#ww' }, { door: 'door_4' });
  h.ring('timber', 6, 8, 3, { s: 'wDw', n: 'w#w', e: '#ww#', w: 'w#tw' }, { door: 'door_8' });
  h.floor('floor_wood', 6, 8, 0.02);
  h.floor('floor_wood_light', 6, 8, 3.02, hole);
  h.roof(6, 8, 6);
  h.hearth(-2.85, 1, H, 11.4);
  h.stairs(2, 0.02, 0.95, 0);
  // Geländer um die Treppenöffnung
  h.put('balcony_simple', 2, 3.02, 0.02, 0, { s: [0.95, 0.9, 1] });
  h.put('balcony_simple', 2, 3.02, 0, -H).put('balcony_simple', 2, 3.02, -2, -H);
  // Balkon über dem Eingang
  h.put('floor_wood', 0, 3, 5).put('overhang_plaster', 0, 3.02, 5).put('balcony', 0, 3, 5);
  h.put('balcony', 0, 3, 5, H).put('balcony', 0, 3, 5, -H);
  for (const s of [-1, 1]) h.put('prop_support', s * 0.9, 0, 4.05);
  // Stube
  h.put('prop:table_large', 0, 0.02, 2.1, 0).onTable(0, 0.83, 2.1, [['prop:plate', -0.75, 0.2], ['prop:plate', 0.7, 0.2], ['prop:plate', -0.2, -0.22], ['prop:mug', -0.45, 0.25, 0.5], ['prop:mug', 1, 0.2, 2], ['prop:vase', 0.2, 0, 0, { s: 0.55 }]]);
  h.put('prop:chair', -0.6, 0.02, 2.95, PI).put('prop:chair', 0.6, 0.02, 2.95, PI).put('prop:bench', 0, 0.02, 1.3, 0, { s: [0.85, 1, 1] });
  h.put('prop:cauldron', -1.7, 0.02, 0.15, 0, { s: 0.75 });
  h.put('prop:cabinet', -1.9, 0.02, -3.7, 0).put('prop:pot', -2.2, 1.02, -3.7).put('prop:vase_tall', -1.6, 1.02, -3.7);
  h.put('prop:shelf_simple', -2.9, 1.75, -1, H).put('prop:pot', -2.7, 1.86, -1.25, 0, { s: 0.8 }).put('prop:mug', -2.7, 1.86, -0.7);
  h.put('prop:barrel', 0.4, 0.02, -3.45).put('prop:crate_carrot', -0.45, 0.02, -3.5, 0.2).put('prop:bag', 1.2, 0.02, -3.5, 0.5).put('prop:barrel_apples', 2.5, 0.02, 3.3);
  h.put('prop:chandelier', -0.2, 2.98, 2, 0, { s: 0.75 });
  // Schlafkammer
  h.put('prop:bed', -1.3, 3.02, -2.6, 0).put('prop:nightstand', -2.65, 3.02, -3.65).put('prop:candle', -2.6, 4.23, -3.65);
  h.put('prop:bed_single', -1.4, 3.02, 2.5, H, { s: 0.9 }).put('prop:chest', -2.4, 3.02, 0.3, H).put('prop:cabinet', 0.2, 3.02, -3.7);
  h.put('prop:vase', 0.2, 4.02, -3.7, 0, { s: 0.6 }).put('prop:stool', 2.4, 3.02, 2.4).put('prop:chandelier', 0, 8.2, 0, 0, { s: 0.8 });
  // Hof
  h.lantern(-1, 1.4, 4.1, 0).lantern(1, 1.4, 4.1, 0);
  h.put('custom:flower_planter', -2, 0, 4.75).put('custom:flower_planter', 2, 0, 4.75);
  h.put('vine1', -3.15, 4.2, -0.9, -H).put('vine2', 3.15, 2.6, -1, H).put('vine4', 2.2, 2.9, -4.14, PI);
  h.put('prop:bench', -3.9, 0, 1.9, -H, { s: [0.8, 1, 1] }).put('prop:woodpile', 4, 0, -1.2, H).put('prop:bucket', 3.7, 0, 1.3).put('farm:hay_bale', 4.1, 0, 2.6, 0.3).put('farm:crate_apple', 3.75, 0, 3.7, 1.4);
  h.put('path:cobble_round', 0, 0.01, 6.2, 0, { s: [0.9, 1, 0.9] });
  return h.list;
}

// ---- Taverne Zum Goldenen Funken ----------------------------------------------------------------------------------
function tavern() {
  const h = new House();
  h.ring('stone', 8, 12, 0, { s: 'rRRr', n: '#tt#', e: 'r#rr#r', w: 'rr##rr' }, { door: 'door_8' });
  h.ring('timber', 8, 12, 3, { s: 'wrrw', n: 'w##w', e: 'w#ww#w', w: 'ww##ww' });
  h.floor('floor_unevenbrick', 8, 12, 0.02, (x, z) => z > -2);
  h.floor('floor_wood', 8, 12, 0.02, (x, z) => z < -2);
  // Galerie über der hinteren Hälfte; vorn reicht die Festhalle bis unters Dach
  h.floor('floor_wood_light', 8, 12, 3.02, (x, z) => z > 0 || (x > 2 && z > -5));
  for (const x of [-3, -1, 1]) h.put('balcony', x, 3.02, -1.02);
  h.put('overhang_plaster', -3, 3, -1).put('overhang_plaster', -1, 3, -1).put('overhang_plaster', 1, 3, -1);
  for (const x of [-2, 0]) h.put('wood_corner', x, 0, -0.15, 0, { s: [1.4, 0.96, 1.4] });
  h.put('wood_corner', 2, 0, -0.15, 0, { s: [1.4, 0.96, 1.4] });
  h.stairs(3, 0.02, -0.6, 0);
  h.put('balcony', 3, 3.02, -1.0, -H).put('balcony', 3, 3.02, -3, -H);
  h.roof(8, 12, 6, { supports: true });
  h.hearth(-3.85, 1, H, 12.9);
  h.hearth(-3.85, -1, H, 12.9);
  // Festtafeln
  for (const x of [-1.15, 1.85]) for (const z of [1.5, 4.1]) {
    h.put('prop:table_large', x, 0.02, z, 0, { s: [0.9, 1, 1.05] }).put('prop:bench', x, 0.02, z + 0.95, 0, { s: [0.85, 1, 1] }).put('prop:bench', x, 0.02, z - 0.95, 0, { s: [0.85, 1, 1] });
    h.onTable(x, 0.83, z, [['prop:mug', -0.9, 0.25, 0.5], ['prop:mug', 0.35, -0.25, 2], ['prop:mug', 0.9, 0.22, 1], ['prop:plate', -0.45, 0.22], ['prop:plate', 0.75, -0.2], ['prop:candle_triple', 0, 0], ['prop:chalice', -0.75, -0.22]]);
  }
  // Schanktheke unter der Galerie
  for (const x of [-2.3, -0.95, 0.4]) h.put('prop:cabinet', x, 0.02, -2.2, 0, { s: [1, 1.05, 1.5], tint: 'wood_walnut' });
  h.onTable(-1, 1.07, -2.2, [['prop:mug', -1.5, 0.1], ['prop:mug', -1.25, -0.05, 1], ['prop:chalice', 0.2, 0], ['prop:plate', 0.8, 0.05], ['prop:candle', 1.7, 0]]);
  for (const x of [-2.3, -0.95, 0.4]) h.put('prop:stool', x, 0.02, -1.4);
  h.put('prop:barrel_holder', -3.1, 0.02, -5.45).put('prop:barrel_holder', -1.6, 0.02, -5.45).put('prop:barrel', -0.5, 0.02, -5.5).put('prop:barrel_apples', 0.35, 0.02, -5.5);
  h.put('prop:shelf_bottles', -2.3, 1.6, -5.9).put('prop:shelf_bottles', -0.4, 1.6, -5.9);
  h.put('prop:crate_wooden', 1.4, 0.09, -5.3, 0.15).put('prop:bag', -3.5, 0.02, -3.9);
  h.put('prop:chandelier', 0.4, 7.6, 3, 0, { s: 1.5 }).put('prop:chandelier', -1, 2.98, -3.4, 0, { s: 0.8 });
  h.put('prop:shield', -3.9, 2.6, 4.9, H).put('prop:shield', 3.9, 2.6, 1, -H).put('prop:torch_wall', 3.9, 1.9, 2, -H).put('prop:torch_wall', -3.9, 1.9, 2.9, H);
  // Gästelager auf der Galerie
  h.put('prop:bed_single', -2.9, 3.02, -4.6, 0).put('prop:bed_single', -0.5, 3.02, -4.6, 0).put('prop:nightstand', -1.7, 3.02, -5.6).put('prop:candle', -1.65, 4.23, -5.6);
  h.put('prop:chest', -2.9, 3.02, -2.8).put('prop:chest', -0.5, 3.02, -2.8).put('prop:cabinet', 1.2, 3.02, -5.7);
  // Vorplatz
  for (const s of [-1, 1]) {
    h.lantern(s * 2, 1.5, 6.12, 0);
    h.put('prop:banner_1', s * 4, 4.6, 6.35, s > 0 ? 0 : PI, { tint: 'cloth_gold', s: 0.8 });
    h.put('custom:tavern_table', s * 4.2, 0, 8.3, s * 0.5);
    h.put('custom:flower_planter', s * 3, 0, 6.75);
  }
  h.put('prop:barrel', 4.7, 0, 4.9).put('prop:barrel', 4.7, 0, 4.1).put('prop:barrel_holder', 4.75, 0, 2.8, H).put('wagon', 6.2, 0, -1.2, 0.1);
  h.put('prop:woodpile', -4.9, 0, 0, -H).put('crate', -4.9, 0, -2.4, 0.2).put('crate', -4.8, 0, -3.6, 0.5, { s: 0.8 });
  h.put('vine5', -4.15, 2.6, 4.6, -H).put('vine1', 4.15, 2.7, -1, H);
  h.put('path:cobble_round', 0, 0.01, 8.3, 0, { s: [1.1, 1, 1] });
  return h.list;
}

// ---- Königliche Esse & Waffenarsenal ------------------------------------------------------------------------------
function forge() {
  const h = new House();
  h.ring('stone', 8, 8, 0, { s: 'AAAA', n: '#tt#', e: 't#AA', w: 't##t' }, { shutters: false });
  h.floor('floor_unevenbrick', 8, 8, 0.02);
  h.roof(8, 8, 3, { supports: true });
  // Große Esse: zwei Feuer unter einem Rauchfang
  h.hearth(-0.9, -3.85, 0, 10.2).hearth(0.9, -3.85, 0, 10.2);
  // Ambossplatz
  h.put('prop:anvil_log', -1.1, 0.02, -1.4, 0.2).put('prop:anvil_log', 1.2, 0.02, -1.4, PI - 0.2);
  h.put('prop:bucket', 0, 0.02, -2, 0.4, { s: 1.5 }).put('prop:cauldron', 2.3, 0.02, -2.9, 0, { s: 0.85 }).put('prop:whetstone', -2.5, 0.02, -2.7, 0.5);
  h.put('prop:workbench', -3.35, 0.02, 0.2, H).put('prop:sword', -3.3, 0.95, 0.5, 0.4, { s: 0.8 }).put('prop:pot', -3.4, 0.91, -0.45);
  h.put('prop:crate_metal', 3.2, 0.02, -3.2).put('prop:crate_metal', 3.3, 0.02, -2.2, 0.3).put('prop:barrel', -3.4, 0.02, -3.35).put('prop:woodpile', -3.1, 0.02, -1.6, H, { s: 0.6 });
  // Arsenal
  for (const z of [1.6, 3]) h.put('prop:weapon_stand', -3.3, 0.02, z, H, { tint: 'wood_walnut' });
  h.put('prop:weapon_rack', 3.2, 0.02, -0.9, -H, { tint: 'wood_walnut' }).put('custom:weapon_rack', -1.4, 0.02, 1.7, 0.3).put('prop:dummy', 1.6, 0.02, 1.8, 0.4);
  for (const z of [-1, 1]) h.put('prop:shield', -3.88, 2.1, z, H, { s: 1.3 });
  for (const z of [0, 2]) h.put('prop:sword', -3.82, 1.75, z, H, { s: 0.95 });
  h.put('prop:shield', -3, 2.3, -3.88, 0, { s: 1.3 }).put('prop:shield', 3, 2.3, -3.88, 0, { s: 1.3 });
  h.put('prop:torch_wall', 3.88, 1.9, -2, -H).put('prop:chandelier', 0, 4.6, 0.8, 0, { s: 1.2 });
  // Vorplatz
  for (const s of [-1, 1]) {
    h.put('prop:banner_1', s * 4.1, 2.4, 4.3, s > 0 ? 0 : PI, { tint: 'cloth_crimson', s: 0.8 });
    h.lantern(s * 2, 1.5, 4.12, 0);
    h.put('prop:weapon_stand', s * 3.2, 0, 5.2, 0, { tint: 'wood_walnut' });
  }
  h.lantern(0, 1.5, 4.12, 0);
  h.put('custom:training_dummy', 5.4, 0, 3.8, -0.6).put('custom:grindstone', 5.2, 0, 1.2, H).put('prop:crate_metal', 5, 0, -0.9, 0.2).put('prop:barrel', 5.1, 0, -2);
  h.put('prop:woodpile', -5, 0, -1.8, -H).put('prop:woodpile', -5, 0, 0.6, -H).put('path:cobble_round', 0, 0.01, 6.3, 0, { s: [1.3, 1, 1] });
  return h.list;
}

// ---- Plätze -------------------------------------------------------------------------------------------------------
/** Kreis aus n Stücken; fn(x, z, Blickrichtung nach außen, Nummer). */
function circle(n, r, fn, from = 0) { for (let i = 0; i < n; i++) { const a = from + i * 2 * PI / n; fn(Math.sin(a) * r, Math.cos(a) * r, a, i); } }

function councilFire() {
  const h = new House();
  h.put('path:cobble_round', 0, 0.01, 0, 0, { s: [3.1, 1, 2.7] });
  h.put('prop:campfire', 0, 0.06, 0, 0, { s: 1.5 });
  // Steinerner Feuerkranz
  circle(10, 2.35, (x, z, a) => h.put('border', x, 0.02, z, a, { s: [0.76, 1.8, 0.6] }));
  // Vier Versammlungsbänke, dazwischen vier Zugänge mit Feuerschalen
  circle(4, 4.1, (x, z, a) => h.put('prop:bench', x, 0.04, z, a, { tint: 'wood_natural', s: [1.12, 1, 1.2] }));
  circle(4, 5.1, (x, z, a) => h.put('halfwall_stone_base', x, 0, z, a, { s: [1.35, 0.5, 1] }));
  circle(4, 4.75, (x, z, a) => h.put('prop:cauldron', x, 0.04, z, a, { s: 0.8 }).put('prop:campfire', x, 0.5, z, a, { s: 0.28 }), PI / 4);
  // Bannermasten der vier Viertel
  const cloth = ['cloth_crimson', 'cloth_gold', 'cloth_azure', 'cloth_forest'];
  circle(4, 5.9, (x, z, a, i) => {
    h.put('wood_corner', x, 0, z, a, { s: [1.5, 1.15, 1.5] });
    h.put('prop:banner_1', x, 2.6, z, a, { tint: cloth[i], s: 0.85 });
    h.put('prop:torch_wall', x + Math.sin(a + PI) * 0.14, 1.75, z + Math.cos(a + PI) * 0.14, a + PI);
  }, PI / 4);
  // Holzvorrat und Verpflegung
  h.put('prop:woodpile', -6.6, 0, 1, -H, { tint: 'wood_natural' }).put('prop:woodpile', -6.6, 0, -1.3, -H, { tint: 'wood_natural' });
  h.put('prop:barrel', 6.3, 0, -0.9).put('prop:barrel_apples', 6.4, 0, 0).put('crate', 6.4, 0, 1, 0.3, { s: 0.8 }).put('prop:mug', 6.3, 0.9, -0.85);
  return h.list;
}

function stationObelisk() {
  const h = new House();
  h.put('path:cobble_round', 0, 0.01, 0, 0, { s: [2.3, 1, 2] });
  // Dreistufiger Sockel
  h.floor('stairs_platform', 2, 2, 0);
  for (const a of [0, H, PI, -H]) h.put('stairs_exterior', Math.sin(a) * 2, 0.02, Math.cos(a) * 2, a, { s: [1, 1, 1] });
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) h.put('stairs_platform', sx * 2, 0, sz * 2).put('prop:vase', sx * 2.1, 1, sz * 2.1, 0, { s: 1.1 }).put('nature:flowers', sx * 2.1, 1.35, sz * 2.1, sx, { s: 0.35 });
  h.put('custom:station_obelisk', 0, 1, 0, 0, { s: 0.85 });
  // Runenkreis der Reisenden
  circle(4, 4.6, (x, z, a) => h.put('custom:resonance_lantern', x, 0, z, a - H + PI), PI / 4);
  circle(2, 5.2, (x, z, a) => h.put('custom:ornate_bench', x, 0, z, a + PI), H);
  h.put('prop:chest', 3.6, 0, 3.9, 0.7).put('prop:bag', 4.5, 0, 3.6).put('prop:crate_wooden', -3.8, 0.08, 4, 0.4, { s: 0.85 }).put('prop:rope', -3.75, 1.02, 4);
  return h.list;
}

function wardstone() {
  const h = new House();
  h.put('path:cobble_round', 0, 0.01, 0, 0, { s: [2.4, 1, 2.1] });
  circle(12, 2.9, (x, z, a) => h.put('border', x, 0.02, z, a + PI, { s: [0.78, 2, 0.9] }));
  h.put('prop:waypoint', 0, 0.02, 0, 0, { s: 1.15, tint: 'glow_ember' });
  // Vier Glutschalen halten die Himmelsrichtungen
  circle(4, 3.9, (x, z, a) => {
    h.put('brick_corner', x, 0, z, a, { s: [1.7, 0.3, 1.7] });
    h.put('prop:cauldron', x, 0.92, z, a, { s: 0.75 }).put('prop:campfire', x, 1.36, z, a, { s: 0.27 });
  }, PI / 4);
  // Schwurbanner, Opfergaben, Grün
  circle(4, 5.2, (x, z, a) => h.put(a === PI ? 'custom:waystone_arch' : 'custom:flower_planter', x, 0, z, a), 0);
  circle(8, 2.05, (x, z, a, i) => h.put(i % 2 ? 'prop:candle' : 'prop:candle_triple', x * 1.12, 0.02, z * 1.12, a, { s: 1.2 }), PI / 8);
  circle(4, 5.6, (x, z, a) => h.put('nature:bush_flowers', x, 0, z, a, { s: 0.6 }), PI / 4);
  return h.list;
}

// ---- Riesiges Wohnhaus I ------------------------------------------------------------------------------------------
// Entwurf von Corvin: Haupthaus 20 × 8 m, Seitenflügel nach vorn, Veranda mit Geländer, Windfang und roter Ziegelweg.
function manor() {
  const h = new House();
  const each = (list, fn) => list.forEach(fn);
  const dark = { tint: 'wood_walnut' };

  // Mauern: Haupthaus x −7…13, z −5…3; Flügel x 7…13, z 3…11; Windfang x −1…1, z 3…5
  const main = { corners: false, cx: 3, cz: -1 }, wing = { corners: false, cx: 10, cz: 7 };
  h.ring('base', 20, 8, 0, { s: 'rDr.rDr...', n: 'rr##rrr#rr', e: 'r##r', w: 'r##r' }, { ...main, door: 'door_4' });
  h.ring('base', 6, 8, 0, { s: 'rDr', e: 'rrrr', w: 'rrr#' }, { ...wing, door: 'door_4' });
  h.ring('base', 2, 2, 0, { s: 'R', e: 'r', w: 'r' }, { cx: 0, cz: 4, shutters: false, door: 'door_8' });
  h.ring('timber', 20, 8, 3, { s: 'wDwDwDw...', n: 'ww#wttw#ww', e: 'w##w', w: 'w##w' }, { ...main, door: 'door_8' });
  h.ring('timber', 6, 8, 3, { s: 'wDw', e: 'www#', w: 'www#' }, { ...wing, door: 'door_8' });
  for (const [y, c] of [[0, 'brick_corner'], [3, 'wood_corner']]) {
    each([[-7, 3, 0], [-7, -5, -H], [13, -5, PI], [13, 11, H], [7, 11, 0]], ([x, z, r]) => h.put(c, x, y, z, r));
  }
  h.put('corner_interior', 7, 3, 3, -H);

  // Zwischenwände
  const inner = (list) => each(list, ([kind, x, y, z, r]) => {
    h.put(kind === 'D' ? 'wall_wood_door_flat' : kind === 'A' ? 'wall_wood_door_round' : 'wall_plaster', x, y, z, r);
    if (kind === 'D') h.put('doorframe_wood_flat', x, y, z, r);
    if (kind === 'A') h.put('doorframe_wood_round', x, y, z, r);
  });
  inner([['#', 3, 0, -4, H], ['#', 3, 0, -2, H], ['A', 3, 0, 0, H], ['#', 3, 0, 2, H], ['#', 8, 0, 3, 0], ['A', 10, 0, 3, 0], ['#', 12, 0, 3, 0]]);
  inner([['#', -1, 3, -4, -H], ['#', -1, 3, -2, -H], ['D', -1, 3, 0, -H], ['#', -1, 3, 2, -H], ['#', 5, 3, -4, H], ['#', 5, 3, -2, H], ['D', 5, 3, 0, H], ['#', 5, 3, 2, H], ['#', 8, 3, 4.1, 0], ['D', 10, 3, 4.1, 0], ['#', 12, 3, 4.1, 0]]);

  // Böden und Treppen
  const up = (x, z) => x > -1 && x < 3 && z === -4, attic = (x, z) => x > -1 && x < 3 && z === -2;
  h.floor('floor_wood', 10, 8, 0.02, null, -2, -1).floor('floor_unevenbrick', 10, 8, 0.02, null, 8, -1).floor('floor_wood', 6, 8, 0.02, null, 10, 7);
  h.put('floor_redbrick', 0, 0.02, 4);
  h.floor('floor_wood_light', 20, 8, 3.02, up, 3, -1).floor('floor_wood_light', 6, 8, 3.02, null, 10, 7);
  h.floor('floor_wood', 20, 8, 6.02, attic, 3, -1).floor('floor_wood', 6, 8, 6.02, null, 10, 7);
  h.stairs(-0.95, 0.02, -4, -H).stairs(2.95, 3.02, -2, H);
  each([0, 2], (x) => h.put('balcony_simple', x, 3.02, -4.02).put('balcony_simple', x, 6.02, -2.02).put('balcony_simple', x, 6.02, -1.98, PI));
  h.put('balcony_simple', 2, 6.02, -2, H);

  // Dach: Haupthaus quer, Flügel und Zwerchgiebel stoßen hinein, hinten Gauben
  h.put('roof_round_8x10', -2, 6, -1, H).put('roof_round_8x10', 8, 6, -1, H);
  h.put('roof_front_brick8', -7, 6, -1, -H).put('roof_front_brick8', 13, 6, -1, H);
  h.put('roof_round_6x8', 10, 6, 7.25, 0, { s: [1, 1, 0.95] }).put('roof_front_brick6', 10, 6, 11);
  h.put('roof_round_4x4', 10, 7.14, 1.35, 0, { s: [1, 1, 0.65] });   // First des Flügels läuft im Hauptdach aus, ohne in die Zimmer zu ragen
  h.put('roof_round_4x4', 0, 6.5, 1.8, 0, { s: [1, 1, 0.65] }).put('roof_front_brick4', 0, 6.5, 2.65);
  h.put('roof_supports', 10, 6, 11.1, 0, { s: [1.1, 1, 1] });
  each([-4.5, 4.5], (x) => h.put('roof_dormer', x, 7.15, 0.35, -H));
  each([-4, 1, 10], (x) => h.put('roof_dormer', x, 7.15, -2.35, H));

  // Feuerstellen
  h.hearth(-6.85, -1, H, 12.9);
  h.hearth(7, -4.85, 0, 12.6);

  // Veranda und großer Balkon darüber
  each([-6, -4, -2, 2, 4, 6], (x) => h.put('floor_unevenbrick', x, 0.02, 4));
  each([-6, -2, 2, 6], (x) => h.put('balcony', x, 0.02, 4));
  h.put('balcony', -6, 0.02, 4, -H);
  each([-6.9, -5, -3, 3, 5, 6.85], (x) => h.put('wood_corner', x, 0, 4.9, 0, { s: [1.3, 0.97, 1.3] }));
  each([-6, -4, -2, 0, 2, 4, 6], (x) => h.put('floor_wood', x, 3, 4).put('overhang_plaster', x, 3.02, 4).put('balcony', x, 3.02, 4));
  h.put('balcony', -6, 3.02, 4, -H);
  // Kleiner Balkon am Flügel
  h.put('floor_wood', 10, 3, 12).put('overhang_plaster', 10, 3.02, 12);
  each([0, H, -H], (r) => h.put('balcony', 10, 3.02, 12, r));
  each([9.1, 10.9], (x) => h.put('prop_support', x, 0, 11.05));

  // Wohnhalle
  h.put('prop:table_large', -4.3, 0.02, -1, H, { s: [0.7, 0.75, 0.9], ...dark }).onTable(-4.3, 0.63, -1, [['prop:mug', -0.1, 0.45, 0.4], ['prop:book_stack', 0.1, -0.35, 0.5], ['prop:candle_triple', 0, 0.05]]);
  h.put('prop:bench', -4.3, 0.02, 0.35, 0, dark).put('prop:bench', -4.3, 0.02, -2.35, 0, dark).put('prop:chair', -2.9, 0.02, -1, -H, dark);
  each([-1.8, -3.4], (x) => h.put('prop:bookcase', x, 0.02, -4.72, 0, { tint: 'wood_mahogany' }));
  h.put('prop:cabinet', -6.65, 0.02, 1.2, H, dark).put('prop:vase_tall', -6.65, 1.02, 0.95, 0, { s: 0.8 }).put('prop:candle', -6.6, 1.02, 1.5);
  h.put('prop:bookstand', -5.9, 0.02, -4.1, 0.6, dark).put('prop:candle_stand', -6.5, 0.02, -3.2).put('prop:shield', -6.88, 2.35, -2.6, H);
  h.put('prop:chandelier', -4, 2.98, -1).put('prop:candle_stand', -1.5, 0.02, 2.4);
  // Diele
  h.put('prop:peg_rack', 2.88, 1.8, 1.9, -H).put('prop:chest', 2.4, 0.02, 2.2, -H, { ...dark, s: 0.85 }).put('prop:chandelier', 1, 2.98, 0.6, 0, { s: 0.75 });
  h.put('prop:nightstand', 2.55, 0.02, -2.2, -H).put('prop:vase', 2.55, 1.23, -2.2, 0, { s: 0.6 });
  // Küche
  h.put('prop:cauldron', 8.6, 0.02, -4.1, 0, { s: 0.75 }).put('prop:woodpile', 5, 0.02, -4.5, 0, { s: 0.6 });
  h.put('prop:table_large', 8, 0.02, -1, 0).onTable(8, 0.83, -1, [['prop:pot', -0.8, 0], ['prop:plate', 0.1, 0.15], ['prop:bucket', 0.8, -0.1, 0, { s: 0.7 }], ['prop:mug', 0.4, 0.2]]);
  each([10.2, 11.7], (x) => h.put('prop:cabinet', x, 0.02, -4.7).put('prop:pot', x - 0.3, 1.02, -4.7).put('prop:vase_tall', x + 0.3, 1.02, -4.7, 0, { s: 0.7 }));
  h.put('prop:barrel', 12.5, 0.02, -2.4).put('prop:barrel', 12.5, 0.02, -1.5).put('prop:barrel_apples', 12.4, 0.02, -0.5).put('prop:crate_carrot', 12.3, 0.02, 0.6, H).put('prop:bag', 3.6, 0.02, -4.4, 0.4);
  h.put('custom:herb_rack', 5.4, 0.02, 2.4, PI, { s: 0.8 }).put('prop:shelf_bottles', 3.1, 1.6, -2.2, H).put('prop:chandelier', 8, 2.98, -1, 0, { s: 0.8 });
  // Esszimmer im Flügel
  each([5.6, 8], (z) => h.put('prop:table_large', 10, 0.02, z, H, dark));
  each([4.9, 6.2, 7.5, 8.8], (z, i) => {
    h.put('prop:chair', 9, 0.02, z, H, dark).put('prop:chair', 11, 0.02, z, -H, dark);
    h.put('prop:plate', 9.7, 0.83, z).put('prop:plate', 10.3, 0.83, z).put(i % 2 ? 'prop:chalice' : 'prop:mug', 9.75, 0.83, z + 0.3);
  });
  h.put('prop:vase', 10, 0.83, 6.8, 0, { s: 0.6 }).put('prop:candle_triple', 10, 0.83, 5.4).put('prop:candle_triple', 10, 0.83, 8.2).put('prop:chandelier', 10, 2.98, 6.8);
  h.put('prop:cabinet', 8, 0.02, 3.4, 0, dark).put('prop:barrel_holder', 12, 0.02, 3.6);

  // Obergeschoss: großes Schlafzimmer, Flur, Arbeits- und Gästezimmer, Gartenzimmer
  h.put('prop:bed', -3.6, 3.02, -3.4, 0);
  each([-5, -2.2], (x) => h.put('prop:nightstand', x, 3.02, -4.6).put('prop:candle', x, 4.23, -4.6));
  h.put('prop:chest', -3.6, 3.02, -1.4, 0, dark).put('prop:cabinet', -1.35, 3.02, -2.2, -H).put('prop:vase', -1.35, 4.02, -2.2, 0, { s: 0.6 });
  h.put('prop:chair', -5.3, 3.02, 1.6, 2.4).put('prop:candle_stand', -6.4, 3.02, 2.3).put('prop:bookcase', -6.7, 3.02, 0.9, H, dark).put('prop:chandelier', -4, 5.98, -0.4, 0, { s: 0.8 });
  h.put('prop:bench', 2, 3.02, 2.5, 0, { s: [0.8, 1, 1] }).put('prop:vase_tall', 4.6, 3.02, 2.5).put('prop:chandelier', 2, 5.98, 1, 0, { s: 0.7 }).put('prop:bookcase', 4.7, 3.02, -1.9, -H, dark);
  each([9.2, 11.9], (x) => h.put('prop:bed_single', x, 3.02, -3.6, 0));
  h.put('prop:nightstand', 10.55, 3.02, -4.6).put('prop:candle', 10.55, 4.23, -4.6).put('prop:chest', 11.9, 3.02, -1.6);
  h.put('prop:table_large', 6.6, 3.02, 1.6, 0, { s: [0.75, 1, 0.9], ...dark }).onTable(6.6, 3.83, 1.6, [['prop:scroll', -0.2, 0.05, 0.3], ['prop:book_group', 0.5, -0.1], ['prop:candle', -0.6, -0.15]]);
  h.put('prop:chair', 6.6, 3.02, 0.7, 0, dark).put('prop:chandelier', 9.5, 5.98, -0.6, 0, { s: 0.8 });
  h.put('prop:bed', 11.8, 3.02, 5.9, 0).put('prop:nightstand', 10.3, 3.02, 7.2, -H).put('prop:candle', 10.3, 4.23, 7.2).put('prop:cabinet', 8, 3.02, 4.5, 0, dark);
  h.put('prop:bookstand', 12.1, 3.02, 9.6, -0.8, dark).put('prop:chest', 7.5, 3.02, 8, H).put('prop:chair', 8, 3.02, 9.9, 2.2).put('prop:chandelier', 10, 5.98, 7.4, 0, { s: 0.8 });
  // Dachboden: Leseecke und zwei Schlafplätze
  each([-4.6, -5.9], (x) => h.put('prop:bookcase', x, 6.04, -2.5, 0, { ...dark, s: [1, 0.75, 1] }));
  h.put('prop:chair', -4.9, 6.04, -0.4, 0.5).put('prop:book_stack', -4, 6.04, -0.5, 0.4).put('prop:candle_stand', -5.9, 6.04, 0.2);
  each([5.6, 8.2], (x) => h.put('prop:bed_single', x, 6.04, -1, 0));
  h.put('prop:chest', 11.5, 6.04, -1, -H, dark).put('prop:crate_wooden', 11.6, 6.12, 0.4, 0.2).put('prop:chandelier', 5, 10.6, -1, 0, { s: 0.8 });

  // ---- Außen: Wege ------------------------------------------------------------------------------------------------
  for (let z = 6; z <= 16; z += 2) h.put('floor_redbrick', 0, 0.02, z);
  each([2, 4, 6, 8, 10], (x) => h.put('floor_redbrick', x, 0.02, 14));
  h.put('floor_redbrick', 10, 0.02, 12);
  // Sonnenterrasse vor der Wohnhalle
  for (const x of [-6, -4, -2]) for (const z of [6, 8]) h.put('floor_unevenbrick', x, 0.02, z);
  each([-6, -4, -2], (x) => h.put('border', x, 0, 9, 0));
  each([6, 8], (z) => h.put('border', -7, 0, z, -H));
  h.put('custom:tavern_table', -4.9, 0.02, 7.5, 0.3).put('custom:ornate_bench', -2, 0.02, 6.2, -0.6).put('prop:cauldron', -2.2, 0.02, 8, 0, { s: 0.8 }).put('prop:campfire', -2.2, 0.49, 8, 0, { s: 0.28 });
  // Brunnenhof zwischen Weg und Flügel
  h.put('path:cobble_round', 4, 0.01, 9, 0, { s: [1.35, 1, 1.25] }).put('custom:stone_fountain', 4, 0.02, 9, 0, { s: 0.85 });
  h.put('custom:ornate_bench', 4, 0.02, 6.3, 0).put('custom:ornate_bench', 4, 0.02, 11.7, PI);
  // Beete am Haus
  const bed = (x, z, rot, n, kinds) => {
    const c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i < n; i++) {
      const lx = (i - (n - 1) / 2) * 1.5, k = kinds[i % kinds.length];
      h.put(k[0], x + lx * c + 0.5 * s, 0, z - lx * s + 0.5 * c, i * 2.1, { s: k[1] });
    }
    for (let i = 0; i < Math.round(n * 0.75); i++) { const lx = (i - (Math.round(n * 0.75) - 1) / 2) * 2; h.put('border', x + lx * c + 0.95 * s, 0, z - lx * s + 0.95 * c, rot, { s: [1, 1.2, 0.3] }); }
  };
  const BLOOM = [['nature:bush_flowers', 0.55], ['nature:flowers', 0.45], ['nature:fern', 0.16], ['nature:flowers', 0.5]];
  bed(13.1, 7, H, 5, BLOOM); bed(13.1, -1, H, 5, BLOOM); bed(-7.1, -1, -H, 5, BLOOM); bed(3, -5.1, PI, 11, BLOOM);
  each([-6, -2, 2, 6], (x) => h.put('custom:flower_planter', x, 0, 5.5, 0, { s: [0.95, 0.85, 0.8] }));
  each([8, 12], (x) => h.put('custom:flower_planter', x, 0, 11.65, 0, { s: [0.95, 0.9, 0.9] }));
  // Blumenkästen auf dem Balkon
  each([-5, -1, 1, 5], (x) => h.put('custom:flower_planter', x, 3.02, 4.6, 0, { s: [0.7, 0.45, 0.5] }));
  h.put('custom:ornate_bench', -6.4, 3.02, 3.9, H, { s: 0.85 }).put('prop:stool', -5.3, 3.02, 3.8);
  // Kräuter- und Gemüsegarten links
  each([-3, 0, 3], (z) => {
    for (const dx of [-1, 1]) h.put('custom:flower_planter', -10.6 + dx, 0, z, 0, { s: [1.02, 0.8, 1.4] });
    each([-1.4, 0, 1.4], (dx, i) => { const k = (i + (z + 3) / 3) % 3; h.put(['nature:clover', 'nature:flowers', 'nature:fern'][k], -10.6 + dx, 0.4, z, i * 1.7, { s: [0.6, 0.32, 0.12][k] }); });
  });
  h.put('farm:scarecrow', -10.6, 0, -5.2, 0.6).put('farm:crate_apple', -8.6, 0, 2.6, 0.4).put('prop:bucket', -8.7, 0, 0.9).put('custom:herb_rack', -8.4, 0, -5, 0.3);
  // Bäume, Sträucher, Laube
  h.put('nature:tree_oak', -10.2, 0, 11.5, 0.4).put('nature:tree_maple', 13.8, 0, 14.2, 2.4, { s: 0.75 }).put('nature:tree_birch', -11.2, 0, -8, 1).put('nature:tree_birch', 14.6, 0, -8, 2.2, { s: 0.9 });
  h.put('custom:ornate_bench', -8, 0, 11, 2.2).put('nature:rock', -11.6, 0, 6.6, 0.8, { s: 0.45 });
  each([[-5.4, 11], [-3, 12.2], [-5.8, 13.8], [2.2, 16], [6.6, 16], [6.2, 11.9], [1.9, 11.9]], ([x, z], i) => h.put(i % 2 ? 'nature:bush_common' : 'nature:bush_flowers', x, 0, z, i, { s: 0.6 + (i % 3) * 0.1 }));
  each([[-1.5, 10.6], [-1.5, 13], [-1.5, 15.2], [1.5, 6.6], [1.5, 16.2], [5, 12.6], [8.2, 12.6], [12, 12.9]], ([x, z], i) => h.put('nature:flowers', x, 0, z, i * 1.3, { s: 0.42 }));
  // Ranken
  h.put('vine1', -7.15, 4.6, 1, -H).put('vine2', 13.15, 2.9, 2.6, H).put('vine2', 13.15, 3, 4.1, H).put('vine4', 8.9, 2.9, 11.14, 0).put('vine1', 5, 2.9, -5.15, PI).put('vine2', 6.85, 2.7, 10, -H);
  // Zaun mit Blütentor
  const X0 = -13.2, X1 = 16, Z0 = -10.4, Z1 = 17.4, along = (a, b, n, fn) => { for (let i = 0; i < n; i++) fn(a + (b - a) * (i + 0.5) / n, Math.abs(b - a) / n / 4.1); };
  along(X0, -1.9, 3, (x, k) => h.put('farm:fence_town', x, 0, Z1, 0, { s: [k, 0.8, 1] }));
  along(1.9, X1, 4, (x, k) => h.put('farm:fence_town', x, 0, Z1, 0, { s: [k, 0.8, 1] }));
  along(X0, X1, 7, (x, k) => h.put('farm:fence_town', x, 0, Z0, 0, { s: [k, 0.8, 1] }));
  for (const x of [X0, X1]) along(Z0, Z1, 7, (z, k) => h.put('farm:fence_town', x, 0, z, H, { s: [k, 0.8, 1] }));
  h.put('custom:waystone_arch', 0, 0, Z1);

  // ---- Licht --------------------------------------------------------------------------------------------------------
  each([[-1.6, 9.4, 0], [1.6, 12.2, PI], [-1.6, 15.8, 0], [7.4, 15.4, H], [-7.4, 9.4, 0], [-8.2, -2, 0]], ([x, z, r]) => h.put('custom:resonance_lantern', x, 0, z, r, { s: 0.85 }));
  each([-5, 5], (x) => h.lantern(x, 1.5, 3.1, 0));
  each([-0.85, 0.85], (x) => h.lantern(x, 1.6, 5.1, 0));
  each([-5, -1, 1, 5], (x) => h.lantern(x, 4.4, 3.1, 0));
  each([8.95, 11.05], (x) => h.lantern(x, 1.5, 11.1, 0).lantern(x, 4.5, 11.1, 0));
  h.lantern(13.1, 1.5, 1, H).lantern(-7.1, 1.5, -1, -H).lantern(5, 1.5, -5.1, PI).lantern(-2, 1.5, -5.1, PI);

  for (const c of h.list) { c.position.x = r3(c.position.x - 1.4); c.position.z = r3(c.position.z - 3.5); }   // Grundstück mittig
  return h.list;
}

/** Geschosse des Bauplans, unterstes zuerst. */
const floors = (...names) => names.map((name, i) => ({ id: `floor_${i}`, name, height: 3 }));
const ONE = ['Erdgeschoss', 'Dachgeschoss'], TWO = ['Erdgeschoss', 'Obergeschoss', 'Dachgeschoss'], OPEN = ['Platz', 'Darüber'];
const entry = (z) => ({ direction: 0, point: { x: 0, y: 0, z }, spawnPoint: { x: 0, y: 0, z: z + 1.8 }, visible: true });

/** Aussehen und Eingang je Bauwerk; `parts` baut die Teile. */
export const PRESET_BUILDINGS = {
  starter_timber_cabin: { parts: cabin, floors: ONE, styleSet: 'holz_bruchstein', roofStyle: 'schwarz_holz', plotRadius: 8, entry: entry(3.6) },
  starter_scholars_pavilion: { parts: pavilion, floors: ONE, styleSet: null, roofStyle: 'kupfer', plotRadius: 8, entry: entry(3.6) },
  official_village_cottage: { parts: farmhouse, floors: TWO, styleSet: null, roofStyle: 'ziegel', plotRadius: 9, entry: entry(4.7) },
  official_manor_house: { parts: manor, floors: TWO, styleSet: null, roofStyle: 'ziegel', plotRadius: 21, entry: { ...entry(1.7), point: { x: -1.4, y: 0, z: 1.7 }, spawnPoint: { x: -1.4, y: 0, z: 3.5 } } },
  official_town_grand_tavern: { parts: tavern, floors: TWO, styleSet: null, roofStyle: 'ziegel', plotRadius: 11, entry: entry(6.8) },
  official_citadel_royal_forge: { parts: forge, floors: ONE, styleSet: null, roofStyle: 'schiefer', plotRadius: 10, entry: entry(4.8) },
  official_town_campfire: { parts: councilFire, floors: OPEN, styleSet: null, roofStyle: null, plotRadius: 10, entry: { ...entry(6.4), visible: false } },
  official_town_waypoint: { parts: stationObelisk, floors: OPEN, styleSet: null, roofStyle: null, plotRadius: 8, entry: { ...entry(5.4), visible: false } },
  official_sanctuary_wardstone: { parts: wardstone, floors: OPEN, styleSet: null, roofStyle: null, plotRadius: 9, entry: { ...entry(6.2), visible: false } },
};

/** Trägt Teile, Aussehen und Eingang eines mitgelieferten Bauwerks in den Bauplan ein. */
export function fillPreset(doc) {
  const p = PRESET_BUILDINGS[doc.id];
  if (!p) return doc;
  Object.assign(doc.blueprint, { components: p.parts(), floors: floors(...p.floors), entry: structuredClone(p.entry), plotRadius: p.plotRadius });
  if (p.styleSet) doc.blueprint.styleSet = p.styleSet;
  if (p.roofStyle) doc.blueprint.roofStyle = p.roofStyle;
  return doc;
}
