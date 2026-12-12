"""
Emberwild — Blender 4.2.3 LTS Settlement Buildings Pack (PBR-Textured GLBs)
Erzeugt 3 vollwertige, detailreiche Siedlungsgebäude mit echten 512x512 PBR-Texturen (Albedo + Normal + Roughness):
  1. building_druid_greenhouse.glb  – Druiden-Gewächshaus & Heilgarten (Naturstein-Sockel, Eichen- & Bronze-Glasbogenhaus,
                                      Laternenkuppel, Kräuterbeete, Hängekräuter, Pflanztisch, schwebender Herz-Kristall)
  2. building_royal_stables.glb     – Königliches Gestüt & Tiergehege (Fachwerk-Stallgebäude, 3 gewölbte Pferdeboxen mit
                                      Halbtüren, Heuboden-Gaube mit Seilwinde & Heuballen, Vordach, Tränke, Wappenschild)
  3. building_order_monument.glb    – Monument des Ordens der Stille (achteckiges Marmor-/Quader-Stufenpodest, 4 gotische
                                      Strebepfeiler mit Rippenkrone, 4 Kohlebecken, Banner, schwebender Glut-Kristall & Ringe)
"""
import math
import os
import tempfile
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)
_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_settlement_")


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


def make_emissive_mat(name, color, strength=3.0, rough=0.2, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Emission Color"].default_value = (*color, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = 'BLEND'
    return mat


def make_glass_mat(name, tint=(0.62, 0.88, 0.78), alpha=0.42, rough=0.14, emit_strength=0.18):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*tint, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = 0.08
    bsdf.inputs["Alpha"].default_value = alpha
    bsdf.inputs["Emission Color"].default_value = (tint[0] * 0.7, tint[1] * 0.9, tint[2] * 0.75, 1.0)
    bsdf.inputs["Emission Strength"].default_value = emit_strength
    mat.blend_method = 'BLEND'
    return mat


# --- Procedural PBR Texture Generators (512x512) ---

def gen_stone_mat(name, base_col=(0.48, 0.45, 0.41), mortar_col=(0.24, 0.22, 0.20), moss=0.0, rows=7, cols=4, seed=10):
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 8, 4, seed)
    n2 = _fbm(S, 24, 3, seed + 7)
    row_idx = np.floor(yy * rows)
    x_shift = (row_idx % 2) * 0.5 / cols
    u_b = ((xx + x_shift) * cols) % 1.0
    v_b = (yy * rows) % 1.0
    edge_x = np.minimum(u_b, 1.0 - u_b) * cols
    edge_y = np.minimum(v_b, 1.0 - v_b) * rows
    mortar = np.clip(np.minimum(edge_x, edge_y) / 0.055, 0.0, 1.0)
    bid = ((np.floor((xx + x_shift) * cols) * 19 + row_idx * 47 + seed) % 13) / 13.0
    stone_var = 0.86 + 0.26 * bid + (n1 - 0.5) * 0.18 + (n2 - 0.5) * 0.08
    col = np.zeros((S, S, 3), dtype=np.float32)
    for c in range(3):
        col[:, :, c] = mortar_col[c] * (1.0 - mortar) + (base_col[c] * stone_var) * mortar
    if moss > 0.0:
        m_mask = np.clip((_fbm(S, 10, 4, seed + 55) - (0.62 - moss * 0.35)) * 3.2, 0.0, 1.0)
        moss_col = np.array([0.16, 0.30, 0.14], dtype=np.float32)
        col = col * (1.0 - m_mask[:, :, None] * 0.65) + moss_col * (m_mask[:, :, None] * 0.65)
    hmap = mortar * (0.65 + 0.25 * n1 + 0.1 * n2)
    rmap = np.clip(0.86 - 0.14 * mortar + (n2 - 0.5) * 0.12, 0.55, 0.96)
    return make_pbr_mat(name, col, hmap, rmap, metallic=0.0, normal_strength=2.6)


def gen_wood_mat(name, base_col=(0.30, 0.19, 0.11), seed=20):
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 6, 4, seed)
    grain = np.sin((xx * 38.0 + n1 * 5.0) * math.pi) * 0.5 + 0.5
    plank = np.clip(np.minimum((xx * 6.0) % 1.0, 1.0 - (xx * 6.0) % 1.0) / 0.035, 0.0, 1.0)
    shade = (0.76 + 0.26 * grain + (n1 - 0.5) * 0.15) * (0.45 + 0.55 * plank)
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    hmap = plank * (0.5 + 0.3 * grain + 0.2 * n1)
    rmap = np.clip(0.76 + (1.0 - grain) * 0.14, 0.55, 0.92)
    return make_pbr_mat(name, col, hmap, rmap, metallic=0.0, normal_strength=2.0)


def gen_plaster_mat(name, base_col=(0.76, 0.71, 0.62), seed=30):
    S = 512
    n1 = _fbm(S, 8, 4, seed)
    n2 = _fbm(S, 24, 3, seed + 13)
    shade = 0.88 + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.08
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    hmap = 0.5 + (n1 - 0.5) * 0.35 + (n2 - 0.5) * 0.2
    rmap = np.clip(0.84 + (n2 - 0.5) * 0.12, 0.70, 0.95)
    return make_pbr_mat(name, col, hmap, rmap, metallic=0.0, normal_strength=1.5)


