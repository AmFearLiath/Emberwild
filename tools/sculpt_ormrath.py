"""Formt die Teile des Bosses Ormrath (src/bosses/ormrath*) als Skulptur aus Distanzfeldern und schreibt
assets/models/rigs/ormrath.glb.

Teile (Vorwärts = +Z, oben = +Y, Meter): skull, jawL (rechter Kiefer = gespiegelt im Spiel), ring_a, ring_b (Panzerringe des
Leibs), ring_c (schlanker Schweifring), stinger (Schweifklinge), shard (Kristall), rib (Rippe für die Arena), chunk (Erdbrocken).
Farbe je Ecke in COLOR_0 (linear), Leuchten in COLOR_0.a (0 = Panzer, 1 = Kristall / Auge / Schlund).

Aufruf:  python tools/sculpt_ormrath.py [--preview ordner]
"""
import json, struct, sys
import numpy as np
from skimage import measure

OUT = 'assets/models/rigs/ormrath.glb'
V = lambda *a: np.array(a, np.float64)

# ---------------------------------------------------------------- Distanzfelder (P: (n, 3))
def length(v): return np.sqrt((v * v).sum(-1))
def ell(P, c, r):
    q = (P - V(*c)) / V(*r); k = length(q)
    return (k - 1) * min(r) * np.clip(0.6 + 0.4 * k, 0.6, 1)
