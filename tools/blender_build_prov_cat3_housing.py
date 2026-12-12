"""
Emberwild — Blender 4.2.3 LTS Wendelauen Provinz-Gebäude: Kategorie 3 (Wohnraum & Weiler-Leben)
Erzeugt alle 5 PBR-texturierten GLBs in einem Durchlauf:
  1. prov_settler_cottage.glb   – Siedler-Kate (Klein): Fachwerk-Kate, Kamin, kleines Gemüsebeet & Holzzaun
  2. prov_artisan_homestead.glb – Handwerker-Hof (Mittel): Zweistöckiges Fachwerkhaus mit Überhang & Holzschuppen
  3. prov_manor_house.glb       – Gutshaus / Herrenhaus (Groß): Repräsentatives Steinsockel-Herrenhaus mit Erker
  4. prov_roadside_inn.glb      – Weiler-Rasthaus „Am Wegkreuz“: Zweistöckiges Gasthaus, Veranda, Wirtshausschild & Fässer
  5. prov_village_well.glb      – Dorfbrunnen & Waschplatz: Überdachter Steinbrunnen, Seilwinde, Waschtröge & Wäscheleine
"""
import math
import os
import tempfile
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)
_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_prov_cat3_")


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


def make_emissive_mat(name, color, strength=3.2, rough=0.22):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Emission Color"].default_value = (*color, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def gen_stone_mat(name, base_col=(0.49, 0.46, 0.42), mortar_col=(0.23, 0.21, 0.20), rows=7, cols=4, seed=801):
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


def gen_wood_mat(name, base_col=(0.28, 0.18, 0.10), seed=802):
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


def gen_plaster_mat(name, base_col=(0.81, 0.76, 0.66), seed=803):
    S = 512
    n1 = _fbm(S, 8, 4, seed)
    n2 = _fbm(S, 24, 3, seed + 11)
    shade = 0.88 + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.08
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(0.84 + (n2 - 0.5) * 0.12, 0.70, 0.95)
    return make_pbr_mat(name, col, 0.5 + (n1 - 0.5) * 0.35, rmap, metallic=0.0, normal_strength=1.4)


def gen_shingle_mat(name, base_col=(0.38, 0.23, 0.17), seed=804):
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


def gen_foliage_mat(name, base_col=(0.20, 0.45, 0.19), seed=805):
    S = 512
    n1 = _fbm(S, 14, 4, seed)
    n2 = _fbm(S, 32, 3, seed + 5)
    shade = 0.74 + 0.40 * n1 + (n2 - 0.5) * 0.16
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(0.80 + (n2 - 0.5) * 0.14, 0.60, 0.96)
    return make_pbr_mat(name, col, n1 * 0.6 + n2 * 0.4, rmap, metallic=0.0, normal_strength=2.2)


