import { Run, FixedClock, W, lines, cleanSave, equip, clamp } from './engine.mjs';
import { Painter, loadArt } from './paint.mjs';
import { Effects } from './audio.mjs';

const $ = (id) => document.getElementById(id);
const stage = $('stage'),
  canvas = $('world'),
  sheets = $('sheets'),
  panel = $('panel');
const key = 'ape-jump.local.v1';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const standalone = matchMedia('(display-mode: standalone)');
let save;
try {
  save = cleanSave(JSON.parse(localStorage.getItem(key)));
} catch {
  save = cleanSave();
}
let persistent = true;
function store() {
  try {
    localStorage.setItem(key, JSON.stringify(save));
  } catch {
    persistent = false;
  }
}
const sound = new Effects(save.sound);
const clock = new FixedClock();
let painter,
  run,
  drag,
  frameId = 0,
  sheet = '',
  scene = 'loading',
  returnFocus,
  installPrompt;
let left = false,
  right = false;
let rope = lines.find((s) => s.id === save.selected);
const icon = (id) => '<svg aria-hidden="true"><use href="./assets/icons.svg#' + id + '"/></svg>';
const gem = '<i class="gem" aria-hidden="true"></i>';
const number = (n) => n.toLocaleString('zh-CN');
let didInstall = false;
const installed = () => didInstall || standalone.matches || navigator.standalone === true;
const isSamsung = () => /SamsungBrowser/i.test(navigator.userAgent);
const isIOS = () =>
  /iP(ad|hone|od)/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const canExpand = () =>
  !!(document.fullscreenEnabled && document.documentElement.requestFullscreen);
