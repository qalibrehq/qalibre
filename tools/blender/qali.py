# Qali, modelled for studio renders. Run: blender -b -P qali.py -- <out.png> <scale%> <samples> <shot>
import bpy, sys, math
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else 'C:/tmp/q.png'
PCT = int(argv[1]) if len(argv) > 1 else 50
SAMPLES = int(argv[2]) if len(argv) > 2 else 48
SHOT = argv[3] if len(argv) > 3 else 'eye'

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return [((x + .055) / 1.055) ** 2.4 if x > .04045 else x / 12.92 for x in c] + [1]

def mat(name, color, rough=.35, coat=.6, sss=0, metal=0, transmit=0, ior=1.45, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = .08
    b.inputs['IOR'].default_value = ior
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.4, .5, 1.0)
    if transmit: b.inputs['Transmission Weight'].default_value = transmit
    if emit: b.inputs['Emission Color'].default_value = srgb(emit); b.inputs['Emission Strength'].default_value = 1
    return m

def smooth(o, sub=2):
    for p in o.data.polygons: p.use_smooth = True
    if sub:
        m = o.modifiers.new('sub', 'SUBSURF'); m.levels = sub; m.render_levels = sub
    return o

def sphere(name, loc, scale, m, seg=48, sub=1, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc)
    o = bpy.context.object; o.name = name; o.scale = scale; o.data.materials.append(m); smooth(o, sub)
    if parent: o.parent = parent
    return o

BLUE = mat('blue', '#2F74FF', rough=.32, coat=.7, sss=.08)
HAND = mat('hand', '#3D86FF', rough=.3, coat=.7, sss=.08)
NAVY = mat('navy', '#0B1B3F', rough=.18, coat=1)
WHITE = mat('white', '#FFFFFF', rough=.12, coat=1)
PINK = mat('pink', '#FF8FB0', rough=.6, coat=.1)
ORANGE = mat('orange', '#FF6A35', rough=.62, coat=.1, sss=.1)
STRAW = mat('straw', '#EED9AA', rough=.7, coat=.05)
GREEN = mat('green', '#1E9E5A', rough=.45, coat=.3)
GOLD = mat('gold', '#E9B04A', rough=.22, metal=1, coat=0)
RIM = mat('rim', '#12285E', rough=.25, coat=1)
GLASS = mat('glass', '#FFFFFF', rough=0, coat=0, transmit=1, ior=1.52)
PACK = mat('pack', '#F2B53F', rough=.55, coat=.3)

# straw weave: a fine noise bump on the hat
n = STRAW.node_tree; tex = n.nodes.new('ShaderNodeTexNoise'); tex.inputs['Scale'].default_value = 180; tex.inputs['Detail'].default_value = 4
bump = n.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .18
n.links.new(tex.outputs['Fac'], bump.inputs['Height']); n.links.new(bump.outputs['Normal'], n.nodes['Principled BSDF'].inputs['Normal'])

# ---------- Qali: body faces -Y (towards the camera) ----------
root = bpy.data.objects.new('qali', None); sc.collection.objects.link(root)
RX, RY, RZ = 1.0, .95, 1.1
body = sphere('body', (0, 0, 0), (RX, RY, RZ), BLUE, 64, 2, root)

def front(x, z, push=0.0):
    y = -RY * math.sqrt(max(0, 1 - (x / RX) ** 2 - (z / RZ) ** 2))
    nrm = Vector((x / RX ** 2, y / RY ** 2, z / RZ ** 2)).normalized()
    return Vector((x, y, z)) + nrm * push, nrm

def onface(o, x, z, push=0.0):
    p, nrm = front(x, z, push); o.location = p
    o.rotation_euler = nrm.to_track_quat('-Y', 'Z').to_euler(); o.parent = root; return o

for sx in (-1, 1):
    e = sphere(f'eye{sx}', (0, 0, 0), (.22, .1, .27), WHITE, 48, 1); onface(e, sx * .31, .22, -.02)
    p = sphere(f'pupil{sx}', (0, 0, 0), (.12, .06, .14), NAVY, 32, 1); onface(p, sx * .31 + .03, .2, .07)
    h = sphere(f'hl{sx}', (0, 0, 0), (.035, .02, .035), mat('hl', '#FFFFFF', emit='#FFFFFF'), 16, 0); onface(h, sx * .31 + .07, .27, .12)
    c = sphere(f'cheek{sx}', (0, 0, 0), (.13, .03, .08), PINK, 32, 1); onface(c, sx * .55, -.08, -.005)
    bpy.ops.curve.primitive_bezier_curve_add(); br = bpy.context.object; br.name = f'brow{sx}'
    br.data.bevel_depth = .028; br.data.bevel_resolution = 6; br.data.materials.append(NAVY)
    pts = br.data.splines[0].bezier_points
    pts[0].co = (-.14, 0, -.02); pts[0].handle_left = (-.2, 0, -.05); pts[0].handle_right = (-.06, 0, .05)
    pts[1].co = (.14, 0, .01); pts[1].handle_left = (.06, 0, .06); pts[1].handle_right = (.2, 0, -.02)
    onface(br, sx * .31, .58, .015)
    if sx < 0: br.scale.x = -1
