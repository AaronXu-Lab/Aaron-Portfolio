import { Run, FixedClock, W, lines, cleanSave, equip, clamp, upgrade, barAt } from './engine.mjs';
import { Painter, loadArt } from './renderer.mjs';
import { costs, milestones } from './progress.mjs';
import { Effects } from './audio.mjs';
import { Tilt } from './tilt.mjs';
import { frames } from './sprites.mjs';

const $ = (id) => document.getElementById(id);
const cup = $('cup');
const stage = $('stage'),
  canvas = $('world'),
  sheets = $('sheets'),
  panel = $('panel');
const key = 'ape-jump.local.v1';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const standalone = matchMedia('(display-mode: standalone)');
let persistent = true;
function latest(fallback) {
  let raw;
  try {
    raw = localStorage.getItem(key);
  } catch {
    persistent = false;
    return fallback;
  }
  if (raw === null) return fallback;
  try {
    return cleanSave(JSON.parse(raw));
  } catch {
    // Malformed JSON should not lock an otherwise available save slot.
    return fallback;
  }
}
let save = latest(cleanSave());
function updateSave(edit) {
  // Re-read on every committed edit. A paused tab must not overwrite gems,
  // purchases or records accumulated by a different tab.
  const current = persistent ? latest(save) : save;
  const result = edit(current);
  save = cleanSave(current);
  try {
    if (persistent) localStorage.setItem(key, JSON.stringify(save));
  } catch {
    persistent = false;
  }
  return result;
}
const sound = new Effects(save.sound);
const tilt = new Tilt();
const clock = new FixedClock();
let painter,
  run,
  frameId = 0,
  sheet = '',
  scene = 'loading',
  returnFocus,
  installPrompt;
