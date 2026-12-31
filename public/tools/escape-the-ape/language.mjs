import { messages } from './menu-text.mjs';

// Keep the optional game language separate from game progress. The browser
// shell (install, controls and local-only information) follows the website.
const storageKey = 'ape-jump.game-language.v1';
const languages = ['ko', 'en', 'fr', 'de', 'ja', 'zh-Hant', 'zh-Hans'];
const names = ['한국어', 'English', 'Français', 'Deutsch', '日本語', '繁體中文', '简体中文'];
const original = languages.length - 1;
let position = original;
try {
  const saved = languages.indexOf(globalThis.window?.localStorage.getItem(storageKey));
  if (saved !== -1) position = saved;
} catch {
  /* A session-only language is fine. */
}

export function gameLanguage() {
  return {
    code: languages[position],
    name: names[position],
    next: names[(position + 1) % languages.length],
    chinese: position >= 5,
    traditional: position === 5,
    english: position === 1,
    best: [
      '최고 기록',
      'Your Best',
      'Ton record',
      'Bestleistung',
      'ベスト記録',
      '最佳成績',
      '最佳成绩',
    ][position],
  };
}
export function cycleLanguage() {
  position = (position + 1) % languages.length;
  try {
    globalThis.window?.localStorage.setItem(storageKey, languages[position]);
  } catch {}
}
function local(id) {
  return messages[id][position];
}
export function productText(offer) {
  if (position === original) return offer;
  const { index, level, price } = offer;
  const id = price === null ? 79 : index === 0 ? 70 : index === 1 ? 71 + level : 77;
  const bonus = index === 0 ? 106 + 6 * level : 14 + 6 * level;
  const description = local(id).replace('%d', String(bonus)).replaceAll('%%', '%');
  return { ...offer, title: local(65 + index), description };
}
export function medalText(medallion) {
  if (position === original) return medallion;
  const { id } = medallion;
  return { ...medallion, title: local(id), description: local(id + 32) };
}