def gen_shingle_mat(name, base_col=(0.24, 0.26, 0.31), seed=40):
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 10, 4, seed)
    rows, cols = 12, 8
    r_idx = np.floor(yy * rows)
    u = ((xx + (r_idx % 2) * 0.5 / cols) * cols) % 1.0
    v = (yy * rows) % 1.0
    gap_x = np.clip(np.minimum(u, 1.0 - u) / 0.05, 0.0, 1.0)
    gap_y = np.clip(v / 0.10, 0.0, 1.0)
    tile = gap_x * gap_y
    var = 0.82 + 0.28 * (((np.floor(xx * cols) * 13 + r_idx * 29 + seed) % 9) / 9.0) + (n1 - 0.5) * 0.14
    col = np.stack([base_col[0] * var * (0.45 + 0.55 * tile),
                    base_col[1] * var * (0.45 + 0.55 * tile),
                    base_col[2] * var * (0.45 + 0.55 * tile)], axis=-1)
    hmap = tile * (0.55 + 0.35 * (1.0 - v) + 0.1 * n1)
    rmap = np.clip(0.72 + (1.0 - tile) * 0.2, 0.52, 0.92)
    return make_pbr_mat(name, col, hmap, rmap, metallic=0.05, normal_strength=2.5)


def gen_metal_mat(name, base_col=(0.64, 0.49, 0.26), metallic=0.82, rough=0.34, seed=50):
    S = 512
    n1 = _fbm(S, 12, 4, seed)
    shade = 0.86 + (n1 - 0.5) * 0.24
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(rough + (n1 - 0.5) * 0.16, 0.16, 0.72)
    return make_pbr_mat(name, col, n1, rmap, metallic=metallic, normal_strength=1.4)


def gen_foliage_mat(name, base_col=(0.18, 0.42, 0.18), seed=60):
    S = 512
    n1 = _fbm(S, 16, 4, seed)
    n2 = _fbm(S, 32, 3, seed + 5)
    shade = 0.72 + 0.42 * n1 + (n2 - 0.5) * 0.18
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(0.78 + (n2 - 0.5) * 0.14, 0.55, 0.95)
    return make_pbr_mat(name, col, n1 * 0.6 + n2 * 0.4, rmap, metallic=0.0, normal_strength=2.2)


def gen_soil_mat(name, base_col=(0.22, 0.14, 0.09), seed=70):
    S = 512
    n1 = _fbm(S, 14, 4, seed)
    n2 = _fbm(S, 32, 3, seed + 9)
    shade = 0.75 + 0.35 * n1 + (n2 - 0.5) * 0.15
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(0.90 + (n2 - 0.5) * 0.08, 0.80, 0.98)
    return make_pbr_mat(name, col, n1 * 0.7 + n2 * 0.3, rmap, metallic=0.0, normal_strength=2.5)


def gen_cloth_mat(name, base_col=(0.56, 0.11, 0.12), seed=80):
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 10, 4, seed)
    weave = (np.sin(xx * 180.0) * np.sin(yy * 180.0)) * 0.06
    shade = 0.88 + (n1 - 0.5) * 0.16 + weave
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    # Gold border along bottom
    border = (yy < 0.10) & (yy > 0.04)
    col[border] = np.array([0.82, 0.64, 0.24], dtype=np.float32)
    rmap = np.clip(0.84 + (n1 - 0.5) * 0.1, 0.7, 0.95)
    return make_pbr_mat(name, col, n1 + weave, rmap, metallic=0.0, normal_strength=1.2)


# --- Geometry Helpers (Blender Z-up -> glTF Y-up) ---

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


def add_torus(name, loc, major_r, minor_r, mat, rot=(0, 0, 0), major_segs=32, minor_segs=10):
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
    size_kb = os.path.getsize(path) / 1024.0
    print(f"[EXPORTED] {filename} ({size_kb:.1f} KB)")


