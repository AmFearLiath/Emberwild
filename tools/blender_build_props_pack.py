"""
Emberwild — Blender 4.2.3 LTS Props & Decor Expansion Pack (10 PBR-Textured GLBs)
Alle Texturen werden als echte PNGs gespeichert, neu geladen und im GLB gepackt.

Erzeugt in F:\Emberwild\assets\models\custom\:
  1. decor_ornate_bench.glb      – Geschnitzte Parkbank mit geschwungenen Eisenlehnen
  2. decor_tavern_table.glb      – Runder Tavernen-Tisch mit Krügen, Brot & Laterne
  3. decor_flower_planter.glb    – Behauener Steintrog mit Erde, Laub & Blüten
  4. decor_herb_rack.glb         – Kräuter-Trockengestell mit hängenden Bündeln & Mörser
  5. decor_stone_fountain.glb    – Achteckiger Zierbrunnen mit Wasserfläche & Kristallspitze
  6. decor_weapon_rack.glb       – Waffenständer der Garde mit Schwertern, Axt & Rundschild
  7. decor_market_cart.glb       – Händlerkarren mit Speichenrädern, Leinenplane & Säcken
  8. decor_waystone_arch.glb     – Blüten- & Ranken-Torbogen (Pergola) mit Laternen
  9. decor_training_dummy.glb    – Bewegliche Trainingspuppe (DummyPivot) mit Schild
 10. decor_sundial_pedestal.glb  – Sonnenuhr auf gestuftem Steinsockel mit Bronze-Zifferblatt
"""
import math
import os
import random
import tempfile
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)
_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_props_")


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


def _height_to_normal(hmap, strength=2.4):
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


def make_pbr_mat(name, albedo_rgb, height_map, rough_map, metallic=0.0, normal_strength=2.2):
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
    nm.inputs["Strength"].default_value = 1.0
    nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_simple_mat(name, base_color, roughness=0.72, metallic=0.0, emission=None, emission_strength=0.0):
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


def _carved_stone_mat(name, base_rgb, size=256, seed=71, grain_scale=22, rough_base=0.78, metallic=0.02):
    """Individuelle behauene Naturstein-Textur ohne Ziegel-Gitter."""
    n1 = _fbm(size, grain_scale, 4, seed=seed)
    n2 = _fbm(size, 6, 3, seed=seed + 17)
    speck = _value_noise(size, size, 48, seed=seed + 33)
    shade = 0.85 + (n1 - 0.5) * 0.18 + (n2 - 0.5) * 0.12 + (speck - 0.5) * 0.10
    col = np.stack([base_rgb[0] * shade, base_rgb[1] * shade, base_rgb[2] * shade], axis=-1)
    hmap = 0.45 + 0.35 * n1 + 0.20 * speck
    rmap = np.clip(rough_base + (n2 - 0.5) * 0.14 - (speck - 0.5) * 0.08, 0.42, 0.95)
    return make_pbr_mat(name, col, hmap, rmap, metallic=metallic, normal_strength=2.1)


