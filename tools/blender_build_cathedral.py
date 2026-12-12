"""
Emberwild — Blender 4.2.3 LTS Grand Gothic Cathedral of the Wendelauen (v2)
Erzeugt assets/models/custom/cathedral_wendelauen.glb — eine gigantische, hochdetaillierte
gotische Kathedrale (~20 m breit, ~26 m lang, 31 m Vierungsturm, 26,5 m Zwillingstürme)
mit eigenen, exklusiv für sie generierten PBR-Texturen:
  - Warmer gotischer Kalksandstein-Quader (512x512)
  - Dunkler Basalt-/Granit-Zierrat (512x512)
  - Patiniertes Schiefer-Kupfer-Kathedralendach (512x512)
  - Professionelle 1024x1024 Buntglas-Lanzettfenster & Querschiff-Rosetten mit Bleiruten,
    gotischem Maßwerk, Medaillons, Antikglas-Struktur & echten 3D-Steineinfassungen
  - Prachtvolle 4,5 m Kathedralen-Turmuhr (1024x1024 Emaille- & Blattgold-Zifferblatt mit
    römischen Ziffern I-XII) + animierbare 3D-Zeiger ('CathedralClockHourHand', 'CathedralClockMinuteHand')
  - Gotischer Kellereingang / Krypta-Abgang direkt in das Fundament der Ostflanke
    (Eingang zum Versunkenen Archiv unter der Kathedrale)
  - Schwingende Kathedralenglocke ('ResonanceBell') im Westturm
"""
import math
import os
import tempfile
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)
_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_cathedral_v2_")


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _value_noise(h, w, scale, seed=0):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = (xx / w) * scale
    v = (yy / h) * scale
    ix, iy = np.floor(u).astype(np.int32), np.floor(v).astype(np.int32)
    fx, fy = u - ix, v - iy
    fx = fx * fx * (3.0 - 2.0 * fx)
    fy = fy * fy * (3.0 - 2.0 * fy)

    def g(dx, dy):
        ax, ay = (ix + dx) % scale, (iy + dy) % scale
        n = (ax * 374761393 + ay * 668265263 + seed * 1442695041) & 0xFFFFFFFF
        n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
        return ((n ^ (n >> 16)) & 0xFFFFFF).astype(np.float32) / float(0x1000000)

    return (g(0, 0) * (1 - fx) + g(1, 0) * fx) * (1 - fy) + (g(0, 1) * (1 - fx) + g(1, 1) * fx) * fy


def _fbm(size, base_scale=8, octaves=4, seed=0):
    acc = np.zeros((size, size), dtype=np.float32)
    amp, freq, norm = 0.5, base_scale, 0.0
    for o in range(octaves):
        acc += _value_noise(size, size, freq, seed + o * 31) * amp
        norm += amp
        amp *= 0.5
        freq *= 2
    return acc / norm


def _height_to_normal(hmap, strength=2.6):
    dx = (np.roll(hmap, -1, axis=1) - np.roll(hmap, 1, axis=1)) * strength
    dy = (np.roll(hmap, -1, axis=0) - np.roll(hmap, 1, axis=0)) * strength
    nz = np.ones_like(hmap)
    l = np.sqrt(dx * dx + dy * dy + nz * nz) + 1e-6
    return np.stack([(-dx / l) * 0.5 + 0.5, (-dy / l) * 0.5 + 0.5, (nz / l) * 0.5 + 0.5], axis=-1)


def _array_to_image(name, rgb, colorspace='sRGB'):
    h, w, _ = rgb.shape
    img = bpy.data.images.new(name, width=w, height=h, alpha=False, float_buffer=False)
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(rgb, 0.0, 1.0)
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    tmp_path = os.path.join(_TMP_DIR, f"{name}.png")
    img.filepath_raw = tmp_path
    img.file_format = 'PNG'
    img.save()
    img.reload()
    img.colorspace_settings.name = colorspace
    img.pack()
    return img


def make_pbr_mat(name, albedo_rgb, height_map, rough_map, metallic=0.0, normal_strength=2.5, emit_rgb=None, emit_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Metallic"].default_value = metallic

    tc = nt.nodes.new("ShaderNodeTexImage")
    tc.image = _array_to_image(f"{name}_albedo", albedo_rgb, 'sRGB')
    nt.links.new(tc.outputs["Color"], bsdf.inputs["Base Color"])

    tr = nt.nodes.new("ShaderNodeTexImage")
    tr.image = _array_to_image(f"{name}_rough", np.stack([rough_map] * 3, axis=-1), 'Non-Color')
    nt.links.new(tr.outputs["Color"], bsdf.inputs["Roughness"])

    tn = nt.nodes.new("ShaderNodeTexImage")
    tn.image = _array_to_image(f"{name}_normal", _height_to_normal(height_map, normal_strength), 'Non-Color')
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 0.85
    nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])

    if emit_rgb is not None and emit_strength > 0.0:
        te = nt.nodes.new("ShaderNodeTexImage")
        te.image = _array_to_image(f"{name}_emit", emit_rgb, 'sRGB')
        nt.links.new(te.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    return mat


def _draw_segment_mask(xx, yy, x0, y0, x1, y1, half_w):
    """Anti-aliased Liniensegment-Maske [0..1] in normalisierten Koordinaten."""
    vx, vy = x1 - x0, y1 - y0
    l2 = vx * vx + vy * vy + 1e-12
    t = np.clip(((xx - x0) * vx + (yy - y0) * vy) / l2, 0.0, 1.0)
    px = x0 + t * vx
    py = y0 + t * vy
    d = np.sqrt((xx - px) ** 2 + (yy - py) ** 2)
    return np.clip((half_w - d) / (half_w * 0.35 + 1e-5), 0.0, 1.0)


# --- Exklusive Kathedralen-PBR-Texturen ---

def gen_cathedral_limestone():
    """Heller, warmer gotischer Kalksandstein mit feinen Fugen & sanfter Verwitterung."""
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 8, 4, 1201)
    n2 = _fbm(S, 24, 4, 1202)
    streaks = _fbm(S, 16, 3, 1203) * 0.6 + _value_noise(S, S, 32, 1204) * 0.4
    rows, cols = 10, 5
    r_idx = np.floor(yy * rows)
    x_shift = (r_idx % 2) * 0.5 / cols
    u_b = ((xx + x_shift) * cols) % 1.0
    v_b = (yy * rows) % 1.0
    mortar = np.clip(np.minimum(np.minimum(u_b, 1.0 - u_b) * cols, np.minimum(v_b, 1.0 - v_b) * rows) / 0.045, 0.0, 1.0)
    bid = ((np.floor((xx + x_shift) * cols) * 17 + r_idx * 43 + 12) % 11) / 11.0
    var = 0.88 + 0.22 * bid + (n1 - 0.5) * 0.14 + (n2 - 0.5) * 0.06 - streaks * 0.10
    base = np.array([0.66, 0.62, 0.54], dtype=np.float32)
    mcol = np.array([0.34, 0.31, 0.27], dtype=np.float32)
    col = mcol[None, None, :] * (1.0 - mortar[:, :, None]) + (base[None, None, :] * var[:, :, None]) * mortar[:, :, None]
    hmap = mortar * (0.68 + 0.22 * n1 + 0.10 * n2)
    rmap = np.clip(0.84 - 0.14 * mortar + (n2 - 0.5) * 0.10, 0.56, 0.95)
    return make_pbr_mat("CAT_Limestone", col, hmap, rmap, metallic=0.0, normal_strength=2.5)


