"""Minimal MakeHuman (CC0 assets) loader: base mesh, targets, skeleton, skin weights.
Units: MakeHuman decimetres are converted to metres, feet on y = 0."""
import json, os, gzip
import numpy as np

class Base:
    def __init__(self, data_dir):
        self.data = data_dir
        v, vt, faces, fuv, fgroup = [], [], [], [], []
        group = None
        for line in open(os.path.join(data_dir, '3dobjs/base.obj')):
            if line.startswith('v '):
                v.append([float(x) for x in line.split()[1:4]])
            elif line.startswith('vt '):
                vt.append([float(x) for x in line.split()[1:3]])
            elif line.startswith('g '):
                group = line.split()[1]
            elif line.startswith('f '):
                idx = [p.split('/') for p in line.split()[1:]]
                faces.append([int(p[0]) - 1 for p in idx])
                fuv.append([int(p[1]) - 1 for p in idx] if len(idx[0]) > 1 and idx[0][1] else [0] * len(idx))
                fgroup.append(group)
        self.v0 = np.array(v, dtype=np.float64)
        self.vt = np.array(vt, dtype=np.float64)
        self.faces = faces
        self.fuv = fuv
        self.fgroup = np.array(fgroup)
        self.delta = np.zeros_like(self.v0)

    def target(self, rel, w):
        if abs(w) < 1e-6:
            return
        path = os.path.join(self.data, 'targets', rel)
        for line in open(path):
            if not line or line[0] == '#':
                continue
            p = line.split()
            if len(p) == 4:
                self.delta[int(p[0])] += w * np.array([float(p[1]), float(p[2]), float(p[3])])

    def coords(self):
        v = (self.v0 + self.delta) * 0.1  # dm -> m
        body_v = sorted({i for f, g in zip(self.faces, self.fgroup) if g == 'body' for i in f})
        miny = v[body_v, 1].min()
        v[:, 1] -= miny
        return v

    def group_verts(self, name):
        return sorted({i for f, g in zip(self.faces, self.fgroup) if g == name for i in f})


def skeleton(data_dir, v):
    sk = json.load(open(os.path.join(data_dir, 'rigs/default.mhskel')))
    joints = {}
    for name, idx in sk['joints'].items():
        joints[name] = v[idx].mean(axis=0)
    bones = {}
    for name, b in sk['bones'].items():
        bones[name] = dict(head=joints[b['head']], tail=joints[b['tail']], parent=b['parent'])
    w = json.load(open(os.path.join(data_dir, 'rigs/default_weights.mhw')))['weights']
    return bones, w
