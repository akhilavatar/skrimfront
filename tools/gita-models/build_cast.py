"""
Speaking Krishna round 3: builds the Gita cast (Krishna, Arjuna and a horse)
from nothing in Blender, by script, and exports one glTF file.

    blender -b --python tools/gita-models/build_cast.py -- public/dharma/models/gita-cast-raw.glb
    npx gltfpack -i public/dharma/models/gita-cast-raw.glb -o public/dharma/models/gita-cast.glb -cc -kn -km -ke

Everything here is original: no base meshes, scans, textures or other
people's art, so the result belongs to Skrim with no licence to track
(see public/dharma/models/CREDITS.md). Blender itself is free software; what it makes
is the maker's own.

Look: "painted realism" - calm, idealised, dignified figures in the manner
of temple painting, not photo-real faces.

The file carries shapes, bones, poses and face shapes only. Materials are
named (skin_krishna, silk_yellow, gold, ...) and the app paints them with its
own textures and skin shader, so the download stays small.

Units are metres. Blender is Z up with figures facing -Y; glTF turns that
into Y up facing +Z, which is the chariot's forward direction in the app.
"""
import bpy
import bmesh
import math
import sys
from mathutils import Vector, Matrix, Quaternion

FPS = 24

# ----------------------------------------------------------------- basics

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