def gen_metal_mat(name, base_col=(0.25, 0.26, 0.29), metallic=0.86, rough=0.38, seed=806):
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
# 1. SIEDLER-KATE (prov_settler_cottage.glb)
# ==============================================================================
def build_settler_cottage():
    clear_scene()
    m_stone = gen_stone_mat("SC_Stone", seed=811)
    m_plaster = gen_plaster_mat("SC_Plaster", seed=812)
    m_wood = gen_wood_mat("SC_Oak", seed=813)
    m_roof = gen_shingle_mat("SC_Thatch", base_col=(0.56, 0.44, 0.24), seed=814)
    m_leaf = gen_foliage_mat("SC_Leaf", seed=815)
    m_soil = gen_foliage_mat("SC_Soil", base_col=(0.24, 0.16, 0.09), seed=816)
    m_win = make_emissive_mat("SC_Window", (1.0, 0.84, 0.46), strength=3.0)

    # Cozy 1-story cottage
    add_box("SC_Base", (0, 0.4, 0.42), (3.6, 3.0, 0.72), m_stone)
    add_box("SC_Walls", (0, 0.4, 1.58), (3.5, 2.9, 1.65), m_plaster)
    for px in (-1.74, 0.0, 1.74):
        add_box(f"SC_PostF_{px}", (px, -1.06, 1.32), (0.16, 0.16, 2.25), m_wood)
        add_box(f"SC_PostB_{px}", (px, 1.86, 1.32), (0.16, 0.16, 2.25), m_wood)
    add_box("SC_Door", (-0.65, -1.08, 1.05), (0.86, 0.10, 1.75), m_wood)
    add_box("SC_WinF", (0.82, -1.08, 1.55), (0.72, 0.10, 0.68), m_win)
    add_box("SC_WinS", (1.78, 0.4, 1.55), (0.10, 0.72, 0.68), m_win)
    # Pitched thatched roof & stone chimney
    ang = math.atan2(1.55, 1.72)
    rlen = math.hypot(1.72, 1.55) + 0.48
    add_box("SC_RoofF", (0, -0.45, 3.08), (4.15, rlen, 0.20), m_roof, rot=(ang, 0, 0))
    add_box("SC_RoofB", (0, 1.25, 3.08), (4.15, rlen, 0.20), m_roof, rot=(-ang, 0, 0))
    add_box("SC_Ridge", (0, 0.4, 3.92), (4.25, 0.24, 0.22), m_wood)
    for sx in (-1.72, 1.72):
        add_box(f"SC_Gable1_{sx}", (sx, 0.4, 2.86), (0.20, 2.40, 0.72), m_plaster)
        add_box(f"SC_Gable2_{sx}", (sx, 0.4, 3.48), (0.20, 1.25, 0.56), m_plaster)
    add_box("SC_Chimney", (1.15, 1.25, 3.85), (0.58, 0.58, 1.75), m_stone)

    # Small front vegetable garden bed & rustic fence
    add_box("SC_Garden", (0.75, -1.95, 0.12), (1.75, 0.95, 0.20), m_soil)
    for gx in (0.15, 0.55, 0.95, 1.35):
        add_ico(f"SC_Veg_{gx}", (gx, -1.95, 0.34), 0.20, m_leaf, subdiv=1)
    add_box("SC_Fence", (0.75, -2.48, 0.42), (1.85, 0.08, 0.12), m_wood)
    for fx in (-0.15, 0.75, 1.65):
        add_box(f"SC_FPost_{fx}", (fx, -2.48, 0.38), (0.10, 0.10, 0.72), m_wood)

    export_glb("prov_settler_cottage.glb")


