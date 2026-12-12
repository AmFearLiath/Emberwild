"""
Emberwild — Blender 4.2.3 LTS Wendelauen Provinz-Gebäude: Kategorie 5 & 6 (Abschluss der 25-Gebäude-Roadmap!)
Erzeugt alle 7 verbliebenen PBR-texturierten GLBs in einem Durchlauf (mit ausgewogener Emission ohne Bloom-Überstrahlung):
  Kategorie 5 — Handel, Reisen & Logistik:
    1. prov_caravan_depot.glb     – Karawanen-Kontor & Handelsdepot (Kontorhalle, Planwagen, Handelskisten, Zunftschild)
    2. prov_field_waystone.glb    – Feld-Wegstein (Provinz-Station) (achteckiges Podest, Runen-Menhir, Kristallkern)
    3. prov_trade_bridge.glb      – Handelsbrücke & Wegkreuz-Bogen (Steinbogenbrücke / Torbogen, Wegweiser, Laternen)
  Kategorie 6 — Grenzsicherung, Schleier-Forschung & Schutz:
    4. prov_border_watchtower.glb – Grenz-Wachturm mit Signalfeuer (8,2 m Wehrturm, Wehrerker, Leuchtfeuer, Banner)
    5. prov_field_bastion.glb     – Feld-Bastion & Palisaden-Tor (Doppelturm-Vorposten, Wehrgang, Bastionstor, Banner)
    6. prov_veil_observatory.glb  – Schleier-Messstation (Resonanz-Obelisk) (Bronze-Armillarsphäre, Riss-Kristall, Fernrohr)
    7. prov_sacred_grove.glb      – Heiliger Hain & Gedenkschrein (Steinkreis, leuchtender Herzbaum, Altar & Laternen)
"""
import math
import os
import tempfile
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)
_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_prov_cat56_")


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


def _height_to_normal(hmap, strength=2.5):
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


def make_pbr_mat(name, albedo_rgb, height_map, rough_map, metallic=0.0, normal_strength=2.4):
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
    return mat


def make_emissive_mat(name, color, strength=1.12, rough=0.24):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Emission Color"].default_value = (*color, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def gen_stone_mat(name, base_col=(0.49, 0.46, 0.42), mortar_col=(0.23, 0.21, 0.20), moss=0.0, rows=7, cols=4, seed=1001):
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 8, 4, seed)
    n2 = _fbm(S, 24, 3, seed + 7)
    row_idx = np.floor(yy * rows)
    x_shift = (row_idx % 2) * 0.5 / cols
    u_b = ((xx + x_shift) * cols) % 1.0
    v_b = (yy * rows) % 1.0
    mortar = np.clip(np.minimum(np.minimum(u_b, 1.0 - u_b) * cols, np.minimum(v_b, 1.0 - v_b) * rows) / 0.055, 0.0, 1.0)
    bid = ((np.floor((xx + x_shift) * cols) * 19 + row_idx * 47 + seed) % 13) / 13.0
    stone_var = 0.85 + 0.27 * bid + (n1 - 0.5) * 0.18 + (n2 - 0.5) * 0.08
    col = np.zeros((S, S, 3), dtype=np.float32)
    for c in range(3):
        col[:, :, c] = mortar_col[c] * (1.0 - mortar) + (base_col[c] * stone_var) * mortar
    if moss > 0.0:
        m_mask = np.clip((_fbm(S, 10, 4, seed + 41) - (0.62 - moss * 0.35)) * 3.0, 0.0, 1.0)
        col = col * (1.0 - m_mask[:, :, None] * 0.6) + np.array([0.16, 0.32, 0.15], dtype=np.float32) * (m_mask[:, :, None] * 0.6)
    hmap = mortar * (0.65 + 0.25 * n1 + 0.1 * n2)
    rmap = np.clip(0.86 - 0.14 * mortar + (n2 - 0.5) * 0.12, 0.55, 0.96)
    return make_pbr_mat(name, col, hmap, rmap, metallic=0.0, normal_strength=2.6)