def cone(P, a, b, ra, rb):
    a, b = V(*a), V(*b); ab = b - a
    t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    return length(P - a - t[:, None] * ab) - (ra + (rb - ra) * t)
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def spline(pts, n=14):
    """Catmull-Rom durch [(x, y, z, r)]."""
    p = np.array(pts, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, c, d = p[i - 1:i + 3]
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(p[-2]); out = np.array(out); out[:, 3] = np.maximum(out[:, 3], 0.012)
    return out
def tube(P, pts, n=8, k=0.0, flat=None):
    """Schlauch entlang einer Kurve. Gibt (Abstand, Lauf 0..1) zurück."""
    s = spline(pts, n); best = np.full(len(P), 1e9); run = np.zeros(len(P))
    L = np.concatenate([[0], np.cumsum(length(np.diff(s[:, :3], axis=0)))])
    for i in range(len(s) - 1):
        a, b = s[i], s[i + 1]; ab = b[:3] - a[:3]
        t = np.clip(((P - a[:3]) @ ab) / max(1e-9, ab @ ab), 0, 1)
        d = length(P - a[:3] - t[:, None] * ab) - (a[3] + (b[3] - a[3]) * t)
        m = d < best; best = np.where(m, d, best); run = np.where(m, (L[i] + t * (L[i + 1] - L[i])) / L[-1], run)
    return best, run
def crystal(P, base, tip, r, sides=6, rot=0.0, taper=0.72):
    """Sechseckiger Kristall mit Spitze."""
    b, t = V(*base), V(*tip); ax = t - b; h = length(ax); ax = ax / h
    u = np.cross(ax, V(0.31, 0.9, 0.27)); u /= length(u); w = np.cross(ax, u)
    q = P - b; y = q @ ax; a = np.arctan2(q @ w, q @ u) + rot; rr = np.sqrt((q @ u) ** 2 + (q @ w) ** 2)
    seg = 2 * np.pi / sides; aa = (a + seg / 2) % seg - seg / 2
    x = rr * np.cos(aa)
    wall = x - r * (0.62 + 0.38 * np.clip(y / (h * taper), 0, 1))
    top = (x * 0.85 + (y - h) * (r / (h * (1 - taper))) * 0.85) / np.sqrt(0.72 + 0.72 * (r / (h * (1 - taper))) ** 2) * 1.0
    return np.maximum(np.maximum(wall, top), -y - 0.15)

# ---------------------------------------------------------------- Zellrauschen für Schuppen
rng = np.random.default_rng(7)
def cells(P, freq, stretch=(1, 1, 1), seed=0):
    """F1, F2, Kennzahl der nächsten Zelle."""
    from scipy.spatial import cKDTree
    Q = P * V(*stretch) * freq
    lo, hi = Q.min(0) - 2, Q.max(0) + 2
    r = np.random.default_rng(seed)
    g = np.stack(np.meshgrid(*[np.arange(np.floor(a), np.ceil(b) + 1) for a, b in zip(lo, hi)], indexing='ij'), -1).reshape(-1, 3)
    pts = g + r.random(g.shape) * 0.85
    d, i = cKDTree(pts).query(Q, k=2)
    return d[:, 0], d[:, 1], r.random(len(pts))[i[:, 0]]
def noise(P, f, seed=0):
    r = np.random.default_rng(seed); s = np.zeros(len(P)); w = 0
    for o in range(4):
        for _ in range(3):
            k = r.normal(size=3); k *= f * 2 ** o / length(k); s += np.sin(P @ k * 2 * np.pi + r.random() * 6.28) * 0.5 ** o; w += 0.5 ** o
    return s / w * 1.6

ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * (t[:, None] if np.ndim(t) else t)
def hexc(h):
    c = np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

# Farben
SLATE, SLATE2, BRONZE, BONE, BONE_D, FLESH, BELLY, CRYS, MAW, EYE = [hexc(h) for h in (
    0x3c4a56, 0x7c8fa0, 0x9a7642, 0xd9c9a4, 0x4a3a2a, 0x5a2320, 0x8a7a66, 0x4fe6e0, 0xff7a2a, 0xffc04a)]

class Part:
    """Sammelt Teilfelder mit Farbe und Leuchten; das nächste Feld bestimmt die Farbe."""
    def __init__(s, fn, lo, hi, cell): s.fn, s.lo, s.hi, s.cell = fn, V(*lo), V(*hi), cell
    def dist(s, P): return s.fn(P, False)
    def mesh(s):
        ax = [np.arange(a, b + s.cell, s.cell) for a, b in zip(s.lo, s.hi)]
        G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
        D = np.concatenate([s.dist(G[i:i + 400000]) for i in range(0, len(G), 400000)]).reshape([len(a) for a in ax])
        v, f, _, _ = measure.marching_cubes(D, 0.0, spacing=(s.cell,) * 3)
        v = v + s.lo
        # Ecken gleichmäßiger verteilen, dann auf die Fläche zurückziehen: rundere Formen bei wenigen Dreiecken
        for _ in range(5):
            acc = np.zeros_like(v); cnt = np.zeros(len(v))
            for a, b in ((0, 1), (1, 2), (2, 0)):
                np.add.at(acc, f[:, a], v[f[:, b]]); np.add.at(acc, f[:, b], v[f[:, a]]); np.add.at(cnt, f[:, a], 1); np.add.at(cnt, f[:, b], 1)
            v = v * 0.45 + acc / np.maximum(cnt, 1)[:, None] * 0.55
            for _ in range(2):
                n = s.grad(v); v = v - n * np.clip(s.dist(v), -s.cell, s.cell)[:, None] * 0.9
        # entartete Dreiecke entfernen
        ar = length(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])); f = f[ar > 1e-6]
        n = s.grad(v, 0.02)
        fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
        if (fn * n[f[:, 0]]).sum() < 0: f = f[:, ::-1]
        col, glow = s.fn(v, True)
        ao = np.ones(len(v))
        for h, w in ((0.08, 0.9), (0.2, 0.8), (0.45, 0.6), (0.9, 0.4)):
            ao *= 1 - w * np.clip(1 - s.dist(v + n * h) / h, 0, 1) * 0.75
        ao = np.clip(ao, 0.12, 1)
        col = col * np.where(glow > 0.5, 1, ao)[:, None]
        return v, n, np.clip(np.c_[col, glow], 0, 1), f
    def grad(s, v, e=0.012):
        g = np.stack([s.dist(v + d) - s.dist(v - d) for d in np.eye(3) * e], -1)
        return g / np.maximum(length(g), 1e-9)[:, None]

def skin(P, base, f1=3.0, st=(1, 1, 0.62), seed=3, amt=0.055):
    """Schuppenplatten: Beule je Zelle, Fugen dazwischen. Gibt (Feld, Fuge 0..1, Kennzahl)."""
    a, b, idn = cells(P, f1, st, seed); seam = 1 - ss(0.0, 0.22, b - a)
    return base - amt * (ss(0.0, 0.4, b - a) - 0.6) - 0.006 * noise(P, 1.6, 5), seam, idn