def gen_cathedral_dark_trim():
    """Dunkler, fein behauener gotischer Zier- & Sockelstein."""
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 10, 4, 1211)
    n2 = _fbm(S, 28, 3, 1212)
    rows, cols = 8, 4
    r_idx = np.floor(yy * rows)
    u_b = ((xx + (r_idx % 2) * 0.5 / cols) * cols) % 1.0
    v_b = (yy * rows) % 1.0
    mortar = np.clip(np.minimum(np.minimum(u_b, 1.0 - u_b) * cols, np.minimum(v_b, 1.0 - v_b) * rows) / 0.04, 0.0, 1.0)
    var = 0.86 + (n1 - 0.5) * 0.20 + (n2 - 0.5) * 0.08
    base = np.array([0.38, 0.37, 0.36], dtype=np.float32)
    mcol = np.array([0.20, 0.19, 0.19], dtype=np.float32)
    col = mcol[None, None, :] * (1.0 - mortar[:, :, None]) + (base[None, None, :] * var[:, :, None]) * mortar[:, :, None]
    hmap = mortar * (0.70 + 0.20 * n1 + 0.10 * n2)
    rmap = np.clip(0.78 - 0.12 * mortar + (n2 - 0.5) * 0.12, 0.48, 0.92)
    return make_pbr_mat("CAT_DarkTrim", col, hmap, rmap, metallic=0.04, normal_strength=2.7)


def gen_cathedral_roof():
    """Patiniertes Schiefer- & Kupfer-Kathedralendach."""
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 8, 4, 1221)
    n2 = _fbm(S, 20, 3, 1222)
    rows, cols = 16, 10
    r_idx = np.floor(yy * rows)
    u = ((xx + (r_idx % 2) * 0.5 / cols) * cols) % 1.0
    v = (yy * rows) % 1.0
    tile = np.clip(np.minimum(u, 1.0 - u) / 0.045, 0.0, 1.0) * np.clip(v / 0.09, 0.0, 1.0)
    patina = np.clip((n1 - 0.52) * 2.8, 0.0, 1.0)
    slate = np.array([0.19, 0.23, 0.28], dtype=np.float32)
    verdi = np.array([0.24, 0.42, 0.38], dtype=np.float32)
    base = slate[None, None, :] * (1.0 - patina[:, :, None] * 0.48) + verdi[None, None, :] * (patina[:, :, None] * 0.48)
    var = 0.84 + 0.26 * (((np.floor(xx * cols) * 13 + r_idx * 29) % 9) / 9.0) + (n2 - 0.5) * 0.10
    col = base * var[:, :, None] * (0.45 + 0.55 * tile[:, :, None])
    hmap = tile * (0.58 + 0.32 * (1.0 - v) + 0.10 * n2)
    rmap = np.clip(0.56 + (1.0 - tile) * 0.24 + patina * 0.14, 0.36, 0.88)
    return make_pbr_mat("CAT_CopperSlate", col, hmap, rmap, metallic=0.22, normal_strength=2.6)


def gen_stained_glass_lancet():
    """
    Hochauflösendes 1024x1024 gotisches Kathedralen-Buntglasfenster:
    - Zweibahniges gotisches Spitzbogen-Maßwerk mit zentralem Steinpfosten & oberer Dreipass-Rosette
    - Echtes 45°-Rauten-Bleiglasnetz (Bleiruten) mit Randabdunklung pro Scheibe
    - Ornamentale Rubin-Gold-Randbordüre & 3 leuchtende sakrale Vierpass-Medaillons
    - Mundgeblasene Antikglas-Wolkigkeit & realistischer Glanz
    """
    S = 1024
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n_glass = _fbm(S, 14, 4, 1301)
    n_fine = _fbm(S, 38, 3, 1302)

    # Juwelen-Farbpalette (tiefes Kathedralenglas)
    c_cobalt = np.array([0.08, 0.22, 0.64], dtype=np.float32)
    c_sapph = np.array([0.14, 0.36, 0.78], dtype=np.float32)
    c_ruby = np.array([0.68, 0.09, 0.14], dtype=np.float32)
    c_amber = np.array([0.92, 0.64, 0.18], dtype=np.float32)
    c_gold = np.array([0.98, 0.82, 0.34], dtype=np.float32)
    c_emrld = np.array([0.10, 0.48, 0.30], dtype=np.float32)
    c_amethyst = np.array([0.38, 0.14, 0.52], dtype=np.float32)
    c_lead = np.array([0.07, 0.07, 0.08], dtype=np.float32)
    c_stone = np.array([0.24, 0.23, 0.22], dtype=np.float32)

    # 1. Grundfeld: 45°-Rauten-Bleiglas in tiefem Kobaltblau & Saphir
    du = (xx * 9.0 + yy * 18.0) % 1.0
    dv = (xx * 9.0 - yy * 18.0) % 1.0
    d_edge = np.minimum(np.minimum(du, 1.0 - du), np.minimum(dv, 1.0 - dv))
    lead_diamond = np.clip((d_edge - 0.032) / 0.025, 0.0, 1.0)
    # Sanfte Randabdunklung an jeder Bleirute (Antikglas-Optik)
    pane_glow = 0.68 + 0.32 * np.clip(d_edge / 0.22, 0.0, 1.0)

    di = (np.floor(xx * 9.0 + yy * 18.0) + np.floor(xx * 9.0 - yy * 18.0)) % 3
    col = np.zeros((S, S, 3), dtype=np.float32)
    col[di == 0] = c_cobalt
    col[di == 1] = c_sapph
    col[di == 2] = c_cobalt * 0.82 + c_amethyst * 0.18

    # 2. Ornamentale Randbordüre links/rechts jeder Bahn (Rubin & Bernstein-Gold)
    in_border = (xx < 0.13) | (xx > 0.87) | ((xx > 0.43) & (xx < 0.57))
    b_tile = (np.floor(yy * 26.0) % 2) == 0
    col[in_border & b_tile] = c_ruby
    col[in_border & (~b_tile)] = c_amber

    # Waagerechte Zierbänder (Transoms)
    lead_mask = lead_diamond.copy()
    for ty in (0.18, 0.44, 0.70):
        band = np.abs(yy - ty) < 0.012
        col[band] = c_gold
        lead_mask *= np.clip((np.abs(np.abs(yy - ty) - 0.012) - 0.002) / 0.003, 0.0, 1.0)

    # 3. Drei sakrale Vierpass-Medaillons in beiden Bahnen (links x=0.275, rechts x=0.725)
    for mx in (0.275, 0.725):
        for idx_m, my in enumerate((0.28, 0.55, 0.78)):
            dx = (xx - mx) / 0.145
            dy = (yy - my) / 0.088
            r = np.sqrt(dx * dx + dy * dy)
            ang = np.arctan2(dy, dx)
            # Vierpass-Kontur (Quatrefoil)
            lobe = 0.82 + 0.18 * np.cos(4.0 * ang)
            in_med = r < lobe
            in_inner = r < (lobe * 0.56)
            in_core = r < 0.24

            if idx_m == 1:
                col[in_med] = c_ruby
                col[in_inner] = c_amber
                col[in_core] = c_gold
            elif idx_m == 0:
                col[in_med] = c_emrld
                col[in_inner] = c_sapph
                col[in_core] = c_gold
            else:
                col[in_med] = c_amethyst
                col[in_inner] = c_ruby
                col[in_core] = c_gold

            # Feine Bleiruten um Medaillon & Kern
            lead_mask *= np.clip((np.abs(r - lobe) - 0.032) / 0.02, 0.0, 1.0)
            lead_mask *= np.clip((np.abs(r - lobe * 0.56) - 0.028) / 0.02, 0.0, 1.0)
            lead_mask *= np.clip((np.abs(r - 0.24) - 0.025) / 0.02, 0.0, 1.0)

    # 4. Gotisches Spitzbogen-Kopfstück oben (yy > 0.78) mit leuchtender Maßwerk-Rosette
    rx = (xx - 0.5) / 0.24
    ry = (yy - 0.875) / 0.095
    rr = np.sqrt(rx * rx + ry * ry)
    rang = np.arctan2(ry, rx)
    in_top_rose = rr < 1.0
    pet = np.floor(((rang + math.pi) / (2.0 * math.pi)) * 8.0) % 2
    col[in_top_rose & (pet == 0)] = c_gold
    col[in_top_rose & (pet == 1)] = c_ruby
    col[rr < 0.40] = c_sapph
    col[rr < 0.18] = c_gold
    lead_mask *= np.clip((np.abs(rr - 1.0) - 0.045) / 0.025, 0.0, 1.0)
    lead_mask *= np.clip((np.abs(rr - 0.40) - 0.04) / 0.02, 0.0, 1.0)
    # Radiale Bleispeichen in der oberen Rosette
    r_spoke = np.abs((((rang + math.pi) / (2.0 * math.pi)) * 8.0) % 1.0 - 0.5)
    lead_mask = np.where(in_top_rose & (rr > 0.18), lead_mask * np.clip((r_spoke - 0.04) / 0.02, 0.0, 1.0), lead_mask)

    # 5. Gotische Steineinfassung & Mittelpfosten (Tracery)
    # Spitzbogen-Maske: oben spitz zulaufend
    arch_y = np.maximum(0.0, (yy - 0.72) / 0.28)
    arch_half_w = 0.48 * np.sqrt(np.maximum(0.0, 1.0 - arch_y * arch_y * 0.92))
    in_arch = (np.abs(xx - 0.5) < arch_half_w) & (yy > 0.025) & (yy < 0.975)
    # Mittelpfosten bis zum Bogenansatz
    mullion = (np.abs(xx - 0.5) < 0.032) & (yy < 0.78)
    # Feine dunkle Eisen-Windeisen (Saddle bars)
    for sy in (0.12, 0.30, 0.48, 0.66):
        lead_mask *= np.clip((np.abs(yy - sy) - 0.005) / 0.003, 0.0, 1.0)

    # Antikglas-Wolkigkeit anwenden
    glass_var = (0.76 + 0.34 * n_glass + (n_fine - 0.5) * 0.12) * pane_glow
    glass_rgb = np.clip(col * glass_var[:, :, None], 0.0, 1.0)

    # Bleiruten + Steinmaßwerk zusammenführen
    final = glass_rgb * lead_mask[:, :, None] + c_lead[None, None, :] * (1.0 - lead_mask[:, :, None])
    stone_mask = (~in_arch) | mullion
    stone_shade = 0.85 + 0.25 * n_glass
    final = np.where(stone_mask[:, :, None], c_stone[None, None, :] * stone_shade[:, :, None], final)

    is_glass = (~stone_mask).astype(np.float32) * lead_mask
    hmap = 0.30 + 0.40 * (1.0 - lead_mask) + 0.30 * stone_mask.astype(np.float32)
    rmap = np.where(stone_mask, 0.82, np.where(lead_mask > 0.5, 0.14, 0.48)).astype(np.float32)
    emit = final * is_glass[:, :, None]
    return make_pbr_mat("CAT_LancetGlass", final, hmap, rmap, metallic=0.12, normal_strength=2.4, emit_rgb=emit, emit_strength=0.88)


