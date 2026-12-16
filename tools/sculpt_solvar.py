"""
Blender 4.2 Sculpt & Export Script: Solvar, der Schwellenrichter (assets/models/rigs/solvar.glb)
-----------------------------------------------------------------------------------------------
Erschafft den neuen Flaggschiff-Boss der Stillen Station (ersetzt den alten ASHFALL-Varkhul):
  • Hochgewachsener (~5,6 m) Kristallschmied-Ritter & Schwellenrichter aus geschwärztem
    Uldrun-Basalt, brüniertem Messing, Alabaster-Visier und glühenden Resonanz-Kristallen.
  • 12 sauber getrennte, lokal zentrierte Meshes mit Vertex-Color RGBA (RGB = Albedo,
    Alpha = leuchtende Resonanz-Ader-Maske für den dynamischen 3-Phasen-Shader in solvarBody.js):
      torso, heart, head, pauldron, upperarm, forearm, halberd,
      ring_outer, ring_mid, ring_inner, shard, skirt, leg

Aufruf:
  F:\_blender\blender.exe -b -P F:\Emberwild\tools\sculpt_solvar.py
"""
import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector, Euler

OUT_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "assets", "models", "rigs", "solvar.glb"))

# Material-Slot-Definitionen: (Name, BaseColorRGBA, Metallic, Roughness, EmissiveRGB, EmissiveStrength)
MAT_DEFS = [
    ("SolvarBasalt",      (0.115, 0.112, 0.140, 1.0), 0.22, 0.72, (0.0, 0.0, 0.0), 0.0),   # 0
    ("SolvarBasaltLight", (0.215, 0.210, 0.252, 1.0), 0.30, 0.58, (0.0, 0.0, 0.0), 0.0),   # 1
    ("SolvarObsidian",    (0.055, 0.052, 0.075, 1.0), 0.42, 0.32, (0.0, 0.0, 0.0), 0.0),   # 2
    ("SolvarBrass",       (0.840, 0.620, 0.265, 1.0), 0.88, 0.28, (0.0, 0.0, 0.0), 0.0),   # 3
    ("SolvarAlabaster",   (0.885, 0.855, 0.790, 1.0), 0.06, 0.36, (0.0, 0.0, 0.0), 0.0),   # 4
    ("SolvarVelvet",      (0.220, 0.062, 0.088, 1.0), 0.05, 0.86, (0.0, 0.0, 0.0), 0.0),   # 5
    ("SolvarCrystal",     (1.000, 0.860, 0.480, 1.0), 0.12, 0.16, (1.0, 0.76, 0.30), 2.2), # 6
]

# Farb- & Material-Zuordnung: (R, G, B, GlowMask, MatIndex)
BASALT      = (0.115, 0.112, 0.140, 0.00, 0)
BASALT_LITE = (0.215, 0.210, 0.252, 0.02, 1)
OBSIDIAN    = (0.055, 0.052, 0.075, 0.00, 2)
BRASS       = (0.840, 0.620, 0.265, 0.08, 3)
BRASS_DARK  = (0.560, 0.405, 0.175, 0.02, 3)
ALABASTER   = (0.885, 0.855, 0.790, 0.04, 4)
VELVET      = (0.220, 0.062, 0.088, 0.00, 5)
VEIN_SOFT   = (0.960, 0.800, 0.480, 0.68, 6)
VEIN_GLOW   = (1.000, 0.920, 0.680, 1.00, 6)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_materials():
    mats = []
    for name, base, met, rough, em_col, em_str in MAT_DEFS:
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Base Color"].default_value = base
        bsdf.inputs["Metallic"].default_value = met
        bsdf.inputs["Roughness"].default_value = rough
        if em_str > 0.0 and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*em_col, 1.0)
            bsdf.inputs["Emission Strength"].default_value = em_str
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
        mats.append(mat)
    return mats


def paint_verts(bm, verts, col):
    rgba = col[:4]
    mat_idx = col[4] if len(col) > 4 else 0
    layer = bm.loops.layers.color.get("Color")
    if layer is None:
        layer = bm.loops.layers.color.new("Color")
    vset = set(verts)
    for f in bm.faces:
        if all(v in vset for v in f.verts):
            f.material_index = mat_idx
        for l in f.loops:
            if l.vert in vset:
                l[layer] = rgba


