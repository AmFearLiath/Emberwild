"""Verfeinert die Tiermodelle: runde Formen, weiche Schattierung, Fellzeichnung. Skelett und Animationen bleiben unangetastet.

  python tools/refine_animals.py [Name ...]      # ohne Namen: alle Quellen

Quelle: assets/animals/*.gltf (Quaternius, CC0) und assets/animals/farm/*.src.glb (aus den FBX-Tieren exportiert).
Ziel:   assets/animals/refined/<Name>.glb

Ablauf: Die kantigen Netze sind Vierecksnetze mit aufgetrennten Kanten. Sie werden verschweisst, nach Catmull-Clark unterteilt
(die Knochengewichte laufen durch dieselbe Rechnung, deshalb bewegt sich jeder neue Punkt genau zwischen seinen Nachbarn) und
gegen das Schrumpfen vorgespannt. Farben, Schattierung in Falten und Fellzeichnung stehen danach in den Vertexfarben, so braucht
ein Tier statt fünf bis acht Materialien nur noch zwei: Fell und Glänzendes (Augen, Nase).
"""
import base64, collections, glob, json, os, struct, sys, types
import numpy as np
from scipy import sparse

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'animals')
CT = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


# ---- glTF lesen und schreiben ---------------------------------------------------------------------------------------
def load(path):
    raw = open(path, 'rb').read()
    if raw[:4] == b'glTF':
        n = struct.unpack_from('<I', raw, 12)[0]
        return json.loads(raw[20:20 + n]), raw[28 + n:]
    g = json.loads(raw)
    return g, base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1])


def read(g, b, i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = NC[a['type']]; d = np.dtype(CT[a['componentType']])
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    out = np.ndarray((a['count'], n), d, b, o, (v.get('byteStride', 0) or d.itemsize * n, d.itemsize)).copy()
    if a.get('normalized'): out = out / np.iinfo(d).max
    return out


class Writer:
    def __init__(self): self.buf = bytearray(); self.acc = []; self.views = []; self.seen = {}

    def add(self, arr, typ, ctype, target=None, normalized=False, minmax=False):
        data = np.ascontiguousarray(arr.astype(CT[ctype])).tobytes(); key = (data, typ, ctype)
        if target is None and key in self.seen: return self.seen[key]
        while len(self.buf) % 4: self.buf.append(0)
        v = {'buffer': 0, 'byteOffset': len(self.buf), 'byteLength': len(data)}
        if target: v['target'] = target
        self.views.append(v); self.buf += data
        a = {'bufferView': len(self.views) - 1, 'componentType': ctype, 'count': len(arr), 'type': typ}
        if normalized: a['normalized'] = True
        if minmax: f = arr.reshape(len(arr), -1).astype('f4'); a['min'] = f.min(0).tolist(); a['max'] = f.max(0).tolist()
        self.acc.append(a); self.seen[key] = len(self.acc) - 1
        return len(self.acc) - 1

    def save(self, g, path):
        while len(self.buf) % 4: self.buf.append(0)
        g['accessors'] = self.acc; g['bufferViews'] = self.views; g['buffers'] = [{'byteLength': len(self.buf)}]
        j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(self.buf)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(self.buf), b'BIN\0') + self.buf)


# ---- Netz -------------------------------------------------------------------------------------------------------------
def polygons(tris):
    """Dreiecke mit gemeinsamen Vertex-Nummern gehören zum selben Vieleck; dessen Umlauf ist der Rand der Gruppe."""
    parent = list(range(len(tris)))
    def find(x):
        while parent[x] != x: x = parent[x]
        return x
    owner = {}
    for t, tri in enumerate(tris):
        for v in tri:
            if v in owner: parent[find(t)] = find(owner[v])
            else: owner[v] = t
    groups = collections.defaultdict(list)
    for t in range(len(tris)): groups[find(t)].append(tris[t])
    out = []
    for ts in groups.values():
        edges = {(int(t[k]), int(t[(k + 1) % 3])) for t in ts for k in range(3)}
        nxt = {a: b for a, b in edges if (b, a) not in edges}
        start = next(iter(nxt)); loop = [start]; v = nxt[start]
        while v != start and len(loop) <= len(nxt): loop.append(v); v = nxt.get(v, start)
        if len(loop) == len(nxt) and len(loop) >= 3: out.append(loop)
        else: out.extend([list(map(int, t)) for t in ts])
    return out


