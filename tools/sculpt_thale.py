"""Formt die Teile des Bosses Magister Corvin Thale, der Fadenzieher (src/bosses/thale*), als Skulptur aus Distanzfeldern und
schreibt assets/models/rigs/thale.glb.

Teile (Vorwärts = +Z, oben = +Y, Meter): mask_a, mask_b (Maske, entlang des Sprungs geteilt), head (Garnknäuel hinter der Maske),
bust (Harfenbrust), needle (Nadel des Strahlenkranzes), bobbin (Garnrolle), palm, cuff, f1, f2, f3 (rechte Hand; Finger
zeigen nach +Z, Handfläche nach −Y, Daumen nach +X; die linke wird im Spiel gespiegelt), doll (hängende Gliederpuppe).
Farbe je Ecke in COLOR_0 (linear), Leuchten in COLOR_0.a (0 = matt, 1 = glühender Faden).

Aufruf:  python tools/sculpt_thale.py
"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sculpt_ormrath import V, length, ell, cone, smin, smax, tube, cells, noise, ss, mix, hexc, Part, write_glb

OUT = 'assets/models/rigs/thale.glb'
IVORY, IVORY_D, STAIN, GOLD, BRASS, BRASS_D, INK, YARN, YARN2, WOOD = [hexc(h) for h in (
    0xe9dfca, 0xa8987c, 0x5b4636, 0xffcf7a, 0xb98a3e, 0x4e3818, 0x15121a, 0x3a2346, 0x7a3b4e, 0x6a4a30)]

def seg2(x, y, pts):
    """Abstand in der Ebene zu einem Linienzug."""
    best = np.full(len(x), 1e9)
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
        dx, dy = bx - ax, by - ay
        t = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
        best = np.minimum(best, np.hypot(x - ax - t * dx, y - ay - t * dy))
    return best
def rbox(P, c, h, r):
    q = np.abs(P - V(*c)) - (V(*h) - r)
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def porcelain(P, seam_f=1.1, seed=3):
    """Elfenbein mit Alterung; Haarrisse als Goldnähte."""
    a, b, idn = cells(P, seam_f, (1, 1, 1), seed)
    hair = (1 - ss(0.0, 0.035, b - a)) * ss(0.1, 0.5, noise(P, 0.9, seed + 4))
    n = noise(P, 1.3, seed + 1)
    c = mix(IVORY, IVORY_D, np.clip(0.28 + 0.42 * n, 0, 1))
    return mix(c, STAIN, ss(0.45, 1.0, noise(P, 0.6, seed + 2)) * 0.5), hair

# ---------------------------------------------------------------- Maske
CRACK = [(0.14, 1.05), (0.2, 0.78), (0.1, 0.58), (0.24, 0.42), (0.17, 0.26), (0.3, 0.12), (0.26, -0.06), (0.42, -0.18), (0.4, -0.34), (0.8, -0.46)]
def crack_x(y): return np.interp(y, [p[1] for p in CRACK[::-1]], [p[0] for p in CRACK[::-1]])
def mask_field(P, color):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.abs(x); M = np.c_[ax, y, z]
    chin = ss(-0.1, -0.95, y); w = 0.62 - 0.27 * chin; top = ss(0.3, 0.95, y)
    front = np.sqrt((x / w) ** 2 + ((y - 0.0) / 0.95) ** 2 + (z / (0.52 - 0.06 * top)) ** 2)
    d = (front - 1) * 0.42
    # Züge: Brauen, Nase, Wangen, Kinn
    d = smin(d, tube(M, [(0.06, 0.3, 0.5, 0.05), (0.24, 0.4, 0.46, 0.06), (0.46, 0.34, 0.3, 0.04)], 5)[0], 0.09)
    d = smin(d, tube(P, [(0, 0.36, 0.46, 0.05), (0, 0.1, 0.58, 0.055), (0, -0.13, 0.66, 0.075), (0, -0.2, 0.55, 0.05)], 6)[0], 0.07)
    d = smin(d, ell(M, (0.34, -0.12, 0.34), (0.18, 0.13, 0.14)), 0.12)
    d = smin(d, ell(P, (0, -0.78, 0.3), (0.13, 0.12, 0.12)), 0.1)
    # Augen: rechts schmal und schräg, links eine weinende Träne
    r = np.c_[x + 0.27, y - 0.17 + (x + 0.27) * 0.35, z - 0.42]; l = np.c_[x - 0.27, y - 0.15, z - 0.42]
    e1 = ell(r, (0, 0, 0), (0.17, 0.052, 0.4)); e2 = smin(ell(l, (0, 0.02, 0), (0.15, 0.1, 0.4)), ell(l, (0.02, -0.09, 0), (0.06, 0.12, 0.4)), 0.05)
    eyes = np.minimum(e1, e2); sock = smin(ell(r, (0, 0, 0.06), (0.22, 0.1, 0.2)), ell(l, (0, 0, 0.06), (0.21, 0.16, 0.2)), 0.02)
    d = smax(d, -sock * 0.9 - 0.035, 0.05)
    # Mund: eine Hälfte lächelt, die andere trauert
    mouth = seg2(x, y, [(-0.3, -0.36), (-0.22, -0.45), (-0.08, -0.5), (0.06, -0.49), (0.17, -0.5), (0.27, -0.6), (0.31, -0.7)])
    lips = seg2(x, y, [(-0.18, -0.46), (0, -0.49), (0.18, -0.5)])
    d = d - 0.035 * np.exp(-(lips / 0.075) ** 2) * (z > 0)
    cut_m = np.maximum(mouth - 0.022, 0.15 - z)
    inner = (np.sqrt((x / (w - 0.06)) ** 2 + (y / 0.88) ** 2 + (z / 0.455) ** 2) - 1) * 0.42
    d = np.maximum(d, -inner); d = np.maximum(d, 0.02 - z * 1.0 - 0.1)
    d = smax(d, -eyes, 0.02); d = np.maximum(d, -cut_m)
    # Sprünge
    extra = np.minimum(seg2(x, y, [(0.2, 0.78), (-0.02, 0.66), (-0.12, 0.72), (-0.3, 0.6)]), seg2(x, y, [(0.3, 0.12), (0.08, 0.0), (0.02, -0.14)]))
    extra = np.minimum(extra, seg2(x, y, [(-0.3, 0.6), (-0.42, 0.42), (-0.4, 0.3)]))
    d = d + 0.03 * np.exp(-(extra / 0.013) ** 2)
    if not color: return d
    c, hair = porcelain(P, 1.6, 11)
    c = mix(c, STAIN * 0.45, ss(0.07, 0.0, np.minimum(np.minimum(np.abs(eyes), np.abs(sock) + 0.02), mouth)) * 0.75)
    tear = seg2(x, y, [(0.28, -0.02), (0.3, -0.25), (0.27, -0.5)]); c = mix(c, BRASS, ss(0.03, 0.012, tear) * (z > 0))
    for ex in (-0.27,):   # Schminke: Raute über dem schmalen Auge
        k = np.abs(x - ex) / 0.07 + np.abs(y - 0.6) / 0.15; c = mix(c, hexc(0x7c2430), ss(1.05, 0.9, k) * (z > 0))
    c = mix(c, hexc(0x7c2430), ss(0.06, 0.03, lips) * (z > 0.2) * 0.85)
    seam = np.maximum(ss(0.032, 0.008, extra), ss(0.035, 0.008, np.abs(x - crack_x(y)) * (y > -0.46) + 9 * (y <= -0.46)))
    g = np.maximum(hair * 0.35, seam * 0.95)
    inside = inner < 0.035
    c = np.where(inside[:, None], mix(INK, GOLD, 0.25), c); g = np.where(inside, 0.45, g)
    return mix(c, GOLD, np.clip(g, 0, 1) * (~inside)), g
def mask(side):
    def f(P, color):
        s = (P[:, 0] - crack_x(P[:, 1])) * 0.75; s = np.where(P[:, 1] < -0.46, -np.hypot(np.maximum(0.8 - P[:, 0], 0), -0.46 - P[:, 1]) * 0.75 - 0.01, s)
        cut = -s if side == 'b' else s + 0.012
        if not color: return np.maximum(mask_field(P, False), cut)
        c, g = mask_field(P, True); edge = np.abs(cut) < 0.02
        return np.where(edge[:, None], GOLD, c), np.where(edge, 0.9, g)
    return f

def head(P, color):
    """Garnknäuel: gewickelte Fäden, vorn glüht es durch die Augen der Maske."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; C = V(0, 0.02, -0.12); q = P - C
    d = ell(P, C, (0.53, 0.76, 0.5)); w = np.zeros(len(P)); r = np.random.default_rng(4)
    best = np.full(len(P), -1.0)
    for i in range(7):
        n = r.normal(size=3); n /= length(n); t = q @ n; band = np.abs(t - r.uniform(-0.2, 0.2)) < 0.24
        v = 0.5 + 0.5 * np.cos(t * 2 * np.pi / 0.075); lift = band * (0.018 * i / 7 + 0.016 * v); m = lift > best; best = np.where(m, lift, best); w = np.where(m, v + i * 0.13, w)
    d = d - best
    if not color: return d
    c = mix(YARN * 0.5, YARN2, np.clip((w % 1.0) * 0.8, 0, 1)); f = ss(0.0, 0.22, z) * ss(0.55, 0.3, np.abs(x))
    return mix(c, GOLD, f), np.maximum(f, ss(0.9, 1.0, w % 1.0) * 0.12)

