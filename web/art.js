'use strict';
// 精密暗金矢量组件库：线性图标、真实月相、牌面、十二面骰、天文星盘、卦象。
const Art = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const TEXT = String.fromCharCode(0xfe0e);
  const SIGN = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'].map((x) => x + TEXT);
  const STAR = { sun: '☉', moon: '☽', mercury: '☿', venus: '♀', mars: '♂', jupiter: '♃', saturn: '♄', uranus: '♅', neptune: '♆', pluto: '♇', true_node: '☊', north_node: '☊', south_node: '☋' };
  const glyph = (key) => (STAR[key] || '✦') + TEXT;

  function s(tag, props, ...kids) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(props || {})) if (v !== null && v !== undefined) el.setAttribute(k, v);
    el.append(...kids.flat(Infinity).filter(Boolean));
    return el;
  }
  const svg = (w, h, label, cls, ...kids) => s('svg', { viewBox: `0 0 ${w} ${h}`, class: cls, ...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }) }, ...kids);
  const word = (x, y, text, cls) => s('text', { x, y, class: cls, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, String(text));

  const ICONS = {
    heart: [s('path', { d: 'M10 16.6S3.2 12.6 3.2 7.9A3.5 3.5 0 0 1 10 6.6a3.5 3.5 0 0 1 6.8 1.3c0 4.7-6.8 8.7-6.8 8.7Z' })],
    orbit: [s('path', { d: 'M10 7.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8Z' }), s('path', { d: 'M3.2 13.6C1.6 10.9 4.5 7 9.2 5s8.7-1.2 8 1.6-4.8 6.4-9.4 7.7-5 .3-4.6-.7Z' })],
    sunmoon: [s('path', { d: 'M7.6 6.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Z' }), s('path', { d: 'M12.2 4.2a6 6 0 1 1 0 11.6 7.4 7.4 0 0 0 0-11.6Z' })],
    three: [s('path', { d: 'M7.4 3.2h5.2v5.2H7.4Z' }), s('path', { d: 'M2.8 11.4H8v5.2H2.8Z' }), s('path', { d: 'M12 11.4h5.2v5.2H12Z' })],
    flower: [s('path', { d: 'M10 8.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6Z' }), s('path', { d: 'M10 8.2c-2.6-2-1.6-5 0-5s2.6 3 0 5ZM11.7 9.4c.9-3.100 4-3.100 4.5-1.6s-2 3.3-4.5 1.6ZM11.1 11.5c3.2.1 4.2 3 2.9 4s-3.900-.9-2.900-4ZM8.9 11.5c1 3.1-1.600 5-2.900 4s-.3-3.900 2.900-4ZM8.3 9.4c-2.500 1.700-5-.1-4.500-1.600s3.600-1.500 4.500 1.600Z' })],
    pillars: [s('path', { d: 'M4 3.4v13.2M8 3.4v13.2M12 3.4v13.2M16 3.4v13.2M2.8 10h14.4' })],
    palace: [s('path', { d: 'M3.2 3.2h13.6v13.6H3.2Z' }), s('path', { d: 'M7.7 7.7h4.6v4.6H7.7ZM7.7 3.2v4.5M12.3 3.2v4.5M7.7 12.3v4.5M12.3 12.3v4.5M3.2 7.7h4.5M3.2 12.3h4.5M12.3 7.7h4.5M12.3 12.3h4.5' })],
    coin: [s('path', { d: 'M10 2.8a7.2 7.2 0 1 0 0 14.4 7.2 7.2 0 0 0 0-14.4Z' }), s('path', { d: 'M7.7 7.7h4.6v4.6H7.7Z' })],
    lamp: [s('path', { d: 'M10 2.6v2M6.4 4.6h7.2M6.4 13.8h7.2M6.4 4.6C3.6 7 3.6 11.4 6.4 13.8M13.6 4.6c2.8 2.4 2.8 6.8 0 9.2M10 13.8v3.6M10 7v4.4' })],
    book: [s('path', { d: 'M10 5.2C8 3.8 5.6 3.6 3 4v11.2c2.6-.4 5-.2 7 1.2 2-1.4 4.4-1.6 7-1.2V4c-2.6-.4-5-.2-7 1.2Z' }), s('path', { d: 'M10 5.2v11.2' })],
    search: [s('path', { d: 'M8.8 3.4a5.4 5.4 0 1 0 0 10.8 5.4 5.4 0 0 0 0-10.8Z' }), s('path', { d: 'm12.8 12.8 4 4' })],
    down: [s('path', { d: 'm5 7.6 5 5 5-5' })],
    dice: [s('rect', { x: 3.6, y: 3.6, width: 12.8, height: 12.8, rx: 3 }), s('path', { d: 'M7 7h.01M13 7h.01M10 10h.01M7 13h.01M13 13h.01', 'stroke-width': 2.2 })],
    cards: [s('rect', { x: 3.2, y: 4.6, width: 8, height: 11.6, rx: 1.6 }), s('path', { d: 'M9 3.2h5.6a1.6 1.6 0 0 1 1.6 1.6v8.8a1.6 1.6 0 0 1-1.6 1.6h-1' }), s('path', { d: 'm7.2 8.2 1.5 2.2-1.5 2.2-1.5-2.2Z' })],
    phone: [s('path', { d: 'M4.300 3.400h2.400L8.400 7.200 6.900 8.700a9 9 0 0 0 4.400 4.400l1.500-1.500 3.800 1.700v2.400a1.500 1.500 0 0 1-1.600 1.500A12.600 12.600 0 0 1 2.800 5a1.500 1.500 0 0 1 1.500-1.600Z' })],
    shrink: [s('path', { d: 'M11.6 8.4 16.6 3.400M11.600 4.600v3.800h3.800M8.400 11.600 3.400 16.600M8.400 15.400v-3.800H4.600' })],
    close: [s('path', { d: 'M5 5l10 10M15 5 5 15' })],
    bell: [s('path', { d: 'M10 3.4 17 16H3Z' }), s('path', { d: 'M10 8.2v3.4M10 13.6v.1' })],
    mic: [s('rect', { x: 7.4, y: 2.2, width: 5.2, height: 9.6, rx: 2.6 }), s('path', { d: 'M4.4 9.4a5.6 5.6 0 0 0 11.2 0M10 15v2.8M7.2 17.8h5.6' })],
    eye: [s('path', { d: 'M1.8 10S4.800 4.600 10 4.600 18.200 10 18.200 10 15.200 15.400 10 15.400 1.800 10 1.800 10Z' }), s('circle', { cx: 10, cy: 10, r: 2.4 })],
    live: [s('rect', { x: 2.6, y: 3.6, width: 14.8, height: 12.8, rx: 3 }), s('path', { d: 'm8.400 7.400 4.200 2.600-4.200 2.600Z' })],
    ring: [s('path', { d: 'M4 14.200h12c-1.300-1.300-1.600-2.700-1.600-5.200a4.400 4.400 0 0 0-8.800 0c0 2.500-.3 3.900-1.600 5.200ZM8.300 16.800h3.400' })],
    plus: [s('circle', { cx: 10, cy: 10, r: 7.4 }), s('path', { d: 'M10 6.600v6.800M6.600 10h6.800' })],
    pen: [s('path', { d: 'm4 16 .8-3.600L13 4.200l2.800 2.800-8.200 8.200ZM11.400 5.800l2.800 2.800' })],
    check: [s('path', { d: 'm4.600 10.400 3.600 3.600 7.200-7.800' })],
    chat: [s('path', { d: 'M3.200 4.400h13.600v9.200H9.400L6 16.400v-2.800H3.200ZM7 9h.01M10 9h.01M13 9h.01' })],
    gear: [s('circle', { cx: 10, cy: 10, r: 2.6 }), s('path', { d: 'M10 2.600v2.200M10 15.200v2.200M2.600 10h2.200M15.200 10h2.200M4.800 4.800l1.500 1.500M13.700 13.700l1.500 1.500M4.800 15.200l1.500-1.500M13.700 6.300l1.500-1.500' })],
    home: [s('circle', { cx: 10, cy: 10, r: 6.8 }), s('circle', { cx: 10, cy: 10, r: 2.4 }), s('path', { d: 'M10 1.6v2.2M10 16.2v2.2M1.6 10h2.2M16.2 10h2.2' })],
    records: [s('path', { d: 'M5.5 3.4h9a1.2 1.2 0 0 1 1.2 1.2v12.1L10 13.3l-5.7 3.4V4.6a1.2 1.2 0 0 1 1.2-1.2Z' }), s('path', { d: 'M7.8 7.5h4.4' })],
    vip: [s('path', { d: 'M10 2.4 12.1 7.9 17.6 10l-5.5 2.1L10 17.6l-2.1-5.5L2.4 10l5.5-2.1Z' })],
    me: [s('circle', { cx: 10, cy: 7.3, r: 3 }), s('path', { d: 'M4.4 16.6c1.2-2.7 3.2-4 5.6-4s4.4 1.3 5.6 4' })],
    admin: [s('circle', { cx: 10, cy: 10, r: 6.8 }), s('path', { d: 'M10 10 13.3 6.7M10 5v1M10 14v1M5 10h1M14 10h1' })],
    share: [s('path', { d: 'M10 3.4v9.2M6.8 9.6 10 12.8l3.2-3.2' }), s('path', { d: 'M4.2 13.2v2.2a1.4 1.4 0 0 0 1.4 1.4h8.8a1.4 1.4 0 0 0 1.4-1.4v-2.2' })],
    copy: [s('rect', { x: 7.2, y: 6.8, width: 8.8, height: 9.8, rx: 1.8 }), s('path', { d: 'M4.8 13.2V5.4A1.8 1.8 0 0 1 6.6 3.6h6' })],
    calendar: [s('rect', { x: 3.4, y: 4.8, width: 13.2, height: 11.8, rx: 2 }), s('path', { d: 'M3.4 8.5h13.2M7 3.2v3M13 3.2v3' })],
    spark: [s('path', { d: 'M10 2.8 11.5 8.5 17.2 10l-5.7 1.5L10 17.2l-1.5-5.7L2.8 10l5.7-1.5Z' })],
    shuffle: [s('path', { d: 'M3.5 6.4h2.6l8 7.2h2.4M14 4l2.5 2.4L14 8.8M3.5 13.6h2.6l1.7-1.5M11.6 8.3l2.5-1.9h2.4M14 11.2l2.5 2.4L14 16' })],
    arrow: [s('path', { d: 'M4.5 10h11M11.2 5.8 15.5 10l-4.3 4.2' })],
    compass: [s('circle', { cx: 10, cy: 10, r: 7.2 }), s('path', { d: 'm12.8 7.2-1.8 4.2-4.2 1.8 1.8-4.2Z' })],
  };
  function icon(name, cls = 'ico') {
    return svg(20, 20, '', cls, s('g', { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, (ICONS[name] || ICONS.spark).map((el) => el.cloneNode(true))));
  }

  let moonUid = 0;
  function moon(turn, label) {
    const r = 38, k = Math.cos((turn * Math.PI) / 180), waxing = turn <= 180;
    const side = waxing ? 1 : 0, bulge = (k > 0) === waxing ? 0 : 1;
    const lid = 'mlit-' + (++moonUid), did = 'mdrk-' + moonUid, cid = 'mclp-' + moonUid;
    return svg(100, 100, label, 'moon',
      s('defs', null,
        s('radialGradient', { id: lid, cx: '36%', cy: '32%', r: '75%' },
          s('stop', { offset: 0, 'stop-color': '#fffdf5' }),
          s('stop', { offset: 0.58, 'stop-color': '#f0deb2' }),
          s('stop', { offset: 1, 'stop-color': '#c7a262' })),
        s('radialGradient', { id: did, cx: '50%', cy: '50%', r: '58%' },
          s('stop', { offset: 0, 'stop-color': '#1e2445' }),
          s('stop', { offset: 1, 'stop-color': '#0d1024' })),
        s('clipPath', { id: cid }, s('circle', { cx: 50, cy: 50, r }))),
      s('circle', { cx: 50, cy: 50, r: 46, class: 'moon-ring' }),
      s('circle', { cx: 50, cy: 50, r, fill: `url(#${did})`, stroke: 'rgba(214,178,110,0.45)', 'stroke-width': 0.7 }),
      s('g', { 'clip-path': `url(#${cid})` },
        s('path', { fill: `url(#${lid})`, d: `M50 ${50 - r} A${r} ${r} 0 0 ${side} 50 ${50 + r} A${Math.abs(k) * r} ${r} 0 0 ${bulge} 50 ${50 - r}Z` }),
        // 极淡月海肌理阴影，增强真实天文质感
        s('circle', { cx: 39, cy: 40, r: 9, fill: 'rgba(130, 104, 62, 0.14)' }),
        s('circle', { cx: 61, cy: 58, r: 12, fill: 'rgba(110, 88, 52, 0.12)' }),
        s('circle', { cx: 56, cy: 33, r: 6, fill: 'rgba(130, 104, 62, 0.1)' })));
  }

  function picture(id, label) {
    const img = document.createElement('img');
    Object.assign(img, { src: `/tarot/${id}.jpg`, alt: label, width: 640, height: 1096, draggable: false });
    return img;
  }
  const card = (c) => picture(c.id, c.name);
  const back = () => picture('back', '');

  let dieUid = 0;
  function die(d) {
    const gid = 'die-skin-' + (++dieUid);
    const sheen = 'die-sheen-' + dieUid;
    const text = d.kind === '星体' ? glyph(d.key) : d.kind === '星座' ? SIGN[d.key] : d.key;
    return svg(100, 100, d.name, 'die',
      s('defs', null,
        s('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0.9, y2: 1 },
          s('stop', { offset: 0, 'stop-color': '#272b52' }),
          s('stop', { offset: 0.55, 'stop-color': '#151833' }),
          s('stop', { offset: 1, 'stop-color': '#0b0e20' })),
        s('linearGradient', { id: sheen, x1: 0.2, y1: 0, x2: 0.8, y2: 1 },
          s('stop', { offset: 0, 'stop-color': '#f1d89f', 'stop-opacity': 0.25 }),
          s('stop', { offset: 1, 'stop-color': '#f1d89f', 'stop-opacity': 0 }))),
      s('path', { d: 'M50 5 L89 27.5 V72.5 L50 95 L11 72.5 V27.5Z', fill: `url(#${gid})`, stroke: '#d6b26e', 'stroke-width': 1.4, 'stroke-linejoin': 'round' }),
      s('path', { d: 'M50 5 L89 27.5 L50 20 L11 27.5Z', fill: `url(#${sheen})` }),
      s('path', { d: 'M50 5 L81 66 H19Z M11 27.5 L19 66 M89 27.5 L81 66 M11 72.5 L19 66 L50 95 L81 66 L89 72.5', class: 'die-edge' }),
      word(50, 49, text, 'die-word'));
  }

  // 专业暗金/星空蓝天文星盘（opts 可选：{ skin: 'navy'|'light'|'gold', cn: boolean, hideAspects: boolean, onPick: fn }）
  const SIGN_CN = ['羊', '牛', '双', '蟹', '狮', '处', '秤', '蝎', '射', '摩', '瓶', '鱼'];
  const STAR_CN = { sun: '日', moon: '月', mercury: '水', venus: '金', mars: '火', jupiter: '木', saturn: '土', uranus: '天', neptune: '海', pluto: '冥', true_node: '北', asc: '升', mc: '顶' };
  const STAR_TONE = { sun: 'warm', moon: 'cool', mercury: 'mint', venus: 'gold', mars: 'warm', jupiter: 'warm', saturn: 'gold', uranus: 'mint', neptune: 'cool', pluto: 'pink', true_node: 'pink', asc: 'warm', mc: 'gold' };
  function wheel(v, opts = {}) {
    const cn = !!opts.cn, skin = opts.skin || '', onPick = typeof opts.onPick === 'function' ? opts.onPick : null;
    const by = Object.fromEntries(v.bodies.map((b) => [b.key, b])), base = v.full ? by.asc.lon : 0;
    const at = (lon, r) => { const t = ((180 + lon - base) * Math.PI) / 180; return [200 + r * Math.cos(t), 200 - r * Math.sin(t)]; };
    const ray = (lon, a, b, cls) => { const [x1, y1] = at(lon, a), [x2, y2] = at(lon, b); return s('line', { x1, y1, x2, y2, class: cls }); };
    const ring = (r, cls) => s('circle', { cx: 200, cy: 200, r, class: cls });
    const out = [ring(196, 'wheel-outer'), ring(191, 'wheel-face'), ring(160, 'wheel-in'), ring(99, 'wheel-core')];
    for (let i = 0; i < 12; i++) {
      out.push(ray(i * 30, 160, 191, 'wheel-sep'));
      const [x, y] = at(i * 30 + 15, 175.5);
      out.push(word(x, y, cn ? SIGN_CN[i] : SIGN[i], 'zodiac e' + (i % 4)));
    }
    for (let i = 0; i < 72; i++) out.push(ray(i * 5, 160, i % 6 ? 156 : 152, 'wheel-tick'));
    v.cusps.forEach((c, i) => {
      out.push(ray(c, 99, 160, i % 3 ? 'wheel-cusp' : 'axis'));
      const width = (v.cusps[(i + 1) % 12] - c + 360) % 360, [x, y] = at(c + width / 2, 108.5);
      out.push(word(x, y, i + 1, 'house-no'));
    });
    if (!opts.hideAspects) {
      v.aspects.forEach((a) => {
        const [x1, y1] = at(by[a.a].lon, 98), [x2, y2] = at(by[a.b].lon, 98);
        if (a.kind !== 'joint') out.push(s('line', { x1, y1, x2, y2, class: 'aspect ' + a.kind }));
      });
    }
    const keys = cn && v.full ? (b) => STAR_CN[b.key] : (b) => STAR[b.key];
    const stars = v.bodies.filter((b) => keys(b)).map((b) => ({ b, p: b.lon })).sort((x, y) => x.p - y.p);
    for (let round = 0; round < 80; round++) {
      stars.forEach((m, i) => {
        const n = stars[(i + 1) % stars.length], d = ((n.p - m.p + 540) % 360) - 180;
        if (d < 11 && d > -60) { m.p -= (11 - d) / 2; n.p += (11 - d) / 2; }
      });
    }
    stars.forEach(({ b, p }) => {
      const [x, y] = at(p, 134), [x1, y1] = at(b.lon, 158), dot = s('circle', { cx: x1, cy: y1, r: cn ? 2.4 : 1.7, class: 'wheel-dot' + (cn ? ' t-' + (STAR_TONE[b.key] || 'gold') : '') });
      const label = word(x, y, cn ? STAR_CN[b.key] : glyph(b.key), 'planet' + (cn ? ' t-' + (STAR_TONE[b.key] || 'gold') : ''));
      const pin = s('line', { x1, y1, x2: at(p, 146)[0], y2: at(p, 146)[1], class: 'wheel-pin' });
      if (onPick) {
        const g = s('g', { class: 'wheel-hit', 'data-body': b.key, role: 'button', tabindex: 0, 'aria-label': `${b.name} ${b.signName}` }, pin, dot, label);
        g.addEventListener('click', () => onPick(b));
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(b); } });
        out.push(g);
      } else {
        out.push(pin, dot, label);
      }
    });
    const cls = 'wheel' + (skin ? ' wheel-' + skin : '') + (cn ? ' wheel-cn' : '');
    return svg(400, 400, '星盘圆盘，具体位置见下面的表', cls, out);
  }

  const gua = (g, moved) => svg(120, 114, g.name, 'gua', g.bits.map((yang, i) => {
    const y = 96 - i * 17.5, cls = 'yao' + (moved.includes(i) ? ' moved' : '');
    return yang
      ? s('rect', { x: 10, y, width: 100, height: 8.5, rx: 4, class: cls })
      : [s('rect', { x: 10, y, width: 42, height: 8.5, rx: 4, class: cls }), s('rect', { x: 68, y, width: 42, height: 8.5, rx: 4, class: cls })];
  }));
  return { icon, moon, card, back, die, wheel, glyph, gua, s, svg, word, SIGN };
})();
