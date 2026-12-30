'use strict';
// 星穹秘仪 · 精密黑曜石鎏金场景与 14 件秘仪专属徽章。全部纯 SVG 绘制，零外部图片依赖。
const Scene = (() => {
  const { s, svg, word, glyph, SIGN } = Art;
  let n = 0;
  const uid = () => 'g' + ++n;
  const P = (d, props) => s('path', { d, ...props });
  const C = (cx, cy, r, props) => s('circle', { cx, cy, r, ...props });
  const G = (props, ...kids) => s('g', props, ...kids);
  const range = (k, f) => Array.from({ length: k }, (_, i) => f(i));
  function grad(id, colors, dir = [0, 0, 0, 1], radial) {
    const stops = colors.map((c, i) => {
      const [k, o] = Array.isArray(c) ? c : [c, 1];
      return s('stop', { offset: i / (colors.length - 1), 'stop-color': k, 'stop-opacity': o });
    });
    return radial ? s('radialGradient', { id }, stops) : s('linearGradient', { id, x1: dir[0], y1: dir[1], x2: dir[2], y2: dir[3] }, stops);
  }
  const fill = (id) => `url(#${id})`;
  const rand = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const stars = (w, h, many, seed, color = '#f1d89f') => {
    const r = rand(seed);
    return range(many, () => {
      const cx = r() * w, cy = r() * h, rad = 0.45 + r() * 0.95;
      return C(cx, cy, rad, { fill: color, opacity: 0.25 + r() * 0.6, class: r() > 0.72 ? 'twinkle' : null });
    });
  };
  const star4 = (cx, cy, r, color = '#f1d89f', op = 0.9) =>
    P(`M${cx} ${cy - r} L${cx + r * 0.25} ${cy - r * 0.25} L${cx + r} ${cy} L${cx + r * 0.25} ${cy + r * 0.25} L${cx} ${cy + r} L${cx - r * 0.25} ${cy + r * 0.25} L${cx - r} ${cy} L${cx - r * 0.25} ${cy - r * 0.25}Z`, { fill: color, opacity: op });
  const rotAnim = (cx, cy, dur, reverse) =>
    s('animateTransform', { attributeName: 'transform', type: 'rotate', from: `${reverse ? 360 : 0} ${cx} ${cy}`, to: `${reverse ? 0 : 360} ${cx} ${cy}`, dur: dur + 's', repeatCount: 'indefinite' });

  // ---------- 指挥台核心：双层缓转鎏金浑天仪 + 实时天文月相 ----------
  function observatory(turn, phase) {
    const glow = uid(), ringBg = uid();
    const moon = Art.moon(turn, '');
    for (const [k, v] of Object.entries({ x: 100, y: 100, width: 100, height: 100 })) moon.setAttribute(k, v);
    const tick = (i, total, r, len, op = 0.55) => {
      const t = (i / total) * Math.PI * 2;
      return s('line', { x1: 150 + r * Math.cos(t), y1: 150 + r * Math.sin(t), x2: 150 + (r - len) * Math.cos(t), y2: 150 + (r - len) * Math.sin(t), stroke: '#d6b26e', 'stroke-width': i % 6 ? 0.65 : 1.05, opacity: i % 6 ? op * 0.7 : op });
    };
    const outer = G({ class: 'obs-spin' },
      C(150, 150, 138, { fill: 'none', stroke: 'rgba(214,178,110,0.42)', 'stroke-width': 1 }),
      C(150, 150, 128, { fill: 'none', stroke: 'rgba(214,178,110,0.2)', 'stroke-width': 0.7, 'stroke-dasharray': '2 5' }),
      range(72, (i) => tick(i, 72, 138, i % 6 ? 4 : 9, 0.72)),
      range(12, (i) => {
        const t = (i * 30 - 90) * Math.PI / 180;
        return word(150 + 114 * Math.cos(t), 150 + 114 * Math.sin(t), SIGN[i], 'obs-sign');
      }),
      rotAnim(150, 150, 96, false));
    const mid = G({ class: 'obs-spin' },
      C(150, 150, 96, { fill: 'none', stroke: 'rgba(139,114,214,0.42)', 'stroke-width': 0.9 }),
      s('ellipse', { cx: 150, cy: 150, rx: 94, ry: 36, fill: 'none', stroke: 'rgba(214,178,110,0.34)', 'stroke-width': 0.75, transform: 'rotate(24 150 150)' }),
      s('ellipse', { cx: 150, cy: 150, rx: 94, ry: 36, fill: 'none', stroke: 'rgba(79,179,164,0.32)', 'stroke-width': 0.75, transform: 'rotate(-36 150 150)' }),
      range(4, (i) => {
        const t = (i * 90 + 45) * Math.PI / 180;
        return star4(150 + 96 * Math.cos(t), 150 + 96 * Math.sin(t), 4.5, '#f1d89f', 0.85);
      }),
      rotAnim(150, 150, 62, true));
    const cross = G({ opacity: 0.45 },
      s('line', { x1: 150, y1: 6, x2: 150, y2: 294, stroke: '#d6b26e', 'stroke-width': 0.55, 'stroke-dasharray': '3 7' }),
      s('line', { x1: 6, y1: 150, x2: 294, y2: 150, stroke: '#d6b26e', 'stroke-width': 0.55, 'stroke-dasharray': '3 7' }));
    return svg(300, 300, `实时浑天仪与月相：${phase}`, 'observatory',
      s('defs', null,
        grad(glow, [['#f1d89f', 0.24], ['#8b72d6', 0.14], ['#070913', 0]], null, true),
        grad(ringBg, [['#171c3a', 0.72], ['#0c0f22', 0.35], ['#070913', 0]], null, true)),
      C(150, 150, 146, { fill: fill(ringBg) }),
      C(150, 150, 118, { fill: fill(glow) }),
      cross,
      outer,
      mid,
      C(150, 150, 62, { fill: 'rgba(11, 14, 32, 0.78)', stroke: 'rgba(214,178,110,0.45)', 'stroke-width': 0.9 }),
      moon,
      star4(150, 12, 3.8, '#f1d89f', 0.95));
  }

  // ---------- 暗金意境卦画（黑金宣纸） ----------
  const peaks = (y, h, tones, w = 320, ridge = '#d6b26e') => {
    const shapes = [
      [0, .56, .16, .20, .33, .58, .50, .24, .68, .56, .84, .18, 1, .52],
      [0, .74, .15, .52, .30, .78, .44, .44, .60, .74, .76, .48, .90, .76, 1, .60],
      [0, .90, .24, .72, .46, .92, .68, .75, .88, .92, 1, .82],
    ];
    return shapes.map((p, i) => {
      const at = range(p.length / 2, (j) => [p[j * 2] * w, y + p[j * 2 + 1] * h]);
      let d = `M${at[0]}`;
      for (let j = 1; j < at.length; j++) {
        const m = (at[j - 1][0] + at[j][0]) / 2;
        d += ` C${m} ${at[j - 1][1]} ${m} ${at[j][1]} ${at[j]}`;
      }
      const id = uid();
      return [s('defs', null, grad(id, tones[i])), P(d + ` V${y + h} H0Z`, { fill: fill(id) }), P(d, { fill: 'none', stroke: ridge, 'stroke-width': i === 0 ? 0.7 : 0.9, opacity: 0.7 - i * 0.14 })];
    });
  };
  const TRIGRAM = {
    天: (y) => {
      const g = uid();
      return [s('defs', null, grad(g, [['#f1d89f', 0.42], ['#d6b26e', 0.08], ['#070913', 0]], null, true)),
        C(230, y + 48, 60, { fill: fill(g) }),
        C(230, y + 48, 20, { fill: '#e8c87e', opacity: 0.9 }),
        C(230, y + 48, 32, { fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.75, 'stroke-dasharray': '2 5', opacity: 0.8 }),
        P(`M28 ${y + 56} Q82 ${y + 42} 136 ${y + 56} M76 ${y + 74} Q140 ${y + 62} 204 ${y + 74}`, { fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.75, opacity: 0.42 })];
    },
    泽: (y) => {
      const g = uid();
      return [s('defs', null, grad(g, [['#2a6a69', 0.55], ['#142e3c', 0.75]])),
        P(`M0 ${y + 30} Q160 ${y + 18} 320 ${y + 30} V${y + 110} H0Z`, { fill: fill(g) }),
        range(5, (i) => P(`M${26 + i * 50} ${y + 44 + (i % 3) * 16} h${36 + i * 4}`, { stroke: '#8fdace', 'stroke-width': 0.8, opacity: 0.4 })),
        [[72, 74, 0.95], [234, 66, 0.8]].map(([x, d, k]) =>
          G({ transform: `translate(${x} ${y + d}) scale(${k})` },
            P('M-22 0 A22 7 0 1 0 22 0 A22 7 0 1 0 -22 0', { fill: '#2a6a69', stroke: '#d6b26e', 'stroke-width': 0.7 }),
            P('M0 -3 C-10 -9 -9 -19 0 -24 C9 -19 10 -9 0 -3Z', { fill: '#e0a5b5', opacity: 0.85 })))];
    },
    火: (y) => {
      const g = uid();
      return [s('defs', null, grad(g, [['#f1d89f', 0.9], ['#d9844e', 0.75], ['#8a2e2c', 0.5]])),
        G({ class: 'flame' },
          [[108, 0.74], [160, 1.05], [212, 0.74]].map(([x, k]) =>
            G({ transform: `translate(${x} ${y + 104}) scale(${k})` },
              P('M0 0 C-26 -6 -28 -36 -12 -54 C-10 -44 -5 -40 -2 -44 C-8 -60 2 -74 10 -84 C8 -64 26 -50 24 -26 C23 -10 14 -2 0 0Z', { fill: fill(g), opacity: 0.88 }),
              P('M1 -4 C-10 -8 -11 -22 -2 -33 C0 -25 5 -27 7 -36 C15 -24 14 -8 1 -4Z', { fill: '#fff4d4', opacity: 0.8 })))),
        star4(160, y + 18, 3.2, '#f1d89f', 0.75)];
    },
    雷: (y) => {
      const g = uid();
      return [s('defs', null, grad(g, [['#483c7a', 0.65], ['#1c1836', 0.25]])),
        P(`M0 ${y + 18} Q86 ${y + 42} 170 ${y + 22} T320 ${y + 34} V${y + 92} H0Z`, { fill: fill(g) }),
        G({ class: 'flash' }, P(`M158 ${y + 28} L142 ${y + 58} L156 ${y + 58} L146 ${y + 96} L176 ${y + 52} L161 ${y + 52} L172 ${y + 28}Z`, { fill: '#f1d89f', stroke: '#fff7e2', 'stroke-width': 0.7 })),
        P(`M40 ${y + 50} H118 M204 ${y + 46} H284`, { stroke: '#d6b26e', 'stroke-width': 0.65, opacity: 0.4 })];
    },
    风: (y) => [
      range(5, (i) => P(`M${-10 + i * 10} ${y + 22 + i * 17} C${76 + i * 8} ${y + 6 + i * 17} ${132} ${y + 38 + i * 16} ${204 + i * 10} ${y + 22 + i * 16} S${286} ${y + 12 + i * 17} 330 ${y + 24 + i * 16}`, { fill: 'none', stroke: i % 2 ? '#8fdace' : '#d6b26e', 'stroke-width': 1.1, opacity: 0.55 })),
      range(7, (i) => P('M0 0 C5 -5 13 -5 18 0 C13 4 5 4 0 0Z', { transform: `translate(${34 + (i * 42) % 256} ${y + 18 + (i * 31) % 72}) rotate(${(i * 37) % 60 - 25})`, fill: i % 3 ? '#4fb3a4' : '#d6b26e', opacity: 0.65 })),
    ],
    水: (y) => {
      const g = uid();
      return [s('defs', null, grad(g, [['#3e6f9e', 0.48], ['#172848', 0.65]])),
        range(3, (row) => range(8, (i) => {
          const x = i * 44 + (row % 2 ? 0 : 22) - 10, d = y + 40 + row * 26;
          return G(null, C(x, d, 24, { fill: fill(g), stroke: '#8cb3d8', 'stroke-width': 0.75, opacity: 0.65 }), C(x, d, 14, { fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.6, opacity: 0.4 }));
        }))];
    },
    雨: (y) => [
      range(18, (i) => P(`M${26 + (i * 53) % 276} ${y + 34 + (i * 29) % 58} l-4 15`, { stroke: '#88add4', 'stroke-width': 1.1, 'stroke-linecap': 'round', opacity: 0.45 })),
      P(`M0 ${y + 16} Q96 ${y + 38} 190 ${y + 20} T320 ${y + 32} V${y + 54} H0Z`, { fill: '#3f5778', opacity: 0.35 }),
    ],
    山: (y) => peaks(y, 110, [
      [['#395770', 0.55], ['#142032', 0.35]],
      [['#285d61', 0.68], ['#112830', 0.5]],
      [['#1a474c', 0.8], ['#0c1c28', 0.65]],
    ], 320, '#d6b26e'),
    地: (y) => {
      const tone = [['#5e4f34', 0.45], ['#4d412c', 0.52], ['#3a3328', 0.58], ['#26312d', 0.62], ['#1a2526', 0.68]];
      return range(5, (i) => P(`M0 ${y + 26 + i * 17} Q${88 + i * 18} ${y + 10 + i * 18} 180 ${y + 28 + i * 16} T320 ${y + 22 + i * 18} V${y + 112} H0Z`, { fill: tone[i][0], opacity: tone[i][1], stroke: '#d6b26e', 'stroke-width': 0.65, 'stroke-opacity': 0.5 }));
    },
  };
  const LOOK = { '111': '天', '110': '泽', '101': '火', '100': '雷', '011': '风', '010': '水', '001': '山', '000': '地' };
  function landscape(g, label) {
    const low = LOOK[g.bits.slice(0, 3).join('')], up = LOOK[g.bits.slice(3).join('')], sky = uid(), clip = uid(), mist = uid();
    const bg = up === '雷' ? ['#1a1736', '#0c1024'] : up === '火' ? ['#291826', '#0e1124'] : ['#111a30', '#090d1c'];
    return svg(320, 224, `${label}：上面是${up}，下面是${low}`, 'scape',
      s('defs', null, grad(sky, bg), grad(mist, [['#0d1226', 0], ['#d6b26e', 0.08], ['#0d1226', 0]]), s('clipPath', { id: clip }, s('rect', { width: 320, height: 224, rx: 14 }))),
      G({ 'clip-path': fill(clip) },
        s('rect', { width: 320, height: 224, fill: fill(sky) }),
        stars(320, 100, 16, 41),
        TRIGRAM[up === '水' ? '雨' : up](2),
        s('rect', { y: 94, width: 320, height: 34, fill: fill(mist) }),
        TRIGRAM[low](114)),
      s('rect', { x: 4.5, y: 4.5, width: 311, height: 215, rx: 11, fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.85, opacity: 0.6 }));
  }

  // ---------- 梅枝（黑金夜梅） ----------
  const petal = 'M0 -3 C-8 -8 -8 -18 0 -20 C8 -18 8 -8 0 -3Z';
  function flower(x, y, k, color = '#e49eb0') {
    return G({ transform: `translate(${x} ${y}) scale(${k})` },
      range(5, (i) => P(petal, { transform: `rotate(${i * 72})`, fill: color, opacity: 0.9, stroke: '#fff3f6', 'stroke-width': 0.45 })),
      range(6, (i) => { const t = i * Math.PI / 3; return G(null, s('line', { x1: 0, y1: 0, x2: 7.5 * Math.cos(t), y2: 7.5 * Math.sin(t), stroke: '#d6b26e', 'stroke-width': 0.65 }), C(7.5 * Math.cos(t), 7.5 * Math.sin(t), 1.1, { fill: '#f1d89f' })); }),
      C(0, 0, 2.2, { fill: '#a63e52' }));
  }
  const branch = 'M-6 318 C40 292 66 262 96 238 C128 212 150 206 196 166 C226 140 256 120 326 60 M96 238 C92 196 74 168 42 138 M150 204 C156 160 146 120 122 78 M196 166 C212 128 214 98 206 48 M230 138 C262 146 284 154 306 180 M150 204 C186 218 214 236 236 268';
  const SPOTS = [[44, 138], [74, 176], [122, 76], [150, 130], [106, 232], [206, 50], [210, 112], [192, 168], [262, 112], [300, 82], [300, 176], [236, 264]];
  function plum(onPick) {
    const bg = uid(), g = uid();
    return svg(320, 320, '', 'plum',
      s('defs', null, grad(bg, ['#1a1733', '#0e1124']), grad(g, [['#f1d89f', 0.25], ['#f1d89f', 0]], null, true)),
      s('rect', { width: 320, height: 320, rx: 18, fill: fill(bg), stroke: 'rgba(214,178,110,0.38)', 'stroke-width': 0.9 }),
      stars(320, 320, 26, 33),
      C(238, 84, 72, { fill: fill(g) }),
      C(238, 84, 34, { fill: '#f4e4bd', opacity: 0.9 }),
      P(branch, { fill: 'none', stroke: '#4d3a3c', 'stroke-width': 5.8, 'stroke-linecap': 'round' }),
      P(branch, { fill: 'none', stroke: '#b8945e', 'stroke-width': 1.2, 'stroke-linecap': 'round', opacity: 0.55, transform: 'translate(-1 -1.5)' }),
      [[60, 158], [134, 100], [168, 190], [250, 128], [220, 240], [282, 160], [118, 220]].map(([x, y]) => C(x, y, 3.6, { fill: '#df8aa0', opacity: 0.72 })),
      SPOTS.map(([x, y], i) => {
        const f = G({ class: 'pick', role: 'button', tabindex: 0, 'aria-label': `第 ${i + 1} 朵梅花` },
          C(x, y, 26, { fill: 'transparent' }),
          G({ class: 'bloom' }, flower(x, y, 0.95, i % 3 ? '#e8a6b7' : '#d68297')),
          word(x, y, '', 'plum-no'));
        if (onPick) {
          f.onclick = () => onPick(i, f);
          f.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(i, f); } };
        }
        return f;
      }));
  }

  // ---------- 灯笼（小六壬，暗夜鎏金六灯阵） ----------
  function lanterns(names) {
    const sky = uid(), on = uid(), glow = uid();
    const spots = [[64, 94], [160, 72], [256, 94], [256, 214], [160, 236], [64, 214]];
    return svg(320, 320, `六盏灯：${names.join('、')}`, 'lanterns',
      s('defs', null,
        grad(sky, [['#121530', 1], ['#0b0e20', 1], ['#12262f', 1]]),
        grad(on, [['#fae0a4', 1], ['#d9884c', 1], ['#a83e32', 1]]),
        grad(glow, [['#f1d89f', 0.65], ['#f1d89f', 0]], null, true)),
      s('rect', { width: 320, height: 320, rx: 18, fill: fill(sky), stroke: 'rgba(214,178,110,0.3)', 'stroke-width': 0.9 }),
      stars(320, 140, 24, 5),
      P('M0 28 Q160 72 320 28 M0 156 Q160 184 320 156', { fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.85, opacity: 0.45 }),
      spots.map(([x, y], i) => G({ class: 'lantern', 'data-i': i },
        C(x, y, 56, { fill: fill(glow), class: 'halo' }),
        P(`M${x} ${y - 52} V${y - 32}`, { stroke: '#d6b26e', 'stroke-width': 0.9 }),
        s('rect', { x: x - 12, y: y - 33, width: 24, height: 6, rx: 2, fill: '#c8a056' }),
        s('ellipse', { cx: x, cy: y, rx: 34, ry: 27, class: 'off' }),
        s('ellipse', { cx: x, cy: y, rx: 34, ry: 27, fill: fill(on), class: 'on' }),
        P(`M${x - 17} ${y - 22} Q${x - 25} ${y} ${x - 17} ${y + 22} M${x + 17} ${y - 22} Q${x + 25} ${y} ${x + 17} ${y + 22}`, { fill: 'none', stroke: '#fff', 'stroke-width': 0.7, opacity: 0.25 }),
        s('rect', { x: x - 12, y: y + 25, width: 24, height: 5.5, rx: 2, fill: '#c8a056' }),
        P(`M${x - 5} ${y + 31} v14 M${x} ${y + 31} v18 M${x + 5} ${y + 31} v14`, { stroke: '#d97654', 'stroke-width': 1.25 }),
        word(x, y, names[i], 'lantern-word'))));
  }

  // ---------- 奇门盘：黑曜石翡翠鎏金四层罗盘 ----------
  function qimen(v) {
    const bg = uid(), hub = uid();
    const at = (i, r) => { const t = (90 + i * 45) * Math.PI / 180; return [200 + r * Math.cos(t), 200 + r * Math.sin(t)]; };
    const ring = (r0, r1, tone, cls) => G({ class: 'spin ' + cls },
      C(200, 200, r1, { fill: tone, stroke: '#d6b26e', 'stroke-width': 0.95 }),
      range(8, (i) => {
        const t = (112.5 + i * 45) * Math.PI / 180;
        return s('line', { x1: 200 + r0 * Math.cos(t), y1: 200 + r0 * Math.sin(t), x2: 200 + r1 * Math.cos(t), y2: 200 + r1 * Math.sin(t), stroke: '#d6b26e', 'stroke-width': 0.65, opacity: 0.55 });
      }));
    const focus = v.cells.findIndex((c) => c.palace === v.focus);
    const wedge = () => {
      const a = (67.5 + focus * 45) * Math.PI / 180, b = a + Math.PI / 4;
      const p = (t, r) => `${200 + r * Math.cos(t)} ${200 + r * Math.sin(t)}`;
      return P(`M${p(a, 35)} L${p(a, 194)} A194 194 0 0 1 ${p(b, 194)} L${p(b, 35)} A35 35 0 0 0 ${p(a, 35)}Z`, { class: 'focus' });
    };
    const put = (r, f, cls) => v.cells.map((c, i) => { const [x, y] = at(i, r); return word(x, y, f(c), cls + (i === focus ? ' lit' : '')); });
    return svg(400, 400, '奇门盘，详细内容见下面的表', 'qimen',
      s('defs', null, grad(bg, ['#112b33', '#0a1622']), grad(hub, ['#2c2540', '#14172b'])),
      ring(152, 194, fill(bg), 'r1'),
      ring(114, 154, '#132f38', 'r2'),
      ring(76, 116, '#1a3f46', 'r3'),
      ring(35, 78, '#10142a', 'r4'),
      wedge(),
      C(200, 200, 35, { fill: fill(hub), stroke: '#d6b26e', 'stroke-width': 1.2 }),
      G({ class: 'qi-words' },
        put(174, (c) => c.god, 'qg'),
        put(134, (c) => c.star, 'qs'),
        put(96, (c) => c.gate, 'qd'),
        put(58, (c) => c.sky + c.extra + c.earth, 'qe'),
        word(200, 192, v.yang ? '阳遁' : '阴遁', 'qc'),
        word(200, 209, `${v.ju} 局`, 'qc')));
  }

  // ---------- 星宿图（印度占星） ----------
  const SIGIL = {
    horse: 'M34 78 C34 58 38 48 34 40 L30 26 L40 32 C56 26 68 38 72 54 L66 60 L56 54 C56 64 62 70 62 78Z M50 40 v.1', gate: 'M26 78 V44 Q50 14 74 44 V78 M38 78 V50 Q50 34 62 50 V78 M20 78 H80', flame: 'M50 80 C28 76 28 52 42 40 C42 48 48 50 50 46 C46 34 54 24 60 18 C60 32 74 42 72 58 C71 70 62 78 50 80Z',
    cart: 'M22 48 H70 V62 H22Z M70 54 H84 M22 48 L30 30 H62 L70 48', deer: 'M50 80 C40 74 38 62 40 50 H60 C62 62 60 74 50 80Z M42 50 C36 40 28 38 26 24 M34 38 L24 38 M58 50 C64 40 72 38 74 24 M66 38 L76 38 M40 54 L30 50 M60 54 L70 50', drop: 'M50 18 C62 38 72 48 72 60 A22 22 0 1 1 28 60 C28 48 38 38 50 18Z M40 62 A11 11 0 0 0 50 72',
    bow: 'M34 20 C66 28 72 72 34 80 M34 20 V80 M24 50 H78 M70 43 L79 50 L70 57', lotus: 'M50 74 C38 62 38 40 50 24 C62 40 62 62 50 74Z M50 74 C34 74 24 60 24 44 C36 46 46 58 50 74 M50 74 C66 74 76 60 76 44 C64 46 54 58 50 74 M26 78 H74', snake: 'M50 76 C26 76 26 56 48 56 C68 56 68 40 50 40 C40 40 38 34 42 28 C46 22 56 22 58 30 M58 30 l8 -4 M58 30 l8 3 M50 76 H76',
    throne: 'M32 80 V34 L40 42 L50 22 L60 42 L68 34 V80 M32 58 H68 M26 80 H74', bed: 'M22 40 V74 M78 40 V74 M22 60 H78 M22 50 C36 40 64 40 78 50', hand: 'M36 80 V54 L30 44 C28 38 34 36 37 42 L40 50 V26 C40 21 46 21 46 26 V46 V20 C46 15 52 15 52 20 V46 V24 C52 19 58 19 58 24 V48 V32 C58 27 64 27 64 32 V60 C64 70 60 74 60 80Z', gem: 'M30 34 H70 L82 48 L50 82 L18 48Z M18 48 H82 M38 48 L50 82 L62 48 L50 34Z',
    sprout: 'M50 80 C50 60 46 52 54 38 M53 46 C62 28 76 28 80 30 C78 44 66 50 53 46Z M50 58 C42 42 28 42 22 46 C26 58 38 64 50 58Z', amulet: 'M34 20 Q50 40 66 20 M50 30 V38 M50 38 A20 20 0 1 1 49.9 38Z M50 48 l3 7 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1Z', root: 'M50 18 V46 M50 46 C50 60 34 60 26 80 M50 46 C50 64 46 68 46 82 M50 46 C52 62 68 62 74 80 M50 46 C52 62 58 70 60 82 M40 18 H60',
    fan: 'M50 78 L20 42 A40 40 0 0 1 80 42Z M50 78 L34 32 M50 78 V28 M50 78 L66 32', tusk: 'M30 24 C24 56 44 78 76 78 C56 68 46 50 46 26 Q38 20 30 24Z', ear: 'M36 46 C36 22 70 22 70 46 C70 58 58 60 58 72 C56 82 42 82 40 72 M46 48 C46 36 60 36 60 47 C60 54 52 54 52 62', drum: 'M30 24 C48 40 48 60 30 76 M70 24 C52 40 52 60 70 76 M30 24 H70 M30 76 H70 M44 50 H56',
    circle: 'M50 22 A28 28 0 1 1 49.9 22Z M50 32 v.1 M68 50 v.1 M50 68 v.1 M32 50 v.1', face: 'M50 22 C30 22 26 38 28 48 L22 56 L29 58 C30 72 40 78 50 78 C60 78 70 72 71 58 L78 56 L72 48 C74 38 70 22 50 22Z M50 22 V78 M38 46 v.1 M62 46 v.1', fish: 'M22 50 C36 30 58 32 68 50 C58 68 36 70 22 50Z M68 50 L82 38 V62Z M36 47 v.1',
  };
  function mansion(m) {
    const bg = uid(), glow = uid(), t0 = m.index * 360 / 27;
    return svg(320, 320, `${m.name}，象征是${m.symbol}`, 'mansion',
      s('defs', null, grad(bg, ['#171330', '#0c0f24']), grad(glow, [['#f1d89f', 0.28], ['#8b72d6', 0.14], ['#070913', 0]], null, true)),
      s('rect', { width: 320, height: 320, rx: 18, fill: fill(bg), stroke: 'rgba(214,178,110,0.32)', 'stroke-width': 0.9 }),
      stars(320, 320, 48, 21 + m.index),
      C(160, 160, 128, { fill: fill(glow) }),
      G({ class: 'spin slow' }, range(27, (i) => {
        const t = (i * 360 / 27 - t0 - 90) * Math.PI / 180;
        return [
          s('line', { x1: 160 + 112 * Math.cos(t), y1: 160 + 112 * Math.sin(t), x2: 160 + 121 * Math.cos(t), y2: 160 + 121 * Math.sin(t), stroke: '#d6b26e', 'stroke-width': 0.85, opacity: 0.65 }),
          C(160 + 130 * Math.cos(t), 160 + 130 * Math.sin(t), i === m.index ? 5.8 : 2, { fill: i === m.index ? '#fff4d4' : '#d6b26e', opacity: i === m.index ? 1 : 0.65 }),
        ];
      })),
      C(160, 160, 107, { fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.75, opacity: 0.55 }),
      range(12, (i) => P('M0 -74 C-14 -84 -12 -97 0 -105 C12 -97 14 -84 0 -74Z', { transform: `translate(160 160) rotate(${i * 30})`, fill: '#d6b26e', 'fill-opacity': 0.06, stroke: '#d6b26e', 'stroke-width': 0.7, opacity: 0.7 })),
      C(160, 160, 72, { fill: 'rgba(13, 16, 36, 0.8)', stroke: '#d6b26e', 'stroke-width': 1.1 }),
      P(SIGIL[m.art], { transform: 'translate(104 104) scale(1.12)', fill: '#f1d89f', 'fill-opacity': 0.14, stroke: '#f1d89f', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      m.art === 'cart' ? [C(140, 184, 10, { fill: 'none', stroke: '#f1d89f', 'stroke-width': 2.2 }), C(172, 184, 10, { fill: 'none', stroke: '#f1d89f', 'stroke-width': 2.2 })] : null);
  }

  // ---------- 铜钱（黑金古铜） ----------
  const coin = (back) => {
    const g = uid();
    return svg(80, 80, back ? '背面' : '字面', 'coin',
      s('defs', null, grad(g, ['#f0d696', '#b38338'], [0, 0, 1, 1])),
      C(40, 40, 36.5, { fill: fill(g), stroke: '#7a541d', 'stroke-width': 1.2 }),
      C(40, 40, 31.5, { fill: 'none', stroke: '#7a541d', 'stroke-width': 0.9, opacity: 0.75 }),
      s('rect', { x: 30.5, y: 30.5, width: 19, height: 19, rx: 1.5, fill: '#0e1124', stroke: '#7a541d', 'stroke-width': 1.2 }),
      back
        ? P('M17 40 a4.5 8 0 1 0 .1 0 M63 40 a4.5 8 0 1 0 .1 0', { transform: 'translate(0 -8)', fill: 'none', stroke: '#5a3b12', 'stroke-width': 1.45 })
        : [['天', 40, 19], ['下', 40, 61], ['太', 61, 40], ['平', 19, 40]].map(([t, x, y]) => word(x, y, t, 'coin-word')));
  };

  // ---------- 14 件秘仪专属精密暗金徽章 ----------
  const cardFan = (ids) => G(null, ids.map((id, i) => {
    const off = i - (ids.length - 1) / 2;
    return G({ transform: `translate(${100 + off * 42} ${74 + Math.abs(off) * 6}) rotate(${off * 11})`, class: 'mini' },
      s('rect', { x: -27, y: -46.5, width: 54, height: 93, rx: 4.5, fill: '#0e1124', stroke: '#d6b26e', 'stroke-width': 1.1 }),
      s('image', { href: `/tarot/${id}.jpg`, x: -24.5, y: -44, width: 49, height: 88 }));
  }));

  const EMBLEM = {
    tarot3: ['#8b72d6', () => [
      C(100, 70, 56, { fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.55, opacity: 0.3 }),
      C(100, 70, 80, { fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.45, 'stroke-dasharray': '2 5', opacity: 0.28 }),
      star4(28, 32, 3.5, '#f1d89f', 0.72),
      star4(174, 34, 3, '#f1d89f', 0.65),
      cardFan(['major-17', 'major-19', 'major-18']),
    ]],
    tarot1: ['#b87aa4', () => [
      range(16, (i) => { const t = i * Math.PI / 8; return s('line', { x1: 100, y1: 70, x2: 100 + 68 * Math.cos(t), y2: 70 + 68 * Math.sin(t), stroke: '#d6b26e', 'stroke-width': 0.5, opacity: 0.24 }); }),
      C(100, 70, 48, { fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.7, opacity: 0.42 }),
      cardFan(['major-00']),
    ]],
    dice: ['#6c88c4', () => {
      const dg = uid();
      return [
        s('defs', null, grad(dg, ['#292e58', '#0d1024'])),
        C(100, 70, 54, { fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.55, 'stroke-dasharray': '2 5', opacity: 0.38 }),
        ...[[64, 86, 0.54, '☽'], [136, 88, 0.54, '♌'], [100, 46, 0.54, '7']].map(([x, y, k, t]) =>
          G({ transform: `translate(${x - 50 * k} ${y - 50 * k}) scale(${k})` },
            P('M50 5 L89 27.5 V72.5 L50 95 L11 72.5 V27.5Z', { fill: fill(dg), stroke: '#d6b26e', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }),
            P('M50 5 L81 66 H19Z M11 27.5 L19 66 M89 27.5 L81 66 M11 72.5 L19 66 L50 95 L81 66 L89 72.5', { class: 'die-edge' }),
            word(50, 49, t + (t === '7' ? '' : String.fromCharCode(0xfe0e)), 'die-word'))),
      ];
    }],
    daily: ['#d6b26e', () => [
      C(100, 70, 52, { fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.6, opacity: 0.36 }),
      G({ transform: 'translate(100 70) rotate(-6)' },
        s('rect', { x: -30, y: -46, width: 60, height: 92, rx: 6, fill: '#12162e', stroke: '#d6b26e', 'stroke-width': 1.2 }),
        s('rect', { x: -24, y: -40, width: 48, height: 80, rx: 3, fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.6, opacity: 0.5 }),
        star4(0, 0, 14, '#f1d89f', 0.92),
        C(0, 0, 22, { fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.6, 'stroke-dasharray': '2 3', opacity: 0.7 })),
    ]],
    natal: ['#8b72d6', () => [
      G({ transform: 'translate(100 70)' },
        C(0, 0, 54, { fill: 'none', stroke: '#d6b26e', 'stroke-width': 1 }),
        C(0, 0, 39, { fill: 'none', stroke: 'rgba(214,178,110,0.45)', 'stroke-width': 0.7 }),
        C(0, 0, 22, { fill: 'none', stroke: 'rgba(214,178,110,0.3)', 'stroke-width': 0.6 }),
        range(12, (i) => {
          const t = i * Math.PI / 6, m = t + Math.PI / 12;
          return [s('line', { x1: 39 * Math.cos(t), y1: 39 * Math.sin(t), x2: 54 * Math.cos(t), y2: 54 * Math.sin(t), stroke: '#d6b26e', 'stroke-width': 0.65, opacity: 0.65 }), word(46.5 * Math.cos(m), 46.5 * Math.sin(m), SIGN[i], 'tile-sign')];
        }),
        P('M-30 -11 L28 -20 L6 33Z M-22 23 L32 10', { fill: 'none', stroke: '#4fb3a4', 'stroke-width': 0.95, opacity: 0.85 }),
        C(28, -20, 3, { fill: '#f1d89f' }),
        C(-30, -11, 2.7, { fill: '#a993eb' }),
        C(6, 33, 2.7, { fill: '#e07a6c' })),
    ]],
    bigthree: ['#d6b26e', () => [
      C(100, 70, 52, { fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.6, opacity: 0.36 }),
      C(74, 62, 22, { fill: 'rgba(241,216,159,0.12)', stroke: '#f1d89f', 'stroke-width': 1.1 }),
      C(74, 62, 11, { fill: '#f1d89f', opacity: 0.9 }),
      P('M134 38 A22 22 0 1 0 144 74 A18 18 0 0 1 134 38Z', { fill: '#dcd7ec', opacity: 0.88 }),
      P('M26 102 H174', { stroke: '#d6b26e', 'stroke-width': 0.9, opacity: 0.7 }),
      star4(100, 102, 4.5, '#f1d89f', 0.95),
    ]],
    pair: ['#c96f86', () => [
      C(80, 70, 36, { fill: 'none', stroke: '#f1d89f', 'stroke-width': 1.1, opacity: 0.85 }),
      C(120, 70, 36, { fill: 'none', stroke: '#a993eb', 'stroke-width': 1.1, opacity: 0.85 }),
      word(62, 70, glyph('sun'), 'tile-star'),
      word(138, 70, glyph('moon'), 'tile-star'),
      star4(100, 70, 8, '#e38ca2', 0.92),
      star4(100, 70, 3, '#fff6e0', 1),
    ]],
    jyotish: ['#d98c5f', () => [
      G({ transform: 'translate(100 70)' },
        range(12, (i) => P('M0 -24 C-11 -35 -11 -48 0 -56 C11 -48 11 -35 0 -24Z', { transform: `rotate(${i * 30})`, fill: i % 2 ? 'rgba(214,178,110,0.14)' : 'rgba(217,140,95,0.12)', stroke: '#d6b26e', 'stroke-width': 0.75 })),
        C(0, 0, 23, { fill: '#14172e', stroke: '#f1d89f', 'stroke-width': 1 }),
        P(SIGIL.lotus, { transform: 'translate(-20 -21) scale(.4)', fill: '#f1d89f', 'fill-opacity': 0.25, stroke: '#f1d89f', 'stroke-width': 2.6 })),
    ]],
    bazi: ['#4fb3a4', () => [
      ...[...'甲丙戊庚'].map((t, i) =>
        G({ transform: `translate(${40 + i * 40} 70)` },
          s('rect', { x: -15.5, y: -46, width: 31, height: 92, rx: 5, fill: 'rgba(18,22,44,0.85)', stroke: 'rgba(214,178,110,0.58)', 'stroke-width': 0.9 }),
          C(0, -37, 1.8, { fill: '#d6b26e' }),
          word(0, -13, t, 'tile-han w' + i),
          word(0, 20, '寅午辰子'[i], 'tile-han w' + [0, 1, 2, 4][i]))),
    ]],
    ziwei: ['#8b72d6', () => [
      G({ transform: 'translate(100 70)' },
        range(12, (i) => {
          const x = [-40, -40, -40, -40, -13.5, 13.5, 40, 40, 40, 40, 13.5, -13.5][i];
          const y = [40, 13.5, -13.5, -40, -40, -40, -40, -13.5, 13.5, 40, 40, 40][i];
          return s('rect', { x: x - 11.5, y: y - 11.5, width: 23, height: 23, rx: 3.5, fill: i === 5 ? 'rgba(214,178,110,0.28)' : 'rgba(16,20,42,0.85)', stroke: i === 5 ? '#f1d89f' : 'rgba(214,178,110,0.34)', 'stroke-width': 0.8 });
        }),
        star4(0, 0, 13, '#f1d89f', 0.92),
        star4(0, 0, 5, '#fff8e6', 1)),
    ]],
    qimen: ['#4fb3a4', () => [
      G({ transform: 'translate(100 70)' },
        ...[54, 41, 28, 14].map((r, i) => C(0, 0, r, { fill: ['#0f262e', '#14333b', '#1b4248', '#10142a'][i], stroke: '#d6b26e', 'stroke-width': 0.85 })),
        range(8, (i) => { const t = (22.5 + i * 45) * Math.PI / 180; return s('line', { x1: 14 * Math.cos(t), y1: 14 * Math.sin(t), x2: 54 * Math.cos(t), y2: 54 * Math.sin(t), stroke: '#d6b26e', 'stroke-width': 0.6, opacity: 0.65 }); }),
        ...[...'休生伤杜景死惊开'].map((t, i) => { const a = (90 + i * 45) * Math.PI / 180; return word(34.5 * Math.cos(a), 34.5 * Math.sin(a), t, 'tile-word'); }),
        C(0, 0, 4.5, { fill: '#f1d89f' })),
    ]],
    liuyao: ['#d6b26e', () => [
      range(6, (i) => {
        const y = 30 + i * 16;
        return i % 2 ? P(`M30 ${y} H90 M110 ${y} H170`, { stroke: '#d6b26e', 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: 0.2 }) : P(`M30 ${y} H170`, { stroke: '#d6b26e', 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: 0.2 });
      }),
      ...[[66, 86, 0], [134, 86, 1], [100, 46, 0]].map(([x, y, b]) => {
        const c = coin(b);
        for (const [k, v] of Object.entries({ x: x - 26, y: y - 26, width: 52, height: 52 })) c.setAttribute(k, v);
        c.setAttribute('aria-hidden', 'true');
        return c;
      }),
    ]],
    meihua: ['#e095a8', () => [
      C(142, 48, 28, { fill: 'rgba(241,216,159,0.12)', stroke: 'rgba(214,178,110,0.4)', 'stroke-width': 0.75 }),
      P('M14 134 C58 106 96 92 186 28 M78 100 C80 74 68 54 54 40 M124 76 C138 84 156 92 172 110', { fill: 'none', stroke: '#b8945e', 'stroke-width': 2.6, 'stroke-linecap': 'round', opacity: 0.8 }),
      ...[[54, 40, 0.7], [78, 76, 0.56], [106, 86, 0.76], [140, 62, 0.68], [170, 108, 0.6], [174, 42, 0.52]].map(([x, y, k]) => flower(x, y, k, '#e89eb1')),
    ]],
    xiaoliu: ['#d98456', () => [
      P('M14 22 Q100 46 186 22', { fill: 'none', stroke: '#d6b26e', 'stroke-width': 0.8, opacity: 0.55 }),
      ...[[46, 74, 0.3], [100, 82, 1], [154, 74, 0.3]].map(([x, y, o]) => [
        o === 1 ? C(x, y, 38, { fill: 'rgba(241,216,159,0.22)' }) : null,
        P(`M${x} ${y - 40} V${y - 22}`, { stroke: '#d6b26e', 'stroke-width': 0.8 }),
        s('ellipse', { cx: x, cy: y, rx: 20, ry: 17, fill: o === 1 ? '#d07342' : '#4a3d52', opacity: o === 1 ? 0.96 : 0.78, stroke: '#d6b26e', 'stroke-width': o === 1 ? 0.9 : 0.5 }),
        s('rect', { x: x - 7, y: y - 21, width: 14, height: 4, rx: 1.5, fill: '#c8a055' }),
        s('rect', { x: x - 7, y: y + 17, width: 14, height: 4, rx: 1.5, fill: '#c8a055' }),
        P(`M${x - 3} ${y + 21} v10 M${x + 3} ${y + 21} v10`, { stroke: '#d97c52', 'stroke-width': 1.1, opacity: 0.7 }),
      ]),
    ]],
  };

  function emblem(key) {
    const entry = EMBLEM[key] || EMBLEM.daily;
    const [accent, draw] = entry;
    const bg = uid(), aura = uid();
    const art = svg(200, 140, '', 'tile-art',
      s('defs', null,
        grad(bg, [['#12172f', 1], ['#090c1a', 1]], [0.1, 0, 0.9, 1]),
        grad(aura, [[accent, 0.24], [accent, 0]], null, true)),
      s('rect', { width: 200, height: 140, fill: fill(bg) }),
      C(100, 70, 76, { fill: fill(aura) }),
      stars(200, 140, 10, key.length * 37 + key.charCodeAt(0)),
      draw());
    art.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    return art;
  }

  return { observatory, emblem, tile: emblem, hero: observatory, landscape, plum, lanterns, qimen, mansion, coin, SIGIL };
})();