# ==============================================================================
# 2. HANDWERKER-HOF (prov_artisan_homestead.glb)
# ==============================================================================
def build_artisan_homestead():
    clear_scene()
    m_stone = gen_stone_mat("AH_Stone", seed=821)
    m_plaster = gen_plaster_mat("AH_Plaster", base_col=(0.82, 0.77, 0.67), seed=822)
    m_wood = gen_wood_mat("AH_Oak", base_col=(0.25, 0.16, 0.09), seed=823)
    m_wood_lt = gen_wood_mat("AH_Plank", base_col=(0.44, 0.30, 0.17), seed=824)
    m_roof = gen_shingle_mat("AH_Roof", base_col=(0.44, 0.23, 0.16), seed=825)
    m_win = make_emissive_mat("AH_Window", (1.0, 0.84, 0.46), strength=3.0)

    # Ground floor (stone + plaster)
    add_box("AH_GFloor", (-0.55, 0.35, 1.15), (4.0, 3.4, 2.25), m_stone)
    add_box("AH_Door", (-0.55, -1.38, 1.08), (1.02, 0.12, 1.85), m_wood_lt)
    add_box("AH_GWin", (-1.85, -1.38, 1.48), (0.74, 0.10, 0.68), m_win)
    # Overhanging 2nd floor (Fachwerk Jetty!)
    add_box("AH_UFloor", (-0.55, 0.35, 3.25), (4.45, 3.85, 2.00), m_plaster)
    for px in (-2.75, -1.35, 0.25, 1.65):
        add_box(f"AH_UPostF_{px}", (px, -1.58, 3.25), (0.16, 0.16, 2.02), m_wood)
        add_box(f"AH_UPostB_{px}", (px, 2.28, 3.25), (0.16, 0.16, 2.02), m_wood)
    add_box("AH_JettyBeam", (-0.55, -1.58, 2.30), (4.55, 0.22, 0.22), m_wood)
    for wx in (-1.95, -0.55, 0.85):
        add_box(f"AH_UWin_{wx}", (wx, -1.59, 3.30), (0.66, 0.10, 0.72), m_win)
    # Steep tiled roof + dormer
    ang = math.atan2(1.95, 2.15)
    rlen = math.hypot(2.15, 1.95) + 0.55
    add_box("AH_RoofF", (-0.55, -0.68, 5.18), (4.95, rlen, 0.18), m_roof, rot=(ang, 0, 0))
    add_box("AH_RoofB", (-0.55, 1.38, 5.18), (4.95, rlen, 0.18), m_roof, rot=(-ang, 0, 0))
    add_box("AH_Ridge", (-0.55, 0.35, 6.22), (5.05, 0.24, 0.22), m_wood)
    for sx in (-2.74, 1.64):
        add_box(f"AH_Gable1_{sx}", (sx, 0.35, 4.78), (0.20, 3.20, 0.92), m_plaster)
        add_box(f"AH_Gable2_{sx}", (sx, 0.35, 5.56), (0.20, 1.65, 0.72), m_plaster)
    add_box("AH_Chimney", (-2.05, 1.55, 6.05), (0.62, 0.62, 1.85), m_stone)

    # Attached Timber Workshop Shed on East Side (X = +2.35)
    add_box("AH_ShedRoof", (2.35, 0.35, 2.46), (2.05, 3.15, 0.12), m_roof, rot=(0, 0.28, 0))
    for py in (-1.05, 1.75):
        add_box(f"AH_ShedPost_{py}", (3.22, py, 1.15), (0.15, 0.15, 2.20), m_wood)
    add_box("AH_Bench", (2.45, 0.25, 0.82), (0.95, 1.85, 0.12), m_wood_lt)
    add_cyl("AH_Barrel1", (2.55, -1.15, 0.44), 0.28, 0.78, m_wood, segs=10)
    add_box("AH_Crate1", (1.95, -1.25, 0.36), (0.62, 0.62, 0.62), m_wood_lt)

    export_glb("prov_artisan_homestead.glb")


