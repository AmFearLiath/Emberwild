"""Satz „Sternfaden“ (Fadenweber): Indigo-Samt, Silberborten, Seidenfutter, leuchtende Stickerei."""
import math

import numpy as np
from mathutils import Vector

import kit
from kit import CH0, CH1, CH2, CH3, GLOW
from sets import part, weigh_all, skirt, skirt_weights, armpit_pin, arm_t, ax, TORSO, ARM_UP, ARM_LO, HAND, FINGERS, waist_z, neck_z, knee_z, ankle_z, wrist_x
from set_ember import head_center


def rune_wave(L, amp=0.008, waves=None, lift=0.0):
    """Wellenlinie entlang eines Pfads (Stickerei): Höhe schwingt um amp, lift hebt die ganze Linie an."""
    n = len(L)
    waves = waves or max(6, int(kit.perimeter(L) / 0.05))
    return [p + Vector((0, 0, lift + amp * math.sin(i / n * waves * math.tau))) for i, p in enumerate(L)]


def offset_path(L, d, center=None):
    c = Vector(center) if center is not None else sum(L, Vector()) / len(L)
    return [p + (Vector((p.x - c.x, p.y - c.y, 0))).normalized() * d for p in L]


# ------------------------------------------------------------------------------------------------ Hut
@part('fdw_hat')
def fdw_hat(b):
    c, e = head_center(b)
    hz = b.co[b.weight(['Head']) > 0.5][:, 2].max()
    base = hz - 0.045                      # Hutkrempe sitzt auf der Stirn
    cy = c.y + 0.006
    crown_r = 0.104 if b.sex == 'm' else 0.1
    brim = kit.lathe('fdw_brim', [(crown_r - 0.006, base + 0.004), (0.15, base - 0.004), (0.215, base - 0.022), (0.228, base - 0.03),
                                  (0.222, base - 0.034), (0.15, base - 0.012), (crown_r - 0.006, base - 0.006)], 48, CH0, cap=False)
    # Krone: Kegel mit geknickter Spitze nach hinten
    prof = [(crown_r, base), (crown_r * 0.98, base + 0.04), (crown_r * 0.86, base + 0.1), (crown_r * 0.66, base + 0.17), (crown_r * 0.46, base + 0.23),
            (crown_r * 0.3, base + 0.28), (crown_r * 0.17, base + 0.32), (crown_r * 0.07, base + 0.35), (0.004, base + 0.365)]
    crown = kit.lathe('fdw_crown', prof, 32, CH0, cap=True)
    def bend(v):
        h = v.z - base
        if h > 0.14:
            k = (h - 0.14)
            ang = min(1.35, k * 6.5)
            # um eine Achse quer zur Figur nach hinten knicken
            pivot = Vector((0, 0, base + 0.14))
            r = v - pivot
            ca, sa = math.cos(ang * 0.65), math.sin(ang * 0.65)
            return pivot + Vector((r.x, r.y * ca + r.z * sa, -r.y * sa + r.z * ca)) + Vector((0, k * 0.25, -k * k * 0.6))
        return v
    kit.deform(crown, bend)
    kit.folds(crown, lambda co: (co.z, math.atan2(co.y, co.x)), amp=lambda co: 0.003 * max(0.0, min(1.0, (co.z - base - 0.05) / 0.1)), freq=26, where=lambda co: co.z > base + 0.04)
    band = kit.lathe('fdw_band', [(crown_r + 0.004, base + 0.002), (crown_r + 0.006, base + 0.012), (crown_r * 0.99 + 0.006, base + 0.03), (crown_r * 0.985 + 0.004, base + 0.038)], 40, CH1, cap=False)
    glow = []
    ring_pts = [Vector((math.cos(a) * (crown_r + 0.008), math.sin(a) * (crown_r + 0.008), base + 0.02 + 0.006 * math.sin(a * 7))) for a in np.linspace(0, math.tau, 96, endpoint=False)]
    glow.append(kit.piping('hat_rune', ring_pts, 0.0022, GLOW))
    star = kit.primitive('ico', 'hat_star', GLOW, r=0.012, sub=1)
    kit.transform(star, (0, -(crown_r + 0.012), base + 0.02), scale=(1, 0.5, 1.4))
    clasp = kit.primitive('torus', 'hat_clasp', CH1, R=0.016, r=0.004, seg=16, rseg=6)
    kit.place(clasp, kit.aim_matrix(Vector((0, -(crown_r + 0.008), base + 0.02)), (0, -1, 0)))
    brim_rim = kit.piping('brim_rim', [Vector((math.cos(a) * 0.228, math.sin(a) * 0.228, base - 0.031)) for a in np.linspace(0, math.tau, 72, endpoint=False)], 0.004, CH1)
    for o in (brim, crown, band, star, clasp, brim_rim, *glow):
        kit.transform(o, (0, cy, 0))
    kit.thicken(brim, 0.003)
    kit.thicken(crown, 0.003)
    o = kit.join([brim, crown, band, star, clasp, brim_rim, *glow], 'fdw_hat')
    # leicht in die Stirn gekippt
    kit.deform(o, lambda v: Vector((v.x, v.y - (v.z - base) * 0.06, v.z)))
    kit.weigh(o, b, rigid='Head')
    return kit.shade(o, 40)