mouth = sphere('mouth', (0, 0, 0), (.09, .04, .11), NAVY, 32, 1); onface(mouth, .02, -.2, -.015)

# scarf: a soft torus hugging the lower body, plus a hanging tail
bpy.ops.mesh.primitive_torus_add(major_radius=.93, minor_radius=.13, major_segments=96, minor_segments=24, location=(0, 0, -.45))
sf = bpy.context.object; sf.name = 'scarf'; sf.scale = (1, .96, 1); sf.data.materials.append(ORANGE); smooth(sf, 1); sf.parent = root
bpy.ops.mesh.primitive_cube_add(location=(.5, -.72, -.78)); tl = bpy.context.object; tl.scale = (.15, .05, .28); tl.rotation_euler = (0, .35, .25)
bv = tl.modifiers.new('bv', 'BEVEL'); bv.width = .04; bv.segments = 6; tl.data.materials.append(ORANGE); smooth(tl, 2); tl.parent = root

# backpack behind
sphere('pack', (-.62, .55, -.05), (.48, .38, .62), PACK, 48, 2, root).rotation_euler = (0, 0, .5)

# feet
for sx in (-1, 1): sphere(f'foot{sx}', (sx * .38, -.2, -1.12), (.26, .38, .14), NAVY, 32, 1, root)

# hat: lathe profiles via the Screw modifier
def lathe(name, prof, m, loc):
    me = bpy.data.meshes.new(name); me.from_pydata([(x, 0, z) for x, z in prof], [(i, i + 1) for i in range(len(prof) - 1)], [])
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    s = o.modifiers.new('screw', 'SCREW'); s.steps = 128; s.render_steps = 128; s.use_merge_vertices = True
    sol = o.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = .025
    o.data.materials.append(m); smooth(o, 1); o.location = loc; return o
hat = bpy.data.objects.new('hat', None); sc.collection.objects.link(hat); hat.parent = root
crown = lathe('crown', [(.001, .74)] + [(.6 * math.sin(t * math.pi / 2) ** .55, .74 * math.cos(t * math.pi / 2) ** 1.3) for t in [i / 24 for i in range(1, 25)]], STRAW, (0, 0, 0)); crown.parent = hat
brim = lathe('brim', [(.58, .02), (.9, -.02), (1.15, -.08), (1.3, -.14), (1.34, -.17)], STRAW, (0, 0, 0)); brim.parent = hat
bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=.605, depth=.16, location=(0, 0, .1)); band = bpy.context.object
band.data.materials.append(ORANGE); smooth(band, 0); band.parent = hat
leaf = sphere('leaf', (.32, .35, .55), (.07, .025, .4), GREEN, 32, 1, hat); leaf.rotation_euler = (0, .55, -.2)
hat.location = (.04, .05, .92); hat.rotation_euler = (math.radians(-6), math.radians(-11), 0)

# ---------- lens ----------
lens = bpy.data.objects.new('lens', None); sc.collection.objects.link(lens)
bpy.ops.mesh.primitive_torus_add(major_radius=1.05, minor_radius=.17, major_segments=128, minor_segments=32, location=(0, 0, 0), rotation=(math.pi / 2, 0, 0))
r = bpy.context.object; r.data.materials.append(RIM); smooth(r, 1); r.parent = lens
bpy.ops.mesh.primitive_torus_add(major_radius=.93, minor_radius=.022, major_segments=128, minor_segments=12, location=(0, -.05, 0), rotation=(math.pi / 2, 0, 0))
g = bpy.context.object; g.data.materials.append(GOLD); smooth(g, 0); g.parent = lens
gl = sphere('glass', (0, 0, 0), (.95, .24, .95), GLASS, 96, 1, lens)   # biconvex: real magnification
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=.15, depth=1.3, location=(0, 0, -1.78)); hd = bpy.context.object
hd.data.materials.append(RIM); smooth(hd, 0); hd.parent = lens
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=.19, depth=.2, location=(0, 0, -1.2)); fr = bpy.context.object
fr.data.materials.append(GOLD); smooth(fr, 0); fr.parent = lens

