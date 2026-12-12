"""
Emberwild — Blender 4.2.3 LTS Wendelauen Provinz-Gebäude: Kategorie 1 (Landwirtschaft, Ernährung & Natur)
Erzeugt alle 5 PBR-texturierten GLBs in einem Durchlauf:
  1. prov_windmill_bakery.glb  – Windmühle & Bäckerei (animierbare Windmühlenflügel 'WindmillSails', Steinbackofen)
  2. prov_grain_farmstead.glb  – Kornfeld-Gehöft & Scheune (Fachwerk-Scheune, Getreidebeete, Heuschober, Karren)
  3. prov_vineyard_orchard.glb – Weingut & Mosterei (Kelterhaus, Weinpresse, Eichenfässer, Weinreben-Spaliere)
  4. prov_apiary_meadow.glb    – Imkerei & Kräuterwiese (Bienenstand mit 5 Bienenkörben, Honigtisch, Blütenbeete)
  5. prov_fishing_pier.glb     – Fischereisteg & Räucherhütte (Holzsteg, Räucherofen, Fischnetze, Ruderboot, Fässer)
"""
import math
import os
import tempfile
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)
_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_prov_cat1_")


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


def make_emissive_mat(name, color, strength=3.4, rough=0.25):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Emission Color"].default_value = (*color, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def gen_stone_mat(name, base_col=(0.49, 0.46, 0.42), mortar_col=(0.24, 0.22, 0.20), rows=7, cols=4, seed=601):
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


def gen_wood_mat(name, base_col=(0.30, 0.19, 0.11), seed=602):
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


def gen_plaster_mat(name, base_col=(0.80, 0.75, 0.65), seed=603):
    S = 512
    n1 = _fbm(S, 8, 4, seed)
    n2 = _fbm(S, 24, 3, seed + 11)
    shade = 0.88 + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.08
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(0.84 + (n2 - 0.5) * 0.12, 0.70, 0.95)
    return make_pbr_mat(name, col, 0.5 + (n1 - 0.5) * 0.35, rmap, metallic=0.0, normal_strength=1.4)


def gen_shingle_mat(name, base_col=(0.44, 0.25, 0.17), seed=604):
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


def gen_foliage_mat(name, base_col=(0.22, 0.46, 0.19), seed=605):
    S = 512
    n1 = _fbm(S, 14, 4, seed)
    n2 = _fbm(S, 32, 3, seed + 5)
    shade = 0.74 + 0.40 * n1 + (n2 - 0.5) * 0.16
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(0.80 + (n2 - 0.5) * 0.14, 0.60, 0.96)
    return make_pbr_mat(name, col, n1 * 0.6 + n2 * 0.4, rmap, metallic=0.0, normal_strength=2.2)


