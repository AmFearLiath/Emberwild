"""Emberwild Helden-Teile: Werkzeugkiste für Blender 4.2 (läuft headless, siehe build_parts.py).

Alle Teile entstehen am Quaternius-Grundkörper (Universal Base Characters, CC0) in seiner Ruhepose (T-Pose,
Blender-Achsen: vorn = −Y, oben = +Z, links der Figur = +X). Sie werden mit dem 65-Knochen-Skelett exportiert;
das Spiel bindet sie über die Knochennamen an den Körper (src/entities/hero/parts.js).

Kanäle (Materialplätze während des Baus, im GLB als Farbattribute):
  CH0 Hauptstoff  CH1 Zweitstoff/Futter  CH2 Metall  CH3 Leder/Akzent  GLOW leuchtend (Runen, Adern, Glut)
  COLOR_0 = Färbemaske (r, g, b, a = Anteil von CH0..CH3)
  COLOR_1 = (Leuchten, Kantenmaske, Muster-Variante, Umgebungsverdeckung)
"""
import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

Matrix = Matrix
from mathutils.bvhtree import BVHTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
BASE = os.path.join(ROOT, 'downloads', 'characters', 'Universal Base Characters[Standard]', 'Base Characters', 'Godot - UE')
BODY_FILES = {'m': ('Superhero_Male_FullBody.gltf', 'SuperHero_Male'), 'f': ('Superhero_Female_FullBody.gltf', 'Superhero_Female')}
CHANNELS = ['CH0', 'CH1', 'CH2', 'CH3', 'GLOW']
CH0, CH1, CH2, CH3, GLOW = range(5)
_PREVIEW = [(0.42, 0.12, 0.1), (0.75, 0.68, 0.55), (0.62, 0.64, 0.68), (0.3, 0.2, 0.13), (1.0, 0.45, 0.1)]


# ================================================================================================ Szene / Körper
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for i, name in enumerate(CHANNELS):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        bsdf = m.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = (*_PREVIEW[i], 1)
        if name == 'CH2':
            bsdf.inputs['Metallic'].default_value = 0.9
            bsdf.inputs['Roughness'].default_value = 0.35
        if name == 'GLOW':
            bsdf.inputs['Emission Color'].default_value = (*_PREVIEW[i], 1)
            bsdf.inputs['Emission Strength'].default_value = 6


def mat(ch):
    return bpy.data.materials[CHANNELS[ch]]


class Body:
    """Der Grundkörper als Messlatte: Punkte, Normalen, Knochengewichte, BVH für Abstände."""

    def __init__(self, sex):
        self.sex = sex
        fname, mesh_name = BODY_FILES[sex]
        bpy.ops.import_scene.gltf(filepath=os.path.join(BASE, fname))
        for o in list(bpy.data.objects):
            if o.type == 'MESH' and o.name.startswith('Icosphere'):
                bpy.data.objects.remove(o)
        self.arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
        self.obj = bpy.data.objects[mesh_name]
        self.extras = [o for o in bpy.data.objects if o.type == 'MESH' and o is not self.obj]
        me = self.obj.data
        self.co = np.array([v.co[:] for v in me.vertices], dtype=np.float64)
        self.no = np.array([v.normal[:] for v in me.vertices], dtype=np.float64)
        self.groups = {g.index: g.name for g in self.obj.vertex_groups}
        self.w = {name: np.zeros(len(self.co)) for name in self.groups.values()}
        for v in me.vertices:
            for g in v.groups:
                self.w[self.groups[g.group]][v.index] = g.weight
        bm = bmesh.new()
        bm.from_mesh(me)
        self.bvh = BVHTree.FromBMesh(bm)
        bm.free()
        self.bones = {b.name: (Vector(b.head_local), Vector(b.tail_local)) for b in self.arm.data.bones}

    # ------------------------------------------------------------------------------------------ Abfragen
    def head(self, bone):
        return self.bones[bone][0].copy()

    def tail(self, bone):
        return self.bones[bone][1].copy()

    def weight(self, bones):
        out = np.zeros(len(self.co))
        for b in bones:
            for side in ('', '_l', '_r'):
                if b + side in self.w and not (side == '' and (b + '_l') in self.w):
                    out += self.w[b + side]
        return out

    def mask(self, bones, thr=0.5, where=None):
        m = self.weight(bones) >= thr
        if where is not None:
            m &= where(self.co, self.no)
        return m

    def signed(self, p):
        loc, n, _, d = self.bvh.find_nearest(Vector(p))
        if loc is None:
            return 1e9, None, None
        return (Vector(p) - loc).dot(n), loc, n

    def hide(self):
        for o in [self.obj, *self.extras]:
            o.hide_render = True
            o.hide_viewport = True


# ================================================================================================ Grundbausteine
def new_object(name, bm, ch=CH0):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(mat(ch))
    for p in o.data.polygons:
        p.material_index = 0
    return o


def ensure_mats(o):
    """Alle fünf Kanal-Materialien in fester Reihenfolge; vorhandene Flächen behalten ihren Kanal."""
    old = [m.name for m in o.data.materials]
    idx = np.zeros(len(o.data.polygons), dtype=np.int64)
    o.data.polygons.foreach_get('material_index', idx)
    o.data.materials.clear()
    for c in CHANNELS:
        o.data.materials.append(bpy.data.materials[c])
    remap = np.array([CHANNELS.index(n) if n in CHANNELS else 0 for n in old] or [0])
    o.data.polygons.foreach_set('material_index', remap[idx] if len(old) else idx)


