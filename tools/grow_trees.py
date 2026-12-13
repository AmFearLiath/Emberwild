"""Baumkronen und Büsche neu belauben.

Stamm und Äste der Modelle in assets/nature bleiben, das Laub wird neu aufgebaut: gemalte Zweige mit einzelnen Blättern
(assets/nature/refined/Twig_*.png), dicht um die alten Laubwolken gesetzt, Normalen von der Wolkenmitte nach außen (weiches,
rundes Licht) und Verschattung nach innen in den Eckpunktfarben. Kiefern bekommen gebogene Wedel in Quirlen um den Stamm.

    python tools/grow_trees.py            alles neu schreiben (braucht numpy und Pillow)

Ziel: assets/nature/refined/<Name>.gltf + .bin. Das Spiel lädt sie über NATURE_REFINED in src/core/assets.js anstelle der alten.
"""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'nature')
OUT = os.path.join(ROOT, 'refined')

# ------------------------------------------------------------------------------------------------ gemalte Zweige
SS = 2          # Überabtastung
CELL = 512      # ein Zweig; 2×2 Spielarten je Bild

def lerp(a, b, t): return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))
def col(c, k=1.0): return tuple(int(max(0, min(255, v * k))) for v in c) + (255,)

def outline(kind):
    """Halbe Blattkontur von Stiel (0) bis Spitze (1): Liste (t, halbe Breite)."""
    if kind == 'oval': return [(t, 0.30 * math.sin(math.pi * t ** 0.82) ** 0.85) for t in np.linspace(0, 1, 14)]
    if kind == 'birch': return [(t, 0.36 * math.sin(math.pi * t ** 0.62) ** 0.95 * (1 + 0.07 * (i % 2))) for i, t in enumerate(np.linspace(0, 1, 18))]
    if kind == 'oak':
        return [(t, (0.10 + 0.24 * math.sin(math.pi * min(1, t * 0.92 + 0.06)) ** 0.8) * (1 + 0.30 * math.cos(t * math.pi * 7.2))) if 0 < t < 1 else (t, 0.0) for t in np.linspace(0, 1, 34)]
    raise ValueError(kind)

MAPLE = [(0, 0), (0.10, 0.07), (0.16, 0.30), (0.26, 0.20), (0.33, 0.47), (0.43, 0.36), (0.56, 0.50), (0.53, 0.30), (0.66, 0.27), (0.60, 0.13), (0.76, 0.17), (0.82, 0.08), (1.0, 0)]

def leaf(d, x, y, ang, size, kind, c0, c1):
    """Blatt mit heller und dunkler Hälfte, Mittelrippe und hellerer Spitze."""
    ca, sa = math.cos(ang), math.sin(ang)
    P = lambda t, w: (x + (ca * t - sa * w) * size, y + (sa * t + ca * w) * size)
    half = MAPLE if kind == 'maple' else outline(kind)
    for side, k in ((1, 1.1), (-1, 0.84)):
        d.polygon([P(t, w * side) for t, w in half] + [P(1, 0), P(0, 0)], fill=col(c0, k))
        d.polygon([P(0.35 + t * 0.62, w * side * 0.6) for t, w in half] + [P(0.97, 0), P(0.35, 0)], fill=col(lerp(c0, c1, 0.5), k))
    vein = col(lerp(c0, c1, 0.9), 1.12)
    d.line([P(-0.12, 0), P(0.94, 0)], fill=vein, width=max(1, int(size * 0.022)))
    if size > 60:
        for t in (0.3, 0.48, 0.66):
            for side in (1, -1): d.line([P(t, 0), P(t + 0.14, side * 0.17 * (1.2 - t))], fill=vein, width=max(1, int(size * 0.012)))