def prof(z, zs, vs): return np.interp(z, zs, vs)

# ---------------------------------------------------------------- Schädel
def skull(P, color):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; M = np.c_[x, y, z]
    Z = [-1.3, -0.6, 0.0, 0.8, 1.5, 2.3, 3.2, 4.0, 4.6, 4.95]
    w = prof(z, Z, [0.95, 1.3, 1.62, 1.72, 1.36, 1.02, 0.86, 0.74, 0.52, 0.12])
    h = prof(z, Z, [0.9, 1.15, 1.32, 1.3, 1.1, 0.8, 0.62, 0.55, 0.42, 0.1])
    cy = prof(z, Z, [0.0, 0.05, 0.12, 0.2, 0.22, 0.14, 0.02, -0.08, -0.2, -0.3])
    e = 2.5
    q = ((x / w) ** e + (np.abs(y - cy) / h) ** e) ** (1 / e)
    body = (q - 1) * np.minimum(w, h) * 0.72
    body = np.maximum(body, np.maximum(z - 4.97, -1.3 - z))
    # Brauenwulst, Wangenknochen, Nasengrat
    brow, _ = tube(M, [(0.42, 0.95, 2.75, 0.1), (0.85, 1.22, 2.0, 0.26), (1.36, 1.3, 1.05, 0.4), (1.5, 1.2, 0.1, 0.42), (1.2, 1.15, -0.8, 0.3)], 6)
    cheek, _ = tube(M, [(0.8, -0.02, 3.0, 0.14), (1.2, 0.02, 1.9, 0.28), (1.72, 0.0, 0.7, 0.42), (1.75, -0.1, -0.4, 0.3)], 6)
    nose, _ = tube(M, [(0.0, 1.35, 1.0, 0.22), (0.0, 1.05, 2.2, 0.17), (0.0, 0.66, 3.4, 0.14), (0.0, 0.42, 4.35, 0.2)], 6)
    body = smin(body, brow, 0.22); body = smin(body, cheek, 0.3); body = smin(body, nose, 0.2)
    # Oberlippe zieht sich als Schnabel nach unten
    beak = cone(M, (0.0, -0.12, 4.5), (0.0, -0.95, 4.95), 0.3, 0.05); body = smin(body, beak, 0.2)
    # Maul von unten ausschneiden: Gaumen und Schlund
    roof = prof(z, [-1.3, 0.2, 0.9, 2.5, 4.2, 5], [-0.75, -0.6, -0.2, -0.12, -0.2, -0.25])
    cut = np.maximum(y - roof, x - prof(z, [-0.4, 0.4, 1.6, 3.2, 4.4], [0.5, 1.15, 1.0, 0.66, 0.3]))
    cut = np.maximum(cut, 0.1 - z); flatcut = np.maximum(y + 0.42, 0.55 - z)
    body = smax(body, -cut, 0.1); body = smax(body, -flatcut, 0.06)
    throat, _ = tube(M, [(0, -0.2, 2.2, 0.5), (0, -0.35, 1.2, 0.72), (0, -0.4, 0.2, 0.62), (0, -0.3, -0.9, 0.5)], 6)
    body = smax(body, -throat, 0.12)
    # Augenhöhlen (zwei je Seite) und Nüstern
    e1, e2 = V(1.2, 0.62, 1.95), V(1.6, 0.5, 1.05)
    sock = np.minimum(ell(M, e1, (0.3, 0.2, 0.4)), ell(M, e2, (0.26, 0.17, 0.33)))
    body = smax(body, -sock, 0.08)
    nos, _ = tube(M, [(0.34, 0.42, 4.45, 0.05), (0.5, 0.3, 4.1, 0.1), (0.62, 0.16, 3.75, 0.04)], 5)
    body = smax(body, -nos, 0.06)
    hide, seam, idn = skin(P, body, 1.55, (1, 1, 0.62), 3, 0.06)
    inside = ss(0.12, 0.0, np.minimum(np.abs(cut), np.abs(throat))) * (y < 0.1)
    hide = np.where(inside > 0.5, body, hide)
    # Hörner
    H = [tube(M, [(0.95, 1.1, 0.1, 0.5), (1.6, 1.75, -0.8, 0.44), (2.35, 2.25, -2.0, 0.34), (2.75, 2.75, -3.3, 0.2), (2.6, 3.5, -4.5, 0.02)], 8),
         tube(M, [(1.45, 0.55, -0.1, 0.36), (2.2, 0.75, -0.9, 0.28), (2.85, 0.75, -1.9, 0.18), (3.2, 1.1, -2.9, 0.02)], 7),
         tube(M, [(1.6, -0.1, 0.35, 0.3), (2.15, -0.45, -0.25, 0.21), (2.5, -0.95, -1.15, 0.02)], 6),
         tube(M, [(0.42, 1.35, -0.2, 0.24), (0.7, 1.95, -1.0, 0.17), (0.85, 2.35, -1.9, 0.015)], 6)]
    horn = np.full(len(P), 1e9); run = np.zeros(len(P))
    for d, t in H:
        d = d - 0.02 * np.sin(t * 70) * (1 - t); m = d < horn; horn = np.where(m, d, horn); run = np.where(m, t, run)
    # Zähne am Oberkiefer
    teeth = np.full(len(P), 1e9)
    for i, tz in enumerate(np.linspace(1.3, 4.35, 9)):
        tx = prof(tz, [1.3, 2.5, 3.6, 4.35], [1.08, 0.84, 0.66, 0.4]); L = [0.42, 0.55, 0.38, 0.7, 0.45, 0.95, 0.5, 0.75, 0.6][i]
        teeth = np.minimum(teeth, tube(M, [(tx, -0.3, tz, 0.13 + L * 0.05), (tx + 0.06, -0.42 - L * 0.5, tz + 0.06, 0.08 + L * 0.03), (tx - 0.03, -0.42 - L, tz - 0.08, 0.012)], 3)[0])
    # Kristallkamm: wächst aus Scheitel und Nacken
    cr = np.full(len(P), 1e9)
    for a, b, r in [((0, 1.2, 1.5), (0, 2.1, 1.1), 0.16), ((0, 1.3, 0.85), (0, 2.7, 0.2), 0.24), ((0, 1.3, 0.05), (0, 3.1, -0.95), 0.3), ((0.4, 1.2, 0.5), (0.72, 2.15, 0.0), 0.15), ((0, 1.1, -0.65), (0, 2.6, -1.9), 0.24)]:
        cr = np.minimum(cr, crystal(M, a, b, r))
    eyes = np.minimum(ell(M, e1 + V(-0.1, -0.02, 0), (0.2, 0.14, 0.27)), ell(M, e2 + V(-0.1, -0.02, 0), (0.17, 0.12, 0.23)))
    d = smin(hide, horn, 0.09); d = np.minimum(np.minimum(d, teeth), np.minimum(cr, eyes))
    if not color: return d
    top = ss(-0.6, 1.5, y); shade = 0.75 + 0.5 * idn
    c = mix(SLATE, SLATE2, np.clip(top * 0.7 + 0.25 * noise(P, 0.8, 9), 0, 1)) * shade[:, None]
    c = mix(c, BRONZE, ss(0.25, 0.0, np.minimum(np.abs(brow), np.abs(nose))) * 0.4)
    c = mix(c, SLATE * 0.35, seam * 0.6)
    g = seam * ss(0.15, 0.9, noise(P, 0.5, 21) + 0.35 * ss(1.0, -1.0, z)) * 0.55
    maw = (inside > 0.35) & (z > -0.2)
    c = np.where(maw[:, None], mix(FLESH * 0.7, MAW, ss(2.4, 0.6, z)), c); g = np.where(maw, ss(2.8, 0.3, z) * 0.9, g)
    hm = ss(0.06, -0.03, horn - hide)
    c = mix(c, mix(BONE_D, BONE, ss(0.15, 1.0, run) ** 1.2) * (0.85 + 0.15 * np.sin(run * 70))[:, None], hm); g = g * (1 - hm)
    t = teeth <= np.minimum(hide, horn); c = np.where(t[:, None], mix(BONE_D, BONE * 1.1, ss(-0.4, -0.75, y)), c); g = np.where(t, 0, g)
    k = cr <= np.minimum(hide, horn) + 0.005; c = np.where(k[:, None], CRYS, c); g = np.where(k, 1.0, g)
    k = eyes <= np.minimum(hide, horn) + 0.005; c = np.where(k[:, None], EYE, c); g = np.where(k, 1.0, g)
    return c, g