def paint(o, ch, where=None):
    """Flächen eines Teils einem Kanal zuweisen; where(center: Vector, normal: Vector) → bool."""
    ensure_mats(o)
    for p in o.data.polygons:
        if where is None or where(p.center, p.normal):
            p.material_index = ch
    return o


def shell(body, mask, name, offset=0.012, smooth=12, ch=CH0, keep=None, lam=0.6, mu=0.0, maxoff=None, pin=None):
    """Stoffschale aus dem Körperbereich `mask` (bool je Körperpunkt): glätten (Taubin) und auf Abstand drücken."""
    bm = bmesh.new()
    bm.from_mesh(body.obj.data)
    bm.verts.ensure_lookup_table()
    sel = set(int(i) for i in np.nonzero(mask)[0])
    lay = bm.verts.layers.int.new('sel')
    _weld(bm, sel, lay)
    kill = [f for f in bm.faces if not all(v[lay] for v in f.verts)]
    if keep is not None:
        kill = [f for f in kill if not keep(f)]
    bmesh.ops.delete(bm, geom=kill, context='FACES_ONLY')
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context='VERTS')
    _drop_islands(bm)
    relax(bm, body, offset, smooth, lam, mu, maxoff=maxoff, pin=pin)
    return new_object(name, bm, ch)


def _weld(bm, sel, lay):
    """UV-Nähte des Körpers schließen: doppelte Punkte (glTF teilt sie an Nähten) zusammenführen; die Auswahl
    gilt danach für den verbleibenden Punkt, wenn einer der Doppelten ausgewählt war."""
    from mathutils.kdtree import KDTree
    kd = KDTree(len(bm.verts))
    for v in bm.verts:
        kd.insert(v.co, v.index)
    kd.balance()
    for v in bm.verts:
        if v.index in sel:
            for _, j, _ in kd.find_range(v.co, 1e-5):
                sel.add(j)
    for v in bm.verts:
        v[lay] = 1 if v.index in sel else 0
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    bm.verts.index_update()


def _drop_islands(bm, min_faces=12):
    seen, islands = set(), []
    for f in bm.faces:
        if f in seen:
            continue
        stack, isl = [f], []
        seen.add(f)
        while stack:
            g = stack.pop()
            isl.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h not in seen:
                        seen.add(h)
                        stack.append(h)
        islands.append(isl)
    small = [f for isl in islands if len(isl) < min_faces for f in isl]
    if small:
        bmesh.ops.delete(bm, geom=small, context='FACES')


def relax(bm, body, offset, iters, lam=0.55, mu=-0.57, boundary=True, maxoff=None, pin=None):
    """Taubin-Glättung (schrumpft kaum) im Wechsel mit Abdrücken auf `offset` über der Haut."""
    bm.verts.ensure_lookup_table()
    n = len(bm.verts)
    nbr, border = [], np.zeros(n, bool)
    for v in bm.verts:
        b = v.is_boundary
        border[v.index] = b
        if b and boundary:
            nb = [e.other_vert(v).index for e in v.link_edges if e.is_boundary]
        else:
            nb = [e.other_vert(v).index for e in v.link_edges]
        nbr.append(nb or [v.index])
    co = np.array([v.co[:] for v in bm.verts])
    free = np.array([1.0 - pin(Vector(c)) for c in co])[:, None] if pin else 1.0
    push(co, body, offset, maxoff)
    for _ in range(iters):
        for k in (lam, mu):
            if not k:
                continue
            avg = np.array([co[nb].mean(axis=0) for nb in nbr])
            co += k * free * (avg - co)
        push(co, body, offset, maxoff)
    for v in bm.verts:
        v.co = co[v.index]
    bm.normal_update()


def push(co, body, offset, maxoff=None):
    """Auf mindestens `offset` (Zahl oder Funktion(Punkt)) über die Haut drücken, höchstens `maxoff` (Faktor auf
    offset) davon entfernt lassen (verhindert Häute unter den Achseln)."""
    for i in range(len(co)):
        s, loc, nrm = body.signed(co[i])
        if loc is None:
            continue
        off = offset(Vector(co[i])) if callable(offset) else offset
        if s < off:
            co[i] = loc + nrm * off
        elif maxoff and s > off * maxoff:
            co[i] = loc + nrm * off * maxoff


def inflate(o, body, offset, iters=0):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    relax(bm, body, offset, iters)
    bm.to_mesh(o.data)
    bm.free()
    return o


def folds(o, axis, amp=0.004, freq=55, where=None, seed=0.0, sharp=3):
    """Stofffalten: axis(co) → (Lage entlang der Gliedmaße, Winkel um sie); Wülste entlang der Normalen."""
    from mathutils import noise
    me = o.data
    for v in me.vertices:
        if where is not None and not where(v.co):
            continue
        along, ang = axis(v.co)
        if along is None:
            continue
        a = amp(v.co) if callable(amp) else amp
        n = noise.noise(Vector((along * 9.0, math.cos(ang) * 1.3, math.sin(ang) * 1.3 + seed)))
        w = math.sin(along * freq + ang * 0.9 + n * 3.0)
        d = a * (0.5 + 0.5 * w) ** sharp * (0.55 + 0.45 * noise.noise(v.co * 18 + Vector((seed, 0, 0))))
        v.co += v.normal * d
    me.update()
    return o


