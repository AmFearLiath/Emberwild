"""Emberwild Helden-Teile: die Teile selbst. Jede Bauanweisung bekommt den Körper (kit.Body) und gibt ein Objekt zurück.

Sätze:
  base_*   Grundkleidung (Leinen), sichtbar, wenn ein Platz leer ist
"""
import math

import numpy as np
from mathutils import Vector

import kit
from kit import CH0, CH1, CH2, CH3, GLOW

FINGERS = [f'{f}_0{i}' for f in ('index', 'middle', 'ring', 'pinky', 'thumb') for i in (1, 2, 3)]
HAND = ['hand'] + FINGERS
TORSO = ['spine_01', 'spine_02', 'spine_03', 'clavicle']
ARM_UP = ['upperarm']
ARM_LO = ['lowerarm']
LEG = ['thigh', 'calf']
FOOT = ['foot', 'ball']

PARTS = {}


def part(name, rigid=False, view=None):
    def deco(fn):
        PARTS[name] = {'build': fn, 'rigid': rigid, 'view': view or {}}
        return fn
    return deco


# ------------------------------------------------------------------------------------------------ Hilfen
def wrist_x(b):
    return b.head('hand_l').x


def elbow_x(b):
    return b.head('lowerarm_l').x


def knee_z(b):
    return b.head('calf_l').z


def ankle_z(b):
    return b.head('foot_l').z


def waist_z(b):
    return b.head('spine_01').z


def neck_z(b):
    return b.head('neck_01').z


def ax(co):
    return np.abs(co[:, 0])


def sleeve_end(b, x_end):
    """Maskenbedingung: Arm nur bis |x| < x_end."""
    return lambda co, no: (ax(co) < x_end)


def cuff(b, obj, near, r=0.007, ch=CH1, lift=0.0):
    loops = kit.boundary_loops(obj)
    L = kit.pick_loop(loops, near)
    L = kit.smooth_path(kit.resample(L, max(20, int(kit.perimeter(L) / 0.01))), 3)
    if lift:
        L = kit.lift(b, L, lift)
    return kit.piping(obj.name + '_cuff', L, r, ch)


def band(b, z, near, w=0.03, h=0.008, ch=CH3, offset=0.014, tilt=(0, 0, 1), count=None):
    pts = kit.ring(b, (0, 0, z), tilt, near, offset=offset, count=count)
    return kit.sweep('band', pts, kit.strap_profile(w, h), True, ch)


def star_ring(b, z, n=40, offset=0.02, center=None, band_h=0.025, mask=None):
    """Sternförmiger Querschnitt des Körpers auf Höhe z (beide Beine zusammen): Radius je Winkel."""
    sel = np.abs(b.co[:, 2] - z) < band_h
    if mask is not None:
        sel &= mask
    pts = b.co[sel]
    c = np.array(center if center is not None else (0.0, pts[:, 1].mean()))
    d = pts[:, :2] - c
    ang = np.arctan2(d[:, 1], d[:, 0])
    rad = np.linalg.norm(d, axis=1)
    out = []
    radii = np.zeros(n)
    for i in range(n):
        a = -math.pi + (i + 0.5) / n * math.tau
        diff = np.abs((ang - a + math.pi) % math.tau - math.pi)
        sel_i = diff < math.tau / n * 1.6
        radii[i] = rad[sel_i].max() if sel_i.any() else 0
    # Konvexe Hülle: Lücke zwischen den Beinen überbrücken
    hx = np.array([[c[0] + math.cos(-math.pi + (i + 0.5) / n * math.tau) * radii[i], c[1] + math.sin(-math.pi + (i + 0.5) / n * math.tau) * radii[i]] for i in range(n)])
    hull = convex_hull(np.vstack([hx, pts[:, :2]]))
    for i in range(n):
        a = -math.pi + (i + 0.5) / n * math.tau
        radii[i] = ray_poly(c, (math.cos(a), math.sin(a)), hull)
    for i in range(n):
        a = -math.pi + (i + 0.5) / n * math.tau
        r = radii[i] + offset
        out.append(Vector((c[0] + math.cos(a) * r, c[1] + math.sin(a) * r, z)))
    return out, c


def convex_hull(P):
    P = sorted(map(tuple, P))
    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, hi = [], []
    for p in P:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(P):
        while len(hi) >= 2 and cross(hi[-2], hi[-1], p) <= 0:
            hi.pop()
        hi.append(p)
    return lo[:-1] + hi[:-1]


