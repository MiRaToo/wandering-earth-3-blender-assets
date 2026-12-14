import { createPlayer } from './motion.mjs';

// Offline playback. The captured scene coordinates are sampled at 24 fps.
// Scrubbing halts the clock but leaves the viewing angle and layer mask alone.
export function transport(packet, player, redraw, playing, clock = window) {
  const { first, last, fps } = packet.motion;
  let active = false,
    raf = 0,
    rate = 0.5,
    pristine = true,
    origin = 0,
    time = 0;
  function pause() {
    if (raf) clock.cancelAnimationFrame(raf);
    raf = 0;
    if (!active) return;
    active = false;
    playing(false);
  }
  function sample(n) {
    const prior = player.frame;
    const f = player.seek(n);
    if (f !== prior) redraw(f);
    return f;
  }
  function tick(now) {
    if (!active) return;
    raf = 0;
    const f = origin + Math.floor((Math.max(0, now - time) * rate * fps) / 1000);
    if (sample(f) >= last) pause();
    else raf = clock.requestAnimationFrame(tick);
  }
  function begin() {
    if (active) return;
    if (pristine || player.frame >= last) sample(first);
    pristine = false;
    active = true;
    playing(true);
    origin = player.frame;
    time = clock.performance.now();
    raf = clock.requestAnimationFrame(tick);
  }
  function seek(n) {
    pause();
    pristine = false;
    return sample(n);
  }
  function toggle() {
    active ? pause() : begin();
  }
  function reset() {
    seek(packet.frame);
    pristine = true;
  }
  function speed(value) {
    const v = Number(value);
    if (![0.25, 0.5, 1].includes(v) || v === rate) return;
    rate = v;
    if (active) {
      origin = player.frame;
      time = clock.performance.now();
    }
  }
  function key(event) {
    const k = event.key;
    if (k === ' ') {
      if (!event.repeat) toggle();
    } else if (k === 'ArrowLeft') seek(player.frame - 1);
    else if (k === 'ArrowRight') seek(player.frame + 1);
    else if (k === 'Home') seek(first);
    else if (k === 'End') seek(last);
    else return false;
    event.preventDefault();
    return true;
  }
  return {
    begin,
    pause,
    toggle,
    seek,
    reset,
    speed,
    key,
    get active() {
      return active;
    },
  };
}

const rules = [
  '#stage.study{container:study / inline-size}',
  '#stage.study #hint{display:none}',
  '#stage.study #axes{bottom:82px}',
  '#stage.study #readout{bottom:90px}',
  '#motionDeck{position:absolute;z-index:4;bottom:clamp(10px,1.7vh,24px);width:min(854px,calc(100% - 32px));display:flex;justify-content:center;align-items:center;gap:9px;pointer-events:none}',
  '#motionDeck>.float{position:static;transform:none;pointer-events:auto}',
  '#motionDeck #transport{flex:1;min-width:0;gap:2px}',
  '#transport button{padding:0;min-width:32px;line-height:1}',
  '#transport button svg{width:16px;height:16px}',
  '#transport button:disabled{opacity:.42}',
  '#transport #motionPlay{background:var(--mint);color:#163934;border-radius:50%;margin:0 2px}',
  '#motionPlay:hover{filter:brightness(1.14)}',
  '#motionPlay svg{fill:currentColor;stroke-width:1.3}',
  '#motionFrame{font:12px var(--mono);color:var(--mint);margin:0 5px;min-width:39px;text-align:center}',
  '#motionCue{white-space:nowrap;color:#d1dfe5;font-size:12px;text-align:center;min-width:5em;letter-spacing:.025em}',
  '#motionRate{font:12px var(--mono);padding:0 0 0 6px;width:64px;letter-spacing:-.06em}',
  '#motionScrub{--played:0%;min-width:42px;width:0;flex:1 1 auto;height:32px;background:none;appearance:none;border:0;margin:0 9px;cursor:ew-resize;touch-action:none;accent-color:var(--mint)}',
  '#motionScrub:focus-visible{outline:2px solid var(--mint);outline-offset:2px;border-radius:5px}',
  '#motionScrub::-webkit-slider-runnable-track{height:4px;border-radius:4px;background:linear-gradient(to right,var(--mint) var(--played),#4f616c var(--played))}',
  '#motionScrub::-webkit-slider-thumb{appearance:none;width:14px;height:14px;border-radius:50%;background:#eefbfc;margin-top:-5px;box-shadow:0 0 0 3px #91e3d02b}',
  '#motionScrub::-moz-range-track{height:4px;border-radius:4px;background:#4f616c}',
  '#motionScrub::-moz-range-progress{background:var(--mint);height:4px;border-radius:4px}',
  '#motionScrub::-moz-range-thumb{width:14px;height:14px;border-radius:50%;background:#eefbfc;border:0}',
  '@container study (max-width:750px){#motionDeck{width:calc(100% - 24px);bottom:10px;flex-direction:column-reverse;gap:6px}#motionDeck #transport{width:100%;flex:none}#stage.study #axes,#stage.study #readout{display:none}}',
  '@container study (max-width:454px){#motionCue{display:none}#transport button{min-width:29px}#motionFrame{margin-right:0}}',
  '@container study (max-width:335px){#motionRate{width:57px}#motionDeck{width:calc(100% - 10px)}#motionScrub{margin:0 4px}}',
].join('\n');