def limb_axis(co):
    """Standard-Achse für Falten: Arme entlang |x|, Beine/Rumpf entlang z."""
    if abs(co.x) > 0.24 and co.z > 1.25:
        return abs(co.x), math.atan2(co.z - 1.456, co.y - 0.065)
    cx = 0.114 if co.x >= 0 else -0.114
    if co.z < 0.95:
        return co.z, math.atan2(co.y - 0.04, co.x - cx)
    return co.z, math.atan2(co.y, co.x)


def displace(o, amount, where=None):
    """Punkte entlang ihrer Normalen verschieben (z. B. Polster, Wülste)."""
    me = o.data
    for v in me.vertices:
        a = amount(v.co, v.normal) if callable(amount) else amount
        if where is None or where(v.co, v.normal):
            v.co += v.normal * a
    me.update()
    return o


def modifier(o, kind, **kw):
    m = o.modifiers.new(kind.lower(), kind)
    for k, v in kw.items():
        setattr(m, k, v)
    return m


def apply_all(o):
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        if m.type == 'ARMATURE':
            continue
        with bpy.context.temp_override(object=o, active_object=o):
            bpy.ops.object.modifier_apply(modifier=m.name)
    return o


def thicken(o, t, rim_ch=None, offset=1.0):
    ensure_mats(o)
    m = modifier(o, 'SOLIDIFY', thickness=t, offset=offset, use_rim=True, use_even_offset=False, use_quality_normals=True)
    if rim_ch is not None:
        # Randflächen bekommen einen eigenen Kanal: Material-Versatz relativ zum Kanal 0 der Fläche
        m.material_offset_rim = 0
        m.use_rim_only = False
    apply_all(o)
    if rim_ch is not None:
        _paint_rim(o, rim_ch)
    return o


def _paint_rim(o, ch):
    """Schmale Randflächen (nach Solidify) erkennen: sehr kurze Kante quer zur Schale."""
    me = o.data
    for p in me.polygons:
        if len(p.vertices) != 4:
            continue
        vs = [me.vertices[i].co for i in p.vertices]
        el = sorted((vs[i] - vs[(i + 1) % 4]).length for i in range(4))
        if el[0] < 0.012 and el[0] < el[-1] * 0.5:
            p.material_index = ch


def bevel(o, width=0.003, segments=2, angle=35):
    modifier(o, 'BEVEL', width=width, segments=segments, limit_method='ANGLE', angle_limit=math.radians(angle), harden_normals=False)
    apply_all(o)
    return o


def subdivide(o, levels=1):
    modifier(o, 'SUBSURF', levels=levels, render_levels=levels, quality=2)
    apply_all(o)
    return o


def shade(o, angle=40):
    o.data.shade_smooth()
    o.data.set_sharp_from_angle(angle=math.radians(angle))
    return o


def cut(o, where):
    """Flächen löschen, deren Mittelpunkt where(center, normal) erfüllt (Öffnungen, Schlitze)."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    kill = [f for f in bm.faces if where(f.calc_center_median(), f.normal)]
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    _drop_islands(bm, 6)
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
    return o


def trim(o, co, no):
    """Alles auf der Seite, in die `no` zeigt, sauber abschneiden (gerade Ärmel-, Hosen-, Schaftkanten)."""
    return bisect_keep(o, co, no, keep_positive=False)


def bisect_keep(o, co, no, keep_positive=True):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector(co), plane_no=Vector(no), clear_outer=not keep_positive, clear_inner=keep_positive)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0025)
    bmesh.ops.dissolve_degenerate(bm, dist=0.001, edges=bm.edges[:])
    bm.to_mesh(o.data)
    bm.free()
    return o


def boundary_loops(o):
    """Randschleifen eines Teils als Punktlisten (geordnet)."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    edges = [e for e in bm.edges if e.is_boundary]
    used, loops = set(), []
    for e0 in edges:
        if e0 in used:
            continue
        used.add(e0)
        loop = [e0.verts[0], e0.verts[1]]
        while True:
            v = loop[-1]
            nxt = next((e for e in v.link_edges if e.is_boundary and e not in used), None)
            if not nxt:
                break
            used.add(nxt)
            w = nxt.other_vert(v)
            if w == loop[0]:
                break
            loop.append(w)
        loops.append([Vector(v.co) for v in loop])
    bm.free()
    return loops


def pick_loop(loops, near):
    near = Vector(near)
    return min(loops, key=lambda L: (sum(L, Vector()) / len(L) - near).length)


