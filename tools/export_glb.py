"""Export static, self-contained glTF 2.0 models from local viewer packets.

From the repository root, with Python 3.10+ and NumPy 1.24+:
    python tools/export_glb.py viewer/models models
    python tools/export_glb.py viewer/models models --verify-only

One GLB per input. Coordinates use the viewer's normalized scale, not an
absolute real-world scale. Each named part is a separate child mesh. Motion
studies are frozen at their packet's reference frame. No JS is evaluated.
"""
import argparse
import base64
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
import struct

import numpy as np

HEADER = struct.Struct("<4sII")
CHUNK = struct.Struct("<I4s")
QUANT = 32746
ARRAY, INDEX = 34962, 34963
U8, U16, U32, F32 = 5121, 5123, 5125, 5126
TYPES = {U8: "u1", U16: "<u2", U32: "<u4", F32: "<f4"}
WIDTH = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}
SRGB = np.arange(256, dtype=np.float64) / 255
LINEAR = np.where(SRGB <= .04045, SRGB / 12.92, ((SRGB + .055) / 1.055) ** 2.4)


def check(ok, message):
    if not ok:
        raise ValueError(message)


def read_packet(file):
    raw = file.read_text(encoding="utf-8").strip()
    prefix = "window.geometryPacket("
    check(raw.startswith(prefix) and raw.endswith(");"), f"Unknown packet wrapper: {file.name}")
    rec = json.loads(raw[len(prefix):-2])
    check(re.fullmatch(r"[a-z0-9_-]+", rec["id"]) and rec["id"] == file.stem, "Invalid asset id")
    check(re.fullmatch(r"P[0-9]{2}[a-z]?", rec["project"]), "Invalid project id")
    check(type(rec["frame"]) is int and rec["frame"] >= 0, "Invalid frame")
    check(rec["parts"] and len(rec["parts"]) <= 1024, "Invalid part list")
    for label in [rec["name"], *(p["label"] for p in rec["parts"])]:
        check(isinstance(label, str) and label and not re.search(r"[\x00-\x1f/\\:]", label), "Invalid label")
    return rec


def unpack(rec):
    # Each part stores signed XYZ, three vertex indices and one sRGB triplet per face.
    payload = base64.b64decode(rec["raw"], validate=True)
    with gzip.GzipFile(fileobj=io.BytesIO(payload)) as stream:
        def array(n, dtype):
            size = n * 3 * np.dtype(dtype).itemsize
            data = stream.read(size)
            check(len(data) == size, "Truncated stream")
            return np.frombuffer(data, dtype=dtype).reshape(n, 3)

        for part in rec["parts"]:
            n, m = part["nv"], part["nt"]
            check(type(n) is int and 0 < n <= 2_000_000, "Invalid vertex count")
            check(type(m) is int and 0 < m <= 4_000_000, "Invalid triangle count")
            xyz = array(n, "<i2").astype(np.int64)
            faces = array(m, "<u2" if n < 65536 else "<u4")
            colors = array(m, "u1")
            check(faces.max() < n, "Invalid source index")
            # Blender Z-up -> glTF Y-up. This is a rotation, so keep the winding.
            yield part, xyz[:, [0, 2, 1]] * [1, 1, -1], faces, colors
        check(not stream.read(1), "Trailing geometry bytes")


def unit(vectors):
    length = np.linalg.norm(vectors, axis=1, keepdims=True)
    check(length.min() > 0, "Zero normal")
    return (vectors / length).astype("<f4")


def split_flat_faces(faces, normals, rgb):
    # At a crease or a colour boundary one position needs two glTF vertices.
    # Retain shared indices in coplanar patches, without welding separate parts.
    key = np.empty(len(faces) * 3, dtype=[("v", "<u4"), ("n", "<f4", 3), ("rgb", "u1", 3)])
    key["v"] = faces.ravel()
    key["n"].reshape(-1, 3, 3)[:] = normals[:, None, :]
    key["rgb"].reshape(-1, 3, 3)[:] = rgb[:, None, :]
    _, first, inverse = np.unique(key.view(f"V{key.itemsize}"), return_index=True, return_inverse=True)
    return key["v"][first], first // 3, inverse.reshape(-1, 3)


