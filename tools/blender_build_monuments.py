"""
Emberwild — Blender 4.2.3 LTS Asset Generator v2 (PBR-Textured)
Erzeugt dunkle, reich strukturierte 512x512 PBR-Texturen (Albedo + Normal + Roughness,
direkt im GLB gepackt) mit sauberer Box-UV-Projektion auf allen Meshes:
  1. monument_resonanzhalle.glb  – Geschlossenes, monumentales Klangturm-Heiligtum (Wendelauen / Startscreen)
  2. prop_hearth_campfire.glb    – Dunkel texturiertes Dorf-Ratsfeuer (Basalt, Rinde, Kupferkessel, Glutbett)
  3. wall_hallstein_walkable.glb – Dunkle, strukturierte begehbare Burgmauer (4m-Segment, Wehrgang y=2.68m)
  4. gate_hallstein.glb          – Passendes Hallstein-Torhaus mit gleicher dunkler Steintextur
  5. tower_hallstein.glb         – Passender Hallstein-Wachturm mit gleicher Steintextur & Schieferdach
  6. decor_wind_vane.glb         – Bewegliche Resonanz-Wetterfahne
  7. decor_bell_stand.glb        – Benutzbare Dorf-Klangglocke
  8. decor_grindstone.glb        – Benutzbarer Schleifstein
  9. decor_resonance_lantern.glb – Benutzbare Resonanz-Laterne
"""
import math
import os
import random
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ============================================================================
# PROCEDURAL 512x512 PBR TEXTURE GENERATOR (Albedo + Normal + Roughness)
# ============================================================================
def _hash2(ix, iy, seed=0):
    n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFFFF) / float(0x1000000)


def _value_noise(h, w, scale, seed=0):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = (xx / w) * scale
    v = (yy / h) * scale
    ix = np.floor(u).astype(np.int32)
    iy = np.floor(v).astype(np.int32)
    fx = u - ix
    fy = v - iy
    fx = fx * fx * (3.0 - 2.0 * fx)
    fy = fy * fy * (3.0 - 2.0 * fy)

    def g(dx, dy):
        ax = (ix + dx) % scale
        ay = (iy + dy) % scale
        n = (ax * 374761393 + ay * 668265263 + seed * 1442695041) & 0xFFFFFFFF
        n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
        return ((n ^ (n >> 16)) & 0xFFFFFF).astype(np.float32) / float(0x1000000)

    c00 = g(0, 0)
    c10 = g(1, 0)
    c01 = g(0, 1)
    c11 = g(1, 1)
    return (c00 * (1 - fx) + c10 * fx) * (1 - fy) + (c01 * (1 - fx) + c11 * fx) * fy


def _fbm(size, base_scale=8, octaves=4, seed=0):
    acc = np.zeros((size, size), dtype=np.float32)
    amp = 0.5
    freq = base_scale
    norm = 0.0
    for o in range(octaves):
        acc += _value_noise(size, size, freq, seed + o * 31) * amp
        norm += amp
        amp *= 0.5
        freq *= 2
    return acc / norm


def _height_to_normal(hmap, strength=3.2):
    dx = (np.roll(hmap, -1, axis=1) - np.roll(hmap, 1, axis=1)) * strength
    dy = (np.roll(hmap, -1, axis=0) - np.roll(hmap, 1, axis=0)) * strength
    nz = np.ones_like(hmap)
    length = np.sqrt(dx * dx + dy * dy + nz * nz) + 1e-6
    nx = (-dx / length) * 0.5 + 0.5
    ny = (-dy / length) * 0.5 + 0.5
    nz = (nz / length) * 0.5 + 0.5
    return np.stack([nx, ny, nz], axis=-1)


import tempfile

_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_tex_")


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


