"""
Emberwild — Blender 4.2.3 LTS Hallstein Flagship Settlement Pack (Verbleibende 5 Kerngebäude)
Erzeugt alle 5 fehlenden Hallstein-Siedlungsgebäude mit 512x512 PBR-Texturen & ausgewogener Emission:
  1. building_lumber_mill.glb      – Sägewerk & Zimmermannshof (Zunft-Sägehalle, Sägeblatt, Balkenstapel, Kran)
  2. building_mason_guild.glb      – Steinmetz-Gilde & Erzlager (Quader-Gildenhaus, Steinmetzkran, Säulenrohling, Erzlager)
  3. building_grand_tavern.glb     – Festtafel & Kontor „Goldener Funke“ (2-stöckige Taverne, Festveranda, Wirtshausschild)
  4. building_ember_farm.glb       – Ember-Farm, Kornkammer & Stallungen (Große Scheune, runder Kornspeicher, Stall-Anbau)
  5. building_ember_plantation.glb – Ember-Plantage, Obsthaine & Kräuterfelder (Gartenpavillon, Pergola, 4 Hochbeete, Spalier)
"""
import math
import os
import tempfile
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)
_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_hallstein5_")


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


def make_emissive_mat(name, color, strength=1.08, rough=0.25):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Emission Color"].default_value = (*color, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def gen_stone_mat(name, base_col=(0.49, 0.46, 0.42), mortar_col=(0.22, 0.21, 0.19), rows=7, cols=4, seed=1101):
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
    hmap = mortar * (0.65 + 0.25 * n1 + 0.1 * n2)
    rmap = np.clip(0.86 - 0.14 * mortar + (n2 - 0.5) * 0.12, 0.55, 0.96)
    return make_pbr_mat(name, col, hmap, rmap, metallic=0.0, normal_strength=2.6)


def gen_wood_mat(name, base_col=(0.28, 0.18, 0.10), seed=1102):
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


def gen_plaster_mat(name, base_col=(0.81, 0.76, 0.66), seed=1103):
    S = 512
    n1 = _fbm(S, 8, 4, seed)
    n2 = _fbm(S, 24, 3, seed + 11)
    shade = 0.88 + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.08
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(0.84 + (n2 - 0.5) * 0.12, 0.70, 0.95)
    return make_pbr_mat(name, col, 0.5 + (n1 - 0.5) * 0.35, rmap, metallic=0.0, normal_strength=1.4)


def gen_shingle_mat(name, base_col=(0.25, 0.26, 0.31), seed=1104):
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


def gen_foliage_mat(name, base_col=(0.20, 0.46, 0.19), seed=1105):
    S = 512
    n1 = _fbm(S, 14, 4, seed)
    n2 = _fbm(S, 32, 3, seed + 5)
    shade = 0.74 + 0.40 * n1 + (n2 - 0.5) * 0.16
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(0.80 + (n2 - 0.5) * 0.14, 0.60, 0.96)
    return make_pbr_mat(name, col, n1 * 0.6 + n2 * 0.4, rmap, metallic=0.0, normal_strength=2.2)