def ring(body, co, no, near, offset=0.01, smooth=4, count=None):
    """Schnittschleife des Körpers mit einer Ebene (die nächste zu `near`), auf Abstand gebracht und geglättet."""
    bm = bmesh.new()
    bm.from_mesh(body.obj.data)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    res = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector(co), plane_no=Vector(no))
    cut_edges = [g for g in res['geom_cut'] if isinstance(g, bmesh.types.BMEdge)]
    # Schleifen aus den Schnittkanten
    adj = {}
    for e in cut_edges:
        a, b = e.verts
        adj.setdefault(a, []).append(b)
        adj.setdefault(b, []).append(a)
    seen, loops = set(), []
    for start in adj:
        if start in seen:
            continue
        loop, prev, cur = [start], None, start
        seen.add(start)
        while True:
            nxt = next((w for w in adj[cur] if w is not prev and w not in seen), None)
            if nxt is None:
                break
            seen.add(nxt)
            loop.append(nxt)
            prev, cur = cur, nxt
        if len(loop) > 8:
            loops.append([Vector(v.co) for v in loop])
    bm.free()
    pts = pick_loop(loops, near)
    pts = resample(pts, count or max(24, int(perimeter(pts) / 0.012)), closed=True)
    pts = smooth_path(pts, smooth, closed=True)
    out = []
    for p in pts:
        s, loc, n = body.signed(p)
        out.append(loc + n * offset if loc is not None else p)
    return out


def perimeter(pts, closed=True):
    n = len(pts)
    return sum((pts[(i + 1) % n] - pts[i]).length for i in range(n if closed else n - 1))


def resample(pts, count, closed=True):
    src = pts + ([pts[0]] if closed else [])
    seg = [(src[i + 1] - src[i]).length for i in range(len(src) - 1)]
    total = sum(seg)
    out, acc, i = [], 0.0, 0
    for k in range(count):
        t = total * k / (count if closed else count - 1)
        while i < len(seg) - 1 and acc + seg[i] < t:
            acc += seg[i]
            i += 1
        f = (t - acc) / seg[i] if seg[i] > 1e-9 else 0
        out.append(src[i].lerp(src[i + 1], min(1, max(0, f))))
    return out


def smooth_path(pts, iters, closed=True):
    pts = [p.copy() for p in pts]
    n = len(pts)
    for _ in range(iters):
        nxt = []
        for i in range(n):
            if not closed and i in (0, n - 1):
                nxt.append(pts[i])
                continue
            nxt.append((pts[i - 1] + pts[i] * 2 + pts[(i + 1) % n]) / 4)
        pts = nxt
    return pts


def lift(body, pts, offset):
    out = []
    for p in pts:
        s, loc, n = body.signed(p)
        out.append(loc + n * offset if loc is not None else p)
    return out


def sweep(name, pts, profile, closed=True, ch=CH2, twist_up=None, scale=None):
    """Profil (Liste von (x, y) in Metern; x quer zur Fläche, y entlang der Normalen) entlang eines Pfads ziehen.
    Ergibt Säume, Riemen, Gürtel, Wülste. twist_up: Funktion(i, p, tangent) → Normale der Fläche (Standard: weg von
    der Pfadmitte)."""
    n = len(pts)
    center = sum(pts, Vector()) / n
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(pts):
        a = pts[i - 1] if (closed or i > 0) else p
        b = pts[(i + 1) % n] if (closed or i < n - 1) else p
        t = (b - a).normalized()
        up = twist_up(i, p, t) if twist_up else (p - center)
        up = (up - t * up.dot(t)).normalized()
        side = t.cross(up).normalized()
        s = scale(i / max(1, n - 1)) if scale else 1.0
        rings.append([bm.verts.new(p + side * x * s + up * y * s) for x, y in profile])
    m = len(profile)
    for i in range(n if closed else n - 1):
        r0, r1 = rings[i], rings[(i + 1) % n]
        for k in range(m):
            k2 = (k + 1) % m
            try:
                bm.faces.new((r0[k], r0[k2], r1[k2], r1[k]))
            except ValueError:
                pass
    if not closed:
        for r in (rings[0], rings[-1][::-1]):
            try:
                bm.faces.new(r[::-1])
            except ValueError:
                pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return new_object(name, bm, ch)


def strap_profile(w, h):
    """Flacher Riemen mit gerundeten Kanten (Breite w, Dicke h)."""
    r = h * 0.5
    return [(-w / 2, 0), (w / 2, 0), (w / 2 + r * 0.2, h * 0.5), (w / 2, h), (-w / 2, h), (-w / 2 - r * 0.2, h * 0.5)]


def round_profile(r, seg=8, squash=1.0):
    return [(math.cos(a) * r, math.sin(a) * r * squash + r * squash) for a in [i / seg * math.tau for i in range(seg)]]


def piping(name, pts, r=0.006, ch=CH1, closed=True, seg=5):
    return sweep(name, pts, round_profile(r, seg, 0.8), closed, ch)


def studs(name, pts, r=0.006, ch=CH2, every=1, center=None, height=0.5):
    """Nieten: flache Halbkugeln entlang Punkten (Normale = weg von `center` oder Pfadmitte)."""
    center = Vector(center) if center else sum(pts, Vector()) / len(pts)
    bm = bmesh.new()
    for i, p in enumerate(pts):
        if i % every:
            continue
        nrm = (p - center).normalized()
        g = bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=5, radius=r)
        vs = g['verts']
        rot = nrm.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        for v in vs:
            v.co.z = max(v.co.z, -r * 0.1) * height
            v.co = rot @ v.co + p
    return new_object(name, bm, ch)


