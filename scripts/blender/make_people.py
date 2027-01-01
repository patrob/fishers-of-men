"""Builds the game's people with MPFB (MakeHuman) and CC0 MakeHuman assets, and writes people-src.glb and atlas-*.png.

blender -b --python scripts/blender/make_people.py -- <out dir> [preview]
Needs the MPFB add-on and the CC0 packs named in CREDITS.md. Everybody shares one texture atlas and one skeleton.
Vertex colour: red = part (which tint applies), green = option (which people show it). See src/scene/people.
"""
import math
import sys
import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index('--') + 1:]
OUT = args[0]
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
from bl_ext.user_default.mpfb.services import HumanService, LocationService, TargetService  # noqa: E402

DATA = LocationService.get_user_data() + '/'
PLAIN, SKIN, ROBE, MANTLE, HAIR, CLOTH, METAL = range(7)
ALWAYS, O_DRAPE, O_BEARD, O_LONG_BEARD, O_SHORT, O_LONG, O_VEIL, O_CAPE = range(8)
BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
         'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']
W, H = 4096, 2048
# name: (image, x, y, size, how)
TILES = {
    'skinM': ('skins/old_caucasian_male/old_lightskinned_male_diffuse.png', 0, 1024, 1024, 'keep'),
    'skinJ': ('skins/young_caucasian_male/young_lightskinned_male_diffuse.png', 1024, 1024, 1024, 'keep'),
    'skinF': ('skins/middleage_caucasian_female/middleage_lightskinned_female_diffuse.png', 2048, 1024, 1024, 'keep'),
    'robe': ('clothes/donitz_monk_robe/robe_brown__diffuse.png', 3072, 1024, 1024, 'cloth'),
    'short': ('hair/short02/short02_diffuse.png', 0, 0, 1024, 'hair'),
    'long': ('hair/long01/long01_diffuse.png', 1024, 0, 1024, 'hair'),
    'mail': ('clothes/rehmanpolanski_viking_tunic/TUNIC_Viking.png', 2048, 0, 1024, 'keep'),
    'beard': ('clothes/grinsegold_beard_sigmund_wip/Material_Diffuse_Color1_d.png', 3072, 0, 512, 'beard'),
    'longbeard': ('clothes/rehmanpolanski_beard_viking/BeardViking.png', 3584, 0, 512, 'hair'),
    'eye': ('eyes/materials/brown_eye.png', 3072, 512, 256, 'keep'),
    'brow': ('eyebrows/eyebrow001/eyebrow001.png', 3328, 512, 256, 'hair'),
    'flat': (None, 3072, 768, 256, 'flat'),
}


