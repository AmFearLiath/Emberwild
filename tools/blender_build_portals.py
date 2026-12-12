"""
Emberwild — Blender 4.2.3 LTS Portal & Obelisk Pack (PBR-Textured GLBs)
Erzeugt 3 markante, geschichtstreue Portale mit echten 512x512 PBR-Texturen (Albedo + Normal + Roughness):
  1. portal_travel_gate.glb    – Glut-Reiseportal (gestuftes Podest, Keilstein-Torbogen, Bronze-Spangen, Glut-Vortex)
  2. portal_rift_obelisk.glb   – Geflechtriss-Portal (drei Runen-Pfeiler, rotierende Ringe, violetter Riss-Kern)
  3. portal_station_obelisk.glb – Uldrun-Station-Obelisk (achteckiges Podest, Stein-Obelisk, cyan-blauer Kristallkern)
"""
import math
import os
import tempfile
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)
_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_portals_")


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
    nm.inputs["Strength"].default_value = 1.0
    nt.links.new(tn.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_simple_mat(name, base_color, roughness=0.45, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = 'BLEND'
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def build_materials(size=512):
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    rows, cols = 8, 4
    ri = np.floor(yy * rows).astype(np.int32)
    us = (xx * cols + (ri % 2) * 0.5) % cols
    ci = np.floor(us).astype(np.int32)
    fu, fv = us - ci, (yy * rows) - ri
    nf = _fbm(size, 14, 4, seed=11)
    nm = _fbm(size, 6, 3, seed=23)
    edge = np.minimum(np.minimum(fu, 1 - fu) * 1.15, np.minimum(fv, 1 - fv)) + (nf - 0.5) * 0.025
    sm = np.clip((edge - 0.03) / 0.045, 0.0, 1.0)
    ao = np.clip((edge - 0.02) / 0.14, 0.74, 1.0)
    bh = (((ri * 73856093) ^ (ci * 19349663)) & 0xFF).astype(np.float32) / 255.0

    # Warmer Naturstein (passend zu Hallstein!)
    bt = (0.41 + bh * 0.14 + (nm - 0.5) * 0.08 + (nf - 0.5) * 0.05) * ao
    al_st = np.stack([bt * 1.04 * sm + 0.20 * (1 - sm), bt * 0.98 * sm + 0.195 * (1 - sm), bt * 0.90 * sm + 0.185 * (1 - sm)], axis=-1)
    m_stone = make_pbr_mat("PortalStone", al_st, sm * (0.65 + 0.35 * nf), np.clip(0.82 - nf * 0.12, 0.65, 0.96), 0.04, 2.5)

    # Kühler, dunklerer Schiefer-/Obsidianstein für den Geflechtriss
    dt = (0.28 + bh * 0.10 + (nm - 0.5) * 0.06 + (nf - 0.5) * 0.05) * ao
    al_obs = np.stack([dt * 0.92 * sm + 0.14 * (1 - sm), dt * 0.90 * sm + 0.13 * (1 - sm), dt * 1.08 * sm + 0.18 * (1 - sm)], axis=-1)
    m_obsidian = make_pbr_mat("RiftObsidian", al_obs, sm * (0.65 + 0.35 * nf), np.clip(0.68 - nf * 0.14, 0.48, 0.88), 0.12, 2.7)

    return {
        "stone": m_stone,
        "obsidian": m_obsidian,
        "bronze": make_simple_mat("PortalBronze", (0.62, 0.46, 0.22), roughness=0.32, metallic=0.86),
        "iron": make_simple_mat("PortalIron", (0.22, 0.23, 0.27), roughness=0.40, metallic=0.88),
        "ember_core": make_simple_mat("EmberVortex", (1.0, 0.52, 0.14), roughness=0.18, emission=(1.0, 0.48, 0.12), emission_strength=2.8, alpha=0.82),
        "ember_glow": make_simple_mat("EmberRune", (1.0, 0.62, 0.18), roughness=0.22, emission=(1.0, 0.55, 0.15), emission_strength=2.4),
        "rift_core": make_simple_mat("RiftCrystal", (0.72, 0.28, 1.0), roughness=0.14, metallic=0.15, emission=(0.68, 0.22, 1.0), emission_strength=3.0),
        "rift_vein": make_simple_mat("RiftVein", (0.82, 0.42, 1.0), roughness=0.20, emission=(0.75, 0.32, 1.0), emission_strength=2.2),
        "station_core": make_simple_mat("StationCrystal", (0.34, 0.80, 1.0), roughness=0.14, metallic=0.1, emission=(0.28, 0.75, 1.0), emission_strength=2.6),
    }


def apply_box_uv(bm, scale=0.45):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            u, v = (co.x, co.y) if (az >= ax and az >= ay) else ((co.y, co.z) if ax >= ay else (co.x, co.z))
            loop[uv_layer].uv = (u * scale, v * scale)


def add_mesh(name, bm, mat, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), uv=0.45):
    bm.normal_update()
    apply_box_uv(bm, uv)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def box(name, sx, sy, sz, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.02, parent=None, uv=0.45):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    return add_mesh(name, bm, mat, parent, loc, rot, uv)


def cyl(name, r1, r2, d, segs, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, uv=0.45):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=d)
    return add_mesh(name, bm, mat, parent, loc, rot, uv)