def build_materials(size=256):
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size

    # Behauener mittelalterlicher Kalk- & Sandstein (ohne lautes Ziegelgitter!)
    m_stone = _carved_stone_mat("CarvedLimestone", (0.50, 0.47, 0.42), size=size, seed=11, grain_scale=20, rough_base=0.80)

    # Warm oak timber
    pi = np.floor(yy * 6).astype(np.int32)
    pv = (yy * 6) - pi
    ps = np.clip(np.minimum(pv, 1 - pv) * 18.0, 0.0, 1.0)
    gr = _value_noise(size, size, 4, 61) * 0.4 + _value_noise(size, size, 24, 67) * 0.6
    gx = np.sin(yy * 80.0 + gr * 7.0) * 0.5 + 0.5
    wt = (0.30 + ((pi * 47) % 11) / 11.0 * 0.08 + gx * 0.06) * (0.60 + 0.40 * ps)
    al_wd = np.stack([wt * 1.32, wt * 0.94, wt * 0.58], axis=-1)
    m_wood = make_pbr_mat("WarmOak", al_wd, ps * (0.65 + 0.35 * gx), np.clip(0.82 - gx * 0.1, 0.68, 0.95), 0.0, 2.0)

    # Woven cream/warm linen canopy & sacks
    wv = (np.sin(xx * 180.0) * 0.5 + 0.5) * 0.5 + (np.sin(yy * 180.0) * 0.5 + 0.5) * 0.5
    nl = _fbm(size, 8, 3, seed=91)
    lt = 0.58 + (nl - 0.5) * 0.14 + (wv - 0.5) * 0.05
    al_ln = np.stack([lt * 1.04, lt * 0.96, lt * 0.80], axis=-1)
    m_linen = make_pbr_mat("WovenLinen", al_ln, wv * 0.5 + nl * 0.5, np.full((size, size), 0.88, dtype=np.float32), 0.0, 1.4)

    # Lush foliage
    nfol = _fbm(size, 14, 4, seed=105)
    al_fol = np.stack([0.14 + nfol * 0.14, 0.32 + nfol * 0.24, 0.12 + nfol * 0.10], axis=-1)
    m_leaf = make_pbr_mat("LushLeaf", al_fol, nfol, np.clip(0.76 - nfol * 0.12, 0.55, 0.90), 0.0, 2.0)

    # Straw / burlap
    nst = _fbm(size, 20, 3, seed=121)
    al_st2 = np.stack([0.56 + nst * 0.18, 0.46 + nst * 0.15, 0.24 + nst * 0.10], axis=-1)
    m_straw = make_pbr_mat("StrawDummy", al_st2, nst, np.full((size, size), 0.92, dtype=np.float32), 0.0, 2.4)

    return {
        "stone": m_stone, "wood": m_wood, "linen": m_linen, "leaf": m_leaf, "straw": m_straw,
        "soil": make_simple_mat("RichSoil", (0.20, 0.14, 0.09), roughness=0.95),
        "iron": make_simple_mat("WroughtIron", (0.22, 0.23, 0.26), roughness=0.42, metallic=0.86),
        "steel": make_simple_mat("PolishedSteel", (0.62, 0.65, 0.70), roughness=0.28, metallic=0.92),
        "bronze": make_simple_mat("WarmBronze", (0.62, 0.46, 0.22), roughness=0.35, metallic=0.85),
        "leather": make_simple_mat("SaddleLeather", (0.34, 0.20, 0.11), roughness=0.78),
        "gold_flower": make_simple_mat("EmberBlossom", (0.95, 0.68, 0.16), roughness=0.55, emission=(0.8, 0.45, 0.08), emission_strength=0.35),
        "violet_flower": make_simple_mat("LavenderBloom", (0.58, 0.34, 0.78), roughness=0.60),
        "red_flower": make_simple_mat("CrimsonBloom", (0.78, 0.22, 0.20), roughness=0.58),
        "water": make_simple_mat("SpringWater", (0.18, 0.52, 0.72), roughness=0.12, metallic=0.15, emission=(0.12, 0.42, 0.65), emission_strength=0.45),
        "crystal": make_simple_mat("UldrunCrystal", (0.32, 0.78, 1.0), roughness=0.14, metallic=0.1, emission=(0.25, 0.70, 1.0), emission_strength=2.0),
        "amber": make_simple_mat("AmberGlow", (1.0, 0.65, 0.22), roughness=0.22, emission=(1.0, 0.58, 0.16), emission_strength=2.4),
        "bread": make_simple_mat("FreshBread", (0.68, 0.46, 0.22), roughness=0.82),
        "clay": make_simple_mat("Terracotta", (0.58, 0.32, 0.20), roughness=0.80),
    }


def apply_box_uv(bm, scale=0.6):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            u, v = (co.x, co.y) if (az >= ax and az >= ay) else ((co.y, co.z) if ax >= ay else (co.x, co.z))
            loop[uv_layer].uv = (u * scale, v * scale)


def add_mesh(name, bm, mat, parent=None, location=(0, 0, 0), rotation=(0, 0, 0), uv_scale=0.6):
    bm.normal_update()
    apply_box_uv(bm, uv_scale)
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


