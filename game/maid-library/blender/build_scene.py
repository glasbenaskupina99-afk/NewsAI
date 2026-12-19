"""
Builds the 3D library room and the maid character in Blender and exports them
as one GLB for the web game (../index.html).

Run with Blender:      blender -b -P build_scene.py
or with the bpy module: python build_scene.py

Outputs (next to the game):
  ../assets/library.glb   scene + character (named pivot nodes for animation)
  ../assets/textures/*    procedurally generated PBR textures
  ../assets/render.jpg    Cycles beauty render (skip with NO_RENDER=1)

Conventions: Blender Z-up, the character faces -Y (glTF/three.js +Z).
Every moving part of the character hangs off a named empty (pivot) that the
game rotates: Hips, Spine, Neck, Head, Shoulder_L/R, Elbow_L/R, Wrist_L/R,
Hip_L/R, Knee_L/R, Ankle_L/R. Tools: Tool_Broom, Tool_Duster.
"""
import math
import os
import random

import bpy
import bmesh
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "assets"))
TEX = os.path.join(OUT, "textures")
os.makedirs(TEX, exist_ok=True)
rng = np.random.default_rng(7)
random.seed(7)
TAU = math.tau

# ---------------------------------------------------------------- scene reset
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ============================================================ texture helpers
def upsample(a, h, w):
    """Bilinear upsample of a small 2D array to (h, w), tiling seamlessly."""
    sh, sw = a.shape
    y = np.linspace(0, sh, h, endpoint=False)
    x = np.linspace(0, sw, w, endpoint=False)
    y0 = np.floor(y).astype(int); x0 = np.floor(x).astype(int)
    fy = (y - y0)[:, None]; fx = (x - x0)[None, :]
    fy = fy * fy * (3 - 2 * fy); fx = fx * fx * (3 - 2 * fx)
    y1 = (y0 + 1) % sh; x1 = (x0 + 1) % sw
    a00 = a[y0][:, x0]; a01 = a[y0][:, x1]; a10 = a[y1][:, x0]; a11 = a[y1][:, x1]
    return (a00 * (1 - fx) + a01 * fx) * (1 - fy) + (a10 * (1 - fx) + a11 * fx) * fy


def fbm(h, w, base=4, octaves=6, aspect=(1, 1)):
    out = np.zeros((h, w)); amp = 1.0; tot = 0
    for o in range(octaves):
        f = base * 2 ** o
        n = rng.random((max(2, int(f * aspect[0])), max(2, int(f * aspect[1]))))
        out += upsample(n, h, w) * amp
        tot += amp; amp *= 0.5
    return out / tot