def gen_metal_mat(name, base_col=(0.24, 0.25, 0.28), metallic=0.85, rough=0.40, seed=606):
    S = 512
    n1 = _fbm(S, 12, 4, seed)
    shade = 0.84 + (n1 - 0.5) * 0.24
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(rough + (n1 - 0.5) * 0.16, 0.18, 0.72)
    return make_pbr_mat(name, col, n1, rmap, metallic=metallic, normal_strength=1.4)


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
# 1. WINDMÜHLE & BÄCKEREI (prov_windmill_bakery.glb)
# ==============================================================================
def build_windmill_bakery():
    clear_scene()
    m_stone = gen_stone_mat("WM_Stone", base_col=(0.52, 0.49, 0.44), seed=611)
    m_plaster = gen_plaster_mat("WM_Plaster", base_col=(0.82, 0.77, 0.68), seed=612)
    m_wood = gen_wood_mat("WM_Oak", base_col=(0.28, 0.18, 0.10), seed=613)
    m_roof = gen_shingle_mat("WM_Roof", base_col=(0.46, 0.24, 0.16), seed=614)
    m_sail = gen_plaster_mat("WM_Canvas", base_col=(0.88, 0.83, 0.72), seed=615)
    m_iron = gen_metal_mat("WM_Iron", seed=616)
    m_grain = gen_foliage_mat("WM_Grain", base_col=(0.78, 0.64, 0.28), seed=617)
    m_oven = make_emissive_mat("WM_OvenGlow", (1.0, 0.48, 0.10), strength=4.2)
    m_win = make_emissive_mat("WM_Window", (1.0, 0.84, 0.48), strength=3.0)

    # 1. Tapered Octagonal Stone & Plaster Windmill Tower (height 7.8m)
    add_cyl("WM_BasePlinth", (0, 0, 0.35), 2.55, 0.70, m_stone, segs=8)
    add_cone("WM_LowerTower", (0, 0, 1.95), 2.38, 1.98, 2.55, m_stone, segs=8)
    add_cone("WM_UpperTower", (0, 0, 4.75), 1.98, 1.56, 3.10, m_plaster, segs=8)
    add_cyl("WM_MidRing", (0, 0, 3.24), 2.08, 0.16, m_wood, segs=8)
    # Rotating Timber Gallery & Conical Shingle Cap
    add_cyl("WM_Gallery", (0, 0, 6.26), 1.88, 0.18, m_wood, segs=8)
    add_cone("WM_CapRoof", (0, 0, 7.25), 1.84, 0.14, 1.85, m_roof, segs=8)
    add_cyl("WM_Finial", (0, 0, 8.32), 0.06, 0.45, m_iron, segs=8)
    # Entrance door & glowing windows
    add_box("WM_DoorFrame", (0, -2.28, 1.15), (1.18, 0.24, 1.95), m_wood)
    add_box("WM_Door", (0, -2.24, 1.10), (0.94, 0.16, 1.80), m_wood)
    add_box("WM_Win1", (0, -1.78, 4.45), (0.56, 0.14, 0.72), m_win)
    add_box("WM_Win2", (-1.82, 0, 4.45), (0.14, 0.56, 0.72), m_win)

    # 2. Animated 4-Blade Windmill Sails (parented to Empty 'WindmillSails' at Y = -1.78, Z = 6.38!)
    bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0, -1.82, 6.38))
    hub = bpy.context.active_object
    hub.name = "WindmillSails"
    axle = add_cyl("WM_Axle", (0, -1.55, 6.38), 0.18, 0.85, m_wood, segs=10, rot=(math.pi / 2, 0, 0))
    axle.parent = hub
    axle.matrix_parent_inverse = hub.matrix_world.inverted()
    cap = add_ico("WM_HubCap", (0, -1.96, 6.38), 0.24, m_iron, subdiv=1)
    cap.parent = hub
    cap.matrix_parent_inverse = hub.matrix_world.inverted()

    for i in range(4):
        ang = i * (math.pi / 2) + 0.35
        sx, sz = math.cos(ang), math.sin(ang)
        # Main spar arm (length 3.35m from hub)
        arm = add_box(f"WM_Arm_{i}", (sx * 1.72, -1.90, 6.38 + sz * 1.72), (3.45, 0.12, 0.12), m_wood, rot=(0, -ang, 0))
        arm.parent = hub
        arm.matrix_parent_inverse = hub.matrix_world.inverted()
        # Canvas sail panel offset along arm
        px, pz = -math.sin(ang) * 0.34, math.cos(ang) * 0.34
        sail = add_box(f"WM_Sail_{i}", (sx * 1.98 + px, -1.94, 6.38 + sz * 1.98 + pz), (2.55, 0.05, 0.76), m_sail, rot=(0, -ang, 0))
        sail.parent = hub
        sail.matrix_parent_inverse = hub.matrix_world.inverted()

    # 3. Attached Bakery Wing with Glowing Stone Bread Oven & Flour Sacks (East side, X = +2.45)
    add_box("WM_BakeBase", (2.45, 0.15, 0.55), (2.30, 2.55, 0.90), m_stone)
    add_box("WM_BakeWalls", (2.45, 0.15, 1.65), (2.22, 2.46, 1.35), m_plaster)
    add_box("WM_BakeRoof", (2.55, 0.15, 2.66), (2.68, 2.86, 0.16), m_roof, rot=(0, 0.32, 0))
    # Domed stone oven protruding on front-east
    add_ico("WM_OvenDome", (3.55, 0.25, 1.15), 0.78, m_stone, subdiv=2, scale=(1.0, 1.0, 0.85))
    add_box("WM_OvenMouth", (3.55, -0.45, 1.05), (0.56, 0.24, 0.44), m_oven)
    add_box("WM_BakeChimney", (3.40, 0.55, 2.65), (0.56, 0.56, 2.25), m_stone)
    # Flour sacks & bread display bench
    add_box("WM_BreadBench", (2.35, -1.45, 0.46), (1.35, 0.56, 0.72), m_wood)
    for lx in (2.0, 2.35, 2.70):
        add_ico(f"WM_Loaf_{lx}", (lx, -1.45, 0.92), 0.14, m_grain, subdiv=1, scale=(1.3, 0.9, 0.7))
    add_ico("WM_FlourSack1", (-1.85, -1.85, 0.42), 0.36, m_sail, subdiv=2, scale=(0.9, 0.9, 1.25))
    add_ico("WM_FlourSack2", (-2.35, -1.55, 0.38), 0.32, m_sail, subdiv=2, scale=(0.95, 0.85, 1.15))

    export_glb("prov_windmill_bakery.glb")