def primitive(kind, name, ch=CH2, **kw):
    bm = bmesh.new()
    if kind == 'cone':
        bmesh.ops.create_cone(bm, cap_ends=kw.get('cap', True), cap_tris=False, segments=kw.get('seg', 16), radius1=kw['r1'], radius2=kw['r2'], depth=kw['depth'])
    elif kind == 'cyl':
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=kw.get('seg', 16), radius1=kw['r'], radius2=kw['r'], depth=kw['depth'])
    elif kind == 'sphere':
        bmesh.ops.create_uvsphere(bm, u_segments=kw.get('u', 16), v_segments=kw.get('v', 10), radius=kw['r'])
    elif kind == 'ico':
        bmesh.ops.create_icosphere(bm, subdivisions=kw.get('sub', 1), radius=kw['r'])
    elif kind == 'box':
        bmesh.ops.create_cube(bm, size=1)
        sx, sy, sz = kw['size']
        bmesh.ops.scale(bm, vec=Vector((sx, sy, sz)), verts=bm.verts)
    elif kind == 'torus':
        R, r, seg, rs = kw['R'], kw['r'], kw.get('seg', 24), kw.get('rseg', 8)
        rings = []
        for i in range(seg):
            a = i / seg * math.tau
            c = Vector((math.cos(a) * R, math.sin(a) * R, 0))
            d = Vector((math.cos(a), math.sin(a), 0))
            rings.append([bm.verts.new(c + d * math.cos(b) * r + Vector((0, 0, math.sin(b) * r * kw.get('squash', 1)))) for b in [j / rs * math.tau for j in range(rs)]])
        for i in range(seg):
            for j in range(rs):
                bm.faces.new((rings[i][j], rings[(i + 1) % seg][j], rings[(i + 1) % seg][(j + 1) % rs], rings[i][(j + 1) % rs]))
    o = new_object(name, bm, ch)
    return o


