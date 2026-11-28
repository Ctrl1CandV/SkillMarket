"""cycles_render.py - rebuild a scene exported by scene2blend.mjs in Blender and path-trace it with Cycles.

    blender -b --factory-startup --python cycles_render.py -- --scene <dir> --out <frames-dir>
        [--samples 256] [--noise 0.01] [--frames 1-480 | --still 120[,240,...]] [--blend out.blend] [--percent 100]

Frames are written as linear Radiance .hdr (f_0001.hdr ...) so the browser applies the same post chain as route A.
Everything is built in Three.js space under one empty rotated +90 deg about X (Three Y-up -> Blender Z-up).
"""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Quaternion

def arg(name, default=None):
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return argv[argv.index("--" + name) + 1] if "--" + name in argv else default

SCENE_DIR = Path(arg("scene"))
OUT = Path(arg("out", str(SCENE_DIR / "frames")))
SAMPLES = int(arg("samples", "256"))
NOISE = float(arg("noise", "0.01"))
PERCENT = int(arg("percent", "100"))

data = json.loads((SCENE_DIR / "scene.json").read_text(encoding="utf-8"))
blob = (SCENE_DIR / "mesh.bin").read_bytes()
meta = data["meta"]
FRAMES = data["frames"]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.resolution_x = int(meta["width"])
scene.render.resolution_y = int(meta["height"])
scene.render.resolution_percentage = PERCENT
scene.render.fps = int(meta["fps"])
scene.frame_start = 1
scene.frame_end = len(FRAMES)

# ---------------------------------------------------------------- render settings
scene.render.engine = "CYCLES"
cy = scene.cycles
prefs = bpy.context.preferences.addons["cycles"].preferences
for backend in ("OPTIX", "CUDA"):
    try:
        prefs.compute_device_type = backend
        prefs.refresh_devices()
        gpus = [d for d in prefs.devices if d.type == backend]
        if gpus:
            for d in prefs.devices:
                d.use = d.type == backend
            cy.device = "GPU"
            break
    except Exception:
        continue
cy.samples = SAMPLES
cy.use_adaptive_sampling = True
cy.adaptive_threshold = NOISE
cy.use_denoising = True
cy.denoiser = "OPTIX" if prefs.compute_device_type == "OPTIX" else "OPENIMAGEDENOISE"
cy.max_bounces = 16
cy.diffuse_bounces = 4
cy.glossy_bounces = 8
cy.transmission_bounces = 16
cy.transparent_max_bounces = 16
cy.sample_clamp_indirect = 10.0
cy.caustics_reflective = True
cy.caustics_refractive = True
scene.render.use_motion_blur = True
scene.render.motion_blur_shutter = 0.5
scene.render.motion_blur_position = "START"
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"
scene.view_settings.exposure = 0.0
scene.view_settings.gamma = 1.0
scene.render.image_settings.file_format = "HDR"
scene.render.use_persistent_data = True

# ---------------------------------------------------------------- helpers
root = bpy.data.objects.new("Y_UP", None)
scene.collection.objects.link(root)
root.rotation_euler = (math.pi / 2, 0, 0)

def link(obj, parent=None):
    scene.collection.objects.link(obj)
    obj.parent = parent or root
    obj.rotation_mode = "QUATERNION"
    return obj

def three_quat(q):  # three [x, y, z, w] -> Blender (w, x, y, z)
    return Quaternion((q[3], q[0], q[1], q[2]))

def euler_quat(rot):
    from mathutils import Euler
    return Euler(rot, "XYZ").to_quaternion()

def socket(node, *names):
    for n in names:
        if n in node.inputs:
            return node.inputs[n]
    raise KeyError(names)

# ---------------------------------------------------------------- materials
def image_node(nt, path, non_color, scale):
    img = bpy.data.images.load(path, check_existing=True)
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.interpolation = "Cubic"
    uvn = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (scale[0], scale[1], 1.0)
    nt.links.new(uvn.outputs["UV"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], tex.inputs["Vector"])
    return tex