def twig_cell(rng, kind, dark, mid, light, wood, n, size, accents=()):
    S = CELL * SS
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    c = S / 2
    spots = []
    # Äste vom Fuß (unten Mitte) zum Rand, Blätter wechselständig daran
    stems = 6
    for s in range(stems):
        a = -math.pi / 2 + (s / (stems - 1) - 0.5) * 2.5 + rng.uniform(-0.1, 0.1)
        L = S * (0.43 - 0.06 * abs(s / (stems - 1) - 0.5)) * rng.uniform(0.9, 1.05)
        x0, y0 = c + (s / (stems - 1) - 0.5) * S * 0.1, S * 0.64
        bend = rng.uniform(-0.35, 0.35); px, py = x0, y0
        for k in range(1, 8):
            t = k / 7; aa = a + bend * t
            x, y = x0 + math.cos(aa) * L * t, y0 + math.sin(aa) * L * t
            d.line([(px, py), (x, y)], fill=col(wood), width=max(1, int(S * 0.007 * (1.2 - t))))
            spots.append((x, y, aa + (0.9 if k % 2 else -0.9) * rng.uniform(0.6, 1.15), t)); px, py = x, y
        spots.append((px, py, a + bend, 1.0))
    while len(spots) < n:
        a, r = rng.uniform(0, 2 * math.pi), S * 0.33 * math.sqrt(rng.random())
        spots.append((c + math.cos(a) * r, c + math.sin(a) * r * 0.9, rng.uniform(0, 2 * math.pi), rng.random()))
    rng.shuffle(spots)
    total = len(spots)
    for i, (x, y, a, t) in enumerate(spots):
        depth = i / total                                         # zuerst Gemaltes liegt hinten im Schatten
        base = lerp(dark, mid, min(1, depth * 1.5)) if depth < 0.66 else lerp(mid, light, (depth - 0.66) * 2.2)
        if accents and rng.random() < 0.12: base = lerp(base, rng.choice(accents), 0.7)
        k = rng.uniform(0.86, 1.12)
        sz = size * S * rng.uniform(0.75, 1.15)
        m = S * 0.015
        # Blatt bleibt im Feld
        ex, ey = x + math.cos(a) * sz, y + math.sin(a) * sz
        if not (m < ex < S - m and m < ey < S - m): a = math.atan2(c - y, c - x) + rng.uniform(-0.7, 0.7)
        leaf(d, x, y, a, sz, kind, tuple(v * k for v in base), tuple(v * k for v in lerp(base, light, 0.55)))
    return im

def bough_cell(rng, dark, mid, light, wood):
    """Kiefernwedel: Hauptast von unten nach oben, Seitenzweige, dichte Nadeln."""
    S = CELL * SS
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    c = S / 2
    def needles(x0, y0, x1, y1, ln, k):
        n = int(math.hypot(x1 - x0, y1 - y0) / (S * 0.0062)); a = math.atan2(y1 - y0, x1 - x0)
        for i in range(n):
            t = i / max(1, n - 1); x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            for side in (1, -1):
                aa = a + side * rng.uniform(0.5, 0.95) * (1 - 0.45 * t); L = ln * rng.uniform(0.75, 1.15) * (1 - 0.35 * t)
                f = min(1, max(0, t * 0.55 + rng.uniform(-0.1, 0.45)))
                cc = lerp(lerp(dark, mid, min(1, f * 2)), light, max(0, f * 2 - 1) * 0.9)
                ex, ey = x + math.cos(aa) * L, y + math.sin(aa) * L
                d.line([(x, y), (ex, ey)], fill=col(cc, k), width=max(2, int(S * 0.0052)))
        d.line([(x0, y0), (x1, y1)], fill=col(wood, k), width=max(2, int(S * 0.005)))
    tip = S * 0.05; foot = S * 0.99
    for lay, k in ((0, 0.62), (1, 1.0)):
        m = 15
        for i in range(m):
            t = (i + 0.5 * lay) / m
            y = foot - (foot - tip) * t * 0.95
            R = S * 0.42 * (math.sin(math.pi * min(1, 0.16 + t * 0.84)) ** 0.7) * rng.uniform(0.82, 1.06)
            for side in (1, -1):
                a = -math.pi / 2 + side * rng.uniform(0.85, 1.12)
                needles(c, y, c + math.cos(a) * R, max(tip, y + math.sin(a) * R), S * 0.062, k * rng.uniform(0.88, 1.1))
        needles(c, foot, c, tip + S * 0.05, S * 0.06, k)
    d.line([(c, foot), (c, S * 0.3)], fill=col(wood, 0.9), width=int(S * 0.012))
    return im