def ray_poly(c, d, poly):
    best = 0.0
    for i in range(len(poly)):
        a, b2 = np.array(poly[i]), np.array(poly[(i + 1) % len(poly)])
        e = b2 - a
        den = d[0] * e[1] - d[1] * e[0]
        if abs(den) < 1e-12:
            continue
        w = a - c
        t = (w[0] * e[1] - w[1] * e[0]) / den
        u = (w[0] * d[1] - w[1] * d[0]) / den
        if t > 0 and -1e-6 <= u <= 1 + 1e-6:
            best = max(best, t)
    return best


def armpit_pin(co):
    """Unter den Achseln kaum glätten (sonst spannt sich eine Haut zwischen Arm und Rumpf)."""
    if 1.28 < co.z < 1.47 and 0.1 < abs(co.x) < 0.32 and co.z < 1.456 - (abs(co.x) - 0.1) * 0.0:
        k = min(1.0, (1.47 - co.z) / 0.06) * min(1.0, (abs(co.x) - 0.1) / 0.05) * min(1.0, (0.32 - abs(co.x)) / 0.06)
        return 0.92 * k
    return 0.0


def skirt(b, name, z_top, z_bot, rows=10, n=48, offset=0.02, flare=0.12, ch=CH0, slits=(), front_long=0.0):
    """Frei hängender Rock/Rockschoß aus sternförmigen Ringen; Schlitze = Winkel (rad), an denen er offen ist."""
    import bmesh
    bm = bmesh.new()
    rings = []
    for k in range(rows + 1):
        t = k / rows
        z = z_top + (z_bot - z_top) * t
        base_z = max(z, b.head('calf_l').z - 0.02) if z < knee_z(b) else z
        pts, c = star_ring(b, base_z, n, offset + flare * t ** 1.4)
        pts = [Vector((p.x, p.y, z - front_long * t * max(0, -(p.y - c[1])) / 0.15)) for p in pts]
        rings.append([bm.verts.new(p) for p in pts])
    def open_at(i):
        a = -math.pi + (i + 0.5) / n * math.tau
        return any(abs((a - s + math.pi) % math.tau - math.pi) < math.tau / n * 0.6 for s in slits)
    for k in range(rows):
        for i in range(n):
            j = (i + 1) % n
            if k >= rows * 0.35 and open_at(i):
                continue
            bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = kit.new_object(name, bm, ch)
    for p in o.data.polygons:
        if p.normal.dot(Vector((p.center.x, p.center.y + 0.02, 0))) < 0:
            p.flip()
    return o


def skirt_weights(o, b):
    """Rockgewichte: oben Becken, nach unten zu den Oberschenkeln, seitlich je Bein, Mitte geteilt."""
    for g in list(o.vertex_groups):
        o.vertex_groups.remove(g)
    gp, gl, gr = (o.vertex_groups.new(name=n) for n in ('pelvis', 'thigh_l', 'thigh_r'))
    zt = max(v.co.z for v in o.data.vertices)
    zb = min(v.co.z for v in o.data.vertices)
    for v in o.data.vertices:
        t = (zt - v.co.z) / max(1e-6, zt - zb)
        leg = min(1.0, t * 1.6) * 0.85
        s = 0.5 + 0.5 * max(-1, min(1, v.co.x / 0.09))
        gp.add([v.index], 1 - leg, 'REPLACE')
        gl.add([v.index], leg * s, 'REPLACE')
        gr.add([v.index], leg * (1 - s), 'REPLACE')
    return o


# ================================================================================================ Grundkleidung
def arm_t(co, start=0.3, end=0.68):
    return min(1.0, max(0.0, (abs(co.x) - start) / (end - start))) if co.z > 1.25 else 0.0


def leg_t(co, top=0.95, bottom=0.12):
    return min(1.0, max(0.0, (top - co.z) / (top - bottom))) if co.z < top else 0.0


def skirt_folds(o, c=(0, 0.03), amp=0.012, n=13, top=None):
    zt = top if top is not None else max(v.co.z for v in o.data.vertices)
    return kit.folds(o, lambda co: (math.atan2(co.y - c[1], co.x - c[0]) / n * 0.0 + math.atan2(co.y - c[1], co.x - c[0]) * n / 55.0, co.z * 3),
                     amp=lambda co: amp * min(1.0, max(0.0, (zt - co.z) / 0.25)), freq=55, sharp=2)


