"""Fellzeichnung, Form und Materialrollen je Tierart für refine_animals.py.

coat(C, c): C = Grundfarbe je Punkt (linear). c.P Lage (Tiergröße = 1), c.U Lage 0…1 (quer, hoch, hinten→vorn), c.N Normale,
c.bone('Name', …) Anteil der Knochen, deren Name einen der Texte enthält, c.fur Maske „Fell".
"""
import numpy as np


def noise(P, freq, seed=0):
    """Weiches 3D-Rauschen in −1…1."""
    G = np.random.RandomState(seed).rand(32, 32, 32) * 2 - 1
    Q = P * freq + 100; I = np.floor(Q).astype(int); f = Q - I; f = f * f * (3 - 2 * f); out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = np.where(a, f[:, 0], 1 - f[:, 0]) * np.where(b, f[:, 1], 1 - f[:, 1]) * np.where(c, f[:, 2], 1 - f[:, 2])
                out = out + G[(I[:, 0] + a) % 32, (I[:, 1] + b) % 32, (I[:, 2] + c) % 32] * w
    return out


def cells(P, freq, seed=0):
    """Abstand zum nächsten zufällig versetzten Gitterpunkt: für Tupfen und Locken."""
    G = np.random.RandomState(seed).rand(16, 16, 16, 3); Q = P * freq + 50; I = np.floor(Q).astype(int); d = np.full(len(P), 9.)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                J = I + [a, b, c]; d = np.minimum(d, np.linalg.norm(J + .15 + .7 * G[J[:, 0] % 16, J[:, 1] % 16, J[:, 2] % 16] - Q, axis=1))
    return d


def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(C, col, t): return C + (np.asarray(col) - C) * np.asarray(t)[:, None]
def mul(C, f): return C * np.asarray(f)[:, None]


def belly(C, c, col, amount=.8): return mix(C, col, c.fur * step(-.25, -.85, c.N[:, 1]) * step(.12, .3, c.U[:, 1]) * (1 - c.bone('Tail', 'Ear')) * amount)
def spine(C, c, col, width=.05, amount=.8): return mix(C, col, c.fur * step(width, width * .35, np.abs(c.P[:, 0])) * step(.5, .85, c.N[:, 1]) * c.bone('Back', 'Torso', 'Body', 'Tail', 'Neck') * amount)
def stockings(C, c, col, top, soft=.1, amount=1): return mix(C, col, c.fur * step(top + soft, top - soft, c.U[:, 1] + .02 * noise(c.P, 20, 3)) * c.bone('Leg', 'FF', 'IK', 'Foot') * amount)


def horse(C, c):
    C = belly(C, c, [.3, .16, .07], .45); C = stockings(C, c, [.022, .014, .01], .2, .12)
    return mix(C, [.34, .16, .065], c.fur * .35 * step(.2, .8, c.N[:, 1]) * c.bone('Torso', 'Back', 'Body'))

def grey_horse(C, c):
    dap = step(.62, .3, cells(c.P, 15, 4)) * c.bone('Torso', 'Back', 'Body', 'Shoulder', 'UpperLeg') * step(.42, .52, c.U[:, 1])
    C = mix(C, [.62, .61, .56], c.fur * .6); C = mix(C, [.33, .34, .35], c.fur * .38 * (1 - dap) * c.bone('Torso', 'Back', 'Body', 'Shoulder', 'UpperLeg'))
    return stockings(C, c, [.2, .2, .21], .2, .12, .8)

def deer(C, c):
    C = mix(C, [.4, .17, .07], c.fur * .4 * step(-.2, .7, c.N[:, 1])); C = belly(C, c, [.62, .52, .4]); C = spine(C, c, [.12, .05, .025], .035, .7)
    return stockings(C, c, [.16, .075, .04], .15, .12, .7)

def stag(C, c):
    C = belly(C, c, [.5, .42, .31]); C = spine(C, c, [.08, .045, .02], .04)
    C = mix(C, [.1, .055, .025], c.fur * c.bone('Neck') * .35 * (1 + noise(c.P * [1, .35, 1], 26, 6)) * step(.6, .1, c.N[:, 1]))
    return stockings(C, c, [.1, .06, .03], .16, .12, .6)

def wolf(C, c):
    up = step(-.15, .75, c.N[:, 1] + .22 * noise(c.P, 16, 7)); body = c.bone('Back', 'Torso', 'Body', 'Neck', 'Tail', 'Shoulder')
    C = belly(C, c, [.5, .47, .4]); C = mix(C, [.045, .046, .05], c.fur * up * body * .72); C = stockings(C, c, [.42, .37, .29], .24, .12, .75)
    C = mix(C, [.2, .17, .13], c.fur * c.bone('Ear') * .5)
    return mix(C, [.02, .02, .022], c.fur * step(.12, .02, c.U[:, 2]) * .85)

def fox(C, c):
    C = mix(C, [.56, .17, .035], c.fur * (C[:, 0] > 3 * C[:, 2]) * .6); C = spine(C, c, [.24, .06, .015], .09, .6); C = belly(C, c, [.62, .58, .5])
    C = mix(C, [.03, .022, .02], c.fur * c.bone('Ear') * step(.8, .92, c.U[:, 1]) * .8)
    return mix(C, [.78, .75, .68], c.fur * step(.17, .09, c.U[:, 2]))

def husky(C, c):
    light = C.max(1) > .2
    C = mix(C, [.66, .66, .64], c.fur * light * .75); return mix(C, [.13, .135, .145], c.fur * ~light * step(.5, -.2, c.N[:, 1] + .2 * noise(c.P, 18, 3)) * .6)