def gen_stained_glass_side_rose():
    """
    Hochauflösende 1024x1024 gotische Querschiff-Fensterrose mit 12-blättrigem Steinmaßwerk,
    Bleiruten-Spitzbögen und leuchtender Antikglas-Struktur.
    """
    S = 1024
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n_glass = _fbm(S, 16, 4, 1311)
    dx = (xx - 0.5) * 2.0
    dy = (yy - 0.5) * 2.0
    r = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx) + math.pi

    c_gold = np.array([0.96, 0.78, 0.28], dtype=np.float32)
    c_ruby = np.array([0.72, 0.10, 0.15], dtype=np.float32)
    c_sapph = np.array([0.10, 0.28, 0.74], dtype=np.float32)
    c_emrld = np.array([0.11, 0.50, 0.32], dtype=np.float32)
    c_amethyst = np.array([0.42, 0.15, 0.56], dtype=np.float32)
    c_lead = np.array([0.07, 0.07, 0.08], dtype=np.float32)
    c_stone = np.array([0.24, 0.23, 0.22], dtype=np.float32)

    petals = np.floor((ang / (2.0 * math.pi)) * 12.0)
    frac_p = ((ang / (2.0 * math.pi)) * 12.0) % 1.0
    even = (petals % 2) == 0

    col = np.zeros((S, S, 3), dtype=np.float32)
    col[:] = c_sapph
    col[r < 0.92] = c_sapph
    col[(r < 0.92) & even] = c_ruby
    col[(r < 0.72) & even] = c_sapph
    col[(r < 0.72) & (~even)] = c_emrld
    col[(r < 0.48) & even] = c_ruby
    col[(r < 0.48) & (~even)] = c_amethyst
    col[r < 0.24] = c_gold
    col[r < 0.11] = c_ruby

    # 12 kleine Rosetten-Medaillons im äußeren Ring
    lead = np.ones((S, S), dtype=np.float32)
    for k in range(12):
        ka = (k + 0.5) * (2.0 * math.pi / 12.0) - math.pi
        cx, cy = math.cos(ka) * 0.78, math.sin(ka) * 0.78
        dr = np.sqrt((dx - cx) ** 2 + (dy - cy) ** 2)
        col[dr < 0.095] = c_gold if (k % 2 == 0) else c_amber_val()
        col[dr < 0.048] = c_ruby if (k % 2 == 0) else c_sapph
        lead *= np.clip((np.abs(dr - 0.095) - 0.010) / 0.008, 0.0, 1.0)
        lead *= np.clip((np.abs(dr - 0.048) - 0.008) / 0.006, 0.0, 1.0)

    # Radiale Maßwerk-Speichen & konzentrische Ringe
    spoke_dist = np.abs(frac_p - 0.5) * r * (2.0 * math.pi / 12.0)
    lead *= np.clip((spoke_dist - 0.012) / 0.008, 0.0, 1.0)
    for rr in (0.24, 0.48, 0.66, 0.92):
        lead *= np.clip((np.abs(r - rr) - 0.012) / 0.008, 0.0, 1.0)
    # Feine Zwischen-Speichen (24) im äußeren Bereich
    frac_24 = ((ang / (2.0 * math.pi)) * 24.0) % 1.0
    sp24 = np.abs(frac_24 - 0.5) * r * (2.0 * math.pi / 24.0)
    lead = np.where(r > 0.48, lead * np.clip((sp24 - 0.006) / 0.005, 0.0, 1.0), lead)

    stone_outer = (r >= 0.94)
    glass_var = 0.75 + 0.34 * n_glass
    final = np.clip(col * glass_var[:, :, None], 0.0, 1.0) * lead[:, :, None] + c_lead[None, None, :] * (1.0 - lead[:, :, None])
    final = np.where(stone_outer[:, :, None], c_stone[None, None, :] * (0.85 + 0.2 * n_glass[:, :, None]), final)

    is_glass = (~stone_outer).astype(np.float32) * lead
    hmap = 0.30 + 0.45 * (1.0 - lead) + 0.25 * stone_outer.astype(np.float32)
    rmap = np.where(stone_outer, 0.82, np.where(lead > 0.5, 0.14, 0.48)).astype(np.float32)
    return make_pbr_mat("CAT_SideRoseGlass", final, hmap, rmap, metallic=0.14, normal_strength=2.4, emit_rgb=final * is_glass[:, :, None], emit_strength=0.88)


def c_amber_val():
    return np.array([0.92, 0.64, 0.18], dtype=np.float32)