# ------------------------------------------------------------------------------------------------ Robe (Oberteil + Rock)
@part('fdw_robe')
def fdw_robe(b):
    wz, nz = waist_z(b), neck_z(b)
    az = ankle_z(b)
    # Leib: weiche Röhre um den Rumpf
    a, top = Vector((0, 0.015, wz - 0.07)), Vector((0, 0.015, nz + 0.02))
    H = top.z - a.z
    ua = b.head('upperarm_l')
    pit = ua.z - 0.07
    def keep(u, v):
        z = a.z + v * H
        au = abs(u)
        side = min(au, math.pi - au)
        if z > pit and abs(au - math.pi / 2) < 0.32 + (z - pit) * 1.2 and z < nz - 0.03:
            return False                  # Armloch
        return z < nz - 0.015 - 0.02 * math.cos(u) ** 2 * (1 if abs(u) < math.pi / 2 else 0)
    body = kit.tube(b, 'fdw_bodice', a, top, offset=0.016, nu=56, smooth=30, post=10, keep=keep, ch=CH0)
    # Ärmel: Glockenärmel um die Armachse, unten weit und hängend
    sleeves = []
    trims = []
    for side in ('_l', '_r'):
        s0, s1 = b.head('upperarm' + side), b.head('hand' + side)
        L = (s1 - s0).length
        def flare(u, v):
            t = max(0.0, (v - 0.35) / 0.75)
            down = 0.5 + 0.5 * math.cos(u - math.pi)          # u = π ist unten (ref oben)
            return 0.006 + 0.11 * t ** 1.7 * (0.35 + 0.65 * down)
        sl = kit.tube(b, 'fdw_sleeve', s0 + (s0 - s1).normalized() * 0.06, s1, offset=0.014, nu=36, t0=0.0, t1=1.06, smooth=24, post=8, ref=(0, 0, 1), extra=flare, ch=CH0, reach=0.16)
        loops = kit.boundary_loops(sl)
        far = max(loops, key=lambda Lp: abs(sum(p.x for p in Lp) / len(Lp)))
        hem = kit.smooth_path(kit.resample(far, 64), 2)
        trims.append(kit.piping('sleeve_hem', hem, 0.006, CH1))
        cen = sum(hem, Vector()) / len(hem)
        inner = [p + (Vector((s0.x, cen.y, cen.z)) - p).normalized() * 0.0 + Vector((-math.copysign(0.028, p.x), 0, 0)) for p in hem]
        trims.append(kit.piping('sleeve_rune', rune_wave(inner, 0.0, 1), 0.0022, GLOW))
        trims.append(kit.sweep('sleeve_band', [p + Vector((-math.copysign(0.014, p.x), 0, 0)) for p in hem], kit.strap_profile(0.022, 0.002), True, CH2,
                               twist_up=lambda i, p, t, cen=cen: (p - cen)))
        kit.thicken(sl, 0.003)
        sleeves.append(sl)
    # Stehkragen: weitet sich nach oben
    na, nb_ = Vector((0, 0.03, nz - 0.05)), Vector((0, 0.02, nz + 0.1))
    collar = kit.tube(b, 'fdw_collar', na, nb_, offset=0.016, nu=40, nv=10, t0=0.2, t1=0.85, smooth=20, post=6, reach=0.12, ch=CH0,
                      keep=lambda u, v: abs(u) > 0.32, extra=lambda u, v: 0.05 * max(0.0, (v - 0.35) / 0.5) ** 1.6 * (0.6 + 0.4 * abs(math.sin(u / 2))))
    for Lp in kit.boundary_loops(collar):
        trims.append(kit.piping('collar_rim', kit.smooth_path(kit.resample(Lp, max(16, int(kit.perimeter(Lp) / 0.01))), 2), 0.004, CH1))
    kit.thicken(collar, 0.003)
    # Rock: lange Bahnen bis knapp über die Knöchel, vorn und seitlich geschlitzt
    sk = skirt(b, 'fdw_skirt', wz - 0.035, az + 0.07, rows=16, n=64, offset=0.022, flare=0.13, slits=(0.0, -math.pi / 2 + 0.2, math.pi / 2 - 0.2), ch=CH0)
    hems = []
    for Lp in kit.boundary_loops(sk):
        if min(p.z for p in Lp) > wz - 0.3:
            continue
        P = kit.smooth_path(kit.resample(Lp, max(16, int(kit.perimeter(Lp, False) / 0.01)), closed=False), 2, closed=False)
        hems.append(kit.piping('skirt_hem', P, 0.006, CH1, closed=False))
    # Stickerei: Leuchtwelle knapp über dem Saum, auf den Rock projiziert
    from mathutils.bvhtree import BVHTree
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(sk.data)
    bvh = BVHTree.FromBMesh(bm)
    bm.free()
    rune = []
    for zz, amp in ((az + 0.11, 0.012), (az + 0.15, 0.0)):
        pts = []
        for i, q in enumerate(np.linspace(-math.pi, math.pi, 160, endpoint=False)):
            d = Vector((math.sin(q), -math.cos(q), 0))
            z = zz + amp * math.sin(i / 160 * 22 * math.tau)
            hit = bvh.ray_cast(Vector((0, 0.02, z)) + d * 0.6, -d)
            pts.append(hit[0] + d * 0.003 if hit[0] is not None else None)
        seg = []
        for p in pts + [None]:
            if p is None:
                if len(seg) > 4:
                    rune.append(kit.sweep('skirt_rune', seg, kit.round_profile(0.0022, 4), False, GLOW, twist_up=lambda i, p, t: Vector((p.x, p.y - 0.02, 0))))
                seg = []
            else:
                seg.append(p)
    kit.thicken(sk, 0.003)
    # Schärpe mit Silberschnalle
    from sets import sweep_bands, surface_point
    sash = sweep_bands(b, 'fdw_sash', [wz - 0.035], 0.06, 0.004, CH2, offset=0.04, near=(0, 0.02, wz - 0.035))
    clasp_at = surface_point(b, 0, wz - 0.035, True, 0.047)
    clasp = kit.primitive('torus', 'sash_clasp', CH1, R=0.022, r=0.005, seg=20, rseg=6)
    kit.place(clasp, kit.aim_matrix(clasp_at, (0, -1, 0)))
    gem = kit.primitive('ico', 'sash_gem', GLOW, r=0.011, sub=1)
    kit.transform(gem, clasp_at + Vector((0, -0.004, 0)))
    # Brustborte: senkrechte Silberleiste mit Leuchtsaum
    front = []
    for x in (-0.03, 0.03):
        pts = [surface_point(b, x, z, True, 0.03) for z in np.linspace(wz - 0.0, nz - 0.04, 12)]
        pts = [p for p in pts if p is not None]
        front.append(kit.sweep('front_band', kit.smooth_path(pts, 2, closed=False), kit.strap_profile(0.012, 0.003), False, CH1, twist_up=lambda i, p, t: Vector((0, -1, 0))))
    pts = [surface_point(b, 0, z, True, 0.033) for z in np.linspace(wz - 0.0, nz - 0.04, 16)]
    front.append(kit.sweep('front_rune', [p + Vector((0.004 * math.sin(i * 1.4), 0, 0)) for i, p in enumerate(pts) if p is not None], kit.round_profile(0.002, 4), False, GLOW, twist_up=lambda i, p, t: Vector((0, -1, 0))))
    kit.folds(body, lambda co: (co.z, math.atan2(co.y - 0.015, co.x)), amp=lambda co: 0.002, freq=40, where=lambda co: co.z < wz + 0.08)
    kit.thicken(body, 0.003)
    upper = [body, *sleeves, collar, *trims, *sash, clasp, gem, *front]
    weigh_all(upper, b)
    skirt_weights(sk, b)
    for o in hems + rune:
        skirt_weights(o, b)
    o = kit.join(upper + [sk, *hems, *rune], 'fdw_robe')
    return kit.shade(o, 40)