# ---------- stage ----------
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -1.26)); fl = bpy.context.object; fl.is_shadow_catcher = True
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = srgb('#FFF8EC'); w.node_tree.nodes['Background'].inputs['Strength'].default_value = .55
def area(name, loc, size, power, color='#FFFFFF'):
    l = bpy.data.lights.new(name, 'AREA'); l.size = size; l.energy = power; l.color = srgb(color)[:3]
    o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
area('key', (-2.2, -3.5, 7.5), 4, 950)
for nm, lc, sz, pw, col in (('fill', (5, -4, 1), 6, 260, '#E8EEFF'), ('rim', (2, 5, 3), 3, 700, '#BFD4FF')):
    o = area(nm, lc, sz, pw, col); o.data.use_shadow = False
    try: o.visible_shadow = False
    except Exception: pass

cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
cam.dof.use_dof = True

def tube(name, pts, r, m):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 8; cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, c in zip(sp.bezier_points, pts): bp.co = c; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); o.data.materials.append(m); return o

if SHOT in ('eye', 'film'):
    # the lens fills the frame; through it, one huge eye looks at you
    root.rotation_euler = (0, 0, math.radians(8))
    root.rotation_euler = (0, 0, 0)
    L = Vector((.31, -1.5, .2)); k = .55
    lens.location = L; lens.scale = (k, k, k); lens.rotation_euler = (math.radians(4), 0, math.radians(-3))
    hand = L + Vector((0, 0, -1.72 * k))
    armR = tube('armR', [(.78, -.42, -.2), (.7, -1.1, -.5), hand + Vector((.08, .1, -.02))], .11, BLUE)
    handR = sphere('handR', hand, (.15, .15, .15), HAND, 48, 1)
    thumbR = sphere('thumbR', hand + Vector((-.1, -.11, .07)), (.07, .07, .07), HAND, 32, 1)
    tube('armL', [(-.8, -.35, -.25), (-1.0, -.5, -.5), (-1.02, -.55, -.72)], .11, BLUE)
    sphere('handL', (-1.02, -.57, -.78), (.14, .14, .14), HAND, 48, 1)
    co.location = (-.5, -8.3, .55); cam.lens = 50
    cam.dof.focus_object = r; cam.dof.aperture_fstop = 8
elif SHOT in ('wave', 'market'):
    for o in [lens] + list(lens.children_recursive): o.hide_render = True
    tube('armR', [(.8, -.3, -.1), (1.2, -.4, .3), (1.25, -.35, .8)], .11, BLUE)
    sphere('handR', (1.25, -.35, .86), (.15, .15, .15), HAND, 48, 1)
    tube('armL', [(-.8, -.35, -.25), (-1.0, -.5, -.5), (-1.02, -.55, -.72)], .11, BLUE)
    sphere('handL', (-1.02, -.57, -.78), (.14, .14, .14), HAND, 48, 1)
    mouth.hide_render = True
    bpy.ops.curve.primitive_bezier_curve_add(); sm = bpy.context.object
    sm.data.bevel_depth = .04; sm.data.bevel_resolution = 6; sm.data.materials.append(NAVY)
    pts = sm.data.splines[0].bezier_points
    pts[0].co = (-.2, 0, .03); pts[0].handle_left = (-.24, 0, .06); pts[0].handle_right = (-.12, 0, -.1)
    pts[1].co = (.2, 0, .03); pts[1].handle_left = (.12, 0, -.1); pts[1].handle_right = (.24, 0, .06)
    onface(sm, .02, -.2, .02)
    root.rotation_euler = (0, 0, math.radians(-10))
    co.location = (0, -8.6, .3); cam.lens = 50
    cam.dof.focus_object = body; cam.dof.aperture_fstop = 8
else:
    # wide: Qali with the lens held up
    lens.location = (1.55, -.6, .9); lens.rotation_euler = (math.radians(-8), 0, math.radians(-25)); lens.scale = (.75,) * 3
    co.location = (0, -9.5, .6); cam.lens = 50
    cam.dof.focus_object = body; cam.dof.aperture_fstop = 5.6
co.rotation_euler = (Vector((.1 if SHOT not in ('wave', 'market') else .15, 0, -.05)) - co.location).to_track_quat('-Z', 'Y').to_euler()

