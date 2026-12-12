"""
Emberwild — Blender 4.2.3 LTS Grand Gothic Cathedral of the Wendelauen
Erzeugt assets/models/custom/cathedral_wendelauen.glb — eine gigantische, hochdetaillierte
gotische Kathedrale (~20 m breit, ~26 m lang, 31 m Vierungsturm, 26,5 m Zwillingstürme)
mit eigenen, exklusiv für sie generierten 512x512 PBR-Texturen:
  - Warmer gotischer Kalksandstein-Quader (mit dezenter Verwitterung & Normal-/Roughness-Maps)
  - Dunkler Basalt-/Granit-Zierrat für Strebepfeiler, Sockel, Gesimse & Maßwerk
  - Patiniertes Schiefer-Kupfer-Kathedralendach
  - Eigenes bemaltes Buntglas-Fenster-Material (Saphir, Rubin, Smaragd, Bernstein-Gold in Bleifassung)
  - Geschnitzte Bronze-beschlagene Eichentore & vergoldete Turmspitzen
  - Echte Strebebögen (Flying Buttresses), riesige 4,4 m Fensterrose, Querschiff, Chor-Apsis & Glocke ('ResonanceBell')
"""
import math
import os
import tempfile
import numpy as np
import bpy
import bmesh

OUT_DIR = r"F:\Emberwild\assets\models\custom"
os.makedirs(OUT_DIR, exist_ok=True)
_TMP_DIR = tempfile.mkdtemp(prefix="emberwild_cathedral_")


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


def make_pbr_mat(name, albedo_rgb, height_map, rough_map, metallic=0.0, normal_strength=2.5, emit_rgb=None, emit_strength=0.0):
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


# --- Exklusive Kathedralen-PBR-Texturen (512x512) ---

def gen_cathedral_limestone():
    """Heller, warmer gotischer Kalksandstein mit feinen Fugen & sanfter Regen-Verwitterung."""
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 8, 4, 1201)
    n2 = _fbm(S, 24, 4, 1202)
    streaks = _fbm(S, 16, 3, 1203) * 0.6 + _value_noise(S, S, 32, 1204) * 0.4
    rows, cols = 10, 5
    r_idx = np.floor(yy * rows)
    x_shift = (r_idx % 2) * 0.5 / cols
    u_b = ((xx + x_shift) * cols) % 1.0
    v_b = (yy * rows) % 1.0
    mortar = np.clip(np.minimum(np.minimum(u_b, 1.0 - u_b) * cols, np.minimum(v_b, 1.0 - v_b) * rows) / 0.045, 0.0, 1.0)
    bid = ((np.floor((xx + x_shift) * cols) * 17 + r_idx * 43 + 12) % 11) / 11.0
    var = 0.88 + 0.22 * bid + (n1 - 0.5) * 0.14 + (n2 - 0.5) * 0.06 - streaks * 0.10
    base = np.array([0.66, 0.62, 0.54], dtype=np.float32)
    mcol = np.array([0.34, 0.31, 0.27], dtype=np.float32)
    col = mcol[None, None, :] * (1.0 - mortar[:, :, None]) + (base[None, None, :] * var[:, :, None]) * mortar[:, :, None]
    hmap = mortar * (0.68 + 0.22 * n1 + 0.10 * n2)
    rmap = np.clip(0.84 - 0.14 * mortar + (n2 - 0.5) * 0.10, 0.56, 0.95)
    return make_pbr_mat("CAT_Limestone", col, hmap, rmap, metallic=0.0, normal_strength=2.5)


