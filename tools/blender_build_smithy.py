"""
Emberwild — Blender 4.2.3 LTS Grand Smithy ("Runen-Schmiede & Schmelzofen")
Erzeugt building_arcane_forge.glb mit echten 512x512 PBR-Texturen (Albedo + Normal + Roughness):
  - Großes Fachwerk- und Bruchstein-Schmiedegebäude (8.8 m breit, 6.8 m tief, 7.4 m Kaminhöhe)
  - Offene, überdachte Schmiede-Veranda nach Osten (Three.js +Z = Blender -Y)
  - 3 voll ausgestattete, klar getrennte NPC-Arbeitsplätze unter dem Vordach:
      1. Mitte (X =  0.0): Haupt-Esse mit glühendem Kohlebett, massivem Schornstein, Amboss & Löschfass
      2. Nord  (X = +2.85): Schmelzofen mit glühendem Tiegel, Leder-Blasebalg, Kohle- & Holzstapel, Erzkisten
      3. Süd   (X = -2.75): Schleifstein, Werkbank mit Rohlingen/Barren & großes Waffen-/Schildregal
  - Animierbare Komponenten: ForgeRuneCrystal (schwebender Runen-Kristall auf Stufe 3), ForgeGrindWheel
"""
import math
import os
import tempfile
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)
_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_smithy_")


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


def make_emissive_mat(name, color, strength=3.4, rough=0.25):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Emission Color"].default_value = (*color, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def gen_stone_mat(name, base_col=(0.45, 0.43, 0.40), mortar_col=(0.21, 0.20, 0.19), rows=7, cols=4, seed=401):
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
    stone_var = 0.84 + 0.28 * bid + (n1 - 0.5) * 0.18 + (n2 - 0.5) * 0.08
    col = np.zeros((S, S, 3), dtype=np.float32)
    for c in range(3):
        col[:, :, c] = mortar_col[c] * (1.0 - mortar) + (base_col[c] * stone_var) * mortar
    hmap = mortar * (0.65 + 0.25 * n1 + 0.1 * n2)
    rmap = np.clip(0.86 - 0.14 * mortar + (n2 - 0.5) * 0.12, 0.55, 0.96)
    return make_pbr_mat(name, col, hmap, rmap, metallic=0.0, normal_strength=2.7)


def gen_wood_mat(name, base_col=(0.26, 0.16, 0.10), seed=402):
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


def gen_plaster_mat(name, base_col=(0.74, 0.69, 0.60), seed=403):
    S = 512
    n1 = _fbm(S, 8, 4, seed)
    n2 = _fbm(S, 24, 3, seed + 13)
    shade = 0.88 + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.08
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    hmap = 0.5 + (n1 - 0.5) * 0.35 + (n2 - 0.5) * 0.2
    rmap = np.clip(0.84 + (n2 - 0.5) * 0.12, 0.70, 0.95)
    return make_pbr_mat(name, col, hmap, rmap, metallic=0.0, normal_strength=1.5)


def gen_shingle_mat(name, base_col=(0.22, 0.23, 0.27), seed=404):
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


def gen_metal_mat(name, base_col=(0.26, 0.27, 0.30), metallic=0.86, rough=0.38, seed=405):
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