# ------------------------------------------------------------------------------------------------ Beinkleid (unter der Robe)
@part('fdw_leggings')
def fdw_leggings(b):
    from sets import leg_t
    az = ankle_z(b)
    m = b.mask(['pelvis', 'thigh', 'calf'], 0.3, lambda co, no: (co[:, 2] > az + 0.04) & (co[:, 2] < waist_z(b)))
    o = kit.shell(b, m, 'fdw_leggings', offset=0.007, smooth=12, maxoff=1.6, ch=CH2)
    kit.trim(o, (0, 0, az + 0.05), (0, 0, -1))
    kit.folds(o, kit.limb_axis, amp=lambda co: 0.0015 + 0.003 * leg_t(co, 0.6, 0.12), freq=48, where=lambda co: co.z < 0.7)
    kit.thicken(o, 0.0025)
    kit.weigh(o, b)
    return kit.shade(o, 40)


# ------------------------------------------------------------------------------------------------ Schuhe
@part('fdw_boots')
def fdw_boots(b):
    from sets import cuff
    kz, az = knee_z(b), ankle_z(b)
    top = az + 0.16
    m = b.mask(['foot', 'ball', 'ball_leaf', 'calf'], 0.2, lambda co, no: co[:, 2] < top + 0.03)
    bo = kit.shell(b, m, 'fdw_boot', offset=lambda co: 0.009 if co.z > 0.05 else 0.007, smooth=26, ch=CH0, maxoff=2.0)
    kit.trim(bo, (0, 0, top), (0, 0, 1))
    toe_y = min(v.co.y for v in bo.data.vertices)
    def point(v):
        if v.y < toe_y + 0.06:
            k = (toe_y + 0.06 - v.y) / 0.06
            sx = 1 - 0.55 * k ** 1.3
            cx = math.copysign(0.114 if b.sex == 'm' else 0.111, v.x)
            return Vector((cx + (v.x - cx) * sx, v.y - 0.045 * k ** 1.5, v.z + 0.03 * k ** 2.6))
        return v
    kit.deform(bo, point)
    kit.deform(bo, lambda v: Vector((v.x, v.y, v.z if v.z > 0.012 else -0.003)))
    tops = []
    for s in (1, -1):
        L = kit.pick_loop(kit.boundary_loops(bo), (s * 0.114, 0.04, top))
        if L:
            P = kit.smooth_path(kit.resample(L, 40), 2)
            tops.append(kit.sweep('boot_cuff', [p + Vector((0, 0, -0.012)) for p in P], kit.strap_profile(0.028, 0.005), True, CH1,
                                  twist_up=lambda i, p, t, s=s: Vector((p.x - s * 0.114, p.y - 0.04, 0))))
            tops.append(kit.piping('boot_rune', offset_path([p + Vector((0, 0, -0.03)) for p in P], 0.007), 0.0018, GLOW))
    kit.thicken(bo, 0.004)
    kit.paint(bo, CH3, lambda c, n: c.z < 0.007)
    parts = [bo, *tops]
    weigh_all(parts, b)
    o = kit.join(parts, 'fdw_boots')
    return kit.shade(o, 40)