if SHOT == 'film':
    # ---- the opening film: blink, lower the glass and grin, flip it at you, dive through ----
    sc.frame_start, sc.frame_end = 0, 72
    def key(o, path, f, v):
        setattr(o, path, v); o.keyframe_insert(path, frame=f)
    # blink
    lids = [o for o in bpy.data.objects if o.name.startswith(('eye', 'pupil', 'hl'))]
    for o in lids:
        z = o.scale.z
        for f, m in ((4, 1), (6, .08), (8, 1)): o.scale.z = z * m; o.keyframe_insert('scale', frame=f)
    # smile replaces the little "o" once the glass comes down
    bpy.ops.curve.primitive_bezier_curve_add(); sm = bpy.context.object; sm.name = 'smile'
    sm.data.bevel_depth = .04; sm.data.bevel_resolution = 6; sm.data.materials.append(NAVY)
    pts = sm.data.splines[0].bezier_points
    pts[0].co = (-.2, 0, .03); pts[0].handle_left = (-.24, 0, .06); pts[0].handle_right = (-.12, 0, -.1)
    pts[1].co = (.2, 0, .03); pts[1].handle_left = (.12, 0, -.1); pts[1].handle_right = (.24, 0, .06)
    onface(sm, .02, -.2, .02)
    for o, a, b in ((mouth, False, True), (sm, True, False)):
        key(o, 'hide_render', 0, a); key(o, 'hide_render', 17, a); key(o, 'hide_render', 18, b)
    # lower the glass: lens, hand, thumb and the end of the arm move together
    low = Vector((.95, -1.35, -.3)); d = low - L
    sp = armR.data.splines[0].bezier_points[-1]
    for f, off in ((10, Vector()), (26, d)):
        lens.location = L + off; lens.keyframe_insert('location', frame=f)
        handR.location = hand + off; handR.keyframe_insert('location', frame=f)
        thumbR.location = hand + Vector((-.1, -.11, .07)) + off; thumbR.keyframe_insert('location', frame=f)
        sp.co = hand + Vector((.08, .1, -.02)) + off; sp.keyframe_insert('co', frame=f)
    # flip it at you: the glass leaves his hand, spins once and comes to face you
    lens.keyframe_insert('rotation_euler', frame=30); lens.keyframe_insert('scale', frame=30)
    lens.location = (.0, -4.6, .5); lens.keyframe_insert('location', frame=50)
    lens.rotation_euler = (0, 0, math.radians(-3 + 360 + 4)); lens.keyframe_insert('rotation_euler', frame=50)
    lens.scale = (.8, .8, .8); lens.keyframe_insert('scale', frame=50)
    # the glass turns into Qali's world as it comes at you
    gm = GLASS.node_tree; P = gm.nodes['Principled BSDF']; out = gm.nodes['Material Output']
    tc = gm.nodes.new('ShaderNodeTexCoord'); gt = gm.nodes.new('ShaderNodeTexGradient'); gt.gradient_type = 'SPHERICAL'
    mp = gm.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.0, 0.0, 1.0)
    rp = gm.nodes.new('ShaderNodeValToRGB'); el = rp.color_ramp.elements
    el[0].color = srgb('#1347D6'); el[1].color = srgb('#4B90FF'); el.new(.55).color = srgb('#2463EE')
    em = gm.nodes.new('ShaderNodeEmission'); mix = gm.nodes.new('ShaderNodeMixShader')
    vo = gm.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 12; vo.inputs['Randomness'].default_value = 1
    lt = gm.nodes.new('ShaderNodeMath'); lt.operation = 'LESS_THAN'; lt.inputs[1].default_value = .05
    mc = gm.nodes.new('ShaderNodeMix'); mc.data_type = 'RGBA'; mc.inputs['B'].default_value = srgb('#FFF3D6')
    gm.links.new(mp.outputs['Vector'], vo.inputs['Vector']); gm.links.new(vo.outputs['Distance'], lt.inputs[0])
    gm.links.new(lt.outputs['Value'], mc.inputs['Factor'])
    gm.links.new(tc.outputs['Object'], mp.inputs['Vector']); gm.links.new(mp.outputs['Vector'], gt.inputs['Vector'])
    gm.links.new(gt.outputs['Fac'], rp.inputs['Fac']); gm.links.new(rp.outputs['Color'], mc.inputs['A']); gm.links.new(mc.outputs['Result'], em.inputs['Color'])
    # the glass shows the Lantern Market itself: you dive straight into the place
    mi = gm.nodes.new('ShaderNodeTexImage'); mi.image = bpy.data.images.load('C:/Users/eobi6/AppData/Local/Temp/claude/s/522325873834/scratchpad/blend/market-empty.png'); mi.extension = 'EXTEND'
    sx = gm.nodes.new('ShaderNodeSeparateXYZ'); gm.links.new(tc.outputs['Object'], sx.inputs[0])
    ux = gm.nodes.new('ShaderNodeMath'); ux.operation = 'MULTIPLY_ADD'; ux.inputs[1].default_value = .281; ux.inputs[2].default_value = .5; gm.links.new(sx.outputs['X'], ux.inputs[0])
    vz = gm.nodes.new('ShaderNodeMath'); vz.operation = 'MULTIPLY_ADD'; vz.inputs[1].default_value = .5; vz.inputs[2].default_value = .5; gm.links.new(sx.outputs['Z'], vz.inputs[0])
    cb = gm.nodes.new('ShaderNodeCombineXYZ'); gm.links.new(ux.outputs[0], cb.inputs['X']); gm.links.new(vz.outputs[0], cb.inputs['Y'])
    gm.links.new(cb.outputs[0], mi.inputs['Vector']); gm.links.new(mi.outputs['Color'], em.inputs['Color'])
    gm.links.new(P.outputs['BSDF'], mix.inputs[1]); gm.links.new(em.outputs['Emission'], mix.inputs[2]); gm.links.new(mix.outputs['Shader'], out.inputs['Surface'])
    fac = mix.inputs['Fac']
    for f, v in ((34, 0), (48, 1)): fac.default_value = v; fac.keyframe_insert('default_value', frame=f)
    # dive: the camera pushes into the glass until it fills the screen
    tgt = bpy.data.objects.new('tgt', None); sc.collection.objects.link(tgt)
    tr = co.constraints.new('TRACK_TO'); tr.target = tgt; tr.track_axis = 'TRACK_NEGATIVE_Z'; tr.up_axis = 'UP_Y'
    for f, loc in ((0, (.1, 0, -.05)), (36, (.1, 0, -.05)), (52, (0, -4.6, .5))): tgt.location = loc; tgt.keyframe_insert('location', frame=f)
    for f, loc in ((0, co.location.copy()), (50, co.location.copy()), (72, Vector((0, -4.95, .5)))): co.location = loc; co.keyframe_insert('location', frame=f)
    cam.dof.focus_object = r

