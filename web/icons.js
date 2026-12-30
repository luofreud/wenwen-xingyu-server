'use strict';
// 问问星座 · 通透轻 3D 玻璃质感无框功能图标（全部纯矢量原创绘制，独立 SVG XML 可直接用于分享图合成）。
const Icons = (() => {
  let uid = 0;
  const f = (n) => Math.round(n * 100) / 100;
  const at = (r, deg, cx = 28, cy = 28) => {
    const t = ((deg - 90) * Math.PI) / 180;
    return `${f(cx + r * Math.cos(t))} ${f(cy + r * Math.sin(t))}`;
  };
  const star4 = (cx, cy, r, fill, op = 1) =>
    `<path fill="${fill}" opacity="${op}" d="M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z"/>`;
  const star6 = (cx, cy, r1, r2, fill, stroke = '') => {
    const pts = Array.from({ length: 12 }, (_, i) => at(i % 2 ? r2 : r1, i * 30, cx, cy)).join(' L');
    return `<path d="M${pts} Z" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width=".9" stroke-linejoin="round"` : ''}/>`;
  };
  const heart = (cx, cy, s) => {
    const w = s, h = s * 0.92;
    return `M${cx} ${f(cy + h * 0.62)} C${f(cx - w * 1.15)} ${f(cy + h * 0.08)} ${f(cx - w * 1.05)} ${f(cy - h * 0.78)} ${f(cx - w * 0.36)} ${f(cy - h * 0.72)} C${f(cx - w * 0.12)} ${f(cy - h * 0.68)} ${cx} ${f(cy - h * 0.48)} ${cx} ${f(cy - h * 0.42)} C${cx} ${f(cy - h * 0.48)} ${f(cx + w * 0.12)} ${f(cy - h * 0.68)} ${f(cx + w * 0.36)} ${f(cy - h * 0.72)} C${f(cx + w * 1.05)} ${f(cy - h * 0.78)} ${f(cx + w * 1.15)} ${f(cy + h * 0.08)} ${cx} ${f(cy + h * 0.62)} Z`;
  };
  const stops = (list) => list.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ''}/>`).join('');
  const lg = (id, x1, y1, x2, y2, list) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`;
  const rg = (id, cx, cy, r, list) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(list)}</radialGradient>`;

  const DRAW = {
    // 星盘：晴空蓝通透圆盘 + 柔光白内环 + 发光六芒星
    natal: (n) => ({
      defs: rg(`${n}a`, '.34', '.26', '.82', [[0, '#a8c2ff'], [0.45, '#6885ff'], [1, '#445ef0']]) +
        rg(`${n}b`, '.5', '.35', '.7', [[0, '#ffffff', 0.96], [1, '#dce5ff', 0.78]]) +
        lg(`${n}c`, 0, 0, 1, 1, [[0, '#ffffff', 0.68], [0.5, '#ffffff', 0]]),
      body: `<circle cx="28" cy="28" r="22" fill="url(#${n}a)"/>` +
        `<ellipse cx="22" cy="17" rx="11" ry="6.5" fill="url(#${n}c)" transform="rotate(-18 22 17)"/>` +
        `<circle cx="28" cy="28" r="14.5" fill="url(#${n}b)"/>` +
        `<circle cx="28" cy="28" r="17.8" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1"/>` +
        star6(28, 28, 8.6, 4.4, '#5a76fa'),
    }),

    // 骰子：薄荷冰青透明多面体晶体
    dice: (n) => ({
      defs: lg(`${n}a`, '.15', '0', '.85', '1', [[0, '#c2fff3'], [0.55, '#63e3cf'], [1, '#26b8ac']]) +
        lg(`${n}b`, '0', '0', '1', '1', [[0, '#ffffff', 0.62], [1, '#8ff5e5', 0.1]]) +
        lg(`${n}c`, '0', '0', '1', '1', [[0, '#2bb8ac', 0.35], [1, '#128582', 0.52]]),
      body: `<path d="M28 6.5 L47 17.5 L47 38.5 L28 49.5 L9 38.5 L9 17.5 Z" fill="url(#${n}a)" stroke="#e9fffb" stroke-width="1.2" stroke-linejoin="round"/>` +
        `<path d="M28 6.5 L47 17.5 L28 21.5 L9 17.5 Z" fill="url(#${n}b)"/>` +
        `<path d="M28 21.5 L47 17.5 L38.5 34.5 Z" fill="#fff" opacity=".2"/>` +
        `<path d="M9 17.5 L17.5 34.5 L28 49.5 L9 38.5 Z" fill="url(#${n}c)" opacity=".35"/>` +
        `<path d="M28 49.5 L38.5 34.5 L47 17.5 L47 38.5 Z" fill="url(#${n}c)" opacity=".55"/>` +
        `<path d="M28 21.5 L38.5 34.5 L17.5 34.5 Z" fill="#fff" opacity=".24" stroke="#fff" stroke-opacity=".55" stroke-width=".75" stroke-linejoin="round"/>` +
        `<circle cx="28" cy="28.2" r="4.3" fill="none" stroke="#fff" stroke-width="2"/>` +
        `<path d="M28 32.5v4.8M25.6 35.1h4.8" stroke="#fff" stroke-width="2" stroke-linecap="round"/>` +
        star4(17, 16, 3.2, '#fff', 0.9),
    }),

    // 星座：梦幻薰衣草紫立体星芒 + 白色连星
    bigthree: (n) => ({
      defs: lg(`${n}a`, '.15', '0', '.85', '1', [[0, '#ef9bff'], [0.48, '#a657f8'], [1, '#6f3ce0']]) +
        lg(`${n}b`, '0', '0', '1', '1', [[0, '#ffffff', 0.55], [1, '#ffffff', 0]]),
      body: `<path d="M28 6 L33.8 16.4 L45.6 17.2 L39.2 28 L45.6 38.8 L33.8 39.6 L28 50 L22.2 39.6 L10.4 38.8 L16.8 28 L10.4 17.2 L22.2 16.4 Z" fill="url(#${n}a)" stroke="#fbe8ff" stroke-width="1" stroke-linejoin="round"/>` +
        `<path d="M28 7 L33.5 16.6 L44.5 17.4 L28 26 L11.5 17.4 L22.5 16.6 Z" fill="url(#${n}b)"/>` +
        `<path d="M18 32 L24.5 23 L31 28.5 L38 20.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<circle cx="18" cy="32" r="2.2" fill="#fff"/><circle cx="24.5" cy="23" r="2.4" fill="#fff"/><circle cx="31" cy="28.5" r="2" fill="#fff"/><circle cx="38" cy="20.5" r="2.5" fill="#fff"/>`,
    }),

    // 塔罗：浅靛紫双层透光玻璃卡牌
    tarot3: (n) => ({
      defs: lg(`${n}a`, '0', '0', '1', '1', [[0, '#e3e8ff'], [1, '#b6c6ff']]) +
        lg(`${n}b`, '.1', '0', '.9', '1', [[0, '#a39aff'], [0.55, '#7365f6'], [1, '#584ce0']]) +
        lg(`${n}c`, '0', '0', '0', '1', [[0, '#ffffff', 0.48], [1, '#ffffff', 0]]),
      body: `<g transform="rotate(14 31 29)"><rect x="20" y="9" width="24" height="35" rx="5" fill="url(#${n}a)" stroke="#fff" stroke-width="1.2"/></g>` +
        `<g transform="rotate(-7 25 29)"><rect x="13" y="10" width="25" height="36" rx="5" fill="url(#${n}b)" stroke="#f0eeff" stroke-width="1.2"/>` +
        `<rect x="13" y="10" width="25" height="17" rx="5" fill="url(#${n}c)"/>` +
        `<rect x="17" y="14" width="17" height="28" rx="3" fill="none" stroke="#fff" stroke-opacity=".42" stroke-width=".9"/>` +
        star6(25.5, 28, 6.2, 3.1, '#ffffff') + `</g>`,
    }),

    // 塔罗单张：冰蓝玻璃单牌 + 新月
    tarot1: (n) => ({
      defs: lg(`${n}a`, '.1', '0', '.9', '1', [[0, '#b8e0ff'], [0.5, '#6ca2ff'], [1, '#4c70f2']]) +
        lg(`${n}b`, '0', '0', '0', '1', [[0, '#fff', 0.5], [1, '#fff', 0]]),
      body: `<rect x="14" y="7" width="28" height="42" rx="6" fill="url(#${n}a)" stroke="#eff6ff" stroke-width="1.3"/>` +
        `<rect x="14" y="7" width="28" height="19" rx="6" fill="url(#${n}b)"/>` +
        `<path d="M31.5 21 A8.5 8.5 0 1 0 33 34 A6.8 6.8 0 0 1 31.5 21 Z" fill="#fff"/>` +
        star4(32.5, 21.5, 3.4, '#fff8c7'),
    }),

    // 合盘：珊瑚粉 + 蜜桃奶双层磨砂爱心
    pair: (n) => ({
      defs: lg(`${n}a`, '.1', '0', '.9', '1', [[0, '#ffc7c2'], [0.55, '#ff8aa3'], [1, '#ff5c7c']]) +
        lg(`${n}b`, '.1', '0', '.9', '1', [[0, '#ffe8db'], [0.6, '#ffadb8'], [1, '#ff829b']]) +
        rg(`${n}c`, '.35', '.25', '.5', [[0, '#fff', 0.72], [1, '#fff', 0]]),
      body: `<path d="${heart(35, 31, 13.5)}" fill="url(#${n}b)" stroke="#fff" stroke-opacity=".8" stroke-width="1"/>` +
        `<path d="${heart(23.5, 28, 16.5)}" fill="url(#${n}a)" stroke="#fff" stroke-opacity=".85" stroke-width="1.1"/>` +
        `<ellipse cx="18" cy="21" rx="6.5" ry="3.8" fill="url(#${n}c)" transform="rotate(-26 18 21)"/>` +
        `<path d="${heart(23.5, 28.5, 6.2)}" fill="#fff" opacity=".88"/>` +
        star4(40, 17, 3.2, '#ff8aa3', 0.9),
    }),

    // 2027 年运：天空蓝玻璃日历 + 暖金星标
    daily: (n) => ({
      defs: lg(`${n}a`, '0', '0', '1', '1', [[0, '#8fb8ff'], [1, '#5874f5']]) +
        lg(`${n}b`, '0', '0', '0', '1', [[0, '#ffffff'], [1, '#ebf0ff']]) +
        lg(`${n}c`, '0', '0', '1', '1', [[0, '#ffe18a'], [1, '#f7a93b']]),
      body: `<rect x="9" y="13" width="38" height="35" rx="10" fill="url(#${n}b)" stroke="#fff" stroke-width="1.4"/>` +
        `<path d="M9 23 V22 A10 10 0 0 1 19 12 H37 A10 10 0 0 1 47 22 V23 Z" fill="url(#${n}a)"/>` +
        `<rect x="17" y="8" width="4.8" height="9" rx="2.4" fill="#d9e4ff" stroke="#5c77f2" stroke-width="1"/>` +
        `<rect x="34.2" y="8" width="4.8" height="9" rx="2.4" fill="#d9e4ff" stroke="#5c77f2" stroke-width="1"/>` +
        star4(28, 34, 8.8, `url(#${n}c)`) +
        `<circle cx="28" cy="34" r="1.9" fill="#fffdf2"/>`,
    }),

    // 六爻：清透翡翠玉质玻璃圆币
    liuyao: (n) => ({
      defs: rg(`${n}a`, '.3', '.24', '.85', [[0, '#b8ffe2'], [0.48, '#54dca9'], [1, '#25b58a']]) +
        lg(`${n}b`, '0', '0', '1', '1', [[0, '#fff', 0.6], [1, '#fff', 0]]),
      body: `<circle cx="28" cy="28" r="21" fill="url(#${n}a)" stroke="#eafff6" stroke-width="1.2"/>` +
        `<ellipse cx="21" cy="17" rx="10" ry="5.5" fill="url(#${n}b)" transform="rotate(-22 21 17)"/>` +
        `<circle cx="28" cy="28" r="15.8" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1"/>` +
        `<rect x="21.2" y="21.2" width="13.6" height="13.6" rx="2.6" fill="#fff" fill-opacity=".86" stroke="#2cb88e" stroke-opacity=".4" stroke-width="1"/>` +
        `<path d="M28 13.5v4.2M28 38.3v4.2M13.5 28h4.2M38.3 28h4.2" stroke="#fff" stroke-width="2.1" stroke-linecap="round" opacity=".9"/>`,
    }),

    // 复合测试 / 梅花易数：樱花粉透光五瓣花
    meihua: (n) => ({
      defs: rg(`${n}a`, '.35', '.25', '.9', [[0, '#fff0f5'], [0.45, '#ffabc6'], [1, '#ff6a9e']]) +
        rg(`${n}b`, '.35', '.3', '.8', [[0, '#fff8c9'], [0.6, '#ffcb5c'], [1, '#f49635']]),
      body: Array.from({ length: 5 }, (_, i) => {
        const [x, y] = at(10.8, i * 72).split(' ');
        return `<circle cx="${x}" cy="${y}" r="10.2" fill="url(#${n}a)" stroke="#fff" stroke-opacity=".75" stroke-width=".9"/>`;
      }).join('') + `<circle cx="28" cy="28" r="6.4" fill="url(#${n}b)" stroke="#fff" stroke-width="1.2"/>` +
        `<circle cx="26.2" cy="26.2" r="1.9" fill="#fff" opacity=".82"/>`,
    }),

    // 双人关系 / 我的书：浅蓝紫磨砂翻页手账
    book: (n) => ({
      defs: lg(`${n}a`, '0', '0', '1', '1', [[0, '#9fc0ff'], [1, '#5874f4']]) +
        lg(`${n}b`, '0', '0', '0', '1', [[0, '#ffffff'], [1, '#eef2ff']]) +
        lg(`${n}c`, '0', '0', '1', '1', [[0, '#ff9ab0'], [1, '#ff5c7c']]),
      body: `<path d="M9 17 Q19 12 28 17 Q37 12 47 17 V42 Q37 37 28 42 Q19 37 9 42 Z" fill="url(#${n}a)"/>` +
        `<path d="M11 15 Q19.5 11.5 28 16.5 V39.5 Q19.5 34.5 11 39.5 Z" fill="url(#${n}b)" stroke="#dce4ff" stroke-width=".8"/>` +
        `<path d="M45 15 Q36.5 11.5 28 16.5 V39.5 Q36.5 34.5 45 39.5 Z" fill="url(#${n}b)" stroke="#dce4ff" stroke-width=".8"/>` +
        `<path d="M15.5 21.5h7M15.5 26.5h7M15.5 31.5h5" stroke="#8fa4f5" stroke-width="1.8" stroke-linecap="round"/>` +
        `<path d="M35 14v12l2.6-2 2.6 2V14Z" fill="url(#${n}c)"/>`,
    }),

    // 人生预演：夜里一扇亮着灯的门，另一个你正走进去，光铺到脚下
    walk: (n) => ({
      defs: lg(`${n}a`, '.1', '0', '.9', '1', [[0, '#8f9bff'], [0.5, '#5b5fe6'], [1, '#3a37ab']]) +
        lg(`${n}b`, '0', '0', '0', '1', [[0, '#fffdf2'], [0.5, '#ffe7a6'], [1, '#ffbf5e']]) +
        lg(`${n}c`, '0', '0', '0', '1', [[0, '#ffd27a', 0.95], [1, '#ffd27a', 0]]) +
        lg(`${n}d`, '0', '0', '0', '1', [[0, '#5a55d6'], [1, '#2f2c8f']]) +
        lg(`${n}e`, '0', '0', '1', '1', [[0, '#ffffff', 0.7], [0.6, '#ffffff', 0]]),
      body: `<path d="M18.5 42H37.5L46 53H10Z" fill="url(#${n}c)"/>` +
        `<path d="M11 43V22.5a17 17 0 0 1 34 0V43a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2Z" fill="url(#${n}a)" stroke="#fff" stroke-width="1.1"/>` +
        `<path d="M13.500 30V22.500a14.500 14.500 0 0 1 14.500-14.500" fill="none" stroke="url(#${n}e)" stroke-width="2.200" stroke-linecap="round"/>` +
        `<path d="M17.500 45V23a10.500 10.500 0 0 1 21 0V45Z" fill="url(#${n}b)"/>` +
        `<circle cx="28" cy="25.500" r="4.100" fill="url(#${n}d)"/>` +
        `<path d="M28 30.300c4 0 5.300 2.700 5.900 6.400L35.200 45H20.800l1.300-8.300c.6-3.700 1.900-6.400 5.900-6.400Z" fill="url(#${n}d)"/>` +
        star4(46.500, 9, 4.600, '#ffc34f'),
    }),

    // 一问多占：三色半透明玻璃球
    many: (n) => ({
      defs: rg(`${n}a`, '.3', '.28', '.8', [[0, '#dbe6ff'], [0.5, '#7c9aff'], [1, '#4f6cf2']]) +
        rg(`${n}b`, '.3', '.28', '.8', [[0, '#ffe1e8'], [0.5, '#ff92ae'], [1, '#ff5d85']]) +
        rg(`${n}c`, '.3', '.28', '.8', [[0, '#d2fff0'], [0.5, '#62e0b6'], [1, '#26ba8f']]),
      body: `<circle cx="28" cy="18.5" r="11" fill="url(#${n}a)" stroke="#fff" stroke-width="1"/>` +
        `<circle cx="18.5" cy="34.5" r="11" fill="url(#${n}b)" stroke="#fff" stroke-width="1"/>` +
        `<circle cx="37.5" cy="34.5" r="11" fill="url(#${n}c)" stroke="#fff" stroke-width="1"/>` +
        `<ellipse cx="24" cy="14" rx="4" ry="2.2" fill="#fff" opacity=".7"/>` +
        `<ellipse cx="14.5" cy="30" rx="4" ry="2.2" fill="#fff" opacity=".7"/>` +
        `<ellipse cx="33.5" cy="30" rx="4" ry="2.2" fill="#fff" opacity=".7"/>`,
    }),

    // 八字排盘：四根柔和马卡龙玻璃柱
    bazi: (n) => {
      const cols = [['#8db6ff', '#5270f5'], ['#7cebd0', '#2cc49b'], ['#ffb69c', '#ff6e63'], ['#d1a8ff', '#875cf5']];
      return {
        defs: cols.map(([a, b], i) => lg(`${n}p${i}`, '0', '0', '0', '1', [[0, a], [1, b]])).join(''),
        body: cols.map((_, i) => {
          const x = 9.5 + i * 9.8, h = i === 2 ? 35 : i === 0 ? 30 : 27, y = 45 - h;
          return `<rect x="${x}" y="${y}" width="7.6" height="${h}" rx="3.8" fill="url(#${n}p${i})" stroke="#fff" stroke-opacity=".85" stroke-width=".9"/>` +
            `<rect x="${x + 2.2}" y="${y + 4}" width="3.2" height="5.5" rx="1.6" fill="#fff" opacity=".68"/>` +
            `<rect x="${x + 2.2}" y="${y + h - 9.5}" width="3.2" height="5.5" rx="1.6" fill="#fff" opacity=".45"/>`;
        }).join(''),
      };
    },

    // 紫微斗数：紫晶八芒星
    ziwei: (n) => ({
      defs: lg(`${n}a`, '.1', '0', '.9', '1', [[0, '#dfb8ff'], [0.5, '#9163fa'], [1, '#5b3ee8']]) +
        lg(`${n}b`, '0', '0', '1', '1', [[0, '#fff', 0.8], [1, '#e8dbff', 0.25]]),
      body: `<path d="M${Array.from({ length: 16 }, (_, i) => at(i % 2 ? 10 : 21.5, i * 22.5)).join(' L')} Z" fill="url(#${n}a)" stroke="#f6eeff" stroke-width="1" stroke-linejoin="round"/>` +
        star4(28, 28, 10, `url(#${n}b)`) +
        `<circle cx="28" cy="28" r="3" fill="#fff"/>`,
    }),

    // 奇门遁甲：晴空青八角玻璃罗盘
    qimen: (n) => ({
      defs: lg(`${n}a`, '.1', '0', '.9', '1', [[0, '#a8f0ff'], [0.55, '#52b8fa'], [1, '#446ff2']]) +
        lg(`${n}b`, '0', '0', '0', '1', [[0, '#ff8e72'], [1, '#ff4d63']]),
      body: `<path d="M${Array.from({ length: 8 }, (_, i) => (i ? 'L' : '') + at(21.5, i * 45 + 22.5)).join('')}Z" fill="url(#${n}a)" stroke="#effcff" stroke-width="1.2" stroke-linejoin="round"/>` +
        `<circle cx="28" cy="28" r="13.5" fill="#fff" fill-opacity=".86"/>` +
        `<g transform="rotate(34 28 28)"><path d="M28 16.5 L31.2 28 H24.8 Z" fill="url(#${n}b)"/><path d="M28 39.5 L31.2 28 H24.8 Z" fill="#899cf5"/></g>` +
        `<circle cx="28" cy="28" r="2.2" fill="#fff"/>`,
    }),

    // 印度占星：粉紫透明莲花
    jyotish: (n) => ({
      defs: lg(`${n}a`, '0', '0', '0', '1', [[0, '#ffd4e3'], [1, '#ff7ca8']]) +
        lg(`${n}b`, '0', '0', '0', '1', [[0, '#e3cbff'], [1, '#986cf5']]) +
        rg(`${n}c`, '.4', '.3', '.7', [[0, '#fff'], [1, '#ffe48e']]),
      body: `<path d="M28 40 C12 38 7 25 14 20 C20 22 26 30 28 40Z" fill="url(#${n}b)" stroke="#fff" stroke-width=".9"/>` +
        `<path d="M28 40 C44 38 49 25 42 20 C36 22 30 30 28 40Z" fill="url(#${n}b)" stroke="#fff" stroke-width=".9"/>` +
        `<path d="M28 40 C16 32 16 17 22 14 C27 19 28 28 28 40Z" fill="url(#${n}a)" stroke="#fff" stroke-width=".9"/>` +
        `<path d="M28 40 C40 32 40 17 34 14 C29 19 28 28 28 40Z" fill="url(#${n}a)" stroke="#fff" stroke-width=".9"/>` +
        `<path d="M28 40 C20 28 20 13 28 8 C36 13 36 28 28 40Z" fill="url(#${n}c)" stroke="#fff" stroke-width="1"/>` +
        `<path d="M16 44 Q28 48 40 44" fill="none" stroke="#a686f5" stroke-width="2.4" stroke-linecap="round"/>`,
    }),

    // 小六壬：暖杏蜜桃透光灯笼
    xiaoliu: (n) => ({
      defs: rg(`${n}a`, '.38', '.32', '.8', [[0, '#fff0b3'], [0.48, '#ffa863'], [1, '#ff6d52']]) +
        lg(`${n}b`, '0', '0', '1', '1', [[0, '#ffe299'], [1, '#f5a638']]),
      body: `<path d="M28 7v5" stroke="#f5a638" stroke-width="2.2" stroke-linecap="round"/>` +
        `<ellipse cx="28" cy="27" rx="16.5" ry="13.5" fill="url(#${n}a)" stroke="#fff6e0" stroke-width="1.2"/>` +
        `<ellipse cx="28" cy="27" rx="9" ry="13.5" fill="none" stroke="#fff" stroke-opacity=".42" stroke-width="1.1"/>` +
        `<rect x="20" y="11" width="16" height="4.5" rx="2.2" fill="url(#${n}b)"/>` +
        `<rect x="20" y="38.5" width="16" height="4.5" rx="2.2" fill="url(#${n}b)"/>` +
        `<path d="M24 43v4M28 43v6.5M32 43v4" stroke="#ffa24c" stroke-width="1.9" stroke-linecap="round"/>` +
        `<ellipse cx="21" cy="21" rx="4.2" ry="2.4" fill="#fff" opacity=".68" transform="rotate(-24 21 21)"/>`,
    }),
  };

  function tile(key, cls = '') {
    const n = 'i3' + (++uid);
    const art = (DRAW[key] || DRAW.ziwei)(n);
    const el = document.createElement('span');
    el.className = 'i3 ' + cls;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><defs>${art.defs}</defs>${art.body}</svg>`;
    return el;
  }
  return { tile };
})();