# ------------------------------------------------------------------------------------------------ Handwickel + Armschienen
@part('fdw_gloves')
def fdw_gloves(b):
    wx = wrist_x(b)
    finger_tip = [f for f in FINGERS if f.endswith(('_02_l', '_02_r', '_03_l', '_03_r'))]
    m = b.mask(HAND + ['lowerarm'], 0.3, lambda co, no: ax(co) > wx - 0.07)
    tips = b.weight(finger_tip) > 0.4
    m = m & ~tips
    gl = kit.shell(b, m, 'fdw_wraps', offset=0.004, smooth=3, ch=CH2, maxoff=1.5)
    kit.cut(gl, lambda c, n: abs(c.x) < wx - 0.065)
    kit.folds(gl, kit.limb_axis, amp=lambda co: 0.0012, freq=140, where=lambda co: True, sharp=2.0)
    kit.thicken(gl, 0.002)
    parts = [gl]
    for side in ('_l', '_r'):
        l0, l1 = b.head('lowerarm' + side), b.head('hand' + side)
        br = kit.tube(b, 'fdw_bracer', l0, l1, offset=0.012, nu=36, smooth=20, post=6, ref=(0, 0, 1), keep=lambda u, v: 0.42 < v < 0.9,
                      extra=lambda u, v: 0.004 * (0.5 + 0.5 * math.cos(u)) + 0.006 * max(0.0, (0.6 - v) / 0.18))
        parts += [br, *kit.armor_edges(br, rim=0.004, ch=CH1)]
        axis = l1 - l0
        for t in (0.56, 0.76):
            st = [l0 + axis * t + Vector((0, math.cos(q), math.sin(q))) * 0.4 for q in np.linspace(0, math.tau, 36, endpoint=False)]
            gp = kit.surf_points(br, st, [(l0 + axis * t - x).normalized() for x in st], 0.0012)
            if len(gp) > 8:
                parts.append(kit.piping('bracer_rune', [p + axis.normalized() * 0.006 * math.sin(i * 0.9) for i, p in enumerate(gp)], 0.0018, GLOW))
        top = kit.surf_points(br, [l0 + axis * 0.66 + Vector((0, 0, 0.4))], [Vector((0, 0, -1))], 0.0)
        if top:
            g = kit.primitive('ico', 'bracer_gem', GLOW, r=0.009, sub=1)
            kit.transform(g, top[0] + Vector((0, 0, 0.004)), scale=(1.4, 1, 0.6))
            parts.append(g)
        kit.thicken(br, 0.004)
    for p in parts:
        if p.name.startswith('fdw_bracer') and not p.name.endswith(('_rim', '_rivets')):
            kit.paint(p, CH1, lambda c, n: True)
    weigh_all(parts, b)
    o = kit.join(parts, 'fdw_gloves')
    return kit.shade(o, 40)