def convert(rec, part, xyz, faces, rgb):
    # Work in grid coordinates to identify exact zero-area triangles after
    # quantization, without imposing an arbitrary threshold on small details.
    q = xyz[faces]
    cross = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
    keep = cross.any(axis=1)
    check(np.any(keep), "The part contains no triangles with area")
    smooth = rec["category"] in ("人物", "天体") and rec["id"] != "pass"
    animated = bool(rec.get("motion"))
    if smooth:
        # Use area-weighted normals and the original viewer's colour rule.
        referenced, indices = np.unique(faces[keep].ravel(), return_inverse=True)
        indices = indices.reshape(-1, 3)
        normal = np.zeros(xyz.shape, dtype=np.float64)
        for axis in range(3):
            np.add.at(normal, faces[:, axis], cross)
        normal = normal[referenced]
        if not normal.any(axis=1).all():
            fallback = np.zeros(len(referenced), dtype=np.int64)
            np.maximum.at(fallback, indices.ravel(), np.repeat(np.arange(len(indices)), 3))
            zero = ~normal.any(axis=1)
            normal[zero] = cross[keep][fallback[zero]]
        normal = unit(normal)
        if animated:
            summed = np.zeros(xyz.shape, dtype=np.float64)
            for axis in range(3):
                np.add.at(summed, faces[:, axis], LINEAR[rgb])
            count = np.bincount(faces.ravel(), minlength=len(xyz))
            color = summed[referenced] / count[referenced, None]
        else:
            last = np.zeros(len(xyz), dtype=np.int64)
            np.maximum.at(last, faces.ravel(), np.repeat(np.arange(len(faces)), 3))
            color = LINEAR[rgb[last[referenced]]]
    else:
        flat = unit(cross[keep])
        referenced, face_id, indices = split_flat_faces(faces[keep], flat, rgb[keep])
        normal = flat[face_id]
        color = LINEAR[rgb[keep][face_id]]

    # Match normalized byte colours for static parts. Motion studies carry
    # averaged skin tones, so use 16-bit vertex colours for those two models.
    color_type = U16 if animated else U8
    full = 65535 if animated else 255
    rgba = np.full((len(color), 4), full, dtype=TYPES[color_type])
    rgba[:, :3] = np.floor(color * full + 0.5)
    pos = (xyz[referenced] / QUANT).astype("<f4")
    # Blender 4.5's split-normal encoding can collapse at thin beam tips,
    # small facial details and folded badge seams. Give these components
    # independent corner records with identical attributes. Leave entire
    # facial surfaces indexed so they remain convenient to edit.
    if ((rec["id"] == "aurora" and part["label"] != "极冠曲面") or
            (rec["id"] == "knit" and part["label"] == "身份证件")):
        take = indices.ravel()
        indices = np.arange(len(take)).reshape(-1, 3)
        pos, normal, rgba = pos[take], normal[take], rgba[take]
    elif rec["id"] in ("knit", "pilot") and part["label"] == "五官与表情":
        # Split complete connected islands, never part of a smooth surface.
        parent = np.arange(len(pos))
        while True:
            old = parent.copy()
            root = parent[indices].min(axis=1)
            for axis in range(3):
                np.minimum.at(parent, indices[:, axis], root)
            parent = parent[parent]
            if np.array_equal(old, parent):
                break
        small = np.bincount(parent)[parent] <= 512
        corner = indices.ravel()
        keys = np.where(small[corner], np.arange(len(corner)) + len(pos), corner)
        _, first, inverse = np.unique(keys, return_index=True, return_inverse=True)
        take = corner[first]
        pos, normal, rgba = pos[take], normal[take], rgba[take]
        indices = inverse.reshape(-1, 3)
    # glTF reserves the maximal integer of each unsigned index type.
    index_type = U16 if len(pos) < 65536 else U32
    return pos, normal, rgba, indices.astype(TYPES[index_type]), color_type, index_type


def surface(rec, label):
    metallic, roughness = (.014, .74) if rec.get("motion") else (.167, .625)
    if rec["id"] == "blink" and label == "眼球与视线":
        metallic, roughness = 0, .205
    mat = {"doubleSided": True,
           "pbrMetallicRoughness": {"metallicFactor": metallic, "roughnessFactor": roughness}}
    if rec["id"] == "aurora":
        intensity = .009 if label == "极冠曲面" else .031
        mat["emissiveFactor"] = (LINEAR[[87, 217, 249]] * intensity).tolist()
    return mat


def pad(data, char=b"\0"):
    return data + char * (-len(data) % 4)