def atlas():
    import glob
    import os
    big = np.ones((H, W, 4), np.float32) * np.array([.5, .5, .5, 1], np.float32)
    nor = np.ones((H // 2, W // 2, 4), np.float32) * np.array([.5, .5, 1, 1], np.float32)
    rng = np.random.default_rng(4)

    def load(path, size):
        if not os.path.exists(DATA + path):
            path = os.path.relpath(glob.glob(DATA + os.path.dirname(path) + '/*diffuse*.png')[0], DATA)
        im = bpy.data.images.load(DATA + path)
        im.scale(size, size)
        a = np.empty(size * size * 4, np.float32)
        im.pixels.foreach_get(a)
        return a.reshape(size, size, 4)

    for path, x, y, size, how in TILES.values():
        if how == 'flat':
            big[y:y + size, x:x + size] = (.78, .74, .68, 1)
            continue
        a = load(path, size)
        lum = a[..., :3].mean(2)
        solid = a[..., 3] > .5
        if how == 'beard':
            # The source is a fine grid. Combed strands look more like hair.
            strands = rng.random((1, size)) * .5 + rng.random((size // 32, size)).repeat(32, 0) * .5
            lum = .45 + .55 * strands
            a[..., 3] = np.maximum(a[..., 3], .0)
            solid = np.ones_like(solid)
        if how in ('hair', 'beard', 'cloth'):
            goal = .62 if how != 'cloth' else .74
            k = lum / max(1e-3, lum[solid].mean())
            k = np.clip(1 + (k - 1) * (.4 if how == 'cloth' else .6), .25, 1.6) * goal
            rope = (a[..., 0] > .5) & (how == 'cloth')
            grey = np.clip(k, 0, 1)
            for c in range(3):
                a[..., c] = np.where(rope, a[..., c], grey)
        big[y:y + size, x:x + size] = a
    n = load('clothes/donitz_monk_robe/robe__normal_gl.png', 512)
    nor[512:1024, 1536:2048] = n
    for name, arr in (('atlas-color', big), ('atlas-normal', nor)):
        im = bpy.data.images.new(name, arr.shape[1], arr.shape[0], alpha=True)
        im.colorspace_settings.name = 'sRGB' if 'color' in name else 'Non-Color'
        im.alpha_mode = 'CHANNEL_PACKED'
        im.pixels.foreach_set(arr.ravel())
        im.filepath_raw = f'{OUT}/{name}.png'
        im.file_format = 'PNG'
        im.save()


def islands(bm):
    seen, out = set(), []
    for v in bm.verts:
        if v in seen:
            continue
        stack, got = [v], []
        seen.add(v)
        while stack:
            a = stack.pop()
            got.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b not in seen:
                    seen.add(b)
                    stack.append(b)
        out.append(got)
    return out


def baked(obj):
    """The object's mesh with masks applied but in its rest pose, as a fresh object that keeps its weights."""
    for m in obj.modifiers:
        if m.type == 'ARMATURE':
            m.show_viewport = False
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()), preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get())
    new = bpy.data.objects.new(obj.name + '_baked', mesh)
    for g in obj.vertex_groups:
        new.vertex_groups.new(name=g.name)
    bpy.context.scene.collection.objects.link(new)
    return new


def parent_bone(name):
    if name in BONES:
        return name
    side = name[-2:]
    if any(name.startswith(k) for k in ('index', 'middle', 'ring', 'pinky', 'thumb')):
        return 'hand' + side
    return None


def dress(obj, tile, part, option=ALWAYS, edit=None):
    """Bakes one piece of a person: atlas UVs, part and option codes, and weights on the 22 game bones."""
    o = baked(obj)
    if edit:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        edit(bm)
        bm.to_mesh(o.data)
        bm.free()
    me = o.data
    names = [g.name for g in o.vertex_groups]
    weights = np.zeros((len(me.vertices), len(BONES)), np.float32)
    for v in me.vertices:
        for g in v.groups:
            b = parent_bone(names[g.group])
            if b:
                weights[v.index, BONES.index(b)] += g.weight
    co = np.array([v.co[:] for v in me.vertices], np.float32).reshape(-1, 3)
    if part in (ROBE, MANTLE):
        smooth_skirt(co, weights)
    empty = weights.sum(1) < 1e-4
    weights[empty, BONES.index('head' if part in (HAIR, CLOTH, METAL) else 'spine_02')] = 1
    weights /= weights.sum(1, keepdims=True)
    o.vertex_groups.clear()
    for i, b in enumerate(BONES):
        g = o.vertex_groups.new(name=b)
        for v in np.nonzero(weights[:, i] > .01)[0]:
            g.add([int(v)], float(weights[v, i]), 'REPLACE')
    _, x, y, size, _ = TILES[tile]
    uv = np.empty(len(me.loops) * 2, np.float32)
    me.uv_layers.active.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    if tile == 'flat':
        uv[:] = .5
    uv = np.clip(uv, .003, .997) * size + (x, y)
    me.uv_layers.active.data.foreach_set('uv', (uv / (W, H)).astype(np.float32).ravel())
    me.uv_layers.active.name = 'uv'
    while len(me.uv_layers) > 1:
        me.uv_layers.remove(me.uv_layers[-1])
    paint(me, part, option)
    me.materials.clear()
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o


def paint(me, part, option, only=None):
    c = me.color_attributes.get('part') or me.color_attributes.new('part', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(c.data):
        if only is None or i in only:
            v.color = (part / 8, option / 8, 0, 1)


def smooth_skirt(co, w):
    """Below the hips, cloth follows both legs softly instead of tearing between them."""
    legs = [BONES.index(b) for b in ('thigh_l', 'calf_l', 'thigh_r', 'calf_r', 'pelvis', 'foot_l', 'foot_r', 'ball_l', 'ball_r')]
    hip, knee = .93, .5
    for i, (x, y, z) in enumerate(co):
        if z > hip or abs(x) > .36:
            continue
        down = min(1, (hip - z) / .28)
        left = np.clip(.5 + x / .26, 0, 1)
        left = left * left * (3 - 2 * left)
        bend = np.clip((knee + .1 - z) / .2, 0, 1)
        row = np.zeros(w.shape[1], np.float32)
        row[BONES.index('pelvis')] = 1 - down * .88
        for side, k in (('l', left), ('r', 1 - left)):
            row[BONES.index('thigh_' + side)] = down * .88 * k * (1 - bend)
            row[BONES.index('calf_' + side)] = down * .88 * k * bend
        keep = np.clip((z - .85) / .08, 0, 1)
        w[i] = w[i] * keep + row * (1 - keep)


def keep_islands(test):
    def edit(bm):
        drop = [v for c in islands(bm) if not test(c) for v in c]
        bmesh.ops.delete(bm, geom=drop, context='VERTS')
    return edit


is_cape = lambda c: len(c) == 2304  # noqa: E731
is_rope = lambda c: len(c) in (560, 224, 320)  # noqa: E731


def drape(bm):
    """A long cloak cut from the robe itself: over the left shoulder, across to the right hip, and down the left side."""
    main = max(islands(bm), key=len)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in set(main)], context='VERTS')
    for co, no in (((.02, 0, 1.16), (.8, 0, .6)), ((0, 0, .5), (-.22, 0, 1))):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_inner=True)
    # Sew the panels together first, or they drift apart when the cloth is lifted off the robe.
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.004)
    bm.normal_update()
    lift = {v: v.normal.copy() for v in bm.verts}
    for _ in range(6):
        lift = {v: (n + sum((lift[e.other_vert(v)] for e in v.link_edges), Vector())).normalized() for v, n in lift.items()}
    for v, n in lift.items():
        fold = math.sin(v.co.z * 21 + v.co.x * 34) * .005
        v.co += n * (.03 + fold)
        v.co.z += .012
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])