def lathe(name, profile, seg=24, ch=CH2, cap=True):
    """Drehkörper um die Z-Achse; profile = [(r, z), …] von unten nach oben."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        rings.append([bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)) for a in [i / seg * math.tau for i in range(seg)]])
    for k in range(len(rings) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
    if cap:
        if profile[0][0] > 1e-5:
            bm.faces.new(rings[0][::-1])
        if profile[-1][0] > 1e-5:
            bm.faces.new(rings[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return new_object(name, bm, ch)


def extrude_shape(name, outline, depth, ch=CH2, bevel_w=0.0):
    """2D-Umriss (Liste (x, z)) in der XZ-Ebene, entlang Y extrudiert und zentriert (Klingen, Plaketten)."""
    bm = bmesh.new()
    front = [bm.verts.new((x, -depth / 2, z)) for x, z in outline]
    back = [bm.verts.new((x, depth / 2, z)) for x, z in outline]
    bm.faces.new(front)
    bm.faces.new(back[::-1])
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[j], front[i], back[i], back[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = new_object(name, bm, ch)
    if bevel_w:
        bevel(o, bevel_w, 2, 30)
    return o


def transform(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    m = Matrix.Translation(Vector(loc)) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Diagonal((*scale, 1))
    o.data.transform(m)
    o.data.update()
    return o


def aim_matrix(origin, direction, up=(0, 0, 1)):
    d = Vector(direction).normalized()
    u = Vector(up)
    x = u.cross(d).normalized() if abs(u.dot(d)) < 0.99 else Vector((1, 0, 0))
    y = d.cross(x)
    m = Matrix((x, y, d)).transposed().to_4x4()
    m.translation = Vector(origin)
    return m


def place(o, matrix):
    o.data.transform(matrix)
    o.data.update()
    return o


def mirror_x(o):
    """Spiegelt ein Teil an der Körpermitte und vereint beide Hälften."""
    c = o.copy()
    c.data = o.data.copy()
    bpy.context.scene.collection.objects.link(c)
    c.data.transform(Matrix.Diagonal((-1, 1, 1, 1)))
    c.data.flip_normals()
    return join([o, c], o.name)


def join(objs, name=None):
    objs = [o for o in objs if o is not None and len(o.data.vertices)]
    for o in objs:
        ensure_mats(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    if name:
        o.name = name
    return o


def deform(o, fn):
    """Freie Verformung: fn(Vector) → Vector."""
    for v in o.data.vertices:
        v.co = fn(v.co.copy())
    o.data.update()
    return o


# ================================================================================================ Gewichte
def weigh(o, body, rigid=None, smooth=0, blend=None):
    """Knochengewichte: rigid = Knochenname (alles 1.0) | dict {Knochen: Gewicht}; sonst vom Körper übertragen
    (nächste Fläche, interpoliert), optional geglättet (Röcke, Kapuzen)."""
    for g in list(o.vertex_groups):
        o.vertex_groups.remove(g)
    if rigid:
        spec = {rigid: 1.0} if isinstance(rigid, str) else rigid
        for bone, w in spec.items():
            g = o.vertex_groups.new(name=bone)
            g.add(range(len(o.data.vertices)), w, 'REPLACE')
    else:
        for name in body.groups.values():
            o.vertex_groups.new(name=name)
        m = modifier(o, 'DATA_TRANSFER', object=body.obj, use_vert_data=True, data_types_verts={'VGROUP_WEIGHTS'},
                     vert_mapping='POLYINTERP_NEAREST', layers_vgroup_select_src='ALL', layers_vgroup_select_dst='NAME')
        bpy.context.view_layer.objects.active = o
        with bpy.context.temp_override(object=o, active_object=o):
            bpy.ops.object.modifier_apply(modifier=m.name)
        if blend:
            blend(o)
        if smooth:
            bpy.ops.object.select_all(action='DESELECT')
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            with bpy.context.temp_override(object=o, active_object=o):
                bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=0.5, repeat=smooth)
    with bpy.context.temp_override(object=o, active_object=o):
        bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
        bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    for g in list(o.vertex_groups):
        if not any(g.index in [x.group for x in v.groups if x.weight > 0] for v in o.data.vertices[:1]):
            pass
    return o


# ================================================================================================ Abschluss / Export
def edge_mask(o):
    """Kantenmaske je Punkt: konvexe Kanten hell (Metallabrieb), Mulden dunkel. 0.5 = flach."""
    me = o.data
    n = len(me.vertices)
    co = np.array([v.co[:] for v in me.vertices])
    no = np.array([v.normal[:] for v in me.vertices])
    acc = np.zeros(n)
    cnt = np.zeros(n)
    for e in me.edges:
        a, b = e.vertices
        d = co[b] - co[a]
        L = np.linalg.norm(d) + 1e-9
        acc[a] += -np.dot(d, no[a]) / L
        acc[b] += np.dot(d, no[b]) / L
        cnt[a] += 1
        cnt[b] += 1
    c = acc / np.maximum(cnt, 1)
    return np.clip(0.5 + c * 1.6, 0, 1)


def bake_ao(o, body, samples=48):
    """Umgebungsverdeckung je Punkt (Cycles), mit dem Körper als Schattenwerfer."""
    scn = bpy.context.scene
    scn.render.engine = 'CYCLES'
    scn.cycles.device = 'CPU'
    scn.cycles.samples = samples
    me = o.data
    attr = me.color_attributes.new('ao', 'BYTE_COLOR', 'POINT')
    me.color_attributes.active_color = attr
    body.obj.hide_render = False
    for x in body.extras:
        x.hide_render = True
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    scn.render.bake.target = 'VERTEX_COLORS'
    scn.world = scn.world or bpy.data.worlds.new('w')
    scn.world.light_settings.distance = 0.12
    scn.cycles.bake_type = 'AO'
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS', margin=0)
    ao = np.array([attr.data[i].color[0] for i in range(len(me.vertices))])
    me.color_attributes.remove(attr)
    return ao


def finish(o, body, path, ao=True, pattern=None):
    """Kanäle in Farbattribute schreiben, Materialien entfernen, mit Skelett als GLB exportieren."""
    ensure_mats(o)
    me = o.data
    me.validate()
    edge = edge_mask(o)
    for nm in [a.name for a in me.color_attributes]:
        me.color_attributes.remove(me.color_attributes[nm])
    occ = bake_ao(o, body) if ao else np.ones(len(me.vertices))
    print('AO', round(float(occ.min()), 3), round(float(occ.mean()), 3), flush=True)
    occ = 0.25 + 0.75 * occ
    mask = me.color_attributes.new('mask', 'BYTE_COLOR', 'CORNER')
    fx = me.color_attributes.new('fx', 'BYTE_COLOR', 'CORNER')
    for p in me.polygons:
        ch = p.material_index
        m = [0.0, 0.0, 0.0, 0.0]
        if ch < 4:
            m[ch] = 1.0
        for li in p.loop_indices:
            vi = me.loops[li].vertex_index
            mask.data[li].color = m
            pv = pattern(p, vi) if pattern else 0.0
            fx.data[li].color = (1.0 if ch == GLOW else 0.0, float(edge[vi]), pv, float(occ[vi]))
    me.color_attributes.active_color = mask
    me.color_attributes.render_color_index = me.color_attributes.find('mask')
    me.materials.clear()
    # ans Skelett hängen
    o.parent = body.arm
    o.matrix_parent_inverse = Matrix.Identity(4)
    if not any(m.type == 'ARMATURE' for m in o.modifiers):
        modifier(o, 'ARMATURE', object=body.arm)
    bpy.ops.object.select_all(action='DESELECT')
    body.arm.select_set(True)
    o.select_set(True)
    bpy.context.view_layer.objects.active = body.arm
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_animations=False, export_materials='NONE',
                              export_skins=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_texcoords=False,
                              export_yup=True, export_apply=False, export_extras=False)
    return {'verts': len(me.vertices), 'tris': sum(len(p.vertices) - 2 for p in me.polygons)}


def finish_rigid(o, path, ao_body=None):
    """Starre Teile ohne Skelett (Waffen, Schilde): +Y = Klinge/Schaft, Griff im Ursprung (equipment-Vertrag)."""
    ensure_mats(o)
    me = o.data
    edge = edge_mask(o)
    for nm in [a.name for a in me.color_attributes]:
        me.color_attributes.remove(me.color_attributes[nm])
    occ = np.ones(len(me.vertices))
    if ao_body is not None:
        occ = 0.3 + 0.7 * bake_ao(o, ao_body)
    mask = me.color_attributes.new('mask', 'BYTE_COLOR', 'CORNER')
    fx = me.color_attributes.new('fx', 'BYTE_COLOR', 'CORNER')
    for p in me.polygons:
        ch = p.material_index
        m = [0.0] * 4
        if ch < 4:
            m[ch] = 1.0
        for li in p.loop_indices:
            vi = me.loops[li].vertex_index
            mask.data[li].color = m
            fx.data[li].color = (1.0 if ch == GLOW else 0.0, float(edge[vi]), 0.0, float(occ[vi]))
    me.color_attributes.active_color = mask
    me.materials.clear()
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_animations=False, export_materials='NONE',
                              export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_texcoords=False, export_yup=True, export_extras=False)
    return {'verts': len(me.vertices), 'tris': sum(len(p.vertices) - 2 for p in me.polygons)}


# ================================================================================================ Vorschau
def preview(path, views=(0, 90, 180), size=700, hide_body=False, focus=None, scale=2.1):
    """Kanalfarben-Vorschau (Eevee) von vorn, links, hinten: <path>_<i>.png."""
    scn = bpy.context.scene
    scn.render.engine = 'BLENDER_EEVEE_NEXT'
    scn.render.resolution_x = size
    scn.render.resolution_y = size
    w = bpy.data.worlds.get('pv') or bpy.data.worlds.new('pv')
    scn.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.05, 0.05, 0.06, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.6
    if 'pvcam' not in bpy.data.objects:
        cam = bpy.data.objects.new('pvcam', bpy.data.cameras.new('pvcam'))
        scn.collection.objects.link(cam)
        cam.data.type = 'ORTHO'
        for nm, e, rot in (('pvkey', 3.5, (50, 0, 30)), ('pvfill', 1.2, (70, 0, 200)), ('pvrim', 2.0, (110, 0, 160))):
            L = bpy.data.objects.new(nm, bpy.data.lights.new(nm, 'SUN'))
            scn.collection.objects.link(L)
            L.data.energy = e
            L.rotation_euler = tuple(math.radians(x) for x in rot)
    cam = bpy.data.objects['pvcam']
    scn.camera = cam
    cam.data.ortho_scale = scale
    fx, fz = (focus or (0, 0.95))
    for i, ang in enumerate(views):
        a = math.radians(ang)
        cam.location = (fx - math.sin(a) * 6, -math.cos(a) * 6, fz)
        cam.rotation_euler = (math.radians(90), 0, -a)
        scn.render.filepath = f'{path}_{i}.png'
        bpy.ops.render.render(write_still=True)


# ================================================================================================ Radiale Felder (harte Rüstung)
def _radial_build(body, name, origins, dirs, uv, quads, offset, smooth, post, ch, keep, extra, max_dist=0.6):
    n = len(origins)
    h = np.full(n, np.nan)
    for i in range(n):
        hit = body.bvh.ray_cast(origins[i], dirs[i], max_dist)
        if hit[0] is not None:
            h[i] = (hit[0] - origins[i]).length
    nbr = [[] for _ in range(n)]
    for q in quads:
        for k in range(len(q)):
            a, c = q[k], q[(k + 1) % len(q)]
            if c not in nbr[a]:
                nbr[a].append(c)
            if a not in nbr[c]:
                nbr[c].append(a)
    # Lücken (kein Treffer) aus Nachbarn füllen
    for _ in range(60):
        miss = np.isnan(h)
        if not miss.any():
            break
        for i in np.nonzero(miss)[0]:
            v = [h[j] for j in nbr[i] if not np.isnan(h[j])]
            if v:
                h[i] = max(v)
    h = np.nan_to_num(h, nan=0.1)
    off = np.array([offset(*uv[i]) if callable(offset) else offset for i in range(n)])
    base = h + off
    r = base.copy()
    for _ in range(smooth):
        avg = np.array([r[nb].mean() if nb else r[i] for i, nb in enumerate(nbr)])
        r = np.maximum(0.5 * r + 0.5 * avg, base)
    for _ in range(post):
        avg = np.array([r[nb].mean() if nb else r[i] for i, nb in enumerate(nbr)])
        r = 0.5 * r + 0.5 * avg
    if extra:
        r = r + np.array([extra(*uv[i]) for i in range(n)])
    bm = bmesh.new()
    verts = [bm.verts.new(origins[i] + dirs[i] * r[i]) for i in range(n)]
    for q in quads:
        cu = math.atan2(sum(math.sin(uv[i][0]) for i in q), sum(math.cos(uv[i][0]) for i in q))
        cv = sum(uv[i][1] for i in q) / len(q)
        if keep is None or keep(cu, cv):
            try:
                bm.faces.new([verts[i] for i in q])
            except ValueError:
                pass
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = new_object(name, bm, ch)
    # Normalen nach außen
    me = o.data
    flip = 0
    for p in me.polygons:
        c = p.center
        i = me.polygons[0].vertices[0]
        flip += 1 if p.normal.dot(c - _nearest_origin(c, origins)) < 0 else -1
    if flip > 0:
        me.flip_normals()
    smooth_outline(o, 6)
    return o


def _nearest_origin(c, origins):
    best, bd = origins[0], 1e9
    for o in origins[::max(1, len(origins) // 64)]:
        d = (o - c).length_squared
        if d < bd:
            bd, best = d, o
    return best


def smooth_outline(o, iters=6):
    """Randpunkte entlang des Randes glätten (Treppen aus dem Gitter verschwinden)."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for _ in range(iters):
        moves = {}
        for v in bm.verts:
            if not v.is_boundary:
                continue
            nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(nb) == 2:
                moves[v] = (nb[0].co + nb[1].co) * 0.25 + v.co * 0.5
        for v, c in moves.items():
            v.co = c
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()


