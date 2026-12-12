"""
Emberwild — Blender 4.2.3 LTS Wendelauen Provinz-Gebäude: Kategorie 2 (Rohstoffe & Großhandwerk)
Erzeugt alle 4 PBR-texturierten GLBs in einem Durchlauf:
  1. prov_lumber_camp.glb    – Holzfällerlager & Sägemühle (Sägeschuppen, drehbares Sägeblatt, Holzkran, Stammstapel)
  2. prov_stone_quarry.glb   – Steinbruch & Steinmetz-Werkhof (Steinkran mit hängendem Quader, Felswand, Werkhütte)
  3. prov_ore_mine.glb       – Erzstollen & Köhlerei (Stollenportal im Felsen, Erz-Lore auf Schienen, Kohlenmeiler)
  4. prov_tannery_weaver.glb – Gerberei & Weberei (Fachwerk-Werkstatt, Fell-Spannrahmen, Färbebottiche, Webstuhl)
"""
import math
import os
import tempfile
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)
_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_prov_cat2_")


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


def gen_stone_mat(name, base_col=(0.48, 0.46, 0.43), mortar_col=(0.22, 0.21, 0.20), rows=7, cols=4, seed=701):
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


def gen_rock_mat(name, base_col=(0.40, 0.39, 0.38), seed=702):
    S = 512
    n1 = _fbm(S, 6, 4, seed)
    n2 = _fbm(S, 20, 4, seed + 13)
    shade = 0.72 + 0.42 * n1 + (n2 - 0.5) * 0.22
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(0.86 + (n2 - 0.5) * 0.14, 0.65, 0.98)
    return make_pbr_mat(name, col, n1 * 0.65 + n2 * 0.35, rmap, metallic=0.0, normal_strength=2.9)


def gen_wood_mat(name, base_col=(0.30, 0.19, 0.11), seed=703):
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


def gen_plaster_mat(name, base_col=(0.79, 0.74, 0.64), seed=704):
    S = 512
    n1 = _fbm(S, 8, 4, seed)
    n2 = _fbm(S, 24, 3, seed + 11)
    shade = 0.88 + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.08
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(0.84 + (n2 - 0.5) * 0.12, 0.70, 0.95)
    return make_pbr_mat(name, col, 0.5 + (n1 - 0.5) * 0.35, rmap, metallic=0.0, normal_strength=1.4)


def gen_shingle_mat(name, base_col=(0.25, 0.27, 0.32), seed=705):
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