def make_material(name, s):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    out = nt.nodes["Material Output"]
    col = s.get("color", [1, 1, 1])
    socket(b, "Base Color").default_value = (*col, 1)
    socket(b, "Metallic").default_value = s.get("metalness", 0.0)
    socket(b, "Roughness").default_value = s.get("roughness", 0.5)
    socket(b, "IOR").default_value = s.get("ior", 1.5)
    socket(b, "Transmission Weight").default_value = s.get("transmission", 0.0)
    socket(b, "Coat Weight").default_value = s.get("clearcoat", 0.0)
    socket(b, "Coat Roughness").default_value = s.get("clearcoatRoughness", 0.0)
    socket(b, "Specular IOR Level").default_value = 0.5 * s.get("specularIntensity", 1.0)
    if s.get("emissive") and s.get("emissiveIntensity", 0) > 0:
        socket(b, "Emission Color").default_value = (*s["emissive"], 1)
        socket(b, "Emission Strength").default_value = s["emissiveIntensity"]
    if s.get("iridescence"):
        socket(b, "Thin Film Thickness").default_value = s.get("filmNm", 400.0)
        socket(b, "Thin Film IOR").default_value = s.get("iridescenceIOR", 1.3)
    if s.get("anisotropy"):
        socket(b, "Anisotropic").default_value = s["anisotropy"]
        socket(b, "Anisotropic Rotation").default_value = s.get("anisotropyRotation", 0.0) / (2 * math.pi)
    scale = s.get("uvScale") or [1, 1]
    if s.get("map"):
        tex = image_node(nt, s["map"], False, scale)
        mul = nt.nodes.new("ShaderNodeMix")
        mul.data_type = "RGBA"
        mul.blend_type = "MULTIPLY"
        mul.inputs["Factor"].default_value = 1.0
        mul.inputs[6].default_value = (*col, 1)
        nt.links.new(tex.outputs["Color"], mul.inputs[7])
        nt.links.new(mul.outputs[2], socket(b, "Base Color"))
    if s.get("roughnessMap"):
        tex = image_node(nt, s["roughnessMap"], True, scale)
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = s.get("roughness", 0.5)
        nt.links.new(tex.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], mul.inputs[0])
        nt.links.new(mul.outputs["Value"], socket(b, "Roughness"))
    if s.get("normalMap"):
        tex = image_node(nt, s["normalMap"], True, scale)
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = s.get("normalScale", 1.0)
        nt.links.new(tex.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], socket(b, "Normal"))
    if s.get("attenuationColor") and s.get("attenuationDistance"):
        va = nt.nodes.new("ShaderNodeVolumeAbsorption")
        va.inputs["Color"].default_value = (*s["attenuationColor"], 1)
        va.inputs["Density"].default_value = 1.0 / s["attenuationDistance"]
        nt.links.new(va.outputs["Volume"], out.inputs["Volume"])
    return m

materials = {name: make_material(name, s) for name, s in data["materials"].items()}

