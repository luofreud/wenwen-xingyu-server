'use strict';
// 连麦广场的页面：广场、当老师、房间，和后台里的那一块。x 是 app.js 给的公用工具。
window.Plaza = (x) => {
  const { h, api, go, toast, press, form, field, check, tag, back, store, body, Art, askWith, tool } = x;
  const HOST = 1, BIRTH = ['natal', 'bigthree', 'bazi', 'ziwei', 'jyotish'];
  const isAdmin = () => !!(x.info().user && x.info().user.role === 'admin');
  let now = null;      // 现在所在的房间
  const span = (s) => (s < 60 ? '不到 1 分钟' : s < 3600 ? `${Math.floor(s / 60)} 分钟` : `${Math.floor(s / 3600)} 小时 ${Math.floor((s % 3600) / 60)} 分钟`);
  const voiceOn = () => !!(x.info().plaza && x.info().plaza.voice);
  const silent = () => (voiceOn() ? null : h('p.muted', null, '还没有填声网资料：开播、排麦、上麦都能走，但是没有声音。'));

  // 房间里从底部推上来，art 是弹窗上方的画；别的页面在中间弹出
  function dialog(title, ...kids) {
    const low = document.body.dataset.page === 'room', shut = () => box.close();
    const box = low ? h('dialog.lv-sheet', { 'aria-label': title }, h('div.pan', null, h('button.x', { type: 'button', 'aria-label': '关闭', onclick: shut }, Art.icon('close')), h('div.in', null, h('h2', null, title), kids)))
      : h('dialog.share-dialog', { 'aria-label': title }, h('h2', null, title), kids, h('button.gap', { type: 'button', onclick: shut }, '关闭'));
    if (low) box.onclick = (e) => { if (e.target === box) box.close(); };
    box.onclose = () => box.remove();
    window.addEventListener('hashchange', () => box.remove(), { once: true });
    document.body.append(box);
    box.showModal();
    return box;
  }

  // ---------- 点数和时长包，全部是模拟的 ----------
  const pts = (fen) => String(Math.round(fen) / 100), price = (secret) => pts(x.info().talk.price[secret ? 'private' : 'open']);
  const RULE = () => `旁听和排麦不扣。上麦不满 ${x.info().talk.freeSeconds} 秒不扣，之后按已经开始的分钟算，先用时长包，再用点数。快用完会提醒，用完自动下麦，不会欠费。掉线后没回来的那段不扣。`;
  const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  const fake = () => h('p.wl-fake', null, h('b', null, '模拟'), '不收钱，也没有接微信、支付宝。');
  const purse = (w) => h('div.wl-have', null, h('div', null, h('b', null, pts(w.fen)), h('small', null, '点数（模拟）')), h('div', null, h('b', null, w.minutes), h('small', null, '时长包剩余分钟（模拟）')));
  // 每次打开表单用一个编号，连点或断网重试只算一次；成功后换新的
  function buyForm(name, options, label, path, value, then) {
    let key = newKey();
    return form([h('div.wl-pick.' + name, { role: 'radiogroup', 'aria-label': label }, options)], label, async (f) => { const w = await api(path, { ...value(f.get(name)), key }); key = newKey(); await then(w); });
  }
  const topup = (w, then) => buyForm('fen', w.tiers.map((fen, i) => h('label', null, h('input', { type: 'radio', name: 'fen', value: fen, checked: i === 0 }), h('b', null, `${pts(fen)} 点`), h('small', null, `¥${pts(fen)}`))), '模拟充值，不收钱', '/wallet/topup', (v) => ({ fen: +v }), async (n) => { toast('已充值（模拟）'); await then(n); });
  const packs = (w, then) => buyForm('pack', w.packs.map((p, i) => h('label', null, h('input', { type: 'radio', name: 'pack', value: p.key, checked: i === 0 }), h('span', null, h('b', null, `${p.minutes} 分钟`), h('small', null, `公开连麦按分钟扣是 ${pts(p.usual)} 点`)), h('b', null, `${pts(p.fen)} 点`))), '用点数买时长包（模拟）', '/wallet/pack', (v) => ({ pack: v }), async (n) => { toast('已买好（模拟）'); await then(n); });
  // 房间里余额不够时从底部弹出
  async function pay(title, then) {
    const w = await api('/wallet'), done = async () => { box.close(); if (then) await then(); };
    const box = dialog(title, purse(w), fake(), topup(w, done), h('details.gap', null, h('summary', null, '用点数买时长包'), h('div', null, packs(w, done))));
  }
  const spent = (r) => (r.used ? `${r.used} 分钟，` + ([r.minutes ? `用了时长包 ${-r.minutes} 分钟` : '', r.fen ? `扣了 ${pts(-r.fen)} 点` : ''].filter(Boolean).join('，')) : '');
  // 下麦以后，告诉他这次扣了多少
  async function bill(id) {
    if (!x.info().talk) return;
    try {
      const w = await api('/wallet'), r = w.log.find((v) => v.call === id);
      dialog('这次连麦', h('p', null, r ? `连了 ${spent(r)}（模拟）。` : '时间很短，没有扣。'), purse(w), fake());
    } catch (_) { /* 余额页里也能看到 */ }
  }
  async function wallet() {
    if (!x.info().talk) return h('div.narrow', null, back('me', '我的'), h('h1', null, '连麦余额'), h('p', null, '还没有开通。'));
    const w = await api('/wallet'), again = () => x.route();
    return h('div.narrow', null, back('me', '我的'), h('h1', null, '连麦余额', tag('模拟', 'gold')), purse(w), fake(),
      h('p.muted', null, `公开连麦每分钟 ${price(false)} 点，私人专线每分钟 ${price(true)} 点。${RULE()}`),
      h('h2', null, '充值'), h('div.card', null, topup(w, again)),
      h('h2', null, '时长包'), h('div.card', null, h('p.muted', null, '用点数买，公开和私人都能用，没有到期时间。'), packs(w, again)),
      h('h2', null, '明细'), w.log.length ? h('div.card.wl-log', null, w.log.map((r) => h('p', null, h('span', null, `${r.what}（模拟）`, h('small', null, new Date(r.created * 1000).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + (r.used ? ` · ${r.used} 分钟` : ''))),
        h('span', null, r.fen ? h('b', null, `${r.fen > 0 ? '+' : '−'}${pts(Math.abs(r.fen))} 点`) : null, r.minutes ? h('b', null, `${r.minutes > 0 ? '+' : '−'}${Math.abs(r.minutes)} 分钟`) : null)))) : h('p.muted', null, '还没有。最近 50 条会列在这里。'));
  }

  // 本机试看、还没有真老师时，用几位写明“示例”的老师撑出样子；一有真老师就不再出现
  const DEMO = [['林一', '感情和相处', '吵架以后，谁先开口', '感情 塔罗 骰子'], ['苏木', '看清自己要什么', '他没说的话，要不要问', '感情 星盘'], ['安然', '工作和选择', '换工作前，先聊聊怕什么', '工作 骰子 塔罗'], ['乔安', '家里的事', '和爸妈，怎么说才不吵', '家庭 八字']]
    .map(([nick, title, topic, tags], i) => ({ demo: true, host: -i - 1, nick, title, topic, tags: tags.split(' '), intro: '这是示例，用来看页面的样子，不是真的老师。', photo: `/demo/${i + 1}.jpg`, fans: 0, mics: 0 }));
  const everyone = (d) => { const all = [...d.rooms, ...d.away]; return all.length ? all : DEMO; };

  // 老师的照片；没有照片就用称呼的第一个字
  // 示例老师的照片是 AI 生成的，照片真的显示出来时才标
  const aiMark = () => h('span.ai-mark', null, ' · AI 生成');
  const pic = (t, cls = '') => h('span.pface' + cls, { 'data-c': [...t.nick][0].codePointAt(0) % 4 }, t.photo ? h('img', { src: t.photo, alt: '', loading: 'lazy', onload: (e) => { if (t.demo) e.target.parentNode.dataset.ai = '1'; }, onerror: (e) => e.target.replaceWith(h('b', null, [...t.nick][0])) }) : h('b', { 'aria-hidden': 'true' }, [...t.nick][0]));
  async function follow(t, on) {
    if (!x.info().user) { store.set('next', 'plaza'); go('login'); return false; }
    await api('/plaza/follow', { host: t.host, on });
    toast(on ? `已关注 ${t.nick}` : '已取消关注');
    return true;
  }
  function profile(t, then, extra) {
    const own = isAdmin() || t.mine || t.demo, stat = (n, name) => h('div', null, h('b', null, n), h('small', null, name));
    const box = dialog(t.nick,
      h('div.pf-sheet', null,
        h('div.pf-head', null, pic(t, '.round'), h('div', null, h('p.pf-nick', null, h('strong', null, t.nick), h('em.pf-v' + (t.demo ? '.demo' : ''), null, t.demo ? '示例' : '✓ 认证老师')), h('p.pf-tags', null, t.tags.map((g) => h('span', null, g))))),
        t.demo ? h('p.muted.center', null, '示例展示，不是真的老师', aiMark()) : h('div.pf-stat', null, stat(t.fans, '粉丝'), stat(t.mics, '连麦'), t.days === undefined ? null : stat(t.days, '入驻天数')),
        h('p.pf-bio', null, t.title, ' · ', t.intro),
        own ? null : h('div.pf-acts', null,
          h('button.soft', { type: 'button', onclick: () => { box.close(); chat(t); } }, '私聊'),
          press('button.main', t.followed ? '已关注' : '关注', async () => { if (await follow(t, !t.followed)) then(); box.close(); })),
        extra ? extra(() => box.close()) : null,
        own || t.id || !x.info().meet ? null : h('a.button', { href: '#/meet' }, '没开播，先登记预约')));
  }

  // ---------- 广场 ----------
  const badge = (t) => (t.demo ? h('span.pz-badge.demo', null, '示例', aiMark()) : !t.id ? h('span.pz-badge.off', null, '未开播') : t.busy ? h('span.pz-badge.hot', null, Art.icon('mic'), t.private ? '私人连线中' : '连麦中') : h('span.pz-badge', null, '可连麦'));
  // 收起的房间里还在开播、排麦或上麦时，去别的房间前先问一句
  const visit = (id) => { if (now && now.id !== id && now.held() && !confirm('去别的房间，就会离开现在的房间，确定吗？')) return false; go('room/' + id); return true; };
  const enter = (t, then) => (t.id ? visit(t.id) : profile(t, then));
  const card = (t, then) => h('button.pz-card' + (t.id || t.demo ? '' : '.away'), { type: 'button', onclick: () => enter(t, then) }, pic(t), badge(t),
    h('span.pz-info', null, h('span.pf-tags', null, t.tags.map((g) => h('span', null, g))), h('strong', null, t.topic || t.title), h('span.pz-by', null, h('span', null, t.nick), t.demo ? null : h('span', null, t.id ? `${t.here} 人在听` : `${t.fans} 人关注`))));

  // ---------- 1v1 名片：能私聊，开着播的能直接约私人专线 ----------
  const TAGICO = { 星盘: 'natal', 骰子: 'dice', 合盘: 'pair', 塔罗: 'tarot3', 八字: 'bazi' };
  async function chat(t) {
    if (!x.info().user) { store.set('next', 'plaza'); go('login'); return; }
    try { go('chat/' + (await api('/chats', { host: t.host })).id); } catch (e) { toast(e.message); }
  }
  const row = (t, then) => h('article.pz-row', null, h('div.pz-row-top', null, h('button.pz-face', { type: 'button', 'aria-label': `看${t.nick}的介绍`, onclick: () => profile(t, then) }, pic(t), badge(t)),
    h('div', null, h('p.pz-name', null, h('strong', null, t.nick), h('em', null, x.info().talk ? `${price(true)} 点/分钟（模拟）` : '现在免费')), t.demo ? h('p.muted', null, '用来看样子，不是真的老师') : h('p.muted', null, `${t.fans} 人关注 · 连麦 ${t.mics} 次`), h('p.pf-tags', null, t.tags.map((g) => h('span', null, TAGICO[g] ? Icons.tile(TAGICO[g]) : null, g))))),
    h('p.pz-say', null, h('b', null, '擅长领域：'), t.title), h('p.pz-say', null, h('b', null, '沟通风格：'), t.intro),
    isAdmin() || t.mine ? null : h('div.pz-two', null, h('button.soft', { type: 'button', disabled: !!t.demo, onclick: () => chat(t) }, '私聊咨询'), h('button', { type: 'button', disabled: !t.id, onclick: () => { store.set('want', 'private'); if (!visit(t.id)) store.set('want', null); } }, t.id || t.demo ? '通话咨询' : '老师没开播')));
  const rows = (list, then) => h('div.pz-rows', null, list.map((t) => row(t, then)));
  // 首页和“倾听”里的名片，most 是最多几位，0 表示全部
  async function near(most) {
    const box = h('div.pz'), load = async () => { const all = everyone(await api('/plaza')); box.replaceChildren(all.length ? rows(most ? all.slice(0, most) : all, load) : h('div.pz-none', null, '还没有老师，过些天再来看看。')); };
    await load();
    return box;
  }

  // 首页下半截：正在开播的排前面，最多四位
  async function strip() {
    const el = h('div.pz-strip'), foot = h('p.muted');
    let seen = '';
    async function load() {
      const d = await api('/plaza'), all = everyone(d).slice(0, 4), key = JSON.stringify(all.map((t) => ({ ...t, secs: 0 })));
      if (key === seen) return;
      seen = key;
      el.replaceChildren(all.length ? h('div.pz-grid', null, all.map((t) => card(t, load))) : h('div.pz-none', null, '还没有老师开播，过会儿再来看看。'));
      foot.textContent = d.rooms.length ? `现在有 ${d.rooms.length} 位老师在开播。` : all.length && all[0].demo ? '当前为示例展示，首位认证老师上线后会自动替换。' : '';
    }
    await load();
    const box = h('div.pz', null, el, foot);
    const again = () => setTimeout(async () => { if (!box.isConnected) return; if (!document.hidden) { try { await load(); } catch (_) { /* 下次再试 */ } } again(); }, 12000);
    again();
    return box;
  }

  // 问答：选一件工具，写下问题，直接去看结果
  const ASKS = { dice: ['骰子', 'dice', ['我该不该先开口', '这段关系卡在哪', '近期工作怎么安排', '和 TA 见面聊什么好']], natal: ['星盘', 'orbit', null, '用你的出生资料排盘，看性格、感情里的需要和做事方式。'], tarot3: ['塔罗', 'cards', ['现在适合表白吗', '分开以后我还在等什么', '要不要换工作', '怎么和对方谈以后']], pair: ['合盘', 'heart', null, '两个人的星盘放在一起，看哪里合拍、哪里要多说一句。需要对方同意。'] };
  function askTab() {
    const el = h('div');
    let key = 'dice', words = '';
    function draw() {
      const [name, , hints, say] = ASKS[key], count = h('small', null, `${words.length}/100`);
      const area = hints && h('textarea', { maxlength: 100, 'aria-label': '想问的事', placeholder: '一次只问一件事', value: words, oninput: () => { words = area.value; count.textContent = `${words.length}/100`; } });
      el.replaceChildren(h('div.qa-tools', { role: 'group', 'aria-label': '用什么看' }, Object.entries(ASKS).map(([k, [n]]) => h('button', { type: 'button', 'aria-pressed': k === key ? 'true' : 'false', onclick: () => { key = k; draw(); } }, Icons.tile(k), n))),
        h('div.qa-box', null, h('h2', null, hints ? `${name}提问` : `看${name}`), hints ? [h('div.qa-area', null, area, count), h('h3', null, '大家都在问'), h('div.qa-hints', null, hints.map((q) => h('button', { type: 'button', onclick: () => { words = q; draw(); } }, q)))] : h('p.muted', null, say),
          h('button.qa-go', { type: 'button', onclick: () => askWith(key, hints ? words.trim() : '') }, hints ? '获取解析' : '去填资料')));
    }
    draw();
    return el;
  }

  // 快速匹配：说想聊什么，找一位正在开播、麦上没人的老师
  function match(all) {
    const live = all.filter((t) => t.id);
    const box = dialog('想聊哪方面', h('p.muted', null, '帮你找一位正在开播的老师，麦上空着的优先。'), h('div.qa-hints', null, ['感情', '工作', '学业', '家庭'].map((g) => h('button', { type: 'button', onclick: () => {
      const fit = live.filter((t) => t.tags.includes(g)).sort((a, b) => a.busy - b.busy || a.waiting - b.waiting)[0];
      box.close();
      if (fit) return visit(fit.id);
      toast(live.length ? `现在没有聊“${g}”的老师在开播` : '现在没有老师开播，过会儿再来看看');
    } }, g))));
  }

  async function plaza() {
    let d = await api('/plaza'), tab = store.get('pzTab') || 'on', seen = '', find = '', sort = '', skill = '', state = '';
    const tabs = h('div.pz-tabs', { role: 'tablist' }), top = h('div'), list = h('div'), mine = h('div'), ask = askTab();
    const input = h('input', { type: 'search', 'aria-label': '找老师', placeholder: '找老师', maxlength: 12, oninput: () => { find = input.value.trim(); paint(); } }), search = h('label.pz-find', null, Art.icon('search'), input);
    const choose = (label, options, set) => { const el = h('select', { 'aria-label': label, onchange: () => { set(el.value); paint(); } }, options.map(([v, n]) => h('option', { value: v }, n))); return el; };
    const bar = h('div.pz-bar', null, choose('排序', [['', '综合排序'], ['fans', '关注最多'], ['mics', '连麦最多']], (v) => { sort = v; }), choose('技能', [['', '全部技能'], ...d.tags.map((g) => [g, g])], (v) => { skill = v; }), choose('状态', [['', '全部状态'], ['live', '正在开播'], ['free', '麦上空着'], ['mine', '我关注的']], (v) => { state = v; }));
    const quick = h('div.pz-quick'), star = h('div.pz-star');
    const pickTab = (k) => { tab = k; store.set('pzTab', k); paint(); };
    function paint() {
      const all = everyone(d), key = JSON.stringify([tab, find, sort, skill, state, all.map((t) => ({ ...t, secs: 0 })), d.mine]);
      if (key === seen) return;
      seen = key;
      tabs.replaceChildren(...[['one', '1v1'], ['on', '在线'], ['ask', '问答']].map(([k, name]) => h('button', { type: 'button', role: 'tab', 'aria-selected': k === tab || (k === 'on' && tab === 'rank') ? 'true' : 'false', onclick: () => pickTab(k) }, name)));
      search.hidden = tab === 'ask' || tab === 'rank';
      mine.replaceChildren(...(d.mine ? [h('a.pz-mine', { href: '#/room/' + d.mine }, '你正在开播，点这里回到房间')] : []));
      if (tab === 'ask') { top.replaceChildren(); list.replaceChildren(ask); return; }
      const byFans = all.filter((t) => t.fans || t.mics).sort((a, b) => b.fans - a.fans || b.mics - a.mics), mostMics = byFans.length ? byFans.reduce((a, b) => (b.mics > a.mics ? b : a)) : null;
      if (tab === 'rank') {
        top.replaceChildren(h('div.pz-bk', null, h('button', { type: 'button', onclick: () => pickTab('on') }, '‹ 在线'), h('h2', null, '在线榜单')));
        list.replaceChildren(h('ol.pz-rank', null, byFans.map((t) => h('li', null, h('button', { type: 'button', onclick: () => enter(t, load) }, pic(t), h('span', null, h('strong', null, t.nick), h('small', null, t.title)), h('small', null, `${t.fans} 人关注`, h('br'), `连过 ${t.mics} 次`))))), h('p.muted', null, '按关注人数排，都是真实的数。'));
        return;
      }
      if (!top.contains(bar)) top.replaceChildren(quick, star, bar);
      quick.hidden = tab !== 'on';
      quick.replaceChildren(
        h('button.a', { type: 'button', onclick: () => match(all) }, h('strong', null, '快速匹配'), h('small', null, '找契合老师 ›'), Icons.tile('pair')),
        h('button.b', { type: 'button', onclick: () => pickTab('ask') }, h('strong', null, '快速解读'), h('small', null, 'Go ›'), Icons.tile('tarot3')));
      const podium = byFans.length ? byFans.slice(0, 3) : all.slice(0, 3);
      const rankLabels = ['人气 top1', '连麦 top2', '新晋 top3'];
      star.hidden = tab !== 'on' || !podium.length;
      star.replaceChildren(
        h('h2', null, '在线榜单', h('button', { type: 'button', onclick: () => pickTab('rank') }, '更多上榜 ›')),
        h('div.pz-podium', null, podium.map((t, i) => h('button', { type: 'button', 'data-r': i, onclick: () => enter(t, load) },
          pic(t),
          h('em.pz-rank-tag', { 'data-r': i }, t.demo ? `示例 · ${i + 1}` : rankLabels[i] || `top${i + 1}`),
          h('span.pz-rib', { 'data-r': i }, t.nick)))));
      let show = all.filter((t) => (!find || [t.nick, t.title, t.topic || '', ...t.tags].join(' ').includes(find)) && (!skill || t.tags.includes(skill)) && (!state || (state === 'live' ? t.id : state === 'free' ? t.id && !t.busy : t.followed)));
      if (sort) show = [...show].sort((a, b) => b[sort] - a[sort]);
      list.replaceChildren(show.length ? h(tab === 'one' ? 'div.pz-rows' : 'div.pz-grid', null, show.map((t) => (tab === 'one' ? row(t, load) : card(t, load)))) : h('div.pz-none', null, h('p', null, all.length ? '没有符合的老师，换个条件看看。' : '现在没有老师开播，过会儿再来看看。'), !all.length && x.info().meet && !isAdmin() ? h('a.button', { href: '#/meet' }, '先登记预约') : null));
    }
    async function load() { d = await api('/plaza'); paint(); }
    paint();
    const el = h('div.pz', null, h('h1.pz-h1', null, '连麦广场'), h('div.pz-head', null, tabs, search), mine, top, list, silent(), isAdmin() ? null : h('p.pz-foot', null, h('a', { href: '#/host' }, '我是老师，我要开播')));
    const again = () => setTimeout(async () => { if (!el.isConnected) return; if (!document.hidden) { try { await load(); } catch (_) { /* 下次再试 */ } } again(); }, 8000);
    again();
    return el;
  }

  // ---------- 当老师 ----------
  async function host() {
    const { host: me, live, tags } = await api('/plaza/host'), v = me || {};
    // 照片先在手机上裁小再传
    const shrink = async (file) => {
      let img;
      try { img = await createImageBitmap(file); } catch (_) { throw new Error('这张照片打不开，请换一张 JPG 或 PNG'); }
      const c = h('canvas', { width: 480, height: 600 }), k = Math.max(480 / img.width, 600 / img.height);
      c.getContext('2d').drawImage(img, (480 - img.width * k) / 2, (600 - img.height * k) / 3, img.width * k, img.height * k);
      for (const q of [0.84, 0.7, 0.5]) { const s = c.toDataURL('image/jpeg', q).split(',')[1]; if (s.length < 320000) return s; }
      throw new Error('这张照片太大，请换一张');
    };
    const photo = field(`照片（本人，${v.photo === 'ok' ? '已经在用，换了要重新审核' : v.photo === 'wait' ? '等管理员审核' : '可以不传，审核后显示'}）`, h('input', { type: 'file', name: 'photo', accept: 'image/*' }));
    const skills = h('fieldset.pz-pick', null, h('legend', null, '擅长什么（最多选 4 个）'), tags.map((t) => h('label', null, h('input', { type: 'checkbox', name: 'tags', value: t, checked: (v.tags || []).includes(t) }), h('span', null, t))));
    const head = [back('plaza', '连麦广场'), h('p.eyebrow', null, 'FOR READERS'), h('h1', null, '老师开播')];
    const fields = [field('一句话介绍', h('input', { name: 'title', maxlength: 24, required: true, value: v.title || '', placeholder: '例如 看感情和相处' })), field('详细介绍（所有人能看到）', h('textarea', { name: 'intro', maxlength: 200, required: true, value: v.intro || '' })), skills, photo];
    const send = async (f) => { const file = f.get('photo'), pic64 = file && file.size ? await shrink(file) : ''; await api('/plaza/host', { title: f.get('title'), intro: f.get('intro'), about: f.get('about') || '', tags: f.getAll('tags') }); if (pic64) await api('/plaza/photo', { photo: pic64 }); };
    if (me && me.state === 'pending') return h('div.narrow', null, head, h('div.card', null, h('p.name', null, '申请已提交，等管理员审核'), h('p.muted', null, '通过后，回到这里就能开播。')));
    if (me && me.state === 'off') return h('div.narrow', null, head, h('div.card', null, h('p', null, '你的老师身份已停用，有疑问请联系管理员。')));
    if (me && me.state === 'ok') return h('div.narrow', null, head, live ? h('p', null, h('a.button.main', { href: '#/room/' + live }, '你正在开播，回到房间')) : h('div.card.form-card', null, silent(),
      form([field('今天聊什么', h('input', { name: 'topic', maxlength: 30, required: true, autocomplete: 'off', placeholder: '例如 换工作前，先聊聊你在怕什么' })), field('房间公告（可以不写）', h('textarea', { name: 'notice', maxlength: 100, placeholder: '例如 看感情和工作，想聊的点“公开连麦”' })),
        h('p.muted', null, '开播后所有人都能进来听。用手机的话，请保持屏幕亮着，切到后台声音可能会断。')], '开播', async (f) => {
        if (voiceOn()) await Voice.check();
        const { id } = await api('/plaza/open', { topic: f.get('topic'), notice: f.get('notice') });
        go('room/' + id);
      })),
      h('details.gap', null, h('summary', null, '改我的介绍'), h('div', null, form(fields, '保存', async (f) => { await send(f); toast('已保存'); x.route(); }))));
    return h('div.narrow', null, head, me ? h('div.card', null, h('p.name', null, '上次申请没有通过'), h('p', null, me.note), h('p.muted', null, '改好后可以重新提交。')) : null,
      h('div.card.form-card', null, form([fields, field('你的经历和联系方式（只有管理员能看到）', h('textarea', { name: 'about', maxlength: 300, required: true, value: v.about || '' })),
        h('p.muted', null, '开播时不吓人、不保证结果、不劝人花钱改运，不给看病、打官司和投资的结论，也不私下收费。')], '提交申请', async (f) => { await send(f); toast('已提交'); x.route(); })));
  }

  // 房间背景，每位老师固定一种：0 紫色星云、月亮和牌，1 深蓝和星盘，2 蓝色海天。都是画出来的
  function sky(kind) {
    const spot = (r, deg) => { const t = deg * Math.PI / 180; return `${(188 + r * Math.cos(t)).toFixed(1)} ${(390 + r * Math.sin(t)).toFixed(1)}`; };
    const all = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
    const stars = `<g fill="#fff">${all(80, (i) => `<circle cx="${(i * 137.5) % 375}" cy="${(i * i * 23.7 + i * 61) % (kind === 2 ? 480 : 812)}" r="${(0.5 + (i % 4) * 0.3).toFixed(1)}" opacity="${(0.25 + (i % 5) * 0.14).toFixed(2)}"/>`)}</g>`;
    const wheel = (color, power) => `<g class="turn" opacity="${power}"><g fill="none" stroke="${color}" stroke-width=".9"><circle cx="188" cy="390" r="92" stroke-width="1.800"/><circle cx="188" cy="390" r="96"/><circle cx="188" cy="390" r="122"/>${all(72, (i) => `<path d="M${spot(i % 6 ? 118 : 114, i * 5)}L${spot(122, i * 5)}"/>`)}${all(12, (i) => `<path d="M${spot(96, i * 30)}L${spot(114, i * 30)}"/>`)}</g><g fill="${color}" font-size="11">${all(12, (i) => { const [a, b] = spot(105, i * 30 + 15).split(' '); return `<text x="${a}" y="${b}" text-anchor="middle" dominant-baseline="central">${String.fromCodePoint(0x2648 + i)}\uFE0E</text>`; })}</g></g>`;
    const tarot = (x0, y0, turn) => `<g transform="translate(${x0} ${y0}) rotate(${turn})"><rect x="-37" y="-58" width="74" height="116" rx="7" fill="#3a2a8c" stroke="#8d7be8" stroke-width="1.500"/><rect x="-31" y="-52" width="62" height="104" rx="4" fill="none" stroke="#7466d8"/><path d="M0-30 6-6 26 0 6 6 0 30-6 6-26 0-6-6Z" fill="#5a7fd6"/><circle r="17" fill="none" stroke="#7466d8"/></g>`;
    const cloud = (x0, y0, k, color, power) => `<g transform="translate(${x0} ${y0}) scale(${k})" fill="${color}" opacity="${power}"><circle r="34"/><circle cx="42" cy="10" r="27"/><circle cx="-40" cy="13" r="25"/><circle cx="78" cy="22" r="17"/><rect x="-66" y="12" width="162" height="60" rx="26"/></g>`;
    const art = [
      () => `<circle cx="205" cy="375" r="100" fill="url(#lvm)"/>${wheel('#a99bff', 0.35)}<g opacity=".72">${tarot(136, 372, -28)}${tarot(212, 366, 14)}</g><circle cx="205" cy="840" r="150" fill="url(#lvm)" opacity=".7"/>`,
      () => wheel('#d9c79a', 0.42) + '<circle cx="188" cy="840" r="170" fill="url(#lvm)" opacity=".45"/>',
      () => all(9, (i) => `<path d="M${(i * 71) % 260 - 40} ${330 + i * 30}q34-9 68 0t68 0 68 0" fill="none" stroke="#fff" stroke-width="1.200" opacity="${(0.1 + (i % 3) * 0.05).toFixed(2)}"/>`) + cloud(330, 110, 0.8, '#cfe6ff', 0.32) + cloud(320, 610, 1.5, '#9fd0ff', 0.28) + cloud(50, 690, 1.6, '#8fa6f5', 0.4) + cloud(250, 760, 2, '#7d8df0', 0.45),
    ][kind]();
    const el = h('div.lv-sky', { 'aria-hidden': 'true' });
    el.innerHTML = `<svg viewBox="0 0 375 812" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="lvm" cx=".4" cy=".25" r=".85"><stop offset="0" stop-color="#8f7df0" stop-opacity=".6"/><stop offset="1" stop-color="#3b2f9a" stop-opacity=".25"/></radialGradient></defs>${stars}${art}</svg>`;
    return el;
  }

  // ---------- 房间 ----------
  async function room(id) {
    if (now && now.id === id && now.small) return now.open();
    const at = `/plaza/room/${id}`;
    let d = await api(at + '/poll', {}), sound = '', muted = false, busy = false, lamp = null, ended = false;
    if (voiceOn()) await x.loadScript('/voice.js');
    const role = d.my.role, manager = role !== 'user', drawn = new Map();
    const box = (name) => h('div.' + name), me2 = () => ({ ...d, mine: role === 'host' });
    const top = box('lv-top'), note = box('lv-price'), stage = box('lv-mic'), bar = box('lv-sound'), mine = box('lv-turn'), line = box('lv-line'), came = h('div.lv-came', { 'aria-hidden': 'true' }), log = h('div.lv-log', { role: 'log', 'aria-label': '公屏' }), kit = box('lv-kit'), gap = box('lv-gap'), acts = box('lv-acts');
    const el = h('div.lv', { 'data-sky': d.host % 3 }, h('h1.sr', null, `${d.nick}的房间：${d.topic}`), sky(d.host % 3), top, note, stage, bar, mine, line, gap, came, kit, log);
    const put = (node, key, kids) => { const k = JSON.stringify(key); if (drawn.get(node) === k) return; drawn.set(node, k); node.replaceChildren(...[kids()].flat(Infinity).filter(Boolean)); };
    const manage = async (act, more = {}) => { await api(at + '/manage', { act, ...more }); await tick(); };
    const speaking = () => d.my.role === 'host' || d.my.state === 'on';
    const want = () => (speaking() ? 'speak' : 'listen') + d.my.line;      // 换身份或进出私人专线，都要重新接声音
    const shut = async (stay) => {
      if (role === 'host') { if (!confirm('下播后，房间和公屏会马上删掉，确定吗？')) return; await manage('close'); }
      else if (d.my.state && !confirm(d.my.state === 'on' ? '离开就会下麦，确定吗？' : '离开就要重新排麦，确定吗？')) return;
      if (stay === true) { if (now === me) exit(role === 'host'); return; }      // 从收起的小条离开，留在当前页面
      go('plaza');
    };

    // 声音：身份变了（上麦、下麦）就重新接一次
    let soundText = '', soundBad = false;
    const say = (t, bad = false) => { soundText = t; soundBad = bad; drawSound(); };
    async function connect() {
      const aim = want(), talk = speaking();
      if (!voiceOn() || busy || ended) return;
      busy = true;
      sound = aim;
      muted = false;
      say('正在接通声音…');
      try {
        await Voice.join(() => api(at + '/voice', {}), { blocked: () => say('浏览器没有自动放出声音', true), state: say });
        if (sound === aim) { say(''); if (talk && navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { lamp = l; }, () => {}); }
      } catch (e) { say(e.message, true); }
      busy = false;
      if (!talk && lamp) { lamp.release(); lamp = null; }
      drawSound();
    }
    function drawSound() {
      const speak = speaking(), secret = d.mic && d.mic.private;
      const words = d.away ? '老师的网络不太稳，请稍等。' : secret && !d.my.line ? '老师正在私人连线，这段时间听不到声音，公屏还能聊。' : !voiceOn() ? '还没有填声网资料，现在没有声音。' : soundText || (d.my.line ? '私人专线已接通，只有你们两个人能听到。' : speak ? (muted ? '你已静音，别人听不到你。' : '声音已接通，房间里的人都能听到你。') : '');
      put(bar, [words, soundBad, speak, muted], () => [words ? h('p', { role: 'status' }, words) : null,
        voiceOn() && soundBad ? press('button', '接通声音', async () => { Voice.replay(); if (soundText !== '浏览器没有自动放出声音') await connect(); else say(''); }) : null,
        voiceOn() && speak && !soundText ? press('button', muted ? '取消静音' : '静音', async () => { muted = !muted; await Voice.mute(muted); drawSound(); }) : null]);
    }

    const report = (what, sayId, name) => dialog('举报' + (name ? `：${name}` : ''), form([what ? null : field('要举报谁', h('select', { name: 'what' }, role === 'host' ? null : h('option', { value: 'host' }, '老师'), d.mic && (manager || !d.mic.private) ? h('option', { value: 'mic' }, '上麦的人') : null)),
      field('发生了什么', h('textarea', { name: 'reason', maxlength: 200, required: true })), h('p.muted', null, '会把你写的和公屏最后 20 条发给管理员。没有录音，请写清楚对方说了什么。')], '提交', async (f, node) => {
      await api(at + '/report', { what: what || f.get('what'), say: sayId, reason: f.get('reason') });
      node.closest('dialog').close();
      toast('已提交，管理员会处理');
    }));
    const about = (s) => { const box = dialog(s.nick, h('p', null, s.text), h('div.share-bar', null,
      manager ? press('button', '删掉这句', async () => { await manage('erase', { say: s.id }); box.close(); }) : null,
      manager && !s.host ? press('button', '禁止发言', async () => { await manage('hush', { say: s.id }); box.close(); toast('这一场不能再发公屏了'); }) : null,
      manager && !s.host ? press('button', '请出房间', async () => { if (!confirm(`把 ${s.nick} 请出房间？这一场不能再进。`)) return; await manage('kick', { say: s.id }); box.close(); }) : null,
      role === 'admin' ? null : press('button', '举报', async () => { box.close(); report('say', s.id, s.nick); }))); };

    const order = () => dialog(`麦序 ${d.waiting}`, d.order.length ? h('ol.lv-order', null, d.order.map((n) => h('li', null, n))) : h('p', null, '现在没有人排麦。'), h('p.muted', null, '按先后顺序。选私人专线的人不显示称呼。'));
    async function others() {
      const rooms = (await api('/plaza')).rooms.filter((r) => r.id !== id);
      const box = h('dialog.lv-drawer', { 'aria-label': '更多老师', onclick: (e) => { if (e.target === box) box.close(); }, onclose: () => box.remove() }, h('div', null, h('p.t', null, h('strong', null, '更多老师'), h('button', { type: 'button', 'aria-label': '关闭', onclick: () => box.close() }, Art.icon('close'))),
        rooms.length ? h('div.pz', null, rooms.map((r) => card(r, tick))) : h('p', null, '现在只有这一个房间在开播。')));
      window.addEventListener('hashchange', () => box.remove(), { once: true });
      document.body.append(box);
      box.showModal();
    }
    // 上下划，换到另一个房间。老师、排着麦和在麦上的人不换
    let fromY = null;
    stage.ontouchstart = (e) => { fromY = e.touches[0].clientY; };
    stage.ontouchend = async (e) => {
      const move = fromY === null ? 0 : e.changedTouches[0].clientY - fromY;
      fromY = null;
      if (Math.abs(move) < 70 || role === 'host' || d.my.state) return;
      try { const all = (await api('/plaza')).rooms, i = all.findIndex((r) => r.id === id); if (all.length < 2) return toast('现在只有这一个房间在开播'); go('room/' + all[(i + (move < 0 ? 1 : all.length - 1)) % all.length].id); } catch (_) { /* 换不了就留在这里 */ }
    };
    function draw() {
      const m = d.my, on = d.mic, left = on ? Math.max(1, Math.ceil(on.left / 60)) : 0;
      put(top, [d.nick, d.photo, d.here, d.followed, d.people], () => [
        h('div.lv-pill', null, h('button.lv-host', { type: 'button', onclick: () => profile(me2(), tick, (shutIt) => h('div.share-bar', null,
          press('button', '分享房间', async () => { try { await navigator.clipboard.writeText(location.href); toast('房间地址已复制'); } catch (_) { toast('复制不了，请直接复制浏览器里的地址'); } }),
          role === 'admin' ? null : press('button', '举报', async () => { shutIt(); complain(); }))) }, pic(d), h('span', null, h('strong', null, d.nick), h('small', null, `${d.here} 人在听`))),
          manager ? null : press('button.lv-follow' + (d.followed ? '.done' : ''), d.followed ? '已关注' : '关注', async () => { if (await follow(d, !d.followed)) await tick(); })),
        h('span.lv-people', { 'aria-hidden': 'true' }, d.people.slice(0, 2).map((n) => pic({ nick: n }))),
        h('button.lv-x', { type: 'button', 'aria-label': '收起房间，先看别的', onclick: () => { me.small = true; mini(); go('plaza'); } }, Art.icon('shrink')),
        press('button.lv-x', Art.icon('close'), () => shut())]);
      top.lastChild.setAttribute('aria-label', role === 'host' ? '下播' : '离开房间');
      put(note, [], () => [x.info().talk ? h('p', null, '公开 ', h('b', null, price(false)), ' 私人 ', h('b', null, price(true)), ' 点/分钟', h('em', null, '模拟')) : h('p', null, '公开：', h('b', null, '免费'), h('i'), '私人：', h('b', null, '免费')), press('button.lv-more', '更多在线 ›', others)]);
      const canAsk = !manager && !m.state;
      put(stage, [d.nick, d.photo, on && [on.nick, on.private, left], d.waiting, canAsk, m.state, m.place, d.fans, d.mics, d.days], () => [
        h('button.lv-count', { type: 'button', onclick: order }, `麦序 ${d.waiting}`),
        h('div.lv-seat', null, h('span.lv-face' + (on ? '.on' : ''), { 'data-seat': 'host' }, pic(d)), h('strong', null, d.nick)),
        h('div.lv-mid', null, h('span.lv-wave', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('i')),
          h('small', null, m.state === 'waiting' ? `你排在第 ${m.place} 位` : m.state === 'invited' ? '轮到你了' : on ? `${on.nick === '私人专线' ? '' : on.nick + ' · '}剩 ${left} 分钟` : '')),
        on ? h('div.lv-seat', null, h('span.lv-face.on', { 'data-seat': 'mic' }, pic({ nick: on.nick })), h('strong.lv-live', null, on.private ? '私人连线中' : '公开连麦中'))
          : h('div.lv-seat', null, canAsk ? h('button.lv-face.empty', { type: 'button', 'data-seat': 'mic', 'aria-label': '公开连麦', onclick: () => ask(false) }, Art.icon('mic')) : h('span.lv-face.empty', { 'data-seat': 'mic' }, Art.icon('mic')), h('strong', null, '连麦解惑')),
        h('p.lv-stat', null, h('span', null, '关注 ', h('b', null, d.fans), ' 人'), h('i'), h('span', null, '连麦 ', h('b', null, d.mics), ' 次'), h('i'), h('span', null, '入驻 ', h('b', null, d.days), ' 天'))]);
      put(gap, [d.topic, span(d.secs)], () => [h('p', null, d.topic), h('small', null, `已开播 ${span(d.secs)}`)]);
      drawSound();
      const off = (cls, label) => press('button' + cls, label, async () => { await api(at + '/off', {}); await tick(); });
      put(mine, [m.state, m.private, on && on.low && left, m.talk && m.talk.minutes], () => {
        const used = x.info().talk && m.talk ? h('small', null, m.talk.minutes ? `已计 ${m.talk.minutes} 分钟（模拟）` : `不满 ${x.info().talk.freeSeconds} 秒不扣（模拟）`) : null;
        if (m.state === 'on' && on && on.low) return h('div.lv-low', { role: 'alert' }, h('p', null, `余额快用完了，还能聊约 ${left} 分钟，到时会自动下麦。`, used), press('button', '充值（模拟）', () => pay('充值（模拟）', tick)));
        if (m.state === 'on') return h('p', null, m.private ? '你在私人专线里，只有老师能听到你。' : '你在麦上，房间里的人都能听到。不要说别人的姓名、电话和住址。', used);
        if (role === 'host' && on && on.low) return h('p', null, `对方的时间快用完了，大约还剩 ${left} 分钟。请慢慢收尾，不要催对方充值。`);
        if (m.state !== 'invited') return null;
        if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(300);
        return h('div.lv-call', { role: 'alert' }, h('strong', null, '轮到你了'), h('p', null, (m.private ? '这是私人专线，只有老师能听到你。' : '上麦后，房间里的人都能听到你。') + '请在 45 秒内上麦。'),
          h('div', null, off('', '不上了'), press('button.lv-go', '上麦', async () => { if (m.can && !m.can[+m.private]) return pay('余额不够，请先充值（模拟）', tick); if (voiceOn()) await Voice.check(); await api(at + '/accept', {}); await tick(); })));
      });
      acts.classList.toggle('float', canAsk);
      put(acts, [m.role, m.state, !!on], () => {
        if (manager) return [on ? press('button', '请下麦', async () => { await manage('down'); }) : null, press('button.red', role === 'host' ? '下播' : '关房间', role === 'host' ? shut : async () => { if (confirm('确定关掉这个房间吗？')) { await manage('close'); go('plaza'); } })];
        if (m.state === 'on') return off('.red', '下麦');
        if (m.state) return off('', '不排了');
        return [press('button.lv-priv', [h('b', null, '1V1'), h('span', null, '私人专线')], async () => ask(true)), press('button.lv-open', [Art.icon('phone'), h('span', null, '公开连麦')], async () => ask(false))];
      });
      if (manager) put(line, (d.line || []).map((q) => [q.id, q.state, span(q.secs)]), () => (d.line || []).map((q) => h('div.lv-q', null,
        h('p', null, h('strong', null, q.nick), h('em' + (q.private ? '.priv' : ''), null, q.private ? '私人' : '公开'), h('small', null, { waiting: '等了 ' + span(q.secs), invited: '等对方上麦', on: '在麦上' }[q.state])), h('p', null, q.ask, q.tool ? h('small', null, ` 带来：${q.tool}`) : null),
        h('div', null, role === 'host' && q.state === 'waiting' ? press('button.lv-go', '请上麦', async () => { await manage('invite', { line: q.id }); }) : null,
          role === 'host' && q.look ? press('button', '看结果', async () => { await x.loadScript('/scenes.js'); const r = await api(`${at}/look/${q.id}`); dialog(`${q.nick}带来的结果`, h('div.look', null, body(r.tool, r.view, false))); }) : null,
          q.state === 'waiting' ? press('button', '移出', async () => { await manage('skip', { line: q.id }); }) : null,
          press('button', '请出', async () => { if (confirm(`把 ${q.nick} 请出房间？这一场不能再进。`)) await manage('kick', { line: q.id }); })))));
      put(came, [d.came], () => (d.came ? h('span', null, `${d.came} 进入房间`) : null));
      const low = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
      put(log, d.says.map((s) => s.id), () => [h('p.lv-say', null, h('b', null, '公告：'), '聊的是传统文化里的说法，不预测未来，也不能代替医生和律师。不要留电话、微信，不要私下转账。管理员可能会进来听公开连麦。', role === 'admin' ? null : h('button.lv-rep', { type: 'button', onclick: () => complain() }, '遇到问题，点这里举报')),
        h('p.lv-say', null, h('b', null, '公告：'), `${d.nick}：${d.notice || d.topic}`), d.says.map((s) => h('button.lv-say' + (s.host ? '.host' : ''), { type: 'button', disabled: s.me && !manager, onclick: () => about(s) }, h('b', null, s.nick + (s.host ? '（老师）' : '') + '：'), s.text))]);
      if (low) log.scrollTop = log.scrollHeight;
      input.disabled = d.my.hushed;
      input.placeholder = d.my.hushed ? '你被禁言了' : '说点什么';
    }

    // 房间里直接用的小工具：结果先自己看，再决定发公屏还是带去排麦
    async function shoot(r, name, question) {
      await x.loadScript('/scenes.js');
      const words = r.tool === 'dice' ? `掷出：${r.view.dice.map((v) => v.name).join(' · ')}` : r.tool === 'tarot3' ? `抽到：${r.view.cards.map((v) => v.name).join(' · ')}` : '';
      const box = dialog(name, h('div.look', null, body(r.tool, r.view, false)),
        words ? press('button', '发到公屏', async () => { await api(at + '/say', { text: words }); box.close(); await tick(); }) : null,
        !manager && !d.my.state ? press('button.main', '带着这份去连麦', async () => { store.set('mic', { tool: r.tool, facts: r.facts, seal: r.seal, name, question }); box.close(); ask(false); }) : null);
    }
    const complain = () => { if (role === 'host' && !d.mic) return toast('点公屏上的那句话，就能举报或管理'); report(); };
    // 弹窗上方的画：三颗骰子，或者三张牌背
    const showy = (key) => h('div.lv-art', { 'aria-hidden': 'true', 'data-k': key }, key === 'dice' ? ['♀\uFE0E', '♌\uFE0E', '7'].map((k) => Art.die({ kind: '', key: k, name: '' })) : [0, 1, 2].map(() => Art.back()));
    const play = (key, name, verb) => press('button', [Icons.tile(key), h('span', null, name)], async () => {
      const box = dialog(name, h('p.lv-step', null, `① 写下问题 — ② ${verb} — ③ 看结果`), form([h('textarea', { name: 'question', maxlength: 60, 'aria-label': '想问的事', placeholder: '写下你现在最想问的事，也可以不写' })], verb, async (f) => { const r = await api('/run/' + key, { question: f.get('question') }); box.close(); shoot(r, name, f.get('question')); }));
      box.prepend(showy(key));
    });
    const chart = (key, name) => press('button', [Icons.tile(key), h('span', null, name)], async () => {
      const [{ user }, pplRes] = await Promise.all([api('/me'), api('/people').catch(() => ({ people: [] }))]);
      const list = [];
      if (user && user.birth) list.push({ label: `${user.nick}（本人）`, birth: user.birth });
      (pplRes.people || []).forEach((p) => list.push({ label: p.name, birth: p.birth }));
      let picked = list[0] || null;
      const box = dialog('选择档案',
        h('div.lv-arch', null,
          h('a.button.lv-arch-add', { href: list.length ? '#/people' : '#/t/' + key, target: '_blank', rel: 'noopener' }, '＋ 添加档案'),
          list.length ? h('div.lv-arch-list', null, list.map((item, i) => {
            const btn = h('button.lv-arch-item' + (i === 0 ? '.on' : ''), { type: 'button', onclick: () => { picked = item; box.querySelectorAll('.lv-arch-item').forEach((n) => n.classList.remove('on')); btn.classList.add('on'); } },
              h('strong', null, item.label),
              h('small', null, item.birth.date + (item.birth.time ? ` ${item.birth.time}` : '')));
            return btn;
          })) : h('p.muted.center', null, '暂无档案，先去添加一份出生资料（新页面打开，不会离开房间）。'),
          list.length ? press('button.main', '用这个档案看' + name, async () => {
            if (!picked) return toast('请先选一个档案');
            box.close();
            shoot(await api('/run/' + key, picked.birth), name, '');
          }) : null));
    });
    const both = press('button', [Icons.tile('pair'), h('span', null, '合盘')], async () => { dialog('合盘', h('p', null, '合盘要填两个人的出生资料，会在新页面打开，你不会离开这个房间。里面有别人的资料，所以不会带给老师，看完可以自己说给老师听。'), h('a.button.main', { href: '#/t/pair', target: '_blank', rel: 'noopener' }, '去看合盘')); });
    kit.append(chart('natal', '星盘'), both, play('dice', '骰子', '掷骰子'), play('tarot3', '塔罗', '抽三张'), chart('bazi', '八字'));

    // 排麦：可以带上刚做的结果，只有老师看得到
    function ask(secret) {
      const can1 = d.my.can && d.my.can[+secret], cost = x.info().talk ? `每分钟 ${price(secret)} 点（模拟，不收钱），你现在够聊 ${can1} 分钟，每次最多 20 分钟。上麦不满 ${x.info().talk.freeSeconds} 秒不扣。` : '现在不收费。';
      if (d.my.can && !can1) return pay('余额不够，请先充值（模拟）', async () => { await tick(); if (d.my.can[+secret]) ask(secret); }).catch((e) => toast(e.message));
      const src = store.get('mic') || {}, can = src.tool && src.tool !== 'pair' && (src.seal || src.record), born = BIRTH.includes(src.tool);
      const box = dialog(secret ? '私人专线' : '公开连麦', h('p.muted', null, secret ? '只有你和老师能听到，没有变声。称呼不会出现在麦序里。' : '房间里的人都能听到你们聊。', cost),
        form([field('想聊什么（只有老师和管理员看得到）', h('input', { name: 'ask', maxlength: 60, required: true, autocomplete: 'off', value: (src.question || '').slice(0, 60) })),
          can ? check('bring', born ? `把我的${src.name}给老师看。我同意老师看到里面的出生资料，下麦后不能再打开` : `把刚才的${src.name}结果也给老师看`, false) : src.tool === 'pair' ? h('p.muted', null, '合盘里有别人的出生资料，不会带过去。') : null,
          check('agreed', secret ? '我知道对方是平台上的老师，说的是个人看法' : '我知道上麦后，房间里的人都能听到我说话', false)], '开始排麦', async (f) => {
          const got = await api(at + '/queue', { ask: f.get('ask'), agreed: !!f.get('agreed'), private: secret, ...(f.get('bring') ? { birthOk: born, ...(src.record ? { record: src.record } : { tool: src.tool, facts: src.facts, seal: src.seal }) } : {}) });
          box.close();
          if (got.care) { dialog('先照顾好自己', h('p.care', { role: 'alert' }, got.care)); return; }
          await tick();
        }));
    }

    const input = h('input', { name: 'text', maxlength: 100, required: true, autocomplete: 'off', 'aria-label': '公屏发言' }), err = h('p.lv-err', { role: 'alert' });
    el.append(err, h('div.lv-foot', null, h('form', { onsubmit: async (e) => {
      e.preventDefault();
      const words = input.value.trim();
      if (!words) return;
      err.textContent = '';
      try { const got = await api(at + '/say', { text: words }); input.value = ''; if (got.care) dialog('先照顾好自己', h('p.care', { role: 'alert' }, got.care)); log.scrollTop = log.scrollHeight; await tick(); } catch (e2) { err.textContent = e2.message; }
    } }, input, h('button', { type: 'submit' }, '发')), acts));

    function over(text) {
      const talk = d.my.talk;
      ended = true;
      if (talk) setTimeout(() => bill(talk.id), 60);
      if (me.small) { if (now === me) exit(true); toast(text); return; }
      exit(true);
      document.querySelectorAll('dialog').forEach((b) => b.remove());
      el.replaceChildren(h('div.lv-over', null, h('h2', null, '离开了房间'), h('p', null, text), h('a.button', { href: '#/plaza' }, '看看别的房间')));
    }
    let asking = null;
    function tick() { asking = asking || step().finally(() => { asking = null; }); return asking; }
    async function step() {
      if (ended) return;
      const talk = d.my.talk;
      try { d = await api(at + '/poll', {}); } catch (e) {
        if (e.status === 401) { const quiet = me.small; exit(true); return quiet ? null : go('login'); }
        if ([403, 410].includes(e.status)) return over(e.message);
        return say('网络不稳，正在重连…');
      }
      if (ended) return;
      if (soundText === '网络不稳，正在重连…') say('');
      if (talk && !d.my.talk) bill(talk.id);
      draw();
      if (me.small) mini();
      if (voiceOn() && window.Voice) {
        Voice.allow([HOST, ...(d.mic && !d.mic.me && d.mic.uid ? [d.mic.uid] : [])]);
        if (!busy && sound !== want()) connect();
      }
    }
    // 收起来的小条：换页面也不离开房间，轮到上麦时会变色提醒
    const chip = h('div.lv-mini', { role: 'status' });
    function mini() {
      const m = d.my, words = m.state === 'invited' ? '轮到你了，点这里上麦' : m.state === 'on' ? '你在麦上' : m.state === 'waiting' ? `你排在第 ${m.place} 位` : role === 'host' ? `你在开播 · ${d.waiting} 人排麦` : `${d.here} 人在听`;
      chip.classList.toggle('now', m.state === 'invited');
      put(chip, [d.nick, d.photo, words], () => [h('button', { type: 'button', 'aria-label': `回到${d.nick}的房间，${words}`, onclick: () => go('room/' + id) }, pic(d), h('span', null, h('strong', null, d.nick), h('small', null, words))), h('button.x', { type: 'button', 'aria-label': role === 'host' ? '下播' : '离开房间', onclick: () => shut(true).catch((e) => toast(e.message)) }, Art.icon('close'))]);
      if (!chip.isConnected) document.body.append(chip);
    }
    const open = () => {
      me.small = false;
      chip.remove();
      const secret = store.get('want') === 'private';
      store.set('want', null);
      setTimeout(() => { log.scrollTop = log.scrollHeight; if (secret && !manager && !d.my.state) ask(true); }, 50);
      return el;
    };
    const me = now = { id, small: false, open, held: () => role === 'host' || !!d.my.state, talk: () => d.my.talk, stop: () => { ended = true; chip.remove(); clearInterval(glow); if (lamp) lamp.release(); }, host: role === 'host' };
    const glow = setInterval(() => {
      if (!voiceOn() || !window.Voice) return;
      const lit = { host: role === 'host' ? Voice.mine() : Voice.level(HOST), mic: d.mic ? (d.mic.me ? Voice.mine() : Voice.level(d.mic.uid)) : 0 };
      el.querySelectorAll('[data-seat]').forEach((f) => f.classList.toggle('talk', lit[f.dataset.seat] > 0.05));
      el.classList.toggle('talking', lit.host > 0.05 || lit.mic > 0.05);
    }, 200);
    const loop = () => setTimeout(async () => { if (ended) return; if (!el.isConnected && !me.small) { if (now === me) exit(false); else me.stop(); return; } await tick(); loop(); }, 2500);
    draw();
    const direct = store.get('want') === 'private';
    store.set('want', null);
    setTimeout(() => { log.scrollTop = log.scrollHeight; if (!el.isConnected) return; tick(); if (direct && !manager && !d.my.state) ask(true); }, 50);
    loop();
    return el;
  }
  // 离开房间：停掉声音。keep 为真时不告诉后台（只是刷新，或者已经不在房间里了）
  function exit(keep) {
    const old = now;
    now = null;
    if (!old) return;
    old.stop();
    if (window.Voice) Voice.leave();
    if (keep) return;
    if (old.host) toast('你离开了房间，90 秒内没回来会自动下播');
    else { const talk = old.talk(); api(`/plaza/room/${old.id}/leave`, {}).then(() => { if (talk) bill(talk.id); }).catch(() => {}); }
  }

  // 换页面时：收起来的房间留着，别的情况就离开
  function moved(page, id) {
    if (!now) return;
    const same = page === 'room' && id === now.id;
    if (now.small && (same || page !== 'room')) return;
    exit(same);
  }

  // ---------- 后台 ----------
  function admin(d) {
    if (!d.on) return [h('h2', null, '连麦广场'), h('p.muted', null, '没有开放。')];
    const act = (label, what, id, ask) => press('button', label, async () => { if (ask && !confirm(ask)) return; await api('/admin/plaza', { act: what, id }); toast('已处理'); x.route(); });
    const shot = (t) => (t.photo ? h('img.pz-shot', { src: t.photo, alt: `${t.nick}的照片` }) : null);
    const wait = d.hosts.filter((t) => t.state === 'pending'), ok = d.hosts.filter((t) => t.state !== 'pending');
    return [h('h2', null, '连麦广场'), silent(),
      d.wallet ? h('div.card', null, h('p', null, `模拟充值 ${pts(d.wallet.topup)} 点，买了 ${d.wallet.packs} 个时长包，连麦共 ${d.wallet.used} 分钟`), h('p.muted', null, '全部是模拟的，没有真的收钱。只有合计，看不到谁充了多少。')) : null,
      d.reports.length ? [h('p.name', null, '等处理的举报'), d.reports.map((r) => h('div.card', null, h('p.row', null, h('span.name', null, `${r.nick}${r.account ? `（${r.account}）` : ''}`), tag({ host: '老师', mic: '上麦的人', say: '公屏' }[r.what], 'gold')),
        h('p', null, r.reason), h('p.muted', null, `房间：${r.room} · ${x.when(r.created)}`), r.says.length ? h('details', null, h('summary', null, '当时的公屏'), h('div', null, r.says.map(([n, t]) => h('p', null, h('b', null, n), ' ' + t)))) : null,
        h('div.share-bar', null, act('处理完了', 'handled', r.id), r.target ? act('禁止进广场', 'ban', r.target, `禁止 ${r.nick} 进连麦广场？是老师的话会马上下播。`) : null)))] : h('p.muted', null, `没有等处理的举报。举报最多留 ${d.keepDays} 天。`),
      wait.length ? [h('p.name', null, '等审核的老师'), wait.map((t) => h('div.card', null, h('p.row', null, h('span.name', null, t.nick), h('span.muted', null, `账号 ${t.account}`)), h('p', null, t.title), h('p', null, t.intro), t.tags ? h('p.muted', null, '擅长：' + t.tags.split(',').join('、')) : null, shot(t), h('p', null, h('span.muted', null, '经历和联系方式：'), t.about),
        h('div.share-bar', null, act('通过', 'approve', t.id), press('button', '不通过', async () => { const box = dialog('不通过的原因', form([field('对方会看到', h('input', { name: 'note', maxlength: 100, required: true }))], '提交', async (f) => { await api('/admin/plaza', { act: 'reject', id: t.id, note: f.get('note') }); box.close(); x.route(); })); }))))] : null,
      d.rooms.length ? [h('p.name', null, '正在开播'), d.rooms.map((r) => h('div.card', null, h('p.row', null, h('span.name', null, r.topic), h('span.muted', null, `${r.nick} · ${r.here} 人在听`)), h('a.button', { href: '#/room/' + r.id }, '进去看看')))] : h('p.muted', null, '现在没有人开播。'),
      ok.some((t) => t.photo) ? [h('p.name', null, '等审核的照片'), ok.filter((t) => t.photo).map((t) => h('div.card', null, h('p', null, `${t.nick}（${t.account}）`), shot(t), h('div.share-bar', null, act('照片可以用', 'photo_ok', t.id), act('不能用', 'photo_no', t.id))))] : null,
      ok.length ? h('details.gap', null, h('summary', null, `老师 ${ok.length} 位`), h('div', null, ok.map((t) => h('div.row', null, h('span', null, `${t.nick}（${t.account}）${t.state === 'off' ? ' · 已停用' : ''}`), t.state === 'ok' ? act('停用', 'off', t.id, `停用 ${t.nick}？正在开播的话会马上下播。`) : act('恢复', 'on', t.id))))) : null,
      d.bans.length ? h('details.gap', null, h('summary', null, `不能进广场的 ${d.bans.length} 人`), h('div', null, d.bans.map((b) => h('div.row', null, h('span', null, `${b.nick}（${b.account}）`), act('解除', 'unban', b.id))))) : null];
  }

  return { plaza, wallet, strip, near, rows, chat, dialog, host, room, admin, moved };
};