def add_box(bm, sx, sy, sz, pos=(0, 0, 0), rot=(0, 0, 0), col=BASALT, bevel=0.0):
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res["verts"]
    mat = Matrix.Translation(pos) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.transform(bm, matrix=mat, verts=verts)
    if bevel > 0.0:
        edges = list({e for v in verts for e in v.link_edges})
        b = bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
        verts = list(set(verts) | set(b.get("verts", [])))
    paint_verts(bm, verts, col)
    return verts


def add_loft(bm, profiles, col=BASALT, cap_start=True, cap_end=True, smooth=True):
    """profiles: list of (z, rx, ry, y_off, twist, n_seg) or list of rings of (x, y, z)."""
    rings = []
    for prof in profiles:
        if isinstance(prof[0], (tuple, list)):
            ring = [bm.verts.new(p) for p in prof]
        else:
            z, rx, ry, y_off, n_seg = prof
            ring = []
            for i in range(n_seg):
                a = (i / n_seg) * math.tau
                ring.append(bm.verts.new((math.cos(a) * rx, math.sin(a) * ry + y_off, z)))
        rings.append(ring)

    all_v = [v for r in rings for v in r]
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        n = len(r0)
        for i in range(n):
            j = (i + 1) % n
            try:
                f = bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
                f.smooth = smooth
            except ValueError:
                pass
    if cap_start and len(rings[0]) >= 3:
        try:
            bm.faces.new(list(reversed(rings[0])))
        except ValueError:
            pass
    if cap_end and len(rings[-1]) >= 3:
        try:
            bm.faces.new(rings[-1])
        except ValueError:
            pass
    paint_verts(bm, all_v, col)
    return all_v


def add_cylinder(bm, r1, r2, h, segs=16, pos=(0, 0, 0), rot=(0, 0, 0), col=BASALT, cap=True):
    res = bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h)
    verts = res["verts"]
    mat = Matrix.Translation(pos) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mat, verts=verts)
    for f in {f for v in verts for f in v.link_faces}:
        f.smooth = True
    paint_verts(bm, verts, col)
    return verts


def add_crystal(bm, rx, ry, h_top, h_bot, segs=6, pos=(0, 0, 0), rot=(0, 0, 0), col=VEIN_GLOW):
    """Faceted double-pointed crystal prism."""
    ring = [bm.verts.new((math.cos(i / segs * math.tau) * rx, math.sin(i / segs * math.tau) * ry, 0.0)) for i in range(segs)]
    v_top = bm.verts.new((0.0, 0.0, h_top))
    v_bot = bm.verts.new((0.0, 0.0, -h_bot))
    verts = ring + [v_top, v_bot]
    for i in range(segs):
        j = (i + 1) % segs
        f1 = bm.faces.new((ring[i], ring[j], v_top))
        f2 = bm.faces.new((ring[j], ring[i], v_bot))
        f1.smooth = False
        f2.smooth = False
    mat = Matrix.Translation(pos) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mat, verts=verts)
    paint_verts(bm, verts, col)
    return verts


def add_torus_ring(bm, R, r_rad, r_thick, segs=48, plane='XZ', pos=(0, 0, 0), col=BRASS, bevel_prof=True):
    """Beveled octagonal/hexagonal cross-section astrolabe ring in XZ plane (faces -Y/+Y in Blender = +Z/-Z in Three.js)."""
    if bevel_prof:
        prof = [
            (r_rad, 0.0),
            (r_rad * 0.72, r_thick * 0.72),
            (0.0, r_thick),
            (-r_rad * 0.72, r_thick * 0.72),
            (-r_rad, 0.0),
            (-r_rad * 0.72, -r_thick * 0.72),
            (0.0, -r_thick),
            (r_rad * 0.72, -r_thick * 0.72),
        ]
    else:
        prof = [(r_rad, r_thick), (-r_rad, r_thick), (-r_rad, -r_thick), (r_rad, -r_thick)]

    rings = []
    for i in range(segs):
        a = (i / segs) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for pr, pt in prof:
            rad = R + pr
            if plane == 'XZ':
                p = (ca * rad + pos[0], pt + pos[1], sa * rad + pos[2])
            else:
                p = (ca * rad + pos[0], sa * rad + pos[1], pt + pos[2])
            ring.append(bm.verts.new(p))
        rings.append(ring)

    pn = len(prof)
    for i in range(segs):
        j = (i + 1) % segs
        for k in range(pn):
            k2 = (k + 1) % pn
            f = bm.faces.new((rings[i][k], rings[j][k], rings[j][k2], rings[i][k2]))
            f.smooth = True
    all_v = [v for r in rings for v in r]
    paint_verts(bm, all_v, col)
    return all_v


