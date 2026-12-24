# Qali's live clips for the app, from the same model as every other render.
#   blender -b -P live.py -- <outdir> <clip: idle|turn|walk|show> [mask] [frames,csv]
# idle: breathing and a blink at home (loops). turn: from facing you to facing right. walk: a step cycle facing
# right, in place (the page moves Qali across). show: holds up the postcard it brought home.
# "mask" renders the scarf alone in white, so each scarf colour can be made from one render.
import sys, math, bpy
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:]
OUTDIR, CLIP = argv[0], argv[1]
MASK = len(argv) > 2 and argv[2] == 'mask'
ONLY = [int(x) for x in argv[3].split(',')] if len(argv) > 3 and argv[3] else None
QALI = __import__('os').path.join(__import__('os').path.dirname(__file__), 'qali.py')
src = open(QALI, encoding='utf-8').read().split("sc.render.engine = 'CYCLES'")[0]
sys.argv = ['blender', '--', 'C:/tmp/x.png', '100', '28', 'live']
exec(src, globals())

for o in [lens] + list(lens.children_recursive): o.hide_render = True
mouth.hide_render = True
bpy.ops.curve.primitive_bezier_curve_add(); sm = bpy.context.object; sm.name = 'smile'
sm.data.bevel_depth = .04; sm.data.bevel_resolution = 6; sm.data.materials.append(NAVY)
pts = sm.data.splines[0].bezier_points
pts[0].co = (-.2, 0, .03); pts[0].handle_left = (-.24, 0, .06); pts[0].handle_right = (-.12, 0, -.1)
pts[1].co = (.2, 0, .03); pts[1].handle_left = (.12, 0, -.1); pts[1].handle_right = (.24, 0, .06)
onface(sm, .02, -.2, .02)

# arms hang at the sides; the end of each arm and its hand move together
REST = {1: Vector((1.02, -.4, -.72)), -1: Vector((-1.02, -.55, -.72))}
arms, hands = {}, {}
for sx in (1, -1):
    a = tube(f'arm{sx}', [(sx * .8, -.32, -.18), (sx * 1.0, -.45, -.5), REST[sx] + Vector((0, 0, .06))], .11, BLUE); a.parent = root
    arms[sx] = a.data.splines[0].bezier_points
    hands[sx] = sphere(f'hand{sx}', REST[sx], (.15, .15, .15), HAND, 48, 1, root)

# the postcard Qali brings home: a white card with a blue stamp, held in the right hand
card = bpy.data.objects.new('card', None); sc.collection.objects.link(card); card.parent = root
bpy.ops.mesh.primitive_cube_add(); cb = bpy.context.object; cb.scale = (.5, .014, .35); cb.parent = card
bv = cb.modifiers.new('bv', 'BEVEL'); bv.width = .02; bv.segments = 3
PAPER = mat('paper', '#FFFDF7', rough=.55, coat=.1); cb.data.materials.append(PAPER)
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.1, depth=.02); st = bpy.context.object; st.rotation_euler = (math.pi / 2, 0, 0)
st.location = (.31, -.018, .17); st.data.materials.append(mat('stamp', '#1D5BEA', rough=.5, coat=0)); st.parent = card
bpy.ops.mesh.primitive_cube_add(); art = bpy.context.object; art.scale = (.28, .006, .18); art.location = (-.14, -.016, .06)
art.data.materials.append(mat('art', '#F3B26B', rough=.6, coat=0)); art.parent = card
card.rotation_euler = (0, math.radians(-8), 0)

co.location = (0, -8.6, .35); cam.lens = 58; cam.dof.focus_object = body; cam.dof.aperture_fstop = 8
co.rotation_euler = (Vector((0, 0, .22)) - co.location).to_track_quat('-Z', 'Y').to_euler()

eyes = [o for o in bpy.data.objects if o.name.startswith(('eye', 'pupil', 'hl'))]
EYEZ = {o.name: o.scale.z for o in eyes}
FEET = {sx: bpy.data.objects[f'foot{sx}'] for sx in (-1, 1)}
HAT_ROT = hat.rotation_euler.copy()
ease = lambda t: t * t * (3 - 2 * t)

