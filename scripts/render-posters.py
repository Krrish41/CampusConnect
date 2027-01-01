"""Models the things on the event posters and renders each one in 15 directions.

    python scripts/render-posters.py <folder for the frames> [names ...] [--samples 96] [--only-middle]

Needs Python 3.13 with `bpy` and `pillow`. The frames are put together to src/posters/<name>.webp, five across and
three down, from the left view to the right view. src/Poster.jsx shows one of them at a time. The middle view is also
saved alone as src/posters/<name>-still.webp.
"""
import argparse
import math
import pathlib

import bpy
from mathutils import Vector
from PIL import Image, ImageChops

SIZE = 640
ACROSS, DOWN = 5, 3
VIEWS = ACROSS * DOWN
SWING = math.radians(34)
OUT = pathlib.Path(__file__).resolve().parent.parent / "src" / "posters"

COLOURS = {
    "green": "#12332c", "deep": "#0b221d", "cream": "#fbf4e2", "coral": "#ff6a4a", "butter": "#ffc928",
    "sky": "#5fb2ff", "pink": "#ff86b6", "mint": "#57d79a", "orange": "#ff9420", "steel": "#9aa8a4",
}


def linear(code):
    parts = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts] + [1]


def material(name):
    """The colour name, or the colour name and how it shines: "sky glow", "steel metal", "deep glass"."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    colour, _, kind = name.partition(" ")
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    shader = next(n for n in made.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = linear(COLOURS[colour])
    shader.inputs["Roughness"].default_value = {"metal": 0.28, "glass": 0.05}.get(kind, 0.34)
    shader.inputs["Metallic"].default_value = 1 if kind == "metal" else 0
    shader.inputs["Coat Weight"].default_value = 0 if kind == "metal" else 0.35
    shader.inputs["Coat Roughness"].default_value = 0.12
    if kind == "glow":
        shader.inputs["Emission Color"].default_value = linear(COLOURS[colour])
        shader.inputs["Emission Strength"].default_value = 1.1
    return made


ROOT = None


def finish(colour, at, turn, bevel=0.0, smooth=True):
    thing = bpy.context.object
    thing.location, thing.rotation_euler = at, [math.radians(a) for a in turn]
    thing.data.materials.append(material(colour))
    if bevel:
        edge = thing.modifiers.new("edge", "BEVEL")
        edge.width, edge.segments, edge.limit_method = bevel, 5, "ANGLE"
    if smooth:
        for face in thing.data.polygons:
            face.use_smooth = True
        if bevel:
            thing.modifiers.new("normals", "WEIGHTED_NORMAL").keep_sharp = True
    thing.parent = ROOT
    return thing


def box(size, at, colour, turn=(0, 0, 0), bevel=0.05, top=1.0):
    bpy.ops.mesh.primitive_cube_add(size=1)
    thing = bpy.context.object
    for point in thing.data.vertices:
        narrow = top if point.co.z > 0 else 1
        point.co = (point.co.x * size[0] * narrow, point.co.y * size[1] * narrow, point.co.z * size[2])
    return finish(colour, at, turn, bevel)


def rod(radius, length, at, colour, turn=(0, 0, 0), bevel=0.03, end=None):
    bpy.ops.mesh.primitive_cone_add(vertices=96, radius1=radius, radius2=radius if end is None else end, depth=length)
    return finish(colour, at, turn, bevel)


def ball(radius, at, colour, squash=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=radius)
    thing = finish(colour, at, (0, 0, 0))
    thing.scale = squash
    return thing


def ring(radius, thick, at, colour, turn=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_segments=96, minor_segments=20, major_radius=radius, minor_radius=thick)
    return finish(colour, at, turn)


def stick(a, b, radius, colour):
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=radius, depth=(b - a).length)
    thing = finish(colour, (a + b) / 2, (0, 0, 0), min(radius * 0.6, 0.02))
    thing.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler()
    return thing


# Every thing stands on z = 0, looks towards -y and is about 2 units wide.

def laptop():
    box((1.9, 1.25, 0.1), (0, -0.1, 0.05), "cream", bevel=0.045)
    for row in range(4):
        for key in range(11):
            box((0.13, 0.13, 0.05), (-0.79 + key * 0.158, 0.3 - row * 0.158, 0.115), "green" if (row, key) != (1, 10) else "coral", bevel=0.02)
    box((0.62, 0.3, 0.012), (0, -0.5, 0.105), "steel", bevel=0.005)
    lid = lambda x, z, lift=0.0: (x, 0.58 + z * 0.26 - lift * 0.966, 0.1 + z * 0.966 - lift * 0.26)
    box((1.9, 0.08, 1.28), lid(0, 0.64), "cream", (-15, 0, 0), 0.04)
    box((1.74, 0.02, 1.12), lid(0, 0.65, 0.045), "deep", (-15, 0, 0), 0.008)
    # Branches that leave the main line and come back, as in a shared repository.
    dots = {"a": (-0.65, 0.35), "b": (-0.2, 0.35), "c": (0.25, 0.35), "d": (0.68, 0.35), "e": (-0.02, 0.68), "f": (0.42, 0.68), "g": (0.1, 0.99)}
    where = {key: lid(x, z, 0.07) for key, (x, z) in dots.items()}
    for a, b, colour in [("a", "b", "cream"), ("b", "c", "cream"), ("c", "d", "cream"), ("b", "e", "mint"), ("e", "f", "mint"), ("f", "d", "mint"), ("e", "g", "coral"), ("g", "f", "coral")]:
        stick(where[a], where[b], 0.022, f"{colour} glow")
    for key, colour in zip("abcdefg", ["cream", "cream", "cream", "butter", "mint", "mint", "coral"]):
        ball(0.066, where[key], f"{colour} glow")


def robot():
    box((1.0, 0.72, 0.78), (0, 0, 0.72), "cream", bevel=0.14)
    box((0.62, 0.04, 0.36), (0, -0.37, 0.74), "green", bevel=0.05)
    for i, colour in enumerate(["butter", "mint", "sky"]):
        ball(0.06, (-0.17 + i * 0.17, -0.4, 0.74), f"{colour} glow")
    rod(0.17, 0.14, (0, 0, 1.16), "steel metal")
    box((1.24, 0.86, 0.72), (0, 0, 1.58), "green", bevel=0.17)
    box((1.0, 0.06, 0.46), (0, -0.42, 1.58), "deep glass", bevel=0.1)
    for side in (-1, 1):
        ball(0.105, (side * 0.24, -0.45, 1.6), "butter glow", (1, 0.4, 1.25))
        rod(0.13, 0.12, (side * 0.66, 0, 1.58), "butter", (0, 90, 0))
        ball(0.17, (side * 0.6, 0, 0.95), "green")
        ring(0.14, 0.045, (side * 0.8, -0.34, 0.5), "butter", (90, 0, side * 30))
        stick((side * 0.63, 0, 0.93), (side * 0.78, -0.16, 0.66), 0.085, "steel metal")
        box((0.34, 0.5, 0.2), (side * 0.27, -0.04, 0.1), "green", bevel=0.08)
        rod(0.1, 0.24, (side * 0.27, 0, 0.27), "steel metal")
    stick((0, 0, 1.9), (0, 0, 2.18), 0.03, "steel metal")
    ball(0.1, (0, 0, 2.23), "butter glow")


def camera():
    box((1.95, 0.72, 1.12), (0, 0, 0.56), "green", bevel=0.12)
    box((1.97, 0.74, 0.3), (0, 0, 1.03), "cream", bevel=0.1)
    box((0.66, 0.6, 0.3), (0, 0, 1.28), "cream", bevel=0.1, top=0.86)
    box((0.42, 0.04, 0.17), (0, -0.3, 1.28), "deep glass", bevel=0.03)
    rod(0.53, 0.3, (0, -0.48, 0.56), "steel metal", (90, 0, 0))
    rod(0.48, 0.34, (0, -0.64, 0.56), "deep", (90, 0, 0), 0.05)
    ring(0.43, 0.045, (0, -0.82, 0.56), "coral", (90, 0, 0))
    for radius, colour, deep in [(0.36, "deep glass", 0.8), (0.24, "sky glass", 0.84), (0.13, "deep glass", 0.88)]:
        ball(radius, (0, -deep, 0.56), colour, (1, 0.24, 1))
    ball(0.05, (-0.12, -0.91, 0.69), "cream glow", (1, 0.4, 1))
    rod(0.17, 0.13, (0.68, 0, 1.24), "coral")
    rod(0.2, 0.12, (-0.66, 0, 1.23), "steel metal")
    box((0.3, 0.04, 0.18), (0.68, -0.37, 1.03), "butter glow", bevel=0.03)
    box((0.5, 0.05, 0.6), (-0.72, -0.35, 0.46), "deep", bevel=0.02)


def scales():
    rod(0.62, 0.14, (0, 0, 0.07), "green", bevel=0.05)
    rod(0.44, 0.1, (0, 0, 0.18), "butter", bevel=0.04)
    stick((0, 0, 0.2), (0, 0, 1.92), 0.06, "green")
    ball(0.13, (0, 0, 1.96), "butter")
    tilt = 0.17
    for side in (-1, 1):
        end = (side * 0.9, 0, 1.86 - side * tilt)
        stick((0, 0, 1.86), end, 0.045, "butter")
        ball(0.075, end, "butter")
        low = end[2] - 0.86
        for turn in range(3):
            a = math.radians(90 + turn * 120)
            stick(end, (end[0] + 0.42 * math.cos(a), 0.42 * math.sin(a), low), 0.011, "steel metal")
        rod(0.26, 0.15, (end[0], 0, low - 0.06), "cream", bevel=0.04, end=0.48)
    left, right = (-0.9, 1.86 + tilt - 0.86), (0.9, 1.86 - tilt - 0.86)
    # A chip on one side, a heart on the other.
    box((0.44, 0.44, 0.12), (left[0], 0, left[1] + 0.2), "deep", (62, 0, 12), 0.03)
    box((0.24, 0.24, 0.14), (left[0], 0, left[1] + 0.2), "mint glow", (62, 0, 12), 0.02)
    for side in (-1, 1):
        ball(0.17, (right[0] + side * 0.115, 0, right[1] + 0.33), "coral", (1, 0.72, 1))
    box((0.3, 0.24, 0.3), (right[0], 0, right[1] + 0.245), "coral", (0, 45, 0), 0.06)


def keycaps():
    for x, lift, turn, colour, glyph in [(-0.78, 0.0, 7, "green", "less"), (0, 0.34, -4, "butter", "slash"), (0.8, 0.0, -9, "cream", "more")]:
        ink = "cream" if colour == "green" else "green"
        before = set(bpy.data.objects)
        box((0.84, 0.84, 0.56), (0, 0, 0.28), colour, bevel=0.11, top=0.78)
        line = {"less": [((0.13, 0.2), (-0.14, 0)), ((-0.14, 0), (0.13, -0.2))], "more": [((-0.13, 0.2), (0.14, 0)), ((0.14, 0), (-0.13, -0.2))],
                "slash": [((0.1, 0.22), (-0.1, -0.22))]}[glyph]
        for a, b in line:
            stick((*a, 0.575), (*b, 0.575), 0.036, ink)
            for end in (a, b):
                ball(0.036, (*end, 0.575), ink)
        holder = bpy.data.objects.new("key", None)
        bpy.context.scene.collection.objects.link(holder)
        for part in set(bpy.data.objects) - before - {holder}:
            part.parent = holder
        holder.parent, holder.location = ROOT, (x, 0, 0.42 + lift)
        holder.rotation_euler = (math.radians(52), math.radians(turn), 0)


def database():
    for z, at, turn, colour in [(0.3, (0, 0), (0, 0, 0), "green"), (0.93, (0.13, -0.05), (0, 4, 0), "cream"), (1.62, (-0.16, 0.04), (0, -13, 0), "green")]:
        before = set(bpy.data.objects)
        rod(0.86, 0.5, (0, 0, 0), colour, bevel=0.08)
        ring(0.862, 0.022, (0, 0, -0.1), "butter" if colour == "green" else "coral")
        for i, lamp in enumerate(["mint", "mint", "coral" if z > 1.5 else "mint"]):
            a = math.radians(-106 + i * 13)
            ball(0.045, (0.86 * math.cos(a), 0.86 * math.sin(a), 0.07), f"{lamp} glow")
        holder = bpy.data.objects.new("disk", None)
        bpy.context.scene.collection.objects.link(holder)
        for part in set(bpy.data.objects) - before - {holder}:
            part.parent = holder
        holder.parent, holder.location, holder.rotation_euler = ROOT, (*at, z), [math.radians(a) for a in turn]
    # Two rows that got lost
    box((0.3, 0.2, 0.1), (0.95, -0.55, 0.05), "butter", (0, 0, 24), 0.025)
    box((0.3, 0.2, 0.1), (1.05, -0.1, 0.05), "coral", (0, 0, -38), 0.025)


def joystick():
    box((1.9, 1.3, 0.56), (0, 0, 0.3), "green", bevel=0.13, top=0.93)
    box((1.62, 1.04, 0.05), (0, 0, 0.59), "cream", bevel=0.02)
    rod(0.28, 0.06, (-0.38, 0.02, 0.63), "deep")
    ring(0.15, 0.05, (-0.38, 0.02, 0.68), "steel metal")
    stick((-0.38, 0.02, 0.62), (-0.2, -0.06, 1.42), 0.065, "steel metal")
    ball(0.28, (-0.18, -0.07, 1.52), "coral")
    for x, y, colour in [(0.28, -0.18, "butter"), (0.62, -0.02, "sky"), (0.3, 0.2, "mint")]:
        rod(0.165, 0.05, (x, y, 0.63), "deep")
        rod(0.13, 0.12, (x, y, 0.68), colour, bevel=0.04)
    for x in (-0.55, 0.55):
        rod(0.07, 0.03, (x, -0.66, 0.28), "butter", (88, 0, 0))


def megaphone():
    ROOT.delta_rotation_euler = (0, 0, math.radians(-52))

    def at(x, z):
        return (x, 0, 0.98 + z + x * 0.2)
    lean = (0, 90 - 11.3, 0)
    rod(0.24, 1.15, at(0.12, 0), "cream", lean, 0.01, 0.78)
    rod(0.785, 0.07, at(0.72, 0), "coral", lean, 0.03)
    rod(0.7, 0.02, at(0.765, 0), "deep", lean, 0.005)
    ball(0.2, at(0.72, 0), "butter", (1, 1, 1))
    rod(0.25, 0.42, at(-0.62, 0), "green", lean, 0.04)
    rod(0.17, 0.12, at(-0.88, 0), "coral", lean, 0.03)
    box((0.22, 0.2, 0.62), at(-0.5, -0.5), "green", (0, -12, 0), 0.07)
    box((0.1, 0.1, 0.16), at(-0.33, -0.34), "butter", (0, -12, 0), 0.03)


def drum():
    rod(0.82, 0.95, (0, 0, 0.55), "coral", bevel=0.02)
    for z in (0.1, 1.0):
        ring(0.84, 0.075, (0, 0, z), "green")
    rod(0.79, 0.04, (0, 0, 1.03), "cream", bevel=0.01)
    steps = 12
    for i in range(steps):
        low, high = (math.radians(360 / steps * (i + d) - 90) for d in (0, 0.5))
        after = math.radians(360 / steps * (i + 1) - 90)
        for a, b in ((low, high), (after, high)):
            stick((0.86 * math.cos(a), 0.86 * math.sin(a), 0.14), (0.86 * math.cos(b), 0.86 * math.sin(b), 0.96), 0.022, "cream")
    for side in (-1, 1):
        stick((side * 0.95, -0.35, 1.72), (side * 0.12, 0.02 * side - 0.08, 1.14), 0.045, "butter")
        ball(0.1, (side * 0.1, 0.02 * side - 0.08, 1.16), "green")


def ball_game():
    ball(0.92, (0, 0, 0.92), "coral")
    for turn in [(0, 0, 0), (90, 0, 0), (90, 0, 90)]:
        ring(0.915, 0.022, (0, 0, 0.92), "deep", turn)
    for side in (-1, 1):
        ring(0.66, 0.022, (side * 0.64, 0, 0.92), "deep", (0, 90, 0))


THINGS = {"laptop": laptop, "robot": robot, "camera": camera, "scales": scales, "keycaps": keycaps, "database": database,
          "joystick": joystick, "megaphone": megaphone, "drum": drum, "ball": ball_game}


def light(size, at, power, colour=(1, 1, 1)):
    data = bpy.data.lights.new("light", "AREA")
    data.size, data.energy, data.color = size, power, colour
    lamp = bpy.data.objects.new("light", data)
    lamp.location = at
    lamp.rotation_euler = (Vector((0, 0, 0.9)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(lamp)


def stage(samples):
    """An empty scene with light, a camera and a floor that only shows shadows."""
    global ROOT
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    graphics = bpy.context.preferences.addons["cycles"].preferences
    graphics.compute_device_type = "OPTIX"
    graphics.refresh_devices()
    for device in graphics.devices:
        device.use = device.type == "OPTIX"
    scene.cycles.device = "GPU"
    scene.cycles.samples, scene.cycles.use_denoising = samples, True
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.film_transparent = True
    scene.render.use_persistent_data = True
    scene.render.image_settings.file_format, scene.render.image_settings.color_mode = "PNG", "RGBA"
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("world")
    world.use_nodes = True
    next(n for n in world.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (1, 1, 1, 1)
    next(n for n in world.node_tree.nodes if n.type == "BACKGROUND").inputs[1].default_value = 0.42
    scene.world = world
    light(2.4, (-3.2, -3.4, 4.6), 300, (1, 0.97, 0.92))
    light(3.5, (4.2, -2.4, 2.2), 75, (0.9, 0.96, 1))
    light(2.0, (1.5, 3.6, 4.0), 190)
    bpy.ops.mesh.primitive_plane_add(size=14)
    bpy.context.object.is_shadow_catcher = True
    lens = bpy.data.cameras.new("camera")
    lens.lens = 62
    eye = bpy.data.objects.new("camera", lens)
    eye.location = (0, -6.0, 2.75)
    eye.rotation_euler = (Vector((0, 0, 0.93)) - eye.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(eye)
    scene.camera = eye
    ROOT = bpy.data.objects.new("thing", None)
    scene.collection.objects.link(ROOT)
    return scene


def soft_edge():
    """Lets the shadow end before the picture does."""
    ramp = lambda i: int(255 * max(0, min(1, min(i, SIZE - 1 - i) / (SIZE * 0.1))) ** 1.5)
    line = Image.new("L", (SIZE, 1))
    line.putdata([ramp(i) for i in range(SIZE)])
    across = line.resize((SIZE, SIZE))
    return ImageChops.multiply(across, across.transpose(Image.Transpose.ROTATE_90))


def still(name):
    with Image.open(OUT / f"{name}.webp") as sheet:
        left, top = VIEWS // 2 % ACROSS * SIZE, VIEWS // 2 // ACROSS * SIZE
        sheet.crop((left, top, left + SIZE, top + SIZE)).save(OUT / f"{name}-still.webp", quality=80, method=6, alpha_quality=85)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("frames", type=pathlib.Path)
    parser.add_argument("names", nargs="*", default=list(THINGS))
    parser.add_argument("--samples", type=int, default=96)
    parser.add_argument("--only-middle", action="store_true")
    options = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    edge = soft_edge()
    for name in options.names:
        scene = stage(options.samples)
        THINGS[name]()
        sheet = Image.new("RGBA", (SIZE * ACROSS, SIZE * DOWN))
        for view in [VIEWS // 2] if options.only_middle else range(VIEWS):
            ROOT.rotation_euler = (0, 0, SWING * (view / (VIEWS - 1) * 2 - 1))
            path = options.frames / f"{name}-{view:02}.png"
            scene.render.filepath = str(path)
            bpy.ops.render.render(write_still=True)
            with Image.open(path) as picture:
                picture.putalpha(ImageChops.multiply(picture.getchannel("A"), edge))
                sheet.paste(picture, (view % ACROSS * SIZE, view // ACROSS * SIZE))
        if not options.only_middle:
            sheet.save(OUT / f"{name}.webp", quality=80, method=6, alpha_quality=85)
            still(name)
            print(name, (OUT / f"{name}.webp").stat().st_size // 1000, "KB")


main()