def apply_box_uvs(bm, scale=0.85):
    """Saubere Triplanar-/Box-UV-Projektion für nahtlose PBR-Texturen auf jedem Bauteil."""
    uv_layer = bm.loops.layers.uv.verify()
    bm.normal_update()
    for f in bm.faces:
        nx, ny, nz = abs(f.normal.x), abs(f.normal.y), abs(f.normal.z)
        for l in f.loops:
            co = l.vert.co
            if nx >= ny and nx >= nz:
                u, v = co.y * scale, co.z * scale
            elif ny >= nx and ny >= nz:
                u, v = co.x * scale, co.z * scale
            else:
                u, v = co.x * scale, co.y * scale
            l[uv_layer].uv = (u, v)


def finalize_mesh(name, bm, mats):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uvs(bm, scale=0.85)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    for m in mats:
        obj.data.materials.append(m)
    bpy.context.collection.objects.link(obj)
    return obj


# ============================================================================
# 1. TORSO (Monumentaler Basalt-Kürass mit offenem Kristall-Reliquiar)
# ============================================================================
def build_torso(mat):
    bm = bmesh.new()
    # Skulptierter Kern-Torso (schmale Taille -> mächtige Schultern, nach -Y ausgerichtet)
    add_loft(bm, [
        (-0.88, 0.34, 0.25, 0.02, 16),
        (-0.55, 0.42, 0.30, 0.00, 16),
        (-0.15, 0.56, 0.38, -0.02, 16),
        (0.28,  0.74, 0.44, -0.03, 16),
        (0.62,  0.80, 0.40, 0.00, 16),
        (0.84,  0.46, 0.32, 0.02, 16),
    ], col=BASALT)

    # Offene sechseckige Brust-Fassung für das schwebende Kristallherz (Vorderseite -Y)
    add_torus_ring(bm, 0.32, 0.055, 0.07, segs=6, plane='XZ', pos=(0.0, -0.39, 0.12), col=BRASS, bevel_prof=True)
    add_torus_ring(bm, 0.25, 0.025, 0.035, segs=6, plane='XZ', pos=(0.0, -0.41, 0.12), col=VEIN_GLOW, bevel_prof=False)
    # Dunkle Reliquiar-Tiefe im Brustkern
    add_cylinder(bm, 0.24, 0.24, 0.16, segs=6, pos=(0.0, -0.31, 0.12), rot=(math.pi * 0.5, 0, 0), col=OBSIDIAN)

    # Geschmiedete Messing-Rippen & leuchtende Resonanz-Adern an beiden Flanken
    for s in (-1, 1):
        # Brustplatten-Flügel links/rechts
        add_box(bm, 0.44, 0.24, 0.58, pos=(s * 0.48, -0.26, 0.26), rot=(0.12, s * -0.18, s * 0.32), col=BASALT_LITE, bevel=0.035)
        add_box(bm, 0.36, 0.06, 0.05, pos=(s * 0.47, -0.39, 0.46), rot=(0.05, s * -0.22, s * 0.32), col=BRASS, bevel=0.01)
        # 4 geschwungene Bauch-/Rippen-Bögen
        for i in range(4):
            z = -0.12 - i * 0.17
            w = 0.36 - i * 0.045
            add_box(bm, w, 0.16, 0.065, pos=(s * (0.28 + (3 - i) * 0.035), -0.26 + i * 0.02, z), rot=(0.15, s * 0.24, s * 0.42), col=BRASS if i % 2 == 0 else BASALT_LITE, bevel=0.012)
            # Feine leuchtende Ader unter jeder Rippe
            add_box(bm, w * 0.78, 0.04, 0.02, pos=(s * (0.27 + (3 - i) * 0.03), -0.33 + i * 0.02, z - 0.045), rot=(0.15, s * 0.24, s * 0.42), col=VEIN_SOFT)

        # Schulter-Träger-Streben
        add_box(bm, 0.30, 0.38, 0.12, pos=(s * 0.66, 0.0, 0.66), rot=(0.0, s * -0.26, 0.0), col=BRASS, bevel=0.02)

    # Hoher geschmiedeter Richter-Kragen (Gorget) hinten und seitlich
    for i in range(7):
        a = -math.pi * 0.65 + (i / 6) * math.pi * 1.3  # Bogen um den Hinterkopf (+Y)
        cx = math.sin(a) * 0.46
        cy = math.cos(a) * 0.42 + 0.04
        add_box(bm, 0.22, 0.08, 0.42 + (1.0 - abs(i - 3) / 3.0) * 0.22, pos=(cx, cy, 0.90), rot=(-0.22, 0.0, -a), col=BASALT_LITE if i % 2 else BRASS, bevel=0.015)

    # Rücken-Siegel-Halterung (wo die 3 Astrolabium-Ringe verankert schweben)
    add_cylinder(bm, 0.26, 0.18, 0.24, segs=8, pos=(0.0, 0.46, 0.22), rot=(math.pi * 0.5, 0, 0), col=BRASS_DARK)
    add_crystal(bm, 0.14, 0.14, 0.24, 0.24, segs=6, pos=(0.0, 0.58, 0.22), rot=(math.pi * 0.5, 0, 0), col=VEIN_GLOW)

    return finalize_mesh("torso", bm, mat)


