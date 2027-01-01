"""Head-and-shoulders pictures of the disciples and Jesus for the menus and verse cards.

blender -b people.blend --python make_portraits.py -- looks.json OUT_DIR
looks.json is written by scripts/portraits.mjs from src/data/disciples.ts. Bodies and colours are the game's own.
"""
import json
import sys
from math import radians

import bpy
from mathutils import Vector

LOOKS, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
# The skin picture is light; tints are measured against it, as in src/scene/people/actors.ts.
PALE = (.72, .44, .3)
DRAPE, BEARD, LONG_BEARD, SHORT, LONG, VEIL = 1, 2, 3, 4, 5, 6


def rgb(h, over=(1, 1, 1)):
    linear = [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)]
    return [min(1, v / o) for v, o in zip(linear, over)]


sc = bpy.context.scene
mat = bpy.data.materials['people']
nodes, links = mat.node_tree.nodes, mat.node_tree.links
tex = next(n for n in nodes if n.type == 'TEX_IMAGE')
tint = nodes.new('ShaderNodeVertexColor')
tint.layer_name = 'tint'
mix = nodes.new('ShaderNodeVectorMath')
mix.operation = 'MULTIPLY'
links.new(tex.outputs['Color'], mix.inputs[0])
links.new(tint.outputs['Color'], mix.inputs[1])
links.new(mix.outputs[0], nodes['Principled BSDF'].inputs['Base Color'])

world = sc.world or bpy.data.worlds.new('w')
sc.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.62, .72, .9, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = .55
for energy, color, turn in ((3.6, (1, .86, .68), (radians(52), 0, radians(-38))), (1.6, (.7, .82, 1), (radians(60), 0, radians(150)))):
    lamp = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    lamp.data.energy, lamp.data.color, lamp.rotation_euler, lamp.data.angle = energy, color, turn, .1
    sc.collection.objects.link(lamp)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.lens, cam.data.clip_start = 142, .01
sc.render.engine = 'BLENDER_EEVEE'
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = 256
sc.view_settings.view_transform = 'Standard'
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.hide_render = True

for person in json.load(open(LOOKS)):
    look = person['look']
    body = bpy.data.objects[look.get('body', 'man') + '_0']
    o = body.copy()
    o.data = body.data.copy()
    o.hide_render = False
    sc.collection.objects.link(o)
    style = look.get('hairStyle', 'short')
    worn = {0, DRAPE if look.get('mantle') else 0, {'short': SHORT, 'long': LONG, 'cloth': VEIL}.get(style, 0)}
    if look.get('beard'):
        worn.add(LONG_BEARD if look.get('longBeard') else BEARD)
    part = o.data.color_attributes['part']
    codes = [(round(c.color[0] * 8), round(c.color[1] * 8)) for c in part.data]
    tints = {1: rgb(look['skin'], PALE), 2: rgb(look['robe']), 3: rgb(look.get('mantle', look['robe'])), 4: rgb(look['hair']), 5: rgb(look.get('cloth', '#e8dcc0'))}
    layer = o.data.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT')
    for v, (p, option) in enumerate(codes):
        layer.data[v].color = (*tints.get(p, (1, 1, 1)), 1)
        if option not in worn:
            o.data.vertices[v].co = (0, 0, -50)
    top = max(v.co.z for v in o.data.vertices)
    target = Vector((0, 0, top - .15))
    cam.location = target + Vector((-.55, -1.75, .05))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f"{OUT}/{person['id']}.png"
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(o)
    print('PORTRAIT', person['id'], flush=True)