def shiba(C, c):
    light = C[:, 2] > .2
    C = mix(C, [.72, .64, .5], c.fur * light * .7); C = mix(C, [.5, .22, .055], c.fur * ~light * .55); return spine(C, c, [.2, .08, .02], .1, .5)

def bull(C, c):
    C = mix(C, [.085, .043, .02], c.fur * step(.1, .9, c.N[:, 1]) * .8); return mix(C, [.05, .03, .02], c.fur * .45 * (1 + noise(c.P, 9, 5)))

def cow(C, c):
    patch = step(0, .2, noise(c.P * [.8, 1, 1], 5.2, 11) + .35 * noise(c.P, 13, 12)) * c.bone('Back', 'Torso', 'Body', 'Shoulder', 'UpperLeg', 'Neck', 'BackLeg')
    C = mix(C, [.31, .12, .028], c.fur * (C[:, 2] < .06) * .5); C = belly(C, c, [.66, .57, .44]); return mix(C, [.68, .6, .48], c.fur * patch * .95)

def donkey(C, c):
    C = belly(C, c, [.58, .57, .54], .9); C = spine(C, c, [.04, .036, .034], .03, .9)
    cross = step(.02, .008, np.abs(c.U[:, 2] - .585)) * step(.55, .62, c.U[:, 1]) * step(.95, .8, c.U[:, 1]) * c.bone('Torso', 'Shoulder', 'Back')
    C = mix(C, [.045, .04, .036], c.fur * cross * .8); return mix(C, [.6, .58, .55], c.fur * c.bone('Head') * step(.93, .97, c.U[:, 2]) * .8)

def wool(C, c, light, dark, freq=24):
    w = c.fur * c.wool; return mix(mix(C, light, w * .6), dark, w * .6 * step(.35, .8, cells(c.P, freq, 8)))

def alpaca(C, c): return wool(C, c, [.4, .25, .12], [.17, .095, .04])
def llama(C, c):
    C = belly(C, c, [.3, .18, .1], .7); return wool(C, c, [.19, .085, .04], [.07, .03, .014])
def sheep(C, c): return wool(C, c, [.82, .78, .69], [.42, .38, .31], 19)

def pig(C, c):
    C = mix(C, [.74, .36, .3], c.fur * .8); C = belly(C, c, [.82, .5, .42], .7); C = mix(C, [.6, .2, .19], c.fur * c.bone('Head') * step(.95, .985, c.U[:, 2]) * .8)
    return stockings(C, c, [.5, .2, .17], .16, .1, .5)

def pug(C, c):
    C = spine(C, c, [.2, .1, .04], .035, .5); return belly(C, c, [.72, .52, .3], .7)


def _normals(X, F):
    A = np.cross(X[F[:, 2]] - X[F[:, 0]], X[F[:, 3]] - X[F[:, 1]]); N = np.zeros_like(X)
    for k in range(4): np.add.at(N, F[:, k], A)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

def woolly(height, freq):
    """Lockige Wolle: Das Fell quillt zwischen den Furchen hervor. Die Maske `wool` läuft an Kopf und Beinen weich aus."""
    def shape(X, F, wool, size): return X + _normals(X, F) * (wool * height * size * (.55 - np.clip(cells(X / size, freq, 8), 0, 1)))[:, None]
    return shape


HOOFED = {'Hooves': 'hoof', 'Horns': 'hoof', 'Eyes_Black': 'eye', 'Eye_Black': 'eye', 'Eye_Dark': 'eye', 'Eyes_White': 'eye', 'Eye_White': 'eye', 'Hair': 'hair'}
HUSKY = {'Material.006': 'nose', 'Material.002': 'eye', 'Material.003': 'eye'}
SPECIES = {
    'Horse': dict(roles=HOOFED, coat=horse), 'Horse_White': dict(roles=HOOFED, coat=grey_horse),
    'Deer': dict(roles=HOOFED, coat=deer), 'Stag': dict(roles={'Material.001': 'hoof', 'Material.011': 'eye'}, coat=stag),
    'Bull': dict(roles=HOOFED, coat=bull), 'Cow': dict(roles=HOOFED, coat=cow), 'Donkey': dict(roles=HOOFED, coat=donkey),
    'Alpaca': dict(roles=HOOFED, coat=alpaca, wool=['Main', 'Main_Light'], shape=woolly(.012, 24)),
    'Wolf': dict(roles={'Nose': 'nose', 'Eyes_Black': 'eye'}, coat=wolf), 'Fox': dict(roles={'Black': 'nose', 'Eyes': 'eye'}, coat=fox),
    'Husky': dict(roles=HUSKY, coat=husky), 'ShibaInu': dict(roles={'Black': 'nose', 'Eyes_Black': 'eye', 'Eyes_White': 'eye', 'Eyes_Pupil': 'eye'}, coat=shiba),
    # Hoftiere: noch gröber, deshalb zweimal unterteilt; eyes = Lage im Kopf (quer, hoch, hinten→vorn; 0…1) und Radius
    'Farm_Pig': dict(roles={'Material': 'hoof'}, coat=pig, levels=2, eyes=(.45, .68, .62, .0085)),
    'Farm_Sheep': dict(roles={}, paint={'Black': [.035, .03, .028]}, coat=sheep, levels=2, wool=['White'], shape=woolly(.03, 19), eyes=(.5, .64, .55, .011)),
    'Farm_Llama': dict(roles={'Grey': 'hoof'}, paint={'Brown': [.12, .05, .024]}, coat=llama, levels=2, wool=['Brown'], shape=woolly(.014, 24), eyes=(.6, .66, .5, .0095)),
    'Farm_Pug': dict(roles={}, paint={'Brown': [.025, .018, .015]}, coat=pug, levels=2, eyes=(.56, .62, .86, .023)),
}
