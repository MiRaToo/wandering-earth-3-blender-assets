import { Vector3 } from 'three';

// Find the smallest perspective frustum enclosing the silhouette between
// the two toolbars. A static part contributes its original vertices. An
// animated part contributes its whole sweep so the lens never chases a pose.
export function fitView(parts, direction, right, up, tanHalfFov, width, height, top, bottom) {
  const xSlope = (tanHalfFov * 0.87 * width) / height;
  const ySlope = tanHalfFov * 0.9 * Math.max(0.4, (height - top - bottom) / height);
  const p = new Vector3();
  let left = Infinity,
    rightEdge = -Infinity,
    low = Infinity,
    high = -Infinity;
  let far = Infinity,
    near = -Infinity;
  for (const { sweep } of parts) {
    for (let i = 0; i < sweep.length; i += 3) {
      p.fromArray(sweep, i);
      const x = p.dot(right),
        y = p.dot(up),
        z = p.dot(direction);
      left = Math.min(left, x - z * xSlope);
      rightEdge = Math.max(rightEdge, x + z * xSlope);
      low = Math.min(low, y - z * ySlope);
      high = Math.max(high, y + z * ySlope);
      far = Math.min(far, z);
      near = Math.max(near, z);
    }
  }
  const midpoint = (near + far) / 2;
  const center = new Vector3()
    .addScaledVector(right, (left + rightEdge) / 2)
    .addScaledVector(up, (low + high) / 2)
    .addScaledVector(direction, midpoint);
  const eye = Math.max((rightEdge - left) / (2 * xSlope), (high - low) / (2 * ySlope), near + 0.055);
  return { center, distance: Math.max(0.18, eye - midpoint) };
}

export function paintedColors(rgb, idx, nv, lut) {
  // One palette entry per face. Average incident colours, preserving the
  // dark half-tones that would be lost in an 8-bit *linear* colour buffer.
  const colors = new Float32Array(3 * nv),
    counts = new Uint32Array(nv);
  for (let i = 0; i < idx.length; i += 3) {
    const r = lut[rgb[i]],
      g = lut[rgb[i + 1]],
      b = lut[rgb[i + 2]];
    for (let j = 0; j < 3; j++) {
      const k = idx[i + j];
      colors[k * 3] += r;
      colors[k * 3 + 1] += g;
      colors[k * 3 + 2] += b;
      counts[k]++;
    }
  }
  for (let k = 0; k < nv; k++) {
    const scale = 1 / (counts[k] || 1);
    colors[3 * k] *= scale;
    colors[3 * k + 1] *= scale;
    colors[3 * k + 2] *= scale;
  }
  return colors;
}