def gen_metal_mat(name, base_col=(0.25, 0.26, 0.29), metallic=0.86, rough=0.38, seed=706):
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
# 1. HOLZFÄLLERLAGER & SÄGEMÜHLE (prov_lumber_camp.glb)
# ==============================================================================
def build_lumber_camp():
    clear_scene()
    m_wood = gen_wood_mat("LC_Oak", base_col=(0.28, 0.17, 0.10), seed=711)
    m_wood_lt = gen_wood_mat("LC_Plank", base_col=(0.56, 0.40, 0.22), seed=712)
    m_bark = gen_wood_mat("LC_Bark", base_col=(0.24, 0.16, 0.11), seed=713)
    m_roof = gen_shingle_mat("LC_Roof", base_col=(0.30, 0.24, 0.18), seed=714)
    m_steel = gen_metal_mat("LC_Steel", base_col=(0.72, 0.75, 0.80), metallic=0.92, rough=0.22, seed=715)
    m_iron = gen_metal_mat("LC_Iron", seed=716)
    m_lantern = make_emissive_mat("LC_Lantern", (1.0, 0.84, 0.46), strength=3.2)

    # 1. Open Timber Sawmill Shed (X: -0.7, Y: +0.6)
    add_box("LC_Deck", (-0.7, 0.6, 0.12), (4.6, 3.2, 0.24), m_wood)
    for px in (-2.85, -0.7, 1.45):
        for py in (-0.88, 2.08):
            add_box(f"LC_Post_{px}_{py}", (px, py, 1.48), (0.18, 0.18, 2.55), m_wood)
    add_box("LC_RoofL", (-0.7, -0.05, 3.16), (5.05, 2.25, 0.14), m_roof, rot=(0.42, 0, 0))
    add_box("LC_RoofR", (-0.7, 1.25, 3.16), (5.05, 2.25, 0.14), m_roof, rot=(-0.42, 0, 0))
    add_box("LC_Ridge", (-0.7, 0.6, 3.62), (5.15, 0.22, 0.20), m_wood)
    # Sawmill Carriage Table & Spinning Circular Saw Blade ('SawmillBlade')
    add_box("LC_SawBench", (-0.7, 0.6, 0.84), (3.4, 1.05, 0.14), m_wood_lt)
    add_box("LC_SawLegL", (-2.0, 0.6, 0.48), (0.18, 0.92, 0.64), m_wood)
    add_box("LC_SawLegR", (0.6, 0.6, 0.48), (0.18, 0.92, 0.64), m_wood)
    add_cyl("SawmillBlade", (-0.7, 0.6, 1.18), 0.56, 0.05, m_steel, segs=24, rot=(math.pi / 2, 0, 0))
    add_cyl("LC_SawAxle", (-0.7, 0.6, 1.18), 0.09, 0.36, m_iron, segs=10, rot=(math.pi / 2, 0, 0))
    # Log being fed into the saw
    add_cyl("LC_CutLog", (-1.55, 0.6, 1.16), 0.24, 1.95, m_bark, segs=10, rot=(0, math.pi / 2, 0))

    # 2. Stacked Raw Pine Logs & Freshly Cut Plank Piles (East & Front)
    for row, z in [(3, 0.26), (2, 0.66), (1, 1.06)]:
        for i in range(row):
            lx = 2.45 + (i - (row - 1) * 0.5) * 0.46
            add_cyl(f"LC_Log_{row}_{i}", (lx, 0.45, z), 0.22, 2.65, m_bark, segs=10, rot=(math.pi / 2, 0, 0))
    # Stacked fresh light planks
    for p in range(4):
        add_box(f"LC_PlankPile_{p}", (-1.95, -1.65, 0.16 + p * 0.16), (2.10, 0.88, 0.12), m_wood_lt, rot=(0, 0, 0.08 * (p % 2)))

    # 3. Chopping Stump with Embedded Axe & Lantern Post
    add_cyl("LC_Stump", (0.85, -1.65, 0.38), 0.36, 0.72, m_bark, segs=10)
    add_box("LC_AxeHandle", (0.98, -1.65, 1.02), (0.06, 0.06, 0.74), m_wood_lt, rot=(0, 0.38, 0))
    add_box("LC_AxeHead", (0.84, -1.65, 0.80), (0.24, 0.05, 0.16), m_steel, rot=(0, 0.38, 0))
    add_box("LC_Lantern", (-2.85, -0.88, 2.38), (0.22, 0.22, 0.28), m_lantern)

    export_glb("prov_lumber_camp.glb")


