// Run from any working directory with Node.js 18+. Read model files as data.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createPlayer } from './motion.mjs';

const dir = new URL('../', import.meta.url);
const load = (file) => readFileSync(new URL(file, dir));
const files = (folder) =>
  readdirSync(new URL(folder, dir))
    .filter((s) => !s.startsWith('.'))
    .sort();
const decompress = (data) => new Uint8Array(gunzipSync(Buffer.from(data, 'base64')));

function payload(path, prefix, suffix) {
  const text = load(path).toString().trim();
  assert(text.startsWith(prefix) && text.endsWith(suffix), path);
  return JSON.parse(text.slice(prefix.length, -suffix.length));
}

function verifyIndices(model) {
  const bytes = decompress(model.raw);
  const children = [];
  let offset = 0;
  function take(count, Type) {
    const end = offset + Type.BYTES_PER_ELEMENT * count;
    assert(end <= bytes.length);
    const view = new Type(bytes.slice(offset, end).buffer);
    offset = end;
    return view;
  }
  for (const { nv, nt, label } of model.parts) {
    assert(label && Number.isSafeInteger(nv) && nv > 0 && Number.isSafeInteger(nt) && nt > 0);
    const xyz = take(3 * nv, Int16Array);
    const faces = take(3 * nt, nv < 65536 ? Uint16Array : Uint32Array);
    for (const idx of faces) assert(idx < nv);
    offset += 3 * nt; // One RGB triplet per triangle.
    if (!model.motion) continue;
    // The player only mutates the position array. Three.js computes normals
    // and bounding boxes in the browser, outside this numerical test.
    const position = { array: Float32Array.from(xyz, (x) => x / 32746) };
    children.push({
      geometry: {
        attributes: { position },
        computeVertexNormals() {},
        computeBoundingBox() {},
        computeBoundingSphere() {},
      },
    });
  }
  assert.equal(offset, bytes.byteLength);
  if (!model.motion) return 0;
  const player = createPlayer(model, { children }, decompress(model.motion.data));
  const { first, last } = player;
  assert(first <= model.frame && model.frame <= last);
  const restPose = children.map((o) => o.geometry.attributes.position.array.slice());
  let moves = false;
  for (let f = first; f <= last; f++) {
    assert.equal(player.seek(f), f);
    for (const [i, child] of children.entries()) {
      const xyz = child.geometry.attributes.position.array;
      for (let j = 0; j < xyz.length; j++) {
        assert(Number.isFinite(xyz[j]));
        moves ||= Math.abs(xyz[j] - restPose[i][j]) > 1e-5;
      }
    }
  }
  assert(moves);
  assert.equal(player.seek(first - 1), first);
  assert.equal(player.seek(last + 1), last);
  assert.equal(player.seek(model.frame), model.frame);
  return last - first + 1;
}

const catalog = payload('catalog.js', 'window.ANT_MODELS = ', ';');
const ids = catalog.map((row) => row.id).sort();
assert.equal(new Set(ids).size, ids.length);
assert.deepEqual(
  files('models'),
  ids.map((id) => id + '.js'),
);
assert.deepEqual(
  files('thumbs'),
  ids.map((id) => id + '.jpg'),
);
let groups = 0,
  triangles = 0,
  animatedFrames = 0;
for (const item of catalog) {
  assert(/^[a-z][a-z0-9-]*$/.test(item.id));
  const rec = payload('models/' + item.id + '.js', 'window.geometryPacket(', ');');
  for (const key of ['id', 'project', 'name', 'frame', 'category', 'objects', 'note']) {
    assert.equal(rec[key], item[key], item.id + ' ' + key);
  }
  assert.equal(rec.parts.length, item.parts);
  assert.equal(
    rec.parts.reduce((sum, part) => sum + part.nt, 0),
    item.triangles,
  );
  assert.equal(item.viewer, 'viewer/index.html?id=' + item.id);
  assert.equal(item.thumbnail, 'viewer/thumbs/' + item.id + '.jpg');
  const jpg = load('thumbs/' + item.id + '.jpg');
  assert.equal(jpg.readUInt16BE(), 0xffd8);
  assert.equal(jpg.readUInt16BE(jpg.length - 2), 0xffd9);
  assert(!jpg.includes(Buffer.from('Blender:File:')));
  assert(!Object.hasOwn(rec, 'filename'));
  assert.equal(Boolean(rec.motion), Boolean(item.motion));
  if (item.motion) {
    for (const key of ['first', 'last', 'fps']) assert.equal(rec.motion[key], item.motion[key]);
  }
  groups += item.parts;
  triangles += item.triangles;
  animatedFrames += verifyIndices(rec);
}
console.log({ models: ids.length, groups, triangles, animatedFrames });