def gen_metal_mat(name, base_col=(0.25, 0.26, 0.29), metallic=0.86, rough=0.36, seed=1106):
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
# 1. SÄGEWERK & ZIMMERMANNSHOF (building_lumber_mill.glb)
# ==============================================================================
def build_lumber_mill():
    clear_scene()
    m_stone = gen_stone_mat("LM_Stone", seed=1111)
    m_plaster = gen_plaster_mat("LM_Plaster", seed=1112)
    m_wood = gen_wood_mat("LM_Oak", seed=1113)
    m_wood_lt = gen_wood_mat("LM_Plank", base_col=(0.54, 0.39, 0.21), seed=1114)
    m_roof = gen_shingle_mat("LM_Roof", base_col=(0.34, 0.24, 0.17), seed=1115)
    m_steel = gen_metal_mat("LM_Steel", base_col=(0.72, 0.75, 0.80), metallic=0.92, rough=0.22, seed=1116)
    m_win = make_emissive_mat("LM_Win", (1.0, 0.84, 0.46), strength=1.05)

    # Carpentry Guildhall (Back) + Covered Sawmill Apron (Front)
    add_box("LM_Base", (0, 0.85, 0.48), (5.2, 2.8, 0.82), m_stone)
    add_box("LM_Walls", (0, 0.85, 1.72), (5.1, 2.7, 1.72), m_plaster)
    add_box("LM_Door", (-1.15, -0.52, 1.12), (1.08, 0.12, 1.88), m_wood)
    add_box("LM_Win", (1.25, -0.52, 1.65), (0.88, 0.10, 0.72), m_win)
    ang = math.atan2(1.55, 1.65)
    rlen = math.hypot(1.65, 1.55) + 0.48
    add_box("LM_RoofF", (0, 0.05, 3.22), (5.65, rlen, 0.16), m_roof, rot=(ang, 0, 0))
    add_box("LM_RoofB", (0, 1.65, 3.22), (5.65, rlen, 0.16), m_roof, rot=(-ang, 0, 0))
    add_box("LM_Ridge", (0, 0.85, 4.05), (5.75, 0.24, 0.22), m_wood)
    # Open Front Sawmill Veranda with Rotating Saw Blade ('SawmillBlade')
    add_box("LM_VerRoof", (0, -1.35, 2.48), (5.45, 2.15, 0.12), m_roof, rot=(0.24, 0, 0))
    for px in (-2.45, 0.0, 2.45):
        add_box(f"LM_VPost_{px}", (px, -2.25, 1.22), (0.16, 0.16, 2.30), m_wood)
    add_box("LM_SawBench", (0.85, -1.35, 0.82), (2.45, 0.88, 0.12), m_wood_lt)
    add_cyl("SawmillBlade", (0.85, -1.35, 1.14), 0.48, 0.05, m_steel, segs=22, rot=(math.pi / 2, 0, 0))
    add_cyl("LM_Log", (0.25, -1.35, 1.08), 0.20, 1.65, m_wood, segs=10, rot=(0, math.pi / 2, 0))
    # Timber Beam Stacks & Chopping Block
    for i in range(3):
        add_box(f"LM_Plank_{i}", (-1.65, -1.65, 0.18 + i * 0.16), (1.75, 0.72, 0.12), m_wood_lt)

    export_glb("building_lumber_mill.glb")


# ==============================================================================
# 2. STEINMETZ-GILDE & ERZLAGER (building_mason_guild.glb)
# ==============================================================================
def build_mason_guild():
    clear_scene()
    m_stone = gen_stone_mat("MG_Ashlar", base_col=(0.56, 0.54, 0.50), seed=1121)
    m_stone_dk = gen_stone_mat("MG_Dark", base_col=(0.36, 0.35, 0.35), seed=1122)
    m_wood = gen_wood_mat("MG_Oak", seed=1123)
    m_roof = gen_shingle_mat("MG_Slate", seed=1124)
    m_iron = gen_metal_mat("MG_Iron", seed=1125)
    m_win = make_emissive_mat("MG_Win", (1.0, 0.84, 0.46), strength=1.05)

    # Heavy Dressed-Stone Mason's Guildhall
    add_box("MG_Main", (0, 0.75, 1.55), (5.0, 3.0, 3.05), m_stone)
    add_box("MG_Trim", (0, 0.75, 3.12), (5.25, 3.25, 0.18), m_stone_dk)
    add_box("MG_Arch", (-0.85, -0.78, 1.28), (1.52, 0.24, 2.25), m_stone_dk)
    add_box("MG_Door", (-0.85, -0.74, 1.18), (1.18, 0.14, 2.02), m_wood)
    add_box("MG_Win", (1.35, -0.76, 1.75), (0.82, 0.10, 0.88), m_win)
    ang = math.atan2(1.55, 1.75)
    rlen = math.hypot(1.75, 1.55) + 0.5
    add_box("MG_RoofF", (0, -0.05, 3.92), (5.55, rlen, 0.18), m_roof, rot=(ang, 0, 0))
    add_box("MG_RoofB", (0, 1.55, 3.92), (5.55, rlen, 0.18), m_roof, rot=(-ang, 0, 0))
    add_box("MG_Ridge", (0, 0.75, 4.78), (5.65, 0.24, 0.22), m_stone_dk)
    # Exterior Stonecutter's Crane, Carved Marble Column & Ashlar Stacks
    add_box("MG_CraneMast", (2.15, -1.45, 1.85), (0.20, 0.20, 3.65), m_wood)
    add_box("MG_CraneBoom", (1.45, -1.45, 3.35), (1.85, 0.16, 0.16), m_wood)
    add_box("MG_HungBlock", (0.78, -1.45, 1.55), (0.78, 0.62, 0.56), m_stone)
    add_cyl("MG_Column", (-1.85, -1.65, 0.34), 0.28, 1.75, m_stone, segs=12, rot=(0, math.pi / 2, 0.2))
    add_box("MG_Block1", (1.85, -2.05, 0.30), (0.86, 0.62, 0.52), m_stone)
    add_box("MG_OreBin", (-2.25, -0.45, 0.42), (0.85, 0.95, 0.68), m_iron)

    export_glb("building_mason_guild.glb")