# ==============================================================================
# 2. STEINBRUCH & STEINMETZ-WERKHOF (prov_stone_quarry.glb)
# ==============================================================================
def build_stone_quarry():
    clear_scene()
    m_stone = gen_stone_mat("SQ_Ashlar", base_col=(0.56, 0.54, 0.50), seed=721)
    m_rock = gen_rock_mat("SQ_Rock", base_col=(0.42, 0.41, 0.40), seed=722)
    m_wood = gen_wood_mat("SQ_Oak", base_col=(0.27, 0.17, 0.10), seed=723)
    m_roof = gen_shingle_mat("SQ_Roof", base_col=(0.26, 0.28, 0.32), seed=724)
    m_iron = gen_metal_mat("SQ_Iron", seed=725)
    m_rope = gen_plaster_mat("SQ_Rope", base_col=(0.68, 0.58, 0.38), seed=726)

    # 1. Terraced Quarry Cliff Rock Wall (Back, Y = +1.5)
    add_ico("SQ_Cliff1", (-1.4, 1.8, 1.35), 1.65, m_rock, subdiv=2, scale=(1.2, 0.9, 1.1))
    add_ico("SQ_Cliff2", (0.3, 2.0, 1.75), 1.85, m_rock, subdiv=2, scale=(1.1, 0.85, 1.25))
    add_ico("SQ_Cliff3", (1.9, 1.6, 1.15), 1.40, m_rock, subdiv=2, scale=(1.15, 0.9, 0.95))
    add_box("SQ_CutFace", (0.2, 0.95, 0.85), (2.4, 1.0, 1.65), m_stone)

    # 2. Tall Wooden A-Frame Derrick Crane with Hanging Ashlar Block (Center)
    add_box("SQ_CraneMast", (-0.1, -0.35, 2.25), (0.24, 0.24, 4.45), m_wood)
    add_box("SQ_CraneStrut1", (-0.85, 0.25, 1.85), (0.16, 0.16, 3.85), m_wood, rot=(0.25, -0.32, 0))
    add_box("SQ_CraneStrut2", (0.65, 0.25, 1.85), (0.16, 0.16, 3.85), m_wood, rot=(0.25, 0.32, 0))
    add_box("SQ_CraneBoom", (-0.1, -1.35, 3.72), (0.18, 2.85, 0.18), m_wood, rot=(0.28, 0, 0))
    add_cyl("SQ_Pulley", (-0.1, -2.25, 3.25), 0.18, 0.10, m_iron, segs=12, rot=(0, math.pi / 2, 0))
    add_cyl("SQ_Rope", (-0.1, -2.25, 2.30), 0.03, 1.85, m_rope, segs=6)
    add_box("SQ_HungBlock", (-0.1, -2.25, 1.22), (0.88, 0.68, 0.58), m_stone)
    add_box("SQ_BlockStrap", (-0.1, -2.25, 1.22), (0.94, 0.14, 0.64), m_iron)

    # 3. Stonecutter's Covered Shelter & Dressed Ashlar Stacks (West & East)
    add_box("SQ_HutBack", (-2.45, -0.25, 1.15), (0.16, 2.20, 2.15), m_wood)
    for py in (-1.25, 0.75):
        add_box(f"SQ_HutPost_{py}", (-1.25, py, 1.15), (0.14, 0.14, 2.15), m_wood)
    add_box("SQ_HutRoof", (-1.85, -0.25, 2.38), (1.75, 2.55, 0.14), m_roof, rot=(0, 0.24, 0))
    add_box("SQ_WorkBlock", (-1.85, -0.35, 0.62), (0.92, 1.35, 0.78), m_stone)
    # Stacked dressed stone blocks ready for transport
    for bx, by, bz in [(2.15, -0.95, 0.30), (2.15, -1.75, 0.30), (2.15, -1.35, 0.86)]:
        add_box(f"SQ_Stack_{bx}_{by}_{bz}", (bx, by, bz), (0.95, 0.68, 0.52), m_stone)

    export_glb("prov_stone_quarry.glb")