def lacing(b, z0, z1, ch=CH3, w=0.032, y_extra=0.012, n=4):
    """Kreuzschnürung vorn am Halsausschnitt."""
    out = []
    for k in range(n):
        za, zb = z0 + (z1 - z0) * k / n, z0 + (z1 - z0) * (k + 1) / n
        for sx in (1, -1):
            pts = [Vector((sx * w / 2, -0.3, za)), Vector((-sx * w / 2, -0.3, zb))]
            pts = kit.resample(pts, 6, closed=False)
            pts = [Vector((p.x, b.signed((p.x, 0.0, p.z))[1].y if False else p.y, p.z)) for p in pts]
            pts = front_lift(b, pts, y_extra)
            out.append(kit.sweep('lace', pts, kit.round_profile(0.0025, 5), False, ch, twist_up=lambda i, p, t: Vector((0, -1, 0))))
    return kit.join(out, 'lacing')


def front_lift(b, pts, off):
    """Punkte (x, z) von vorn auf die Körperoberfläche legen (Strahl entlang +Y)."""
    out = []
    for p in pts:
        hit = b.bvh.ray_cast(Vector((p.x, -0.5, p.z)), Vector((0, 1, 0)))
        out.append(hit[0] + Vector((0, -off, 0)) if hit[0] is not None else p)
    return out


def rope_belt(b, z, near=None, r=0.007, ch=CH3, offset=0.02, knot=True):
    pts = kit.ring(b, (0, 0, z), (0, 0.0, 1), near or (0, 0.02, z), offset=offset)
    rope = kit.sweep('rope', pts, kit.round_profile(r, 6), True, ch)
    parts = [rope]
    if knot:
        front = min(pts, key=lambda p: p.y - abs(p.x) * 0.2)
        k = kit.primitive('ico', 'knot', ch, r=r * 2.0, sub=1)
        kit.transform(k, (front.x + 0.04, front.y - 0.004, front.z))
        parts.append(k)
        for dx, ln in ((0.035, 0.16), (0.05, 0.13)):
            tail = [Vector((front.x + dx + 0.01 * math.sin(t * 3), front.y - 0.012 - 0.01 * t, front.z - ln * t)) for t in [i / 7 for i in range(8)]]
            parts.append(kit.sweep('tail', tail, kit.round_profile(r * 0.8, 5), False, ch, twist_up=lambda i, p, t: Vector((0, -1, 0))))
            tip = kit.primitive('cone', 'tip', ch, r1=r * 1.3, r2=r * 0.5, depth=0.025, seg=8)
            kit.transform(tip, tail[-1] - Vector((0, 0, 0.01)))
            parts.append(tip)
    return kit.join(parts, 'rope_belt')


@part('base_shirt')
def base_shirt(b):
    wz = waist_z(b)
    def off(co):
        return 0.011 + 0.02 * arm_t(co) ** 1.3
    m = b.mask(TORSO + ARM_UP + ARM_LO + ['neck_01', 'pelvis'], 0.35,
               lambda co, no: (co[:, 2] > wz - 0.1) & (ax(co) < wrist_x(b) - 0.03) & ~((co[:, 2] > neck_z(b) - 0.025) & (ax(co) < 0.115)))
    o = kit.shell(b, m, 'base_shirt', offset=off, smooth=16, maxoff=1.8, pin=armpit_pin)
    xw = wrist_x(b) - 0.035
    kit.trim(o, (xw, 0, 0), (1, 0, 0))
    kit.trim(o, (-xw, 0, 0), (-1, 0, 0))
    kit.cut(o, lambda c, n: abs(c.x) < 0.022 and c.y < 0 and c.z > neck_z(b) - 0.14)        # Schlitz für die Schnürung
    sk = skirt(b, 'base_shirt_skirt', wz - 0.06, wz - 0.32, rows=9, offset=0.022, flare=0.06, slits=(0.0, math.pi))
    trims = [cuff(b, o, (wrist_x(b) - 0.04, 0.06, 1.455)), cuff(b, o, (-(wrist_x(b) - 0.04), 0.06, 1.455)), cuff(b, o, (0, -0.05, neck_z(b) - 0.05))]
    hem = kit.boundary_loops(sk)
    trims += [kit.piping('hem', kit.smooth_path(kit.resample(L, max(16, int(kit.perimeter(L, False) / 0.01)), closed=False), 2, closed=False), 0.005, CH1, closed=False) for L in hem if min(p.z for p in L) < wz - 0.2]
    kit.folds(o, kit.limb_axis, amp=lambda co: 0.002 + 0.006 * arm_t(co), freq=48, where=lambda co: co.z > 1.25 and abs(co.x) > 0.3)
    skirt_folds(sk, amp=0.01)
    kit.thicken(o, 0.0025)
    kit.thicken(sk, 0.0025)
    kit.weigh(o, b)
    skirt_weights(sk, b)
    lace = lacing(b, neck_z(b) - 0.13, neck_z(b) - 0.03)
    belt = rope_belt(b, wz - 0.045, offset=0.04)
    for p in trims + [lace, belt]:
        kit.weigh(p, b)
    for p in trims[3:]:
        skirt_weights(p, b)
    o = kit.join([o, sk, *trims, lace, belt], 'base_shirt')
    return kit.shade(o, 50)