# ==============================================================================
# 1. DRUIDEN-GEWÄCHSHAUS & HEILGARTEN (building_druid_greenhouse.glb)
#    Note: Blender -Y becomes Three.js +Z (front entrance facing the player!)
# ==============================================================================
def build_druid_greenhouse():
    clear_scene()
    m_stone = gen_stone_mat("GH_MossStone", base_col=(0.47, 0.46, 0.42), moss=0.65, rows=6, cols=4, seed=101)
    m_wood = gen_wood_mat("GH_Oak", base_col=(0.28, 0.18, 0.10), seed=102)
    m_bronze = gen_metal_mat("GH_Bronze", base_col=(0.56, 0.44, 0.24), metallic=0.80, rough=0.36, seed=103)
    m_glass = make_glass_mat("GH_Glass", tint=(0.64, 0.90, 0.80), alpha=0.36, rough=0.12, emit_strength=0.16)
    m_foliage = gen_foliage_mat("GH_Foliage", base_col=(0.16, 0.44, 0.18), seed=104)
    m_foliage_lt = gen_foliage_mat("GH_Herb", base_col=(0.26, 0.56, 0.24), seed=105)
    m_soil = gen_soil_mat("GH_Soil", seed=106)
    m_flower_gold = make_emissive_mat("GH_FlowerGold", (1.0, 0.82, 0.30), strength=1.8, rough=0.4)
    m_flower_lav = make_emissive_mat("GH_FlowerLav", (0.72, 0.54, 1.0), strength=1.4, rough=0.45)
    m_crystal = make_emissive_mat("GH_Crystal", (0.36, 1.0, 0.68), strength=3.6, rough=0.15)
    m_lantern = make_emissive_mat("GH_Lantern", (1.0, 0.86, 0.48), strength=3.4, rough=0.2)

    # Footprint: X in [-2.6, +2.6] (width 5.2m), Y in [-2.1, +2.1] (depth 4.2m), front is -Y (Three.js +Z)
    # 1. Stepped stone floor slab
    add_box("GH_Floor", (0, 0, 0.10), (5.4, 4.4, 0.20), m_stone, uv_scale=0.45)
    add_box("GH_StepFront", (0, -2.42, 0.06), (2.0, 0.55, 0.12), m_stone, uv_scale=0.5)

    # 2. Low mossy stone dwarf walls (height 0.90m, Z: 0.20..1.10) with front doorway opening
    add_box("GH_WallBack", (0, 2.02, 0.65), (5.2, 0.28, 0.90), m_stone, uv_scale=0.5)
    add_box("GH_WallLeft", (-2.46, 0, 0.65), (0.28, 4.2, 0.90), m_stone, uv_scale=0.5)
    add_box("GH_WallRight", (2.46, 0, 0.65), (0.28, 4.2, 0.90), m_stone, uv_scale=0.5)
    add_box("GH_WallFrontL", (-1.68, -2.02, 0.65), (1.84, 0.28, 0.90), m_stone, uv_scale=0.5)
    add_box("GH_WallFrontR", (1.68, -2.02, 0.65), (1.84, 0.28, 0.90), m_stone, uv_scale=0.5)

    # Stone sill caps
    add_box("GH_CapBack", (0, 2.02, 1.13), (5.32, 0.36, 0.08), m_stone)
    add_box("GH_CapLeft", (-2.46, 0, 1.13), (0.36, 4.32, 0.08), m_stone)
    add_box("GH_CapRight", (2.46, 0, 1.13), (0.36, 4.32, 0.08), m_stone)
    add_box("GH_CapFrontL", (-1.68, -2.02, 1.13), (1.92, 0.36, 0.08), m_stone)
    add_box("GH_CapFrontR", (1.68, -2.02, 1.13), (1.92, 0.36, 0.08), m_stone)

    # 3. Corner stone piers & oak structural posts (up to eave Z = 2.65)
    for sx in (-2.46, 2.46):
        for sy in (-2.02, 2.02):
            add_box(f"GH_CornerPier_{sx}_{sy}", (sx, sy, 0.68), (0.42, 0.42, 1.05), m_stone)
            add_box(f"GH_Post_{sx}_{sy}", (sx, sy, 1.90), (0.18, 0.18, 1.56), m_wood)
            add_box(f"GH_CapBronze_{sx}_{sy}", (sx, sy, 2.68), (0.24, 0.24, 0.09), m_bronze)

    # Intermediate mullions along sides & back
    for sy in (-0.68, 0.68):
        for sx in (-2.46, 2.46):
            add_box(f"GH_SideMullion_{sx}_{sy}", (sx, sy, 1.90), (0.11, 0.11, 1.52), m_wood)
    for sx in (-1.2, 0.0, 1.2):
        add_box(f"GH_BackMullion_{sx}", (sx, 2.02, 1.90), (0.11, 0.11, 1.52), m_wood)

    # Top eave beams
    add_box("GH_EaveBack", (0, 2.02, 2.66), (5.16, 0.16, 0.16), m_wood)
    add_box("GH_EaveFront", (0, -2.02, 2.66), (5.16, 0.16, 0.16), m_wood)
    add_box("GH_EaveLeft", (-2.46, 0, 2.66), (0.16, 4.24, 0.16), m_wood)
    add_box("GH_EaveRight", (2.46, 0, 2.66), (0.16, 4.24, 0.16), m_wood)

    # 4. Translucent Glass Wall Panels
    add_box("GH_GlassBack", (0, 2.02, 1.90), (4.86, 0.04, 1.48), m_glass)
    add_box("GH_GlassLeft", (-2.46, 0, 1.90), (0.04, 3.98, 1.48), m_glass)
    add_box("GH_GlassRight", (2.46, 0, 1.90), (0.04, 3.98, 1.48), m_glass)
    add_box("GH_GlassFrontL", (-1.68, -2.02, 1.90), (1.56, 0.04, 1.48), m_glass)
    add_box("GH_GlassFrontR", (1.68, -2.02, 1.90), (1.56, 0.04, 1.48), m_glass)

    # 5. Pitched Glass Conservatory Roof (gable along X, ridge along Y, rising to Z = 3.95)
    slope_angle = math.atan2(1.30, 2.52)
    slope_len = math.hypot(2.52, 1.30) + 0.24
    # Left & right glass roof slopes
    add_box("GH_RoofGlassL", (-1.26, 0, 3.30), (slope_len, 4.10, 0.05), m_glass, rot=(0, -slope_angle, 0))
    add_box("GH_RoofGlassR", (1.26, 0, 3.30), (slope_len, 4.10, 0.05), m_glass, rot=(0, slope_angle, 0))

    # Oak rafters & bronze ridge beam
    for sy in (-2.02, -1.0, 0.0, 1.0, 2.02):
        add_box(f"GH_RafterL_{sy}", (-1.26, sy, 3.32), (slope_len + 0.1, 0.12, 0.14), m_wood, rot=(0, -slope_angle, 0))
        add_box(f"GH_RafterR_{sy}", (1.26, sy, 3.32), (slope_len + 0.1, 0.12, 0.14), m_wood, rot=(0, slope_angle, 0))
    add_box("GH_RidgeBeam", (0, 0, 3.96), (0.18, 4.40, 0.18), m_bronze)

    # Raised central lantern cupola (for ventilation & visual silhouette!)
    add_box("GH_CupolaBase", (0, 0, 4.02), (1.45, 2.15, 0.12), m_wood)
    add_box("GH_CupolaGlassL", (-0.68, 0, 4.30), (0.04, 2.02, 0.48), m_glass)
    add_box("GH_CupolaGlassR", (0.68, 0, 4.30), (0.04, 2.02, 0.48), m_glass)
    add_box("GH_CupolaGlassF", (0, -1.01, 4.30), (1.36, 0.04, 0.48), m_glass)
    add_box("GH_CupolaGlassB", (0, 1.01, 4.30), (1.36, 0.04, 0.48), m_glass)
    for cx in (-0.68, 0.68):
        for cy in (-1.01, 0.0, 1.01):
            add_box(f"GH_CupPost_{cx}_{cy}", (cx, cy, 4.30), (0.08, 0.08, 0.52), m_bronze)
    add_box("GH_CupRoofL", (-0.38, 0, 4.66), (0.86, 2.24, 0.07), m_wood, rot=(0, -0.36, 0))
    add_box("GH_CupRoofR", (0.38, 0, 4.66), (0.86, 2.24, 0.07), m_wood, rot=(0, 0.36, 0))
    add_cyl("GH_Finial", (0, 0, 4.96), 0.06, 0.42, m_bronze, segs=8)
    add_ico("GH_FinialOrb", (0, 0, 5.20), 0.12, m_crystal, subdiv=1)

    # 6. Front Entrance Portico (facing -Y)
    add_box("GH_DoorPostL", (-0.80, -2.02, 1.48), (0.18, 0.22, 2.50), m_wood)
    add_box("GH_DoorPostR", (0.80, -2.02, 1.48), (0.18, 0.22, 2.50), m_wood)
    add_box("GH_DoorLintel", (0, -2.02, 2.48), (1.88, 0.24, 0.18), m_wood)
    add_box("GH_PorchRoofL", (-0.52, -2.42, 2.74), (1.16, 0.96, 0.08), m_wood, rot=(0, -0.34, 0))
    add_box("GH_PorchRoofR", (0.52, -2.42, 2.74), (1.16, 0.96, 0.08), m_wood, rot=(0, 0.34, 0))
    # Hanging entrance lantern
    add_cyl("GH_LanternChain", (0, -2.42, 2.56), 0.02, 0.32, m_bronze, segs=6)
    add_box("GH_LanternGlow", (0, -2.42, 2.30), (0.20, 0.20, 0.26), m_lantern)

    # 7. Interior Raised Planter Beds, Lush Herbs & Glowing Flowers
    for sx in (-1.62, 1.62):
        add_box(f"GH_BedBox_{sx}", (sx, 0.25, 0.52), (1.12, 2.85, 0.62), m_wood)
        add_box(f"GH_BedSoil_{sx}", (sx, 0.25, 0.84), (0.98, 2.70, 0.08), m_soil)
        for py in (-0.85, -0.15, 0.55, 1.20):
            add_ico(f"GH_Bush_{sx}_{py}", (sx + (0.12 if py > 0 else -0.10), py, 1.06), 0.32, m_foliage, subdiv=2, scale=(1.1, 1.0, 0.82))
            add_ico(f"GH_Herb_{sx}_{py}", (sx - (0.14 if py > 0 else -0.12), py + 0.15, 1.18), 0.20, m_foliage_lt, subdiv=1)
            add_ico(f"GH_Bloom_{sx}_{py}", (sx, py - 0.06, 1.32), 0.08, m_flower_gold if (int(abs(py * 10)) % 2 == 0) else m_flower_lav, subdiv=1)

    # Central Druid Heart-Pedestal & Levitating Emerald Crystal (animated by settlement.js!)
    add_cyl("GH_AltarBase", (0, 0.45, 0.42), 0.58, 0.46, m_stone, segs=8)
    add_cyl("GH_AltarRim", (0, 0.45, 0.68), 0.62, 0.08, m_bronze, segs=8)
    add_ico("GH_HeartRoots", (0, 0.45, 0.94), 0.44, m_foliage, subdiv=2, scale=(1.15, 1.15, 0.65))
    crystal = add_cone("GreenhouseCrystal", (0, 0.45, 1.95), 0.24, 0.01, 0.72, m_crystal, segs=6)
    # Add bottom point to make it a double-ended crystal
    c_bot = add_cone("GreenhouseCrystalBot", (0, 0.45, 1.41), 0.24, 0.01, 0.36, m_crystal, segs=6, rot=(math.pi, 0, 0))
    c_bot.parent = crystal
    c_bot.matrix_parent_inverse = crystal.matrix_world.inverted()

    # 8. Exterior Flanking Stone Herb Planters & Potting Bench + Climbing Vines
    for sx in (-1.52, 1.52):
        add_box(f"GH_FrontPlanter_{sx}", (sx, -2.42, 0.36), (1.05, 0.52, 0.54), m_stone)
        add_box(f"GH_FrontSoil_{sx}", (sx, -2.42, 0.64), (0.92, 0.40, 0.06), m_soil)
        for dx in (-0.28, 0.0, 0.28):
            add_ico(f"GH_FrontHerb_{sx}_{dx}", (sx + dx, -2.42, 0.80), 0.22, m_foliage_lt if dx == 0 else m_foliage, subdiv=1)
            add_ico(f"GH_FrontFlw_{sx}_{dx}", (sx + dx, -2.42, 0.98), 0.07, m_flower_gold if sx < 0 else m_flower_lav, subdiv=1)

    # Climbing ivy clusters on the front corners and roof eave
    for vx, vy, vz, vr in [
        (-2.48, -2.06, 1.45, 0.34), (-2.48, -2.06, 2.15, 0.30), (-2.15, -2.06, 2.66, 0.32),
        (2.48, -2.06, 1.55, 0.34), (2.48, -2.06, 2.28, 0.28), (2.10, -2.06, 2.68, 0.30),
        (-2.52, 0.8, 2.55, 0.35), (2.52, -0.5, 2.55, 0.35),
    ]:
        add_ico(f"GH_Ivy_{vx}_{vz}", (vx, vy, vz), vr, m_foliage, subdiv=2, scale=(1.1, 0.65, 1.15))

    export_glb("building_druid_greenhouse.glb")