def torus(name, major_r, minor_r, maj_seg, min_seg, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    bm = bmesh.new()
    verts_grid = []
    for i in range(maj_seg):
        a = (i / maj_seg) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(min_seg):
            b = (j / min_seg) * math.tau
            r = major_r + minor_r * math.cos(b)
            z = minor_r * math.sin(b)
            ring.append(bm.verts.new((ca * r, sa * r, z)))
        verts_grid.append(ring)
    for i in range(maj_seg):
        ni = (i + 1) % maj_seg
        for j in range(min_seg):
            nj = (j + 1) % min_seg
            bm.faces.new((verts_grid[i][j], verts_grid[ni][j], verts_grid[ni][nj], verts_grid[i][nj]))
    return add_mesh(name, bm, mat, parent, loc, rot, 0.8)


def crystal(name, r, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    bm = bmesh.new()
    segs = 6
    top = bm.verts.new((0, 0, h * 0.5))
    bot = bm.verts.new((0, 0, -h * 0.5))
    ru, rl = [], []
    for i in range(segs):
        a = (i / segs) * math.tau
        ru.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, h * 0.22)))
        rl.append(bm.verts.new((math.cos(a) * r * 0.9, math.sin(a) * r * 0.9, -h * 0.24)))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((top, ru[i], ru[j]))
        bm.faces.new((ru[i], rl[i], rl[j], ru[j]))
        bm.faces.new((bot, rl[j], rl[i]))
    return add_mesh(name, bm, mat, parent, loc, rot)


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True, export_materials='EXPORT')
    print(f"[EXPORTED] {path} ({os.path.getsize(path)} bytes)")


