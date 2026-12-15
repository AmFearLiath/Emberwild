"""Satz „Glutwacht“ (Glutwächter, Erbe Uldruns): dunkler Stahl, ochsenblutrotes Tuch, Leder, Glut in den Fugen."""
import math

import numpy as np
from mathutils import Vector

import kit
from kit import CH0, CH1, CH2, CH3, GLOW
from sets import (part, plate, limb_tube, sweep_bands, surface_point, emblem, weigh_all, skirt, skirt_weights, armpit_pin,
                  arm_t, leg_t, cuff, ax, TORSO, ARM_UP, ARM_LO, HAND, FINGERS, LEG, FOOT, wrist_x, waist_z, neck_z, knee_z, ankle_z)


def eyes(b):
    e = next((o for o in b.extras if o.name.startswith('Eyes')), None)
    vs = [v.co for v in e.data.vertices]
    return sum(vs, Vector()) / len(vs)


FLAME = [(0, 0.05), (0.012, 0.022), (0.024, 0.006), (0.02, -0.018), (0.008, -0.03), (0, -0.036), (-0.008, -0.03), (-0.02, -0.018), (-0.024, 0.006), (-0.012, 0.022)]


# ------------------------------------------------------------------------------------------------ Helm
def head_center(b):
    hm = b.weight(['Head']) > 0.5
    hc = b.co[hm]
    e = eyes(b)
    return Vector((0.0, float(hc[:, 1].min() + hc[:, 1].max()) / 2, e.z - 0.006)), e


@part('glw_helm')
def glw_helm(b):
    c, e = head_center(b)
    ve = math.atan2(e.z - c.z, abs(e.y - c.y) + 0.07)
    deg = kit.adeg
    def keep(u, v):
        if v < -0.98:
            return False
        if abs(deg(u)) < 58 and abs(v - ve) < 0.075:             # Sehschlitz
            return False
        if abs(deg(u)) < 24 and ve - 0.5 < v < ve - 0.3 and int((deg(u) + 24) / 6) % 2 == 1:   # Atemschlitze
            return False
        return True
    def extra(u, v):
        snout = 0.012 * max(0.0, 1 - abs(u) / 0.45) ** 2 * (1.0 if v < ve else max(0.0, 1 - (v - ve) / 0.25))
        flare = 0.035 * max(0.0, (-0.62 - v) / 0.36) ** 2
        ridge = 0.004 * max(0.0, 1 - abs(u) / 0.06) if v > ve + 0.05 else 0.0
        return snout + flare + ridge
    o = kit.dome(b, 'glw_helm', c, offset=0.026, nu=56, nv=36, v_min=-1.0, v_max=math.pi / 2, smooth=40, post=6, keep=keep, extra=extra)
    trims = kit.armor_edges(o, rim=lambda L: 0.0065 if kit.perimeter(L) > 0.5 else 0.0028, rivets=0.03, rivet_r=0.0042, min_len=0.1)
    kit.thicken(o, 0.006)
    glow = kit.dome(b, 'helm_glow', c, offset=0.014, nu=56, nv=36, v_min=-1.0, v_max=math.pi / 2, smooth=20, post=4, ch=GLOW,
                    keep=lambda u, v: abs(deg(u)) < 62 and abs(v - ve) < 0.1)
    starts = [c + Vector((0, -math.cos(a), math.sin(a))) * 0.4 for a in np.linspace(-0.2, 2.75, 30)]
    crest_pts = kit.surf_points(o, starts, [(c - st).normalized() for st in starts], 0.0)
    crest = kit.sweep('crest', crest_pts, [(-0.008, -0.003), (0.008, -0.003), (0.006, 0.01), (0.0025, 0.02), (-0.0025, 0.02), (-0.006, 0.01)], False, CH2,
                      twist_up=lambda i, p, t: (p - c), scale=lambda t: 0.2 + 0.8 * math.sin(min(1, t * 1.02) * math.pi) ** 0.5)
    bz = c.z + (e.z - c.z) + 0.04
    starts = [Vector((math.sin(a) * 0.4, c.y - math.cos(a) * 0.4, bz)) for a in np.linspace(-1.25, 1.25, 25)]
    brow_pts = kit.surf_points(o, starts, [(Vector((c.x, c.y, bz)) - st).normalized() for st in starts], 0.002)
    brow = kit.sweep('brow', kit.smooth_path(brow_pts, 2, closed=False), kit.strap_profile(0.016, 0.004), False, CH2,
                     twist_up=lambda i, p, t: (p - Vector((c.x, c.y, p.z))))
    o = kit.join([o, glow, crest, brow, *trims], 'glw_helm')
    kit.weigh(o, b, rigid='Head')
    return kit.shade(o, 35)