def dome(body, name, center, offset=0.02, nu=48, nv=28, v_min=-1.2, v_max=1.45, smooth=30, post=4, ch=CH2, keep=None, extra=None, axis_scale=(1, 1, 1), reach=0.3):
    """Kuppel um einen Mittelpunkt (Helm, Schulterkappe, Kniekachel). u = Azimut (0 = vorn, −Y; π/2 = links, +X),
    v = Höhe (rad, 0 = waagrecht). keep(u, v) wählt Flächen, extra(u, v) verschiebt den Radius."""
    center = Vector(center)
    origins, dirs, uv, quads = [], [], [], []
    for j in range(nv + 1):
        v = v_min + (v_max - v_min) * j / nv
        for i in range(nu):
            u = i / nu * math.tau
            d = Vector((math.sin(u) * math.cos(v) * axis_scale[0], -math.cos(u) * math.cos(v) * axis_scale[1], math.sin(v) * axis_scale[2])).normalized()
            origins.append(center)
            dirs.append(d)
            uv.append((u if u <= math.pi else u - math.tau, v))
    for j in range(nv):
        for i in range(nu):
            a = j * nu + i
            b2 = j * nu + (i + 1) % nu
            quads.append((a, b2, b2 + nu, a + nu))
    o = _radial_build(body, name, origins, dirs, uv, quads, offset, smooth, post, ch, keep, extra, reach)
    return o


