"""Formt den Boss Nereth, die Flutwächterin (src/bosses/nereth*) und die Einrichtung ihrer Halle als Skulptur aus Distanzfeldern
und schreibt assets/models/rigs/nereth.glb.

Teile (Vorwärts = +Z, oben = +Y, Meter):
  water     die Riesin aus Wasser in Ruhehaltung (Leib grob, Kopf und Hände fein, gleiches Feld, darum ohne sichtbare Naht).
            COLOR_0: r = Haar, g = fließender Stoff (Gewand, Ärmel), b = Augen und Mund, a = Schatten in Falten
  fist      Wasserarm mit geballter Faust, Ursprung am Grund
  sleeper   die echte Nereth, kniend und schlafend; candle = ihre Kerze (Ursprung am Fuß, Docht oben)
  book      treibendes Buch; link = Kettenglied
  stand     Wandleuchter mit fünf Kerzen (Dochte: CANDLES in nerethLair.js)
  pillar_0  Stumpf der Säule, pillar_1..5 = Bruchstücke darüber (Ursprung = Säulenfuß)
  shelf     Bücherregal, stehend, Rücken nach −Z; Ursprung = hintere Unterkante, Mitte
  podest    rundes Podest

Aufruf:  python tools/sculpt_nereth.py [teil ...]
"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sculpt_ormrath import V, length, ell, cone, smin, smax, tube, cells, noise, ss, mix, hexc, Part, write_glb

OUT = 'assets/models/rigs/nereth.glb'
STONE, STONE_D, MOSS, IRON, RUST, WAX, WAX_D, WOOD, WOOD_D, GOLD, PAPER, ROBE, ROBE_D, SKIN, HAIR, TRIM = [hexc(h) for h in (
    0x7f8d8a, 0x36423f, 0x3d5a42, 0x2b3033, 0x6b4630, 0xe9dcb8, 0xb08c58, 0x5d4632, 0x241a13, 0xc99a46, 0xd8cba6, 0x2c4660, 0x14202f, 0xd8b49c, 0x6b2f1c, 0xd8a850)]
BOOKS = [hexc(h) for h in (0x6b2a26, 0x2c4a5e, 0x3f5a38, 0x6d5426, 0x48305a, 0x8a6a44, 0x23323c)]
E9 = lambda P: np.full(len(P), 1e9)

# ================================================================================================ die Riesin
WR = V(2.86, 3.02, 0.24); HD = V(0.56, -0.79, 0.24) / length(V(0.56, -0.79, 0.24))      # Handgelenk, Richtung der Hand
HS = np.cross(HD, V(0, 0.2, 1)); HS /= length(HS); HN = np.cross(HD, HS)                   # quer, Handrücken
def hand_pt(f, s, n): return WR + HD * f + HS * s + HN * n

def giant(P, color=False):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; M = np.c_[np.abs(x), y, z]; ax = M[:, 0]
    # Gewand: fällt von der Hüfte und läuft breit aus, mit Falten wie ein Wasserfall
    a = np.arctan2(x, z); r = np.interp(y, [-0.8, 0, 0.35, 0.9, 1.8, 2.8, 3.5, 4.0], [3.3, 2.75, 2.1, 1.6, 1.22, 0.96, 0.78, 0.6])
    fold = np.sin(a * 11 + 0.7 * np.sin(y * 1.3)) * 0.6 + np.sin(a * 17 + y * 0.8 + 1.3) * 0.4; k = np.clip((3.6 - y) / 3.2, 0, 1)
    gown = np.maximum((np.hypot(x, (z + 0.12 * k) * 1.08) - r - fold * 0.13 * k) * 0.62, np.maximum(y - 3.9, -0.75 - y))
    d = ell(P, (0, 3.5, -0.02), (0.86, 0.72, 0.64))
    d = smin(d, cone(P, (0, 3.6, 0), (0, 4.4, 0), 0.6, 0.56), 0.3)
    d = smin(d, ell(P, (0, 4.95, 0), (0.86, 0.98, 0.62)), 0.28)
    d = smin(d, ell(M, (0.36, 4.98, 0.4), (0.37, 0.36, 0.3)), 0.16)
    d = smin(d, tube(M, [(0, 5.66, -0.04, 0.34), (0.6, 5.72, -0.02, 0.32), (1.08, 5.58, 0, 0.32)], 6)[0], 0.25)
    d = smin(d, gown, 0.35)
    flow = np.where(gown < d + 0.25, 1.0, 0.0) * ss(3.7, 2.6, y)
    neck = cone(P, (0, 5.7, -0.04), (0, 6.4, 0.06), 0.3, 0.23); d = smin(d, neck, 0.2)
    # Kragen des Archivargewands
    d = smin(d, tube(M, [(0, 5.95, -0.42, 0.07), (0.42, 5.98, -0.18, 0.08), (0.5, 5.75, 0.2, 0.07), (0.2, 5.35, 0.56, 0.05), (0, 5.1, 0.64, 0.04)], 8)[0], 0.08)
    # Arme und weite Ärmel
    arm = tube(M, [(1.08, 5.56, 0, 0.31), (1.62, 4.95, -0.05, 0.27), (2.04, 4.25, -0.05, 0.22), (2.5, 3.6, 0.1, 0.18), (2.9, 2.96, 0.25, 0.145)], 8)[0]
    d = smin(d, arm, 0.12)
    el, wr = V(1.9, 4.42, -0.05), V(2.82, 3.08, 0.23); ab = wr - el; t = np.clip(((M - el) @ ab) / (ab @ ab), 0, 1); q = M - el - t[:, None] * ab
    drop = 0.12 + 0.62 * t ** 1.6; qy = q[:, 1]; sl = np.sqrt(q[:, 0] ** 2 * 0.8 + (np.where(qy < 0, qy * 0.3 / np.maximum(drop, 0.2), qy)) ** 2 + (q[:, 2] * 1.1) ** 2) - (0.25 + 0.14 * t + 0.03 * np.sin(q[:, 2] * 17 + t * 4) * t)
    sl = smax(sl * 0.62, ((M - wr) @ ab) / length(ab) - 0.05, 0.08); d0 = d; d = smin(d, sl, 0.1); flow = np.maximum(flow, np.where(sl < d0 + 0.02, 1.0, 0.0) * t)
    # Hand
    h = np.minimum(E9(P), smin(cone(M, WR, hand_pt(0.42, 0, 0), 0.16, 0.2), smin(cone(M, hand_pt(0.2, -0.07, 0), hand_pt(0.44, -0.13, 0.02), 0.12, 0.11), cone(M, hand_pt(0.2, 0.07, 0), hand_pt(0.42, 0.13, 0.02), 0.11, 0.1), 0.08), 0.1))
    for i, (s, L) in enumerate(((-0.19, 0.82), (-0.065, 0.95), (0.065, 0.92), (0.18, 0.76))):
        h = smin(h, tube(M, [(*hand_pt(0.36, s * 0.8, 0), 0.085), (*hand_pt(0.6, s * 1.15, 0.03), 0.075), (*hand_pt(0.62 + (L - 0.62) * 0.6, s * 1.3, -0.01), 0.06), (*hand_pt(L, s * 1.4, -0.09), 0.03)], 5)[0], 0.035)
    h = smin(h, tube(M, [(*hand_pt(0.16, -0.14, 0), 0.085), (*hand_pt(0.34, -0.33, -0.08), 0.07), (*hand_pt(0.55, -0.4, -0.16), 0.032)], 5)[0], 0.06)
    d = smin(d, h, 0.07)
    # Kopf: ein stilles Gesicht
    hd = ell(P, (0, 6.95, 0.03), (0.47, 0.56, 0.52)); hd = smin(hd, ell(P, (0, 6.62, 0.2), (0.3, 0.36, 0.33)), 0.2); hd = smin(hd, ell(M, (0.23, 6.72, 0.36), (0.14, 0.13, 0.12)), 0.12)
    hd = smin(hd, tube(M, [(0.05, 7.0, 0.53, 0.035), (0.2, 7.045, 0.49, 0.04), (0.36, 6.98, 0.33, 0.03)], 5)[0], 0.07)
    hd = smin(hd, tube(P, [(0, 7.03, 0.52, 0.04), (0, 6.87, 0.58, 0.04), (0, 6.75, 0.64, 0.055), (0, 6.7, 0.56, 0.035)], 5)[0], 0.055)
    sock = ell(M, (0.19, 6.91, 0.54), (0.125, 0.06, 0.12)); hd = smax(hd, -sock, 0.05)
    lid = ell(M, (0.185, 6.905, 0.425), (0.115, 0.07, 0.085)); hd = smin(hd, lid, 0.02)
    lips = tube(M, [(0, 6.555, 0.545, 0.034), (0.07, 6.56, 0.53, 0.03), (0.14, 6.545, 0.47, 0.014)], 5)[0]; hd = smin(hd, lips, 0.03)
    mouth = ell(P, (0, 6.532, 0.56), (0.1, 0.017, 0.08)); hd = smax(hd, -mouth, 0.02)
    hd = smin(hd, ell(P, (0, 6.38, 0.4), (0.1, 0.09, 0.09)), 0.07)
    d = smin(d, hd, 0.09)
    # Haar: langes, strömendes Wasser, in der Mitte gescheitelt
    hr = E9(P)
    cap = smax(ell(P, (0, 7.03, -0.06), (0.56, 0.6, 0.58)), (z - 0.16 - 0.62 * np.clip(y - 6.95, -0.3, 0.6)) * 0.8, 0.08); part = 0.05 * np.exp(-(x / 0.05) ** 2) * (y > 7.1); hr = np.minimum(hr, cap + part)
    S = [[(0.2, 7.5, 0.05, 0.14), (0.52, 7.0, 0.02, 0.18), (0.6, 6.3, 0.14, 0.2), (0.62, 5.5, 0.42, 0.17), (0.56, 4.6, 0.62, 0.14), (0.72, 3.8, 0.7, 0.09), (0.66, 3.1, 0.86, 0.025)],
         [(0.2, 7.45, -0.25, 0.22), (0.55, 6.8, -0.35, 0.27), (0.85, 5.9, -0.5, 0.27), (1.1, 4.9, -0.75, 0.23), (1.35, 3.9, -0.85, 0.17), (1.3, 3.0, -1.2, 0.1), (1.6, 2.3, -1.3, 0.025)],
         [(0.08, 7.5, -0.35, 0.26), (0.28, 6.7, -0.62, 0.32), (0.42, 5.6, -0.8, 0.33), (0.62, 4.4, -1.05, 0.28), (0.6, 3.2, -1.3, 0.22), (0.92, 2.2, -1.5, 0.13), (0.8, 1.3, -1.9, 0.03)]]
    for i, s in enumerate(S):
        for m in (1, -1):
            w = [(m * (p[0] + 0.05 * m * np.sin(j * 1.9 + i)), p[1], p[2] + 0.06 * m * np.sin(j * 2.3 + i), p[3]) for j, p in enumerate(s)]
            t, run = tube(P, w, 9); hr = smin(hr, t - 0.03 * np.sin(run * 5 + (x * 13 + z * 9) * 1.6) * ss(0.02, 0.2, run), 0.1)
    hr = smin(hr, tube(P, [(0, 7.45, -0.4, 0.26), (0.05, 6.5, -0.75, 0.34), (-0.05, 5.2, -0.95, 0.35), (0.1, 3.9, -1.3, 0.3), (-0.12, 2.7, -1.5, 0.22), (0.1, 1.6, -2.0, 0.1), (0, 1.0, -2.3, 0.025)], 9)[0], 0.12)
    # Krone aus aufspritzendem Wasser
    for i in range(9):
        u = (i - 4) / 4; th = u * 1.95; e = V(np.sin(th) * 0.5, 0, np.cos(th) * 0.5 - 0.06); hgt = 0.62 - 0.2 * abs(u) - 0.14 * (i % 2)
        b = V(0, 7.22 - 0.06 * np.cos(th), 0) + e * 0.95; hr = smin(hr, tube(P, [(*(b - V(0, 0.08, 0)), 0.07), (*(b + e * 0.22 + V(0, hgt * 0.4, 0)), 0.05), (*(b + e * 0.5 + V(0, hgt * 0.8, 0)), 0.03), (*(b + e * 0.66 + V(0, hgt * 0.93, 0)), 0.018)], 5)[0], 0.05)
        hr = smin(hr, length(P - b - e * 0.78 - V(0, hgt, 0)) - 0.055, 0.03)
    hair = np.where(hr < d, 1.0, ss(0.12, 0.0, hr - d)); d = smin(d, hr, 0.07)
    if not color: return d
    eye = np.where(z > 0.2, np.maximum(ss(0.03, -0.01, np.abs(ell(M, (0.185, 6.868, 0.5), (0.1, 0.018, 0.09)))), ss(0.02, 0.0, mouth) * 0.6), 0) * (y > 6.4)
    return np.c_[np.clip(hair, 0, 1), np.clip(flow, 0, 1), np.clip(eye, 0, 1)], np.zeros(len(P))

def clip(fn, box, keep):
    """Feld auf einen Quader (keep) oder auf alles außer den Quadern beschränken."""
    def cut(P):
        b = E9(P) * -1 if keep else E9(P)
        for lo, hi in box:
            q = np.maximum(V(*lo) - P, P - V(*hi)).max(-1); b = q if keep else np.minimum(b, q)
        return b if keep else -b
    def f(P, color):
        return fn(P, True) if color else np.maximum(fn(P), cut(P))
    f.cut = cut; return f
HEADBOX = [((-1.05, 6.3, -0.75), (1.05, 8.2, 1.2))]
HB = ((2.45, 1.7, -0.5), (3.9, 3.2, 1.1)); HBL = ((-3.9, 1.7, -0.5), (-2.45, 3.2, 1.1))
def solid(p, open_cut=None, far=0.0):
    """Netz bauen; Schattenwert statt Leuchten ins Alpha, Deckflächen am Schnitt entfernen."""
    v, n, c, f = p.mesh(); col, _ = p.fn(v, True); ao = np.ones(len(v)); base = giant if open_cut else (lambda Q: p.fn(Q, False))
    if open_cut:
        e = 0.02; n = np.stack([base(v + d) - base(v - d) for d in np.eye(3) * e], -1); n /= np.maximum(length(n), 1e-9)[:, None]
    for h, w in ((0.1, 0.8), (0.25, 0.7), (0.5, 0.5)): ao *= 1 - w * np.clip(1 - base(v + n * h) / h, 0, 1) * 0.8
    if open_cut:
        cap = np.abs(base(v)) > p.cell * 0.35; f = f[~cap[f].any(1)]
    return v, n, np.clip(np.c_[col, ao], 0, 1), f
def join(L):
    vs, ns, cs, fs, o = [], [], [], [], 0
    for v, n, c, f in L: vs.append(v); ns.append(n); cs.append(c); fs.append(f + o); o += len(v)
    v, n, c, f = np.concatenate(vs), np.concatenate(ns), np.concatenate(cs), np.concatenate(fs); u, inv = np.unique(f, return_inverse=True); return v[u], n[u], c[u], inv.reshape(-1, 3)
def water():
    grow = lambda b, k: [(tuple(V(*lo) + k), tuple(V(*hi) - k)) for lo, hi in b]
    body = Part(clip(giant, grow(HEADBOX, 0.17) + grow([HB, HBL], 0.15), False), (-3.7, -0.75, -3.6), (3.7, 6.6, 3.6), 0.098)
    head = Part(clip(giant, HEADBOX, True), (-1.1, 6.2, -0.85), (1.1, 8.2, 1.1), 0.044)
    hR = Part(clip(giant, [HB], True), (2.35, 1.75, -0.4), (3.8, 3.3, 1.0), 0.048); hL = Part(clip(giant, [HBL], True), (-3.8, 1.75, -0.4), (-2.35, 3.3, 1.0), 0.048)
    L = []
    for nme, p in (('Leib', body), ('Kopf', head), ('Hand r', hR), ('Hand l', hL)):
        m = solid(p, True); print('   ', nme, len(m[0]), flush=True); L.append(m)
    return join(L)

def fist(P, color):
    """Wasserarm, der aus dem Becken schießt: 3.6 m hoch, oben die geballte Faust, Knöchel nach vorn."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; a = np.arctan2(x, z); tw = np.sin(a * 5 + y * 2.2) * 0.045
    r = np.interp(y, [-0.6, 0, 0.4, 1.2, 2.2, 2.7], [1.5, 1.0, 0.62, 0.46, 0.34, 0.3]); d = np.maximum((np.hypot(x, z) - r - tw) * 0.75, np.maximum(y - 2.7, -0.55 - y))
    d = smin(d, ell(P, (0, 3.1, 0.05), (0.52, 0.46, 0.44)), 0.2)
    for i in range(4):
        s = -0.36 + 0.24 * i; y0 = 3.42 - 0.05 * abs(i - 1.3)
        d = smin(d, tube(P, [(s, y0 - 0.1, 0.0, 0.15), (s, y0, 0.36, 0.155), (s * 0.95, y0 - 0.34, 0.52, 0.14), (s * 0.9, y0 - 0.5, 0.24, 0.12)], 5)[0], 0.03)
    d = smin(d, tube(P, [(0.5, 2.95, 0.05, 0.16), (0.48, 2.98, 0.42, 0.15), (0.12, 2.98, 0.64, 0.12)], 5)[0], 0.05)
    if not color: return d
    return np.c_[np.zeros(len(P)), ss(2.6, 0.8, y), np.zeros(len(P))], np.zeros(len(P))