# ==============================================================================
# 3. ERZSTOLLEN & KÖHLEREI (prov_ore_mine.glb)
# ==============================================================================
def build_ore_mine():
    clear_scene()
    m_rock = gen_rock_mat("OM_Rock", base_col=(0.34, 0.33, 0.35), seed=731)
    m_wood = gen_wood_mat("OM_Timber", base_col=(0.25, 0.16, 0.09), seed=732)
    m_iron = gen_metal_mat("OM_Iron", seed=733)
    m_coal = gen_rock_mat("OM_Coal", base_col=(0.14, 0.13, 0.14), seed=734)
    m_dark = make_emissive_mat("OM_Tunnel", (0.04, 0.03, 0.05), strength=0.0, rough=1.0)
    m_ore = make_emissive_mat("OM_OreGlow", (1.0, 0.52, 0.14), strength=2.6, rough=0.35)
    m_lantern = make_emissive_mat("OM_Lantern", (1.0, 0.82, 0.42), strength=3.4)

    # 1. Rocky Hillside Mound & Timber-Framed Mine Portal (Back-left)
    add_ico("OM_Hill1", (-0.7, 1.45, 1.45), 2.15, m_rock, subdiv=2, scale=(1.25, 0.95, 0.92))
    add_ico("OM_Hill2", (-2.1, 1.05, 0.95), 1.35, m_rock, subdiv=2, scale=(1.0, 1.0, 0.85))
    # Dark tunnel opening
    add_box("OM_TunnelVoid", (-0.7, 0.25, 1.15), (1.75, 0.85, 2.05), m_dark)
    # Heavy mine portal timber frames
    for py in (-0.35, 0.18):
        add_box(f"OM_PostL_{py}", (-1.65, py, 1.18), (0.24, 0.24, 2.32), m_wood)
        add_box(f"OM_PostR_{py}", (0.25, py, 1.18), (0.24, 0.24, 2.32), m_wood)
        add_box(f"OM_Lintel_{py}", (-0.70, py, 2.36), (2.28, 0.28, 0.24), m_wood)
    add_box("OM_PortalRoof", (-0.70, -0.08, 2.54), (2.40, 0.92, 0.12), m_wood)
    add_box("OM_MineLantern", (0.25, -0.52, 1.95), (0.20, 0.20, 0.26), m_lantern)

    # 2. Iron Mine Rails & Loaded Ore Minecart (emerging from portal to front)
    for rx in (-1.06, -0.34):
        add_box(f"OM_Rail_{rx}", (rx, -1.25, 0.06), (0.07, 3.25, 0.07), m_iron)
    for ty in (-2.6, -2.0, -1.4, -0.8, -0.2):
        add_box(f"OM_Tie_{ty}", (-0.70, ty, 0.03), (1.05, 0.12, 0.05), m_wood)
    # Minecart body, wheels & glowing iron/ember ore heap
    add_box("OM_CartBody", (-0.70, -1.55, 0.62), (0.95, 1.35, 0.68), m_iron)
    for wx in (-1.12, -0.28):
        for wy in (-1.95, -1.15):
            add_cyl(f"OM_Wheel_{wx}_{wy}", (wx, wy, 0.24), 0.18, 0.08, m_iron, segs=12, rot=(0, math.pi / 2, 0))
    add_ico("OM_OreHeap1", (-0.70, -1.55, 1.02), 0.38, m_rock, subdiv=1, scale=(1.0, 1.3, 0.6))
    for ox, oy in [(-0.85, -1.72), (-0.52, -1.42), (-0.72, -1.30)]:
        add_ico(f"OM_OreVein_{ox}", (ox, oy, 1.15), 0.13, m_ore, subdiv=1)

    # 3. Conical Charcoal Kiln ("Kohlenmeiler") with Glowing Ember Vents (East side, X = +2.1)
    add_cone("OM_Kiln", (2.15, -0.15, 0.98), 1.35, 0.28, 1.90, m_coal, segs=14)
    add_cyl("OM_KilnFlue", (2.15, -0.15, 2.02), 0.22, 0.35, m_coal, segs=10)
    for ang in (0.4, 1.8, 3.2, 4.7):
        vx = 2.15 + math.cos(ang) * 1.18
        vy = -0.15 + math.sin(ang) * 1.18
        add_ico(f"OM_Vent_{ang:.1f}", (vx, vy, 0.34), 0.14, m_ore, subdiv=1)
    # Stacked firewood logs beside kiln
    for i in range(4):
        add_cyl(f"OM_FuelLog_{i}", (1.65 + i * 0.26, -1.85, 0.16), 0.12, 1.15, m_wood, segs=8, rot=(math.pi / 2, 0, 0.2))

    export_glb("prov_ore_mine.glb")