# ------------------------------------------------------------------------------------------------ Stab
@part('fdw_staff', rigid=True, view={'focus': (0, 0.2), 'scale': 1.9})
def fdw_staff(b):
    """Sternfadenstab: Griff im Ursprung, Schaft entlang Z (−0.62 … +0.98), Silberklaue mit Kristall oben."""
    z0, z1 = -0.62, 0.95
    shaft = kit.lathe('shaft', [(0.012, z0), (0.016, z0 + 0.03), (0.017, -0.2), (0.018, 0.2), (0.0175, 0.7), (0.02, z1 - 0.06), (0.024, z1)], 12, CH3)
    kit.folds(shaft, lambda co: (co.z, math.atan2(co.y, co.x)), amp=lambda co: 0.0012, freq=60, where=lambda co: True)
    wrap = kit.sweep('grip_wrap', [Vector((math.cos(a) * 0.0185, math.sin(a) * 0.0185, -0.11 + a / (math.tau * 7) * 0.24)) for a in np.linspace(0, math.tau * 7, 110)],
                     kit.round_profile(0.0025, 4), False, CH2, twist_up=lambda i, p, t: Vector((p.x, p.y, 0)))
    ferrule = kit.lathe('ferrule', [(0.0, z0 - 0.03), (0.014, z0 - 0.015), (0.018, z0 + 0.02), (0.016, z0 + 0.04)], 12, CH1)
    collar = kit.lathe('collar', [(0.022, z1 - 0.08), (0.03, z1 - 0.06), (0.03, z1 - 0.03), (0.026, z1)], 16, CH1)
    claws = []
    for k in range(4):
        a = k / 4 * math.tau + math.pi / 4
        d = Vector((math.cos(a), math.sin(a), 0))
        pts = [Vector((0, 0, z1)) + d * (0.02 + 0.05 * math.sin(t * math.pi * 0.62)) + Vector((0, 0, 0.2 * t)) - d * (0.035 * max(0.0, t - 0.75) / 0.25) for t in np.linspace(0, 1, 14)]
        claws.append(kit.sweep('claw', pts, kit.round_profile(0.0055, 5), False, CH1, twist_up=lambda i, p, t, d=d: d, scale=lambda t: 1.0 - 0.75 * t))
    crystal = kit.primitive('ico', 'crystal', GLOW, r=0.05, sub=1)
    kit.transform(crystal, (0, 0, z1 + 0.1), scale=(0.75, 0.75, 1.55))
    halo = kit.piping('halo', [Vector((math.cos(a) * 0.075, math.sin(a) * 0.075, z1 + 0.085 + 0.01 * math.sin(a * 3))) for a in np.linspace(0, math.tau, 48, endpoint=False)], 0.0028, GLOW)
    rings = [kit.primitive('torus', 'shaft_ring', CH1, R=0.02, r=0.0035, seg=14, rseg=5) for _ in range(2)]
    kit.transform(rings[0], (0, 0, 0.16))
    kit.transform(rings[1], (0, 0, -0.16))
    o = kit.join([shaft, wrap, ferrule, collar, *claws, crystal, halo, *rings], 'fdw_staff')
    return kit.shade(o, 35)