# ================================================================================================ die Schlafende
def sleeper(P, color):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; M = np.c_[np.abs(x), y, z]
    robe = ell(P, (0, 0.14, -0.02), (0.36, 0.2, 0.42)); robe = smin(robe, cone(M, (0.13, 0.17, -0.16), (0.16, 0.15, 0.32), 0.14, 0.12), 0.08)
    a = np.arctan2(x, z); robe = smin(robe, np.maximum((np.hypot(x, z * 0.92) - np.interp(y, [0, 0.08, 0.22], [0.52, 0.42, 0.28]) - 0.02 * np.sin(a * 13)) * 0.6, np.maximum(y - 0.2, -y)), 0.06)
    robe = smin(robe, cone(P, (0, 0.2, -0.1), (0, 0.45, -0.07), 0.17, 0.135), 0.08); robe = smin(robe, ell(P, (0, 0.6, -0.04), (0.19, 0.19, 0.14)), 0.07)
    robe = smin(robe, cone(M, (0.12, 0.7, -0.05), (0.2, 0.68, -0.04), 0.075, 0.07), 0.05)
    robe = smin(robe, tube(M, [(0.21, 0.67, -0.03, 0.065), (0.25, 0.46, 0.04, 0.065), (0.16, 0.42, 0.2, 0.075), (0.08, 0.45, 0.27, 0.06)], 5)[0], 0.03)
    robe = smin(robe, tube(M, [(0.2, 0.38, 0.1, 0.05), (0.15, 0.3, 0.2, 0.05), (0.1, 0.33, 0.25, 0.035)], 4)[0], 0.05)
    hood = smin(tube(M, [(0, 0.74, -0.19, 0.06), (0.1, 0.76, -0.14, 0.06), (0.14, 0.74, -0.02, 0.04), (0.05, 0.66, 0.12, 0.025)], 5)[0], robe, 0.02)
    hd0 = V(0, 0.94, 0.045); R = np.array([[1, 0, 0], [0, np.cos(0.42), -np.sin(0.42)], [0, np.sin(0.42), np.cos(0.42)]]); Q = (P - hd0) @ R.T.T; Q = np.c_[Q[:, 0], Q[:, 1], Q[:, 2]]; QM = np.c_[np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]]
    skin = ell(Q, (0, 0.01, 0), (0.088, 0.112, 0.1)); skin = smin(skin, ell(Q, (0, -0.065, 0.035), (0.055, 0.06, 0.06)), 0.04)
    skin = smin(skin, tube(Q, [(0, 0.015, 0.095, 0.01), (0, -0.025, 0.112, 0.013), (0, -0.032, 0.098, 0.008)], 4)[0], 0.015); skin = smax(skin, -ell(QM, (0.038, 0.012, 0.105), (0.024, 0.012, 0.02)), 0.015)
    skin = np.minimum(skin, cone(P, (0, 0.7, -0.06), (0, 0.86, 0.0), 0.045, 0.042))
    hnd = tube(M, [(0.085, 0.46, 0.27, 0.032), (0.045, 0.475, 0.33, 0.03), (0.02, 0.48, 0.365, 0.02)], 4)[0]; skin = np.minimum(skin, hnd)
    hair = smax(ell(Q, (0, 0.03, -0.018), (0.108, 0.122, 0.118)), Q[:, 2] - 0.045 - np.clip(Q[:, 1] - 0.03, 0, 1) * 0.5, 0.02)
    hair = smin(hair, tube(M, [(0.085, 0.99, 0.03, 0.025), (0.098, 0.9, 0.09, 0.022), (0.09, 0.8, 0.11, 0.012)], 5)[0], 0.02)
    br, run = tube(P, [(0, 0.99, -0.07, 0.05), (0.03, 0.85, -0.15, 0.05), (0.14, 0.72, -0.12, 0.047), (0.17, 0.58, 0.06, 0.042), (0.13, 0.42, 0.13, 0.034), (0.15, 0.3, 0.17, 0.014)], 8); hair = np.minimum(hair, br - 0.01 * np.cos(run * 62))
    d = np.minimum(np.minimum(robe, hood), np.minimum(skin, hair))
    if not color: return d
    f = noise(P, 5, 4); c = mix(ROBE, ROBE_D, np.clip(0.35 + 0.5 * f, 0, 1)); trim = np.maximum(ss(0.05, 0.02, y), (np.abs(hood) < 0.004) * (hood < robe - 0.004) * ss(0.012, 0.0, np.abs(tube(M, [(0.14, 0.78, 0.0, 0.0), (0.06, 0.69, 0.13, 0.0)], 4)[0] - 0.02))); c = mix(c, TRIM, np.clip(trim, 0, 1) * 0.8)
    belt = ss(0.03, 0.012, np.abs(y - 0.34 - 0.1 * z)) * (np.hypot(x, z + 0.08) < 0.22); c = mix(c, hexc(0x5a3a22), belt)
    m = np.minimum(skin, hair) < np.minimum(robe, hood); lip = ell(Q, (0, -0.058, 0.1), (0.022, 0.007, 0.02)); lid = ell(QM, (0.037, 0.004, 0.092), (0.026, 0.005, 0.02))
    sk = mix(SKIN, hexc(0xa8564a), ss(0.01, 0.0, lip) * 0.8); sk = mix(sk, hexc(0x3a2018), ss(0.006, 0.0, lid) * 0.9); sk = mix(sk, hexc(0xc98070), ss(0.035, 0.01, length(QM - V(0.05, -0.03, 0.08))) * 0.3)
    hc = mix(HAIR, HAIR * 0.35, np.clip(0.5 + 0.5 * np.sin(x * 90 + y * 30 + z * 60), 0, 1)); c = np.where(m[:, None], np.where((hair < skin)[:, None], hc, sk), c)
    return c, np.zeros(len(P))