def gen_cathedral_dark_trim():
    """Dunkler, fein behauener gotischer Zier- & Sockelstein."""
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 10, 4, 1211)
    n2 = _fbm(S, 28, 3, 1212)
    rows, cols = 8, 4
    r_idx = np.floor(yy * rows)
    u_b = ((xx + (r_idx % 2) * 0.5 / cols) * cols) % 1.0
    v_b = (yy * rows) % 1.0
    mortar = np.clip(np.minimum(np.minimum(u_b, 1.0 - u_b) * cols, np.minimum(v_b, 1.0 - v_b) * rows) / 0.04, 0.0, 1.0)
    var = 0.86 + (n1 - 0.5) * 0.20 + (n2 - 0.5) * 0.08
    base = np.array([0.38, 0.37, 0.36], dtype=np.float32)
    mcol = np.array([0.20, 0.19, 0.19], dtype=np.float32)
    col = mcol[None, None, :] * (1.0 - mortar[:, :, None]) + (base[None, None, :] * var[:, :, None]) * mortar[:, :, None]
    hmap = mortar * (0.70 + 0.20 * n1 + 0.10 * n2)
    rmap = np.clip(0.78 - 0.12 * mortar + (n2 - 0.5) * 0.12, 0.48, 0.92)
    return make_pbr_mat("CAT_DarkTrim", col, hmap, rmap, metallic=0.04, normal_strength=2.7)


def gen_cathedral_roof():
    """Patiniertes Schiefer- & Kupfer-Kathedralendach (tiefes Blaugrau mit Grünspan-Schimmer)."""
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 8, 4, 1221)
    n2 = _fbm(S, 20, 3, 1222)
    rows, cols = 16, 10
    r_idx = np.floor(yy * rows)
    u = ((xx + (r_idx % 2) * 0.5 / cols) * cols) % 1.0
    v = (yy * rows) % 1.0
    tile = np.clip(np.minimum(u, 1.0 - u) / 0.045, 0.0, 1.0) * np.clip(v / 0.09, 0.0, 1.0)
    patina = np.clip((n1 - 0.52) * 2.8, 0.0, 1.0)
    slate = np.array([0.19, 0.23, 0.28], dtype=np.float32)
    verdi = np.array([0.24, 0.42, 0.38], dtype=np.float32)
    base = slate[None, None, :] * (1.0 - patina[:, :, None] * 0.48) + verdi[None, None, :] * (patina[:, :, None] * 0.48)
    var = 0.84 + 0.26 * (((np.floor(xx * cols) * 13 + r_idx * 29) % 9) / 9.0) + (n2 - 0.5) * 0.10
    col = base * var[:, :, None] * (0.45 + 0.55 * tile[:, :, None])
    hmap = tile * (0.58 + 0.32 * (1.0 - v) + 0.10 * n2)
    rmap = np.clip(0.56 + (1.0 - tile) * 0.24 + patina * 0.14, 0.36, 0.88)
    return make_pbr_mat("CAT_CopperSlate", col, hmap, rmap, metallic=0.22, normal_strength=2.6)