def gen_cathedral_clock_face():
    """
    Prachtvolles 1024x1024 gotisches Kathedralen-Uhrzifferblatt:
    - Tiefes Mitternachtsblau-Emaille im Zentrum mit goldenen Sonnenstrahlen & Sternen
    - Edler dunkler Ziffernring mit gestochen scharfen vergoldeten römischen Ziffern I–XII
    - 60-Minuten-Skala + goldene Konzentrik-Zierringe
    - Ausgewogene Selbstleuchtung, damit die Uhrzeit auch nachts klar lesbar bleibt
    """
    S = 1024
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    dx = (xx - 0.5) * 2.0
    dy = (yy - 0.5) * 2.0
    r = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dx, dy)  # 0 = 12 Uhr (+dy), +pi/2 = 3 Uhr (+dx)!
    n1 = _fbm(S, 14, 3, 1351)

    c_navy = np.array([0.05, 0.09, 0.20], dtype=np.float32)
    c_royal = np.array([0.08, 0.16, 0.36], dtype=np.float32)
    c_ivory = np.array([0.13, 0.12, 0.15], dtype=np.float32)
    c_gold = np.array([0.94, 0.76, 0.30], dtype=np.float32)
    c_gold_bright = np.array([1.00, 0.88, 0.46], dtype=np.float32)
    c_dark_rim = np.array([0.12, 0.11, 0.11], dtype=np.float32)

    col = np.zeros((S, S, 3), dtype=np.float32)
    # Hintergrund: tiefes Mitternachtsblau innen, dunkler Ziffernring außen
    col[:] = c_dark_rim
    in_dial = r < 0.96
    col[in_dial] = c_ivory * (0.90 + 0.18 * n1[in_dial, None])
    in_center = r < 0.62
    col[in_center] = (c_navy * (1.0 - r[in_center, None] * 0.5) + c_royal * (r[in_center, None] * 0.5)) * (0.88 + 0.22 * n1[in_center, None])

    gold_mask = np.zeros((S, S), dtype=np.float32)

    # 1. Goldene Sonnenstrahlen im Zentrum (24 Strahlen, alternierend lang & kurz)
    ray_idx = ((ang + math.pi) / (2.0 * math.pi) * 24.0)
    ray_f = np.abs((ray_idx % 1.0) - 0.5)
    is_long = (np.floor(ray_idx) % 2) == 0
    ray_len = np.where(is_long, 0.54, 0.38)
    ray_w = np.clip((ray_len - r) / ray_len, 0.0, 1.0) * 0.24
    sun_rays = ((r > 0.08) & (r < ray_len) & (ray_f < ray_w)).astype(np.float32)
    gold_mask = np.maximum(gold_mask, sun_rays * 0.85)

    # 2. Konzentrische Gold-Zierringe
    for rr, hw in [(0.13, 0.012), (0.615, 0.015), (0.885, 0.014), (0.955, 0.022)]:
        ring = np.clip((hw - np.abs(r - rr)) / 0.005, 0.0, 1.0)
        gold_mask = np.maximum(gold_mask, ring)

    # 3. 60-Minuten-Skala zwischen r = 0.895 und r = 0.942
    for m in range(60):
        a = m * (2.0 * math.pi / 60.0)
        sa, ca = math.sin(a), math.cos(a)
        is_5 = (m % 5 == 0)
        r0 = 0.892 if is_5 else 0.906
        r1 = 0.942
        hw = 0.0085 if is_5 else 0.0038
        seg = _draw_segment_mask(dx, dy, sa * r0, ca * r0, sa * r1, ca * r1, hw)
        gold_mask = np.maximum(gold_mask, seg)

    # 4. Gestochen scharfe vergoldete römische Ziffern I–XII auf r = 0.75
    romans = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"]

    def draw_glyph(lx, ly, ch, cx, cy, h, w):
        m = np.zeros_like(lx)
        hw = h * 0.085
        if ch == 'I':
            m = np.maximum(m, _draw_segment_mask(lx, ly, cx, cy - h * 0.5, cx, cy + h * 0.5, hw))
            # Serifen oben & unten
            m = np.maximum(m, _draw_segment_mask(lx, ly, cx - w * 0.45, cy + h * 0.5, cx + w * 0.45, cy + h * 0.5, hw * 0.75))
            m = np.maximum(m, _draw_segment_mask(lx, ly, cx - w * 0.45, cy - h * 0.5, cx + w * 0.45, cy - h * 0.5, hw * 0.75))
        elif ch == 'V':
            m = np.maximum(m, _draw_segment_mask(lx, ly, cx - w * 0.46, cy + h * 0.5, cx, cy - h * 0.5, hw))
            m = np.maximum(m, _draw_segment_mask(lx, ly, cx + w * 0.46, cy + h * 0.5, cx, cy - h * 0.5, hw))
        elif ch == 'X':
            m = np.maximum(m, _draw_segment_mask(lx, ly, cx - w * 0.46, cy + h * 0.5, cx + w * 0.46, cy - h * 0.5, hw))
            m = np.maximum(m, _draw_segment_mask(lx, ly, cx + w * 0.46, cy + h * 0.5, cx - w * 0.46, cy - h * 0.5, hw))
        return m

    for idx_h, label in enumerate(romans):
        a = idx_h * (2.0 * math.pi / 12.0)  # 0 = 12 Uhr, +pi/2 = 3 Uhr
        # Lokale Koordinaten für diese Ziffer (radial ausgerichtet!)
        ca, sa = math.cos(a), math.sin(a)
        # lx = tangential (rechts), ly = radial (nach außen)
        lx = dx * ca - dy * sa
        ly = dx * sa + dy * ca
        # Bounding-Box-Filter für schnelle Berechnung
        ch_h = 0.165
        ch_w = 0.075
        spacing = 0.068
        total_w = (len(label) - 1) * spacing
        roi = (np.abs(lx) < total_w * 0.65 + 0.11) & (np.abs(ly - 0.752) < 0.13)
        if np.any(roi):
            sub_lx = lx[roi]
            sub_ly = ly[roi]
            sub_m = np.zeros_like(sub_lx)
            for ci, ch in enumerate(label):
                cx = -total_w * 0.5 + ci * spacing
                cw = ch_w * (0.55 if ch == 'I' else 1.0)
                sub_m = np.maximum(sub_m, draw_glyph(sub_lx, sub_ly, ch, cx, 0.752, ch_h, cw))
            gold_mask[roi] = np.maximum(gold_mask[roi], sub_m)

    # 5. Kleine goldene Sterne zwischen den Sonnenstrahlen
    for k in range(12):
        sa_k = (k + 0.5) * (2.0 * math.pi / 12.0)
        sx, sy = math.sin(sa_k) * 0.48, math.cos(sa_k) * 0.48
        sd = np.sqrt((dx - sx) ** 2 + (dy - sy) ** 2)
        gold_mask = np.maximum(gold_mask, np.clip((0.022 - sd) / 0.008, 0.0, 1.0))

    gold_col = c_gold * (1.0 - 0.35 * gold_mask[:, :, None]) + c_gold_bright * (0.35 * gold_mask[:, :, None])
    final = col * (1.0 - gold_mask[:, :, None]) + gold_col * gold_mask[:, :, None]
    hmap = 0.45 + 0.45 * gold_mask
    rmap = np.where(gold_mask > 0.35, 0.22, 0.34).astype(np.float32)
    # Dezente Selbstleuchtung für klare Ablesbarkeit auch bei Nacht (kein Bloom-Ausbrennen!)
    emit = final * (0.30 + 0.65 * gold_mask[:, :, None]) * in_dial[:, :, None]
    return make_pbr_mat("CAT_ClockFace", final, hmap, rmap, metallic=0.35, normal_strength=2.2, emit_rgb=emit, emit_strength=0.62)