if SHOT == 'market':
    import random; random.seed(7)
    if len(argv) > 4 and argv[4] == 'empty':
        for o in list(sc.objects):
            if o.type in ('MESH', 'CURVE'): o.hide_render = True
    fl.hide_render = True
    # ---- sky: dusk gradient by view height, with a few stars ----
    nt = w.node_tree; N = nt.nodes; Lk = nt.links
    tc = N.new('ShaderNodeTexCoord'); nrm = N.new('ShaderNodeVectorMath'); nrm.operation = 'NORMALIZE'; Lk.new(tc.outputs['Generated'], nrm.inputs[0])
    sep = N.new('ShaderNodeSeparateXYZ'); Lk.new(nrm.outputs[0], sep.inputs[0])
    mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1; Lk.new(sep.outputs['Z'], mr.inputs['Value'])
    ramp = N.new('ShaderNodeValToRGB'); Lk.new(mr.outputs['Result'], ramp.inputs['Fac'])
    E = ramp.color_ramp.elements; E[0].position = .0; E[0].color = srgb('#1A1530'); E[1].position = 1; E[1].color = srgb('#0A1638')
    for pos, col in ((.49, '#2A1F3D'), (.5, '#FFB27A'), (.515, '#F08A7A'), (.545, '#8A4F9E'), (.6, '#3A3A8E'), (.68, '#1A2A6E')): e = E.new(pos); e.color = srgb(col)
    vor = N.new('ShaderNodeTexVoronoi'); vor.inputs['Scale'].default_value = 90; Lk.new(nrm.outputs[0], vor.inputs['Vector'])
    st = N.new('ShaderNodeMath'); st.operation = 'LESS_THAN'; st.inputs[1].default_value = .025; Lk.new(vor.outputs['Distance'], st.inputs[0])
    hi = N.new('ShaderNodeMath'); hi.operation = 'GREATER_THAN'; hi.inputs[1].default_value = .1; Lk.new(sep.outputs['Z'], hi.inputs[0])
    sm_ = N.new('ShaderNodeMath'); sm_.operation = 'MULTIPLY'; Lk.new(st.outputs[0], sm_.inputs[0]); Lk.new(hi.outputs[0], sm_.inputs[1])
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; Lk.new(sm_.outputs[0], mix.inputs['Factor']); Lk.new(ramp.outputs['Color'], mix.inputs[6]); mix.inputs[7].default_value = (1, .97, .9, 1)
    bg = N['Background']; Lk.new(mix.outputs[2], bg.inputs['Color']); bg.inputs['Strength'].default_value = 1.0
    # ---- materials ----
    WOOD = mat('wood', '#7A4E33', rough=.7, coat=0)
    nw = WOOD.node_tree; wt = nw.nodes.new('ShaderNodeTexNoise'); wt.inputs['Scale'].default_value = 4; wt.inputs['Detail'].default_value = 8
    wm_ = nw.nodes.new('ShaderNodeMapping'); wm_.inputs['Scale'].default_value = (.15, 6, 6); wtc_ = nw.nodes.new('ShaderNodeTexCoord')
    nw.links.new(wtc_.outputs['Object'], wm_.inputs['Vector']); nw.links.new(wm_.outputs['Vector'], wt.inputs['Vector'])
    wr = nw.nodes.new('ShaderNodeValToRGB'); wr.color_ramp.elements[0].color = srgb('#5A3622'); wr.color_ramp.elements[1].color = srgb('#8E5D3C')
    nw.links.new(wt.outputs['Fac'], wr.inputs['Fac']); nw.links.new(wr.outputs['Color'], nw.nodes['Principled BSDF'].inputs['Base Color'])
    DARKWOOD = mat('dwood', '#3B2418', rough=.75, coat=0)
    WATER = mat('water', '#0A1A3A', rough=.04, coat=0)
    nwt = WATER.node_tree; wn = nwt.nodes.new('ShaderNodeTexNoise'); wn.inputs['Scale'].default_value = 3.5; wn.inputs['Detail'].default_value = 6
    wmap = nwt.nodes.new('ShaderNodeMapping'); wmap.inputs['Scale'].default_value = (1, 6, 1); wtc = nwt.nodes.new('ShaderNodeTexCoord')
    nwt.links.new(wtc.outputs['Object'], wmap.inputs['Vector']); nwt.links.new(wmap.outputs['Vector'], wn.inputs['Vector'])
    wb = nwt.nodes.new('ShaderNodeBump'); wb.inputs['Strength'].default_value = .12; nwt.links.new(wn.outputs['Fac'], wb.inputs['Height']); nwt.links.new(wb.outputs['Normal'], nwt.nodes['Principled BSDF'].inputs['Normal'])
    def glow(name, col, power):
        m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree
        for n_ in list(t.nodes):
            if n_.type != 'OUTPUT_MATERIAL': t.nodes.remove(n_)
        em = t.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = srgb(col); em.inputs['Strength'].default_value = power
        t.links.new(em.outputs[0], t.nodes['Material Output'].inputs['Surface']); return m
    def paper(name, col, power):
        m = glow(name, col, power); t = m.node_tree; em = [n_ for n_ in t.nodes if n_.type == 'EMISSION'][0]
        wv = t.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'Z'; wv.inputs['Scale'].default_value = 3.2; wv.inputs['Distortion'].default_value = .3
        tc_ = t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc_.outputs['Generated'], wv.inputs['Vector'])
        rr = t.nodes.new('ShaderNodeMapRange'); rr.inputs['From Min'].default_value = .05; rr.inputs['From Max'].default_value = .35; rr.inputs['To Min'].default_value = .25; rr.inputs['To Max'].default_value = 1
        t.links.new(wv.outputs['Fac'], rr.inputs['Value'])
        mm = t.nodes.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; mm.inputs[1].default_value = power
        t.links.new(rr.outputs['Result'], mm.inputs[0]); t.links.new(mm.outputs[0], em.inputs['Strength']); return m
    LANT = [paper('l1', '#FFA640', 5), paper('l2', '#FF6A2A', 4.5), paper('l3', '#FFC46A', 5.5)]
    CAP = mat('cap', '#2A1A12', rough=.5, coat=0)
    WINDOW = glow('win', '#FFC070', 3)
    HILL = mat('hill', '#141A3A', rough=.9, coat=0); HILL2 = mat('hill2', '#251E48', rough=.9, coat=0)
    FRUIT = [mat('f1', '#E8662A', rough=.35, coat=.4, sss=.2), mat('f2', '#C8302E', rough=.3, coat=.5, sss=.2), mat('f3', '#F2C14A', rough=.35, coat=.4, sss=.2)]
    CRATE = mat('crate', '#9A6B43', rough=.75, coat=0)
    JAR = mat('jar', '#E9D7B0', rough=.25, coat=.6)
    CLOTH = [mat('c1', '#C8423A', rough=.8, coat=0, sss=.2), mat('c2', '#F3E3C3', rough=.8, coat=0, sss=.2), mat('c3', '#1F6E78', rough=.8, coat=0, sss=.2)]
    def box(name, loc, size, m, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object; o.name = name
        o.scale = size; o.data.materials.append(m)
        bv = o.modifiers.new('bv', 'BEVEL'); bv.width = min(size) * .12; bv.segments = 3
        return o
    # ---- dock ----
    for i in range(12):
        y = -7 + i * .62
        box(f'plank{i}', (random.uniform(-.3, .3), y, -1.36), (26, .56, .18), WOOD, (0, 0, random.uniform(-.004, .004)))
    for x in (-12, -6, 0, 6, 12):
        for y in (-6.5, .2):
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=.16, depth=2.4, location=(x, y, -2.75)); bpy.context.object.data.materials.append(DARKWOOD)
    # ---- water ----
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 120, -1.85)); bpy.context.object.data.materials.append(WATER)
    # ---- stalls, left and right, with striped awnings ----
    def stall(cx, cy, face, cl):
        box('counter', (cx, cy, -.75), (2.6, 1.0, 1.05), WOOD)
        for dx in (-1.25, 1.25):
            for dy in (-.45, .45):
                bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.06, depth=3.1, location=(cx + dx, cy + dy, .3)); bpy.context.object.data.materials.append(DARKWOOD)
        for k in range(6):
            box('aw', (cx - 1.4 + k * .56 + .28, cy - .2, 1.92), (.56, 1.9, .04), CLOTH[cl if k % 2 == 0 else 1], (math.radians(-14), 0, 0))
        for ci, (dx, fruit) in enumerate(((-.85, FRUIT[0]), (.0, FRUIT[1]), (.8, FRUIT[2]))):
            box('crate', (cx + dx, cy - .15, -.08), (.62, .5, .26), CRATE)
            for fx in range(4):
                for fy in range(3):
                    sphere('fruit', (cx + dx - .21 + fx * .14, cy - .3 + fy * .14, .08 + random.uniform(0, .03)), (.075, .075, .07), fruit, 16, 1)
        for k in range(3):
            jx = cx - 1.05 + k * .22
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=.08, depth=.22, location=(jx, cy - .38, .14)); j_ = bpy.context.object; j_.data.materials.append(JAR); smooth(j_, 1)
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=.085, depth=.04, location=(jx, cy - .38, .27)); bpy.context.object.data.materials.append(CAP)
        hl = Vector((cx + .9 * face, cy - .9, 1.2))
        sphere('hang', hl, (.16, .16, .21), LANT[cl % 3], 32, 1)
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=.008, depth=.42, location=hl + Vector((0, 0, .42))); bpy.context.object.data.materials.append(CAP)
        l = bpy.data.lights.new('stall', 'AREA'); l.size = 2.2; l.energy = 180; l.color = srgb('#FFB060')[:3]
        o = bpy.data.objects.new('stall', l); sc.collection.objects.link(o); o.location = (cx, cy - .3, 1.6); o.rotation_euler = (0, 0, 0)
    stall(-5.8, -.6, 1, 0); stall(6.4, .2, -1, 2); stall(-11, 1.2, 1, 2)
    # ---- lantern strings across the market ----
    def string(a, b, sag, n):
        a, b = Vector(a), Vector(b)
        pts = []
        for i in range(n + 1):
            t = i / n; p = a.lerp(b, t); p.z -= sag * 4 * t * (1 - t); pts.append(p)
        tube('wire', [tuple(p) for p in pts[::max(1, n // 6)]] + [tuple(b)], .012, DARKWOOD)
        for i, p in enumerate(pts[1:-1]):
            c = p + Vector((0, 0, -.2))
            sphere('lan', c, (.13, .13, .17), LANT[i % 3], 32, 1)
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.07, depth=.035, location=c + Vector((0, 0, .17))); bpy.context.object.data.materials.append(CAP)
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.07, depth=.035, location=c + Vector((0, 0, -.17))); bpy.context.object.data.materials.append(CAP)
            bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=.006, depth=.05, location=c + Vector((0, 0, .2))); bpy.context.object.data.materials.append(CAP)
    string((-4.5, -.2, 1.75), (-14, 18, 4), 1.2, 18)
    string((7.7, .6, 1.75), (16, 20, 4), 1.2, 18)
    for x, y, z in ((-3.5, -.6, 1.0), (3.5, -.4, 1.0)):
        l = bpy.data.lights.new('lp', 'POINT'); l.energy = 140; l.color = srgb('#FFA850')[:3]; l.shadow_soft_size = .4
        o = bpy.data.objects.new('lp', l); sc.collection.objects.link(o); o.location = (x, y, z)
    for bx, by in ((-3, 9), (4.5, 14), (-9, 17)):
        hull = sphere('boat', (bx, by, -1.78), (1.4, .42, .32), DARKWOOD, 32, 1)
        bpy.ops.object.select_all(action='DESELECT'); hull.select_set(True); bpy.context.view_layer.objects.active = hull
        bs = hull.modifiers.new('cut', 'BOOLEAN'); bpy.ops.mesh.primitive_cube_add(size=1, location=(bx, by, -1.2)); cutter = bpy.context.object; cutter.scale = (4, 2, .9); cutter.hide_render = True; bs.object = cutter
        sphere('blan', (bx + .9, by, -1.05), (.14, .14, .18), LANT[0], 24, 1)
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.025, depth=.6, location=(bx + .9, by, -1.3)); bpy.context.object.data.materials.append(DARKWOOD)
        l = bpy.data.lights.new('bl', 'POINT'); l.energy = 60; l.color = srgb('#FFA850')[:3]
        o = bpy.data.objects.new('bl', l); sc.collection.objects.link(o); o.location = (bx + .9, by - .3, -1.0)
    # ---- across the water: stilt houses with lit windows, then hills ----
    for i in range(16):
        x = -40 + i * 5.3 + random.uniform(-1.2, 1.2); y = 46 + random.uniform(-3, 6); h = random.uniform(1.6, 3.2); wd = random.uniform(2.4, 3.6)
        base = -1.85 + 1.0
        box('house', (x, y, base + h / 2), (wd, 2.5, h), DARKWOOD)
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=wd * .78, depth=1.3, location=(x, y, base + h + .62), rotation=(0, 0, math.pi / 4)); r_ = bpy.context.object
        r_.scale = (1, .75, 1); r_.data.materials.append(HILL2)
        for k in range(random.choice((1, 1, 2, 3))):
            box('win', (x + random.uniform(-wd / 2.8, wd / 2.8), y - 1.27, base + random.uniform(.35, .7) * h), (.32, .05, .42), WINDOW)
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=.1, depth=1.6, location=(x - wd / 3, y, base - .7)); bpy.context.object.data.materials.append(DARKWOOD)
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=.1, depth=1.6, location=(x + wd / 3, y, base - .7)); bpy.context.object.data.materials.append(DARKWOOD)
    for x, y, sx, sz, m_ in ((-55, 140, 50, 13, HILL2), (20, 170, 70, 17, HILL), (75, 130, 40, 10, HILL2)):
        sphere('hill', (x, y, -6), (sx, 10, sz), m_, 32, 0)
    # ---- light on Qali: warm lantern key from the front left, warm rim from behind ----
    for o in list(sc.objects):
        if o.type == 'LIGHT' and o.name.startswith(('key', 'fill', 'rim')): o.data.energy *= .35
    area('qkey', (-3, -5, 3), 3, 520, '#FFC98A')
    rimL = area('qrim', (1.5, 3, 2.5), 2, 650, '#FF9A50')
    qf = area('qfront', (.6, -6, 1.2), 2.5, 260, '#FFE9CF'); qf.data.use_shadow = False
    # props on the dock beside Qali
    box('dcrate', (-2.3, -1.6, -.98), (.7, .6, .58), DARKWOOD, (0, 0, math.radians(12)))
    sphere('dlan', (-2.25, -1.6, -.47), (.17, .17, .22), LANT[0], 32, 1)
    l = bpy.data.lights.new('dl', 'POINT'); l.energy = 12; l.color = srgb('#FFA850')[:3]; l.shadow_soft_size = .2
    o = bpy.data.objects.new('dl', l); sc.collection.objects.link(o); o.location = (-2.25, -1.9, -.45)
    # ---- camera: low, wide, background soft ----
    root.rotation_euler = (0, 0, math.radians(-8))
    co.location = (0, -13.5, .9); cam.lens = 35
    cam.dof.focus_object = body; cam.dof.aperture_fstop = .6
    co.rotation_euler = (Vector((0, 0, 1.4)) - co.location).to_track_quat('-Z', 'Y').to_euler()

sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'
sc.render.film_transparent = SHOT != 'market'
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = (1920, 1080, PCT) if SHOT == 'market' else (1400, 1400, PCT)
sc.render.filepath = OUT
sc.render.use_persistent_data = True
if SHOT == 'film':
    frames = [int(x) for x in argv[4].split(',')] if len(argv) > 4 else None
    if frames:
        for f in frames:
            sc.frame_set(f); sc.render.filepath = OUT + f'_{f:03d}.png'; bpy.ops.render.render(write_still=True)
    else:
        sc.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(animation=True)
else:
    bpy.ops.render.render(write_still=True)