# ============================================================================
# 2. HEART (Schwebendes Kristallherz im offenen Brustkorb)
# ============================================================================
def build_heart(mat):
    bm = bmesh.new()
    add_crystal(bm, 0.16, 0.14, 0.34, 0.34, segs=6, pos=(0, 0, 0), col=VEIN_GLOW)
    add_torus_ring(bm, 0.24, 0.018, 0.018, segs=24, plane='XZ', col=BRASS, bevel_prof=False)
    res = add_torus_ring(bm, 0.20, 0.014, 0.014, segs=24, plane='XY', col=VEIN_SOFT, bevel_prof=False)
    bmesh.ops.rotate(bm, matrix=Euler((0.55, 0.4, 0.0)).to_matrix(), verts=res)
    return finalize_mesh("heart", bm, mat)


# ============================================================================
# 3. HEAD & 7-STRAHLEN-SIEGELKRONE (Alabaster-Visier + leuchtender Sehschlitz)
# ============================================================================
def build_head(mat):
    bm = bmesh.new()
    # Grundkopf / Helm aus dunklem Basalt
    add_loft(bm, [
        (-0.08, 0.16, 0.18, 0.02, 12),
        (0.10,  0.22, 0.25, 0.00, 12),
        (0.32,  0.27, 0.30, -0.02, 12),
        (0.56,  0.25, 0.28, 0.00, 12),
        (0.72,  0.14, 0.16, 0.02, 12),
    ], col=BASALT)

    # Skulptierte Alabaster-Richtermaske vorn (-Y), zweigeteilt links/rechts um den Sehschlitz
    for s in (-1, 1):
        add_box(bm, 0.145, 0.14, 0.46, pos=(s * 0.115, -0.22, 0.32), rot=(0.08, s * 0.12, s * -0.34), col=ALABASTER, bevel=0.022)
        # Scharfe Wangenplatte in Messing
        add_box(bm, 0.15, 0.07, 0.14, pos=(s * 0.18, -0.18, 0.24), rot=(0.0, 0.0, s * -0.55), col=BRASS, bevel=0.012)
        # Spitzes Kinn-Segment
        add_box(bm, 0.10, 0.09, 0.18, pos=(s * 0.055, -0.23, 0.08), rot=(-0.22, s * -0.15, s * -0.25), col=ALABASTER, bevel=0.015)

    # Vertikaler leuchtender Kristall-Sehschlitz in der Mitte der Maske!
    add_crystal(bm, 0.042, 0.042, 0.24, 0.18, segs=4, pos=(0.0, -0.285, 0.36), col=VEIN_GLOW)
    # Querschlitze wie ein feines Richter-Kreuz
    add_box(bm, 0.24, 0.03, 0.032, pos=(0.0, -0.285, 0.39), col=VEIN_GLOW)

    # Stirn-Diadem in Messing
    add_torus_ring(bm, 0.29, 0.032, 0.045, segs=12, plane='XY', pos=(0.0, -0.01, 0.56), col=BRASS, bevel_prof=True)

    # 7-Strahlen-Siegelkrone (ikonische Silhouette!)
    spires = [
        (0.0,   0.92, 0.075, -0.15),   # zentraler Kronenstrahl
        (-0.38, 0.68, 0.060, -0.10),
        (0.38,  0.68, 0.060, -0.10),
        (-0.82, 0.52, 0.052, 0.02),
        (0.82,  0.52, 0.052, 0.02),
        (-1.30, 0.38, 0.046, 0.12),
        (1.30,  0.38, 0.046, 0.12),
    ]
    for ang, h, r, tilt in spires:
        cx = math.sin(ang) * 0.28
        cy = -math.cos(ang) * 0.26
        add_cylinder(bm, r, r * 0.18, h, segs=6, pos=(cx, cy, 0.58 + h * 0.45), rot=(tilt, ang * 0.48, 0.0), col=BRASS, cap=True)
        # Leuchtender Kristall-Einsatz in jeder Kronenspitze
        if abs(ang) < 0.9:
            add_crystal(bm, r * 0.68, r * 0.68, h * 0.26, h * 0.16, segs=4, pos=(cx * 1.15, cy * 1.12, 0.58 + h * 0.88), rot=(tilt, ang * 0.48, 0.0), col=VEIN_GLOW)

    return finalize_mesh("head", bm, mat)