def bust(P, color):
    """Brustkorb als Harfe: Wirbel, Rippen, Brustbein mit Steg; die Saiten spannt das Spiel."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.abs(x); M = np.c_[ax, y, z]
    spine, t = tube(P, [(0, 0.55, -0.12, 0.1), (0, 0.1, -0.32, 0.12), (0, -0.6, -0.36, 0.11), (0, -1.3, -0.2, 0.08), (0, -1.75, -0.02, 0.02)], 8)
    spine = spine - 0.035 * np.cos(y * 2 * np.pi / 0.17)
    d = spine; brass = np.full(len(P), 1e9)
    for i in range(6):
        k = i / 5; y0 = 0.12 - 0.22 * i; w = [0.62, 0.74, 0.76, 0.7, 0.58, 0.42][i]; f = [0.36, 0.44, 0.46, 0.42, 0.34, 0.24][i]
        d = smin(d, tube(M, [(0.03, y0, -0.33, 0.06), (w * 0.72, y0 + 0.03, -0.3, 0.055), (w, y0 - 0.1, 0.0, 0.05), (w * 0.72, y0 - 0.2, f * 0.85, 0.045), (0.1, y0 - 0.2 + 0.05 * k, f + 0.02, 0.035)], 6)[0], 0.035)
    stern = tube(P, [(0, 0.12, 0.34, 0.07), (0, -0.4, 0.5, 0.085), (0, -0.95, 0.42, 0.06), (0, -1.3, 0.3, 0.015)], 6)[0]; d = smin(d, stern, 0.04)
    clav = tube(M, [(0.05, 0.2, 0.34, 0.06), (0.5, 0.36, 0.22, 0.07), (0.98, 0.34, -0.02, 0.1)], 6)[0]; d = smin(d, clav, 0.05)
    blade = tube(M, [(0.08, 0.2, -0.34, 0.07), (0.6, 0.3, -0.36, 0.1), (0.98, 0.34, -0.06, 0.09)], 6)[0]; d = smin(d, blade, 0.05)
    neck = tube(P, [(0, 0.2, -0.16, 0.12), (0, 0.62, -0.06, 0.09), (0, 0.95, -0.05, 0.08)], 6)[0] - 0.022 * np.cos(y * 2 * np.pi / 0.1); d = np.minimum(d, neck)
    # Wirbel und Steg aus Messing
    for yy in (0.02, -0.22, -0.46, -0.7): brass = np.minimum(brass, cone(M, (0.0, yy, 0.46), (0.2, yy + 0.05, 0.5), 0.028, 0.05))
    brass = np.minimum(brass, ell(M, (1.04, 0.34, -0.03), (0.17, 0.17, 0.17)))
    d0 = d; d = np.minimum(d, brass)
    if not color: return d
    c, hair = porcelain(P, 1.4, 31); c = mix(c, IVORY_D * 0.7, 0.3); b = brass < d0 + 0.004
    c = np.where(b[:, None], mix(BRASS, BRASS_D, np.clip(noise(P, 2, 8), 0, 1)), c)
    g = np.where(b, 0, hair * 0.75 + ss(0.06, 0.0, np.abs(x)) * (z > 0.3) * ss(0.1, -0.2, y) * 0.5)
    return mix(c, GOLD, np.clip(g, 0, 1)), g

def needle(P, color):
    """Nadel mit Öhr: Spitze oben bei y = 1.75."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    r = np.interp(y, [0, 0.12, 0.34, 0.5, 1.2, 1.75], [0.02, 0.055, 0.06, 0.036, 0.03, 0.002]); d = np.maximum(np.hypot(x, z * 1.5) - r, np.maximum(-y, y - 1.75)) * 0.8
    eye = np.maximum(ell(P, (0, 0.23, 0), (0.028, 0.1, 0.2)), -1); d = np.maximum(d, -eye)
    if not color: return d
    g = ss(0.9, 1.75, y) * 0.7; return mix(mix(BRASS, BRASS_D, ss(0.4, 0.0, y)), GOLD, g), g