def gen_wood_mat(name, base_col=(0.28, 0.18, 0.10), seed=1002):
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 6, 4, seed)
    grain = np.sin((xx * 36.0 + n1 * 5.0) * math.pi) * 0.5 + 0.5
    plank = np.clip(np.minimum((xx * 6.0) % 1.0, 1.0 - (xx * 6.0) % 1.0) / 0.035, 0.0, 1.0)
    shade = (0.76 + 0.26 * grain + (n1 - 0.5) * 0.15) * (0.45 + 0.55 * plank)
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    hmap = plank * (0.5 + 0.3 * grain + 0.2 * n1)
    rmap = np.clip(0.76 + (1.0 - grain) * 0.14, 0.55, 0.92)
    return make_pbr_mat(name, col, hmap, rmap, metallic=0.0, normal_strength=2.0)


def gen_plaster_mat(name, base_col=(0.82, 0.77, 0.67), seed=1003):
    S = 512
    n1 = _fbm(S, 8, 4, seed)
    n2 = _fbm(S, 24, 3, seed + 11)
    shade = 0.88 + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.08
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(0.84 + (n2 - 0.5) * 0.12, 0.70, 0.95)
    return make_pbr_mat(name, col, 0.5 + (n1 - 0.5) * 0.35, rmap, metallic=0.0, normal_strength=1.4)


def gen_shingle_mat(name, base_col=(0.24, 0.26, 0.31), seed=1004):
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 10, 4, seed)
    rows, cols = 12, 8
    r_idx = np.floor(yy * rows)
    u = ((xx + (r_idx % 2) * 0.5 / cols) * cols) % 1.0
    v = (yy * rows) % 1.0
    tile = np.clip(np.minimum(u, 1.0 - u) / 0.05, 0.0, 1.0) * np.clip(v / 0.10, 0.0, 1.0)
    var = 0.82 + 0.28 * (((np.floor(xx * cols) * 13 + r_idx * 29 + seed) % 9) / 9.0) + (n1 - 0.5) * 0.14
    col = np.stack([base_col[0] * var * (0.45 + 0.55 * tile),
                    base_col[1] * var * (0.45 + 0.55 * tile),
                    base_col[2] * var * (0.45 + 0.55 * tile)], axis=-1)
    hmap = tile * (0.55 + 0.35 * (1.0 - v) + 0.1 * n1)
    rmap = np.clip(0.74 + (1.0 - tile) * 0.18, 0.55, 0.92)
    return make_pbr_mat(name, col, hmap, rmap, metallic=0.04, normal_strength=2.5)


def gen_foliage_mat(name, base_col=(0.18, 0.46, 0.22), seed=1005):
    S = 512
    n1 = _fbm(S, 14, 4, seed)
    n2 = _fbm(S, 32, 3, seed + 5)
    shade = 0.74 + 0.40 * n1 + (n2 - 0.5) * 0.16
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(0.80 + (n2 - 0.5) * 0.14, 0.60, 0.96)
    return make_pbr_mat(name, col, n1 * 0.6 + n2 * 0.4, rmap, metallic=0.0, normal_strength=2.2)


def gen_metal_mat(name, base_col=(0.25, 0.26, 0.29), metallic=0.86, rough=0.36, seed=1006):
    S = 512
    n1 = _fbm(S, 12, 4, seed)
    shade = 0.84 + (n1 - 0.5) * 0.24
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(rough + (n1 - 0.5) * 0.16, 0.16, 0.72)
    return make_pbr_mat(name, col, n1, rmap, metallic=metallic, normal_strength=1.5)


def _apply_box_uv(obj, uv_scale=0.5):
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


def add_box(name, loc, dim, mat, rot=(0, 0, 0), uv_scale=0.5):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = dim
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    _apply_box_uv(obj, uv_scale)
    return obj


def add_cyl(name, loc, r, h, mat, segs=12, rot=(0, 0, 0), uv_scale=0.5):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=r, depth=h, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    _apply_box_uv(obj, uv_scale)
    return obj


