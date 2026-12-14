import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mountPerformance } from './controls.mjs';
import { fitView, paintedColors } from './fit.mjs';
const options = window.ANT_MODELS.map(({ id, name, category }) => [id, name, category]);
const el = (id) => document.getElementById(id);
const sel = el('choose'),
  stage = el('stage'),
  message = el('message');
let id = new URL(location.href).searchParams.get('id');
if (!options.some((x) => x[0] === id)) id = options[0][0];
for (const [key, caption, category] of options) {
  const option = new Option(category + '  /  ' + caption, key);
  sel.add(option);
}
sel.value = id;
sel.onchange = () => {
  const url = new URL(location.href);
  url.hash = '';
  url.searchParams.set('id', sel.value);
  location.href = url.href;
};
// The viewer and its packets are local. Only user-initiated downloads leave
// the page. An omitted release, or a non-GitHub link, hides that action.
function linkDownload(key, source, name) {
  if (typeof source !== 'string') return;
  let url;
  try {
    url = new URL(source);
  } catch {
    return;
  }
  if (
    url.origin !== 'https://github.com' ||
    url.username ||
    url.password ||
    !/^\/[^/]+\/[^/]+\/releases\/download\//.test(url.pathname)
  )
    return;
  const action = el(key);
  const archive = url.pathname.toLowerCase().endsWith('.zip');
  if (key === 'glb' && archive) action.querySelector('span').textContent = 'GLB 合集';
  const what = action.textContent.trim();
  action.title = '从 GitHub 下载' + (archive ? '' : '「' + name + '」的 ') + what;
  action.setAttribute('aria-label', action.title);
  action.href = url.href;
  action.hidden = false;
}
function fail(e) {
  console.warn(e);
  message.hidden = false;
  stage.classList.add('fallback');
  const preview = el('preview');
  preview.src = './thumbs/' + encodeURIComponent(id) + '.jpg';
  preview.alt = sel.selectedOptions[0].text + ' · 静态预览';
  preview.hidden = false;
  message.textContent =
    '已切换到静态预览。请检查模型文件是否齐全，并在支持 WebGL 2 且启用图形加速的浏览器中打开。';
}
const formatter = new Intl.NumberFormat('zh-CN');
const button = (key, visible) => el(key).setAttribute('aria-pressed', String(visible));
const press = (b) => b.getAttribute('aria-pressed') === 'true';
const axisList = ['X', 'Y', 'Z'];
const axisColors = ['#e69485', '#99dcbe', '#81aee6'];
const svgNS = 'http://www.w3.org/2000/svg';
const axisLines = axisList.map((a, i) => {
  const g = document.createElementNS(svgNS, 'g');
  const l = document.createElementNS(svgNS, 'line');
  l.setAttribute('stroke', axisColors[i]);
  const label = document.createElementNS(svgNS, 'text');
  label.textContent = a;
  label.setAttribute('fill', axisColors[i]);
  g.append(l, label);
  el('axes').append(g);
  return [l, label];
});
async function unpack(s) {
  const content = Uint8Array.from(atob(s), (u) => u.charCodeAt(0));
  const ds = new Blob([content]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(ds).arrayBuffer());
}
function dataArray(buf, offset, count, Type) {
  const n = Type.BYTES_PER_ELEMENT;
  if (offset % n === 0) return new Type(buf.buffer, offset, count);
  return new Type(buf.buffer.slice(offset, offset + n * count));
}
async function show(rec) {
  const { name, parts, raw } = rec;
  if (rec.id !== id) throw new Error('Unexpected geometry packet');
  document.title = name + ' · 蚂蚁模型查看';
  el('title').textContent = name;
  el('note').textContent = rec.note;
  el('project').textContent = rec.project;
  el('ref').textContent = 'F' + String(rec.frame).padStart(4, '0');
  el('category').textContent = rec.category;
  el('tri').textContent = formatter.format(parts.reduce((t, p) => t + p.nt, 0));
  el('objects').textContent = formatter.format(rec.objects);
  el('count').textContent = formatter.format(parts.length);
  linkDownload('open', window.ANT_RELEASES?.[rec.project], name);
  linkDownload('glb', window.ANT_GLB?.[id], name);
  if (rec.views?.length) {
    const shortcuts = rec.views.map((view, k) => k + 1 + ' ' + view.label);
    el('hint').textContent = '按 ' + shortcuts.join('　·　') + '　·　R 复位';
    el('angle').title = shortcuts.join(' / ');
  }
  const bytes = await unpack(raw);
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
    preserveDrawingBuffer: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label', name + '，拖动旋转');
  stage.append(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.009, 140);
  camera.up.set(0, 0, 1);
  camera.position.set(0, -5, 0.7);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.135;
  controls.zoomSpeed = 0.92;
  controls.rotateSpeed = 0.62;
  controls.panSpeed = 0.65;
  controls.minDistance = 0.07;
  controls.maxDistance = 22;
  controls.zoomToCursor = true;
  controls.minPolarAngle = 0.002;
  controls.maxPolarAngle = Math.PI - 0.002;
  controls.autoRotateSpeed = 1.42;
  const studio = new THREE.Group();
  scene.add(studio);
  const hemi = new THREE.HemisphereLight(0xeaf8ff, 0x91aaaf, 1.32);
  hemi.position.set(0, 0, 1);
  scene.add(hemi);
  function lamp(rgb, w, x, y, z, shadow = false) {
    const d = new THREE.DirectionalLight(rgb, w);
    d.position.set(x, y, z);
    if (shadow) {
      d.castShadow = true;
      Object.assign(d.shadow.camera, {
        left: -1.96,
        right: 1.96,
        bottom: -1.96,
        top: 1.96,
        near: 0.01,
        far: 15,
      });
      d.shadow.camera.updateProjectionMatrix();
      d.shadow.mapSize.set(1536, 1536);
      d.shadow.normalBias = 0.0026;
      d.shadow.bias = -0.00022;
      d.shadow.radius = 3;
    }
    scene.add(d);
    return d;
  }
  lamp(0xffecd5, 2.42, -3.22, -3.57, 5.32, true);
  lamp(0x9ecaf5, 1.21, 3.883, -2.14, 1.17);
  lamp(0xc5f4ff, 2.77, 1.52, 3.39, 2.89);
  const bottom = -rec.extent[2] / 2 - 0.013;
  const grid = new THREE.GridHelper(10, 50, 0x94e3d2, 0xa4bcce);
  grid.rotation.x = Math.PI / 2;
  grid.position.z = bottom;
  grid.material.transparent = true;
  grid.material.opacity = 0.119;
  grid.material.depthWrite = false;
  studio.add(grid);
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 12),
    new THREE.ShadowMaterial({ opacity: 0.29, depthWrite: false }),
  );
  plane.position.z = bottom - 0.002;
  plane.receiveShadow = true;
  studio.add(plane);
  const group = new THREE.Group();
  scene.add(group);
  const paint = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    vertexColors: true,
    metalness: 0.167,
    roughness: 0.625,
  });
  const white = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    color: 0xc6d0d3,
    metalness: 0.09,
    roughness: 0.741,
  });
  const wire = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: 0xa0e4d6, wireframe: true });
  const mats = { solid: paint, clay: white, wire };
  const finishes = [];
  if (rec.motion) {
    paint.roughness = 0.74;
    paint.metalness = 0.014;
  }
  const eyeGloss = id === 'blink' ? paint.clone() : null;
  if (eyeGloss) {
    eyeGloss.roughness = 0.205;
    eyeGloss.metalness = 0;
  }
  const gleam = id === 'aurora' ? paint.clone() : null;
  if (gleam) {
    paint.emissive.set(0x57d9f9);
    paint.emissiveIntensity = 0.009;
    gleam.emissive.set(0x57d9f9);
    gleam.emissiveIntensity = 0.031;
  }
  let offset = 0;
  const lut = Array.from(
    { length: 256 },
    (_, i) =>
      THREE.ColorManagement.colorSpaceToWorking(new THREE.Color(i / 255, 0, 0), THREE.SRGBColorSpace).r,
  );
  for (const pane of parts) {
    const { nv, nt } = pane;
    const xyz = dataArray(bytes, offset, nv * 3, Int16Array);
    offset += nv * 6;
    const indexType = nv < 65536 ? Uint16Array : Uint32Array;
    const idx = dataArray(bytes, offset, nt * 3, indexType);
    offset += nt * 3 * indexType.BYTES_PER_ELEMENT;
    const rgb = bytes.subarray(offset, offset + nt * 3);
    offset += nt * 3;
    const pos = new Float32Array(nv * 3);
    for (let j = 0; j < pos.length; j++) pos[j] = xyz[j] / 32746;
    if (!rec.motion) pane.sweep = pos;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setIndex(new THREE.BufferAttribute(idx, 1));
    geometry.computeVertexNormals();
    // Retain continuous normals on rounded faces. Use split normals on steel.
    const solid =
      ['人物', '天体'].includes(rec.category) && id !== 'pass' ? geometry : geometry.toNonIndexed();
    if (solid !== geometry) {
      solid.computeVertexNormals();
      geometry.dispose();
    }
    if (rec.motion) {
      solid.setAttribute('color', new THREE.BufferAttribute(paintedColors(rgb, idx, nv, lut), 3));
      solid.getAttribute('position').setUsage(THREE.DynamicDrawUsage);
      solid.getAttribute('normal').setUsage(THREE.DynamicDrawUsage);
    } else {
      const colors = new Uint8Array(solid.attributes.position.count * 3);
      for (let k = 0; k < nt; k++) {
        for (let l = 0; l < 3; l++) {
          const j = (solid === geometry ? idx[3 * k + l] : 3 * k + l) * 3;
          colors[j] = Math.round(255 * lut[rgb[3 * k]]);
          colors[j + 1] = Math.round(255 * lut[rgb[3 * k + 1]]);
          colors[j + 2] = Math.round(255 * lut[rgb[3 * k + 2]]);
        }
      }
      solid.setAttribute('color', new THREE.BufferAttribute(colors, 3, true));
    }
    solid.computeBoundingBox();
    solid.computeBoundingSphere();
    const finish =
      eyeGloss && pane.label === '眼球与视线'
        ? eyeGloss
        : gleam && pane.label !== '极冠曲面'
          ? gleam
          : paint;
    finishes.push(finish);
    const shape = new THREE.Mesh(solid, finish);
    shape.name = pane.label;
    shape.castShadow = true;
    shape.receiveShadow = true;
    group.add(shape);
  }
  if (offset !== bytes.byteLength) throw new Error('Mesh data length mismatch');
  const axisDir = new THREE.Vector3();
  let raf = 0,
    moving = false;
  function paintFrame() {
    raf = 0;
    const changed = controls.update();
    studio.visible = press(el('floor')) && camera.position.z > bottom + 0.002;
    renderer.render(scene, camera);
    for (let i = 0; i < 3; i++) {
      axisDir.set(0, 0, 0).setComponent(i, 1).transformDirection(camera.matrixWorldInverse);
      const [l, t] = axisLines[i],
        x = axisDir.x,
        y = -axisDir.y;
      l.setAttribute('x2', x * 24);
      l.setAttribute('y2', y * 24);
      t.setAttribute('x', x * 34);
      t.setAttribute('y', y * 34);
      l.parentNode.style.opacity = String(0.74 + axisDir.z * 0.25);
    }
    el('readout').textContent =
      ((controls.getAzimuthalAngle() * 180) / Math.PI).toFixed(1) +
      '°  /  ' +
      (90 - (controls.getPolarAngle() * 180) / Math.PI).toFixed(1) +
      '°';
    if (controls.autoRotate || changed || moving) invalidate();
  }
  function invalidate() {
    if (!raf) raf = requestAnimationFrame(paintFrame);
  }
  // These views come from the actual Blender optics. The original F1560
  // camera looks beyond the convoy, so frame just its occupied sub-gate.
  const lenses = new Map((rec.views || []).map((v) => [v.id, v]));
  const select = el('angle');
  for (const shot of lenses.values())
    select.add(new Option(shot.label, shot.id), select.querySelector('[value=front]'));
  const hash = location.hash.slice(1);
  let activeLens = null;
  function freeLens() {
    // Restore a centered focal point for orbit/zoom about the vehicles.
    if (!activeLens) return;
    const {
      distance,
      shift: [x, y],
    } = activeLens;
    if (x || y) {
      const target = new THREE.Vector3(x * distance, y * distance, -distance).applyMatrix4(
        camera.matrixWorld,
      );
      const slope = Math.tan((camera.fov * Math.PI) / 360) / Math.sqrt(1 + x * x + y * y);
      camera.clearViewOffset();
      camera.fov = (Math.atan(slope) * 360) / Math.PI;
      camera.updateProjectionMatrix();
      controls.target.copy(target);
      camera.lookAt(target);
    }
    activeLens = null;
  }
  function fromBlender(shot) {
    const {
      eye,
      direction,
      distance,
      size: [sx, sy],
      shift: [cx, cy],
    } = shot;
    // Preserve the full lens on both wide and narrow viewports.
    const w = stage.clientWidth,
      h = stage.clientHeight;
    const vSpan = Math.max(sy, sx / Math.max(0.01, camera.aspect));
    camera.position.fromArray(eye);
    controls.target.fromArray(direction).multiplyScalar(distance).add(camera.position);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(vSpan * 0.5));
    camera.setViewOffset(w, h, (h * cx) / vSpan, (-h * cy) / vSpan, w, h);
    camera.updateProjectionMatrix();
    camera.lookAt(controls.target);
    const damp = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = damp;
    camera.updateMatrixWorld();
    activeLens = shot;
    select.value = shot.id;
    invalidate();
  }
  function spin(value) {
    button('turn', value);
    controls.autoRotate = value;
    if (value) {
      freeLens();
      el('angle').value = 'custom';
    }
    invalidate();
  }
  controls.addEventListener('start', () => {
    spin(false);
    freeLens();
    moving = true;
    el('angle').value = 'custom';
  });
  controls.addEventListener('end', () => {
    moving = false;
    invalidate();
  });
  controls.addEventListener('change', invalidate);
  const timeline = rec.motion
    ? mountPerformance(rec, group, await unpack(rec.motion.data), stage, () => {
        renderer.shadowMap.needsUpdate = true;
        invalidate();
      })
    : null;
  let margins = null;
  message.hidden = true;
  const presets = {
    hero: rec.angle,
    front: [0, 0.002],
    left: [-Math.PI / 2, 0.002],
    right: [Math.PI / 2, 0.002],
    back: [Math.PI, 0.002],
    above: [0, Math.PI / 2 - 0.002],
    under: [0, -Math.PI / 2 + 0.002],
  };
  function aim(key = 'hero', selection = false) {
    if (key === 'custom') return;
    spin(false);
    if (lenses.has(key)) {
      if (group.children.some((o) => !o.visible)) all();
      fromBlender(lenses.get(key));
      return;
    }
    const selected = parts.filter((p, k) => !selection || group.children[k].visible);
    if (!selected.length) return;
    activeLens = null;
    camera.fov = 32;
    const { width, height, top, bottom } = margins;
    camera.setViewOffset(width, height, 0, (bottom - top) * 0.5, width, height);
    camera.updateProjectionMatrix();
    const [angle, elev] = presets[key];
    const direction = new THREE.Vector3(
      Math.sin(angle) * Math.cos(elev),
      -Math.cos(angle) * Math.cos(elev),
      Math.sin(elev),
    );
    const right = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
    const up = new THREE.Vector3().crossVectors(direction, right);
    const hTan = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const { distance, center: focus } = fitView(
      selected,
      direction,
      right,
      up,
      hTan,
      width,
      height,
      top,
      bottom,
    );
    controls.target.copy(focus);
    camera.position.copy(focus).addScaledVector(direction, distance);
    camera.lookAt(focus);
    const damp = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = damp;
    el('angle').value = key;
    invalidate();
  }
  let isReady = false;
  function resize() {
    const w = Math.max(1, stage.clientWidth),
      h = Math.max(1, stage.clientHeight);
    camera.aspect = w / h;
    const area = stage.getBoundingClientRect();
    const bars = timeline
      ? timeline.measure()
      : {
          top:
            Math.max(
              el('mode').getBoundingClientRect().bottom,
              el('pose').getBoundingClientRect().bottom,
            ) - area.top,
          bottom: area.bottom - el('tools').getBoundingClientRect().top,
        };
    margins = { width: w, height: h, ...bars };
    if (!activeLens) camera.setViewOffset(w, h, 0, (bars.bottom - bars.top) * 0.5, w, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (!isReady) {
      aim(lenses.has(hash) ? hash : 'hero');
      isReady = true;
    } else if (activeLens) fromBlender(activeLens);
    else if (el('angle').value !== 'custom') aim(el('angle').value, true);
    invalidate();
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  function solo(i) {
    const already = group.children.filter((m) => m.visible).length === 1 && group.children[i].visible;
    group.children.forEach((m, k) => (m.visible = already || i === k));
    list();
    aim('hero', true);
  }
  function list() {
    const visible = group.children.filter((m) => m.visible);
    el('reveal').disabled = visible.length === group.children.length;
    group.children.forEach((m, k) => {
      const b = el('eye' + k);
      b.setAttribute('aria-pressed', String(m.visible));
      b.disabled = m.visible && visible.length === 1;
      const s = el('solo' + k),
        single = m.visible && visible.length === 1 && group.children.length > 1;
      s.textContent = single ? '全体' : '单显';
      s.hidden = group.children.length === 1;
      s.setAttribute('aria-label', single ? '显示全部部件' : '单独查看 ' + m.name);
      s.setAttribute('aria-pressed', String(single));
    });
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }
  function all() {
    group.children.forEach((g) => (g.visible = true));
    list();
  }
  const eye =
    '<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  parts.forEach((p, i) => {
    const li = document.createElement('li'),
      b = document.createElement('button'),
      s = document.createElement('button');
    b.innerHTML = eye;
    const text = document.createElement('span');
    text.textContent = p.label;
    b.append(text);
    b.id = 'eye' + i;
    b.title = p.label + ' · ' + formatter.format(p.nt) + ' 三角面';
    b.onclick = () => {
      const m = group.children[i];
      m.visible = !m.visible;
      list();
      if (m.visible && el('angle').value === 'hero') aim('hero', true);
    };
    s.id = 'solo' + i;
    s.onclick = () => solo(i);
    s.setAttribute('aria-label', '单独查看 ' + p.label);
    li.append(b, s);
    el('groups').append(li);
  });
  list();
  el('reveal').onclick = () => {
    all();
    aim();
  };
  el('restore').onclick = () => {
    timeline?.reset();
    all();
    aim();
    setStyle('solid');
    button('floor', true);
  };
  el('angle').onchange = (e) => {
    aim(e.target.value, true);
    e.target.blur();
    stage.focus({ preventScroll: true });
  };
  el('turn').onclick = () => spin(!controls.autoRotate);
  el('floor').onclick = () => {
    button('floor', !press(el('floor')));
    invalidate();
  };
  el('fs').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen().catch(() => {});
  if (!document.fullscreenEnabled) el('fs').hidden = true;
  function setStyle(name) {
    document
      .querySelectorAll('[data-style]')
      .forEach((b) => b.setAttribute('aria-pressed', String(name === b.dataset.style)));
    group.children.forEach((mesh, k) => {
      mesh.material = name === 'solid' ? finishes[k] : mats[name];
    });
    plane.visible = name !== 'wire';
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }
  document
    .querySelectorAll('[data-style]')
    .forEach((b) => (b.onclick = () => setStyle(b.dataset.style)));
  canvas.addEventListener('dblclick', (e) => {
    const r = canvas.getBoundingClientRect(),
      uv = new THREE.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        1 - ((e.clientY - r.top) / r.height) * 2,
      );
    const pick = new THREE.Raycaster();
    pick.setFromCamera(uv, camera);
    const hit = pick.intersectObjects(group.children.filter((m) => m.visible))[0];
    if (hit) {
      spin(false);
      freeLens();
      const oldTarget = controls.target.clone();
      controls.target.copy(hit.point);
      camera.position.sub(oldTarget).multiplyScalar(0.61).add(hit.point);
      el('angle').value = 'custom';
      controls.update();
      invalidate();
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches('input,select,a')) return;
    const focusedButton = e.target.matches('button');
    if (timeline && !(focusedButton && e.key === ' ') && timeline.key(e)) return;
    if (focusedButton && e.key === ' ') return;
    if (lenses.size >= Number(e.key) && /^[123]$/.test(e.key))
      aim([...lenses.keys()][Number(e.key) - 1]);
    if (e.key === 'r' || e.key === 'R') el('restore').click();
    if (e.key === ' ') {
      e.preventDefault();
      el('turn').click();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) spin(false);
  });
  canvas.addEventListener('webglcontextlost', () => fail(new Error('WebGL context lost')));
  canvas.addEventListener('webglcontextrestored', () => {
    stage.classList.remove('fallback');
    el('preview').hidden = true;
    message.hidden = true;
    resize();
  });
}
window.geometryPacket = (data) => show(data).catch(fail);
const source = document.createElement('script');
source.src = './models/' + encodeURIComponent(id) + '.js';
source.onerror = () => fail(new Error('Missing geometry'));
document.body.append(source);