# ==============================================================================
# 3. GUTSHAUS / HERRENHAUS (prov_manor_house.glb)
# ==============================================================================
def build_manor_house():
    clear_scene()
    m_stone = gen_stone_mat("MH_Stone", base_col=(0.56, 0.53, 0.48), seed=831)
    m_plaster = gen_plaster_mat("MH_Plaster", base_col=(0.86, 0.82, 0.73), seed=832)
    m_wood = gen_wood_mat("MH_Oak", base_col=(0.24, 0.15, 0.09), seed=833)
    m_roof = gen_shingle_mat("MH_Slate", base_col=(0.22, 0.25, 0.32), seed=834)
    m_gold = gen_metal_mat("MH_Bronze", base_col=(0.78, 0.60, 0.26), metallic=0.86, rough=0.28, seed=835)
    m_leaf = gen_foliage_mat("MH_Leaf", seed=836)
    m_win = make_emissive_mat("MH_Window", (1.0, 0.86, 0.50), strength=3.2)

    # Grand 2-Story Manor Core (6.4m wide x 4.4m deep)
    add_box("MH_Plinth", (0, 0.35, 0.30), (6.7, 4.7, 0.55), m_stone)
    add_box("MH_Floor1", (0, 0.35, 1.72), (6.4, 4.4, 2.30), m_stone)
    add_box("MH_Floor2", (0, 0.35, 3.92), (6.5, 4.5, 2.15), m_plaster)
    add_box("MH_Belt", (0, 0.35, 2.86), (6.65, 4.65, 0.18), m_stone)
    # Corner timber pilasters
    for px in (-3.22, -1.1, 1.1, 3.22):
        add_box(f"MH_PilF_{px}", (px, -1.90, 3.92), (0.18, 0.18, 2.16), m_wood)
        add_box(f"MH_PilB_{px}", (px, 2.60, 3.92), (0.18, 0.18, 2.16), m_wood)
    # Ornate Front Entrance Steps & Archway + Twin Glowing Lanterns
    add_box("MH_Steps", (0, -2.25, 0.22), (2.25, 0.85, 0.38), m_stone)
    add_box("MH_DoorFrame", (0, -1.88, 1.55), (1.58, 0.24, 2.35), m_stone)
    add_box("MH_Door", (0, -1.84, 1.48), (1.28, 0.14, 2.18), m_wood)
    for lx in (-0.98, 0.98):
        add_box(f"MH_Lantern_{lx}", (lx, -2.02, 2.25), (0.20, 0.20, 0.28), m_win)
    # Projecting Bay Window (Erker) on Upper Center
    add_box("MH_Erker", (0, -2.18, 4.02), (2.05, 0.72, 1.85), m_plaster)
    add_box("MH_ErkerWin", (0, -2.55, 4.05), (1.45, 0.08, 1.12), m_win)
    add_cone("MH_ErkerRoof", (0, -2.18, 5.42), 1.35, 0.10, 1.05, m_roof, segs=4, rot=(0, 0, math.pi / 4))
    # Flanking Windows
    for wx in (-2.15, 2.15):
        add_box(f"MH_W1_{wx}", (wx, -1.86, 1.75), (0.88, 0.10, 0.96), m_win)
        add_box(f"MH_W2_{wx}", (wx, -1.91, 4.00), (0.88, 0.10, 0.96), m_win)
    # Grand Steep Slate Roof + Twin Chimneys + Bronze Finials
    ang = math.atan2(2.35, 2.45)
    rlen = math.hypot(2.45, 2.35) + 0.55
    add_box("MH_RoofF", (0, -0.82, 6.12), (7.10, rlen, 0.18), m_roof, rot=(ang, 0, 0))
    add_box("MH_RoofB", (0, 1.52, 6.12), (7.10, rlen, 0.18), m_roof, rot=(-ang, 0, 0))
    add_box("MH_Ridge", (0, 0.35, 7.36), (7.25, 0.26, 0.24), m_gold)
    for sx in (-3.22, 3.22):
        add_box(f"MH_Gable1_{sx}", (sx, 0.35, 5.65), (0.22, 3.65, 1.15), m_plaster)
        add_box(f"MH_Gable2_{sx}", (sx, 0.35, 6.58), (0.22, 1.85, 0.85), m_plaster)
    add_box("MH_Chim1", (-2.35, 1.75, 7.15), (0.68, 0.68, 2.15), m_stone)
    add_box("MH_Chim2", (2.35, 1.75, 7.15), (0.68, 0.68, 2.15), m_stone)
    # Twin Stone Planters flanking steps
    for fx in (-1.75, 1.75):
        add_box(f"MH_Planter_{fx}", (fx, -2.35, 0.38), (0.82, 0.58, 0.48), m_stone)
        add_ico(f"MH_Bush_{fx}", (fx, -2.35, 0.78), 0.34, m_leaf, subdiv=2)

    export_glb("prov_manor_house.glb")