def box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.015, parent=None, uv=0.6):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    return add_mesh(name, bm, mat, parent, loc, rot, uv)


def cyl(name, r1, r2, d, segs, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, uv=0.6):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=d)
    return add_mesh(name, bm, mat, parent, loc, rot, uv)


def sphere(name, r, mat, loc=(0, 0, 0), scale=(1, 1, 1), parent=None, sub=2):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return add_mesh(name, bm, mat, parent, loc, (0, 0, 0), 0.9)


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True, export_materials='EXPORT')
    print(f"[EXPORTED] {path} ({os.path.getsize(path)} bytes)")


# 1. GESCHNITZTE PARKBANK
def build_ornate_bench():
    clear_scene()
    M = build_materials(256)
    root = bpy.data.objects.new("OrnateBenchRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # Sitzlatten & Rückenlehne
    for i, sy in enumerate((-0.16, 0.0, 0.16)):
        box(f"Seat_{i}", 1.92, 0.13, 0.055, M["wood"], (0, sy, 0.46), parent=root)
    for i, sz in enumerate((0.68, 0.84, 0.98)):
        box(f"Back_{i}", 1.92, 0.05, 0.11, M["wood"], (0, 0.26 + i * 0.03, sz), (-0.18, 0, 0), parent=root)
    # Schmiedeeiserne Beine, Armlehnen & Steinfüße
    for sx in (-0.82, 0.82):
        box(f"StoneFootF_{sx:.1f}", 0.16, 0.18, 0.10, M["stone"], (sx, -0.18, 0.05), parent=root)
        box(f"StoneFootB_{sx:.1f}", 0.16, 0.18, 0.10, M["stone"], (sx, 0.22, 0.05), parent=root)
        box(f"LegF_{sx:.1f}", 0.07, 0.07, 0.56, M["iron"], (sx, -0.18, 0.36), parent=root)
        box(f"LegB_{sx:.1f}", 0.07, 0.07, 0.98, M["iron"], (sx, 0.24, 0.56), (-0.12, 0, 0), parent=root)
        box(f"Arm_{sx:.1f}", 0.08, 0.48, 0.05, M["iron"], (sx, 0.03, 0.66), parent=root)
        box(f"Brace_{sx:.1f}", 0.05, 0.44, 0.06, M["iron"], (sx, 0.02, 0.40), parent=root)
    export_glb("decor_ornate_bench.glb")


# 2. RUNDER TAVERNEN-TISCH MIT KRÜGEN, BROT & LATERNE
def build_tavern_table():
    clear_scene()
    M = build_materials(256)
    root = bpy.data.objects.new("TavernTableRoot", None)
    bpy.context.scene.collection.objects.link(root)

    cyl("TableTop", 0.92, 0.92, 0.09, 16, M["wood"], (0, 0, 0.78), parent=root)
    cyl("TableRim", 0.95, 0.95, 0.05, 16, M["iron"], (0, 0, 0.78), parent=root)
    cyl("TablePedestal", 0.22, 0.16, 0.70, 8, M["wood"], (0, 0, 0.38), parent=root)
    for a in (0, math.pi / 2):
        box(f"TableFoot_{a:.1f}", 1.12, 0.14, 0.10, M["wood"], (0, 0, 0.05), (0, 0, a), parent=root)
    # 3 Hocker rundherum
    for i in range(3):
        a = i * (math.tau / 3) + 0.4
        hx, hy = math.cos(a) * 1.18, math.sin(a) * 1.18
        cyl(f"StoolTop_{i}", 0.24, 0.24, 0.06, 10, M["wood"], (hx, hy, 0.46), parent=root)
        cyl(f"StoolLeg_{i}", 0.14, 0.08, 0.44, 6, M["wood"], (hx, hy, 0.22), parent=root)
    # Krüge, Brot & kleine Tischlaterne
    for idx, (mx, my) in enumerate(((-0.34, 0.18), (0.38, -0.22))):
        cyl(f"Mug_{idx}", 0.075, 0.065, 0.18, 10, M["clay"], (mx, my, 0.91), parent=root)
    sphere("BreadLoaf", 0.14, M["bread"], (-0.18, -0.32, 0.88), (1.3, 0.85, 0.65), parent=root)
    cyl("TableLanternBase", 0.09, 0.07, 0.06, 8, M["bronze"], (0.06, 0.05, 0.85), parent=root)
    cyl("TableLanternGlass", 0.07, 0.07, 0.18, 8, M["amber"], (0.06, 0.05, 0.97), parent=root)
    cyl("TableLanternCap", 0.11, 0.04, 0.08, 8, M["bronze"], (0.06, 0.05, 1.10), parent=root)
    export_glb("decor_tavern_table.glb")


# 3. STEINTROG MIT BLUMEN & KRÄUTERN
def build_flower_planter():
    clear_scene()
    M = build_materials(256)
    m_planter = _carved_stone_mat("PlanterSandstone", (0.54, 0.48, 0.39), size=256, seed=401, grain_scale=18, rough_base=0.84)
    rng = random.Random(7)
    root = bpy.data.objects.new("FlowerPlanterRoot", None)
    bpy.context.scene.collection.objects.link(root)

    box("Trough_Base", 1.85, 0.82, 0.18, m_planter, (0, 0, 0.09), bevel=0.03, parent=root)
    box("Trough_Body", 1.72, 0.72, 0.48, m_planter, (0, 0, 0.40), bevel=0.03, parent=root)
    box("Trough_Rim", 1.88, 0.86, 0.10, m_planter, (0, 0, 0.66), bevel=0.02, parent=root)
    box("Soil", 1.56, 0.56, 0.10, M["soil"], (0, 0, 0.64), bevel=0.0, parent=root)

    # Üppige Blattbüschel & bunte Ardun-Blüten
    blooms = [M["gold_flower"], M["violet_flower"], M["red_flower"]]
    for i in range(11):
        lx = -0.66 + i * 0.132 + rng.uniform(-0.03, 0.03)
        ly = rng.uniform(-0.18, 0.18)
        r = rng.uniform(0.15, 0.24)
        sphere(f"Bush_{i}", r, M["leaf"], (lx, ly, 0.78 + rng.uniform(0, 0.10)), (1.1, 1.0, 0.82), parent=root)
        if i % 2 == 0:
            sphere(f"Bloom_{i}", 0.07, blooms[i % len(blooms)], (lx, ly, 0.96 + rng.uniform(0, 0.08)), parent=root, sub=1)
    export_glb("decor_flower_planter.glb")


# 4. KRÄUTER-TROCKENGESTELL
def build_herb_rack():
    clear_scene()
    M = build_materials(256)
    root = bpy.data.objects.new("HerbRackRoot", None)
    bpy.context.scene.collection.objects.link(root)

    for sx in (-0.75, 0.75):
        box(f"LegA_{sx:.1f}", 0.09, 0.09, 1.95, M["wood"], (sx, -0.22, 0.94), (-0.18, 0, 0), parent=root)
        box(f"LegB_{sx:.1f}", 0.09, 0.09, 1.95, M["wood"], (sx, 0.22, 0.94), (0.18, 0, 0), parent=root)
    box("TopBar", 1.75, 0.10, 0.10, M["wood"], (0, 0, 1.82), parent=root)
    box("Shelf", 1.58, 0.50, 0.07, M["wood"], (0, 0, 0.56), parent=root)
    # Hängende Kräuterbündel
    mats = [M["leaf"], M["violet_flower"], M["gold_flower"], M["leaf"], M["red_flower"]]
    for i in range(5):
        bx = -0.52 + i * 0.26
        cyl(f"HerbBundle_{i}", 0.03, 0.11, 0.48, 7, mats[i], (bx, 0, 1.50), parent=root)
    # Tontöpfe & Mörser auf dem Brett
    cyl("ClayPot1", 0.12, 0.15, 0.22, 10, M["clay"], (-0.42, 0.02, 0.70), parent=root)
    cyl("ClayPot2", 0.10, 0.13, 0.18, 10, M["clay"], (0.38, -0.04, 0.68), parent=root)
    cyl("Mortar", 0.09, 0.12, 0.12, 10, M["stone"], (0.0, 0.05, 0.65), parent=root)
    export_glb("decor_herb_rack.glb")


# 5. ACHTECKIGER ZIERBRUNNEN MIT WASSER & KRISTALL
def build_stone_fountain():
    clear_scene()
    M = build_materials(256)
    m_fountain = _carved_stone_mat("FountainTravertine", (0.56, 0.55, 0.52), size=256, seed=402, grain_scale=26, rough_base=0.64)
    root = bpy.data.objects.new("StoneFountainRoot", None)
    bpy.context.scene.collection.objects.link(root)

    cyl("Basin_Step", 2.15, 2.05, 0.22, 8, m_fountain, (0, 0, 0.11), (0, 0, math.pi / 8), parent=root, uv=0.45)
    cyl("Basin_Wall", 1.82, 1.82, 0.68, 8, m_fountain, (0, 0, 0.52), (0, 0, math.pi / 8), parent=root, uv=0.45)
    cyl("WaterSurface", 1.62, 1.62, 0.08, 16, M["water"], (0, 0, 0.84), parent=root)
    cyl("CenterPillar", 0.42, 0.32, 1.65, 8, m_fountain, (0, 0, 1.25), parent=root, uv=0.5)
    cyl("UpperBowl", 0.34, 0.78, 0.34, 12, m_fountain, (0, 0, 2.05), parent=root, uv=0.5)
    cyl("UpperWater", 0.64, 0.64, 0.06, 12, M["water"], (0, 0, 2.21), parent=root)
    cyl("SpireBase", 0.24, 0.14, 0.48, 8, M["bronze"], (0, 0, 2.42), parent=root)
    sphere("WaterCrystal", 0.20, M["crystal"], (0, 0, 2.86), (0.75, 0.75, 1.65), parent=root, sub=1)
    export_glb("decor_stone_fountain.glb")


# 6. WAFFENSTÄNDER DER GARDE
def build_weapon_rack():
    clear_scene()
    M = build_materials(256)
    root = bpy.data.objects.new("WeaponRackRoot", None)
    bpy.context.scene.collection.objects.link(root)

    box("RackBase", 1.55, 0.56, 0.12, M["wood"], (0, 0, 0.06), parent=root)
    for sx in (-0.68, 0.68):
        box(f"Post_{sx:.1f}", 0.11, 0.11, 1.55, M["wood"], (sx, 0, 0.82), parent=root)
    box("CrossLow", 1.48, 0.10, 0.09, M["wood"], (0, 0, 0.42), parent=root)
    box("CrossHigh", 1.48, 0.10, 0.09, M["wood"], (0, 0, 1.24), parent=root)
    # 2 Schwerter & 1 Streitaxt
    for sx in (-0.38, -0.08):
        box(f"Blade_{sx:.2f}", 0.08, 0.025, 1.05, M["steel"], (sx, 0.06, 0.96), (0.12, 0, 0), parent=root, bevel=0.005)
        box(f"Guard_{sx:.2f}", 0.28, 0.05, 0.05, M["bronze"], (sx, 0.02, 0.48), parent=root)
        cyl(f"Hilt_{sx:.2f}", 0.028, 0.028, 0.24, 8, M["leather"], (sx, -0.02, 0.34), parent=root)
    cyl("AxeShaft", 0.032, 0.032, 1.38, 8, M["wood"], (0.34, 0.04, 0.78), (0.10, 0, 0), parent=root)
    box("AxeHead", 0.34, 0.04, 0.28, M["steel"], (0.34, 0.08, 1.28), (0.10, 0, 0), parent=root, bevel=0.01)
    # Rundschild an der Seite
    cyl("ShieldBody", 0.42, 0.42, 0.07, 14, M["wood"], (-0.78, 0.14, 0.56), (0.18, math.pi / 2, 0.25), parent=root)
    sphere("ShieldBoss", 0.12, M["bronze"], (-0.82, 0.16, 0.56), (0.5, 1, 1), parent=root, sub=1)
    export_glb("decor_weapon_rack.glb")


# 7. HÄNDLERKARREN MIT STOFFPLANE
def build_market_cart():
    clear_scene()
    M = build_materials(256)
    root = bpy.data.objects.new("MarketCartRoot", None)
    bpy.context.scene.collection.objects.link(root)

    box("CartBed", 1.38, 2.25, 0.12, M["wood"], (0, 0, 0.66), parent=root)
    for sx in (-0.66, 0.66):
        box(f"Side_{sx:.1f}", 0.08, 2.20, 0.42, M["wood"], (sx, 0, 0.90), parent=root)
    box("BackBoard", 1.38, 0.08, 0.42, M["wood"], (0, 1.08, 0.90), parent=root)
    for sx in (-0.42, 0.42):
        box(f"Handle_{sx:.1f}", 0.08, 1.15, 0.08, M["wood"], (sx, -1.62, 0.66), parent=root)
    # 2 Räder mit Eisenreifen
    for sx in (-0.78, 0.78):
        cyl(f"Wheel_{sx:.1f}", 0.56, 0.56, 0.11, 16, M["wood"], (sx, 0.12, 0.56), (0, math.pi / 2, 0), parent=root)
        cyl(f"WheelHub_{sx:.1f}", 0.14, 0.14, 0.18, 10, M["iron"], (sx, 0.12, 0.56), (0, math.pi / 2, 0), parent=root)
    # Pfosten & gewölbtes Leinen-Dach
    for sx in (-0.64, 0.64):
        for sy in (-0.98, 0.98):
            box(f"RoofPost_{sx:.1f}_{sy:.1f}", 0.07, 0.07, 1.35, M["wood"], (sx, sy, 1.56), parent=root)
    box("CanopyL", 0.85, 2.38, 0.07, M["linen"], (-0.36, 0, 2.32), (0, 0.36, 0), parent=root)
    box("CanopyR", 0.85, 2.38, 0.07, M["linen"], (0.36, 0, 2.32), (0, -0.36, 0), parent=root)
    # Säcke & Kiste auf dem Karren
    sphere("Sack1", 0.32, M["linen"], (-0.25, 0.45, 0.96), (1.0, 1.1, 0.75), parent=root)
    sphere("Sack2", 0.28, M["linen"], (0.28, 0.55, 0.94), (0.95, 1.0, 0.72), parent=root)
    box("Crate1", 0.54, 0.54, 0.46, M["wood"], (0.05, -0.35, 0.96), (0, 0, 0.2), parent=root)
    export_glb("decor_market_cart.glb")


# 8. BLÜTEN- & RANKEN-TORBOGEN (PERGOLA)
def build_waystone_arch():
    clear_scene()
    M = build_materials(256)
    rng = random.Random(19)
    root = bpy.data.objects.new("WaystoneArchRoot", None)
    bpy.context.scene.collection.objects.link(root)

    for sx in (-1.55, 1.55):
        box(f"ArchBase_{sx:.1f}", 0.68, 0.68, 0.55, M["stone"], (sx, 0, 0.275), bevel=0.03, parent=root)
        box(f"ArchPillar_{sx:.1f}", 0.42, 0.42, 2.85, M["stone"], (sx, 0, 1.95), bevel=0.03, parent=root)
        box(f"ArchCap_{sx:.1f}", 0.58, 0.58, 0.24, M["stone"], (sx, 0, 3.45), bevel=0.02, parent=root)
    box("ArchBeam", 3.95, 0.36, 0.28, M["wood"], (0, 0, 3.68), bevel=0.02, parent=root)
    for ox in (-1.2, -0.6, 0.0, 0.6, 1.2):
        box(f"Rafter_{ox:.1f}", 0.14, 0.86, 0.12, M["wood"], (ox, 0, 3.86), parent=root)
    # Ranken & Blüten über dem Bogen
    for i in range(12):
        ax = -1.65 + i * 0.30
        sphere(f"Vine_{i}", rng.uniform(0.18, 0.26), M["leaf"], (ax, rng.uniform(-0.15, 0.15), 3.86 + rng.uniform(-0.1, 0.14)), parent=root, sub=1)
        if i % 3 == 0:
            sphere(f"ArchBloom_{i}", 0.08, M["gold_flower"], (ax, 0.22, 3.82), parent=root, sub=1)
    # Zwei kleine hängende Bernstein-Laternen
    for sx in (-1.15, 1.15):
        cyl(f"Chain_{sx:.1f}", 0.02, 0.02, 0.38, 6, M["iron"], (sx, 0, 3.36), parent=root)
        cyl(f"Glow_{sx:.1f}", 0.10, 0.10, 0.24, 8, M["amber"], (sx, 0, 3.08), parent=root)
        cyl(f"Cap_{sx:.1f}", 0.15, 0.05, 0.10, 8, M["bronze"], (sx, 0, 3.24), parent=root)
    export_glb("decor_waystone_arch.glb")


# 9. BEWEGLICHE TRAININGSPUPPE DER GARDE
def build_training_dummy():
    clear_scene()
    M = build_materials(256)
    root = bpy.data.objects.new("TrainingDummyRoot", None)
    bpy.context.scene.collection.objects.link(root)

    cyl("DummyBase", 0.44, 0.38, 0.16, 10, M["stone"], (0, 0, 0.08), parent=root)
    pivot = bpy.data.objects.new("DummyPivot", None)
    bpy.context.scene.collection.objects.link(pivot)
    pivot.parent = root
    pivot.location = (0, 0, 0.16)

    cyl("Post", 0.08, 0.07, 1.55, 8, M["wood"], (0, 0, 0.78), parent=pivot)
    box("CrossArm", 1.18, 0.09, 0.09, M["wood"], (0, 0, 1.24), parent=pivot)
    cyl("Torso", 0.24, 0.28, 0.68, 12, M["straw"], (0, 0, 1.16), parent=pivot)
    box("Belt", 0.56, 0.56, 0.08, M["leather"], (0, 0, 0.96), parent=pivot)
    sphere("Head", 0.19, M["straw"], (0, 0, 1.66), (0.95, 0.95, 1.15), parent=pivot)
    cyl("Helmet", 0.22, 0.14, 0.18, 10, M["iron"], (0, 0, 1.78), parent=pivot)
    cyl("TargetShield", 0.28, 0.28, 0.06, 12, M["wood"], (0.52, -0.06, 1.24), (math.pi / 2, 0, 0), parent=pivot)
    sphere("TargetBoss", 0.09, M["bronze"], (0.52, -0.10, 1.24), (1, 0.5, 1), parent=pivot, sub=1)
    export_glb("decor_training_dummy.glb")


# 10. SONNENUHR AUF STEINSOCKEL
def build_sundial_pedestal():
    clear_scene()
    M = build_materials(256)
    m_marble = _carved_stone_mat("SundialMarble", (0.62, 0.60, 0.56), size=256, seed=403, grain_scale=30, rough_base=0.58)
    root = bpy.data.objects.new("SundialRoot", None)
    bpy.context.scene.collection.objects.link(root)

    cyl("Step1", 0.72, 0.66, 0.18, 8, m_marble, (0, 0, 0.09), parent=root)
    cyl("Step2", 0.52, 0.46, 0.16, 8, m_marble, (0, 0, 0.26), parent=root)
    cyl("Shaft", 0.24, 0.20, 0.92, 8, m_marble, (0, 0, 0.80), parent=root)
    cyl("TopSlab", 0.44, 0.48, 0.12, 8, m_marble, (0, 0, 1.32), parent=root)
    cyl("BronzeDial", 0.36, 0.36, 0.04, 18, M["bronze"], (0, 0, 1.40), parent=root)
    box("Gnomon", 0.03, 0.32, 0.26, M["bronze"], (0, 0.04, 1.54), (0.52, 0, 0), parent=root, bevel=0.004)
    export_glb("decor_sundial_pedestal.glb")


if __name__ == "__main__":
    build_ornate_bench()
    build_tavern_table()
    build_flower_planter()
    build_herb_rack()
    build_stone_fountain()
    build_weapon_rack()
    build_market_cart()
    build_waystone_arch()
    build_training_dummy()
    build_sundial_pedestal()
    print("[DONE] Alle 10 neuen PBR-3D-Objekte erfolgreich erzeugt.")
