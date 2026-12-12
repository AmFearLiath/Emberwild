"""
Emberwild — Blender 4.2.3 LTS Watch Bastion ("Nordtor-Bastion & Wachturm")
Erzeugt building_watch_bastion.glb mit echten 512x512 PBR-Texturen (Albedo + Normal + Roughness):
  - Massive Bruchstein- & Quader-Wachbastion passend zur Hallstein-Burgmauer
  - Hoher, wehrhafter Wachturm (8.6 m) mit hölzernem Wehrerker, Zinnenkranz, Schieferhelm & Signal-Leuchtfeuer
  - Eisenbeschlagenes Bastionstor unter Rundbogen (nach Süden / Dorfplatz), Schießscharten, Außentreppe zur Galerie
  - Überdachte Rüstkammer-Nische mit Hellebarden-/Schildregal, Wachglocke, Wandfackeln & Ordensbannern
"""
import math
import os
import tempfile
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)
_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_bastion_")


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


def make_pbr_mat(name, albedo_rgb, height_map, rough_map, metallic=0.0, normal_strength=2.5):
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


def make_emissive_mat(name, color, strength=3.6, rough=0.22):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Emission Color"].default_value = (*color, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def gen_stone_mat(name, base_col=(0.48, 0.45, 0.41), mortar_col=(0.22, 0.21, 0.19), rows=7, cols=4, seed=501):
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
    stone_var = 0.85 + 0.27 * bid + (n1 - 0.5) * 0.18 + (n2 - 0.5) * 0.08
    col = np.zeros((S, S, 3), dtype=np.float32)
    for c in range(3):
        col[:, :, c] = mortar_col[c] * (1.0 - mortar) + (base_col[c] * stone_var) * mortar
    hmap = mortar * (0.65 + 0.25 * n1 + 0.1 * n2)
    rmap = np.clip(0.86 - 0.14 * mortar + (n2 - 0.5) * 0.12, 0.55, 0.96)
    return make_pbr_mat(name, col, hmap, rmap, metallic=0.0, normal_strength=2.7)


def gen_wood_mat(name, base_col=(0.26, 0.17, 0.10), seed=502):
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


def gen_shingle_mat(name, base_col=(0.22, 0.24, 0.29), seed=503):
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
    return make_pbr_mat(name, col, hmap, rmap, metallic=0.06, normal_strength=2.5)


def gen_metal_mat(name, base_col=(0.24, 0.25, 0.28), metallic=0.86, rough=0.38, seed=504):
    S = 512
    n1 = _fbm(S, 12, 4, seed)
    shade = 0.84 + (n1 - 0.5) * 0.24
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(rough + (n1 - 0.5) * 0.16, 0.16, 0.72)
    return make_pbr_mat(name, col, n1, rmap, metallic=metallic, normal_strength=1.5)


def gen_cloth_mat(name, base_col=(0.56, 0.10, 0.11), seed=505):
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 10, 4, seed)
    weave = (np.sin(xx * 180.0) * np.sin(yy * 180.0)) * 0.06
    shade = 0.88 + (n1 - 0.5) * 0.16 + weave
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    border = (yy < 0.11) & (yy > 0.04)
    col[border] = np.array([0.84, 0.66, 0.24], dtype=np.float32)
    rmap = np.clip(0.84 + (n1 - 0.5) * 0.1, 0.7, 0.95)
    return make_pbr_mat(name, col, n1 + weave, rmap, metallic=0.0, normal_strength=1.2)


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