def veil(bm):
    top = max(v.co.z for v in bm.verts)
    for v in bm.verts:
        # Lift the hood a little so it sits like a shawl over the hair, then cut it back off the face.
        v.co.z += .02 * min(1, max(0, (v.co.z - (top - .3)) / .15))
    mid = sum(v.co.y for v in bm.verts if v.co.z > top - .2) / max(1, sum(v.co.z > top - .2 for v in bm.verts))
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, mid - .045, top - .06), plane_no=(0, -1, -.3), clear_outer=True)


def trim_hair(bm):
    top = max(v.co.z for v in bm.verts)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, top - .36), plane_no=(0, 0, 1), clear_inner=True)


def human(name, macro, skin, robe=True, mail=False, hairs=(), beards=(), veiled=False):
    info = TargetService.get_default_macro_info_dict()
    info.update(dict(gender=1.0, age=.6, muscle=.58, weight=.55, height=.5, proportions=.6, race=dict(asian=.12, caucasian=.73, african=.15)))
    info.update(macro)
    base = HumanService.create_human(macro_detail_dict=info, feet_on_ground=True)
    rig = HumanService.add_builtin_rig(base, 'game_engine')

    def wear(path, kind='Clothes'):
        before = set(bpy.data.objects)
        HumanService.add_mhclo_asset(DATA + path, base, asset_type=kind, subdiv_levels=0, material_type='MAKESKIN')
        return next(o for o in bpy.data.objects if o not in before and o.type == 'MESH')

    pieces = []
    monk = wear('clothes/donitz_monk_robe/donitz_monk_robe.mhclo') if robe else None
    armour = wear('clothes/rehmanpolanski_viking_tunic/rehmanpolanski_viking_tunic.mhclo') if mail else None
    if monk:
        pieces += [
            (dress(monk, 'robe', ROBE, edit=keep_islands(lambda c: not is_cape(c) and not is_rope(c))), .5),
            (dress(monk, 'robe', PLAIN, edit=keep_islands(is_rope)), .18),
            (dress(monk, 'robe', MANTLE, O_CAPE, keep_islands(is_cape)), .25),
            (dress(monk, 'robe', MANTLE, O_DRAPE, drape), .5),
        ]
    if armour:
        pieces.append((dress(armour, 'mail', ROBE), .7))
    pieces.append((dress(wear('eyes/high-poly/high-poly.mhclo', 'Eyes'), 'eye', PLAIN), .2))
    pieces.append((dress(wear('eyebrows/eyebrow001/eyebrow001.mhclo', 'Eyebrows'), 'brow', HAIR), .6))
    for h in hairs:
        path, tile, option = {'short': ('hair/short02/short02.mhclo', 'short', O_SHORT), 'long': ('hair/long01/long01.mhclo', 'long', O_LONG)}[h]
        pieces.append((dress(wear(path, 'Hair'), tile, HAIR, option, trim_hair if h == 'long' else None), .8))
    for b in beards:
        path, tile, option = {'beard': ('clothes/grinsegold_beard_sigmund_wip/grinsegold_beard_sigmund_wip.mhclo', 'beard', O_BEARD),
                              'longbeard': ('clothes/rehmanpolanski_beard_viking/rehmanpolanski_beard_viking.mhclo', 'longbeard', O_LONG_BEARD)}[b]
        pieces.append((dress(wear(path), tile, HAIR, option), .8))
    if veiled:
        pieces.append((dress(wear('clothes/donitz_monk_robe_hood_down/donitz_monk_robe_hood_down.mhclo'), 'robe', CLOTH, O_VEIL, veil), .2))
    pieces.append((dress(base, skin, SKIN, edit=None if mail else bare(base)), .55))
    if mail:
        pieces.append((helmet(base), 1))
    joints = {b: tuple(rig.data.bones[b].head_local) for b in BONES}
    return join(name, pieces, joints)