# ---------------------------------------------------------------- gespaltener Unterkiefer (links, x > 0); Gelenk = Ursprung
JH = V(1.2, -0.42, 0.5)
def jaw(P0, color):
    P = P0 + JH
    arm, run = tube(P, [(1.22, -0.42, 0.3, 0.46), (1.22, -0.8, 1.2, 0.46), (0.92, -0.98, 2.3, 0.4), (0.6, -0.92, 3.4, 0.31), (0.3, -0.72, 4.35, 0.22), (0.16, -0.36, 4.85, 0.03)], 7)
    flat = (P[:, 1] + 0.62 + 0.1 * P[:, 2] * 0); body = smax(arm, flat - 0.12, 0.12)
    ridge, _ = tube(P, [(1.5, -0.62, 0.2, 0.22), (1.55, -1.1, 1.2, 0.24), (1.2, -1.32, 2.3, 0.2), (0.8, -1.22, 3.3, 0.12)], 6)
    body = smin(body, ridge, 0.2)
    inner = cone(P, (0.75, -0.62, 1.2), (0.4, -0.6, 3.4), 0.42, 0.2); body = smax(body, -inner, 0.12)
    hide, seam, idn = skin(P, body, 1.8, (1, 1, 0.6), 11, 0.05)
    spk = np.full(len(P), 1e9)
    for a, b, r in [((1.6, -0.95, 0.4), (2.25, -1.35, -0.6), 0.22), ((1.5, -1.2, 1.4), (1.95, -1.85, 0.7), 0.19), ((1.15, -1.3, 2.4), (1.4, -1.9, 1.9), 0.15)]:
        spk = np.minimum(spk, cone(P, a, b, r, 0.01))
    teeth = np.full(len(P), 1e9)
    for i, tz in enumerate(np.linspace(1.35, 4.3, 9)):
        tx = prof(tz, [1.3, 2.4, 3.4, 4.35], [1.12, 0.9, 0.6, 0.3]); L = [0.35, 0.5, 0.65, 0.4, 0.8, 0.45, 0.6, 0.9, 0.5][i]
        teeth = np.minimum(teeth, tube(P, [(tx, -0.66, tz, 0.12 + L * 0.05), (tx + 0.07, -0.55 + L * 0.5, tz + 0.02, 0.07 + L * 0.03), (tx - 0.02, -0.55 + L, tz - 0.1, 0.012)], 3)[0])
    d = np.minimum(smin(hide, spk, 0.08), teeth)
    if not color: return d
    c = mix(SLATE, SLATE2, np.clip(0.3 + 0.3 * noise(P, 0.8, 9), 0, 1)) * (0.75 + 0.5 * idn)[:, None]
    c = mix(c, SLATE * 0.35, seam * 0.6); g = seam * ss(0.2, 0.9, noise(P, 0.5, 22)) * 0.5
    m = np.abs(inner) < 0.1; c = np.where(m[:, None], mix(FLESH * 0.7, MAW, ss(3.0, 1.0, P[:, 2]) * 0.8), c); g = np.where(m, ss(3.2, 0.9, P[:, 2]) * 0.6, g)
    hm = ss(0.06, -0.03, spk - hide); c = mix(c, BONE * 0.75, hm); g = g * (1 - hm)
    t = teeth <= np.minimum(hide, spk); c = np.where(t[:, None], mix(BONE_D, BONE * 1.1, ss(-0.5, -0.15, P[:, 1])), c); g = np.where(t, 0, g)
    return c, g