# ------------------------------------------------------------------------------------------------ Harnisch
@part('glw_chest')
def glw_chest(b):
    wz, nz = waist_z(b), neck_z(b)
    xw = wrist_x(b) - 0.04
    off = lambda co: 0.013 + 0.012 * arm_t(co)
    m = b.mask(TORSO + ARM_UP + ARM_LO + ['neck_01', 'pelvis'], 0.35, lambda co, no: (co[:, 2] > wz - 0.1) & (ax(co) < xw + 0.01) & ~((co[:, 2] > nz - 0.03) & (ax(co) < 0.12)))
    gam = kit.shell(b, m, 'glw_gambeson', offset=off, smooth=16, maxoff=1.8, pin=armpit_pin, ch=CH0)
    kit.trim(gam, (xw, 0, 0), (1, 0, 0))
    kit.trim(gam, (-xw, 0, 0), (-1, 0, 0))
    kit.folds(gam, kit.limb_axis, amp=lambda co: 0.002 + 0.005 * arm_t(co), freq=50, where=lambda co: co.z > 1.25 and abs(co.x) > 0.3)
    trims = [cuff(b, gam, (s * (xw - 0.01), 0.06, 1.455), 0.008, CH1) for s in (1, -1)]
    kit.thicken(gam, 0.003)
    sk = skirt(b, 'glw_skirt', wz - 0.07, wz - 0.36, rows=9, offset=0.026, flare=0.07, slits=(0.0, math.pi, -math.pi / 2, math.pi / 2), ch=CH0)
    hem = [kit.piping('hem', kit.smooth_path(kit.resample(L, max(12, int(kit.perimeter(L, False) / 0.01)), closed=False), 2, closed=False), 0.006, CH1, closed=False) for L in kit.boundary_loops(sk) if min(p.z for p in L) < wz - 0.25]
    kit.thicken(sk, 0.004)
    # Brust- und Rückenplatte: Röhre um die Rumpfachse
    ua = b.head('upperarm_l')
    pit = ua.z - 0.095
    a, top = Vector((0, 0.015, wz - 0.06)), Vector((0, 0.015, nz + 0.02))
    H = top.z - a.z
    zof = lambda v: a.z + v * H
    def torso_keep(back):
        def k(u, v):
            z, au = zof(v), abs(u)
            if back:
                au = math.pi - au
            if au > 1.32:
                return False
            if z < wz + 0.005 - 0.035 * (1 - (au / 1.32) ** 2) * (0 if back else 1):
                return False
            if z > pit and au > 0.98 - (z - pit) * 5.5:
                return False
            if z > nz - 0.045 - (0.035 if not back else 0.0) * max(0.0, 1 - au / 0.6) ** 1.5:
                return False
            return True
        return k
    keel = lambda u, v: 0.012 * (0.5 + 0.5 * math.cos(min(1.0, abs(u) / 0.45) * math.pi)) * (1 if zof(v) < pit + 0.06 else 0.5)
    bp = kit.tube(b, 'glw_breast', a, top, offset=0.034, nu=64, nv=34, smooth=40, post=8, keep=torso_keep(False), extra=keel)
    bpx = kit.armor_edges(bp, rim=0.0065, rivets=0.05)
    kit.thicken(bp, 0.008)
    bk = kit.tube(b, 'glw_back', a, top, offset=0.03, nu=64, nv=34, smooth=40, post=8, keep=torso_keep(True))
    bkx = kit.armor_edges(bk, rim=0.0065, rivets=0.06)
    kit.thicken(bk, 0.008)
    # Lendenreifen, Gürtel
    fauld = []
    for i in range(3):
        z1 = wz + 0.012 - i * 0.034
        f = kit.tube(b, 'glw_fauld', a, top, offset=0.05 + 0.008 * i, nu=48, nv=3, t0=(z1 - 0.042 - a.z) / H, t1=(z1 - a.z) / H, smooth=25, post=6)
        fauld += [f, *kit.armor_edges(f, rim=0.0035 if i == 2 else 0, rivets=0.07 if i == 0 else 0, rivet_r=0.0045, inset_d=0.012)]
        kit.thicken(f, 0.005)
    belt = sweep_bands(b, 'glw_belt', [wz - 0.005], 0.026, 0.006, CH3, offset=0.078, near=(0, 0.02, wz))
    buckle_at = surface_point(b, 0, wz - 0.005, True, 0.086)
    buckle = kit.primitive('box', 'buckle', CH2, size=(0.05, 0.012, 0.036))
    kit.transform(buckle, buckle_at)
    gem = kit.primitive('ico', 'buckle_gem', GLOW, r=0.008, sub=1)
    kit.transform(gem, buckle_at + Vector((0, -0.008, 0)))
    # Schulterstücke: drei geschuppte Lamellen je Seite, Glutlinie auf der Kappe
    pauld, glow_lines = [], []
    for side in (1, -1):
        J = Vector((side * (ua.x + 0.0), ua.y, ua.z))
        lo, hi = (10, 170) if side > 0 else (-170, -10)
        for i, (v0, v1, off_) in enumerate([(0.28, 1.57, 0.05), (-0.02, 0.4, 0.058), (-0.36, 0.1, 0.066)]):
            kp = lambda u, v, v0=v0, v1=v1: lo < kit.adeg(u) < hi and v0 < v < v1
            d = kit.dome(b, 'glw_pauld', J, offset=off_, nu=40, nv=24, v_min=-0.5, v_max=math.pi / 2, smooth=30, post=6, keep=kp, reach=0.13)
            pauld += [d, *kit.armor_edges(d, rim=0.006, rivets=0.045 if i == 0 else 0, rivet_r=0.0045)]
            if i == 0:
                starts, dirs = [], []
                for uu in np.linspace(math.radians(lo + 8), math.radians(hi - 8), 26):
                    dd = Vector((math.sin(uu) * math.cos(0.36), -math.cos(uu) * math.cos(0.36), math.sin(0.36)))
                    starts.append(J + dd * 0.4)
                    dirs.append(-dd)
                gp = kit.surf_points(d, starts, dirs, 0.0015)
                if len(gp) > 4:
                    glow_lines.append(kit.sweep('pauld_ember', gp, kit.round_profile(0.003, 5), False, GLOW, twist_up=lambda i_, p, t, J=J: p - J))
            kit.thicken(d, 0.007)
    # Halsberge
    na, nb_ = Vector((0, 0.035, nz - 0.07)), Vector((0, 0.022, nz + 0.07))
    gorget = []
    for t0, t1, off_ in ((0.2, 0.5, 0.03), (0.44, 0.74, 0.024)):
        g = kit.tube(b, 'glw_gorget', na, nb_, offset=off_, nu=40, nv=4, t0=t0, t1=t1, smooth=20, post=6, reach=0.095)
        gorget += [g, *kit.armor_edges(g, rim=0.0045)]
        kit.thicken(g, 0.006)
    # Glutzeichen auf der Brust
    hit = kit.surf_points(bp, [Vector((0, -0.6, pit + 0.0))], [Vector((0, 1, 0))], 0.004)
    mark = emblem('glw_mark', FLAME, 0.008, hit[0] if hit else surface_point(b, 0, pit, True, 0.06), (0, -1, 0.2), scale=1.15)
    parts = [gam, *trims, *bpx, *bkx, bp, bk, *fauld, *belt, buckle, gem, *pauld, *glow_lines, *gorget, mark]
    weigh_all(parts, b)
    skirt_weights(sk, b)
    for h in hem:
        skirt_weights(h, b)
    o = kit.join(parts + [sk, *hem], 'glw_chest')
    return kit.shade(o, 40)