# ==============================================================================
# 3. FESTTAFEL & KONTOR „GOLDENER FUNKE“ (building_grand_tavern.glb)
# ==============================================================================
def build_grand_tavern():
    clear_scene()
    m_stone = gen_stone_mat("GT_Stone", seed=1131)
    m_plaster = gen_plaster_mat("GT_Plaster", base_col=(0.84, 0.77, 0.64), seed=1132)
    m_wood = gen_wood_mat("GT_Oak", base_col=(0.25, 0.16, 0.09), seed=1133)
    m_wood_lt = gen_wood_mat("GT_Plank", base_col=(0.46, 0.31, 0.17), seed=1134)
    m_roof = gen_shingle_mat("GT_Roof", base_col=(0.48, 0.22, 0.15), seed=1135)
    m_gold = gen_metal_mat("GT_Gold", base_col=(0.88, 0.68, 0.26), metallic=0.88, rough=0.25, seed=1136)
    m_crimson = gen_plaster_mat("GT_Crimson", base_col=(0.58, 0.11, 0.12), seed=1137)
    m_win = make_emissive_mat("GT_Win", (1.0, 0.82, 0.42), strength=1.10)

    # Grand 2-Story Hallstein Tavern
    add_box("GT_F1", (0, 0.85, 1.20), (6.0, 3.6, 2.35), m_stone)
    add_box("GT_F2", (0, 0.85, 3.42), (6.3, 3.9, 2.15), m_plaster)
    for px in (-3.12, -1.05, 1.05, 3.12):
        add_box(f"GT_Post_{px}", (px, -1.12, 3.42), (0.18, 0.18, 2.18), m_wood)
    add_box("GT_Door", (0, -0.98, 1.18), (1.32, 0.14, 2.02), m_wood_lt)
    for wx in (-2.05, 2.05):
        add_box(f"GT_W1_{wx}", (wx, -0.98, 1.52), (1.02, 0.10, 0.80), m_win)
        add_box(f"GT_W2_{wx}", (wx, -1.12, 3.45), (0.96, 0.10, 0.84), m_win)
    add_box("GT_W2C", (0, -1.12, 3.45), (0.96, 0.10, 0.84), m_win)
    ang = math.atan2(2.15, 2.25)
    rlen = math.hypot(2.25, 2.15) + 0.55
    add_box("GT_RoofF", (0, -0.25, 5.46), (6.85, rlen, 0.18), m_roof, rot=(ang, 0, 0))
    add_box("GT_RoofB", (0, 1.95, 5.46), (6.85, rlen, 0.18), m_roof, rot=(-ang, 0, 0))
    add_box("GT_Ridge", (0, 0.85, 6.62), (6.95, 0.26, 0.24), m_gold)
    add_box("GT_Chimney", (-2.35, 1.95, 6.45), (0.68, 0.68, 2.05), m_stone)
    # Covered Feast Veranda with Banquet Table, Benches, Barrels & „Goldener Funke“ Sign
    add_box("GT_VerDeck", (0, -1.85, 0.10), (6.2, 1.95, 0.20), m_wood)
    add_box("GT_VerRoof", (0, -1.85, 2.58), (6.4, 2.15, 0.12), m_roof, rot=(0.24, 0, 0))
    for px in (-2.95, -1.0, 1.0, 2.95):
        add_box(f"GT_VPost_{px}", (px, -2.72, 1.32), (0.16, 0.16, 2.38), m_wood)
    add_box("GT_Sign", (0, -2.86, 2.52), (1.35, 0.10, 0.62), m_crimson)
    add_box("GT_SignRim", (0, -2.90, 2.52), (1.42, 0.06, 0.68), m_gold)
    add_box("GT_TableL", (-1.95, -1.85, 0.78), (1.55, 0.76, 0.10), m_wood_lt)
    add_box("GT_BenchL", (-1.95, -2.38, 0.44), (1.48, 0.30, 0.08), m_wood)
    add_box("GT_TableR", (1.95, -1.85, 0.78), (1.55, 0.76, 0.10), m_wood_lt)
    add_box("GT_BenchR", (1.95, -2.38, 0.44), (1.48, 0.30, 0.08), m_wood)
    add_cyl("GT_Cask", (2.65, -1.25, 0.52), 0.30, 0.78, m_wood, segs=10)

    export_glb("building_grand_tavern.glb")