# ---------------------------------------------------------------- Panzerring (Abstand der Ringe im Spiel ~0.95 m bei Größe 1)
def ring(kind):
    def fn(P, color):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; M = np.c_[x, y, z]
        r = np.sqrt(x * x + y * y); a = np.arctan2(x, y)                     # 0 = Rücken, pi = Bauch
        back = ss(0.75, -0.95, z)                                            # hinten weiter: Platten überlappen nach hinten
        R = 1.0 + 0.34 * back - 0.1 * ss(0.4, 0.8, z)
        groove = np.minimum(np.abs(a - 0.62), np.abs(a - 1.5))
        plate = r - R - 0.1 * np.cos(np.clip(a * 1.0, 0, 3.14)) + 0.12 * ss(0.12, 0.0, groove)
        plate = np.maximum(plate, np.maximum(z - 0.78, -0.86 - z - 0.16 * np.cos(a * 5.1)))
        plate = np.maximum(plate, (a - 2.05) * 1.1)
        belly = r - 1.0 + 0.07 * np.cos(z * 2 * np.pi / 0.475); belly = np.maximum(belly, np.abs(z) - 0.8)
        body = smin(plate, belly, 0.06)
        hide, seam, idn = skin(P, body, 1.5, (1, 1, 0.8), 31, 0.035)
        hide = np.where(a > 2.05, body, hide)
        if kind == 'c': sp = [((0, 1.2, 0.2), (0, 1.95, -0.95), 0.2), ((1.2, 0.1, 0.1), (1.75, 0.15, -0.8), 0.16)]
        else: sp = [((0, 1.25, 0.25), (0, 2.15, -0.9), 0.27), ((1.05, 0.85, 0.1), (1.6, 1.25, -0.95), 0.22), ((1.3, -0.2, 0.1), (2.1, -0.35, -0.85), 0.24)]
        spk = np.full(len(P), 1e9); ty = np.zeros(len(P))
        for q, t, rr in sp:
            m3 = tuple((np.array(q) * 0.45 + np.array(t) * 0.55) + np.array([0.02, 0.1, -0.02]))
            dd, rn = tube(M, [(*q, rr), (*m3, rr * 0.62), (*t, 0.012)], 5); m = dd < spk; spk = np.where(m, dd, spk); ty = np.where(m, rn, ty)
        d = smin(hide, spk, 0.1)
        cr = np.full(len(P), 1e9)
        if kind == 'b':
            for q, t, rr in [((0.5, 1.12, 0.15), (0.95, 2.2, -0.35), 0.2), ((0.72, 1.0, 0.35), (1.45, 1.75, 0.25), 0.13), ((0.35, 1.15, -0.2), (0.5, 1.85, -0.85), 0.13), ((1.15, 0.5, 0.1), (1.95, 0.85, -0.25), 0.14)]:
                cr = np.minimum(cr, crystal(M, q, t, rr))
            d = np.minimum(d, cr)
        if not color: return d
        c = mix(SLATE, SLATE2, np.clip(0.35 + 0.3 * noise(P, 0.6, 9) + 0.35 * back, 0, 1)) * (0.75 + 0.5 * idn)[:, None]
        edge = ss(-0.55, -0.85, z) * (a < 2.05); c = mix(c, BRONZE * 1.1, edge * 0.55)
        c = mix(c, SLATE * 0.3, seam * 0.6)
        bl = ss(1.95, 2.15, a); c = mix(c, BELLY * (0.75 + 0.25 * np.cos(z * 2 * np.pi / 0.475))[:, None], bl)
        g = ss(0.1, 0.02, groove) * ss(0.78, 0.3, np.abs(z)) * 0.85 * (1 - bl); c = mix(c, CRYS * 0.6, g)
        hm = ss(0.06, -0.03, spk - hide); c = mix(c, mix(BONE_D, BONE, ss(0.1, 1, ty)), hm); g = g * (1 - hm)
        k = cr <= np.minimum(hide, spk) + 0.005; c = np.where(k[:, None], CRYS, c); g = np.where(k, 1.0, g)
        return c, g
    return fn