def bobbin(P, color):
    """Garnrolle, Achse = Y, 1 m hoch."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; r = np.hypot(x, z)
    disc = np.minimum(np.maximum(r - 0.36, np.abs(y - 0.44) - 0.05), np.maximum(r - 0.36, np.abs(y + 0.44) - 0.05)); rim = np.minimum(np.hypot(r - 0.36, y - 0.44), np.hypot(r - 0.36, y + 0.44)) - 0.06
    core = np.maximum(r - (0.27 + 0.03 * np.cos(y * 2.4)) - 0.014 * np.cos((y + 0.03 * np.sin(np.arctan2(z, x) * 2)) * 2 * np.pi / 0.07), np.abs(y) - 0.42)
    w = np.minimum(disc, rim); d = np.minimum(w, core)
    if not color: return d
    m = core < w; return np.where(m[:, None], mix(YARN, YARN2, np.clip(0.5 + 0.5 * np.cos(y * 2 * np.pi / 0.07), 0, 1)), mix(WOOD, BRASS_D, np.clip(0.4 + noise(P, 1.5, 4) * 0.6, 0, 1))), np.where(m, 0.06, 0.0)

# ---------------------------------------------------------------- Hand (rechts)
KN = [(0.36, 0.05, 1.02), (0.12, 0.085, 1.1), (-0.13, 0.07, 1.06), (-0.36, 0.02, 0.94)]        # Grundgelenke Zeige- bis kleiner Finger
TH = (0.46, -0.06, 0.34)
def palm(P, color):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    d = rbox(P * V(1, 1, 1), (0.0, 0.0, 0.58), (0.47, 0.2, 0.52), 0.17)
    d = smin(d, ell(P, (0.34, -0.1, 0.36), (0.22, 0.17, 0.32)), 0.12); d = smin(d, ell(P, (-0.32, -0.1, 0.42), (0.17, 0.15, 0.36)), 0.1)
    d = smax(d, -ell(P, (0.0, -0.3, 0.62), (0.26, 0.16, 0.32)), 0.1)
    for k in KN: d = smin(d, ell(P, V(*k) + V(0, 0.02, -0.06), (0.145, 0.14, 0.15)), 0.06)
    for k in KN: d = smin(d, tube(P, [(k[0] * 0.5, 0.13, 0.25, 0.015), (k[0] * 0.9, 0.17, 0.6, 0.03), (k[0], 0.14 + k[1] * 0.3, 0.95, 0.04)], 4)[0], 0.07)
    d = smin(d, cone(P, (0, 0, -0.02), (0, 0, 0.2), 0.23, 0.3), 0.1)
    sock = np.full(len(P), 1e9)
    for k in KN: sock = np.minimum(sock, length(P - V(*k) - V(0, -0.01, 0.06)) - 0.125)
    sock = np.minimum(sock, length(P - V(*TH) - V(0.03, 0, 0.02)) - 0.15); d = smax(d, -sock, 0.02)
    cr = np.abs(x * 0.9 + 0.2 * np.sin(z * 7) - 0.12 + 0.25 * (z - 0.5)); back = y > 0; d = d + 0.02 * np.exp(-(cr / 0.014) ** 2) * back
    d = np.maximum(d, -0.12 - z)
    if not color: return d
    c, hair = porcelain(P, 1.15, 51); g = np.maximum(hair * 0.5, ss(0.03, 0.008, cr) * back * 0.95)
    c = mix(c, STAIN * 0.5, ss(0.05, 0.0, np.abs(sock)) * 0.8); g = g * (sock > 0.03)
    return mix(c, GOLD, np.clip(g, 0, 1)), g
def cuff(P, color):
    """Messingreif am Handgelenk mit Wirbeln, an denen die Fäden sitzen; dahinter der Stumpf, aus dem Licht quillt."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; r = np.hypot(x, y); a = np.arctan2(y, x)
    ring = np.maximum(np.abs(r - 0.33) - 0.05, np.abs(z + 0.14) - 0.13); ring = np.minimum(ring, np.minimum(np.hypot(r - 0.35, z + 0.02), np.hypot(r - 0.35, z + 0.27)) - 0.055)
    aa = (a + np.pi / 6) % (np.pi / 3) - np.pi / 6; pegs = np.hypot(np.hypot(r * np.sin(aa), z + 0.14), np.maximum(np.abs(r * np.cos(aa) - 0.44) - 0.06, 0)) - 0.045; ring = smin(ring, pegs, 0.03)
    stump = ell(P, (0, 0, -0.12), (0.27, 0.27, 0.2)); d = np.minimum(ring, stump)
    if not color: return d
    m = stump < ring; c = mix(BRASS, BRASS_D, np.clip(0.4 + 0.6 * noise(P, 2, 8), 0, 1)); return np.where(m[:, None], GOLD, c), np.where(m, ss(0.0, -0.2, z) * 0.9, 0)
