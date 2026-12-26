import { presets, clamp, curvePath, frame, sceneSize } from './core.js';

const $ = id => document.getElementById(id);
const handles = document.querySelectorAll('.handle');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const curve = [...presets.Ease];
let duration = 600;

function bindNumber(input, initial, update) {
  input.defaultValue = initial;
  input.oninput = () => {
    if (!input.validity.valid || !input.value) return;
    input.defaultValue = input.value;
    update(input.valueAsNumber);
  };
  input.onchange = input.onblur = () => {
    if (!input.value) input.value = input.defaultValue;
    if (!input.validity.valid) {
      input.value = clamp(input.valueAsNumber, +input.min, +input.max);
      if (input.step !== 'any') input.value = Math.round(input.valueAsNumber);
      input.oninput();
    }
  };
}

function field(label, unit, min, max, value, update) {
  const box = document.createElement('label');
  box.className = 'field';
  box.innerHTML = `<input type="number" aria-label="${label}" min="${min}" max="${max}" step="any"><span>${unit}</span>`;
  bindNumber(box.firstChild, value, update);
  return box;
}

// Each row contributes to the same two keyframes.
const groups = [
  ['位移', [
    ['x', 'X 位移', 'px', -1000, 1000, -96, 96],
    ['y', 'Y 位移', 'px', -1000, 1000, 0, 0],
    ['rotate', '旋转', '°', -3600, 3600, 0, 0],
    ['skewX', 'X 倾斜', '°', -80, 80, 0, 0],
    ['skewY', 'Y 倾斜', '°', -80, 80, 0, 0],
  ]],
  ['不透明度', [['opacity', '不透明度', '%', 0, 100, 0, 100]]],
  ['缩放', [['scale', '缩放', '%', 0, 500, 50, 100]]],
  ['变形', [['radius', '变形（圆角）', '%', 0, 50, 0, 50]]],
];

for (const [name, rows] of groups) {
  const group = document.createElement('div');
  group.className = 'group';
  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.role = 'switch';
  toggle.ariaLabel = name;
  toggle.checked = name === '位移';
  for (const [key, label, unit, min, max, start, end] of rows) {
    const row = document.createElement('div');
    row.className = 'row';
    const title = document.createElement('label');
    if (!group.childElementCount) title.append(toggle);
    title.append(label);
    row.append(title);
    [start, end].forEach((value, index) => {
      const box = field(label + (index ? '结束值' : '起始值'), unit, min, max, value, play);
      box.firstChild.name = key;
      row.append(box);
    });
    group.append(row);
  }
  function sync() {
    group.querySelectorAll('input[type=number]').forEach(input => input.disabled = !toggle.checked);
  }
  toggle.onchange = () => { sync(); play(); };
  sync();
  $('groups').append(group);
}

function values(index) {
  const result = {};
  for (const row of $('groups').querySelectorAll('.row')) {
    const input = row.children[index + 1].firstChild;
    if (!input.disabled && input.value && input.validity.valid) result[input.name] = input.valueAsNumber;
  }
  return result;
}

const easing = () => `cubic-bezier(${curve.join(', ')})`;
const params = () => `${easing()} ${duration}ms`;
let animation, progress;

function play(manual = false) {
  const start = values(0);
  const end = values(1);
  const stage = $('stage');
  const { width, height } = sceneSize(start, end, $('shape').offsetWidth, curve);
  const zoom = Math.min(1, (stage.clientWidth - 24) / width, (stage.clientHeight - 24) / height);
  const cx = ((start.x ?? 0) + (end.x ?? 0)) / 2;
  const cy = ((start.y ?? 0) + (end.y ?? 0)) / 2;
  $('scene').style.transform = `scale(${zoom}) translate(${-cx}px, ${-cy}px)`;
  const frames = [frame(start), frame(end)];
  Object.assign($('ghost').style, frames[0], { opacity: 1 });
  Object.assign($('shape').style, frames[1]);
  animation?.cancel();
  progress?.cancel();
  $('params').textContent = params();
  if (reduced.matches && manual !== true) return;
  animation = $('shape').animate(frames, { duration, easing: easing() });
  progress = $('progress').animate({ transform: ['scaleX(0)', 'scaleX(1)'] }, duration);
}