# ==============================================================================
# 2. KORNFELD-GEHÖFT & SCHEUNE (prov_grain_farmstead.glb)
# ==============================================================================
def build_grain_farmstead():
    clear_scene()
    m_stone = gen_stone_mat("GF_Stone", base_col=(0.48, 0.45, 0.40), seed=621)
    m_plaster = gen_plaster_mat("GF_Plaster", base_col=(0.79, 0.74, 0.63), seed=622)
    m_wood = gen_wood_mat("GF_Oak", base_col=(0.28, 0.17, 0.10), seed=623)
    m_wood_lt = gen_wood_mat("GF_Plank", base_col=(0.45, 0.30, 0.16), seed=624)
    m_roof = gen_shingle_mat("GF_Thatch", base_col=(0.64, 0.52, 0.25), seed=625)
    m_wheat = gen_foliage_mat("GF_Wheat", base_col=(0.78, 0.63, 0.22), seed=626)
    m_soil = gen_foliage_mat("GF_Soil", base_col=(0.24, 0.16, 0.09), seed=627)
    m_win = make_emissive_mat("GF_Window", (1.0, 0.84, 0.46), strength=3.0)

    # 1. Half-Timbered Barn (Back-left, X: -1.1, Y: +1.1)
    add_box("GF_BarnBase", (-1.1, 1.1, 0.48), (4.2, 3.1, 0.78), m_stone)
    add_box("GF_BarnUpper", (-1.1, 1.1, 1.72), (4.1, 3.0, 1.75), m_plaster)
    for px in (-3.12, -1.1, 0.92):
        add_box(f"GF_PostF_{px}", (px, -0.40, 1.48), (0.18, 0.18, 2.55), m_wood)
        add_box(f"GF_PostB_{px}", (px, 2.60, 1.48), (0.18, 0.18, 2.55), m_wood)
    add_box("GF_BarnDoorL", (-1.65, -0.45, 1.15), (0.85, 0.10, 1.92), m_wood_lt, rot=(0, 0, -0.25))
    add_box("GF_BarnDoorR", (-0.55, -0.45, 1.15), (0.85, 0.10, 1.92), m_wood_lt, rot=(0, 0, 0.25))
    add_box("GF_BarnWin", (0.98, 1.1, 1.95), (0.12, 0.76, 0.66), m_win)
    # Steep Golden Thatched Roof
    ang = math.atan2(1.75, 1.80)
    rlen = math.hypot(1.80, 1.75) + 0.5
    add_box("GF_RoofF", (-1.1, 0.22, 3.36), (4.65, rlen, 0.22), m_roof, rot=(ang, 0, 0))
    add_box("GF_RoofB", (-1.1, 1.98, 3.36), (4.65, rlen, 0.22), m_roof, rot=(-ang, 0, 0))
    add_box("GF_Ridge", (-1.1, 1.1, 4.30), (4.76, 0.28, 0.24), m_wood)
    for sx in (-3.12, 0.92):
        add_box(f"GF_Gable1_{sx}", (sx, 1.1, 3.05), (0.20, 2.50, 0.78), m_plaster)
        add_box(f"GF_Gable2_{sx}", (sx, 1.1, 3.72), (0.20, 1.35, 0.62), m_plaster)

    # 2. Twin Golden Wheat Field Plots (Front-right & Front-left)
    for fx, fy in [(2.25, 0.35), (0.45, -1.95)]:
        add_box(f"GF_Soil_{fx}", (fx, fy, 0.08), (2.35, 2.15, 0.14), m_soil)
        for rx in (-0.82, -0.28, 0.28, 0.82):
            for ry in (-0.72, 0.0, 0.72):
                add_box(f"GF_Wheat_{fx}_{rx}_{ry}", (fx + rx, fy + ry, 0.48), (0.42, 0.56, 0.72), m_wheat, rot=(0, 0, (rx + ry) * 0.2))

    # 3. Haystack, Timber Fence & Wooden Harvest Cart
    add_cone("GF_Haystack", (-2.65, -1.75, 0.88), 1.05, 0.14, 1.65, m_wheat, segs=10)
    add_box("GF_Fence1", (2.25, -0.88, 0.42), (2.45, 0.10, 0.12), m_wood_lt)
    add_box("GF_Fence2", (2.25, -0.88, 0.78), (2.45, 0.10, 0.12), m_wood_lt)
    for fpx in (1.10, 2.25, 3.40):
        add_box(f"GF_FPost_{fpx}", (fpx, -0.88, 0.52), (0.14, 0.14, 0.96), m_wood)

    export_glb("prov_grain_farmstead.glb")