def bare(base):
    """Only the skin a robe leaves showing: head, neck, hands and feet."""
    def edit(bm):
        hidden = [v for v in bm.verts if v.co.z < 1.38 and not (abs(v.co.x) > .4 and v.co.z < 1.3) and not v.co.z < .3]
        hidden += [v for v in bm.verts if v.co.z >= 1.38 and abs(v.co.x) > .19]
        bmesh.ops.delete(bm, geom=hidden, context='VERTS')
    return edit


def helmet(base):
    """A simple Roman infantry helmet: bowl, brow band, neck guard and cheek plates."""
    head = [v.co for v in baked(base).data.vertices if v.co.z > 1.5]
    top = max(v.z for v in head)
    cy = (min(v.y for v in head if v.z > top - .12) + max(v.y for v in head if v.z > top - .12)) / 2
    centre = Vector((0, cy, top - .078))
    bm = bmesh.new()
    bm.loops.layers.uv.new('uv')
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -.12], context='VERTS')
    for v in bm.verts:
        v.co = Vector((v.co.x * .102, v.co.y * .124, v.co.z * .135)) + centre
    ring = bmesh.ops.create_cone(bm, segments=24, radius1=.112, radius2=.106, depth=.022, cap_ends=False)['verts']
    for v in ring:
        v.co = Vector((v.co.x, v.co.y * 1.2, v.co.z - .012)) + centre
    guard = bmesh.ops.create_grid(bm, x_segments=8, y_segments=2, size=1)['verts']
    for v in guard:
        a = v.co.x * 1.25
        r = .11 + (v.co.y + 1) * .035
        v.co = Vector((math.sin(a) * r, math.cos(a) * r * 1.15, -.035 - (v.co.y + 1) * .035)) + centre
    for side in (-1, 1):
        plate = bmesh.ops.create_grid(bm, x_segments=3, y_segments=4, size=1)['verts']
        for v in plate:
            v.co = Vector((side * (.088 - .012 * max(0, -v.co.y)), -.02 - v.co.x * .032, -.085 + v.co.y * .065)) + centre
    knob = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=.016)['verts']
    for v in knob:
        v.co += centre + Vector((0, 0, .138))
    me = bpy.data.meshes.new('helmet')
    bm.to_mesh(me)
    o = bpy.data.objects.new('helmet', me)
    bpy.context.scene.collection.objects.link(o)
    return dress(o, 'flat', METAL)