def pose(f):
    """Set every moving part for frame f of the clip, from rest values each time."""
    root.location = (0, 0, 0); root.rotation_euler = (0, 0, 0); root.scale = (1, 1, 1)
    hat.rotation_euler = HAT_ROT.copy(); card.scale = (0, 0, 0) if CLIP != 'show' else card.scale
    for o in eyes: o.scale.z = EYEZ[o.name]
    for sx in (-1, 1): FEET[sx].location = (sx * .38, -.2, -1.12)
    hand = {sx: REST[sx].copy() for sx in (-1, 1)}
    elbow = {sx: Vector((sx * 1.0, -.45, -.5)) for sx in (-1, 1)}
    if CLIP == 'idle':
        s = math.sin(2 * math.pi * f / 24)
        root.scale = (1 - .008 * s, 1 - .008 * s, 1 + .016 * s)
        hat.rotation_euler.y = HAT_ROT.y + .025 * s
        for sx in (-1, 1): hand[sx].z += .025 * s
        if f in (15, 16, 17):
            for o in eyes: o.scale.z = EYEZ[o.name] * (.12 if f == 16 else .5)
    elif CLIP == 'turn':
        t = ease(f / 7)
        root.rotation_euler = (-.06 * t, 0, math.radians(78) * t)
        root.location.z = .07 * math.sin(math.pi * f / 7)
    elif CLIP == 'walk':
        t = 2 * math.pi * f / 12
        root.rotation_euler = (-.06, 0, math.radians(78))
        root.location.z = .05 * (1 + math.cos(2 * t)) / 2
        for sx, ph in ((1, 0), (-1, math.pi)):
            FEET[sx].location = (sx * .38, -.2 - .3 * math.sin(t + ph), -1.12 + .14 * max(0, math.cos(t + ph)))
            hand[sx].y += .24 * math.sin(t + ph); elbow[sx].y += .12 * math.sin(t + ph)
        hat.rotation_euler.x = HAT_ROT.x + .03 * math.cos(2 * t)
    elif CLIP == 'show':
        t = ease(min(1, f / 9))
        hand[1] = REST[1].lerp(Vector((1.2, -.95, .12)), t); elbow[1] = Vector((1.0, -.45, -.5)).lerp(Vector((1.25, -.55, -.15)), t)
        k = ease(min(1, max(0, (f - 2) / 6))); card.scale = (k, k, k)
        root.location.z = .06 * math.sin(math.pi * min(1, max(0, (f - 9) / 4)))
        if f >= 9: root.scale = (1, 1, 1 + .01 * math.sin(math.pi * (f - 9) / 4))
    for sx in (-1, 1):
        hands[sx].location = hand[sx]
        if sx == 1: card.location = hand[1] + Vector((.12, -.2, .42))
        arms[sx][1].co = elbow[sx]; arms[sx][2].co = hand[sx] + Vector((0, 0, .06))

FRAMES = {'idle': 24, 'turn': 8, 'walk': 12, 'show': 14}[CLIP]

if MASK:
    black = mat('k', '#000000', emit='#000000'); black.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1)
    whiteE = mat('w', '#FFFFFF', emit='#FFFFFF'); whiteE.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 1
    for o in sc.objects:
        if o.type in ('MESH', 'CURVE') and o.data.materials:
            is_scarf = any(m and m.name.startswith('orange') for m in o.data.materials)
            for i in range(len(o.data.materials)): o.data.materials[i] = whiteE if is_scarf else black
    fl.hide_render = True
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0
    for o in sc.objects:
        if o.type == 'LIGHT': o.hide_render = True

sc.render.engine = 'CYCLES'; sc.cycles.samples = 24 if MASK else 28; sc.cycles.use_denoising = not MASK; sc.cycles.device = 'CPU'
sc.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'
sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
sc.render.resolution_x = sc.render.resolution_y = 480; sc.render.resolution_percentage = 100
sc.render.use_persistent_data = True
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
cam.dof.use_dof = not MASK
for f in (ONLY or range(FRAMES)):
    pose(f); bpy.context.view_layer.update()
    sc.render.filepath = f'{OUTDIR}/{CLIP}{"_m" if MASK else ""}_{f:03d}.png'
    bpy.ops.render.render(write_still=True)