def gen_stained_glass(is_rose=False):
    """Gotisches Buntglas-Fenster in Bleifassung (Saphir, Rubin, Gold, Smaragd) mit sanfter Hinterleuchtung."""
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 14, 3, 1231 if not is_rose else 1239)
    col = np.zeros((S, S, 3), dtype=np.float32)

    if is_rose:
        dx = (xx - 0.5) * 2.0
        dy = (yy - 0.5) * 2.0
        r = np.sqrt(dx * dx + dy * dy)
        ang = np.arctan2(dy, dx) + math.pi
        petals = np.floor((ang / (2.0 * math.pi)) * 12.0)
        # Radiale & konzentrische Bleifassung
        spoke = np.abs(((ang / (2.0 * math.pi)) * 12.0) % 1.0 - 0.5)
        lead_spoke = np.clip((spoke - 0.04) / 0.02, 0.0, 1.0)
        lead_ring = np.clip((np.abs((r * 4.0) % 1.0 - 0.5) - 0.05) / 0.02, 0.0, 1.0)
        lead = lead_spoke * lead_ring * (r < 0.96).astype(np.float32)
        # Juwelenfarben nach Ring & Segment
        c_gold = np.array([0.96, 0.74, 0.26], dtype=np.float32)
        c_ruby = np.array([0.78, 0.14, 0.18], dtype=np.float32)
        c_sapph = np.array([0.14, 0.36, 0.82], dtype=np.float32)
        c_emrld = np.array([0.16, 0.62, 0.40], dtype=np.float32)
        ring_idx = np.floor(r * 4.0)
        even = ((petals % 2) == 0)
        col[ring_idx == 0] = c_gold
        col[(ring_idx == 1) & even] = c_ruby
        col[(ring_idx == 1) & (~even)] = c_gold
        col[(ring_idx == 2) & even] = c_sapph
        col[(ring_idx == 2) & (~even)] = c_ruby
        col[(ring_idx >= 3) & even] = c_emrld
        col[(ring_idx >= 3) & (~even)] = c_sapph
        col = col * (0.78 + 0.32 * n1[:, :, None]) * lead[:, :, None] + np.array([0.10, 0.10, 0.11]) * (1.0 - lead[:, :, None])
        hmap = 0.35 + 0.55 * (1.0 - lead)
        emit = col * lead[:, :, None]
        return make_pbr_mat("CAT_RoseGlass", col, hmap, np.full((S, S), 0.18, dtype=np.float32), metallic=0.1, normal_strength=2.2, emit_rgb=emit, emit_strength=1.18)
    else:
        # Spitzbogen-Lanzettfenster mit Rauten-Bleiglas & warmem Gold-Blau-Rubin-Muster
        gx = ((xx * 6.0) % 1.0)
        gy = ((yy * 12.0) % 1.0)
        lead_x = np.clip(np.minimum(gx, 1.0 - gx) / 0.06, 0.0, 1.0)
        lead_y = np.clip(np.minimum(gy, 1.0 - gy) / 0.06, 0.0, 1.0)
        # Mittlerer Steinpfosten
        mullion = np.clip(np.abs(xx - 0.5) / 0.045, 0.0, 1.0)
        lead = lead_x * lead_y * mullion
        ix = np.floor(xx * 6.0)
        iy = np.floor(yy * 12.0)
        pat = ((ix + iy) % 4)
        col[pat == 0] = np.array([0.92, 0.70, 0.28])
        col[pat == 1] = np.array([0.16, 0.38, 0.78])
        col[pat == 2] = np.array([0.74, 0.18, 0.20])
        col[pat == 3] = np.array([0.85, 0.58, 0.24])
        col = col * (0.76 + 0.34 * n1[:, :, None]) * lead[:, :, None] + np.array([0.12, 0.11, 0.11]) * (1.0 - lead[:, :, None])
        hmap = 0.35 + 0.55 * (1.0 - lead)
        emit = col * lead[:, :, None]
        return make_pbr_mat("CAT_LancetGlass", col, hmap, np.full((S, S), 0.18, dtype=np.float32), metallic=0.1, normal_strength=2.2, emit_rgb=emit, emit_strength=1.12)


def gen_cathedral_wood():
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
    n1 = _fbm(S, 8, 4, 1241)
    grain = np.sin((xx * 40.0 + n1 * 5.0) * math.pi) * 0.5 + 0.5
    plank = np.clip(np.minimum((xx * 8.0) % 1.0, 1.0 - (xx * 8.0) % 1.0) / 0.035, 0.0, 1.0)
    shade = (0.72 + 0.28 * grain + (n1 - 0.5) * 0.14) * (0.45 + 0.55 * plank)
    base = np.array([0.22, 0.13, 0.08], dtype=np.float32)
    col = base[None, None, :] * shade[:, :, None]
    rmap = np.clip(0.72 + (1.0 - grain) * 0.16, 0.50, 0.90)
    return make_pbr_mat("CAT_PortalOak", col, plank * (0.5 + 0.3 * grain), rmap, metallic=0.0, normal_strength=2.2)


def gen_cathedral_metal(name, base_col, metallic=0.88, rough=0.26, seed=1251):
    S = 512
    n1 = _fbm(S, 12, 4, seed)
    shade = 0.85 + (n1 - 0.5) * 0.22
    col = np.stack([base_col[0] * shade, base_col[1] * shade, base_col[2] * shade], axis=-1)
    rmap = np.clip(rough + (n1 - 0.5) * 0.14, 0.14, 0.65)
    return make_pbr_mat(name, col, n1, rmap, metallic=metallic, normal_strength=1.4)


# --- Geometry Helpers ---

