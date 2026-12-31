import { gameLanguage, productText } from './language.mjs';
import { items } from './progress.mjs';
import { offer, buy, landing, shopCount, CARD_STEP } from './menu-model.mjs';
import { art, wallet, tabBar, iconButton, labelButton } from './menu-view.mjs';

const cardBackground = () => art('card', 'card-back');
const productLabel = (p) =>
  p.title + '，' + (p.price === null ? '已满级' : '花费 ' + p.price + ' 颗钻石升级');

function productCard(p, current) {
  const max = p.price === null;
  const { code, traditional, chinese, english } = gameLanguage();
  const upgrade = chinese ? (traditional ? 'traditionalUpgrade' : 'upgrade') : 'latinUpgrade';
  const titleArt = english || code === 'ko';
  const levels = max
    ? art('full', 'cap')
    : art('levels', 'steps') +
      art('cur' + p.level, 'level-now') +
      art('next' + p.level, 'level-next');
  const price = max
    ? art('cap')
    : art(upgrade, '', 116, 74) + `<span class="cost">${art('gem')}<span>${p.price}</span></span>`;
  return `<article class="product" data-product="${p.index}" aria-label="${p.title}" ${current ? '' : 'inert aria-hidden="true"'}>
    ${cardBackground()}
    <h3 lang="${code}">${titleArt ? art('latinProduct' + p.index) + '<span class="sr">' + p.title + '</span>' : p.title}</h3>
    ${levels}
    <span class="sr">当前等级 ${p.level + 1}${max ? '，已满级' : '，下一级 ' + (p.level + 2)}</span>
    ${art(p.picture, 'product-icon')}
    <p lang="${code}" class="benefit">${p.description}</p>
    <button type="button" class="buy" aria-label="${productLabel(p)}" ${max ? 'disabled' : ''}>${price}</button>
  </article>`;
}