$('replay').onclick = () => play(true);
new ResizeObserver(() => play()).observe($('stage'));
function setDuration(ms) {
  duration = ms;
  $('slider').value = ms;
  play();
}
bindNumber($('duration'), duration, setDuration);
$('slider').value = duration;
$('slider').oninput = () => {
  $('duration').value = $('slider').value;
  $('duration').oninput();
};

const coords = curve.map((value, i) => {
  const axis = ['X1', 'Y1', 'X2', 'Y2'][i];
  const box = field(axis, axis, i % 2 ? -0.25 : 0, i % 2 ? 1.25 : 1, value, n => {
    curve[i] = n;
    render(i);
  });
  $('coords').append(box);
  return box.firstChild;
});

for (const [label, points] of Object.entries(presets)) {
  const button = document.createElement('button');
  button.innerHTML = `<svg viewBox="-6 -6 112 112"><path d="${curvePath(points)}"/></svg>${label}`;
  button.onclick = () => {
    points.forEach((n, i) => curve[i] = n);
    render();
  };
  $('presets').append(button);
}

function render(editingIndex) {
  const preset = Object.keys(presets).find(key => presets[key].every((n, i) => n === curve[i]));
  $('name').textContent = preset || '自定义';
  for (const button of $('presets').children) {
    button.setAttribute('aria-pressed', button.textContent === preset);
  }
  coords.forEach((input, i) => {
    // A touch drag can leave the number field focused. Preserve only direct typing.
    if (i !== editingIndex) input.value = input.defaultValue = curve[i];
  });
  $('curve').setAttribute('d', curvePath(curve));
  $('area').setAttribute('d', curvePath(curve) + 'V100Z');
  handles.forEach((handle, i) => {
    const x = curve[i*2] * 100;
    const y = 100 - curve[i*2+1] * 100;
    handle.style.left = x + '%';
    handle.style.top = y + '%';
    $('line' + (i+1)).setAttribute('d', `M${i*100} ${100-i*100}L${x} ${y}`);
  });
  splitHandles();
  play();
}

// Clip the upper target at the midpoint, so its visible color and hit area agree.
function splitHandles() {
  const { width, height } = $('plot').getBoundingClientRect();
  const dx = (curve[2] - curve[0]) * width;
  const dy = (curve[1] - curve[3]) * height;
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  const gap = horizontal ? dx : dy;
  const insets = ['0', '0', '0', '0'];
  const edge = horizontal ? (gap < 0 ? 1 : 3) : (gap < 0 ? 2 : 0);
  insets[edge] = `max(0px, 50% - ${Math.abs(gap) / 2}px)`;
  handles[1].style.clipPath = `inset(${insets.join(' ')})`;
}
new ResizeObserver(splitHandles).observe($('plot'));

handles.forEach((handle, i) => {
  handle.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    handle.setPointerCapture(event.pointerId);
    const rect = $('plot').getBoundingClientRect();
    const [x, y] = curve.slice(i*2);
    handle.onpointermove = move => {
      if (move.pointerId !== event.pointerId) return;
      const dx = (move.clientX - event.clientX) / rect.width;
      const dy = (move.clientY - event.clientY) / rect.height;
      curve[i*2] = +clamp(x + dx, 0, 1).toFixed(3);
      curve[i*2+1] = +clamp(y - dy, -0.25, 1.25).toFixed(3);
      render();
    };
  };
  handle.onlostpointercapture = () => {
    handle.onpointermove = null;
    play();
  };
});
render();

let timer;
function say(text) {
  $('notice').textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => $('notice').textContent = '', 4500);
}

$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(params());
    say('已复制曲线和时长');
  } catch {
    const range = document.createRange();
    range.selectNodeContents($('params'));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    say(document.execCommand('copy') ? '已复制曲线和时长' : '请手动复制选中的参数');
  }
};

let promptEvent;
$('install').hidden = matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  promptEvent = event;
});
addEventListener('appinstalled', () => {
  $('install').hidden = true;
  say('已安装为应用');
});
$('install').onclick = () => {
  if (/SamsungBrowser/i.test(navigator.userAgent)) {
    say('三星浏览器的 WebAPK 可能触发安全警告，请改用最新版 Chrome 安装');
  } else if (promptEvent) {
    promptEvent.prompt();
    promptEvent = null;
  } else {
    say('打开浏览器菜单或 Safari 分享菜单，选择「安装应用」或「添加到主屏幕」');
  }
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