function controls() {
  $('install').hidden = scene !== 'menu' || installed();
  $('expand').hidden = !canExpand();
  $('expand').innerHTML = icon(document.fullscreenElement ? 'windowed' : 'fullscreen');
  const label = document.fullscreenElement ? '退出全屏' : '进入全屏';
  $('expand').setAttribute('aria-label', label);
  $('expand').title = label;
  $('sound').innerHTML = icon(save.sound ? 'audio' : 'silent');
  $('sound').setAttribute('aria-pressed', String(save.sound));
  $('sound').title = save.sound ? '关闭声音（M）' : '打开声音（M）';
  $('pause').hidden = scene !== 'playing' || !run?.playing;
  $('best-value').hidden = !save.best;
  $('best-value').textContent = number(save.best) + ' m';
}
function safeArea() {
  if (!painter) return;
  const css = getComputedStyle(document.querySelector('.insets'));
  const r = canvas.getBoundingClientRect();
  if (!r.width) return;
  const px = W / r.width;
  painter.top = (parseFloat(css.paddingTop) || 0) * px;
  painter.bottom = (parseFloat(css.paddingBottom) || 0) * px;
}
function size() {
  if (!painter) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const css = getComputedStyle(document.querySelector('.insets'));
  painter.resize(
    rect.width,
    rect.height,
    window.devicePixelRatio || 1,
    parseFloat(css.paddingTop) || 0,
    parseFloat(css.paddingBottom) || 0,
  );
  if (scene === 'menu') painter.menu();
  else if (run) {
    drag = null;
    run.resize(painter.h);
    paint(1);
  }
}
function announce(s) {
  $('status').textContent = s;
}
function paint(alpha) {
  if (run) painter.frame(run, alpha, rope, save.gems, drag, !reduce.matches);
}
function loop(time) {
  frameId = 0;
  if (!run || sheet || document.hidden || scene !== 'playing') return;
  const alpha = clock.advance(time, step);
  paint(alpha);
  requestFrame();
}
function step(dt) {
  run.step(dt);
}
function requestFrame() {
  if (!frameId && run && !sheet && !document.hidden && scene === 'playing')
    frameId = requestAnimationFrame(loop);
}
function freeze() {
  if (frameId) cancelAnimationFrame(frameId);
  frameId = 0;
  clock.reset();
  drag = null;
  left = right = false;
}
function keepScore() {
  if (!run) return;
  save.best = Math.max(save.best, run.score);
  save.combo = Math.max(save.combo, run.maxChain);
  store();
}
function change(value) {
  scene = value;
  stage.dataset.scene = scene;
  $('menu').hidden = scene !== 'menu';
  $('controls').hidden = scene === 'loading';
  $('loading').hidden = scene !== 'loading';
  canvas.tabIndex = scene === 'playing' ? 0 : -1;
  controls();
}
function dismiss() {
  sheet = '';
  sheets.hidden = true;
  for (const el of [$('menu'), $('controls'), canvas]) el.inert = false;
  $('actions').replaceChildren();
}
function home() {
  freeze();
  keepScore();
  run = null;
  sound.stop();
  painter.effects.length = 0;
  dismiss();
  change('menu');
  painter.menu();
  if (document.activeElement !== document.body) document.activeElement.blur();
  announce('开始游戏');
}
function start() {
  freeze();
  keepScore();
  dismiss();
  sound.stop();
  sound.unlock();
  sound.play('menu');
  painter.effects.length = 0;
  safeArea();
  run = new Run({
    height: painter.h,
    best: save.best,
    seed: (Math.random() * 0xffffffff) >>> 0,
    emit: gameEvent,
  });
  change('playing');
  canvas.focus({ preventScroll: true });
  paint(1);
  requestFrame();
  announce('在悟空脚下划线，或按空格开始。');
}
function gameEvent(type, d) {
  switch (type) {
    case 'line':
      sound.play('line');
      break;
    case 'land':
      sound.play('land');
      break;
    case 'wall':
      sound.play('wall');
      break;
    case 'bounce':
      sound.play(d.combo >= 3 ? 'good' : 'jump', 1 + Math.min(d.combo, 5) * 0.035);
      if (d.combo > 1) announce('连续命中 ' + d.combo + ' 次');
      painter.burst(type, d, run);
      break;
    case 'pick':
      if (d.kind === 'gem') {
        save.gems++;
        store();
        sound.play('gem');
      } else if (d.kind === 'bubble') sound.play('bubble');
      else if (d.kind !== 'balloon') sound.play('banana', 1 + run.charge * 0.035);
      painter.burst(type, d, run);
      break;
    case 'boost':
      sound.play('boost');
      painter.burst(type, d, run);
      break;
    case 'hit':
      sound.play(d.kind === 'web' ? 'web' : 'hit');
      painter.burst(type, d, run);
      break;
    case 'pop':
      painter.burst(type, d, run);
      break;
    case 'record':
      sound.play('record');
      painter.burst(type, d, run);
      break;
    case 'end':
      save.runs++;
      keepScore();
      drag = null;
      $('pause').hidden = true;
      sound.play('end');
      break;
    case 'results':
      result();
      break;
  }
}
function action(symbol, label, handler, style = 'round') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = style;
  b.title = label;
  b.setAttribute('aria-label', label);
  b.innerHTML = (symbol ? icon(symbol) : '') + (style === 'primary' ? label : '');
  b.addEventListener('click', handler);
  $('actions').append(b);
  return b;
}
function modal(name, title, html, closable = true) {
  if (!sheet) returnFocus = document.activeElement;
  sheet = name;
  freeze();
  $('panel-title').textContent = title;
  $('body').innerHTML = html;
  $('close').hidden = !closable;
  $('actions').replaceChildren();
  for (const el of [$('menu'), $('controls'), canvas]) el.inert = true;
  sheets.hidden = false;
  panel.scrollTop = 0;
  panel.focus({ preventScroll: true });
}
function closeModal() {
  if (!sheet || sheet === 'results') return;
  if (sheet === 'pause') {
    resume();
    return;
  }
  dismiss();
  sound.play('close');
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
}
function resume() {
  if (!run || sheet !== 'pause') return;
  dismiss();
  clock.reset();
  sound.unlock();
  sound.play('close');
  canvas.focus({ preventScroll: true });
  requestFrame();
  announce('继续游戏');
}
function pause() {
  if (!run?.playing || sheet) return;
  sound.stop();
  keepScore();
  modal(
    'pause',
    '暂停',
    '<p>本次高度</p><div class="result">' +
      number(run.score) +
      ' m</div>' +
      '<div class="summary">最佳 ' +
      number(save.best) +
      ' m　' +
      gem +
      number(save.gems) +
      '</div>',
    false,
  );
  action('home', '返回主菜单', home);
  action('retry', '重新开始', start);
  action('start', '继续游戏', resume, 'round resume');
}
function result() {
  if (!run) return;
  const record = run.score > run.best;
  modal(
    'results',
    record ? '新纪录！' : '本次得分',
    '<div class="result">' +
      number(run.score) +
      ' m</div>' +
      '<div class="summary">最佳 ' +
      number(save.best) +
      ' m　' +
      gem +
      ' +' +
      run.gems +
      '</div>' +
      '<p>连续命中 ' +
      run.maxChain +
      ' 次 · 香蕉 ' +
      run.bananas +
      ' 根</p>' +
      '<small>' +
      (run.bounces < 2
        ? '等悟空下落，在脚下再划一条线。'
        : '线越短，落点越靠近中心，就能弹得越高。') +
      '</small>',
    false,
  );
  action('home', '返回主菜单', home);
  action('retry', '再来一次', start, 'primary');
  announce('本次 ' + run.score + ' 米，最佳 ' + save.best + ' 米。');
}
function help() {
  modal(
    'help',
    '怎么玩',
    '<div class="guide"><p><b>在脚下划线。</b>等悟空下落，横划一条弹线接住他。点一下也能画出短线。</p>' +
      '<p><b>用斜线转向。</b>悟空会弹向较低的一端。落在线中央可以连跳。</p>' +
      '<p>吃满 8 根香蕉就能冲刺。气泡能护身，钻石可换弹线。避开刺球和蛛网！</p>' +
      '<small>键盘用空格画线，按住 ← 或 → 改变角度。P 暂停，M 切换声音。</small><small class="credit">原作 Com2uS · 非官方 H5 改编版</small></div>',
  );
  action('start', '开始游戏', start, 'primary');
}
function scores() {
  modal(
    'scores',
    '我的纪录',
    '<p>最高纪录</p><div class="result">' +
      number(save.best) +
      ' m</div><ul>' +
      '<li>最长连跳 <b>' +
      number(save.combo) +
      ' 次</b></li><li>完成挑战 <b>' +
      number(save.runs) +
      ' 局</b></li>' +
      '<li>钻石 <b>' +
      gem +
      ' ' +
      number(save.gems) +
      '</b></li></ul><small>' +
      (persistent ? '纪录保存在当前浏览器。' : '浏览器未开放存储，纪录只在本次游玩中保留。') +
      '</small>',
  );
  action('start', '开始游戏', start, 'primary');
}
function shop() {
  modal(
    'shop',
    '弹线商店',
    '<div>我的钻石　' +
      gem +
      ' <b>' +
      number(save.gems) +
      '</b></div><ul class="shop-list"></ul><small>在游戏里收集钻石，兑换喜欢的颜色。</small>',
  );
  const ul = $('body').querySelector('ul');
  for (const s of lines) {
    const current = s.id === save.selected,
      owned = save.owned.includes(s.id);
    const row = document.createElement('li');
    row.innerHTML =
      '<span class="sample" style="--rim:' +
      s.rim +
      ';--shine:' +
      s.core +
      '"></span><b>' +
      s.name +
      '</b>';
    const b = document.createElement('button');
    b.disabled = current || (!owned && s.price > save.gems);
    if (current) b.className = 'equipped';
    b.innerHTML = current ? '使用中' : owned ? '使用' : gem + s.price;
    b.setAttribute(
      'aria-label',
      s.name + '，' + (current ? '使用中' : owned ? '使用' : '兑换需要 ' + s.price + ' 颗钻石'),
    );
    b.addEventListener('click', () => {
      if (!equip(save, s.id)) return;
      sound.play('gem');
      rope = s;
      store();
      shop();
      announce('已使用' + s.name + '弹线');
    });
    row.append(b);
    ul.append(row);
  }
  action('start', '开始游戏', start, 'primary');
}
function toggleSound() {
  save.sound = !save.sound;
  sound.set(save.sound);
  sound.play('menu');
  controls();
  store();
}
async function expand() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    announce('当前浏览器暂时无法进入全屏。');
  }
}
async function install() {
  if (installPrompt && !isSamsung()) {
    const p = installPrompt;
    installPrompt = null;
    try {
      await p.prompt();
      await p.userChoice;
      return;
    } catch {}
  }
  const hint = isSamsung()
    ? '三星浏览器安装 WebAPK 时可能触发 Android 安全警告。请在最新版 Chrome 中打开本页，在菜单中选择「安装应用」或「添加到主屏幕」。'
    : isIOS()
      ? '在 Safari 打开本页，轻点「分享」，选择「添加到主屏幕」，然后轻点「添加」。'
      : /Android/i.test(navigator.userAgent)
        ? '在最新版 Chrome 打开本页，点右上角菜单，选择「添加到主屏幕」或「安装应用」。'
        : '在 Chrome 或 Edge 的地址栏点击安装图标，也可以在浏览器菜单中选择「安装应用」。Safari 请选「文件」中的「添加到程序坞」。';
  modal('install', '安装应用', '<p class="install-copy">' + hint + '</p>');
  action(null, '知道了', closeModal, 'primary');
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  controls();
});
window.addEventListener('appinstalled', () => {
  didInstall = true;
  installPrompt = null;
  $('install').hidden = true;
  if (sheet === 'install') closeModal();
});
standalone.addEventListener('change', controls);
document.addEventListener('fullscreenchange', () => {
  controls();
  size();
});
for (const [id, handler] of Object.entries({
  start,
  pause,
  how: help,
  best: scores,
  shop,
  sound: toggleSound,
  expand,
  install,
  close: closeModal,
  reload: () => location.reload(),
})) {
  $(id).addEventListener('click', () => {
    if (id !== 'sound') sound.unlock();
    handler();
  });
}
sheets.addEventListener('click', (e) => {
  if (e.target === sheets && sheet !== 'pause') closeModal();
});
function pointer(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: clamp(((e.clientX - rect.left) * W) / rect.width, 6, W - 6),
    y: clamp(((e.clientY - rect.top) * painter.h) / rect.height, 16, painter.h - 12),
  };
}
canvas.addEventListener('pointerdown', (e) => {
  if (!run?.playing || sheet || drag || !e.isPrimary || e.button !== 0) return;
  e.preventDefault();
  sound.unlock();
  canvas.setPointerCapture(e.pointerId);
  const { x, y } = pointer(e);
  drag = { ax: x, ay: y, x, y, id: e.pointerId };
});
canvas.addEventListener('pointermove', (e) => {
  if (drag?.id !== e.pointerId) return;
  const { x, y } = pointer(e);
  drag.x = x;
  drag.y = y;
});
canvas.addEventListener('pointerup', (e) => {
  if (drag?.id !== e.pointerId) return;
  const { x, y } = pointer(e);
  run.place(drag.ax, drag.ay, x, y);
  drag = null;
});
for (const event of ['pointercancel', 'lostpointercapture'])
  canvas.addEventListener(event, (e) => {
    if (drag?.id === e.pointerId) drag = null;
  });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || scene === 'loading') return;
  const k = e.code;
  if (k === 'ArrowLeft') left = true;
  if (k === 'ArrowRight') right = true;
  if (e.repeat) return;
  if (sheet) {
    if (k === 'Escape') {
      e.preventDefault();
      closeModal();
    }
    if (k === 'KeyP' && sheet === 'pause') {
      e.preventDefault();
      resume();
    }
    if ((k === 'Space' || k === 'Enter') && e.target === panel) {
      e.preventDefault();
      if (sheet === 'pause') resume();
      else if (sheet === 'results') start();
      else closeModal();
    }
    if (k === 'Tab') {
      const choices = Array.from(panel.querySelectorAll('button:not([hidden]):not(:disabled)'));
      if (choices.length) {
        const next = choices.indexOf(document.activeElement);
        if (
          next < 0 ||
          (!e.shiftKey && next === choices.length - 1) ||
          (e.shiftKey && next === 0)
        ) {
          e.preventDefault();
          choices[e.shiftKey ? choices.length - 1 : 0].focus();
        }
      }
    }
    return;
  }
  if (k === 'KeyM') {
    toggleSound();
    return;
  }
  if (k === 'KeyP' || k === 'Escape') {
    pause();
    return;
  }
  if (e.target instanceof HTMLButtonElement && (scene === 'menu' || k === 'Enter')) return;
  if (k === 'Space' || (k === 'Enter' && scene === 'menu')) {
    e.preventDefault();
    sound.unlock();
    if (scene === 'menu') start();
    else if (run?.playing) run.quick(Number(right) - Number(left));
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft') left = false;
  if (e.code === 'ArrowRight') right = false;
});
function leave() {
  left = right = false;
  drag = null;
  sound.stop();
  keepScore();
  pause();
  if (document.hidden) freeze();
}
window.addEventListener('blur', leave);
window.addEventListener('pagehide', leave);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leave();
  else {
    clock.reset();
    requestFrame();
  }
});
window.addEventListener('pageshow', () => {
  if (painter) size();
});
window.addEventListener('storage', (e) => {
  if (e.key !== key || run) return;
  try {
    save = cleanSave(JSON.parse(e.newValue));
    rope = lines.find((s) => s.id === save.selected);
    sound.set(save.sound);
    controls();
    if (sheet === 'shop') shop();
  } catch {}
});
async function init() {
  try {
    const [art] = await Promise.all([
      loadArt(),
      ...Array.from(document.querySelectorAll('#menu img'), (i) => i.decode()),
    ]);
    painter = new Painter(canvas, art);
    size();
    home();
    new ResizeObserver(size).observe(stage);
    new ResizeObserver(() => {
      safeArea();
      if (run && sheet) paint(1);
      if (scene === 'menu') painter.menu();
    }).observe(document.querySelector('.insets'), { box: 'border-box' });
    window.visualViewport?.addEventListener('resize', safeArea);
    if ('serviceWorker' in navigator && window.isSecureContext) {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    }
  } catch (err) {
    console.error(err);
    $('loading-text').textContent = '游戏没能加载，请检查网络。';
    $('reload').hidden = false;
  }
}
init();
