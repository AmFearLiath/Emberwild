"""Kleine GLB/glTF-Lesehilfe für die Helden-Werkzeuge (numpy)."""
import json, os, struct
import numpy as np

_NP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
_NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def load(path):
    if path.endswith('.glb'):
        data = open(path, 'rb').read()
        off, doc, binary = 12, None, b''
        while off < len(data):
            length, kind = struct.unpack('<II', data[off:off + 8])
            chunk = data[off + 8:off + 8 + length]
            if kind == 0x4E4F534A:
                doc = json.loads(chunk)
            elif kind == 0x004E4942:
                binary = chunk
            off += 8 + length
        return doc, [binary]
    doc = json.load(open(path, encoding='utf-8'))
    folder = os.path.dirname(path)
    return doc, [open(os.path.join(folder, b['uri']), 'rb').read() for b in doc['buffers']]


def accessor(doc, bufs, index):
    acc = doc['accessors'][index]
    v = doc['bufferViews'][acc['bufferView']]
    dt = np.dtype(_NP[acc['componentType']])
    n = _NC[acc['type']]
    start = v.get('byteOffset', 0) + acc.get('byteOffset', 0)
    stride = v.get('byteStride') or dt.itemsize * n
    raw = bufs[v['buffer']]
    if stride != dt.itemsize * n:
        return np.array([np.frombuffer(raw, dt, n, start + i * stride) for i in range(acc['count'])])
    out = np.frombuffer(raw, dt, acc['count'] * n, start).reshape(acc['count'], n)
    if acc.get('normalized'):
        out = out.astype(np.float32) / np.iinfo(dt).max
    return out


def mesh_by_name(doc, name):
    return next(m for m in doc['meshes'] if m['name'] == name or name in m['name'])


def joint_names(doc, skin=0):
    return [doc['nodes'][j]['name'] for j in doc['skins'][skin]['joints']]


# ------------------------------------------------------------------------------------------------ Packen
def save(path, doc, binary):
    js = json.dumps(doc, separators=(',', ':')).encode('utf-8')
    js += b' ' * (-len(js) % 4)
    binary += b'\0' * (-len(binary) % 4)
    total = 12 + 8 + len(js) + 8 + len(binary)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        f.write(struct.pack('<II', len(binary), 0x004E4942) + binary)


def pack(path):
    """Teil-GLB verkleinern: Farben/Gewichte als normierte 8-Bit-Werte, Normalen als 8-Bit (KHR_mesh_quantization),
    Indizes als 16-Bit, wo es reicht. Alles andere (Skelett, Knoten) bleibt unverändert."""
    doc, bufs = load(path)
    arrays = []                      # (accessor index, np-array, componentType, normalized, target)
    for i, acc in enumerate(doc['accessors']):
        arrays.append([i, accessor(doc, bufs, i).copy() if 'bufferView' in acc else None, acc['componentType'], acc.get('normalized', False), None])
    quant = False
    for m in doc['meshes']:
        for p in m['primitives']:
            at = p['attributes']
            for k, v in at.items():
                a = arrays[v]
                if k.startswith('COLOR_') or k.startswith('WEIGHTS_'):
                    f = a[1].astype(np.float64)
                    if k.startswith('WEIGHTS_'):
                        q = np.round(f * 255).astype(np.int32)
                        # Rundung so ausgleichen, dass die Summe 255 bleibt
                        d = 255 - q.sum(1)
                        j = np.argmax(f, 1)
                        q[np.arange(len(q)), j] += d
                        a[1] = np.clip(q, 0, 255).astype(np.uint8)
                    else:
                        a[1] = np.clip(np.round(f * 255), 0, 255).astype(np.uint8)
                    a[2], a[3] = 5121, True
                elif k == 'NORMAL':
                    f = a[1].astype(np.float64)
                    f /= np.maximum(np.linalg.norm(f, axis=1, keepdims=True), 1e-9)
                    a[1] = np.clip(np.round(f * 127), -127, 127).astype(np.int8)
                    a[1] = np.concatenate([a[1], np.zeros((len(a[1]), 1), np.int8)], 1)   # 4-Byte-Ausrichtung
                    a[2], a[3] = 5120, True
                    a[4] = 'VEC4'
                    quant = True
                a[1] = a[1]
            if 'indices' in p:
                a = arrays[p['indices']]
                if a[1].max() < 65535:
                    a[1], a[2] = a[1].astype(np.uint16), 5123
    # Normale als VEC4 ist nicht erlaubt → als VEC3 mit byteStride 4 ablegen
    out = bytearray()
    views = []
    for i, a, ct, norm, typ in arrays:
        acc = doc['accessors'][i]
        if a is None:
            continue
        while len(out) % 4:
            out.append(0)
        data = np.ascontiguousarray(a).tobytes()
        view = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(data)}
        if typ == 'VEC4' and acc['type'] == 'VEC3':
            view['byteStride'] = 4
        elif acc['type'] != 'SCALAR' and acc.get('bufferView') is not None and doc['bufferViews'][acc['bufferView']].get('target') == 34962:
            view['target'] = 34962
        if acc['type'] == 'SCALAR' and ct in (5123, 5125) and i in {p.get('indices') for m in doc['meshes'] for p in m['primitives']}:
            view['target'] = 34963
        out += data
        views.append(view)
        acc['bufferView'] = len(views) - 1
        acc.pop('byteOffset', None)
        acc['componentType'] = ct
        if norm:
            acc['normalized'] = True
        else:
            acc.pop('normalized', None)
    # Bilder/andere Views gibt es in Teil-Dateien nicht; sicherheitshalber prüfen
    if any('bufferView' in im for im in doc.get('images', [])):
        return False
    doc['bufferViews'] = views
    doc['buffers'] = [{'byteLength': len(out)}]
    if quant:
        for key in ('extensionsUsed', 'extensionsRequired'):
            doc[key] = sorted(set(doc.get(key, [])) | {'KHR_mesh_quantization'})
    save(path, doc, bytes(out))
    return True
