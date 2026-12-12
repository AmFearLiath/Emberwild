"""
Emberwild — Blender 4.2.3 LTS Asset Generator
Erzeugt hochwertige, geschichtstreue PBR-3D-Modelle als GLB in assets/models/custom/:
  1. monument_resonanzhalle.glb  – Die Resonanzhalle der Ersten Erbauer (ersetzt die alte Kapelle in den Wendelauen)
  2. prop_hearth_campfire.glb    – Neues Dorf-Ratsfeuer für Hallstein (Steinkreis, Holz, Dreibein, Kupferkessel, Glutbett)
  3. wall_hallstein_walkable.glb – Neue begehbare Burgmauer für Hallstein (4m-Segment mit Wehrgang auf y=2.65m)
  4. decor_wind_vane.glb         – Bewegliche Resonanz-Wetterfahne (dreht sich im Wind)
  5. decor_bell_stand.glb        – Benutzbare Dorf-Klangglocke (schwingt beim Läuten)
  6. decor_grindstone.glb        – Benutzbarer Schleifstein (Schwungrad dreht sich + Funken)
  7. decor_resonance_lantern.glb – Benutzbare Resonanz-Laterne (umschaltbar Ardun-Feuer / Uldrun-Kristall)

Aufruf:
  F:\_blender\blender.exe --background --python F:\Emberwild\tools\blender_build_monuments.py
"""
import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Euler

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, base_color, roughness=0.75, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_mesh_obj(name, bm, mat, parent=None, location=(0, 0, 0), rotation=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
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


def make_box(name, sx, sy, sz, mat, location=(0, 0, 0), rotation=(0, 0, 0), bevel=0.0, parent=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    return add_mesh_obj(name, bm, mat, parent=parent, location=location, rotation=rotation)


def make_cyl(name, r1, r2, depth, segs, mat, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    return add_mesh_obj(name, bm, mat, parent=parent, location=location, rotation=rotation)


def make_octa_crystal(name, radius, height, mat, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
    # 6-sided crystal prism with pointed tips
    bm.clear()
    segs = 6
    top = bm.verts.new((0, 0, height * 0.5))
    bot = bm.verts.new((0, 0, -height * 0.5))
    ring_u = []
    ring_l = []
    for i in range(segs):
        a = (i / segs) * math.tau
        ring_u.append(bm.verts.new((math.cos(a) * radius, math.sin(a) * radius, height * 0.22)))
        ring_l.append(bm.verts.new((math.cos(a) * radius * 0.92, math.sin(a) * radius * 0.92, -height * 0.25)))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((top, ring_u[i], ring_u[j]))
        bm.faces.new((ring_u[i], ring_l[i], ring_l[j], ring_u[j]))
        bm.faces.new((bot, ring_l[j], ring_l[i]))
    return add_mesh_obj(name, bm, mat, parent=parent, location=location, rotation=rotation)


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_materials='EXPORT',
    )
    print(f"[EXPORTED] {path} ({os.path.getsize(path)} bytes)")


# ============================================================================
# 1. MONUMENT: DIE RESONANZHALLE DER ERSTEN ERBAUER (Wendelauen / Startscreen)
# ============================================================================
def build_monument_resonanzhalle():
    clear_scene()
    m_basalt = make_mat("BasaltStone", (0.20, 0.21, 0.24), roughness=0.86, metallic=0.05)
    m_trim = make_mat("CarvedStone", (0.31, 0.31, 0.34), roughness=0.72, metallic=0.08)
    m_bronze = make_mat("AncientBronze", (0.58, 0.43, 0.22), roughness=0.36, metallic=0.82)
    m_iron = make_mat("ForgedIron", (0.14, 0.14, 0.16), roughness=0.45, metallic=0.85)
    m_crystal = make_mat("UldrunCrystal", (0.38, 0.78, 1.0), roughness=0.14, metallic=0.1,
                         emission=(0.30, 0.72, 1.0), emission_strength=2.2)
    m_ember = make_mat("BrazierEmber", (0.95, 0.42, 0.12), roughness=0.5, metallic=0.0,
                       emission=(1.0, 0.45, 0.12), emission_strength=2.4)

    root = bpy.data.objects.new("MonumentRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # 3-stufiges achteckiges Basalt-Podest (Blender Z-up -> glTF Y-up)
    make_cyl("Plinth_Base", 8.6, 8.2, 0.55, 8, m_basalt, location=(0, 0, 0.275), rotation=(0, 0, math.pi / 8), parent=root)
    make_cyl("Plinth_Mid", 7.6, 7.3, 0.55, 8, m_trim, location=(0, 0, 0.825), rotation=(0, 0, math.pi / 8), parent=root)
    make_cyl("Plinth_Top", 6.7, 6.5, 0.45, 8, m_basalt, location=(0, 0, 1.325), rotation=(0, 0, math.pi / 8), parent=root)

    # Bronze-Inlay-Ring auf der Plattform
    make_cyl("Floor_Bronze_Ring", 4.6, 4.6, 0.06, 24, m_bronze, location=(0, 0, 1.56), parent=root)

    # Süd-Freitreppe (zeigt nach -Y in Blender = +Z in Three.js!)
    for i in range(4):
        w = 4.6 - i * 0.25
        y = -7.9 + i * 0.65
        z = 0.2 + i * 0.34
        make_box(f"Stair_{i}", w, 0.75, 0.36, m_trim, location=(0, y, z), bevel=0.03, parent=root)

    # 8 hohe Resonanz-Säulen mit Bronze-Ringen und geschwungenen Kuppelrippen
    for i in range(8):
        a = (i / 8) * math.tau + math.pi / 8
        r = 5.7
        cx, cy = math.cos(a) * r, math.sin(a) * r
        # Säulenbasis, Schaft, Kapitell
        make_cyl(f"ColBase_{i}", 0.66, 0.56, 0.7, 8, m_trim, location=(cx, cy, 1.9), parent=root)
        make_cyl(f"ColShaft_{i}", 0.46, 0.40, 7.6, 8, m_basalt, location=(cx, cy, 6.05), parent=root)
        make_cyl(f"ColRingL_{i}", 0.50, 0.50, 0.16, 12, m_bronze, location=(cx, cy, 3.8), parent=root)
        make_cyl(f"ColRingU_{i}", 0.46, 0.46, 0.16, 12, m_bronze, location=(cx, cy, 8.2), parent=root)
        make_cyl(f"ColCap_{i}", 0.44, 0.68, 0.65, 8, m_trim, location=(cx, cy, 10.15), parent=root)

        # Kristall-Ader außen an jeder zweiten Säule
        if i % 2 == 0:
            vx, vy = math.cos(a) * (r + 0.42), math.sin(a) * (r + 0.42)
            make_octa_crystal(f"ColCrystal_{i}", 0.14, 1.8, m_crystal, location=(vx, vy, 6.2), parent=root)

        # Geschwungener Kuppelbogen-Segment zur zentralen Krone
        for s in range(4):
            t0 = s / 4.0
            t1 = (s + 1) / 4.0
            tm = (t0 + t1) * 0.5
            rm = r * (1.0 - tm * 0.68)
            zm = 10.4 + math.sin(tm * math.pi * 0.5) * 4.8
            seg_len = 1.85
            pitch = (math.pi * 0.42) * (1.0 - tm * 0.55)
            bx, by = math.cos(a) * rm, math.sin(a) * rm
            make_box(f"ArchRib_{i}_{s}", 0.38, seg_len, 0.44, m_trim,
                     location=(bx, by, zm), rotation=(0, pitch, a), bevel=0.03, parent=root)

    # Obere Resonanz-Krone (Oculus-Ring + Bronze-Spitze)
    make_cyl("Crown_Ring_Outer", 2.4, 2.1, 0.85, 16, m_trim, location=(0, 0, 15.1), parent=root)
    make_cyl("Crown_Ring_Bronze", 2.52, 2.52, 0.22, 16, m_bronze, location=(0, 0, 15.2), parent=root)
    make_cyl("Crown_Spire", 0.55, 0.08, 2.8, 8, m_bronze, location=(0, 0, 16.9), parent=root)
    make_octa_crystal("Crown_Crystal", 0.38, 1.35, m_crystal, location=(0, 0, 18.4), parent=root)

    # Hängende Große Bronze-Resonanzglocke (separater Knoten für sanftes Schwingen!)
    bell_pivot = bpy.data.objects.new("ResonanceBell", None)
    bpy.context.scene.collection.objects.link(bell_pivot)
    bell_pivot.parent = root
    bell_pivot.location = (0, 0, 14.5)
    make_cyl("Bell_Chain", 0.07, 0.07, 3.2, 8, m_iron, location=(0, 0, -1.6), parent=bell_pivot)
    make_cyl("Bell_Top", 0.55, 0.95, 0.7, 16, m_bronze, location=(0, 0, -3.5), parent=bell_pivot)
    make_cyl("Bell_Body", 1.35, 0.88, 1.7, 18, m_bronze, location=(0, 0, -4.55), parent=bell_pivot)
    make_cyl("Bell_Lip", 1.55, 1.35, 0.35, 18, m_bronze, location=(0, 0, -5.5), parent=bell_pivot)
    make_cyl("Bell_Clapper", 0.22, 0.14, 0.75, 10, m_iron, location=(0, 0, -5.7), parent=bell_pivot)

    # Zentraler Uldrun-Kristallkern auf dem Altar (separater Knoten für Rotation/Schwebe-Effekt!)
    make_cyl("Altar_Base", 1.6, 1.35, 0.9, 8, m_basalt, location=(0, 0, 2.0), parent=root)
    make_cyl("Altar_Bronze", 1.45, 1.45, 0.14, 8, m_bronze, location=(0, 0, 2.5), parent=root)
    core_pivot = bpy.data.objects.new("CrystalCore", None)
    bpy.context.scene.collection.objects.link(core_pivot)
    core_pivot.parent = root
    core_pivot.location = (0, 0, 4.4)
    make_octa_crystal("Core_Main", 0.68, 2.8, m_crystal, location=(0, 0, 0), parent=core_pivot)
    make_octa_crystal("Core_Orb_A", 0.20, 0.72, m_crystal, location=(1.1, 0, 0.3), rotation=(0.3, 0.2, 0), parent=core_pivot)
    make_octa_crystal("Core_Orb_B", 0.20, 0.72, m_crystal, location=(-1.1, 0, -0.2), rotation=(-0.25, 0.3, 0), parent=core_pivot)

    # Zwei große Portal-Feuerschalen links & rechts der Treppe
    for side, sx in (("L", -3.4), ("R", 3.4)):
        make_cyl(f"BrazierPed_{side}", 0.52, 0.38, 1.35, 8, m_basalt, location=(sx, -7.2, 0.675), parent=root)
        make_cyl(f"BrazierBowl_{side}", 0.42, 0.72, 0.48, 10, m_iron, location=(sx, -7.2, 1.52), parent=root)
        make_cyl(f"BrazierEmber_{side}", 0.56, 0.48, 0.18, 10, m_ember, location=(sx, -7.2, 1.72), parent=root)

    export_glb("monument_resonanzhalle.glb")


# ============================================================================
# 2. NEUES DORF-LAGERFEUER: DAS RATSFEUER VON HALLSTEIN
# ============================================================================
def build_hearth_campfire():
    clear_scene()
    rng = random.Random(42)
    m_stone = make_mat("HearthStone", (0.26, 0.25, 0.24), roughness=0.90)
    m_wood = make_mat("CharredOak", (0.24, 0.16, 0.10), roughness=0.88)
    m_iron = make_mat("BlackIron", (0.12, 0.12, 0.13), roughness=0.42, metallic=0.88)
    m_copper = make_mat("HammeredCopper", (0.64, 0.34, 0.18), roughness=0.35, metallic=0.86)
    m_ember = make_mat("GlowingCoals", (0.95, 0.32, 0.05), roughness=0.65,
                       emission=(1.0, 0.35, 0.05), emission_strength=3.0)

    root = bpy.data.objects.new("HearthCampfireRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # Steinkreis aus 14 leicht variierten Basalt-Blöcken (Radius 1.35 m)
    for i in range(14):
        a = (i / 14) * math.tau
        r = 1.32 + rng.uniform(-0.06, 0.06)
        sx = rng.uniform(0.42, 0.58)
        sy = rng.uniform(0.32, 0.44)
        sz = rng.uniform(0.28, 0.42)
        make_box(f"RingStone_{i}", sx, sy, sz, m_stone,
                 location=(math.cos(a) * r, math.sin(a) * r, sz * 0.45),
                 rotation=(rng.uniform(-0.08, 0.08), rng.uniform(-0.08, 0.08), a + rng.uniform(-0.15, 0.15)),
                 bevel=0.06, parent=root)

    # Glühendes Glutbett + Aschehügel
    make_cyl("EmberBed", 1.15, 0.85, 0.22, 14, m_ember, location=(0, 0, 0.11), parent=root)

    # 8 gekreuzte Holzscheite
    for i in range(8):
        a = (i / 8) * math.tau + 0.18
        make_cyl(f"Log_{i}", 0.10, 0.08, 1.35, 7, m_wood,
                 location=(math.cos(a) * 0.36, math.sin(a) * 0.36, 0.38),
                 rotation=(0, 1.05, a), parent=root)

    # Geschmiedetes Eisen-Dreibein + hängender Kupferkessel
    for i in range(3):
        a = (i / 3) * math.tau + 0.4
        make_cyl(f"TripodLeg_{i}", 0.045, 0.032, 2.45, 6, m_iron,
                 location=(math.cos(a) * 0.65, math.sin(a) * 0.65, 1.05),
                 rotation=(0, 0.46, a + math.pi), parent=root)
    make_cyl("TripodRing", 0.14, 0.14, 0.08, 10, m_iron, location=(0, 0, 2.08), parent=root)
    make_cyl("KettleChain", 0.025, 0.025, 0.82, 6, m_iron, location=(0, 0, 1.65), parent=root)
    make_cyl("Cauldron_Body", 0.36, 0.42, 0.46, 14, m_copper, location=(0, 0, 1.05), parent=root)
    make_cyl("Cauldron_Rim", 0.45, 0.45, 0.07, 14, m_iron, location=(0, 0, 1.28), parent=root)

    export_glb("prop_hearth_campfire.glb")


# ============================================================================
# 3. NEUE BEGEHBARE BURGMAUER UM HALLSTEIN (4m-Segment, Wehrgang y=2.65m)
# ============================================================================
def build_hallstein_wall():
    clear_scene()
    m_wall = make_mat("HallsteinAshlar", (0.30, 0.29, 0.27), roughness=0.88)
    m_cap = make_mat("WallCapstone", (0.38, 0.36, 0.33), roughness=0.78)
    m_timber = make_mat("WalkwayTimber", (0.32, 0.22, 0.13), roughness=0.82)
    m_iron = make_mat("WallIron", (0.16, 0.16, 0.18), roughness=0.45, metallic=0.82)

    root = bpy.data.objects.new("HallsteinWallRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # Abgeschrägter Sockel + Hauptmauer (4.0m entlang X, 2.6m Tiefe entlang Y)
    make_box("Wall_Plinth", 4.02, 2.55, 0.75, m_cap, location=(0, 0, 0.375), bevel=0.04, parent=root)
    make_box("Wall_Core", 4.02, 2.20, 1.95, m_wall, location=(0, 0, 1.70), bevel=0.03, parent=root)

    # Wehrgang-Bohlen auf Z = 2.68 m (begehbar für Patrouillen-NPCs!)
    for i in range(6):
        py = -0.78 + i * 0.31
        make_box(f"DeckPlank_{i}", 4.00, 0.27, 0.08, m_timber, location=(0, py, 2.71), bevel=0.015, parent=root)

    # Äußere Brustwehr & Zinnen (zeigt nach +Y in Blender = -Z außen in Three.js)
    make_box("Outer_Parapet", 4.02, 0.48, 0.65, m_wall, location=(0, 0.88, 3.00), bevel=0.03, parent=root)
    for mx in (-1.35, 0.0, 1.35):
        make_box(f"Merlon_{mx:.1f}", 0.82, 0.52, 0.68, m_wall, location=(mx, 0.88, 3.62), bevel=0.03, parent=root)
        make_box(f"MerlonCap_{mx:.1f}", 0.90, 0.58, 0.12, m_cap, location=(mx, 0.88, 3.98), bevel=0.02, parent=root)

    # Innere niedrige Brüstung + Holzkonsolen (Stadtseite)
    make_box("Inner_Rail", 4.00, 0.22, 0.42, m_timber, location=(0, -0.98, 2.92), bevel=0.02, parent=root)
    for bx in (-1.5, 0.0, 1.5):
        make_box(f"Corbel_{bx:.1f}", 0.24, 0.55, 0.45, m_timber, location=(bx, -1.05, 2.40), rotation=(0.35, 0, 0), parent=root)
        make_box(f"Buttress_{bx:.1f}", 0.42, 0.38, 2.45, m_cap, location=(bx, 1.18, 1.225), bevel=0.03, parent=root)

    # Eisen-Fackelhalter an der Innenseite
    make_cyl("IronSconce", 0.06, 0.04, 0.55, 6, m_iron, location=(0, -1.16, 2.15), rotation=(-0.4, 0, 0), parent=root)

    export_glb("wall_hallstein_walkable.glb")


# ============================================================================
# 4. BENUTZBARE & BEWEGLICHE DEKORATIONSOBJEKTE (4 einzelne GLBs)
# ============================================================================
def build_decor_wind_vane():
    clear_scene()
    m_stone = make_mat("VaneStone", (0.28, 0.28, 0.30), roughness=0.84)
    m_bronze = make_mat("VaneBronze", (0.62, 0.46, 0.22), roughness=0.34, metallic=0.85)
    m_crystal = make_mat("VaneCrystal", (0.45, 0.85, 1.0), roughness=0.15,
                         emission=(0.35, 0.78, 1.0), emission_strength=1.8)
    root = bpy.data.objects.new("WindVaneRoot", None)
    bpy.context.scene.collection.objects.link(root)

    make_cyl("Vane_Base", 0.48, 0.36, 0.55, 8, m_stone, location=(0, 0, 0.275), parent=root)
    make_cyl("Vane_Pole", 0.08, 0.06, 3.2, 8, m_bronze, location=(0, 0, 2.1), parent=root)
    spinner = bpy.data.objects.new("VaneSpinner", None)
    bpy.context.scene.collection.objects.link(spinner)
    spinner.parent = root
    spinner.location = (0, 0, 3.65)
    make_box("Vane_Arrow", 1.55, 0.06, 0.14, m_bronze, location=(0, 0, 0), bevel=0.015, parent=spinner)
    make_box("Vane_Tail", 0.42, 0.04, 0.44, m_bronze, location=(-0.62, 0, 0.06), bevel=0.01, parent=spinner)
    make_octa_crystal("Vane_Tip", 0.13, 0.42, m_crystal, location=(0.82, 0, 0), rotation=(0, math.pi / 2, 0), parent=spinner)
    export_glb("decor_wind_vane.glb")


def build_decor_bell_stand():
    clear_scene()
    m_wood = make_mat("BellWood", (0.30, 0.20, 0.12), roughness=0.82)
    m_bronze = make_mat("BellBronze", (0.64, 0.48, 0.20), roughness=0.32, metallic=0.88)
    m_iron = make_mat("BellIron", (0.14, 0.14, 0.16), roughness=0.45, metallic=0.85)
    root = bpy.data.objects.new("BellStandRoot", None)
    bpy.context.scene.collection.objects.link(root)

    for sx in (-0.82, 0.82):
        make_box(f"Post_{sx:.1f}", 0.18, 0.18, 2.45, m_wood, location=(sx, 0, 1.225), bevel=0.02, parent=root)
        make_box(f"Foot_{sx:.1f}", 0.28, 0.85, 0.16, m_wood, location=(sx, 0, 0.08), bevel=0.02, parent=root)
    make_box("CrossBeam", 2.05, 0.22, 0.22, m_wood, location=(0, 0, 2.42), bevel=0.02, parent=root)
    make_box("RoofL", 2.15, 0.55, 0.10, m_wood, location=(0, 0.22, 2.66), rotation=(0.42, 0, 0), parent=root)
    make_box("RoofR", 2.15, 0.55, 0.10, m_wood, location=(0, -0.22, 2.66), rotation=(-0.42, 0, 0), parent=root)

    bell = bpy.data.objects.new("SwingingBell", None)
    bpy.context.scene.collection.objects.link(bell)
    bell.parent = root
    bell.location = (0, 0, 2.30)
    make_cyl("B_Rod", 0.04, 0.04, 0.45, 6, m_iron, location=(0, 0, -0.22), parent=bell)
    make_cyl("B_Cup", 0.42, 0.26, 0.58, 16, m_bronze, location=(0, 0, -0.68), parent=bell)
    make_cyl("B_Rim", 0.48, 0.42, 0.12, 16, m_bronze, location=(0, 0, -0.98), parent=bell)
    export_glb("decor_bell_stand.glb")


def build_decor_grindstone():
    clear_scene()
    m_wood = make_mat("GrindWood", (0.31, 0.21, 0.12), roughness=0.84)
    m_stone = make_mat("GrindStone", (0.52, 0.50, 0.46), roughness=0.92)
    m_iron = make_mat("GrindIron", (0.16, 0.16, 0.18), roughness=0.42, metallic=0.86)
    root = bpy.data.objects.new("GrindstoneRoot", None)
    bpy.context.scene.collection.objects.link(root)

    make_box("Trough", 1.15, 0.56, 0.34, m_wood, location=(0, 0, 0.62), bevel=0.02, parent=root)
    for sx in (-0.46, 0.46):
        for sy in (-0.22, 0.22):
            make_box(f"Leg_{sx:.1f}_{sy:.1f}", 0.11, 0.11, 0.68, m_wood, location=(sx, sy, 0.34), parent=root)

    wheel = bpy.data.objects.new("GrindWheel", None)
    bpy.context.scene.collection.objects.link(wheel)
    wheel.parent = root
    wheel.location = (0, 0, 1.02)
    make_cyl("Wheel_Disc", 0.46, 0.46, 0.16, 20, m_stone, location=(0, 0, 0), rotation=(math.pi / 2, 0, 0), parent=wheel)
    make_cyl("Wheel_Axle", 0.05, 0.05, 0.72, 8, m_iron, location=(0, 0, 0), rotation=(math.pi / 2, 0, 0), parent=wheel)
    make_box("Wheel_Crank", 0.22, 0.06, 0.06, m_iron, location=(0.11, 0.38, 0), parent=wheel)
    export_glb("decor_grindstone.glb")


def build_decor_resonance_lantern():
    clear_scene()
    m_iron = make_mat("LanternIron", (0.14, 0.15, 0.17), roughness=0.40, metallic=0.88)
    m_bronze = make_mat("LanternBronze", (0.58, 0.44, 0.22), roughness=0.36, metallic=0.84)
    m_core = make_mat("LanternGlow", (1.0, 0.62, 0.22), roughness=0.2,
                      emission=(1.0, 0.58, 0.18), emission_strength=2.6)
    root = bpy.data.objects.new("ResonanceLanternRoot", None)
    bpy.context.scene.collection.objects.link(root)

    make_cyl("Post_Base", 0.34, 0.24, 0.35, 8, m_iron, location=(0, 0, 0.175), parent=root)
    make_cyl("Post_Shaft", 0.09, 0.07, 2.85, 8, m_iron, location=(0, 0, 1.75), parent=root)
    make_box("Post_Arm", 0.82, 0.09, 0.09, m_iron, location=(0.36, 0, 3.08), bevel=0.015, parent=root)

    cage = bpy.data.objects.new("LanternCage", None)
    bpy.context.scene.collection.objects.link(cage)
    cage.parent = root
    cage.location = (0.72, 0, 3.02)
    make_cyl("Cage_Chain", 0.025, 0.025, 0.28, 6, m_iron, location=(0, 0, -0.14), parent=cage)
    make_cyl("Cage_Cap", 0.28, 0.12, 0.18, 6, m_bronze, location=(0, 0, -0.34), parent=cage)
    make_octa_crystal("Lantern_Core", 0.16, 0.46, m_core, location=(0, 0, -0.62), parent=cage)
    make_cyl("Cage_Bottom", 0.12, 0.24, 0.14, 6, m_bronze, location=(0, 0, -0.88), parent=cage)
    export_glb("decor_resonance_lantern.glb")


if __name__ == "__main__":
    build_monument_resonanzhalle()
    build_hearth_campfire()
    build_hallstein_wall()
    build_decor_wind_vane()
    build_decor_bell_stand()
    build_decor_grindstone()
    build_decor_resonance_lantern()
    print("[DONE] Alle 7 Emberwild-GLB-Assets erfolgreich erzeugt.")
