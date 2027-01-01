"""Retargets CC0 Universal Animation Library clips to the game's people and writes motion.json + motion.bin.

blender -b --python scripts/blender/make_motion.py -- <people.blend> <UAL1.glb> <UAL2.glb> <out dir>
Each frame holds 22 world rotations (rest pose to posed, int16 quaternions, y up) and the hip offset in millimetres.
Rotations do not depend on body size, so one file moves everybody.
"""
import json
import math
import sys
import bpy
import numpy as np
from mathutils import Quaternion, Vector

people, ual1, ual2, OUT = sys.argv[sys.argv.index('--') + 1:]
FPS = 20
BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
         'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']
NEXT = {'upperarm': 'lowerarm', 'lowerarm': 'hand', 'thigh': 'calf', 'calf': 'foot', 'foot': 'ball'}
CLIPS = [
    (ual1, 'idle', 'Idle_Loop'), (ual1, 'talk', 'Idle_Talking_Loop'), (ual1, 'walk', 'Walk_Loop'), (ual1, 'stroll', 'Walk_Formal_Loop'), (ual1, 'jog', 'Jog_Fwd_Loop'), (ual1, 'sprint', 'Sprint_Loop'),
    (ual1, 'sneak', 'Crouch_Fwd_Loop'), (ual1, 'crouch', 'Crouch_Idle_Loop'), (ual1, 'fall', 'Jump_Loop'), (ual1, 'land', 'Jump_Land'), (ual1, 'reach', 'Interact'), (ual1, 'pickup', 'PickUp_Table'),
    (ual1, 'kneel', 'Fixing_Kneeling'), (ual1, 'guard', 'Idle_Torch_Loop'), (ual1, 'seat', 'Sitting_Idle_Loop'),
    (ual2, 'ledge', 'ClimbUp_1m'), (ual2, 'throw', 'OverhandThrow'), (ual2, 'carry', 'Walk_Carry_Loop'), (ual2, 'folded', 'Idle_FoldArms_Loop'), (ual2, 'nod', 'Yes'), (ual2, 'eat', 'Consume'), (ual2, 'wake', 'LayToIdle'),
]

bpy.ops.wm.open_mainfile(filepath=people)
ref = bpy.data.objects['peter_rig']
REST = {b: ref.data.bones[b].head_local.copy() for b in BONES}
HAND = {'l': Vector((.334, -.828, -.45)), 'r': Vector((-.334, -.828, -.45))}


def target_dir(b):
    stem, side = b[:-2], b[-1]
    if stem == 'hand':
        return HAND[side].normalized()
    return (REST[NEXT[stem] + '_' + side] - REST[b]).normalized()


def straighten(source_dir):
    """How each limb turns from our rest pose to the library's, carried down the chain so nothing twists."""
    q = {b: Quaternion() for b in BONES}
    for side in 'lr':
        for chain in (('upperarm', 'lowerarm', 'hand'), ('thigh', 'calf', 'foot')):
            carry = Quaternion()
            for stem in chain:
                b = f'{stem}_{side}'
                now = carry @ target_dir(b)
                carry = now.rotation_difference(source_dir(b)) @ carry
                q[b] = carry
        q['ball_' + side] = q['foot_' + side].copy()
    return q


frames, clips = [], {}


def emit(name, rows, loop):
    clips[name] = [len(frames), len(rows), int(loop)]
    frames.extend(rows)


library = {}
for path in (ual1, ual2):
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    bpy.ops.import_scene.gltf(filepath=path)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    bones = {b: ('Head' if b == 'head' else b) for b in BONES}
    rest = {b: arm.data.bones[n].matrix_local.to_quaternion() for b, n in bones.items()}
    heads = {b: arm.data.bones[n].head_local.copy() for b, n in bones.items()}

    def source_dir(b):
        stem, side = b[:-2], b[-1]
        if stem == 'hand':
            return Vector((1 if side == 'l' else -1, 0, 0))
        return (heads[NEXT[stem] + '_' + side] - heads[b]).normalized()

    fix = straighten(source_dir)
    scene = bpy.context.scene
    for track in list(arm.animation_data.nla_tracks):
        arm.animation_data.nla_tracks.remove(track)
    for file, name, action in CLIPS:
        if file != path:
            continue
        act = bpy.data.actions[action]
        arm.animation_data.action = act
        if act.slots:
            arm.animation_data.action_slot = act.slots[0]
        length = act.frame_range[1] / scene.render.fps
        n = max(2, round(length * FPS))
        rows = []
        for i in range(n + 1):
            f = i / n * act.frame_range[1]
            scene.frame_set(int(f), subframe=f - int(f))
            pose = {b: (arm.pose.bones[x].matrix.to_quaternion() @ rest[b].inverted()) @ fix[b] for b, x in bones.items()}
            rows.append((pose, (arm.pose.bones['pelvis'].head - heads['pelvis']) * (REST['pelvis'].z / heads['pelvis'].z)))
        library[name] = rows
        emit(name, rows, '_Loop' in action)
        clips[name].append(round(length, 3))

# Poses the libraries lack. Limbs are aimed along world directions: x is the person's left, -y forward, z up.
T = straighten(lambda b: Vector((1 if b[-1] == 'l' else -1, 0, 0)) if b[:-2] in ('upperarm', 'lowerarm', 'hand') else target_dir(b))


def aim(b, d):
    d = Vector(d).normalized()
    now = T[b] @ target_dir(b)
    return now.rotation_difference(d) @ T[b]


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def mirror(d, side):
    return d if side == 'l' else (-d[0], d[1], d[2])


def turn(x=0, z=0):
    return Quaternion((0, 0, 1), z) @ Quaternion((1, 0, 0), x)


