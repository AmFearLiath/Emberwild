"""
Emberwild — Blender 4.2.3 LTS Wendelauen Provinz-Gebäude: Kategorie 4 (Tierzucht, Gestüt & Bestiarium-Außenstellen)
Erzeugt alle 4 PBR-texturierten GLBs in einem Durchlauf (mit ausgewogener, dezenter Emission ohne Bloom-Überstrahlung):
  1. prov_mount_paddock_lg.glb  – Große Reittier- & Pferdekoppel (Unterstand, Koppelzaun, Sprunghindernis, Tränke)
  2. prov_bestiary_outpost.glb  – Wildtier-Forschungsstation (Beobachtungsturm, Proben-Labor, Glaskolben, Futterstelle)
  3. prov_livestock_pasture.glb – Schaf- & Rinderweide mit Hirtenhütte (Hirtenhütte, Futterraufe, Weidezaun, Heu)
  4. prov_falconry_tower.glb    – Falknerei & Späher-Voliere (Turm-Voliere, Sitzstangen, Späherbanner, Falkner-Block)
"""
import math
import os
import tempfile
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)
_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_prov_cat4_")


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


def make_emissive_mat(name, color, strength=1.15, rough=0.25):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Emission Color"].default_value = (*color, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def gen_stone_mat(name, base_col=(0.49, 0.46, 0.42), mortar_col=(0.23, 0.21, 0.20), rows=7, cols=4, seed=901):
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


def gen_wood_mat(name, base_col=(0.28, 0.18, 0.10), seed=902):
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


def gen_plaster_mat(name, base_col=(0.80, 0.75, 0.65), seed=903):
    S = 512
    n1 = _fbm(S, 8, 4, seed)
    n2 = _fbm(S, 24, 3, seed + 11)
    shade = 0.88 + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.08
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(0.84 + (n2 - 0.5) * 0.12, 0.70, 0.95)
    return make_pbr_mat(name, col, 0.5 + (n1 - 0.5) * 0.35, rmap, metallic=0.0, normal_strength=1.4)


def gen_shingle_mat(name, base_col=(0.30, 0.25, 0.20), seed=904):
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


def gen_foliage_mat(name, base_col=(0.76, 0.62, 0.26), seed=905):
    S = 512
    n1 = _fbm(S, 14, 4, seed)
    n2 = _fbm(S, 32, 3, seed + 5)
    shade = 0.74 + 0.40 * n1 + (n2 - 0.5) * 0.16
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(0.82 + (n2 - 0.5) * 0.14, 0.62, 0.96)
    return make_pbr_mat(name, col, n1 * 0.6 + n2 * 0.4, rmap, metallic=0.0, normal_strength=2.2)


def gen_metal_mat(name, base_col=(0.25, 0.26, 0.29), metallic=0.86, rough=0.38, seed=906):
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
# 1. GROSSE REITTIER- & PFERDEKOPPEL (prov_mount_paddock_lg.glb)
# ==============================================================================
def build_mount_paddock():
    clear_scene()
    m_stone = gen_stone_mat("MP_Stone", seed=911)
    m_wood = gen_wood_mat("MP_Oak", seed=912)
    m_wood_lt = gen_wood_mat("MP_Rail", base_col=(0.48, 0.34, 0.20), seed=913)
    m_roof = gen_shingle_mat("MP_Roof", base_col=(0.34, 0.24, 0.18), seed=914)
    m_hay = gen_foliage_mat("MP_Hay", base_col=(0.78, 0.64, 0.26), seed=915)
    m_water = make_emissive_mat("MP_Water", (0.22, 0.58, 0.78), strength=0.35, rough=0.10)
    m_crimson = gen_plaster_mat("MP_JumpRed", base_col=(0.64, 0.16, 0.14), seed=916)

    # 1. Covered Timber Horse Shelter along Back Edge (Y = +1.8)
    add_box("MP_BackWall", (0, 2.55, 1.25), (5.4, 0.18, 2.35), m_wood)
    for sx in (-2.65, 2.65):
        add_box(f"MP_SideWall_{sx}", (sx, 1.75, 1.25), (0.18, 1.70, 2.35), m_wood)
    for px in (-2.65, -0.88, 0.88, 2.65):
        add_box(f"MP_Post_{px}", (px, 0.90, 1.38), (0.16, 0.16, 2.55), m_wood)
    add_box("MP_Roof", (0, 1.72, 2.62), (5.85, 2.25, 0.14), m_roof, rot=(-0.22, 0, 0))
    add_box("MP_HayBed", (0, 1.85, 0.14), (4.8, 1.35, 0.18), m_hay)

    # 2. Wide Paddock Timber Fencing (open front gate in middle!)
    for sx in (-3.25, 3.25):
        for py in (-2.2, -0.6, 0.9, 2.4):
            add_box(f"MP_FPost_{sx}_{py}", (sx, py, 0.58), (0.14, 0.14, 1.15), m_wood)
        for rz in (0.45, 0.92):
            add_box(f"MP_FRail_{sx}_{rz}", (sx, 0.1, rz), (0.08, 4.75, 0.11), m_wood_lt)
    # Front fence wings with wide central riding entrance
    for sx in (-2.25, 2.25):
        for rz in (0.45, 0.92):
            add_box(f"MP_FFront_{sx}_{rz}", (sx, -2.2, rz), (2.05, 0.08, 0.11), m_wood_lt)
    for gx in (-1.22, 1.22):
        add_box(f"MP_GatePost_{gx}", (gx, -2.2, 0.72), (0.18, 0.18, 1.42), m_wood)

    # 3. Training Jump Obstacle Bar (Center), Stone Water Trough & Hay Bale
    for jx in (-0.95, 0.95):
        add_box(f"MP_JumpWing_{jx}", (jx, -0.55, 0.56), (0.16, 0.52, 1.05), m_wood)
    add_cyl("MP_JumpPole1", (0, -0.55, 0.48), 0.06, 2.05, m_wood_lt, segs=8, rot=(0, math.pi / 2, 0))
    add_cyl("MP_JumpPole2", (0, -0.55, 0.84), 0.06, 2.05, m_crimson, segs=8, rot=(0, math.pi / 2, 0))
    add_box("MP_Trough", (-2.25, 0.15, 0.36), (1.25, 0.56, 0.52), m_stone)
    add_box("MP_TWater", (-2.25, 0.15, 0.58), (1.08, 0.40, 0.05), m_water)
    add_box("MP_HayBale", (2.35, 0.25, 0.36), (0.95, 0.62, 0.52), m_hay, rot=(0, 0, 0.25))

    export_glb("prov_mount_paddock_lg.glb")


