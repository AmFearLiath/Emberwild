"""Emberwild – Charakter-Pipeline (Engine-Paket E3).

Packt die Quaternius-Figuren (CC0) aus downloads/ zu kompakten GLB-Dateien für das Spiel:

  assets/models/characters/<id>.glb     ein Körper/Outfit je Datei (Skin + Materialien, Texturen verkleinert)
  assets/models/characters/anims_*.glb  Animationen der Universal Animation Library 1 + 2 ohne Mesh, in Gruppen
                                        (core = Held, life = NPCs, monster = Gegner)

Alle Teile nutzen dasselbe 65-Knochen-Skelett (root, pelvis, spine_01 … hand_r …), daher passen jede Figur und
jeder Clip zusammen. Texturen werden auf TEX_SIZE verkleinert und als JPEG eingebettet (Normalen mit höherer Qualität).

Aufruf (im Projektordner):  python tools/characters/build_characters.py
Danach die Dateien in src/core/assetIndex.js eintragen (das Skript gibt die Liste aus).
"""
import io
import json
import os
import struct
import sys
import zipfile

import numpy as np

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'models', 'characters')
DL = os.path.join(ROOT, 'downloads')
OUTFITS = os.path.join(DL, 'characters', 'Modular Character Outfits - Fantasy[Standard]', 'Exports', 'glTF (Godot-Unreal)', 'Outfits')
BASE = os.path.join(DL, 'characters', 'Universal Base Characters[Standard]', 'Base Characters', 'Godot - UE')
RACES_ZIP = os.path.join(DL, 'characters', 'Characters - Fantasy Races Kit[Standard].zip')
UAL_ZIPS = [
    (os.path.join(DL, 'assets', 'new', 'Universal Animation Library[Standard].zip'), 'Unreal-Godot/UAL1_Standard.glb'),
    (os.path.join(DL, 'assets', 'new', 'Universal Animation Library 2[Standard].zip'), 'Unreal-Godot/UAL2_Standard.glb'),
]

TEX_SIZE = {'base': 1024, 'normal': 1024, 'other': 512}

# Animationsdateien: core lädt mit dem Helden, life/monster erst bei Bedarf (NPCs, Gegner)
ANIM_GROUPS = {
    'anims_core': ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Roll', 'Death01', 'Hit_Chest', 'Hit_Head',
                   'Hit_Knockback', 'Sword_Idle', 'Sword_Attack', 'Sword_Regular_A', 'Sword_Regular_B', 'Sword_Regular_C',
                   'Sword_Heavy_Combo', 'Sword_Dash', 'Sword_Block', 'Idle_Shield_Loop', 'Shield_Dash', 'Shield_OneShot',
                   'Spell_Simple_Enter', 'Spell_Simple_Idle_Loop', 'Spell_Simple_Shoot', 'Spell_Simple_Exit', 'Punch_Jab',
                   'Punch_Cross', 'Melee_Hook', 'OverhandThrow', 'Interact', 'Consume', 'Chest_Open'],
    'anims_life': ['Idle_Talking_Loop', 'Idle_FoldArms_Loop', 'Sitting_Enter', 'Sitting_Idle_Loop', 'Sitting_Exit',
                   'Farm_Harvest', 'Farm_PlantSeed', 'Farm_Watering', 'TreeChopping_Loop', 'Walk_Carry_Loop',
                   'Idle_Torch_Loop', 'Idle_Lantern_Loop', 'Yes', 'Idle_No_Loop', 'Walk_Formal_Loop', 'PickUp_Table',
                   'Fixing_Kneeling', 'Dance_Loop'],
    'anims_monster': ['Zombie_Idle_Loop', 'Zombie_Walk_Fwd_Loop', 'Zombie_Scratch', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop',
                      'Jump_Start', 'Jump_Loop', 'Jump_Land', 'NinjaJump_Start', 'NinjaJump_Idle_Loop', 'NinjaJump_Land'],
}

# id → Quelle. 'gltf': Datei im Ordner; 'zip': GLB im Fantasy-Races-Kit
CHARACTERS = {
    'male_ranger': ('gltf', os.path.join(OUTFITS, 'Male_Ranger.gltf')),
    'female_ranger': ('gltf', os.path.join(OUTFITS, 'Female_Ranger.gltf')),
    'male_peasant': ('gltf', os.path.join(OUTFITS, 'Male_Peasant.gltf')),
    'female_peasant': ('gltf', os.path.join(OUTFITS, 'Female_Peasant.gltf')),
    'elf_male': ('zip', 'Elf_Male.glb'),
    'elf_female': ('zip', 'Elf_Female.glb'),
    'orc_male': ('zip', 'Orc_Male.glb'),
    'orc_female': ('zip', 'Orc_Female.glb'),
}