def gen_cathedral_wood():
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 8, 4, 1241)
    grain = np.sin((xx * 40.0 + n1 * 5.0) * math.pi) * 0.5 + 0.5
    plank = np.clip(np.minimum((xx * 8.0) % 1.0, 1.0 - (xx * 8.0) % 1.0) / 0.035, 0.0, 1.0)
    shade = (0.72 + 0.28 * grain + (n1 - 0.5) * 0.14) * (0.45 + 0.55 * plank)
    base = np.array([0.22, 0.13, 0.08], dtype=np.float32)
    col = base[None, None, :] * shade[:, :, None]
    rmap = np.clip(0.72 + (1.0 - grain) * 0.16, 0.50, 0.90)
    return make_pbr_mat("CAT_PortalOak", col, plank * (0.5 + 0.3 * grain), rmap, metallic=0.0, normal_strength=2.2)


def gen_cathedral_metal(name, base_col, metallic=0.88, rough=0.26, seed=1251, emit_strength=0.0):
    S = 512
    n1 = _fbm(S, 12, 4, seed)
    shade = 0.85 + (n1 - 0.5) * 0.22
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(rough + (n1 - 0.5) * 0.14, 0.14, 0.65)
    return make_pbr_mat(
        name, col, n1, rmap, metallic=metallic, normal_strength=1.4,
        emit_rgb=col if emit_strength > 0 else None, emit_strength=emit_strength,
    )


def gen_dark_void_mat():
    """Tiefschwarzes Gewölbe-Inneres für den Kellerabgang zum Versunkenen Archiv."""
    mat = bpy.data.materials.new(name="CAT_CellarVoid")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.015, 0.018, 0.025, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.95
    return mat


# --- Geometry Helpers ---

def _apply_box_uv(obj, uv_scale=0.22):
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * uv_scale, co.y * uv_scale
            elif ax >= ay:
                u, v = co.y * uv_scale, co.z * uv_scale
            else:
                u, v = co.x * uv_scale, co.z * uv_scale
            loop[uv_layer].uv = (u, v)
    bm.to_mesh(me)
    bm.free()


def _apply_planar_uv_y(obj):
    """Mappt lokale X/Z auf [0..1] x [0..1] (Südfassade / Uhr / Turmfenster)."""
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv_layer = bm.loops.layers.uv.verify()
    xs = [v.co.x for v in bm.verts]
    zs = [v.co.z for v in bm.verts]
    minx, maxx = min(xs), max(xs)
    minz, maxz = min(zs), max(zs)
    dx = max(maxx - minx, 1e-4)
    dz = max(maxz - minz, 1e-4)
    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            loop[uv_layer].uv = ((co.x - minx) / dx, (co.z - minz) / dz)
    bm.to_mesh(me)
    bm.free()


def _apply_planar_uv_x(obj):
    """Mappt lokale Y/Z auf [0..1] x [0..1] (Seitenfenster & Querschiff-Rosetten)."""
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv_layer = bm.loops.layers.uv.verify()
    ys = [v.co.y for v in bm.verts]
    zs = [v.co.z for v in bm.verts]
    miny, maxy = min(ys), max(ys)
    minz, maxz = min(zs), max(zs)
    dy = max(maxy - miny, 1e-4)
    dz = max(maxz - minz, 1e-4)
    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            loop[uv_layer].uv = ((co.y - miny) / dy, (co.z - minz) / dz)
    bm.to_mesh(me)
    bm.free()


def add_box(name, loc, dim, mat, rot=(0, 0, 0), uv_scale=0.22):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = dim
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    _apply_box_uv(obj, uv_scale)
    return obj


def add_cyl(name, loc, r, h, mat, segs=16, rot=(0, 0, 0), uv_scale=0.22):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=r, depth=h, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    _apply_box_uv(obj, uv_scale)
    return obj


