// Vector artwork in the same logical coordinates as the Android menu.
// A single invisible definitions element is shared by every dialog. Only
// local artwork names and static lettering are used to construct the SVG.
const shapes = new Map();
const put = (name, content) => shapes.set(name, content);
const many = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
const defs = [];
function gradient(name, colors, x = 0, y = 1) {
  const stops = colors.map((item, i) => {
    const [color, at] = item.split(':');
    return `<stop offset="${at ?? i / (colors.length - 1)}" stop-color="#${color}"/>`;
  });
  defs.push(
    `<linearGradient id="ape-${name}" x2="${x}" y2="${y}">${stops.join('')}</linearGradient>`,
  );
}
const rect = (x, y, w, h, r, fill, edge = '', weight = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${edge ? ` stroke="${edge}" stroke-width="${weight}"` : ''}/>`;
const disk = (x, y, r, fill, edge = '', weight = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${edge ? ` stroke="${edge}" stroke-width="${weight}"` : ''}/>`;
const path = (d, fill, ink = '', weight = 1) =>
  `<path d="${d}" fill="${fill}"${ink ? ` stroke="${ink}" stroke-width="${weight}"` : ''}/>`;
const group = (transform, body) => `<g transform="${transform}">${body}</g>`;
const stroke = (d, color, width = 1) => path(d, 'none', color, width);
const use = (name, transform = '') => `<use href="#ape-${name}" transform="${transform}"/>`;
const define = (name, svg) =>
  `<g id="ape-${name}" stroke-linejoin="round" stroke-linecap="round">${svg}</g>`;
const letter = (
  word,
  x,
  y,
  size,
  span,
  ink,
  outline = '',
  weight = 1,
  family = 'ui-rounded,Arial Rounded MT Bold,Trebuchet MS,sans-serif',
  bold = 900,
) =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-family="${family}" font-weight="${bold}" textLength="${span}" lengthAdjust="spacingAndGlyphs" fill="${ink}"${outline ? ` stroke="${outline}" stroke-width="${weight}" paint-order="stroke fill"` : ''}>${String(word).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</text>`;

gradient('sunwood', ['ffe62a:0', 'f4c500:.37', 'e8ad00:.65', 'df9200:1'], 0.14);
gradient('amber', ['ffa947', 'ee8b30', 'c06a14'], 0.03);
gradient('edge', ['fff9bb', 'ffe87d']);
gradient('green', ['00623a', '004c2e', '002f36']);
gradient('wine', ['79001c', '47000f']);
const brown = '#552a04';
const board =
  path(
    'M1 40Q1 35 8 31Q54 13 126 1Q133 -.1 136 3L146 16L145 18Q149 17 155 31L155 35L146 62Q145 66 135 68Q83 78 17 79L12 74L14 73Q7 72 4 56L5 53Q0 50 1 40Z',
    '#a46005',
    brown,
    2.2,
  ) +
  path(
    'M1.4 40Q1 35 8 31Q54 13 126 1L132 1.4L149 34L141 62Q140 65 134 66Q79 76.8 15.9 78.5L12.5 74L19.5 73.2L12 73Q8 73 4.4 55L7.3 52.5Q1 51 1.4 40Z',
    'url(#ape-sunwood)',
    brown,
    1.17,
  ) +
  path(
    'M4 36Q9 31 23 26.7Q83 7.6 132.3 1.6L129.6 8.1Q54 20.3 4 38Z',
    'url(#ape-edge)',
    '#9b5500',
    0.95,
  ) +
  path(
    'M132.5 1.3Q135 2 136 3L146.3 16L145 18Q149 17 155.3 32L149.2 34.8Q146 25 141.9 26.1L132.6 28.9L139.8 24.9Q142.3 22.1 136.4 22.3L126.4 24.6L137.7 18.9L129.4 8.2Z',
    '#ffda1a',
    '#653002',
    1.14,
  ) +
  path(
    'M7 51.7L15 50.9L5.6 53.5M130 65L140 59L138.3 64Q137 65 130 65M8 39Q18 35 29 34L15 38M10 56L20 53L7 59M117 16L132 12L134 14Z',
    '#d89100',
  ) +
  stroke('M23 27.5Q67 13.2 121 4.7', '#fffbb5', 1.42) +
  stroke('M131.2 7.5L139 17.8', '#fffa95', 1.15) +
  stroke('M18 76.9Q78 75 135.4 64.1', '#c77602', 1.2);
const shop =
  path(
    'M2.1 20Q2.2 4 9 3C30 .2 97 1 105.4 5Q111 6 117.2 31.4Q117.8 33 115.2 35.8L104.9 48.5Q103 51 98 50L13.5 39Q-1 37 2.2 29.2L2.8 24L5 23.6L2.2 22Z',
    '#a96020',
    brown,
    2.25,
  ) +
  path(
    'M2 19Q2.2 5 11.5 4Q52 2.3 101.9 9.2Q108 17.3 109.3 32.8L98 49Q48 44.4 10 38.6Q.1 36 1.8 29L2.6 25L7 22.8L2.2 21Z',
    'url(#ape-amber)',
    '#763901',
    1.2,
  ) +
  path(
    'M5.8 7Q8.6 2 16 2.6Q90 0 105.7 6L102.5 10C87 7 27 4.8 5.8 7Z',
    'url(#ape-edge)',
    '#874507',
    1,
  ) +
  path('M106 5.5Q112.5 10.2 117 31.5L109.8 33Q107.4 16.2 102.4 10Z', '#ffbd62', '#713806', 1.3) +
  path('M7 10L29 8L12 9M6 31L28 37L9 35M92 43L70 44L96 47L104 37Z', '#ce7214') +
  stroke('M9 36Q62 44.5 96.5 47.7', '#b75c12', 1.25) +
  stroke('M21 3.8Q63 3.4 91 5.7', '#fff3ad', 1);
defs.push(
  define('plank', group('translate(.67 .65) scale(.994 .988)', board)),
  define('shop-plank', shop),
);
// Heavy hand-lettered strokes. Each sign moves independently of the post.
const kai = 'M-16 -14H15M-18 0H19M-8 -13V0Q-8.2 9 -16 15M8 -13V15';
const shi =
  'M-18 -7H-5.7Q-6.6 7 -17.8 15.2M-11.7 -15.2L-18.4 3.4L-6.4 12.3M8 -16.7L2.1 -6.9L17.2 -7.6L14.6 -13.1M1.5 2H16.6V15H1.5Z';
const traditional =
  'M-18 18V-18H-4V-5H-18M-17 -11.5H-5M18 17V-18H4V-5H18M5 -11.5H17M18 17H13M-10 0H10M-10 7H10M-5 0V6Q-5 12 -10 15M5 0V15';
function brush(text, transform, width) {
  const ink = stroke(text, 'url(#ape-green)', width);
  return group(transform, group('translate(.55 .9)', stroke(text, '#fff296', width + 1.2)) + ink);
}
for (const alt of [false, true])
  put(
    alt ? 'traditionalBoard' : 'board',
    use('plank') +
      brush(alt ? traditional : kai, 'translate(52 48) rotate(-9)', alt ? 4.1 : 8.3) +
      brush(shi, 'translate(98.3 41.5) rotate(-9)', 6.7),
  );
put(
  'latinBoard',
  use('plank') +
    group(
      'rotate(-9 77 41)',
      letter(
        'PLAY',
        77,
        58,
        46,
        103,
        'url(#ape-green)',
        '#fff294',
        2,
        'Arial Black,system-ui,sans-serif',
      ),
    ),
);
const shang =
  'M-5.9 -11.8H5.9M-12.3 -7.5H12.3M-6 -6.5L-5 -2M6 -6.5L5 -2M-10.9 11.2V-2.4H10.9V11.2H7M-2.7 -2Q-3 .5 -7 2M2.6 -2Q3.6 1 7 2M-4 3.5H4V8.45H-4Z';
const cheng =
  'M-13 -4H-6M-9.2 -10V7M-13 8L-5 5M-4 12Q-1 7 -1 -7H12M-1 0H3.2L2.4 7.3H.7M5 -12Q5.3 9 11.5 11.3L13 8M11.8 -1Q10 5 4.8 11M9.6 -12.8L11.5 -11.4';
const shopLetter = (d, t, w) =>
  group(
    t,
    group('translate(.45 .65)', stroke(d, '#ffb452', w + 1)) + stroke(d, 'url(#ape-wine)', w),
  );
put(
  'storeSign',
  use('shop-plank') +
    shopLetter(shang, 'translate(40 23.4) rotate(4)', 3.5) +
    shopLetter(cheng, 'translate(71 25.7) rotate(5)', 3.6),
);
put(
  'latinStore',
  use('shop-plank') +
    group(
      'rotate(4 57 25)',
      letter(
        'STORE',
        57,
        33,
        28,
        78,
        'url(#ape-wine)',
        '#ffbc57',
        1.5,
        'Arial Black,system-ui,sans-serif',
      ),
    ),
);
put(
  'copyright',
  letter(
    '© 2011 Com2uS Corp. V.1.1.2',
    64,
    9.5,
    9.3,
    124.5,
    '#201d1c',
    '#fff',
    2.05,
    'Arial,Helvetica,sans-serif',
    700,
  ),
);

// Round keys and tab selectors share their highlights and the same icon
// geometry. The space to the lower right belongs to the original shadow.
const flame = '#ff572a',
  white = '#fff';
gradient('orange', ['ffb031', 'ff9b1b', 'ff9415']);
gradient('shine', ['ffe1ac', 'ffca74']);
gradient('red', ['ff6545', 'fe3417', 'cc0316']);
gradient('muted', ['c7c7c7', '999', 'd5d5d5']);
const ring =
  disk(22.4, 22.4, 21.3, white, '#ff9e03', 1.95) +
  disk(22.3, 22.4, 16.35, 'url(#ape-orange)') +
  path('M6.6 18.2A16.2 16.2 0 0 1 38 18.3C36 26 9 26.9 6.6 18.2Z', 'url(#ape-shine)') +
  path('M8 17Q12 7.2 23.3 7.5L26 7.9Q26.3 11 24 12.3Q15 11.5 12.3 16.9Z', '#fff6e9') +
  disk(10.6, 20.2, 1.15, '#fff7cf');
const dim = disk(22.3, 22.4, 21.3, '#ddd', '#f00', 2) + disk(22.3, 22.4, 16.5, 'url(#ape-muted)');
defs.push(
  '<radialGradient id="ape-keyshadow"><stop offset="0.77" stop-color="#102600" stop-opacity="0.51"/><stop offset="0.87" stop-color="#102600" stop-opacity="0.32"/><stop offset="1" stop-color="#102600" stop-opacity="0"/></radialGradient>',
);
const softDisk = (cx, cy, r) => disk(cx + 0.68, cy + 0.67, r + 3.1, 'url(#ape-keyshadow)');
defs.push(define('ring', ring), define('rim-shadow', softDisk(24.2, 24.45, 20.6)));
const icon = (d, width = 1.2) => path(d, white, flame, width);
const podium =
  icon('M10 18H18V12H27V21H34.7V31H10Z', 1) +
  letter('1', 22.4, 20.1, 6.6, 3.2, flame) +
  letter('2', 14.2, 26.5, 6.5, 4, flame) +
  letter('3', 30.9, 28.4, 6, 3.4, flame);
const trophy =
  icon('M17 14H11C11 21 14 24 19 24L19 21.4Q14.5 21 14 16.6H17Z') +
  icon('M28 14H34C34 21 30 24 26 24L26 21.4Q31 21 31 16.6H28Z') +
  icon(
    'M15.7 11.7H29Q28.1 23.4 24 25.7V29L27.3 31V33.6H17.5V31L21 29V25.7Q16.6 23.4 15.7 11.7Z',
    1.2,
  );
const polar = (r, a) =>
  [22.5 + r * Math.cos(a), 22.3 + r * Math.sin(a)].map((n) => Number(n.toFixed(3))).join(' ');
const tooth = many(8, (k) => {
  const a = k * Math.PI * 0.25;
  return `L${polar(10.1, a - 0.24)} L${polar(12.7, a - 0.145)} L${polar(12.7, a + 0.145)} L${polar(10.1, a + 0.24)} A10.1 10.1 0 0 1 ${polar(10.1, a + Math.PI * 0.25 - 0.24)} `;
});
const gear =
  group('rotate(-17 22.5 22.3)', icon('M' + tooth.slice(1) + 'Z', 1.05)) +
  disk(22.5, 22.3, 6.6, '#ff672f') +
  disk(22.5, 22.3, 4.65, white);
const home = 'M9 22L22.5 10.5L28.3 15.7V11.7H33V19.6L36 22H32.6V33H12.2V22Z';
const back = 'M10 23L21 14.4V19Q31.5 20.4 35 13Q33 26 21 26V31.7Z';
const retry =
  'M28.6 15.1A10.8 10.8 0 1 0 29.1 29.1L31.4 32.4L35.6 20L22.1 21.6L25.5 25.3A5.9 5.9 0 1 1 25.5 18.8Z';
const speaker =
  icon('M10 19H15L21 12H22V32H21L15 25H10Z') +
  many(3, (i) => {
    const s = 3.5 + i * 3.5,
      k = 24.4 + i * 2.4;
    const d = `M${k} ${22 - s}q${s} ${s} 0 ${s * 2}`;
    return stroke(d, flame, 3) + stroke(d, white, 1.55);
  });
const diamond = 'M9 19L15 13H30L36 19L22.5 32Z';
const cuts = 'M9 19H36M15 13L18.5 19L22.5 13L26.5 19L30 13M18.5 19L22.5 32L26.5 19';
const globe =
  disk(22.5, 22.5, 12.5, '#fff', '#ff7334', 0.8) +
  path(
    'M11 20L13 15L19 15L20 17L18 19L21 22L19 24L20 27L16 28L14 26L12 26L11 23M23 34L25 30L28 26L33 27L31 30L27 33M29 13L32 16L30 19Z',
    '#ffb565',
  ) +
  stroke(
    'M10 22.5H35M22.5 10V35M12 16Q22.5 19 33 16M12 29Q22.5 26 33 29M22.5 10C14.4 12 14 33 22.5 35C31 33 31 12 22.5 10Z',
    '#fc7336',
    0.65,
  );
const avatar =
  disk(14.2, 25, 4, white, flame, 1.7) +
  disk(31.4, 24, 3.8, white, flame, 1.7) +
  path('M12.6 25 Q11 15 18 16Q21 15 18 12Q29 10.7 32 20 Q35 31 23 33Q14 33 12.6 25', flame) +
  path('M15 24Q11 16 21 20Q24 14 28 17Q32 21 27 25Q28 30 23 31Q14 32 15 24', white) +
  disk(18.2, 22.4, 1.4, flame) +
  disk(24.1, 21.4, 1.4, flame) +
  stroke('M18 25Q19 28 23 26', flame, 0.9);
const keys = {
  gear,
  podium,
  trophy,
  speaker,
  mute: speaker + stroke('M10 39L35 5', '#f02012', 3.6),
  home: icon(home),
  retry: icon(retry),
  back: icon(back),
  cart:
    icon('M9 13H14L15 16H34L30 26H17L12 15H9Z') +
    stroke('M19 17L20.4 25M23.5 17V25M28.5 17L27 25M15.6 21H32', flame, 0.9) +
    disk(20, 30, 2.6, white, flame, 1) +
    disk(28, 30, 2.6, white, flame, 1),
  movie:
    disk(18, 16.6, 5, white, flame, 1) +
    disk(27.5, 16.6, 5, white, flame, 1) +
    icon('M12 21H26V24L34 20V32L26 28.5V31H12Z'),
  store0: avatar,
  store1:
    icon('M11 20L22 9L33 20H27V28H17V20Z') + letter('Lv.+', 22, 33, 11.5, 18, white, flame, 2.2),
  store2: icon(diamond) + stroke(cuts, flame, 1),
  rank0: group('rotate(14 22.5 22.5)', globe),
  rank1:
    icon('M13 13Q15 12 16.6 13Q21 9 26 13Q29 15 33 12V24Q30 26 25 24Q20 22 17 25V33H13Z') +
    stroke('M16.6 13V25', flame, 1),
  rank2: trophy,
};
for (const [name, emblem] of Object.entries(keys)) {
  defs.push(define('icon-' + name, emblem));
  const key = use('icon-' + name);
  const shadow =
    name === 'store2'
      ? softDisk(23.6, 23.2, 19.3)
      : name === 'store0' || name === 'rank2'
        ? softDisk(23.9, 23.7, 19.8)
        : use('rim-shadow');
  put(name, shadow + (name === 'mute' ? dim : use('ring')) + key);
  if (/^(store|rank)/.test(name))
    put(
      name + 'Selected',
      softDisk(35.8, 34.5, 30) +
        disk(33, 32.5, 31.3, '#586c26') +
        disk(33, 32.5, 27.6, '#fff') +
        group('translate(2.8 2.1) scale(1.35)', use('ring') + key),
    );
}
for (const [name, shape] of Object.entries({
  again: retry,
  leave: home,
  resume: 'M15 8L33 22.5L15 37Z',
})) {
  put(
    name,
    disk(30, 29, 26.8, '#648145') +
      disk(27.4, 27.7, 27.1, white) +
      group('translate(.15 .3) scale(1.22)', use('ring') + path(shape, white)),
  );
}

// Shared paper panels, dialog sections and UI labels.
const ivory = '#ffffcc',
  olive = '#abc878',
  cocoa = '#776666',
  celery = '#deed71';
const card =
  rect(1, 1, 234, 290, 29, cocoa, '#4e3a37', 1.6) +
  rect(6, 6, 224, 280, 24, ivory) +
  path('M11.5 48V31A19.5 19.5 0 0 1 31 11.5H205A19.5 19.5 0 0 1 224.5 31V48Z', olive);
put('card', card);
put('heading', rect(0, 0, 109, 83, 0, ivory) + rect(0, 76, 109, 7, 0, olive));
put(
  'arch',
  rect(0, 0, 107, 83, 0, ivory) +
    path('M0 76C12 76 15 69.5 15 58V41A38.5 38.5 0 0 1 92 41V58Q92 76 107 76V83H0Z', olive),
);
function flap(invert) {
  const edge = invert ? 76 : 83;
  const cap =
    path(`M0 ${edge}V30A30 30 0 0 1 30 0H215A30 30 0 0 1 245 30V${edge}Z`, cocoa) +
    path(`M5.8 ${edge}V30A24.2 24.2 0 0 1 30 5.8H215A24.2 24.2 0 0 1 239.2 30V${edge}Z`, ivory) +
    path(`M11.5 ${edge}V30A18.5 18.5 0 0 1 30 11.5H215A18.5 18.5 0 0 1 233.5 30V${edge}Z`, olive);
  return invert ? group('translate(0 76) scale(1 -1)', cap) : cap;
}
put('pauseTop', flap(false));
put('pauseMiddle', rect(0, 0, 245, 172, 0, cocoa) + rect(5.8, 0, 233.4, 172, 0, ivory));
put('pauseFoot', flap(true));
put(
  'resultBoard',
  path('M0 0H160V99Q160 116 143.5 116H17Q0 116 0 99Z', cocoa) +
    path('M0 3H160V98Q160 113 143 113H17Q0 113 0 98Z', ivory) +
    path('M0 8H150Q154 8 154 12V27Q154 31 150 31H0Z', olive) +
    disk(12, 19.5, 2.9, '#92b45b') +
    rect(7, 69, 146.5, 29.5, 3.5, '#c7dd80') +
    rect(11.3, 84, 66, 12.3, 2.1, olive) +
    rect(83.2, 84, 66, 12.3, 2.1, olive) +
    stroke('M80 71V96', '#8fae5a', 0.7),
);
gradient('scroll-paper', ['fff0c9', 'ffdfbb', 'ffdfbb', 'ffdc9c']);
put(
  'scroll',
  path(
    'M3 28Q-1 3 13 2L196 1Q208 2 212 29L201 31L211 35V42L205 46L211 48Q211 152 216.5 171L203 176L218 175L225 189L27 203L20 197L19 183L31 178L18 174Q15 135 15 49L19 47L15 45L14 23Z',
    'url(#ape-scroll-paper)',
    '#7a4b19',
    1.75,
  ) +
    path('M4 26Q.5 3 13 2.5L195 2Q184 11 198 30Q62 -1 4 26Z', '#ffedc5', '#c7903f', 1.4) +
    path(
      'M15 22L22 34Q49 -1 198 30C168 22 74 0 15 22M191 4Q189 20 212 29L198 35Q188 25 191 4Z',
      '#d1a15a',
    ) +
    path(
      'M18 183C52 192 170 192 226 170Q240 192 216 197Q158 211 32 204Q19 204 18 183Z',
      'url(#ape-scroll-paper)',
      '#975622',
      1.4,
    ) +
    path('M216 174Q222 190 230 186Q230 197 218 198L196 178Z', '#c69b55'),
);
put(
  'button',
  rect(4, 4, 165, 48, 24, '#0004') +
    rect(0.8, 0.8, 164, 46.3, 23, white, '#ff9100', 1.6) +
    rect(6, 6, 153.2, 36, 18, 'url(#ape-orange)') +
    rect(7, 6, 151, 20, 10, 'url(#ape-shine)') +
    stroke('M16 14Q18 10 23 10H139', '#fff4cd', 3.6) +
    disk(11.6, 18.2, 2, '#fff4cd'),
);
const cjk = 'PingFang SC,Microsoft Yahei,Hiragino Sans GB,Noto Sans CJK SC,system-ui,sans-serif';
const headline = (title, w, h, span, ink = white, edge = '#cc470a', outline = 10, base = 0.82) =>
  letter(title, w / 2, h * base, h * 0.82, span, ink, edge, outline, cjk, 800);
for (const [name, title, w] of [
  ['settings', '设置', 330],
  ['traditionalSettings', '設定', 330],
  ['pause', '暂停', 411],
  ['best', '最佳', 162],
]) {
  put(
    name,
    headline(
      title,
      w,
      name === 'best' ? 63 : 75,
      name === 'best' ? 128 : 146,
      '#47230f',
      '',
      0,
      0.81,
    ),
  );
}
put('score', headline('得分', 336, 111, 188, '#fffee8', '#452915', 18, 0.82));
function candyButton(w, h, r) {
  return (
    rect(4, 6, w - 5, h - 7, r, '#370c0054') +
    rect(1, 1, w - 7, h - 8, r, white) +
    rect(7, 7, w - 19, h - 20, r - 5, 'url(#ape-candy)')
  );
}
gradient('candy', ['ffc135', 'ffa41d', 'ff8113']);
for (const [name, title, w, h] of [
  ['upgrade', '升级', 348, 222],
  ['traditionalUpgrade', '升級', 346, 218],
]) {
  put(
    name,
    candyButton(w, h, 61) +
      group('translate(-2 17)', headline(title, w, 92, 137, '#fffef0', '#d0440f', 10, 0.8)),
  );
}
for (const [name, title] of [
  ['credits', '制作名单'],
  ['traditionalCredits', '製作名單'],
]) {
  put(
    name,
    candyButton(516, 161, 63) +
      group('translate(-1 16)', headline(title, 516, 109, 360, '#fffef0', '#cc4a0d', 13)),
  );
}
const cartoon = (title, x, y, size, span, ink = white, edge = flame, weight = 4) =>
  letter(
    title,
    x,
    y,
    size,
    span,
    ink,
    edge,
    weight,
    'Comic Sans MS,Arial Rounded MT Bold,system-ui,sans-serif',
  );
for (const [name, text, dx, span] of [
  ['yes', 'YES', 37, 51],
  ['no', 'NO', 37, 34],
  ['latinCredits', 'VIEW CREDIT', 82.5, 136],
]) {
  put(
    name,
    group(`scale(${dx / 82.5} ${dx === 37 ? 0.92 : 1})`, use('button')) +
      cartoon(text, dx, 32, 22, span),
  );
}
for (const [name, text, span, by] of [
  ['cap', 'MAX', 70, 46],
  ['latinUpgrade', 'UPGRADE', 84, 34],
]) {
  put(
    name,
    group('scale(.33 .327)', candyButton(348, 222, 61)) +
      cartoon(text, 54, by, span > 71 ? 20 : 24, span),
  );
}
for (const [name, text, w, h] of [
  ['latinBest', 'BEST', 53, 21],
  ['latinScore', 'SCORE', 109, 34],
  ['latinSettings', 'OPTIONS', 111, 27],
  ['latinPause', '< PAUSE >', 137, 26],
  ['latinProduct0', 'TRAMPOLINE', 158, 27],
  ['latinProduct1', 'ENERGY DRINK', 176, 28],
  ['latinProduct2', 'MIDAS TOUCH', 170, 28],
  ['unknownTitle', 'UNKNOWN', 124, 27],
]) {
  const light = ['latinBest', 'latinScore'].includes(name);
  put(
    name,
    cartoon(
      text,
      w / 2,
      h * 0.77,
      h * 0.78,
      w - 8,
      light ? '#ffffc9' : '#512712',
      light ? '#422510' : '#512712',
      light ? h * 0.155 : 0.82,
    ),
  );
}
put(
  'skip',
  cartoon('SKIP', 26, 17.5, 19, 49, '#fff0c2', '#26150b', 3) +
    disk(63, 10.5, 9.8, '#fff0c2') +
    stroke('M58.5 5L63.5 10.5L58.5 16M64 5L69 10.5L64 16', '#301a09', 2.65),
);
put(
  'row',
  rect(0, 0, 83, 49, 0, white) +
    rect(0, 1, 83, 47, 0, celery) +
    path('M37 48Q60 47 67 31Q72 21 83 22V48Z', '#eeffbe'),
);
put(
  'count',
  path(
    'M3.8 1H25Q27.5 1 27.5 4V14Q27.5 17 25 17H18L15 21L11 17H4Q1 17 1 14V4Q1 1 3.8 1Z',
    'url(#ape-red)',
    white,
    1.6,
  ),
);
put('new', use('count') + letter('NEW', 14.4, 11.9, 9, 21, white));
put('change', path('M7.4 0Q8 7 15 7.5Q8 8 7.4 15Q6.5 8 0 7.5Q6.5 6.5 7.4 0', '#fffbd4'));

// The same jewel, drink and trampoline designs appear at several sizes.
gradient('diamond', ['6790b0', 'd5f2fc', 'ffffff', '9aafdb', '385f85']);
gradient('yellow', ['fff73a', 'ffeb0a', 'bc9d00']);
gradient('pale', ['edfff9', 'd0faaa', 'fefff6']);
gradient('blue-glass', ['cfffff', '4fb4e1']);
gradient('green-glass', ['ecffe0', '50cd87']);
gradient('red-glass', ['ffeef7', 'fd679b']);
gradient('ice-glass', ['ffffff', 'cee2f4']);
defs.push(
  define(
    'jewel',
    path('M2 10L8.6 3H23.5L30 10L16 22Z', 'url(#ape-diamond)', '#162635', 1.45) +
      path('M8.6 3L12 10L16 3L21.3 10L23.5 3Z', '#fcfeff') +
      path('M8.6 3L6 10L12 10L16 20.6M14 10L21 10L16 20Z', '#fff') +
      path('M16 3L21.3 10H12Z', '#c3e0fe') +
      path('M6 10L8.6 3L11.2 9.8L3 10L15.3 20.4Z', '#a2c3ee') +
      path('M23.5 3L20 10L16 20L27.9 10Z', '#89addb') +
      stroke(
        'M3.5 10H27.7M8.7 4L12 10L16 4L20.8 10L23.5 4M12 10L16 20.5L20.8 10',
        '#6b86a7',
        0.35,
      ) +
      path('M21 10H27L19.3 14.4Z', '#daeaff') +
      path('M10 5.8L10.8 8.6L14 9L11 9.8L10.5 13L9.5 10L6.6 9.4L9.3 8.5Z', white),
  ),
);
put('gem', use('jewel'));
const gems =
  use('jewel', 'translate(2 9) rotate(-15 12 9) scale(.81)') +
  use('jewel', 'translate(14 2) rotate(15 16 11)');
put('gems', gems);
put(
  'wallet',
  rect(29, 12, 97.9, 19.85, 3.5, '#ffed42', white, 1.6) +
    use('jewel', 'translate(1 15.65) rotate(-14 11 9) scale(.76)') +
    use('jewel', 'translate(11 6) rotate(13 15 10)') +
    use('change', 'translate(5 3) scale(.49)') +
    use('change', 'translate(13) scale(.23)'),
);
for (let i = 0; i <= 9; i++)
  put(
    'digit' + i,
    letter(
      String(i),
      6.6,
      13.45,
      15.7,
      i === 1 ? 7 : 10.6,
      '#402315',
      '',
      '',
      'Arial Black,system-ui,sans-serif',
    ),
  );
put(
  'levels',
  rect(24.5, 1, 55, 29, 14, '#ffcd58') +
    rect(24, 38, 55.6, 31.6, 15.8, '#ff9966', '#ba5d38', 1.5) +
    stroke('M11.6 18Q-2.7 23 5.5 42Q7 47 13 51', '#ff9261', 4) +
    stroke('M7 51L15.5 51L13 42.2', '#ff9261', 3.6),
);
for (let i = 0; i < 7; i++) {
  const lv = (n, color) =>
    cartoon('LV.' + n, 15, 12.7, 14.7, n === 1 ? 24.4 : 28, color, color, 0.35);
  put('cur' + i, lv(i + 1, '#78451b'));
  put('next' + i, lv(i + 2, '#352328'));
}
put(
  'full',
  rect(1, 1, 55, 31, 15, '#ff9966', '#bd5731', 1.6) +
    cartoon('MAX', 28.7, 22, 15.5, 35, '#372021', '#372021', 0.4),
);
put(
  'done',
  rect(0.65, 0.65, 35.65, 35.65, 5.7, white, '#a4c657', 1.3) +
    path('M5 15.5L10 12L14.4 18.1Q20 10.7 27 7L31 14Q23 17 14.2 28Z', '#82cc05', '#70aa0a', 0.75),
);
const littleGem = group(
  'translate(14.4 3.3) scale(.58)',
  path(diamond, white, '#5e7436', 1.6) + stroke(cuts, '#5e7436', 1.25),
);
put(
  'reward',
  rect(0.65, 0.65, 35.65, 35.65, 5.7, white, '#a4c657', 1.3) +
    rect(3, 18, 30.5, 15.3, 4, celery) +
    stroke('M4.4 10H13M8.7 5.55V14.5', '#5c7537', 2.25) +
    group('translate(-3 -6.55)', littleGem),
);
put(
  'check',
  path('M1 9L6 6L12 13L22 2L26 8L12 22Z', '#487827') +
    path('M1 8L6 5L12 12L22 1L25 7L12 20Z', '#86d401'),
);
put(
  'prize',
  rect(44, 1, 44.8, 18.5, 3.8, '#485733') +
    stroke('M2 10H12M7 5V15', '#637134', 2) +
    group('translate(-7.6 -9) scale(1.2)', littleGem),
);
put('awardBg', rect(0.9, 0.7, 254, 53.5, 3, '#ffffff77') + rect(0.85, 1, 254.3, 25, 0, white));
function itemPanel(index) {
  const base = ['#ffef56', '#dfee9a', '#ffdb82'][index];
  return (
    rect(0.5, 0.5, 91, 75, 6, '#bec5b6') +
    rect(1.3, 1.3, 89.4, 73.4, 6, base, white, 2.5) +
    path(
      'M4.4 41Q36 36 63 15L52 11L85 4.8L83.4 38L76 26.5Q55 59 26 72Q26.7 52 4.4 41',
      ['#dcc923', '#abc853', '#ffac52'][index],
    )
  );
}
for (let i = 0; i < 3; i++) defs.push(define('item-' + i, itemPanel(i)));
const palettes = [
  ['#003693', '#0054f4', '#0005b6', '#00ecff'],
  ['#075721', '#00ce91', '#019267', '#4dff91'],
  ['#9d0120', '#f00047', '#ad004c', '#ff7c96'],
  ['#304b60', '#a14feb', '#4600c4', '#e4fcff'],
];
for (const [i, [rim, hi, lo, glint]] of palettes.entries()) {
  gradient('ribbon-' + i, [hi.slice(1), lo.slice(1)]);
  const skin = ['blue', 'green', 'red', 'ice'][i];
  const knob =
    disk(0, 0, 9.1, lo, rim, 0.94) +
    disk(0, 0, 7.95, 'url(#ape-' + skin + '-glass)') +
    path('M-7.8 -1L-4 -6.6L1 -7.5L6.2 -4L8.1 1L4.1 6.6L-2.5 7L-7 3.9Z', glint) +
    path('M-4 0L-2.8 -5L3 -4.7L5.5 .9L1.7 5L-3.6 4Z', 'url(#ape-' + skin + '-glass)') +
    path('M-6.8 -1.6L-2 -6.2L2.4 -6L-3.4 -2.1L-3 -3L-5.5 1.3Z', white) +
    stroke('M2.8 -5L6 -4L7 0L5 2M-5.3 4L-2.9 6L2 5.2', hi, 0.8) +
    disk(5.1, 2.3, 1.55, white) +
    disk(-3, 3, 0.86, white) +
    stroke('M-1 1L1 .5', white, 1.3);
  defs.push(define('knob-' + i, knob));
  for (const striped of [0, 1]) {
    const strip = 'M20 36Q46 55 70 36';
    const band =
      stroke(strip, lo, 12.8) +
      stroke('M20 34Q46 52 70 34', 'url(#ape-ribbon-' + i + ')', 10) +
      stroke('M21 32Q46 50 69 32', hi, 2.8) +
      (striped
        ? `<path d="${strip}" stroke="${glint}" fill="none" opacity=".3" stroke-width="11.7" stroke-linecap="butt" stroke-dasharray="3.5 4.25"/>`
        : '');
    put(
      'item0_' + (2 * i + striped),
      use('item-0') +
        band +
        use('knob-' + i, 'translate(22 38)') +
        use('knob-' + i, 'translate(70 38)'),
    );
  }
}

const ink = '#353931';
const glass =
  path(
    'M26 20H59L53.8 49Q53 54 45 56V60L55 64Q55 66.5 53 66.5H30Q28 66.5 29.4 64L39.5 60V56Q32 54 31.3 49Z',
    white,
    ink,
    1.4,
  ) +
  path('M27.1 20.7H58L52.6 48.5Q51 54 42 54.7Q34 54.3 32.7 49Z', 'url(#ape-pale)') +
  path('M49 27L54 13.5H63Q66 13.5 65 9.4Q65 8.4 63 8H53Q51 8 50 10L43 26.8', white, ink, 1.55) +
  path('M44 27L48 17.7H51.7L48.4 27', '#b7df61') +
  path('M29 26.4H56.4L52.5 48.6Q51 53 42 54Q34 53.2 33.1 48.5Z', 'url(#ape-yellow)') +
  stroke('M30 27H55.2', '#ffffad', 1.6) +
  stroke('M31.4 23.5L32 28.7', '#fffceb', 0.9) +
  path('M34 48L52 48Q51 53 42 54Q35 53 34 48', '#c0a509') +
  stroke('M32 62.8L39.4 60.6', '#c2b34b', 1.05);
defs.push(define('drink-glass', glass));
for (const i of [0, 1]) {
  const base = i ? '#ff9028' : '#a9d522',
    color = i ? '#ffd542' : '#d7f741';
  defs.push(
    define(
      'fruit-' + i,
      path('M-7.4 7.5A10.5 10.5 0 1 1 7.6 -7.4L0 0Z', base, ink, 1.6) +
        path('M-7 6.5A9.24 9.24 0 0 1 6.5 -7L0 0Z', white) +
        path('M-6.5 4.8A8.1 8.1 0 0 1 4.8 -6.5L0 -1Z', color) +
        stroke('M-1 -1L-6 -5M-1 -1L-1.8 -8M-1 -1L-7.7 -.6', white, 0.8) +
        stroke('M-7 -4L-6 -5.5', base, 1.6),
    ),
  );
}
for (let i = 0; i < 7; i++) {
  const extra = i >= 3 ? (i === 6 ? 2 : 1) : 0,
    fruit = i < 4 ? 0 : 1,
    slices = [0, 1, 2, 2, 1, 2, 2][i];
  put(
    'item1_' + i,
    use('item-1') +
      use('drink-glass') +
      (slices
        ? use('fruit-' + fruit, `translate(${slices === 1 ? 27 : 21} ${slices === 1 ? 19 : 15})`)
        : '') +
      (slices === 2 ? use('fruit-' + fruit, 'translate(29.5 20.5)') : '') +
      many(extra, (t) =>
        group(
          `translate(${49 - t} ${35 - 23 * t}) scale(.48)`,
          path(
            'M26 20H59L53.8 49Q53 54 45 56V60L55 64V66H29V64L39.5 60V56Q32 54 31.3 49Z',
            white,
            ink,
            2.8,
          ) + path('M29 27H56L52.5 48.5Q51 53 42 54Q34 53.2 33.1 48.5Z', 'url(#ape-yellow)'),
        ),
      ),
  );
}
for (let i = 0; i < 8; i++)
  put(
    'item2_' + i,
    use('item-2') +
      use('jewel', i ? 'translate(18.6 20) scale(1.71 1.62)' : 'translate(15.4 14.8) scale(1.84)') +
      (i ? cartoon('+' + i, 69.8, 65.4, 19.8, i === 1 ? 22 : 26, white, '#ac6016', 3.45) : ''),
  );

// Store placeholders and achievement discs. Keep the amounts, grading
// colors and the unique icons used by the original local milestones.
const question = (fill, edge) => {
  const d =
    'M-8 -3Q-10 -12 0 -11Q10 -11 9 -4Q9.4 .9 4 2L2.1 2.5V4.8H-2.7V2.9Q-2.7 .1 .4 -.7Q4 -1.6 3.5 -4Q3 -7 -.7 -6.8Q-4 -6.5 -3 -3Z';
  return path(d, fill, edge, 0.85) + disk(-0.4, 9, 3, fill, edge, 0.85);
};
put(
  'unknown',
  path(
    'M8 101C-7 74 11 65 35 51L39 45C27 38 30 21 43 25C45 12 55 10 63 8L69 1.65L75 7C86 10 96 13 97 25C106 22 114 36 104 45C114 65 139 80 137 113Q135 129 119 125C111 121 113 104 108 84Q109 105 103 121Q105 146 100 148Q79 151 77 130Q70 132 59 129Q55 152 35 148Q27 146 34 127L31 113Q10 126 8 101 M30 95Q30 81 37 68Q17 80 30 95',
    '#695847',
    '#fff',
    2.5,
  ) + group('translate(68 73) scale(2.94)', question('#edffb9', '#a9c146')),
);
gradient('sack', ['fff6b9', 'ffe884', 'ffd76a']);
const sack =
  path(
    'M26 3Q39 -2 51 9L58 15Q60 18 56 22L59 26L62 34L70 41L66 47C80 67 54 91 37 81Q6 87 2.7 60C1.3 42 15 34 27 27Q32 26 31 21L26 10Z',
    'url(#ape-sack)',
    '#503412',
    2.3,
  ) +
  path(
    'M3.6 62Q10 79 34 74C40 73 54 83 68 64C62 83 46 83 37 79Q10 86 3.6 62M28 4Q48 5 55 17Q47 12 39 12Q28 11 28 4',
    '#b37623',
  ) +
  path(
    'M30 23Q41 31 48 23Q63 20 63 30Q62 37 55 32Q65 32 71 40Q60 44 53 36Q52 31 47 29Q41 35 30 28Z',
    '#d19127',
    '#5d360d',
    1.8,
  ) +
  stroke('M15 44L27 35', '#fffdd2', 3) +
  path('M52 29Q55 44 66 45Q53 46 52 60Q50 47 39 45Q50 44 52 29', white) +
  group('translate(8 28) scale(1.19)', stroke(diamond + cuts, '#b67d2a', 1));
put('pouch', sack);
put(
  'stamp',
  disk(192, 192, 184, '#fdf7e2') +
    disk(192, 192, 164, 'none', '#be2722', 6) +
    group(
      'rotate(-11 192 192)',
      letter('新纪录', 192, 230, 110, 302, '#be2722', '#be2722', 2.5, cjk, 800),
    ),
);
put(
  'latinStamp',
  disk(61, 61, 59, white) +
    disk(61, 61, 55, 'none', '#850e12', 3.6) +
    group(
      'rotate(-5 61 61)',
      stroke('M40 17Q60 10 83 17M23 92Q56 126 99 92', '#1d1512', 5) +
        cartoon('NEW', 61, 58, 42, 83, '#850c14', '#850c14', 0.9) +
        cartoon('RECORD', 61, 86, 28, 94, '#850c14', '#850c14', 0.8),
    ),
);
const sealColors = ['#cddd6a', '#ffef35', '#ffaf03', '#91eabb', '#a7bcff', '#dcacfb'];
const badgeBack = [
  0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 1, 2, 3, 4, 5, 1, 1, 2, 3, 4, 5, 3, 2, 4, 4, 1, 1, 2, 4, 4, 4, 5,
];
const disc = (i, symbol) =>
  put(
    'badge' + i,
    softDisk(23.15, 23.4, 19.8) +
      disk(22, 22, 20.5, sealColors[badgeBack[i]], white, 2.55) +
      group('translate(.65 .6)', symbol),
  );
disc(0, group('translate(21.5 21.4) scale(1.05)', question('#f1ffc3', '#91a730')));
const portrait =
  path(
    'M8 24C4 20 7 16 10 16Q10 10 14 9L13 5Q18 8 23 8Q32 9 33 17C40 17 37 28 31 28Q25 35 14 29Z',
    '#ff9120',
    '#512c0d',
    1.18,
  ) +
  path('M10 22Q10 13 17 17Q26 10 29 19Q30 24 26 25Q25 31 18 30Q11 29 10 22', '#ffdf6c') +
  disk(14, 22, 1.4, '#492608') +
  disk(22.4, 21, 1.5, '#492608') +
  stroke('M15 25Q18 28 21 25M32 21q3 -3 2 2', '#492608', 1.12);
disc(1, portrait + disk(20, 29, 3.9, white, '#805629') + disk(20, 30, 2.15, '#c5cdbe', '#80653d'));
disc(
  2,
  group(
    'rotate(8 21 21)',
    portrait +
      path('M8 15Q18 21 33 14V20Q17 27 8 20L5 19Z', white, '#665518', 0.9) +
      stroke('M31 17L37 12L39 17L32 18L39 22L35 25Z', '#836111', 2),
  ),
);
disc(3, group('rotate(24 21 21)', portrait) + path('M10 29L32 31L30 36L9 33Z', '#8a5306'));
disc(
  4,
  group('rotate(-13 21 20)', portrait) + path('M4 23H10V28H32V22H38V30L22 38L6 30Z', '#986100'),
);
for (const [n, goal] of [2280, 3400, 4807, 6959, 8848].entries()) {
  const color = ['#207651', '#207651', '#253b9e', '#253b9e', '#8034a7'][n];
  const snow =
    n <= 1
      ? 'M7 21L12 13L16 17L20 10Q22 7 25 11L34 21Q23 26 7 21Z'
      : 'M7 21L15 13L17 16L21 7L26 15L29 12L35 21Q21 28 7 21Z';
  disc(
    n + 5,
    path(snow, ['#55b889', '#55b889', '#5086e6', '#5086e6', '#b14eeb'][n], color, 1.15) +
      path(
        n <= 1 ? 'M18 14Q23 4 26 14L23 13L22 15L21 13Z' : 'M19 14L21.1 8L24 14L22 13L21 15L20 13Z',
        white,
      ) +
      cartoon(goal + 'm', 21, 32.5, 9, 29, white, color, 1.65),
  );
}
disc(
  10,
  disk(20, 21, 14.3, '#f5edff', '#6021a3', 1.3) + group('translate(2 3) scale(.83)', portrait),
);
for (const [j, n] of [10, 100, 500, 2000, 5000, 1, 50, 100, 200, 400, 1000].entries()) {
  const i = j + 11;
  const ink = ['', '', '#7c4510', '#21633a', '#343972', '#5e2369'][badgeBack[i]] || '#763a13';
  const text = String(n);
  const width = [0, 12, 22, 29, 32][text.length];
  disc(
    i,
    group('translate(2 1)', path('M6 34L13 17L28 16L35 34Z', '#0002')) +
      cartoon(j < 5 ? 'PERFECT' : 'COMBO', 21, 11.7, 6.3, 23, white, ink, 1.05) +
      cartoon(text, 21.2, 30.5, text.length < 3 ? 18 : 15.8, width, '#ffffcb', ink, 1.85),
  );
}

disc(
  22,
  path('M23 22Q27 26 23 29T25 34Q26 35 25 39', 'none', '#794130', 1) +
    path('M23 25C13 25 9 10 17 6C27 .4 35 18 23 25L25 28H20Z', '#ffb5bf', '#6a2f12', 1.15) +
    stroke('M17.5 9Q14 11 15 14', white, 2),
);
const ray = many(8, (i) =>
  group(
    'rotate(' + 45 * i + ' 21 21)',
    stroke('M21 6V21M21 10L28.78 13.22M21 15L25.24 16.76', '#5a331d', 2.15),
  ),
);
const net = many(8, (i) =>
  group(
    'rotate(' + 45 * i + ' 21 21)',
    stroke('M21 6V21M21 10L28.78 13.22M21 15L25.24 16.76', white, 0.95),
  ),
);
disc(
  23,
  ray +
    net +
    stroke('M8 29Q21 18 34 15', '#9b3814', 3.6) +
    stroke('M9 28Q21 18 34 15', '#fc451c', 1.7),
);
disc(
  24,
  group('translate(0 7)', portrait) +
    stroke('M9 16L5 13L10 8L13 12L17 10M25 10L21 5L25 6M32 14L38 8', '#194798', 2.1),
);
disc(
  25,
  path(
    'M19 21Q7 15 4 20L11 22Q13 29 20 29L17 34H25L23 29Q30 28 31 25Q38 24 36 18Q32 15 30 20L26 21L23 15V13L20 11L18 14L20 16Z',
    '#ffe556',
    '#6d4a0c',
    1.3,
  ) +
    stroke('M14 21Q18 24 26 22', '#fffad6', 2.7) +
    stroke('M11 16Q18 13 13 11T15 6', white, 2),
);
disc(26, letter('Hub', 21, 27, 17, 31, '#422b1d', white, 2));
disc(
  27,
  rect(8, 17, 6, 13, 0, '#2a4067') +
    path('M15 17L20 11L23 6Q26 6 25 10L24 15H32L30 30H15Z', white, '#264269', 1.4) +
    letter('Like', 23, 26, 6.6, 13, '#25466e'),
);
disc(
  28,
  path(diamond, white, '#694017', 1.35) +
    stroke(cuts, '#694017', 1.2) +
    stroke('M15 10L12 7M22 8V5M28 10L31 7', '#694017', 2),
);
disc(
  29,
  stroke('M10 21Q21 26 33 21', '#293889', 5) +
    stroke('M10 21Q21 26 33 21', '#04c788', 3) +
    use('knob-0', 'translate(10 21) scale(.45)') +
    use('knob-0', 'translate(33 21) scale(.45)'),
);
disc(30, use('drink-glass', 'translate(.2 2.8) scale(.49)'));
disc(31, group('translate(6 5) scale(.4)', sack));
disc(32, group('rotate(-4 21 20)', cartoon('MAX', 21, 26, 15, 32, '#fff5d1', '#6c2621', 2.25)));

// Native logos for the two non-Chinese title layouts. Draw the strokes
// behind all the letters together so adjacent outlines join cleanly.
function masthead(d, scale, between = '') {
  const plane = (fill, edge = 'none', weight = 0) =>
    `<path d="${d}" fill-rule="evenodd" fill="${fill}" stroke-linejoin="round" stroke="${edge}" stroke-width="${weight}"/>`;
  return group(
    'scale(' + scale + ')',
    group('translate(4 6)', plane('#003f50', '#003f50', 26)) +
      plane('#00dacc', '#00dacc', 23) +
      plane('#060609', '#060609', 13) +
      between +
      plane('#fff'),
  );
}
const englishLogo = [
  'M19 19L135 27L144 80L94 79L98 104H125L128 124H102L107 141H142L145 156L77 160L57 80L37 79Z',
  'M218 58L209 81H192Q178 83 191 95L205 106Q221 126 202 133Q191 137 154 136L151 123H179Q194 123 181 114L163 101Q143 81 163 58Q167 54 218 58Z',
  'M289 62L279 82H263Q241 82 242 104Q242 120 265 121L260 133Q219 135 219 98Q221 62 251 60Z',
  'M266 152L302 63L338 64L342 148L329 150L326 126H306L297 151ZM312 115L325 115L323 91Z',
  'M350 64L390 65C420 66 418 110 387 109L374 109L374 130H353ZM375 84L375 99Q393 100 393 92Q393 83 375 84Z',
  'M421 67L497 68L485 88L444 87L443 100L462 100L460 108L443 108L442 120L473 118L469 128L420 130Z',
  'M442 269L512 116L565 115L557 229L539 233L540 199L515 201L489 264ZM519 189L540 187L540 148Z',
  'M569 229L576 148L611 146C638 145 642 194 610 194L596 195L593 226ZM598 168L597 183Q617 184 617 176Q617 165 598 168Z',
  'M648 146L712 141L706 162L669 165L665 178L684 176L681 187L664 189L662 206L690 204L686 217L641 222Z',
].join('');
const subhead =
  'M361 148H394V166H385V191H373V166H361ZM399 147H412V164H423V147H433V189H423V177H412V190H399ZM437 147H478L474 162H450V167H464L460 174H449V180H464L461 187H437Z';
put(
  'latinTitle',
  masthead(englishLogo, 0.4054, path(subhead, '#fff100', '#0fc4b9', 9) + path(subhead, '#fff100')),
);
const koreanLogo = [
  'M20 15L185 19L188 49L179 50L184 94L60 100L47 53L29 54ZM87 53L92 73L148 71L146 50Z',
  'M48 114L115 109L115 103L139 102L141 107L187 105L188 117L55 133Z',
  'M94 136L172 128C204 127 201 171 174 174L98 178C73 180 70 141 94 136ZM128 151L128 162L166 160Q179 147 167 146Z',
  'M193 59L302 61L256 146L220 148L243 104H217L226 89L254 88L256 79L197 81ZM312 61L332 62L309 144L293 145Z',
  'M348 100L454 95L416 145L453 171L409 174L398 166L389 176L332 179L387 120L340 123Z',
  'M470 94L493 93L481 173L456 174L462 146L440 147L445 129L465 129Z',
  'M504 93L610 88L606 112L499 118ZM522 123L541 122L541 136L563 134V121L580 120L579 131L594 130L591 145L494 155L496 143L520 140ZM493 161L630 151L625 168L492 178Z',
  'M387 185L482 180L474 218L374 226ZM417 196L415 208L454 206L457 194Z',
].join('');
put('koreanTitle', masthead(koreanLogo, 0.3856));

export function definitions() {
  const symbols = Array.from(shapes, ([id, body]) => define(id, body)).join('');
  return `<svg class="art-defs" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><defs>${defs.join('')}${symbols}</defs></svg>`;
}
export function vector(name, w, h) {
  return shapes.has(name)
    ? `<svg preserveAspectRatio="none" viewBox="0 0 ${w} ${h}" focusable="false">${use(name)}</svg>`
    : '';
}