# ---------------------------------------------------------------- meshes and groups
objs = {}
for n in data["nodes"]:
    parent = objs.get(n["parent"]) if n["parent"] else None
    if "mesh" in n:
        mrec = n["mesh"]
        vc, ic = mrec["vcount"], mrec["icount"]
        pos = np.frombuffer(blob, np.float32, vc * 3, mrec["pos"])
        nrm = np.frombuffer(blob, np.float32, vc * 3, mrec["nrm"]).reshape(-1, 3)
        uv = np.frombuffer(blob, np.float32, vc * 2, mrec["uv"]).reshape(-1, 2)
        idx = np.frombuffer(blob, np.uint32, ic, mrec["idx"]).astype(np.int32)
        me = bpy.data.meshes.new(n["name"])
        me.vertices.add(vc)
        me.vertices.foreach_set("co", pos)
        me.loops.add(ic)
        me.loops.foreach_set("vertex_index", idx)
        me.polygons.add(ic // 3)
        me.polygons.foreach_set("loop_start", np.arange(0, ic, 3, dtype=np.int32))
        me.update(calc_edges=True)
        uvl = me.uv_layers.new(name="UVMap")
        uvl.data.foreach_set("uv", uv[idx].ravel())
        me.polygons.foreach_set("use_smooth", np.ones(ic // 3, dtype=bool))
        me.normals_split_custom_set_from_vertices([tuple(v) for v in nrm])
        me.materials.append(materials[mrec["material"]])
        obj = bpy.data.objects.new(n["name"], me)
        obj.visible_shadow = bool(n.get("castShadow", True))
    else:
        obj = bpy.data.objects.new(n["name"], None)
    link(obj, parent)
    if n.get("pos"):
        obj.location = n["pos"]
    if n.get("rot"):
        obj.rotation_quaternion = euler_quat(n["rot"])
    if n.get("scale") is not None:
        sc = n["scale"]
        obj.scale = sc if isinstance(sc, list) else (sc, sc, sc)
    objs[n["name"]] = obj

# ---------------------------------------------------------------- world: HDRI for lighting, flat colour to camera
env = data["env"]
world = bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
wt = world.node_tree
wt.nodes.clear()
wout = wt.nodes.new("ShaderNodeOutputWorld")
coord = wt.nodes.new("ShaderNodeTexCoord")
mp = wt.nodes.new("ShaderNodeMapping")
mp.inputs["Rotation"].default_value = (0, 0, env["rotation"])
etex = wt.nodes.new("ShaderNodeTexEnvironment")
etex.image = bpy.data.images.load(env["hdri"], check_existing=True)
bg_env = wt.nodes.new("ShaderNodeBackground")
bg_env.inputs["Strength"].default_value = env["intensity"]
bg_cam = wt.nodes.new("ShaderNodeBackground")
bg_cam.inputs["Color"].default_value = (*env["background"], 1)
lp = wt.nodes.new("ShaderNodeLightPath")
mix = wt.nodes.new("ShaderNodeMixShader")
wt.links.new(coord.outputs["Generated"], mp.inputs["Vector"])
wt.links.new(mp.outputs["Vector"], etex.inputs["Vector"])
wt.links.new(etex.outputs["Color"], bg_env.inputs["Color"])
wt.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
wt.links.new(bg_env.outputs["Background"], mix.inputs[1])
wt.links.new(bg_cam.outputs["Background"], mix.inputs[2])
wt.links.new(mix.outputs["Shader"], wout.inputs["Surface"])

# light panels: one-sided emissive rectangles, invisible to the camera
for p in env["panels"]:
    me = bpy.data.meshes.new(p["name"])
    w, h = p["size"][0] / 2, p["size"][1] / 2
    me.from_pydata([(-w, -h, 0), (w, -h, 0), (w, h, 0), (-w, h, 0)], [], [(0, 1, 2, 3)])
    mat = bpy.data.materials.new(p["name"])
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*p["radiance"], 1)
    em.inputs["Strength"].default_value = 1.0
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(geo.outputs["Backfacing"], mx.inputs["Fac"])
    nt.links.new(em.outputs["Emission"], mx.inputs[1])
    nt.links.new(tr.outputs["BSDF"], mx.inputs[2])
    nt.links.new(mx.outputs["Shader"], o.inputs["Surface"])
    me.materials.append(mat)
    ob = bpy.data.objects.new(p["name"], me)
    link(ob)
    ob.location = p["pos"]
    basis = Matrix((p["x"], p["y"], p["n"])).transposed()  # columns x, y, n
    ob.rotation_quaternion = basis.to_quaternion()
    ob.visible_camera = False
    ob.visible_shadow = False

# ---------------------------------------------------------------- lights
lights = {}
for L in data["lights"]:
    ld = bpy.data.lights.new(L["name"], "SPOT")
    ld.energy = L["power"]
    ld.color = L["color"]
    ld.spot_size = min(L["spot_size"], math.pi)
    ld.spot_blend = L["blend"]
    ld.shadow_soft_size = L["radius"]
    ld.use_shadow = L["castShadow"]
    ob = bpy.data.objects.new(L["name"], ld)
    link(ob)
    lights[L["name"]] = ob

# ---------------------------------------------------------------- camera
cd = bpy.data.cameras.new("Camera")
cd.sensor_fit = "VERTICAL"
cd.sensor_height = 24.0
cd.clip_start = 0.005
cd.clip_end = 200.0
cam = bpy.data.objects.new("Camera", cd)
link(cam)
scene.camera = cam

# ---------------------------------------------------------------- per-frame keys (linear, so motion blur sees true motion)
for i, fr in enumerate(FRAMES):
    f = i + 1
    c = fr["camera"]
    cam.location = c["pos"]
    cam.rotation_quaternion = three_quat(c["quat"])
    cd.lens = 12.0 / math.tan(math.radians(c["fov"]) / 2)
    cd.dof.use_dof = c["fStop"] > 0
    if c["fStop"] > 0:
        cd.dof.focus_distance = c["focus"]
        cd.dof.aperture_fstop = c["fStop"]
        cd.keyframe_insert("dof.focus_distance", frame=f)
        cd.keyframe_insert("dof.aperture_fstop", frame=f)
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_quaternion", frame=f)
    cd.keyframe_insert("lens", frame=f)
    for name, o in fr["nodes"].items():
        ob = objs.get(name)
        if not ob:
            continue
        if "pos" in o:
            ob.location = o["pos"]
            ob.keyframe_insert("location", frame=f)
        if "quat" in o:
            ob.rotation_quaternion = three_quat(o["quat"])
            ob.keyframe_insert("rotation_quaternion", frame=f)
        if "scale" in o:
            ob.scale = o["scale"]
            ob.keyframe_insert("scale", frame=f)
        if "visible" in o:
            ob.hide_render = not o["visible"]
            ob.keyframe_insert("hide_render", frame=f)
    for name, o in fr["lights"].items():
        ob = lights.get(name)
        if not ob:
            continue
        if "pos" in o:
            ob.location = o["pos"]
            ob.rotation_quaternion = three_quat(o["quat"])
            ob.keyframe_insert("location", frame=f)
            ob.keyframe_insert("rotation_quaternion", frame=f)
        if "power" in o:
            ob.data.energy = o["power"]
            ob.data.keyframe_insert("energy", frame=f)
        if "color" in o:
            ob.data.color = o["color"]
            ob.data.keyframe_insert("color", frame=f)

def linearize(id_data):
    ad = getattr(id_data, "animation_data", None)
    if not ad or not ad.action:
        return
    try:
        curves = ad.action.fcurves
    except AttributeError:  # Blender 4.4+ layered actions
        curves = [fc for layer in ad.action.layers for strip in layer.strips
                  for bag in strip.channelbags for fc in bag.fcurves]
    for fc in curves:
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"

for idd in [cam, cd, *objs.values(), *lights.values(), *[o.data for o in lights.values()]]:
    if idd is not None:
        linearize(idd)

if arg("blend"):
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(arg("blend")).resolve()))

OUT.mkdir(parents=True, exist_ok=True)
scene.render.filepath = str(OUT / "f_####")
if arg("still"):
    for f in (int(x) for x in arg("still").split(",")):
        scene.frame_set(f)
        scene.render.filepath = str(OUT / f"f_{f:04d}")
        bpy.ops.render.render(write_still=True)
else:
    rng = arg("frames")
    if rng:
        a, b = (int(x) for x in rng.split("-"))
        scene.frame_start, scene.frame_end = a, b
    bpy.ops.render.render(animation=True)
print("CYCLES_DONE")