# ------------------------------------------------------------------------------------------------ Beinzeug
@part('glw_legs')
def glw_legs(b):
    kz, az = knee_z(b), ankle_z(b)
    off = lambda co: 0.014 + 0.01 * math.sin(min(1, leg_t(co, 0.9, az + 0.08) * 1.15) * math.pi * 0.85)
    m = b.mask(['pelvis'] + LEG, 0.3, lambda co, no: (co[:, 2] > az + 0.06) & (co[:, 2] < waist_z(b)))
    tr = kit.shell(b, m, 'glw_trousers', offset=off, smooth=18, maxoff=2.0, ch=CH0)
    kit.trim(tr, (0, 0, az + 0.075), (0, 0, -1))
    kit.folds(tr, kit.limb_axis, amp=lambda co: 0.002 + 0.005 * leg_t(co, 0.75, 0.15), freq=42, where=lambda co: co.z < 0.8)
    kit.thicken(tr, 0.003)
    plates = []
    for side in ('_l', '_r'):
        th0, th1 = b.head('thigh' + side), b.tail('thigh' + side)
        cu = kit.tube(b, 'glw_cuisse', th0, th1, offset=0.03, nu=40, smooth=30, post=6, keep=lambda u, v: abs(u) < 1.25 and 0.2 < v < 0.8 - 0.06 * (abs(u) / 1.25) ** 2,
                      extra=lambda u, v: 0.006 * max(0.0, 1 - abs(u) / 0.3) ** 2)
        plates += [cu, *kit.armor_edges(cu, rim=0.0055, rivets=0.04, rivet_r=0.0045)]
        kit.thicken(cu, 0.007)
        K = b.head('calf' + side)
        bump = lambda u, v: 0.016 * (0.5 + 0.5 * math.cos(min(1.0, math.hypot(u / 0.9, (v - 0.5) / 0.55)) * math.pi))
        po = kit.tube(b, 'glw_poleyn', K + Vector((0, 0, -0.085)), K + Vector((0, 0, 0.08)), offset=0.04, nu=40, nv=12, smooth=20, post=6, reach=0.15,
                      keep=lambda u, v: abs(u) < 1.35 - 0.5 * abs(v - 0.5) ** 2 * 4 * 0.5, extra=bump)
        plates += [po, *kit.armor_edges(po, rim=0.006)]
        kit.thicken(po, 0.007)
        hit = kit.surf_points(po, [K + Vector((0, -0.4, 0))], [Vector((0, 1, 0))], 0.002)
        if hit:
            st = kit.primitive('ico', 'knee_ember', GLOW, r=0.009, sub=1)
            kit.transform(st, hit[0])
            ring_ = kit.primitive('torus', 'knee_ring', CH2, R=0.012, r=0.003, seg=16, rseg=6)
            kit.place(ring_, kit.aim_matrix(hit[0], (0, -1, 0)))
            plates += [st, ring_]
    parts = [tr, *plates]
    weigh_all(parts, b)
    o = kit.join(parts, 'glw_legs')
    return kit.shade(o, 40)