# ==============================================================================
# 3. WEINGUT & MOSTEREI (prov_vineyard_orchard.glb)
# ==============================================================================
def build_vineyard_orchard():
    clear_scene()
    m_stone = gen_stone_mat("VO_Stone", base_col=(0.56, 0.50, 0.42), seed=631)
    m_plaster = gen_plaster_mat("VO_Plaster", base_col=(0.84, 0.76, 0.63), seed=632)
    m_wood = gen_wood_mat("VO_Oak", base_col=(0.29, 0.17, 0.10), seed=633)
    m_roof = gen_shingle_mat("VO_Terra", base_col=(0.58, 0.26, 0.16), seed=634)
    m_leaf = gen_foliage_mat("VO_VineLeaf", base_col=(0.20, 0.46, 0.18), seed=635)
    m_grape = gen_foliage_mat("VO_Grapes", base_col=(0.36, 0.12, 0.44), seed=636)
    m_iron = gen_metal_mat("VO_Iron", seed=637)
    m_win = make_emissive_mat("VO_Window", (1.0, 0.84, 0.48), strength=3.0)

    # 1. Warm Stone-and-Terracotta Wine Press House (Back, Y = +1.2)
    add_box("VO_HouseBase", (-0.8, 1.25, 0.52), (4.0, 2.8, 0.86), m_stone)
    add_box("VO_HouseUp", (-0.8, 1.25, 1.72), (3.9, 2.7, 1.56), m_plaster)
    add_box("VO_Door", (-0.8, -0.15, 1.12), (1.08, 0.14, 1.88), m_wood)
    add_box("VO_Win1", (-2.1, -0.14, 1.75), (0.64, 0.12, 0.66), m_win)
    add_box("VO_Win2", (0.5, -0.14, 1.75), (0.64, 0.12, 0.66), m_win)
    ang = math.atan2(1.35, 1.65)
    rlen = math.hypot(1.65, 1.35) + 0.45
    add_box("VO_RoofF", (-0.8, 0.42, 3.06), (4.45, rlen, 0.18), m_roof, rot=(ang, 0, 0))
    add_box("VO_RoofB", (-0.8, 2.08, 3.06), (4.45, rlen, 0.18), m_roof, rot=(-ang, 0, 0))
    add_box("VO_Ridge", (-0.8, 1.25, 3.84), (4.55, 0.24, 0.22), m_wood)

    # 2. Covered Outdoor Wine Press & Stacked Oak Wine Casks (East side, X = +2.1)
    add_box("VO_PorchRoof", (2.15, 0.95, 2.48), (2.15, 2.40, 0.12), m_roof, rot=(0, 0.22, 0))
    for px in (1.25, 3.05):
        for py in (-0.10, 2.00):
            add_box(f"VO_PPost_{px}_{py}", (px, py, 1.22), (0.15, 0.15, 2.38), m_wood)
    # Wine Press Vat & Screw
    add_cyl("VO_PressVat", (2.15, 1.10, 0.56), 0.58, 0.82, m_wood, segs=12)
    add_cyl("VO_PressHoop", (2.15, 1.10, 0.74), 0.60, 0.08, m_iron, segs=12)
    add_cyl("VO_PressScrew", (2.15, 1.10, 1.35), 0.08, 1.05, m_iron, segs=8)
    add_box("VO_PressBar", (2.15, 1.10, 1.68), (1.15, 0.10, 0.10), m_wood)
    # Lying oak wine barrels
    for bx, bz in [(1.85, 0.38), (2.48, 0.38), (2.16, 0.92)]:
        add_cyl(f"VO_Cask_{bx}_{bz}", (bx, -0.05, bz), 0.30, 0.72, m_wood, segs=10, rot=(math.pi / 2, 0, 0))

    # 3. Three Lush Vineyard Trellis Rows with Purple Grape Clusters (Front, Y = -1.65)
    for row_x in (-2.25, -0.65, 0.95):
        for py in (-2.55, -1.05):
            add_cyl(f"VO_TPole_{row_x}_{py}", (row_x, py, 0.82), 0.06, 1.58, m_wood, segs=6)
        add_box(f"VO_TBar_{row_x}", (row_x, -1.80, 1.42), (0.08, 1.60, 0.08), m_wood)
        for vy in (-2.35, -1.80, -1.25):
            add_ico(f"VO_Vine_{row_x}_{vy}", (row_x, vy, 1.12), 0.36, m_leaf, subdiv=2, scale=(0.65, 1.0, 1.15))
            add_ico(f"VO_Grape_{row_x}_{vy}", (row_x + 0.18, vy, 0.92), 0.12, m_grape, subdiv=1, scale=(0.8, 0.8, 1.35))

    export_glb("prov_vineyard_orchard.glb")