# ---------------------------------------------------------------- Schweifklinge (Ansatz im Ursprung, Klinge nach −Z)
def stinger(P, color):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; M = np.c_[x, y, z]
    bulb = ell(M, (0, 0, -0.5), (0.62, 0.66, 1.0)); neck = cone(M, (0, 0, 0.5), (0, 0, -0.4), 0.4, 0.5)
    body = smin(bulb, neck, 0.2); hide, seam, idn = skin(P, body, 3.0, (1, 1, 0.7), 41, 0.05)
    spk = np.full(len(P), 1e9); rn = np.zeros(len(P))
    for pts in ([(0.35, 0.35, -0.5, 0.2), (0.95, 0.75, -1.3, 0.13), (0.85, 1.0, -2.2, 0.012)], [(0.5, -0.1, -0.6, 0.2), (1.1, -0.25, -1.5, 0.12), (0.95, -0.2, -2.4, 0.012)]):
        d, t = tube(M, pts, 6); m = d < spk; spk = np.where(m, d, spk); rn = np.where(m, t, rn)
    # Sichelklinge aus Kristall: flacher Bogen
    bx = M.copy(); bx[:, 0] *= 3.4
    blade, bt = tube(bx, [(0, 0.2, -0.9, 0.42), (0, 0.75, -2.1, 0.5), (0, 0.65, -3.4, 0.4), (0, -0.35, -4.6, 0.02)], 9); blade = blade * 0.4
    d = np.minimum(smin(hide, spk, 0.1), blade)
    if not color: return d
    c = mix(SLATE, SLATE2, np.clip(0.4 + 0.3 * noise(P, 0.8, 9), 0, 1)) * (0.75 + 0.5 * idn)[:, None]; c = mix(c, SLATE * 0.3, seam * 0.6); g = seam * 0.3
    hm = ss(0.06, -0.03, spk - hide); c = mix(c, mix(BONE_D, BONE, ss(0.1, 1, rn)), hm); g = g * (1 - hm)
    k = blade <= np.minimum(hide, spk) + 0.005; c = np.where(k[:, None], CRYS, c); g = np.where(k, 0.75 + 0.25 * bt, g)
    return c, g

