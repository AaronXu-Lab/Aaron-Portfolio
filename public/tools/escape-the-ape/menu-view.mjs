import { menuArt, menuWidth, menuHeight } from './menu-art.mjs';

// One lossless texture shared by the DOM menus and in-game badges. Names,
// regions and size values are local constants, never profile text.
export function art(name, className = '', width, height) {
  const [x, y, w, h] = menuArt[name];
  const a = width ?? w;
  const b = height ?? (a * h) / w;
  const style = `--w:${a};--h:${b};background-size:${(menuWidth * 100) / w}% ${(menuHeight * 100) / h}%;background-position:${(x * 100) / (menuWidth - w)}% ${(y * 100) / (menuHeight - h)}%`;
  return `<i aria-hidden="true" class="slice ${className}" style="${style}"></i>`;
}
export function countBadge(n, id = '') {
  return `<span ${id ? `id="${id}"` : ''} class="bubble" aria-hidden="true" ${n ? '' : 'hidden'}>${art('count')}<b>${n}</b></span>`;
}
export function wallet(value) {
  const digits = String(value)
    .split('')
    .map((n) => art('digit' + n))
    .join('');
  return `<div class="purse">${art('wallet')}<span class="sr">宝石 ${value}</span><span class="figure" aria-hidden="true">${digits}</span></div>`;
}
export function tabBar(set, selected, amounts) {
  const titles =
    set === 'store' ? ['角色', '能力升级', '宝石'] : ['全球排行', '我的纪录', '我的成就'];
  return `<div class="tab-strip" role="group" aria-label="${set === 'store' ? '商城' : '排行榜和成就'}">${art('heading', 'strip-base', 320, 83)}${art('arch', 'tab-cut tab-cut-' + selected)}${titles
    .map((title, i) => {
      const active = i === selected;
      const label =
        title +
        (amounts[i]
          ? set === 'store'
            ? '，可升级 ' + amounts[i] + ' 项'
            : '，' + amounts[i] + ' 项新成就'
          : '');
      return `<button type="button" title="${label}" data-tab="${i}" aria-label="${label}" aria-pressed="${active}">${art(set + i + (active ? 'Selected' : ''), 'tab-icon')}${countBadge(amounts[i])}</button>`;
    })
    .join('')}</div>`;
}
export function labelButton(label, cmd, className = '') {
  return `<button class="lettering ${className}" type="button" data-cmd="${cmd}">${art('button')}<span>${label}</span></button>`;
}
export function iconButton(cmd, label, name, count = 0) {
  return `<button type="button" data-cmd="${cmd}" aria-label="${label}" title="${label}">${art(name)}${countBadge(count)}</button>`;
}