def limb(pose, side, upper, lower, end):
    names = ('upperarm', 'lowerarm', 'hand')
    for stem, d in zip(names, (upper, lower, end)):
        pose[f'{stem}_{side}'] = aim(f'{stem}_{side}', mirror(d, side))


def leg(pose, side, thigh, calf, foot=(0, -.9, -.4)):
    for stem, d in zip(('thigh', 'calf', 'foot'), (thigh, calf, foot)):
        pose[f'{stem}_{side}'] = aim(f'{stem}_{side}', mirror(d, side))
    pose['ball_' + side] = pose['foot_' + side].copy()


def made(name, seconds, fn, base='idle'):
    n = round(seconds * FPS)
    source = library[base]
    rows = []
    for i in range(n + 1):
        t = i / n
        pose, hip = source[round(t * (len(source) - 1))]
        pose = {k: v.copy() for k, v in pose.items()}
        rows.append((pose, fn(pose, hip.copy(), math.tau * t)))
    library[name] = rows
    emit(name, rows, True)
    clips[name].append(seconds)


def climb(p, hip, a):
    for side, s in (('l', math.sin(a)), ('r', -math.sin(a))):
        k = .5 + .5 * s
        limb(p, side, mix((.5, -.62, -.05), (.3, -.45, .9), k), mix((-.05, -.42, .9), (.02, -.3, 1), k), (0, -.3, 1))
        leg(p, side, mix((.3, -.85, -.35), (.12, -.2, -1), k), mix((.05, .25, -1), (.03, .22, -1), k), (.1, -.75, -.3))
    for b in ('pelvis', 'spine_01', 'spine_02', 'spine_03'):
        p[b] = turn(x=.1, z=math.sin(a) * .07)
    p['neck_01'] = p['head'] = turn(x=-.3)
    return Vector((0, -.02, math.sin(a * 2) * .015))


def bless(p, hip, a):
    s = math.sin(a)
    limb(p, 'r', (.42, -.62, -.28 + s * .03), (.22, -.52, .82), (.05, -.25, 1))
    limb(p, 'l', (.5, -.4, -.72), (-.05, -.95, .12 + s * .03), (-.15, -1, .25))
    return hip


def praise(p, hip, a):
    s = math.sin(a) * .06
    for side in 'lr':
        limb(p, side, (.62, -.34, .5 + s), (.3, -.22, .92), (.12, -.2, 1))
    p['neck_01'] = p['head'] = turn(x=-.24 + s)
    return hip


def pull(p, hip, a):
    lean = math.sin(a)
    for b in ('spine_01', 'spine_02', 'spine_03'):
        p[b] = turn(x=.34 - lean * .2)
    p['neck_01'] = p['head'] = turn(x=.22)
    for side, s in (('l', math.sin(a)), ('r', math.sin(a + .9))):
        k = .5 + .5 * s
        limb(p, side, mix((.12, -.85, -.5), (.35, .1, -.9), k), mix((0, -.9, -.45), (-.1, -.95, -.12), k), (0, -1, -.3))
        leg(p, side, (.22, -.42, -.9), (.05, .38, -.95))
    return Vector((0, .06 + lean * .03, -.11))


def ground(p, hip, a):
    for side in 'lr':
        leg(p, side, (.78, -.62, .06), (-.72, -.42, -.22), (-.6, -.6, -.3))
        limb(p, side, (.42, -.42, -.85), (-.1, -.92, -.3), (-.3, -.85, -.35))
    for b in ('spine_01', 'spine_02', 'spine_03'):
        p[b] = turn(x=.1 + math.sin(a) * .015)
    return Vector((0, .02, -(REST['pelvis'].z - .15)))


def ground_talk(p, hip, a):
    out = ground(p, hip, a)
    s = math.sin(a)
    limb(p, 'r', (.45, -.6, -.45), (.12, -.75, .55 + s * .25), (.1, -.7, .7))
    limb(p, 'l', (.4, -.55, -.6), (.1, -.95, .1 - s * .22), (.1, -1, .2))
    p['head'] = turn(x=-.03, z=s * .16)
    return out


def ground_glad(p, hip, a):
    out = ground(p, hip, a)
    praise(p, hip, a * 2)
    return out


def hold(p, hip, a):
    for side in 'lr':
        limb(p, side, (.38, -.35, -.86), (-.06, -1, .02 + math.sin(a) * .01), (-.25, -.95, .05))
    return hip


def spear(p, hip, a):
    limb(p, 'r', (.5, -.35, -.8), (.15, -.85, .5), (-.1, -.6, .8))
    return hip


made('climb', 1.1, climb)
made('bless', 3, bless)
made('praise', 2.4, praise)
made('pull', 1.1, pull)
made('ground', 3, ground)
made('groundTalk', 2.6, ground_talk)
made('groundGlad', 2, ground_glad)
made('hold', 3, hold)
made('spear', 3, spear)
made('spearWalk', clips['walk'][3], spear, 'walk')

data = np.zeros((len(frames), len(BONES) * 4 + 4), np.int16)
for i, (pose, hip) in enumerate(frames):
    for j, b in enumerate(BONES):
        q = pose[b].normalized()
        v = np.array([q.x, q.z, -q.y, q.w])
        if i and np.dot(v, data[i - 1, j * 4:j * 4 + 4] / 32767) < 0:
            v = -v
        data[i, j * 4:j * 4 + 4] = np.round(v * 32767)
    data[i, -4:-1] = np.round(np.array([hip.x, hip.z, -hip.y]) * 1000)
data.astype('<i2').tofile(f'{OUT}/motion.bin')
json.dump({'bones': BONES, 'frames': len(frames), 'clips': clips}, open(f'{OUT}/motion.json', 'w'))
print('MOTION', len(frames), 'frames', len(clips), 'clips')