export function createShop(api) {
  const { body, panel, getSave, updateSave, show, sound, announce } = api;
  let current = 0,
    tab = 1,
    notice = false;
  let go = null;
  const button = (n) => body.querySelector(`[data-cmd="${n}"]`);
  function open() {
    current = 0;
    tab = 1;
    render();
  }
  function refresh() {
    const covered = notice;
    render();
    if (covered) shortage();
  }
  function select(next) {
    if (next === tab && !notice) return;
    sound.cue(26);
    tab = next;
    render();
  }
  function render() {
    go = null;
    notice = false;
    const save = getSave(),
      available = shopCount(save);
    const offers = items.map((_, i) => productText(offer(save, i)));
    let content;
    if (tab === 0) {
      content = `<section class="single-card" aria-label="未知的角色">${cardBackground()}${art('unknownTitle', 'unknown-title')}${art('unknown', 'unknown')}</section>`;
    } else if (tab === 2) {
      // Offline only. No paid packages, fake prices or payment endpoints.
      content = `<section class="single-card jewel-page">${cardBackground()}<h3>宝石</h3>
        ${art('pouch', 'pouch')}<p>跳跃时收集宝石，完成成就也能获得奖励。<br>网页版不提供内购。</p>
        ${labelButton('查看成就', 'rewards')}</section>`;
    } else {
      content = `<div class="carousel" role="region" aria-label="左右滑动或按方向键切换道具" aria-roledescription="轮播">
        <div class="deck">${offers.map((p, i) => productCard(p, i === current)).join('')}</div>
        <button type="button" class="edge previous" title="上一件道具（←）" aria-label="上一件道具"></button>
        <button type="button" class="edge next" title="下一件道具（→）" aria-label="下一件道具"></button>
        </div>`;
    }
    show(
      'shop',
      '升级商店',
      `<div class="shop-view">${art('background', 'leaf-wall')}${content}
      ${tabBar('store', tab, [0, available, 0])}${wallet(save.gems)}</div>`,
    );
    for (const b of body.querySelectorAll('[data-tab]')) b.onclick = () => select(+b.dataset.tab);
    if (tab === 2) button('rewards').onclick = api.showAwards;
    if (tab !== 1) return;
    for (const [i, b] of [...body.querySelectorAll('.buy')].entries()) {
      b.onclick = () => {
        if (i !== current || notice || !b.isConnected || b.disabled) return;
        const p = offers[i];
        const result = updateSave((save) => buy(save, p));
        if (result.status === 'changed') {
          render();
          announce('等级已变化，请重新查看。');
          return;
        }
        sound.cue(31);
        if (result.status === 'short') {
          shortage();
          return;
        }
        const keyboard = b.matches(':focus-visible');
        render();
        const item = body.querySelectorAll('.product')[i];
        const lock = item.querySelector('.buy');
        // The original card is locked while the level animation plays.
        item.classList.add('advanced');
        lock.setAttribute('aria-busy', 'true');
        const release = () => lock.removeAttribute('aria-busy');
        setTimeout(release, 480);
        const reward = result.awards.reduce((sum, m) => sum + m.reward, 0);
        const message =
          p.title +
          '已升至 ' +
          (p.level + 2) +
          ' 级' +
          (reward ? '，成就奖励 ' + reward + ' 颗钻石' : '');
        const stars = document.createElement('span');
        stars.className = 'sparks';
        stars.innerHTML = Array.from({ length: 8 }, (_, i) => art('change', 'star star-' + i)).join(
          '',
        );
        item.append(stars);
        if (keyboard && !lock.disabled) lock.focus({ preventScroll: true });
        if (reward) api.banner(result.awards);
        announce(message);
      };
    }
    const view = body.querySelector('.carousel');
    view.addEventListener(
      'click',
      (e) => {
        if (e.target.closest('[aria-busy="true"]')) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      true,
    );
    go = mountCarousel(view, offers);
  }
  function shortage() {
    notice = true;
    body.querySelector('.shop-view').inert = true;
    api.closeButton.inert = true;
    const shade = document.createElement('div');
    shade.className = 'scroll-shade';
    shade.innerHTML = `<div class="paper" role="alertdialog" aria-modal="true" aria-labelledby="missing">
      ${art('scroll', 'paper-art', 276, 248)}
      <p id="missing">宝石点数不足。<br>要查看获取方式吗？</p>
      <div>${iconButton('yes', '查看获取方式', 'yes')}${iconButton('no', '取消', 'no')}</div></div>`;
    body.append(shade);
    button('yes').onclick = () => select(2);
    button('no').onclick = cancel;
    button('no').focus({ preventScroll: true });
    shade.onclick = (e) => {
      if (e.target === shade) cancel();
    };
  }
  function cancel() {
    notice = false;
    sound.cue(27);
    body.querySelector('.scroll-shade')?.remove();
    body.querySelector('.shop-view').inert = false;
    api.closeButton.inert = false;
    const b = body.querySelector('.product:not([inert]) .buy');
    (b && !b.disabled ? b : panel).focus({ preventScroll: true });
  }

  function mountCarousel(view, offers) {
    const cards = [...view.querySelectorAll('article')];
    const deck = view.querySelector('.deck');
    const left = view.querySelector('.previous'),
      right = view.querySelector('.next');
    let gesture = null,
      ignoreClick = false,
      wheelUntil = 0;
    const position = (delta = 0) => {
      deck.style.transform = `translate3d(${(delta - current * CARD_STEP) * 100}%,0,0)`;
    };
    const showCard = (index, silent = false) => {
      const next = Math.max(0, Math.min(cards.length - 1, index));
      const moved = current !== next;
      if (gesture) endDrag();
      current = next;
      position();
      left.hidden = current === 0;
      right.hidden = current === cards.length - 1;
      cards.forEach((card, i) => {
        card.inert = i !== current;
        if (card.inert) card.setAttribute('aria-hidden', 'true');
        else card.removeAttribute('aria-hidden');
      });
      if (!moved || silent) return;
      const p = offers[current];
      sound.cue(28);
      announce(`${current + 1} / ${cards.length}，${productLabel(p)}，${p.description}`);
      if (
        document.activeElement === document.body ||
        document.activeElement?.closest('[inert],[hidden]')
      )
        panel.focus({ preventScroll: true });
    };
    const endDrag = () => {
      const old = gesture;
      gesture = null;
      view.classList.remove('dragging');
      if (old && view.hasPointerCapture(old.id)) view.releasePointerCapture(old.id);
    };
    left.onclick = () => showCard(current - 1);
    right.onclick = () => showCard(current + 1);
    view.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.isPrimary === false || gesture || notice) return;
      ignoreClick = false;
      gesture = {
        id: e.pointerId,
        at: e.timeStamp,
        x: e.clientX,
        y: e.clientY,
        width: view.clientWidth,
        moved: false,
      };
      // Capture on the original button until movement starts, preserving a tap.
      try {
        (e.target.closest('button') || view).setPointerCapture(e.pointerId);
      } catch {}
    });
    view.addEventListener('pointermove', (e) => {
      const d = gesture;
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x;
      if (!d.moved) {
        if (Math.hypot(dx, e.clientY - d.y) < Math.max(6, d.width * 0.018)) return;
        d.moved = ignoreClick = true;
        view.classList.add('dragging');
        try {
          view.setPointerCapture(e.pointerId);
        } catch {}
      }
      const delta = dx / d.width;
      position(
        (current === 0 && delta > 0) || (current === cards.length - 1 && delta < 0)
          ? delta * 0.2
          : delta,
      );
    });
    view.addEventListener('pointerup', (e) => {
      const d = gesture;
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x;
      const index = landing(current, dx / d.width, e.timeStamp - d.at);
      endDrag();
      if (d.moved || Math.abs(dx) > d.width * 0.04) {
        ignoreClick = true;
        showCard(index);
      }
    });
    function abort(e) {
      if (!gesture || e.pointerId !== gesture.id) return;
      ignoreClick = true;
      endDrag();
      position();
    }
    view.addEventListener('pointercancel', abort);
    view.addEventListener('lostpointercapture', (e) => {
      if (!view.hasPointerCapture(e.pointerId)) abort(e);
    });
    view.addEventListener(
      'click',
      (e) => {
        if (ignoreClick && e.detail !== 0) {
          e.preventDefault();
          e.stopImmediatePropagation();
          ignoreClick = false;
        }
      },
      true,
    );
    view.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey || e.metaKey || notice || gesture) return;
        e.preventDefault();
        const step = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const gap = e.timeStamp - wheelUntil;
        wheelUntil = e.timeStamp + 170;
        if (gap < 0 || !step) return;
        showCard(current + Math.sign(step));
      },
      { passive: false },
    );
    showCard(current, true);
    return showCard;
  }
  return {
    open,
    refresh,
    select,
    back() {
      if (!notice) return false;
      cancel();
      return true;
    },
    key(k) {
      if (!go || notice) return false;
      const index = {
        ArrowLeft: current - 1,
        ArrowRight: current + 1,
        Home: 0,
        End: items.length - 1,
      }[k];
      if (index === undefined) return false;
      go(index);
      return true;
    },
  };
}
