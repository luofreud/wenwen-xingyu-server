'use strict';
/* 首页的推运动画：一张小卡片浮在运势下面，星星从出生那天走到今天，约 3 秒，点一下就跳过。
   每天自动放一次（app.js 的 skyOnce），星位来自 skyway.py，碰到哪里和首页运势是同一份。 */
const Sky = (() => {
  const make = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const COLOR = { sun: '#e39a2b', moon: '#8d96bd', mercury: '#5f8fb8', venus: '#d86c95', mars: '#d0523c', jupiter: '#c58436', saturn: '#7d7356', uranus: '#2f9c98', neptune: '#466bd0', pluto: '#8b4c80', asc: '#4a45c4', mc: '#4a45c4' };
  const SIZE = { sun: 6, moon: 5.4, jupiter: 5.2, saturn: 4.8, venus: 4.4, mars: 4.2, mercury: 3.8, uranus: 4.2, neptune: 4.2, pluto: 3.6 };
  const SIGN = '♈♉♊♋♌♍♎♏♐♑♒♓', C = 160, OUT = 112, IN = 62;
  const TRAVEL = 1500, LIGHT = 620, READ = 1100;
  let on = null;

  const spot = (lon, r, turn) => { const t = (180 - (lon - turn)) * Math.PI / 180; return [C + r * Math.cos(t), C + r * Math.sin(t)]; };
  const f = (n) => n.toFixed(2);
  const seg = (lon, a, b, turn, cls) => { const [x1, y1] = spot(lon, a, turn), [x2, y2] = spot(lon, b, turn); return `<line class="${cls}" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`; };
  const ring = (r, cls) => `<circle class="${cls}" cx="${C}" cy="${C}" r="${r}"/>`;
  const star = (r, n, step) => { const p = Array.from({ length: n }, (_, i) => { const t = (i * step / n) * Math.PI * 2; return f(C + r * Math.cos(t)) + ',' + f(C + r * Math.sin(t)); }); return `<polygon class="sk-web" points="${p.join(' ')}"/>`; };

  function wheel(d) {
    const turn = d.asc ?? 0;
    let s = '';
    for (let i = 0; i < 12; i += 1) {
      const [x, y] = spot(i * 30 + 15, 142, turn);
      s += seg(i * 30, 130, 154, turn, 'sk-mid') + `<text class="sk-sign" x="${f(x)}" y="${f(y)}">${SIGN[i]}\uFE0E</text>`;
    }
    for (let i = 0; i < 72; i += 1) s += seg(i * 5, 130, i % 6 ? 126.500 : 123, turn, i % 6 ? 'sk-fine' : 'sk-mid');
    for (let i = 0; i < 36; i += 1) s += seg(i * 10, IN + 12, IN + (i % 3 ? 14 : 17), turn, 'sk-fine');
    const natal = Object.entries(d.natal).map(([k, v]) => {
      const [x, y] = spot(v, IN, turn);
      return `<g data-natal="${k}"><circle class="sk-wave" cx="${f(x)}" cy="${f(y)}" r="4"/><circle cx="${f(x)}" cy="${f(y)}" r="${k === 'sun' || k === 'moon' ? 4 : 3}" fill="${COLOR[k]}"/></g>`;
    }).join('');
    return make(`<svg class="sk-wheel" viewBox="0 0 320 320" aria-hidden="true">
      <defs><radialGradient id="skBall" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <radialGradient id="skFloor"><stop offset="0" stop-color="#fff"/><stop offset=".72" stop-color="#f6f4ff"/><stop offset="1" stop-color="#e9e5fb"/></radialGradient></defs>
      <circle cx="${C}" cy="${C}" r="156" fill="url(#skFloor)"/>
      ${ring(156, 'sk-gold')}${ring(153.500, 'sk-fine')}${ring(130, 'sk-mid')}${ring(OUT, 'sk-track')}${ring(96, 'sk-fine')}${ring(IN + 12, 'sk-mid')}${ring(46, 'sk-gold')}${ring(43.500, 'sk-fine')}
      <g class="sk-lace">${star(96, 12, 5)}${star(43.500, 8, 3)}</g>${s}
      <g class="sk-trails"></g><g class="sk-lines"></g><g>${natal}</g><g class="sk-movers"></g></svg>`);
  }

  // 走一圈会从 360 度跳回 0，先把一路的度数接成连续的
  const unroll = (list) => { let add = 0; return list.map((v, i) => { if (i) { const g = v - list[i - 1]; if (g < -180) add += 360; else if (g > 180) add -= 360; } return v + add; }); };
  const at = (list, p) => { const x = p * (list.length - 1), i = Math.min(list.length - 2, Math.floor(x)); return list[i] + (list[i + 1] - list[i]) * (x - i); };

  async function play(opt = {}) {
    if (on) on(true);
    let d;
    try { d = await opt.api('/sky-way', opt.birth); } catch (_) { return; }      // 算不出来就不放，不打扰
    const day0 = opt.luck.days[0];
    d.hits = day0.marks.slice(0, 3).filter((m) => d.natal[m.to] != null);
    d.word = day0.sky.word;
    if (location.hash.length > 2) return;      // 已经去了别的页面
    const turn = d.asc ?? 0, svg = wheel(d), $ = (q) => svg.querySelector(q);
    const box = make(`<div class="sk" role="status"><button type="button" class="sk-veil" aria-label="跳过动画"></button><section class="sk-card">
      <i class="sk-frame"></i><header><span>你的星盘</span><button type="button" class="sk-skip">跳过</button></header>
      <div class="sk-stage"></div><p class="sk-date"></p><p class="sk-say"></p></section></div>`);
    box.querySelector('.sk-stage').append(svg);
    document.body.append(box);

    const way = Object.fromEntries(Object.entries(d.way).map(([k, v]) => [k, unroll(v)]));
    const fast = Object.keys(d.now).filter((k) => !way[k]);
    const ball = (k) => { const g = make(`<svg><g><circle r="${SIZE[k]}" fill="${COLOR[k]}"/><circle r="${SIZE[k]}" fill="url(#skBall)"/></g></svg>`).firstElementChild; $('.sk-movers').append(g); return g; };
    const balls = Object.fromEntries([...Object.keys(way), ...fast].map((k) => [k, ball(k)]));
    const trails = Object.fromEntries(Object.keys(way).map((k) => { const l = make(`<svg><polyline class="sk-trail" stroke="${COLOR[k]}"/></svg>`).firstElementChild; $('.sk-trails').append(l); return [k, l]; }));
    const lines = d.hits.map((x) => {
      const [x1, y1] = spot(d.now[x.by], OUT, turn), [x2, y2] = spot(d.natal[x.to], IN, turn);
      const l = make(`<svg><line class="sk-hit ${x.kind}" pathLength="1" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/></svg>`).firstElementChild;
      $('.sk-lines').append(l); return l;
    });
    const dateEl = box.querySelector('.sk-date'), say = box.querySelector('.sk-say');
    const t0 = Date.parse(d.from), t1 = Date.parse(d.to), areas = [...new Set(d.hits.map((x) => x.area).filter(Boolean))];
    const put = (g, lon, r) => { const [x, y] = spot(lon, r, turn); g.setAttribute('transform', `translate(${f(x)} ${f(y)})`); };

    function frame(ms) {
      const raw = Math.min(1, ms / TRAVEL), p = 1 - (1 - raw) ** 3;      // 先快后慢，停在今天
      for (const [k, list] of Object.entries(way)) {
        put(balls[k], at(list, p), OUT);
        const tail = Math.min(p, 0.2 * (1 - raw) + 0.03), pts = Array.from({ length: 16 }, (_, i) => spot(at(list, Math.max(0, p - tail * (1 - i / 15))), OUT, turn).map(f).join(','));
        trails[k].setAttribute('points', pts.join(' '));
      }
      const show = Math.max(0, Math.min(1, (raw - 0.72) / 0.28));
      fast.forEach((k) => { put(balls[k], d.now[k], OUT + 10 * (1 - show)); balls[k].style.opacity = show; });
      $('.sk-lace').setAttribute('transform', `rotate(${f(p * 40)} ${C} ${C})`);
      const day = new Date(t0 + (t1 - t0) * p);
      dateEl.textContent = `${day.getUTCFullYear()}年${day.getUTCMonth() + 1}月${raw < 1 ? '' : day.getUTCDate() + '日'}`;
      const lit = raw < 1 ? 0 : Math.min(lines.length, Math.floor((ms - TRAVEL) / (LIGHT / 3)) + 1);
      lines.forEach((l, i) => { l.classList.toggle('on', i < lit); if (i < lit) $(`[data-natal="${d.hits[i].to}"]`).classList.add('on'); });
      const text = raw < 1 ? '从你出生那天，走到今天' : ms < TRAVEL + LIGHT ? '看看今天碰到了哪里' : `今天${d.word}，${areas.length ? areas.join('和') + '动静大一点' : '没什么大动静'}`;
      if (say.textContent !== text) { say.textContent = text; say.classList.toggle('end', ms >= TRAVEL + LIGHT); }
    }
    if (opt.hold != null) { frame(opt.hold); box.classList.add('still'); on = () => { box.remove(); on = null; }; return; }

    const whole = TRAVEL + LIGHT + READ, begin = performance.now();
    let gone = false, timer = 0;
    const end = (now) => {
      if (gone) return;
      gone = true; on = null; clearTimeout(timer);
      if (now === true) { box.remove(); return; }
      box.classList.add('out');
      const hero = document.querySelector('.lk');
      if (hero) { hero.classList.remove('sk-got'); void hero.offsetWidth; hero.classList.add('sk-got'); }
      setTimeout(() => box.remove(), 420);
    };
    on = end;
    box.querySelectorAll('button').forEach((x) => { x.onclick = () => end(); });
    const leave = () => end(true);
    window.addEventListener('hashchange', leave, { once: true });
    timer = setTimeout(end, whole);
    frame(0);
    (function tick(now) { if (gone) return; frame(Math.max(0, now - begin)); if (now - begin < whole) requestAnimationFrame(tick); })(begin);
  }

  return { play };
})();