def candle(P, color):
    """Dicke, halb herabgebrannte Kerze auf einem kleinen Teller; Docht bei y = 0.25."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; r = np.hypot(x, z); a = np.arctan2(x, z)
    dish = np.minimum(np.maximum(r - 0.075, np.abs(y - 0.008) - 0.008), np.hypot(r - 0.075, y - 0.014) - 0.009); top = 0.21 + 0.012 * np.sin(a * 2 + 1)
    w = np.maximum(r - 0.042 - 0.006 * np.clip(np.sin(a * 4) + np.sin(a * 7 + 1), 0, 2) * ss(0.02, 0.2, y), np.maximum(y - top, -y)); w = smax(w, -ell(P, (0, 0.225, 0), (0.033, 0.028, 0.033)), 0.006); w = smin(w, np.maximum(r - 0.055, np.abs(y - 0.02) - 0.012), 0.02)
    wick = cone(P, (0, 0.19, 0), (0.004, 0.25, 0), 0.006, 0.005); d = np.minimum(np.minimum(dish, w), wick)
    if not color: return d
    c = np.where((dish < w)[:, None], mix(GOLD, IRON, 0.35), mix(WAX_D, WAX, ss(0.0, 0.2, y))); c = np.where((wick < w)[:, None] & (y > 0.2)[:, None], hexc(0x1a120c), c)
    return c, ss(0.1, 0.22, y) * (w <= dish) * 0.6
def rbox(P, c, h, r=0.01):
    q = np.abs(P - V(*c)) - (V(*h) - r); return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
def book(P, color):
    """Geschlossenes Buch, 0.5 m hoch."""
    cov = np.maximum(rbox(P, (0, 0, 0), (0.18, 0.25, 0.065), 0.015), -rbox(P, (0.03, 0, 0), (0.18, 0.4, 0.045), 0.002)); pg = rbox(P, (-0.005, 0, 0), (0.162, 0.232, 0.048), 0.006)
    rib = E9(P)
    for yy in (-0.14, 0.0, 0.14): rib = np.minimum(rib, rbox(P, (-0.18, yy, 0), (0.014, 0.018, 0.066), 0.01))
    d = np.minimum(np.minimum(cov, pg), rib)
    if not color: return d
    c = np.where((pg < np.minimum(cov, rib))[:, None], mix(PAPER, PAPER * 0.5, np.clip(0.5 + 0.5 * np.sin(P[:, 2] * 420), 0, 1) * 0.5), hexc(0xffffff) * 0.8); fr = np.abs(np.maximum(np.abs(P[:, 0]) / 0.135, np.abs(P[:, 1]) / 0.2) - 1) < 0.05; c = np.where((fr & (np.abs(P[:, 2]) > 0.055))[:, None], GOLD * 1.2, c)
    return c, (pg >= np.minimum(cov, rib)) * 1.0      # Alpha 1 = Einband (nimmt die Farbe der Instanz an)
def link(P, color):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; qy = np.maximum(np.abs(y) - 0.09, 0); d = np.hypot(np.hypot(x, qy) - 0.085, z) - 0.028
    return d if not color else (mix(IRON, RUST, np.clip(0.3 + noise(P, 4, 2), 0, 1)), np.zeros(len(P)))

# ================================================================================================ Halle
def stone(P, f=1.1, seed=3):
    a, b, idn = cells(P, f, (1, 1, 1), seed); crack = (1 - ss(0, 0.05, b - a)) * ss(0.0, 0.5, noise(P, 0.6, seed + 5)); n = noise(P, 1.2, seed + 1)
    return mix(mix(STONE, STONE_D, np.clip(0.45 + 0.45 * n, 0, 1)), STONE_D * 0.5, crack * 0.8), crack
CANDLES = [(0, 2.42, 0), (0.36, 2.2, 0), (-0.36, 2.2, 0), (0, 2.2, 0.36), (0, 2.2, -0.36)]
def stand(P, color):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; r = np.hypot(x, z); d = cone(P, (0, 0.1, 0), (0, 2.1, 0), 0.05, 0.035); tw = 0.014 * np.sin(np.arctan2(x, z) * 3 + y * 16); d = d + tw
    for i in range(3):
        a = i * 2 * np.pi / 3 + 0.5; s, c = np.sin(a), np.cos(a); d = smin(d, tube(P, [(0, 0.42, 0, 0.045), (s * 0.18, 0.32, c * 0.18, 0.042), (s * 0.4, 0.1, c * 0.4, 0.04), (s * 0.5, 0.05, c * 0.5, 0.055)], 5)[0], 0.03)
    for yy, rr in ((0.45, 0.09), (1.1, 0.075), (1.72, 0.1)): d = smin(d, ell(P, (0, yy, 0), (rr, rr * 0.8, rr)), 0.03)
    wax = E9(P)
    for k, (cx, cy, cz) in enumerate(CANDLES):
        if k: d = smin(d, tube(P, [(0, 1.62, 0, 0.03), (cx * 0.55, 1.5, cz * 0.55, 0.028), (cx, 1.66, cz, 0.026), (cx, 1.84, cz, 0.026)], 6)[0], 0.02)
        q = P - V(cx, 0, cz); rr = np.hypot(q[:, 0], q[:, 2]); y0 = cy - 0.36; d = np.minimum(d, np.maximum(rr - 0.1 - 0.02 * ss(y0, y0 + 0.05, y), np.abs(y - y0 - 0.01) - 0.02))
        a = np.arctan2(q[:, 0], q[:, 2]); wax = np.minimum(wax, np.maximum(rr - 0.05 - 0.009 * np.clip(np.sin(a * 3 + k) + np.sin(a * 5), 0, 2), np.abs(y - (y0 + cy - 0.03) / 2) - (cy - 0.03 - y0) / 2))
        wax = smin(wax, tube(P, [(cx + 0.07, y0 + 0.03, cz, 0.03), (cx + 0.1, y0 - 0.06, cz + 0.02, 0.016), (cx + 0.1, y0 - 0.16, cz + 0.02, 0.006)], 3)[0], 0.03)
    o = np.minimum(d, wax)
    if not color: return o
    w = wax < d; return np.where(w[:, None], mix(WAX_D, WAX, ss(1.8, 2.3, y)), mix(IRON, RUST, np.clip(0.2 + noise(P, 2, 3), 0, 1) * 0.7)), w * 0.4
def pillar(P, color=False):
    """Achteckige Säule mit Kettenband und Buchrelief, 4.9 m hoch."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; a = np.arctan2(x, z); r = np.hypot(x, z); seg = np.pi / 4; aa = (a + seg / 2) % seg - seg / 2; o = r * np.cos(aa); s = r * np.sin(aa)
    w = np.interp(y, [0, 0.35, 0.36, 0.55, 0.62, 3.9, 4.0, 4.25, 4.5, 4.9], [1.12, 1.12, 1.0, 0.98, 0.8, 0.74, 0.86, 0.95, 1.06, 1.06]); d = np.maximum((o - w) * 0.8, np.maximum(y - 4.9, -0.3 - y))
    niche = np.maximum(np.abs(s) - 0.2, np.abs(y - 2.2) - 1.05); arch = np.where(y > 3.05, np.hypot(s, y - 3.05) - 0.2, niche); d = smax(d, -np.maximum(np.minimum(niche, arch), 0.68 - o), 0.03)
    for k in range(7): d = np.minimum(d, np.maximum(np.maximum(np.abs(s + 0.02 * np.sin(k * 2)) - 0.16, np.abs(y - 1.3 - k * 0.27) - 0.05 - 0.02 * (k % 2)), np.abs(o - 0.66) - 0.07))
    band = np.hypot(o - np.interp(y, [0.5, 3.9], [0.83, 0.76]), (y - 3.6 - 0.12 * np.sin(a * 2)) * 0.9) - 0.07; d = np.minimum(d, band * 0.8 + 0.02 * np.sin(a * 24))
    d = d - 0.02 * noise(P, 1.2, 7)
    if not color: return d
    c, cr = stone(P, 1.0, 9); c = mix(c, MOSS, ss(1.4, 0.1, y + 0.4 * noise(P, 0.8, 3)) * 0.7); c = mix(c, IRON, ss(0.02, 0.0, band)); c = mix(c, BOOKS[0] * 1.2, (np.abs(o - 0.66) < 0.09) * (np.abs(y - 2.15) < 1.05) * (np.abs(s) < 0.2) * 0.5)
    return c, np.zeros(len(P))