@part('base_trousers')
def base_trousers(b):
    def off(co):
        t = leg_t(co, 0.9, ankle_z(b) + 0.08)
        return 0.012 + 0.016 * math.sin(min(1, t * 1.15) * math.pi * 0.85)
    m = b.mask(['pelvis'] + LEG, 0.3, lambda co, no: (co[:, 2] > ankle_z(b) + 0.06) & (co[:, 2] < waist_z(b) + 0.0))
    o = kit.shell(b, m, 'base_trousers', offset=off, smooth=18, maxoff=2.0)
    kit.trim(o, (0, 0, ankle_z(b) + 0.075), (0, 0, -1))
    kit.folds(o, kit.limb_axis, amp=lambda co: 0.002 + 0.006 * leg_t(co, 0.75, 0.15), freq=42, where=lambda co: co.z < 0.8)
    kit.thicken(o, 0.003)
    kit.weigh(o, b)
    return kit.shade(o, 50)


@part('base_shoes')
def base_shoes(b):
    m = b.mask(FOOT + ['ball_leaf', 'calf'], 0.2, lambda co, no: co[:, 2] < ankle_z(b) + 0.1)
    o = kit.shell(b, m, 'base_shoes', offset=0.009, smooth=24, ch=CH3, maxoff=2.5)
    kit.trim(o, (0, 0, ankle_z(b) + 0.095), (0, 0, 1))
    kit.deform(o, lambda v: Vector((v.x, v.y, v.z if v.z > 0.012 else -0.002)))
    tops = [cuff(b, o, (s * 0.115, 0.06, ankle_z(b) + 0.1), 0.009, CH3) for s in (1, -1)]
    kit.thicken(o, 0.004)
    kit.paint(o, CH1, lambda c, n: c.z < 0.006)
    kit.weigh(o, b)
    straps = []
    for s in (1, -1):
        for dz in (0.035, 0.07):
            try:
                straps.append(kit.sweep('strap', kit.ring(b, (0, 0, ankle_z(b) + dz), (0, 0.25, 1), (s * 0.114, 0.06, ankle_z(b) + dz), offset=0.017), kit.strap_profile(0.012, 0.003), True, CH3))
            except Exception as e:
                print('strap', e)
    for p in tops + straps:
        kit.weigh(p, b)
    o = kit.join([o, *tops, *straps], 'base_shoes')
    return kit.shade(o, 50)


# ================================================================================================ Rüstungs-Bausteine
def plate(b, mask, name, offset=0.03, thick=0.007, smooth=40, ch=CH2, rim=None, rivets=0, rivet_r=0.0055, edge_ch=None, keel=0.0, bevel=0.0025):
    """Gewölbte Platte aus einem Körperbereich: stark geglättet, aufgedickt, Rollkante (rim), Nieten entlang der Kante."""
    o = kit.shell(b, mask, name, offset=offset, smooth=smooth, ch=ch)
    if not len(o.data.polygons):
        import bpy
        bpy.data.objects.remove(o)
        return None, []
    extras = []
    loops = kit.boundary_loops(o)
    if keel:
        kit.deform(o, lambda v: v + Vector((0, -keel * max(0.0, 1 - abs(v.x) / 0.06) ** 2, 0)) if v.y < 0 else v)
    for L in loops:
        if len(L) < 6:
            continue
        L2 = kit.smooth_path(kit.resample(L, max(12, int(kit.perimeter(L) / 0.008))), 2)
        if rim:
            extras.append(kit.piping(name + '_rim', L2, rim, edge_ch if edge_ch is not None else ch))
        if rivets:
            inner = inset(L2, 0.014)
            extras.append(kit.studs(name + '_rivets', kit.resample(inner, max(4, int(kit.perimeter(inner) / rivets))), rivet_r, ch, center=sum(L2, Vector()) / len(L2) - Vector((0, 0, 0)) + normal_hint(L2) * -0.3))
    kit.thicken(o, thick)
    if bevel:
        kit.bevel(o, bevel, 1, 50)
    return o, extras