# ==============================================================================
# 2. WILDTIER-FORSCHUNGSSTATION / BESTIARIUM (prov_bestiary_outpost.glb)
# ==============================================================================
def build_bestiary_outpost():
    clear_scene()
    m_stone = gen_stone_mat("BO_Stone", seed=921)
    m_wood = gen_wood_mat("BO_Oak", seed=922)
    m_wood_lt = gen_wood_mat("BO_Plank", base_col=(0.45, 0.31, 0.18), seed=923)
    m_roof = gen_shingle_mat("BO_Roof", base_col=(0.24, 0.32, 0.26), seed=924)
    m_bronze = gen_metal_mat("BO_Bronze", base_col=(0.74, 0.56, 0.26), metallic=0.85, rough=0.30, seed=925)
    m_hay = gen_foliage_mat("BO_Hay", base_col=(0.72, 0.60, 0.28), seed=926)
    m_vial_g = make_emissive_mat("BO_VialGreen", (0.34, 0.92, 0.62), strength=1.15)
    m_vial_b = make_emissive_mat("BO_VialBlue", (0.38, 0.78, 1.0), strength=1.15)
    m_lantern = make_emissive_mat("BO_Lantern", (1.0, 0.84, 0.46), strength=1.10)

    # 1. Elevated Wooden Wildlife Observation Tower (West side, X = -1.45)
    for px in (-2.35, -0.55):
        for py in (-0.85, 0.95):
            add_box(f"BO_TPost_{px}_{py}", (px, py, 2.35), (0.18, 0.18, 4.70), m_wood)
    add_box("BO_Deck", (-1.45, 0.05, 2.85), (2.25, 2.25, 0.16), m_wood_lt)
    add_box("BO_RailF", (-1.45, -1.02, 3.35), (2.15, 0.10, 0.82), m_wood_lt)
    add_box("BO_RailB", (-1.45, 1.12, 3.35), (2.15, 0.10, 0.82), m_wood_lt)
    add_box("BO_RailW", (-2.52, 0.05, 3.35), (0.10, 2.15, 0.82), m_wood_lt)
    add_box("BO_RailE", (-0.38, 0.05, 3.35), (0.10, 2.15, 0.82), m_wood_lt)
    add_cone("BO_TRoof", (-1.45, 0.05, 5.15), 1.95, 0.10, 1.35, m_roof, segs=4, rot=(0, 0, math.pi / 4))
    # Bronze Spyglass mounted on tower railing
    add_cyl("BO_Spyglass", (-1.45, -1.15, 3.92), 0.08, 0.78, m_bronze, segs=10, rot=(math.pi / 2 + 0.15, 0, 0))

    # 2. Covered Field Research Lab & Sample Desk (East side, X = +1.45)
    add_box("BO_LabFloor", (1.45, 0.25, 0.10), (2.85, 2.65, 0.18), m_stone)
    for px in (0.15, 2.75):
        for py in (-0.95, 1.45):
            add_box(f"BO_LPost_{px}_{py}", (px, py, 1.25), (0.14, 0.14, 2.35), m_wood)
    add_box("BO_LabRoof", (1.45, 0.25, 2.52), (3.15, 2.95, 0.14), m_roof, rot=(0, 0.20, 0))
    # Sample Research Workbench with Glowing Essence Vials & Specimen Tank
    add_box("BO_Desk", (1.45, 0.65, 0.86), (2.15, 0.85, 0.10), m_wood_lt)
    add_box("BO_DeskLegL", (0.52, 0.65, 0.45), (0.12, 0.72, 0.78), m_wood)
    add_box("BO_DeskLegR", (2.38, 0.65, 0.45), (0.12, 0.72, 0.78), m_wood)
    add_cyl("BO_Tank", (0.95, 0.65, 1.22), 0.22, 0.56, m_vial_g, segs=12)
    add_cyl("BO_TankCap", (0.95, 0.65, 1.52), 0.24, 0.08, m_bronze, segs=12)
    for vx, vm in [(1.55, m_vial_b), (1.82, m_vial_g), (2.08, m_vial_b)]:
        add_cyl(f"BO_Vial_{vx}", (vx, 0.65, 1.06), 0.07, 0.28, vm, segs=8)
    add_box("BO_Lantern", (2.75, -0.95, 2.12), (0.20, 0.20, 0.26), m_lantern)

    # 3. Wildlife Feeding Station & Hay Bundle (Front)
    add_box("BO_Feeder", (1.35, -1.55, 0.36), (1.35, 0.62, 0.48), m_wood)
    add_box("BO_FeedHay", (1.35, -1.55, 0.64), (1.15, 0.48, 0.22), m_hay)

    export_glb("prov_bestiary_outpost.glb")