# ==============================================================================
# 4. WEILER-RASTHAUS „AM WEGKREUZ“ (prov_roadside_inn.glb)
# ==============================================================================
def build_roadside_inn():
    clear_scene()
    m_stone = gen_stone_mat("RI_Stone", seed=841)
    m_plaster = gen_plaster_mat("RI_Plaster", base_col=(0.82, 0.75, 0.62), seed=842)
    m_wood = gen_wood_mat("RI_Oak", base_col=(0.27, 0.17, 0.10), seed=843)
    m_wood_lt = gen_wood_mat("RI_Plank", base_col=(0.46, 0.31, 0.17), seed=844)
    m_roof = gen_shingle_mat("RI_Roof", base_col=(0.48, 0.22, 0.15), seed=845)
    m_gold = gen_metal_mat("RI_Gold", base_col=(0.86, 0.66, 0.24), metallic=0.88, rough=0.26, seed=846)
    m_iron = gen_metal_mat("RI_Iron", seed=847)
    m_win = make_emissive_mat("RI_Window", (1.0, 0.82, 0.40), strength=3.4)

    # 2-Story Inn Main Body
    add_box("RI_Floor1", (0, 0.85, 1.15), (5.6, 3.6, 2.25), m_stone)
    add_box("RI_Floor2", (0, 0.85, 3.25), (5.85, 3.85, 1.95), m_plaster)
    for px in (-2.90, -0.95, 0.95, 2.90):
        add_box(f"RI_Post_{px}", (px, -1.08, 3.25), (0.18, 0.18, 1.98), m_wood)
    add_box("RI_Door", (0, -0.96, 1.12), (1.18, 0.14, 1.95), m_wood_lt)
    for wx in (-1.85, 1.85):
        add_box(f"RI_W1_{wx}", (wx, -0.96, 1.48), (0.96, 0.10, 0.76), m_win)
        add_box(f"RI_W2_{wx}", (wx, -1.09, 3.30), (0.86, 0.10, 0.78), m_win)
    add_box("RI_W2C", (0, -1.09, 3.30), (0.86, 0.10, 0.78), m_win)
    # Steep Roof & Chimney
    ang = math.atan2(2.05, 2.15)
    rlen = math.hypot(2.15, 2.05) + 0.55
    add_box("RI_RoofF", (0, -0.20, 5.22), (6.40, rlen, 0.18), m_roof, rot=(ang, 0, 0))
    add_box("RI_RoofB", (0, 1.90, 5.22), (6.40, rlen, 0.18), m_roof, rot=(-ang, 0, 0))
    add_box("RI_Ridge", (0, 0.85, 6.32), (6.50, 0.24, 0.22), m_wood)
    for sx in (-2.90, 2.90):
        add_box(f"RI_Gable1_{sx}", (sx, 0.85, 4.82), (0.22, 3.20, 0.95), m_plaster)
        add_box(f"RI_Gable2_{sx}", (sx, 0.85, 5.62), (0.22, 1.65, 0.72), m_plaster)
    add_box("RI_Chimney", (2.15, 1.95, 6.15), (0.64, 0.64, 1.95), m_stone)

    # Covered Front Drinking Veranda with Tables, Benches, Ale Barrels & Hanging Inn Sign!
    add_box("RI_VerandaDeck", (0, -1.85, 0.10), (5.8, 1.85, 0.20), m_wood)
    add_box("RI_VerandaRoof", (0, -1.82, 2.52), (5.95, 2.05, 0.12), m_roof, rot=(0.24, 0, 0))
    for px in (-2.75, -0.95, 0.95, 2.75):
        add_box(f"RI_VPost_{px}", (px, -2.65, 1.28), (0.16, 0.16, 2.30), m_wood)
    # Hanging Golden Mug Inn Sign
    add_box("RI_SignArm", (1.05, -3.02, 2.35), (0.08, 0.72, 0.08), m_iron)
    add_box("RI_SignBoard", (1.05, -3.22, 1.95), (0.76, 0.08, 0.56), m_wood)
    add_cyl("RI_SignMug", (1.05, -3.26, 1.95), 0.16, 0.30, m_gold, segs=10)
    # Outdoor Tavern Table & Benches + Stacked Beer Casks
    add_box("RI_Table", (-1.85, -1.85, 0.76), (1.35, 0.72, 0.10), m_wood_lt)
    add_box("RI_Bench1", (-1.85, -2.35, 0.44), (1.30, 0.28, 0.08), m_wood)
    add_box("RI_Bench2", (-1.85, -1.35, 0.44), (1.30, 0.28, 0.08), m_wood)
    for bx in (1.75, 2.35):
        add_cyl(f"RI_Cask_{bx}", (bx, -1.65, 0.52), 0.28, 0.76, m_wood, segs=10)
    add_box("RI_Lantern", (-0.95, -2.65, 2.15), (0.22, 0.22, 0.28), m_win)

    export_glb("prov_roadside_inn.glb")