def pair(P, tris):
    """Die FBX-Tiere liegen als lose Dreiecke vor: aufeinanderfolgende mit gemeinsamer Kante und Richtung waren ein Viereck."""
    out, k = [], 0
    nrm = lambda t: unit(np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]))
    while k < len(tris):
        a = list(tris[k]); k += 1
        if k < len(tris):
            b = list(tris[k]); share = set(a) & set(b)
            if len(share) == 2 and len(set(a + b)) == 4 and nrm(a) @ nrm(b) > .7:
                i = next(i for i in range(3) if a[i] in share and a[(i + 1) % 3] in share)
                if b[(b.index(a[(i + 1) % 3]) + 1) % 3] == a[i]: a.insert(i + 1, next(v for v in b if v not in share)); k += 1
        out.append(a)
    return out


def model_space(g, b, skin):
    """Matrix vom Netzraum in den Modellraum (aufrecht, +z vorn), abgelesen an der Ruhehaltung des Skeletts."""
    up = {c: i for i, n in enumerate(g['nodes']) for c in n.get('children', [])}
    def local(n):
        if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
        x, y, z, w = n.get('rotation', [0, 0, 0, 1]); M = np.eye(4)
        M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * n.get('scale', [1, 1, 1])
        M[:3, 3] = n.get('translation', [0, 0, 0]); return M
    def world(i): M = local(g['nodes'][i]); return world(up[i]) @ M if i in up else M
    I = read(g, b, skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
    return np.median([world(j) @ I[k] for k, j in enumerate(skin['joints'])], axis=0)


def catmull(n, faces, sharp=frozenset()):
    """Ein Schritt Catmull-Clark als Matrix: neue Punkte = S · alte Punkte. Gibt (S, neue Vierecke, Herkunftsfläche, neue scharfe Kanten)."""
    edge_faces = collections.defaultdict(list)
    for f, loop in enumerate(faces):
        for k, a in enumerate(loop): b = loop[(k + 1) % len(loop)]; edge_faces[(min(a, b), max(a, b))].append(f)
    edges = list(edge_faces); eid = {e: i for i, e in enumerate(edges)}
    F, E = len(faces), len(edges)
    r, c, w = [], [], []
    def put(row, col, val): r.append(row); c.append(col); w.append(val)
    fp = [{v: 1 / len(l) for v in l} for l in faces]
    if any(len(set(l)) != len(l) for l in faces): raise ValueError('entartete Fläche')
    hard = [len(edge_faces[e]) != 2 or e in sharp for e in edges]
    vf = collections.defaultdict(list); ve = collections.defaultdict(list)
    for f, l in enumerate(faces):
        for v in l: vf[v].append(f)
    for i, (a, b) in enumerate(edges): ve[a].append(i); ve[b].append(i)
    for v in range(n):
        cr = [e for e in ve[v] if hard[e]]
        if len(cr) == 2:
            put(v, v, .75)
            for e in cr: put(v, edges[e][0] if edges[e][1] == v else edges[e][1], .125)
        elif len(cr) > 2 or not vf[v]: put(v, v, 1)
        else:
            m = len(vf[v]); k = len(ve[v]); acc = collections.Counter({v: (m - 3) / m if m >= 3 else .25})
            rest = 1 - acc[v]
            for f in vf[v]:
                for u, x in fp[f].items(): acc[u] += rest / 3 * x / m
            for e in ve[v]:
                for u in edges[e]: acc[u] += rest * 2 / 3 * .5 / k
            for u, x in acc.items(): put(v, u, x)
    for i, (a, b) in enumerate(edges):
        if hard[i]: put(n + i, a, .5); put(n + i, b, .5)
        else:
            acc = collections.Counter({a: .25, b: .25})
            for f in edge_faces[(a, b)]:
                for u, x in fp[f].items(): acc[u] += .25 * x
            for u, x in acc.items(): put(n + i, u, x)
    for f in range(F):
        for u, x in fp[f].items(): put(n + E + f, u, x)
    S = sparse.csr_matrix((w, (r, c)), (n + E + F, n))
    quads, src = [], []
    for f, l in enumerate(faces):
        m = len(l); e = [eid[(min(l[k], l[(k + 1) % m]), max(l[k], l[(k + 1) % m]))] for k in range(m)]
        for k in range(m): quads.append([l[k], n + e[k], n + E + f, n + e[k - 1]]); src.append(f)
    ns = set()
    for i, (a, b) in enumerate(edges):
        if (a, b) in sharp: ns.add((min(a, n + i), max(a, n + i))); ns.add((min(b, n + i), max(b, n + i)))
    return S, quads, np.array(src), frozenset(ns)


def face_normals(P, F):
    d1 = P[F[:, 2]] - P[F[:, 0]]; d2 = P[F[:, 3]] - P[F[:, 1]]
    return np.cross(d1, d2)      # Länge = doppelte Fläche


def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def occlusion(P, N, T, size, rays=32):
    """Wie viel Himmel sieht ein Punkt? 1 = frei, 0 = tief in einer Falte."""
    k = np.arange(rays) + .5; ph = np.pi * (1 + 5 ** .5) * k; y = 1 - 2 * k / rays; s = np.sqrt(1 - y * y)
    R = np.stack([np.cos(ph) * s, y, np.sin(ph) * s], 1)
    hit = np.zeros(len(P)); tot = np.zeros(len(P)); O = P + N * size * .015; far = size * .45
    for d in R:
        # Blick entlang d: alle Dreiecke in die Ebene senkrecht dazu legen, dann genügt ein Punkt-in-Dreieck-Test in 2D
        use = np.where(N @ d > .05)[0]
        if not len(use): continue
        cos = N[use] @ d; tot[use] += cos
        e = unit(np.cross(d, [1, 0, 0] if abs(d[0]) < .7 else [0, 1, 0])); B = np.stack([e, np.cross(d, e), d], 1)
        o = (O[use] @ B).astype('f4'); t = (T @ B).astype('f4'); a, b, c = t[:, 0], t[:, 1], t[:, 2]
        det = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); ok = np.abs(det) > 1e-9
        a, b, c, det = a[ok], b[ok], c[ok], det[ok]
        for part in np.array_split(np.arange(len(use)), max(1, len(use) // 500)):
            x = o[part, 0:1] - a[None, :, 0]; yy = o[part, 1:2] - a[None, :, 1]
            u = (x * (c[:, 1] - a[:, 1]) - yy * (c[:, 0] - a[:, 0])) / det; v = (yy * (b[:, 0] - a[:, 0]) - x * (b[:, 1] - a[:, 1])) / det
            z = a[:, 2] + u * (b[:, 2] - a[:, 2]) + v * (c[:, 2] - a[:, 2]) - o[part, 2:3]
            dist = np.where((u >= 0) & (v >= 0) & (u + v <= 1) & (z > 0) & (z < far), z, np.inf).min(1)
            hit[use[part]] += cos[part] * np.where(np.isfinite(dist), 1 - np.minimum(dist, far) / far, 0)
    return 1 - hit / np.maximum(tot, 1e-6)


# ---- Arten -------------------------------------------------------------------------------------------------------------
from animal_coats import SPECIES, mix, noise   # noqa: E402  (Fellzeichnung und Materialrollen je Art)


def refine(name, path):
    g, b = load(path); cfg = SPECIES[name]
    mesh_node = next(n for n in g['nodes'] if 'mesh' in n and 'skin' in n)
    mesh = g['meshes'][mesh_node['mesh']]; joints = g['skins'][mesh_node['skin']]['joints']
    names = [g['nodes'][j].get('name', '') for j in joints]
    V, J, W, faces, role = [], [], [], [], []; off = 0
    for q in mesh['primitives']:
        at = q['attributes']; P = read(g, b, at['POSITION']).astype(float); ww = read(g, b, at['WEIGHTS_0']).astype(float)
        idx = read(g, b, q['indices']).reshape(-1, 3).astype(int) if 'indices' in q else np.arange(len(P)).reshape(-1, 3)
        V.append(P); J.append(read(g, b, at['JOINTS_0']).astype(int)); W.append(ww)
        m = g['materials'][q['material']]
        for l in (polygons(idx) if len(np.unique(idx)) < idx.size * .8 else idx.tolist()): faces.append([v + off for v in l]); role.append(m['name'])
        off += len(P)
    V, J, W = map(np.concatenate, (V, J, W)); loose = all(len(l) == 3 for l in faces)
    M = model_space(g, b, g['skins'][mesh_node['skin']]) if name.startswith('Farm_') else np.eye(4)
    V = V @ M[:3, :3].T + M[:3, 3]; size = np.ptp(V, 0).max()
    _, first, inv = np.unique(np.round(V / size * 2e4), axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    P = V[first]; n = len(P)
    D = np.zeros((n, len(joints))); np.add.at(D, (np.repeat(first * 0 + np.arange(n), 4), J[first].ravel()), W[first].ravel()); D /= D.sum(1, keepdims=True)
    loops, roles = [], []
    for l, m in zip(faces, role):
        l = [int(inv[v]) for v in l]; l = [v for k, v in enumerate(l) if v != l[k - 1]]
        if len(set(l)) == len(l) and len(l) >= 3: loops.append(l); roles.append(m)
    if loose:
        ls, rs = [], []
        for m in dict.fromkeys(roles):
            got = pair(P, [l for l, x in zip(loops, roles) if x == m]); ls += got; rs += [m] * len(got)
        loops, roles = ls, rs
    roles = np.array(roles)
    base = {m['name']: np.array(m.get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1, 1])[:3]) for m in g['materials']}
    kind = cfg['roles']

    # Hufsohlen und Hornkanten bleiben Kanten
    sharp = set()
    fn = []
    for l in loops: q = P[l]; c = q.mean(0); fn.append(unit(sum(np.cross(q[k - 1] - c, q[k] - c) for k in range(len(l)))))
    adj = collections.defaultdict(list)
    for f, l in enumerate(loops):
        for k in range(len(l)): a, c = l[k - 1], l[k]; adj[(min(a, c), max(a, c))].append(f)
    for e, fs in adj.items():
        if len(fs) == 2 and all(kind.get(roles[f]) == 'hoof' for f in fs) and fn[fs[0]] @ fn[fs[1]] < .45: sharp.add(e)
    sharp = frozenset(sharp)

    # Vorspannen, damit das Tier beim Runden nicht abmagert
    S1, Q1, s1, k1 = catmull(n, loops, sharp); S2, *_ = catmull(S1.shape[0], Q1, k1)
    low = (S2 @ S1)[:n]; keep = cfg.get('keep', .85); P0 = P.copy()
    for _ in range(3): P = P + keep * .6 * (P0 - low @ P) if keep else P
    X, K, src, Fq, sh = P, D, np.arange(len(loops)), loops, sharp
    for _ in range(cfg.get('levels', 1)):
        S, Fq, s, sh = catmull(len(X), Fq, sh); X = S @ X; K = S @ K; src = src[s]
    F = np.array(Fq); kinds = np.array([kind.get(roles[f], 'fur') for f in src]); cols = np.array([cfg.get('paint', {}).get(roles[f], base[roles[f]]) for f in src], float)
    if (X[F].mean(1) * face_normals(X, F)).sum() < 0: F = F[:, ::-1]
    wool = np.zeros(len(X)); hit = np.zeros(len(X)); woolf = np.array([roles[f] in cfg.get('wool', []) for f in src], float)
    for k in range(4): np.add.at(wool, F[:, k], woolf); np.add.at(hit, F[:, k], 1)
    wool = (wool >= hit) * 1.
    for _ in range(3):      # zum Rand hin auslaufen lassen
        m = wool[F].mean(1); wool *= 0
        for k in range(4): np.add.at(wool, F[:, k], m)
        wool /= np.maximum(hit, 1)
    if cfg.get('shape'): X = cfg['shape'](X, F, wool, size)
    if cfg.get('eyes'):
        ex, hy, hz, rad = cfg['eyes']; head = names.index('Head'); on = K[:, head] > .9; H = X[on]; lo, hi = H.min(0), H.max(0)
        NH = np.zeros_like(X)
        for k in range(4): np.add.at(NH, F[:, k], face_normals(X, F))
        NH = unit(NH[on])
        for side in (-1, 1):
            at = np.array([side * ex * (hi[0] - lo[0]) / 2 + (lo[0] + hi[0]) / 2, *(lo + (hi - lo) * [0, hy, hz])[1:]])
            i = np.argmin(np.linalg.norm(H - at, axis=1) + size * (NH[:, 0] * side < .15)); c = H[i] - NH[i] * rad * size * .4
            rings = [[np.sin(t) * np.cos(p), np.cos(t), np.sin(t) * np.sin(p)] for t in np.linspace(.12, np.pi - .12, 7) for p in np.arange(10) * np.pi / 5]
            o = len(X); X = np.r_[X, c + np.array(rings) * rad * size]; row = np.zeros((len(rings), K.shape[1])); row[:, head] = 1; K = np.r_[K, row]; wool = np.r_[wool, np.zeros(len(rings))]
            q = np.array([[o + i * 10 + k, o + i * 10 + (k + 1) % 10, o + (i + 1) * 10 + (k + 1) % 10, o + (i + 1) * 10 + k] for i in range(6) for k in range(10)])
            if ((X[q].mean(1) - c) * face_normals(X, q)).sum() < 0: q = q[:, ::-1]
            F = np.r_[F, q]; kinds = np.r_[kinds.astype(object), ['eye'] * len(q)].astype(str); cols = np.r_[cols, np.full((len(q), 3), .008)]
    A = face_normals(X, F)
    N = np.zeros_like(X)
    for k in range(4):   # nach Winkel gewichtet
        a = unit(X[F[:, k - 3]] - X[F[:, k]]); c = unit(X[F[:, k - 1]] - X[F[:, k]]); np.add.at(N, F[:, k], unit(A) * np.arccos(np.clip((a * c).sum(1), -1, 1))[:, None])
    N = unit(N)
    coarse = np.array([[l[0], l[k], l[k + 1]] for l in loops for k in range(1, len(l) - 1)])
    ao = occlusion(X, N, (low @ P)[coarse], size)      # grobes Netz als Schattenwerfer genügt

    # Alpha der Vertexfarbe: 0 = Auge, 1 = alles andere (das Material ist undurchsichtig; aura.js lässt Augen damit leuchten)
    # Vertexfarben: innerhalb des Fells weich, an Hufen, Hörnern, Nase und Augen mit klarer Grenze
    group = {k: i for i, k in enumerate(sorted(set(kinds)))}; gid = np.array([group[k] for k in kinds])
    key = F + gid[:, None] * len(X); uniq, idx = np.unique(key, return_inverse=True); F2 = idx.reshape(-1, 4); ref = uniq % len(X); vk = np.array(sorted(set(kinds)))[uniq // len(X)]
    C = np.zeros((len(ref), 3)); cnt = np.zeros(len(ref)); area = np.linalg.norm(A, axis=1) + 1e-9
    for k in range(4): np.add.at(C, F2[:, k], cols * area[:, None]); np.add.at(cnt, F2[:, k], area)
    C /= cnt[:, None]
    lo, hi = X.min(0), X.max(0); U = (X[ref] - lo) / (hi - lo)   # 0…1 quer, hoch, hinten→vorn
    bone = lambda *s: K[:, [i for i, nm in enumerate(names) if any(t in nm for t in s)]].sum(1)[ref]
    ctx = types.SimpleNamespace(P=X[ref] / size, U=U, N=N[ref], bone=bone, fur=vk == 'fur', wool=wool[ref])
    C = cfg['coat'](C, ctx) if cfg.get('coat') else C
    fur = vk == 'fur'; q = X[ref] / size
    grain = 1 + fur * (.055 * noise(q, 9, 1) + .05 * noise(q * [1, .6, .6], 34, 2))
    C = np.where((vk == 'eye')[:, None], C, C / np.sqrt(1 + (C.max(1, keepdims=True) / .5) ** 2))      # weißes Fell darf neben Feuer nicht überstrahlen
    shade = np.where(vk == 'eye', 1, .42 + .58 * np.clip(ao[ref], 0, 1) ** 1.15)
    C = np.clip(C * (grain * shade)[:, None], 0, 1)

    out = Writer(); order = np.argsort(-K, 1)[:, :4]; wt = np.take_along_axis(K, order, 1); wt[wt < .004] = 0; wt /= wt.sum(1, keepdims=True); order[wt == 0] = 0
    prims, mats = [], [{'name': 'Fell', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .82}}, {'name': 'Glanz', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': .18}}]
    gloss = np.isin(kinds, ['eye', 'nose']); tris = 0
    for mi, sel in enumerate([~gloss, gloss]):
        if not sel.any(): continue
        f = F2[sel]; d1 = np.linalg.norm(X[ref[f[:, 0]]] - X[ref[f[:, 2]]], axis=1) <= np.linalg.norm(X[ref[f[:, 1]]] - X[ref[f[:, 3]]], axis=1)
        t = np.where(d1[:, None, None], f[:, [[0, 1, 2], [0, 2, 3]]], f[:, [[0, 1, 3], [1, 2, 3]]]).reshape(-1, 3)
        u, i = np.unique(t, return_inverse=True); v = ref[u]; tris += len(t)
        prims.append({'attributes': {'POSITION': out.add(X[v], 'VEC3', 5126, 34962, minmax=True), 'NORMAL': out.add(N[v], 'VEC3', 5126, 34962),
                                     'COLOR_0': out.add(np.round(np.c_[C[u], vk[u] != 'eye'] * 65535), 'VEC4', 5123, 34962, True),
                                     'JOINTS_0': out.add(order[v], 'VEC4', 5121, 34962), 'WEIGHTS_0': out.add(wt[v], 'VEC4', 5126, 34962)},
                      'indices': out.add(i.reshape(-1, 1), 'SCALAR', 5123, 34963), 'material': mi})
    meshes = [{'name': name, 'primitives': prims}]
    # Starre Zusatzteile (Geweih) behalten ihre Form und werden nur weich schattiert
    for node in g['nodes']:
        if 'mesh' not in node: continue
        if node is mesh_node: node['mesh'] = 0; continue
        pr = []
        for q in g['meshes'][node['mesh']]['primitives']:
            p = read(g, b, q['attributes']['POSITION']).astype(float); t = read(g, b, q['indices']).reshape(-1, 3).astype(int)
            _, fi, iv = np.unique(np.round(p / np.ptp(p, 0).max() * 2e4), axis=0, return_index=True, return_inverse=True); iv = iv.ravel(); p = p[fi]; t = iv[t]; nn = np.zeros_like(p)
            fnm = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
            for k in range(3): np.add.at(nn, t[:, k], fnm)
            h = (p[:, 1] - p[:, 1].min()) / np.ptp(p[:, 1]); col = mix(np.full_like(p, 1) * [.16, .09, .045], [.55, .42, .27], h ** 1.4) * (1 + .12 * noise(p / np.ptp(p, 0).max(), 22, 5))[:, None]
            pr.append({'attributes': {'POSITION': out.add(p, 'VEC3', 5126, 34962, minmax=True), 'NORMAL': out.add(unit(nn), 'VEC3', 5126, 34962), 'COLOR_0': out.add(np.round(np.clip(np.c_[col, np.ones(len(p))], 0, 1) * 65535), 'VEC4', 5123, 34962, True)}, 'indices': out.add(t.reshape(-1, 1), 'SCALAR', 5123, 34963), 'material': 0}); tris += len(t)
        meshes.append({'name': 'Geweih', 'primitives': pr}); node['mesh'] = len(meshes) - 1

    def copy(i):
        a = g['accessors'][i]; return read(g, b, i), a['type'], a['componentType'], a.get('normalized', False)
    for s in g['skins']:
        d, t, c, _ = copy(s['inverseBindMatrices']); d = (d.reshape(-1, 4, 4).transpose(0, 2, 1) @ np.linalg.inv(M)).transpose(0, 2, 1).reshape(-1, 16); s['inverseBindMatrices'] = out.add(d, t, c)
    for an in g['animations']:
        for s in an['samplers']:
            ti, tt, tc, _ = copy(s['input']); d, t, c, nrm = copy(s['output'])
            if s.get('interpolation', 'LINEAR') != 'CUBICSPLINE' and len(d) > 2 and np.abs(d - d[0]).max() < 1e-6: ti = ti[[0, -1]]; d = d[[0, -1]]   # unbewegte Spur
            s['input'] = out.add(ti, tt, tc, minmax=True); s['output'] = out.add(d, t, c, normalized=nrm)
    g['meshes'] = meshes; g['materials'] = mats
    for k in ('images', 'textures', 'samplers', 'extensionsUsed', 'extensionsRequired'): g.pop(k, None)
    os.makedirs(os.path.join(ROOT, 'refined'), exist_ok=True); dst = os.path.join(ROOT, 'refined', name + '.glb'); out.save(g, dst)
    print(f'{name:12} {sum(len(l) - 2 for l in loops):5} -> {tris:5} Dreiecke, {len(uniq):5} Punkte, {os.path.getsize(path) // 1024} -> {os.path.getsize(dst) // 1024} KB')


if __name__ == '__main__':
    src = {os.path.basename(p).split('.')[0]: p for p in glob.glob(os.path.join(ROOT, '*.gltf'))}
    for p in glob.glob(os.path.join(ROOT, 'farm', '*.src.glb')): src['Farm_' + os.path.basename(p).split('.')[0]] = p
    for nm in (sys.argv[1:] or sorted(src)): refine(nm, src[nm])
