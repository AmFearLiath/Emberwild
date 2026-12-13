"""
Emberwild — Blender 4.2.3 LTS Generator:
  1) Alle 12 einzigartigen Knoten des Geflechts (assets/models/custom/node_<type>.glb):
     flame, ash, iron, bone, wrath, frost, storm, blood, shadow, nature, light, spirit
     Jeder Knoten hat eigene 512x512 PBR-Texturen, individuelle Architektur und die
     animierbaren Knoten 'NodeCrystal' & 'NodeRing'.
  2) Die neue Schnellreisestation der Wendelauen (assets/models/custom/station_wendelauen.glb):
     Gotisch-arkanes Reise-Heiligtum mit achteckiger Kompass-Plattform, 3 Steinpylonen,
     Laternen, schwebendem 'StationCrystal' und zwei rotierenden Astrolabium-Ringen
     ('StationRingOuter', 'StationRingInner').
"""
import math
import os
import tempfile
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)
_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_nodes_station_")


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


def make_pbr_mat(name, albedo_rgb, height_map, rough_map, metallic=0.0, normal_strength=2.2, emit_rgb=None, emit_strength=0.0):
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

    if emit_rgb is not None and emit_strength > 0.0:
        te = nt.nodes.new("ShaderNodeTexImage")
        te.image = _array_to_image(f"{name}_emit", emit_rgb, 'sRGB')
        nt.links.new(te.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    return mat


def mat_stone(name, base_rgb, seed=10, size=256, rough_base=0.80, vein_rgb=None, vein_emit=0.0):
    """Fein behauener mittelalterlicher Naturstein (optional mit feinen leuchtenden Runen-/Mineraladern)."""
    n1 = _fbm(size, 14, 4, seed)
    n2 = _fbm(size, 5, 3, seed + 17)
    speck = _value_noise(size, size, 44, seed + 33)
    shade = 0.82 + (n1 - 0.5) * 0.22 + (n2 - 0.5) * 0.16 + (speck - 0.5) * 0.10
    col = np.stack([base_rgb[0] * shade, base_rgb[1] * shade, base_rgb[2] * shade], axis=-1)
    hmap = 0.45 + 0.35 * n1 + 0.20 * speck
    rmap = np.clip(rough_base + (n2 - 0.5) * 0.14 - (speck - 0.5) * 0.08, 0.40, 0.96)
    emit = None
    if vein_rgb is not None:
        ridge = 1.0 - np.abs(n1 - 0.5) * 2.0
        vein = np.clip((ridge - 0.86) / 0.10, 0.0, 1.0)
        vc = np.array(vein_rgb, dtype=np.float32)
        col = col * (1.0 - vein[:, :, None]) + vc[None, None, :] * vein[:, :, None]
        if vein_emit > 0:
            emit = vc[None, None, :] * vein[:, :, None]
    return make_pbr_mat(name, col, hmap, rmap, metallic=0.04, normal_strength=2.3, emit_rgb=emit, emit_strength=vein_emit)


def mat_metal(name, base_rgb, seed=50, size=256, rough=0.28, metallic=0.88, emit_strength=0.0):
    n1 = _fbm(size, 12, 4, seed)
    shade = 0.84 + (n1 - 0.5) * 0.24
    col = np.stack([base_rgb[0] * shade, base_rgb[1] * shade, base_rgb[2] * shade], axis=-1)
    rmap = np.clip(rough + (n1 - 0.5) * 0.16, 0.14, 0.65)
    return make_pbr_mat(name, col, n1, rmap, metallic=metallic, normal_strength=1.5, emit_rgb=col if emit_strength > 0 else None, emit_strength=emit_strength)


def mat_crystal(name, base_rgb, emit_rgb, emit_strength=0.68, seed=90, size=256):
    """Edler, facettierter Resonanzkristall mit ausgewogener Eigenleuchtung (kein Bloom-Ausbrennen!)."""
    n1 = _fbm(size, 10, 3, seed)
    shade = 0.82 + 0.30 * n1
    col = np.stack([base_rgb[0] * shade, base_rgb[1] * shade, base_rgb[2] * shade], axis=-1)
    ec = np.stack([emit_rgb[0] * shade, emit_rgb[1] * shade, emit_rgb[2] * shade], axis=-1)
    rmap = np.clip(0.14 + (1.0 - n1) * 0.12, 0.08, 0.32)
    return make_pbr_mat(name, col, n1, rmap, metallic=0.18, normal_strength=1.2, emit_rgb=ec, emit_strength=emit_strength)


def mat_wood(name, base_rgb, seed=70, size=256):
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / size
    n1 = _fbm(size, 8, 4, seed)
    grain = np.sin((xx * 32.0 + n1 * 4.5) * math.pi) * 0.5 + 0.5
    shade = 0.72 + 0.28 * grain + (n1 - 0.5) * 0.14
    col = np.stack([base_rgb[0] * shade, base_rgb[1] * shade, base_rgb[2] * shade], axis=-1)
    return make_pbr_mat(name, col, 0.5 + 0.4 * grain, np.clip(0.76 + (1.0 - grain) * 0.16, 0.55, 0.94), metallic=0.0, normal_strength=2.2)


# --- Geometry Helpers ---

def _box_uv(obj, uv_scale=0.45):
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


def add_box(name, loc, dim, mat, rot=(0, 0, 0), uv_scale=0.45, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = dim
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
        bm.to_mesh(obj.data)
        bm.free()
    obj.data.materials.append(mat)
    _box_uv(obj, uv_scale)
    return obj


def add_cyl(name, loc, r, h, mat, segs=12, rot=(0, 0, 0), uv_scale=0.45):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=r, depth=h, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    _box_uv(obj, uv_scale)
    return obj


def add_cone(name, loc, r1, r2, h, mat, segs=8, rot=(0, 0, 0), uv_scale=0.45):
    bpy.ops.mesh.primitive_cone_add(vertices=segs, radius1=r1, radius2=r2, depth=h, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    _box_uv(obj, uv_scale)
    return obj


def add_torus(name, loc, major_r, minor_r, mat, rot=(0, 0, 0), major_segs=32, minor_segs=10):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r, minor_radius=minor_r,
        major_segments=major_segs, minor_segments=minor_segs,
        location=loc, rotation=rot,
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    _box_uv(obj, 0.5)
    return obj


def add_crystal_obelisk(name, loc, radius, height, mat, segs=6):
    """Doppelt zugespitzter, facettierter Resonanz-Kristall mit Pivot exakt in der Mitte."""
    bm = bmesh.new()
    top = bm.verts.new((0, 0, height * 0.55))
    bot = bm.verts.new((0, 0, -height * 0.45))
    ring_u = []
    ring_l = []
    for i in range(segs):
        a = (i / segs) * math.tau
        ring_u.append(bm.verts.new((math.cos(a) * radius, math.sin(a) * radius, height * 0.14)))
        ring_l.append(bm.verts.new((math.cos(a + 0.12) * radius * 0.82, math.sin(a + 0.12) * radius * 0.82, -height * 0.18)))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((top, ring_u[i], ring_u[j]))
        bm.faces.new((ring_u[i], ring_l[i], ring_l[j], ring_u[j]))
        bm.faces.new((bot, ring_l[j], ring_l[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.data.materials.append(mat)
    _box_uv(obj, 0.8)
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
# PART 1: DIE 12 EINZIGARTIGEN KNOTEN DES GEFLECHTS (node_<type>.glb)
# ==============================================================================
NODE_SPECS = {
    "flame": {
        "stone": (0.28, 0.25, 0.24), "trim": (0.42, 0.34, 0.26), "metal": (0.86, 0.62, 0.22),
        "crys": (1.0, 0.48, 0.14), "emit": (1.0, 0.42, 0.08), "vein": (0.95, 0.45, 0.12), "style": "flame",
    },
    "ash": {
        "stone": (0.30, 0.30, 0.31), "trim": (0.44, 0.42, 0.40), "metal": (0.52, 0.46, 0.40),
        "crys": (0.82, 0.64, 0.52), "emit": (0.92, 0.46, 0.22), "vein": (0.85, 0.42, 0.18), "style": "ash",
    },
    "iron": {
        "stone": (0.34, 0.36, 0.39), "trim": (0.46, 0.48, 0.52), "metal": (0.62, 0.66, 0.72),
        "crys": (0.56, 0.76, 0.96), "emit": (0.42, 0.68, 0.96), "vein": (0.55, 0.72, 0.90), "style": "iron",
    },
    "bone": {
        "stone": (0.32, 0.31, 0.29), "trim": (0.76, 0.72, 0.62), "metal": (0.46, 0.42, 0.34),
        "crys": (0.58, 0.92, 0.74), "emit": (0.38, 0.86, 0.62), "vein": (0.48, 0.82, 0.64), "style": "bone",
    },
    "wrath": {
        "stone": (0.20, 0.18, 0.20), "trim": (0.34, 0.22, 0.22), "metal": (0.72, 0.32, 0.20),
        "crys": (0.96, 0.20, 0.18), "emit": (0.95, 0.18, 0.14), "vein": (0.92, 0.22, 0.16), "style": "wrath",
    },
    "frost": {
        "stone": (0.46, 0.52, 0.58), "trim": (0.68, 0.76, 0.84), "metal": (0.76, 0.84, 0.92),
        "crys": (0.52, 0.86, 1.0), "emit": (0.36, 0.78, 1.0), "vein": (0.56, 0.88, 1.0), "style": "frost",
    },
    "storm": {
        "stone": (0.26, 0.29, 0.35), "trim": (0.38, 0.42, 0.48), "metal": (0.76, 0.54, 0.30),
        "crys": (0.44, 0.74, 1.0), "emit": (0.38, 0.72, 1.0), "vein": (0.50, 0.80, 1.0), "style": "storm",
    },
    "blood": {
        "stone": (0.28, 0.24, 0.25), "trim": (0.58, 0.52, 0.50), "metal": (0.54, 0.18, 0.18),
        "crys": (0.86, 0.10, 0.18), "emit": (0.88, 0.12, 0.20), "vein": (0.82, 0.14, 0.20), "style": "blood",
    },
    "shadow": {
        "stone": (0.16, 0.15, 0.20), "trim": (0.26, 0.24, 0.32), "metal": (0.48, 0.38, 0.62),
        "crys": (0.62, 0.30, 0.96), "emit": (0.56, 0.24, 0.96), "vein": (0.58, 0.28, 0.92), "style": "shadow",
    },
    "nature": {
        "stone": (0.34, 0.38, 0.31), "trim": (0.32, 0.24, 0.16), "metal": (0.72, 0.64, 0.30),
        "crys": (0.32, 0.86, 0.46), "emit": (0.26, 0.82, 0.42), "vein": (0.36, 0.78, 0.44), "style": "nature",
    },
    "light": {
        "stone": (0.68, 0.66, 0.60), "trim": (0.78, 0.75, 0.68), "metal": (0.94, 0.76, 0.30),
        "crys": (1.0, 0.88, 0.48), "emit": (1.0, 0.84, 0.40), "vein": (0.98, 0.82, 0.36), "style": "light",
    },
    "spirit": {
        "stone": (0.38, 0.42, 0.46), "trim": (0.54, 0.58, 0.62), "metal": (0.74, 0.68, 0.52),
        "crys": (0.36, 0.94, 0.88), "emit": (0.28, 0.90, 0.84), "vein": (0.36, 0.88, 0.82), "style": "spirit",
    },
}


def build_resonance_node(node_type, idx):
    clear_scene()
    sp = NODE_SPECS[node_type]
    seed = 200 + idx * 37
    m_stone = mat_stone(f"Node_{node_type}_Stone", sp["stone"], seed=seed, vein_rgb=sp["vein"], vein_emit=0.32)
    m_trim = mat_stone(f"Node_{node_type}_Trim", sp["trim"], seed=seed + 5, rough_base=0.72)
    m_metal = mat_metal(f"Node_{node_type}_Metal", sp["metal"], seed=seed + 11, rough=0.26, metallic=0.88)
    m_crys = mat_crystal(f"Node_{node_type}_Crystal", sp["crys"], sp["emit"], emit_strength=0.68, seed=seed + 19)

    # Gemeinsamer monumentaler Stufen-Sockel (damit jeder Knoten sauber auf dem Boden steht)
    add_cyl("N_Step1", (0, 0, 0.12), 1.38, 0.24, m_stone, segs=8)
    add_cyl("N_Step2", (0, 0, 0.34), 1.08, 0.22, m_trim, segs=8)
    add_torus("N_BaseRing", (0, 0, 0.46), 0.92, 0.05, m_metal, major_segs=24)
    add_cyl("N_PedestalCore", (0, 0, 0.62), 0.66, 0.34, m_stone, segs=8)

    style = sp["style"]

    if style == "flame":
        # 3 geschmiedete Flammen-Arme mit Feuerschalen + vergoldete Sonnenkrone
        for i in range(3):
            a = i * (math.tau / 3.0)
            cx, cy = math.cos(a) * 0.92, math.sin(a) * 0.92
            add_box(f"FlameArm_{i}", (cx * 0.82, cy * 0.82, 1.32), (0.24, 0.24, 1.85), m_stone, rot=(0, 0, a), bevel=0.02)
            add_cone(f"FlameBowl_{i}", (cx, cy, 2.28), 0.14, 0.32, 0.24, m_metal, segs=8)
            add_crystal_obelisk(f"FlameSpark_{i}", (cx, cy, 2.52), 0.12, 0.36, m_crys, segs=5)
        add_torus("NodeRing", (0, 0, 1.95), 0.86, 0.045, m_metal, rot=(0.45, 0.25, 0), major_segs=32)
        add_crystal_obelisk("NodeCrystal", (0, 0, 1.95), 0.40, 1.35, m_crys, segs=6)

    elif style == "ash":
        # 4 zerbrochene Asche-Urnen-Säulen + zentrale Glut-Urne
        add_cone("AshUrn", (0, 0, 0.96), 0.44, 0.62, 0.46, m_trim, segs=12)
        for i in range(4):
            a = i * (math.tau / 4.0) + math.pi / 4
            cx, cy = math.cos(a) * 0.96, math.sin(a) * 0.96
            h = 1.55 + (i % 2) * 0.45
            add_cyl(f"AshPillar_{i}", (cx, cy, 0.35 + h * 0.5), 0.16, h, m_stone, segs=6)
            add_cyl(f"AshCap_{i}", (cx, cy, 0.35 + h + 0.06), 0.21, 0.12, m_metal, segs=6)
        add_torus("NodeRing", (0, 0, 1.95), 0.82, 0.04, m_metal, rot=(0.35, -0.35, 0), major_segs=28)
        add_crystal_obelisk("NodeCrystal", (0, 0, 1.95), 0.38, 1.28, m_crys, segs=6)

    elif style == "iron":
        # 4 geschmiedete Klingen-Pfeiler mit Stahl-Nietenbändern & Schild-Einfassung
        add_box("IronAnvil", (0, 0, 0.82), (0.95, 0.95, 0.32), m_metal, rot=(0, 0, math.pi / 4), bevel=0.03)
        for i in range(4):
            a = i * (math.tau / 4.0)
            cx, cy = math.cos(a) * 0.94, math.sin(a) * 0.94
            add_box(f"IronPillar_{i}", (cx, cy, 1.55), (0.28, 0.18, 2.30), m_metal, rot=(0, 0, a), bevel=0.02)
            add_box(f"IronShield_{i}", (cx * 1.12, cy * 1.12, 1.35), (0.10, 0.52, 0.72), m_trim, rot=(0, 0, a), bevel=0.02)
        add_torus("NodeRing", (0, 0, 2.02), 0.88, 0.06, m_metal, rot=(0.25, 0.35, 0), major_segs=24)
        add_crystal_obelisk("NodeCrystal", (0, 0, 2.02), 0.38, 1.30, m_crys, segs=4)

    elif style == "bone":
        # 6 gebogene Knochen-Rippenbögen, die wie eine Krone nach innen greifen
        for i in range(6):
            a = i * (math.tau / 6.0)
            cx, cy = math.cos(a) * 0.92, math.sin(a) * 0.92
            add_box(f"BoneRibLo_{i}", (cx, cy, 1.15), (0.14, 0.20, 1.35), m_trim, rot=(0, -0.22, a), bevel=0.025)
            add_box(f"BoneRibHi_{i}", (cx * 0.76, cy * 0.76, 2.25), (0.12, 0.16, 1.15), m_trim, rot=(0, 0.42, a), bevel=0.02)
        add_torus("NodeRing", (0, 0, 1.88), 0.72, 0.04, m_metal, rot=(0.50, 0.15, 0), major_segs=24)
        add_crystal_obelisk("NodeCrystal", (0, 0, 1.88), 0.36, 1.25, m_crys, segs=6)

    elif style == "wrath":
        # 6 gezackte Obsidian-Stacheln nach außen-oben + Karmesin-Kern
        for i in range(6):
            a = i * (math.tau / 6.0)
            cx, cy = math.cos(a) * 0.96, math.sin(a) * 0.96
            add_cone(f"WrathSpike_{i}", (cx, cy, 1.48), 0.24, 0.02, 2.25, m_stone, segs=4, rot=(0, 0.24, a))
            add_box(f"WrathBlade_{i}", (cx * 0.85, cy * 0.85, 1.20), (0.08, 0.28, 1.15), m_metal, rot=(0, 0.24, a))
        add_torus("NodeRing", (0, 0, 2.05), 0.84, 0.05, m_metal, rot=(-0.48, 0.35, 0), major_segs=18)
        add_crystal_obelisk("NodeCrystal", (0, 0, 2.05), 0.42, 1.48, m_crys, segs=5)

    elif style == "frost":
        # 6 kristalline Eiszacken schräg nach oben + silberne Eis-Krone
        for i in range(6):
            a = i * (math.tau / 6.0)
            cx, cy = math.cos(a) * 0.88, math.sin(a) * 0.88
            h = 1.65 + (i % 2) * 0.55
            add_cone(f"FrostSpire_{i}", (cx, cy, 0.42 + h * 0.5), 0.22, 0.03, h, m_trim, segs=6, rot=(0, -0.18, a))
        add_torus("NodeRing", (0, 0, 2.05), 0.85, 0.04, m_metal, rot=(0.35, 0.45, 0), major_segs=6)
        add_crystal_obelisk("NodeCrystal", (0, 0, 2.05), 0.42, 1.45, m_crys, segs=6)

    elif style == "storm":
        # 4 hohe Kupfer-Blitzableiter-Obelisken + 2 gekreuzte Spulenringe
        for i in range(4):
            a = i * (math.tau / 4.0) + math.pi / 4
            cx, cy = math.cos(a) * 0.98, math.sin(a) * 0.98
            add_box(f"StormPylon_{i}", (cx, cy, 1.45), (0.24, 0.24, 2.15), m_stone, rot=(0, 0, a), bevel=0.02)
            add_cone(f"StormRod_{i}", (cx, cy, 2.85), 0.12, 0.02, 0.72, m_metal, segs=8)
        add_torus("NodeRing", (0, 0, 2.05), 0.84, 0.048, m_metal, rot=(0.65, 0.45, 0), major_segs=32)
        add_torus("StormStaticCoil", (0, 0, 1.45), 0.98, 0.035, m_metal, major_segs=28)
        add_crystal_obelisk("NodeCrystal", (0, 0, 2.05), 0.38, 1.38, m_crys, segs=6)

    elif style == "blood":
        # Tiefes Blut-Kelchbecken + 4 gotische Bögen über dem Blutkristall
        add_cone("BloodChalice", (0, 0, 1.02), 0.34, 0.76, 0.52, m_trim, segs=12)
        add_cyl("BloodPool", (0, 0, 1.24), 0.64, 0.08, m_crys, segs=12)
        for i in range(4):
            a = i * (math.tau / 4.0)
            cx, cy = math.cos(a) * 0.94, math.sin(a) * 0.94
            add_box(f"BloodPillar_{i}", (cx, cy, 1.55), (0.22, 0.22, 2.25), m_stone, rot=(0, 0, a), bevel=0.02)
            add_cone(f"BloodFinial_{i}", (cx, cy, 2.84), 0.16, 0.02, 0.38, m_metal, segs=6)
        add_torus("NodeRing", (0, 0, 2.12), 0.78, 0.042, m_metal, rot=(0.40, -0.30, 0), major_segs=28)
        add_crystal_obelisk("NodeCrystal", (0, 0, 2.12), 0.36, 1.26, m_crys, segs=6)

    elif style == "shadow":
        # 2 hohe, geschwungene Obsidian-Mondsicheln + 2 schwebende Seiten-Monolithen
        for side in (-1, 1):
            add_box(f"ShadowArcLo_{side}", (side * 0.95, 0, 1.35), (0.24, 0.32, 1.85), m_stone, rot=(0, -side * 0.18, 0), bevel=0.02)
            add_box(f"ShadowArcHi_{side}", (side * 0.68, 0, 2.65), (0.20, 0.26, 1.25), m_stone, rot=(0, side * 0.48, 0), bevel=0.02)
            add_box(f"ShadowShard_{side}", (0, side * 0.98, 1.65), (0.16, 0.16, 0.95), m_trim, rot=(side * 0.2, 0, 0), bevel=0.02)
        add_torus("NodeRing", (0, 0, 1.98), 0.80, 0.04, m_metal, rot=(0.55, 0.35, 0), major_segs=32)
        add_crystal_obelisk("NodeCrystal", (0, 0, 1.98), 0.38, 1.38, m_crys, segs=6)

    elif style == "nature":
        # 4 geschwungene Eichen-Wurzelsäulen + Smaragd-Blattkranz
        m_bark = mat_wood("Node_Nature_Bark", (0.26, 0.18, 0.12), seed=seed + 25)
        m_leaf = mat_stone("Node_Nature_Leaf", (0.18, 0.44, 0.20), seed=seed + 29, rough_base=0.84)
        for i in range(4):
            a = i * (math.tau / 4.0)
            cx, cy = math.cos(a) * 0.90, math.sin(a) * 0.90
            add_cyl(f"RootLo_{i}", (cx, cy, 1.15), 0.15, 1.55, m_bark, segs=8, rot=(0, -0.22, a))
            add_cyl(f"RootHi_{i}", (cx * 0.72, cy * 0.72, 2.25), 0.11, 1.15, m_bark, segs=8, rot=(0, 0.44, a))
            add_cone(f"LeafTuft_{i}", (cx * 0.96, cy * 0.96, 1.95), 0.32, 0.04, 0.48, m_leaf, segs=7, rot=(0.3, 0, a))
        add_torus("NodeRing", (0, 0, 1.98), 0.80, 0.042, m_metal, rot=(0.38, -0.28, 0), major_segs=28)
        add_crystal_obelisk("NodeCrystal", (0, 0, 1.98), 0.38, 1.34, m_crys, segs=6)

    elif style == "light":
        # Edler Marmor-Lichtbogen mit vergoldetem Strahlenkranz (Halo)
        for side in (-1, 1):
            add_cyl(f"LightCol_{side}", (side * 1.02, 0, 1.55), 0.18, 2.25, m_trim, segs=12)
            add_box(f"LightCap_{side}", (side * 1.02, 0, 2.72), (0.44, 0.44, 0.18), m_metal, bevel=0.02)
        add_torus("LightArch", (0, 0, 2.72), 1.02, 0.14, m_trim, rot=(math.pi / 2, 0, 0), major_segs=28)
        for k in range(8):
            ka = k * (math.tau / 8.0)
            add_cone(f"SunRay_{k}", (math.cos(ka) * 1.16, 0, 2.72 + math.sin(ka) * 1.16), 0.06, 0.01, 0.38, m_metal, segs=4, rot=(0, math.pi / 2 - ka, 0))
        add_torus("NodeRing", (0, 0, 1.98), 0.78, 0.042, m_metal, rot=(0.30, 0.25, 0), major_segs=32)
        add_crystal_obelisk("NodeCrystal", (0, 0, 1.98), 0.38, 1.36, m_crys, segs=8)

    else:  # spirit
        # 4 schwebende Runen-Monolithen + filigrane Seelen-Laternenarme
        for i in range(4):
            a = i * (math.tau / 4.0) + math.pi / 4
            cx, cy = math.cos(a) * 0.96, math.sin(a) * 0.96
            add_box(f"SpiritPillar_{i}", (cx, cy, 1.25), (0.20, 0.20, 1.55), m_stone, rot=(0, 0, a), bevel=0.02)
            add_box(f"SpiritFloat_{i}", (cx * 0.92, cy * 0.92, 2.48), (0.16, 0.16, 0.56), m_trim, rot=(0.15, 0.15, a), bevel=0.02)
            add_crystal_obelisk(f"SpiritWisp_{i}", (cx * 0.92, cy * 0.92, 2.95), 0.08, 0.24, m_crys, segs=5)
        add_torus("NodeRing", (0, 0, 1.95), 0.86, 0.038, m_metal, rot=(0.45, -0.45, 0), major_segs=32)
        add_crystal_obelisk("NodeCrystal", (0, 0, 1.95), 0.38, 1.35, m_crys, segs=6)

    export_glb(f"node_{node_type}.glb")


# ==============================================================================
# PART 2: SCHNELLREISESTATION DER WENDELAUEN (station_wendelauen.glb)
# ==============================================================================
def build_wendelauen_station():
    """
    Gotisch-arkanes Reise-Heiligtum für die Wendelauen (~3,8 m Durchmesser, ~4,8 m hoch):
    - Achteckige Stufenplattform mit eingelegter Bronze-Kompassrose
    - 3 schlanke gotische Steinpylone mit Strebefüßen, Laternen & vergoldeten Spitzen
    - Verbindender Runen-Ringkranz oben
    - Zentraler schwebender Reise-Kristall ('StationCrystal') + zwei gegenläufig
      rotierende Astrolabium-Ringe ('StationRingOuter', 'StationRingInner')
    """
    clear_scene()
    m_stone = mat_stone("Station_Limestone", (0.56, 0.53, 0.46), seed=801, rough_base=0.78)
    m_trim = mat_stone("Station_Granite", (0.34, 0.35, 0.37), seed=807, rough_base=0.74, vein_rgb=(0.42, 0.74, 0.98), vein_emit=0.28)
    m_gold = mat_metal("Station_Gold", (0.88, 0.70, 0.28), seed=813, rough=0.22, metallic=0.90)
    m_iron = mat_metal("Station_Iron", (0.20, 0.22, 0.25), seed=819, rough=0.38, metallic=0.88)
    m_crys = mat_crystal("Station_Crystal", (0.46, 0.82, 1.0), (0.34, 0.74, 1.0), emit_strength=0.72, seed=827)
    m_lantern = mat_crystal("Station_LanternGlow", (1.0, 0.78, 0.40), (1.0, 0.72, 0.32), emit_strength=0.62, seed=831)

    # 1. Achteckige Stufenplattform + Kompassrose am Boden
    add_cyl("ST_Step1", (0, 0, 0.12), 1.92, 0.24, m_trim, segs=8)
    add_cyl("ST_Step2", (0, 0, 0.32), 1.62, 0.20, m_stone, segs=8)
    add_torus("ST_FloorRingO", (0, 0, 0.43), 1.38, 0.045, m_gold, major_segs=32)
    add_torus("ST_FloorRingI", (0, 0, 0.43), 0.78, 0.035, m_gold, major_segs=24)
    # 8 Kompass-Strahlen auf dem Boden
    for i in range(8):
        a = i * (math.tau / 8.0)
        ln = 1.32 if i % 2 == 0 else 0.96
        add_box(f"ST_CompassRay_{i}", (math.cos(a) * ln * 0.5, math.sin(a) * ln * 0.5, 0.43), (ln, 0.07, 0.025), m_gold, rot=(0, 0, a))
    # Zentraler niedriger Fokussockel
    add_cyl("ST_CenterBase", (0, 0, 0.58), 0.52, 0.32, m_trim, segs=8)
    add_torus("ST_CenterTrim", (0, 0, 0.75), 0.46, 0.04, m_gold, major_segs=24)

    # 2. Drei gotische Steinpylone im 120°-Kranz mit Weglaternen & Fialen
    for i in range(3):
        a = i * (math.tau / 3.0) + math.pi / 6.0
        px, py = math.cos(a) * 1.44, math.sin(a) * 1.44
        # Massiver Fuß + schlanker Pfeiler + Kapitell + Fiale
        add_box(f"ST_PylonFoot_{i}", (px, py, 0.65), (0.58, 0.58, 0.65), m_trim, rot=(0, 0, a), bevel=0.03)
        add_box(f"ST_PylonShaft_{i}", (px, py, 2.25), (0.40, 0.40, 2.65), m_stone, rot=(0, 0, a), bevel=0.025)
        add_box(f"ST_PylonCap_{i}", (px, py, 3.65), (0.56, 0.56, 0.22), m_trim, rot=(0, 0, a), bevel=0.02)
        add_cone(f"ST_PylonSpire_{i}", (px, py, 4.22), 0.26, 0.02, 0.92, m_stone, segs=4, rot=(0, 0, a + math.pi / 4))
        add_cyl(f"ST_PylonFinial_{i}", (px, py, 4.78), 0.035, 0.32, m_gold, segs=6)

        # Schräger Strebebogen vom Pylon zur zentralen Krone
        bx, by = math.cos(a) * 0.92, math.sin(a) * 0.92
        add_box(f"ST_Arch_{i}", (bx, by, 3.78), (1.15, 0.22, 0.24), m_trim, rot=(0, -0.34, a), bevel=0.02)

        # Geschmiedeter Laternenarm nach innen
        lx, ly = math.cos(a) * 1.12, math.sin(a) * 1.12
        add_box(f"ST_LanternArm_{i}", (lx, ly, 2.95), (0.52, 0.06, 0.06), m_iron, rot=(0, 0, a))
        add_cyl(f"ST_LanternCap_{i}", (math.cos(a) * 0.94, math.sin(a) * 0.94, 2.82), 0.14, 0.09, m_iron, segs=6)
        add_cyl(f"ST_LanternGlass_{i}", (math.cos(a) * 0.94, math.sin(a) * 0.94, 2.64), 0.10, 0.26, m_lantern, segs=6)
        add_cyl(f"ST_LanternBot_{i}", (math.cos(a) * 0.94, math.sin(a) * 0.94, 2.48), 0.12, 0.07, m_iron, segs=6)

    # 3. Oberer Runen-Kronenring, der alle 3 Bögen krönt
    add_torus("ST_CrownStone", (0, 0, 3.96), 0.62, 0.12, m_trim, major_segs=24)
    add_torus("ST_CrownGold", (0, 0, 3.96), 0.62, 0.045, m_gold, major_segs=24)
    add_cone("ST_CrownTip", (0, 0, 4.46), 0.16, 0.02, 0.72, m_gold, segs=6)

    # 4. Dynamische, animierbare Elemente im Zentrum (Z = 2.05 m):
    add_crystal_obelisk("StationCrystal", (0, 0, 2.05), 0.36, 1.32, m_crys, segs=6)
    add_torus("StationRingOuter", (0, 0, 2.05), 0.82, 0.042, m_gold, rot=(0.45, 0.20, 0), major_segs=32)
    add_torus("StationRingInner", (0, 0, 2.05), 0.62, 0.032, m_gold, rot=(-0.55, 0.40, 0), major_segs=28)

    export_glb("station_wendelauen.glb")


if __name__ == "__main__":
    for idx, ntype in enumerate(NODE_SPECS.keys()):
        build_resonance_node(ntype, idx)
    build_wendelauen_station()
    print("[DONE] Alle 12 Knoten-GLBs + Wendelauen-Schnellreisestation erfolgreich erzeugt.")
