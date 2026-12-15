"""
Builds public/models/character/developer-character.glb

A rigged, stylised 3D software engineer built from the CC0 MakeHuman base mesh,
sculpted with MakeHuman shape targets toward the owner's reference images, then
dressed procedurally: black button-up shirt with rolled sleeves, beige trousers,
grey/white sneakers, black wristwatch, black rectangular glasses, short hair,
moustache and short beard.

Usage:
  python3 build_character.py <makehuman/data dir> <output.glb>

Edit likeness.py to change face/body shape, the COLORS dict below for colours.
"""
import io
import json
import math
import os
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree

sys.path.insert(0, os.path.dirname(__file__))
from mhcore import Base, skeleton  # noqa: E402
import likeness  # noqa: E402

DATA, OUT = sys.argv[1], sys.argv[2]

COLORS = {
    'skin': '#a26e4f',
    'shirt': '#0a0a0b',
    'trousers': '#b2a48b',
    'shoe_grey': '#6f7176',
    'shoe_white': '#d9d8d3',
    'hair': '#17120f',
    'beard': '#1a1512',
    'glasses': '#0b0b0c',
    'watch': '#0d0d0f',
    'button': '#d9d6d0',
    'lips': '#9a5a4c',
}


def srgb_to_linear(hexstr):
    c = np.array([int(hexstr[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# ---------------------------------------------------------------- shape
base = Base(DATA)
SIDE_DIRS = {'l-cheek': 'cheek', 'l-eye': 'eyes'}
for k, w in likeness.MACRO.items():
    base.target(k, w)
for k, w in likeness.FACE.items():
    if '/' in k:
        base.target(k, w)
    else:
        prefix = next(p for p in SIDE_DIRS if k.startswith(p))
        for side in 'lr':
            base.target(f'{SIDE_DIRS[prefix]}/{side}{k[1:]}.target', w)

V = base.coords()
bones, mh_weights = skeleton(DATA, V)
NV = len(V)

# per-vertex weights (top 4) from MakeHuman weights
bone_names = list(bones.keys())
bone_index = {n: i for i, n in enumerate(bone_names)}
vw = [[] for _ in range(NV)]
for bname, lst in mh_weights.items():
    if bname not in bone_index:
        continue
    for vi, w in lst:
        vw[vi].append((w, bone_index[bname]))
VJ = np.zeros((NV, 4), dtype=np.uint16)
VW = np.zeros((NV, 4), dtype=np.float32)
dominant = np.full(NV, -1)
for i, lst in enumerate(vw):
    lst.sort(reverse=True)
    lst = lst[:4]
    s = sum(w for w, _ in lst) or 1
    for k, (w, b) in enumerate(lst):
        VJ[i, k] = b
        VW[i, k] = w / s
    if lst:
        dominant[i] = lst[0][1]
dom_name = np.array([bone_names[d] if d >= 0 else '' for d in dominant])


def joint(name, end='head'):
    return bones[name][end]


# landmarks
EYE_L, EYE_R = joint('eye.L'), joint('eye.R')
EYE = (EYE_L + EYE_R) / 2
IPD = np.linalg.norm(EYE_L - EYE_R)
HEAD_C = (joint('head') + joint('head', 'tail')) / 2
NECK = joint('neck01')
LEFT_X = 1.0 if EYE_L[0] > 0 else -1.0   # character's left side sign
print('height', V[:, 1].max(), 'IPD', IPD, 'left x sign', LEFT_X)

# ---------------------------------------------------------------- geometry helpers
faces_all = base.faces
fuv_all = base.fuv
fgroup = base.fgroup


def faces_of(group):
    return [i for i, g in enumerate(fgroup) if g == group]


def vertex_normals(verts, faces):
    n = np.zeros_like(verts)
    for f in faces:
        tris = [(f[0], f[1], f[2])] + ([(f[0], f[2], f[3])] if len(f) == 4 else [])
        for a, b, c in tris:
            fn = np.cross(verts[b] - verts[a], verts[c] - verts[a])
            n[a] += fn
            n[b] += fn
            n[c] += fn
    ln = np.linalg.norm(n, axis=1, keepdims=True)
    ln[ln == 0] = 1
    return n / ln


BODY_F = faces_of('body')
TIGHT_F = faces_of('helper-tights')
N_BODY = vertex_normals(V, [faces_all[i] for i in BODY_F])
N_TIGHT = vertex_normals(V, [faces_all[i] for i in TIGHT_F])


class Prim:
    """Collects one glTF primitive (triangles, skinned)."""

    def __init__(self, name, material):
        self.name, self.material = name, material
        self.pos, self.nrm, self.uv, self.j, self.w, self.col, self.idx = [], [], [], [], [], [], []

    def add_vertex(self, p, n, uv, j, w, col=(1, 1, 1, 1)):
        self.pos.append(p)
        self.nrm.append(n)
        self.uv.append(uv)
        self.j.append(j)
        self.w.append(w)
        self.col.append(col)
        return len(self.pos) - 1

    def tri(self, a, b, c):
        self.idx += [a, b, c]


def shell(prim, face_ids, offset_fn, normals, color_fn=None, flip=False, clamp_fn=None):
    """Duplicate base faces, pushing each vertex along its normal by offset_fn(vi)."""
    remap = {}
    for fi in face_ids:
        f, fu = faces_all[fi], fuv_all[fi]
        ids = []
        for vi, ui in zip(f, fu):
            key = (vi, ui)
            if key not in remap:
                p = V[vi] + normals[vi] * offset_fn(vi)
                if clamp_fn:
                    p = clamp_fn(vi, p)
                col = color_fn(vi) if color_fn else (1, 1, 1, 1)
                remap[key] = prim.add_vertex(p, normals[vi], base.vt[ui] if len(base.vt) else (0, 0), VJ[vi], VW[vi], col)
            ids.append(remap[key])
        tris = [(ids[0], ids[1], ids[2])] + ([(ids[0], ids[2], ids[3])] if len(ids) == 4 else [])
        for a, b, c in tris:
            prim.tri(a, c, b) if flip else prim.tri(a, b, c)
    return remap


# ---------------------------------------------------------------- body-region masks
def name_has(*keys):
    return np.array([any(k in n for k in keys) for n in dom_name])


is_head = name_has('head', 'jaw', 'eye', 'oris', 'levator', 'oculi', 'orbicularis', 'risorius', 'temporalis', 'special', 'tongue')
is_neck = name_has('neck')
is_torso = name_has('spine', 'clavicle', 'breast', 'shoulder', 'root')
is_upperarm = name_has('upperarm')
is_lowerarm = name_has('lowerarm')
is_hand = name_has('wrist', 'finger', 'metacarpal')
is_pelvis = name_has('pelvis')
is_leg = name_has('upperleg', 'lowerleg')
is_foot = name_has('foot', 'toe')


def forearm_t(vi):
    """0 at elbow, 1 at wrist, for the arm the vertex belongs to."""
    p = V[vi]
    side = 'L' if p[0] * LEFT_X > 0 else 'R'
    e, w = joint(f'lowerarm01.{side}'), joint(f'wrist.{side}')
    d = w - e
    return float(np.dot(p - e, d) / np.dot(d, d))


SLEEVE_END = 0.24          # rolled sleeves end ~a quarter down the forearm
HIP_Y = joint('pelvis.L')[1]
ANKLE_Y = joint('foot.L')[1] + 0.035
HEM_Y = HIP_Y - 0.11       # untucked shirt hem
WAIST_Y = HIP_Y + 0.07


def in_vneck(p):
    """Open top button: a V of bare chest below the collar."""
    if p[2] < NECK[2] - 0.01:
        return False
    depth = NECK[1] - p[1]
    width = 0.042 * (1 - smooth(0.0, 0.115, depth))
    return depth > -0.03 and abs(p[0] - EYE[0]) < width


def in_shirt(vi, sleeve=None, hem=None):
    p = V[vi]
    sleeve = SLEEVE_END if sleeve is None else sleeve
    hem = HEM_Y if hem is None else hem
    if is_head[vi] or is_hand[vi]:
        return False
    if (is_torso[vi] or is_neck[vi]) and in_vneck(p):
        return False
    if is_neck[vi]:
        return p[1] < NECK[1] + 0.012
    if is_lowerarm[vi]:
        return forearm_t(vi) < sleeve
    if is_torso[vi] or is_upperarm[vi]:
        return True
    if is_pelvis[vi] or is_leg[vi]:
        return p[1] > hem
    return False


def arm_axis(vi):
    side = 'L' if V[vi][0] * LEFT_X > 0 else 'R'
    e, w = joint(f'lowerarm01.{side}'), joint(f'wrist.{side}')
    return e, w


def vwidth(y):
    return 0.042 * (1 - smooth(0.0, 0.115, NECK[1] - y))


def shirt_clamp(vi, p):
    if (is_torso[vi] or is_neck[vi]) and p[2] > NECK[2] - 0.01 and NECK[1] - p[1] > -0.03:
        w = vwidth(p[1])
        dx = p[0] - EYE[0]
        if abs(dx) < w and w > 0.002:
            sgn = np.sign(V[vi][0] - EYE[0]) or 1.0
            p = np.array([EYE[0] + sgn * w, p[1], p[2]])
    if is_neck[vi] and p[1] > NECK[1] + 0.012:
        p = np.array([p[0], NECK[1] + 0.012, p[2]])
    if is_lowerarm[vi]:
        e, w = arm_axis(vi)
        d = w - e
        t = np.dot(p - e, d) / np.dot(d, d)
        if t > SLEEVE_END:
            p = p - d * (t - SLEEVE_END)
    elif p[1] < HEM_Y:
        p = np.array([p[0], HEM_Y, p[2]])
    return p


def in_trousers(vi):
    p = V[vi]
    if is_pelvis[vi] or is_leg[vi] or (is_torso[vi] and p[1] < WAIST_Y):
        return p[1] > ANKLE_Y - 0.01
    return False


def in_shoe(vi):
    return is_foot[vi] or ((is_leg[vi]) and V[vi][1] < ANKLE_Y + 0.02)


# ---------------------------------------------------------------- face/hair masks
def face_local(p):
    """Coordinates relative to the eyes in units of IPD; z forward."""
    return (p[0] - EYE[0]) / IPD, (p[1] - EYE[1]) / IPD, (p[2] - HEAD_C[2]) / IPD


MOUTH = (joint('oris01', 'tail') + joint('oris05', 'tail')) / 2          # lip contact line
UPPER_LIP_TOP = 0.0088   # measured on the mask debug render
LOWER_LIP_BOT = 0.0098
MOUTH_HALF = abs(joint('oris03.L', 'tail')[0] - MOUTH[0]) + 0.004
CHIN = joint('jaw', 'tail')
print('lip top', round(UPPER_LIP_TOP, 4), 'lip bottom', round(LOWER_LIP_BOT, 4), 'mouth half', round(MOUTH_HALF, 4))
print('mouth', MOUTH.round(3), 'chin', CHIN.round(3), 'eye', EYE.round(3))


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


_temple = [V[vi] for vi in range(NV) if is_head[vi] and abs(V[vi][1] - EYE[1] - 0.012) < 0.008
           and abs(V[vi][0] - EYE[0]) < IPD * 1.15 and HEAD_C[2] - 0.03 < V[vi][2] < EYE[2]]
HALF_W = max(abs(p[0] - EYE[0]) for p in _temple)


def is_ear(p):
    rel = p - HEAD_C
    ang = abs(math.atan2(rel[0], rel[2]))
    dy = p[1] - EYE[1]
    return abs(p[0] - EYE[0]) > HALF_W + 0.006 and -0.045 < dy < 0.016 and 1.1 < ang < 2.2


HAIR_KNOTS = [(0.0, 0.064), (0.45, 0.069), (0.85, 0.052), (1.2, 0.012), (1.45, -0.022),
              (1.75, -0.02), (2.2, -0.05), (math.pi, -0.078)]


def hair_info(vi):
    """(in_region, offset). Offset tapers below zero under the hairline so the
    shell disappears into the scalp and the hairline follows a smooth contour."""
    if not (is_head[vi] or is_neck[vi]):
        return False, 0.0
    p = V[vi]
    rel = p - HEAD_C
    ang = abs(math.atan2(rel[0], rel[2]))
    dy = p[1] - EYE[1]
    h = np.interp(ang, [k[0] for k in HAIR_KNOTS], [k[1] for k in HAIR_KNOTS])
    if dy < h - 0.025:
        return False, 0.0
    if is_ear(p):
        return True, -0.004
    edge = smooth(h - 0.002, h + 0.010, dy)
    top = smooth(0.05, 0.12, dy)
    front = smooth(1.35, 0.15, ang)
    full = (0.0065 + smooth(0.015, 0.075, dy) * 0.014 + front * smooth(0.03, 0.095, dy) * 0.014
            + top * front * 0.006 + smooth(2.0, 2.8, ang) * 0.002)
    return True, full * edge - 0.0035 * (1 - edge)


def hair_amount(vi):
    return hair_info(vi)[1]


def beard_amount(p):
    """0..1 density of beard/moustache at a skin point."""
    if p[2] < HEAD_C[2] + 0.01:
        return 0.0
    dx = abs(p[0] - MOUTH[0])
    dy = p[1] - MOUTH[1]
    ut, lb = UPPER_LIP_TOP, LOWER_LIP_BOT
    # thin moustache just above the upper lip
    mous = smooth(ut - 0.001, ut + 0.002, dy) * (1 - smooth(ut + 0.007, ut + 0.011, dy))
    mous *= 1 - smooth(MOUTH_HALF - 0.002, MOUTH_HALF + 0.006, dx)
    # chin beard below the lower lip
    chin = (1 - smooth(-lb - 0.004, -lb - 0.001, dy)) * (1 - smooth(MOUTH_HALF * 0.85, MOUTH_HALF * 1.45, dx))
    chin *= smooth(CHIN[1] - 0.03, CHIN[1] - 0.012, p[1])
    # light stubble along the jaw line toward the ears
    jaw = (1 - smooth(-lb - 0.01, -lb + 0.004, dy)) * smooth(MOUTH_HALF * 0.9, MOUTH_HALF * 1.7, dx) * 0.42
    jaw *= smooth(CHIN[1] - 0.025, CHIN[1] + 0.0, p[1] + dx * 0.45)
    # small gap under the lip (soul patch kept narrow)
    gap = (1 - smooth(-lb - 0.012, -lb - 0.006, dy)) * smooth(-lb - 0.016, -lb - 0.012, dy) * smooth(0.004, 0.012, dx)
    return float(np.clip(max(mous, chin, jaw) - gap * 0.5, 0, 1))


def brow_amount(p):
    if p[2] < HEAD_C[2]:
        return 0.0
    out = 0.0
    for e in (EYE_L, EYE_R):
        dx = (p[0] - e[0]) * np.sign(e[0] - EYE[0])  # + toward temple
        arc = 0.0205 + 0.0022 * math.cos(np.clip(dx / 0.03, -1.5, 1.5)) - 0.001
        dy = p[1] - e[1] - arc
        width = 0.006 * (1 - smooth(0.012, 0.03, dx) * 0.45)
        a = (1 - smooth(width * 0.6, width, abs(dy))) * smooth(-0.019, -0.013, dx) * (1 - smooth(0.024, 0.031, dx))
        out = max(out, a)
    return float(out)


def lip_amount(p):
    if p[2] < HEAD_C[2]:
        return 0.0
    dx = abs(p[0] - MOUTH[0])
    dy = p[1] - MOUTH[1]
    up = (1 - smooth(UPPER_LIP_TOP * 0.75, UPPER_LIP_TOP, dy)) * smooth(-0.001, 0.001, dy)
    lo = (1 - smooth(LOWER_LIP_BOT * 0.7, LOWER_LIP_BOT, -dy)) * smooth(-0.001, 0.001, -dy)
    return float(max(up, lo) * (1 - smooth(MOUTH_HALF * 0.7, MOUTH_HALF * 0.98, dx)))


# ---------------------------------------------------------------- build primitives
prims = []
skin_rgb = srgb_to_linear(COLORS['skin'])
beard_rgb = srgb_to_linear(COLORS['beard'])
lip_rgb = srgb_to_linear(COLORS['lips'])

# 1) skin — only what clothing doesn't cover
skin = Prim('Skin', 'skin')
visible_body = []
for fi in BODY_F:
    f = faces_all[fi]
    covered = all(in_shirt(v) or in_trousers(v) or in_shoe(v) for v in f)
    if not covered:
        visible_body.append(fi)


DEBUG_MASKS = os.environ.get('DEBUG_MASKS') == '1'


def skin_color(vi):
    p = V[vi]
    if DEBUG_MASKS:
        return (1 + beard_amount(p) * 3, 1 + lip_amount(p) * 3, 1 + brow_amount(p) * 3, 1.0)
    b = beard_amount(p)
    br = brow_amount(p)
    lp = lip_amount(p)
    c = skin_rgb.copy()
    c = c * (1 - lp * 0.55) + lip_rgb * lp * 0.55
    dark = max(b * 0.6, br * 0.85)
    c = c * (1 - dark) + beard_rgb * dark
    return (*c / np.maximum(skin_rgb, 1e-4), 1.0)   # multiplies base colour


shell(skin, visible_body, lambda vi: 0.0, N_BODY, skin_color)
prims.append(skin)

# 2) shirt from the tights helper
shirt = Prim('Shirt', 'shirt')
def in_shirt_loose(vi):
    p = V[vi]
    if is_neck[vi] and not is_head[vi]:
        return p[1] < NECK[1] + 0.035 and not (p[2] > NECK[2] and abs(p[0] - EYE[0]) < vwidth(p[1]) - 0.012)
    if (is_torso[vi]) and p[2] > NECK[2] - 0.01 and abs(p[0] - EYE[0]) < vwidth(p[1]) - 0.012:
        return False
    if is_head[vi] or is_hand[vi]:
        return False
    if is_lowerarm[vi]:
        return forearm_t(vi) < SLEEVE_END + 0.12
    if is_torso[vi] or is_upperarm[vi]:
        return True
    if is_pelvis[vi] or is_leg[vi]:
        return p[1] > HEM_Y - 0.03
    return False


shirt_faces = [fi for fi in TIGHT_F if all(in_shirt_loose(v) for v in faces_all[fi])]


def shirt_offset(vi):
    if is_upperarm[vi] or is_lowerarm[vi]:
        return 0.009
    loose = smooth(WAIST_Y + 0.25, HEM_Y, V[vi][1])   # falls straight toward the hem
    return 0.011 + loose * 0.022


shell(shirt, shirt_faces, shirt_offset, N_TIGHT, clamp_fn=shirt_clamp)
prims.append(shirt)

# 3) trousers
trousers = Prim('Trousers', 'trousers')
trouser_faces = [fi for fi in TIGHT_F if all(in_trousers(v) for v in faces_all[fi])]


def trouser_offset(vi):
    lower = smooth(HIP_Y - 0.25, ANKLE_Y + 0.2, V[vi][1])  # straight cut: wider at shin
    thigh = smooth(HIP_Y + 0.02, HIP_Y - 0.12, V[vi][1]) * (1 - lower)
    under_shirt = smooth(HEM_Y - 0.04, HEM_Y + 0.02, V[vi][1])   # stay inside the shirt hem
    return (0.014 + thigh * 0.01 + lower * 0.017) * (1 - under_shirt * 0.55)


def trouser_clamp(vi, p):
    return np.array([p[0], max(p[1], ANKLE_Y + 0.012), p[2]])


trouser_faces = [fi for fi in TIGHT_F if all((is_pelvis[v] or is_leg[v] or (is_torso[v] and V[v][1] < WAIST_Y)) and V[v][1] > ANKLE_Y - 0.05 for v in faces_all[fi])]
shell(trousers, trouser_faces, trouser_offset, N_TIGHT, clamp_fn=trouser_clamp)
prims.append(trousers)

# 4) sneakers: lofted shoes fitted to each foot
shoes = Prim('Shoes', 'shoes')
grey = srgb_to_linear(COLORS['shoe_grey'])
white = srgb_to_linear(COLORS['shoe_white'])
for side in ('L', 'R'):
    fv = np.array([V[i] for i in range(NV) if is_foot[i] and (V[i][0] * LEFT_X > 0) == (side == 'L')])
    heel_z, toe_z = fv[:, 2].min() - 0.012, fv[:, 2].max() + 0.014
    cx = np.median(fv[:, 0])
    L = toe_z - heel_z
    half_w = (np.percentile(fv[:, 0], 98) - np.percentile(fv[:, 0], 2)) / 2 + 0.01
    sections, ring_n = 34, 28
    verts, cols, tris = [], [], []
    for si in range(sections + 1):
        t = si / sections
        z = heel_z + t * L
        # silhouette: width and height along the foot
        w = half_w * (0.72 + 0.28 * math.sin(min(1, t * 1.4) * math.pi / 2)) * (1 - 0.35 * smooth(0.82, 1.0, t))
        h = 0.118 * (1 - 0.5 * smooth(0.45, 0.95, t)) + 0.014
        h *= 1 - 0.55 * smooth(0.93, 1.0, t)
        w *= max(0.45, 1 - 0.6 * smooth(0.95, 1.0, t))
        xshift = (t - 0.5) * 0.012 * (1 if (side == 'L') == (LEFT_X > 0) else -1)
        for k in range(ring_n):
            a2 = k / ring_n * 2 * math.pi
            ca, sa = math.cos(a2), math.sin(a2)
            # superellipse cross-section with a flat bottom
            px = np.sign(ca) * abs(ca) ** 0.6 * w
            py = (np.sign(sa) * abs(sa) ** 0.7 * 0.5 + 0.5) * h - 0.012
            py = max(py, -0.012)
            pt = np.array([cx + xshift + px, py, z])
            verts.append(pt)
            lateral = abs(px) / (w + 1e-6)
            sole = py < 0.016
            toe_cap = t > 0.7 and py > 0.02
            heel = t < 0.2 and py > 0.022
            eyestay = 0.32 < t < 0.7 and py > h * 0.62 - 0.012 and lateral < 0.75
            stripe = 0.3 < t < 0.68 and abs(py - (0.03 + (t - 0.3) * 0.08)) < 0.008 and lateral > 0.75
            c = white if sole else (grey if (toe_cap or heel or eyestay or stripe) else white)
            cols.append(c)
    for si in range(sections):
        for k in range(ring_n):
            a0 = si * ring_n + k
            a1 = si * ring_n + (k + 1) % ring_n
            b0, b1 = a0 + ring_n, a1 + ring_n
            tris += [[a0, b0, b1], [a0, b1, a1]]
    # caps
    for end, rev in ((0, True), (sections, False)):
        c_idx = len(verts)
        verts.append(np.mean(verts[end * ring_n:(end + 1) * ring_n], axis=0))
        cols.append(cols[end * ring_n])
        for k in range(ring_n):
            a0, a1 = end * ring_n + k, end * ring_n + (k + 1) % ring_n
            tris.append([c_idx, a1, a0] if rev else [c_idx, a0, a1])
    verts = np.array(verts)
    tris = [[t3[0], t3[2], t3[1]] for t3 in tris]       # outward winding
    n = vertex_normals(verts, tris)
    start = len(shoes.pos)
    for i, pnt in enumerate(verts):
        jb = bone_index[f'foot.{side}'] if pnt[2] < heel_z + L * 0.7 else bone_index[f'toe1-1.{side}']
        shoes.add_vertex(pnt, n[i], (0, 0), (jb, 0, 0, 0), (1, 0, 0, 0), (*cols[i], 1.0))
    for t3 in tris:
        shoes.tri(start + t3[0], start + t3[1], start + t3[2])
prims.append(shoes)

# 5) hair: tapered shell, swept up/back at the front
hair = Prim('Hair', 'hair')
head_faces = [fi for fi in BODY_F if all(hair_info(v)[0] for v in faces_all[fi])]


def hair_clamp(vi, p):
    rel = V[vi] - HEAD_C
    ang = abs(math.atan2(rel[0], rel[2]))
    dy = V[vi][1] - EYE[1]
    lift = smooth(1.2, 0.1, ang) * smooth(0.04, 0.1, dy)
    return p + np.array([0, 0.02, 0.006]) * lift


shell(hair, head_faces, hair_amount, N_BODY, clamp_fn=hair_clamp)
prims.append(hair)

# 6) beard / moustache / brows as thin shells for real relief
for name, fn, thick, mat in (('Beard', beard_amount, 0.0018, 'beard'), ('Brows', brow_amount, 0.0012, 'beard')):
    pr = Prim(name, mat)
    ids = [fi for fi in visible_body if is_head[faces_all[fi][0]] and max(fn(V[v]) for v in faces_all[fi]) > 0.05]
    if ids:
        shell(pr, ids, lambda vi, fn=fn, t=thick: t * fn(V[vi]) + 0.0004, N_BODY,
              lambda vi, fn=fn: (1, 1, 1, float(np.clip(fn(V[vi]) * 1.3, 0, 1))))
        pr.uv = [np.array([pp[0] * 90 + pp[2] * 40, pp[1] * 90]) for pp in pr.pos]
        prims.append(pr)


# 7) eyes from the high-poly eye proxy (.mhclo fitting)
def fit_proxy(mhclo_path):
    lines = open(mhclo_path).read().split('\n')
    scales, refs, obj = {}, [], None
    mode = None
    for ln in lines:
        s = ln.strip()
        if not s or s.startswith('#'):
            continue
        p = s.split()
        if p[0] in ('x_scale', 'y_scale', 'z_scale'):
            v1, v2, ref = int(p[1]), int(p[2]), float(p[3])
            axis = 'xyz'.index(p[0][0])
            scales[axis] = abs(base.v0[v1, axis] + base.delta[v1, axis] - base.v0[v2, axis] - base.delta[v2, axis]) / ref
        elif p[0] == 'obj_file':
            obj = p[1]
        elif p[0] == 'verts':
            mode = 'verts'
        elif mode == 'verts' and len(p) == 9:
            refs.append(p)
        elif mode == 'verts' and len(p) == 1:
            refs.append([p[0], p[0], p[0], '1', '0', '0', '0', '0', '0'])
        elif mode == 'verts' and not p[0].lstrip('-').replace('.', '').isdigit():
            mode = None
    vdm = base.v0 + base.delta
    pts = []
    for r in refs:
        a, b, c = int(r[0]), int(r[1]), int(r[2])
        wa, wb, wc = float(r[3]), float(r[4]), float(r[5])
        off = np.array([float(r[6]) * scales.get(0, 1), float(r[7]) * scales.get(1, 1), float(r[8]) * scales.get(2, 1)])
        pts.append(wa * vdm[a] + wb * vdm[b] + wc * vdm[c] + off)
    pts = np.array(pts) * 0.1
    body_v = base.group_verts('body')
    pts[:, 1] -= (base.v0 + base.delta)[body_v, 1].min() * 0.1
    # parse obj
    vt, faces, fuvs = [], [], []
    for ln in open(os.path.join(os.path.dirname(mhclo_path), obj)):
        if ln.startswith('vt '):
            vt.append([float(x) for x in ln.split()[1:3]])
        elif ln.startswith('f '):
            q = [x.split('/') for x in ln.split()[1:]]
            faces.append([int(x[0]) - 1 for x in q])
            fuvs.append([int(x[1]) - 1 for x in q])
    return pts, np.array(vt), faces, fuvs


eye_pts, eye_vt, eye_faces, eye_fuv = fit_proxy(os.path.join(DATA, 'eyes/high-poly/high-poly.mhclo'))
eye_n = vertex_normals(eye_pts, eye_faces)
eyes = Prim('Eyes', 'eyes')
remap = {}
for f, fu in zip(eye_faces, eye_fuv):
    ids = []
    for vi, ui in zip(f, fu):
        if (vi, ui) not in remap:
            p = eye_pts[vi]
            side = 'eye.L' if p[0] * LEFT_X > 0 else 'eye.R'
            remap[(vi, ui)] = eyes.add_vertex(p, eye_n[vi], eye_vt[ui], (bone_index[side], 0, 0, 0), (1, 0, 0, 0))
        ids.append(remap[(vi, ui)])
    eyes.tri(ids[0], ids[1], ids[2])
    if len(ids) == 4:
        eyes.tri(ids[0], ids[2], ids[3])
prims.append(eyes)

# ---------------------------------------------------------------- procedural accessories
skin_tree = cKDTree(V[base.group_verts('body')])
body_idx = np.array(base.group_verts('body'))


def nearest_weights(p, exclude_hands=False):
    d, k = skin_tree.query(p, k=6)
    for kk in np.atleast_1d(k):
        vi = body_idx[kk]
        if exclude_hands and is_hand[vi]:
            continue
        return VJ[vi], VW[vi]
    vi = body_idx[np.atleast_1d(k)[0]]
    return VJ[vi], VW[vi]


def rigid(bone):
    return (bone_index[bone], 0, 0, 0), (1, 0, 0, 0)


def add_mesh(prim, verts, tris, weights_fn):
    verts = np.asarray(verts, dtype=np.float64)
    n = vertex_normals(verts, tris)
    start = len(prim.pos)
    for i, p in enumerate(verts):
        j, w = weights_fn(p)
        prim.add_vertex(p, n[i], (0, 0), j, w)
    for t in tris:
        prim.tri(start + t[0], start + t[1], start + t[2])


def tube_loop(path, profile_w, profile_h, frame_fn):
    """Sweep a rectangle along a closed path. frame_fn(i) -> (side_vec, up_vec)."""
    verts, tris = [], []
    m = len(path)
    for i, c in enumerate(path):
        s, u = frame_fn(i)
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            verts.append(c + s * a * profile_w / 2 + u * b * profile_h / 2)
    for i in range(m):
        j = (i + 1) % m
        for k in range(4):
            a, b = i * 4 + k, i * 4 + (k + 1) % 4
            c2, d2 = j * 4 + (k + 1) % 4, j * 4 + k
            tris += [[a, b, c2], [a, c2, d2]]
    return verts, tris


# glasses: rectangular frames fitted to the face
brow_z = max(V[vi][2] for vi in body_idx if abs(V[vi][1] - EYE[1] - 0.012) < 0.012 and abs(V[vi][0] - EYE[0]) < IPD)
lens_w, lens_h, corner = IPD * 0.88, IPD * 0.56, IPD * 0.12
frame_z = brow_z + 0.004
glasses = Prim('Glasses', 'glasses')
lenses = Prim('Lenses', 'lenses')
for e in (EYE_L, EYE_R):
    cx, cy = e[0], e[1] - IPD * 0.02
    path = []
    for qx, qy, start in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        ccx = cx + qx * (lens_w / 2 - corner)
        ccy = cy + qy * (lens_h / 2 - corner)
        for k in range(7):
            a = math.radians(start + k * 15)
            path.append(np.array([ccx + math.cos(a) * corner, ccy + math.sin(a) * corner, frame_z]))
    path = np.array(path)
    cen = np.array([cx, cy, frame_z])

    def frame_fn(i, path=path, cen=cen):
        out = path[i] - cen
        out[2] = 0
        out /= np.linalg.norm(out)
        return out, np.array([0, 0, 1.0])

    fv, ft = tube_loop(path, IPD * 0.062, IPD * 0.065, frame_fn)
    add_mesh(glasses, fv, ft, lambda p: rigid('head'))
    # lens
    lv = [cen + np.array([0, 0, -0.001])] + [p + np.array([0, 0, -0.001]) for p in path]
    lt = [[0, i + 1, (i + 1) % len(path) + 1] for i in range(len(path))]
    add_mesh(lenses, lv, lt, lambda p: rigid('head'))
# bridge
bx = abs(EYE_L[0] - EYE_R[0]) / 2 - lens_w / 2
bridge_c = np.array([EYE[0], EYE[1] + IPD * 0.08, frame_z])
bv = []
for sx in (-1, 1):
    for sy in (-1, 1):
        for sz in (-1, 1):
            bv.append(bridge_c + np.array([sx * (bx + 0.002), sy * IPD * 0.035, sz * IPD * 0.035]))
cube_t = [[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]]
add_mesh(glasses, bv, cube_t, lambda p: rigid('head'))
# temples run back along the side of the head to the ears
side_pts = [V[vi] for vi in body_idx if is_head[vi] and abs(V[vi][1] - EYE[1] - 0.012) < 0.008
            and abs(V[vi][0] - EYE[0]) < IPD * 1.15 and HEAD_C[2] - 0.03 < V[vi][2] < EYE[2]]
half_w = max(abs(p[0] - EYE[0]) for p in side_pts)
for e in (EYE_L, EYE_R):
    sgn = np.sign(e[0] - EYE[0])
    start = np.array([e[0] + sgn * (lens_w / 2 + 0.001), e[1] + lens_h * 0.28, frame_z - 0.003])
    hinge = np.array([EYE[0] + sgn * (half_w + 0.004), start[1], frame_z - 0.012])
    end = np.array([EYE[0] + sgn * (half_w + 0.003), e[1] + 0.006, HEAD_C[2] - 0.045])
    pts = [start, hinge, end]
    tv, tt = [], []
    for c in pts:
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            tv.append(c + np.array([a * 0.0016, b * 0.0028, 0]))
    for k in range(len(pts) - 1):
        for q in range(4):
            a, b = k * 4 + q, k * 4 + (q + 1) % 4
            tt += [[a, b, b + 4], [a, b + 4, a + 4]]
    add_mesh(glasses, tv, tt, lambda p: rigid('head'))
prims += [glasses, lenses]

# wristwatch on the left wrist
watch = Prim('Watch', 'watch')
side = 'L'
el, wr = joint(f'lowerarm01.{side}'), joint(f'wrist.{side}')
axis = (wr - el) / np.linalg.norm(wr - el)
centre = wr - axis * 0.028
ref = np.array([0, 1.0, 0])
s1 = np.cross(axis, ref)
s1 /= np.linalg.norm(s1)
s2 = np.cross(axis, s1)
near = [vi for vi in body_idx if is_lowerarm[vi] or is_hand[vi]]
radii = [np.linalg.norm((V[vi] - centre) - np.dot(V[vi] - centre, axis) * axis) for vi in near if abs(np.dot(V[vi] - centre, axis)) < 0.01]
r = (np.median(radii) if radii else 0.028) + 0.004
ring = [centre + (math.cos(a) * s1 * r * 1.05 + math.sin(a) * s2 * r * 0.82) for a in np.linspace(0, 2 * math.pi, 32, endpoint=False)]
wv, wt = tube_loop(ring, 0.004, 0.02, lambda i: (((ring[i] - centre) / np.linalg.norm(ring[i] - centre)), axis))
add_mesh(watch, wv, wt, lambda p: nearest_weights(p))
# watch case on top of the wrist (dorsal side = up when arm hangs)
dorsal = s2 if s2[1] > 0 else -s2
case_c = centre + dorsal * (r * 0.82 + 0.004)
cv = []
for a in (-1, 1):
    for b in (-1, 1):
        for c in (-1, 1):
            cv.append(case_c + axis * a * 0.021 + np.cross(axis, dorsal) * b * 0.018 + dorsal * c * 0.005)
add_mesh(watch, cv, cube_t, lambda p: nearest_weights(p))
prims.append(watch)

# shirt details: open collar, placket with buttons, rolled cuffs
details = Prim('ShirtDetails', 'shirt')
buttons = Prim('Buttons', 'button')
shirt_pts = np.array(shirt.pos)
shirt_tree = cKDTree(shirt_pts)
shirt_w = list(zip(shirt.j, shirt.w))


def shirt_weights(p):
    _, k = shirt_tree.query(p)
    return shirt_w[k]


# collar follows the shirt's real neckline (including the open V)
tri = np.array(shirt.idx).reshape(-1, 3)
pos_key = {}
canon = []
for i, pnt in enumerate(shirt_pts):
    k = tuple(np.round(pnt, 5))
    canon.append(pos_key.setdefault(k, i))
canon = np.array(canon)
ecount = {}
for t in tri:
    for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
        a, b = canon[a], canon[b]
        key = (min(a, b), max(a, b))
        ecount[key] = ecount.get(key, 0) + 1
neck_edges = [k for k, c in ecount.items() if c == 1 and shirt_pts[k[0]][1] > NECK[1] - 0.14 and shirt_pts[k[1]][1] > NECK[1] - 0.14
              and not is_lowerarm[0]]
adj = {}
for a, b in neck_edges:
    adj.setdefault(a, []).append(b)
    adj.setdefault(b, []).append(a)
loop = []
if adj:
    startv = max(adj, key=lambda v: -shirt_pts[v][2])     # start at the back of the neck
    prev, cur = None, startv
    while True:
        loop.append(cur)
        nxt = [n for n in adj[cur] if n != prev]
        if not nxt or nxt[0] == startv or len(loop) > 2000:
            break
        prev, cur = cur, nxt[0]
up = np.array([0, 1.0, 0])
loop_pts = np.array([shirt_pts[v] for v in loop])
for _ in range(6):
    loop_pts[1:-1] = loop_pts[1:-1] * 0.5 + (loop_pts[:-2] + loop_pts[2:]) * 0.25
cv, ct = [], []
for p0 in loop_pts:
    d = p0 - np.array([NECK[0], p0[1], NECK[2]])
    d[1] = 0
    d /= np.linalg.norm(d) + 1e-9
    frontness = smooth(0.3, 0.9, d[2])
    d = d * (1 - frontness) + np.array([np.sign(p0[0] - EYE[0]) or 1.0, 0, 0.25]) * frontness
    d /= np.linalg.norm(d)
    lapel = smooth(NECK[1] - 0.005, NECK[1] - 0.06, p0[1])
    top = p0 + (up * 0.028 + d * 0.006) * (1 - lapel) + (d * 0.006 + up * 0.002) * lapel
    flap = top + (d * 0.014 - up * 0.024) * (1 - lapel) + (d * 0.02 - up * 0.006 + np.array([0, 0, 0.003])) * lapel
    cv += [p0 - d * 0.009 - up * 0.004, top, flap]
for i in range(len(loop) - 1):
    a = i * 3
    for k in range(2):
        ct += [[a + k, a + 3 + k, a + 4 + k], [a + k, a + 4 + k, a + 1 + k]]
        ct += [[a + k, a + 4 + k, a + 3 + k], [a + k, a + 1 + k, a + 4 + k]]
if cv:
    add_mesh(details, cv, ct, shirt_weights)
print('collar loop vertices', len(loop))

# raised placket down the front, below the open V
V_BOTTOM = NECK[1] - 0.115
sn = np.array(shirt.nrm)
plk = Prim('tmp', 'shirt')
keep = {}
for t in tri:
    pts3 = shirt_pts[t]
    if np.all(np.abs(pts3[:, 0] - EYE[0]) < 0.0115) and np.all(pts3[:, 1] < V_BOTTOM + 0.035) and np.all(pts3[:, 2] > NECK[2]):
        ids = []
        for vi in t:
            if vi not in keep:
                j, w = shirt_w[vi]
                keep[vi] = details.add_vertex(shirt_pts[vi] + sn[vi] * 0.0024, sn[vi], (0, 0), j, w)
            ids.append(keep[vi])
        details.tri(*ids)
front = shirt_pts[(np.abs(shirt_pts[:, 0] - EYE[0]) < 0.012) & (shirt_pts[:, 2] > NECK[2])]
for yb in np.arange(V_BOTTOM - 0.02, HEM_Y + 0.035, -0.085):
    row = front[np.abs(front[:, 1] - yb) < 0.02]
    if not len(row):
        continue
    c = np.array([EYE[0], yb, row[:, 2].max() + 0.004])
    disc = [c] + [c + np.array([math.cos(a) * 0.0042, math.sin(a) * 0.0042, -0.0008]) for a in np.linspace(0, 2 * math.pi, 14, endpoint=False)]
    dt = [[0, k + 1, (k + 1) % 14 + 1] for k in range(14)]
    add_mesh(buttons, disc, dt, shirt_weights)

# rolled cuffs at the sleeve ends
for side in ('L', 'R'):
    el, wr = joint(f'lowerarm01.{side}'), joint(f'wrist.{side}')
    axis = (wr - el) / np.linalg.norm(wr - el)
    c0 = el + (wr - el) * SLEEVE_END
    near_s = shirt_pts[np.abs((shirt_pts - c0) @ axis) < 0.008]
    near_s = near_s[np.linalg.norm(near_s - c0, axis=1) < 0.09]
    rr = np.median(np.linalg.norm((near_s - c0) - np.outer((near_s - c0) @ axis, axis), axis=1)) if len(near_s) else 0.045
    s1 = np.cross(axis, np.array([0, 0, 1.0]))
    s1 /= np.linalg.norm(s1)
    s2 = np.cross(axis, s1)
    loop = [c0 - axis * 0.012 + (math.cos(a) * s1 + math.sin(a) * s2) * (rr + 0.004) for a in np.linspace(0, 2 * math.pi, 28, endpoint=False)]
    lv, lt = tube_loop(loop, 0.006, 0.038, lambda i, loop=loop, c0=c0: (((loop[i] - c0) / np.linalg.norm(loop[i] - c0)), axis))
    add_mesh(details, lv, lt, shirt_weights)
prims += [details, buttons]

# ---------------------------------------------------------------- smoothing
def subdivide(prim, smooth_iters=2):
    pos = np.array(prim.pos, dtype=np.float64)
    nrm = np.array(prim.nrm, dtype=np.float64)
    uv = np.array(prim.uv, dtype=np.float64)
    col = np.array(prim.col, dtype=np.float64)
    J = [list(j) for j in prim.j]
    W = [list(w) for w in prim.w]
    tris = np.array(prim.idx).reshape(-1, 3)
    mid = {}
    new_pos, new_nrm, new_uv, new_col, new_j, new_w = list(pos), list(nrm), list(uv), list(col), list(J), list(W)

    def midpoint(a, b):
        key = (min(a, b), max(a, b))
        if key in mid:
            return mid[key]
        new_pos.append((pos[a] + pos[b]) / 2)
        new_nrm.append(nrm[a] + nrm[b])
        new_uv.append((uv[a] + uv[b]) / 2)
        new_col.append((col[a] + col[b]) / 2)
        acc = {}
        for jj, ww in ((J[a], W[a]), (J[b], W[b])):
            for j, w in zip(jj, ww):
                acc[j] = acc.get(j, 0) + w * 0.5
        top = sorted(acc.items(), key=lambda x: -x[1])[:4]
        while len(top) < 4:
            top.append((0, 0.0))
        new_j.append([t[0] for t in top])
        new_w.append([t[1] for t in top])
        mid[key] = len(new_pos) - 1
        return mid[key]

    out = []
    for a, b, c in tris:
        ab, bc, ca = midpoint(a, b), midpoint(b, c), midpoint(c, a)
        out += [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]
    P = np.array(new_pos)
    out = np.array(out)
    # weld by position for smoothing/normals
    keys = {}
    canon = np.array([keys.setdefault(tuple(np.round(p, 6)), i) for i, p in enumerate(P)])
    nbr = [set() for _ in range(len(P))]
    ec = {}
    for t in out:
        for x, y in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            cx, cy = canon[x], canon[y]
            nbr[cx].add(cy)
            nbr[cy].add(cx)
            k = (min(cx, cy), max(cx, cy))
            ec[k] = ec.get(k, 0) + 1
    boundary = set()
    for (x, y), c in ec.items():
        if c == 1:
            boundary.update((x, y))
    uniq = np.unique(canon)
    for _ in range(smooth_iters):
        Q = P.copy()
        for u in uniq:
            if u in boundary or not nbr[u]:
                continue
            Q[u] = P[u] * 0.5 + P[list(nbr[u])].mean(axis=0) * 0.5
        P = Q[canon]
    # normals welded by position
    N = np.zeros_like(P)
    for a, b, c in out:
        fn = np.cross(P[b] - P[a], P[c] - P[a])
        N[canon[a]] += fn
        N[canon[b]] += fn
        N[canon[c]] += fn
    N = N[canon]
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    prim.pos, prim.nrm, prim.uv, prim.col = list(P), list(N), list(new_uv), list(new_col)
    prim.j, prim.w = new_j, new_w
    prim.idx = out.reshape(-1).tolist()


for pr in (shirt, trousers, hair):
    subdivide(pr)


def drape(prim, y_max, iters=25):
    """Inflate-only smoothing below y_max: removes body creases so cloth hangs straight."""
    P = np.array(prim.pos, dtype=np.float64)
    tris = np.array(prim.idx).reshape(-1, 3)
    keys = {}
    canon = np.array([keys.setdefault(tuple(np.round(p, 6)), i) for i, p in enumerate(P)])
    nbr = {}
    for t in tris:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            ca, cb = canon[a], canon[b]
            nbr.setdefault(ca, set()).add(cb)
            nbr.setdefault(cb, set()).add(ca)
    axis = np.array([EYE[0], 0, NECK[2] - 0.02])
    sel = [u for u in np.unique(canon) if P[u][1] < y_max and abs(P[u][0] - EYE[0]) < HALF_W * 2.6 and u in nbr]
    for _ in range(iters):
        Q = P.copy()
        for u in sel:
            avg = P[list(nbr[u])].mean(axis=0)
            r_old = np.hypot(*(P[u] - axis)[[0, 2]])
            r_new = np.hypot(*(avg - axis)[[0, 2]])
            cand = np.array([avg[0], P[u][1], avg[2]])
            if r_new < r_old:  # never pull cloth inward: push back out to the old radius
                d = cand - axis
                d[1] = 0
                cand = axis + d / (np.linalg.norm(d) + 1e-9) * r_old + np.array([0, P[u][1], 0])
            Q[u] = cand
        P = Q[canon]
    prim.pos = list(P)
    # recompute normals
    N = np.zeros_like(P)
    for a, b, c in tris:
        fn = np.cross(P[b] - P[a], P[c] - P[a])
        N[canon[a]] += fn
        N[canon[b]] += fn
        N[canon[c]] += fn
    N = N[canon]
    prim.nrm = list(N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9))


drape(shirt, WAIST_Y + 0.08, iters=12)

# ---------------------------------------------------------------- textures
def png_bytes(img):
    b = io.BytesIO()
    img.save(b, 'PNG', optimize=True)
    return b.getvalue()


eye_png = open(os.path.join(DATA, 'eyes/materials/brown_eye.png'), 'rb').read()
eye_img = Image.open(io.BytesIO(eye_png)).convert('RGBA').resize((512, 512))
eye_png = png_bytes(eye_img)

# stubble / hair alpha noise
rng = np.random.default_rng(7)
noise = Image.fromarray((rng.random((256, 256)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
arr = np.array(noise).astype(np.float32) / 255
stub = np.clip((arr - 0.3) * 3.0, 0, 1)
beard_img = Image.fromarray(np.stack([np.full_like(stub, 26), np.full_like(stub, 21), np.full_like(stub, 18), stub * 255], -1).astype(np.uint8))
beard_png = png_bytes(beard_img)

# fabric normal map (subtle weave) for shirt/trousers
yy, xx = np.mgrid[0:256, 0:256]
h = (np.sin(xx * 0.9) * 0.5 + np.sin(yy * 0.9) * 0.5) * 0.5 + rng.random((256, 256)) * 0.25
gx = np.gradient(h, axis=1)
gy = np.gradient(h, axis=0)
nrm = np.stack([-gx * 0.6, -gy * 0.6, np.ones_like(h)], -1)
nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
fabric_png = png_bytes(Image.fromarray(((nrm * 0.5 + 0.5) * 255).astype(np.uint8)))

# hair strand normal map
hx = np.sin(xx * 0.55 + np.sin(yy * 0.05) * 3) * 0.6 + rng.random((256, 256)) * 0.4
g1 = np.gradient(hx, axis=1)
hn = np.stack([-g1 * 0.9, np.zeros_like(hx), np.ones_like(hx)], -1)
hn /= np.linalg.norm(hn, axis=-1, keepdims=True)
hair_png = png_bytes(Image.fromarray(((hn * 0.5 + 0.5) * 255).astype(np.uint8)))

# ---------------------------------------------------------------- glTF writer
blob = bytearray()
buffer_views, accessors = [], []


def add_view(data, target=None, stride=None):
    while len(blob) % 4:
        blob.append(0)
    off = len(blob)
    blob.extend(data)
    bv = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
    if target:
        bv['target'] = target
    if stride:
        bv['byteStride'] = stride
    buffer_views.append(bv)
    return len(buffer_views) - 1


def add_accessor(arr, ctype, typ, target=None, minmax=False, normalized=False, stride=None):
    view = add_view(arr.tobytes(), target, stride)
    acc = {'bufferView': view, 'componentType': ctype, 'count': int(arr.shape[0]), 'type': typ}
    if stride:
        acc['byteOffset'] = 0
    if normalized:
        acc['normalized'] = True
    if minmax:
        acc['min'] = arr.min(axis=0).tolist()
        acc['max'] = arr.max(axis=0).tolist()
    accessors.append(acc)
    return len(accessors) - 1


images, textures = [], []


def add_texture(png):
    view = add_view(png)
    images.append({'bufferView': view, 'mimeType': 'image/png'})
    textures.append({'source': len(images) - 1, 'sampler': 0})
    return len(textures) - 1


tex_eye = add_texture(eye_png)
tex_beard = add_texture(beard_png)
tex_fabric = add_texture(fabric_png)
tex_hair = add_texture(hair_png)


def mat(name, color, rough, metal=0.0, extra=None):
    m = {'name': name, 'pbrMetallicRoughness': {'baseColorFactor': [*srgb_to_linear(color), 1.0] if isinstance(color, str) else color,
                                                'roughnessFactor': rough, 'metallicFactor': metal}}
    if extra:
        m.update(extra)
    return m


materials = {
    'skin': mat('Skin', COLORS['skin'], 0.55, extra={'extensions': {'KHR_materials_sheen': {'sheenColorFactor': [0.12, 0.08, 0.06], 'sheenRoughnessFactor': 0.7}}}),
    'shirt': mat('Shirt', COLORS['shirt'], 0.7, extra={'doubleSided': True, 'normalTexture': {'index': tex_fabric, 'scale': 0.45}}),
    'trousers': mat('Trousers', COLORS['trousers'], 0.88, extra={'normalTexture': {'index': tex_fabric, 'scale': 0.3}}),
    'shoes': mat('Sneakers', '#ffffff', 0.72),
    'hair': mat('Hair', COLORS['hair'], 0.42, extra={'normalTexture': {'index': tex_hair, 'scale': 0.8}}),
    'beard': {'name': 'Beard', 'alphaMode': 'BLEND', 'pbrMetallicRoughness': {'baseColorTexture': {'index': tex_beard}, 'baseColorFactor': [0.06, 0.05, 0.045, 1], 'roughnessFactor': 0.7, 'metallicFactor': 0}},
    'eyes': {'name': 'Eyes', 'alphaMode': 'MASK', 'alphaCutoff': 0.5, 'pbrMetallicRoughness': {'baseColorTexture': {'index': tex_eye}, 'baseColorFactor': [0.82, 0.8, 0.82, 1], 'roughnessFactor': 0.08, 'metallicFactor': 0}},
    'glasses': mat('GlassesFrame', COLORS['glasses'], 0.22, 0.1),
    'lenses': {'name': 'Lenses', 'alphaMode': 'BLEND', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorFactor': [0.6, 0.65, 0.6, 0.12], 'roughnessFactor': 0.04, 'metallicFactor': 0}},
    'watch': mat('Watch', COLORS['watch'], 0.3, 0.4),
    'button': mat('Buttons', COLORS['button'], 0.35),
}
mat_names = list(materials.keys())

shift = 0.012  # outsole thickness
primitives = []
for p in prims:
    if not p.idx:
        continue
    pos = np.array(p.pos, dtype=np.float32)
    pos[:, 1] += shift
    nrm = np.array(p.nrm, dtype=np.float32)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-6)
    uv = np.array(p.uv, dtype=np.float32)
    uv[:, 1] = 1 - uv[:, 1]
    jj = np.array(p.j, dtype=np.uint16)
    ww = np.array(p.w, dtype=np.float32)
    ww /= np.maximum(ww.sum(axis=1, keepdims=True), 1e-6)
    col = np.array(p.col, dtype=np.float32)
    idx = np.array(p.idx, dtype=np.uint32)
    # compact encoding (KHR_mesh_quantization): byte normals, 8-bit skin data/colours, 16-bit indices
    n8 = np.zeros((len(nrm), 4), dtype=np.int8)
    n8[:, :3] = np.clip(np.round(nrm * 127), -127, 127)
    j8 = jj.astype(np.uint8)
    w8 = np.round(ww * 255).astype(np.int32)
    w8[:, 0] += 255 - w8.sum(axis=1)          # keep each row summing to exactly 255
    w8 = np.clip(w8, 0, 255).astype(np.uint8)
    attrs = {
        'POSITION': add_accessor(pos, 5126, 'VEC3', 34962, minmax=True),
        'NORMAL': add_accessor(n8, 5120, 'VEC3', 34962, normalized=True, stride=4),
        'JOINTS_0': add_accessor(j8, 5121, 'VEC4', 34962),
        'WEIGHTS_0': add_accessor(w8, 5121, 'VEC4', 34962, normalized=True),
    }
    textured = p.material in ('shirt', 'trousers', 'hair', 'beard', 'eyes')
    if textured:
        if uv.min() >= 0 and uv.max() <= 1:
            attrs['TEXCOORD_0'] = add_accessor(np.round(uv * 65535).astype(np.uint16), 5123, 'VEC2', 34962, normalized=True)
        else:
            attrs['TEXCOORD_0'] = add_accessor(uv, 5126, 'VEC2', 34962)
    if p.material in ('skin', 'shoes', 'beard'):
        c8 = np.clip(np.round(col * 255), 0, 255).astype(np.uint8)
        attrs['COLOR_0'] = add_accessor(c8, 5121, 'VEC4', 34962, normalized=True)
    idx_arr = idx.astype(np.uint16) if idx.max() < 65535 else idx
    primitives.append({'attributes': attrs, 'indices': add_accessor(idx_arr, 5123 if idx_arr.dtype == np.uint16 else 5125, 'SCALAR', 34963),
                       'material': mat_names.index(p.material)})
    print(f'{p.name:13s} verts {len(pos):6d} tris {len(idx) // 3:6d}')

# skeleton nodes (rest rotations = identity, so local axes are world-aligned)
nodes = []
node_of = {}
for i, n in enumerate(bone_names):
    node_of[n] = i
for i, n in enumerate(bone_names):
    b = bones[n]
    head = b['head'] + np.array([0, shift, 0])
    if b['parent']:
        ph = bones[b['parent']]['head'] + np.array([0, shift, 0])
        t = head - ph
    else:
        t = head
    nodes.append({'name': n.replace('.', '_'), 'translation': [float(x) for x in t]})
for i, n in enumerate(bone_names):
    kids = [node_of[c] for c in bone_names if bones[c]['parent'] == n]
    if kids:
        nodes[i]['children'] = kids
roots = [node_of[n] for n in bone_names if not bones[n]['parent']]
ibm = np.zeros((len(bone_names), 16), dtype=np.float32)
for i, n in enumerate(bone_names):
    h = bones[n]['head'] + np.array([0, shift, 0])
    m = np.eye(4, dtype=np.float32)
    m[:3, 3] = -h
    ibm[i] = m.T.reshape(-1)   # column-major
ibm_acc = add_accessor(ibm, 5126, 'MAT4')

mesh_node = len(nodes)
nodes.append({'name': 'DeveloperCharacterMesh', 'mesh': 0, 'skin': 0})
root_node = len(nodes)
nodes.append({'name': 'DeveloperCharacter', 'children': roots + [mesh_node]})

gltf = {
    'asset': {'version': '2.0', 'generator': 'anaytullah-portfolio/tools/character/build_character.py',
              'copyright': 'Built from the CC0 MakeHuman base mesh (makehumancommunity.org); customisations CC0.'},
    'extensionsUsed': ['KHR_materials_sheen', 'KHR_mesh_quantization'],
    'extensionsRequired': ['KHR_mesh_quantization'],
    'scene': 0,
    'scenes': [{'nodes': [root_node]}],
    'nodes': nodes,
    'meshes': [{'name': 'DeveloperCharacter', 'primitives': primitives}],
    'skins': [{'name': 'MakeHumanDefaultRig', 'joints': list(range(len(bone_names))), 'inverseBindMatrices': ibm_acc, 'skeleton': roots[0]}],
    'materials': [materials[k] for k in mat_names],
    'textures': textures,
    'images': images,
    'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}],
    'accessors': accessors,
    'bufferViews': buffer_views,
    'buffers': [{'byteLength': len(blob)}],
}
js = json.dumps(gltf, separators=(',', ':')).encode()
while len(js) % 4:
    js += b' '
while len(blob) % 4:
    blob.append(0)
with open(OUT, 'wb') as f:
    total = 12 + 8 + len(js) + 8 + len(blob)
    f.write(struct.pack('<III', 0x46546C67, 2, total))
    f.write(struct.pack('<II', len(js), 0x4E4F534A))
    f.write(js)
    f.write(struct.pack('<II', len(blob), 0x004E4942))
    f.write(blob)
print('wrote', OUT, round(os.path.getsize(OUT) / 1024), 'KB')