def phal(L, r0, r1, tip=False):
    def f(P, color):
        y, z = P[:, 1], P[:, 2]; ball = length(P) - r0 * 0.92
        sh = cone(P, (0, 0.005, r0 * 0.75), (0, 0.0, L - r1 * (0.9 if not tip else 0.2)), r0 * 1.02, r1); sh = smax(sh, -(length(P) - r0 * 1.12), 0.02)
        sh = sh - 0.018 * np.exp(-((z - L * 0.5) / (L * 0.28)) ** 2)
        if not tip: sh = smax(sh, -(length(P - V(0, 0, L)) - r1 * 1.12), 0.02); th = np.full(len(P), 1e9)
        else:   # Fingerhut mit Nadelspitze
            th = cone(P, (0, 0, L * 0.5), (0, -0.01, L * 0.98), r0 * 1.02, r1 * 1.08); th = np.minimum(th, np.hypot(np.hypot(P[:, 0], y) - r0 * 1.02, z - L * 0.5) - 0.028)
            a = np.arctan2(y, P[:, 0]); th = th + 0.012 * np.clip(np.cos(a * 9) * np.cos(z * 2 * np.pi / 0.075), 0, 1) * (z > L * 0.58); th = smin(th, cone(P, (0, -0.01, L), (0, -0.06, L + 0.42), r1 * 0.62, 0.006), 0.05)
        d = np.minimum(np.minimum(ball, sh), th)
        if not color: return d
        c, hair = porcelain(P + V(0.3, 1.1, L), 1.3, 71); g = hair * 0.5; b = ball < sh; c = np.where(b[:, None], mix(BRASS, BRASS_D, 0.55), mix(c, GOLD, np.clip(g, 0, 1))); g = np.where(b, 0, g)
        t = th <= np.minimum(ball, sh) + 0.002; gt = ss(L + 0.12, L + 0.42, z) * 0.9; c = np.where(t[:, None], mix(mix(BRASS * 1.1, BRASS_D, np.clip(noise(P, 3, 2), 0, 1) * 0.6), GOLD, gt), c); g = np.where(t, gt, g)
        return c, g
    return f