def build_arcane_forge():
    """
    Coordinate mapping (when placed in plotGroup at (-25, 0) with rot = +PI/2):
      Blender (bx, by, bz) -> Three.js local (bx, bz, -by) -> World (-25 - by, bz, -bx)
      - Front open veranda faces Blender -Y (Three.js +Z = World +X, East toward town center!)
      - North wing (Smelting Furnace & Bellows) is Blender +X (World -Z)
      - South wing (Grindstone, Workbench & Weapon Rack) is Blender -X (World +Z)
    """
    clear_scene()
    m_stone = gen_stone_mat("SM_Stone", base_col=(0.46, 0.44, 0.41), mortar_col=(0.20, 0.19, 0.18), rows=7, cols=4, seed=401)
    m_stone_dk = gen_stone_mat("SM_Chimney", base_col=(0.34, 0.32, 0.31), mortar_col=(0.15, 0.14, 0.14), rows=8, cols=4, seed=402)
    m_plaster = gen_plaster_mat("SM_Plaster", base_col=(0.75, 0.70, 0.61), seed=403)
    m_wood = gen_wood_mat("SM_Oak", base_col=(0.24, 0.15, 0.09), seed=404)
    m_wood_lt = gen_wood_mat("SM_Plank", base_col=(0.42, 0.28, 0.16), seed=405)
    m_leather = gen_wood_mat("SM_Leather", base_col=(0.38, 0.20, 0.11), seed=406)
    m_roof = gen_shingle_mat("SM_Slate", base_col=(0.22, 0.24, 0.28), seed=407)
    m_iron = gen_metal_mat("SM_Iron", base_col=(0.22, 0.23, 0.26), metallic=0.88, rough=0.40, seed=408)
    m_steel = gen_metal_mat("SM_Steel", base_col=(0.66, 0.69, 0.74), metallic=0.92, rough=0.22, seed=409)
    m_bronze = gen_metal_mat("SM_Bronze", base_col=(0.74, 0.56, 0.26), metallic=0.86, rough=0.30, seed=410)
    m_coal = gen_metal_mat("SM_Coal", base_col=(0.10, 0.10, 0.11), metallic=0.10, rough=0.90, seed=411)
    m_grind = gen_stone_mat("SM_Grindstone", base_col=(0.58, 0.55, 0.48), mortar_col=(0.48, 0.45, 0.39), rows=4, cols=4, seed=412)
    m_ember = make_emissive_mat("SM_Ember", (1.0, 0.44, 0.08), strength=4.5, rough=0.30)
    m_molten = make_emissive_mat("SM_Molten", (1.0, 0.66, 0.14), strength=5.0, rough=0.20)
    m_lantern = make_emissive_mat("SM_Lantern", (1.0, 0.84, 0.46), strength=3.5, rough=0.20)
    m_water = make_emissive_mat("SM_Water", (0.16, 0.38, 0.50), strength=0.18, rough=0.10)
    m_rune = make_emissive_mat("SM_Rune", (1.0, 0.56, 0.16), strength=3.8, rough=0.16)

    # ==========================================================================
    # 1. FOUNDATION & PAVED FORGE APRON
    #    Main hall: X in [-4.3, +4.3] (8.6m wide), Y in [0.5, 4.1] (3.6m deep)
    #    Open covered veranda: X in [-4.3, +4.3], Y in [-2.3, 0.5] (2.8m deep)
    # ==========================================================================
    add_box("SM_FloorMain", (0, 2.30, 0.10), (8.9, 3.85, 0.20), m_stone, uv_scale=0.4)
    add_box("SM_FloorApron", (0, -0.90, 0.07), (9.1, 2.95, 0.14), m_stone_dk, uv_scale=0.45)

    # ==========================================================================
    # 2. MAIN ENCLOSED SMITHY HALL (stone lower + half-timbered plaster upper)
    # ==========================================================================
    # Back wall (Y = +4.05)
    add_box("SM_BackBase", (0, 4.05, 0.78), (8.6, 0.34, 1.24), m_stone)
    add_box("SM_BackUpper", (0, 4.05, 2.28), (8.5, 0.26, 1.80), m_plaster)
    # Side walls (X = +-4.22, Y: 0.55..4.05)
    for sx in (-4.22, 4.22):
        add_box(f"SM_SideBase_{sx}", (sx, 2.30, 0.78), (0.34, 3.60, 1.24), m_stone)
        add_box(f"SM_SideUpper_{sx}", (sx, 2.30, 2.28), (0.26, 3.52, 1.80), m_plaster)
        # Side timber framing & warm forge window
        add_box(f"SM_SideMidBeam_{sx}", (sx, 2.30, 1.42), (0.32, 3.64, 0.16), m_wood)
        add_box(f"SM_SideTopBeam_{sx}", (sx, 2.30, 3.16), (0.32, 3.68, 0.22), m_wood)
        add_box(f"SM_SideWin_{sx}", (sx, 2.30, 2.22), (0.30, 0.96, 0.84), m_lantern)
        add_box(f"SM_SideWinFrame_{sx}", (sx, 2.30, 2.22), (0.34, 1.06, 0.10), m_wood)
        add_box(f"SM_SideWinMull_{sx}", (sx, 2.30, 2.22), (0.34, 0.10, 0.92), m_wood)

    # Front wall of enclosed hall (Y = +0.58) with central forge alcove & flanking double-door / arched windows
    add_box("SM_FrontBaseL", (-2.75, 0.58, 0.78), (3.10, 0.34, 1.24), m_stone)
    add_box("SM_FrontBaseR", (2.75, 0.58, 0.78), (3.10, 0.34, 1.24), m_stone)
    add_box("SM_FrontUpperL", (-2.75, 0.58, 2.28), (3.02, 0.26, 1.80), m_plaster)
    add_box("SM_FrontUpperR", (2.75, 0.58, 2.28), (3.02, 0.26, 1.80), m_plaster)
    add_box("SM_FrontUpperC", (0.0, 0.58, 2.86), (2.60, 0.28, 0.70), m_plaster)

    # Heavy oak hall entrance door on south-center side (X = -1.65, Y = +0.50) leading into storage/workshop
    add_box("SM_HallDoor", (-1.65, 0.50, 1.28), (1.08, 0.14, 2.16), m_wood_lt)
    add_box("SM_HallDoorFrameL", (-2.24, 0.50, 1.28), (0.16, 0.24, 2.24), m_wood)
    add_box("SM_HallDoorFrameR", (-1.06, 0.50, 1.28), (0.16, 0.24, 2.24), m_wood)
    add_box("SM_HallDoorLint", (-1.65, 0.50, 2.38), (1.34, 0.24, 0.18), m_wood)
    add_box("SM_DoorStrap1", (-1.65, 0.42, 1.86), (0.98, 0.06, 0.10), m_iron)
    add_box("SM_DoorStrap2", (-1.65, 0.42, 0.74), (0.98, 0.06, 0.10), m_iron)

    # Half-timber beams along front wall
    add_box("SM_FrontMidBeam", (0, 0.58, 1.42), (8.70, 0.30, 0.16), m_wood)
    add_box("SM_FrontTopBeam", (0, 0.58, 3.16), (8.76, 0.30, 0.22), m_wood)
    for px in (-4.22, -1.25, 1.25, 4.22):
        add_box(f"SM_HallPost_{px}", (px, 0.58, 1.68), (0.24, 0.30, 3.10), m_wood)
        add_box(f"SM_BackPost_{px}", (px, 4.05, 1.68), (0.24, 0.30, 3.10), m_wood)

    # ==========================================================================
    # 3. STEEP SLATE ROOF + MASSIVE STONE CHIMNEY STACK + OPEN VERANDA OVERHANG
    # ==========================================================================
    roof_ang = math.atan2(2.15, 2.10)
    roof_len = math.hypot(2.10, 2.15) + 0.55
    add_box("SM_RoofFront", (0, 1.28, 4.18), (9.35, roof_len, 0.18), m_roof, rot=(roof_ang, 0, 0), uv_scale=0.38)
    add_box("SM_RoofBack", (0, 3.32, 4.18), (9.35, roof_len, 0.18), m_roof, rot=(-roof_ang, 0, 0), uv_scale=0.38)
    add_box("SM_RidgeCap", (0, 2.30, 5.32), (9.48, 0.28, 0.24), m_wood)

    # Stepped gable end fills (Left & Right)
    for sx in (-4.20, 4.20):
        add_box(f"SM_Gable1_{sx}", (sx, 2.30, 3.65), (0.24, 3.20, 0.88), m_plaster)
        add_box(f"SM_Gable2_{sx}", (sx, 2.30, 4.40), (0.24, 1.95, 0.72), m_plaster)
        add_box(f"SM_Gable3_{sx}", (sx, 2.30, 4.96), (0.24, 0.82, 0.44), m_plaster)
        add_box(f"SM_GableBeam_{sx}", (sx, 2.30, 4.05), (0.28, 2.45, 0.14), m_wood)

    # Wide Sloping Veranda Roof covering all 3 workstations (Y: -2.25 .. +0.65)
    add_box("SM_VerandaRoof", (0, -0.82, 3.04), (9.20, 3.15, 0.14), m_roof, rot=(0.22, 0, 0), uv_scale=0.42)
    add_box("SM_VerandaBeam", (0, -2.18, 2.66), (9.00, 0.22, 0.22), m_wood)
    # 4 Sturdy Veranda Oak Posts at the outer corners & bay dividers (keeping all 3 work zones wide open!)
    for px in (-4.22, -1.45, 1.45, 4.22):
        add_box(f"SM_VPostBase_{px}", (px, -2.18, 0.34), (0.34, 0.34, 0.44), m_stone)
        add_box(f"SM_VPost_{px}", (px, -2.18, 1.56), (0.20, 0.20, 2.24), m_wood)
        add_box(f"SM_VBrace_{px}", (px, -1.82, 2.42), (0.14, 0.68, 0.14), m_wood, rot=(-0.65, 0, 0))
    # Hanging forge lanterns along the veranda eaves
    for lx in (-2.85, 0.0, 2.85):
        add_cyl(f"SM_LanternChain_{lx}", (lx, -2.18, 2.42), 0.02, 0.28, m_iron, segs=6)
        add_box(f"SM_Lantern_{lx}", (lx, -2.18, 2.18), (0.22, 0.22, 0.28), m_lantern)

    # Wrought-iron smithy guild sign above central bay
    add_box("SM_SignArm", (0, -2.42, 2.86), (0.08, 0.56, 0.08), m_iron)
    add_box("SM_SignPlate", (0, -2.54, 2.52), (0.76, 0.08, 0.54), m_wood)
    add_box("SM_SignRim", (0, -2.54, 2.52), (0.82, 0.05, 0.60), m_bronze)
    add_box("SM_SignAnvil", (0, -2.59, 2.52), (0.42, 0.05, 0.18), m_steel)

    # Massive Tapered Stone Chimney Stack rising from central hearth up to Z = 7.1m!
    add_box("SM_ChimneyBase", (0, 0.68, 1.95), (2.25, 1.45, 3.60), m_stone_dk)
    add_box("SM_ChimneyMid", (0, 0.72, 4.65), (1.65, 1.25, 2.10), m_stone_dk)
    add_box("SM_ChimneyTop", (0, 0.74, 6.25), (1.28, 1.06, 1.35), m_stone_dk)
    add_box("SM_ChimneyCap", (0, 0.74, 7.02), (1.52, 1.28, 0.22), m_stone)
    add_box("SM_ChimneyBand", (0, 0.74, 6.80), (1.36, 1.14, 0.12), m_iron)

    # ==========================================================================
    # 4. ARBEITSPLATZ 1 (MITTE, X = 0.0): HAUPT-ESSE, AMBOSS & LÖSCHFASS
    #    NPC stands at World (-22.5, 0.0) = Blender (0.0, -2.5) facing +Y (West)
    # ==========================================================================
    # Glowing Hearth Stone Arch & Coal Bed (Blender Y = 0.05..0.55)
    add_box("SM_HearthBase", (0, 0.12, 0.52), (1.96, 1.05, 0.88), m_stone)
    add_box("SM_HearthHood", (0, 0.05, 2.12), (2.06, 1.12, 0.92), m_stone_dk)
    add_box("SM_HearthSideL", (-0.82, 0.08, 1.32), (0.34, 0.96, 0.82), m_stone)
    add_box("SM_HearthSideR", (0.82, 0.08, 1.32), (0.34, 0.96, 0.82), m_stone)
    # Glowing coal bed & rising ember flames
    add_box("SM_CoalBed", (0, 0.08, 0.98), (1.30, 0.82, 0.14), m_coal)
    for ex, ey, er in [(-0.28, 0.06, 0.22), (0.0, 0.02, 0.28), (0.30, 0.10, 0.21), (0.08, 0.18, 0.20)]:
        add_ico(f"SM_Ember_{ex}_{ey}", (ex, ey, 1.12), er, m_ember, subdiv=1, scale=(1.1, 1.1, 0.85))

    # Master Anvil on heavy oak stump at Blender (0.0, -1.35) -> World (-23.65, 0.0)
    add_cyl("SM_AnvilStump", (0, -1.35, 0.40), 0.34, 0.64, m_wood, segs=10)
    add_cyl("SM_AnvilBand", (0, -1.35, 0.56), 0.355, 0.07, m_iron, segs=10)
    add_box("SM_AnvilFoot", (0, -1.35, 0.78), (0.48, 0.28, 0.14), m_iron)
    add_box("SM_AnvilWaist", (0, -1.35, 0.90), (0.36, 0.20, 0.16), m_iron)
    add_box("SM_AnvilTop", (0, -1.35, 1.04), (0.66, 0.28, 0.16), m_steel)
    add_cone("SM_AnvilHorn", (0.46, -1.35, 1.04), 0.11, 0.01, 0.36, m_steel, segs=8, rot=(0, math.pi / 2, 0))
    # Glowing hot iron blade resting on the anvil
    add_box("SM_HotBlade", (0.05, -1.35, 1.14), (0.48, 0.07, 0.025), m_molten, rot=(0, 0, 0.15))

    # Water Quenching Barrel (Löschfass) beside the anvil at Blender (-0.98, -1.10)
    add_cyl("SM_QuenchBarrel", (-0.98, -1.10, 0.48), 0.34, 0.82, m_wood_lt, segs=12)
    add_cyl("SM_QuenchRing1", (-0.98, -1.10, 0.72), 0.355, 0.06, m_iron, segs=12)
    add_cyl("SM_QuenchRing2", (-0.98, -1.10, 0.26), 0.355, 0.06, m_iron, segs=12)
    add_cyl("SM_QuenchWater", (-0.98, -1.10, 0.84), 0.30, 0.05, m_water, segs=12)

    # ==========================================================================
    # 5. ARBEITSPLATZ 2 (NORDFLÜGEL, X = +2.85): SCHMELZOFEN, BLASEBALG & KOHLE
    #    NPC (Darin) stands at World (-22.6, -2.85) = Blender (+2.85, -2.4) facing +Y
    # ==========================================================================
    # Tall Stone Smelting Furnace (Schmelzofen) at Blender (+2.85, -0.15)
    add_cyl("SM_FurnaceBase", (2.85, -0.15, 0.58), 0.78, 1.00, m_stone_dk, segs=8)
    add_cone("SM_FurnaceBody", (2.85, -0.15, 1.65), 0.74, 0.48, 1.25, m_stone, segs=8)
    add_cyl("SM_FurnaceFlue", (2.85, -0.15, 2.75), 0.36, 1.10, m_stone_dk, segs=8)
    add_cyl("SM_FurnaceBand", (2.85, -0.15, 1.10), 0.76, 0.10, m_iron, segs=8)
    add_box("SM_FurnaceGlow", (2.85, -0.82, 0.78), (0.48, 0.14, 0.46), m_molten)
    add_box("SM_FurnaceArch", (2.85, -0.86, 1.06), (0.62, 0.18, 0.12), m_iron)

    # Leather & Oak Forge Bellows (Blasebalg) at Blender (+2.85, -1.25)
    add_box("SM_BellowsFrameL", (2.52, -1.25, 0.52), (0.10, 0.65, 0.86), m_wood)
    add_box("SM_BellowsFrameR", (3.18, -1.25, 0.52), (0.10, 0.65, 0.86), m_wood)
    add_box("SM_BellowsBot", (2.85, -1.25, 0.68), (0.62, 0.78, 0.08), m_wood_lt)
    add_box("SM_BellowsLeather", (2.85, -1.25, 0.86), (0.56, 0.72, 0.28), m_leather)
    add_box("SM_BellowsTop", (2.85, -1.25, 1.02), (0.62, 0.78, 0.08), m_wood_lt, rot=(0.14, 0, 0))
    add_box("SM_BellowsHandle", (2.85, -1.78, 1.06), (0.10, 0.48, 0.08), m_wood, rot=(0.14, 0, 0))

    # Coal Bin, Ore Crate & Stacked Ingots at Blender (+3.88, -0.65)
    add_box("SM_CoalBox", (3.88, -0.65, 0.40), (0.86, 1.05, 0.64), m_wood)
    add_ico("SM_CoalPile", (3.88, -0.65, 0.74), 0.36, m_coal, subdiv=2, scale=(1.0, 1.2, 0.55))
    for iy in (-1.55, -1.35):
        add_box(f"SM_Ingot_{iy}", (3.82, iy, 0.24), (0.34, 0.14, 0.10), m_steel)
        add_box(f"SM_IngotTop_{iy}", (3.82, iy, 0.34), (0.30, 0.12, 0.09), m_bronze)

    # ==========================================================================
    # 6. ARBEITSPLATZ 3 (SÜDFLÜGEL, X = -2.75): SCHLEIFSTEIN, WERKBANK & WAFFENREGAL
    #    NPC stands at World (-22.6, +2.65) = Blender (-2.65, -2.4) facing +Y
    # ==========================================================================
    # Timber Weaponsmith Workbench at Blender (-2.85, -0.15)
    add_box("SM_BenchTop", (-2.85, -0.15, 0.88), (1.75, 0.78, 0.12), m_wood_lt)
    for bx in (-3.62, -2.08):
        for by in (-0.46, 0.16):
            add_box(f"SM_BenchLeg_{bx}_{by}", (bx, by, 0.46), (0.12, 0.12, 0.76), m_wood)
    add_box("SM_BenchShelf", (-2.85, -0.15, 0.34), (1.60, 0.64, 0.08), m_wood)
    # Forged swords & tools lying on workbench
    add_box("SM_BenchSword", (-2.65, -0.18, 0.96), (0.88, 0.09, 0.025), m_steel, rot=(0, 0, 0.18))
    add_box("SM_BenchHilt", (-3.08, -0.25, 0.96), (0.08, 0.26, 0.04), m_bronze, rot=(0, 0, 0.18))
    add_box("SM_BenchHammer", (-2.25, -0.10, 0.98), (0.18, 0.10, 0.10), m_iron, rot=(0, 0, -0.4))

    # Grindstone (Schleifstein) at Blender (-2.65, -1.28) -> World (-23.72, +2.65)
    add_box("SM_GrindFrameL", (-2.96, -1.28, 0.48), (0.10, 0.62, 0.78), m_wood)
    add_box("SM_GrindFrameR", (-2.34, -1.28, 0.48), (0.10, 0.62, 0.78), m_wood)
    add_box("SM_GrindTrough", (-2.65, -1.28, 0.42), (0.56, 0.50, 0.24), m_wood_lt)
    add_cyl("ForgeGrindWheel", (-2.65, -1.28, 0.78), 0.38, 0.16, m_grind, segs=20, rot=(0, math.pi / 2, 0))
    add_cyl("SM_GrindAxle", (-2.65, -1.28, 0.78), 0.04, 0.78, m_iron, segs=8, rot=(0, math.pi / 2, 0))

    # Ornate Weapon & Shield Display Rack at Blender (-3.92, -0.88)
    add_box("SM_RackBase", (-3.92, -0.88, 0.20), (0.48, 1.55, 0.14), m_wood)
    add_box("SM_RackPostL", (-3.92, -1.58, 0.96), (0.14, 0.14, 1.55), m_wood)
    add_box("SM_RackPostR", (-3.92, -0.18, 0.96), (0.14, 0.14, 1.55), m_wood)
    add_box("SM_RackBarHi", (-3.92, -0.88, 1.52), (0.12, 1.50, 0.10), m_wood)
    add_box("SM_RackBarLo", (-3.92, -0.88, 0.84), (0.12, 1.50, 0.10), m_wood)
    for wy in (-1.30, -0.96, -0.62):
        add_box(f"SM_RackBlade_{wy}", (-3.86, wy, 1.15), (0.04, 0.08, 1.18), m_steel, rot=(0, 0.08, 0))
        add_box(f"SM_RackGuard_{wy}", (-3.84, wy, 1.58), (0.06, 0.22, 0.05), m_bronze)
    # Round forged steel shield mounted on rack
    add_cyl("SM_RackShield", (-3.76, -0.36, 1.15), 0.30, 0.07, m_iron, segs=14, rot=(0, math.pi / 2, 0))
    add_cyl("SM_RackShieldRim", (-3.74, -0.36, 1.15), 0.12, 0.09, m_bronze, segs=10, rot=(0, math.pi / 2, 0))

    # ==========================================================================
    # 7. LEVITATION RUNE CRYSTAL (ForgeRuneCrystal) ABOVE FRONT ROOF RIDGE
    #    Visible & animated on Tier 3 (or subtle glow from Tier 2+)
    # ==========================================================================
    c_top = add_cone("ForgeRuneCrystal", (0, -0.55, 4.45), 0.26, 0.01, 0.78, m_rune, segs=6)
    c_bot = add_cone("ForgeRuneCrystalBot", (0, -0.55, 3.88), 0.26, 0.01, 0.38, m_rune, segs=6, rot=(math.pi, 0, 0))
    c_bot.parent = c_top
    c_bot.matrix_parent_inverse = c_top.matrix_world.inverted()

    out_path = os.path.join(OUT_DIR, "building_arcane_forge.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
    )
    print(f"[EXPORTED] building_arcane_forge.glb ({os.path.getsize(out_path) / 1024.0:.1f} KB)")


if __name__ == "__main__":
    build_arcane_forge()
    print("[DONE] Smithy generated.")