def build_watch_bastion():
    """
    Placed at (-14.0, -36.0), rot: 0.
    Front faces South (+Z in Three.js = -Y in Blender) toward Hallstein's town plaza.
    East side (+X) faces Torin's workSpot at (-11.5, -34.0) -> local (+2.5, +2.0).
    """
    clear_scene()
    m_stone = gen_stone_mat("WB_Stone", base_col=(0.48, 0.45, 0.41), mortar_col=(0.22, 0.20, 0.18), rows=7, cols=4, seed=501)
    m_stone_dk = gen_stone_mat("WB_StoneDk", base_col=(0.35, 0.34, 0.33), mortar_col=(0.16, 0.15, 0.15), rows=8, cols=4, seed=502)
    m_wood = gen_wood_mat("WB_Oak", base_col=(0.25, 0.16, 0.10), seed=503)
    m_wood_lt = gen_wood_mat("WB_Plank", base_col=(0.40, 0.27, 0.15), seed=504)
    m_roof = gen_shingle_mat("WB_Roof", base_col=(0.21, 0.23, 0.28), seed=505)
    m_iron = gen_metal_mat("WB_Iron", base_col=(0.22, 0.23, 0.26), metallic=0.88, rough=0.40, seed=506)
    m_steel = gen_metal_mat("WB_Steel", base_col=(0.68, 0.71, 0.76), metallic=0.92, rough=0.22, seed=507)
    m_bronze = gen_metal_mat("WB_Bronze", base_col=(0.78, 0.60, 0.26), metallic=0.86, rough=0.28, seed=508)
    m_crimson = gen_cloth_mat("WB_Crimson", base_col=(0.58, 0.10, 0.11), seed=509)
    m_glow = make_emissive_mat("WB_Window", (1.0, 0.80, 0.40), strength=3.2, rough=0.2)
    m_flame = make_emissive_mat("WB_Flame", (1.0, 0.50, 0.10), strength=4.6, rough=0.25)

    # 1. Heavy Stepped Stone Fortress Base
    add_box("WB_Foundation", (0, 0, 0.14), (5.8, 4.6, 0.28), m_stone_dk, uv_scale=0.42)

    # 2. Main Guardhouse Bastion Block (right/east wing, X: -0.6 .. +2.4, Y: -1.6 .. +1.6, Z: 0.28 .. 3.45)
    add_box("WB_Guardhouse", (0.85, 0.0, 1.85), (3.10, 3.20, 3.16), m_stone, uv_scale=0.45)
    add_box("WB_GuardCornice", (0.85, 0.0, 3.50), (3.32, 3.42, 0.18), m_stone_dk)
    # Battlements (Zinnen) around the Guardhouse roof deck
    for bx in (-0.65, 0.10, 0.85, 1.60, 2.35):
        add_box(f"WB_MerlonF_{bx}", (bx, -1.58, 3.88), (0.46, 0.28, 0.60), m_stone)
        add_box(f"WB_MerlonB_{bx}", (bx, 1.58, 3.88), (0.46, 0.28, 0.60), m_stone)
    for by in (-0.80, 0.0, 0.80):
        add_box(f"WB_MerlonE_{by}", (2.36, by, 3.88), (0.28, 0.46, 0.60), m_stone)

    # Iron-banded Heavy Oak Bastion Gate facing South (-Y) at X = +0.85
    add_box("WB_GateArch", (0.85, -1.66, 1.38), (1.58, 0.24, 2.32), m_stone_dk)
    add_box("WB_GateDoor", (0.85, -1.60, 1.28), (1.22, 0.14, 2.08), m_wood)
    for hz in (0.65, 1.28, 1.88):
        add_box(f"WB_GateStrap_{hz}", (0.85, -1.68, hz), (1.16, 0.06, 0.10), m_iron)
    # Warm glowing arrow-slit windows on Guardhouse
    add_box("WB_SlitE", (2.42, 0.0, 2.25), (0.08, 0.24, 0.92), m_glow)
    add_box("WB_SlitS", (1.92, -1.62, 2.25), (0.22, 0.08, 0.86), m_glow)

    # 3. Tall Square-to-Octagonal Stone Watchtower (west wing, X = -1.35, Y = 0.0, height 8.6m!)
    add_box("WB_TowerPlinth", (-1.35, 0.0, 0.85), (2.75, 2.75, 1.35), m_stone_dk, uv_scale=0.45)
    add_box("WB_TowerShaft", (-1.35, 0.0, 3.35), (2.38, 2.38, 3.85), m_stone, uv_scale=0.45)
    # Corner stone quoins & horizontal string courses
    add_box("WB_TowerBand1", (-1.35, 0.0, 2.95), (2.52, 2.52, 0.16), m_stone_dk)
    add_box("WB_TowerBand2", (-1.35, 0.0, 5.20), (2.56, 2.56, 0.18), m_stone_dk)
    # Glowing watchtower windows on all 4 faces
    for wx, wy, dx, dy in [
        (-1.35, -1.21, 0.34, 0.08), (-1.35, 1.21, 0.34, 0.08),
        (-2.56, 0.0, 0.08, 0.34), (-0.14, 0.0, 0.08, 0.34),
    ]:
        add_box(f"WB_TWin_{wx}_{wy}", (wx, wy, 4.10), (dx, dy, 0.88), m_glow)

    # Overhanging Timber Machicolation Watch Gallery (Z: 5.28 .. 6.55)
    add_box("WB_GalleryFloor", (-1.35, 0.0, 5.36), (3.08, 3.08, 0.22), m_wood)
    # Timber corbel brackets supporting the overhanging watch gallery
    for sx in (-2.55, -1.35, -0.15):
        add_box(f"WB_CorbelF_{sx}", (sx, -1.35, 5.05), (0.16, 0.56, 0.26), m_wood, rot=(0.55, 0, 0))
        add_box(f"WB_CorbelB_{sx}", (sx, 1.35, 5.05), (0.16, 0.56, 0.26), m_wood, rot=(-0.55, 0, 0))
    for sy in (-1.05, 0.0, 1.05):
        add_box(f"WB_CorbelW_{sy}", (-2.68, sy, 5.05), (0.56, 0.16, 0.26), m_wood, rot=(0, -0.55, 0))
        add_box(f"WB_CorbelE_{sy}", (-0.02, sy, 5.05), (0.56, 0.16, 0.26), m_wood, rot=(0, 0.55, 0))

    # Gallery timber parapet walls & corner posts (open lookout windows!)
    add_box("WB_GalWallF", (-1.35, -1.46, 5.76), (3.00, 0.16, 0.68), m_wood_lt)
    add_box("WB_GalWallB", (-1.35, 1.46, 5.76), (3.00, 0.16, 0.68), m_wood_lt)
    add_box("WB_GalWallW", (-2.81, 0.0, 5.76), (0.16, 3.00, 0.68), m_wood_lt)
    add_box("WB_GalWallE", (0.11, 0.0, 5.76), (0.16, 3.00, 0.68), m_wood_lt)
    for cx in (-2.80, 0.10):
        for cy in (-1.45, 1.45):
            add_box(f"WB_GalPost_{cx}_{cy}", (cx, cy, 6.20), (0.20, 0.20, 1.48), m_wood)
    # Steep Slate Pyramid Spire Roof + Bronze Finial
    add_cone("WB_SpireRoof", (-1.35, 0.0, 7.62), 2.38, 0.08, 2.08, m_roof, segs=4, rot=(0, 0, math.pi / 4), uv_scale=0.45)
    add_cyl("WB_Finial", (-1.35, 0.0, 8.88), 0.05, 0.56, m_bronze, segs=8)
    add_ico("WB_FinialOrb", (-1.35, 0.0, 9.18), 0.12, m_bronze, subdiv=1)

    # 4. Signal Beacon Brazier atop the Guardhouse Roof Deck (X = +1.35, Y = -0.35, Z = 3.65)
    add_cyl("WB_BeaconBase", (1.35, -0.35, 3.88), 0.44, 0.52, m_stone_dk, segs=8)
    add_cone("WB_BeaconBowl", (1.35, -0.35, 4.30), 0.28, 0.58, 0.38, m_iron, segs=8)
    add_ico("BeaconFlame", (1.35, -0.35, 4.72), 0.34, m_flame, subdiv=2, scale=(0.95, 0.95, 1.55))

    # 5. Covered Armory Porch & Weapons Rack on the South-East Entrance (facing Torin!)
    add_box("WB_PorchRoof", (0.85, -2.18, 2.66), (2.80, 1.24, 0.12), m_roof, rot=(0.24, 0, 0))
    for px in (-0.38, 2.08):
        add_box(f"WB_PorchPost_{px}", (px, -2.62, 1.36), (0.16, 0.16, 2.48), m_wood)
    # Hanging Bronze Watch Bell under porch
    add_cone("WB_WatchBell", (1.72, -2.52, 2.26), 0.18, 0.07, 0.26, m_bronze, segs=12)
    # Wall torches flanking the bastion gate
    for tx in (0.04, 1.66):
        add_box(f"WB_TorchHold_{tx}", (tx, -1.72, 1.92), (0.08, 0.24, 0.10), m_iron)
        add_ico(f"WB_TorchFlame_{tx}", (tx, -1.80, 2.12), 0.11, m_flame, subdiv=1, scale=(0.8, 0.8, 1.4))

    # Armory Weapon & Shield Rack on the East-Front side (X = +2.68, Y = -0.85)
    add_box("WB_RackBase", (2.68, -0.85, 0.24), (0.44, 1.45, 0.14), m_wood)
    add_box("WB_RackPostL", (2.68, -1.50, 0.96), (0.12, 0.12, 1.48), m_wood)
    add_box("WB_RackPostR", (2.68, -0.20, 0.96), (0.12, 0.12, 1.48), m_wood)
    add_box("WB_RackBar", (2.68, -0.85, 1.48), (0.10, 1.42, 0.10), m_wood)
    for wy in (-1.28, -0.96, -0.64):
        add_cyl(f"WB_HalberdShaft_{wy}", (2.74, wy, 1.18), 0.025, 1.85, m_wood_lt, segs=6)
        add_box(f"WB_HalberdBlade_{wy}", (2.78, wy, 1.92), (0.18, 0.04, 0.34), m_steel)
    add_box("WB_TowerShield", (2.76, -0.34, 0.98), (0.08, 0.44, 0.82), m_iron)
    add_box("WB_ShieldTrim", (2.81, -0.34, 0.98), (0.04, 0.14, 0.42), m_bronze)

    # 6. Twin Draped Crimson-and-Gold Order Fortress Banners on the Watchtower
    add_box("WB_BannerS", (-1.35, -1.24, 3.15), (0.86, 0.05, 1.95), m_crimson)
    add_box("WB_BannerBarS", (-1.35, -1.26, 4.14), (0.98, 0.08, 0.08), m_bronze)
    add_box("WB_BannerE", (-0.12, -0.60, 3.15), (0.05, 0.78, 1.75), m_crimson)
    add_box("WB_BannerBarE", (-0.10, -0.60, 4.04), (0.08, 0.90, 0.08), m_bronze)

    out_path = os.path.join(OUT_DIR, "building_watch_bastion.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
    )
    print(f"[EXPORTED] building_watch_bastion.glb ({os.path.getsize(out_path) / 1024.0:.1f} KB)")


if __name__ == "__main__":
    build_watch_bastion()
    print("[DONE] Watch Bastion generated.")