let cupPointer = null;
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
function cupState() {
  const hide = sheet || scene !== 'playing' || !run?.cupReady;
  if (cup.hidden !== !!hide) cup.hidden = !!hide;
}
function badgeCount() {
  const unread = save.earned.filter((id) => !save.seen.includes(id)).length;
  const badge = $('unread');
  badge.hidden = unread === 0;
  badge.textContent = String(unread);
  $('best').setAttribute('aria-label', unread ? '我的纪录，' + unread + ' 项新成就' : '我的纪录');
}
function controls() {
  badgeCount();
  cupState();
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
    run.resize(painter.h);
    paint(1);
  }
}
function announce(s) {
  $('status').textContent = s;
}
function paint(alpha) {
  cupState();
  if (run) painter.frame(run, alpha, rope, save.gems, run.stroke, !reduce.matches);
}
function loop(time) {
  frameId = 0;
  if (!run || sheet || document.hidden || scene !== 'playing') return;
  const alpha = clock.advance(time, step);
  paint(alpha);
  requestFrame();
}
function step(dt) {
  tilt.watch(run.playing && run.balloon);
  const axis = tilt.direction();
  run.steering =
    left || right
      ? Number(right) - Number(left)
      : run.stroke && run.balloon
        ? clamp((run.stroke.x - 180) / 125, -1, 1)
        : axis;
  run.step(dt);
}
function requestFrame() {
  if (!frameId && run && !sheet && !document.hidden && scene === 'playing')
    frameId = requestAnimationFrame(loop);
}
function freeze() {
  tilt.watch(false);
  if (frameId) cancelAnimationFrame(frameId);
  frameId = 0;
  clock.reset();
  run?.cancelStroke();
  cupPointer = null;
  left = right = false;
}
function keepScore(countRun = false) {
  if (!run || (!countRun && run.score <= save.sceneBest && run.maxChain <= save.combo)) return;
  updateSave((current) => {
    current.best = Math.max(current.best, run.score);
    current.sceneBest = Math.max(current.sceneBest, run.score);
    current.combo = Math.max(current.combo, run.maxChain);
    if (countRun) current.runs++;
  });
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
  cupState();
  for (const el of [$('menu'), $('controls'), canvas, cup]) el.inert = false;
  $('actions').replaceChildren();
}
function home() {
  freeze();
  keepScore();
  run?.dispose();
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
  run?.dispose();
  run = new Run({
    profile: save,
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
    case 'effect':
      sound.cue(d);
      break;
    case 'photo':
      sound.cue(33);
      sound.cue(34);
      break;
    case 'stopSound':
      sound.stop();
      break;
    case 'stopEffect':
      sound.halt(d);
      break;
    case 'coins':
      updateSave((current) => {
        current.gems += d;
      });
      break;
    case 'counter':
      updateSave((current) => {
        current.counts[d]++;
      });
      break;
    case 'achievement':
      updateSave((current) => {
        if (current.earned.includes(d.id)) return;
        current.earned.push(d.id);
        current.gems += d.reward;
      });
      announce('达成「' + d.title + '」，获得 ' + d.reward + ' 颗钻石');
      break;
    case 'record':
      if (run.best) announce('超过了上次的最高纪录。');
      break;
    case 'message':
      announce(d);
      break;
    case 'charged':
      announce('能量饮料蓄满，点右下角或按 B。');
      break;
    case 'balloon':
      announce(tilt.enabled ? '气球起飞，倾斜手机可以转向。' : '气球起飞，按住左右两侧可以转向。');
      break;
    case 'land':
      if (d === 1 && !run.line) announce('在脚下画出下一根弹线。');
      break;
    case 'pause':
      pause();
      break;
    case 'end':
      keepScore(true);
      run.cancelStroke();
      cupPointer = null;
      $('pause').hidden = true;
      $('controls').hidden = true;
      cupState();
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
  for (const el of [$('menu'), $('controls'), canvas, cup]) el.inert = true;
  sheets.hidden = false;
  cupState();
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
  if (run.balloon) sound.cue(7);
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
  modeSwitch();
  action('home', '返回主菜单', home);
  action('retry', '重新开始', start);
  action('start', '继续游戏', resume, 'round resume');
}
function result() {
  if (!run) return;
  const record = run.score > run.best;
  if (record) sound.cue(35);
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
        ? '提前在悟空脚下划出下一条弹线。'
        : run.maxChain < 3
          ? '连续三次落在弹线中央，触发超级跳。'
          : '香蕉杯蓄满后，点一下就能冲刺。') +
      '</small>',
    false,
  );
  const photo = document.createElement('canvas');
  photo.width = 720;
  photo.height = 302;
  photo.className = 'finish-photo';
  photo.setAttribute('aria-hidden', 'true');
  const ctx = photo.getContext('2d');
  const area = (name, x, y, w, h, a) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.drawImage(painter.art.sprites, ...frames[name], -w / 2, -h / 2, w, h);
    ctx.restore();
  };
  area('end', 360, 156, 386, 305, -0.065);
  if (record) area('newStamp', 526, 219, 136, 136, 0.15);
  $('body').prepend(photo);
  action('home', '返回主菜单', home);
  action('retry', '再来一次', start, 'primary');
  announce('本次 ' + run.score + ' 米，最佳 ' + save.best + ' 米。');
}
function modeSwitch() {
  const group = document.createElement('div');
  group.className = 'mode-choice';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', '弹线模式');
  const modes = ['固定弹线', '原版弹线'];
  const note = document.createElement('small');
  note.className = 'mode-note';
  function update() {
    const strict = run?.strict ?? save.strict;
    for (const [i, b] of [...group.children].entries())
      b.setAttribute('aria-pressed', String(!!i === strict));
    note.textContent = strict
      ? '沿虚线起跳。弹线随场景移动，建议下落时再画。'
      : '可提前画线。线停在松手位置，等待悟空落下。';
  }
  for (const [i, name] of modes.entries()) {
    const b = document.createElement('button');
    b.textContent = name;
    b.type = 'button';
    b.onclick = () => {
      updateSave((cur) => {
        cur.strict = !!i;
      });
      if (run) run.setStrict(save.strict);
      update();
      announce('已选择' + name);
    };
    group.append(b);
  }
  update();
  $('body').append(group, note);
  if (tilt.supported) {
    const button = document.createElement('button');
    button.className = 'profile-link tilt';
    button.type = 'button';
    const label = () => {
      button.setAttribute('aria-pressed', String(tilt.enabled));
      button.textContent = tilt.enabled ? '倾斜控制气球已开启' : '使用手机倾斜控制气球';
    };
    label();
    button.onclick = async () => {
      button.disabled = true;
      if (await tilt.toggle()) label();
      else button.textContent = '未开启倾斜，仍可按住两侧转向';
      button.disabled = false;
    };
    $('body').append(button);
  }
}
function help() {
  modal(
    'help',
    '怎么玩',
    '<div class="guide"><p><b>在脚下横划。</b>左键拖动或用手指划，松开就能放线。也可以用双指确定两端。弹线至少要有约六分之一屏宽。</p>' +
      '<p><b>瞄准中点。</b>连续命中中心触发强力连跳。注意树枝、蛛网和追上来的大猩猩。</p>' +
      '<p><b>收集香蕉。</b>能量杯蓄满后点击饮用。乘气球时按住左右两侧控制方向。</p>' +
      '<small>空格放线，方向键控制倾斜。B 喝饮料，P 暂停，M 切换声音。</small></div>',
  );
  modeSwitch();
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
  const next = document.createElement('button');
  next.className = 'profile-link';
  next.textContent = '我的成就　' + save.earned.length + ' / ' + milestones.length;
  next.onclick = achievements;
  $('body').append(next);
  action('start', '开始游戏', start, 'primary');
}
function achievements(mark = true) {
  modal(
    'achievements',
    '我的成就',
    '<p>已完成 ' + save.earned.length + ' / ' + milestones.length + '</p><ul class="badges"></ul>',
  );
  const ul = $('body').querySelector('.badges');
  for (const m of milestones) {
    const done = save.earned.includes(m.id),
      n = Math.min(m.goal, barAt(save, m.track));
    const li = document.createElement('li');
    li.className = done ? 'done' : '';
    li.innerHTML =
      '<div><b>' +
      m.title +
      '</b><small>' +
      m.action +
      ' ' +
      number(m.goal) +
      m.unit +
      '</small><progress max="' +
      m.goal +
      '" value="' +
      (done ? m.goal : n) +
      '"></progress></div><span>' +
      (done ? '已达成' : gem + ' ' + m.reward) +
      '</span>';
    ul.appendChild(li);
  }
  if (mark && save.earned.some((id) => !save.seen.includes(id)))
    updateSave((cur) => {
      cur.seen = cur.earned.slice();
    });
  badgeCount();
  action(null, '回到纪录', scores, 'primary');
}
function shop() {
  modal(
    'shop',
    '能力升级',
    '<div>我的钻石　' +
      gem +
      '<b>' +
      number(save.gems) +
      '</b></div><ul class="shop-list upgrades"></ul>',
  );
  const ul = $('body').querySelector('ul');
  const products = [
    ['蹦床', '提升弹跳能力'],
    ['能量饮料', '增强冲刺能力'],
    ['迈达斯之手', '提高高级宝石出现机会'],
  ];
  for (const [i, [name, description]] of products.entries()) {
    const current = save.levels[i],
      price = costs[i][current];
    const item = document.createElement('li');
    item.innerHTML =
      '<div><b>' +
      name +
      '</b><span class="lv">Lv.' +
      (current + 1) +
      '</span><small>' +
      description +
      '</small></div>';
    const b = document.createElement('button');
    b.innerHTML = price ? gem + number(price) : '已满级';
    b.disabled = !price || save.gems < price;
    b.type = 'button';
    b.setAttribute(
      'aria-label',
      name + '，' + (price ? '花费 ' + price + ' 颗钻石升级' : '已满级'),
    );
    b.onclick = () => {
      let advanced = false;
      const bonuses = updateSave((cur) => {
        if (cur.levels[i] !== current || cur.gems < price) return [];
        advanced = true;
        return upgrade(cur, i);
      });
      if (advanced) sound.play('gem');
      shop();
      if (advanced) {
        const message =
          name +
          '已升至 ' +
          (current + 2) +
          ' 级' +
          (bonuses.length
            ? '，成就奖励 ' + bonuses.reduce((sum, badge) => sum + badge.reward, 0) + ' 颗钻石'
            : '');
        $('body').querySelector('.buy-note').textContent = message;
        announce(message);
      }
    };
    item.append(b);
    ul.append(item);
  }
  const hint = document.createElement('small');
  hint.className = 'buy-note';
  hint.textContent = '用游戏里收集的钻石升级。';
  $('body').append(hint);
  const other = document.createElement('button');
  other.className = 'profile-link';
  other.textContent = '弹线配色';
  other.onclick = colors;
  $('body').append(other);
  action('start', '开始游戏', start, 'primary');
}
function colors() {
  modal(
    'colors',
    '弹线配色',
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
      if (!updateSave((current) => equip(current, s.id))) {
        colors();
        return;
      }
      sound.play('gem');
      rope = s;
      colors();
      announce('已使用' + s.name + '弹线');
    });
    row.append(b);
    ul.append(row);
  }
  action('start', '开始游戏', start, 'primary');
  const other = document.createElement('button');
  other.className = 'profile-link';
  other.textContent = '能力升级';
  other.onclick = shop;
  $('body').append(other);
}
function toggleSound() {
  updateSave((current) => {
    current.sound = !current.sound;
  });
  sound.set(save.sound);
  if (save.sound && run?.balloon && !sheet) sound.cue(7);
  sound.play('menu');
  controls();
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
function begin(e) {
  if (!run?.playing || sheet || e.button !== 0) return;
  const dual = e.pointerType === 'touch' && !!run.stroke && !cupPointer;
  if (e.isPrimary === false && !dual) return;
  e.preventDefault();
  sound.unlock();
  const { x, y } = pointer(e);
  if (!dual) {
    run.cancelStroke();
    cupPointer = e.currentTarget === cup ? { id: e.pointerId, x, y } : null;
  }
  if (!cupPointer && !run.beginStroke(x, y, e.pointerId, dual)) return;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* window receives the release */
  }
}
canvas.addEventListener('pointerdown', begin);
cup.addEventListener('pointerdown', begin);
function useJuice() {
  if (run?.playing && !sheet && run.drink()) {
    cupState();
    canvas.focus({ preventScroll: true });
    return true;
  }
  return false;
}
cup.addEventListener('click', (e) => {
  if (e.detail === 0) useJuice();
});
function trackStroke(e) {
  if (
    !run?.playing ||
    sheet ||
    (run.stroke?.id !== e.pointerId &&
      run.stroke?.other !== e.pointerId &&
      cupPointer?.id !== e.pointerId)
  )
    return;
  const { x, y } = pointer(e);
  if (cupPointer) {
    if (Math.hypot(x - cupPointer.x, y - cupPointer.y) < 15) return;
    run.beginStroke(cupPointer.x, cupPointer.y, e.pointerId);
    cupPointer = null;
  }
  run.moveStroke(x, y, e.pointerId);
}
window.addEventListener('pointermove', trackStroke);
window.addEventListener('pointerup', (e) => {
  if (!run?.playing || sheet) return;
  if (cupPointer?.id === e.pointerId) {
    const { x, y } = pointer(e),
      from = cupPointer;
    cupPointer = null;
    if (Math.hypot(x - from.x, y - from.y) < 15) useJuice();
    else run.place(from.x, from.y, x, y);
    return;
  }
  if (run.stroke?.id !== e.pointerId && run.stroke?.other !== e.pointerId) return;
  const { x, y } = pointer(e);
  run.endStroke(x, y, e.pointerId);
});
// The window still receives moves and up after a capture transfer. Only a
// real cancel, blur or explicit pause should discard an unfinished stroke.
window.addEventListener('pointercancel', (e) => {
  if (cupPointer?.id === e.pointerId) cupPointer = null;
  run?.cancelStroke(e.pointerId);
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || scene === 'loading') return;
  const k = e.code;
  if (!sheet) {
    if (k === 'ArrowLeft') left = true;
    if (k === 'ArrowRight') right = true;
  }
  if (e.repeat) {
    if (k === 'Space' && !sheet) e.preventDefault();
    return;
  }
  if (sheet) {
    if (k === 'Escape') {
      e.preventDefault();
      if (sheet === 'results') home();
      else closeModal();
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
  if (k === 'KeyB' && scene === 'playing') {
    e.preventDefault();
    useJuice();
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
  if (
    e.target instanceof HTMLButtonElement &&
    (e.target === cup || scene === 'menu' || k === 'Enter')
  )
    return;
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
  run?.cancelStroke();
  cupPointer = null;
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
  if (e.key !== key || !persistent) return;
  save = latest(cleanSave());
  rope = lines.find((s) => s.id === save.selected);
  if (sound.enabled !== save.sound) sound.set(save.sound);
  if (run && run.playing) run.best = Math.max(save.best, run.best);
  if (!painter) return;
  controls();
  if (sheet === 'achievements') achievements(false);
  if (sheet === 'shop') shop();
  else if (sheet === 'colors') colors();
  else if (sheet === 'scores') scores();
  else if (run && sheet) paint(1);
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
      const sw = navigator.serviceWorker;
      let active = sw.controller;
      sw.addEventListener('controllerchange', () => {
        const wasControlled = active !== null;
        active = sw.controller;
        // Never reload a live run. The new cache is used on the next navigation.
        if (wasControlled && active) {
          if (scene === 'menu' && !sheet) location.reload();
          else announce('新版已就绪，下次打开时生效。');
        }
      });
      // An installed worker can serve the entire game offline. WebKit still
      // tries a network request for sw.js on register(), even from a cache hit.
      const register = () =>
        sw.register('./sw.js', { scope: './', updateViaCache: 'none' }).catch(() => {});
      if (navigator.onLine) register();
      else window.addEventListener('online', register, { once: true });
    }
  } catch (err) {
    console.error(err);
    $('loading-text').textContent = '游戏没能加载，请检查网络。';
    $('reload').hidden = false;
  }
}
init();