# ------------------------------------------------------------------------------------------------ Stiefel
@part('glw_boots')
def glw_boots(b):
    kz, az = knee_z(b), ankle_z(b)
    m = b.mask(FOOT + ['ball_leaf', 'calf'], 0.2, lambda co, no: co[:, 2] < kz - 0.05)
    bo = kit.shell(b, m, 'glw_boot', offset=lambda co: 0.012 if co.z > az + 0.05 else 0.01, smooth=24, ch=CH3, maxoff=2.2)
    kit.trim(bo, (0, 0, kz - 0.06), (0, 0, 1))
    kit.deform(bo, lambda v: Vector((v.x, v.y, v.z if v.z > 0.014 else -0.004)))
    tops = [cuff(b, bo, (s * 0.114, 0.04, kz - 0.06), 0.011, CH3) for s in (1, -1)]
    kit.thicken(bo, 0.005)
    kit.paint(bo, CH1, lambda c, n: c.z < 0.008)
    plates = []
    for side in ('_l', '_r'):
        c0, c1 = b.head('calf' + side), b.tail('calf' + side)
        gr = kit.tube(b, 'glw_greave', c0, c1, offset=0.03, nu=40, smooth=30, post=6, keep=lambda u, v: abs(u) < 1.3 and 0.13 < v < 0.84,
                      extra=lambda u, v: 0.007 * max(0.0, 1 - abs(u) / 0.28) ** 2)
        plates += [gr, *kit.armor_edges(gr, rim=0.0055, rivets=0.045, rivet_r=0.0045)]
        starts = [c0 + (c1 - c0) * t + Vector((0, -0.4, 0)) for t in np.linspace(0.2, 0.78, 14)]
        gp = kit.surf_points(gr, starts, [Vector((0, 1, 0))] * len(starts), 0.0035)
        if len(gp) > 3:
            gp = kit.smooth_path([Vector((sum(p.x for p in gp) / len(gp), p.y, p.z)) for p in gp], 4, closed=False)
            plates.append(kit.sweep('greave_ember', gp, kit.round_profile(0.0028, 5), False, GLOW, twist_up=lambda i, p, t: Vector((0, -1, 0))))
        kit.thicken(gr, 0.007)
        f0, f1 = b.head('foot' + side), b.tail('ball' + side)
        for i, (t0, t1) in enumerate([(0.3, 0.47), (0.43, 0.6), (0.56, 0.73), (0.69, 1.0)]):
            sb = kit.tube(b, 'glw_sabaton', f0, f1, offset=0.03 - 0.003 * i, nu=36, nv=5, t0=t0, t1=t1, smooth=16, post=4, ref=(0, 0, 1), keep=lambda u, v: abs(u) < 1.35)
            plates += [sb, *kit.armor_edges(sb, rim=0.0035)]
            kit.thicken(sb, 0.005)
    parts = [bo, *tops, *plates]
    weigh_all(parts, b)
    o = kit.join(parts, 'glw_boots')
    return kit.shade(o, 40)