# ============================================================================
# 1. REISEPORTAL: GLUT-REISEPORTAL (portal_travel_gate.glb)
# ============================================================================
def build_travel_portal():
    clear_scene()
    M = build_materials(512)
    root = bpy.data.objects.new("TravelPortalRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # Gestuftes achteckiges Naturstein-Podest + Bronze-Kompassring
    cyl("Podest_Low", 2.35, 2.22, 0.24, 8, M["stone"], (0, 0, 0.12), (0, 0, math.pi / 8), parent=root)
    cyl("Podest_High", 1.95, 1.88, 0.20, 8, M["stone"], (0, 0, 0.34), (0, 0, math.pi / 8), parent=root)
    torus("Floor_BronzeRing", 1.55, 0.055, 28, 8, M["bronze"], (0, 0, 0.45), parent=root)

    # Zwei flankierende Portal-Pfeiler
    for sx in (-1.42, 1.42):
        box(f"PillarBase_{sx:.1f}", 0.72, 0.76, 0.45, M["stone"], (sx, 0, 0.65), bevel=0.03, parent=root)
        box(f"PillarShaft_{sx:.1f}", 0.56, 0.60, 1.85, M["stone"], (sx, 0, 1.78), bevel=0.03, parent=root)
        box(f"PillarRune_{sx:.1f}", 0.14, 0.64, 1.25, M["ember_glow"], (sx, 0, 1.78), bevel=0.01, parent=root)
        box(f"PillarBand_{sx:.1f}", 0.64, 0.66, 0.14, M["bronze"], (sx, 0, 2.68), bevel=0.02, parent=root)

    # Geschlossener Keilstein-Torbogen (11 sauber überlappende Bogensteine!)
    arch_r = 1.42
    arch_z0 = 2.68
    for i in range(11):
        a = (i / 10.0) * math.pi
        ax = math.cos(a) * arch_r
        az = arch_z0 + math.sin(a) * arch_r
        is_key = (i == 5)
        box(f"ArchStone_{i}", 0.56 if is_key else 0.46, 0.64 if is_key else 0.58, 0.54 if is_key else 0.48,
            M["stone"], (ax, 0, az), (0, -(a - math.pi / 2), 0), bevel=0.03, parent=root)
        if i in (2, 5, 8):
            box(f"ArchClamp_{i}", 0.12, 0.68, 0.56, M["bronze"], (ax, 0, az), (0, -(a - math.pi / 2), 0), bevel=0.01, parent=root)

    # Krönender Glut-Kristall über dem Schlussstein
    crystal("KeystoneCrystal", 0.20, 0.78, M["ember_glow"], (0, 0, arch_z0 + arch_r + 0.58), parent=root)

    # Animierbarer Glut-Portal-Vortex im Bogen (PortalVortex)
    vortex = bpy.data.objects.new("PortalVortex", None)
    bpy.context.scene.collection.objects.link(vortex)
    vortex.parent = root
    vortex.location = (0, 0, 2.25)
    torus("VortexRingOuter", 1.12, 0.055, 28, 8, M["ember_glow"], (0, 0, 0), (math.pi / 2, 0, 0), parent=vortex)
    cyl("VortexDisc", 1.06, 1.06, 0.05, 22, M["ember_core"], (0, 0, 0), (math.pi / 2, 0, 0), parent=vortex)

    export_glb("portal_travel_gate.glb")


# ============================================================================
# 2. RIFT-PORTAL: GEFLECHTRISS-OBELISK (portal_rift_obelisk.glb)
# ============================================================================
def build_rift_portal():
    clear_scene()
    M = build_materials(512)
    root = bpy.data.objects.new("RiftPortalRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # Gestuftes Obsidian-/Stein-Podest mit violettem Runenring
    cyl("RiftBase_Low", 2.25, 2.08, 0.26, 6, M["obsidian"], (0, 0, 0.13), parent=root)
    cyl("RiftBase_High", 1.78, 1.65, 0.24, 6, M["obsidian"], (0, 0, 0.38), parent=root)
    torus("RiftFloorGlow", 1.38, 0.05, 24, 8, M["rift_vein"], (0, 0, 0.51), parent=root)

    # 3 schräg nach innen geneigte Runen-Pfeiler rund um den Kern
    for i in range(3):
        a = (i / 3.0) * math.tau + math.pi / 6
        px, py = math.cos(a) * 1.48, math.sin(a) * 1.48
        p_grp = bpy.data.objects.new(f"RiftPylon_{i}", None)
        bpy.context.scene.collection.objects.link(p_grp)
        p_grp.parent = root
        p_grp.location = (px, py, 0.50)
        p_grp.rotation_euler = (0, 0, a)
        box(f"PylonShaft_{i}", 0.52, 0.62, 3.25, M["obsidian"], (-0.18, 0, 1.60), (0, -0.14, 0), bevel=0.03, parent=p_grp)
        box(f"PylonVein_{i}", 0.12, 0.66, 2.35, M["rift_vein"], (-0.18, 0, 1.65), (0, -0.14, 0), bevel=0.01, parent=p_grp)
        box(f"PylonCap_{i}", 0.60, 0.68, 0.22, M["bronze"], (-0.40, 0, 3.22), (0, -0.14, 0), bevel=0.02, parent=p_grp)
        crystal(f"PylonTip_{i}", 0.14, 0.62, M["rift_core"], (-0.46, 0, 3.62), (0, -0.14, 0), parent=p_grp)

    # Zwei gegenläufig rotierende Bronze-Astrolabium-Ringe
    ring_out = bpy.data.objects.new("RiftRingOuter", None)
    bpy.context.scene.collection.objects.link(ring_out)
    ring_out.parent = root
    ring_out.location = (0, 0, 2.25)
    torus("AstroOuter", 1.15, 0.06, 32, 8, M["bronze"], (0, 0, 0), (0.65, 0.25, 0), parent=ring_out)

    ring_in = bpy.data.objects.new("RiftRingInner", None)
    bpy.context.scene.collection.objects.link(ring_in)
    ring_in.parent = root
    ring_in.location = (0, 0, 2.25)
    torus("AstroInner", 0.86, 0.048, 28, 8, M["iron"], (0, 0, 0), (-0.75, 0.45, 0), parent=ring_in)

    # Schwebender Geflechtriss-Kristallkern (RiftCore)
    core = bpy.data.objects.new("RiftCore", None)
    bpy.context.scene.collection.objects.link(core)
    core.parent = root
    core.location = (0, 0, 2.25)
    crystal("CoreMain", 0.44, 1.85, M["rift_core"], (0, 0, 0), parent=core)
    crystal("CoreShardA", 0.14, 0.62, M["rift_vein"], (0.58, 0, 0.24), (0.3, 0.2, 0), parent=core)
    crystal("CoreShardB", 0.14, 0.62, M["rift_vein"], (-0.58, 0, -0.22), (-0.25, 0.3, 0), parent=core)

    export_glb("portal_rift_obelisk.glb")


# ============================================================================
# 3. STATION-OBELISK: ULDRUN-WEGSTEIN (portal_station_obelisk.glb)
# ============================================================================
def build_station_obelisk():
    clear_scene()
    M = build_materials(512)
    root = bpy.data.objects.new("StationObeliskRoot", None)
    bpy.context.scene.collection.objects.link(root)

    cyl("StPodest1", 1.85, 1.72, 0.24, 8, M["stone"], (0, 0, 0.12), (0, 0, math.pi / 8), parent=root)
    cyl("StPodest2", 1.38, 1.28, 0.22, 8, M["stone"], (0, 0, 0.35), (0, 0, math.pi / 8), parent=root)
    torus("StBronzeRing", 1.05, 0.045, 24, 8, M["bronze"], (0, 0, 0.47), parent=root)

    # Vier kleine Eck-Pylone
    for i in range(4):
        a = (i / 4.0) * math.tau + math.pi / 4
        box(f"StCorner_{i}", 0.26, 0.26, 0.85, M["stone"], (math.cos(a) * 1.18, math.sin(a) * 1.18, 0.72), (0, 0, a), bevel=0.02, parent=root)

    # Schlanker Stein-Obelisk mit Bronze-Bändern
    cyl("Obelisk_Shaft", 0.62, 0.38, 2.75, 4, M["stone"], (0, 0, 1.82), (0, 0, math.pi / 4), parent=root)
    box("Obelisk_Band1", 0.84, 0.84, 0.14, M["bronze"], (0, 0, 1.25), bevel=0.02, parent=root)
    box("Obelisk_Band2", 0.70, 0.70, 0.14, M["bronze"], (0, 0, 2.65), bevel=0.02, parent=root)
    # Leuchtender Uldrun-Kristallkern oben (StationCrystal)
    sc = bpy.data.objects.new("StationCrystal", None)
    bpy.context.scene.collection.objects.link(sc)
    sc.parent = root
    sc.location = (0, 0, 3.85)
    crystal("StCrystalMain", 0.34, 1.25, M["station_core"], (0, 0, 0), parent=sc)

    export_glb("portal_station_obelisk.glb")


if __name__ == "__main__":
    build_travel_portal()
    build_rift_portal()
    build_station_obelisk()
    print("[DONE] Alle 3 Portal- & Obelisk-GLBs erfolgreich erzeugt.")