# ============================================================================
# 4. PAULDRON (3-lagiger gotischer Schulterpanzer mit Kristall-Kamm)
# ============================================================================
def build_pauldron(mat):
    bm = bmesh.new()
    # 3 gestaffelte gebogene Basalt-Schulterplatten (+X = nach außen)
    for i, (ox, oz, sx, sy, sz, ry) in enumerate([
        (0.18,  0.14, 0.68, 0.72, 0.14, -0.22),
        (0.36, -0.06, 0.58, 0.64, 0.12, -0.48),
        (0.46, -0.28, 0.48, 0.54, 0.10, -0.72),
    ]):
        add_box(bm, sx, sy, sz, pos=(ox, 0.0, oz), rot=(0.0, ry, 0.0), col=BASALT if i % 2 == 0 else BASALT_LITE, bevel=0.028)
        # Vergoldete Außenkante
        add_box(bm, sx + 0.03, sy + 0.03, 0.035, pos=(ox + 0.03, 0.0, oz + 0.05), rot=(0.0, ry, 0.0), col=BRASS, bevel=0.008)

    # Aufstrebender Messing-Flügelkamm & leuchtendes Prisma
    add_box(bm, 0.12, 0.56, 0.44, pos=(0.14, 0.0, 0.34), rot=(0.0, -0.35, 0.0), col=BRASS, bevel=0.02)
    add_crystal(bm, 0.075, 0.16, 0.30, 0.16, segs=4, pos=(0.18, 0.0, 0.42), rot=(0.0, -0.35, 0.0), col=VEIN_GLOW)
    return finalize_mesh("pauldron", bm, mat)


# ============================================================================
# 5. UPPERARM & FOREARM (Artikulierte Rüstungsarme + Kristall-Handschuh)
# ============================================================================
def build_upperarm(mat):
    bm = bmesh.new()
    # Ursprung = Schultergelenk, hängt nach -Z (Länge 1.15 m)
    add_loft(bm, [
        (0.05,  0.22, 0.22, 0.0, 10),
        (-0.35, 0.24, 0.24, 0.0, 10),
        (-0.85, 0.19, 0.20, 0.0, 10),
        (-1.15, 0.17, 0.18, 0.0, 10),
    ], col=BASALT)
    # Messing-Ringe & leuchtende Ader
    add_torus_ring(bm, 0.22, 0.028, 0.035, segs=10, plane='XY', pos=(0, 0, -0.55), col=BRASS)
    add_box(bm, 0.05, 0.06, 0.78, pos=(0.21, 0.0, -0.58), col=VEIN_SOFT)
    # Spitzes Ellbogen-Schild
    add_box(bm, 0.26, 0.28, 0.22, pos=(0.06, 0.10, -1.08), rot=(0.35, 0.2, 0.0), col=BRASS, bevel=0.025)
    return finalize_mesh("upperarm", bm, mat)


def build_forearm(mat):
    bm = bmesh.new()
    # Ursprung = Ellbogen, hängt nach -Z (Länge 1.25 m, Hand bei -1.15 m)
    add_loft(bm, [
        (0.04,  0.19, 0.19, 0.0, 10),
        (-0.38, 0.23, 0.25, 0.0, 10),
        (-0.88, 0.17, 0.20, 0.0, 10),
        (-1.12, 0.16, 0.19, 0.0, 10),
    ], col=BASALT_LITE)
    # Äußere Unterarm-Klinge + leuchtende Rune
    add_box(bm, 0.10, 0.26, 0.76, pos=(0.18, 0.04, -0.52), rot=(0.0, 0.1, 0.0), col=BRASS, bevel=0.02)
    add_crystal(bm, 0.035, 0.045, 0.36, 0.36, segs=4, pos=(0.23, 0.04, -0.52), col=VEIN_GLOW)
    # Gepanzerte Richter-Hand (Faust/Griff)
    add_box(bm, 0.22, 0.26, 0.26, pos=(0.0, -0.02, -1.16), col=BASALT, bevel=0.03)
    add_box(bm, 0.24, 0.08, 0.07, pos=(0.0, -0.15, -1.12), col=BRASS, bevel=0.012)
    for fi in range(4):
        fx = -0.08 + fi * 0.055
        add_box(bm, 0.042, 0.09, 0.20, pos=(fx, -0.11, -1.30), rot=(0.35, 0, 0), col=BASALT_LITE, bevel=0.008)
    return finalize_mesh("forearm", bm, mat)


