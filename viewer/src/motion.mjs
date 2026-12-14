// The neutral model stays a regular geometryPacket. Each optional range
// carries a rigid frame, a deformation basis or both. Decoding is local.
function check(ok) {
  if (!ok) throw new Error('Invalid vertex animation packet');
}
function floats(str, size) {
  const bytes = Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
  check(bytes.length === size * 4);
  return new Float32Array(bytes.buffer);
}
function spanReader(bytes) {
  let k = 0;
  const take = (n) => {
    check(Number.isSafeInteger(n) && n >= 0 && k + n <= bytes.byteLength);
    const value = bytes.subarray(k, k + n);
    k += n;
    return value;
  };
  const words = (n) => {
    const u = take(n * 2);
    if (u.byteOffset % 2) return new Uint16Array(u.slice().buffer);
    return new Uint16Array(u.buffer, u.byteOffset, n);
  };
  return { take, words, done: () => check(k === bytes.length) };
}

function deformation(reader, range, frameCount) {
  const { size, cage, rank } = range;
  if (!rank) return null;
  check(rank > 0 && rank <= frameCount);
  const count = cage ? cage[0] : size;
  const n = 3 * count;
  const weights = floats(range.weights, frameCount * rank);
  const lo = reader.take(n * rank),
    hi = reader.take(n * rank);
  const modes = new Int16Array(n * rank);
  // Reassemble signed words and integrate the three coordinate channels.
  for (let j = 0; j < rank; j++) {
    const start = j * n;
    for (let i = start; i < start + n; i++) {
      const word = lo[i] + 256 * hi[i];
      modes[i] = i < start + 3 ? word : word + modes[i - 3];
    }
  }
  const delta = new Float32Array(n);
  let lift = null;
  if (cage) {
    const counts = reader.take(size);
    const ids = reader.words(cage[1]);
    const terms = reader.words(cage[1]);
    const scaled = new Float32Array(terms.length);
    let k = 0;
    for (const c of counts) {
      let total = 0;
      for (let i = k; i < k + c; i++) {
        check(ids[i] < count);
        total += terms[i];
      }
      check(total > 0);
      for (let i = k; i < k + c; i++) scaled[i] = terms[i] / total;
      k += c;
    }
    check(k === ids.length);
    const out = new Float32Array(3 * size);
    lift = () => {
      for (let i = 0, j = 0; i < size; i++) {
        let x = 0,
          y = 0,
          z = 0;
        const stop = j + counts[i];
        for (; j < stop; j++) {
          const v = 3 * ids[j],
            w = scaled[j];
          x += delta[v] * w;
          y += delta[v + 1] * w;
          z += delta[v + 2] * w;
        }
        const cursor = 3 * i;
        out[cursor] = x;
        out[cursor + 1] = y;
        out[cursor + 2] = z;
      }
      return out;
    };
  }
  return (f) => {
    delta.fill(0);
    for (let j = 0; j < rank; j++) {
      const w = weights[f * rank + j];
      if (w === 0) continue;
      const start = j * n;
      for (let i = 0; i < n; i++) delta[i] += w * modes[start + i];
    }
    return lift ? lift() : delta;
  };
}

export function createPlayer(packet, group, bytes) {
  const motion = packet.motion;
  if (!motion) return null;
  const { first, last } = motion,
    n = last - first + 1;
  check(n > 0 && n <= 240 && group.children.length === packet.parts.length);
  const reader = spanReader(bytes);
  const bones = new Map(
    Object.entries(motion.bones).map(([name, data]) => [name, floats(data, n * 21)]),
  );
  const dirty = new Set();
  const jobs = motion.ranges.map((section) => {
    const { p, start, size, bone } = section;
    check(p >= 0 && p < group.children.length && start >= 0 && size > 0);
    const geometry = group.children[p].geometry;
    const pos = geometry.attributes.position.array;
    check(pos.length === packet.parts[p].nv * 3 && start + size <= packet.parts[p].nv);
    const resting = pos.slice(3 * start, 3 * (start + size));
    const basis = deformation(reader, section, n);
    const xf = bone ? bones.get(bone) : null;
    check(bone ? !!xf : !!basis);
    dirty.add(geometry);
    return (f) => {
      const d = basis ? basis(f) : null;
      if (!xf) {
        for (let k = 0; k < resting.length; k++) pos[start * 3 + k] = resting[k] + d[k];
        return;
      }
      const t = f * 21;
      for (let j = 0; j < resting.length; j += 3) {
        const x = resting[j],
          y = resting[j + 1],
          z = resting[j + 2];
        const a = d ? d[j] : 0,
          b = d ? d[j + 1] : 0,
          c = d ? d[j + 2] : 0;
        const dst = start * 3 + j;
        for (let axis = 0; axis < 3; axis++) {
          const k = t + axis * 7;
          pos[dst + axis] =
            xf[k] * x +
            xf[k + 1] * y +
            xf[k + 2] * z +
            xf[k + 3] +
            xf[k + 4] * a +
            xf[k + 5] * b +
            xf[k + 6] * c;
        }
      }
    };
  });
  reader.done();
  let current = packet.frame;
  function seek(frame) {
    if (!Number.isFinite(frame)) return current;
    const f = Math.max(first, Math.min(last, Math.round(frame)));
    if (f === current) return current;
    for (const job of jobs) job(f - first);
    for (const shape of dirty) {
      shape.attributes.position.needsUpdate = true;
      shape.computeVertexNormals();
      shape.computeBoundingBox();
      shape.computeBoundingSphere();
    }
    current = f;
    return current;
  }
  return {
    first,
    last,
    get frame() {
      return current;
    },
    seek,
  };
}