def shard(P, color):
    d = np.full(len(P), 1e9)
    for a, b, r in [((0, 0, 0), (0.12, 2.5, 0.05), 0.42), ((0.35, 0, 0.1), (0.95, 1.5, 0.3), 0.24), ((-0.3, 0, 0.2), (-0.8, 1.25, 0.55), 0.22), ((-0.05, 0, -0.35), (-0.25, 1.65, -0.85), 0.24)]:
        d = np.minimum(d, crystal(P, a, b, r))
    if not color: return d
    return np.tile(CRYS, (len(P), 1)) * (0.55 + 0.45 * ss(0, 2.4, P[:, 1]))[:, None], 0.55 + 0.45 * ss(0, 2.2, P[:, 1])

def rib(P, color):
    """Rippe des älteren Wurms: steht bei y = 0, biegt sich nach innen (−X) über den Weg."""
    d, t = tube(P, [(0, -0.4, 0, 0.5), (0.95, 1.7, 0.1, 0.44), (1.05, 4.0, 0.2, 0.38), (0.15, 6.0, 0.2, 0.29), (-1.7, 7.4, 0.1, 0.19), (-3.7, 7.7, -0.1, 0.03)], 9)
    g = P[:, 2]; d = d + 0.05 * np.exp(-(g / 0.09) ** 2) + 0.03 * noise(P, 0.9, 3)
    if not color: return d
    c = mix(BONE * 0.8, BONE_D * 1.5, np.clip(0.35 + 0.5 * noise(P, 0.7, 8) + 0.5 * ss(1.6, 0, P[:, 1]), 0, 1))
    return mix(c, hexc(0x3f4a2c), ss(0.35, 0.8, noise(P, 0.35, 12)) * 0.55), np.zeros(len(P))

def chunk(P, color):
    d = ell(P, (0, 0, 0), (0.5, 0.42, 0.55)); a, b, idn = cells(P, 2.4, (1, 1, 1), 77)
    d = d + 0.16 * (a - 0.45) + 0.04 * noise(P, 2, 3)
    if not color: return d
    return mix(hexc(0x4a3a2b), hexc(0x7a6650), np.clip(0.4 + 0.5 * noise(P, 1.2, 4), 0, 1)), np.zeros(len(P))

PARTS = {
    'skull': Part(skull, (-3.6, -1.9, -4.9), (3.6, 3.9, 5.3), 0.098),
    'jawL': Part(jaw, (-1.5, -1.9, -1.6), (1.5, 1.2, 4.6), 0.075),
    'ring_a': Part(ring('a'), (-2.4, -1.4, -1.35), (2.4, 2.4, 1.1), 0.125),
    'ring_b': Part(ring('b'), (-2.4, -1.4, -1.35), (2.4, 2.5, 1.1), 0.12),
    'ring_c': Part(ring('c'), (-2.0, -1.4, -1.35), (2.0, 2.2, 1.1), 0.15),
    'stinger': Part(stinger, (-1.5, -1.2, -5.0), (1.5, 1.6, 1.0), 0.085),
    'shard': Part(shard, (-1.5, -0.3, -1.5), (1.6, 2.8, 1.3), 0.09),
    'rib': Part(rib, (-4.2, -1.0, -0.9), (1.9, 8.2, 1.0), 0.15),
    'chunk': Part(chunk, (-0.8, -0.8, -0.8), (0.8, 0.8, 0.8), 0.14),
}