# ------------------------------------------------------------------------------------------------ Handschuhe
@part('glw_gloves')
def glw_gloves(b):
    wx = wrist_x(b)
    m = b.mask(HAND + ['lowerarm'], 0.3, lambda co, no: ax(co) > wx - 0.06)
    gl = kit.shell(b, m, 'glw_glove', offset=0.0055, smooth=3, ch=CH3, maxoff=1.6)
    kit.cut(gl, lambda c, n: abs(c.x) < wx - 0.055)
    kit.thicken(gl, 0.0025)
    parts = [gl]
    for side in ('_l', '_r'):
        l0, l1 = b.head('lowerarm' + side), b.head('hand' + side)
        flare = lambda u, v: 0.03 * max(0.0, (0.97 - v) / 0.42) ** 1.5
        cf = kit.tube(b, 'glw_cuff', l0, l1, offset=0.013, nu=36, smooth=20, post=6, keep=lambda u, v: 0.52 < v < 0.97, extra=flare, ref=(0, 0, 1))
        parts += [cf, *kit.armor_edges(cf, rim=0.005, rivets=0.035, rivet_r=0.004, inset_d=0.012)]
        ring_pts = []
        for q in np.linspace(0, math.tau, 32, endpoint=False):
            d = Vector((0, math.cos(q), math.sin(q)))
            ring_pts.append(d)
        axis = (l1 - l0)
        st = [l0 + axis * 0.66 + (Vector((0, math.cos(q), math.sin(q))) * 0.4) for q in np.linspace(0, math.tau, 32, endpoint=False)]
        gp = kit.surf_points(cf, st, [(l0 + axis * 0.66 - x).normalized() for x in st], 0.0015)
        if len(gp) > 8:
            parts.append(kit.piping('cuff_ember', gp, 0.0026, GLOW))
        kit.thicken(cf, 0.005)
    back = b.mask(['hand'], 0.5, lambda co, no: no[:, 2] > 0.35)
    kp, kpx = plate(b, back, 'glw_knuckle', offset=0.014, thick=0.005, smooth=12, rim=0.0035, rivets=0.03, rivet_r=0.004)
    fin = b.mask([f for f in FINGERS if not f.startswith('thumb')], 0.5, lambda co, no: no[:, 2] > 0.45)
    fp = kit.shell(b, fin, 'glw_fingerplates', offset=0.009, smooth=3, ch=CH2)
    kit.thicken(fp, 0.0025)
    parts += [kp, *kpx, fp]
    weigh_all(parts, b)
    o = kit.join(parts, 'glw_gloves')
    return kit.shade(o, 40)