def _apply_box_uv(obj, uv_scale=0.22):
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


def _apply_planar_uv_y(obj):
    """Mappt X/Z eines Meshes exakt auf [0..1] x [0..1] (perfekt für Fensterrose & Lanzettfenster!)."""
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv_layer = bm.loops.layers.uv.verify()
    xs = [v.co.x for v in bm.verts]
    zs = [v.co.z for v in bm.verts]
    minx, maxx = min(xs), max(xs)
    minz, maxz = min(zs), max(zs)
    dx = max(maxx - minx, 1e-4)
    dz = max(maxz - minz, 1e-4)
    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            loop[uv_layer].uv = ((co.x - minx) / dx, (co.z - minz) / dz)
    bm.to_mesh(me)
    bm.free()


def _apply_planar_uv_x(obj):
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv_layer = bm.loops.layers.uv.verify()
    ys = [v.co.y for v in bm.verts]
    zs = [v.co.z for v in bm.verts]
    miny, maxy = min(ys), max(ys)
    minz, maxz = min(zs), max(zs)
    dy = max(maxy - miny, 1e-4)
    dz = max(maxz - minz, 1e-4)
    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            loop[uv_layer].uv = ((co.y - miny) / dy, (co.z - minz) / dz)
    bm.to_mesh(me)
    bm.free()


def add_box(name, loc, dim, mat, rot=(0, 0, 0), uv_scale=0.22):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = dim
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    _apply_box_uv(obj, uv_scale)
    return obj


def add_cyl(name, loc, r, h, mat, segs=16, rot=(0, 0, 0), uv_scale=0.22):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=r, depth=h, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    _apply_box_uv(obj, uv_scale)
    return obj