def material(name, rgb, rough=0.6, metal=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*rgb, 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    return m


def srgb(hexs):
    """'#rrggbb' to linear RGB (Blender works in linear colour)."""
    h = hexs.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def new_object(name, bm, mat, bone, smooth=True):
    """bm -> mesh object with one material and a vertex group naming the bone it follows
    ('auto' means weights are worked out from the nearest bones)."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(mat)
    vg = ob.vertex_groups.new(name='part:' + bone)
    vg.add(list(range(len(me.vertices))), 1.0, 'REPLACE')
    return ob


def from_modifiers(ob):
    """Apply an object's modifiers (works in background mode)."""
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(old)
    return ob


def sphere(radius, u=24, v=16, center=(0, 0, 0), scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=radius)
    for vert in bm.verts:
        vert.co = Vector((vert.co.x * scale[0] + center[0], vert.co.y * scale[1] + center[1], vert.co.z * scale[2] + center[2]))
    return bm


def lathe(profile, segs=32, center=(0, 0), radial=None, cap_top=False, cap_bottom=False, scale_y=1.0):
    """A surface of revolution around Z. profile: [(radius, z), ...] bottom to top.
    radial(theta, t) -> factor lets folds and pleats ripple the surface."""
    bm = bmesh.new()
    rings = []
    n = len(profile)
    for i, (r, z) in enumerate(profile):
        ring = []
        t = i / max(1, n - 1)
        for s in range(segs):
            th = 2 * math.pi * s / segs
            f = radial(th, t) if radial else 1.0
            ring.append(bm.verts.new((center[0] + math.cos(th) * r * f, center[1] + math.sin(th) * r * f * scale_y, z)))
        rings.append(ring)
    for i in range(n - 1):
        a, b = rings[i], rings[i + 1]
        for s in range(segs):
            bm.faces.new((a[s], a[(s + 1) % segs], b[(s + 1) % segs], b[s]))
    if cap_bottom:
        bm.faces.new(list(reversed(rings[0])))
    if cap_top:
        bm.faces.new(rings[-1])
    bm.normal_update()
    return bm


def tube(points, radius, segs=10, flat=1.0, closed=False, radius_fn=None):
    """A tube along a polyline. flat < 1 squashes it into a ribbon."""
    bm = bmesh.new()
    pts = [Vector(p) for p in points]
    if closed:
        pts = pts + [pts[0]]
    rings = []
    prev_n = None
    for i, p in enumerate(pts):
        if i == 0:
            tdir = (pts[1] - pts[0]).normalized()
        elif i == len(pts) - 1:
            tdir = (pts[-1] - pts[-2]).normalized()
        else:
            tdir = (pts[i + 1] - pts[i - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(tdir.z) < 0.9 else Vector((0, 1, 0))
        nrm = tdir.cross(up).normalized() if prev_n is None else (prev_n - tdir * prev_n.dot(tdir)).normalized()
        prev_n = nrm
        bin_ = tdir.cross(nrm).normalized()
        r = radius_fn(i / max(1, len(pts) - 1)) if radius_fn else radius
        ring = []
        for s in range(segs):
            a = 2 * math.pi * s / segs
            off = nrm * math.cos(a) * r + bin_ * math.sin(a) * r * flat
            ring.append(bm.verts.new(p + off))
        rings.append(ring)
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        for s in range(segs):
            bm.faces.new((a[s], a[(s + 1) % segs], b[(s + 1) % segs], b[s]))
    if not closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bm.normal_update()
    return bm


def skin_body(name, verts, edges, radii, mat, root=0, levels=2):
    """A smooth body from a stick figure (Blender's Skin modifier, then smoothing)."""
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, edges, [])
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    mod = ob.modifiers.new('skin', 'SKIN')
    mod.use_smooth_shade = True
    sv = me.skin_vertices[0].data
    for i, r in enumerate(radii):
        sv[i].radius = r
    sv[root].use_root = True
    sub = ob.modifiers.new('sub', 'SUBSURF')
    sub.levels = levels
    sub.render_levels = levels
    from_modifiers(ob)
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.materials.append(mat)
    vg = ob.vertex_groups.new(name='part:auto')
    vg.add(list(range(len(ob.data.vertices))), 1.0, 'REPLACE')
    return ob


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def bump(x, c, w):
    return math.exp(-((x - c) / w) ** 2)

# ------------------------------------------------------------------ rig

class Rig:
    """A simple armature: bones from head to tail points, roll 0."""

    def __init__(self, name, bones):
        arm = bpy.data.armatures.new(name + '_rig')
        self.ob = bpy.data.objects.new(name + '_rig', arm)
        bpy.context.collection.objects.link(self.ob)
        bpy.context.view_layer.objects.active = self.ob
        self.ob.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        self.order = []
        for (bname, head, tail, parent) in bones:
            eb = arm.edit_bones.new(bname)
            eb.head = Vector(head)
            eb.tail = Vector(tail)
            eb.roll = 0.0
            if parent:
                eb.parent = arm.edit_bones[parent]
            self.order.append(bname)
        bpy.ops.object.mode_set(mode='OBJECT')
        self.segs = {b[0]: (Vector(b[1]), Vector(b[2])) for b in bones}

    def weigh(self, ob, allowed=None, power=4.0, keep=2, override=None):
        """Skin weights from distance to the bones (nearest two), for 'part:auto' vertices;
        other parts follow one bone fully."""
        mesh = ob.data
        groups = {b: (ob.vertex_groups.get(b) or ob.vertex_groups.new(name=b)) for b in self.order}
        parts = {vg.index: vg.name[5:] for vg in ob.vertex_groups if vg.name.startswith('part:')}
        names = allowed or self.order
        for v in mesh.vertices:
            part = None
            for g in v.groups:
                if g.group in parts and g.weight > 0.5:
                    part = parts[g.group]
            if part and part != 'auto':
                groups[part].add([v.index], 1.0, 'REPLACE')
                continue
            p = v.co
            forced = override(p) if override else None
            if forced:
                groups[forced].add([v.index], 1.0, 'REPLACE')
                continue
            scored = []
            for b in names:
                h, t = self.segs[b]
                ab = t - h
                tt = max(0.0, min(1.0, (p - h).dot(ab) / max(1e-9, ab.length_squared)))
                d = (p - (h + ab * tt)).length
                scored.append((1.0 / max(1e-4, d) ** power, b))
            scored.sort(reverse=True)
            top = scored[:keep]
            total = sum(s for s, _ in top)
            for s, b in top:
                groups[b].add([v.index], s / total, 'REPLACE')
        for vg in list(ob.vertex_groups):
            if vg.name.startswith('part:'):
                ob.vertex_groups.remove(vg)
        # Drop bone groups nobody uses (keeps the file tidy).

    def attach(self, ob):
        ob.parent = self.ob
        mod = ob.modifiers.new('rig', 'ARMATURE')
        mod.object = self.ob

    # --- posing: aim bones along directions (armature space), forward kinematics by hand
    def pose(self, frame, aims, twists=None):
        """aims: bone -> direction its length should point (armature space). Keyframes every bone."""
        twists = twists or {}
        arm = self.ob.data
        posed = {}
        for name in self.order:
            bone = arm.bones[name]
            rest = bone.matrix_local.copy()
            if bone.parent:
                prest = bone.parent.matrix_local
                base = posed[bone.parent.name] @ prest.inverted() @ rest
            else:
                base = rest.copy()
            b3 = base.to_3x3()
            local = Quaternion()
            if name in aims:
                yb = (b3 @ Vector((0, 1, 0))).normalized()
                d = Vector(aims[name]).normalized()
                qw = yb.rotation_difference(d)
                local = (b3.inverted() @ qw.to_matrix() @ b3).to_quaternion()
            if name in twists:
                local = local @ Quaternion((0, 1, 0), twists[name])
            posed[name] = base @ local.to_matrix().to_4x4()
            pb = self.ob.pose.bones[name]
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = local
            pb.keyframe_insert('rotation_quaternion', frame=frame)

    def action(self, name, keys):
        """keys: [(frame, aims, twists)], one action, kept in the file."""
        self.ob.animation_data_create()
        act = bpy.data.actions.new(f'{name}')
        act.use_fake_user = True
        self.ob.animation_data.action = act
        for (frame, aims, tw) in keys:
            self.pose(frame, aims, tw)
        for fc in act.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'BEZIER'
        # Keep it in the file as its own clip.
        track = self.ob.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, 1, act)
        self.ob.animation_data.action = None
        return act


def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    ob.data.name = name
    return ob

# --------------------------------------------------------------- humans

HUMAN_BONES = [
    # name, head, tail, parent   (Z up, facing -Y, feet at 0)
    ('hips', (0, 0, 0.95), (0, 0, 1.08), None),
    ('spine', (0, 0, 1.08), (0, 0, 1.26), 'hips'),
    ('chest', (0, 0, 1.26), (0, 0, 1.46), 'spine'),
    ('neck', (0, 0, 1.46), (0, -0.01, 1.56), 'chest'),
    ('head', (0, -0.01, 1.56), (0, -0.01, 1.78), 'neck'),
    ('shoulder.L', (0.03, 0, 1.43), (0.17, 0.0, 1.43), 'chest'),
    ('upper_arm.L', (0.18, 0, 1.42), (0.30, 0.0, 1.17), 'shoulder.L'),
    ('forearm.L', (0.30, 0.0, 1.17), (0.36, -0.04, 0.94), 'upper_arm.L'),
    ('hand.L', (0.36, -0.04, 0.94), (0.375, -0.055, 0.85), 'forearm.L'),
    ('shoulder.R', (-0.03, 0, 1.43), (-0.17, 0.0, 1.43), 'chest'),
    ('upper_arm.R', (-0.18, 0, 1.42), (-0.30, 0.0, 1.17), 'shoulder.R'),
    ('forearm.R', (-0.30, 0.0, 1.17), (-0.36, -0.04, 0.94), 'upper_arm.R'),
    ('hand.R', (-0.36, -0.04, 0.94), (-0.375, -0.055, 0.85), 'forearm.R'),
]

HEAD_C = Vector((0, -0.012, 1.655))  # centre of the skull


def human_body(name, skin_mat, broad=1.0):
    """Torso, arms, hands and legs as one smooth skin."""
    V = [
        (0, 0, 0.96),          # 0 pelvis (root)
        (0, 0, 1.10),          # 1 waist
        (0, 0.0, 1.28),        # 2 chest
        (0, 0, 1.44),          # 3 upper chest
        (0, -0.005, 1.55),     # 4 neck top
    ]
    E = [(0, 1), (1, 2), (2, 3), (3, 4)]
    R = [(0.15, 0.11), (0.13 * broad, 0.10), (0.155 * broad, 0.12), (0.145 * broad, 0.105), (0.05, 0.05)]
    for sx in (1, -1):
        base = len(V)
        V += [
            (0.17 * sx, 0, 1.43),       # shoulder
            (0.30 * sx, 0.0, 1.17),     # elbow
            (0.36 * sx, -0.04, 0.94),   # wrist
            (0.372 * sx, -0.05, 0.87),  # palm
            (0.378 * sx, -0.058, 0.81), # fingers
            (0.09 * sx, 0, 0.92),       # hip
            (0.10 * sx, -0.01, 0.52),   # knee
            (0.10 * sx, 0.0, 0.09),     # ankle
            (0.105 * sx, -0.13, 0.03),  # toes
        ]
        E += [(3, base), (base, base + 1), (base + 1, base + 2), (base + 2, base + 3), (base + 3, base + 4),
              (0, base + 5), (base + 5, base + 6), (base + 6, base + 7), (base + 7, base + 8)]
        R += [(0.06, 0.06), (0.046, 0.046), (0.034, 0.028), (0.042, 0.02), (0.036, 0.014),
              (0.085, 0.085), (0.056, 0.056), (0.038, 0.038), (0.034, 0.024)]
    return skin_body(name + '_body', V, E, R, skin_mat, root=0, levels=3)


def sculpt_head(bm, c, female=False, brow=1.0):
    """A calm, idealised face on a sphere (painted-temple proportions)."""
    for v in bm.verts:
        p = v.co - c
        x, y, z = p.x, p.y, p.z
        front = smoothstep(0.02, 0.09, -y)   # 1 on the face, 0 at the back
        # Narrow jaw and chin, fuller cranium.
        if z < 0:
            k = 1 - 0.22 * smoothstep(0.0, -0.11, z)
            x *= k
        # Flatten the face plane a little.
        y *= 1 - 0.08 * front
        d = 0.0
        # Nose: a soft ridge down the middle, tip just above the mouth.
        d += 0.03 * bump(x, 0, 0.011) * bump(z, -0.020, 0.026) * front
        d += 0.012 * bump(x, 0, 0.017) * bump(z, -0.040, 0.009) * front
        for sx in (1, -1):
            d += 0.006 * bump(x, 0.012 * sx, 0.006) * bump(z, -0.043, 0.006) * front  # nostrils' wings
        # Brow ridge and eye hollows.
        d += 0.006 * brow * bump(z, 0.030, 0.012) * front
        for sx in (1, -1):
            d -= 0.010 * bump(x, 0.034 * sx, 0.016) * bump(z, 0.012, 0.012) * front
            # Cheekbones.
            d += 0.006 * bump(x, 0.052 * sx, 0.02) * bump(z, -0.012, 0.02) * front
        # Lips and chin.
        d += 0.010 * bump(x, 0, 0.024) * bump(z, -0.058, 0.008) * front
        d += 0.011 * bump(x, 0, 0.022) * bump(z, -0.071, 0.008) * front
        d -= 0.005 * bump(x, 0, 0.026) * bump(z, -0.0645, 0.003) * front  # line between the lips
        d -= 0.004 * bump(x, 0, 0.01) * bump(z, -0.048, 0.005) * front   # the groove above the lip
        d += 0.010 * bump(x, 0, 0.026) * bump(z, -0.094, 0.014) * front
        v.co = c + Vector((x, y - d, z))


def face_colours(ob, c, lips_rgb):
    """Vertex colours (multiplied with the skin): lips a little deeper and warmer."""
    me = ob.data
    if not me.color_attributes:
        me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    col = me.color_attributes['Col']
    for v in me.vertices:
        p = v.co - c
        near = p.length < 0.13 and -p.y > 0.03
        w = bump(p.x, 0, 0.024) * bump(p.z, -0.065, 0.011) if near else 0.0
        line = bump(p.x, 0, 0.022) * bump(p.z, -0.0645, 0.0025) if near else 0.0
        cheek = sum(bump(p.x, 0.05 * sx, 0.02) * bump(p.z, -0.025, 0.02) for sx in (1, -1)) if near else 0.0
        rgb = [(1 + (lips_rgb[i] - 1) * min(1.0, w * 1.4)) * (1 - 0.45 * line) * (1 + (0.06 if i == 0 else -0.02) * cheek) for i in range(3)]
        col.data[v.index].color = (*rgb, 1.0)


def human_head(name, skin, hair_mat, eye_white, iris_mat, lid_rest=0.45):
    parts = []
    bm = sphere(0.1, 40, 28, center=HEAD_C, scale=(0.86, 0.95, 1.12))
    sculpt_head(bm, HEAD_C)
    head = new_object(name + '_head', bm, skin, 'head')
    parts.append(head)
    # Ears
    for sx in (1, -1):
        bm = sphere(0.022, 12, 10, center=(HEAD_C.x + 0.083 * sx, HEAD_C.y + 0.004, HEAD_C.z - 0.005), scale=(0.35, 0.8, 1.25))
        parts.append(new_object(name + '_ear', bm, skin, 'head'))
    # Eyes: white, iris and pupil (iris material is dark), almond lids.
    for sx in (1, -1):
        ec = Vector((0.034 * sx, HEAD_C.y - 0.072, HEAD_C.z + 0.012))
        parts.append(new_object(name + '_eye', sphere(0.0125, 18, 12, center=ec), eye_white, 'head'))
        bm = sphere(0.0062, 14, 8, center=ec + Vector((0, -0.0105, 0)), scale=(1, 0.35, 1))
        parts.append(new_object(name + '_iris', bm, iris_mat, 'head'))
        # Upper lid: the top of a slightly larger sphere; the blink face shape closes it.
        bm = sphere(0.0142, 20, 14, center=ec)
        cut = [v for v in bm.verts if (v.co.z - ec.z) < 0.0142 * (1 - 2 * lid_rest) or (v.co.y - ec.y) > 0.004]
        bmesh.ops.delete(bm, geom=cut, context='VERTS')
        lid = new_object(name + '_lid', bm, skin, 'head')
        lid.vertex_groups.new(name='lid').add(list(range(len(lid.data.vertices))), 1.0, 'REPLACE')
        parts.append(lid)
        # Brow: a thin soft arch.
        pts = [ec + Vector((sx * (-0.016 + 0.032 * t), -0.004 - 0.004 * math.sin(t * math.pi), 0.020 + 0.005 * math.sin(t * math.pi))) for t in [i / 6 for i in range(7)]]
        parts.append(new_object(name + '_brow', tube(pts, 0.0022, 6, flat=0.45), hair_mat, 'head'))
    return parts


def hair_cap(name, hair_mat, long_hair=True):
    """Dark hair: a cap showing at the brow, falling behind the head in soft waves to the shoulders."""
    parts = []
    bm = sphere(0.104, 36, 24, center=HEAD_C + Vector((0, 0.006, 0.006)), scale=(0.9, 0.98, 1.1))
    # Keep the top and back; the hairline sits high on the forehead and behind the ears.
    cut = []
    for v in bm.verts:
        p = v.co - HEAD_C
        hairline = 0.045 - 0.03 * smoothstep(0.02, 0.07, abs(p.x))
        if p.y < -0.02 and p.z < hairline:
            cut.append(v)
    bmesh.ops.delete(bm, geom=cut, context='VERTS')
    parts.append(new_object(name + '_hair', bm, hair_mat, 'head'))
    if long_hair:
        # The fall of hair behind: a soft shell from the crown of the head to below the shoulders.
        prof = []
        for i in range(12):
            t = i / 11
            z = HEAD_C.z + 0.02 - 0.27 * t
            r = 0.095 + 0.04 * math.sin(t * math.pi * 0.9) + 0.006 * math.sin(t * 20)
            prof.append((r, z))
        prof.reverse()
        def waves(th, t):
            return 1 + 0.05 * math.sin(th * 11 + t * 7)
        bm = lathe(prof, 40, center=(HEAD_C.x, HEAD_C.y + 0.035), radial=waves, scale_y=0.7)
        cut = [v for v in bm.verts if v.co.y < HEAD_C.y + 0.03]
        bmesh.ops.delete(bm, geom=cut, context='VERTS')
        parts.append(new_object(name + '_hairfall', bm, hair_mat, 'neck'))
    return parts


def crown(name, gold, jewel, tall=0.15, feather=None):
    """A tall temple crown (mukut) sitting on top of the head, hair showing at the brow:
    a jewelled band, tiers of petals and a pointed finial, with a tall leaf-shaped front plate."""
    parts = []
    base = HEAD_C.z + 0.078
    cx, cy = HEAD_C.x, HEAD_C.y + 0.01
    prof = [(0.074, base - 0.012), (0.077, base + 0.004), (0.072, base + 0.016), (0.066, base + 0.03), (0.071, base + 0.04),
            (0.058, base + tall * 0.45), (0.062, base + tall * 0.52), (0.046, base + tall * 0.68), (0.03, base + tall * 0.82), (0.016, base + tall * 0.9), (0.004, base + tall)]
    def petals(th, t):
        return 1 + 0.09 * max(0, math.cos(th * 10)) * smoothstep(0.25, 0.5, t) * (1 - smoothstep(0.75, 0.95, t))
    parts.append(new_object(name + '_crown', lathe(prof, 48, center=(cx, cy), radial=petals, cap_top=True, scale_y=0.92), gold, 'head'))
    # Front plate: a tall pointed leaf rising from the band.
    bm = sphere(0.05, 20, 14, center=(cx, cy - 0.066, base + tall * 0.42), scale=(0.75, 0.12, 1.4))
    for v in bm.verts:
        rel = (v.co.z - (base + tall * 0.42)) / 0.07
        v.co.x = cx + (v.co.x - cx) * max(0.05, 1 - max(0.0, rel) * 0.9)
    parts.append(new_object(name + '_crownplate', bm, gold, 'head'))
    # Jewels: on the band, and a large one on the plate.
    for i in range(7):
        a = math.radians(-90 + (i - 3) * 22)
        parts.append(new_object(name + '_gem', sphere(0.0055, 10, 8, center=(cx + math.cos(a) * 0.078, cy + math.sin(a) * 0.072, base + 0.004)), jewel, 'head'))
    parts.append(new_object(name + '_gem', sphere(0.011, 12, 10, center=(cx, cy - 0.074, base + tall * 0.4), scale=(1, 0.6, 1.2)), jewel, 'head'))
    # Earrings (kundala): gold drops from the ears.
    for sx in (1, -1):
        parts.append(new_object(name + '_earring', sphere(0.012, 12, 10, center=(HEAD_C.x + 0.085 * sx, HEAD_C.y - 0.004, HEAD_C.z - 0.045), scale=(0.5, 1, 1.3)), gold, 'head'))
    return parts


def peacock_feather(name, feather_mat, eye_mat):
    """A peacock feather tucked into the crown, leaning back: quill, vanes and its eye."""
    parts = []
    base = HEAD_C + Vector((0.03, 0.03, 0.15))
    tip = base + Vector((0.05, 0.06, 0.2))
    pts = [base.lerp(tip, t) + Vector((0, 0, 0.01 * math.sin(t * math.pi))) for t in [k / 10 for k in range(11)]]
    parts.append(new_object(name + '_quill', tube(pts, 0.0025, 6), feather_mat, 'head'))
    # Vane: an elongated leaf shape, facing forward.
    c = base.lerp(tip, 0.72)
    bm = sphere(0.05, 20, 12, center=c, scale=(0.55, 0.12, 1.15))
    vane = new_object(name + '_vane', bm, feather_mat, 'head')
    parts.append(vane)
    # The eye (ocellus): nested ovals near the tip.
    for k, (r, mat) in enumerate([(0.022, eye_mat[0]), (0.015, eye_mat[1]), (0.008, eye_mat[2])]):
        e = base.lerp(tip, 0.8) + Vector((0, -0.008 - 0.002 * k, 0))
        parts.append(new_object(name + f'_eye{k}', sphere(r, 16, 10, center=e, scale=(0.75, 0.2, 1.0)), mat, 'head'))
    return parts


def dhoti(name, silk, length_to=0.12, pleats=True, waist=0.96):
    """A draped silk dhoti from waist to ankle, pleated at the front."""
    prof = [(0.16, length_to), (0.2, length_to + 0.05), (0.205, 0.35), (0.19, 0.6), (0.175, 0.8), (0.158, 0.93), (0.15, waist + 0.03)]
    def folds(th, t):
        f = 1 + 0.025 * math.sin(th * 14 + t * 3)
        if pleats:
            front = max(0.0, -math.sin(th))  # -Y is the front
            f += 0.05 * front ** 4 * (0.6 + 0.4 * math.sin(th * 30)) * (1 - t)
        return f
    return [new_object(name + '_dhoti', lathe(prof, 56, radial=folds, scale_y=0.82), silk, 'hips')]


def sash(name, mat, z=0.99, r=0.158):
    prof = [(r, z - 0.025), (r + 0.008, z), (r, z + 0.025)]
    return [new_object(name + '_sash', lathe(prof, 48, scale_y=0.82), mat, 'hips')]


def angavastram(name, silk):
    """A silk scarf over both shoulders, falling down the front and round the arms."""
    parts = []
    for sx in (1, -1):
        pts = [(0.05 * sx, 0.06, 1.5), (0.14 * sx, 0.02, 1.47), (0.2 * sx, -0.05, 1.38), (0.22 * sx, -0.09, 1.2), (0.24 * sx, -0.06, 1.0), (0.26 * sx, -0.02, 0.8)]
        parts.append(new_object(name + '_scarf', tube(pts, 0.03, 10, flat=0.25), silk, 'auto'))
    return parts


def necklace(name, gold, pearl, garland=None):
    parts = []
    for k, (r, dz, m, bead) in enumerate([(0.085, 1.47, gold, 0.006), (0.12, 1.40, pearl, 0.007)]):
        pts = []
        for i in range(24):
            a = math.pi * (0.1 + 0.8 * i / 23)
            pts.append((math.cos(a) * r * 1.15, -math.sin(a) * r * 0.9 - 0.02, dz - 0.05 * math.sin(a) * (1 + k)))
        for p in pts[::1 if k else 2]:
            parts.append(new_object(name + '_bead', sphere(bead, 8, 6, center=p), m, 'chest'))
    if garland:
        # Vaijayanti garland: flowers and leaves down to the knees.
        pts = []
        for i in range(34):
            a = math.pi * (0.04 + 0.92 * i / 33)
            pts.append((math.cos(a) * 0.19, -math.sin(a) * 0.125 - 0.035, 1.45 - 0.55 * math.sin(a) ** 0.7))
        for i, p in enumerate(pts):
            m = garland[i % len(garland)]
            parts.append(new_object(name + '_flower', sphere(0.016, 10, 8, center=p, scale=(1, 0.7, 1)), m, 'auto'))
    return parts


def bands(name, gold):
    """Armlets and bangles."""
    parts = []
    for sx in (1, -1):
        for (c, r) in [(Vector((0.245 * sx, -0.0, 1.30)), 0.05), (Vector((0.355 * sx, -0.035, 0.96)), 0.036)]:
            pts = []
            for i in range(20):
                a = 2 * math.pi * i / 20
                pts.append(c + Vector((math.cos(a) * r * 0.55, math.sin(a) * r * 0.6, 0)))
            parts.append(new_object(name + '_band', tube(pts, 0.006, 6, closed=True), gold, 'auto'))
    return parts


def tilak(name, mat, red=False):
    """On the forehead: Krishna's urdhva pundra (two upright lines joined in a U at the brow);
    Arjuna's a single upright line."""
    parts = []
    z0 = HEAD_C.z + 0.022
    if red:
        pts = [HEAD_C + Vector((0, -0.1045 + 0.002 * t, 0.024 + 0.024 * t)) for t in [k / 6 for k in range(7)]]
        parts.append(new_object(name + '_tilak', tube(pts, 0.0018, 6, flat=0.4), mat, 'head'))
        return parts
    pts = []
    for k in range(15):
        a = math.pi * k / 14
        x = -0.007 * math.cos(a)
        z = 0.02 - 0.006 * math.sin(a)
        pts.append((x, z))
    line = [(-0.007, 0.05), (-0.007, 0.035)] + pts + [(0.007, 0.035), (0.007, 0.05)]
    pts3 = [HEAD_C + Vector((x, -0.1055 + 0.00008 * (z * 1000 - 20), z + 0.004)) for (x, z) in line]
    parts.append(new_object(name + '_tilak', tube(pts3, 0.0015, 6, flat=0.4), mat, 'head'))
    return parts


def armour(name, gold):
    """Arjuna's breastplate (kavacha)."""
    prof = [(0.142, 1.18), (0.16, 1.26), (0.175, 1.34), (0.165, 1.42), (0.11, 1.47)]
    return [new_object(name + '_armour', lathe(prof, 40, scale_y=0.78, center=(0, 0.004)), gold, 'chest')]


def quiver(name, leather, gold):
    parts = [new_object(name + '_quiver', lathe([(0.04, 1.02), (0.045, 1.1), (0.045, 1.45), (0.05, 1.5)], 16, center=(0.08, 0.16), cap_bottom=True), leather, 'chest')]
    for i in range(5):
        pts = [(0.065 + 0.008 * i, 0.16 + 0.004 * (i % 2), 1.45), (0.065 + 0.008 * i, 0.16, 1.58)]
        parts.append(new_object(name + '_arrow', tube(pts, 0.004, 5), gold, 'chest'))
    return parts


def bow(name, wood, gold):
    """Gandiva: a recurved bow, held in the left hand."""
    pts = []
    for i in range(25):
        t = i / 24 * 2 - 1
        pts.append((0, -0.04 * (1 - t * t) + 0.02 * t ** 4, 0.75 * t))
    bm = tube(pts, 0.012, 8, radius_fn=lambda t: 0.014 * (1 - 0.5 * abs(t * 2 - 1)))
    ob = new_object(name + '_bow', bm, wood, 'hand.L')
    # The string.
    s = new_object(name + '_string', tube([(0, 0.02, -0.74), (0, 0.02, 0.74)], 0.0015, 4), gold, 'hand.L')
    return [ob, s]


def mouth_shapes(ob, c):
    """Face shapes for speech and expression on the joined character mesh.
    Only vertices of the face move; all shapes are subtle (painted realism)."""
    me = ob.data
    if not me.shape_keys:
        ob.shape_key_add(name='Basis')
    head_group = ob.vertex_groups.get('head')
    lid_group = ob.vertex_groups.get('lid')
    base = [v.co.copy() for v in me.vertices]
    face = [0.0] * len(base)
    lids = []
    for i, v in enumerate(me.vertices):
        p = base[i] - c
        if p.length < 0.14:
            w = 0.0
            for g in v.groups:
                if head_group and g.group == head_group.index:
                    w = g.weight
            face[i] = w
    # Lids: the lid meshes sit just outside the eyes.
    lid_centres = [Vector((0.034 * sx, c.y - 0.072, c.z + 0.012)) for sx in (1, -1)]

    def key(name, fn):
        k = ob.shape_key_add(name=name, from_mix=False)
        for i, p0 in enumerate(base):
            if face[i] <= 0:
                continue
            k.data[i].co = p0 + fn(p0 - c, p0) * face[i]
        return k

    def jaw_open(p, amt):
        mouth_z = -0.064
        w = smoothstep(mouth_z + 0.002, mouth_z - 0.012, p.z) * smoothstep(0.0, 0.05, -p.y) * (1 - smoothstep(0.045, 0.08, abs(p.x)))
        ang = amt * w
        pivot = Vector((0, 0.02, -0.02))
        q = Matrix.Rotation(ang, 3, 'X')
        return (q @ (p - pivot) + pivot) - p

    def lips(p):
        return bump(p.x, 0, 0.025) * bump(p.z, -0.064, 0.014) * smoothstep(0.03, 0.09, -p.y)

    key('aa', lambda p, _: jaw_open(p, 0.16))
    key('oo', lambda p, _: jaw_open(p, 0.07) + Vector((-p.x * 0.35, -0.006, 0)) * lips(p))
    key('ee', lambda p, _: jaw_open(p, 0.05) + Vector((p.x * 0.18, 0.002, 0.001)) * lips(p))
    key('mm', lambda p, _: Vector((0, -0.001, 0.0015 if p.z < -0.064 else -0.0012)) * lips(p))
    key('smile', lambda p, _: Vector((p.x * 0.08, 0.0015, 0.004 * smoothstep(0.008, 0.024, abs(p.x)))) * lips(p))

    # Blink: lid vertices turn down over the eye.
    kb = ob.shape_key_add(name='blink', from_mix=False)
    q = Matrix.Rotation(0.8, 3, 'X')
    for i, v in enumerate(me.vertices):
        if not lid_group or not any(g.group == lid_group.index for g in v.groups):
            continue
        p0 = base[i]
        ec = min(lid_centres, key=lambda e: (p0 - e).length)
        kb.data[i].co = ec + q @ (p0 - ec)
    if lid_group:
        ob.vertex_groups.remove(lid_group)


def human_rig():
    return Rig('human', HUMAN_BONES)


def d(x, y, z):
    return Vector((x, y, z))


# Pose library (directions in armature space, Z up, facing -Y).
def arm_rest(sx):
    return {f'upper_arm.{sx}': d(0.45 * (1 if sx == 'L' else -1), 0.0, -1), f'forearm.{sx}': d(0.25 * (1 if sx == 'L' else -1), -0.15, -1), f'hand.{sx}': d(0.1 * (1 if sx == 'L' else -1), -0.15, -1)}


def reins(sx):
    s = 1 if sx == 'L' else -1
    return {f'upper_arm.{sx}': d(0.3 * s, -0.35, -1), f'forearm.{sx}': d(-0.15 * s, -1, -0.15), f'hand.{sx}': d(-0.05 * s, -1, -0.35)}


def abhaya(sx):
    """Right hand raised, palm forward: 'do not fear'."""
    s = 1 if sx == 'L' else -1
    return {f'upper_arm.{sx}': d(0.55 * s, -0.25, -1), f'forearm.{sx}': d(0.1 * s, -0.45, 1), f'hand.{sx}': d(0.0, -0.15, 1)}


def teach(sx):
    """Chin mudra at chest height: the teaching hand."""
    s = 1 if sx == 'L' else -1
    return {f'upper_arm.{sx}': d(0.5 * s, -0.3, -1), f'forearm.{sx}': d(-0.2 * s, -1, 0.55), f'hand.{sx}': d(-0.1 * s, -1, 0.2)}


def point(sx):
    s = 1 if sx == 'L' else -1
    return {f'upper_arm.{sx}': d(1 * s, -0.6, 0.05), f'forearm.{sx}': d(1 * s, -0.7, 0.1), f'hand.{sx}': d(1 * s, -0.75, 0.05)}


def folded():
    return {'upper_arm.L': d(0.35, -0.35, -1), 'forearm.L': d(-0.75, -1, 0.35), 'hand.L': d(-0.2, -0.4, 1),
            'upper_arm.R': d(-0.35, -0.35, -1), 'forearm.R': d(0.75, -1, 0.35), 'hand.R': d(0.2, -0.4, 1)}


def hold_bow(sx):
    s = 1 if sx == 'L' else -1
    return {f'upper_arm.{sx}': d(0.5 * s, -0.5, -0.6), f'forearm.{sx}': d(0.3 * s, -1, 0.05), f'hand.{sx}': d(0.1 * s, -1, 0.3)}


def raise_bow(sx):
    s = 1 if sx == 'L' else -1
    return {f'upper_arm.{sx}': d(0.6 * s, -0.5, 0.4), f'forearm.{sx}': d(0.4 * s, -0.6, 0.9), f'hand.{sx}': d(0.2 * s, -0.4, 1)}


def spine_pose(bow_head=0.0, lean=0.0, breathe=0.0):
    return {'spine': d(0, -lean, 1), 'chest': d(0, -lean * 1.3 - breathe, 1), 'neck': d(0, -0.1 - bow_head * 0.6, 1), 'head': d(0, -bow_head * 1.2, 1)}


def breathing_clip(rig, name, arms, bow_head=0.0, lean=0.0, length=96):
    keys = []
    for f, b in [(1, 0.0), (length // 2, 0.02), (length, 0.0)]:
        aims = {}
        aims.update(spine_pose(bow_head, lean, b))
        aims.update(arms)
        keys.append((f, aims, None))
    rig.action(name, keys)


def build_human(who):
    krishna = who == 'krishna'
    skin = material('skin_krishna' if krishna else 'skin_arjuna', srgb('#3b63a8') if krishna else srgb('#c78a62'), 0.5)
    hair = material('hair', srgb('#141010'), 0.55)
    eye_white = material('eye_white', srgb('#efe9e1'), 0.3)
    iris = material('iris', srgb('#2a1a12'), 0.25)
    gold = material('gold', srgb('#e6b654'), 0.3, 1.0)
    jewel = material('jewel_red', srgb('#a3122a'), 0.15)
    pearl = material('pearl', srgb('#f3ecde'), 0.25)
    parts = []
    parts.append(human_body(who, skin, broad=1.05 if krishna else 1.1))
    parts += human_head(who, skin, hair, eye_white, iris, lid_rest=0.55 if krishna else 0.45)
    parts += hair_cap(who, hair, long_hair=True)
    if krishna:
        silk = material('silk_yellow', srgb('#f2b51a'), 0.45)
        scarf = material('silk_orange', srgb('#e7731c'), 0.5)
        parts += crown(who, gold, jewel, tall=0.17)
        parts += peacock_feather(who, material('feather', srgb('#1f6b4f'), 0.35), [material('feather_eye_gold', srgb('#c9a23a'), 0.3), material('feather_eye_teal', srgb('#0f7c82'), 0.25), material('feather_eye_blue', srgb('#142a7a'), 0.2)])
        parts += dhoti(who, silk)
        parts += sash(who, scarf)
        parts += angavastram(who, scarf)
        parts += necklace(who, gold, pearl, garland=[material('flower_white', srgb('#f4efe6'), 0.6), material('flower_red', srgb('#b3232d'), 0.6), material('leaf', srgb('#3f6b2a'), 0.6), material('flower_yellow', srgb('#f1c232'), 0.6)])
        parts += bands(who, gold)
        parts += tilak(who, material('tilak', srgb('#f6e7c1'), 0.6))
    else:
        silk = material('silk_white', srgb('#f1ece0'), 0.5)
        parts += crown(who, gold, jewel, tall=0.11)
        parts += dhoti(who, silk)
        parts += sash(who, material('silk_red', srgb('#9e1b22'), 0.5))
        parts += armour(who, gold)
        parts += necklace(who, gold, pearl)
        parts += bands(who, gold)
        parts += quiver(who, material('leather', srgb('#5a3420'), 0.7), gold)
        # The bow (Gandiva) is drawn by the app, so it can lie at his feet, rest in his hand or be raised.
        parts += tilak(who, material('tilak_red', srgb('#b3262b'), 0.6), red=True)
    ob = join(parts, 'Krishna' if krishna else 'Arjuna')
    face_colours(ob, HEAD_C, (0.72, 0.42, 0.5) if krishna else (0.8, 0.5, 0.5))
    rig = human_rig()
    rig.ob.name = ('Krishna' if krishna else 'Arjuna') + '_rig'
    # Body weights: arms follow the arm bones; legs and dhoti stay with the hips.
    rig.weigh(ob, override=lambda p: 'hips' if p.z < 0.93 and abs(p.x) < 0.22 else None)
    # The bow sits in the left hand.
    rig.attach(ob)
    mouth_shapes(ob, HEAD_C)
    if krishna:
        breathing_clip(rig, 'krishna_reins', {**reins('L'), **reins('R')}, lean=0.05)
        breathing_clip(rig, 'krishna_teach', {**reins('L'), **teach('R')}, bow_head=0.05)
        breathing_clip(rig, 'krishna_abhaya', {**arm_rest('L'), **abhaya('R')})
        breathing_clip(rig, 'krishna_point', {**arm_rest('L'), **point('R')})
        breathing_clip(rig, 'krishna_rest', {**arm_rest('L'), **arm_rest('R')})
    else:
        breathing_clip(rig, 'arjuna_ready', {**hold_bow('L'), **arm_rest('R')})
        breathing_clip(rig, 'arjuna_sorrow', {**arm_rest('L'), **arm_rest('R')}, bow_head=0.45, lean=0.12)
        breathing_clip(rig, 'arjuna_folded', folded(), bow_head=0.12)
        breathing_clip(rig, 'arjuna_raise', {**raise_bow('L'), **arm_rest('R')})
        breathing_clip(rig, 'arjuna_listen', {**arm_rest('L'), **arm_rest('R')}, bow_head=0.06)
    return ob, rig

# ---------------------------------------------------------------- horse

HORSE_BONES = [
    ('root', (0, 0.0, 1.25), (0, -0.2, 1.25), None),
    ('body', (0, 0.55, 1.3), (0, -0.45, 1.35), 'root'),
    ('neck', (0, -0.45, 1.4), (0, -0.75, 1.85), 'body'),
    ('head', (0, -0.75, 1.85), (0, -1.15, 1.55), 'neck'),
    ('ear.L', (0.06, -0.78, 1.95), (0.07, -0.76, 2.06), 'head'),
    ('ear.R', (-0.06, -0.78, 1.95), (-0.07, -0.76, 2.06), 'head'),
    ('tail', (0, 0.62, 1.42), (0, 0.78, 1.1), 'body'),
    ('tail2', (0, 0.78, 1.1), (0, 0.82, 0.7), 'tail'),
]


def build_horse():
    coat = material('horse_coat', srgb('#f1ede4'), 0.55)
    mane = material('horse_mane', srgb('#ddd4c4'), 0.6)
    hoof = material('hoof', srgb('#3a3027'), 0.5)
    gold = material('gold', srgb('#e6b654'), 0.3, 1.0)
    cloth = material('silk_red', srgb('#9e1b22'), 0.5)
    eye = material('iris', srgb('#2a1a12'), 0.25)
    V = [
        (0, 0.5, 1.28),    # 0 rump
        (0, 0.0, 1.3),     # 1 belly/back middle (root)
        (0, -0.42, 1.36),  # 2 chest/withers
        (0, -0.62, 1.62),  # 3 neck mid
        (0, -0.76, 1.86),  # 4 poll
        (0, -0.98, 1.72),  # 5 face
        (0, -1.16, 1.55),  # 6 muzzle
    ]
    E = [(1, 0), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6)]
    R = [(0.26, 0.3), (0.25, 0.3), (0.25, 0.32), (0.13, 0.2), (0.09, 0.12), (0.075, 0.1), (0.07, 0.085)]
    for (x, y, back) in [(0.15, -0.42, False), (-0.15, -0.42, False), (0.15, 0.48, True), (-0.15, 0.48, True)]:
        b = len(V)
        knee_y = y + (0.06 if back else -0.02)
        V += [(x, y, 1.1), (x * 0.9, knee_y, 0.62), (x * 0.9, y, 0.2), (x * 0.9, y - 0.03, 0.04)]
        E += [(0 if back else 2, b), (b, b + 1), (b + 1, b + 2), (b + 2, b + 3)]
        R += [(0.11, 0.15), (0.055, 0.06), (0.04, 0.045), (0.05, 0.055)]
    body = skin_body('horse_body', V, E, R, coat, root=1, levels=2)
    parts = [body]
    # Hooves
    for (x, y) in [(0.135, -0.45), (-0.135, -0.45), (0.135, 0.45), (-0.135, 0.45)]:
        parts.append(new_object('hoof', lathe([(0.055, 0.0), (0.058, 0.03), (0.05, 0.08)], 14, center=(x, y), cap_bottom=True, cap_top=True), hoof, 'root'))
    # Mane along the neck, forelock, and the tail.
    pts = [(0, -0.45 + -0.32 * t, 1.55 + 0.38 * t) for t in [k / 8 for k in range(9)]]
    parts.append(new_object('mane', tube(pts, 0.05, 8, flat=0.35, radius_fn=lambda t: 0.06 * (1 - 0.3 * t)), mane, 'neck'))
    tail = [(0, 0.6 + 0.2 * t, 1.42 - 0.75 * t) for t in [k / 10 for k in range(11)]]
    parts.append(new_object('tail', tube(tail, 0.05, 8, radius_fn=lambda t: 0.035 + 0.05 * t * (1 - t) * 2), mane, 'auto'))
    # Ears
    for sx in (1, -1):
        parts.append(new_object('ear', sphere(0.03, 10, 8, center=(0.065 * sx, -0.77, 2.0), scale=(0.5, 0.5, 1.6)), coat, f'ear.{"L" if sx > 0 else "R"}'))
        parts.append(new_object('horse_eye', sphere(0.018, 10, 8, center=(0.075 * sx, -0.92, 1.8)), eye, 'head'))
    # Bridle and a red-and-gold saddle cloth.
    parts.append(new_object('bridle', tube([(0.08 * math.cos(a), -1.05 + 0.06 * math.sin(a), 1.62) for a in [2 * math.pi * k / 16 for k in range(16)]], 0.008, 6, closed=True), gold, 'head'))
    bm = bmesh.new()
    rows = []
    for j in range(8):
        v = j / 7 * 2 - 1
        row = []
        for i in range(13):
            u = (i / 12 * 2 - 1) * 1.25
            row.append(bm.verts.new((math.sin(u) * 0.345, 0.02 + v * 0.34, 1.31 + math.cos(u) * 0.36)))
        rows.append(row)
    for j in range(7):
        for i in range(12):
            bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
    parts.append(new_object('cloth', bm, cloth, 'body'))
    ob = join(parts, 'Horse')
    rig = Rig('horse', HORSE_BONES)
    rig.ob.name = 'Horse_rig'
    rig.weigh(ob, allowed=['body', 'neck', 'head', 'tail', 'tail2'], override=lambda p: 'root' if p.z < 1.1 and p.y < 0.58 else None)
    rig.attach(ob)
    # Idle: breathing, a slow nod, an ear flick and a tail swish.
    keys = []
    for f in range(1, 98, 8):
        t = (f - 1) / 96 * 2 * math.pi
        keys.append((f, {
            'body': d(0, -1, 0.05 + 0.01 * math.sin(t * 2)),
            'neck': d(0, -0.55, 1 + 0.04 * math.sin(t)),
            'head': d(0, -0.9, -0.75 - 0.08 * math.sin(t + 0.6)),
            'tail': d(0.25 * math.sin(t * 2), 0.5, -1),
            'tail2': d(0.35 * math.sin(t * 2 - 0.7), 0.15, -1),
            'ear.L': d(0.05 + (0.25 if 40 < f < 60 else 0), 0.05, 1),
            'ear.R': d(-0.05, 0.05 - (0.2 if 70 < f < 85 else 0), 1),
        }, None))
    rig.action('horse_idle', keys)
    keys = []
    for f, toss in [(1, 0), (10, 0.35), (20, -0.1), (30, 0)]:
        keys.append((f, {'neck': d(0, -0.55, 1 + toss * 0.3), 'head': d(0, -0.9 + toss, -0.75 + toss)}, None))
    rig.action('horse_snort', keys)
    return ob, rig

# ----------------------------------------------------------------- main

def main():
    out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'gita-cast-raw.glb'
    reset()
    k, krig = build_human('krishna')
    a, arig = build_human('arjuna')
    h, hrig = build_horse()
    # Lay them out apart in the file; the app places them on the chariot.
    krig.ob.location.x = -1.5
    arig.ob.location.x = 0.0
    hrig.ob.location.x = 2.0
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=out,
        export_format='GLB',
        use_selection=False,
        export_apply=False,
        export_yup=True,
        export_skins=True,
        export_morph=True,
        export_morph_normal=False,
        export_animations=True,
        export_animation_mode='ACTIONS',
        export_nla_strips=True,
        export_force_sampling=True,
        export_frame_step=2,
        export_def_bones=True,
        export_colors=True,
        export_materials='EXPORT',
        export_image_format='NONE',
        export_extras=True,
    )
    print('EXPORTED', out)


if __name__ == '__main__':
    main()
