"""Emberwild – Grundkörper der Helden packen: assets/models/characters/body_<m|f>.glb.

Quelle: Quaternius Universal Base Characters (CC0), ganzer Körper mit Kopf, Augen und Augenbrauen. Texturen
werden wie in tools/characters/build_characters.py verkleinert und als JPEG eingebettet.
Aufruf (im Projektordner):  python tools/hero/build_bodies.py
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'characters'))
import build_characters as bc  # noqa: E402

BODIES = {'body_m': 'Superhero_Male_FullBody.gltf', 'body_f': 'Superhero_Female_FullBody.gltf'}


def main():
    for out_id, name in BODIES.items():
        doc, buffers, folder = bc.read_gltf(os.path.join(bc.BASE, name))
        bc.fix_image_uris(doc, folder)
        path = bc.build_character(out_id, doc, buffers, folder)
        print(f'{out_id:8s} {os.path.getsize(path) // 1024:6d} KB  {os.path.relpath(path, bc.ROOT)}')


if __name__ == '__main__':
    main()