def encode(rec):
    name = rec["name"]
    doc = {
        "asset": {"version": "2.0", "generator": "Ants · Portable geometry exporter"},
        "scene": 0, "scenes": [{"name": name, "nodes": [0]}],
        "nodes": [{"name": name, "children": [], "extras": {
            "assetId": rec["id"], "sourceScene": rec["project"],
            "referenceFrame": rec["frame"], "scaleConvention": "normalized viewer units"}}],
        "meshes": [], "materials": [], "accessors": [], "bufferViews": []
    }
    binary = bytearray()

    def store(values, typ, component, target=ARRAY, normalized=False, bounds=False):
        offset = len(binary)
        data = values.tobytes(order="C")
        doc["bufferViews"].append({"buffer": 0, "byteOffset": offset,
                                   "byteLength": len(data), "target": target})
        binary.extend(pad(data))
        accessor = {"bufferView": len(doc["bufferViews"]) - 1,
                    "componentType": component, "count": values.size // WIDTH[typ], "type": typ}
        if normalized:
            accessor["normalized"] = True
        if bounds:
            accessor.update(min=values.min(axis=0).tolist(), max=values.max(axis=0).tolist())
        doc["accessors"].append(accessor)
        return len(doc["accessors"]) - 1

    for part, xyz, faces, rgb in unpack(rec):
        pos, normal, color, indices, c_type, i_type = convert(rec, part, xyz, faces, rgb)
        material = surface(rec, part["label"])
        if material not in doc["materials"]:
            doc["materials"].append(material)
        primitive = {
            "attributes": {"POSITION": store(pos, "VEC3", F32, bounds=True),
                           "NORMAL": store(normal, "VEC3", F32),
                           "COLOR_0": store(color, "VEC4", c_type, normalized=True)},
            "indices": store(indices, "SCALAR", i_type, INDEX),
            "material": doc["materials"].index(material), "mode": 4
        }
        doc["nodes"][0]["children"].append(len(doc["nodes"]))
        doc["nodes"].append({"name": part["label"], "mesh": len(doc["meshes"])})
        doc["meshes"].append({"name": part["label"], "primitives": [primitive]})
    doc["buffers"] = [{"byteLength": len(binary)}]
    meta = pad(json.dumps(doc, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode(), b" ")
    length = HEADER.size + 2 * CHUNK.size + len(meta) + len(binary)
    return b"".join((HEADER.pack(b"glTF", 2, length), CHUNK.pack(len(meta), b"JSON"),
                     meta, CHUNK.pack(len(binary), b"BIN\0"), binary))

def validate(data, rec):
    """Read back both GLB chunks and compare every triangle with its source."""
    file = io.BytesIO(data)
    check(HEADER.unpack(file.read(HEADER.size)) == (b"glTF", 2, len(data)), "Invalid GLB header")

    def chunk(tag):
        size, name = CHUNK.unpack(file.read(CHUNK.size))
        payload = file.read(size)
        check(name == tag and len(payload) == size and not size % 4, "Invalid GLB chunk")
        return payload

    doc = json.loads(chunk(b"JSON"))
    binary = chunk(b"BIN\0")
    check(not file.read(1), "Extra GLB chunk")
    check(doc["buffers"] == [{"byteLength": len(binary)}], "Unexpected buffer reference")
    check(doc["asset"]["version"] == "2.0" and doc["scene"] == 0, "Unexpected glTF version")
    check(not {"images", "textures", "animations", "extensions", "cameras"}.intersection(doc),
          "Unexpected non-mesh data")
    parts = len(rec["parts"])
    check(doc["scenes"][0]["nodes"] == [0] and doc["nodes"][0]["name"] == rec["name"], "Invalid root")
    check(doc["nodes"][0]["children"] == list(range(1, parts+1)), "Invalid part hierarchy")
    check(len(doc["meshes"]) == parts == len(doc["nodes"]) - 1, "Part count differs")
    check(len(doc["accessors"]) == len(doc["bufferViews"]) == 4 * parts, "Invalid stream count")

    def read(i, shape, allowed, target=ARRAY):
        a = doc["accessors"][i]
        v = doc["bufferViews"][a["bufferView"]]
        offset, length = v["byteOffset"], v["byteLength"]
        check(v["target"] == target and v["buffer"] == 0, "Invalid buffer view")
        check(0 <= offset < offset + length <= len(binary) and not offset % 4, "Invalid byte range")
        check(a["type"] == shape and a["componentType"] in allowed, "Incorrect attribute type")
        values = np.frombuffer(binary, dtype=TYPES[a["componentType"]], count=a["count"] * WIDTH[shape],
                               offset=offset).reshape(a["count"], WIDTH[shape])
        check(values.nbytes == length and np.isfinite(values).all(), "Invalid attribute stream")
        return values

    nverts = nfaces = removed = 0
    low, high = [], []
    for i, (part, xyz, faces, rgb) in enumerate(unpack(rec)):
        node, mesh = doc["nodes"][i+1], doc["meshes"][i]
        check(node == {"name": part["label"], "mesh": i} and mesh["name"] == part["label"], "Wrong part")
        prim, = mesh["primitives"]
        check(prim["mode"] == 4 and doc["materials"][prim["material"]] == surface(rec, part["label"]),
              "Incorrect material or mode")
        attr = prim["attributes"]
        pos = read(attr["POSITION"], "VEC3", [F32])
        normal = read(attr["NORMAL"], "VEC3", [F32])
        color = read(attr["COLOR_0"], "VEC4", [U8, U16])
        idx = read(prim["indices"], "SCALAR", [U16, U32], INDEX).reshape(-1, 3)
        bounds = doc["accessors"][attr["POSITION"]]
        check(np.array_equal(pos.min(axis=0), bounds["min"]) and np.array_equal(pos.max(axis=0), bounds["max"]),
              "Invalid position bounds")
        check(pos.shape == normal.shape and len(pos) == len(color), "Vertex attributes differ")
        check(int(idx.max()) < min(len(pos), np.iinfo(idx.dtype).max), "Index out of range")
        check(np.max(np.abs(np.linalg.norm(normal, axis=1) - 1)) < 2e-6, "Non-unit normals")
        check(doc["accessors"][attr["COLOR_0"]]["normalized"] and
              (color[:, 3] == np.iinfo(color.dtype).max).all(), "Incorrect colour encoding")
        check(np.array_equal(np.rint(pos.min(axis=0) * QUANT), xyz.min(axis=0)) and
              np.array_equal(np.rint(pos.max(axis=0) * QUANT), xyz.max(axis=0)), "Part dimensions changed")
        src = xyz[faces]
        cross = np.cross(src[:, 1] - src[:, 0], src[:, 2] - src[:, 0])
        keep = cross.any(axis=1)
        check(np.array_equal(np.rint(pos * QUANT).astype(np.int64)[idx], src[keep]),
              "Geometry, scale or triangle order differs")
        if rec["category"] not in ("人物", "天体") or rec["id"] == "pass":
            check((normal[idx] == unit(cross[keep])[:, None, :]).all(), "Invalid flat normals")
            desired = np.floor(255 * LINEAR[rgb[keep]] + .5)
            check((color[idx, :3] == desired[:, None, :]).all(), "Flat colours differ")
        nverts += len(pos)
        nfaces += len(idx)
        removed += len(faces) - len(idx)
        low.append(pos.min(axis=0))
        high.append(pos.max(axis=0))

    extent = np.max(high, axis=0) - np.min(low, axis=0)
    # Motion records describe the entire swept volume, not one frame.
    delta = extent[[0, 2, 1]] - rec["extent"]
    check(np.max(delta if rec.get("motion") else np.abs(delta)) < .0001, "Model dimensions changed")
    return {"id": rec["id"], "name": rec["name"], "project": rec["project"], "frame": rec["frame"],
            "parts": parts, "vertices": nverts, "triangles": nfaces,
            "zeroAreaRemoved": removed, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Directory containing viewer geometry packets")
    parser.add_argument("destination", type=Path, help="Output directory for the 24 GLBs")
    parser.add_argument("--verify-only", action="store_true", help="Validate existing models without writing")
    parser.add_argument("--only", nargs="+", help="Asset IDs to process, for example well station")
    parser.add_argument("--manifest", type=Path, help="Optional output path for the resulting JSON manifest")
    args = parser.parse_args()
    sources = sorted(args.source.glob("*.js"))
    if args.only:
        sources = [p for p in sources if p.stem in args.only]
        check({p.stem for p in sources} == set(args.only), "One or more model IDs are missing")
    check(sources, "No model packets found")
    if not args.verify_only:
        args.destination.mkdir(exist_ok=True, parents=True)
    report = []
    for path in sources:
        rec = read_packet(path)
        target = args.destination / f"{rec['id']}.glb"
        data = target.read_bytes() if args.verify_only else encode(rec)
        result = validate(data, rec)
        if not args.verify_only:
            target.write_bytes(data)
            check(hashlib.sha256(target.read_bytes()).hexdigest() == result["sha256"], "Write failed")
        report.append(result)
        print(f"{target.name:18} {result['parts']:3} parts  {result['triangles']:8} tris  "
              f"{result['bytes']:9} bytes", flush=True)
    if args.manifest:
        args.manifest.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(len(report), "models checked,", sum(r["triangles"] for r in report), "triangles,",
          sum(r["bytes"] for r in report), "bytes")


if __name__ == "__main__":
    main()