# ==============================================================================
# 4. IMKEREI & KRÄUTERWIESE (prov_apiary_meadow.glb)
# ==============================================================================
def build_apiary_meadow():
    clear_scene()
    m_wood = gen_wood_mat("AP_Oak", base_col=(0.30, 0.19, 0.11), seed=641)
    m_wood_lt = gen_wood_mat("AP_Pine", base_col=(0.50, 0.36, 0.20), seed=642)
    m_roof = gen_shingle_mat("AP_Roof", base_col=(0.38, 0.28, 0.18), seed=643)
    m_straw = gen_foliage_mat("AP_Skep", base_col=(0.80, 0.65, 0.28), seed=644)
    m_leaf = gen_foliage_mat("AP_Leaf", base_col=(0.20, 0.48, 0.20), seed=645)
    m_soil = gen_foliage_mat("AP_Soil", base_col=(0.24, 0.15, 0.09), seed=646)
    m_honey = make_emissive_mat("AP_Honey", (1.0, 0.72, 0.16), strength=1.5, rough=0.18)
    m_lav = make_emissive_mat("AP_Lavender", (0.68, 0.48, 0.98), strength=1.0, rough=0.45)

    # 1. Open-Front Timber Apiary Shelter (Bienenhaus) with Slanted Roof (Y = +0.85)
    add_box("AP_Floor", (0, 0.85, 0.08), (4.6, 2.2, 0.16), m_wood)
    add_box("AP_BackWall", (0, 1.88, 1.15), (4.4, 0.14, 2.10), m_wood_lt)
    for sx in (-2.15, 2.15):
        add_box(f"AP_SideWall_{sx}", (sx, 0.85, 1.15), (0.14, 2.05, 2.10), m_wood_lt)
    for px in (-2.15, -0.72, 0.72, 2.15):
        add_box(f"AP_Post_{px}", (px, -0.18, 1.25), (0.14, 0.14, 2.35), m_wood)
    add_box("AP_Shelf", (0, 1.15, 0.66), (4.2, 0.95, 0.10), m_wood)
    add_box("AP_Roof", (0, 0.85, 2.42), (4.95, 2.65, 0.14), m_roof, rot=(-0.22, 0, 0))

    # 2. Five Woven Golden Beehive Skeps & Wooden Langstroth Boxes on the Shelf
    for idx, hx in enumerate((-1.55, -0.78, 0.0, 0.78, 1.55)):
        if idx % 2 == 0:
            add_cone(f"AP_Skep_{idx}", (hx, 1.15, 1.05), 0.30, 0.10, 0.64, m_straw, segs=12)
            add_ico(f"AP_SkepTop_{idx}", (hx, 1.15, 1.38), 0.12, m_straw, subdiv=1)
        else:
            add_box(f"AP_Box_{idx}", (hx, 1.15, 1.02), (0.54, 0.54, 0.58), m_wood_lt)
            add_box(f"AP_BoxLid_{idx}", (hx, 1.15, 1.35), (0.62, 0.62, 0.08), m_roof)

    # 3. Honey Tasting Table & Glowing Golden Honey Jars (Front-left)
    add_box("AP_TableTop", (-1.45, -1.25, 0.82), (1.35, 0.72, 0.08), m_wood_lt)
    for lx in (-2.02, -0.88):
        for ly in (-1.52, -0.98):
            add_box(f"AP_TLeg_{lx}_{ly}", (lx, ly, 0.42), (0.09, 0.09, 0.78), m_wood)
    for jx in (-1.75, -1.45, -1.15):
        add_cyl(f"AP_Jar_{jx}", (jx, -1.25, 0.98), 0.10, 0.24, m_honey, segs=10)

    # 4. Flowering Herb & Lavender Meadow Beds (Front-right)
    add_box("AP_BedBox", (1.25, -1.35, 0.20), (2.25, 1.25, 0.34), m_wood)
    add_box("AP_BedSoil", (1.25, -1.35, 0.38), (2.10, 1.10, 0.06), m_soil)
    for fx in (0.45, 0.95, 1.45, 1.95):
        for fy in (-1.65, -1.05):
            add_ico(f"AP_Herb_{fx}_{fy}", (fx, fy, 0.58), 0.26, m_leaf, subdiv=1)
            add_ico(f"AP_Bloom_{fx}_{fy}", (fx, fy, 0.78), 0.09, m_lav if (int(fx * 10) % 2 == 0) else m_honey, subdiv=1)

    export_glb("prov_apiary_meadow.glb")