def material():
    """Made on first use: loading a MakeHuman piece clears unused materials."""
    if 'people' in bpy.data.materials:
        return bpy.data.materials['people']
    m = bpy.data.materials.new('people')
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(f'{OUT}/atlas-color.png')
    links.new(tex.outputs['Color'], nodes['Principled BSDF'].inputs['Base Color'])
    links.new(tex.outputs['Alpha'], nodes['Principled BSDF'].inputs['Alpha'])
    nodes['Principled BSDF'].inputs['Roughness'].default_value = .8
    return m


def join(name, pieces, joints):
    out = []
    for lod, factor in enumerate((.6, .2, .06)):
        copies = []
        for o, ratio in pieces:
            c = o.copy()
            c.data = o.data.copy()
            bpy.context.scene.collection.objects.link(c)
            r = min(1, ratio * factor)
            if r < 1:
                m = c.modifiers.new('d', 'DECIMATE')
                m.ratio = r
            bpy.ops.object.select_all(action='DESELECT')
            c.select_set(True)
            bpy.context.view_layer.objects.active = c
            bpy.ops.object.convert(target='MESH')
            copies.append(c)
        bpy.ops.object.select_all(action='DESELECT')
        for c in copies:
            c.select_set(True)
        bpy.context.view_layer.objects.active = copies[0]
        bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        o.name = o.data.name = f'{name}_{lod}'
        o.data.materials.clear()
        o.data.materials.append(material())
        o.data.calc_loop_triangles()
        print('PERSON', o.name, len(o.data.loop_triangles), 'tris', len(o.data.vertices), 'verts', flush=True)
        out.append(o)
    for o, _ in pieces:
        bpy.data.objects.remove(o)
    arm = bpy.data.objects.new(f'{name}_rig', bpy.data.armatures.new(name))
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for b in BONES:
        e = arm.data.edit_bones.new(b)
        e.head = joints[b]
        e.tail = Vector(joints[b]) + Vector((0, 0, .05))
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in out:
        m = o.modifiers.new('a', 'ARMATURE')
        m.object = arm
        o.parent = arm
    return arm


for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
atlas()
CAST = [
    human('peter', dict(age=.66, weight=.62, muscle=.66), 'skinM', hairs=['short'], beards=['beard']),
    human('jesus', dict(age=.55, weight=.48, muscle=.55, height=.56), 'skinJ', hairs=['long'], beards=['beard']),
    human('man', dict(age=.58, weight=.55), 'skinM', hairs=['short', 'long'], beards=['beard', 'longbeard'], veiled=True),
    human('woman', dict(gender=0.0, age=.52, weight=.5, muscle=.45, height=.45), 'skinF', hairs=['long'], veiled=True),
    human('guard', dict(age=.55, weight=.55, muscle=.75, height=.56), 'skinM', robe=False, mail=True),
]
keep = set(CAST) | {c for a in CAST for c in a.children}
for o in list(bpy.data.objects):
    if o not in keep:
        bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=f'{OUT}/people-src.glb', export_format='GLB', export_animations=False, export_image_format='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_normals=True, export_yup=True)
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/people.blend')

if 'preview' in args:
    sc = bpy.context.scene
    world = bpy.data.worlds.new('w')
    sc.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (.6, .7, .9, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = .7
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN'))
    sun.data.energy = 3.5
    sun.rotation_euler = (.9, .2, -.6)
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.engine = 'BLENDER_EEVEE'
    sc.view_settings.view_transform = 'Standard'
    cam.data.clip_start = .01
    for i, a in enumerate(CAST):
        a.location.x = i * 1.15 - 2.3
        for c in a.children:
            c.hide_render = not c.name.endswith('_0')
    for file, loc, target, lens, size in (('p0', (-1, -7.5, 1.3), (0, 0, .95), 45, (1600, 750)), ('p1', (1, 7.5, 1.3), (0, 0, .95), 45, (1600, 750)), ('p2', (-.6, -7.5, 1.65), (0, 0, 1.55), 75, (1600, 330))):
        cam.location = loc
        cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        cam.data.lens = lens
        sc.render.resolution_x, sc.render.resolution_y = size
        sc.render.filepath = f'{OUT}/{file}.png'
        bpy.ops.render.render(write_still=True)