# ============================================================================
# 6. HALBERD (4,9 m Resonanz-Siegelklinge / Zeremonial-Hellebarde)
# ============================================================================
def build_halberd(mat):
    bm = bmesh.new()
    # Ursprung = Griffpunkt; Schaft von -1.65 m (Knauf) bis +3.25 m (Speerspitze)
    add_cylinder(bm, 0.052, 0.058, 4.45, segs=10, pos=(0, 0, 0.65), col=OBSIDIAN)
    # Messing-Griffbänder
    for z in (-1.35, -0.35, 0.45, 1.55, 2.15):
        add_torus_ring(bm, 0.072, 0.024, 0.035, segs=10, plane='XY', pos=(0, 0, z), col=BRASS)
    # Unterer Gegengewichts-Kristallknauf
    add_cylinder(bm, 0.09, 0.04, 0.28, segs=6, pos=(0, 0, -1.68), col=BRASS)
    add_crystal(bm, 0.08, 0.08, 0.14, 0.34, segs=6, pos=(0, 0, -1.86), col=VEIN_GLOW)

    # Astrolabium-Parierring am Klingenkopf
    add_torus_ring(bm, 0.28, 0.038, 0.042, segs=16, plane='XZ', pos=(0, 0, 2.32), col=BRASS)
    add_crystal(bm, 0.14, 0.10, 0.28, 0.28, segs=6, pos=(0, 0, 2.32), col=VEIN_GLOW)

    # Gewaltige Halbmond-Richterklinge (-Y = nach vorn/Schneide, +Y = Gegen-Dorn)
    # Hauptkörper aus Basalt
    add_box(bm, 0.07, 0.68, 1.12, pos=(0, -0.44, 2.58), rot=(0.14, 0, 0), col=BASALT_LITE, bevel=0.02)
    add_box(bm, 0.055, 0.44, 0.56, pos=(0, -0.62, 3.06), rot=(-0.38, 0, 0), col=BASALT_LITE, bevel=0.015)
    add_box(bm, 0.055, 0.40, 0.52, pos=(0, -0.58, 2.02), rot=(0.45, 0, 0), col=BASALT_LITE, bevel=0.015)
    # Glühende Kristall-Schneide entlang der gesamten Klingenfront!
    add_box(bm, 0.032, 0.16, 1.24, pos=(0, -0.82, 2.58), rot=(0.10, 0, 0), col=VEIN_GLOW, bevel=0.008)
    add_box(bm, 0.028, 0.14, 0.60, pos=(0, -0.86, 3.12), rot=(-0.40, 0, 0), col=VEIN_GLOW, bevel=0.006)
    add_box(bm, 0.028, 0.14, 0.54, pos=(0, -0.80, 1.98), rot=(0.46, 0, 0), col=VEIN_GLOW, bevel=0.006)
    # Vergoldete Klingen-Einfassung
    add_box(bm, 0.09, 0.18, 0.96, pos=(0, -0.14, 2.58), col=BRASS, bevel=0.018)

    # Rückwärtiger Konter-Dorn
    add_crystal(bm, 0.06, 0.08, 0.52, 0.14, segs=4, pos=(0, 0.36, 2.52), rot=(-1.35, 0, 0), col=BRASS)
    add_crystal(bm, 0.035, 0.05, 0.36, 0.10, segs=4, pos=(0, 0.54, 2.58), rot=(-1.35, 0, 0), col=VEIN_GLOW)

    # Lange Speerspitze ganz oben
    add_crystal(bm, 0.075, 0.11, 0.98, 0.18, segs=4, pos=(0, 0.0, 3.24), col=BRASS)
    add_crystal(bm, 0.045, 0.07, 0.82, 0.14, segs=4, pos=(0, -0.02, 3.36), col=VEIN_GLOW)

    return finalize_mesh("halberd", bm, mat)