def normal_from_height(hgt, strength=2.0):
    dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * strength
    dy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * strength
    n = np.dstack([-dx, -dy, np.ones_like(hgt)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def save_img(name, arr, alpha=None, non_color=False):
    """arr: HxWx3 float 0..1 (row 0 = top). Saves PNG/JPG and returns bpy image."""
    h, w = arr.shape[:2]
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(arr, 0, 1)
    if alpha is not None:
        rgba[..., 3] = np.clip(alpha, 0, 1)
    img = bpy.data.images.new(name, w, h, alpha=alpha is not None)
    img.pixels.foreach_set(rgba[::-1].ravel())  # blender rows start at bottom
    ext = "png" if alpha is not None else "jpg"
    img.filepath_raw = os.path.join(TEX, f"{name}.{ext}")
    img.file_format = "PNG" if alpha is not None else "JPEG"
    scene.render.image_settings.quality = 88
    img.save()
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    return img


def srgb(hexstr):
    h = hexstr.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def lin(hexstr):
    c = srgb(hexstr)
    return tuple(np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)) + (1.0,)


# ---------------------------------------------------------------- textures
def wood_texture(name, size=1024, dark="#2a160b", light="#6b3a1c", rings=38, planks=1):
    h = w = size
    warp = fbm(h, w, base=3, octaves=5, aspect=(1, 0.25))
    fine = fbm(h, w, base=24, octaves=4, aspect=(4, 0.15))
    yy = np.linspace(0, 1, h)[:, None]
    grain = np.sin((yy * rings + warp * 6.0) * TAU) * 0.5 + 0.5
    grain = grain ** 1.6 * 0.38 + fine * 0.42 + 0.12
    if planks > 1:
        band = (np.floor(yy * planks) % 3)[:, :] * 0.06
        grain = grain + band
    d, l = srgb(dark), srgb(light)
    col = d + (l - d) * grain[..., None]
    pores = (fbm(h, w, base=64, octaves=2, aspect=(8, 0.1)) > 0.62) * 0.18
    col *= (1 - pores[..., None])
    hgt = grain * 0.6 + fine * 0.4 - pores
    return (save_img(f"{name}_col", col),
            save_img(f"{name}_nrm", normal_from_height(hgt, 1.5), non_color=True),
            save_img(f"{name}_rgh", np.repeat((0.42 + grain * 0.18 + pores)[..., None], 3, 2), non_color=True))


def parquet_texture(size=1024):
    """Herringbone oak parquet. One tile = 1x1 m."""
    h = w = size
    planks_per_m = 8.0
    ys, xs = np.mgrid[0:h, 0:w] / size
    u = (xs + ys) * planks_per_m / math.sqrt(2) * math.sqrt(2)
    v = (xs - ys) * planks_per_m
    # herringbone: alternate orientation every plank-width column
    col_i = np.floor(u).astype(int)
    orient = col_i % 2
    along = np.where(orient == 0, v + col_i * 0.5, -v + col_i * 0.5)
    plank_i = np.floor(along / 4.0).astype(int)
    seam_u = np.abs(u - np.round(u))
    seam_v = np.abs(along / 4.0 - np.round(along / 4.0)) * 4.0
    seam = np.clip(1 - np.minimum(seam_u, seam_v) / 0.03, 0, 1)
    pid = (plank_i * 7919 + col_i * 104729) % 1000 / 1000.0
    warp = fbm(h, w, base=6, octaves=4)
    grain_coord = np.where(orient == 0, u, -u) * 9 + warp * 3 + pid * 10
    grain = np.sin(grain_coord * TAU) * 0.5 + 0.5
    fine = fbm(h, w, base=48, octaves=3)
    tone = 0.55 + pid[..., None] * 0.45
    d, l = srgb("#3a1f0e"), srgb("#8a5428")
    col = (d + (l - d) * (grain * 0.45 + fine * 0.3 + 0.25)[..., None]) * tone
    col *= (1 - seam[..., None] * 0.75)
    wear = fbm(h, w, base=2, octaves=4)
    hgt = grain * 0.3 + fine * 0.2 - seam
    rough = 0.32 + seam * 0.5 + (1 - wear) * 0.18 + fine * 0.1
    return (save_img("parquet_col", col),
            save_img("parquet_nrm", normal_from_height(hgt, 2.0), non_color=True),
            save_img("parquet_rgh", np.repeat(rough[..., None], 3, 2), non_color=True))


def books_atlas():
    """1024x1024: top half = 8 leather spines (128x512), bottom = page block / cover."""
    W, H = 1024, 1024
    img = np.zeros((H, W, 3))
    rough = np.zeros((H, W))
    spines = ["#4a1512", "#1d3324", "#2b1a10", "#5a3a1a", "#16202e", "#3d2a14", "#6a1d18", "#1e1e1a"]
    leather = fbm(512, 128, base=16, octaves=5)
    for i, c in enumerate(spines):
        x0 = i * 128
        base = srgb(c) * (0.75 + leather[..., None] * 0.5)
        ys = np.arange(512)[:, None] / 512.0
        gold = srgb("#b8893a")
        bands = np.zeros((512, 128))
        for b in (0.08, 0.12, 0.30, 0.34, 0.70, 0.74, 0.90, 0.94):
            bands += np.exp(-((ys - b) / 0.006) ** 2).repeat(128, 1)
        label = ((ys > 0.17) & (ys < 0.26)).repeat(128, 1) & (np.arange(128)[None, :] > 18) & (np.arange(128)[None, :] < 110)
        lab_col = srgb(["#1b1b1b", "#6a1d18", "#b8893a", "#1d3324"][i % 4])
        sp = base.copy()
        sp[label] = lab_col * 0.9
        letters = (fbm(512, 128, base=40, octaves=1) > 0.55) & label & ((ys > 0.19) & (ys < 0.24)).repeat(128, 1)
        sp[letters] = gold
        bands = np.clip(bands, 0, 1)
        sp = sp * (1 - bands[..., None]) + gold * bands[..., None] * (0.7 + leather[..., None] * 0.4)
        edge = np.minimum(np.arange(128), 127 - np.arange(128))[None, :] / 128.0
        sp *= (0.55 + np.clip(edge * 6, 0, 1) * 0.45)[..., None]
        img[0:512, x0:x0 + 128] = sp
        rough[0:512, x0:x0 + 128] = 0.55 - bands * 0.3
    # pages (bottom-left quarter)
    lines = np.sin(np.arange(512)[None, :] * 0.9) * 0.04 + fbm(512, 512, base=30, octaves=2) * 0.1
    img[512:, :512] = srgb("#cdbb94") * (0.85 + lines[..., None])
    rough[512:, :512] = 0.85
    # cover leather (bottom-right)
    img[512:, 512:] = srgb("#3a1a10") * (0.7 + fbm(512, 512, base=16, octaves=5)[..., None] * 0.6)
    rough[512:, 512:] = 0.6
    hgt = fbm(H, W, base=64, octaves=3) * 0.3
    return (save_img("books_col", img),
            save_img("books_nrm", normal_from_height(hgt, 3), non_color=True),
            save_img("books_rgh", np.repeat(rough[..., None], 3, 2), non_color=True))


def fabric_texture(name, color, size=512, weave=128, sheen=0.0):
    ys, xs = np.mgrid[0:size, 0:size] / size
    wv = (np.sin(xs * weave * TAU) * np.sin(ys * weave * TAU)) * 0.5 + 0.5
    n = fbm(size, size, base=8, octaves=5)
    c = srgb(color) * (0.88 + n[..., None] * 0.2 + wv[..., None] * 0.06)
    return (save_img(f"{name}_col", c),
            save_img(f"{name}_nrm", normal_from_height(wv * 0.4 + n * 0.3, 1.5), non_color=True))


def lace_texture(size=512):
    ys, xs = np.mgrid[0:size, 0:size] / size
    rep = 8
    cx = (xs * rep) % 1 - 0.5
    cy = (ys * rep) % 1 - 0.5
    r = np.sqrt(cx ** 2 + cy ** 2)
    ang = np.arctan2(cy, cx)
    petals = np.abs(np.sin(ang * 3)) * 0.18 + 0.12
    flower = (r < petals) & (r > 0.05)
    ring = np.abs(r - 0.38) < 0.03
    mesh = (np.abs(np.sin(xs * rep * 4 * math.pi)) < 0.12) | (np.abs(np.sin(ys * rep * 4 * math.pi)) < 0.12)
    scallop = ys > 0.92 - 0.04 * np.abs(np.sin(xs * rep * math.pi))
    a = (flower | ring | mesh) & ~scallop
    alpha = a.astype(float)
    col = np.ones((size, size, 3)) * srgb("#f4f1ea") * (0.9 + fbm(size, size, 32, 2)[..., None] * 0.1)
    return save_img("lace_col", col, alpha=alpha)


def skin_texture(size=512):
    n1 = fbm(size, size, base=6, octaves=5)
    n2 = fbm(size, size, base=60, octaves=2)
    c = srgb("#e8b996") * (0.93 + n1[..., None] * 0.1) + (srgb("#d48a78") - srgb("#e8b996")) * (n1[..., None] > 0.6) * 0.25
    return (save_img("skin_col", c), save_img("skin_nrm", normal_from_height(n2 * 0.4, 2), non_color=True))


def hair_texture(size=512):
    strands = fbm(size, size, base=4, octaves=6, aspect=(0.15, 12))
    hi = fbm(size, size, base=2, octaves=3)
    d, l = srgb("#2c1a0f"), srgb("#8a6440")
    c = d + (l - d) * np.clip(strands * 0.8 + hi * 0.5 - 0.2, 0, 1)[..., None]
    return (save_img("hair_col", c), save_img("hair_nrm", normal_from_height(strands, 4), non_color=True))


def rug_texture(size=1024):
    ys, xs = np.mgrid[0:size, 0:size] / size
    border = np.minimum(np.minimum(xs, 1 - xs), np.minimum(ys, 1 - ys))
    cx, cy = xs - 0.5, ys - 0.5
    medal = np.cos(np.sqrt(cx ** 2 + cy ** 2) * 40) * np.cos(np.arctan2(cy, cx) * 8)
    c = np.where((border < 0.08)[..., None], srgb("#1f2a3a"), srgb("#6e1a17"))
    c = np.where(((border > 0.09) & (border < 0.11))[..., None], srgb("#c9a45a"), c)
    vine = np.abs(np.sin(xs * 18 * math.pi) * np.sin(ys * 18 * math.pi)) > 0.92
    c = np.where((vine & (border > 0.12))[..., None], srgb("#8a2a20"), c)
    c = np.where((((medal > 0.85) & (np.sqrt(cx ** 2 + cy ** 2) < 0.3)) & (border > 0.12))[..., None], srgb("#c9a45a") * 0.75, c)
    c = np.where(((np.abs(cx) + np.abs(cy) < 0.18) & (border > 0.12))[..., None], srgb("#1f2a3a"), c)
    n = fbm(size, size, base=128, octaves=2)
    c = c * (0.8 + n[..., None] * 0.35)
    return (save_img("rug_col", c), save_img("rug_nrm", normal_from_height(n, 0.6), non_color=True))


print("Generating textures…")
T = {
    "wood": wood_texture("oak"),
    "parquet": parquet_texture(),
    "books": books_atlas(),
    "black": fabric_texture("blackcloth", "#141214", weave=160),
    "white": fabric_texture("whitecloth", "#f2efe8", weave=140),
    "lace": lace_texture(),
    "skin": skin_texture(),
    "hair": hair_texture(),
    "rug": rug_texture(),
    "plaster": wood_texture("plaster", 512, "#5a4634", "#6a5440", rings=2),
}


# ================================================================== materials
def material(name, color=None, tex=None, nrm=None, rgh=None, roughness=0.5, metallic=0.0,
             emission=None, emit_strength=0.0, alpha_tex=False, sheen=0.0, uv_scale=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if color:
        bsdf.inputs["Base Color"].default_value = lin(color)
    uv = None
    if uv_scale:
        uv = nt.nodes.new("ShaderNodeMapping")
        uv.inputs["Scale"].default_value = (uv_scale, uv_scale, 1)
        tc = nt.nodes.new("ShaderNodeTexCoord")
        nt.links.new(tc.outputs["UV"], uv.inputs["Vector"])

    def tex_node(img):
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = img
        if uv:
            nt.links.new(uv.outputs["Vector"], n.inputs["Vector"])
        return n

    if tex:
        t = tex_node(tex)
        nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
        if alpha_tex:
            nt.links.new(t.outputs["Alpha"], bsdf.inputs["Alpha"])
            try:
                m.surface_render_method = "DITHERED"
            except Exception:
                pass
    if nrm:
        t = tex_node(nrm)
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = 0.8
        nt.links.new(t.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    if rgh:
        t = tex_node(rgh)
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(t.outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    if emission:
        bsdf.inputs["Emission Color"].default_value = lin(emission)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    if sheen:
        bsdf.inputs["Sheen Weight"].default_value = sheen
    return m


M = {
    "oak": material("Oak", tex=T["wood"][0], nrm=T["wood"][1], rgh=T["wood"][2]),
    "parquet": material("Parquet", tex=T["parquet"][0], nrm=T["parquet"][1], rgh=T["parquet"][2], uv_scale=1),
    "books": material("Books", tex=T["books"][0], nrm=T["books"][1], rgh=T["books"][2]),
    "plaster": material("WallPanel", tex=T["plaster"][0], nrm=T["plaster"][1], roughness=0.8),
    "brass": material("Brass", "#b08a4a", roughness=0.28, metallic=1.0),
    "shade": material("LampShade", "#f3dcb0", roughness=0.7, emission="#ffcf8a", emit_strength=6.0),
    "bulb": material("Bulb", "#fff2d8", emission="#ffe2b0", emit_strength=20.0),
    "rug": material("Rug", tex=T["rug"][0], nrm=T["rug"][1], roughness=0.95, sheen=0.6),
    "leather": material("ChairLeather", "#4a1a12", nrm=T["skin"][1], roughness=0.42),
    "glass": material("WindowGlow", "#cfe0f0", emission="#9fb8d8", emit_strength=2.0),
    # character
    "skin": material("Skin", tex=T["skin"][0], nrm=T["skin"][1], roughness=0.52, sheen=0.25),
    "dress": material("DressBlack", tex=T["black"][0], nrm=T["black"][1], roughness=0.78, sheen=0.5),
    "cotton": material("ApronWhite", tex=T["white"][0], nrm=T["white"][1], roughness=0.82, sheen=0.4),
    "lace": material("Lace", tex=T["lace"], alpha_tex=True, roughness=0.8),
    "stocking": material("Stocking", "#0c0b0d", roughness=0.45, sheen=0.9),
    "shoe": material("ShoeLeather", "#060606", roughness=0.18),
    "hair": material("Hair", tex=T["hair"][0], nrm=T["hair"][1], roughness=0.38, sheen=0.6),
    "eye_white": material("EyeWhite", "#f0ece6", roughness=0.08),
    "iris": material("Iris", "#3a2414", roughness=0.05),
    "lips": material("Lips", "#b0636a", roughness=0.4),
    "brow": material("Brow", "#2e1d12", roughness=0.8),
    "feather": material("Feather", "#f7f5f0", tex=T["white"][0], roughness=0.95, sheen=1.0),
    "straw": material("Straw", "#c2a060", nrm=T["hair"][1], roughness=0.8),
    "stick": material("BroomStick", tex=T["wood"][0], roughness=0.4),
}


# ============================================================== mesh helpers
def link(obj, parent=None):
    scene.collection.objects.link(obj)
    if parent:
        bpy.context.view_layer.update()
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj


def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.05
    e.location = loc
    return link(e, parent)


def finish(name, bm, mat, parent=None, smooth=True, subsurf=0, solidify=0.0):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    if smooth:
        me.shade_smooth()
    if mat:
        me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    link(ob, parent)
    if solidify:
        mod = ob.modifiers.new("solid", "SOLIDIFY"); mod.thickness = solidify; mod.offset = 0
    if subsurf:
        mod = ob.modifiers.new("sub", "SUBSURF"); mod.levels = subsurf; mod.render_levels = subsurf
    return ob


def lathe(name, profile, mat, parent=None, loc=(0, 0, 0), seg=32, a0=0.0, a1=TAU,
          wave=None, cap_top=False, cap_bot=False, subsurf=1, solidify=0.0, smooth=True):
    """Surface of revolution around Z with elliptical rings.
    profile: [(z, rx, ry), …] bottom→top or top→bottom; angle 0 = back (+Y), pi = front (-Y).
    wave(a, t) -> radial multiplier, t = 0..1 along profile."""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new()
    full = abs(a1 - a0 - TAU) < 1e-6
    cols = seg if full else seg + 1
    rings = []
    n = len(profile)
    for i, p in enumerate(profile):
        z, rx, ry = p[:3]
        dy = p[3] if len(p) > 3 else 0.0
        t = i / (n - 1)
        ring = []
        for j in range(cols):
            a = a0 + (a1 - a0) * j / (seg if not full else seg)
            k = wave(a, t) if wave else 1.0
            ring.append(bm.verts.new((loc[0] + rx * k * math.sin(a), loc[1] + ry * k * math.cos(a) + dy, loc[2] + z)))
        rings.append(ring)
    for i in range(n - 1):
        for j in range(cols if full else cols - 1):
            j2 = (j + 1) % cols
            f = bm.faces.new((rings[i][j], rings[i][j2], rings[i + 1][j2], rings[i + 1][j]))
            for li, (ii, jj) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))):
                li[uvl].uv = (jj / cols, ii / (n - 1))
    if full and cap_bot:
        bm.faces.new(list(reversed(rings[0])))
    if full and cap_top:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(name, bm, mat, parent, smooth, subsurf, solidify)


def ellipsoid(name, center, radii, mat, parent=None, seg=24, rings=14, subsurf=1, deform=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0, calc_uvs=True)
    for v in bm.verts:
        x, y, z = v.co
        if deform:
            x, y, z = deform(x, y, z)
        v.co = Vector((center[0] + x * radii[0], center[1] + y * radii[1], center[2] + z * radii[2]))
    return finish(name, bm, mat, parent, True, subsurf)


def box(bm, uvl, c, s, uv_front=(0, 0, 1, 1), uv_other=None, front_axis="-y"):
    """Add an axis aligned box to bm. uv rects are (u0, v0, u1, v1)."""
    x, y, z = c; sx, sy, sz = (s[0] / 2, s[1] / 2, s[2] / 2)
    v = [bm.verts.new((x + dx * sx, y + dy * sy, z + dz * sz)) for dx in (-1, 1) for dy in (-1, 1) for dz in (-1, 1)]
    # index: (dx,dy,dz) -> ((dx+1)//2)*4 + ((dy+1)//2)*2 + (dz+1)//2
    I = lambda dx, dy, dz: ((dx + 1) // 2) * 4 + ((dy + 1) // 2) * 2 + (dz + 1) // 2
    faces = {
        "-y": (I(-1, -1, -1), I(1, -1, -1), I(1, -1, 1), I(-1, -1, 1)),
        "+y": (I(1, 1, -1), I(-1, 1, -1), I(-1, 1, 1), I(1, 1, 1)),
        "-x": (I(-1, 1, -1), I(-1, -1, -1), I(-1, -1, 1), I(-1, 1, 1)),
        "+x": (I(1, -1, -1), I(1, 1, -1), I(1, 1, 1), I(1, -1, 1)),
        "+z": (I(-1, -1, 1), I(1, -1, 1), I(1, 1, 1), I(-1, 1, 1)),
        "-z": (I(-1, 1, -1), I(1, 1, -1), I(1, -1, -1), I(-1, -1, -1)),
    }
    for key, idx in faces.items():
        f = bm.faces.new([v[i] for i in idx])
        r = uv_front if key == front_axis or uv_other is None else uv_other
        for li, uv in zip(f.loops, ((r[0], r[1]), (r[2], r[1]), (r[2], r[3]), (r[0], r[3]))):
            li[uvl].uv = uv


def new_bm():
    bm = bmesh.new()
    return bm, bm.loops.layers.uv.new()


def box_obj(name, c, s, mat, parent=None, uv_tile=1.0):
    bm, uvl = new_bm()
    box(bm, uvl, c, s, (0, 0, max(s) * uv_tile, min(s[0], s[2]) * uv_tile))
    return finish(name, bm, mat, parent, smooth=False)


# ================================================================== the room
RX, RY, RH = 6.0, 5.0, 4.4  # half width, half depth, height
print("Building library…")

# floor (UV in metres so parquet tiles 1 m)
bm, uvl = new_bm()
f = bm.faces.new([bm.verts.new(p) for p in ((-RX, -RY, 0), (RX, -RY, 0), (RX, RY, 0), (-RX, RY, 0))])
for li in f.loops:
    li[uvl].uv = (li.vert.co.x / 1.5, li.vert.co.y / 1.5)
finish("Floor", bm, M["parquet"], smooth=False)

# ceiling with beams
box_obj("Ceiling", (0, 0, RH + 0.05), (RX * 2, RY * 2, 0.1), M["oak"])
for i in range(-5, 6):
    box_obj(f"Beam_{i}", (i * 1.1, 0, RH - 0.12), (0.18, RY * 2, 0.24), M["oak"])
box_obj("BeamCross", (0, 0, RH - 0.14), (RX * 2, 0.2, 0.28), M["oak"])

# walls behind shelving
for name, c, s in (("WallBack", (0, RY + 0.05, RH / 2), (RX * 2, 0.1, RH)),
                   ("WallFront", (0, -RY - 0.05, RH / 2), (RX * 2, 0.1, RH)),
                   ("WallLeft", (-RX - 0.05, 0, RH / 2), (0.1, RY * 2, RH)),
                   ("WallRight", (RX + 0.05, 0, RH / 2), (0.1, RY * 2, RH))):
    box_obj(name, c, s, M["plaster"])

# --------------------------------------------------------------- shelving
SPINE_U = [(i / 8, 1.0, (i + 1) / 8, 0.5) for i in range(8)]  # u0, v0(top), u1, v1
PAGES = (0.0, 0.0, 0.5, 0.5)
UNIT_W, DEPTH, CAB_H, TOP = 1.2, 0.42, 0.9, 3.55
SHELF_Z = [CAB_H + 0.04, 1.40, 1.86, 2.32, 2.78, 3.24]

wood_bm, wood_uv = new_bm()
book_bm, book_uv = new_bm()
dust_spots, sconces = [], []


def wbox(c, s):
    k = 0.35
    box(wood_bm, wood_uv, c, s, (0, 0, max(s[0], s[1]) * k, s[2] * k),
        (0, 0, max(s[0], s[1], s[2]) * k, min(s[0], s[1], s[2]) * k + 0.05))


def shelf_unit(cx, cy, rot, idx):
    """rot: direction the unit faces (into the room) as one of '+y','-y','+x','-x'."""
    def P(lx, ly, lz):  # local: x along wall, y depth (0 at wall, -DEPTH toward room)
        if rot == "-y":  # back wall facing -y
            return (cx + lx, cy + ly, lz)
        if rot == "+y":
            return (cx - lx, cy - ly, lz)
        if rot == "+x":
            return (cx - ly, cy + lx, lz)
        return (cx + ly, cy - lx, lz)

    def S(sx, sy, sz):
        return (sx, sy, sz) if rot in ("-y", "+y") else (sy, sx, sz)

    def add(lc, ls):
        wbox(P(*lc), S(*ls))

    d = DEPTH
    add((0, -d / 2, CAB_H / 2), (UNIT_W, d + 0.04, CAB_H))  # base cabinet
    add((0, -d - 0.035, CAB_H / 2), (UNIT_W - 0.16, 0.03, CAB_H - 0.16))  # panel
    add((0, -d - 0.05, CAB_H / 2), (UNIT_W - 0.3, 0.02, CAB_H - 0.3))  # raised panel
    add((0, -d - 0.02, 0.05), (UNIT_W, 0.08, 0.1))  # plinth
    add((-UNIT_W / 2 + 0.03, -d / 2, (TOP + CAB_H) / 2), (0.06, d, TOP - CAB_H))  # sides
    add((UNIT_W / 2 - 0.03, -d / 2, (TOP + CAB_H) / 2), (0.06, d, TOP - CAB_H))
    add((0, -0.01, (TOP + CAB_H) / 2), (UNIT_W, 0.02, TOP - CAB_H))  # back
    add((0, -d / 2 - 0.03, TOP + 0.08), (UNIT_W + 0.06, d + 0.12, 0.16))  # cornice
    add((0, -d / 2 - 0.06, TOP + 0.2), (UNIT_W + 0.1, d + 0.2, 0.08))
    for z in SHELF_Z:
        add((0, -d / 2, z), (UNIT_W - 0.06, d - 0.02, 0.035))
        add((0, -d + 0.005, z - 0.012), (UNIT_W - 0.06, 0.03, 0.06))  # lip
    # books
    for si, z in enumerate(SHELF_Z[:-1]):
        gap = SHELF_Z[si + 1] - z
        x = -UNIT_W / 2 + 0.07
        end = UNIT_W / 2 - 0.07
        while x < end - 0.03:
            if random.random() < 0.04:
                x += random.uniform(0.04, 0.12)
                continue
            t = random.uniform(0.022, 0.065)
            if x + t > end:
                break
            h = min(gap - 0.06, random.uniform(0.2, 0.34))
            dp = random.uniform(0.18, 0.27)
            var = random.randrange(8)
            u0, v0, u1, v1 = SPINE_U[var]
            push = random.uniform(0.0, 0.03)
            c = P(x + t / 2, -d + 0.04 + dp / 2 + push, z + 0.0175 + h / 2)
            s = S(t, dp, h)
            box(book_bm, book_uv, c, s, (u0, v1, u1, v0), PAGES, front_axis=rot)
            x += t + random.uniform(0.0, 0.004)
        if random.random() < 0.6 and si in (0, 1, 2):
            dust_spots.append(P(random.uniform(-0.3, 0.3), -d + 0.02, z + 0.02))
    dust_spots.append(P(0, -d + 0.02, CAB_H + 0.04))


units = []
n_back = int((RX * 2 - 0.4) // UNIT_W)
for i in range(n_back):
    x = -(n_back - 1) * UNIT_W / 2 + i * UNIT_W
    units.append((x, RY, "-y"))
for i in range(n_back):
    x = -(n_back - 1) * UNIT_W / 2 + i * UNIT_W
    if abs(x) < 1.0:
        continue  # doorway
    units.append((x, -RY, "+y"))
n_side = int((RY * 2 - 1.0) // UNIT_W)
for i in range(n_side):
    y = -(n_side - 1) * UNIT_W / 2 + i * UNIT_W
    units.append((-RX, y, "+x"))
    units.append((RX, y, "-x"))
for k, (x, y, r) in enumerate(units):
    shelf_unit(x, y, r, k)

# doorway frame + door
wbox((0, -RY + 0.05, 1.15), (2.0, 0.12, 2.3))
box_obj("Door", (0, -RY + 0.12, 1.12), (1.5, 0.06, 2.2), M["leather"])
for sx in (-0.95, 0.95):
    wbox((sx, -RY + 0.15, 1.3), (0.14, 0.18, 2.6))
wbox((0, -RY + 0.15, 2.65), (2.1, 0.2, 0.2))

wood = finish("Shelving", wood_bm, M["oak"], smooth=False)
books = finish("Books", book_bm, M["books"], smooth=False)

# sconces between units on the back and side walls
for x in (-4.2, -1.8, 1.8, 4.2):
    sconces.append(((x, RY - 0.47, 2.45), "-y"))
for y in (-2.4, 0.0, 2.4):
    sconces.append(((-RX + 0.47, y, 2.45), "+x"))
    sconces.append(((RX - 0.47, y, 2.45), "-x"))


def lamp(i, pos, kind="sconce"):
    x, y, z = pos
    lathe(f"LampShade_{i}", [(z - 0.07, 0.11, 0.11), (z + 0.1, 0.065, 0.065)], M["shade"], seg=24, subsurf=0, loc=(x, y, 0), solidify=0.004)
    ellipsoid(f"LampBulb_{i}", (x, y, z - 0.02), (0.03, 0.03, 0.04), M["bulb"], subsurf=0, seg=12, rings=8)
    if kind == "sconce":
        lathe(f"LampArm_{i}", [(z - 0.25, 0.012, 0.012), (z + 0.0, 0.012, 0.012)], M["brass"], loc=(x, y, 0), seg=10, subsurf=0)
    empty(f"LampLight_{i}", (x, y, z - 0.03))


for i, (p, _) in enumerate(sconces):
    lamp(i, p)

# reading desk, lamp, chair, rug, globe
box_obj("DeskTop", (1.6, 1.2, 0.76), (1.6, 0.8, 0.05), M["oak"])
for dx in (-0.72, 0.72):
    for dy in (-0.32, 0.32):
        lathe(f"DeskLeg_{dx}_{dy}", [(0.0, 0.035, 0.035), (0.35, 0.05, 0.05), (0.5, 0.03, 0.03), (0.74, 0.04, 0.04)],
              M["oak"], loc=(1.6 + dx, 1.2 + dy, 0), seg=14)
box_obj("DeskApron", (1.6, 1.2, 0.68), (1.5, 0.7, 0.12), M["oak"])
lathe("TableLampBase", [(0.785, 0.07, 0.07), (0.8, 0.07, 0.07), (0.82, 0.02, 0.02), (1.08, 0.015, 0.015)], M["brass"], loc=(2.1, 1.35, 0), seg=20)
lamp(len(sconces), (2.1, 1.35, 1.15), kind="table")
for k in range(5):
    bm, uvl = new_bm()
    u0, v0, u1, v1 = SPINE_U[k]
    box(bm, uvl, (1.25 + k * 0.004, 1.15, 0.79 + k * 0.045), (0.32 - k * 0.02, 0.24, 0.04), (u0, v1, u1, v0), (0.5, 0.0, 1.0, 0.5), front_axis="-x")
    finish(f"DeskBook_{k}", bm, M["books"], smooth=False)

bm, uvl = new_bm()
f = bm.faces.new([bm.verts.new(p) for p in ((-2.2, -1.6, 0.005), (2.2, -1.6, 0.005), (2.2, 1.6, 0.005), (-2.2, 1.6, 0.005))])
for li, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
    li[uvl].uv = uv
finish("Rug", bm, M["rug"], smooth=False)

# chesterfield armchair (two)
for k, (cx, cy, rz) in enumerate(((-2.4, 1.6, 0.4), (-3.4, 0.2, 1.3))):
    parts = []
    parts.append(box_obj(f"ChairSeat_{k}", (cx, cy, 0.32), (0.8, 0.75, 0.3), M["leather"]))
    parts.append(box_obj(f"ChairBack_{k}", (cx, cy + 0.32, 0.65), (0.8, 0.16, 0.7), M["leather"]))
    parts.append(box_obj(f"ChairArmL_{k}", (cx - 0.42, cy, 0.55), (0.16, 0.75, 0.36), M["leather"]))
    parts.append(box_obj(f"ChairArmR_{k}", (cx + 0.42, cy, 0.55), (0.16, 0.75, 0.36), M["leather"]))
    pivot = empty(f"Chair_{k}", (cx, cy, 0))
    for p in parts:
        bev = p.modifiers.new("bev", "BEVEL"); bev.width = 0.06; bev.segments = 4
        p.data.shade_smooth()
        link_parent = p
        bpy.context.view_layer.update()
        p.parent = pivot
        p.matrix_parent_inverse = pivot.matrix_world.inverted()
    pivot.rotation_euler.z = rz

# globe on stand
lathe("GlobeStand", [(0.0, 0.18, 0.18), (0.04, 0.16, 0.16), (0.08, 0.03, 0.03), (0.75, 0.025, 0.025)], M["oak"], loc=(3.6, -2.6, 0), seg=20)
ellipsoid("Globe", (3.6, -2.6, 0.98), (0.24, 0.24, 0.24), material("GlobePaper", "#b99a62", nrm=T["parquet"][1], roughness=0.5))
lathe("GlobeRing", [(0.98 - 0.005, 0.27, 0.27), (0.98 + 0.005, 0.27, 0.27)], M["brass"], loc=(3.6, -2.6, 0), seg=40, subsurf=0, solidify=0.01)

# chandelier
lathe("ChandelierRod", [(RH - 0.9, 0.015, 0.015), (RH - 0.1, 0.015, 0.015)], M["brass"], seg=10, subsurf=0)
lathe("ChandelierRing", [(RH - 0.95, 0.55, 0.55), (RH - 0.9, 0.58, 0.58)], M["brass"], seg=48, subsurf=0, solidify=0.015)
for k in range(6):
    a = k * TAU / 6
    lamp(len(sconces) + 1 + k, (0.58 * math.cos(a), 0.58 * math.sin(a), RH - 0.82), kind="chand")

# dust spot markers for the game
for i, p in enumerate(dust_spots):
    empty(f"DustShelf_{i}", p)

# ============================================================= the character
print("Building character…")
X = empty("Maid", (0, 0, 0))
hips = empty("Hips", (0, 0, 0.95), X)
spine = empty("Spine", (0, 0, 1.02), hips)
neck = empty("Neck", (0, 0, 1.43), spine)
head = empty("Head", (0, 0, 1.52), neck)

# --- torso (dress bodice) and skin of the décolleté
lathe("Torso", [(0.98, 0.150, 0.110), (1.05, 0.128, 0.092), (1.12, 0.136, 0.098), (1.20, 0.150, 0.112, -0.012),
                (1.26, 0.156, 0.116, -0.016), (1.31, 0.158, 0.105, -0.008), (1.355, 0.160, 0.092)],
      M["dress"], spine, cap_bot=True)
lathe("Chest", [(1.30, 0.150, 0.095, -0.004), (1.36, 0.158, 0.088), (1.40, 0.150, 0.075), (1.43, 0.09, 0.06), (1.45, 0.05, 0.045)],
      M["skin"], spine, cap_top=True)
lathe("NeckLace", [(1.345, 0.164, 0.097), (1.38, 0.168, 0.095)], M["lace"], spine, a0=math.pi * 0.55, a1=math.pi * 1.45, seg=24, subsurf=0)
lathe("Pelvis", [(0.80, 0.07, 0.07), (0.86, 0.14, 0.10), (0.93, 0.155, 0.11), (0.99, 0.150, 0.110)], M["dress"], hips, cap_bot=True)
lathe("Neck_mesh", [(1.42, 0.05, 0.048), (1.48, 0.045, 0.045), (1.53, 0.046, 0.048)], M["skin"], neck)

# --- skirt, petticoat ruffle, apron
def skirt_wave(a, t):
    return 1 + 0.07 * t ** 1.5 * math.sin(a * 13) + 0.02 * math.sin(a * 5)


lathe("Skirt", [(1.04, 0.138, 0.100), (0.98, 0.17, 0.13), (0.88, 0.24, 0.20), (0.76, 0.31, 0.27), (0.67, 0.345, 0.30)][::-1],
      M["dress"], hips, seg=64, wave=lambda a, t: skirt_wave(a, 1 - t), solidify=0.006)
lathe("Petticoat", [(0.635, 0.36, 0.32), (0.67, 0.345, 0.305), (0.70, 0.335, 0.295)], M["cotton"], hips, seg=96,
      wave=lambda a, t: (1 + 0.07 * math.sin(a * 13)) * (1 + 0.03 * math.sin(a * 60) * (1 - t)), solidify=0.004)
lathe("ApronSkirt", [(0.72, 0.36, 0.325), (0.80, 0.31, 0.28), (0.92, 0.235, 0.205), (1.03, 0.150, 0.115)], M["cotton"], hips,
      seg=40, a0=math.pi * 0.62, a1=math.pi * 1.38, wave=lambda a, t: 1 + 0.03 * math.sin(a * 11) * (1 - t), solidify=0.004)
lathe("ApronRuffle", [(0.69, 0.385, 0.35), (0.725, 0.365, 0.33)], M["cotton"], hips, seg=72, a0=math.pi * 0.6, a1=math.pi * 1.4,
      wave=lambda a, t: 1 + 0.04 * math.sin(a * 70), solidify=0.003)
lathe("Waistband", [(1.03, 0.142, 0.104), (1.075, 0.135, 0.097)], M["cotton"], spine, seg=40, solidify=0.004)
lathe("ApronBib", [(1.07, 0.136, 0.100), (1.20, 0.153, 0.117, -0.012), (1.30, 0.162, 0.110, -0.008)], M["cotton"], spine,
      seg=20, a0=math.pi * 0.72, a1=math.pi * 1.28, solidify=0.003)
for side in (-1, 1):
    lathe(f"BibStrap_{side}", [(1.29, 0.03, 0.02), (1.42, 0.03, 0.02)], M["cotton"], spine, loc=(side * 0.12, -0.05, 0),
          seg=12, a0=math.pi * 0.5, a1=math.pi * 1.5, solidify=0.003)
    ellipsoid(f"BowLoop_{side}", (side * 0.07, 0.14, 1.05), (0.07, 0.025, 0.04), M["cotton"], spine)
    lathe(f"BowTail_{side}", [(0.80, 0.03, 0.01), (1.04, 0.02, 0.01)], M["cotton"], spine, loc=(side * 0.04, 0.13, 0), seg=8)
ellipsoid("ChestBow", (0, -0.112, 1.33), (0.025, 0.01, 0.015), M["dress"], spine)

# --- head: skull with jaw taper, face features
def head_shape(x, y, z):
    jaw = 1.0 if z > -0.1 else 1 - (-0.1 - z) * 0.55
    chin = -0.06 * max(0, -z - 0.5) if y < 0 else 0
    face_flat = 0.93 if y < 0 else 1.0
    return x * jaw, y * face_flat * (1 if z > -0.3 else 0.95) + chin, z


HC = (0, -0.005, 1.605)
ellipsoid("HeadMesh", HC, (0.077, 0.093, 0.112), M["skin"], head, seg=32, rings=20, deform=head_shape)
ellipsoid("Nose", (0, -0.093, 1.597), (0.012, 0.016, 0.026), M["skin"], head)
for s in (-1, 1):
    ellipsoid(f"Ear_{s}", (s * 0.077, 0.0, 1.605), (0.010, 0.022, 0.03), M["skin"], head)
    ellipsoid(f"Eye_{s}", (s * 0.03, -0.068, 1.625), (0.0125, 0.010, 0.0085), M["eye_white"], head, subsurf=0)
    ellipsoid(f"Iris_{s}", (s * 0.03, -0.0775, 1.625), (0.0062, 0.0018, 0.0062), M["iris"], head, subsurf=0)
    ellipsoid(f"Lid_{s}", (s * 0.03, -0.068, 1.6315), (0.0145, 0.0112, 0.0055), M["skin"], head)
    ellipsoid(f"Brow_{s}", (s * 0.032, -0.082, 1.652), (0.019, 0.004, 0.0035), M["brow"], head)
    ellipsoid(f"Cheek_{s}", (s * 0.042, -0.072, 1.585), (0.025, 0.018, 0.02), M["skin"], head)
ellipsoid("LipUpper", (0, -0.084, 1.553), (0.018, 0.007, 0.0045), M["lips"], head)
ellipsoid("LipLower", (0, -0.083, 1.5455), (0.016, 0.0075, 0.0055), M["lips"], head)

# hair: cap over the skull + long back fall + side strands
def hair_cap(x, y, z):
    return x * 1.08, y * 1.07 + 0.006, z * 1.06 + 0.012


bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=1.0, calc_uvs=True)
for v in bm.verts:
    x, y, z = hair_cap(*v.co)
    v.co = Vector((HC[0] + x * 0.077, HC[1] + y * 0.093, HC[2] + z * 0.112))
kill = [v for v in bm.verts if (v.co.y < HC[1] - 0.035 and v.co.z < HC[2] + 0.045) or (v.co.z < HC[2] - 0.06 and v.co.y < HC[1] + 0.01)]
bmesh.ops.delete(bm, geom=kill, context="VERTS")
finish("HairCap", bm, M["hair"], head, subsurf=1, solidify=0.006)
lathe("HairBack", [(1.18, 0.15, 0.13, 0.0), (1.30, 0.155, 0.13, -0.01), (1.42, 0.12, 0.11, -0.02), (1.54, 0.088, 0.10, -0.01), (1.64, 0.085, 0.10, 0.0)],
      M["hair"], head, seg=24, a0=-math.pi * 0.62, a1=math.pi * 0.62, wave=lambda a, t: 1 + 0.03 * math.sin(a * 17) + 0.04 * (1 - t), solidify=0.012)
for s in (-1, 1):
    lathe(f"HairSide_{s}", [(1.24, 0.03, 0.02), (1.40, 0.032, 0.022), (1.56, 0.02, 0.03), (1.66, 0.015, 0.02)], M["hair"], head,
          loc=(s * 0.088, -0.02, 0), seg=12, wave=lambda a, t: 1 + 0.15 * math.sin(a * 5))

# headband: ruffled half ring over the crown
bm = bmesh.new()
uv = bm.loops.layers.uv.new()
seg, ring = 72, 8
vs = []
for i in range(seg + 1):
    a = math.pi * (0.04 + 0.92 * i / seg)
    row = []
    for j in range(ring):
        b = TAU * j / ring
        rr = 0.016 * (1 + 0.45 * math.sin(i * 1.9))
        R = 0.118 + rr * math.cos(b)
        x = R * math.cos(a)
        z = R * math.sin(a) * 0.95
        y = rr * math.sin(b) * 1.5
        row.append(bm.verts.new((x, y - 0.01, HC[2] - 0.02 + z)))
    vs.append(row)
for i in range(seg):
    for j in range(ring):
        bm.faces.new((vs[i][j], vs[i][(j + 1) % ring], vs[i + 1][(j + 1) % ring], vs[i + 1][j]))
for row in vs:
    for v in row:
        v.co = Vector((v.co.x, v.co.y + 0.012 - 0.02 * (v.co.z - HC[2]), v.co.z))
finish("Headband", bm, M["cotton"], head, subsurf=1)

# --- arms
def arm(side):
    sx = side * 0.205
    sh = empty(f"Shoulder_{'L' if side > 0 else 'R'}", (sx, 0.0, 1.385), spine)
    sfx = "L" if side > 0 else "R"
    lathe(f"UpperArm_{sfx}", [(1.40, 0.048, 0.048), (1.30, 0.044, 0.045), (1.20, 0.038, 0.040), (1.11, 0.035, 0.036)], M["skin"], sh, loc=(sx, 0, 0), cap_top=True)
    ellipsoid(f"Sleeve_{sfx}", (sx + side * 0.008, 0.0, 1.355), (0.072, 0.068, 0.075), M["dress"], sh,
              deform=lambda x, y, z: (x * (1 + 0.04 * math.sin(math.atan2(y, x) * 9)), y, z))
    lathe(f"SleeveLace_{sfx}", [(1.285, 0.06, 0.058), (1.30, 0.064, 0.062)], M["lace"], sh, loc=(sx + side * 0.006, 0, 0), seg=32, subsurf=0, solidify=0.002)
    lathe(f"ShoulderRuffle_{sfx}", [(1.40, 0.06, 0.07), (1.43, 0.045, 0.06)], M["cotton"], sh, loc=(sx, 0, 0), seg=40,
          a0=math.pi * 0.2, a1=math.pi * 1.8, wave=lambda a, t: 1 + 0.12 * math.sin(a * 22), solidify=0.003)
    el = empty(f"Elbow_{sfx}", (sx, 0.0, 1.11), sh)
    ellipsoid(f"ElbowJ_{sfx}", (sx, 0, 1.11), (0.035, 0.036, 0.035), M["skin"], el)
    lathe(f"Forearm_{sfx}", [(1.11, 0.034, 0.035), (1.04, 0.036, 0.034), (0.94, 0.028, 0.025), (0.87, 0.024, 0.02)], M["skin"], el, loc=(sx, 0, 0))
    wr = empty(f"Wrist_{sfx}", (sx, 0.0, 0.865), el)
    ellipsoid(f"Palm_{sfx}", (sx, -0.005, 0.83), (0.022, 0.040, 0.045), M["skin"], wr)
    for k in range(4):
        fy = -0.032 + k * 0.021
        L = 0.07 - abs(k - 1.2) * 0.008
        lathe(f"Finger_{sfx}_{k}", [(0.79, 0.0085, 0.0085), (0.79 - L * 0.5, 0.0078, 0.0078), (0.79 - L, 0.0065, 0.0065)], M["skin"], wr,
              loc=(sx, fy + 0.012, 0), seg=10, cap_bot=True)
    lathe(f"Thumb_{sfx}", [(0.85, 0.01, 0.01), (0.80, 0.009, 0.009), (0.78, 0.008, 0.008)], M["skin"], wr, loc=(sx - side * 0.012, -0.04, 0), seg=10, cap_bot=True)
    return wr


arm(1)
wr_r = arm(-1)

# --- legs
def leg(side):
    sfx = "L" if side > 0 else "R"
    lx = side * 0.088
    hp = empty(f"Hip_{sfx}", (lx, 0, 0.86), hips)
    lathe(f"Thigh_{sfx}", [(0.90, 0.078, 0.080), (0.80, 0.074, 0.076), (0.70, 0.066, 0.068), (0.66, 0.062, 0.064)], M["skin"], hp, loc=(lx, 0, 0))
    lathe(f"StockingThigh_{sfx}", [(0.665, 0.064, 0.066), (0.58, 0.058, 0.060), (0.50, 0.048, 0.050), (0.455, 0.044, 0.046)], M["stocking"], hp, loc=(lx, 0, 0))
    lathe(f"StockingLace_{sfx}", [(0.62, 0.0655, 0.0675), (0.69, 0.071, 0.073)], M["lace"], hp, loc=(lx, 0, 0), seg=40, subsurf=0, solidify=0.002)
    kn = empty(f"Knee_{sfx}", (lx, 0, 0.465), hp)
    ellipsoid(f"KneeJ_{sfx}", (lx, -0.004, 0.465), (0.046, 0.048, 0.05), M["stocking"], kn)
    lathe(f"Shin_{sfx}", [(0.47, 0.045, 0.047), (0.38, 0.048, 0.054, 0.006), (0.30, 0.042, 0.046, 0.004), (0.18, 0.031, 0.033), (0.095, 0.026, 0.028)], M["stocking"], kn, loc=(lx, 0, 0))
    an = empty(f"Ankle_{sfx}", (lx, 0, 0.085), kn)
    ellipsoid(f"Shoe_{sfx}", (lx, -0.045, 0.045), (0.043, 0.125, 0.045), M["shoe"], an,
              deform=lambda x, y, z: (x * (1 - 0.25 * max(0, y)), y, max(z, -0.7) * (1 - 0.35 * max(0, -y))))
    box_obj(f"Sole_{sfx}", (lx, -0.05, 0.008), (0.085, 0.24, 0.016), M["shoe"], an)
    box_obj(f"Heel_{sfx}", (lx, 0.045, 0.025), (0.06, 0.05, 0.05), M["shoe"], an)
    lathe(f"Strap_{sfx}", [(0.065, 0.046, 0.03), (0.075, 0.046, 0.03)], M["shoe"], an, loc=(lx, -0.03, 0), seg=24, a0=math.pi * 0.5, a1=math.pi * 1.5, solidify=0.004)
    ellipsoid(f"Buckle_{sfx}", (lx + side * 0.045, -0.03, 0.07), (0.003, 0.009, 0.007), M["brass"], an, subsurf=0)


leg(1)
leg(-1)

# --- tools in the right hand (pivot = right wrist)
grip = (-0.205, -0.01, 0.80)
broom = empty("Tool_Broom", grip, wr_r)
lathe("BroomStick", [(-0.45, 0.013, 0.013), (0.95, 0.013, 0.013)], M["stick"], broom, loc=(grip[0], grip[1], 0), seg=12, cap_top=True, cap_bot=True)
lathe("BroomBind", [(-0.50, 0.03, 0.02), (-0.44, 0.022, 0.018)], M["brass"], broom, loc=(grip[0], grip[1], 0), seg=16)
lathe("BroomHead", [(-0.78, 0.13, 0.05), (-0.62, 0.10, 0.04), (-0.50, 0.03, 0.02)], M["straw"], broom, loc=(grip[0], grip[1], 0), seg=24,
      wave=lambda a, t: 1 + 0.08 * math.sin(a * 40) * (1 - t), cap_bot=True)

duster = empty("Tool_Duster", grip, wr_r)
lathe("DusterHandle", [(0.86, 0.011, 0.011), (0.66, 0.012, 0.012)], M["stick"], duster, loc=(grip[0], grip[1], 0), seg=12, cap_bot=True, cap_top=True)
for k in range(70):
    a = random.uniform(0, TAU); r = random.uniform(0.0, 0.05); z = random.uniform(0.92, 1.12)
    ellipsoid(f"Feather_{k}", (grip[0] + r * math.cos(a), grip[1] + r * math.sin(a), z), (0.035, 0.01, 0.06), M["feather"], duster, seg=8, rings=6, subsurf=0,
              deform=lambda x, y, z, a=a: (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z))

# ====================================================== export + beauty render
bpy.context.view_layer.update()
glb = os.path.join(OUT, "library.glb")
print("Exporting", glb)
bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", export_apply=True, export_lights=False,
                          export_image_format="AUTO", export_extras=False)
print("GLB size: %.1f MB" % (os.path.getsize(glb) / 1e6))

if os.environ.get("NO_RENDER") != "1":
    print("Rendering beauty shot…")
    for i, (p, _) in enumerate(sconces + [((2.1, 1.35, 1.12), None)]):
        ld = bpy.data.lights.new(f"L{i}", "POINT"); ld.energy = 120; ld.color = (1.0, 0.72, 0.42); ld.shadow_soft_size = 0.08
        lo = bpy.data.objects.new(f"L{i}", ld); lo.location = p; scene.collection.objects.link(lo)
    ad = bpy.data.lights.new("Fill", "AREA"); ad.energy = 400; ad.size = 4; ad.color = (1.0, 0.85, 0.7)
    ao = bpy.data.objects.new("Fill", ad); ao.location = (0, 0, RH - 0.3); scene.collection.objects.link(ao)
    world = bpy.data.worlds.new("W"); scene.world = world; world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.02, 0.015, 0.01, 1)
    X.location = (0.6, 4.05, 0)
    X.rotation_euler.z = math.radians(205)
    bpy.data.objects["Shoulder_R"].rotation_euler.x = math.radians(-70)
    bpy.data.objects["Elbow_R"].rotation_euler.x = math.radians(-30)
    bpy.data.objects["Tool_Broom"].hide_render = True
    cd = bpy.data.cameras.new("Cam"); cd.lens = 32
    cam = bpy.data.objects.new("Cam", cd); scene.collection.objects.link(cam)
    cam.location = (-0.9, 2.2, 1.35)
    direction = Vector((0.5, 4.0, 1.05)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    scene.render.engine = "CYCLES"
    scene.cycles.samples = int(os.environ.get("SAMPLES", "48"))
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Punchy"
    except Exception:
        pass
    scene.render.image_settings.file_format = "JPEG"
    scene.render.filepath = os.path.join(OUT, "render.jpg")
    bpy.ops.render.render(write_still=True)
    print("Render saved")