# ==============================================================================
# 2. KÖNIGLICHES GESTÜT & TIERGEHEGE (building_royal_stables.glb)
#    Open-front medieval half-timbered Royal Stables barn with 3 arched stalls,
#    hayloft gable with hoist beam, porch overhang, water trough & royal crest.
# ==============================================================================
def build_royal_stables():
    clear_scene()
    m_stone = gen_stone_mat("ST_Stone", base_col=(0.48, 0.45, 0.41), rows=6, cols=4, seed=201)
    m_plaster = gen_plaster_mat("ST_Plaster", base_col=(0.79, 0.74, 0.64), seed=202)
    m_wood = gen_wood_mat("ST_Oak", base_col=(0.27, 0.17, 0.10), seed=203)
    m_wood_lt = gen_wood_mat("ST_Plank", base_col=(0.44, 0.30, 0.17), seed=204)
    m_roof = gen_shingle_mat("ST_Roof", base_col=(0.24, 0.25, 0.30), seed=205)
    m_hay = gen_foliage_mat("ST_Hay", base_col=(0.76, 0.62, 0.26), seed=206)
    m_iron = gen_metal_mat("ST_Iron", base_col=(0.24, 0.25, 0.28), metallic=0.85, rough=0.45, seed=207)
    m_gold = gen_metal_mat("ST_Gold", base_col=(0.82, 0.64, 0.24), metallic=0.88, rough=0.28, seed=208)
    m_crimson = gen_cloth_mat("ST_Crimson", base_col=(0.56, 0.10, 0.11), seed=209)
    m_lantern = make_emissive_mat("ST_Lantern", (1.0, 0.84, 0.44), strength=3.4, rough=0.2)
    m_water = make_glass_mat("ST_Water", tint=(0.22, 0.56, 0.72), alpha=0.82, rough=0.08, emit_strength=0.08)

    # Footprint: Width 6.8m (X: -3.4..+3.4), Depth 3.6m (Y: -1.8..+1.8), front open stalls face -Y (Three.js +Z)
    # 1. Cobble/stone foundation slab
    add_box("ST_Floor", (0, 0.1, 0.09), (7.1, 4.1, 0.18), m_stone, uv_scale=0.45)

    # 2. Back & Side Solid Walls (stone base + cream plaster upper)
    # Back wall (Y = +1.75)
    add_box("ST_BackBase", (0, 1.75, 0.58), (6.8, 0.30, 0.84), m_stone)
    add_box("ST_BackUpper", (0, 1.75, 1.92), (6.72, 0.24, 1.88), m_plaster)
    # Left & Right walls (X = +-3.30)
    for sx in (-3.30, 3.30):
        add_box(f"ST_SideBase_{sx}", (sx, 0.20, 0.58), (0.30, 3.30, 0.84), m_stone)
        add_box(f"ST_SideUpper_{sx}", (sx, 0.20, 1.92), (0.24, 3.22, 1.88), m_plaster)

    # 3. Fachwerk (Half-Timbering) Posts, Beams & Braces
    for px in (-3.30, -1.10, 1.10, 3.30):
        add_box(f"ST_FrontPost_{px}", (px, -1.35, 1.50), (0.22, 0.22, 2.72), m_wood)
        add_box(f"ST_BackPost_{px}", (px, 1.75, 1.50), (0.22, 0.22, 2.72), m_wood)
        # Interior stall divider walls between the 3 horse boxes
        if abs(px) < 2.0:
            add_box(f"ST_Divider_{px}", (px, 0.25, 0.90), (0.14, 2.95, 1.48), m_wood_lt)
            add_box(f"ST_DivTop_{px}", (px, 0.25, 1.68), (0.18, 2.98, 0.12), m_wood)
    # Horizontal timber beams
    add_box("ST_FrontBeam", (0, -1.35, 2.78), (6.90, 0.24, 0.22), m_wood)
    add_box("ST_BackBeam", (0, 1.75, 2.78), (6.90, 0.24, 0.22), m_wood)
    add_box("ST_BackMidBeam", (0, 1.75, 1.04), (6.88, 0.28, 0.16), m_wood)
    for sx in (-3.30, 3.30):
        add_box(f"ST_SideBeam_{sx}", (sx, 0.20, 2.78), (0.24, 3.40, 0.22), m_wood)
        add_box(f"ST_SideMid_{sx}", (sx, 0.20, 1.04), (0.28, 3.36, 0.16), m_wood)
        # Diagonal timber braces on side walls
        add_box(f"ST_BraceA_{sx}", (sx, -0.45, 1.92), (0.26, 1.50, 0.14), m_wood, rot=(0.72, 0, 0))
        add_box(f"ST_BraceB_{sx}", (sx, 0.85, 1.92), (0.26, 1.50, 0.14), m_wood, rot=(-0.72, 0, 0))

    # 4. Three Horse Stalls with Half-Height Dutch Doors, Iron Hinges & Feed Troughs
    for idx, cx in enumerate((-2.20, 0.0, 2.20)):
        # Half-door (center stall slightly ajar!)
        door_rot = 0.45 if idx == 1 else 0.0
        dx_off = 0.22 if idx == 1 else 0.0
        dy_off = -0.35 if idx == 1 else 0.0
        add_box(f"ST_Door_{idx}", (cx + dx_off, -1.32 + dy_off, 0.72), (1.82, 0.10, 1.12), m_wood_lt, rot=(0, 0, door_rot))
        add_box(f"ST_DoorBar_{idx}", (cx + dx_off, -1.36 + dy_off, 1.10), (1.82, 0.14, 0.10), m_iron, rot=(0, 0, door_rot))
        add_box(f"ST_DoorBarLo_{idx}", (cx + dx_off, -1.36 + dy_off, 0.36), (1.82, 0.14, 0.10), m_iron, rot=(0, 0, door_rot))
        # Knee braces under front beam
        add_box(f"ST_KneeL_{idx}", (cx - 0.82, -1.35, 2.48), (0.58, 0.14, 0.12), m_wood, rot=(0, 0.72, 0))
        add_box(f"ST_KneeR_{idx}", (cx + 0.82, -1.35, 2.48), (0.58, 0.14, 0.12), m_wood, rot=(0, -0.72, 0))
        # Hay bedding & wooden feed trough inside each stall
        add_box(f"ST_HayBed_{idx}", (cx, 0.55, 0.24), (1.75, 2.00, 0.16), m_hay)
        add_box(f"ST_Trough_{idx}", (cx, 1.32, 0.82), (1.20, 0.42, 0.34), m_wood)

    # 5. Main Steep Pitched Shingle Roof (ridge along X at Y = 0.20, Z = 4.65)
    roof_ang = math.atan2(1.85, 2.05)
    roof_len = math.hypot(2.05, 1.85) + 0.55
    add_box("ST_RoofFront", (0, -0.82, 3.68), (7.55, roof_len, 0.16), m_roof, rot=(roof_ang, 0, 0), uv_scale=0.4)
    add_box("ST_RoofBack", (0, 1.22, 3.68), (7.55, roof_len, 0.16), m_roof, rot=(-roof_ang, 0, 0), uv_scale=0.4)
    add_box("ST_RidgeCap", (0, 0.20, 4.66), (7.68, 0.26, 0.24), m_wood)

    # Gable triangles on Left & Right ends (filled cleanly with stepped timber-and-plaster prism)
    for sx in (-3.28, 3.28):
        add_box(f"ST_GableLo_{sx}", (sx, 0.20, 3.22), (0.22, 2.95, 0.84), m_plaster)
        add_box(f"ST_GableMid_{sx}", (sx, 0.20, 3.88), (0.22, 1.80, 0.68), m_plaster)
        add_box(f"ST_GableHi_{sx}", (sx, 0.20, 4.35), (0.22, 0.72, 0.38), m_plaster)
        add_box(f"ST_GableBeam_{sx}", (sx, 0.20, 3.60), (0.26, 2.20, 0.14), m_wood)

    # 6. Central Hayloft Dormer Gable with Pulley Hoist Beam & Hay Bales (facing -Y)
    add_box("ST_DormerBox", (0, -1.05, 3.55), (1.76, 1.30, 1.15), m_plaster)
    add_box("ST_DormerOpening", (0, -1.70, 3.50), (0.96, 0.10, 0.92), m_wood)
    # Open hayloft shutters
    add_box("ST_ShutterL", (-0.72, -1.78, 3.50), (0.46, 0.08, 0.92), m_wood_lt, rot=(0, 0, -0.35))
    add_box("ST_ShutterR", (0.72, -1.78, 3.50), (0.46, 0.08, 0.92), m_wood_lt, rot=(0, 0, 0.35))
    # Golden hay bale peeking from hayloft
    add_box("ST_LoftHay", (0, -1.52, 3.30), (0.78, 0.56, 0.46), m_hay)
    # Dormer pitched roof
    add_box("ST_DormerRoofL", (-0.54, -1.12, 4.34), (1.26, 1.70, 0.12), m_roof, rot=(0, -0.58, 0))
    add_box("ST_DormerRoofR", (0.54, -1.12, 4.34), (1.26, 1.70, 0.12), m_roof, rot=(0, 0.58, 0))
    # Hoist beam & pulley wheel projecting forward
    add_box("ST_HoistBeam", (0, -1.85, 4.44), (0.14, 1.25, 0.14), m_wood)
    add_cyl("ST_PulleyWheel", (0, -2.36, 4.30), 0.14, 0.08, m_iron, segs=12, rot=(0, math.pi / 2, 0))

    # 7. Front Porch Overhang Roof, Lanterns & Royal Heraldic Crest
    add_box("ST_PorchRoof", (0, -1.92, 2.74), (7.20, 1.28, 0.10), m_roof, rot=(0.24, 0, 0))
    for px in (-3.30, -1.10, 1.10, 3.30):
        add_box(f"ST_PorchPost_{px}", (px, -2.42, 1.38), (0.16, 0.16, 2.50), m_wood)
    # Warm glowing lanterns hanging under porch
    for lx in (-2.20, 2.20):
        add_cyl(f"ST_LanternRod_{lx}", (lx, -2.30, 2.48), 0.02, 0.28, m_iron, segs=6)
        add_box(f"ST_Lantern_{lx}", (lx, -2.30, 2.24), (0.20, 0.20, 0.26), m_lantern)
    # Royal Crimson-and-Gold Heraldic Shield & Banners above central bay
    add_box("ST_CrestBack", (0, -1.48, 2.76), (0.72, 0.10, 0.84), m_crimson)
    add_box("ST_CrestRim", (0, -1.52, 2.76), (0.78, 0.06, 0.90), m_gold)
    add_box("ST_CrestCenter", (0, -1.55, 2.78), (0.24, 0.06, 0.36), m_gold)

    # 8. Exterior Stone Water Trough & Stacked Hay Bales on the sides
    add_box("ST_WaterTrough", (-2.65, -2.75, 0.36), (1.35, 0.56, 0.52), m_stone)
    add_box("ST_WaterSurf", (-2.65, -2.75, 0.58), (1.18, 0.40, 0.06), m_water)
    add_box("ST_HayExt1", (2.68, -2.72, 0.34), (0.95, 0.56, 0.48), m_hay, rot=(0, 0, 0.12))
    add_box("ST_HayExt2", (2.62, -2.72, 0.78), (0.85, 0.50, 0.42), m_hay, rot=(0, 0, -0.18))

    export_glb("building_royal_stables.glb")