# ============================================================================
# 7. DREI MONUMENTALE ASTROLABIUM-SIEGELRINGE (ring_outer, ring_mid, ring_inner)
# ============================================================================
def build_ring_outer(mat):
    bm = bmesh.new()
    # Haupt-Messingring + Basalt-Außenkranz (in Blender XZ-Ebene -> Three.js XY-Ebene)
    add_torus_ring(bm, 2.48, 0.11, 0.075, segs=48, plane='XZ', col=BRASS)
    add_torus_ring(bm, 2.62, 0.045, 0.045, segs=48, plane='XZ', col=BASALT_LITE)
    add_torus_ring(bm, 2.38, 0.025, 0.025, segs=48, plane='XZ', col=VEIN_SOFT, bevel_prof=False)
    # 12 Knoten-Zähne & 12 glühende Resonanz-Kristalle (symbolisieren die 12 Knoten Vaeliths!)
    for i in range(12):
        a = (i / 12) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        is_card = (i % 3 == 0)
        sz = 0.44 if is_card else 0.24
        # Zahn nach außen (in XZ-Ebene: Drehung um Y)
        add_box(bm, sz, 0.08, 0.14 if is_card else 0.09, pos=(ca * (2.66 + sz * 0.42), 0.0, sa * (2.66 + sz * 0.42)), rot=(0.0, -a, 0.0), col=BRASS if is_card else BASALT_LITE, bevel=0.015)
        add_crystal(bm, 0.065 if is_card else 0.045, 0.065 if is_card else 0.045, 0.18 if is_card else 0.11, 0.12, segs=4, pos=(ca * 2.48, 0.0, sa * 2.48), rot=(0.0, math.pi * 0.5 - a, 0.0), col=VEIN_GLOW)
    return finalize_mesh("ring_outer", bm, mat)


def build_ring_mid(mat):
    bm = bmesh.new()
    add_torus_ring(bm, 1.82, 0.085, 0.06, segs=40, plane='XZ', col=BASALT_LITE)
    add_torus_ring(bm, 1.74, 0.032, 0.032, segs=40, plane='XZ', col=BRASS)
    for i in range(4):
        a = (i / 4) * math.tau + math.pi * 0.25
        ca, sa = math.cos(a), math.sin(a)
        add_crystal(bm, 0.08, 0.08, 0.34, 0.22, segs=4, pos=(ca * 1.86, 0.0, sa * 1.86), rot=(0.0, math.pi * 0.5 - a, 0.0), col=VEIN_GLOW)
        add_box(bm, 0.32, 0.09, 0.12, pos=(ca * 1.82, 0.0, sa * 1.82), rot=(0.0, -a, 0.0), col=BRASS, bevel=0.012)
    return finalize_mesh("ring_mid", bm, mat)


def build_ring_inner(mat):
    bm = bmesh.new()
    add_torus_ring(bm, 1.22, 0.055, 0.045, segs=32, plane='XZ', col=BRASS)
    add_torus_ring(bm, 1.16, 0.022, 0.022, segs=32, plane='XZ', col=VEIN_GLOW, bevel_prof=False)
    for i in range(8):
        a = (i / 8) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        add_box(bm, 0.16, 0.06, 0.06, pos=(ca * 1.24, 0.0, sa * 1.24), rot=(0.0, -a, 0.0), col=BRASS_DARK, bevel=0.008)
    return finalize_mesh("ring_inner", bm, mat)


# ============================================================================
# 8. SHARD (Schwebende Kristall-Klinge / Richtsplitter – 6x instanziert!)
# ============================================================================
def build_shard(mat):
    bm = bmesh.new()
    # Zeigt in Blender nach +Z (= Three.js +Y); glühende Kristall-Klinge in Basalt-Fassung
    add_crystal(bm, 0.12, 0.055, 0.96, 0.42, segs=4, pos=(0, 0, 0.08), col=VEIN_GLOW)
    # Geschmiedete Basalt- & Messing-Klammer um die Basis
    add_box(bm, 0.30, 0.11, 0.32, pos=(0, 0, -0.14), col=BASALT, bevel=0.018)
    add_box(bm, 0.34, 0.13, 0.08, pos=(0, 0, -0.02), col=BRASS, bevel=0.012)
    add_box(bm, 0.16, 0.08, 0.48, pos=(0, 0, 0.24), col=BASALT_LITE, bevel=0.012)
    return finalize_mesh("shard", bm, mat)