def normal_hint(L):
    c = sum(L, Vector()) / len(L)
    return c.normalized() if c.length > 1e-6 else Vector((0, -1, 0))


def inset(L, d):
    """Pfad um d zur Mitte hin versetzen (Nietenreihe innerhalb der Kante)."""
    c = sum(L, Vector()) / len(L)
    return [p + (c - p).normalized() * d for p in L]


def limb_tube(name, a, b_, radii, seg=20, ch=CH2, rows=None, flare_out=None, cap=False):
    """Röhre entlang einer Achse von a nach b_; radii(t) → (rx, ry) Radien quer (rx = seitlich, ry = vorn/hinten)."""
    import bmesh
    a, b_ = Vector(a), Vector(b_)
    d = (b_ - a)
    L = d.length
    M = kit.aim_matrix(a, d, up=(0, -1, 0) if abs(d.normalized().z) > 0.7 else (0, 0, 1))
    rows = rows or max(6, int(L / 0.02))
    bm = bmesh.new()
    rings = []
    for k in range(rows + 1):
        t = k / rows
        rx, ry = radii(t)
        rings.append([bm.verts.new(M @ Vector((math.cos(q) * rx, math.sin(q) * ry, t * L))) for q in [i / seg * math.tau for i in range(seg)]])
    for k in range(rows):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
    if cap:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return kit.new_object(name, bm, ch)


def sweep_bands(b, name, zs, w, h, ch=CH2, offset=0.02, near=(0, 0.02, 1.0), tilt=(0, 0, 1), grow=0.006):
    """Waagrechte Ringbänder (Lendenreifen, Halsberge): je Höhe ein Band, nach unten leicht weiter."""
    out = []
    for i, z in enumerate(zs):
        pts = kit.ring(b, (0, 0, z), tilt, (near[0], near[1], z), offset=offset + grow * i)
        out.append(kit.sweep(name, pts, kit.strap_profile(w, h), True, ch))
    return out


def surface_point(b, x, z, front=True, off=0.0):
    """Punkt auf der Körperoberfläche vorn (−Y) oder hinten (+Y) bei (x, z)."""
    sy = -1 if front else 1
    hit = b.bvh.ray_cast(Vector((x, sy * 0.6, z)), Vector((0, -sy, 0)))
    if hit[0] is None:
        return None
    return hit[0] + hit[1] * off


def emblem(name, outline, depth, at, normal, scale=1.0, ch=GLOW, frame_ch=CH2, frame=0.004):
    """Flaches Zeichen (Umriss in x/z, Meter) auf einer Fläche: Leuchtkern mit Metallfassung."""
    core = kit.extrude_shape(name, [(x * scale, z * scale) for x, z in outline], depth, ch)
    ring_pts = [Vector((x * scale, 0, z * scale)) for x, z in outline]
    fr = kit.piping(name + '_frame', kit.resample(ring_pts, max(12, len(outline) * 3)), frame, frame_ch)
    kit.transform(fr, (0, -depth * 0.5, 0))
    o = kit.join([core, fr], name)
    n = Vector(normal).normalized()
    M = kit.aim_matrix(at, -n, up=(0, 0, 1))
    # Umriss liegt in XZ, Tiefe entlang Y → Y auf −Normalen drehen
    R = M @ kit.Matrix.Rotation(-math.pi / 2, 4, 'X')
    o.data.transform(R)
    o.data.update()
    return o


def weigh_all(objs, b, **kw):
    for o in objs:
        if o is not None and len(o.data.vertices):
            kit.weigh(o, b, **kw)
    return objs


import set_ember  # noqa: E402,F401
import set_weaver  # noqa: E402,F401
import set_caller  # noqa: E402,F401