def doll(P, color):
    """Schlaffe Gliederpuppe, hängt an Händen und Kopf; Ursprung = Scheitel."""
    P = P * 1.0; M = np.c_[np.abs(P[:, 0]), P[:, 1], P[:, 2]]; x, y, z = P[:, 0], P[:, 1], P[:, 2]
    d = ell(P, (0.04, -0.16, 0.05), (0.12, 0.16, 0.13)); d = np.minimum(d, ell(P, (0, -0.52, 0), (0.17, 0.2, 0.11))); d = np.minimum(d, ell(P, (0, -0.78, 0), (0.14, 0.1, 0.1)))
    limbs = [[(0.17, -0.38, 0, 0.05), (0.33, -0.2, 0.04, 0.04)], [(0.34, -0.18, 0.04, 0.038), (0.4, 0.12, 0.08, 0.03)], [(0.08, -0.84, 0, 0.06), (0.1, -1.12, 0.07, 0.045)], [(0.1, -1.15, 0.07, 0.045), (0.09, -1.44, 0.0, 0.035)]]
    for a, b in limbs: d = np.minimum(d, cone(M, a[:3], b[:3], a[3], b[3]))
    for c, r in (((0.4, 0.17, 0.09), 0.045), ((0.09, -1.48, 0.05), 0.055), ((0.0, -0.34, 0), 0.05)): d = np.minimum(d, length(M - V(*c)) - r)
    eye = np.minimum(length(P - V(0.0, -0.15, 0.17)), length(P - V(0.09, -0.15, 0.165))) - 0.028; d = smax(d, -eye, 0.01)
    if not color: return d
    c, hair = porcelain(P, 2.5, 91); c = mix(c * 0.62, WOOD, np.clip(0.45 + 0.6 * noise(P, 1.2, 6), 0, 1)); e = eye < 0.012
    return np.where(e[:, None], INK, c), np.where(e, 0.0, hair * 0.3)