def bleed(im):
    """Farbe in die durchsichtigen Flächen ziehen, damit kleine Mip-Stufen keine dunklen Säume bekommen."""
    a = np.asarray(im).astype(np.float32); rgb, al = a[..., :3] * (a[..., 3:] / 255), a[..., 3] / 255
    acc, w = rgb.copy(), al.copy()
    for r in (2, 6, 18, 60):
        k = Image.fromarray((np.clip(al, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))
        ww = np.asarray(k).astype(np.float32) / 255
        c = np.stack([np.asarray(Image.fromarray(np.clip(rgb[..., i], 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) for i in range(3)], -1)
        hole = w < 0.02; ok = hole & (ww > 0.02)
        acc[ok] = (c[ok] / ww[ok][:, None]); w[ok] = 1
    vis = al > 0.02
    acc[vis] = rgb[vis] / al[vis][:, None]
    acc[~vis & (w < 0.02)] = (rgb[vis].sum(0) / max(1e-6, al[vis].sum()))
    return Image.fromarray(np.concatenate([np.clip(acc, 0, 255), a[..., 3:]], -1).astype(np.uint8), 'RGBA')

TWIGS = {
    'oak': dict(kind='oak', dark=(30, 48, 18), mid=(74, 104, 36), light=(142, 160, 66), wood=(74, 58, 40), n=62, size=0.185, accents=[(160, 150, 60)]),
    'birch': dict(kind='birch', dark=(56, 70, 20), mid=(128, 142, 46), light=(206, 200, 92), wood=(92, 74, 56), n=74, size=0.145, accents=[(222, 184, 62), (214, 160, 48)]),
    'maple': dict(kind='maple', dark=(86, 20, 12), mid=(186, 62, 22), light=(240, 148, 52), wood=(70, 46, 34), n=50, size=0.22, accents=[(236, 180, 62), (160, 34, 24)]),
    'bush': dict(kind='oval', dark=(24, 44, 18), mid=(62, 100, 38), light=(136, 166, 74), wood=(70, 56, 40), n=84, size=0.14),
    'welk': dict(kind='oval', dark=(40, 12, 14), mid=(104, 28, 26), light=(168, 72, 46), wood=(40, 32, 32), n=58, size=0.155, accents=[(90, 66, 48), (60, 20, 40)]),
}

def paint():
    os.makedirs(OUT, exist_ok=True)
    for name, o in list(TWIGS.items()) + [('pine', None)]:
        rng = random.Random('twig ' + name)
        sheet = Image.new('RGBA', (CELL * 2, CELL * 2))
        for i in range(4):
            im = bough_cell(rng, (16, 34, 26), (42, 76, 46), (112, 138, 70), (74, 54, 40)) if name == 'pine' else twig_cell(rng, **o)
            sheet.paste(im.resize((CELL, CELL), Image.LANCZOS), ((i % 2) * CELL, (i // 2) * CELL))
        bleed(sheet).save(os.path.join(OUT, f'Twig_{name}.png'), optimize=True)
        print('Twig', name)

# ------------------------------------------------------------------------------------------------ Modelle
CT = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def read(g, b, i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = NC[a['type']]; t = CT[a['componentType']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or n * np.dtype(t).itemsize
    raw = np.frombuffer(b, np.uint8)
    return np.stack([np.frombuffer(raw[o + k * st:o + k * st + n * np.dtype(t).itemsize].tobytes(), t) for k in range(a['count'])]).reshape(a['count'], n)

def kmeans(P, k, rng):
    C = P[rng.choice(len(P), k, replace=False)].copy()
    for _ in range(14):
        L = ((P[:, None] - C[None]) ** 2).sum(-1).argmin(1)
        for j in range(k):
            if (L == j).any(): C[j] = P[L == j].mean(0)
    return C, L

def unit(v): return v / np.maximum(1e-6, np.linalg.norm(v, axis=-1, keepdims=True))

class Mesh:
    def shuffled(s, seed):
        """Zweige in zufälliger Reihenfolge: für Schatten genügt der erste Teil davon (render/foliage.js)."""
        e = s.cards[1:] + [len(s.i)]; parts = [s.i[a:b] for a, b in zip(s.cards, e)]
        random.Random(seed).shuffle(parts); return [i for q in parts for i in q]
    def __init__(s): s.p, s.n, s.c, s.uv, s.i, s.cards = [], [], [], [], [], []
    def strip(s, rows, cell, n, c):
        """rows: Liste (links, rechts, v) von Fuß zu Spitze."""
        s.cards.append(len(s.i)); b = len(s.p); u0, v0 = (cell % 2) * 0.5, (cell // 2) * 0.5; e = 0.004
        for k, (l, r, t) in enumerate(rows):
            for q, u in ((l, e), (r, 0.5 - e)):
                s.p.append(q); s.n.append(n[k]); s.c.append(c[k]); s.uv.append((u0 + u, v0 + (1 - t) * (0.5 - 2 * e) + e))
            if k:
                a = b + (k - 1) * 2; s.i += [a, a + 1, a + 2, a + 1, a + 3, a + 2]

def crown(P, spec, seed):
    """Laubwolken: alte Blattpunkte gruppieren, Zweige auf und in die Wolken setzen."""
    rng = np.random.default_rng(seed); m = Mesh()
    size3 = np.percentile(P, 98, 0) - np.percentile(P, 2, 0); R = float(np.cbrt(np.prod(size3)) / 2)
    C, L = kmeans(P, spec['blobs'], rng)
    rad = np.array([max(R * 0.16, np.percentile(np.linalg.norm(P[L == j] - C[j], axis=1), 78)) if (L == j).any() else 0 for j in range(len(C))])
    share = rad ** 2; share = share / share.sum()
    mid = np.median(P, 0); lo, hi = np.percentile(P[:, 1], [1, 99])
    s0 = R * spec['card']
    for j in range(len(C)):
        for _ in range(int(round(spec['cards'] * share[j]))):
            d = unit(rng.normal(size=3) * np.array([1, 0.85, 1]) + np.array([0, 0.22, 0]))
            q = C[j] + d * rad[j] * rng.uniform(0.5, 1.02) ** 0.7
            # Blatt liegt schuppig auf der Wolke: Fläche schaut nach außen und etwas nach oben, Spitze hängt nach außen
            nrm = unit(d * 0.9 + rng.normal(size=3) * 0.55 + np.array([0, 0.25, 0]))
            up = unit(np.cross(np.cross(nrm, d * 0.6 + np.array([0, -0.15, 0]) + rng.normal(size=3) * 0.5), nrm))
            side = np.cross(up, nrm)
            s = s0 * rng.uniform(0.72, 1.22)
            out = unit(q - (mid * 0.7 + C[j] * 0.3))
            rows, ns, cs = [], [], []
            # nicht verdeckte Tiefe: wie viel Laub liegt weiter außen in dieser Richtung
            dd = C - q; along = dd @ out; off = np.linalg.norm(dd - along[:, None] * out, axis=1)
            cover = np.clip((along + rad * 0.6) / (rad + 1e-6), 0, 1.6) * np.clip(1.15 - off / (rad * 1.15 + 1e-6), 0, 1)
            ao = math.exp(-0.75 * max(0.0, cover.sum() - 0.35))
            h = (q[1] - lo) / max(1e-3, hi - lo)
            base = (0.34 + 0.66 * ao) * (0.74 + 0.3 * min(1, max(0, h))) * (0.82 + 0.2 * max(0, d[1]))
            tint = np.array([1 + rng.uniform(-0.06, 0.1), 1, 1 + rng.uniform(-0.08, 0.04)])
            for t, bow in ((0, -0.10), (0.5, 0.05), (1, -0.16)):
                p = q + up * (t - 0.5) * s + nrm * bow * s
                rows.append((p - side * s * 0.5, p + side * s * 0.5, t))
                ns.append(unit(out * 0.75 + d * 0.55 + nrm * 0.12 + np.array([0, 0.18, 0])))
                cs.append(np.clip(base * (0.86 + 0.2 * t) * tint, 0, 1))
            m.strip(rows, int(rng.integers(4)), ns, cs)
    return m

def conifer(P, trunk, spec, seed):
    rng = np.random.default_rng(seed); m = Mesh()
    lo, top = np.percentile(P[:, 1], 1), P[:, 1].max()
    ax = []
    for y in np.linspace(trunk[:, 1].min(), trunk[:, 1].max(), 14):
        q = trunk[np.abs(trunk[:, 1] - y) < 0.45]; ax.append((y, *np.median(q, 0)[[0, 2]]) if len(q) else (y, 0, 0))
    ax = np.array(ax); axis = lambda y: np.array([np.interp(y, ax[:, 0], ax[:, 1]), np.interp(y, ax[:, 0], ax[:, 2])])
    Rmax = np.percentile(np.hypot(*(P[:, [0, 2]] - axis((lo + top) / 2)).T), 96) * 1.02
    W = spec['whorls']
    for w in range(W):
        h = (w / (W - 1)) ** 0.92; y = lo + (top - lo) * h * 0.965
        R = Rmax * (1 - h) ** 0.82 * rng.uniform(0.9, 1.08) + 0.20
        n = max(4, int(round(spec['boughs'] * (0.55 + 0.45 * (1 - h))))); a0 = rng.uniform(0, 6.28)
        x0, z0 = axis(y)
        for k in range(n):
            a = a0 + k / n * 6.283 + rng.uniform(-0.2, 0.2); r = R * rng.uniform(0.82, 1.12); yy = y + rng.uniform(-0.12, 0.12)
            d = np.array([math.cos(a), 0, math.sin(a)]); side = np.array([-d[2], 0, d[0]])
            rise, drop = 0.16 + 0.5 * h, 0.52 * (1 - h) + 0.1
            for roll, wide, dark in ((rng.uniform(-0.25, 0.25), 0.66, 1.0), (rng.choice([-1, 1]) * rng.uniform(0.85, 1.15), 0.5, 0.86)):
                sd = side * math.cos(roll) + np.array([0, 1, 0]) * math.sin(roll)
                rows, ns, cs = [], [], []
                for t in (0, 0.4, 0.75, 1):
                    p = np.array([x0, yy, z0]) + d * r * t + np.array([0, (rise * t - drop * t * t * 1.5) * r * 0.62, 0])
                    hw = r * wide * 0.5 * (1.0 if t < 1 else 0.96) + 0.06
                    rows.append((p - sd * hw, p + sd * hw, t))
                    ns.append(unit(d * (0.55 + 0.35 * t) + np.array([0, 0.75, 0])))
                    cs.append(np.ones(3) * dark * (0.36 + 0.64 * t ** 0.8) * (0.8 + 0.22 * h) * rng.uniform(0.95, 1.05))
                m.strip(rows, int(rng.integers(4)), ns, np.clip(cs, 0, 1))
    # Spitze
    x0, z0 = axis(top)
    for k in range(3):
        a = k * 1.047; s = np.array([math.cos(a), 0, math.sin(a)]) * 0.2
        rows = [(np.array([x0, top - 0.75 + t * 0.95, z0]) - s * (1.1 - t * 0.5), np.array([x0, top - 0.75 + t * 0.95, z0]) + s * (1.1 - t * 0.5), t) for t in (0, 1)]
        m.strip(rows, k, [np.array([0.2, 0.95, 0.2])] * 2, [np.ones(3) * 0.8, np.ones(3)])
    return m

SPECS = {
    **{f'CommonTree_{i}': dict(twig='oak', blobs=17, cards=430, card=0.56) for i in (1, 2, 3)},
    **{f'BirchTree_{i}': dict(twig='birch', blobs=15, cards=360, card=0.56) for i in (1, 2, 3)},
    **{f'MapleTree_{i}': dict(twig='maple', blobs=18, cards=430, card=0.54) for i in (1, 2, 3)},
    **{f'TwistedTree_{i}': dict(twig='welk', blobs=22, cards=420, card=0.4) for i in (1, 2, 3)},
    **{f'Pine_{i}': dict(twig='pine', whorls=15, boughs=9) for i in (1, 2)},
    'Bush_Common': dict(twig='bush', blobs=8, cards=120, card=0.72),
    'Bush_Common_Flowers': dict(twig='bush', blobs=8, cards=110, card=0.72),
}

def grow(name, spec):
    g = json.load(open(os.path.join(ROOT, name + '.gltf'), encoding='utf8'))
    b = open(os.path.join(ROOT, g['buffers'][0]['uri']), 'rb').read()
    leaf_pr, trunk = None, np.zeros((0, 3), np.float32)
    for me in g['meshes']:
        for pr in me['primitives']:
            mn = g['materials'][pr['material']]['name']
            if 'Leaves' in mn: leaf_pr = pr
            elif 'Bark' in mn: trunk = read(g, b, pr['attributes']['POSITION'])
    P = read(g, b, leaf_pr['attributes']['POSITION']).astype(np.float64)
    seed = abs(hash_name(name))
    m = conifer(P, trunk.astype(np.float64), spec, seed) if spec['twig'] == 'pine' else crown(P, spec, seed)
    # nur behalten, was noch gebraucht wird: alte Daten der übrigen Teile neu packen, neues Laub dazu
    acc, views, blob = [], [], bytearray()
    def put(a, typ, target, mm=False, norm=False):
        while len(blob) % 4: blob.append(0)
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target)); blob.extend(a.tobytes())
        ct = {np.dtype(v): k for k, v in CT.items()}[a.dtype]
        d = dict(bufferView=len(views) - 1, componentType=ct, count=len(a), type=typ)
        if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        if norm: d['normalized'] = True
        acc.append(d); return len(acc) - 1
    for me in g['meshes']:
        for pr in me['primitives']:
            if pr is leaf_pr:
                c = np.clip(np.array(m.c), 0, 1)
                pr['attributes'] = dict(POSITION=put(np.array(m.p, np.float32), 'VEC3', 34962, True), NORMAL=put(np.array(m.n, np.float32), 'VEC3', 34962),
                                        TEXCOORD_0=put(np.array(m.uv, np.float32), 'VEC2', 34962), COLOR_0=put(c.astype(np.float32), 'VEC3', 34962))
                pr['indices'] = put(np.array(m.shuffled(seed), np.uint32).reshape(-1, 1), 'SCALAR', 34963)
            else:
                at = {}
                for k, i in pr['attributes'].items():
                    o = g['accessors'][i]; at[k] = put(read(g, b, i), o['type'], 34962, k == 'POSITION', o.get('normalized', False))
                pr['attributes'] = at; pr['indices'] = put(read(g, b, pr['indices']), 'SCALAR', 34963)
    g['accessors'], g['bufferViews'] = acc, views
    g['buffers'] = [dict(uri=name + '.bin', byteLength=len(blob))]
    for im in g.get('images', []): im['uri'] = '../' + im['uri']
    g['images'].append(dict(uri=f"Twig_{spec['twig']}.png", mimeType='image/png', name='Twig'))
    g['textures'].append(dict(source=len(g['images']) - 1, **({'sampler': 0} if g.get('samplers') else {})))
    g['materials'].append(dict(name='Foliage_Leaves', alphaMode='MASK', alphaCutoff=0.42, doubleSided=True,
                               pbrMetallicRoughness=dict(baseColorTexture=dict(index=len(g['textures']) - 1), metallicFactor=0, roughnessFactor=0.82)))
    leaf_pr['material'] = len(g['materials']) - 1
    open(os.path.join(OUT, name + '.bin'), 'wb').write(blob)
    with open(os.path.join(OUT, name + '.gltf'), 'w', encoding='utf8', newline='\n') as f: json.dump(g, f)
    print(name, len(m.i) // 3, 'Dreiecke Laub')

def hash_name(n): return sum((i + 1) * ord(c) * 131 for i, c in enumerate(n))

if __name__ == '__main__':
    only = sys.argv[1:]
    if not only or 'twigs' in only: paint()
    for n, s in SPECS.items():
        if not only or n in only or 'models' in only: grow(n, s)