# ---------------------------------------------------------------------------------------------- GLB lesen/schreiben

def read_glb(data):
    if data[:4] != b'glTF':
        raise ValueError('kein GLB')
    off = 12
    doc, binary = None, b''
    while off < len(data):
        length, kind = struct.unpack('<II', data[off:off + 8])
        chunk = data[off + 8:off + 8 + length]
        if kind == 0x4E4F534A:
            doc = json.loads(chunk)
        elif kind == 0x004E4942:
            binary = chunk
        off += 8 + length
    return doc, [binary]


def read_gltf(path):
    doc = json.load(open(path, encoding='utf-8'))
    folder = os.path.dirname(path)
    buffers = [open(os.path.join(folder, b['uri']), 'rb').read() for b in doc['buffers']]
    return doc, buffers, folder


def view_bytes(doc, buffers, index):
    v = doc['bufferViews'][index]
    start = v.get('byteOffset', 0)
    return buffers[v['buffer']][start:start + v['byteLength']]


def write_glb(doc, binary, path):
    js = json.dumps(doc, separators=(',', ':')).encode('utf-8')
    js += b' ' * ((4 - len(js) % 4) % 4)
    binary += b'\0' * ((4 - len(binary) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(binary)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        f.write(struct.pack('<II', len(binary), 0x004E4942) + binary)


class Packer:
    """Sammelt Daten für einen einzigen GLB-Puffer."""

    def __init__(self):
        self.blob = bytearray()
        self.views = []

    def add(self, data, target=None, stride=None):
        while len(self.blob) % 4:
            self.blob.append(0)
        view = {'buffer': 0, 'byteOffset': len(self.blob), 'byteLength': len(data)}
        if target is not None:
            view['target'] = target
        if stride is not None:
            view['byteStride'] = stride
        self.blob.extend(data)
        self.views.append(view)
        return len(self.views) - 1


# ---------------------------------------------------------------------------------------------- Texturen

def texture_kind(doc, image_index):
    """base | normal | other – je nachdem, in welchem Materialslot das Bild steckt."""
    for m in doc.get('materials', []):
        pbr = m.get('pbrMetallicRoughness', {})
        for slot, info in (('base', pbr.get('baseColorTexture')), ('normal', m.get('normalTexture'))):
            if info and doc['textures'][info['index']].get('source') == image_index:
                return slot
    return 'other'


def shrink_image(raw, kind):
    img = Image.open(io.BytesIO(raw))
    has_alpha = img.mode in ('RGBA', 'LA') and kind == 'base' and img.getextrema()[-1][0] < 250
    size = TEX_SIZE[kind]
    if max(img.size) > size:
        img = img.resize((size, size) if img.size[0] == img.size[1] else (size, int(img.size[1] * size / img.size[0])), Image.LANCZOS)
    out = io.BytesIO()
    if has_alpha:
        img.save(out, 'PNG', optimize=True)
        return out.getvalue(), 'image/png'
    img.convert('RGB').save(out, 'JPEG', quality=92 if kind == 'normal' else 85, optimize=True)
    return out.getvalue(), 'image/jpeg'


# ---------------------------------------------------------------------------------------------- Figuren

def build_character(char_id, doc, buffers, folder):
    packer = Packer()
    view_map = {}
    for i, _ in enumerate(doc.get('bufferViews', [])):
        if any(img.get('bufferView') == i for img in doc.get('images', [])):
            continue  # Bilder werden neu kodiert
        v = doc['bufferViews'][i]
        view_map[i] = packer.add(view_bytes(doc, buffers, i), v.get('target'), v.get('byteStride'))
    for acc in doc.get('accessors', []):
        if 'bufferView' in acc:
            acc['bufferView'] = view_map[acc['bufferView']]
        sparse = acc.get('sparse')      # Morph-Ziele der Fantasy Races (Gesichtsausdrücke)
        if sparse:
            sparse['indices']['bufferView'] = view_map[sparse['indices']['bufferView']]
            sparse['values']['bufferView'] = view_map[sparse['values']['bufferView']]
    cache = {}
    for idx, img in enumerate(doc.get('images', [])):
        if 'uri' in img:
            raw = open(os.path.join(folder, img['uri']), 'rb').read()
        else:
            raw = view_bytes(doc, buffers, img['bufferView'])
        key = (img.get('uri') or img.get('name') or idx, texture_kind(doc, idx))
        if key not in cache:
            data, mime = shrink_image(raw, key[1])
            cache[key] = (packer.add(data), mime)
        view, mime = cache[key]
        doc['images'][idx] = {'bufferView': view, 'mimeType': mime, 'name': img.get('name') or os.path.splitext(os.path.basename(img.get('uri', f'img{idx}')))[0]}
    doc['bufferViews'] = packer.views
    doc['buffers'] = [{'byteLength': len(packer.blob)}]
    doc.pop('animations', None)
    doc.setdefault('asset', {})['generator'] = 'Emberwild build_characters.py'
    doc['asset'].setdefault('extras', {})['emberwild'] = {'id': char_id, 'source': 'Quaternius (CC0)'}
    path = os.path.join(OUT, f'{char_id}.glb')
    write_glb(doc, bytes(packer.blob), path)
    return path


# ---------------------------------------------------------------------------------------------- Köpfe
# Die Outfits enthalten keinen Kopf (Readme: „only the head of the model is required“). Aus der Basisfigur bleiben
# nur Dreiecke, deren Ecken überwiegend an Head/neck_01 hängen, dazu Augen und Augenbrauen. Zur Laufzeit wird der Kopf
# auf das Skelett des Outfits gebunden (characterKit.js).
HEADS = {
    'head_male': os.path.join(BASE, 'Superhero_Male_FullBody.gltf'),
    'head_female': os.path.join(BASE, 'Superhero_Female_FullBody.gltf'),
}
HEAD_BONES = ('Head', 'neck_01')
_NP = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
_NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def read_accessor(doc, buffers, index):
    acc = doc['accessors'][index]
    v = doc['bufferViews'][acc['bufferView']]
    dt = np.dtype(_NP[acc['componentType']])
    n = _NC[acc['type']]
    start = v.get('byteOffset', 0) + acc.get('byteOffset', 0)
    stride = v.get('byteStride') or dt.itemsize * n
    raw = buffers[v['buffer']]
    rows = [np.frombuffer(raw, dt, n, start + i * stride) for i in range(acc['count'])] if stride != dt.itemsize * n else None
    if rows is not None:
        return np.array(rows)
    return np.frombuffer(raw, dt, acc['count'] * n, start).reshape(acc['count'], n)


def fix_image_uris(doc, folder):
    """Einige Basis-gltf verweisen auf „…_png.png“, auf der Platte liegt „….png“."""
    for img in doc.get('images', []):
        uri = img.get('uri')
        if uri and not os.path.exists(os.path.join(folder, uri)):
            alt = uri.replace('_png.png', '.png')
            if os.path.exists(os.path.join(folder, alt)):
                img['uri'] = alt


def head_document(path):
    doc, buffers, folder = read_gltf(path)
    fix_image_uris(doc, folder)
    joints = doc['skins'][0]['joints']
    keep = {i for i, j in enumerate(joints) if doc['nodes'][j]['name'] in HEAD_BONES}
    body_mesh = max(range(len(doc['meshes'])), key=lambda m: doc['accessors'][doc['meshes'][m]['primitives'][0]['attributes']['POSITION']]['count'])
    extra = bytearray()
    for prim in doc['meshes'][body_mesh]['primitives']:
        jw = read_accessor(doc, buffers, prim['attributes']['JOINTS_0']).astype(np.int64)
        ww = read_accessor(doc, buffers, prim['attributes']['WEIGHTS_0']).astype(np.float32)
        head_w = (ww * np.isin(jw, list(keep))).sum(axis=1)
        idx = read_accessor(doc, buffers, prim['indices']).reshape(-1, 3).astype(np.uint32)
        tri = idx[(head_w[idx] >= 0.5).all(axis=1)]
        data = tri.astype(np.uint32).tobytes()
        doc['bufferViews'].append({'buffer': len(buffers), 'byteOffset': len(extra), 'byteLength': len(data), 'target': 34963})
        extra.extend(data)
        doc['accessors'].append({'bufferView': len(doc['bufferViews']) - 1, 'componentType': 5125, 'count': int(tri.size), 'type': 'SCALAR'})
        prim['indices'] = len(doc['accessors']) - 1
        print(f'  Kopf: {len(tri)} von {len(idx)} Dreiecken')
    doc['meshes'][body_mesh]['name'] = 'Head'
    buffers.append(bytes(extra))
    doc['buffers'].append({'byteLength': len(extra)})
    return doc, buffers, folder


# ---------------------------------------------------------------------------------------------- Animationen

def build_animation_library(group, wanted):
    """UAL1 + UAL2 → anims.glb: nur Skelett-Knoten und Animationen (keine Meshes, Skins, Materialien)."""
    sources = []
    for zpath, suffix in UAL_ZIPS:
        zf = zipfile.ZipFile(zpath)
        name = next(n for n in zf.namelist() if n.endswith(suffix))
        doc, buffers = read_glb(zf.read(name))
        sources.append((doc, buffers))
    base_doc = sources[0][0]
    # Skelett aus UAL1: Knoten ohne Mesh/Skin/Kamera, Hierarchie erhalten
    keep_nodes = []
    for n in base_doc['nodes']:
        keep_nodes.append({k: v for k, v in n.items() if k in ('name', 'children', 'translation', 'rotation', 'scale')})
    name_to_node = {n['name']: i for i, n in enumerate(keep_nodes)}
    packer = Packer()
    accessors = []
    animations = []
    seen = set()
    for doc, buffers in sources:
        acc_map = {}
        view_cache = {}

        def copy_accessor(index):
            if index in acc_map:
                return acc_map[index]
            acc = dict(doc['accessors'][index])
            src_view = acc['bufferView']
            if src_view not in view_cache:   # byteOffset des Accessors bleibt gültig: die ganze View wird kopiert
                view_cache[src_view] = packer.add(view_bytes(doc, buffers, src_view))
            acc['bufferView'] = view_cache[src_view]
            accessors.append(acc)
            acc_map[index] = len(accessors) - 1
            return acc_map[index]

        for anim in doc.get('animations', []):
            if anim['name'] in seen or anim['name'] not in wanted:
                continue
            seen.add(anim['name'])
            samplers = []
            channels = []
            for ch in anim['channels']:
                node_name = doc['nodes'][ch['target']['node']]['name']
                if node_name not in name_to_node:
                    continue
                s = anim['samplers'][ch['sampler']]
                samplers.append({'input': copy_accessor(s['input']), 'output': copy_accessor(s['output']), 'interpolation': s.get('interpolation', 'LINEAR')})
                channels.append({'sampler': len(samplers) - 1, 'target': {'node': name_to_node[node_name], 'path': ch['target']['path']}})
            animations.append({'name': anim['name'], 'samplers': samplers, 'channels': channels})
    roots = [i for i, n in enumerate(base_doc['nodes']) if not any(i in (m.get('children') or []) for m in base_doc['nodes'])]
    doc = {
        'asset': {'version': '2.0', 'generator': 'Emberwild build_characters.py', 'extras': {'emberwild': {'id': group, 'source': 'Quaternius Universal Animation Library 1+2 (CC0)'}}},
        'scene': 0,
        'scenes': [{'nodes': roots}],
        'nodes': keep_nodes,
        'accessors': accessors,
        'bufferViews': packer.views,
        'buffers': [{'byteLength': len(packer.blob)}],
        'animations': animations,
    }
    missing = sorted(set(wanted) - seen)
    if missing:
        raise SystemExit(f'{group}: Clips fehlen in der Bibliothek: {missing}')
    path = os.path.join(OUT, f'{group}.glb')
    write_glb(doc, bytes(packer.blob), path)
    return path, [a['name'] for a in animations]


def main():
    os.makedirs(OUT, exist_ok=True)
    written = []
    races = zipfile.ZipFile(RACES_ZIP)
    for char_id, (kind, src) in CHARACTERS.items():
        if kind == 'gltf':
            doc, buffers, folder = read_gltf(src)
        else:
            name = next(n for n in races.namelist() if n.endswith('/' + src))
            doc, buffers = read_glb(races.read(name))
            folder = None
        path = build_character(char_id, doc, buffers, folder)
        written.append(path)
        print(f'{char_id:16s} {os.path.getsize(path) // 1024:6d} KB')
    for head_id, src in HEADS.items():
        path = build_character(head_id, *head_document(src))
        written.append(path)
        print(f'{head_id:16s} {os.path.getsize(path) // 1024:6d} KB')
    for group, wanted in ANIM_GROUPS.items():
        path, clips = build_animation_library(group, set(wanted))
        written.append(path)
        print(f'{group:16s} {os.path.getsize(path) // 1024:6d} KB  ({len(clips)} Clips)')
    stale = os.path.join(OUT, 'anims.glb')
    if os.path.exists(stale):
        os.remove(stale)
    print('\nassetIndex-Einträge:')
    for p in written:
        print("  '" + os.path.relpath(p, ROOT).replace(os.sep, '/') + "',")


if __name__ == '__main__':
    sys.exit(main())