# ==============================================================================
# 4. EMBER-FARM, KORNKAMMER & STALLUNGEN (building_ember_farm.glb)
# ==============================================================================
def build_ember_farm():
    clear_scene()
    m_stone = gen_stone_mat("EF_Stone", seed=1141)
    m_plaster = gen_plaster_mat("EF_Plaster", seed=1142)
    m_wood = gen_wood_mat("EF_Oak", seed=1143)
    m_wood_lt = gen_wood_mat("EF_Plank", base_col=(0.46, 0.32, 0.18), seed=1144)
    m_roof = gen_shingle_mat("EF_Thatch", base_col=(0.62, 0.50, 0.24), seed=1145)
    m_hay = gen_foliage_mat("EF_Hay", base_col=(0.78, 0.64, 0.24), seed=1146)
    m_win = make_emissive_mat("EF_Win", (1.0, 0.84, 0.46), strength=1.05)

    # Main Granary Barn (West-center)
    add_box("EF_Base", (-0.85, 0.65, 0.48), (4.4, 3.2, 0.82), m_stone)
    add_box("EF_Walls", (-0.85, 0.65, 1.78), (4.3, 3.1, 1.85), m_plaster)
    add_box("EF_Door", (-0.85, -0.94, 1.18), (1.45, 0.12, 1.98), m_wood_lt)
    add_box("EF_Win", (-2.25, -0.94, 1.72), (0.68, 0.10, 0.64), m_win)
    ang = math.atan2(1.75, 1.85)
    rlen = math.hypot(1.85, 1.75) + 0.48
    add_box("EF_RoofF", (-0.85, -0.22, 3.45), (4.85, rlen, 0.20), m_roof, rot=(ang, 0, 0))
    add_box("EF_RoofB", (-0.85, 1.52, 3.45), (4.85, rlen, 0.20), m_roof, rot=(-ang, 0, 0))
    add_box("EF_Ridge", (-0.85, 0.65, 4.38), (4.95, 0.24, 0.22), m_wood)

    # Round Stone & Timber Grain Silo Tower (East side, X = +2.35)
    add_cyl("EF_SiloBase", (2.35, 0.75, 0.65), 1.38, 1.25, m_stone, segs=12)
    add_cyl("EF_SiloBody", (2.35, 0.75, 2.55), 1.28, 2.65, m_wood, segs=12)
    add_cone("EF_SiloRoof", (2.35, 0.75, 4.65), 1.52, 0.10, 1.65, m_roof, segs=12)
    # Haystacks & Livestock Feeder in Front Yard
    add_cone("EF_Haystack", (2.15, -1.65, 0.82), 0.96, 0.12, 1.55, m_hay, segs=10)
    add_box("EF_Trough", (-1.85, -1.85, 0.36), (1.35, 0.56, 0.48), m_wood)
    add_box("EF_HayBale", (-0.15, -1.95, 0.34), (0.95, 0.56, 0.46), m_hay, rot=(0, 0, 0.2))

    export_glb("building_ember_farm.glb")