const icons = {
  prev: 'M6 5v14M18 5 8 12l10 7z',
  next: 'M18 5v14M6 5l10 7-10 7z',
  pause: 'M6.7 5.2h3v13.6h-3zM14.3 5.2h3v13.6h-3z',
  play: 'M7 4.8v14.4l12-7.2z',
};
function icon(key) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[key] + '"/></svg>';
}
export function mountPerformance(packet, group, bytes, stage, update) {
  const player = createPlayer(packet, group, bytes);
  const { first, last, marks } = packet.motion;
  const style = document.createElement('style');
  style.textContent = rules;
  document.head.append(style);
  stage.classList.add('study');
  const byId = (id) => document.getElementById(id);
  const deck = document.createElement('div');
  deck.id = 'motionDeck';
  const bar = document.createElement('div');
  bar.id = 'transport';
  bar.className = 'float';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', '动作回放');
  function button(id, label, svg, action) {
    const b = document.createElement('button');
    b.id = id;
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.innerHTML = icon(svg);
    b.onclick = action;
    bar.append(b);
    return b;
  }
  const prior = button('motionPrev', '上一帧', 'prev', () => actions.seek(player.frame - 1));
  const play = button('motionPlay', '播放', 'play', () => actions.toggle());
  const next = button('motionNext', '下一帧', 'next', () => actions.seek(player.frame + 1));
  const range = document.createElement('input');
  range.id = 'motionScrub';
  range.type = 'range';
  range.min = String(first);
  range.max = String(last);
  range.step = '1';
  range.setAttribute('aria-label', '拖动查看动作');
  range.onpointerdown = () => actions.pause();
  range.oninput = () => actions.seek(Number(range.value));
  range.onkeydown = (e) => {
    if (e.key === ' ') actions.key(e);
  };
  const frame = document.createElement('span'),
    cue = document.createElement('span');
  frame.id = 'motionFrame';
  cue.id = 'motionCue';
  const rate = document.createElement('select');
  rate.id = 'motionRate';
  rate.setAttribute('aria-label', '回放速度');
  for (const num of [0.25, 0.5, 1]) rate.add(new Option(num + '×', String(num)));
  rate.value = '0.5';
  rate.onchange = () => actions.speed(rate.value);
  bar.append(range, frame, cue, rate);
  deck.append(bar, byId('tools'));
  stage.append(deck);
  function playing(value) {
    play.innerHTML = icon(value ? 'pause' : 'play');
    const label = value ? '暂停' : '播放';
    play.title = label + ' · 空格键';
    play.setAttribute('aria-label', label);
  }
  function redraw(f) {
    let label = '';
    for (const [k, name] of marks) if (k <= f) label = name;
    range.value = String(f);
    range.style.setProperty('--played', ((100 * (f - first)) / (last - first)).toFixed(3) + '%');
    range.setAttribute('aria-valuetext', '第 ' + f + ' 帧，' + label);
    frame.textContent = 'F' + f;
    byId('ref').textContent = 'F' + f + ' · ' + label;
    cue.textContent = label;
    prior.disabled = f <= first;
    next.disabled = f >= last;
    update();
  }
  byId('category').textContent = packet.category + ' · ' + (last - first + 1) + ' 帧';
  const note = document.querySelector('.notice');
  if (note)
    note.textContent =
      '拖动模型旋转，双击局部放大。空格播放，左右键逐帧查看。预览简化了材质与毛发，完整效果见 Blender 工程。';
  const actions = transport(packet, player, redraw, playing);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) actions.pause();
  });
  playing(false);
  redraw(player.frame);
  actions.measure = () => {
    const area = stage.getBoundingClientRect();
    const top =
      Math.ceil(
        Math.max(
          byId('mode').getBoundingClientRect().bottom,
          byId('pose').getBoundingClientRect().bottom,
        ) - area.top,
      ) + 2;
    const bottom = Math.ceil(area.bottom - deck.getBoundingClientRect().top) + 2;
    return { top, bottom };
  };
  return actions;
}
