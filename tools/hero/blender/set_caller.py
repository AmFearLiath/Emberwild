"""Satz „Rabenruf“ (Echorufer): moosgrünes Leder, dunkle Wolle, Knochen, Rabenfedern, grünes Seelenlicht."""
import math

import bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import kit
from kit import CH0, CH1, CH2, CH3, GLOW
from sets import part, weigh_all, skirt_weights, star_ring, leg_t, ax, HAND, FINGERS, ARM_UP, waist_z, neck_z, knee_z, ankle_z, wrist_x
from set_ember import head_center, eyes


def bvh_of(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    t = BVHTree.FromBMesh(bm)
    bm.free()
    return t


LEAF = [(0.0, 0.0), (0.008, -0.012), (0.011, -0.03), (0.009, -0.05), (0.005, -0.066), (0.0, -0.074), (-0.005, -0.066), (-0.009, -0.05), (-0.011, -0.03), (-0.008, -0.012)]


def feather(at, normal, down, scale=1.0, ch=CH3):
    """Flache Feder: Umriss in x/z, liegt auf der Fläche (Normale), zeigt nach `down`."""
    o = kit.extrude_shape('feather', [(x * scale, z * scale) for x, z in LEAF], 0.0025, ch)
    n = Vector(normal).normalized()
    d = Vector(down)
    d = (d - n * d.dot(n)).normalized()
    x = d.cross(n).normalized()
    from mathutils import Matrix
    # Feder-Achsen: X quer, Y Dicke (→ Normale), Z entlang (−Z = Spitze → d)
    M = Matrix((x, n, -d)).transposed().to_4x4()
    M.translation = Vector(at)
    o.data.transform(M)
    # leicht von der Fläche abheben, Spitze stärker
    for v in o.data.vertices:
        t = max(0.0, (v.co - Vector(at)).dot(d)) / (0.074 * scale)
        v.co += n * (0.004 + 0.012 * t * t)
    o.data.update()
    return o


def spiral_wrap(b, name, a, c, turns, offset, w=0.02, ch=CH1, reach=0.2):
    """Wickelband als Schraube um eine Gliedmaße (auf die Körperfläche projiziert)."""
    a, c = Vector(a), Vector(c)
    ax_ = (c - a).normalized()
    r0 = Vector((0, -1, 0))
    r0 = (r0 - ax_ * r0.dot(ax_)).normalized()
    r1 = ax_.cross(r0)
    pts = []
    n = int(turns * 28)
    for i in range(n + 1):
        t = i / n
        q = t * turns * math.tau
        o = a + (c - a) * t
        d = (r0 * math.cos(q) + r1 * math.sin(q))
        hit = b.bvh.ray_cast(o, d, reach)
        if hit[0] is not None:
            pts.append(hit[0] + d * offset)
    return kit.sweep(name, pts, kit.strap_profile(w, 0.003), False, ch, twist_up=lambda i, p, t: (p - (a + ax_ * (p - a).dot(ax_))))


# ------------------------------------------------------------------------------------------------ Kapuze + Knochenmaske
@part('ecr_hood')
def ecr_hood(b):
    c, e = head_center(b)
    ve = math.atan2(e.z - c.z, abs(e.y - c.y) + 0.07)
    deg = kit.adeg
    def keep(u, v):
        face = (deg(u) / 66) ** 2 + ((v + 0.12) / 0.72) ** 2 < 1.0
        return not face and v > -1.2
    def extra(u, v):
        back = max(0.0, -math.cos(u))
        tip = 0.06 * back ** 3 * max(0.0, v - 0.5) ** 1.5           # Zipfel hinten
        drape = 0.05 * max(0.0, (-0.55 - v) / 0.65) ** 1.3           # fällt auf die Schultern
        loose = 0.022 * (0.4 + 0.6 * back) * max(0.0, min(1.0, (v + 0.6) / 0.8))
        front_fall = 0.03 * max(0.0, math.cos(u)) * max(0.0, (-0.8 - v) / 0.4)
        return tip + drape + loose + front_fall
    hood = kit.dome(b, 'ecr_hood', c, offset=0.032, nu=56, nv=34, v_min=-1.2, v_max=math.pi / 2, smooth=40, post=8, keep=keep, extra=extra, ch=CH1, reach=0.32)
    kit.folds(hood, lambda co: (co.z, math.atan2(co.y - c.y, co.x)), amp=lambda co: 0.004 if co.z < c.z else 0.002, freq=24, where=lambda co: True)
    rims = []
    for L in kit.boundary_loops(hood):
        P = kit.smooth_path(kit.resample(L, max(16, int(kit.perimeter(L) / 0.011))), 2)
        rims.append(kit.piping('hood_rim', P, 0.0045, CH0))
    kit.thicken(hood, 0.004)
    # Knochen-Halbmaske: Stirn, Augenhöhlen, Nasenbein, Zahnreihe
    ue = math.atan2(abs(e.x) if abs(e.x) > 0.01 else 0.032, 0.08)
    def mkeep(u, v):
        if abs(deg(u)) > 58 or not (ve - 0.42 < v < ve + 0.48):
            return False
        for s in (1, -1):
            if math.hypot((u - s * 0.36) / 0.2, (v - ve) / 0.13) < 1.0:
                return False                                       # Augenhöhle
        if abs(u) > 0.22 and v < ve - 0.2:
            return False                                           # Wangen frei
        return True
    mask = kit.dome(b, 'ecr_mask', c, offset=0.014, nu=64, nv=40, v_min=-1.0, v_max=1.2, smooth=30, post=6, keep=mkeep, ch=CH2,
                    extra=lambda u, v: 0.008 * max(0.0, 1 - abs(u) / 0.12) * (1 if v < ve else 0.3) + 0.006 * max(0.0, 1 - abs(v - (ve + 0.2)) / 0.08))
    mrim = []
    for L in kit.boundary_loops(mask):
        P = kit.smooth_path(kit.resample(L, max(12, int(kit.perimeter(L) / 0.008))), 2)
        mrim.append(kit.piping('mask_rim', P, 0.0022, CH2))
    teeth = []
    lowz = ve - 0.42
    for u in np.linspace(-0.2, 0.2, 9):
        d = Vector((math.sin(u) * math.cos(lowz), -math.cos(u) * math.cos(lowz), math.sin(lowz)))
        hit = kit.surf_points(mask, [c + d * 0.4], [-d], 0.0)
        if hit:
            t = kit.primitive('cone', 'tooth', CH2, r1=0.0055, r2=0.001, depth=0.016, seg=6)
            kit.place(t, kit.aim_matrix(hit[0] + Vector((0, 0, -0.006)), (0, 0.15, -1)))
            teeth.append(t)
    kit.thicken(mask, 0.004)
    eyesg = []
    for s in (1, -1):
        d = Vector((math.sin(s * 0.36) * math.cos(ve), -math.cos(s * 0.36) * math.cos(ve), math.sin(ve)))
        hit = b.bvh.ray_cast(c, d, 0.3)
        if hit[0] is not None:
            g = kit.primitive('ico', 'soul_eye', GLOW, r=0.011, sub=2)
            kit.transform(g, hit[0] + d * 0.009, scale=(1.3, 0.6, 0.9))
            eyesg.append(g)
    horns = []
    for s in (1, -1):
        st = c + Vector((s * 0.06, -0.06, 0.07))
        pts = [st + Vector((s * 0.03 * t, 0.04 * t * t, 0.05 * t)) for t in np.linspace(0, 1, 8)]
        horns.append(kit.sweep('mask_horn', pts, kit.round_profile(0.006, 6), False, CH2, twist_up=lambda i, p, t, s=s: Vector((s, -1, 0)), scale=lambda t: 1.0 - 0.85 * t))
    parts = [hood, *rims, mask, *mrim, *teeth, *eyesg, *horns]
    o = kit.join(parts, 'ecr_hood')
    kit.weigh(o, b, rigid='Head')
    # der Kapuzenfall auf den Schultern folgt dem Hals
    return kit.shade(o, 40)


# ------------------------------------------------------------------------------------------------ Wams + Federmantel
@part('ecr_jerkin')
def ecr_jerkin(b):
    wz, nz = waist_z(b), neck_z(b)
    ua = b.head('upperarm_l')
    pit = ua.z - 0.07
    a, top = Vector((0, 0.015, wz - 0.17)), Vector((0, 0.015, nz + 0.02))
    H = top.z - a.z
    def keep(u, v):
        z = a.z + v * H
        au = abs(u)
        if z > pit and abs(au - math.pi / 2) < 0.4 + (z - pit) * 2.0:
            return False
        if z > nz - 0.02 - 0.05 * max(0.0, math.cos(u)) ** 2:
            return False
        if abs(u) < 0.06 and z > wz - 0.02:
            return False                                             # vorn offen geschnürt
        hem = wz - 0.15 + 0.03 * abs(math.sin(u * 7))                 # gezackter Saum
        return z > hem
    jk = kit.tube(b, 'ecr_jerkin', a, top, offset=0.015, nu=72, smooth=30, post=8, keep=keep, ch=CH0)
    kit.folds(jk, lambda co: (co.z, math.atan2(co.y - 0.015, co.x)), amp=lambda co: 0.0015, freq=60, where=lambda co: True)
    rims = []
    for L in kit.boundary_loops(jk):
        P = kit.smooth_path(kit.resample(L, max(16, int(kit.perimeter(L) / 0.011))), 2)
        rims.append(kit.piping('jerkin_rim', P, 0.0035, CH3))
    kit.thicken(jk, 0.004)
    # Hemd darunter: Ärmel bis zum Ellbogen
    m = b.mask(ARM_UP + ['clavicle', 'spine_03'], 0.3, lambda co, no: (ax(co) > 0.12) & (ax(co) < b.head('lowerarm_l').x + 0.04) & (co[:, 2] > pit - 0.12))
    sh = kit.shell(b, m, 'ecr_shirt', offset=0.008, smooth=16, maxoff=1.6, ch=CH1)
    ex = b.head('lowerarm_l').x + 0.03
    kit.cut(sh, lambda p, n: abs(p.x) > ex)
    kit.folds(sh, kit.limb_axis, amp=lambda co: 0.003, freq=50, where=lambda co: abs(co.x) > 0.25)
    cuffs = []
    for L in kit.boundary_loops(sh):
        if abs(sum(p.x for p in L) / len(L)) > ex - 0.05:
            cuffs.append(kit.piping('shirt_cuff', kit.smooth_path(kit.resample(L, 28), 2), 0.005, CH1))
    kit.thicken(sh, 0.0025)
    # Schnürung vorn
    lace = []
    for k in range(5):
        z = wz + 0.01 + k * 0.045
        p1 = Vector((-0.03, 0, z)); p2 = Vector((0.03, 0, z + 0.03))
        h1 = b.bvh.ray_cast(Vector((p1.x, -0.6, p1.z)), Vector((0, 1, 0)))
        h2 = b.bvh.ray_cast(Vector((p2.x, -0.6, p2.z)), Vector((0, 1, 0)))
        if h1[0] is None or h2[0] is None:
            continue
        for q1, q2 in ((h1[0], h2[0]), (Vector((-h1[0].x, h1[0].y, h1[0].z)), Vector((-h2[0].x, h2[0].y, h2[0].z)))):
            seg = [q1.lerp(q2, t) + Vector((0, -0.02 - 0.004 * math.sin(t * math.pi), 0)) for t in np.linspace(0, 1, 6)]
            lace.append(kit.sweep('lace', seg, kit.round_profile(0.0018, 4), False, CH3, twist_up=lambda i, p, t: Vector((0, -1, 0))))
    # Federmantel um die Schultern
    capelet = kit.tube(b, 'ecr_capelet', Vector((0, 0.02, pit - 0.08)), Vector((0, 0.02, nz + 0.04)), offset=0.03, nu=56, nv=10, smooth=30, post=8,
                       keep=lambda u, v: abs(u) > 0.5 or v > 0.7, extra=lambda u, v: 0.045 * max(0.0, 1 - v) ** 1.5, ch=CH3, reach=0.3)
    cbvh = bvh_of(capelet)
    feathers = []
    z0, z1 = pit - 0.06, nz - 0.02
    for row, z in enumerate(np.linspace(z0, z1, 5)):
        count = 30 - row * 3
        for k in range(count):
            u = (k + 0.5 * (row % 2)) / count * math.tau
            if abs(((u + math.pi) % math.tau) - math.pi) < 0.5 and row < 4:
                continue
            d = Vector((math.sin(u), -math.cos(u), 0))
            o = Vector((0, 0.02, z))
            hit = cbvh.ray_cast(o + d * 0.6, -d)
            if hit[0] is None:
                continue
            nrm = hit[1] if hit[1].dot(d) > 0 else -hit[1]
            feathers.append(feather(hit[0], nrm, (0, 0, -1), 1.15 - 0.12 * row + 0.08 * math.sin(k * 2.3)))
    kit.thicken(capelet, 0.003)
    # Knochenamulette am Riemen quer über die Brust
    charms = []
    strap = []
    for t in np.linspace(0, 1, 18):
        x = -0.17 + 0.34 * t
        z = (nz - 0.04) + (pit - 0.14 - (nz - 0.04)) * t
        h = b.bvh.ray_cast(Vector((x, -0.6, z)), Vector((0, 1, 0)))
        if h[0] is not None:
            strap.append(h[0] + Vector((0, -0.03, 0)))
    if len(strap) > 4:
        charms.append(kit.sweep('bandolier', kit.smooth_path(strap, 2, closed=False), kit.strap_profile(0.022, 0.004), False, CH0, twist_up=lambda i, p, t: Vector((0, -1, 0))))
        for i in (5, 9, 13):
            if i < len(strap):
                p = strap[i] + Vector((0, -0.006, -0.01))
                bone = kit.primitive('cyl', 'charm_bone', CH2, r=0.0045, depth=0.04, seg=6)
                kit.transform(bone, p + Vector((0, 0, -0.022)))
                k1 = kit.primitive('ico', 'charm_knob', CH2, r=0.007, sub=1)
                kit.transform(k1, p + Vector((0, 0, -0.044)))
                charms += [bone, k1]
        sk = kit.primitive('ico', 'charm_skull', CH2, r=0.016, sub=2)
        kit.transform(sk, strap[len(strap) // 2] + Vector((0, -0.01, 0)), scale=(1, 0.8, 1.1))
        ge = kit.primitive('ico', 'charm_eye', GLOW, r=0.005, sub=1)
        kit.transform(ge, strap[len(strap) // 2] + Vector((0, -0.024, 0.002)))
        charms += [sk, ge]
    parts = [jk, *rims, sh, *cuffs, *lace, capelet, *feathers, *charms]
    weigh_all(parts, b)
    o = kit.join(parts, 'ecr_jerkin')
    return kit.shade(o, 40)


# ------------------------------------------------------------------------------------------------ Hose + Lendenschurz
def flap(b, name, z_top, length, a0, a1, rows=8, n=12, offset=0.03, flare=0.04, ch=CH1):
    """Hängende Stoffbahn (Lendenschurz) zwischen den Winkeln a0..a1 (rad wie star_ring: −π/2 = vorn, +π/2 = hinten)."""
    bm = bmesh.new()
    grid = []
    for k in range(rows + 1):
        t = k / rows
        z = z_top - length * t
        pts, cc = star_ring(b, z_top, 64, offset + flare * t)
        row = []
        for i in range(n + 1):
            ang = a0 + (a1 - a0) * i / n
            j = int(round(((ang + math.pi) / math.tau) * 64)) % 64
            p = pts[j]
            q, qc = star_ring(b, max(z, b.head('calf_l').z + 0.05), 64, offset + flare * t, center=cc)
            q = q[j]
            # außen bleiben: der weitere von Bund- und Beinring
            rp = Vector((p.x - cc[0], p.y - cc[1], 0)).length
            rq = Vector((q.x - cc[0], q.y - cc[1], 0)).length
            p = p if rp >= rq else q
            fray = 0.012 * abs(math.sin(i * 2.7)) * t ** 4
            row.append(bm.verts.new(Vector((p.x, p.y, z + fray))))
        grid.append(row)
    for k in range(rows):
        for i in range(n):
            bm.faces.new((grid[k][i], grid[k][i + 1], grid[k + 1][i + 1], grid[k + 1][i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = kit.new_object(name, bm, ch)
    for p in o.data.polygons:
        if p.normal.dot(Vector((p.center.x, p.center.y - 0.02, 0))) < 0:
            p.flip()
    return o


@part('ecr_trousers')
def ecr_trousers(b):
    wz, kz, az = waist_z(b), knee_z(b), ankle_z(b)
    off = lambda co: 0.01 + 0.008 * math.sin(min(1, leg_t(co, 0.9, az + 0.1)) * math.pi)
    m = b.mask(['pelvis', 'thigh', 'calf'], 0.3, lambda co, no: (co[:, 2] > az + 0.06) & (co[:, 2] < wz))
    tr = kit.shell(b, m, 'ecr_trousers', offset=off, smooth=16, maxoff=1.8, ch=CH1)
    kit.trim(tr, (0, 0, az + 0.07), (0, 0, -1))
    kit.folds(tr, kit.limb_axis, amp=lambda co: 0.002 + 0.004 * leg_t(co, 0.8, 0.15), freq=40, where=lambda co: co.z < 0.85)
    kit.thicken(tr, 0.003)
    wraps = []
    for side in ('_l', '_r'):
        c0, c1 = b.head('calf' + side), b.tail('calf' + side)
        wraps.append(spiral_wrap(b, 'leg_wrap', c0 + (c1 - c0) * 0.06, c0 + (c1 - c0) * 0.78, 5.5, 0.026, 0.022, CH0))
    belt = []
    pts = kit.ring(b, (0, 0, wz - 0.02), (0, 0, 1), (0, 0.02, wz - 0.02), offset=0.026)
    belt.append(kit.sweep('belt', pts, kit.strap_profile(0.032, 0.005), True, CH0))
    buckle = kit.primitive('ico', 'belt_skull', CH2, r=0.018, sub=2)
    fp = b.bvh.ray_cast(Vector((0, -0.6, wz - 0.02)), Vector((0, 1, 0)))[0]
    kit.transform(buckle, fp + Vector((0, -0.036, 0)), scale=(1, 0.7, 1.1))
    eye = kit.primitive('ico', 'belt_eye', GLOW, r=0.0045, sub=1)
    kit.transform(eye, fp + Vector((0, -0.05, 0.004)))
    front = flap(b, 'loin_front', wz - 0.03, 0.34, -math.pi / 2 - 0.58, -math.pi / 2 + 0.58, offset=0.034, ch=CH1)
    back = flap(b, 'loin_back', wz - 0.03, 0.3, math.pi / 2 - 0.5, math.pi / 2 + 0.5, offset=0.034, ch=CH1)
    hems = []
    for fl in (front, back):
        for L in kit.boundary_loops(fl):
            P = kit.smooth_path(kit.resample(L, max(16, int(kit.perimeter(L) / 0.01))), 1)
            hems.append(kit.piping('loin_hem', P, 0.003, CH3))
        kit.thicken(fl, 0.003)
    parts = [tr, *wraps, *belt, buckle, eye]
    weigh_all(parts, b)
    for o in (front, back, *hems):
        skirt_weights(o, b)
    o = kit.join(parts + [front, back, *hems], 'ecr_trousers')
    return kit.shade(o, 40)


# ------------------------------------------------------------------------------------------------ Wickelstiefel mit Fellstulpe
@part('ecr_boots')
def ecr_boots(b):
    kz, az = knee_z(b), ankle_z(b)
    top = az + 0.2
    m = b.mask(['foot', 'ball', 'ball_leaf', 'calf'], 0.2, lambda co, no: co[:, 2] < top + 0.03)
    bo = kit.shell(b, m, 'ecr_boot', offset=lambda co: 0.011 if co.z > 0.05 else 0.008, smooth=26, ch=CH0, maxoff=2.0)
    kit.trim(bo, (0, 0, top), (0, 0, 1))
    kit.deform(bo, lambda v: Vector((v.x, v.y, v.z if v.z > 0.012 else -0.003)))
    kit.folds(bo, kit.limb_axis, amp=lambda co: 0.002, freq=70, where=lambda co: co.z > 0.06)
    loops = kit.boundary_loops(bo)
    kit.thicken(bo, 0.004)
    kit.paint(bo, CH3, lambda c, n: c.z < 0.007)
    extra = []
    for side, s in (('_l', 1), ('_r', -1)):
        c0, c1 = b.head('calf' + side), b.tail('calf' + side)
        extra.append(spiral_wrap(b, 'boot_wrap', c1 + Vector((0, 0, 0.03)), c1 + Vector((0, -0.02, top - c1.z - 0.03)), 3.0, 0.02, 0.018, CH1))
        L = kit.pick_loop(loops, (s * 0.114, 0.05, top))
        P = kit.smooth_path(kit.resample(L, 40), 2)
        cen = sum(P, Vector()) / len(P)
        fur = kit.sweep('fur_cuff', P, [(-0.018, 0), (0.018, 0), (0.012, 0.016), (0.0, 0.02), (-0.012, 0.016)], True, CH3, twist_up=lambda i, p, t, cen=cen: Vector((p.x - cen.x, p.y - cen.y, 0)))
        kit.folds(fur, lambda co, cen=cen: (math.atan2(co.y - cen.y, co.x - cen.x), 0.0), amp=0.006, freq=40, where=lambda co: True, sharp=2)
        extra.append(fur)
        for z in (0.035, 0.07):
            h = b.bvh.ray_cast(Vector((s * 0.114, -0.6, z)), Vector((0, 1, 0)))
            if h[0] is not None:
                bn = kit.primitive('cyl', 'toe_bone', CH2, r=0.005, depth=0.05, seg=6)
                kit.place(bn, kit.aim_matrix(h[0] + Vector((0, -0.014, 0)), (1, 0, 0)))
                extra.append(bn)
    parts = [bo, *extra]
    weigh_all(parts, b)
    o = kit.join(parts, 'ecr_boots')
    return kit.shade(o, 40)


# ------------------------------------------------------------------------------------------------ Handwickel mit Knochenknöcheln
@part('ecr_gloves')
def ecr_gloves(b):
    wx = wrist_x(b)
    finger_tip = [f for f in FINGERS if f.endswith(('_02_l', '_02_r', '_03_l', '_03_r'))]
    m = b.mask(HAND + ['lowerarm'], 0.3, lambda co, no: ax(co) > wx - 0.12)
    m = m & ~(b.weight(finger_tip) > 0.4)
    gl = kit.shell(b, m, 'ecr_wraps', offset=0.0045, smooth=3, ch=CH0, maxoff=1.5)
    kit.cut(gl, lambda c, n: abs(c.x) < wx - 0.115)
    kit.folds(gl, kit.limb_axis, amp=lambda co: 0.0015, freq=120, where=lambda co: True, sharp=2.0)
    kit.thicken(gl, 0.002)
    parts = [gl]
    for side in ('_l', '_r'):
        l0, l1 = b.head('lowerarm' + side), b.head('hand' + side)
        parts.append(spiral_wrap(b, 'arm_wrap', l0 + (l1 - l0) * 0.5, l1 + (l1 - l0).normalized() * 0.02, 3.5, 0.008, 0.016, CH1, reach=0.1))
    for f in ('index_01', 'middle_01', 'ring_01', 'pinky_01'):
        for side in ('_l', '_r'):
            p = b.head(f + side)
            h = b.bvh.ray_cast(p + Vector((0, 0, 0.2)), Vector((0, 0, -1)), 0.3)
            if h[0] is None:
                continue
            k = kit.primitive('ico', 'knuckle_bone', CH2, r=0.0085, sub=1)
            kit.transform(k, h[0] + Vector((0, 0, 0.004)), scale=(1.1, 1.0, 0.55))
            spike = kit.primitive('cone', 'knuckle_spike', CH2, r1=0.0045, r2=0.0006, depth=0.012, seg=6)
            kit.place(spike, kit.aim_matrix(h[0] + Vector((0, 0, 0.011)), (0, 0, 1)))
            parts += [k, spike]
    weigh_all(parts, b)
    o = kit.join(parts, 'ecr_gloves')
    return kit.shade(o, 40)


# ------------------------------------------------------------------------------------------------ Knochenstab mit Rabenschädel
@part('ecr_wand', rigid=True, view={'focus': (0, 0.2), 'scale': 0.75})
def ecr_wand(b):
    """Rabenruf-Stab: Griff im Ursprung, Schaft entlang Z (−0.12 … +0.42), Rabenschädel oben, Blick nach −Y."""
    prof = [(0.008, -0.13), (0.013, -0.115), (0.011, -0.09), (0.012, -0.03), (0.0105, 0.05), (0.013, 0.09), (0.0095, 0.14), (0.012, 0.2), (0.009, 0.27), (0.0115, 0.33), (0.014, 0.37)]
    shaft = kit.lathe('bone_shaft', prof, 10, CH2)
    kit.deform(shaft, lambda v: v + Vector((0.004 * math.sin(v.z * 18), 0.003 * math.cos(v.z * 13), 0)))
    wrap = kit.sweep('wand_wrap', [Vector((math.cos(a) * 0.0135, math.sin(a) * 0.0135, -0.08 + a / (math.tau * 5) * 0.13)) for a in np.linspace(0, math.tau * 5, 70)],
                     kit.round_profile(0.0024, 4), False, CH0, twist_up=lambda i, p, t: Vector((p.x, p.y, 0)))
    z = 0.4
    skull = kit.primitive('sphere', 'raven_skull', CH2, r=0.03, u=16, v=10)
    kit.transform(skull, (0, 0.008, z), scale=(0.85, 1.0, 0.8))
    beak = kit.lathe('beak', [(0.016, 0.0), (0.012, 0.03), (0.007, 0.06), (0.002, 0.085), (0.0, 0.09)], 10, CH2)
    kit.deform(beak, lambda v: Vector((v.x * 0.8, v.y, v.z - 0.12 * (v.z / 0.09) ** 2 * 0.09)))
    beak.data.transform(kit.Matrix.Rotation(math.pi / 2, 4, 'X'))
    beak.data.update()
    kit.transform(beak, (0, -0.018, z - 0.004))
    eyesg = []
    for s in (1, -1):
        g = kit.primitive('ico', 'raven_eye', GLOW, r=0.0075, sub=2)
        kit.transform(g, (s * 0.017, -0.012, z + 0.008))
        eyesg.append(g)
    feathers = []
    for k, (ang, tilt) in enumerate([(-0.5, 0.3), (0.0, 0.2), (0.5, 0.3), (-0.25, 0.6), (0.25, 0.6)]):
        d = Vector((math.sin(ang), 0.6, -math.cos(ang) * 0.4 - tilt)).normalized()
        f = feather(Vector((math.sin(ang) * 0.012, 0.02, z - 0.03)), Vector((0, -1, 0.2)), d, 1.3, CH3)
        feathers.append(f)
    ring = kit.primitive('torus', 'wand_ring', CH0, R=0.014, r=0.003, seg=12, rseg=5)
    kit.transform(ring, (0, 0, z - 0.04))
    o = kit.join([shaft, wrap, skull, beak, *eyesg, *feathers, ring], 'ecr_wand')
    return kit.shade(o, 35)