# ==============================================================================
# 3. MONUMENT DES ORDENS DER STILLE (building_order_monument.glb)
#    Radially symmetric octagonal grand sanctuary spire with 4 Gothic buttress
#    arches, bronze-crowned stone ribs, 4 integrated corner braziers, crimson
#    Order banners, central rune altar, levitating Ember-Gold Crystal & rings.
# ==============================================================================
def build_order_monument():
    clear_scene()
    m_marble = gen_stone_mat("OM_Marble", base_col=(0.66, 0.63, 0.58), mortar_col=(0.38, 0.35, 0.31), rows=6, cols=4, seed=301)
    m_dark_stone = gen_stone_mat("OM_DarkStone", base_col=(0.34, 0.33, 0.35), mortar_col=(0.18, 0.17, 0.19), rows=7, cols=4, seed=302)
    m_bronze = gen_metal_mat("OM_Bronze", base_col=(0.68, 0.52, 0.25), metallic=0.85, rough=0.30, seed=303)
    m_gold = gen_metal_mat("OM_Gold", base_col=(0.90, 0.72, 0.28), metallic=0.90, rough=0.22, seed=304)
    m_iron = gen_metal_mat("OM_Iron", base_col=(0.22, 0.22, 0.25), metallic=0.85, rough=0.42, seed=305)
    m_crimson = gen_cloth_mat("OM_Crimson", base_col=(0.58, 0.10, 0.11), seed=306)
    m_crystal = make_emissive_mat("OM_Crystal", (1.0, 0.76, 0.28), strength=4.2, rough=0.14)
    m_rune = make_emissive_mat("OM_Rune", (1.0, 0.64, 0.18), strength=3.2, rough=0.25)
    m_flame = make_emissive_mat("OM_Flame", (1.0, 0.52, 0.12), strength=4.0, rough=0.25)

    # 1. Three-Tiered Octagonal Stepped Dais (diameter ~5.4m)
    add_cyl("OM_Dais1", (0, 0, 0.14), 2.75, 0.28, m_dark_stone, segs=8)
    add_cyl("OM_Dais2", (0, 0, 0.40), 2.28, 0.24, m_marble, segs=8)
    add_cyl("OM_Dais3", (0, 0, 0.64), 1.80, 0.24, m_marble, segs=8)
    # Bronze inlaid octagonal trim rings
    add_torus("OM_DaisTrim1", (0, 0, 0.28), 2.52, 0.04, m_bronze, major_segs=8, minor_segs=8)
    add_torus("OM_DaisTrim2", (0, 0, 0.76), 1.72, 0.045, m_gold, major_segs=8, minor_segs=8)

    # 2. Four Grand Corner Buttress Pillars & Gothic Cathedral Ribs (45 deg diagonals)
    for idx in range(4):
        ang = math.radians(45 + idx * 90)
        px, py = math.cos(ang) * 1.92, math.sin(ang) * 1.92
        # Heavy lower plinth + tall fluted stone pillar + capital
        add_box(f"OM_PillarPlinth_{idx}", (px, py, 1.05), (0.68, 0.68, 1.10), m_dark_stone, rot=(0, 0, ang))
        add_box(f"OM_PillarShaft_{idx}", (px, py, 3.05), (0.46, 0.46, 3.00), m_marble, rot=(0, 0, ang))
        add_box(f"OM_PillarBronze_{idx}", (px, py, 2.25), (0.52, 0.52, 0.14), m_bronze, rot=(0, 0, ang))
        add_box(f"OM_PillarBronzeHi_{idx}", (px, py, 3.85), (0.52, 0.52, 0.14), m_bronze, rot=(0, 0, ang))
        add_box(f"OM_PillarCap_{idx}", (px, py, 4.66), (0.66, 0.66, 0.26), m_dark_stone, rot=(0, 0, ang))
        # Glowing vertical rune strip on inner face of each pillar
        rx, ry = math.cos(ang) * 1.66, math.sin(ang) * 1.66
        add_box(f"OM_PillarRune_{idx}", (rx, ry, 3.05), (0.06, 0.12, 2.35), m_rune, rot=(0, 0, ang))
        # Crown Pinnacle Finial atop each pillar
        add_cone(f"OM_Pinnacle_{idx}", (px, py, 5.26), 0.24, 0.03, 0.96, m_marble, segs=4, rot=(0, 0, ang + math.pi / 4))
        add_ico(f"OM_PinnacleOrb_{idx}", (px, py, 5.82), 0.12, m_gold, subdiv=1)

        # Curved/angled Cathedral Rib Arch converging from pillar top (r=1.92, z=4.65) to central Crown Spire (r=0, z=6.60)
        mid_r = 0.96
        mx, my = math.cos(ang) * mid_r, math.sin(ang) * mid_r
        rib_len = math.hypot(1.92, 1.95)
        tilt = math.atan2(1.92, 1.95)
        # Rotate rib around Z by ang, then tilt inward toward center
        add_box(f"OM_Rib_{idx}", (mx, my, 5.62), (0.24, 0.26, rib_len), m_marble, rot=(0, -tilt, ang))
        add_box(f"OM_RibGold_{idx}", (mx, my, 5.72), (0.10, 0.30, rib_len * 0.96), m_bronze, rot=(0, -tilt, ang))

        # Integrated Corner Brazier on outer dais corner (r=2.36)
        bx, by = math.cos(ang) * 2.42, math.sin(ang) * 2.42
        add_cyl(f"OM_BrazierPed_{idx}", (bx, by, 0.62), 0.24, 0.72, m_dark_stone, segs=6)
        add_cone(f"OM_BrazierBowl_{idx}", (bx, by, 1.12), 0.16, 0.36, 0.30, m_iron, segs=8)
        add_ico(f"OM_BrazierFlame_{idx}", (bx, by, 1.38), 0.20, m_flame, subdiv=1, scale=(0.9, 0.9, 1.45))

    # 3. Four Crimson-and-Gold Order Banners suspended neatly on the cardinal sides (high arch headers)
    for idx in range(4):
        ang = math.radians(idx * 90)
        bx, by = math.cos(ang) * 1.38, math.sin(ang) * 1.38
        add_box(f"OM_ArchLintel_{idx}", (bx, by, 4.46), (0.22, 2.55, 0.22), m_dark_stone, rot=(0, 0, ang))
        add_box(f"OM_ArchTrim_{idx}", (bx, by, 4.58), (0.26, 2.60, 0.08), m_gold, rot=(0, 0, ang))
        # Hanging narrow ceremonial pennant centered under each lintel
        add_box(f"OM_Banner_{idx}", (bx, by, 3.82), (0.04, 0.62, 1.15), m_crimson, rot=(0, 0, ang))
        add_box(f"OM_BannerBar_{idx}", (bx, by, 4.38), (0.08, 0.72, 0.06), m_gold, rot=(0, 0, ang))

    # 4. Central Cathedral Crown Spire Cap (Z = 6.55..7.95)
    add_cyl("OM_CrownRing", (0, 0, 6.58), 0.62, 0.24, m_bronze, segs=8)
    add_cone("OM_Spire", (0, 0, 7.26), 0.44, 0.02, 1.18, m_gold, segs=8)
    add_ico("OM_SpireStar", (0, 0, 7.92), 0.16, m_crystal, subdiv=1)

    # 5. Central Carved Octagonal Altar Pedestal + Levitating Ember-Gold Crystal & Armillary Rings
    add_cyl("OM_AltarBase", (0, 0, 1.04), 0.86, 0.56, m_dark_stone, segs=8)
    add_cyl("OM_AltarCol", (0, 0, 1.54), 0.58, 0.46, m_marble, segs=8)
    add_cyl("OM_AltarCap", (0, 0, 1.84), 0.78, 0.14, m_bronze, segs=8)
    add_torus("OM_AltarRune", (0, 0, 1.54), 0.60, 0.035, m_rune, major_segs=8, minor_segs=6)

    # Animated Crystal Core (named MonumentCrystal so settlement.js can bob & spin it!)
    c_top = add_cone("MonumentCrystal", (0, 0, 3.22), 0.34, 0.01, 0.92, m_crystal, segs=6)
    c_bot = add_cone("MonumentCrystalBot", (0, 0, 2.52), 0.34, 0.01, 0.48, m_crystal, segs=6, rot=(math.pi, 0, 0))
    c_bot.parent = c_top
    c_bot.matrix_parent_inverse = c_top.matrix_world.inverted()

    # Rotating Bronze Armillary Rings around the crystal
    add_torus("MonumentRingOuter", (0, 0, 2.98), 0.92, 0.045, m_gold, rot=(0.45, 0.25, 0), major_segs=32, minor_segs=8)
    add_torus("MonumentRingInner", (0, 0, 2.98), 0.68, 0.035, m_bronze, rot=(-0.55, 0.40, 0.3), major_segs=28, minor_segs=8)

    export_glb("building_order_monument.glb")


if __name__ == "__main__":
    build_druid_greenhouse()
    build_royal_stables()
    build_order_monument()
    print("[DONE] All 3 settlement buildings generated.")