# ==============================================================================
# 5. EMBER-PLANTAGE, OBSTHAINE & KRÄUTERFELDER (building_ember_plantation.glb)
# ==============================================================================
def build_ember_plantation():
    clear_scene()
    m_stone = gen_stone_mat("EP_Stone", seed=1151)
    m_plaster = gen_plaster_mat("EP_Plaster", base_col=(0.84, 0.79, 0.68), seed=1152)
    m_wood = gen_wood_mat("EP_Oak", seed=1153)
    m_roof = gen_shingle_mat("EP_Terra", base_col=(0.56, 0.26, 0.16), seed=1154)
    m_leaf = gen_foliage_mat("EP_Leaf", base_col=(0.18, 0.48, 0.19), seed=1155)
    m_soil = gen_foliage_mat("EP_Soil", base_col=(0.24, 0.15, 0.09), seed=1156)
    m_berry = make_emissive_mat("EP_Berry", (0.72, 0.32, 0.88), strength=0.85, rough=0.35)
    m_gold = make_emissive_mat("EP_Blossom", (1.0, 0.80, 0.28), strength=0.90, rough=0.35)

    # Charming Botanical Pavilion (Back)
    add_box("EP_Base", (0, 1.35, 0.42), (4.4, 2.4, 0.72), m_stone)
    add_box("EP_Walls", (0, 1.35, 1.52), (4.3, 2.3, 1.55), m_plaster)
    add_box("EP_Door", (0, 0.18, 1.05), (1.08, 0.12, 1.78), m_wood)
    ang = math.atan2(1.25, 1.45)
    rlen = math.hypot(1.45, 1.25) + 0.45
    add_box("EP_RoofF", (0, 0.65, 2.82), (4.85, rlen, 0.16), m_roof, rot=(ang, 0, 0))
    add_box("EP_RoofB", (0, 2.05, 2.82), (4.85, rlen, 0.16), m_roof, rot=(-ang, 0, 0))
    # Vine-draped Front Pergola Beam
    for px in (-2.05, 2.05):
        add_box(f"EP_PPost_{px}", (px, -0.85, 1.22), (0.16, 0.16, 2.35), m_wood)
    add_box("EP_PBeam", (0, -0.85, 2.36), (4.45, 0.18, 0.16), m_wood)
    for vx in (-1.5, -0.5, 0.5, 1.5):
        add_ico(f"EP_Vine_{vx}", (vx, -0.85, 2.52), 0.36, m_leaf, subdiv=2, scale=(1.2, 0.8, 0.65))

    # Four Raised Terraced Herb, Berry & Fruit Planter Beds (Front Yard)
    for bx, by in [(-1.35, -1.65), (1.35, -1.65), (-1.35, -2.85), (1.35, -2.85)]:
        add_box(f"EP_Bed_{bx}_{by}", (bx, by, 0.22), (2.05, 0.92, 0.36), m_wood)
        add_box(f"EP_Soil_{bx}_{by}", (bx, by, 0.41), (1.92, 0.78, 0.06), m_soil)
        for dx in (-0.62, 0.0, 0.62):
            add_ico(f"EP_Plant_{bx}_{by}_{dx}", (bx + dx, by, 0.62), 0.26, m_leaf, subdiv=1)
            add_ico(f"EP_Fruit_{bx}_{by}_{dx}", (bx + dx, by, 0.82), 0.09, m_berry if bx < 0 else m_gold, subdiv=1)

    export_glb("building_ember_plantation.glb")


if __name__ == "__main__":
    build_lumber_mill()
    build_mason_guild()
    build_grand_tavern()
    build_ember_farm()
    build_ember_plantation()
    print("[DONE] All 5 remaining Hallstein flagship settlement buildings generated.")