def add_cone(name, loc, r1, r2, h, mat, segs=12, rot=(0, 0, 0), uv_scale=0.5):
    bpy.ops.mesh.primitive_cone_add(vertices=segs, radius1=r1, radius2=r2, depth=h, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    _apply_box_uv(obj, uv_scale)
    return obj


def add_ico(name, loc, r, mat, subdiv=2, scale=(1, 1, 1), rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=r, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    _apply_box_uv(obj, 0.8)
    return obj


def add_torus(name, loc, major_r, minor_r, mat, rot=(0, 0, 0), major_segs=32, minor_segs=8):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r, minor_radius=minor_r,
        major_segments=major_segs, minor_segments=minor_segs,
        location=loc, rotation=rot,
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    _apply_box_uv(obj, 0.8)
    return obj


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
    )
    print(f"[EXPORTED] {filename} ({os.path.getsize(path) / 1024.0:.1f} KB)")


# ==============================================================================
# KATEGORIE 5.1: KARAWANEN-KONTOR & HANDELSDEPOT (prov_caravan_depot.glb)
# ==============================================================================
def build_caravan_depot():
    clear_scene()
    m_stone = gen_stone_mat("CD_Stone", seed=1011)
    m_plaster = gen_plaster_mat("CD_Plaster", seed=1012)
    m_wood = gen_wood_mat("CD_Oak", seed=1013)
    m_wood_lt = gen_wood_mat("CD_Crate", base_col=(0.48, 0.34, 0.19), seed=1014)
    m_roof = gen_shingle_mat("CD_Roof", base_col=(0.46, 0.24, 0.16), seed=1015)
    m_canvas = gen_plaster_mat("CD_Canvas", base_col=(0.88, 0.82, 0.70), seed=1016)
    m_gold = gen_metal_mat("CD_Gold", base_col=(0.86, 0.66, 0.24), metallic=0.88, rough=0.26, seed=1017)
    m_win = make_emissive_mat("CD_Window", (1.0, 0.84, 0.46), strength=1.10)

    # 1. Trading Hall & Covered Loading Bay
    add_box("CD_Floor", (0, 0.55, 0.12), (6.4, 4.2, 0.22), m_stone)
    add_box("CD_HallBase", (-1.1, 1.35, 0.62), (3.9, 2.5, 0.92), m_stone)
    add_box("CD_HallUp", (-1.1, 1.35, 1.88), (3.8, 2.4, 1.65), m_plaster)
    add_box("CD_Door", (-1.1, 0.12, 1.18), (1.12, 0.12, 1.92), m_wood)
    add_box("CD_Win", (-2.35, 0.12, 1.72), (0.76, 0.10, 0.68), m_win)
    ang = math.atan2(1.45, 1.55)
    rlen = math.hypot(1.55, 1.45) + 0.45
    add_box("CD_RoofF", (-1.1, 0.58, 3.28), (4.35, rlen, 0.16), m_roof, rot=(ang, 0, 0))
    add_box("CD_RoofB", (-1.1, 2.12, 3.28), (4.35, rlen, 0.16), m_roof, rot=(-ang, 0, 0))
    add_box("CD_Ridge", (-1.1, 1.35, 4.08), (4.45, 0.22, 0.20), m_wood)
    # Covered East Loading Bay
    add_box("CD_BayRoof", (2.05, 1.05, 2.58), (2.55, 3.10, 0.14), m_roof, rot=(0, 0.20, 0))
    for px in (1.05, 3.05):
        for py in (-0.35, 2.45):
            add_box(f"CD_Post_{px}_{py}", (px, py, 1.28), (0.16, 0.16, 2.45), m_wood)
    # Trade Crates & Barrels
    for cx, cy, cz in [(1.65, 1.45, 0.52), (2.35, 1.45, 0.52), (2.00, 1.45, 1.12)]:
        add_box(f"CD_Crate_{cx}_{cz}", (cx, cy, cz), (0.64, 0.64, 0.58), m_wood_lt)
    add_cyl("CD_Barrel", (2.55, 0.45, 0.58), 0.28, 0.76, m_wood, segs=10)
    # Golden Merchant Scales Guild Sign
    add_box("CD_Sign", (-1.1, -0.25, 2.58), (0.96, 0.08, 0.52), m_gold)

    # 2. Parked Covered Caravan Wagon (Front-center)
    add_box("CD_WagonBed", (0.25, -1.65, 0.76), (2.55, 1.32, 0.32), m_wood)
    add_cyl("CD_Canopy", (0.25, -1.65, 1.48), 0.72, 2.48, m_canvas, segs=12, rot=(0, math.pi / 2, 0))
    for wx in (-0.65, 1.15):
        for wy in (-2.34, -0.96):
            add_cyl(f"CD_Wheel_{wx}_{wy}", (wx, wy, 0.48), 0.46, 0.10, m_wood_lt, segs=14, rot=(math.pi / 2, 0, 0))

    export_glb("prov_caravan_depot.glb")


# ==============================================================================
# KATEGORIE 5.2: FELD-WEGSTEIN (prov_field_waystone.glb)
# ==============================================================================
def build_field_waystone():
    clear_scene()
    m_stone = gen_stone_mat("FW_Stone", base_col=(0.48, 0.47, 0.46), moss=0.25, seed=1021)
    m_bronze = gen_metal_mat("FW_Bronze", base_col=(0.74, 0.56, 0.26), metallic=0.86, rough=0.28, seed=1022)
    m_crystal = make_emissive_mat("FW_Crystal", (0.42, 0.84, 1.0), strength=1.18)
    m_lantern = make_emissive_mat("FW_Lantern", (1.0, 0.84, 0.48), strength=1.08)

    add_cyl("FW_Step1", (0, 0, 0.14), 1.95, 0.28, m_stone, segs=8)
    add_cyl("FW_Step2", (0, 0, 0.36), 1.42, 0.20, m_stone, segs=8)
    add_cone("FW_Obelisk", (0, 0, 1.85), 0.62, 0.34, 2.85, m_stone, segs=6)
    add_torus("FW_Ring1", (0, 0, 1.35), 0.56, 0.04, m_bronze, major_segs=18)
    add_torus("FW_Ring2", (0, 0, 2.45), 0.44, 0.035, m_bronze, major_segs=18)
    c_top = add_cone("FieldWaystoneCrystal", (0, 0, 3.85), 0.26, 0.01, 0.72, m_crystal, segs=6)
    c_bot = add_cone("FieldWaystoneCrystalBot", (0, 0, 3.31), 0.26, 0.01, 0.36, m_crystal, segs=6, rot=(math.pi, 0, 0))
    c_bot.parent = c_top
    c_bot.matrix_parent_inverse = c_top.matrix_world.inverted()
    for lx in (-1.45, 1.45):
        add_cyl(f"FW_LampBase_{lx}", (lx, -0.65, 0.55), 0.18, 0.92, m_stone, segs=6)
        add_box(f"FW_Lamp_{lx}", (lx, -0.65, 1.15), (0.24, 0.24, 0.30), m_lantern)

    export_glb("prov_field_waystone.glb")


# ==============================================================================
# KATEGORIE 5.3: HANDELSBRÜCKE & WEGKREUZ-BOGEN (prov_trade_bridge.glb)
# ==============================================================================
def build_trade_bridge():
    clear_scene()
    m_stone = gen_stone_mat("TB_Stone", base_col=(0.52, 0.49, 0.44), seed=1031)
    m_wood = gen_wood_mat("TB_Oak", seed=1032)
    m_wood_lt = gen_wood_mat("TB_Plank", base_col=(0.46, 0.33, 0.19), seed=1033)
    m_iron = gen_metal_mat("TB_Iron", seed=1034)
    m_lantern = make_emissive_mat("TB_Lantern", (1.0, 0.84, 0.46), strength=1.08)

    # Walkable low arched timber & stone milestone crossing
    add_box("TB_Deck", (0, 0, 0.10), (3.4, 5.2, 0.18), m_wood_lt)
    for sx in (-1.78, 1.78):
        add_box(f"TB_Parapet_{sx}", (sx, 0, 0.52), (0.34, 5.1, 0.76), m_stone)
        add_box(f"TB_Pillar_{sx}", (sx, 0, 1.65), (0.54, 0.54, 3.15), m_stone)
    # Overhead carved milestone arch beam & hanging lanterns
    add_box("TB_ArchBeam", (0, 0, 3.22), (4.25, 0.36, 0.30), m_wood)
    add_box("TB_ArchRoofF", (0, -0.25, 3.52), (4.45, 0.72, 0.10), m_stone, rot=(0.42, 0, 0))
    add_box("TB_ArchRoofB", (0, 0.25, 3.52), (4.45, 0.72, 0.10), m_stone, rot=(-0.42, 0, 0))
    for lx in (-1.25, 1.25):
        add_cyl(f"TB_Chain_{lx}", (lx, 0, 2.98), 0.02, 0.32, m_iron, segs=6)
        add_box(f"TB_Lantern_{lx}", (lx, 0, 2.72), (0.22, 0.22, 0.28), m_lantern)
    # Directional Crossroads Signpost at corner
    add_cyl("TB_SignPost", (2.35, -1.95, 1.15), 0.08, 2.25, m_wood, segs=8)
    add_box("TB_Arrow1", (2.68, -1.95, 1.98), (0.78, 0.06, 0.20), m_wood_lt, rot=(0, 0, 0.2))
    add_box("TB_Arrow2", (2.15, -1.65, 1.68), (0.72, 0.06, 0.20), m_wood_lt, rot=(0, 0, -0.8))

    export_glb("prov_trade_bridge.glb")


# ==============================================================================
# KATEGORIE 6.1: GRENZ-WACHTURM MIT SIGNALFEUER (prov_border_watchtower.glb)
# ==============================================================================
def build_border_watchtower():
    clear_scene()
    m_stone = gen_stone_mat("BW_Stone", base_col=(0.46, 0.44, 0.40), seed=1041)
    m_wood = gen_wood_mat("BW_Oak", seed=1042)
    m_roof = gen_shingle_mat("BW_Slate", seed=1043)
    m_iron = gen_metal_mat("BW_Iron", seed=1044)
    m_crimson = gen_plaster_mat("BW_Banner", base_col=(0.58, 0.11, 0.12), seed=1045)
    m_flame = make_emissive_mat("BW_Flame", (1.0, 0.56, 0.14), strength=1.22)
    m_win = make_emissive_mat("BW_Win", (1.0, 0.82, 0.42), strength=1.08)

    add_box("BW_Plinth", (0, 0, 0.85), (3.1, 3.1, 1.65), m_stone)
    add_box("BW_Shaft", (0, 0, 3.45), (2.55, 2.55, 3.65), m_stone)
    add_box("BW_Door", (0, -1.56, 1.02), (0.96, 0.12, 1.85), m_wood)
    add_box("BW_Slit1", (0, -1.29, 3.65), (0.24, 0.08, 0.88), m_win)
    add_box("BW_Slit2", (1.29, 0, 3.65), (0.08, 0.24, 0.88), m_win)
    # Overhanging timber watch gallery
    add_box("BW_Gallery", (0, 0, 5.42), (3.35, 3.35, 0.24), m_wood)
    for px in (-1.55, 1.55):
        for py in (-1.55, 1.55):
            add_box(f"BW_GPost_{px}_{py}", (px, py, 6.22), (0.20, 0.20, 1.52), m_wood)
    add_box("BW_ParapetF", (0, -1.60, 5.86), (3.25, 0.16, 0.72), m_wood)
    add_box("BW_ParapetB", (0, 1.60, 5.86), (3.25, 0.16, 0.72), m_wood)
    add_box("BW_ParapetW", (-1.60, 0, 5.86), (0.16, 3.25, 0.72), m_wood)
    add_box("BW_ParapetE", (1.60, 0, 5.86), (0.16, 3.25, 0.72), m_wood)
    add_cone("BW_Roof", (0, 0, 7.62), 2.55, 0.12, 1.75, m_roof, segs=4, rot=(0, 0, math.pi / 4))
    # Signal Beacon Brazier projecting from front watch platform
    add_box("BW_BeaconArm", (0, -2.05, 5.55), (0.22, 1.15, 0.18), m_iron)
    add_cone("BW_BeaconBowl", (0, -2.45, 5.86), 0.24, 0.48, 0.34, m_iron, segs=8)
    add_ico("BW_BeaconFlame", (0, -2.45, 6.24), 0.28, m_flame, subdiv=1, scale=(0.9, 0.9, 1.45))
    add_box("BW_Banner", (0, -1.32, 2.55), (0.78, 0.05, 1.65), m_crimson)

    export_glb("prov_border_watchtower.glb")


# ==============================================================================
# KATEGORIE 6.2: FELD-BASTION & PALISADEN-TOR (prov_field_bastion.glb)
# ==============================================================================
def build_field_bastion():
    clear_scene()
    m_stone = gen_stone_mat("FB_Stone", base_col=(0.47, 0.45, 0.41), seed=1051)
    m_wood = gen_wood_mat("FB_Oak", seed=1052)
    m_wood_lt = gen_wood_mat("FB_Log", base_col=(0.40, 0.27, 0.15), seed=1053)
    m_iron = gen_metal_mat("FB_Iron", seed=1054)
    m_crimson = gen_plaster_mat("FB_Banner", base_col=(0.58, 0.11, 0.12), seed=1055)
    m_flame = make_emissive_mat("FB_Flame", (1.0, 0.56, 0.14), strength=1.16)

    # Twin Fortified Flanking Towers (X = +-2.25)
    for sx in (-2.25, 2.25):
        add_box(f"FB_Tower_{sx}", (sx, 0, 2.15), (2.05, 2.05, 4.25), m_stone)
        add_box(f"FB_Cornice_{sx}", (sx, 0, 4.35), (2.28, 2.28, 0.18), m_stone)
        for mx in (-0.82, 0.0, 0.82):
            add_box(f"FB_MerlF_{sx}_{mx}", (sx + mx, -1.02, 4.72), (0.44, 0.24, 0.56), m_stone)
            add_box(f"FB_MerlB_{sx}_{mx}", (sx + mx, 1.02, 4.72), (0.44, 0.24, 0.56), m_stone)
        add_box(f"FB_Banner_{sx}", (sx, -1.06, 2.75), (0.72, 0.05, 1.55), m_crimson)
        add_cone(f"FB_Brazier_{sx}", (sx, -1.45, 0.72), 0.16, 0.34, 0.30, m_iron, segs=8)
        add_ico(f"FB_Flame_{sx}", (sx, -1.45, 1.04), 0.18, m_flame, subdiv=1, scale=(0.9, 0.9, 1.4))

    # Central Bridge Walk & Iron-Banded Fortress Gate
    add_box("FB_GateBridge", (0, 0, 3.05), (2.65, 1.75, 0.75), m_stone)
    add_box("FB_GateArch", (0, -0.78, 3.68), (2.55, 0.24, 0.55), m_stone)
    add_box("FB_GateDoorL", (-0.62, -0.25, 1.32), (1.16, 0.16, 2.55), m_wood)
    add_box("FB_GateDoorR", (0.62, -0.25, 1.32), (1.16, 0.16, 2.55), m_wood)
    for hz in (0.75, 1.95):
        add_box(f"FB_Strap_{hz}", (0, -0.35, hz), (2.35, 0.06, 0.12), m_iron)
    # Pointed Timber Palisade Wing Stakes on Outer Sides
    for side in (-1, 1):
        for i in range(4):
            px = side * (3.48 + i * 0.34)
            add_cyl(f"FB_Stake_{side}_{i}", (px, 0, 1.35), 0.14, 2.65, m_wood_lt, segs=8)
            add_cone(f"FB_Tip_{side}_{i}", (px, 0, 2.88), 0.14, 0.01, 0.42, m_wood_lt, segs=8)

    export_glb("prov_field_bastion.glb")


# ==============================================================================
# KATEGORIE 6.3: SCHLEIER-MESSSTATION / RESONANZ-OBELISK (prov_veil_observatory.glb)
# ==============================================================================
def build_veil_observatory():
    clear_scene()
    m_stone = gen_stone_mat("VO_Basalt", base_col=(0.34, 0.34, 0.38), mortar_col=(0.16, 0.16, 0.20), seed=1061)
    m_bronze = gen_metal_mat("VO_Bronze", base_col=(0.76, 0.58, 0.26), metallic=0.88, rough=0.26, seed=1062)
    m_crystal = make_emissive_mat("VO_VeilCrystal", (0.62, 0.44, 1.0), strength=1.20)
    m_cyan = make_emissive_mat("VO_Rune", (0.38, 0.84, 1.0), strength=1.12)

    add_cyl("VO_Dais1", (0, 0, 0.16), 2.45, 0.32, m_stone, segs=8)
    add_cyl("VO_Dais2", (0, 0, 0.44), 1.85, 0.26, m_stone, segs=8)
    add_torus("VO_Trim", (0, 0, 0.58), 1.80, 0.04, m_bronze, major_segs=24)
    # 4 Tall Slender Sensor Pylons
    for i in range(4):
        ang = math.radians(45 + i * 90)
        px, py = math.cos(ang) * 1.55, math.sin(ang) * 1.55
        add_box(f"VO_Pylon_{i}", (px, py, 1.85), (0.32, 0.32, 2.85), m_stone, rot=(0, 0, ang))
        add_box(f"VO_PRune_{i}", (math.cos(ang) * 1.38, math.sin(ang) * 1.38, 1.95), (0.06, 0.09, 1.85), m_cyan, rot=(0, 0, ang))
        add_ico(f"VO_POrb_{i}", (px, py, 3.42), 0.14, m_bronze, subdiv=1)

    # Central Pedestal + Animated Rotating Bronze Armillary Rings & Violet Veil Crystal!
    add_cyl("VO_Pedestal", (0, 0, 1.05), 0.58, 0.96, m_stone, segs=8)
    c_top = add_cone("VeilCoreCrystal", (0, 0, 2.85), 0.28, 0.01, 0.82, m_crystal, segs=6)
    c_bot = add_cone("VeilCoreCrystalBot", (0, 0, 2.24), 0.28, 0.01, 0.42, m_crystal, segs=6, rot=(math.pi, 0, 0))
    c_bot.parent = c_top
    c_bot.matrix_parent_inverse = c_top.matrix_world.inverted()
    add_torus("VeilRingOuter", (0, 0, 2.65), 1.05, 0.045, m_bronze, rot=(0.5, 0.2, 0), major_segs=32)
    add_torus("VeilRingInner", (0, 0, 2.65), 0.76, 0.035, m_bronze, rot=(-0.6, 0.45, 0.2), major_segs=28)

    export_glb("prov_veil_observatory.glb")


# ==============================================================================
# KATEGORIE 6.4: HEILIGER HAIN & GEDENKSCHREIN (prov_sacred_grove.glb)
# ==============================================================================
def build_sacred_grove():
    clear_scene()
    m_stone = gen_stone_mat("SG_MossStone", base_col=(0.48, 0.47, 0.43), moss=0.75, seed=1071)
    m_bark = gen_wood_mat("SG_Bark", base_col=(0.30, 0.21, 0.14), seed=1072)
    m_leaf = gen_foliage_mat("SG_Leaf", base_col=(0.18, 0.50, 0.24), seed=1073)
    m_blossom = make_emissive_mat("SG_Blossom", (0.58, 0.96, 0.68), strength=1.08, rough=0.35)
    m_lantern = make_emissive_mat("SG_Lantern", (1.0, 0.86, 0.50), strength=1.10)

    # Mossy Stone Ring Floor & 6 Standing Menhirs
    add_cyl("SG_Circle", (0, 0, 0.08), 2.85, 0.16, m_stone, segs=16)
    for i in range(6):
        ang = i * (math.pi / 3) + 0.3
        sx, sy = math.cos(ang) * 2.45, math.sin(ang) * 2.45
        h = 1.65 + (i % 3) * 0.42
        add_box(f"SG_Menhir_{i}", (sx, sy, h * 0.5), (0.48, 0.34, h), m_stone, rot=(0.06 * ((i % 2) * 2 - 1), 0, ang))

    # Central Ancient Sacred Tree with Lush Canopy & Glowing Emerald-Gold Blossoms
    add_cone("SG_Trunk", (0, 0.35, 1.45), 0.52, 0.26, 2.85, m_bark, segs=10)
    for cx, cy, cz, cr in [
        (0, 0.35, 3.45, 1.35), (-0.95, 0.15, 2.95, 0.95),
        (0.95, 0.45, 3.05, 0.95), (0.10, -0.55, 3.15, 0.88),
        (0.0, 1.15, 3.05, 0.92),
    ]:
        add_ico(f"SG_Canopy_{cx}_{cy}", (cx, cy, cz), cr, m_leaf, subdiv=2, scale=(1.1, 1.1, 0.85))
    for bx, by, bz in [(-0.75, -0.45, 2.75), (0.85, -0.25, 2.85), (0.0, -0.85, 3.05), (-0.45, 0.95, 3.55), (0.55, 0.75, 3.45)]:
        add_ico(f"SG_GlowBloom_{bx}_{by}", (bx, by, bz), 0.18, m_blossom, subdiv=1)

    # Mossy Offering Altar & Twin Stone Garden Lanterns in Front of Tree
    add_box("SG_Altar", (0, -1.15, 0.52), (1.28, 0.68, 0.84), m_stone)
    for lx in (-1.35, 1.35):
        add_cyl(f"SG_LampPost_{lx}", (lx, -1.65, 0.52), 0.16, 0.86, m_stone, segs=6)
        add_box(f"SG_Lamp_{lx}", (lx, -1.65, 1.12), (0.24, 0.24, 0.28), m_lantern)
        add_cone(f"SG_LampCap_{lx}", (lx, -1.65, 1.38), 0.28, 0.04, 0.24, m_stone, segs=6)

    export_glb("prov_sacred_grove.glb")


if __name__ == "__main__":
    build_caravan_depot()
    build_field_waystone()
    build_trade_bridge()
    build_border_watchtower()
    build_field_bastion()
    build_veil_observatory()
    build_sacred_grove()
    print("[DONE] Categories 5 & 6 (Trade, Travel, Defense & Sanctuary — 7 buildings) generated.")