def make_pbr_mat(name, albedo_rgb, height_map, rough_map, metallic=0.0, normal_strength=2.8, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Metallic"].default_value = metallic

    # Albedo texture
    tex_col = nt.nodes.new("ShaderNodeTexImage")
    tex_col.image = _array_to_image(f"{name}_albedo", albedo_rgb, 'sRGB')
    nt.links.new(tex_col.outputs["Color"], bsdf.inputs["Base Color"])

    # Roughness texture
    rough_rgb = np.stack([rough_map, rough_map, rough_map], axis=-1)
    tex_rgh = nt.nodes.new("ShaderNodeTexImage")
    tex_rgh.image = _array_to_image(f"{name}_rough", rough_rgb, 'Non-Color')
    nt.links.new(tex_rgh.outputs["Color"], bsdf.inputs["Roughness"])

    # Normal map
    norm_rgb = _height_to_normal(height_map, strength=normal_strength)
    tex_nrm = nt.nodes.new("ShaderNodeTexImage")
    tex_nrm.image = _array_to_image(f"{name}_normal", norm_rgb, 'Non-Color')
    nrm_node = nt.nodes.new("ShaderNodeNormalMap")
    nrm_node.inputs["Strength"].default_value = 1.0
    nt.links.new(tex_nrm.outputs["Color"], nrm_node.inputs["Color"])
    nt.links.new(nrm_node.outputs["Normal"], bsdf.inputs["Normal"])

    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_simple_mat(name, base_color, roughness=0.75, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def _medieval_ashlar_masonry(size=512, seed=11):
    """
    Authentisches mittelalterliches Bruchstein- & Quader-Mauerwerk:
    - Unregelmäßige Lagenhöhen und versetzte Steinbreiten (kein gleichförmiges Kachelmuster!)
    - Feine organische Bruchkanten durch Multi-Oktav-Noise
    - Warmer Kalkmörtel (kein hartes Schwarz-Weiß-Gitter!) mit natürlicher Verwitterung & Moosspuren
    """
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    n_fine = _fbm(size, 18, 4, seed=seed)
    n_med = _fbm(size, 6, 3, seed=seed + 12)
    n_macro = _fbm(size, 3, 3, seed=seed + 29)
    streak = _fbm(size, 12, 3, seed=seed + 41)

    # 9 Lagen mit leicht variierender Höhe (organischer Verzug in Y)
    rows = 9
    y_warp = yy + (n_med - 0.5) * 0.018
    row_idx = np.floor(y_warp * rows).astype(np.int32) % rows
    fv = (y_warp * rows) - np.floor(y_warp * rows)

    # Je Reihe unterschiedliche Steinzahl (3..5 Steine pro Kachelbreite) & individueller Versatz
    cols_per_row = np.array([4, 3, 5, 4, 3, 4, 5, 3, 4], dtype=np.float32)
    off_per_row = np.array([0.0, 0.37, 0.19, 0.61, 0.28, 0.74, 0.12, 0.53, 0.41], dtype=np.float32)
    row_cols = cols_per_row[row_idx]
    row_off = off_per_row[row_idx]

    x_warp = xx * row_cols + row_off + (n_fine - 0.5) * 0.14
    col_idx = np.floor(x_warp).astype(np.int32)
    fu = x_warp - col_idx

    mortar_u = np.minimum(fu, 1.0 - fu) / np.maximum(row_cols * 0.25, 0.75)
    mortar_v = np.minimum(fv, 1.0 - fv)
    edge = np.minimum(mortar_u * 1.15, mortar_v) + (n_fine - 0.5) * 0.032

    # Weiche, natürliche Fuge statt scharfer schwarzer Linien
    stone_mask = np.clip((edge - 0.022) / 0.048, 0.0, 1.0)
    bevel_ao = np.clip((edge - 0.015) / 0.16, 0.80, 1.0)

    block_hash = (((row_idx * 73856093) ^ (col_idx * 19349663)) & 0xFF).astype(np.float32) / 255.0
    # Natürliche mittelalterliche Steinfarben: warmes Graubraun, verwitterter Sandstein & kühler Schiefergrau-Einschlag
    base_val = (0.38 + block_hash * 0.12 + (n_macro - 0.5) * 0.10 + (n_med - 0.5) * 0.08 + (n_fine - 0.5) * 0.07 - streak * 0.05) * bevel_ao

    # Subtile Farbnuance pro Steinblock (einige etwas wärmer/ocker, einige kühler/grau)
    warm_shift = (((row_idx * 19 + col_idx * 37) & 0xF).astype(np.float32) / 15.0) - 0.5
    r_st = base_val * (1.02 + warm_shift * 0.08)
    g_st = base_val * (0.98 + warm_shift * 0.03)
    b_st = base_val * (0.91 - warm_shift * 0.06)

    # Dezentes Moos / Flechten in feuchten Fugen
    moss = np.clip((n_med - 0.55) * 2.0, 0.0, 1.0) * (1.0 - stone_mask * 0.65) * 0.35
    r_st = r_st * (1.0 - moss) + 0.22 * moss
    g_st = g_st * (1.0 - moss) + 0.28 * moss
    b_st = b_st * (1.0 - moss) + 0.16 * moss

    # Warmer Kalkmörtel (~0.32 sRGB, harmoniert natürlich mit den Steinen!)
    m_r, m_g, m_b = 0.32 + (n_fine - 0.5) * 0.05, 0.305 + (n_fine - 0.5) * 0.05, 0.28 + (n_fine - 0.5) * 0.04
    albedo = np.stack([
        r_st * stone_mask + m_r * (1.0 - stone_mask),
        g_st * stone_mask + m_g * (1.0 - stone_mask),
        b_st * stone_mask + m_b * (1.0 - stone_mask),
    ], axis=-1)
    height = stone_mask * (0.58 + 0.30 * n_fine + 0.12 * block_hash)
    rough = np.clip(0.84 + (1.0 - stone_mask) * 0.12 - n_fine * 0.10, 0.66, 0.96)
    return albedo, height, rough


def _carved_stone_mat(name, base_rgb, size=256, seed=71, grain_scale=22, rough_base=0.80, metallic=0.02):
    """Individuelle behauene Naturstein-Textur ohne Mauerfugen (für Sockel, Gesimse & Dekoobjekte)."""
    n1 = _fbm(size, grain_scale, 4, seed=seed)
    n2 = _fbm(size, 6, 3, seed=seed + 17)
    speck = _value_noise(size, size, 48, seed=seed + 33)
    shade = 0.84 + (n1 - 0.5) * 0.20 + (n2 - 0.5) * 0.14 + (speck - 0.5) * 0.10
    col = np.stack([base_rgb[0] * shade, base_rgb[1] * shade, base_rgb[2] * shade], axis=-1)
    hmap = 0.45 + 0.35 * n1 + 0.20 * speck
    rmap = np.clip(rough_base + (n2 - 0.5) * 0.14 - (speck - 0.5) * 0.08, 0.45, 0.96)
    return make_pbr_mat(name, col, hmap, rmap, metallic=metallic, normal_strength=2.2)


def build_shared_materials(size=512):
    """Erzeugt mittelalterliche Burgmauer- und individuelle Naturstein-/Holz-/Metall-PBR-Materialien."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size

    # 1. MITTELALTERLICHES BURG-STEINMAUERWERK (unregelmäßige Naturstein-Lagen, warmer Kalkmörtel)
    albedo_stone, height_stone, rough_stone = _medieval_ashlar_masonry(size=size, seed=11)
    m_stone = make_pbr_mat("MedievalCastleWall", albedo_stone, height_stone, rough_stone, metallic=0.02, normal_strength=2.8)

    # 1b. BEHAUENER GESIMS- & SOCKELSTEIN (feiner mittelalterlicher Granit/Sandstein ohne laute Ziegelfugen)
    n_trim = _fbm(size, 14, 4, seed=31)
    n_trim_m = _fbm(size, 5, 3, seed=37)
    trim_seam = np.clip(np.minimum((yy * 3.0) % 1.0, 1.0 - (yy * 3.0) % 1.0) / 0.025, 0.65, 1.0)
    trim_shade = (0.44 + (n_trim - 0.5) * 0.10 + (n_trim_m - 0.5) * 0.08) * trim_seam
    albedo_trim = np.stack([trim_shade * 1.03, trim_shade * 0.99, trim_shade * 0.92], axis=-1)
    m_trim = make_pbr_mat("MedievalTrimStone", albedo_trim, trim_seam * (0.6 + 0.4 * n_trim), np.clip(0.80 - n_trim * 0.10, 0.62, 0.94), metallic=0.03, normal_strength=2.2)
    m_trim = make_pbr_mat("CarvedDarkStone", albedo_trim, height_stone * 0.80, np.clip(rough_stone - 0.06, 0.6, 0.94), metallic=0.05, normal_strength=2.1)

    # 2. SCHIEFERDACH (mittel-dunkler Blaugrau-Schiefer, klar erkennbare Schindeln, sRGB ~0.24 - 0.34)
    s_rows = 14
    s_cols = 8
    sr = np.floor(yy * s_rows).astype(np.int32)
    su = (xx * s_cols + (sr % 2) * 0.5) % s_cols
    sc = np.floor(su).astype(np.int32)
    sfv = (yy * s_rows) - sr
    sfu = su - sc
    sh = (((sr * 9187) ^ (sc * 3571)) & 0xFF).astype(np.float32) / 255.0
    n_sl = _fbm(size, 12, 3, seed=41)
    shingle_edge = np.clip(sfv * 5.0, 0.0, 1.0) * np.clip(np.minimum(sfu, 1.0 - sfu) * 14.0, 0.0, 1.0)
    sl_base = 0.24 + sh * 0.09 + (n_sl - 0.5) * 0.05
    albedo_slate = np.stack([sl_base * 0.88, sl_base * 0.96, sl_base * 1.12], axis=-1) * (0.68 + 0.32 * shingle_edge)[:, :, None]
    height_slate = (0.35 + 0.65 * sfv) * shingle_edge + n_sl * 0.12
    rough_slate = np.clip(0.68 + (1.0 - shingle_edge) * 0.18, 0.55, 0.90)
    m_slate = make_pbr_mat("DarkSlateRoof", albedo_slate, height_slate, rough_slate, metallic=0.08, normal_strength=2.4)

    # 3. EICHENHOLZ / WEHRGANG-BOHLEN (warmes Mittelbraun, sRGB ~0.32 - 0.44)
    plank_n = 6
    p_idx = np.floor(yy * plank_n).astype(np.int32)
    p_v = (yy * plank_n) - p_idx
    p_seam = np.clip(np.minimum(p_v, 1.0 - p_v) * 18.0, 0.0, 1.0)
    grain = _value_noise(size, size, 4, seed=61) * 0.4 + _value_noise(size, size, 32, seed=67) * 0.6
    grain_x = np.sin((yy * 90.0 + grain * 8.0)) * 0.5 + 0.5
    p_var = ((p_idx * 47) % 11) / 11.0
    w_tone = (0.28 + p_var * 0.08 + grain_x * 0.06) * (0.58 + 0.42 * p_seam)
    albedo_wood = np.stack([w_tone * 1.32, w_tone * 0.94, w_tone * 0.60], axis=-1)
    height_wood = p_seam * (0.65 + 0.35 * grain_x)
    rough_wood = np.clip(0.84 - grain_x * 0.10, 0.70, 0.95)
    m_wood = make_pbr_mat("DarkOakTimber", albedo_wood, height_wood, rough_wood, metallic=0.0, normal_strength=2.2)

    # 4. FEUERHOLZ / RINDE (Lagerfeuer, warmes Dunkelbraun, nicht schwarz!)
    n_bark = _fbm(size, 14, 4, seed=83)
    albedo_bark = np.stack([0.22 + n_bark * 0.16, 0.15 + n_bark * 0.11, 0.09 + n_bark * 0.07], axis=-1)
    m_bark = make_pbr_mat("CharredBark", albedo_bark, n_bark, np.clip(0.90 - n_bark * 0.1, 0.76, 0.96), metallic=0.0, normal_strength=2.8)

    # 5. GEHÄMMERTE BRONZE & EISEN & KRISTALL & GLUT
    m_bronze = make_simple_mat("AncientBronze", (0.58, 0.43, 0.22), roughness=0.38, metallic=0.82)
    m_copper = make_simple_mat("HammeredCopper", (0.64, 0.33, 0.16), roughness=0.36, metallic=0.84)
    m_iron = make_simple_mat("BlackIron", (0.22, 0.22, 0.25), roughness=0.45, metallic=0.84)
    m_crystal = make_simple_mat("UldrunCrystal", (0.30, 0.74, 1.0), roughness=0.14, metallic=0.1,
                                emission=(0.25, 0.70, 1.0), emission_strength=2.2)
    m_ember = make_simple_mat("GlowingCoals", (0.95, 0.30, 0.04), roughness=0.65,
                              emission=(1.0, 0.34, 0.05), emission_strength=3.2)

    return {
        "stone": m_stone, "trim": m_trim, "slate": m_slate, "wood": m_wood,
        "bark": m_bark, "bronze": m_bronze, "copper": m_copper, "iron": m_iron,
        "crystal": m_crystal, "ember": m_ember,
    }


def apply_box_uv(bm, scale=0.35):
    """Welt-/Objekt-skalierte Box-UV-Projektion auf alle Faces, damit Texturen sauber kacheln."""
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            loop[uv_layer].uv = (u, v)


def add_mesh_obj(name, bm, mat, parent=None, location=(0, 0, 0), rotation=(0, 0, 0), uv_scale=0.35):
    bm.normal_update()
    apply_box_uv(bm, scale=uv_scale)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = rotation
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def make_box(name, sx, sy, sz, mat, location=(0, 0, 0), rotation=(0, 0, 0), bevel=0.0, parent=None, uv_scale=0.35):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    return add_mesh_obj(name, bm, mat, parent=parent, location=location, rotation=rotation, uv_scale=uv_scale)


def make_cyl(name, r1, r2, depth, segs, mat, location=(0, 0, 0), rotation=(0, 0, 0), parent=None, uv_scale=0.35):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    return add_mesh_obj(name, bm, mat, parent=parent, location=location, rotation=rotation, uv_scale=uv_scale)


def make_prism_roof(name, width, length, height, mat, location=(0, 0, 0), parent=None, uv_scale=0.32):
    """Geschlossenes Giebeldach (entlang Y lang, Breite X, Höhe Z)."""
    bm = bmesh.new()
    hw, hl = width * 0.5, length * 0.5
    v0 = bm.verts.new((-hw, -hl, 0))
    v1 = bm.verts.new((hw, -hl, 0))
    v2 = bm.verts.new((hw, hl, 0))
    v3 = bm.verts.new((-hw, hl, 0))
    vr0 = bm.verts.new((0, -hl, height))
    vr1 = bm.verts.new((0, hl, height))
    bm.faces.new((v0, v1, vr0))
    bm.faces.new((v2, v3, vr1))
    bm.faces.new((v1, v2, vr1, vr0))
    bm.faces.new((v3, v0, vr0, vr1))
    bm.faces.new((v0, v3, v2, v1))
    return add_mesh_obj(name, bm, mat, parent=parent, location=location, uv_scale=uv_scale)


def make_octa_crystal(name, radius, height, mat, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    bm = bmesh.new()
    segs = 6
    top = bm.verts.new((0, 0, height * 0.5))
    bot = bm.verts.new((0, 0, -height * 0.5))
    ring_u, ring_l = [], []
    for i in range(segs):
        a = (i / segs) * math.tau
        ring_u.append(bm.verts.new((math.cos(a) * radius, math.sin(a) * radius, height * 0.22)))
        ring_l.append(bm.verts.new((math.cos(a) * radius * 0.92, math.sin(a) * radius * 0.92, -height * 0.25)))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((top, ring_u[i], ring_u[j]))
        bm.faces.new((ring_u[i], ring_l[i], ring_l[j], ring_u[j]))
        bm.faces.new((bot, ring_l[j], ring_l[i]))
    return add_mesh_obj(name, bm, mat, parent=parent, location=location, rotation=rotation)


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_materials='EXPORT',
    )
    print(f"[EXPORTED] {path} ({os.path.getsize(path)} bytes)")


# ============================================================================
# 1. GESCHLOSSENES MONUMENT: KLANGTURM-HEILIGTUM DER ERSTEN ERBAUER
# ============================================================================
def build_monument_resonanzhalle():
    clear_scene()
    M = build_shared_materials(512)
    root = bpy.data.objects.new("MonumentRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # Gestuftes dunkles Basalt-Fundament (14.5m x 18.5m)
    make_box("Plinth_Low", 14.8, 18.8, 0.70, M["trim"], location=(0, 0, 0.35), bevel=0.05, parent=root)
    make_box("Plinth_High", 13.6, 17.6, 0.60, M["stone"], location=(0, 0, 1.00), bevel=0.04, parent=root)

    # Süd-Freitreppe (zeigt nach -Y in Blender = +Z in Three.js)
    for i in range(4):
        make_box(f"EntryStair_{i}", 5.4 - i * 0.22, 0.75, 0.34, M["trim"],
                 location=(0, -10.5 + i * 0.62, 0.17 + i * 0.30), bevel=0.03, parent=root)

    # Geschlossenes Hauptschiff (11.6m breit x 15.2m lang x 7.8m hoch)
    make_box("Nave_Body", 11.6, 15.2, 7.6, M["stone"], location=(0, 0.2, 5.1), bevel=0.04, parent=root, uv_scale=0.28)
    # Steiles Schiefer-Giebeldach über dem Hauptschiff
    make_prism_roof("Nave_Roof", 13.0, 16.2, 4.8, M["slate"], location=(0, 0.2, 8.85), parent=root, uv_scale=0.35)
    # Bronze-Firstkamm
    make_box("Roof_Ridge", 0.34, 16.4, 0.42, M["bronze"], location=(0, 0.2, 13.68), bevel=0.03, parent=root)

    # 8 massive äußere Strebepfeiler (4 links, 4 rechts)
    for sx in (-6.1, 6.1):
        for sy in (-5.8, -1.8, 2.2, 6.2):
            make_box(f"Buttress_{sx:.0f}_{sy:.0f}", 1.15, 1.15, 7.2, M["trim"],
                     location=(sx, sy, 4.9), bevel=0.04, parent=root)
            make_box(f"ButtressCap_{sx:.0f}_{sy:.0f}", 1.32, 1.32, 0.45, M["slate"],
                     location=(sx, sy, 8.7), bevel=0.03, parent=root)

    # Leuchtende Kristall-Lanzettfenster an beiden Seitenwänden (eingelassen in Steinrahmen)
    for sx in (-5.86, 5.86):
        for sy in (-3.8, 0.2, 4.2):
            make_box(f"WinFrame_{sx:.0f}_{sy:.0f}", 0.24, 1.45, 3.6, M["trim"], location=(sx, sy, 5.4), bevel=0.03, parent=root)
            make_box(f"WinGlass_{sx:.0f}_{sy:.0f}", 0.28, 0.95, 3.0, M["crystal"], location=(sx, sy, 5.4), parent=root)

    # Imposantes Südportal mit schwerem Eichentor, Spitzbogen-Giebel & Kristall-Rose
    make_box("Portal_FrameL", 1.1, 1.3, 5.2, M["trim"], location=(-2.35, -7.6, 3.9), bevel=0.04, parent=root)
    make_box("Portal_FrameR", 1.1, 1.3, 5.2, M["trim"], location=(2.35, -7.6, 3.9), bevel=0.04, parent=root)
    make_box("Portal_Lintel", 6.2, 1.4, 1.1, M["trim"], location=(0, -7.6, 6.65), bevel=0.04, parent=root)
    make_prism_roof("Portal_Gable", 6.4, 1.8, 2.6, M["slate"], location=(0, -7.7, 7.15), parent=root)
    make_box("Portal_Door", 3.6, 0.35, 4.9, M["wood"], location=(0, -7.45, 3.75), bevel=0.02, parent=root, uv_scale=0.5)
    make_box("Portal_DoorBar1", 3.65, 0.42, 0.18, M["iron"], location=(0, -7.52, 2.6), parent=root)
    make_box("Portal_DoorBar2", 3.65, 0.42, 0.18, M["iron"], location=(0, -7.52, 4.8), parent=root)
    # Leuchtende Kristall-Rosette über dem Portal
    make_cyl("Rose_Frame", 1.35, 1.35, 0.35, 12, M["trim"], location=(0, -7.55, 9.6), rotation=(math.pi / 2, 0, 0), parent=root)
    make_cyl("Rose_Crystal", 0.98, 0.98, 0.40, 12, M["crystal"], location=(0, -7.58, 9.6), rotation=(math.pi / 2, 0, 0), parent=root)

    # Hoher geschlossener KLANGTURM im hinteren Teil (Nord, 6.4m x 6.4m, bis 22m Höhe!)
    make_box("Tower_Shaft", 6.6, 6.6, 14.5, M["stone"], location=(0, 4.2, 8.6), bevel=0.05, parent=root, uv_scale=0.25)
    make_box("Tower_Cornice", 7.2, 7.2, 0.55, M["trim"], location=(0, 4.2, 15.95), bevel=0.04, parent=root)

    # Offene Glockenstube (4 massive Eckpfeiler, darin schwingt die große Bronzeglocke)
    for tx in (-2.55, 2.55):
        for ty in (1.65, 6.75):
            make_box(f"BelfryPillar_{tx:.0f}_{ty:.0f}", 1.15, 1.15, 4.2, M["trim"],
                     location=(tx, ty, 18.2), bevel=0.04, parent=root)
    make_box("Belfry_Cap", 7.0, 7.0, 0.55, M["trim"], location=(0, 4.2, 20.45), bevel=0.04, parent=root)

    # Steiler Schiefer-Turmhelm (4-seitige Pyramide) + Uldrun-Kristallspitze
    make_cyl("Tower_SpireRoof", 4.9, 0.22, 6.2, 4, M["slate"],
             location=(0, 4.2, 23.7), rotation=(0, 0, math.pi / 4), parent=root, uv_scale=0.35)
    make_cyl("Tower_FinialBase", 0.55, 0.14, 1.6, 8, M["bronze"], location=(0, 4.2, 27.3), parent=root)
    core_pivot = bpy.data.objects.new("CrystalCore", None)
    bpy.context.scene.collection.objects.link(core_pivot)
    core_pivot.parent = root
    core_pivot.location = (0, 4.2, 28.6)
    make_octa_crystal("Spire_Crystal", 0.45, 1.6, M["crystal"], location=(0, 0, 0), parent=core_pivot)

    # Große Bronze-Resonanzglocke in der Glockenstube (schwingt live!)
    bell_pivot = bpy.data.objects.new("ResonanceBell", None)
    bpy.context.scene.collection.objects.link(bell_pivot)
    bell_pivot.parent = root
    bell_pivot.location = (0, 4.2, 20.1)
    make_cyl("Bell_Rod", 0.08, 0.08, 1.1, 8, M["iron"], location=(0, 0, -0.55), parent=bell_pivot)
    make_cyl("Bell_Body", 1.25, 0.72, 1.6, 16, M["bronze"], location=(0, 0, -1.85), parent=bell_pivot)
    make_cyl("Bell_Lip", 1.45, 1.25, 0.30, 16, M["bronze"], location=(0, 0, -2.75), parent=bell_pivot)

    # Zwei dunkle Stein-Feuerschalen vor dem Portal
    for side, sx in (("L", -3.8), ("R", 3.8)):
        make_cyl(f"BrazierPed_{side}", 0.58, 0.42, 1.35, 8, M["trim"], location=(sx, -9.2, 0.675), parent=root)
        make_cyl(f"BrazierBowl_{side}", 0.44, 0.78, 0.50, 10, M["iron"], location=(sx, -9.2, 1.55), parent=root)
        make_cyl(f"BrazierEmber_{side}", 0.60, 0.50, 0.18, 10, M["ember"], location=(sx, -9.2, 1.75), parent=root)

    export_glb("monument_resonanzhalle.glb")


# ============================================================================
# 2. DUNKLES, STRUKTURIERTES DORF-LAGERFEUER (Ratsfeuer Hallstein)
# ============================================================================
def build_hearth_campfire():
    clear_scene()
    M = build_shared_materials(512)
    rng = random.Random(42)
    root = bpy.data.objects.new("HearthCampfireRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # 14 dunkle, grob behauene Natursteinblöcke (mit echter Steintextur + Normal Map!)
    for i in range(14):
        a = (i / 14) * math.tau
        r = 1.34 + rng.uniform(-0.06, 0.06)
        sx = rng.uniform(0.46, 0.62)
        sy = rng.uniform(0.36, 0.48)
        sz = rng.uniform(0.30, 0.44)
        make_box(f"RingStone_{i}", sx, sy, sz, M["stone"],
                 location=(math.cos(a) * r, math.sin(a) * r, sz * 0.45),
                 rotation=(rng.uniform(-0.08, 0.08), rng.uniform(-0.08, 0.08), a + rng.uniform(-0.15, 0.15)),
                 bevel=0.07, parent=root, uv_scale=0.65)

    # Glühendes Glutbett + Asche
    make_cyl("EmberBed", 1.18, 0.88, 0.22, 14, M["ember"], location=(0, 0, 0.11), parent=root)

    # 8 gekreuzte, verkohlte Eichenscheite (mit Rinden-PBR-Textur!)
    for i in range(8):
        a = (i / 8) * math.tau + 0.18
        make_cyl(f"Log_{i}", 0.11, 0.085, 1.40, 8, M["bark"],
                 location=(math.cos(a) * 0.36, math.sin(a) * 0.36, 0.40),
                 rotation=(0, 1.05, a), parent=root, uv_scale=0.8)

    # Geschmiedetes Eisen-Dreibein + dunkler Kupferkessel
    for i in range(3):
        a = (i / 3) * math.tau + 0.4
        make_cyl(f"TripodLeg_{i}", 0.048, 0.034, 2.50, 6, M["iron"],
                 location=(math.cos(a) * 0.68, math.sin(a) * 0.68, 1.08),
                 rotation=(0, 0.46, a + math.pi), parent=root)
    make_cyl("TripodRing", 0.15, 0.15, 0.08, 10, M["iron"], location=(0, 0, 2.12), parent=root)
    make_cyl("KettleChain", 0.025, 0.025, 0.85, 6, M["iron"], location=(0, 0, 1.68), parent=root)
    make_cyl("Cauldron_Body", 0.38, 0.44, 0.48, 14, M["copper"], location=(0, 0, 1.06), parent=root)
    make_cyl("Cauldron_Rim", 0.47, 0.47, 0.07, 14, M["iron"], location=(0, 0, 1.30), parent=root)

    export_glb("prop_hearth_campfire.glb")


# ============================================================================
# 3. DUNKLE, STRUKTURIERTE BEGEHBARE BURGMAUER + TORHAUS + WACHTURM
# ============================================================================
def build_hallstein_wall():
    clear_scene()
    M = build_shared_materials(512)
    root = bpy.data.objects.new("HallsteinWallRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # Abgeschrägter Sockel + Hauptmauer mit dunkler Stein-Mauerwerk-Textur
    make_box("Wall_Plinth", 4.02, 2.65, 0.78, M["trim"], location=(0, 0, 0.39), bevel=0.04, parent=root, uv_scale=0.36)
    make_box("Wall_Core", 4.02, 2.25, 1.95, M["stone"], location=(0, 0, 1.72), bevel=0.03, parent=root, uv_scale=0.36)

    # Wehrgang-Bohlen auf Z = 2.71 m (Eichenholz-PBR!)
    for i in range(6):
        py = -0.78 + i * 0.31
        make_box(f"DeckPlank_{i}", 4.00, 0.27, 0.08, M["wood"], location=(0, py, 2.71), bevel=0.015, parent=root, uv_scale=0.45)

    # Äußere Brustwehr & Zinnen (+Y in Blender = außen)
    make_box("Outer_Parapet", 4.02, 0.50, 0.65, M["stone"], location=(0, 0.90, 3.02), bevel=0.03, parent=root, uv_scale=0.36)
    for mx in (-1.35, 0.0, 1.35):
        make_box(f"Merlon_{mx:.1f}", 0.84, 0.54, 0.70, M["stone"], location=(mx, 0.90, 3.65), bevel=0.03, parent=root, uv_scale=0.36)
        make_box(f"MerlonCap_{mx:.1f}", 0.92, 0.60, 0.14, M["trim"], location=(mx, 0.90, 4.03), bevel=0.02, parent=root, uv_scale=0.36)

    # Innere Brüstung & Strebepfeiler
    make_box("Inner_Rail", 4.00, 0.24, 0.44, M["wood"], location=(0, -0.98, 2.93), bevel=0.02, parent=root, uv_scale=0.45)
    for bx in (-1.5, 0.0, 1.5):
        make_box(f"Corbel_{bx:.1f}", 0.24, 0.55, 0.45, M["wood"], location=(bx, -1.06, 2.40), rotation=(0.35, 0, 0), parent=root)
        make_box(f"Buttress_{bx:.1f}", 0.46, 0.42, 2.45, M["trim"], location=(bx, 1.22, 1.225), bevel=0.03, parent=root, uv_scale=0.36)

    export_glb("wall_hallstein_walkable.glb")


def build_hallstein_gate():
    """Einheitliches dunkles Stein-Torhaus für Hallstein (8.4m breit, Durchgang 4.6m)."""
    clear_scene()
    M = build_shared_materials(512)
    root = bpy.data.objects.new("HallsteinGateRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # Zwei massive Flankentürme links & rechts des Durchgangs
    for sx in (-3.25, 3.25):
        make_box(f"GateTower_Base_{sx:.1f}", 2.6, 3.4, 0.85, M["trim"], location=(sx, 0, 0.425), bevel=0.04, parent=root, uv_scale=0.34)
        make_box(f"GateTower_Shaft_{sx:.1f}", 2.35, 3.1, 5.4, M["stone"], location=(sx, 0, 3.5), bevel=0.04, parent=root, uv_scale=0.34)
        make_box(f"GateTower_Cap_{sx:.1f}", 2.65, 3.35, 0.42, M["trim"], location=(sx, 0, 6.35), bevel=0.03, parent=root)
        make_cyl(f"GateTower_Roof_{sx:.1f}", 2.15, 0.14, 2.6, 4, M["slate"],
                 location=(sx, 0, 7.85), rotation=(0, 0, math.pi / 4), parent=root, uv_scale=0.38)

    # Torbrücke über der Durchfahrt (frei bis Z = 3.85m!)
    make_box("Gate_Bridge", 4.6, 2.8, 1.8, M["stone"], location=(0, 0, 4.75), bevel=0.04, parent=root, uv_scale=0.34)
    make_box("Gate_ArchTrim", 4.7, 2.95, 0.35, M["trim"], location=(0, 0, 3.82), bevel=0.03, parent=root)
    make_box("Gate_Walkway", 4.5, 2.3, 0.12, M["wood"], location=(0, 0, 5.68), parent=root)
    # Zinnen über dem Tor
    for mx in (-1.4, 0.0, 1.4):
        make_box(f"GateMerlon_{mx:.1f}", 0.78, 0.52, 0.72, M["stone"], location=(mx, 1.15, 6.02), bevel=0.03, parent=root, uv_scale=0.36)
        make_box(f"GateMerlonCap_{mx:.1f}", 0.86, 0.58, 0.14, M["trim"], location=(mx, 1.15, 6.42), bevel=0.02, parent=root)

    # Hochgezogenes Eisen-Fallgatter
    for gx in (-1.6, -0.8, 0.0, 0.8, 1.6):
        make_cyl(f"PortcullisV_{gx:.1f}", 0.055, 0.055, 1.35, 6, M["iron"], location=(gx, 0.8, 3.45), parent=root)
    make_box("PortcullisH", 4.2, 0.12, 0.14, M["iron"], location=(0, 0.8, 3.1), parent=root)

    # Zwei Fackelhalter auf der Stadtseite (-Y in Blender = +Z in Three.js)
    for sx in (-2.5, 2.5):
        make_cyl(f"TorchHolder_{sx:.1f}", 0.06, 0.04, 0.6, 6, M["iron"], location=(sx, -1.65, 2.5), rotation=(0.4, 0, 0), parent=root)

    export_glb("gate_hallstein.glb")


def build_hallstein_tower():
    """Einheitlicher dunkler Stein-Eckturm für Hallstein (4.6m x 4.6m, 10.5m hoch mit Schieferdach)."""
    clear_scene()
    M = build_shared_materials(512)
    root = bpy.data.objects.new("HallsteinTowerRoot", None)
    bpy.context.scene.collection.objects.link(root)

    make_cyl("Tower_Plinth", 2.95, 2.70, 1.1, 8, M["trim"], location=(0, 0, 0.55), rotation=(0, 0, math.pi / 8), parent=root, uv_scale=0.34)
    make_cyl("Tower_Body", 2.55, 2.40, 6.2, 8, M["stone"], location=(0, 0, 4.15), rotation=(0, 0, math.pi / 8), parent=root, uv_scale=0.34)
    make_cyl("Tower_Gallery", 2.85, 2.85, 0.55, 8, M["trim"], location=(0, 0, 7.45), rotation=(0, 0, math.pi / 8), parent=root, uv_scale=0.34)
    make_cyl("Tower_Deck", 2.60, 2.60, 0.10, 8, M["wood"], location=(0, 0, 7.75), rotation=(0, 0, math.pi / 8), parent=root)
    # 8 Zinnen rund um die Galerie
    for i in range(8):
        a = (i / 8) * math.tau
        make_box(f"TMerlon_{i}", 0.95, 0.45, 0.72, M["stone"],
                 location=(math.cos(a) * 2.52, math.sin(a) * 2.52, 8.1),
                 rotation=(0, 0, a + math.pi / 2), bevel=0.03, parent=root, uv_scale=0.36)
    # Kegeldach aus dunklem Schiefer + Bronze-Spitze
    make_cyl("Tower_Roof", 3.15, 0.14, 3.6, 8, M["slate"],
             location=(0, 0, 10.2), rotation=(0, 0, math.pi / 8), parent=root, uv_scale=0.36)
    make_cyl("Tower_Spire", 0.12, 0.03, 1.1, 8, M["bronze"], location=(0, 0, 12.45), parent=root)

    export_glb("tower_hallstein.glb")


# ============================================================================
# 4. BENUTZBARE & BEWEGLICHE DEKORATIONEN (mit echten PBR-Texturen!)
# ============================================================================
def build_decor_wind_vane():
    clear_scene()
    M = build_shared_materials(256)
    m_pedestal = _carved_stone_mat("DecorGranitePedestal", (0.46, 0.45, 0.42), size=256, seed=301, grain_scale=24)
    root = bpy.data.objects.new("WindVaneRoot", None)
    bpy.context.scene.collection.objects.link(root)

    make_cyl("Vane_Base", 0.50, 0.38, 0.60, 8, m_pedestal, location=(0, 0, 0.30), parent=root, uv_scale=0.6)
    make_cyl("Vane_Pole", 0.08, 0.06, 3.2, 8, M["iron"], location=(0, 0, 2.15), parent=root)
    spinner = bpy.data.objects.new("VaneSpinner", None)
    bpy.context.scene.collection.objects.link(spinner)
    spinner.parent = root
    spinner.location = (0, 0, 3.70)
    make_box("Vane_Arrow", 1.55, 0.06, 0.14, M["bronze"], location=(0, 0, 0), bevel=0.015, parent=spinner)
    make_box("Vane_Tail", 0.44, 0.04, 0.46, M["bronze"], location=(-0.62, 0, 0.06), bevel=0.01, parent=spinner)
    make_octa_crystal("Vane_Tip", 0.13, 0.42, M["crystal"], location=(0.82, 0, 0), rotation=(0, math.pi / 2, 0), parent=spinner)
    export_glb("decor_wind_vane.glb")


def build_decor_bell_stand():
    clear_scene()
    M = build_shared_materials(256)
    m_footing = _carved_stone_mat("DecorMossyFooting", (0.39, 0.40, 0.35), size=256, seed=302, grain_scale=18)
    root = bpy.data.objects.new("BellStandRoot", None)
    bpy.context.scene.collection.objects.link(root)

    for sx in (-0.82, 0.82):
        make_box(f"Post_{sx:.1f}", 0.18, 0.18, 2.45, M["wood"], location=(sx, 0, 1.225), bevel=0.02, parent=root, uv_scale=0.6)
        make_box(f"Foot_{sx:.1f}", 0.30, 0.88, 0.18, m_footing, location=(sx, 0, 0.09), bevel=0.02, parent=root, uv_scale=0.6)
    make_box("CrossBeam", 2.05, 0.22, 0.22, M["wood"], location=(0, 0, 2.42), bevel=0.02, parent=root, uv_scale=0.6)
    make_prism_roof("BellRoof", 2.25, 1.05, 0.55, M["slate"], location=(0, 0, 2.52), parent=root, uv_scale=0.6)

    bell = bpy.data.objects.new("SwingingBell", None)
    bpy.context.scene.collection.objects.link(bell)
    bell.parent = root
    bell.location = (0, 0, 2.30)
    make_cyl("B_Rod", 0.04, 0.04, 0.45, 6, M["iron"], location=(0, 0, -0.22), parent=bell)
    make_cyl("B_Cup", 0.42, 0.26, 0.58, 16, M["bronze"], location=(0, 0, -0.68), parent=bell)
    make_cyl("B_Rim", 0.48, 0.42, 0.12, 16, M["bronze"], location=(0, 0, -0.98), parent=bell)
    export_glb("decor_bell_stand.glb")


def build_decor_grindstone():
    clear_scene()
    M = build_shared_materials(256)
    m_whetstone = _carved_stone_mat("DecorWhetstone", (0.56, 0.50, 0.38), size=256, seed=303, grain_scale=32, rough_base=0.88)
    root = bpy.data.objects.new("GrindstoneRoot", None)
    bpy.context.scene.collection.objects.link(root)

    make_box("Trough", 1.15, 0.56, 0.34, M["wood"], location=(0, 0, 0.62), bevel=0.02, parent=root, uv_scale=0.65)
    for sx in (-0.46, 0.46):
        for sy in (-0.22, 0.22):
            make_box(f"Leg_{sx:.1f}_{sy:.1f}", 0.11, 0.11, 0.68, M["wood"], location=(sx, sy, 0.34), parent=root, uv_scale=0.65)

    wheel = bpy.data.objects.new("GrindWheel", None)
    bpy.context.scene.collection.objects.link(wheel)
    wheel.parent = root
    wheel.location = (0, 0, 1.02)
    make_cyl("Wheel_Disc", 0.46, 0.46, 0.16, 20, m_whetstone, location=(0, 0, 0), rotation=(math.pi / 2, 0, 0), parent=wheel, uv_scale=0.8)
    make_cyl("Wheel_Axle", 0.05, 0.05, 0.72, 8, M["iron"], location=(0, 0, 0), rotation=(math.pi / 2, 0, 0), parent=wheel)
    make_box("Wheel_Crank", 0.22, 0.06, 0.06, M["iron"], location=(0.11, 0.38, 0), parent=wheel)
    export_glb("decor_grindstone.glb")


def build_decor_resonance_lantern():
    clear_scene()
    M = build_shared_materials(256)
    m_basalt = _carved_stone_mat("DecorBasaltBase", (0.28, 0.29, 0.31), size=256, seed=304, grain_scale=28, rough_base=0.76)
    root = bpy.data.objects.new("ResonanceLanternRoot", None)
    bpy.context.scene.collection.objects.link(root)

    make_cyl("Post_Base", 0.36, 0.26, 0.38, 8, m_basalt, location=(0, 0, 0.19), parent=root, uv_scale=0.65)
    make_cyl("Post_Shaft", 0.09, 0.07, 2.85, 8, M["iron"], location=(0, 0, 1.78), parent=root)
    make_box("Post_Arm", 0.82, 0.09, 0.09, M["iron"], location=(0.36, 0, 3.10), bevel=0.015, parent=root)

    cage = bpy.data.objects.new("LanternCage", None)
    bpy.context.scene.collection.objects.link(cage)
    cage.parent = root
    cage.location = (0.72, 0, 3.04)
    make_cyl("Cage_Chain", 0.025, 0.025, 0.28, 6, M["iron"], location=(0, 0, -0.14), parent=cage)
    make_cyl("Cage_Cap", 0.28, 0.12, 0.18, 6, M["bronze"], location=(0, 0, -0.34), parent=cage)
    make_octa_crystal("Lantern_Core", 0.16, 0.46, M["ember"], location=(0, 0, -0.62), parent=cage)
    make_cyl("Cage_Bottom", 0.12, 0.24, 0.14, 6, M["bronze"], location=(0, 0, -0.88), parent=cage)
    export_glb("decor_resonance_lantern.glb")


if __name__ == "__main__":
    build_monument_resonanzhalle()
    build_hearth_campfire()
    build_hallstein_wall()
    build_hallstein_gate()
    build_hallstein_tower()
    build_decor_wind_vane()
    build_decor_bell_stand()
    build_decor_grindstone()
    build_decor_resonance_lantern()
    print("[DONE] Alle 9 PBR-texturierten Emberwild-GLB-Assets erfolgreich erzeugt.")
