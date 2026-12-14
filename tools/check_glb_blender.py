"""Background-only import check for the static Ants GLBs, tested on Blender 4.5.

Run from the repository root with no interactive Blender scene open:
    blender --factory-startup --background --disable-autoexec --python-exit-code 1 \
        --python tools/check_glb_blender.py -- models
"""
import json
from pathlib import Path
import struct
import sys

import bpy
import numpy as np


def require(condition, error):
    if not condition:
        raise ValueError(error)


def check_one(path):
    binary = path.read_bytes()
    magic, ver, length, n, kind = struct.unpack_from("<4sIII4s", binary)
    require((magic, ver, length, kind) == (b"glTF", 2, len(binary), b"JSON"), "Bad header")
    doc = json.loads(binary[20:20+n])
    require(doc["buffers"] == [{"byteLength": len(binary)-28-n}] and "images" not in doc,
            "Only single-buffer, self-contained mesh GLBs are supported")

    def data(i, count):
        a = doc["accessors"][i]
        view = doc["bufferViews"][a["bufferView"]]
        dt = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]]
        off = 28 + n + view["byteOffset"]
        return np.frombuffer(binary, dt, count=a["count"]*count, offset=off).reshape(-1, count)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    result = bpy.ops.import_scene.gltf(filepath=str(path), merge_vertices=False, import_shading="NORMALS")
    require("FINISHED" in result, "glTF import failed")
    bpy.context.view_layer.update()
    root = bpy.data.objects.get(doc["nodes"][0]["name"])
    require(root and root.type == "EMPTY" and root.parent is None, "Missing group root")
    require(len(root.children) == len(doc["meshes"]) == len(bpy.data.meshes), "Part count")
    require(not any(img.source == "FILE" for img in bpy.data.images) and
            not bpy.data.libraries and not bpy.data.sounds, "Unexpected media")
    faces = 0
    for item in doc["meshes"]:
        obj = bpy.data.objects.get(item["name"])
        require(obj and obj.parent == root and obj.type == "MESH", item["name"])
        require(np.allclose(np.array(obj.matrix_world), np.eye(4)), "Unexpected part transform")
        mesh = obj.data
        primitive = item["primitives"][0]
        attr = primitive["attributes"]
        points = data(attr["POSITION"], 3)
        tris = data(primitive["indices"], 1).ravel()
        colors = data(attr["COLOR_0"], 4)
        normals = data(attr["NORMAL"], 3)
        require(len(mesh.vertices) == len(points), "Vertex count")
        require(len(mesh.loops) == 3*len(mesh.polygons) == len(tris), "Triangle count")
        require(mesh.has_custom_normals and len(mesh.color_attributes) == 1, "Missing attributes")
        require(len(mesh.materials) == 1 and mesh.materials[0].use_nodes, "Missing shading")
        coords = np.empty(points.shape, np.float32)
        mesh.vertices.foreach_get("co", coords.ravel())
        require(np.allclose(coords, points[:, [0, 2, 1]] * [1, -1, 1], atol=2e-6), "Orientation or bounds")
        order = np.empty(len(mesh.loops), np.int32)
        mesh.loops.foreach_get("vertex_index", order)
        require(np.array_equal(order, tris), "Winding or vertex indices")
        layer = mesh.color_attributes[0]
        rgb = np.empty((len(layer.data), 4), np.float32)
        layer.data.foreach_get("color", rgb.ravel())
        reference = colors.astype(np.float32) / np.iinfo(colors.dtype).max
        if layer.domain == "CORNER":
            reference = reference[order]
        # The Blender 4.5 importer stores colours as sRGB bytes.
        require(np.abs(rgb - reference).max() < .006, "Color conversion")
        corner = np.empty((len(mesh.corner_normals), 3), np.float32)
        mesh.corner_normals.foreach_get("vector", corner.ravel())
        require(np.isfinite(corner).all() and len(corner) == len(order), "Invalid normals")
        reference = (normals[:, [0, 2, 1]] * [1, -1, 1])[order]
        agreement = np.sum(corner * reference, axis=1)
        require(np.all(np.linalg.norm(corner, axis=1) > .999), f"Lost corner normals on {obj.name}")
        require(np.mean(agreement) > .999, "Normal direction")
        faces += len(mesh.polygons)
    print("PASS", path.name, "parts", len(doc["meshes"]), "triangles", faces, flush=True)
    return faces


if __name__ == "__main__":
    if not bpy.app.background:
        raise RuntimeError("This test resets the Blender document. Use --background.")
    folder = Path(sys.argv[sys.argv.index("--")+1]).resolve()
    files = sorted(folder.glob("*.glb"))
    require(bool(files), "No GLB files found")
    total = 0
    errors = []
    for path in files:
        try:
            total += check_one(path)
        except Exception as error:
            errors.append(f"{path.name}: {error}")
    require(not errors, "\n".join(errors))
    print("Blender", bpy.app.version_string, "|", len(files), "files |", total, "triangles")