# ==============================================================================
# 4. GERBEREI & WEBEREI (prov_tannery_weaver.glb)
# ==============================================================================
def build_tannery_weaver():
    clear_scene()
    m_stone = gen_stone_mat("TW_Stone", base_col=(0.48, 0.45, 0.40), seed=741)
    m_plaster = gen_plaster_mat("TW_Plaster", base_col=(0.80, 0.74, 0.64), seed=742)
    m_wood = gen_wood_mat("TW_Oak", base_col=(0.27, 0.17, 0.10), seed=743)
    m_wood_lt = gen_wood_mat("TW_Plank", base_col=(0.46, 0.31, 0.18), seed=744)
    m_roof = gen_shingle_mat("TW_Roof", base_col=(0.36, 0.23, 0.18), seed=745)
    m_leather = gen_plaster_mat("TW_Leather", base_col=(0.56, 0.34, 0.18), seed=746)
    m_crimson = gen_plaster_mat("TW_Crimson", base_col=(0.58, 0.12, 0.13), seed=747)
    m_azure = gen_plaster_mat("TW_Azure", base_col=(0.14, 0.32, 0.56), seed=748)
    m_win = make_emissive_mat("TW_Window", (1.0, 0.84, 0.46), strength=3.0)

    # 1. Half-Timbered Artisan Workshop (Back-left)
    add_box("TW_Base", (-0.85, 1.05, 0.48), (3.9, 2.7, 0.78), m_stone)
    add_box("TW_Walls", (-0.85, 1.05, 1.68), (3.8, 2.6, 1.62), m_plaster)
    for px in (-2.72, -0.85, 1.02):
        add_box(f"TW_Post_{px}", (px, -0.25, 1.38), (0.18, 0.18, 2.48), m_wood)
    add_box("TW_Door", (-1.55, -0.28, 1.08), (0.96, 0.12, 1.82), m_wood_lt)
    add_box("TW_Win", (0.15, -0.28, 1.65), (0.76, 0.12, 0.68), m_win)
    ang = math.atan2(1.42, 1.62)
    rlen = math.hypot(1.62, 1.42) + 0.46
    add_box("TW_RoofF", (-0.85, 0.22, 3.06), (4.35, rlen, 0.16), m_roof, rot=(ang, 0, 0))
    add_box("TW_RoofB", (-0.85, 1.88, 3.06), (4.35, rlen, 0.16), m_roof, rot=(-ang, 0, 0))
    add_box("TW_Ridge", (-0.85, 1.05, 3.86), (4.45, 0.22, 0.20), m_wood)

    # 2. Twin Outdoor Leather-Stretching Drying Racks (Front-left)
    for rx in (-2.15, -0.65):
        add_box(f"TW_FrameL_{rx}", (rx - 0.48, -1.65, 0.92), (0.10, 0.10, 1.68), m_wood, rot=(0.18, 0, 0))
        add_box(f"TW_FrameR_{rx}", (rx + 0.48, -1.65, 0.92), (0.10, 0.10, 1.68), m_wood, rot=(0.18, 0, 0))
        add_box(f"TW_FrameT_{rx}", (rx, -1.80, 1.68), (1.12, 0.10, 0.10), m_wood)
        add_box(f"TW_FrameB_{rx}", (rx, -1.52, 0.34), (1.12, 0.10, 0.10), m_wood)
        add_box(f"TW_Hide_{rx}", (rx, -1.66, 1.02), (0.82, 0.05, 1.12), m_leather, rot=(0.18, 0, 0))

    # 3. Covered Weaving Loom & Twin Crimson/Azure Dye Vats (East side, X = +2.15)
    add_box("TW_PorchRoof", (2.15, 0.45, 2.42), (2.25, 2.85, 0.12), m_roof, rot=(0, 0.20, 0))
    for px in (1.25, 3.05):
        for py in (-0.85, 1.75):
            add_box(f"TW_PPost_{px}_{py}", (px, py, 1.20), (0.14, 0.14, 2.35), m_wood)
    # Wooden Dye Vats (Crimson & Azure)
    add_cyl("TW_Vat1", (1.85, -1.55, 0.46), 0.46, 0.78, m_wood, segs=12)
    add_cyl("TW_Dye1", (1.85, -1.55, 0.80), 0.40, 0.06, m_crimson, segs=12)
    add_cyl("TW_Vat2", (2.88, -1.55, 0.46), 0.46, 0.78, m_wood, segs=12)
    add_cyl("TW_Dye2", (2.88, -1.55, 0.80), 0.40, 0.06, m_azure, segs=12)
    # Upright Wooden Weaving Loom with Woven Crimson Cloth
    add_box("TW_LoomL", (1.65, 0.65, 1.05), (0.12, 0.12, 1.95), m_wood_lt)
    add_box("TW_LoomR", (2.65, 0.65, 1.05), (0.12, 0.12, 1.95), m_wood_lt)
    add_box("TW_LoomTop", (2.15, 0.65, 1.96), (1.18, 0.14, 0.12), m_wood)
    add_box("TW_LoomCloth", (2.15, 0.65, 1.15), (0.86, 0.05, 1.35), m_crimson)
    # Rolled bolts of dyed fabric on bench
    add_cyl("TW_Bolt1", (2.15, -0.35, 0.56), 0.16, 0.92, m_azure, segs=10, rot=(0, math.pi / 2, 0))
    add_cyl("TW_Bolt2", (2.15, -0.15, 0.84), 0.16, 0.92, m_crimson, segs=10, rot=(0, math.pi / 2, 0))

    export_glb("prov_tannery_weaver.glb")


if __name__ == "__main__":
    build_lumber_camp()
    build_stone_quarry()
    build_ore_mine()
    build_tannery_weaver()
    print("[DONE] Category 2 (Resources & Industry — 4 buildings) generated.")