# ==============================================================================
# 5. DORFBRUNNEN & WASCHPLATZ (prov_village_well.glb)
# ==============================================================================
def build_village_well():
    clear_scene()
    m_stone = gen_stone_mat("VW_Stone", base_col=(0.52, 0.50, 0.46), seed=851)
    m_wood = gen_wood_mat("VW_Oak", seed=852)
    m_wood_lt = gen_wood_mat("VW_Plank", base_col=(0.46, 0.32, 0.18), seed=853)
    m_roof = gen_shingle_mat("VW_Roof", base_col=(0.32, 0.25, 0.20), seed=854)
    m_iron = gen_metal_mat("VW_Iron", seed=855)
    m_water = make_emissive_mat("VW_Water", (0.24, 0.62, 0.82), strength=0.35, rough=0.08)
    m_linen = gen_plaster_mat("VW_Linen", base_col=(0.90, 0.87, 0.80), seed=856)
    m_cloth = gen_plaster_mat("VW_Cloth", base_col=(0.24, 0.44, 0.64), seed=857)

    # 1. Circular Cobble Pad & Dressed Stone Well
    add_cyl("VW_Pad", (0, 0, 0.08), 2.55, 0.16, m_stone, segs=16)
    add_cyl("VW_WellWall", (0, 0.2, 0.55), 0.96, 0.95, m_stone, segs=14)
    add_cyl("VW_WellWater", (0, 0.2, 0.86), 0.78, 0.06, m_water, segs=14)
    for sx in (-0.92, 0.92):
        add_box(f"VW_Post_{sx}", (sx, 0.2, 1.55), (0.15, 0.15, 2.35), m_wood)
    add_cyl("VW_Windlass", (0, 0.2, 1.85), 0.08, 1.85, m_wood_lt, segs=10, rot=(0, math.pi / 2, 0))
    add_cyl("VW_Bucket", (0, 0.2, 1.25), 0.18, 0.30, m_wood_lt, segs=10)
    add_box("VW_RoofF", (0, -0.35, 2.92), (2.35, 1.35, 0.12), m_roof, rot=(0.48, 0, 0))
    add_box("VW_RoofB", (0, 0.75, 2.92), (2.35, 1.35, 0.12), m_roof, rot=(-0.48, 0, 0))
    add_box("VW_Ridge", (0, 0.2, 3.22), (2.42, 0.16, 0.16), m_wood)

    # 2. Twin Stone Washing Troughs with Clear Water & Wooden Buckets
    for tx in (-1.65, 1.65):
        add_box(f"VW_Trough_{tx}", (tx, -0.55, 0.42), (1.15, 0.68, 0.56), m_stone)
        add_box(f"VW_TWater_{tx}", (tx, -0.55, 0.66), (0.98, 0.52, 0.05), m_water)
    add_cyl("VW_Tub", (1.45, -1.45, 0.30), 0.34, 0.42, m_wood_lt, segs=12)

    # 3. Drying Laundry Line behind the Well
    for lx in (-1.85, 1.85):
        add_cyl(f"VW_LinePost_{lx}", (lx, 1.65, 1.15), 0.06, 2.15, m_wood, segs=8)
    add_cyl("VW_Rope", (0, 1.65, 2.05), 0.015, 3.72, m_iron, segs=6, rot=(0, math.pi / 2, 0))
    add_box("VW_Sheet1", (-0.95, 1.65, 1.55), (0.72, 0.04, 0.92), m_linen)
    add_box("VW_Sheet2", (0.05, 1.65, 1.62), (0.64, 0.04, 0.78), m_cloth)
    add_box("VW_Sheet3", (1.02, 1.65, 1.58), (0.68, 0.04, 0.86), m_linen)

    export_glb("prov_village_well.glb")


if __name__ == "__main__":
    build_settler_cottage()
    build_artisan_homestead()
    build_manor_house()
    build_roadside_inn()
    build_village_well()
    print("[DONE] Category 3 (Housing & Village Life — 5 buildings) generated.")