# ==============================================================================
# 3. SCHAF- & RINDERWEIDE MIT HIRTENHÜTTE (prov_livestock_pasture.glb)
# ==============================================================================
def build_livestock_pasture():
    clear_scene()
    m_stone = gen_stone_mat("LP_Stone", seed=931)
    m_plaster = gen_plaster_mat("LP_Plaster", seed=932)
    m_wood = gen_wood_mat("LP_Oak", seed=933)
    m_wood_lt = gen_wood_mat("LP_Rail", base_col=(0.46, 0.32, 0.18), seed=934)
    m_roof = gen_shingle_mat("LP_Thatch", base_col=(0.60, 0.48, 0.24), seed=935)
    m_hay = gen_foliage_mat("LP_Hay", base_col=(0.78, 0.64, 0.26), seed=936)
    m_wool = gen_plaster_mat("LP_Wool", base_col=(0.92, 0.89, 0.82), seed=937)
    m_win = make_emissive_mat("LP_Window", (1.0, 0.84, 0.46), strength=1.05)

    # 1. Cozy Shepherd's Hut (West-back, X = -1.65, Y = +1.15)
    add_box("LP_HutBase", (-1.65, 1.15, 0.42), (2.7, 2.5, 0.68), m_stone)
    add_box("LP_HutWall", (-1.65, 1.15, 1.48), (2.6, 2.4, 1.45), m_plaster)
    add_box("LP_HutDoor", (-1.65, -0.08, 0.98), (0.82, 0.10, 1.65), m_wood)
    add_box("LP_HutWin", (-0.32, 1.15, 1.45), (0.10, 0.64, 0.58), m_win)
    ang = math.atan2(1.25, 1.45)
    rlen = math.hypot(1.45, 1.25) + 0.45
    add_box("LP_RoofF", (-1.65, 0.48, 2.74), (3.15, rlen, 0.18), m_roof, rot=(ang, 0, 0))
    add_box("LP_RoofB", (-1.65, 1.82, 2.74), (3.15, rlen, 0.18), m_roof, rot=(-ang, 0, 0))
    add_box("LP_Ridge", (-1.65, 1.15, 3.44), (3.25, 0.20, 0.18), m_wood)

    # 2. Covered Wooden Hay Feeder Rack (East-center, X = +1.45, Y = +0.55)
    for px in (0.55, 2.35):
        add_box(f"LP_FPost_{px}", (px, 0.55, 1.10), (0.14, 0.14, 2.10), m_wood)
    add_box("LP_FRoofF", (1.45, 0.15, 2.25), (2.35, 1.15, 0.10), m_roof, rot=(0.35, 0, 0))
    add_box("LP_FRoofB", (1.45, 0.95, 2.25), (2.35, 1.15, 0.10), m_roof, rot=(-0.35, 0, 0))
    add_box("LP_FeedBox", (1.45, 0.55, 0.65), (1.75, 0.72, 0.58), m_wood_lt)
    add_box("LP_FeedHay", (1.45, 0.55, 0.98), (1.58, 0.58, 0.34), m_hay)

    # 3. Pasture Fence & Stacked Wool Bales (Front)
    for rx, ry, rw, rd in [
        (3.15, 0.0, 0.08, 4.4), (-3.15, -1.0, 0.08, 2.4), (0.0, 2.35, 6.2, 0.08),
    ]:
        for rz in (0.42, 0.84):
            add_box(f"LP_Fence_{rx}_{ry}_{rz}", (rx, ry, rz), (rw, rd, 0.10), m_wood_lt)
    for bx, by in [(-2.05, -1.45), (-1.25, -1.55)]:
        add_ico(f"LP_WoolBale_{bx}", (bx, by, 0.36), 0.38, m_wool, subdiv=2, scale=(1.1, 0.9, 0.85))
    add_cone("LP_Haystack", (2.15, -1.45, 0.78), 0.92, 0.12, 1.48, m_hay, segs=10)

    export_glb("prov_livestock_pasture.glb")


