"""Emberwild – Helden-Teile bauen (Blender 4.2, headless).

Aufruf (im Projektordner):
  F:/_blender/blender.exe -b --factory-startup --python tools/hero/build_parts.py -- [--preview] [--sex m|f] [teil …]

Schreibt assets/models/hero/parts/<teil>_<m|f>.glb (Körperteile, mit Skelett) bzw. <teil>.glb (Waffen, starr)
und assets/models/hero/parts/manifest.json (Punkte, Dreiecke je Datei). Der Katalog mit Namen, Slots und
Grundfarben steht in src/data/hero/parts.js.
"""
import json
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blender'))
import kit  # noqa: E402
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glbio  # noqa: E402
import sets  # noqa: E402

OUT = os.path.join(kit.ROOT, 'assets', 'models', 'hero', 'parts')
PREVIEW = os.path.join(kit.ROOT, 'scratch', 'hero_preview')


def main(argv):
    args = argv[argv.index('--') + 1:] if '--' in argv else []
    preview = '--preview' in args
    noexport = '--noexport' in args
    sexes = ['m', 'f']
    if '--sex' in args:
        sexes = [args[args.index('--sex') + 1]]
    skip = {args[i + 1] for i, a in enumerate(args) if a in ('--sex', '--focus', '--views') and i + 1 < len(args)}
    wanted = [a for a in args if not a.startswith('--') and a not in skip]
    names = wanted or list(sets.PARTS)
    if '--outfit' in args:   # alle genannten Teile zusammen am Körper zeigen (ohne Export)
        os.makedirs(PREVIEW, exist_ok=True)
        for sex in sexes:
            kit.reset()
            body = kit.Body(sex)
            for name in names:
                sets.PARTS[name]['build'](body)
            tag = '+'.join(n.split('_', 1)[0] for n in names[:1]) + str(len(names))
            kw = {}
            if '--focus' in args:
                fx, fz, sc = map(float, args[args.index('--focus') + 1].split(','))
                kw = {'focus': (fx, fz), 'scale': sc}
                tag += '_zoom'
            if '--views' in args:
                kw['views'] = tuple(map(float, args[args.index('--views') + 1].split(',')))
            kit.preview(os.path.join(PREVIEW, f'outfit_{tag}_{sex}'), **kw)
        return
    man_path = os.path.join(OUT, 'manifest.json')
    manifest = json.load(open(man_path)) if os.path.exists(man_path) else {}
    for name in names:
        spec = sets.PARTS[name]
        for sex in (sexes if not spec.get('rigid') else ['m']):
            t0 = time.time()
            kit.reset()
            body = kit.Body(sex)
            obj = spec['build'](body)
            key = name if spec.get('rigid') else f'{name}_{sex}'
            if preview:
                os.makedirs(PREVIEW, exist_ok=True)
                if spec.get('rigid'):
                    body.hide()
                kit.preview(os.path.join(PREVIEW, key), **spec.get('view', {}))
            if noexport:
                continue
            path = os.path.join(OUT, key + '.glb')
            if spec.get('rigid'):
                body.hide()
                info = kit.finish_rigid(obj, path)
            else:
                info = kit.finish(obj, body, path)
            glbio.pack(path)
            info['kb'] = os.path.getsize(path) // 1024
            manifest[key] = info
            print(f'TEIL {key:28s} {info["verts"]:6d} Punkte {info["tris"]:6d} Dreiecke {info["kb"]:5d} KB  {time.time() - t0:5.1f}s', flush=True)
    if not noexport:
        os.makedirs(OUT, exist_ok=True)
        json.dump(dict(sorted(manifest.items())), open(man_path, 'w'), indent=1)


main(sys.argv)