# ------------------------------------------------------------------------------------------------ Waffe
@part('glw_sword', rigid=True, view={'focus': (0, 0.45), 'scale': 1.2})
def glw_sword(b):
    """Glutklinge: Griff im Ursprung, Klinge entlang +Z (im Spiel +Y), Schneiden entlang X."""
    L0, L1 = 0.13, 0.95
    zs = np.linspace(L0, L1, 22)
    def taper(t):
        return 1.0 - 0.25 * t if t < 0.86 else (1.0 - 0.25 * 0.86) * max(0.04, (1 - t) / 0.14)
    prof = [(-0.024, 0), (-0.008, 0.0045), (0.008, 0.0045), (0.024, 0), (0.008, -0.0045), (-0.008, -0.0045)]
    blade = kit.sweep('blade', [Vector((0, 0, z)) for z in zs], prof, False, CH2, twist_up=lambda i, p, t: Vector((0, -1, 0)), scale=taper)
    fuller = []
    for sy in (1, -1):
        pts = [Vector((0, sy * 0.0042, z)) for z in np.linspace(L0 + 0.02, L0 + 0.62, 14)]
        fuller.append(kit.sweep('fuller', pts, [(-0.0045, 0), (0.0045, 0), (0.0045, 0.0012), (-0.0045, 0.0012)], False, GLOW, twist_up=lambda i, p, t, sy=sy: Vector((0, -sy, 0)), scale=lambda t: 1 - 0.5 * t))
    arc = [Vector((x, 0, L0 - 0.012 + 0.03 * (x / 0.11) ** 2)) for x in np.linspace(-0.115, 0.115, 17)]
    guard = kit.sweep('guard', arc, [(-0.013, -0.009), (0.013, -0.009), (0.013, 0.009), (-0.013, 0.009)], False, CH2, twist_up=lambda i, p, t: Vector((0, 0, 1)), scale=lambda t: 0.8 + 0.6 * abs(t - 0.5) * 2)
    grip = kit.lathe('grip', [(0.016, -0.08), (0.0175, -0.06), (0.0185, 0.0), (0.0175, 0.08), (0.016, L0 - 0.02)], 14, CH3)
    wrap = kit.sweep('wrap', [Vector((math.cos(a) * 0.019, math.sin(a) * 0.019, -0.07 + a / (math.tau * 6) * 0.19)) for a in np.linspace(0, math.tau * 6, 90)], kit.round_profile(0.0028, 5), False, CH3,
                     twist_up=lambda i, p, t: Vector((p.x, p.y, 0)))
    pommel = kit.primitive('ico', 'pommel', CH2, r=0.036, sub=2)
    kit.transform(pommel, (0, 0, -0.1), scale=(1, 0.7, 1.15))
    gem = kit.primitive('ico', 'pommel_gem', GLOW, r=0.013, sub=1)
    kit.transform(gem, (0, -0.022, -0.1))
    cgem = kit.primitive('ico', 'guard_gem', GLOW, r=0.009, sub=1)
    kit.transform(cgem, (0, -0.01, L0 - 0.01))
    o = kit.join([blade, *fuller, guard, grip, wrap, pommel, gem, cgem], 'glw_sword')
    return kit.shade(o, 30)
