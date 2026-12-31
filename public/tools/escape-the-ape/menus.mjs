import { gameLanguage, cycleLanguage, medalText } from './language.mjs';
import { playStory } from './story.mjs';
import { shopCount, unseen } from './menu-model.mjs';
import { art, countBadge, iconButton, labelButton, tabBar } from './menu-view.mjs';
import { createShop } from './shop.mjs';
import { milestones } from './progress.mjs';
import { barAt } from './engine.mjs';
import { staff } from './staff.mjs';

const number = (n) => n.toLocaleString('zh-CN');
const $ = (id) => document.getElementById(id);
const gem = () => art('gem', '', 23);
const forest = () => art('background', 'leaf-wall');
function feature(label, title, picture) {
  return `<button type="button" data-cmd="${label}" title="${title}" aria-label="${title}">${art(picture)}</button>`;
}

export function createMenus(api) {
  const { getSave, getRun, getSheet, updateSave, announce, sound, modal, home, start, resume } =
    api;
  const body = $('body'),
    actions = $('actions'),
    closeButton = $('close'),
    panel = $('panel');
  let rankIndex = 0,
    prev = '',
    readIds = [],
    badgesFromShop = false;
  let receipt = null,
    stopPresentation;
  function show(name, title, html, closable = true) {
    stopPresentation?.();
    stopPresentation = undefined;
    modal(name, title, html, closable, true);
  }
  function banner(awards) {
    let bar = document.createElement('div');
    bar.className = 'reward-banner';
    bar.setAttribute('role', 'status');
    bar.textContent = awards.map((a) => a.title + ' +' + a.reward).join('　');
    body.append(bar);
    setTimeout(() => bar.remove(), 2200);
  }
  const shop = createShop({
    body,
    panel,
    closeButton,
    getSave,
    updateSave,
    show,
    announce,
    sound,
    banner,
    showAwards: () => {
      badgesFromShop = true;
      rank(2);
    },
  });

  function populate() {
    const { chinese, traditional, code } = gameLanguage();
    const heading = $('game-title');
    heading.querySelector('img').hidden = !chinese;
    heading.querySelector('.slice')?.remove();
    if (!chinese)
      heading.insertAdjacentHTML('beforeend', art(code === 'ko' ? 'koreanTitle' : 'latinTitle'));
    heading.setAttribute(
      'aria-label',
      chinese ? '悟空蹦蹦蹦' : code === 'ko' ? '몽키 점프' : 'Escape the Ape',
    );
    $('tree-sign').innerHTML = art('parrot', 'parrot');
    $('start').innerHTML = art(
      !chinese ? 'latinBoard' : traditional ? 'traditionalBoard' : 'board',
    );
    $('shop').innerHTML = art(chinese ? 'storeSign' : 'latinStore') + countBadge(0, 'shop-count');
    $('settings').innerHTML = art('gear');
    $('best').innerHTML = art('podium') + '<span id="best-value" class="sr"></span>';
    $('achievements').innerHTML = art('trophy') + countBadge(0, 'unread');
    $('copyright').innerHTML = art('copyright');
  }
  function updateCounts() {
    const save = getSave(),
      num = unseen(save).length,
      deals = shopCount(save);
    for (const [name, n] of [
      ['unread', num],
      ['shop-count', deals],
    ]) {
      const e = $(name);
      e.hidden = !n;
      e.querySelector('b').textContent = String(n);
    }
    $('achievements').setAttribute(
      'aria-label',
      num ? '我的成就，' + num + ' 项新成就' : '我的成就',
    );
    $('shop').title = deals ? '商城，' + deals + ' 项可升级' : '商城';
    $('best').title = '排行榜和我的纪录';
  }
  function handle(container, callbacks) {
    for (const b of container.querySelectorAll('[data-cmd]')) {
      b.onclick = callbacks[b.dataset.cmd];
    }
  }
  function sub(kind) {
    prev = getSheet();
    sound.cue(26);
    if (kind === 'help') api.help();
    else api.colors();
  }
  function settings() {
    const save = getSave();
    const { name, code, next, chinese, traditional } = gameLanguage();
    const title = chinese ? (traditional ? 'traditionalSettings' : 'settings') : 'latinSettings';
    const credit = chinese ? (traditional ? 'traditionalCredits' : 'credits') : 'latinCredits';
    show(
      'settings',
      '设置',
      `${forest()}<section class="single-card options">
      ${art('card', 'card-back')}${art(title, 'setting-title', 110)}
      <div class="toggles">
        ${feature('sound', '声音', save.sound ? 'speaker' : 'mute')}
        ${feature('guide', '操作设置', 'gear')}
        ${feature('story', '播放开场动画', 'movie')}
      </div>
      <button type="button" class="lettering" data-cmd="language" aria-label="游戏语言 ${name}，切换至 ${next}" title="切换游戏语言">
        ${art('button')}<span lang="${code}">${name}</span>
      </button>
      <button type="button" class="lettering" data-cmd="credits" aria-label="制作名单">${art(credit, '', 172, 54)}</button>
      ${labelButton('弹线配色', 'colors', 'palette')}
    </section>`,
    );
    const b = body.querySelector('[data-cmd="sound"]');
    b.setAttribute('aria-pressed', String(save.sound));
    handle(body, {
      sound: () => {
        api.toggleSound();
        settings();
        body.querySelector('[data-cmd="sound"]').focus({ preventScroll: true });
      },
      guide: () => sub('help'),
      story,
      language: () => {
        cycleLanguage();
        sound.cue(26);
        populate();
        api.controls();
        settings();
        body.querySelector('[data-cmd="language"]').focus({ preventScroll: true });
      },
      colors: () => sub('colors'),
      credits: () => {
        sound.cue(26);
        credits();
      },
    });
  }
  async function story() {
    sound.cue(26);
    show(
      'story',
      '开场动画',
      `<span role="status" class="story-loading">正在载入开场动画…</span><canvas class="story-frame" width="640" height="1340" aria-label="悟空按地图找到宝石，惊醒了大猩猩。"></canvas>
      <button class="skip" type="button" data-cmd="skip" aria-label="跳过开场动画">${art('skip')}</button>`,
      false,
    );
    handle(body, {
      skip: () => {
        settings();
        sound.cue(27);
      },
    });
    // Decoding this optional atlas at startup would delay every new game.
    const canvas = body.querySelector('canvas');
    const status = body.querySelector('.story-loading');
    try {
      const sheet = await api.storyArt();
      if (!canvas.isConnected) return;
      status.remove();
      stopPresentation = playStory(canvas, sheet, sound, settings);
    } catch {
      if (canvas.isConnected) status.textContent = '动画加载失败，请跳过后重试。';
    }
  }
  function credits() {
    show(
      'credits',
      '制作名单',
      `${forest()}<div class="staff-roll" tabindex="0">
      <p>Escape the Ape　ver.1.1.2<br>Copyright 2011　Com2uS Corp.</p>
      ${staff.map((block) => `<p>${block}</p>`).join('')}
      <p>悟空蹦蹦蹦 · 非官方 H5 移植<br>网页操作图标　Phosphor Icons</p>
    </div>`,
    );
    const list = body.querySelector('.staff-roll');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Let the original credit roll run, or give scrolling to the reader
    // as soon as they interact.
    let raf,
      elapsed = 0,
      last;
    const advance = (now) => {
      if (!list.isConnected) return;
      if (last !== undefined) elapsed += Math.min(80, now - last);
      last = now;
      list.scrollTop = (elapsed * list.clientWidth) / 10000;
      if (list.scrollTop + list.clientHeight < list.scrollHeight - 1)
        raf = requestAnimationFrame(advance);
    };
    const stop = () => cancelAnimationFrame(raf);
    for (const input of ['pointerdown', 'wheel', 'keydown', 'focus'])
      list.addEventListener(input, stop, { passive: true });
    raf = requestAnimationFrame(advance);
    stopPresentation = stop;
  }
  function commitSeen() {
    if (!readIds.length) return;
    const ids = readIds;
    readIds = [];
    const todo = unseen(getSave()).filter((id) => ids.includes(id));
    if (todo.length)
      updateSave((save) => {
        save.seen = [...new Set([...save.seen, ...todo.filter((id) => save.earned.includes(id))])];
      });
    updateCounts();
  }
  function rankContent(tab, save) {
    if (tab === 0) {
      return `<div class="world-page">
        <p>全球排行需要登录 Com2uS Hub。<br>网页版仅保存本机纪录。</p>
        ${labelButton('我的纪录', 'local')}
      </div>`;
    }
    if (tab === 1) {
      return `<div class="single-card local-page">${art('card', 'card-back')}
        <h3>我的纪录</h3><div class="stats">
          <span>最佳成绩</span><strong>${number(save.best)}m</strong>
          <div>最长连跳 <b>${number(save.combo)} 次</b></div>
          <div>完成挑战 <b>${number(save.runs)} 局</b></div>
          <div>宝石 <b>${number(save.gems)}</b></div>
          <div>成就 <b>${save.earned.length} / ${milestones.length}</b></div>
          <div class="local-note">${api.persistent() ? '纪录保存在当前浏览器。' : '本次游玩结束后无法保存。'}</div>
        </div></div>`;
    }
    const list = milestones
      .map(medalText)
      .map((m) => {
        const done = save.earned.includes(m.id),
          fresh = done && !save.seen.includes(m.id);
        const progress = done ? m.goal : Math.min(m.goal, barAt(save, m.track));
        const prize = done ? '已达成' : '奖励 ' + m.reward + ' 颗宝石';
        const label = `${m.title}，${m.description}，${progress} / ${m.goal}，${prize}${fresh ? '，新成就' : ''}`;
        return `<li aria-label="${label}" title="${label}" data-goal="${m.id}">
        ${art('row', 'row-bg')}${art('badge' + (done ? m.id + 1 : 0), 'medal')}
        <div class="challenge" lang="${gameLanguage().code}"><span>${m.title}</span><span>${m.description}</span></div>
        <div class="prize">${art(done ? 'done' : 'reward')}
          ${done ? '' : `<span>${m.reward}</span>`}${fresh ? art('new', 'fresh') : ''}</div>
        </li>`;
      })
      .join('');
    return `<div class="medal-frame"><ul tabindex="0" class="tasks" aria-label="我的成就，已完成 ${save.earned.length} / ${milestones.length}">${list}</ul><i class="rail" aria-hidden="true"></i></div>`;
  }
  function rank(tab, scroll = 0) {
    if (getSheet() === 'achievements' && tab !== 2) commitSeen();
    const save = getSave();
    rankIndex = tab;
    const unread = unseen(save);
    if (tab === 2) readIds = unread;
    show(
      ['ranking', 'scores', 'achievements'][tab],
      ['全球排行', '我的纪录', '我的成就'][tab],
      `<section class="rank-page">${tabBar('rank', tab, [0, 0, unread.length])}${rankContent(tab, save)}</section>`,
    );
    for (const b of body.querySelectorAll('[data-tab]')) {
      b.onclick = () => {
        if (tab !== +b.dataset.tab) {
          sound.cue(26);
          rank(+b.dataset.tab);
        }
      };
    }
    handle(body, {
      local: () => {
        sound.cue(26);
        rank(1);
      },
    });
    const list = body.querySelector('.tasks');
    if (list) scrollable(list, scroll);
  }
  function scrollable(list, top) {
    const rail = list.nextElementSibling;
    const paint = () => {
      const fraction = list.clientHeight / list.scrollHeight;
      rail.style.height = 100 * fraction + '%';
      rail.style.top = (100 * list.scrollTop) / list.scrollHeight + '%';
    };
    list.scrollTop = top;
    list.onscroll = paint;
    paint();
    let grab;
    list.onpointerdown = (e) => {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      grab = [e.clientY, list.scrollTop];
      list.setPointerCapture(e.pointerId);
    };
    list.onpointermove = (e) => {
      if (grab) list.scrollTop = grab[1] + grab[0] - e.clientY;
    };
    list.onlostpointercapture = () => {
      grab = null;
    };
  }
  function pause() {
    const save = getSave(),
      language = gameLanguage();
    show(
      'pause',
      '暂停',
      `<div class="pause-box" data-height="${getRun().score}" aria-label="本局 ${getRun().score} 米">
      ${art('pauseTop', 'p-head', 245, 58)}${art('pauseMiddle', 'p-middle', 245, 122)}${art('pauseFoot', 'p-foot')}
      ${art(language.chinese ? 'pause' : 'latinPause', 'pause-title', 137, 25)}
      <div class="top-record" lang="${language.code}">${language.best}</div>
      <div class="result">${number(save.best)}m</div>
      <div class="held">${gem()} ${number(save.gems)}</div>
      ${feature('guide', '操作设置', 'gear')}
    </div>`,
      false,
    );
    actions.innerHTML =
      iconButton('home', '返回主菜单', 'leave') +
      iconButton('retry', '重新开始', 'again') +
      iconButton('resume', '继续游戏', 'resume');
    handle(actions, { home, retry: start, resume });
    handle(body, { guide: () => sub('help') });
  }
  function results(first = true) {
    const save = getSave(),
      run = getRun();
    if (!run) return;
    if (first || !receipt) {
      receipt = { score: run.score, record: run.score > run.best };
    }
    const { score, record } = receipt;
    const { chinese } = gameLanguage();
    const deals = shopCount(save),
      fresh = unseen(save).length;
    show(
      'results',
      record ? '新纪录！' : '本次得分',
      `<div class="result-scene ${first ? 'arriving' : ''}">
      <div class="photo-mat">${art('sheet', 'paper-texture', 320, 420)}
        ${art('photo', 'picture')}</div>
      <div class="score-box">${art('resultBoard', 'scoreboard', 320, 256)}
        ${art(chinese ? 'score' : 'latinScore', 'score-caption', 112)}
        <div class="result">${number(score)}m</div>
        ${art(chinese ? 'best' : 'latinBest', 'best-caption', 54)}
        ${art('gems', 'cash-caption')}
        <div class="best-total"><span class="sr">最佳 </span>${number(save.best)}m</div>
        <div class="cash-total"><span class="sr">宝石 </span>${save.gems}</div>
        ${record ? art(chinese ? 'stamp' : 'latinStamp', 'new-record', 128) : ''}
      </div></div>`,
      false,
    );
    actions.innerHTML =
      iconButton('home', '返回主菜单', 'home') +
      iconButton('retry', '再来一次', 'retry') +
      iconButton('shop', '升级商店', 'cart', deals) +
      iconButton('rank', '排行榜和成就', 'podium', fresh);
    handle(actions, { home, retry: start, shop: openShop, rank: openRank });
    if (first && record) {
      const stamp = setTimeout(() => sound.cue(35), 385);
      stopPresentation = () => clearTimeout(stamp);
    }
    if (first) announce('本次 ' + score + ' 米，最佳 ' + save.best + ' 米。');
  }
  function openShop() {
    sound.cue(26);
    shop.open();
  }
  function openRank() {
    sound.cue(26);
    rank(0);
  }
  function back() {
    const page = getSheet();
    if (page === 'shop' && shop.back()) return true;
    if (page === 'achievements') commitSeen();
    if (['ranking', 'achievements', 'scores'].includes(page) && badgesFromShop) {
      sound.cue(27);
      badgesFromShop = false;
      shop.refresh();
      return true;
    }
    if (page === 'credits' || page === 'story') {
      sound.cue(27);
      settings();
      return true;
    }
    if ((page === 'help' || page === 'colors') && prev) {
      const origin = prev;
      prev = '';
      sound.cue(27);
      if (origin === 'pause') pause();
      else settings();
      return true;
    }
    if (getRun()?.phase === 'over' && page !== 'results') {
      sound.cue(27);
      results(false);
      return true;
    }
    return false;
  }
  function key(k) {
    if (getSheet() === 'shop') return shop.key(k);
    if (['ranking', 'scores', 'achievements'].includes(getSheet())) {
      if (k === 'ArrowLeft' || k === 'ArrowRight') {
        const target = Math.max(0, Math.min(2, rankIndex + (k === 'ArrowLeft' ? -1 : 1)));
        if (target !== rankIndex) rank(target);
        return true;
      }
      if (getSheet() === 'achievements') {
        const list = body.querySelector('.tasks');
        const delta = {
          Home: -list.scrollHeight,
          End: list.scrollHeight,
          ArrowUp: -list.clientHeight / 7,
          ArrowDown: list.clientHeight / 7,
          PageUp: -list.clientHeight,
          PageDown: list.clientHeight,
        }[k];
        if (delta) {
          list.scrollTop += delta;
          return true;
        }
      }
    }
    return false;
  }
  function refresh() {
    switch (getSheet()) {
      case 'settings':
        settings();
        break;
      case 'shop':
        shop.refresh();
        break;
      case 'achievements':
      case 'scores':
      case 'ranking':
        rank(rankIndex, body.querySelector('.tasks')?.scrollTop);
        break;
      case 'results':
        results(false);
        break;
      case 'pause':
        pause();
        break;
      case 'colors':
        api.colors();
        break;
    }
  }
  populate();
  return {
    updateCounts,
    pause,
    results,
    back,
    key,
    refresh,
    reset() {
      stopPresentation?.();
      stopPresentation = undefined;
      prev = '';
      readIds = [];
      badgesFromShop = false;
      receipt = null;
    },
    openShop,
    openRank,
    settings() {
      sound.cue(26);
      settings();
    },
    achievements() {
      sound.cue(26);
      rank(2);
    },
  };
}