def add_cone(name, loc, r1, r2, h, mat, segs=12, rot=(0, 0, 0), uv_scale=0.22):
    bpy.ops.mesh.primitive_cone_add(vertices=segs, radius1=r1, radius2=r2, depth=h, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    _apply_box_uv(obj, uv_scale)
    return obj


def add_torus(name, loc, major_r, minor_r, mat, rot=(0, 0, 0), major_segs=32, minor_segs=10):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r, minor_radius=minor_r,
        major_segments=major_segs, minor_segments=minor_segs,
        location=loc, rotation=rot,
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    _apply_box_uv(obj, 0.4)
    return obj


def add_pinnacle(prefix, x, y, z_base, height, m_stone, m_gold):
    """Schlanke gotische Fiale (Ziertürmchen) mit vergoldeter Spitze."""
    add_box(f"{prefix}_Shaft", (x, y, z_base + height * 0.28), (0.58, 0.58, height * 0.56), m_stone)
    add_cone(f"{prefix}_Spire", (x, y, z_base + height * 0.78), 0.42, 0.03, height * 0.52, m_stone, segs=4, rot=(0, 0, math.pi / 4))
    add_cyl(f"{prefix}_Finial", (x, y, z_base + height + 0.25), 0.05, 0.55, m_gold, segs=6)


def add_gothic_window(prefix, loc, width, height, axis, side_sign, m_glass, m_trim):
    """
    Professionelles 3D-Buntglasfenster mit tiefer Steineinfassung, Sohlbank,
    spitzbogiger Verdachung und echtem 3D-Mittelpfosten.
    axis: 'X' (Seitenwand, Normale +-X) oder 'Y' (Südfassade, Normale -Y).
    """
    x, y, z = loc
    if axis == 'X':
        # Glasfläche
        glass = add_box(f"{prefix}_Glass", (x, y, z), (0.10, width, height), m_glass)
        _apply_planar_uv_x(glass)
        # 3D-Rahmen (Sohlbank, Seitenlaibungen, Mittelpfosten, Spitzbogen-Kopf)
        ox = x + side_sign * 0.08
        add_box(f"{prefix}_Sill", (ox, y, z - height * 0.5 - 0.10), (0.28, width + 0.36, 0.20), m_trim)
        add_box(f"{prefix}_JambL", (ox, y - width * 0.5 - 0.09, z), (0.24, 0.18, height + 0.10), m_trim)
        add_box(f"{prefix}_JambR", (ox, y + width * 0.5 + 0.09, z), (0.24, 0.18, height + 0.10), m_trim)
        add_box(f"{prefix}_Mullion", (ox, y, z - height * 0.08), (0.14, 0.09, height * 0.82), m_trim)
        # Spitzbogen-Giebel oben
        arch_z = z + height * 0.5 + 0.14
        add_box(f"{prefix}_ArchL", (ox, y - width * 0.26, arch_z), (0.24, width * 0.62, 0.16), m_trim, rot=(0.56, 0, 0))
        add_box(f"{prefix}_ArchR", (ox, y + width * 0.26, arch_z), (0.24, width * 0.62, 0.16), m_trim, rot=(-0.56, 0, 0))
    else:
        glass = add_box(f"{prefix}_Glass", (x, y, z), (width, 0.10, height), m_glass)
        _apply_planar_uv_y(glass)
        oy = y + side_sign * 0.08
        add_box(f"{prefix}_Sill", (x, oy, z - height * 0.5 - 0.10), (width + 0.36, 0.28, 0.20), m_trim)
        add_box(f"{prefix}_JambL", (x - width * 0.5 - 0.09, oy, z), (0.18, 0.24, height + 0.10), m_trim)
        add_box(f"{prefix}_JambR", (x + width * 0.5 + 0.09, oy, z), (0.18, 0.24, height + 0.10), m_trim)
        add_box(f"{prefix}_Mullion", (x, oy, z - height * 0.08), (0.09, 0.14, height * 0.82), m_trim)
        arch_z = z + height * 0.5 + 0.14
        add_box(f"{prefix}_ArchL", (x - width * 0.26, oy, arch_z), (width * 0.62, 0.24, 0.16), m_trim, rot=(0, -0.56, 0))
        add_box(f"{prefix}_ArchR", (x + width * 0.26, oy, arch_z), (width * 0.62, 0.24, 0.16), m_trim, rot=(0, 0.56, 0))


def add_clock_hand(name, pivot_loc, length, width, tail_len, thickness, mat, ornate_ring_pos=None):
    """
    Erzeugt einen gotischen 3D-Uhrzeiger mit Pivot exakt im Zentrum (pivot_loc),
    der in Ausgangsstellung (rotation=(0,0,0)) exakt nach +Z (12 Uhr) zeigt!
    """
    bm = bmesh.new()
    # Schlanke Pfeil-/Lanzenform in X/Z-Ebene, extrudiert entlang Y
    hy = thickness * 0.5
    pts = [
        (-width * 0.55, -tail_len),
        (width * 0.55, -tail_len),
        (width * 0.62, 0.0),
        (width * 0.42, length * 0.76),
        (width * 0.85, length * 0.80),
        (0.0, length),
        (-width * 0.85, length * 0.80),
        (-width * 0.42, length * 0.76),
        (-width * 0.62, 0.0),
    ]
    front_v = [bm.verts.new((px, -hy, pz)) for px, pz in pts]
    back_v = [bm.verts.new((px, hy, pz)) for px, pz in pts]
    bm.faces.new(front_v)
    bm.faces.new(list(reversed(back_v)))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front_v[i], front_v[j], back_v[j], back_v[i]))

    # Optional: kleine gotische Zierraute/Sonne am Zeiger
    if ornate_ring_pos is not None:
        oz = length * ornate_ring_pos
        orad = width * 1.45
        dpts = [(0, oz + orad), (orad, oz), (0, oz - orad), (-orad, oz)]
        df = [bm.verts.new((px, -hy * 1.4, pz)) for px, pz in dpts]
        db = [bm.verts.new((px, hy * 1.4, pz)) for px, pz in dpts]
        bm.faces.new(df)
        bm.faces.new(list(reversed(db)))
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((df[i], df[j], db[j], db[i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()

    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = pivot_loc
    obj.data.materials.append(mat)
    _apply_box_uv(obj, 0.5)
    return obj


def build_grand_cathedral():
    """
    Blender -Y = Three.js +Z (Süd-Hauptportal, Blickrichtung zur Straße & Startbildschirm-Kamera!).
    """
    clear_scene()
    m_stone = gen_cathedral_limestone()
    m_trim = gen_cathedral_dark_trim()
    m_roof = gen_cathedral_roof()
    m_lancet = gen_stained_glass_lancet()
    m_side_rose = gen_stained_glass_side_rose()
    m_clock = gen_cathedral_clock_face()
    m_wood = gen_cathedral_wood()
    m_gold = gen_cathedral_metal("CAT_Gold", (0.88, 0.70, 0.26), metallic=0.90, rough=0.20, seed=1251)
    m_clock_gold = gen_cathedral_metal("CAT_ClockHandGold", (0.98, 0.80, 0.30), metallic=0.92, rough=0.18, seed=1254, emit_strength=0.45)
    m_bronze = gen_cathedral_metal("CAT_Bronze", (0.64, 0.48, 0.24), metallic=0.86, rough=0.30, seed=1252)
    m_iron = gen_cathedral_metal("CAT_Iron", (0.18, 0.19, 0.22), metallic=0.88, rough=0.40, seed=1253)
    m_void = gen_dark_void_mat()

    # ==========================================================================
    # 1. MONUMENTALES STUFENPODEST & FREITREPPE (Süd-Vorfeld)
    # ==========================================================================
    add_box("CAT_PlinthMain", (0, 0.5, 0.45), (15.8, 22.8, 0.90), m_trim)
    add_box("CAT_PlinthTrans", (0, 2.2, 0.45), (21.6, 8.6, 0.90), m_trim)
    for i in range(4):
        add_box(f"CAT_Step_{i}", (0, -11.1 - i * 0.58, 0.78 - i * 0.21), (12.8 + i * 0.9, 0.68, 0.22), m_trim)

    # ==========================================================================
    # 2. LANGHAUS (NAVE), SEITENSCHIFFE & HOCHSCHIFF (CLERESTORY)
    # ==========================================================================
    add_box("CAT_Aisles", (0, -0.9, 4.15), (14.4, 19.0, 6.50), m_stone)
    add_box("CAT_AisleCornice", (0, -0.9, 7.45), (14.8, 19.4, 0.30), m_trim)
    add_box("CAT_AisleRoofW", (-5.55, -0.9, 8.25), (3.85, 19.2, 0.24), m_roof, rot=(0, -0.36, 0))
    add_box("CAT_AisleRoofE", (5.55, -0.9, 8.25), (3.85, 19.2, 0.24), m_roof, rot=(0, 0.36, 0))

    add_box("CAT_NaveUpper", (0, -0.9, 10.95), (8.6, 19.0, 7.80), m_stone)
    add_box("CAT_NaveCornice", (0, -0.9, 14.90), (9.1, 19.4, 0.34), m_trim)
    nave_ang = math.atan2(5.7, 4.6)
    nave_len = math.hypot(4.6, 5.7) + 0.5
    add_box("CAT_NaveRoofW", (-2.35, -0.9, 17.75), (nave_len, 19.6, 0.26), m_roof, rot=(0, -nave_ang, 0))
    add_box("CAT_NaveRoofE", (2.35, -0.9, 17.75), (nave_len, 19.6, 0.26), m_roof, rot=(0, nave_ang, 0))
    add_box("CAT_NaveRidge", (0, -0.9, 20.68), (0.42, 19.8, 0.42), m_gold)

    # ==========================================================================
    # 3. STREBEBÖGEN & PROFESSIONELLE 3D-BUNTGLAS-LANZETTFENSTER
    # ==========================================================================
    for by in (-6.8, -3.6, -0.4, 5.6, 8.2):
        for side in (-1, 1):
            # Ostseite bei by=-3.6 lässt Platz für das Archiv-Kellergewölbe (dort kein unteres Fenster/Pfeiler im Weg)
            skip_low_east = (side == 1 and abs(by - (-3.6)) < 0.5)
            px = side * 7.85
            if not skip_low_east:
                add_box(f"CAT_ButtPier_{side}_{by}", (px, by, 5.4), (1.35, 1.10, 9.2), m_trim)
                add_pinnacle(f"CAT_ButtPin_{side}_{by}", px, by, 10.0, 3.6, m_stone, m_gold)
                ax = side * 6.05
                add_box(f"CAT_FlyArchHi_{side}_{by}", (ax, by, 12.15), (3.85, 0.56, 0.62), m_trim, rot=(0, -side * 0.52, 0))
                add_box(f"CAT_FlyArchLo_{side}_{by}", (ax, by, 9.85), (3.85, 0.56, 0.58), m_trim, rot=(0, -side * 0.46, 0))
            if not (side == 1 and by in (-6.8, -3.6)):
                add_gothic_window(f"CAT_WinLo_{side}_{by}", (side * 7.22, by + 1.5, 4.15), 1.55, 4.10, 'X', side, m_lancet, m_trim)
            add_gothic_window(f"CAT_WinHi_{side}_{by}", (side * 4.32, by + 1.5, 11.65), 1.48, 3.95, 'X', side, m_lancet, m_trim)

    # ==========================================================================
    # 4. QUERSCHIFF (TRANSEPT) & 31 m VIERUNGSTURM (CROSSING SPIRE)
    # ==========================================================================
    add_box("CAT_Transept", (0, 2.2, 7.85), (20.4, 7.4, 14.0), m_stone)
    add_box("CAT_TransCornice", (0, 2.2, 14.90), (20.9, 7.8, 0.36), m_trim)
    t_ang = math.atan2(5.4, 4.0)
    t_len = math.hypot(4.0, 5.4) + 0.5
    add_box("CAT_TransRoofS", (0, 0.20, 17.60), (20.8, t_len, 0.26), m_roof, rot=(t_ang, 0, 0))
    add_box("CAT_TransRoofN", (0, 4.20, 17.60), (20.8, t_len, 0.26), m_roof, rot=(-t_ang, 0, 0))
    add_box("CAT_TransRidge", (0, 2.2, 20.38), (21.0, 0.42, 0.42), m_gold)
    for side in (-1, 1):
        gx = side * 10.18
        add_box(f"CAT_TGab1_{side}", (gx, 2.2, 16.35), (0.36, 6.2, 2.6), m_stone)
        add_box(f"CAT_TGab2_{side}", (gx, 2.2, 18.65), (0.36, 3.2, 2.2), m_stone)
        add_pinnacle(f"CAT_TPinL_{side}", gx, -1.5, 14.9, 4.2, m_stone, m_gold)
        add_pinnacle(f"CAT_TPinR_{side}", gx, 5.9, 14.9, 4.2, m_stone, m_gold)
        # Seiten-Fensterrose (1024x1024 gotische Buntglas-Rosette) + 2 Lanzettfenster darunter
        rose_s = add_cyl(f"CAT_SideRose_{side}", (gx + side * 0.14, 2.2, 11.6), 2.05, 0.16, m_side_rose, segs=32, rot=(0, math.pi / 2, 0))
        _apply_planar_uv_x(rose_s)
        add_torus(f"CAT_SideRoseFrame_{side}", (gx + side * 0.18, 2.2, 11.6), 2.12, 0.22, m_trim, rot=(0, math.pi / 2, 0), major_segs=32)
        add_gothic_window(f"CAT_TWinA_{side}", (gx + side * 0.16, 0.65, 4.8), 1.45, 4.25, 'X', side, m_lancet, m_trim)
        add_gothic_window(f"CAT_TWinB_{side}", (gx + side * 0.16, 3.75, 4.8), 1.45, 4.25, 'X', side, m_lancet, m_trim)

    add_cyl("CAT_CrossingBase", (0, 2.2, 20.8), 2.95, 3.6, m_trim, segs=8)
    add_cyl("CAT_CrossingLantern", (0, 2.2, 23.6), 2.35, 2.6, m_stone, segs=8)
    add_cone("CAT_CrossingSpire", (0, 2.2, 27.6), 2.45, 0.14, 6.2, m_roof, segs=8)
    add_cyl("CAT_CrossingCrossV", (0, 2.2, 31.4), 0.08, 1.95, m_gold, segs=8)
    add_box("CAT_CrossingCrossH", (0, 2.2, 31.85), (1.05, 0.10, 0.12), m_gold)

    # ==========================================================================
    # 5. POLYGONALE CHOR-APSIS (NORD-ENDE)
    # ==========================================================================
    add_cyl("CAT_ApseBody", (0, 9.6, 7.6), 4.65, 13.6, m_stone, segs=8)
    add_cyl("CAT_ApseCornice", (0, 9.6, 14.5), 4.95, 0.36, m_trim, segs=8)
    add_cone("CAT_ApseRoof", (0, 9.6, 17.5), 4.90, 0.25, 5.8, m_roof, segs=8)
    for i in range(5):
        ang = math.radians(15 + i * 37.5)
        ax = math.cos(ang) * 4.75
        ay = 9.6 + math.sin(ang) * 4.75
        add_box(f"CAT_ApsePier_{i}", (ax, ay, 7.2), (0.85, 0.85, 13.4), m_trim, rot=(0, 0, ang))
        add_pinnacle(f"CAT_ApsePin_{i}", ax, ay, 13.9, 3.2, m_stone, m_gold)

    # ==========================================================================
    # 6. PRACHTVOLLE SÜD-PORTALFASSADE & GROSSE KATHEDRALEN-TURMUHR (Ø 4,5 m!)
    # ==========================================================================
    add_box("CAT_FacadeCenter", (0, -10.4, 9.2), (7.6, 1.2, 16.8), m_stone)
    add_box("CAT_FacadeGable1", (0, -10.4, 18.6), (5.8, 1.0, 2.6), m_stone)
    add_box("CAT_FacadeGable2", (0, -10.4, 20.6), (2.8, 0.9, 2.0), m_stone)
    add_pinnacle("CAT_FacadeTop", 0, -10.4, 21.6, 2.4, m_stone, m_gold)

    # Tief gestuftes Hauptportal
    for step, (w, h, dy) in enumerate([(5.6, 6.8, -10.95), (4.7, 6.1, -11.15), (3.8, 5.4, -11.30)]):
        add_box(f"CAT_PortalArchL_{step}", (-w * 0.5, dy, h * 0.5 + 0.85), (0.55, 0.55, h), m_trim)
        add_box(f"CAT_PortalArchR_{step}", (w * 0.5, dy, h * 0.5 + 0.85), (0.55, 0.55, h), m_trim)
        add_box(f"CAT_PortalLint_{step}", (0, dy, h + 0.85), (w + 0.55, 0.58, 0.55), m_trim)
    add_box("CAT_WimpergL", (-1.55, -11.35, 8.65), (3.6, 0.36, 0.44), m_trim, rot=(0, -0.78, 0))
    add_box("CAT_WimpergR", (1.55, -11.35, 8.65), (3.6, 0.36, 0.44), m_trim, rot=(0, 0.78, 0))
    add_pinnacle("CAT_WimpergTip", 0, -11.35, 9.95, 1.8, m_stone, m_gold)
    add_box("CAT_DoorL", (-0.92, -10.90, 3.45), (1.76, 0.24, 5.15), m_wood)
    add_box("CAT_DoorR", (0.92, -10.90, 3.45), (1.76, 0.24, 5.15), m_wood)
    for hz in (1.85, 3.45, 5.05):
        add_box(f"CAT_DoorStrap_{hz}", (0, -11.04, hz), (3.42, 0.08, 0.16), m_iron)
    add_box("CAT_DoorTrumeau", (0, -11.08, 3.45), (0.34, 0.34, 5.25), m_trim)
    add_cyl("CAT_DoorRingL", (-0.38, -11.12, 2.65), 0.16, 0.06, m_bronze, segs=12, rot=(math.pi / 2, 0, 0))
    add_cyl("CAT_DoorRingR", (0.38, -11.12, 2.65), 0.16, 0.06, m_bronze, segs=12, rot=(math.pi / 2, 0, 0))

    # --- GROSSE GOTISCHE KATHEDRALEN-UHR IM MITTLEREN KREIS (Z = 13.65 m!) ---
    clock_z = 13.65
    clock_face = add_cyl("CAT_ClockDial", (0, -11.10, clock_z), 2.26, 0.18, m_clock, segs=48, rot=(math.pi / 2, 0, 0))
    _apply_planar_uv_y(clock_face)
    # Doppelt profilierter gotischer Uhrrahmen + vergoldete Lünette
    add_torus("CAT_ClockGoldBezel", (0, -11.18, clock_z), 2.26, 0.12, m_gold, rot=(math.pi / 2, 0, 0), major_segs=48)
    add_torus("CAT_ClockFrame1", (0, -11.16, clock_z), 2.42, 0.24, m_trim, rot=(math.pi / 2, 0, 0), major_segs=40)
    add_torus("CAT_ClockFrame2", (0, -11.20, clock_z), 2.72, 0.16, m_stone, rot=(math.pi / 2, 0, 0), major_segs=40)
    # 12 plastische Gold-Rosetten-Nieten auf dem äußeren Rahmen
    for k in range(12):
        ka = k * (2.0 * math.pi / 12.0)
        add_cyl(f"CAT_ClockStud_{k}", (math.sin(ka) * 2.42, -11.34, clock_z + math.cos(ka) * 2.42), 0.08, 0.08, m_gold, segs=8, rot=(math.pi / 2, 0, 0))

    # Animierbare 3D-Zeiger (Pivot exakt im Uhrenzentrum, zeigen bei rot=0 nach 12 Uhr!)
    add_clock_hand("CathedralClockHourHand", (0.0, -11.25, clock_z), length=1.28, width=0.14, tail_len=0.32, thickness=0.06, mat=m_clock_gold, ornate_ring_pos=0.62)
    add_clock_hand("CathedralClockMinuteHand", (0.0, -11.33, clock_z), length=1.82, width=0.095, tail_len=0.40, thickness=0.055, mat=m_clock_gold, ornate_ring_pos=0.72)
    # Zentrale vergoldete Sonnennabe vor den Zeigern
    add_cyl("CAT_ClockCenterHub", (0.0, -11.39, clock_z), 0.19, 0.12, m_gold, segs=16, rot=(math.pi / 2, 0, 0))

    # ==========================================================================
    # 7. ZWILLINGS-GLOCKENTÜRME (26,5 m HOCH) MIT 3D-BUNTGLASFENSTERN
    # ==========================================================================
    for side in (-1, 1):
        tx = side * 5.65
        ty = -9.95
        add_box(f"CAT_TowerLo_{side}", (tx, ty, 5.2), (4.6, 4.6, 8.8), m_stone)
        add_box(f"CAT_TowerBand1_{side}", (tx, ty, 9.7), (5.05, 5.05, 0.36), m_trim)
        add_box(f"CAT_TowerMid_{side}", (tx, ty, 13.2), (4.3, 4.3, 6.8), m_stone)
        add_box(f"CAT_TowerBand2_{side}", (tx, ty, 16.7), (4.75, 4.75, 0.36), m_trim)
        for cx in (-1.65, 1.65):
            for cy in (-1.65, 1.65):
                add_box(f"CAT_BelfryCol_{side}_{cx}_{cy}", (tx + cx, ty + cy, 18.9), (0.85, 0.85, 4.2), m_trim)
        add_box(f"CAT_TowerCrown_{side}", (tx, ty, 21.1), (4.85, 4.85, 0.42), m_trim)
        add_box(f"CAT_SideDoor_{side}", (tx, ty - 2.34, 2.45), (1.75, 0.18, 3.25), m_wood)
        # Professionelles 3D-Buntglasfenster an jedem Turm (Front + Außenseite)
        add_gothic_window(f"CAT_TWinFront_{side}", (tx, ty - 2.18, 13.2), 1.45, 4.30, 'Y', -1, m_lancet, m_trim)
        add_gothic_window(f"CAT_TWinSide_{side}", (tx + side * 2.18, ty, 13.2), 1.45, 4.30, 'X', side, m_lancet, m_trim)
        for cx in (-1.95, 1.95):
            for cy in (-1.95, 1.95):
                add_pinnacle(f"CAT_TPin_{side}_{cx}_{cy}", tx + cx, ty + cy, 21.3, 3.2, m_stone, m_gold)
        add_cone(f"CAT_TowerSpire_{side}", (tx, ty, 24.4), 2.45, 0.14, 6.2, m_roof, segs=8)
        add_cyl(f"CAT_TowerFinial_{side}", (tx, ty, 28.0), 0.07, 1.45, m_gold, segs=8)

    bell = add_cone("ResonanceBell", (-5.65, -9.95, 18.85), 0.92, 0.34, 1.45, m_bronze, segs=16)
    clapper = add_cyl("CAT_BellClapper", (-5.65, -9.95, 18.05), 0.12, 0.45, m_gold, segs=8)
    clapper.parent = bell
    clapper.matrix_parent_inverse = bell.matrix_world.inverted()

    # ==========================================================================
    # 8. KELLEREINGANG ZUM VERSUNKENEN ARCHIV (DIREKT UNTER DIE OSTFLANKE DER KIRCHE!)
    #    Blender X = +8.8, Y = -4.0..-6.4 (nach Süden -Y offen -> Three.js Z = +4.0..+6.4)
    # ==========================================================================
    cx_cel = 8.85
    # Massiver gotischer Keller-Vorbau, der direkt in das Kirchenfundament hineinführt
    add_box("CAT_CellarRoof", (cx_cel - 0.35, -3.55, 3.15), (3.6, 3.6, 0.36), m_roof, rot=(0, 0.28, 0))
    add_box("CAT_CellarWallW", (cx_cel - 1.55, -3.65, 1.75), (0.65, 3.6, 3.5), m_trim)
    add_box("CAT_CellarWallE", (cx_cel + 1.45, -3.65, 1.55), (0.65, 3.6, 3.1), m_trim)
    # Gewölbter Keller-Torbogen vorne (Y = -5.4)
    add_box("CAT_CellarArchL", (cx_cel - 1.25, -5.40, 1.45), (0.48, 0.55, 2.9), m_trim)
    add_box("CAT_CellarArchR", (cx_cel + 1.25, -5.40, 1.45), (0.48, 0.55, 2.9), m_trim)
    add_box("CAT_CellarLintel", (cx_cel, -5.40, 2.95), (3.15, 0.62, 0.45), m_trim)
    add_box("CAT_CellarGableL", (cx_cel - 0.72, -5.45, 3.45), (1.75, 0.38, 0.30), m_trim, rot=(0, -0.58, 0))
    add_box("CAT_CellarGableR", (cx_cel + 0.72, -5.45, 3.45), (1.75, 0.38, 0.30), m_trim, rot=(0, 0.58, 0))
    # Dunkler Keller-Schlund unter der Kirche
    add_box("CAT_CellarVoid", (cx_cel, -2.55, 1.25), (2.35, 1.6, 2.65), m_void)
    # Schmiedeeisernes halb-geöffnetes Keller-Gittertor
    for bi in range(4):
        bx = cx_cel - 1.05 + bi * 0.22
        add_cyl(f"CAT_CellarBarL_{bi}", (bx, -5.18, 1.40), 0.03, 2.55, m_iron, segs=6)
    add_box("CAT_CellarGateTop", (cx_cel, -5.18, 2.62), (2.30, 0.08, 0.10), m_iron)
    # Abwärts führende Steinstufen in den Keller hinein (Y = -6.5 bis -3.2)
    for si in range(6):
        add_box(f"CAT_CellarStep_{si}", (cx_cel, -6.15 + si * 0.52, 0.42 - si * 0.16), (2.35, 0.56, 0.24), m_trim)
    # Niedrige Treppen-Wangenmauern am Vorplatz mit 2 Laternenpfosten
    add_box("CAT_CellarCheekW", (cx_cel - 1.32, -6.05, 0.62), (0.38, 1.55, 1.25), m_trim)
    add_box("CAT_CellarCheekE", (cx_cel + 1.32, -6.05, 0.62), (0.38, 1.55, 1.25), m_trim)
    for lx in (cx_cel - 1.32, cx_cel + 1.32):
        add_cyl(f"CAT_CellarPost_{lx}", (lx, -6.60, 1.65), 0.07, 1.15, m_iron, segs=8)
        add_box(f"CAT_CellarLantern_{lx}", (lx, -6.60, 2.28), (0.28, 0.28, 0.36), m_bronze)

    # ==========================================================================
    # 9. ZWEI MONUMENTALE STEIN-FEUERSCHALEN VOR DER FREITREPPE
    # ==========================================================================
    for sx in (-4.4, 4.4):
        add_cyl(f"CAT_BrazierPed_{sx}", (sx, -12.6, 0.85), 0.56, 1.45, m_trim, segs=8)
        add_cone(f"CAT_BrazierBowl_{sx}", (sx, -12.6, 1.78), 0.34, 0.78, 0.52, m_iron, segs=8)

    export_path = os.path.join(OUT_DIR, "cathedral_wendelauen.glb")
    bpy.ops.export_scene.gltf(
        filepath=export_path,
        export_format='GLB',
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
    )
    print(f"[EXPORTED] cathedral_wendelauen.glb ({os.path.getsize(export_path) / 1024.0:.1f} KB)")


if __name__ == "__main__":
    build_grand_cathedral()
    print("[DONE] Grand Gothic Cathedral v2 generated.")