PARTS = {
    'mask_a': Part(mask('a'), (-0.75, -1.05, -0.12), (0.75, 1.05, 0.8), 0.026),
    'mask_b': Part(mask('b'), (-0.05, -0.6, -0.12), (0.75, 1.05, 0.7), 0.026),
    'head': Part(head, (-0.7, -0.9, -0.75), (0.7, 0.95, 0.55), 0.034),
    'bust': Part(bust, (-1.35, -1.85, -0.6), (1.35, 1.1, 0.75), 0.036),
    'needle': Part(needle, (-0.12, -0.05, -0.12), (0.12, 1.85, 0.12), 0.018),
    'bobbin': Part(bobbin, (-0.5, -0.56, -0.5), (0.5, 0.56, 0.5), 0.036),
    'palm': Part(palm, (-0.7, -0.5, -0.2), (0.75, 0.45, 1.4), 0.036),
    'cuff': Part(cuff, (-0.65, -0.65, -0.42), (0.65, 0.65, 0.14), 0.042),
    'f1': Part(phal(0.6, 0.125, 0.108), (-0.2, -0.2, -0.2), (0.2, 0.2, 0.75), 0.031),
    'f2': Part(phal(0.44, 0.11, 0.096), (-0.18, -0.18, -0.18), (0.18, 0.18, 0.6), 0.029),
    'f3': Part(phal(0.36, 0.098, 0.07, True), (-0.18, -0.18, -0.18), (0.18, 0.18, 0.86), 0.025),
    'doll': Part(doll, (-0.55, -1.65, -0.22), (0.55, 0.3, 0.28), 0.036),
}

if __name__ == '__main__':
    M = {}; only = sys.argv[1:]
    for k, p in PARTS.items():
        if only and k not in only: continue
        M[k] = p.mesh(); print(k, len(M[k][0]), 'Ecken', len(M[k][3]), 'Dreiecke', flush=True)
    if not only: write_glb(M, OUT); print(OUT, os.path.getsize(OUT) // 1024, 'KB')