# ==============================================================================
# 5. FISCHEREISTEG & RÄUCHERHÜTTE (prov_fishing_pier.glb)
# ==============================================================================
def build_fishing_pier():
    clear_scene()
    m_stone = gen_stone_mat("FP_Stone", base_col=(0.45, 0.43, 0.40), seed=651)
    m_wood = gen_wood_mat("FP_DriftWood", base_col=(0.30, 0.22, 0.16), seed=652)
    m_wood_lt = gen_wood_mat("FP_Plank", base_col=(0.44, 0.33, 0.23), seed=653)
    m_roof = gen_shingle_mat("FP_Slate", base_col=(0.24, 0.28, 0.32), seed=654)
    m_net = gen_plaster_mat("FP_Net", base_col=(0.74, 0.68, 0.56), seed=655)
    m_iron = gen_metal_mat("FP_Iron", seed=656)
    m_smoke_glow = make_emissive_mat("FP_Ember", (1.0, 0.46, 0.10), strength=3.6)
    m_lantern = make_emissive_mat("FP_Lantern", (1.0, 0.84, 0.46), strength=3.2)

    # 1. Weathered Oak Timber Pier Deck & Pilings
    add_box("FP_Deck", (0, -0.35, 0.26), (5.2, 4.4, 0.16), m_wood_lt)
    for px in (-2.35, 0.0, 2.35):
        for py in (-2.35, 0.0, 1.65):
            add_cyl(f"FP_Piling_{px}_{py}", (px, py, 0.55), 0.14, 1.15, m_wood, segs=8)

    # 2. Cozy Fisherman's Shack (Back-left, X = -0.95, Y = +0.55)
    add_box("FP_Shack", (-0.95, 0.55, 1.38), (2.85, 2.35, 2.10), m_wood)
    add_box("FP_Door", (-0.95, -0.64, 1.18), (0.86, 0.10, 1.72), m_wood_lt)
    add_box("FP_Win", (0.48, 0.55, 1.52), (0.10, 0.68, 0.62), m_lantern)
    ang = math.atan2(1.15, 1.45)
    rlen = math.hypot(1.45, 1.15) + 0.42
    add_box("FP_RoofF", (-0.95, -0.15, 2.94), (3.25, rlen, 0.14), m_roof, rot=(ang, 0, 0))
    add_box("FP_RoofB", (-0.95, 1.25, 2.94), (3.25, rlen, 0.14), m_roof, rot=(-ang, 0, 0))
    add_box("FP_Ridge", (-0.95, 0.55, 3.60), (3.35, 0.20, 0.18), m_wood)

    # 3. Brick Smokehouse Oven & Chimney (Right, X = +1.55, Y = +0.65)
    add_box("FP_Smoker", (1.55, 0.65, 1.18), (1.35, 1.35, 1.75), m_stone)
    add_box("FP_SmokerDoor", (1.55, -0.04, 0.92), (0.64, 0.10, 0.82), m_iron)
    add_box("FP_SmokerGlow", (1.55, -0.05, 0.64), (0.44, 0.12, 0.20), m_smoke_glow)
    add_box("FP_SmokerChim", (1.55, 0.78, 2.65), (0.52, 0.52, 1.65), m_stone)

    # 4. Drying Fish Rack, Draped Nets, Fish Barrels & Wooden Rowboat (Front Pier)
    add_box("FP_RackL", (1.05, -1.65, 1.10), (0.10, 0.10, 1.55), m_wood)
    add_box("FP_RackR", (2.15, -1.65, 1.10), (0.10, 0.10, 1.55), m_wood)
    add_box("FP_RackTop", (1.60, -1.65, 1.82), (1.28, 0.10, 0.10), m_wood)
    add_box("FP_NetDrape", (1.60, -1.65, 1.25), (1.05, 0.06, 1.05), m_net)
    # Fish Barrels
    for bx, by in [(-2.05, -1.35), (-1.45, -1.65)]:
        add_cyl(f"FP_Barrel_{bx}", (bx, by, 0.72), 0.28, 0.78, m_wood_lt, segs=10)
        add_cyl(f"FP_BHoop_{bx}", (bx, by, 0.92), 0.295, 0.06, m_iron, segs=10)
    # Wooden Rowboat resting at pier edge
    add_box("FP_BoatHull", (-0.45, -1.95, 0.52), (1.85, 0.78, 0.36), m_wood, rot=(0, 0, 0.15))
    add_box("FP_BoatSeat", (-0.45, -1.95, 0.64), (0.30, 0.74, 0.06), m_wood_lt, rot=(0, 0, 0.15))
    # Pier Lantern Post
    add_cyl("FP_LanternPost", (2.35, -2.35, 1.55), 0.07, 2.20, m_wood, segs=8)
    add_box("FP_Lantern", (2.35, -2.35, 2.72), (0.24, 0.24, 0.30), m_lantern)

    export_glb("prov_fishing_pier.glb")


if __name__ == "__main__":
    build_windmill_bakery()
    build_grain_farmstead()
    build_vineyard_orchard()
    build_apiary_meadow()
    build_fishing_pier()
    print("[DONE] Category 1 (Agriculture, Food & Nature — 5 buildings) generated.")