SEEDS = np.array([[0.1, 0.35, 0], [0.35, 1.75, 0.3], [-0.45, 2.05, -0.25], [0.2, 3.0, -0.4], [-0.25, 3.35, 0.4], [0.05, 4.4, 0]])
def chunk(i):
    def f(P, color):
        if color: c, g = pillar(P, True); e = np.sort(np.stack([length(P - s) for s in SEEDS]), 0); inner = pillar(P) < -0.04; return np.where(inner[:, None], mix(STONE * 1.15, STONE_D, np.clip(0.4 + 0.4 * noise(P, 2, 8), 0, 1)), c), g
        D = np.stack([length(P - s) for s in SEEDS]); own = D[i]; oth = np.min(np.delete(D, i, 0), 0); return np.maximum(pillar(P), (own - oth) * 0.5 + 0.05 * noise(P, 1.6, 12))
    return f
SW, SH, SD = 2.3, 3.0, 0.95     # halbe Breite, Höhe, Tiefe des Regals
def shelf():
    """Bücherregal aus Brettern und Büchern (Quader, scharfe Kanten): steht auf y = 0, Rückwand bei z = 0, offen nach +Z."""
    r = np.random.default_rng(8); vs, ns, cs, fs = [], [], [], []
    def box(c, h, col, tilt=0.0, dark=0.35):
        for ax in range(3):
            for s in (-1, 1):
                u, w = np.eye(3)[(ax + 1) % 3], np.eye(3)[(ax + 2) % 3]; n = np.eye(3)[ax] * s; q = np.array([n * h + (a * u + b * w) * h for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); t = np.array([[np.cos(tilt), -np.sin(tilt), 0], [np.sin(tilt), np.cos(tilt), 0], [0, 0, 1]])
                o = sum(len(v) for v in vs); p = q @ t.T + V(*c); vs.append(p); ns.append(np.tile(t @ n, (4, 1))); k = np.clip(0.72 + 0.28 * p[:, 2] / SD, 0, 1) if ax != 2 else np.full(4, 1.0); m = ss(0.7, 0.0, p[:, 1])
                cs.append(np.c_[mix(col[None] * k[:, None] * r.uniform(0.85, 1.12), MOSS[None] * 0.5, m * dark), np.zeros(4)]); fs.append(np.array([[0, 1, 2], [0, 2, 3]] if s > 0 else [[0, 2, 1], [0, 3, 2]]) + o)
    for i in range(10): box((-SW + 0.23 + i * 0.46, SH / 2, 0.04 + r.uniform(0, 0.015)), V(0.222, SH / 2, 0.04), mix(WOOD, WOOD_D, r.uniform(0.2, 0.7)))
    for s in (-1, 0, 1): box((s * (SW - 0.07), SH / 2, SD / 2), V(0.075, SH / 2, SD / 2), mix(WOOD, WOOD_D, 0.25))
    for k in range(5): box((0, 0.1 + k * 0.7, SD / 2 - 0.01), V(SW - 0.02, 0.05 if k else 0.1, SD / 2 - 0.02), mix(WOOD, WOOD_D, 0.4))
    box((0, SH + 0.02, SD / 2 + 0.02), V(SW + 0.1, 0.07, SD / 2 + 0.06), WOOD * 1.1); box((0, SH + 0.14, SD - 0.05), V(0.8, 0.08, 0.05), WOOD * 1.2); box((0, SH + 0.24, SD - 0.05), V(0.4, 0.05, 0.05), GOLD * 0.7)
    for yy in (0.8, 2.2): box((0, yy, -0.02), V(SW, 0.07, 0.03), mix(WOOD_D, WOOD, 0.3))
    for k in range(4):
        u = -SW + 0.17; tl = 0.0
        while u < SW - 0.26:
            w = r.uniform(0.08, 0.17)
            if abs(u + w / 2) < 0.16: u = 0.1; continue
            if r.random() < 0.14: u += w * 1.4; tl = r.uniform(0.08, 0.2) if r.random() < 0.6 else 0; continue
            h = r.uniform(0.38, 0.55); dp = r.uniform(0.5, 0.72); col = BOOKS[r.integers(len(BOOKS))]; c = V(u + w / 2 + tl * h * 0.4, 0.16 + k * 0.7 + h / 2, 0.1 + dp / 2)
            box(c, V(w / 2 - 0.004, h / 2, dp / 2), col * 1.1, tl, 0.2)
            for q in (0.28, 0.72): box(c + V(-np.sin(tl) * (q - 0.5) * h, (q - 0.5) * h, 0.004), V(w / 2 - 0.002, 0.012, dp / 2), GOLD * 0.8, tl, 0.1)
            u += w + tl * 0.3; tl *= 0.5
    return np.concatenate(vs), np.concatenate(ns), np.clip(np.concatenate(cs), 0, 1), np.concatenate(fs)
def podest():
    """Rundes Podest aus Quadern, 0.95 m hoch, zwei Stufen. Das Siegel obenauf malt das Spiel."""
    r = np.random.default_rng(3); vs, ns, cs, fs = [], [], [], []
    def quad(q, col):
        n = np.cross(q[1] - q[0], q[2] - q[0]); n /= length(n); o = sum(len(v) for v in vs); vs.append(q); ns.append(np.tile(n, (4, 1))); m = ss(0.65, -0.05, q[:, 1]) * 0.7; cs.append(np.c_[mix(np.tile(col, (4, 1)), MOSS * 0.8, m), np.zeros(4)]); fs.append(np.array([[0, 1, 2], [0, 2, 3]]) + o)
    P3 = lambda a, rr, y: V(np.sin(a) * rr, y, np.cos(a) * rr)
    for ri, ro, y0, y1, n, off in ((0, 2.6, -0.3, 0.3, 14, 0), (0, 2.27, 0.3, 0.62, 12, 0.2), (0, 1.95, 0.62, 0.95, 10, 0.1)):
        for i in range(n):
            g = 0.012; a0, a1 = off + i * 2 * np.pi / n + g / ro, off + (i + 1) * 2 * np.pi / n - g / ro; col = mix(STONE, STONE_D, r.uniform(0.1, 0.6)); rr = ro * r.uniform(0.985, 1.0); yt = y1 + r.uniform(-0.012, 0.008); bv = 0.05
            for k in range(3):
                u, w = a0 + (a1 - a0) * k / 3, a0 + (a1 - a0) * (k + 1) / 3
                quad(np.array([P3(u, rr, y0), P3(w, rr, y0), P3(w, rr, yt - bv), P3(u, rr, yt - bv)]), col); quad(np.array([P3(u, rr, yt - bv), P3(w, rr, yt - bv), P3(w, rr - bv, yt), P3(u, rr - bv, yt)]), col * 1.25); quad(np.array([P3(u, rr - bv, yt), P3(w, rr - bv, yt), P3(w, 0.02, yt), P3(u, 0.02, yt)]), col)
            for u, sg in ((a0, 1), (a1, -1)):
                q = np.array([P3(u, rr - 0.6, y0), P3(u, rr, y0), P3(u, rr, yt - bv), P3(u, rr - 0.6, yt)]); quad(q if sg > 0 else q[::-1], col * 0.3)
    return np.concatenate(vs), np.concatenate(ns), np.clip(np.concatenate(cs), 0, 1), np.concatenate(fs)

PARTS = {
    'fist': Part(fist, (-1.7, -0.6, -1.7), (1.7, 3.8, 1.7), 0.085),
    'sleeper': Part(sleeper, (-0.62, -0.02, -0.66), (0.62, 1.14, 0.62), 0.0175),
    'candle': Part(candle, (-0.1, -0.02, -0.1), (0.1, 0.27, 0.1), 0.011),
    'book': Part(book, (-0.22, -0.28, -0.1), (0.22, 0.28, 0.1), 0.02),
    'link': Part(link, (-0.14, -0.22, -0.05), (0.14, 0.22, 0.05), 0.029),
    'stand': Part(stand, (-0.62, -0.02, -0.62), (0.62, 2.5, 0.62), 0.024),
}
LO = [(-1.25, -0.3, -1.25), (-1.0, 0.6, -1.0), (-1.1, 0.8, -1.1), (-1.0, 1.8, -1.1), (-1.1, 2.0, -1.0), (-1.2, 3.2, -1.2)]; HI = [(1.25, 2.0, 1.25), (1.1, 3.2, 1.1), (1.0, 3.6, 1.0), (1.1, 4.4, 1.0), (1.0, 4.6, 1.1), (1.2, 5.0, 1.2)]
for i in range(6): PARTS[f'pillar_{i}'] = Part(chunk(i), LO[i], HI[i], 0.062)

if __name__ == '__main__':
    M = {}; only = sys.argv[1:]
    if not only or 'water' in only: M['water'] = water(); print('water', len(M['water'][0]), 'Ecken', len(M['water'][3]), 'Dreiecke', flush=True)
    for k, p in PARTS.items():
        if only and k not in only: continue
        M[k] = solid(p) if k == 'fist' else p.mesh(); print(k, len(M[k][0]), 'Ecken', len(M[k][3]), 'Dreiecke', flush=True)
    for k, fn in (('shelf', shelf), ('podest', podest)):
        if not only or k in only: M[k] = fn(); print(k, len(M[k][0]), 'Ecken', flush=True)
    write_glb(M, OUT if not only else 'nereth_test.glb'); print(os.path.getsize(OUT if not only else 'nereth_test.glb') // 1024, 'KB')