def tube(body, name, a, b_, offset=0.02, nu=40, nv=None, t0=0.0, t1=1.0, smooth=30, post=4, ch=CH2, keep=None, extra=None, ref=(0, -1, 0), reach=0.3):
    """Röhre um die Achse a→b_ (Rumpf, Arm, Bein). u = Winkel um die Achse (0 = Richtung ref, meist vorn),
    v = Lage entlang der Achse (0..1)."""
    a, b_ = Vector(a), Vector(b_)
    ax_ = (b_ - a)
    L = ax_.length
    ax_.normalize()
    r0 = Vector(ref)
    r0 = (r0 - ax_ * r0.dot(ax_)).normalized()
    r1 = ax_.cross(r0)
    nv = nv or max(8, int(L * (t1 - t0) / 0.012))
    origins, dirs, uv, quads = [], [], [], []
    for j in range(nv + 1):
        t = t0 + (t1 - t0) * j / nv
        o = a + ax_ * (L * t)
        for i in range(nu):
            u = i / nu * math.tau
            origins.append(o)
            dirs.append((r0 * math.cos(u) + r1 * math.sin(u)).normalized())
            uv.append((u if u <= math.pi else u - math.tau, t))
    for j in range(nv):
        for i in range(nu):
            p = j * nu + i
            q = j * nu + (i + 1) % nu
            quads.append((p, q, q + nu, p + nu))
    return _radial_build(body, name, origins, dirs, uv, quads, offset, smooth, post, ch, keep, extra, reach)


def adeg(u):
    """Winkel in Grad (−180..180) für keep/extra-Funktionen."""
    return math.degrees(u)


def armor_edges(o, rim=0.006, rim_ch=None, rivets=None, rivet_r=0.005, inset_d=0.016, ch=CH2, min_len=0.05):
    """Rollkante entlang der Ränder und eine Nietenreihe knapp innerhalb (vor dem Aufdicken aufrufen)."""
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bvh = BVHTree.FromBMesh(bm)
    bm.free()
    out = []
    for L in boundary_loops(o):
        if perimeter(L) < min_len:
            continue
        L2 = smooth_path(resample(L, max(12, int(perimeter(L) / 0.012))), 2)
        rr = rim(L2) if callable(rim) else rim
        if rr:
            out.append(piping(o.name + '_rim', L2, rr, rim_ch if rim_ch is not None else ch))
        if rivets and perimeter(L2) > 0.4:
            c = sum(L2, Vector()) / len(L2)
            pts = resample(L2, max(3, int(perimeter(L2) / rivets)))
            bm2 = bmesh.new()
            for p in pts:
                q = p + (c - p).normalized() * inset_d
                loc, nrm, _, _ = bvh.find_nearest(q)
                if loc is None:
                    continue
                g = bmesh.ops.create_uvsphere(bm2, u_segments=6, v_segments=4, radius=rivet_r)
                rot = nrm.to_track_quat('Z', 'Y').to_matrix().to_4x4()
                low = [v for v in g['verts'] if v.co.z < -1e-6]
                for v in g['verts']:
                    v.co.z = max(v.co.z, 0.0) * 0.55
                    v.co = rot @ v.co + loc
                bmesh.ops.delete(bm2, geom=low, context='VERTS')
            out.append(new_object(o.name + '_rivets', bm2, ch))
    return out


def surf_points(o, starts, dirs, off=0.0):
    """Strahlen auf ein Objekt werfen (Kamm, Bänder auf einem Helm): Treffer + Normale * off."""
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bvh = BVHTree.FromBMesh(bm)
    bm.free()
    out = []
    for s, d in zip(starts, dirs):
        hit = bvh.ray_cast(Vector(s), Vector(d))
        if hit[0] is not None:
            n = hit[1] if hit[1].dot(Vector(d)) < 0 else -hit[1]
            out.append(hit[0] + n * off)
    return out
