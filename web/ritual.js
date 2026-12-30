'use strict';
// 推演幕：起局时的全屏演出。计算在后台照常进行，动画只是演出；
// 计算先完成时会演完最短时长再收尾；点一下可跳过；
// 系统设置了减少动效时整段不播，直接等结果。
const Ritual = (() => {
  const STEPS = {
    tarot1: ['先把七十八张洗乱', '按你选的位置落座', '翻开看看'],
    tarot3: ['先把七十八张洗乱', '三张牌按位置落座', '翻开看看'],
    natal: ['回到出生那一刻', '算那天每颗星的位置', '画出你的盘'],
    bigthree: ['回到出生那一刻', '找太阳、月亮、上升', '三句话看个大概'],
    bazi: ['把生日换成干支', '数一数五行', '看看日主像什么'],
    ziwei: ['换算成农历生日', '安十四颗主星', '布十二宫'],
    jyotish: ['换印度的量天起点', '找你的月亮星宿', '看看现在的大运'],
    pair: ['排两张盘', '找星星之间的角度', '看看怎么相处'],
    many: ['洗牌，翻开三张', '数花，画出一卦', '掷出三颗骰子'],
    dice: ['三颗骰子一起转', '停在星、座、宫', '拼成一句话'],
    qimen: ['记下此刻', '定局：节气与三元', '布星、门、神'],
    daily: ['翻今天的一张', '看看今日一字', '带一件小事走'],
    meihua: ['三个数落定', '上卦下卦各就位', '画出这一幅'],
  };
  const STEP_MS = 850;

  // 星轨罗盘：三圈反向缓转的金环，中央月牙。玄夜色只在这里和头图出现。
  function astrolabe() {
    const { s } = Art;
    const tick = (i, n, r, len) => {
      const t = (i / n) * Math.PI * 2;
      return s('line', { x1: 170 + r * Math.cos(t), y1: 170 + r * Math.sin(t), x2: 170 + (r - len) * Math.cos(t), y2: 170 + (r - len) * Math.sin(t), class: 'rt-tick' });
    };
    const spin = (kids, dur, reverse) => s('g', null, ...kids, s('animateTransform', { attributeName: 'transform', type: 'rotate',
      from: `${reverse ? 360 : 0} 170 170`, to: `${reverse ? 0 : 360} 170 170`, dur: dur + 's', repeatCount: 'indefinite' }));
    const outer = [s('circle', { cx: 170, cy: 170, r: 150, class: 'rt-line' }), ...Array.from({ length: 72 }, (_, i) => tick(i, 72, 150, i % 6 ? 5 : 11))];
    const mid = [s('circle', { cx: 170, cy: 170, r: 112, class: 'rt-dash' }), ...Array.from({ length: 4 }, (_, i) => {
      const t = Math.PI / 4 + i * Math.PI / 2, x = 170 + 112 * Math.cos(t), y = 170 + 112 * Math.sin(t);
      return s('rect', { x: x - 4, y: y - 4, width: 8, height: 8, transform: `rotate(45 ${x} ${y})`, class: 'rt-diamond' });
    })];
    const inner = [s('circle', { cx: 170, cy: 170, r: 76, class: 'rt-thin' }),
      s('path', { d: 'M170 136 A34 34 0 1 0 170 204 A40 40 0 0 1 170 136 Z', class: 'rt-moon' })];
    return Art.svg(340, 340, '', 'astrolabe', spin(outer, 26), spin(mid, 17, true), spin(inner, 40));
  }

  function play(key, work) {
    const steps = STEPS[key];
    if (!steps || matchMedia('(prefers-reduced-motion: reduce)').matches) return work;
    return new Promise((done, fail) => {
      const box = document.createElement('div');
      box.className = 'ritual';
      box.setAttribute('role', 'status');
      const stars = document.createElement('div');
      stars.className = 'rt-stars';
      [[8, 14], [26, 6], [45, 18], [64, 9], [83, 15], [14, 42], [90, 38], [6, 74], [78, 80], [38, 86], [58, 55], [70, 30]]
        .forEach(([x, y], i) => { const st = document.createElement('i'); st.className = 'rt-star' + (i % 3 ? ' twinkle' : ''); st.style.left = x + '%'; st.style.top = y + '%'; stars.append(st); });
      const stepEl = document.createElement('p');
      stepEl.className = 'rt-step';
      const hint = document.createElement('p');
      hint.className = 'rt-hint';
      hint.textContent = '轻触可跳过';
      box.append(stars, astrolabe(), stepEl, hint);
      document.body.append(box);

      const t0 = Date.now(), total = (steps.length - 1) * STEP_MS + 950;
      const timers = [];
      let i = 0, skipped = false, over = false, outcome, error, closer;
      const show = (n) => {
        i = Math.min(n, steps.length - 1);
        stepEl.textContent = steps[i];
        stepEl.classList.remove('rt-in', 'rt-wait');
        void stepEl.offsetWidth;
        stepEl.classList.add('rt-in');
      };
      const finish = () => {                    // 计算结束后再收尾，最短演出时长在这里保证
        if (over) return;
        over = true;
        timers.forEach(clearTimeout);
        clearTimeout(closer);
        if (error !== undefined) { box.remove(); return fail(error); }
        box.classList.add('rt-out');
        setTimeout(() => { box.remove(); done(outcome); }, 340);
      };
      const settle = (v, e) => {
        outcome = v;
        error = e;
        clearTimeout(closer);
        closer = setTimeout(finish, (skipped || e !== undefined) ? 0 : Math.max(0, total - (Date.now() - t0)));
      };
      work.then((v) => settle(v, undefined), (e) => settle(undefined, e));
      const stop = () => {                      // 跳过：清掉余下的节奏，计算一完就走
        if (skipped || over) return;
        skipped = true;
        timers.forEach(clearTimeout);
        show(steps.length - 1);
        if (outcome !== undefined || error !== undefined) { clearTimeout(closer); finish(); }
        else stepEl.classList.add('rt-wait');
      };
      show(0);
      for (let n = 1; n < steps.length; n++) {
        timers.push(setTimeout(() => {
          if (over || skipped) return;
          show(n);
          if (n === steps.length - 1 && outcome === undefined && error === undefined) stepEl.classList.add('rt-wait');
        }, n * STEP_MS));
      }
      timers.push(setTimeout(stop, total));
      box.onclick = stop;
    });
  }
  return { play };
})();