def add_cone(name, loc, r1, r2, h, mat, segs=12, rot=(0, 0, 0), uv_scale=0.22):
    bpy.ops.mesh.primitive_cone_add(vertices=segs, radius1=r1, radius2=r2, depth=h, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    _apply_box_uv(obj, uv_scale)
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
    _apply_box_uv(obj, 0.4)
    return obj


def add_pinnacle(prefix, x, y, z_base, height, m_stone, m_gold):
    """Schlanke gotische Fiale (Ziertürmchen) mit vergoldeter Spitze."""
    add_box(f"{prefix}_Shaft", (x, y, z_base + height * 0.28), (0.58, 0.58, height * 0.56), m_stone)
    add_cone(f"{prefix}_Spire", (x, y, z_base + height * 0.78), 0.42, 0.03, height * 0.52, m_stone, segs=4, rot=(0, 0, math.pi / 4))
    add_cyl(f"{prefix}_Finial", (x, y, z_base + height + 0.25), 0.05, 0.55, m_gold, segs=6)


def build_grand_cathedral():
    """
    Blender -Y = Three.js +Z (Süd-Hauptportal, Blickrichtung zur Straße & Startbildschirm-Kamera!).
    Gesamtabmessungen: ~20 m breit (Querschiff), ~26 m lang (Portal bis Chor-Apsis), 31 m Vierungsturm.
    """
    clear_scene()
    m_stone = gen_cathedral_limestone()
    m_trim = gen_cathedral_dark_trim()
    m_roof = gen_cathedral_roof()
    m_rose = gen_stained_glass(is_rose=True)
    m_lancet = gen_stained_glass(is_rose=False)
    m_wood = gen_cathedral_wood()
    m_gold = gen_cathedral_metal("CAT_Gold", (0.86, 0.68, 0.26), metallic=0.90, rough=0.22, seed=1251)
    m_bronze = gen_cathedral_metal("CAT_Bronze", (0.64, 0.48, 0.24), metallic=0.86, rough=0.30, seed=1252)
    m_iron = gen_cathedral_metal("CAT_Iron", (0.20, 0.21, 0.24), metallic=0.88, rough=0.40, seed=1253)

    # ==========================================================================
    # 1. MONUMENTALES STUFENPODEST & FREITREPPE (Süd-Vorfeld)
    # ==========================================================================
    add_box("CAT_PlinthMain", (0, 0.5, 0.45), (15.8, 22.8, 0.90), m_trim)
    add_box("CAT_PlinthTrans", (0, 2.2, 0.45), (21.6, 8.6, 0.90), m_trim)
    # 4 breite Freitreppenstufen vor dem Südportal (Y = -10.8 .. -13.2)
    for i in range(4):
        add_box(f"CAT_Step_{i}", (0, -11.1 - i * 0.58, 0.78 - i * 0.21), (12.8 + i * 0.9, 0.68, 0.22), m_trim)

    # ==========================================================================
    # 2. LANGHAUS (NAVE), SEITENSCHIFFE & HOCHSCHIFF (CLERESTORY)
    #    Y: -10.4 (Front) bis +8.6 (Chor-Übergang), X: -7.2 .. +7.2
    # ==========================================================================
    # Seitenschiffe (Lower Side Aisles, Höhe bis Z = 7.4 m)
    add_box("CAT_Aisles", (0, -0.9, 4.15), (14.4, 19.0, 6.50), m_stone)
    add_box("CAT_AisleCornice", (0, -0.9, 7.45), (14.8, 19.4, 0.30), m_trim)
    # Pultdächer der Seitenschiffe
    add_box("CAT_AisleRoofW", (-5.55, -0.9, 8.25), (3.85, 19.2, 0.24), m_roof, rot=(0, -0.36, 0))
    add_box("CAT_AisleRoofE", (5.55, -0.9, 8.25), (3.85, 19.2, 0.24), m_roof, rot=(0, 0.36, 0))

    # Hohes Mittelschiff (Upper Clerestory Nave, Breite 8.6 m, Höhe bis Z = 14.8 m!)
    add_box("CAT_NaveUpper", (0, -0.9, 10.95), (8.6, 19.0, 7.80), m_stone)
    add_box("CAT_NaveCornice", (0, -0.9, 14.90), (9.1, 19.4, 0.34), m_trim)
    # Steiles Kathedralendach über dem Langhaus (First bei Z = 20.6 m!)
    nave_ang = math.atan2(5.7, 4.6)
    nave_len = math.hypot(4.6, 5.7) + 0.5
    add_box("CAT_NaveRoofW", (-2.35, -0.9, 17.75), (nave_len, 19.6, 0.26), m_roof, rot=(0, -nave_ang, 0))
    add_box("CAT_NaveRoofE", (2.35, -0.9, 17.75), (nave_len, 19.6, 0.26), m_roof, rot=(0, nave_ang, 0))
    add_box("CAT_NaveRidge", (0, -0.9, 20.68), (0.42, 19.8, 0.42), m_gold)

    # ==========================================================================
    # 3. ECHTE GOTISCHE STREBEBÖGEN (FLYING BUTTRESSES) & BUNTGLAS-LANZETTFENSTER
    #    5 Joche entlang beider Langhaus-Seiten!
    # ==========================================================================
    for by in (-6.8, -3.6, -0.4, 5.6, 8.2):
        for side in (-1, 1):
            # Äußerer Strebepfeiler mit Fiale
            px = side * 7.85
            add_box(f"CAT_ButtPier_{side}_{by}", (px, by, 5.4), (1.35, 1.10, 9.2), m_trim)
            add_pinnacle(f"CAT_ButtPin_{side}_{by}", px, by, 10.0, 3.6, m_stone, m_gold)
            # Doppelter schräger Strebebogen vom Pfeiler zum Hochschiff!
            ax = side * 6.05
            add_box(f"CAT_FlyArchHi_{side}_{by}", (ax, by, 12.15), (3.85, 0.56, 0.62), m_trim, rot=(0, -side * 0.52, 0))
            add_box(f"CAT_FlyArchLo_{side}_{by}", (ax, by, 9.85), (3.85, 0.56, 0.58), m_trim, rot=(0, -side * 0.46, 0))
            # Buntglas-Lanzettfenster im Seitenschiff & Hochschiff
            w_lo = add_box(f"CAT_WinLo_{side}_{by}", (side * 7.24, by + 1.5, 4.15), (0.14, 1.45, 3.95), m_lancet)
            _apply_planar_uv_x(w_lo)
            w_hi = add_box(f"CAT_WinHi_{side}_{by}", (side * 4.35, by + 1.5, 11.65), (0.14, 1.40, 3.85), m_lancet)
            _apply_planar_uv_x(w_hi)

    # ==========================================================================
    # 4. QUERSCHIFF (TRANSEPT) & 31 m VIERUNGSTURM (CROSSING SPIRE)
    #    Y = +2.2, X: -10.2 .. +10.2
    # ==========================================================================
    add_box("CAT_Transept", (0, 2.2, 7.85), (20.4, 7.4, 14.0), m_stone)
    add_box("CAT_TransCornice", (0, 2.2, 14.90), (20.9, 7.8, 0.36), m_trim)
    t_ang = math.atan2(5.4, 4.0)
    t_len = math.hypot(4.0, 5.4) + 0.5
    add_box("CAT_TransRoofS", (0, 0.20, 17.60), (20.8, t_len, 0.26), m_roof, rot=(t_ang, 0, 0))
    add_box("CAT_TransRoofN", (0, 4.20, 17.60), (20.8, t_len, 0.26), m_roof, rot=(-t_ang, 0, 0))
    add_box("CAT_TransRidge", (0, 2.2, 20.38), (21.0, 0.42, 0.42), m_gold)
    # Giebeldreiecke + seitliche Fensterrosen an West- & Ost-Querschiff
    for side in (-1, 1):
        gx = side * 10.18
        add_box(f"CAT_TGab1_{side}", (gx, 2.2, 16.35), (0.36, 6.2, 2.6), m_stone)
        add_box(f"CAT_TGab2_{side}", (gx, 2.2, 18.65), (0.36, 3.2, 2.2), m_stone)
        add_pinnacle(f"CAT_TPinL_{side}", gx, -1.5, 14.9, 4.2, m_stone, m_gold)
        add_pinnacle(f"CAT_TPinR_{side}", gx, 5.9, 14.9, 4.2, m_stone, m_gold)
        # Seiten-Rosette
        rose_s = add_cyl(f"CAT_SideRose_{side}", (gx + side * 0.14, 2.2, 11.4), 2.05, 0.16, m_rose, segs=24, rot=(0, math.pi / 2, 0))
        _apply_planar_uv_x(rose_s)
        add_torus(f"CAT_SideRoseFrame_{side}", (gx + side * 0.16, 2.2, 11.4), 2.12, 0.22, m_trim, rot=(0, math.pi / 2, 0), major_segs=28)

    # Hoher achteckiger Vierungsturm (Central Crossing Spire — bis Z = 31.2 m!)
    add_cyl("CAT_CrossingBase", (0, 2.2, 20.8), 2.95, 3.6, m_trim, segs=8)
    add_cyl("CAT_CrossingLantern", (0, 2.2, 23.6), 2.35, 2.6, m_stone, segs=8)
    add_cone("CAT_CrossingSpire", (0, 2.2, 27.6), 2.45, 0.14, 6.2, m_roof, segs=8)
    add_cyl("CAT_CrossingCrossV", (0, 2.2, 31.4), 0.08, 1.95, m_gold, segs=8)
    add_box("CAT_CrossingCrossH", (0, 2.2, 31.85), (1.05, 0.10, 0.12), m_gold)

    # ==========================================================================
    # 5. POLYGONALE CHOR-APSIS (NORD-ENDE, Y = +8.6 .. +14.2)
    # ==========================================================================
    add_cyl("CAT_ApseBody", (0, 9.6, 7.6), 4.65, 13.6, m_stone, segs=8)
    add_cyl("CAT_ApseCornice", (0, 9.6, 14.5), 4.95, 0.36, m_trim, segs=8)
    add_cone("CAT_ApseRoof", (0, 9.6, 17.5), 4.90, 0.25, 5.8, m_roof, segs=8)
    for i in range(5):
        ang = math.radians(15 + i * 37.5)
        ax = math.cos(ang) * 4.75
        ay = 9.6 + math.sin(ang) * 4.75
        add_box(f"CAT_ApsePier_{i}", (ax, ay, 7.2), (0.85, 0.85, 13.4), m_trim, rot=(0, 0, ang))
        add_pinnacle(f"CAT_ApsePin_{i}", ax, ay, 13.9, 3.2, m_stone, m_gold)

    # ==========================================================================
    # 6. PRACHTVOLLE SÜD-PORTALFASSADE, DREIFACH-PORTAL & 4,4 m FENSTERROSE!
    #    Y = -10.5 (Blickfang direkt zur Straße & Titelkamera!)
    # ==========================================================================
    # Mittelgiebel der Fassade (zwischen den beiden Türmen)
    add_box("CAT_FacadeCenter", (0, -10.4, 9.2), (7.6, 1.2, 16.8), m_stone)
    add_box("CAT_FacadeGable1", (0, -10.4, 18.6), (5.8, 1.0, 2.6), m_stone)
    add_box("CAT_FacadeGable2", (0, -10.4, 20.6), (2.8, 0.9, 2.0), m_stone)
    add_pinnacle("CAT_FacadeTop", 0, -10.4, 21.6, 2.4, m_stone, m_gold)

    # Tief gestuftes Hauptportal (Triple Recessed Gothic Archway)
    for step, (w, h, dy) in enumerate([(5.6, 6.8, -10.95), (4.7, 6.1, -11.15), (3.8, 5.4, -11.30)]):
        add_box(f"CAT_PortalArchL_{step}", (-w * 0.5, dy, h * 0.5 + 0.85), (0.55, 0.55, h), m_trim)
        add_box(f"CAT_PortalArchR_{step}", (w * 0.5, dy, h * 0.5 + 0.85), (0.55, 0.55, h), m_trim)
        add_box(f"CAT_PortalLint_{step}", (0, dy, h + 0.85), (w + 0.55, 0.58, 0.55), m_trim)
    # Spitzer Wimperg (Dreiecksgiebel über dem Hauptportal)
    add_box("CAT_WimpergL", (-1.55, -11.35, 8.65), (3.6, 0.36, 0.44), m_trim, rot=(0, -0.78, 0))
    add_box("CAT_WimpergR", (1.55, -11.35, 8.65), (3.6, 0.36, 0.44), m_trim, rot=(0, 0.78, 0))
    add_pinnacle("CAT_WimpergTip", 0, -11.35, 9.95, 1.8, m_stone, m_gold)
    # Schwere zweiflügelige Bronze-beschlagene Kathedralentore
    add_box("CAT_DoorL", (-0.92, -10.90, 3.45), (1.76, 0.24, 5.15), m_wood)
    add_box("CAT_DoorR", (0.92, -10.90, 3.45), (1.76, 0.24, 5.15), m_wood)
    for hz in (1.85, 3.45, 5.05):
        add_box(f"CAT_DoorStrap_{hz}", (0, -11.04, hz), (3.42, 0.08, 0.16), m_iron)
    add_box("CAT_DoorTrumeau", (0, -11.08, 3.45), (0.34, 0.34, 5.25), m_trim)
    add_cyl("CAT_DoorRingL", (-0.38, -11.12, 2.65), 0.16, 0.06, m_bronze, segs=12, rot=(math.pi / 2, 0, 0))
    add_cyl("CAT_DoorRingR", (0.38, -11.12, 2.65), 0.16, 0.06, m_bronze, segs=12, rot=(math.pi / 2, 0, 0))

    # GIGANTISCHE 4,4 m BUNTGLAS-FENSTERROSE (direkt über dem Hauptportal, Z = 13.6 m!)
    rose_main = add_cyl("CAT_MainRose", (0, -11.08, 13.65), 2.25, 0.20, m_rose, segs=32, rot=(math.pi / 2, 0, 0))
    _apply_planar_uv_y(rose_main)
    add_torus("CAT_MainRoseFrame1", (0, -11.16, 13.65), 2.34, 0.26, m_trim, rot=(math.pi / 2, 0, 0), major_segs=32)
    add_torus("CAT_MainRoseFrame2", (0, -11.22, 13.65), 2.65, 0.18, m_stone, rot=(math.pi / 2, 0, 0), major_segs=32)

    # ==========================================================================
    # 7. ZWILLINGS-GLOCKENTÜRME (26,5 m HOCH, X = +-5.6, Y = -10.0)
    # ==========================================================================
    for side in (-1, 1):
        tx = side * 5.65
        ty = -9.95
        # 3 Geschosse mit Eck-Strebepfeilern & Gesimsen
        add_box(f"CAT_TowerLo_{side}", (tx, ty, 5.2), (4.6, 4.6, 8.8), m_stone)
        add_box(f"CAT_TowerBand1_{side}", (tx, ty, 9.7), (5.05, 5.05, 0.36), m_trim)
        add_box(f"CAT_TowerMid_{side}", (tx, ty, 13.2), (4.3, 4.3, 6.8), m_stone)
        add_box(f"CAT_TowerBand2_{side}", (tx, ty, 16.7), (4.75, 4.75, 0.36), m_trim)
        # Offene Glockenstube (4 Eckpfeiler oben, damit man die große Bronzeglocke sieht!)
        for cx in (-1.65, 1.65):
            for cy in (-1.65, 1.65):
                add_box(f"CAT_BelfryCol_{side}_{cx}_{cy}", (tx + cx, ty + cy, 18.9), (0.85, 0.85, 4.2), m_trim)
        add_box(f"CAT_TowerCrown_{side}", (tx, ty, 21.1), (4.85, 4.85, 0.42), m_trim)
        # Seitenportal + Lanzettfenster an den Turmfassaden
        add_box(f"CAT_SideDoor_{side}", (tx, ty - 2.34, 2.45), (1.75, 0.18, 3.25), m_wood)
        tw_mid = add_box(f"CAT_TWin_{side}", (tx, ty - 2.18, 13.2), (1.35, 0.14, 4.15), m_lancet)
        _apply_planar_uv_y(tw_mid)
        # 4 Eck-Fialen + steiler achteckiger Turmhelm (Spitze bei Z = 27.6 m!)
        for cx in (-1.95, 1.95):
            for cy in (-1.95, 1.95):
                add_pinnacle(f"CAT_TPin_{side}_{cx}_{cy}", tx + cx, ty + cy, 21.3, 3.2, m_stone, m_gold)
        add_cone(f"CAT_TowerSpire_{side}", (tx, ty, 24.4), 2.45, 0.14, 6.2, m_roof, segs=8)
        add_cyl(f"CAT_TowerFinial_{side}", (tx, ty, 28.0), 0.07, 1.45, m_gold, segs=8)

    # Große schwingende Kathedralenglocke ('ResonanceBell') im Westturm-Belfry!
    bell = add_cone("ResonanceBell", (-5.65, -9.95, 18.85), 0.92, 0.34, 1.45, m_bronze, segs=16)
    clapper = add_cyl("CAT_BellClapper", (-5.65, -9.95, 18.05), 0.12, 0.45, m_gold, segs=8)
    clapper.parent = bell
    clapper.matrix_parent_inverse = bell.matrix_world.inverted()

    # ==========================================================================
    # 8. ZWEI MONUMENTALE STEIN-FEUERSCHALEN VOR DER FREITREPPE
    # ==========================================================================
    for sx in (-4.4, 4.4):
        add_cyl(f"CAT_BrazierPed_{sx}", (sx, -12.6, 0.85), 0.56, 1.45, m_trim, segs=8)
        add_cone(f"CAT_BrazierBowl_{sx}", (sx, -12.6, 1.78), 0.34, 0.78, 0.52, m_iron, segs=8)

    export_path = os.path.join(OUT_DIR, "cathedral_wendelauen.glb")
    bpy.ops.export_scene.gltf(
        filepath=export_path,
        export_format='GLB',
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
    )
    print(f"[EXPORTED] cathedral_wendelauen.glb ({os.path.getsize(export_path) / 1024.0:.1f} KB)")


if __name__ == "__main__":
    build_grand_cathedral()
    print("[DONE] Grand Gothic Cathedral generated.")