# ==============================================================================
# 4. FALKNEREI & SPÄHER-VOLIERE (prov_falconry_tower.glb)
# ==============================================================================
def build_falconry_tower():
    clear_scene()
    m_stone = gen_stone_mat("FT_Stone", seed=941)
    m_wood = gen_wood_mat("FT_Oak", seed=942)
    m_wood_lt = gen_wood_mat("FT_Perch", base_col=(0.48, 0.34, 0.20), seed=943)
    m_roof = gen_shingle_mat("FT_Slate", base_col=(0.22, 0.25, 0.31), seed=944)
    m_crimson = gen_plaster_mat("FT_Banner", base_col=(0.58, 0.12, 0.13), seed=945)
    m_bronze = gen_metal_mat("FT_Bronze", base_col=(0.78, 0.60, 0.26), metallic=0.86, rough=0.28, seed=946)
    m_lantern = make_emissive_mat("FT_Lantern", (1.0, 0.84, 0.46), strength=1.10)

    # 1. Octagonal Stone Base & Timber Aviary Belfry Tower (height 7.2m)
    add_cyl("FT_Base", (0, 0.25, 1.35), 1.45, 2.70, m_stone, segs=8)
    add_box("FT_Door", (0, -1.16, 1.05), (0.86, 0.12, 1.78), m_wood)
    add_cyl("FT_Deck", (0, 0.25, 2.76), 1.78, 0.18, m_wood, segs=8)
    # 8 Open Aviary Columns (so falcons can fly in and out!)
    for i in range(8):
        ang = i * (math.pi / 4)
        px, py = math.cos(ang) * 1.48, 0.25 + math.sin(ang) * 1.48
        add_box(f"FT_Col_{i}", (px, py, 3.92), (0.16, 0.16, 2.25), m_wood, rot=(0, 0, ang))
    # Internal Roosting Perch Bars
    add_cyl("FT_Perch1", (0, 0.25, 3.65), 0.05, 2.55, m_wood_lt, segs=8, rot=(0, math.pi / 2, 0))
    add_cyl("FT_Perch2", (0, 0.25, 4.25), 0.05, 2.55, m_wood_lt, segs=8, rot=(math.pi / 2, 0, 0))
    # Steep Conical Slate Spire Roof & Bronze Finial
    add_cone("FT_Roof", (0, 0.25, 6.08), 2.05, 0.10, 2.25, m_roof, segs=8)
    add_cyl("FT_Finial", (0, 0.25, 7.36), 0.05, 0.48, m_bronze, segs=8)

    # 2. Exterior Falconer's T-Perches, Leather Block & Scout Pennant
    for px in (-1.95, 1.95):
        add_cyl(f"FT_ExtPole_{px}", (px, -1.35, 0.72), 0.06, 1.38, m_wood, segs=8)
        add_cyl(f"FT_ExtBar_{px}", (px, -1.35, 1.42), 0.05, 0.68, m_wood_lt, segs=8, rot=(0, math.pi / 2, 0))
    add_box("FT_Banner", (0, -1.38, 1.85), (0.64, 0.05, 1.35), m_crimson)
    add_box("FT_BannerBar", (0, -1.40, 2.54), (0.74, 0.08, 0.06), m_bronze)
    add_box("FT_Lantern", (0, -1.62, 2.65), (0.20, 0.20, 0.26), m_lantern)

    export_glb("prov_falconry_tower.glb")


if __name__ == "__main__":
    build_mount_paddock()
    build_bestiary_outpost()
    build_livestock_pasture()
    build_falconry_tower()
    print("[DONE] Category 4 (Husbandry, Mounts & Bestiary — 4 buildings) generated.")