def write_glb(meshes, path):
    buf = bytearray(); views, acc, ms, nodes = [], [], [], []
    def add(a, target, ctype, typ, norm=False, mm=False):
        while len(buf) % 4: buf.append(0)
        b = a.tobytes(); views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b), 'target': target}); buf.extend(b)
        o = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(a) if typ != 'SCALAR' else a.size, 'type': typ}
        if norm: o['normalized'] = True
        if mm: o['min'] = a.min(0).tolist(); o['max'] = a.max(0).tolist()
        acc.append(o); return len(acc) - 1
    for name, (v, n, c, f) in meshes.items():
        p = add(v.astype('<f4'), 34962, 5126, 'VEC3', mm=True)
        nn = add(np.c_[np.round(n * 127), np.zeros(len(n))].astype('i1'), 34962, 5120, 'VEC3', True); views[-1]['byteStride'] = 4
        cc = add(np.round(c * 65535).astype('<u2'), 34962, 5123, 'VEC4', True)
        i = add(f.astype('<u2' if len(v) < 65536 else '<u4').reshape(-1), 34963, 5123 if len(v) < 65536 else 5125, 'SCALAR')
        ms.append({'name': name, 'primitives': [{'attributes': {'POSITION': p, 'NORMAL': nn, 'COLOR_0': cc}, 'indices': i, 'material': 0}]})
        nodes.append({'name': name, 'mesh': len(ms) - 1})
    while len(buf) % 4: buf.append(0)
    g = {'asset': {'version': '2.0', 'generator': 'sculpt_ormrath.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': ms,
         'materials': [{'name': 'ormrath', 'pbrMetallicRoughness': {'roughnessFactor': 0.6, 'metallicFactor': 0.1}}], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    with open(path, 'wb') as fh:
        fh.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(buf)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))

if __name__ == '__main__':
    M = {}
    for k, p in PARTS.items():
        M[k] = p.mesh(); print(k, len(M[k][0]), 'Ecken', len(M[k][3]), 'Dreiecke', flush=True)
    write_glb(M, OUT)
    import os; print(OUT, os.path.getsize(OUT) // 1024, 'KB')
    # Feinzeichnung des Panzers: kachelbare Höhenkarte (Risse, Poren), im Spiel von drei Seiten aufgelegt
    from scipy.spatial import cKDTree
    from PIL import Image
    S = 512; r = np.random.default_rng(5); yy, xx = np.mgrid[0:S, 0:S]
    k = np.sqrt((np.fft.fftfreq(S)[None] * S) ** 2 + (np.fft.fftfreq(S)[:, None] * S) ** 2)
    def band(a, s):
        q = np.fft.ifft2(np.fft.fft2(r.normal(size=(S, S))) * np.where(k > 0, np.maximum(k, 1) ** -a, 0) * (k < s)).real
        return (q - q.mean()) / q.std()
    warp = band(2.2, 24) * 7, band(2.2, 24) * 7
    def vor(n):
        p = r.random((n, 2)) * S; tile = np.concatenate([p + V(i, j) * S for i in (-1, 0, 1) for j in (-1, 0, 1)])
        d, _ = cKDTree(tile).query(np.c_[((xx + warp[0]) % S).ravel(), ((yy + warp[1]) % S).ravel()], k=2)
        return (d[:, 1] - d[:, 0]).reshape(S, S)
    h = 0.62 + 0.085 * band(1.5, 200) + 0.04 * band(0.9, 120) - 0.34 * np.exp(-vor(70) / 1.6) - 0.16 * np.exp(-vor(420) / 1.2)
    Image.fromarray((np.clip(h, 0, 1) * 255).astype('u1')).save('assets/models/rigs/ormrath_detail.png')
