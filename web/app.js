'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const view = $('view');
  let info = { user: null, tools: [], plans: [], mockPay: true }, turn = 0, cities = null, lastSky = null;
  let onceBirth = null, changeBirth = false, wishText = '';
  let draft = { marks: {}, words: {} }, chapterAt = 0, bookSeen = false;
  const talks = new Map();      // 追问的对话只放在这个页面的内存里，刷新或退出就没了
  const NATAL_TOOLS = ['natal', 'bigthree', 'bazi', 'pair', 'ziwei', 'jyotish'];

  // 工具页的眉标和说明
  const META = {
    natal:    { cat: 'astro',  en: 'NATAL CHART · 星象',      spec: 'Placidus · 十星相位' },
    bigthree: { cat: 'astro',  en: 'BIG THREE · 星象',        spec: '太阳 · 月亮 · 上升' },
    pair:     { cat: 'astro',  en: 'SYNASTRY · 合盘',         spec: '双盘相位 · 互动解析' },
    jyotish:  { cat: 'astro',  en: 'JYOTISH · 吠陀',          spec: 'Lahiri · 二十七宿' },
    bazi:     { cat: 'east',   en: 'FOUR PILLARS · 术数',     spec: '四柱十神 · 藏干五行' },
    ziwei:    { cat: 'east',   en: 'ZWDS PALACE · 术数',      spec: '十二宫 · 十四主星四化' },
    qimen:    { cat: 'east',   en: 'QIMEN DUNJIA · 术数',     spec: '时家转盘 · 拆补马空' },
    liuyao:   { cat: 'east',   en: 'I-CHING LIUYAO · 术数',   spec: '京房八宫 · 六神世应' },
    meihua:   { cat: 'east',   en: 'PLUM BLOSSOM · 术数',     spec: '先天八卦 · 体用生克' },
    xiaoliu:  { cat: 'east',   en: 'XIAOLIUREN · 术数',       spec: '六神掌诀 · 时辰速断' },
    tarot3:   { cat: 'oracle', en: 'RIDER-WAITE 1909 · 神谕', spec: '78张正位 · 圣三角' },
    tarot1:   { cat: 'oracle', en: 'RIDER-WAITE 1909 · 神谕', spec: '78张洗牌 · 单牌启示' },
    dice:     { cat: 'oracle', en: 'ASTRO DICE · 神谕',       spec: '星体 × 星座 × 宫位' },
    many:     { cat: 'oracle', en: 'THREE VIEWS · 对照',      spec: '塔罗 × 梅花 × 骰子' },
    daily:    { cat: 'oracle', en: 'DAILY ORACLE · 神谕',     spec: '每日一签 · 120条指引' },
  };
  // 首页的工具格，感情常用的放前面，其余在“更多”里。图标在 icons.js
  const GRID = ['pair', 'tarot3', 'dice', 'liuyao', 'natal', 'bigthree', 'many', 'bazi', 'daily'];
  // 从一句话开始：[键, 名称, [[想问的, 工具, 为什么用它], ...]]
  const WISHES = [
    ['love', '感情', [['我们合得来吗', 'pair', '两个人的星盘放在一起看'], ['这段关系卡在哪', 'tarot3', '现状、阻碍、下一步'], ['要不要先开口', 'liuyao', '掷六次铜钱，看这件事怎么变'], ['分开以后，我还在等什么', 'tarot3', '先看清自己放不下什么'], ['刚认识，怎么往下走', 'dice', '三颗骰子，换个角度想'], ['我在感情里要的是什么', 'bigthree', '太阳、月亮和上升']]],
    ['work', '工作', [['要不要换工作', 'tarot3', '把犹豫拆成三步看'], ['眼下这一步怎么走', 'qimen', '选“工作”，看这一刻的盘'], ['我习惯怎么做事', 'bazi', '看日主和五行']]],
    ['self', '自己', [['我是个怎样的人', 'natal', '十颗星，慢慢看'], ['为什么总觉得累', 'tarot1', '一张牌，一分钟'], ['换成东方的说法看看我', 'ziwei', '十二宫和十四颗主星']]],
    ['family', '家人', [['和家人哪里容易说岔', 'pair', '家人也能看，对方要满 18 岁并同意'], ['这件家事怎么开口', 'meihua', '摘三朵花，看一幅画']]],
  ];

  // ---------- 基础工具 ----------
  function h(tag, props, ...kids) {
    const [name, ...classes] = tag.split('.');
    const el = document.createElement(name);
    if (classes.length) el.className = classes.join(' ');
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) el[k] = v;
      else if (k === 'value') el.value = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false && x !== ''));
    return el;
  }
  const ACT = { '/register': 'signup', '/login': 'signin', '/records': 'save', '/ask': 'ask', '/posts': 'write', '/posts/*/say': 'write', '/meet': 'meet', '/buy': 'buy', '/year/buy': 'buy' };      // 做成了才记一次，只记是哪种动作
  async function api(path, body) {
    let res, data;
    try {
      res = await fetch('/api' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
      data = await res.json();
    } catch (_) { throw new Error('网络不通，请稍后再试'); }
    if (res.status === 401) info.user = null;
    if (!res.ok) throw Object.assign(new Error(data.error || '没有成功，请再试一次'), { status: res.status });
    if (body && ACT[path.replace(/\/[0-9a-f]{24}\//, '/*/')]) stat.did(ACT[path.replace(/\/[0-9a-f]{24}\//, '/*/')]);
    return data;
  }
  const refresh = async () => { info = await api('/me'); };
  function go(to, instead) {
    if (location.hash === '#/' + to) return route();
    if (instead) location.replace('#/' + to); else location.hash = '#/' + to;
  }
  let toastTimer;
  function toast(text) { $('toast').textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 3500); }
  const views = Views(h, (...a) => tag(...a));
  let plazaUi = null, duoUi = null, chartUi = null, walkUi = null, socialUi = null, adminUi = null, unreadN = 0;
  const scripts = new Map();
  function loadScript(src) {
    if (!scripts.has(src)) {
      scripts.set(src, new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.src = src;
        el.async = true;
        el.onload = resolve;
        el.onerror = () => { scripts.delete(src); el.remove(); reject(new Error('页面组件加载失败，请再试一次')); };
        document.head.append(el);
      }));
    }
    return scripts.get(src);
  }
  const duoCard = () => h('a.duo-card', { href: '#/duo' }, h('span', null, h('strong', null, '和 TA 一起看'), h('small', null, '发个链接，各填各的。给对方看什么，自己说了算')), Art.icon('arrow', 'ico-xs'));
  async function getDuo() {
    if (!duoUi) {
      await loadScript('/duo.js');
      duoUi = Duo({ h, api, go, toast, press, form, field, check, tag, back, store, Art, birthFields, readBirth, bornText, when, stat, refresh, route: () => route(), info: () => info });
    }
    return duoUi;
  }
  async function getWalk() {
    if (!walkUi) { await loadScript('/walk.js'); walkUi = Walk({ api, birth: luckBirth, info: () => info, login: (said) => { store.set('walk', said); store.set('next', 'walk'); go('login'); }, said: () => { const s = store.get('walk'); store.set('walk', ''); return s; } }); }
    return walkUi;
  }
  async function admin(id) {
    if (!adminUi) {
      await loadScript('/admin.js');
      adminUi = AdminUi({ h, api, go, toast, press, form, field, tag, day: full, when, refresh, route: () => route(), info: () => info, content: async () => {
        const [m, p, s] = await Promise.all([api('/admin/meets'), api('/admin/plaza'), api('/admin/social')]);
        return [h('p.muted', null, '这里看得到用户自己登记的预约、老师申请、社区的帖子和被举报的内容。'), socialUi.admin(s), plazaUi.admin(p), meetAdmin(m)];
      } });
    }
    return adminUi.page(id);
  }
  async function getChart() {
    if (!chartUi) {
      await loadScript('/chart.js');
      chartUi = ChartBench({ h, api, go, toast, press, form, field, check, tag, store, Art, birthFields, readBirth, bornText, body, info: () => info, refresh, luckBirth, loadScript });
    }
    return chartUi;
  }
  const store = {
    mem: {},
    get(k) { try { return JSON.parse(sessionStorage.getItem(k)) ?? this.mem[k] ?? null; } catch (_) { return this.mem[k] ?? null; } },
    set(k, v) { this.mem[k] = v; try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* 内存兜底 */ } },
  };
  function device() {
    try {
      let s = localStorage.getItem('seed');
      if (!s) { s = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('seed', s); }
      return s;
    } catch (_) { return 'guest'; }
  }
  // 使用统计：给这个浏览器一个随机编号，只报“来过”和“用了哪个工具”，不带问题、出生资料和账号
  const stat = {
    off() { try { return localStorage.getItem('nostat') === '1'; } catch (_) { return true; } },
    id() {
      let v = localStorage.getItem('vid');
      if (!v) { v = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join(''); localStorage.setItem('vid', v); }
      return v;
    },
    async send(used) { if (this.off()) return; try { await api('/visit', { vid: this.id(), used }); this.day = iso(new Date()); } catch (_) { /* 统计失败不影响使用 */ } },
    seen: new Set(),
    async did(what) {
      if (this.off()) return;
      const key = what + new Date().getHours();      // 同一个钟点里反复打开同一页，只记一次
      if (Object.values(ACT).includes(what) || !this.seen.has(key)) { this.seen.add(key); try { await api('/visit', { vid: this.id(), did: what }); } catch (_) { /* 统计失败不影响使用 */ } }
    },
    async stop() { const vid = localStorage.getItem('vid'); if (vid) await api('/visit', { vid, stop: true }); localStorage.removeItem('vid'); localStorage.setItem('nostat', '1'); },
  };
  const two = (n) => String(n).padStart(2, '0');
  const iso = (d) => { const b = new Date(d.getTime() + 8 * 3600000); return `${b.getUTCFullYear()}-${two(b.getUTCMonth() + 1)}-${two(b.getUTCDate())}`; };
  const full = (s) => { const p = s.split('-').map(Number); return `${p[0]}年${p[1]}月${p[2]}日`; };
  const later = (days) => iso(new Date(Date.now() + days * 86400000));
  const day = (s) => { const p = s.split('-').map(Number); return `${p[1]}月${p[2]}日`; };
  const when = (s) => full(iso(new Date(s * 1000)));
  const yuan = (fen) => '¥' + (fen / 100).toFixed(fen % 100 ? 1 : 0);
  const back = (to, text) => h('a.back', { href: '#/' + to }, '‹ ' + text);
  const field = (label, input) => h('label.field', null, label, input);
  const check = (name, label, checked) => h('label.check', null, h('input', { type: 'checkbox', name, checked }), h('span', null, label));
  const tag = (text, kind) => h('span.tag' + (kind ? '.' + kind : ''), null, text);
  const tool = (key) => info.tools.find((t) => t.key === key);
  function form(kids, button, send) {
    const err = h('p.error', { role: 'alert' }), ok = h('button.main', { type: 'submit' }, button);
    return h('form', { onsubmit: async (e) => {
      e.preventDefault();
      if (ok.disabled) return;
      ok.disabled = true;
      err.textContent = '';
      try { await send(new FormData(e.target), e.target); } catch (x) { err.textContent = x.message; if (x.status === 401) go('login'); }
      ok.disabled = false;
    } }, kids, ok, err);
  }
  function press(tagName, text, fn) {
    const b = h(tagName, { type: 'button' }, text);
    b.onclick = async () => {
      b.disabled = true;
      try { await fn(b); } catch (x) { toast(x.message); if (x.status === 401) go('login'); }
      b.disabled = false;
    };
    return b;
  }

  // ---------- 首页：运势、工具、连麦广场 ----------
  const keepSign = { get() { try { return localStorage.getItem('sign') || ''; } catch (_) { return ''; } }, set(v) { try { localStorage.setItem('sign', v); } catch (_) { /* 记不住就下次再选 */ } } };
  const SIGN_GLYPH = (i) => String.fromCodePoint(0x2648 + i) + '\uFE0E';
  function askWith(key, words) { wishText = words || ''; go('t/' + key); }

  // 出生资料从哪来：这次临时填的，账号里存的，或没登录时记在这台设备上的
  const keepBirth = { get() { try { return JSON.parse(localStorage.getItem('birth')) || null; } catch (_) { return null; } }, set(v) { try { if (v) localStorage.setItem('birth', JSON.stringify(v)); else localStorage.removeItem('birth'); } catch (_) { /* 记不住就下次再填 */ } } };
  const luckBirth = () => onceBirth || (info.user ? info.user.birth : keepBirth.get());
  async function luckNow() {
    const b = luckBirth(), kept = keepSign.get();
    if (!b) return api('/luck?sign=' + (kept === '' ? '0' : kept));
    if (!onceBirth && info.user) return api('/luck');
    try { return await api('/luck', b); } catch (x) { if (x.status !== 400) throw x; keepBirth.set(null); onceBirth = null; return api('/luck?sign=0'); }
  }
  const stars = (n) => h('b', { role: 'img', 'aria-label': `${n} 星` }, '★'.repeat(n), h('u', null, '★'.repeat(5 - n)));
  // 今天像什么天气，一眼就懂
  function weather(kind) {
    const sun = (x, y, r) => `<g stroke="#f6a823" stroke-width="3" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M${x} ${y - r - 4}v-5" transform="rotate(${a} ${x} ${y})"/>`).join('')}</g><circle cx="${x}" cy="${y}" r="${r}" fill="#ffcb45"/>`;
    const cloud = (y, fill) => `<path d="M17 ${y}a9 9 0 0 1 1-18 13 13 0 0 1 25-2 10 10 0 0 1 3 20z" fill="${fill}"/>`;
    const art = { sun: sun(32, 32, 13), fair: sun(41, 23, 10) + cloud(49, '#e3e9fb'), cloud: `<g transform="translate(9 -9)">${cloud(45, '#c3cde9')}</g>` + cloud(50, '#e3e9fb'),
      wind: cloud(38, '#d4dcf3') + '<g fill="none" stroke="#7f92d2" stroke-width="3" stroke-linecap="round"><path d="M10 46h34a5 5 0 1 0-5-5"/><path d="M18 54h20"/></g>', rain: cloud(40, '#c3cde9') + '<g stroke="#5b8bea" stroke-width="3" stroke-linecap="round"><path d="M22 47l-3 8M33 47l-3 8M44 47l-3 8"/></g>' };
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = art[kind] || art.cloud;
    return svg;
  }
  function starAvatar() {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 40 40');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<defs><linearGradient id="lkst" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe780"/><stop offset="1" stop-color="#f9bc4b"/></linearGradient></defs><circle cx="20" cy="20" r="20" fill="#e8ecff"/><path d="M20 6l4.2 8.2 9.1 1.4-6.5 6.4 1.5 9.1-8.3-4.3-8.3 4.3 1.5-9.1-6.5-6.4 9.1-1.4z" fill="url(#lkst)" stroke="#f0a92d" stroke-width="1" stroke-linejoin="round"/><circle cx="16.8" cy="19.5" r="1.35" fill="#4a3a18"/><circle cx="23.2" cy="19.5" r="1.35" fill="#4a3a18"/><path d="M17.2 22.8q2.8 2.2 5.6 0" fill="none" stroke="#4a3a18" stroke-width="1.3" stroke-linecap="round"/>';
    return h('span.lk-ava', null, svg);
  }
  function gaugeArc(score, word) {
    const ratio = Math.max(0.1, Math.min(1, (score - 50) / 50));
    const len = 138.23; // π * 44
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 112 68');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<defs><linearGradient id="lkg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#6b8aff"/><stop offset="1" stop-color="#5168f2"/></linearGradient></defs><path d="M12 58 A44 44 0 0 1 100 58" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="8.5" stroke-linecap="round"/><path d="M12 58 A44 44 0 0 1 100 58" fill="none" stroke="url(#lkg)" stroke-width="8.5" stroke-linecap="round" stroke-dasharray="${len}" stroke-dashoffset="${(len * (1 - ratio)).toFixed(2)}"/>`;
    return h('div.lk-gauge', { role: 'img', 'aria-label': `综合指数 ${score}，${word}` }, svg, h('b', null, score), h('small', null, word));
  }

  // 推运动画：每人每天自动放一次；手机设了“减少动画”就不自动放，展开后可以自己点
  async function sky(L) { await loadScript('/skyway.js'); return Sky.play({ api, birth: luckBirth(), luck: L }); }
  function skyOnce(el, L) {
    if (!L || !L.mine || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const mark = iso(new Date()) + L.three.join('');
    try { if (localStorage.getItem('sky') === mark) return; } catch (_) { return; }      // 记不住就不自动放，免得每次都放
    setTimeout(() => { if (el.isConnected && !document.hidden) { localStorage.setItem('sky', mark); sky(L).catch(() => {}); } }, 500);
  }

  function luckCard(first) {
    const el = h('section.lk.lk-sky-hero', { 'aria-label': '今日运势' });
    let d = first, at = 0, row = 'love', openMore = false;
    const open = (fn) => () => { fn().catch((x) => toast(x.message)); };
    async function signs() {
      if (!d.signs) d.signs = (await api('/luck')).signs;
      el.replaceChildren(h('div.lk-panel', null,
        h('div.lk-top', null, h('h1', null, '切换星座'), h('div.lk-top-acts', null, h('button.lk-pick', { type: 'button', onclick: open(fill) }, '填出生资料'), h('button.lk-pick', { type: 'button', onclick: () => draw() }, '返回'))),
        h('div.lk-signs', null, d.signs.map(([name, days], i) => press('button', [h('i', { 'aria-hidden': 'true' }, SIGN_GLYPH(i)), h('span', null, name), h('small', null, days)], async () => { d = { ...(await api('/luck?sign=' + i)), signs: d.signs }; keepSign.set(i); draw(); })))));
    }
    async function fill() {
      const fields = await birthFields(luckBirth());
      const f = form([...fields, check('remember', info.user ? '存到我的账号，下次直接看' : '记在这台设备上，下次直接看', true)], '看我的运势', async (data) => {
        const b = readBirth(data), got = await api('/luck', b), keep = data.get('remember');
        if (keep && info.user) { await api('/birth', b); await refresh(); onceBirth = null; } else if (keep) { keepBirth.set(b); onceBirth = null; } else { if (!info.user) keepBirth.set(null); onceBirth = b; }
        d = { ...got, signs: d.signs };
        draw();
        skyOnce(el, d.luck);
      });
      el.replaceChildren(h('div.lk-panel', null,
        h('div.lk-top', null, h('h1', null, '填出生资料'), h('button.lk-pick', { type: 'button', onclick: () => draw() }, '返回')),
        h('div.lk-form', null, f, luckBirth() && !(info.user && !onceBirth) ? press('button.link', '清掉这份资料', async () => { keepBirth.set(null); onceBirth = null; d = { ...(await luckNow()), signs: d.signs }; draw(); }) : null)));
      el.scrollIntoView({ block: 'nearest' });
    }
    function draw() {
      const L = d.luck;
      if (!L) {
        el.replaceChildren(h('div.lk-panel', null, h('div.lk-new', null, h('h1', null, '看看你今天的运势'), h('p', null, '用你自己的星盘算，不是同一个星座的人都一样。'),
          h('div.lk-go', null, h('button.main', { type: 'button', onclick: open(fill) }, '填出生资料'), h('button.link', { type: 'button', onclick: open(signs) }, '先按星座看个大概')))));
        return;
      }
      const t = L.days[at], now = t.rows.find((r) => r.key === row) || t.rows[0];
      const labelMap = { love: '感情', work: '工作', mood: '心情' };
      const whoName = info.user ? info.user.nick : '访客';
      const signText = L.name, span = (x, none) => (x ? `${x[0]}–${x[1]}点` : none);
      const score = t.score ?? Math.round(t.rows.reduce((s, r) => s + (r.stars * 18), 0) / t.rows.length);
      const lk = t.lucky;
      el.replaceChildren(
        h('div.lk-user', null,
          starAvatar(),
          h('strong', null, whoName),
          h('span.lk-sign-tag', null, signText),
          h('button.lk-swap', { type: 'button', 'aria-label': L.mine ? '换一份出生资料或星座' : '切换星座或填出生资料', onclick: open(L.mine ? fill : signs) }, '⇄'),
          h('div.lk-days-mini', { role: 'group', 'aria-label': '哪一天' }, ['今天', '明天'].map((w, i) => h('button', { type: 'button', 'aria-pressed': i === at ? 'true' : 'false', onclick: () => { at = i; draw(); } }, w)))),
        h('div.lk-dash', null,
          h('div.lk-bars', { role: 'group', 'aria-label': '三项指数' },
            t.rows.map((r) => {
              const s = r.score ?? r.stars * 18;
              return h('button.lk-bar-row', { type: 'button', 'aria-pressed': r.key === row ? 'true' : 'false', onclick: () => { row = r.key; draw(); } },
                h('span.lk-bar-lbl', null, labelMap[r.key] || r.name),
                h('span.lk-bar-track', null, h('span.lk-bar-fill', { 'data-k': r.key, style: `width:${s}%` })),
                h('b.lk-bar-val', null, s));
            })),
          gaugeArc(score, t.sky.word)),
        lk ? h(t.hours ? 'div.lk-lucky' : 'div.lk-lucky.two', { 'aria-label': t.hours ? '时段和幸运色' : '幸运数和幸运色' },
          t.hours ? [h('span.ok', null, '顺 ', h('b', null, span(t.hours.good, t.hours.slow ? '其他时候' : '全天平稳'))), h('span.slow', null, '慢 ', h('b', null, span(t.hours.slow, '没有')))] : null,
          h('span', null, '幸运数 ', h('b', null, lk.num)),
          h('span', null, '幸运色 ', h('i.lk-dot', { style: `background:${lk.hex}`, 'aria-label': lk.color }))) : null,
        h('button.lk-brief', { type: 'button', 'aria-expanded': openMore ? 'true' : 'false', onclick: () => { openMore = !openMore; if (openMore) stat.did('luck'); draw(); } },
          h('span', null, now.text),
          h('em', null, openMore ? '收起' : '展开')),
        openMore ? h('div.lk-more', { 'aria-live': 'polite' },
          h('div.lk-like', null, weather(t.sky.icon), h('p', null, h('b', null, `${at ? '明天' : '今天'}像${t.sky.word}`), t.sky.text)),
          h('div.lk-do', null, h('p', null, h('b', null, '适合'), t.good), h('p.no', null, h('b', null, '先放放'), t.skip)),
          t.fill ? h('p.lk-note', null, h('b', null, '给自己补一补'), t.fill) : null,
          L.mine && !at ? h('button.link.lk-sky', { type: 'button', onclick: open(() => sky(L)) }, '看星星怎么走到今天') : null,
          t.spell ? h('p.lk-note', null, h('b', null, t.spell.until ? `这阵子，到 ${day(t.spell.until)}` : '就这两天'), t.spell.text) : null,
          L.mine ? h('details.lk-why', null, h('summary', null, '懂星盘的看这里'), h('p', null, L.three.join(' · ') + '。' + t.why + (L.full ? '' : '没有出生时间，所以不看上升、天顶和月亮。')), h('ul', null, t.marks.map((m) => h('li', null, h('b', null, m.title), m.text))), h('p', null, '指数由星体位置算出，是占星传统说法，不预测会发生什么。'), h('a', { href: '#/transits' }, '看往后三十天（会员）'))
            : h('div.lk-up', null, h('span', null, '当前按太阳星座看个大概。'), h('button', { type: 'button', onclick: open(fill) }, '填生日看星盘'))) : '');
    }
    draw();
    skyOnce(el, d.luck);
    return el;
  }

  async function home() {
    const quiet = (p) => (info.plaza ? p().catch(() => null) : null);
    const [d, luck, live, near, talk] = await Promise.all([api('/home'), luckNow(), quiet(plazaUi.strip), quiet(() => plazaUi.near(3)), quiet(socialUi.strip)]);
    const head = (name, say, to) => h('div.hm-h', null, h('h2', null, name, h('small', null, say)), h('a', { href: '#/' + to, onclick: to === 'plaza' ? () => store.set('pzTab', name === '咨询解惑' ? 'one' : 'on') : null }, '更多', Art.icon('arrow', 'ico-xs')));
    lastSky = d.sky;
    renderChrome('');
    const signIdx = luck.luck ? luck.luck.sign : 0;
    const gridItems = [
      ['#/chart', '星盘', Icons.tile('natal')],
      ['#/t/dice', '骰子', Icons.tile('dice')],
      ['#/sign/' + signIdx, '星座', Icons.tile('bigthree')],
      ['#/t/tarot3', '塔罗', Icons.tile('tarot3')],
      ['#/t/pair', '合盘', Icons.tile('pair'), 'HOT'],
      ['#/year', '2027年运', Icons.tile('daily')],
      info.ai ? ['#/walk', '人生预演', Icons.tile('walk')] : ['#/t/liuyao', '六爻', Icons.tile('liuyao')],
      ['#/quiz/again', '复合测试', Icons.tile('meihua')],
      ['#/duo', '双人关系', Icons.tile('book')],
      ['#/more', '更多', h('span.gd-more', { 'aria-hidden': 'true' })],
    ];
    return h('div.hm', null,
      luckCard(luck),
      h('section.gd.five.hm-grid', { 'aria-label': '常用功能' },
        gridItems.map(([href, name, ico, badgeText]) => h('a', { href }, ico, badgeText ? h('em.gd-hot', null, badgeText) : null, h('span', null, name)))),
      d.due.length ? h('section.hm-sec', null, h('h2', null, '该回头看看了'), h('div.due-grid', null, d.due.map((r) => h('a.card.due-card', { href: '#/record/' + r.id }, h('p.name', null, r.question || r.name), h('p.muted', null, `${when(r.created)}存下的，后来怎么样了？`))))) : null,
      d.duos.length ? h('section.hm-sec', null, d.duos.map((r) => h('a.card.due-card.duo-fresh', { href: '#/duo/' + r.id }, h('p.name', null, `${r.name}填好了`), h('p.muted', null, '你们的双人关系可以看了')))) : null,
      live ? h('section.hm-sec', null, head('热门在线', '速来围观', 'plaza'), live) : null,
      near ? h('section.hm-sec', null, head('咨询解惑', '1v1沟通', 'plaza'), near) : null,
      talk ? h('section.hm-sec', null, head('星友热议', '发帖互动', 'topics'), talk) : null,
      h('p.edge', null, '这里的内容是传统文化里的象征说法，帮你换个角度想事情，不预测未来。', h('br'),
        h('a', { href: '#/about' }, '图片来源'), ' · ', h('a', { href: '#/terms' }, '用户协议'), ' · ', h('a', { href: '#/privacy' }, '隐私政策')));
  }

  function about() {
    return h('div.narrow', null, back('', '首页'), h('h1', null, '图片来源'),
      h('div.card', null,
        h('p', null, '塔罗牌面和牌背，来自 1909 年伦敦 Rider 公司出版的首版韦特塔罗（“玫瑰与百合”版），画者是帕梅拉·科尔曼·史密斯。扫描图取自 Wikimedia Commons，页面上标注为公有领域。'),
        h('a.button', { href: 'https://commons.wikimedia.org/wiki/Category:Rider-Waite_tarot_deck_(Roses_%26_Lilies)', target: '_blank', rel: 'noopener noreferrer' }, '查看原始来源')),
      h('p.edge', null, '其余浑天仪、星盘、卦画、梅枝、奇门罗盘与灯阵均由本程序实时矢量绘制。'));
  }

  // ---------- 出生资料 ----------
  function cityPicker(pre, initial) {
    const input = h('input', { name: pre + 'city', autocomplete: 'off', placeholder: '搜索城市、州或国家（如 杭州 / 东京）', value: initial || '', role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false' });
    const list = h('ul.city-list', { role: 'listbox', hidden: true });
    let active = -1, items = [];
    const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; };
    const pick = (name) => { input.value = name; close(); };
    const paint = () => {
      const q = input.value.trim().toLowerCase();
      items = cities.filter(([n, p]) => !q || n.toLowerCase().includes(q) || p.toLowerCase().includes(q)).slice(0, 12);
      active = -1;
      if (!items.length) { close(); return; }
      list.replaceChildren(...items.map(([n, p], i) => {
        const li = h('li', { role: 'option', onpointerdown: (e) => { e.preventDefault(); pick(n); } }, h('b', null, n), p && p !== n ? h('span.muted', null, p) : null);
        li.dataset.i = i;
        return li;
      }));
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    };
    const mark = () => { [...list.children].forEach((el, i) => el.classList.toggle('on', i === active)); };
    input.oninput = paint;
    input.onfocus = paint;
    input.onblur = () => setTimeout(close, 120);
    input.onkeydown = (e) => {
      if (list.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(items.length - 1, active + 1); mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); mark(); }
      else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(items[active][0]); }
      else if (e.key === 'Escape') close();
    };
    return { input, box: h('div.city-box', null, input, list) };
  }
  async function birthFields(old, pre = '', must = false) {
    cities = cities || (await api('/cities')).cities;
    const b = old || {};
    const time = h('input', { name: pre + 'time', type: 'time', value: b.time || '' });
    const picker = cityPicker(pre, b.city || '');
    const known = h('div', null, field('出生时间（出生证上写的时间）', time), h('label.field', null, '出生城市（支持港澳台与海外主要城市）', picker.box));
    const box = must ? null : check(pre + 'unknown', '不知道出生时间', !!b.date && !b.time), tick = box ? box.firstChild : { checked: false };
    const draw = () => { known.hidden = tick.checked; time.required = picker.input.required = !tick.checked; };
    tick.onchange = draw;
    draw();
    const [y, m, d] = (b.date || '--').split('-').map((x) => (x ? Number(x) : ''));
    const part = (key, label, len, value) => {
      const i = h('input', { name: pre + key, inputmode: 'numeric', pattern: '[0-9]*', maxlength: len, required: true, placeholder: label, 'aria-label': '出生' + label, autocomplete: 'off', value });
      i.oninput = () => { if (i.value.length === len && i.nextElementSibling && document.activeElement === i) i.nextElementSibling.focus(); };
      return i;
    };
    return [h('fieldset.date', null, h('legend', null, '出生日期（公历）'), part('y', '年', 4, y), part('m', '月', 2, m), part('d', '日', 2, d)), known, box];
  }
  const val = (f, k) => String(f.get(k) || '').trim();
  const readBirth = (f, pre = '') => { const no = f.get(pre + 'unknown'); return { date: `${val(f, pre + 'y')}-${two(val(f, pre + 'm'))}-${two(val(f, pre + 'd'))}`, time: no ? '' : val(f, pre + 'time'), city: no ? '' : val(f, pre + 'city') }; };
  const bornText = (b) => full(b.date) + (b.time ? ` ${b.time} ${b.city}` : '，不知道时间');

  // ---------- 工具入口 ----------
  async function use(key) {
    const t = key === 'many' ? { name: '一问多占', say: '一个问题，三种说法放在一起看' } : tool(key);
    if (!t) { go(''); return h('div'); }
    const start = async (input, instead, after) => {
      await loadScript('/ritual.js');
      const run = await Ritual.play(key, api('/run/' + key, input));
      stat.send(key);
      store.set('last', { ...run, fresh: true, day: iso(new Date()) });
      if (after) await after();
      go('result', instead);
    };
    if (key === 'daily') { await start({ seed: device() }, true); return h('div'); }
    const m = META[key] || { en: 'ARCANA', spec: '' };
    const head = [back('', '首页'), h('div.tool-banner', null, Icons.tile(key), h('div', null, h('p.eyebrow', null, m.en), h('h1', null, t.name), h('p.muted', null, t.say), m.spec ? h('span.arc-spec', null, m.spec) : null))];
    const old = info.user && info.user.birth;
    const keep = info.user ? check('remember', '记住我的出生资料，下次不用再填', !!old) : h('p.muted', null, '没有登录时，出生资料只用来算这一次，不会存下来。');

    if (key === 'pair') {
      const kept = info.user ? (await api('/people')).people : [], oName = h('input', { name: 'o_name', maxlength: 12, autocomplete: 'off' }), oBirth = h('div', null, await birthFields(null, 'o_'));
      const pick = kept.length ? field('从亲友档案里选', h('select', { onchange: async (e) => { const p = kept[e.target.value]; oName.value = p ? p.name : ''; oBirth.replaceChildren(...(await birthFields(p && p.birth, 'o_')).filter(Boolean)); } }, h('option', { value: '' }, '不选，自己填'), kept.map((p, i) => h('option', { value: i }, p.name)))) : null;
      return h('div.narrow', null, head,
        h('div.card.form-card', null,
          h('p.muted', null, '看两个人的太阳、月亮、水星、金星、火星怎么互相影响。恋人、家人、朋友都可以。不打分，也不说配不配。'),
          h('p.muted', null, '不方便问对方生日？', h('a', { href: '#/duo' }, '发个链接，让 TA 自己填')),
          form([h('h2', null, '你'), await birthFields(old), h('h2', null, '对方'), pick, field('怎么称呼对方（可以不写）', oName), oBirth,
            h('label.check', null, h('input', { type: 'checkbox', name: 'agreed', required: true }), h('span', null, '对方满 18 岁，也同意我用这些资料')), keep,
            h('p.muted', null, '对方的资料不会单独记住。你把结果存下来时，会跟着那条记录一起存，删掉记录就没了。')],
          '开启合盘', (f) => start({ ...readBirth(f), other: { ...readBirth(f, 'o_'), name: val(f, 'o_name') }, agreed: !!f.get('agreed'), remember: !!f.get('remember') }, false, f.get('remember') ? refresh : null))));
    }
    if (['natal', 'bigthree', 'bazi', 'ziwei', 'jyotish'].includes(key)) {
      const desc = {
        natal: '根据你出生的时间和地点，算出十颗星的位置，画成一张天文星盘。',
        ziwei: '按农历生日和时辰，把十四颗主星放进十二宫。填公历就行，会自动换算。必须填写出生时间。',
        jyotish: '印度占星先看月亮。算一算你出生那天，月亮住在二十七星宿里的哪一间。',
        bazi: '把出生的年、月、日、时换成干支，看看十神和五行。填公历就行，会自动换算。',
        bigthree: '太阳是你想成为的样子，月亮是你心里的需要，上升是别人第一眼看到的你。',
      }[key];
      return h('div.narrow', null, head,
        h('div.card.form-card', null,
          h('p.muted', null, desc),
          form([await birthFields(old, '', key === 'ziwei'), keep],
            '开启推演', (f) => start({ ...readBirth(f), remember: !!f.get('remember') }, false, f.get('remember') ? refresh : null))));
    }
    if (key === 'many') {
      const about = h('input', { name: 'question', maxlength: 100, required: true, autocomplete: 'off', placeholder: '例如 要不要接这份工作', value: wishText }), last = store.get('last');
      return h('div.narrow', null, head, h('div.card.form-card', null, h('p.muted', null, '写下一件事，会同时抽三张塔罗、起一个梅花卦、掷三颗骰子，再并排放在一起。哪个说法有用，由你来挑。'),
        form([field('你想问的事', about), h('p.muted', null, '不保存就不会留下。同一件事，看一次就够了。')], '三样一起看', async () => {
          const q = about.value.trim();
          if (!q) throw new Error('请先写下你想问的事');
          if (last && last.tool === 'many' && last.question === q && last.day === iso(new Date())) { toast('这件事今天看过了，还是刚才那份'); go('result'); return; }
          await start({ question: q });
        })));
    }
    const say = {
      tarot1: '想着一件事，挑一张。牌已经洗乱了，只用正位。',
      tarot3: '想着一件事，挑三张：现在的样子、可能卡住的地方、可以试的一小步。',
      dice: '三颗骰子分别掷出星体、星座和宫位，拼起来看一件事。',
      liuyao: '想着一件事，三枚铜钱掷六次，从下往上排成一卦。不断吉凶。',
      meihua: '古人看见梅花落下来，数一数就起了一卦。想着一件事，摘三朵花，看看会画出什么。',
      qimen: '把你点下去的这一刻，排成一张盘。先选你想看哪方面。',
      xiaoliu: '掐指一算，说的就是这个。按现在的农历日子和时辰，看灯停在哪一盏。',
    }[key];
    const q = h('input', { name: 'question', maxlength: 100, placeholder: '例如 要不要接这份工作', value: wishText }), once = h('p.muted', null, '不保存就不会留下。同一件事，今天问一次就够了。');
    const run = (extra) => start({ question: q.value, ...extra }), asked = field('你想问的事（可以不写）', q);
    if (key === 'tarot1' || key === 'tarot3') {
      return h('div.narrow-wide', null, head,
        h('div.card.form-card', null, h('p.muted', null, say), asked),
        views.fan(key === 'tarot3' ? 3 : 1, (picks) => run({ picks })), once);
    }
    if (key === 'meihua') {
      return h('div.narrow', null, head,
        h('div.card.form-card', null, h('p.muted', null, say), asked, views.plumPick((numbers) => run({ numbers }))),
        h('details.gap', null, h('summary', null, '自己写三个数'), h('div', null, form([h('div.date', null, [1, 2, 3].map((i) => h('input', { name: 'n' + i, inputmode: 'numeric', pattern: '[0-9]*', maxlength: 3, required: true, 'aria-label': `第 ${i} 个数`, placeholder: '1 到 999' })))], '起卦', (f) => run({ numbers: [1, 2, 3].map((i) => Number(f.get('n' + i))) })))), once);
    }
    const topics = key === 'qimen' ? h('fieldset.chips', null, h('legend', null, '看哪方面'), info.topics.map((x, i) => h('label', null, h('input', { type: 'radio', name: 'topic', value: x.key, checked: i === 0 }), h('span', null, x.name)))) : null;
    return h('div.narrow', null, head,
      h('div.card.form-card', null, h('p.muted', null, say), form([topics, asked, once], { dice: '掷骰子', liuyao: '拿起铜钱', qimen: '起局', xiaoliu: '算一算' }[key], (f) => run(topics ? { topic: f.get('topic') } : {}))));
  }

  // ---------- 结果 ----------
  function tarotView(v, fresh) {
    const three = v.cards.length === 3, texts = h('div'), hint = h('p.muted.center', null, three ? '点一下，一张一张翻开' : '点一下翻开');
    let open = 0;
    const blocks = v.cards.map((c) => h('div.card', { hidden: true }, h('p.muted', null, three ? `${c.place} · ${c.about}` : c.about), h('h3', null, c.name), h('div.words', null, c.words.map((w) => tag(w))), h('p', null, c.text), c.todo ? h('p', null, h('span.name', null, '可以试试：'), c.todo) : null));
    const slots = v.cards.map((c, i) => {
      const b = h('button.flip', { type: 'button', 'aria-label': `翻开${c.place}` }, h('span', null, Art.back(), Art.card(c)));
      const flip = b.onclick = () => {
        if (b.disabled) return;
        b.disabled = true;
        b.classList.add('open');
        b.setAttribute('aria-label', c.name);
        blocks[i].hidden = false;
        if (++open === v.cards.length) { hint.remove(); texts.append(h('h2', null, '想一想'), h('p.ask', null, v.ask)); }
      };
      return { el: h('div.slot', null, b, three ? h('p.muted', null, c.place) : null), flip };
    });
    texts.append(...blocks);
    const all = h('div', null, h('div.plate.spread-plate', null, h('div.spread', null, slots.map((x) => x.el))), hint, texts);
    if (!fresh) slots.forEach((x) => x.flip());
    return all;
  }
  const diceView = (v, fresh) => [
    h('div.plate', null, h('div.dice' + (fresh ? '.roll' : ''), null, v.dice.map((d) => h('div', null, Art.die(d), h('p.name', null, d.name), h('p.muted.say', null, d.say))))),
    h('p.lead', null, v.text),
    h('div.card.rows', null, h('p.muted', null, '三颗骰子各说什么'), v.dice.map((d) => h('p', null, h('span.name', null, d.name + '：'), d.text))),
    h('h2', null, '想一想'), h('p.ask', null, v.ask)];
  const threeView = (v, open) => v.three.map((x, i) => h('details', { open: open || i === 0 }, h('summary', null, x.title), h('div', null, h('p.muted', null, x.about), h('p', null, x.text), x.ask ? h('p.ask', null, x.ask) : null)));
  const notes = (v) => v.notes.map((n) => h('p.muted', null, n));
  function natalView(v) {
    const mark = (b) => (b.key === 'asc' ? '↑' : b.key === 'mc' ? '⊤' : Art.glyph(b.key));
    return [
      h('p.muted', null, bornText(v.birth)),
      h('div.split-stage', null,
        h('div.stage-visual', null,
          h('div.plate', null, Art.wheel(v)),
          h('p.muted.key', null, h('span', null, h('i'), '比较顺'), h('span', null, h('i.hard'), '容易拧'), v.full ? h('span', null, h('i.axis-key'), '上升 / 天顶轴') : null)),
        h('div.stage-body', null,
          h('h2', null, '先看这三个'), threeView(v, false),
          h('h2', null, '再看这五颗'), v.more.map((x) => h('details', null, h('summary', null, x.title), h('div', null, h('p.muted', null, x.about), h('p', null, x.text), h('p.ask', null, x.ask)))))),
      h('h2', null, '全部星体位置'),
      h('div.card', null,
        h('table', null, h('thead', null, h('tr', null, h('th', null, '星'), h('th', null, '位置'), v.full ? h('th', null, '宫位') : null)),
          h('tbody', null, v.bodies.map((b) => h('tr', null, h('td', null, h('span.g', { 'aria-hidden': 'true' }, mark(b)), b.name), h('td', null, b.vague ? '当天换座，要有时间才知道' : `${b.signName} ${b.deg}°${two(b.min)}′${b.retro ? ' 逆行' : ''}`), v.full ? h('td', null, b.house ? `第 ${b.house} 宫` : '') : null))))),
      notes(v),
      h('div.card.vip-cta', null, h('h3', null, '想看得更细'), h('p.muted', null, '全盘解读会再讲每颗星落在生活的哪一块，还有星和星之间的关系。'), h('a.button', { href: '#/deep', onclick: useOnce(v.birth) }, '全盘解读（会员）'))];
  }
  const dailyView = (v) => h('div.card.daily', null, h('p.eyebrow', null, `DAILY ORACLE · ${day(v.day)}`), h('h2', null, v.word), h('p.lead', null, v.text), h('p.muted', null, v.todo));
  function baziView(v) {
    const col = (c, i) => h('div' + (i === 2 ? '.self' : ''), null, h('p.muted', null, c.name), c.stem ? [h('p.muted', null, c.god), h('p.han.w' + c.stemWx, null, c.stem), h('p.han.w' + c.branchWx, null, c.branch),
      h('div.hid', null, c.hidden.map((x) => h('p', null, x.stem, ' ', h('span.muted', null, x.god))))] : h('p.muted', null, '不能确定'));
    return [
      h('p.muted', null, bornText(v.birth) + (v.animal ? `，属${v.animal}` : '')),
      h('div.pillars', null, v.columns.map(col)),
      v.gods.length ? h('div.card', null, h('p.muted', null, '年、月、时上面那几个词是什么意思'), v.gods.map((g) => h('p', null, h('span.name', null, g.name + '：'), g.text))) : null,
      h('p.muted', null, '大字上面是天干，下面是地支；最下面小字是地支里藏的天干。'), notes(v),
      h('h2', null, v.master.title), h('p.lead', null, v.master.text), h('p.muted', null, '日主就是日柱的天干，传统上用它代表你自己。'),
      h('h2', null, '五行分布'), h('div.wx', null, v.elements.map((e, i) => h('div', null, h('b.w' + i, null, e.name), `${e.n} 个`))), h('p', null, v.elementText),
      h('h2', null, '想一想'), h('p.ask', null, v.ask),
      h('div.card.vip-cta', null, h('h3', null, '想看得更细'), h('p.muted', null, '八字深度解读会再讲全盘十神分布、地支合冲关系、月令节奏和近三年流年主题。'), h('a.button', { href: '#/deep-bazi', onclick: useOnce(v.birth) }, '八字深度解读（会员）'))];
  }
  function pairView(v) {
    const part = (title, list) => (list.length ? [h('h2', null, title), list.map((l) => h('div.card', null, h('p.row', null, h('span.name', null, l.title), tag(l.aspect)), h('p', null, l.text)))] : null);
    return [
      h('p.muted', null, `你：${bornText(v.me)}`), h('p.muted', null, `${v.name}：${bornText(v.other)}`),
      h('div.card', null,
        h('table.stars', null, h('thead', null, h('tr', null, h('th', null, '星'), v.sides.map((x) => h('th', null, x.who)))), h('tbody', null, v.sides[0].stars.map((x, i) => h('tr', null, h('td', null, h('span.g', { 'aria-hidden': 'true' }, Art.glyph(x.key)), x.name), v.sides.map((y) => h('td', null, y.stars[i].sign))))))),
      notes(v), part('容易合拍的地方', v.links.filter((l) => l.kind === 'soft')), part('影响很强的地方', v.links.filter((l) => l.kind === 'joint')), part('要多说一句的地方', v.links.filter((l) => l.kind === 'hard')), h('h2', null, '想一想'), h('p.ask', null, v.ask)];
  }
  function manyView(v) {
    const whole = { tarot3: (x) => tarotView(x, false), meihua: (x) => views.meihua(x), dice: (x) => diceView(x, false) };
    return [
      h('div.many-grid', null, v.rows.map((r) => h('div.card.many-card', null, h('div.many-head', null, Scene.emblem(r.tool), h('div', null, h('h3', null, r.name), h('p.muted', null, r.got))),
        h('p.muted', null, '它说'), h('p', null, r.said), h('p.muted', null, '可以试试'), h('p', null, r.todo)))),
      h('h2', null, '想一想'), h('p.ask', null, v.ask),
      h('h2', null, '分开细看'),
      v.rows.map((r) => {
        const inside = h('div'), d = h('details.many-more', null, h('summary', null, r.name), inside);
        d.addEventListener('toggle', () => { if (d.open && !inside.firstChild) inside.append(...[whole[r.tool](v.parts[r.tool])].flat(Infinity).filter(Boolean)); });
        return d;
      })];
  }
  // 挑一个对自己有用的说法，写进“你的想法”，跟着结果一起存
  function manyPick(v) {
    const btns = v.rows.map((r) => {
      const b = h('button.mark', { type: 'button', 'aria-pressed': 'false' }, r.name);
      b.onclick = () => {
        btns.forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
        const note = view.querySelector('textarea[name=note]'), lead = /^对我有用的是(塔罗三张|梅花易数|占星骰子)。/;
        if (note) note.value = (`对我有用的是${r.name}。` + note.value.replace(lead, '')).slice(0, 500);
        else toast('记住这个就好。想存下来，可以登录后再选');
      };
      return b;
    });
    return h('div.card', null, h('p.name', null, '哪个说法对你有用？'), h('div.marks', { role: 'group', 'aria-label': '挑一个有用的说法' }, btns), h('p.muted', null, info.user ? '选了会写进下面“你的想法”，点“存下来”才会保存。都没用，就不选。' : '都没用，就不选。'));
  }
  function body(key, v, fresh) {
    if (key === 'many') return [manyView(v), h('p.edge', null, v.edge)];
    const more = { bazi: baziView, pair: pairView, liuyao: views.liuyao, meihua: views.meihua, xiaoliu: views.xiaoliu, qimen: views.qimen, ziwei: views.ziwei, jyotish: views.jyotish }[key];
    if (more) return [more(v, fresh), h('p.edge', null, v.edge)];
    const part = key === 'natal' ? natalView(v) : key === 'bigthree' ? [h('p.muted', null, bornText(v.birth)), threeView(v, true), notes(v)] : key === 'dice' ? diceView(v, fresh) : key === 'daily' ? dailyView(v) : tarotView(v, fresh);
    return [part, h('p.edge', null, v.edge)];
  }
  async function sharePanel(title, question, v, dateLabel) {
    await loadScript('/share.js');
    const name = v.sides ? '双人合盘' : title;      // 合盘标题里有对方的称呼，分享时不带
    const holder = h('div.share-preview'), tick = check('withQuestion', '带上我写的问题', false), box = tick.firstChild;
    let canvas;
    const asked = () => (question && box.checked ? question : '');
    const draw = () => { canvas = Share.drawCard(name, asked(), v, dateLabel); canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', '分享图预览'); holder.replaceChildren(canvas); };
    box.onchange = draw;
    draw();
    const panel = h('dialog.share-dialog', { 'aria-label': '分享预览' }, h('h2', null, '别人会看到这些'), holder,
      question ? tick : null, h('p.muted', null, question ? '你写的问题默认不放进去。图片只在你的设备上生成。' : '图片只在你的设备上生成。'),
      h('div.share-bar', null,
        press('button.main', '保存图片', () => { Share.saveCard(canvas, name, dateLabel); toast('已生成分享图'); }),
        press('button', '复制文字', async () => { await Share.copyText(name, asked(), v); toast('摘要已复制'); }),
        h('button', { type: 'button', onclick: () => panel.close() }, '关闭')));
    panel.onclose = () => panel.remove();
    window.addEventListener('hashchange', () => panel.remove(), { once: true });
    document.body.append(panel);
    panel.showModal();
  }
  function shareBar(title, question, v, dateLabel, rec) {
    return h('div.share-bar', null,
      press('button', [Art.icon('share'), h('span', null, '分享')], () => sharePanel(title, question, v, dateLabel)),
      rec && rec.reviewDate && !rec.review ? press('button', [Art.icon('calendar'), h('span', null, '加入日历')], async () => { await loadScript('/share.js'); Share.downloadIcs(rec); toast('已导出日历文件，里面没有你写的问题'); }) : null);
  }
  function result() {
    const run = store.get('last');
    if (!run) { go('', true); return h('div'); }
    store.set('last', { ...run, fresh: false });
    const todayLabel = full(iso(new Date()));
    const save = run.saved ? h('a.button', { href: '#/record/' + run.saved }, '已经存好了，去看看') : info.user
      ? form([field('你的想法（可以不写）', h('textarea', { name: 'note', maxlength: 500, placeholder: '看完你想到了什么，打算怎么做' })),
        NATAL_TOOLS.includes(run.tool) ? null : field('哪天回头看（可以不选）', h('input', { name: 'reviewDate', type: 'date', min: later(1), max: later(365) }))], '存下来', async (f) => {
        const { id } = await api('/records', { tool: run.tool, facts: run.facts, seal: run.seal, question: run.question, note: f.get('note'), reviewDate: f.get('reviewDate') || null });
        store.set('last', { ...run, fresh: false, saved: id });
        if (talks.has(run.seal)) talks.set(id, talks.get(run.seal));
        toast('已存下，在“记录”里');
        go('record/' + id);
      })
      : [h('p.muted', null, '登录后可以存下这份结果，过些天回来看看后来怎么样了。'), press('button.main', '登录或注册，存下这份', async () => { store.set('next', 'result'); go('login'); })];
    return h('div.reveal.result-page', null,
      back('', '首页'),
      h('p.eyebrow', null, todayLabel),
      h('h1', null, run.view.title),
      run.question ? h('p.q', null, run.question) : null,
      run.care ? h('p.care', { role: 'alert' }, run.care) : null,
      body(run.tool, run.view, run.fresh),
      shareBar(run.view.title, run.question, run.view, todayLabel, null),
      run.tool === 'many' && !run.saved ? manyPick(run.view) : null,
      askCard(run.seal, () => ({ tool: run.tool, facts: run.facts, seal: run.seal, about: run.question }), 'result', askWords(run.tool)),
      h('div.card.save-card', null, h('h2', null, '存下来'), save),
      run.tool === 'daily' ? null : meetCard(run.tool, run.question, 'result'),
      info.plaza ? h('div.card.no-print', null, h('h2', null, '听听别人怎么想'), h('p.muted', null, '可以带一张脱敏结果图（自动隐藏生日、城市与对方称呼）发到“一起看盘”，请大家或老师一起看看。'), press('button', '带结果图发到社区', async () => {
        const v = run.view;
        const starter = (run.tool === 'tarot3' || run.tool === 'tarot1') && v.cards ? `抽到 ${v.cards.map((c) => c.name).join(' · ')}，想听听大家怎么看`
          : run.tool === 'dice' && v.dice ? `掷出 ${v.dice.map((d) => d.name).join(' · ')}，求一起解解`
            : (run.tool === 'liuyao' || run.tool === 'meihua') && v.now ? `起卦得 ${v.now.name}，想请大家帮忙看看`
              : `刚看了${v.sides ? '双人合盘' : v.title}，想听听大家的看法`;
        store.set('post', { board: 'read', tool: run.tool, title: starter.slice(0, 30), attachCard: true });
        if (info.user) return go('write');
        store.set('next', 'write');
        go('login');
      })) : null,
      run.tool === 'daily' ? null : h('p.gap', null, h('a.button', { href: '#/t/' + run.tool }, '再做一次')));
  }

  // ---------- 老师预约（只登记，不收费，不接连麦） ----------
  const MEET = { new: '已登记，等我们联系', talking: '已经联系过你', done: '聊过了', off: '这次没约成' };
  function meetCard(tool, question, from) {
    if (!(info.meet || info.plaza) || (info.user && info.user.role === 'admin')) return null;
    const run = store.get('last') || {}, bring = from === 'result' ? { tool, question, facts: run.facts, seal: run.seal } : { tool, question, record: from.split('/')[1] };
    return h('div.card.no-print', null, h('h2', null, '想找老师聊聊'), h('p.muted', null, `看完还有想不通的，${[info.plaza && '可以去连麦广场，听听或者上麦聊', info.meet && '也可以登记，等我们联系你'].filter(Boolean).join('；')}。现在不收费。`),
      info.plaza ? press('button.main', '带着这个问题去连麦', async () => { store.set('mic', { ...bring, name: tool === 'many' ? '一问多占' : (info.tools.find((t) => t.key === tool) || {}).name }); go('plaza'); }) : null,
      !info.meet ? null : press('button', '登记预约', async () => { store.set('meet', { tool, question, from }); if (info.user) return go('meet'); store.set('next', 'meet'); go('login'); }));
  }
  const meetLines = (m) => [m.about ? h('p', null, h('span.muted', null, '想聊：'), m.about) : null, m.question ? h('p', null, h('span.muted', null, '当时问的：'), m.question) : null,
    m.times.length ? h('p', null, h('span.muted', null, '方便的时间：'), m.times.join('、')) : null, m.contact ? h('p', null, h('span.muted', null, m.kind + '：'), m.contact) : null, m.tool ? h('p', null, h('span.muted', null, '看的是：'), m.tool) : null];
  async function meet() {
    const { mine, times } = await api('/meet'), src = store.get('meet') || {}, live = mine && ['new', 'talking'].includes(mine.status);
    const head = [src.from ? back(src.from, '回到结果') : back('me', '我的'), h('p.eyebrow', null, 'TALK WITH A READER'), h('h1', null, '找老师聊聊')];
    if (live) return h('div.narrow', null, head, h('div.card', null, h('p.row', null, h('span.name', null, MEET[mine.status]), h('span.muted', null, when(mine.created))), meetLines(mine)),
      h('p.muted', null, '我们会按你留的方式联系你，商量时间和怎么聊。现在不收费；要是有人借这个找你收钱，请不要付。'),
      press('button.link.bad', '取消预约，并删掉这些内容', async () => { if (!confirm('取消后，你留的联系方式和说明会一起删掉，确定吗？')) return; await api('/meet/cancel', {}); toast('已取消'); route(); }));
    if (!info.meet) return h('div.narrow', null, head, h('div.card', null, h('p', null, '现在暂停登记，请过些天再来。')));
    const tool = src.tool && (src.tool === 'many' ? '一问多占' : (info.tools.find((t) => t.key === src.tool) || {}).name);
    const contact = h('input', { name: 'contact', maxlength: 40, required: true, autocomplete: 'off', autocapitalize: 'none' });
    return h('div.narrow', null, head, mine ? h('p.muted', null, `上一次：${MEET[mine.status]}。想再聊，可以重新登记。`) : null,
      h('p.muted', null, '填好后，我们会联系你商量时间和怎么聊。现在不收费，也不保证每个人都能约上。'),
      h('div.card.form-card', null, form([
        field('想聊什么', h('textarea', { name: 'about', maxlength: 200, required: true, placeholder: '简单写两句就好，不用写别人的姓名和电话' })),
        src.question ? [check('withQuestion', '把我当时问的也带上', false), h('p.muted', null, `当时问的：${src.question}`)] : null,
        h('fieldset.meet-times', null, h('legend', null, '什么时候方便（可以多选）'), times.map((t) => h('label.check', null, h('input', { type: 'checkbox', name: 'times', value: t }), h('span', null, t)))),
        field('怎么联系你', h('select', { name: 'kind' }, h('option', { value: 'wechat' }, '微信号'), h('option', { value: 'phone' }, '手机号'))),
        field('微信号或手机号', contact),
        h('p.muted', null, (tool ? `会告诉我们你看的是“${tool}”，` : '') + '结果和出生资料不会带过去，想给老师看，可以聊的时候自己发。'),
        check('agreed', '我同意把上面填的内容给管理员和老师看，用来联系我', false)], '登记，不收费', async (f) => {
        const got = await api('/meet', { tool: src.tool || '', question: f.get('withQuestion') ? src.question : '', about: f.get('about'), times: f.getAll('times'), kind: f.get('kind'), contact: f.get('contact'), agreed: !!f.get('agreed') });
        if (got.care) { const old = view.querySelector('.care'); if (old) old.remove(); const box = h('p.care', { role: 'alert' }, got.care); view.querySelector('h1').after(box); box.scrollIntoView({ block: 'center' }); return; }
        toast('已登记');
        route();
      })));
  }
  function meetAdmin(d) {
    const move = (m, status, label, ask) => press('button', label, async () => { if (ask && !confirm(ask)) return; await api('/admin/meets/' + m.id, { status }); toast('已更新'); route(); });
    const live = d.meets.filter((m) => ['new', 'talking'].includes(m.status)), old = d.meets.length - live.length, wipe = '会马上清掉联系方式和说明，找不回来，确定吗？';
    return [h('h2', null, '老师预约'), h('p.muted', null, `${d.open ? '正在接受登记。' : '已暂停登记，用户看不到入口。'}这里的内容是用户同意给你看的，只用来联系本人。`),
      live.length ? h('div.card-grid', null, live.map((m) => h('div.card', null, h('p.row', null, h('span.name', null, m.nick), tag(m.status === 'new' ? '等联系' : '已联系', m.status === 'new' ? 'gold' : '')), meetLines(m), h('p.muted', null, `账号 ${m.account} · ${when(m.created)}`),
        h('div.share-bar', null, m.status === 'new' ? move(m, 'talking', '已联系') : null, move(m, 'done', '聊过了', wipe), move(m, 'off', '没约成', wipe))))) : h('p.muted', null, '没有等着处理的预约。'),
      h('p.muted', null, `处理完的 ${old} 条，联系方式已清掉。所有登记最多留 ${d.keepDays} 天。`),
      press('button', d.open ? '暂停登记' : '重新接受登记', async () => { await api('/admin/meet-open', { open: !d.open }); await refresh(); route(); })];
  }

  // ---------- AI 追问 ----------
  // key 区分是哪份结果的对话；from 告诉后台依据在哪；next 是登录后回到哪一页
  function askCard(key, from, next, starters) {
    if (!info.ai) return null;
    const fake = info.ai.mode === 'mock', title = h('h2', null, '接着问', fake ? tag('模拟的 AI', 'gold') : tag('AI 生成'));
    if (!info.user) return h('div.card.ask-card.no-print', null, title, h('p.muted', null, `哪句没看懂、觉得不像，都可以接着问。登录后每天能问 ${info.ai.free} 次。`), press('button', '登录或注册，接着问', async () => { store.set('next', next); go('login'); }));
    if (!talks.has(key)) talks.set(key, []);
    const talk = talks.get(key), log = h('div.ask-log', { role: 'log', 'aria-label': '追问的对话' }), left = h('p.muted'), err = h('p.error', { role: 'alert' });
    const input = h('input', { name: 'q', maxlength: 100, required: true, autocomplete: 'off', placeholder: '想问什么，写在这里', 'aria-label': '想问的话' }), send = h('button.main', { type: 'submit' }, '问');
    const line = (t) => [h('p.ask-me', null, t.q), h('div.ask-ai' + (t.kind === 'care' ? '.care' : ''), null, h('p', null, t.text),
      t.used ? h('details', null, h('summary', null, '依据'), h('div', null, t.used.map((u) => h('p.muted', null, h('b', null, u.title), '：' + u.text)))) : null)];
    const paint = () => {
      log.replaceChildren(...talk.flatMap(line));
      log.hidden = !talk.length;
      left.textContent = info.ai.left ? `今天还能问 ${info.ai.left} 次。` : '今天的次数用完了，明天再来问。';
      hints.hidden = !info.ai.left;
      input.disabled = send.disabled = !info.ai.left;
    };
    const submit = async (q) => {
      if (send.disabled) return;
      err.textContent = '';
      send.disabled = true;
      const wait = h('div', null, h('p.ask-me', null, q), h('p.ask-ai.muted', null, '正在想…'));
      log.hidden = false;
      log.append(wait);
      try {
        const got = await api('/ask', { ...from(), question: q, history: talk.filter((t) => t.kind === 'ai').slice(-4).map((t) => ({ q: t.q, a: t.text, seal: t.seal })) });
        talk.push({ q, ...got });
        info.ai.left = got.left;
        input.value = '';
      } catch (x) {
        if (x.status === 401) { store.set('next', next); return go('login'); }
        err.textContent = x.message;
        if (!input.value) input.value = q;
      }
      paint();
      if (!err.textContent && log.lastElementChild) log.lastElementChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    const hints = h('div.ask-hints', { role: 'group', 'aria-label': '可以这样问' }, starters.map((q) => h('button', { type: 'button', onclick: () => submit(q) }, q)));
    paint();
    return h('div.card.ask-card.no-print', null, title,
      h('p.muted', null, fake ? '这是模拟的回答，用来试流程，还没有接真的 AI。' : `回答由 AI（${info.ai.who}）生成，只解释上面的结果，可能会说错。你的问题会发给它，请不要写姓名、电话。`, '对话不会保存，刷新就没了。'),
      log, hints, h('form.ask-form', { onsubmit: (e) => { e.preventDefault(); const q = input.value.trim(); if (q) submit(q); } }, input, send), err, left);
  }
  const askWords = (key) => (info.ai ? (NATAL_TOOLS.includes(key) && key !== 'pair' ? info.ai.me : info.ai.thing) : []);

  // ---------- 我的书 ----------
  // draft 是用户标的和写的。没登录时只在这个页面的内存里，登录后自动存
  async function book() {
    if (changeBirth || !(onceBirth || (info.user && info.user.birth))) {
      return birthPage(changeBirth ? '换一份出生资料' : '翻开我的书', '填一次，星盘、八字和紫微会分章写在一起。哪句像你、哪句不像，由你来标。', null, false, ['', '首页'], '翻开');
    }
    const b = await ask('/book'), choices = [];
    if (!bookSeen) { bookSeen = true; stat.send('book'); }
    if (info.user) {
      const got = await api('/book/mine');
      choices.push(...got.choices);
      draft = { marks: { ...got.mine.marks, ...draft.marks }, words: { ...got.mine.words, ...draft.words } };
    }
    const status = h('p.muted.book-status', { role: 'status' }), care = h('p.care', { role: 'alert', hidden: true });
    let timer, saving = Promise.resolve();
    const showStatus = () => {
      if (info.user) return;
      status.replaceChildren('你标的和写的还没存。', h('button.link', { type: 'button', onclick: () => { store.set('next', 'book'); go('login'); } }, '登录或注册，存下来'));
    };
    const send = () => { saving = saving.then(async () => { try { const r = await api('/book/mine', draft); care.textContent = r.care; care.hidden = !r.care; status.textContent = '已存好'; } catch (x) { status.textContent = x.message; } }); };
    const keep = () => { if (!info.user) return showStatus(); status.textContent = '正在存…'; clearTimeout(timer); timer = setTimeout(send, 500); };
    const known = h('div');
    const drawKnown = () => {
      const all = Object.values(draft.marks), yes = all.filter((m) => m.mark === 'yes'), no = all.filter((m) => m.mark === 'no');
      known.replaceChildren(...[
        yes.length ? h('div.card', null, h('p.name', null, '我觉得像自己的'), yes.map((m) => h('p', null, m.text, h('span.muted', null, `（${m.title}）`)))) : h('p.muted', null, '前面几章里，标了“像我”的句子会收到这里。'),
        no.length ? h('div.card', null, h('p.name', null, '我觉得不像的'), no.map((m) => h('p', null, m.text, h('span.muted', null, `（${m.title}）`)))) : null].filter(Boolean));
    };
    const item = (x) => {
      const btns = [['yes', '像我'], ['no', '不像我'], ['maybe', '说不准']].map(([k, label]) => {
        const e = h('button.mark', { type: 'button', 'aria-pressed': 'false' }, label);
        e.onclick = () => { if ((draft.marks[x.id] || {}).mark === k) delete draft.marks[x.id]; else draft.marks[x.id] = { mark: k, title: x.title, text: x.text }; paint(); drawKnown(); keep(); };
        return [k, e];
      });
      const paint = () => btns.forEach(([k, e]) => e.setAttribute('aria-pressed', (draft.marks[x.id] || {}).mark === k ? 'true' : 'false'));
      paint();
      return h('div.card.book-item', null, h('p.row', null, h('span.name', null, x.title), tag(x.from, x.from === '西方星盘' ? '' : 'gold')), h('p.muted', null, x.about), h('p.lead', null, x.text), h('div.marks', { role: 'group', 'aria-label': x.title + '像不像我' }, btns.map(([, e]) => e)));
    };
    const write = (key, label) => {
      const area = h('textarea', { maxlength: 500, value: draft.words[key] || '', placeholder: '想到什么写什么，可以空着' }), copy = h('p.print-only', null, area.value);
      area.oninput = () => { draft.words[key] = area.value; copy.textContent = area.value; keep(); };
      return h('div.card.form-card.book-word' + (area.value ? '' : '.blank'), { oninput: (e) => e.currentTarget.classList.toggle('blank', !area.value.trim()) }, field(label, area), copy);
    };
    const chapters = [
      ['我来到这个世界', [h('div.card.book-arrive', null, Art.moon(b.moon.turn, b.moon.phase), h('div', null, b.arrive.map((x) => h('p', null, h('span.muted', null, x.name), h('br'), x.text)))), birthLine(), b.notes.map((n) => h('p.muted', null, n))]],
      ...b.chapters.map((c) => [c.title, [h('p.muted.no-print', null, '一句一句看，标出像不像你。'), c.items.map(item), askCard('book ' + c.key + JSON.stringify(b.birth), () => ({ chapter: c.key, ...(onceBirth ? { birth: onceBirth } : {}) }), 'book', askWords('natal')), write(c.key, c.word)]]),
      ['我认得的自己', [known]],
      ['我做过的选择', [choices.length ? choices.map((r) => h('a.card', { href: '#/record/' + r.id }, h('p.name', null, r.question || r.name), r.note ? h('p', null, h('span.muted', null, '当时想：'), r.note) : null, h('p', null, h('span.muted', null, '后来：'), r.review))) : h('p.muted.no-print', null, '在“记录”里写过“后来怎么样了”的事，会自动收到这里。'), write('past', b.words.past)]],
      ['我想去往哪里', [write('next', b.words.next)]],
    ];
    drawKnown();
    const num = '一二三四五六七八九';
    const pages = chapters.map(([title, kids], i) => h('section.book-page', null, h('p.eyebrow', null, `第${num[i]}章`), h('h2.book-title', null, title), kids));
    const turnTo = (n, move) => {
      chapterAt = n;
      pages.forEach((p, i) => p.classList.toggle('now', i === n));
      toc.forEach((t, i) => t.setAttribute('aria-current', i === n ? 'true' : 'false'));
      prev.disabled = n === 0;
      next.disabled = n === pages.length - 1;
      if (move) pages[n].scrollIntoView({ block: 'start', behavior: 'smooth' });
    };
    const toc = chapters.map(([title], i) => h('button.toc', { type: 'button', onclick: () => turnTo(i, true) }, h('span', null, num[i]), title));
    const prev = h('button', { type: 'button', onclick: () => turnTo(chapterAt - 1, true) }, '上一章'), next = h('button.main', { type: 'button', onclick: () => turnTo(chapterAt + 1, true) }, '下一章');
    turnTo(Math.min(chapterAt, pages.length - 1), false);
    showStatus();
    if (info.user && Object.keys(draft.marks).length + Object.keys(draft.words).length) keep();
    return h('div.narrow-wide.book', null, h('div.no-print', null, back('', '首页')),
      h('p.eyebrow', null, '一本慢慢写成的书'), h('h1', null, info.user ? `${info.user.nick}的书` : '我的书'),
      h('p.muted.no-print', null, info.user ? '你标的和写的会自动存下来，只有你自己能看到。' : '不登录也能看。'),
      h('div.book-toc', { role: 'navigation', 'aria-label': '目录' }, toc), status, care, pages,
      h('div.book-turn', null, prev, next),
      h('div.share-bar', null, press('button', [Art.icon('copy'), h('span', null, '打印或存成 PDF')], () => window.print()),
        info.user ? press('button', '清空我标的和写的', async () => { if (!confirm('你标的和写的会全部删掉，找不回来，确定吗？')) return; clearTimeout(timer); await saving; await api('/book/clear', {}); draft = { marks: {}, words: {} }; toast('已清空'); route(); }) : null),
      h('p.muted.no-print', null, '打印出来会带上出生资料和你写的话，给别人之前先看一眼。'),
      h('p.edge', null, b.edge));
  }

  // ---------- 记录 ----------
  async function records() {
    let q = '', selected = '', offset = 0, total = 0, hasMore = false, list = [];
    const LIMIT = 50;
    const summary = h('p.muted');
    const items = h('div.record-grid');
    const more = press('button', '加载更多', async () => { await load(true); });
    more.hidden = true;
    const card = (r) => h('a.card', { href: '#/record/' + r.id },
      h('p.row', null, h('span.name', null, r.question || r.name), r.due ? tag('该回头看了', 'gold') : r.review ? tag('有后来') : null),
      r.note ? h('p', null, r.note) : null,
      h('p.muted', null, `${r.name} · ${when(r.created)}` + (r.reviewDate && !r.review && !r.due ? ` · ${day(r.reviewDate)}回头看` : '')));
    const load = async (append) => {
      const nextOffset = append ? offset : 0;
      const params = new URLSearchParams({ offset: String(nextOffset), limit: String(LIMIT) });
      if (q) params.set('q', q);
      if (selected) params.set('tool', selected);
      const res = await api('/records?' + params.toString());
      total = res.total;
      hasMore = res.hasMore;
      offset = nextOffset + res.records.length;
      list = append ? [...list, ...res.records] : res.records;
      summary.textContent = (q || selected) ? `找到 ${total} 条匹配记录。` : info.user.member ? `一共 ${total} 条。` : `存了 ${total} 条，免费账号可以存 ${info.freeRecords} 条。`;
      if (list.length) items.replaceChildren(...list.map(card));
      else items.replaceChildren(h('div.card', null, h('p', null, (q || selected) ? '没有找到匹配的记录。' : '还没有记录。'),
        (q || selected) ? null : [h('p.muted', null, '做完一次推演，点“存下来”，就会出现在这里。'), h('a.button', { href: '#/' }, '去首页')]));
      more.hidden = !hasMore;
    };
    const search = h('input', { type: 'search', placeholder: '搜索问题或想法', 'aria-label': '搜索记录' });
    const select = h('select', { 'aria-label': '按工具筛选' }, h('option', { value: '' }, '全部工具'), h('option', { value: 'many' }, '一问多占'), info.tools.map((t) => h('option', { value: t.key }, t.name)));
    let timer;
    search.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { q = search.value.trim(); load(false); }, 250); };
    select.onchange = () => { selected = select.value; load(false); };
    await load(false);
    return h('div.narrow-wide', null, h('p.eyebrow', null, 'CHRONICLE'), h('h1', null, '记录'), summary, h('div.filter-bar', null, search, select), items, h('p.gap', null, more));
  }
  async function record(id) {
    const r = await api('/records/' + id), past = r.due || !!r.review;
    const hideDate = past || (NATAL_TOOLS.includes(r.tool) && !r.reviewDate);
    const editor = form([past ? field('那件事后来怎么样了', h('textarea', { name: 'review', maxlength: 500, value: r.review, placeholder: '和当时想的一样吗' })) : null,
      field('当时的想法', h('textarea', { name: 'note', maxlength: 500, value: r.note })), hideDate ? null : field('哪天回头看', h('input', { name: 'reviewDate', type: 'date', value: r.reviewDate || '', min: later(1), max: later(365) }))], '保存', async (f) => {
      await api('/records/' + id, { note: f.get('note'), review: f.get('review') || '', reviewDate: hideDate ? r.reviewDate : f.get('reviewDate') || null });
      toast('已保存');
      route();
    });
    return h('div.reveal.result-page', null, back('records', '记录'), h('p.eyebrow', null, when(r.created) + ' · 存档'), h('h1', null, r.view.title), r.question ? h('p.q', null, r.question) : null,
      past ? h('div.card.save-card', null, h('h2', null, '后来'), editor) : null, body(r.tool, r.view, false), shareBar(r.view.title, r.question, r.view, when(r.created), r), askCard(id, () => ({ record: id }), 'record/' + id, askWords(r.tool)), past ? null : h('div.card.save-card', null, h('h2', null, '你的想法'), editor), r.tool === 'daily' ? null : meetCard(r.tool, r.question, 'record/' + id),
      h('p.gap', null, press('button.link.bad', '删除这条记录', async () => { if (!confirm('删除后找不回来，确定吗？')) return; await api(`/records/${id}/delete`, {}); if ((store.get('last') || {}).saved === id) store.set('last', null); toast('已删除'); go('records', true); })));
  }

  // ---------- 会员 ----------
  async function vip() {
    const u = info.user, on = u && u.member;
    const buyArea = info.mockPay
      ? [h('h2', null, on ? '续期' : '开通'), form([info.plans.map((p, i) => h('label.plan', null, h('input', { type: 'radio', name: 'plan', value: p.key, checked: i === 0 }), p.name, h('b', null, yuan(p.fen)))),
        h('p.muted', null, '现在是试用阶段，还没有接支付。点下面的按钮不会扣钱，会直接开通。')], '模拟开通，不收钱', async (f) => {
        if (!info.user) { store.set('next', 'vip'); go('login'); return; }
        await api('/buy', { plan: f.get('plan') });
        await refresh();
        toast('已开通（模拟）');
        route();
      })]
      : [h('h2', null, '开通说明'), h('div.card', null, h('p.muted', null, '在线支付暂未开通，请稍后再来。已开通的会员权益不受影响。'))];
    return h('div.narrow', null,
      h('p.eyebrow', null, 'MEMBERSHIP'),
      h('h1', null, '会员'),
      on ? h('p.lead', null, `你是会员，有效期至 ${full(u.until)}。到期自动停，不会自动扣款。`) : h('p.muted', null, '所有工具的基础结果都免费，而且是完整的。会员是给想看得更深的人。'),
      on ? h('div.vip-links', null,
        h('a.button.main', { href: '#/deep' }, '星盘全盘解读'),
        h('a.button', { href: '#/transits' }, '三十天行运'),
        h('a.button', { href: '#/deep-bazi' }, '八字深度解读'),
        h('a.button', { href: '#/deep-ziwei' }, '紫微深度解读')) : null,
      h('h2', null, '会员解锁内容'),
      h('div.card', null, h('ul.list', null, [
        '星盘全盘解读：每颗星落在生活的哪一块，星和星之间是什么关系',
        '三十天行运：哪天，天上的星碰到你的盘，适合做什么',
        '八字深度解读：全盘十神分布、地支合冲、月令节奏与近三年流年主题',
        '紫微深度解读：三方四正联动、身宫重心与生年四化落宫',
        '记录不限条数（支持搜索与翻页）',
        ...(info.ai ? [`AI 追问每天 ${info.ai.member} 次，免费账号每天 ${info.ai.free} 次`] : []),
      ].map((x) => h('li', null, x)))),
      h('div.card', null, buyArea));
  }
  // 会员解读可以只用一次出生资料：onceBirth 只放在这个页面的内存里，刷新或退出就没了
  const sameBirth = (a, b) => !!a && !!b && a.date === b.date && a.time === b.time && a.city === b.city;
  const useOnce = (b) => () => { onceBirth = sameBirth(b, info.user && info.user.birth) ? null : b; };
  const ask = (path) => (onceBirth ? api(path, { birth: onceBirth }) : api(path));
  async function birthPage(title, say, old, must, from = ['vip', '会员'], button = '查看解读') {
    return h('div.narrow', null, back(...from), h('h1', null, title), h('div.card.form-card', null, h('p.muted', null, say),
      form([await birthFields(old, '', must), info.user ? [check('remember', '记住我的出生资料，下次不用再填', false), h('p.muted', null, '不勾选就只用这一次，不会存下来。勾选后只有你自己能看到，随时可以在“我的”里清除。')] : h('p.muted', null, '没有登录时，出生资料只用这一次，不会存下来。')], button, async (f) => {
        const b = readBirth(f);
        if (must && !b.time) throw new Error('请填写出生时间');
        if (f.get('remember')) { await api('/birth', b); await refresh(); onceBirth = null; } else onceBirth = b;
        changeBirth = false;
        route();
      })));
  }
  const birthLine = () => h('p.muted.birth-line', null, bornText(onceBirth || info.user.birth) + (onceBirth ? '（只用这一次，没有保存） ' : ' '),
    h('button.link', { type: 'button', onclick: () => { changeBirth = true; route(); } }, '换一份资料'));
  async function gate(page) {
    if (!info.user) { store.set('next', page); go('login', true); return h('div'); }
    if (!info.user.member) { go('vip', true); return h('div'); }
    const b = onceBirth || info.user.birth, must = page === 'deep-ziwei';
    if (changeBirth) return birthPage('换一份出生资料', '填好就能看。', null, must);
    if (!b) return birthPage('先填出生资料', '填好就能看。', null, must);
    if (must && !b.time) return birthPage('紫微深度解读需要出生时间', '请补全出生时间和城市。', b, true);
    return null;
  }
  async function deep() {
    const stop = await gate('deep');
    if (stop) return stop;
    const v = await ask('/deep'), kind = { soft: '比较顺', hard: '容易拧', joint: '连在一起' };
    return h('div.narrow-wide', null, back('vip', '会员'), h('p.eyebrow', null, 'NATAL DEEP READING'), h('h1', null, '全盘解读'), birthLine(), notes(v),
      h('h2', null, '一颗一颗看'), v.planets.map((p, i) => h('details', { open: i === 0 }, h('summary', null, p.title), h('div', null, h('p.muted', null, p.about), p.lines.map((x) => h('p', null, x)), p.ask ? h('p.ask', null, p.ask) : null))),
      v.links.length ? [h('h2', null, '星和星之间'), h('div.card-grid', null, v.links.map((l) => h('div.card', null, h('p.row', null, h('span.name', null, l.title), tag(kind[l.kind], l.kind === 'hard' ? 'gold' : '')), h('p', null, l.text))))] : null,
      h('h2', null, '四种元素'), h('div.card', null, v.elements.map((e) => h('p', null, h('span.name', null, e.name + '：'), e.bodies.join('、') || '没有'))), h('p.edge', null, v.edge));
  }
  async function deepBazi() {
    const stop = await gate('deep-bazi');
    if (stop) return stop;
    const v = await ask('/deep-bazi');
    return h('div.narrow-wide', null, back('vip', '会员'), h('p.eyebrow', null, 'BAZI DEEP READING'), h('h1', null, v.title), birthLine(), notes(v),
      h('h2', null, v.master.title), h('p.lead', null, v.master.text),
      v.season ? [h('h2', null, `月令节奏 · ${v.season.branch}${v.season.wx} · ${v.season.label}`), h('div.card', null, h('p', null, v.season.text))] : null,
      h('h2', null, '全盘十神分布'), h('div.card', null, v.gods.map((g) => h('p', null, h('span.name', null, `${g.name} × ${g.n}：`), g.text))),
      h('h2', null, '五行个数'), h('div.wx', null, v.elements.map((e, i) => h('div', null, h('b.w' + i, null, e.name), `${e.n} 个`))), h('p', null, v.elementText),
      v.relations.length ? [h('h2', null, '地支关系'), h('div.card-grid', null, v.relations.map((r) => h('div.card', null, h('p.row', null, h('span.name', null, r.title), tag(r.kind, r.kind === '六冲' ? 'gold' : '')), h('p', null, r.text))))] : null,
      h('h2', null, '近三年流年主题'), h('div.card-grid', null, v.years.map((y) => h('div.card', null, h('p.row', null, h('span.name', null, `${y.year} · ${y.pillar}`), tag(y.god)), h('p', null, y.text)))),
      h('h2', null, '想一想'), h('p.ask', null, v.ask), h('p.edge', null, v.edge));
  }
  async function deepZiwei() {
    const stop = await gate('deep-ziwei');
    if (stop) return stop;
    const v = await ask('/deep-ziwei');
    return h('div.narrow-wide', null, back('vip', '会员'), h('p.eyebrow', null, 'ZIWEI DEEP READING'), h('h1', null, v.title), birthLine(), h('p.muted', null, `${v.lunar} · ${v.ju}`), notes(v),
      h('h2', null, '三方四正联动'), h('div.card-grid', null, v.sanfang.map((s) => h('div.card', null, h('p.row', null, h('span.name', null, s.palace), tag(s.role, s.borrowed ? 'gold' : '')), h('p', null, s.text)))),
      h('h2', null, '身宫重心'), h('div.card', null, h('p.name', null, `身宫在${v.body.palace}`), h('p', null, v.body.text)),
      h('h2', null, '生年四化落宫'), h('div.card-grid', null, v.transforms.map((t) => h('div.card', null, h('p.row', null, h('span.name', null, `${t.star}化${t.change}`), tag(t.palace, t.change === '忌' ? 'gold' : '')), h('p', null, t.text)))),
      h('h2', null, '想一想'), h('p.ask', null, v.ask), h('p.edge', null, v.edge));
  }
  async function transits() {
    const stop = await gate('transits');
    if (stop) return stop;
    const v = await ask('/transits');
    return h('div.narrow-wide', null, back('vip', '会员'), h('p.eyebrow', null, '30-DAY TRANSITS'), h('h1', null, '三十天行运'), birthLine(), h('p.muted', null, `${day(v.from)}到${day(v.to)}。日子是算出来的，意思是传统说法，前后差一两天都算。`), notes(v),
      h('div.card', null, h('ul.days', null, v.items.map((x) => h('li', null, h('time', { datetime: x.day }, day(x.day)), h('div', null, h('p.row', null, h('span.name', null, x.title), x.slow ? tag('影响较久', 'gold') : null), h('p', null, x.text)))))), h('p.edge', null, v.edge));
  }
  // ---------- 年运 ----------
  const yrStars = (n) => h('span.yr-stars', { role: 'img', 'aria-label': `${n} 星` }, '★'.repeat(n), h('u', null, '★'.repeat(5 - n)));
  const yrMonth = (m) => [h('p', null, m.text), h('div.yr-rows', null, m.rows.map((r) => h('div', null, h('p.row', null, h('span.name', null, r.name + (r.topic ? ` · ${r.topic}` : '')), yrStars(r.stars)), h('p', null, r.text)))),
    h('div.lk-do', null, h('p', null, h('b', null, '适合'), m.good), h('p.no', null, h('b', null, '先放放'), m.skip)),
    h('p.name.gap', null, '这个月的几个日子'), h('ul.days', null, m.days.map((x) => h('li', null, h('time', { datetime: x.day }, day(x.day)), h('div', null, h('span.name', null, x.title), h('p', null, x.text)))))];
  const yrMain = (v) => [h('div.yr-top', null, h('p', null, `${v.year} · ${v.three.join(' · ')}`), h('h1', null, v.title), h('p', null, v.open[0].text)),
    v.open.length > 1 ? h('div.card', null, h('p.name', null, `这一年还会打开的（${v.open[1].when}）`), h('p', null, h('b', null, v.open[1].title), '：', v.open[1].text)) : null,
    v.train.map((t) => h('div.card', null, h('p.name', null, `要慢慢练的（${t.when}）`), h('p', null, h('b', null, t.title), '：', t.text)))];
  async function shareYear(v) {
    await loadScript('/share.js');
    const n = v.months.map((m) => m.stars), canvas = Share.drawYear(v.year, v.title, n);
    plazaUi.dialog('别人会看到这些', h('div.share-preview.whole', null, h('img', { src: canvas.toDataURL('image/png'), alt: `分享图：我的 ${v.year} 年主题，${v.title}。${n.map((s, i) => `${i + 1} 月 ${s} 星`).join('，')}` })), h('p.muted', null, '不带你的生日、星座、称呼和账号。手机上也可以长按图片保存。'),
      h('div.share-bar', null, press('button.main', '保存图片', () => { Share.saveCard(canvas, `${v.year}年运`, ''); toast('已生成分享图'); })));
  }
  const yrShare = (v) => press('button.yr-share', [Art.icon('share'), h('span', null, '生成分享图')], () => shareYear(v));
  const yrMonths = (a) => a.map((n) => `${n} 月`).join('、');
  async function year(id) {
    if (id) return yearFull(id);
    const Y = info.year, b = luckBirth();
    if (changeBirth || !b) return birthPage(`${Y.year} 年运`, '按你自己的出生盘算，不是同一个星座的人都一样。不登录也能看。', null, false, ['', '首页'], `看我的 ${Y.year}`);
    const body = !onceBirth && info.user ? null : { birth: b }, v = await api('/year', body);
    stat.send('year');
    const price = yuan(Y.fen);
    const buy = v.bought ? [h('p', null, '这份资料的完整版你已经有了。'), h('a.button.main', { href: '#/year/' + v.bought }, '打开完整版')]
      : !info.mockPay ? h('p.muted', null, '完整版还没有开通。')
        : [h('p.yr-price', null, h('b', null, price), ' 一份，看一整年', tag('模拟', 'gold')), h('p.muted', null, `按这份资料算：${bornText(b)}。买了以后，这份资料会存进你的账号，随时能看，也能删。`),
          press('button.main', `模拟付款 ${price}，不收钱`, async () => {
            if (!info.user) { onceBirth = b; store.set('next', 'year'); go('login'); return; }
            const got = await api('/year/buy', body || {});
            toast('已打开（模拟，没有扣钱）');
            go('year/' + got.id);
          }), h('p.muted', null, '现在是试用阶段，没有接支付，不会扣钱。不会自动续费，也不包含在会员里。')];
    return h('div.narrow.yr', null, back('', '首页'), yrMain(v),
      h('p.muted.birth-line', null, bornText(b) + (onceBirth ? '（只用这一次，没有保存） ' : ' '), h('button.link', { type: 'button', onclick: () => { changeBirth = true; route(); } }, '换一份资料')), notes(v),
      h('h2', null, '三方面，全年大概'), v.areas.map((a) => h('div.card', null, h('p.row', null, h('span.name', null, a.name), yrStars(a.stars)), h('p', null, `${a.level}。${yrMonths(a.best)}更顺手，${yrMonths(a.slow)}可以放慢一点。`))),
      h('h2', null, '十二个月的重心'), h('div.yr-grid', null, v.months.map((m) => h('div', null, h('small', null, `${m.n} 月`), h('b', null, m.title), yrStars(m.stars)))), yrShare(v),
      h('h2', null, '一月的完整内容，免费看'), h('div.card', null, h('h3', null, `1 月 · ${v.sample.title}`), yrMonth(v.sample)),
      h('h2', null, '看完整的一年'), h('div.card.yr-buy', null, h('ul.list', null, ['十二个月，每个月都像上面一月那样写', '感情、工作、心情，全年的重点和具体日子', '水星、火星往回走的日子，怎么安排', '年底可以回头看的几个问题'].map((t) => h('li', null, t))), buy),
      v.mine.length ? [h('h2', null, '我的完整版'), v.mine.map((m) => h('a.card.yr-mine', { href: '#/year/' + m.id }, h('b', null, `${m.year} 年运`), h('small', null, bornText(m.birth))))] : null,
      h('p.edge', null, '星级看的是星离得多近、是顺还是别扭，是占星的传统说法。', v.edge));
  }
  async function yearFull(id) {
    if (!info.user) { store.set('next', 'year/' + id); go('login', true); return h('div'); }
    const v = await api('/year/' + id), now = iso(new Date()), at = now.startsWith(String(v.year)) ? Number(now.slice(5, 7)) : 1;
    return h('div.narrow.yr', null, back('year', '年运'), yrMain(v), h('p.muted', null, `${bornText(v.birth)} · 完整版`, v.mock ? tag('模拟购买', 'gold') : null), notes(v),
      h('h2', null, '一个月一个月看'), v.months.map((m) => h('details', { open: m.n === at }, h('summary', null, h('span', null, `${m.n} 月 · ${m.title}`)), h('div', null, yrMonth(m)))), yrShare(v),
      h('h2', null, '三方面的全年重点'), v.areas.map((a) => h('details', { open: a.key === 'love' }, h('summary', null, h('span', null, `${a.name} · ${a.level}`)), h('div', null, h('p', null, `${yrMonths(a.best)}更顺手，${yrMonths(a.slow)}可以放慢一点。`),
        a.marks.length ? a.marks.map((m) => h('div.yr-mark', null, h('p', null, m.text), h('p.muted', null, m.days.map((d) => `${day(d.day)} ${d.title}`).join('；')))) : h('p', null, '今年没有走得慢的星碰到你盘里管这方面的星，大方向平稳，看每个月的就好。')))),
      h('h2', null, '星往回走的日子'), h('p.muted', null, '这是所有人都一样的，前后差一天都算。'), v.back.map((b) => h('div.card', null, h('p.name', null, `${b.title} · ${day(b.from)}到${day(b.to)}`), h('p', null, b.text))),
      h('h2', null, '年底回头看'), v.asks.map((q) => h('p.ask', null, q)), h('p.edge', null, '日子是算出来的，意思是传统说法，前后差一两天都算。', v.edge),
      press('button.link.bad', '删掉这份年运', async () => { if (!confirm('删掉后，这份年运和里面的出生资料都找不回来，确定吗？')) return; await api(`/year/${id}/delete`, {}); toast('已删除'); go('year', true); }));
  }

  function terms() {
    return h('div.narrow', null, back('', '首页'), h('h1', null, '用户协议'), h('p.muted', null, '更新日期：2026年12月28日'),
      h('div.card', null, h('h3', null, '一、使用对象'), h('p', null, '本程序仅面向年满 18 周岁的成年人提供文化参考与自我反思工具。')),
      h('div.card', null, h('h3', null, '二、内容性质'), h('p', null, '占星、八字、紫微、塔罗、六爻、梅花、奇门、小六壬等均属于传统文化或象征工具，不预测未来、不承诺结果、不提供医疗、法律、心理诊断或投资建议。遇到紧急情况请及时联系专业机构或拨打求助热线。')),
      h('div.card', null, h('h3', null, '三、账号与合盘'), h('p', null, '请妥善保管账号密码。使用合盘功能前，必须确认对方已满 18 岁且知情同意。双人关系要两个人各自注册、各自填写，不要替别人填，也不要用它逼对方公开不想说的事。')),
      h('div.card', null, h('h3', null, '四、会员与试用'), h('p', null, '基础工具永久免费使用。如当前处于试用阶段，模拟开通不会发生实际扣款；正式收费前会另行明确说明规则。年运完整版按份卖，一份对应一份出生资料，不自动续费；现在的付款是模拟的，不收钱。老师预约目前只是登记，不收费，也不保证一定约上。')),
      info.plaza ? h('div.card', null, h('h3', null, '五、连麦广场'), h('p', null, '老师说的是个人看法和传统文化里的说法，不是医疗、法律、心理诊断或投资建议。请不要辱骂、恐吓、推销，不要留联系方式或私下转账，不要说别人的隐私。老师和管理员可以请人下麦、禁言或请出房间。')) : null,
      info.plaza ? h('div.card', null, h('h3', null, '社区、私聊和星币'), h('p', null, '帖子先审核再显示，评论直接显示，可以举报。请不要辱骂、恐吓、推销，不要写别人的真名和联系方式；图片请只发自己有权用的，不要露出别人的脸、名字和聊天记录。违反的内容会删掉，情况严重会停止发言。和老师的文字私聊免费，请不要私下转账。星币靠签到和参与得到，不能买、不能换钱、不能转让。')) : null,
      info.talk ? h('div.card', null, h('h3', null, '六、连麦的点数和时长包（模拟）'), h('p', null, '现在的充值、点数、时长包和扣费全部是模拟的，用来试流程，不会收钱，也没有接任何支付。模拟的点数不值钱，不能提现、转让，正式收费前会清零，并另行写明价格、退款和发票的规则。')) : null);
  }
  function privacy() {
    return h('div.narrow', null, back('', '首页'), h('h1', null, '隐私政策'), h('p.muted', null, '更新日期：2026年12月28日'),
      h('div.card', null, h('h3', null, '一、我们收集什么'), h('p', null, '不登录即可使用全部工具，出生资料和问题仅用于当次计算，不会自动保存。登录后，仅在你点击“记住出生资料”或“存下来”时保存对应信息；会员解读和“我的书”也可以只用一次出生资料，不保存。登录后，你在“我的书”里标的和写的会自动保存，随时可以清空。买了年运完整版，会连同那份出生资料一起存下，只有你能看，随时可以删。分享图和日历提醒默认不带你写的问题。')),
      h('div.card', null, h('h3', null, '使用统计'), h('p', null, '为了知道哪些工具有用、有没有人再来，我们会给你的浏览器一个随机编号，记下哪天几点来过、打开了哪类页面、用了哪些工具，还有注册、存结果、追问、发帖、付款这类动作做过几次。不记你写的内容、出生资料和结果，也不和账号连在一起，后台只看得到合计。90 天没再来就自动删掉。首页选的星座只记在你自己的浏览器里。没登录时看运势，出生资料也只记在你这台设备上（可以不勾），算的时候发过来用一次，不保存；在运势里可以随时清掉。'),
        stat.off() ? h('p.muted', null, '这个浏览器没有参与统计。') : press('button', '不参与统计，并删掉已有的', async () => { await stat.stop(); toast('已删掉，以后不再统计'); route(); })),
      info.ai ? h('div.card', null, h('h3', null, 'AI 追问'), h('p', null, info.ai.mode === 'mock' ? '现在用的是模拟的 AI，你问的话不会发给别的公司。' : `你问的话和那份结果里的说法会发给 AI 服务商（${info.ai.who}）来生成回答。`, '出生日期、时间、城市和合盘里对方的称呼不会放进去。对话不保存，只记下今天问了几次。请不要在问题里写姓名、电话这类信息。')) : null,
      info.ai ? h('div.card', null, h('h3', null, '人生预演'), h('p', null, info.ai.mode === 'mock' ? '现在用的是模拟的 AI，你写的事不会发给别的公司。' : `你写的事、你的回答和前面走过的经过，会发给 AI 服务商（${info.ai.who}）来往下写。`, '你和对方的生日不会放进去，只带上平时的脾气。你写的事和走过的每一天只留在你这台设备上，我们不存，只记下今天走了几次；在预演里可以随时删。请不要写姓名、电话这类信息。')) : null,
      h('div.card', null, h('h3', null, '二、合盘他人资料'), h('p', null, '合盘中填写的对方出生资料不会写入你的个人档案，只随你主动保存的那条记录存在，删除那条记录就会一起删掉。')),
      h('div.card', null, h('h3', null, '双人关系'), h('p', null, '两个人各填各的。对方只看得到你勾选的内容、你写的话和你填的称呼；没勾选的，我们不会发给对方。两个人都会看到相处的说法，它是用两份出生资料一起算的，懂占星的人可能从里面猜到一点。打开链接的人，在自己填好之前只看得到你的称呼和你会给看哪几类。你可以随时改，但对方已经看过的收不回来。任何一方删掉或注销账号，两个人在这一份里的资料会一起删掉。链接 7 天没人填，会自动失效并删掉。管理员后台只看得到用了多少次。')),
      h('div.card', null, h('h3', null, '三、权限隔离'), h('p', null, '密码采用不可逆加盐哈希存储。找回码也是这样存的，我们看不到。管理员后台能看到你的账号、称呼、注册和最近来的日子、存了几份记录、是不是会员，合计的使用次数，以及你自己登记的老师预约、老师申请和被举报的内容；看不到出生资料、记录和你没有主动给出的问题。')),
      info.plaza ? h('div.card', null, h('h3', null, '连麦广场'), h('p', null, '房间是公开的：公开连麦时说的话，房间里的人都能听到；你的称呼和公屏发言，房间里的人都能看到。我们不录音。想聊什么只有老师和管理员看得到；排盘与解读结果要你勾选才会带给老师；星盘、八字这类结果里有你的出生资料，要你另外同意，下麦后老师不能再打开；合盘里有别人的资料，带不过去。选私人专线时，声音走单独的频道，只有你和老师能听到，管理员也听不到，麦序里不显示你的称呼。你关注了谁只有你自己能看到，老师只看到人数。公屏、排麦和名单在下播时删掉。有人举报时，会把举报内容和当时最后 20 条公屏留给管理员处理，最多 90 天。申请当老师填的经历和联系方式，只有管理员能看到；照片审核后所有人能看到。这些都会在注销账号时一起删掉。'), info.plaza.voice ? h('p', null, '声音由声网（Agora）传送，对方会收到你的声音、临时编号和网络地址。只有上麦或开播时才会用麦克风。') : null) : null,
      info.talk ? h('div.card', null, h('h3', null, '连麦余额（模拟）'), h('p', null, '会记下你模拟充值、买时长包和每次连麦扣了多少，明细里有时间、分钟数、老师的称呼和公开还是私人，只有你自己能看到。老师只在你快到时间的最后两分钟，看得到还剩多久。管理员只看得到全站合计。注销账号时一起删掉。')) : null,
      info.plaza ? h('div.card', null, h('h3', null, '社区和私聊'), h('p', null, '你发的帖子和评论，所有人都能看到，带你的称呼。选了匿名，别人看不到称呼，管理员看得到账号。从结果页发帖可选附带脱敏结果图（不含生日、城市与对方称呼）。帖子里的图片会先缩小，并去掉拍摄地点、手机型号这类信息；审核通过前，只有你和管理员打得开；删掉帖子，图片一起删掉，但看过的人手机里可能还留着。你赞过、关注了什么，只有你自己看得到列表。私聊只有你和那位老师看得到，管理员平时看不到；有人举报时，会把最后 20 句留给管理员处理，最多 90 天。私聊 90 天没有新消息会自动删掉。')) : null,
      h('div.card', null, h('h3', null, '亲友档案、星币和小测试'), h('p', null, '亲友档案只有你自己看得到，存之前请先问过对方，可以随时删。星币会记下你哪天签到、哪天评论得了几枚。小测试的答案留在你的手机上，我们只记总共做过几次。这些都会在注销账号时一起删掉。')),
      h('div.card', null, h('h3', null, '老师预约'), h('p', null, '只有你主动登记，我们才会收到你填的联系方式、想聊的事、方便的时间和所用工具的名称；当时问的问题要你勾选才会带上。管理员和老师用它来联系你，不作别的用途。你可以随时取消并删掉；聊完或没约成，联系方式和说明会马上清掉；最长留 90 天。')),
      h('div.card', null, h('h3', null, '四、导出与注销'), h('p', null, '你可以随时在“我的”中清除出生资料、在“记录”中删除单条记录，或直接注销账号以删除全部数据。为防数据丢失，服务器每天备份一次，已删除的内容最多在备份里再留 14 天，之后自动清掉。')));
  }

  // ---------- 账号与后台 ----------
  const secret = (label, name, auto, fresh) => {
    const input = h('input', { name, type: 'password', autocomplete: auto, maxlength: 64, minlength: fresh ? 8 : null, required: true, placeholder: fresh ? '至少 8 位' : null });
    const eye = h('button.pw-eye', { type: 'button', 'aria-pressed': 'false', onclick: () => { const open = input.type === 'password'; input.type = open ? 'text' : 'password'; eye.textContent = open ? '隐藏' : '显示'; eye.setAttribute('aria-pressed', String(open)); } }, '显示');
    return h('div.pw', null, field(label, input), eye);
  };
  // 找回码只显示这一次
  const codeCard = (code, button, done) => h('div.card.form-card', null, h('h2', null, '你的找回码'), h('p.pw-code', null, code), h('p', null, '忘了密码时，用账号和这串找回码就能重新设一个。它只显示这一次，请抄下来或截图存好，不要给别人。'),
    h('div.share-bar', null, press('button', '复制', async () => { await navigator.clipboard.writeText(code).catch(() => { throw new Error('没有复制成功，请手动抄下来'); }); toast('已复制'); }), press('button.main', button, done)));
  function login() {
    let mode = 'in';
    const box = h('div.narrow');
    const enter = async () => {
      await refresh();
      if (info.user.role === 'admin') await stat.send();      // 让后台认出这是管理员的浏览器，不算进统计
      const next = store.get('next') || (info.user.role === 'admin' ? 'admin' : '');
      store.set('next', '');
      go(next, true);
    };
    const showCode = (title, code) => { box.replaceChildren(h('h1', null, title), codeCard(code, '存好了，继续', enter)); window.scrollTo(0, 0); };
    const name = (tip) => field('账号', h('input', { name: 'name', autocomplete: 'username', autocapitalize: 'none', maxlength: 20, required: true, placeholder: tip }));
    const turn = (to, words) => h('button.link', { type: 'button', onclick: () => { mode = to; draw(); } }, words);
    const twice = (f) => { if (f.get('password') !== f.get('again')) throw new Error('两次写的密码不一样'); };
    function draw() {
      const parts = {
        in: ['登录', '不登录也能用全部工具。登录后可以存下结果，过些天回来看。', () => form([name(), secret('密码', 'password', 'current-password')], '登录', async (f) => { await api('/login', { name: f.get('name'), password: f.get('password') }); await enter(); }), () => [info.signup ? turn('up', '没有账号，去注册') : h('span.muted', null, '现在暂停注册'), turn('forgot', '忘了密码')]],
        up: ['注册', '不用手机号，也不用验证码。', () => form([name('4 到 20 位字母、数字或下划线'), field('怎么称呼你', h('input', { name: 'nick', autocomplete: 'nickname', maxlength: 12, required: true })), secret('密码', 'password', 'new-password', true), secret('再写一遍密码', 'again', 'new-password', true), check('adult', '我已满 18 岁')], '注册', async (f) => {
          twice(f);
          const got = await api('/register', { name: f.get('name'), nick: f.get('nick'), password: f.get('password'), adult: !!f.get('adult') });
          showCode('注册好了', got.code);
        }), () => turn('in', '已有账号，去登录')],
        forgot: ['找回密码', '用注册时存下的找回码。找回码也丢了，只能联系管理员重置。', () => form([name(), field('找回码', h('input', { name: 'code', autocomplete: 'off', autocapitalize: 'characters', maxlength: 20, required: true, placeholder: 'XXXX-XXXX-XXXX' })), secret('新密码', 'password', 'new-password', true), secret('再写一遍新密码', 'again', 'new-password', true)], '重新设密码', async (f) => {
          twice(f);
          const got = await api('/forgot', { name: f.get('name'), code: f.get('code'), password: f.get('password') });
          showCode('密码改好了，这是新的找回码', got.code);
        }), () => turn('in', '想起来了，去登录')],
      }[mode];
      box.replaceChildren(back('', '首页'), h('h1', null, parts[0]), h('div.card.form-card', null, h('p.muted', null, parts[1]), parts[2](), h('p.center.gap.pw-links', null, parts[3]())),
        h('p.edge', null, '登录或注册即表示你已阅读并同意', h('a', { href: '#/terms' }, '用户协议'), '和', h('a', { href: '#/privacy' }, '隐私政策'), '。'));
    }
    draw();
    return box;
  }
  function settings() {
    const u = info.user, boss = u.role === 'admin';
    return h('div.narrow', null, back('me', '我的'), h('h1', null, '账号设置'), h('p.muted', null, `账号 ${u.name}` + (boss ? ' · 管理员' : u.member ? ' · 会员' : '')),
      boss ? null : [h('h2', null, '出生资料'), u.birth ? h('div.card', null, h('p', null, bornText(u.birth)), h('p.muted', null, '只有你自己能看到。'), press('button', '清除', async () => { await api('/birth', { clear: true }); await refresh(); toast('已清除'); route(); })) : h('p.muted', null, '没有存。用星盘或八字时勾选“记住”，就会存在这里。')],
      h('div.card.form-card', null, h('h2', null, '改称呼'), form([field('怎么称呼你', h('input', { name: 'nick', maxlength: 12, required: true, value: u.nick }))], '保存', async (f) => { await api('/me', { nick: f.get('nick') }); await refresh(); toast('已保存'); route(); })),
      h('div.card.form-card', null, h('h2', null, '改密码'), form([h('input', { type: 'text', name: 'username', autocomplete: 'username', value: u.name, hidden: true }), field('原来的密码', h('input', { name: 'old', type: 'password', autocomplete: 'current-password', required: true })),
        field('新密码', h('input', { name: 'password', type: 'password', autocomplete: 'new-password', minlength: 8, maxlength: 64, required: true }))], '修改密码', async (f, el) => { await api('/password', { old: f.get('old'), password: f.get('password') }); el.reset(); toast('密码已修改，其他设备要重新登录'); })),
      h('div.card.form-card', null, h('h2', null, '找回码'), h('p.muted', null, u.hasCode ? '已经有一个。丢了可以换新的，旧的会作废。' : '还没有。有了它，忘了密码也能自己找回。'), form([secret('输入密码确认', 'password', 'current-password')], u.hasCode ? '换一个找回码' : '生成找回码', async (f, el) => {
        const { code } = await api('/recovery', { password: f.get('password') });
        el.closest('.card').replaceWith(codeCard(code, '存好了', async () => { await refresh(); route(); }));
      })),
      h('h2', null, '账号操作'), press('button', '退出其他设备', async () => { await api('/logout-others', {}); toast('其他设备都已退出'); }), press('button', '退出登录', async () => { await api('/logout', {}); talks.clear(); onceBirth = null; wishText = ''; draft = { marks: {}, words: {} }; chapterAt = 0; await refresh(); store.set('last', null); store.set('meet', null); store.set('mic', null); store.set('post', null); go(''); }),
      boss ? null : h('details.gap', null, h('summary', null, '注销账号'), h('div', null, h('p.muted', null, '会删掉你的账号、出生资料、全部记录、预约、双人关系、连麦的模拟余额、星币、亲友档案、帖子、评论、私聊、年运和“我的书”，找不回来。'), form([field('输入密码确认', h('input', { name: 'password', type: 'password', autocomplete: 'current-password', required: true }))], '注销并删除全部', async (f) => {
        if (!confirm('全部删除，找不回来，确定吗？')) return;
        await api('/close-account', { password: f.get('password') });
        try { localStorage.setItem('walkOwn', JSON.stringify((JSON.parse(localStorage.getItem('walkOwn')) || []).filter((s) => s.user !== u.name))); } catch (_) { /* 没有就算了 */ }
        onceBirth = null;
        talks.clear();
        draft = { marks: {}, words: {} };
        await refresh();
        store.set('last', null);
        store.set('meet', null);
        store.set('mic', null);
        toast('账号已注销');
        go('');
      }))));
  }
  // ---------- 全局导航（桌面顶栏 + 移动悬浮底栏） ----------
  function renderChrome(activeTab) {
    const boss = info.user && info.user.role === 'admin';
    const tabs = info.plaza ? [['', '首页', '首页', 'home'], ['find', '发现', '发现', 'eye'], ['plaza', '在线连麦', '在线', 'live'], ['msg', '消息', '消息', 'ring'], ['me', '我的', '我的', 'me']] : [['', '首页', '首页', 'home'], ...(boss ? [['admin', '后台统计', '后台', 'admin']] : [['records', '记录', '记录', 'records'], ['vip', '会员', '会员', 'vip']]), ['me', '我的账户', '我的', 'me']];

    const top = $('topbar');
    top.hidden = false;
    const isHome = activeTab === '';
    top.replaceChildren(h('div.top-inner' + (isHome ? '.home' : ''), null,
      h('a.brand', { href: '#/' },
        h('span.brand-mark', null, h('img', { src: '/logo.jpg', alt: '问问星座' })),
        h('span.brand-text', null, h('b', null, '问问星座'), h('em', null, 'WENWEN ASTROLOGY'))),
      h('div.top-right', null,
        info.talk && !boss ? h('a.top-sign', { href: '#/coins' }, Art.icon('calendar'), '签到') : null,
        boss ? h('a.top-user', { href: '#/admin' }, '后台') : h('button.top-plus', { type: 'button', 'aria-label': '更多快捷操作', onclick: (e) => socialUi.plus(e.currentTarget) }, Art.icon('plus')),
        !isHome ? (info.user
          ? h('a.top-user', { href: '#/me' }, info.user.nick)
          : h('a.top-user', { href: '#/login' }, '登录')) : null)));

    const dock = $('nav');
    dock.hidden = false;
    dock.replaceChildren(...tabs.map(([to, , shortText, ico]) =>
      h('a', { href: '#/' + to, 'aria-current': to === activeTab ? 'page' : null }, Art.icon(ico), h('span', null, shortText), to === 'msg' ? h('b.nav-n', { hidden: true }) : null)));
    drawUnread();
  }

  // 消息的红点：换页时看一次，停着不动每 30 秒看一次
  function drawUnread() { const el = document.querySelector('.nav-n'); if (!el) return; el.hidden = !unreadN; el.textContent = unreadN > 99 ? '99+' : unreadN; el.setAttribute('aria-label', `${unreadN} 条没看`); }
  async function unread() { if (!info.user || !info.plaza) unreadN = 0; else { try { unreadN = (await api('/unread')).n; } catch (_) { /* 下次再试 */ } } drawUnread(); }
  setInterval(() => { if (!document.hidden) unread(); }, 30000);

  // ---------- 路由 ----------
  const pages = { '': home, chart: async (tab) => (await getChart()).page(tab), walk: async () => (await getWalk()).page(), duo: async (id) => (await getDuo()).page(id), with: async (code) => (await getDuo()).invited(code), t: use, result, book, records, record, vip, deep, 'deep-bazi': deepBazi, 'deep-ziwei': deepZiwei, transits, year, login, me: () => socialUi.me(), settings, more: () => socialUi.more(), people: () => socialUi.people(), coins: () => socialUi.coins(), quiz: (k) => socialUi.quiz(k), sign: (i) => socialUi.sign(i), meet, plaza: () => plazaUi.plaza(), wallet: () => plazaUi.wallet(), host: () => plazaUi.host(), room: (id) => plazaUi.room(id), admin, about, terms, privacy };
  plazaUi = Plaza({ h, api, go, toast, press, form, field, check, tag, back, store, body, when, Art, askWith, tool, loadScript, route: () => route(), info: () => info });
  socialUi = Social({ h, api, go, toast, press, form, field, check, tag, back, store, Art, when, tool, birthFields, readBirth, bornText, dialog: plazaUi.dialog, near: plazaUi.near, rows: plazaUi.rows, chat: plazaUi.chat, unread, loadScript, route: () => route(), info: () => info });
  for (const k of ['find', 'topics', 'topic', 'post', 'write', 'posts', 'follows', 'msg', 'chat']) pages[k] = (id) => (info.plaza ? socialUi[k](id) : home());
  const NEED = ['settings', 'people', 'coins', 'write', 'posts', 'follows', 'msg', 'chat', 'records', 'record', 'me', 'meet', 'admin', 'host', 'room'], TAB = { chart: '', walk: '', wallet: 'me', settings: 'me', people: 'me', coins: 'me', posts: 'me', follows: 'me', more: '', quiz: 'find', sign: 'find', topics: 'find', topic: 'find', post: 'find', write: 'find', chat: 'msg', duo: '', with: '', host: 'plaza', room: 'plaza', meet: 'me', t: '', result: '', book: '', about: '', terms: '', privacy: '', record: 'records', deep: 'vip', 'deep-bazi': 'vip', 'deep-ziwei': 'vip', transits: 'vip', year: '', login: 'me' };
  async function route() {
    const here = ++turn, [page, id] = location.hash.replace(/^#\/?/, '').split('/');
    plazaUi.moved(page, id);
    if (!info.user && NEED.includes(page)) { store.set('next', page + (id ? '/' + id : '')); return go('login', true); }
    if (page === 'duo' && id && !info.user) { store.set('next', 'duo/' + id); return go('login', true); }
    if (info.user && page === 'login') return go('', true);
    let el;
    try {
      if (['t', 'result', 'record'].includes(page)) await loadScript('/scenes.js');
      el = await (Object.hasOwn(pages, page) ? pages[page] : home)(id);
    }
    catch (x) {
      if (x.status === 401) return go('login', true);
      el = h('div.narrow', null, h('h1', null, '没有打开'), h('p', null, x.message), h('button.main', { type: 'button', onclick: route }, '再试一次'), h('a.button', { href: '#/' }, '回首页'));
    }
    if (here !== turn) return;
    changeBirth = false;
    const at0 = { '': 'home', topics: 'find', topic: 'find', chat: 'msg', record: 'records' }[page] || page;
    if (['home', 'more', 'walk', 'quiz', 'find', 'post', 'plaza', 'room', 'msg', 'me', 'records', 'vip', 'wallet', 'chart', 'login'].includes(at0)) stat.did(at0);
    document.body.dataset.page = Object.hasOwn(pages, page) ? page : '';
    view.replaceChildren(el);
    window.scrollTo(0, 0);
    const at = TAB[page] ?? page, inMe = info.plaza && ['records', 'vip', 'admin'].includes(at);      // 有社区时，这几页收在“我的”里
    if (inMe && at === page) el.prepend(back('me', '我的'));
    renderChrome(inMe ? 'me' : at);
    unread();
  }
  window.addEventListener('hashchange', route);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && stat.day && stat.day !== iso(new Date())) stat.send(); });
  refresh().then(() => { stat.send(); return route(); }, (x) => view.replaceChildren(h('div.narrow', null, h('h1', null, '没有打开'), h('p', null, x.message), h('button.main', { type: 'button', onclick: () => location.reload() }, '再试一次'))));
})();
