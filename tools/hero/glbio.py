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