# ============================================================================
# 9. SKIRT & LEG (Zeremonial-Waffenrock & Rüstungsbeine)
# ============================================================================
def build_skirt(mat):
    bm = bmesh.new()
    # Hüftgürtel & zentrales Siegel-Schloss
    add_torus_ring(bm, 0.44, 0.09, 0.11, segs=12, plane='XY', pos=(0, 0, 0.0), col=BRASS)
    add_crystal(bm, 0.10, 0.08, 0.16, 0.16, segs=4, pos=(0, -0.49, 0.0), col=VEIN_GLOW)
    # 6 lange schwebende Panzer- & Samt-Schöße (Tassets) rund um die Hüfte
    panels = [
        (0.0,         0.38, 1.55, 0.18, VELVET),     # vorn
        (math.pi,     0.58, 1.85, -0.22, VELVET),    # langer Rücken-Umhang
        (0.82,        0.34, 1.48, 0.20, BASALT),     # vorn-links
        (-0.82,       0.34, 1.48, 0.20, BASALT),     # vorn-rechts
        (2.25,        0.42, 1.68, -0.18, BASALT_LITE),
        (-2.25,       0.42, 1.68, -0.18, BASALT_LITE),
    ]
    for ang, w, h, flare, col in panels:
        ca, sa = math.sin(ang), -math.cos(ang)
        px = ca * 0.48
        py = sa * 0.44
        add_box(bm, w, 0.085, h, pos=(px * 1.25, py * 1.25, -h * 0.52), rot=(flare * math.cos(ang), flare * math.sin(ang), ang), col=col, bevel=0.016)
        # Messing-Saum + leuchtende Rune am unteren Ende
        add_box(bm, w * 0.92, 0.095, 0.06, pos=(px * 1.42, py * 1.42, -h * 0.96), rot=(flare * math.cos(ang), flare * math.sin(ang), ang), col=BRASS, bevel=0.01)
        add_box(bm, w * 0.55, 0.10, 0.025, pos=(px * 1.38, py * 1.38, -h * 0.86), rot=(flare * math.cos(ang), flare * math.sin(ang), ang), col=VEIN_SOFT)
    return finalize_mesh("skirt", bm, mat)


def build_leg(mat):
    bm = bmesh.new()
    # Ursprung = Hüftgelenk, reicht bis -2.18 m (Fußsohle)
    add_loft(bm, [
        (0.05,  0.22, 0.23, 0.0, 10),
        (-0.65, 0.20, 0.22, 0.0, 10),
        (-1.05, 0.17, 0.19, 0.0, 10),
        (-1.65, 0.18, 0.21, 0.0, 10),
        (-2.05, 0.14, 0.16, 0.0, 10),
    ], col=BASALT)
    # Markante Knie-Spitze in Messing + leuchtende Schienbein-Ader
    add_crystal(bm, 0.13, 0.12, 0.22, 0.18, segs=4, pos=(0, -0.22, -1.02), rot=(0.25, 0, 0), col=BRASS)
    add_box(bm, 0.05, 0.06, 0.82, pos=(0, -0.20, -1.52), col=VEIN_SOFT)
    # Gepanzerter Sabaton-Stiefel
    add_box(bm, 0.26, 0.54, 0.20, pos=(0, -0.14, -2.10), col=BASALT_LITE, bevel=0.035)
    add_box(bm, 0.20, 0.18, 0.08, pos=(0, -0.36, -2.12), col=BRASS, bevel=0.015)
    return finalize_mesh("leg", bm, mat)


def main():
    clear_scene()
    mats = make_materials()

    objs = [
        build_torso(mats),
        build_heart(mats),
        build_head(mats),
        build_pauldron(mats),
        build_upperarm(mats),
        build_forearm(mats),
        build_halberd(mats),
        build_ring_outer(mats),
        build_ring_mid(mats),
        build_ring_inner(mats),
        build_shard(mats),
        build_skirt(mats),
        build_leg(mats),
    ]

    total_tris = 0
    for o in objs:
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        # Triangulate check count
        total_tris += sum(max(1, len(p.vertices) - 2) for p in o.data.polygons)
        print(f"  [solvar] mesh '{o.name}': {len(o.data.vertices)} verts, {len(o.data.polygons)} polys")

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_vertex_color='ACTIVE',
        export_materials='EXPORT',
    )
    print(f"[solvar] Exported {OUT_PATH} ({len(objs)} meshes, ~{total_tris} tris)")


if __name__ == "__main__":
    main()
