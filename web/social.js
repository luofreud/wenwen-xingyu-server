'use strict';
// 发现、话题、帖子、消息、私聊、签到和星币、亲友档案、更多工具，和后台里的那一块。x 是 app.js 给的公用工具。
window.Social = (x) => {
  const { h, api, go, toast, press, form, field, check, tag, back, store, Art, dialog } = x;
  const user = () => x.info().user, isAdmin = () => !!(user() && user().role === 'admin'), hasCoins = () => !!x.info().talk && !isAdmin();
  const TILE = { heart: 'meihua', star: 'natal', love: 'pair', read: 'tarot3', work: 'bazi', later: 'book' };
  const ago = (s) => { const d = Math.max(0, Date.now() / 1000 - s); return d < 60 ? '刚刚' : d < 3600 ? `${Math.floor(d / 60)} 分钟前` : d < 86400 ? `${Math.floor(d / 3600)} 小时前` : d < 7 * 86400 ? `${Math.floor(d / 86400)} 天前` : x.when(s); };
  const need = (next) => { if (user()) return true; store.set('next', next); go('login'); return false; };
  const none = (...kids) => h('div.pz-none', null, kids);
  const icon = (name) => Art.icon(name);
  const who = (w) => (w === 'admin' ? tag('官方', 'gold') : w === 'host' ? tag('老师', 'gold') : null);
  const face = (name, key = 0) => h('span.sc-face', { 'data-c': key % 4, 'aria-hidden': 'true' }, [...name][0]);
  const seed = (s) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
  // 有 care 就在表单上方显示求助的话，返回 true
  function cared(got, at) {
    const old = document.querySelector('#view .care');
    if (old) old.remove();
    if (!got.care) return false;
    const box = h('p.care', { role: 'alert' }, got.care);
    at.before(box);
    box.scrollIntoView({ block: 'center' });
    return true;
  }
  const report = (kind, ref) => { const box = dialog('举报', form([field('发生了什么', h('textarea', { name: 'reason', maxlength: 200, required: true })), h('p.muted', null, kind === 'chat' ? '会把这段私聊最后 20 句留给管理员看，用来处理这件事。' : '会把这条内容留给管理员看。')], '提交', async (f) => { await api('/report', { kind, ref: String(ref), reason: f.get('reason') }); box.close(); toast('已收到，我们会尽快处理'); })); };

  // ---------- 帖子卡片 ----------
  const cover = (p, big) => h('div.sc-cover' + (big ? '.big' : ''), { 'data-c': seed(p.id) % 6, 'data-h': seed(p.id) % 3, 'aria-hidden': 'true' }, Icons.tile(TILE[p.board]));
  // 有图用第一张当封面；太长太扁的裁一点，点进去看全的
  const shot = (p) => h('div.sc-cover.pic', { style: `aspect-ratio: ${Math.min(1.5, Math.max(0.75, p.pics[0].w / p.pics[0].h))}` }, h('img', { src: p.pics[0].src, alt: '', loading: 'lazy' }), p.pics.length > 1 ? h('em', null, `${p.pics.length} 张`) : null);
  const gallery = (pics) => h('div.sc-pics' + (pics.length > 1 ? '.many' : ''), pics.length > 1 ? { role: 'group', 'aria-label': `${pics.length} 张图片，可以左右滑` } : null, pics.map((g, i) => { const alt = `图片 ${i + 1}，共 ${pics.length} 张`; return h('button', { type: 'button', 'aria-label': `放大${alt}`, onclick: () => dialog(alt, h('img.sc-whole', { src: g.src, alt })) }, h('img', { src: g.src, alt, width: g.w, height: g.h })); }));
  const postCard = (p) => h('a.sc-post', { href: '#/post/' + p.id }, p.pics.length ? shot(p) : cover(p), h('div', null, h('strong', null, p.title), p.wait ? tag('审核中') : null,
    h('p.sc-by', null, face(p.nick, seed(p.nick)), h('span', null, p.nick), who(p.who), h('small', null, icon('heart'), p.likes))));
  const quizCard = (k, done) => h('a.sc-post.quiz', { href: '#/quiz/' + k }, h('div.sc-cover', { 'data-c': seed(k) % 6, 'data-h': 1, 'aria-hidden': 'true' }, Icons.tile(Quiz[k].tile), done ? h('em', null, `参与 ${done} 人`) : null), h('div', null, h('strong', null, Quiz[k].name), h('p.sc-by', null, h('span', null, Quiz[k].say))));
  const flow = (cards) => { const a = h('div'), b = h('div'); cards.forEach((c, i) => (i % 2 ? b : a).append(c)); return h('div.sc-flow', null, a, b); };
  // 一页一页往下翻的帖子
  function postList(query, empty, mix = []) {
    const box = h('div');
    let list = [], page = 0;
    async function load() {
      const d = await api(`/posts?${query}&page=${page}`);
      list = list.concat(d.posts);
      page += 1;
      const cards = list.map(postCard);
      mix.forEach((c, i) => cards.splice(Math.min(cards.length, i * 3 + 1), 0, c));
      box.replaceChildren(cards.length ? flow(cards) : none(empty), d.more ? press('button', '再看一些', load) : '');
    }
    return load().then(() => box);
  }
  const writeButton = (board) => h('button.sc-pen', { type: 'button', 'aria-label': '发帖子', onclick: () => { store.set('post', { board }); if (need('write')) go('write'); } }, icon('pen'));
  const tabs = (label, list, at, pick) => h('div.pz-tabs', { role: 'tablist', 'aria-label': label }, list.map(([k, name]) => h('button', { type: 'button', role: 'tab', 'aria-selected': k === at ? 'true' : 'false', onclick: () => pick(k) }, name)));

  // ---------- 发现 ----------
  async function find() {
    await x.loadScript('/quiz.js');
    const bar = h('div'), box = h('div', { 'aria-live': 'polite' });
    let at = store.get('findTab') || 'top', turn = 0;
    const show = {
      top: async () => { const { done } = await api('/quiz'); return postList('sort=hot', '还没有帖子。', Object.keys(Quiz).slice(0, 4).map((k) => quizCard(k, done[k]))); },
      quiz: async () => { const { done } = await api('/quiz'); return flow(Object.keys(Quiz).map((k) => quizCard(k, done[k]))); },
      sign: async () => { const { signs } = await api('/luck'); return [h('p.muted', null, '按太阳星座说个大概。想看自己的，在首页填出生资料。'), h('div.sc-signs', null, signs.map(([name, days], i) => h('a', { href: '#/sign/' + i }, h('i', { 'aria-hidden': 'true' }, String.fromCodePoint(0x2648 + i) + '\uFE0E'), h('b', null, name), h('small', null, days))))]; },
      hear: () => x.near(0),
    };
    async function paint() {
      const mine = ++turn;
      bar.replaceChildren(tabs('看什么', [['top', '推荐'], ['quiz', '测试'], ['sign', '星座'], ['hear', '倾听']], at, (k) => { at = k; store.set('findTab', k); paint().catch((e) => toast(e.message)); }));
      const got = await show[at]();
      if (mine === turn) box.replaceChildren(...[got].flat());
    }
    await paint();
    return h('div.pz.sc', null, h('h1.pz-h1', null, '发现'), h('div.pz-head', null, bar, h('a.sc-all', { href: '#/topics' }, '话题')), box, writeButton(''));
  }
  async function sign(i) {
    const { luck: L } = await api('/luck?sign=' + (/^(\d|1[01])$/.test(i) ? i : 0)), t = L.days[0];
    return h('div.narrow', null, back('find', '发现'), h('h1', null, `${L.name}的今天`), h('p.lead', null, t.title),
      t.rows.map((r) => h('div.card', null, h('p.row', null, h('span.name', null, r.name), h('span.muted', { role: 'img', 'aria-label': `${r.stars} 星` }, '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars))), h('p', null, r.text))),
      h('div.card', null, h('p', null, h('b', null, '适合：'), t.good), h('p', null, h('b', null, '先放放：'), t.skip)),
      h('p.muted', null, '这是按太阳星座说的大概，不预测会发生什么。'), h('a.button.main', { href: '#/' }, '填出生资料，看我自己的'), x.info().plaza ? h('a.button', { href: '#/topic/star' }, '去星座日常聊聊') : null);
  }

  // ---------- 小测试 ----------
  // 预览用图片，不用画布：微信里不能直接下载，只能长按图片保存
  async function shareQuiz(q, title, text) {
    await x.loadScript('/share.js');
    const canvas = await Share.drawQuiz(q, title, text);
    dialog('别人会看到这些', h('div.share-preview.whole', null, h('img', { src: canvas.toDataURL('image/png'), alt: `分享图：${q.name}，结果是${title}。${text}` })), h('p.muted', null, '不带你的答案、称呼和账号。手机上也可以长按图片保存。'),
      h('div.share-bar', null, press('button.main', '保存图片', () => { Share.saveCard(canvas, q.short, ''); toast('已生成分享图'); }), press('button', '复制文字', async () => { await Share.copyText(`${q.name}：${title}`, '', { text }); toast('已复制'); })));
  }
  async function quiz(k) {
    await x.loadScript('/quiz.js');
    if (!Object.hasOwn(Quiz, k)) { go('find'); return h('div'); }
    const q = Quiz[k], box = h('div.narrow'), got = [];
    function draw() {
      const at = got.length;
      if (at < q.asks.length) {
        const [ask, answers] = q.asks[at];
        return box.replaceChildren(back('find', '发现'), h('h1', null, q.name), h('div.card.sc-quiz', null, h('p.muted', null, `第 ${at + 1} 题，共 ${q.asks.length} 题`), h('h2', null, ask), answers.map((_, i) => { const n = (i + at) % 4; return h('button', { type: 'button', onclick: () => { got.push(n); draw(); } }, answers[n]); })),
          at ? h('button.link', { type: 'button', onclick: () => { got.pop(); draw(); } }, '上一题') : h('p.muted', null, '选最像你的，不用想太久。答案只在你手机上，不会发给我们。'), q.note && !at ? h('p.wl-fake', null, q.note) : '');
      }
      if (at === q.asks.length) { got.push(-1); api('/quiz', { quiz: k }).catch(() => {}); }      // 只加一次“有人做过”
      const n = [0, 1, 2, 3].map((v) => got.filter((g) => g === v).length), [title, text, one] = q.ends[n.indexOf(Math.max(...n))];
      box.replaceChildren(back('find', '发现'), h('p.eyebrow', null, q.name), h('h1', null, title), h('div.card', null, h('p', null, text), h('p', null, h('b', null, '可以试试：'), one)), q.note ? h('p.wl-fake', null, q.note) : null, h('p.muted', null, '图个乐，帮你想想自己。人不止一种样子。'),
        press('button.main', '生成分享图', () => shareQuiz(q, title, text)),
        h('button', { type: 'button', onclick: () => { got.length = 0; draw(); } }, '再做一次'),
        x.info().plaza ? h('button', { type: 'button', onclick: () => { store.set('post', { board: q.board, title: `测出来是“${title}”，你呢` }); if (need('write')) go('write'); } }, '发到社区聊聊') : null);
      window.scrollTo(0, 0);
    }
    draw();
    return box;
  }

  // ---------- 话题 ----------
  async function topics() {
    const { boards } = await api('/boards');
    const list = h('div.sc-topics'), input = h('input', { type: 'search', placeholder: '搜话题', 'aria-label': '搜话题', maxlength: 12, oninput: () => draw() });
    const draw = () => { const w = input.value.trim(), show = boards.filter((b) => (b.name + b.say).includes(w)); list.replaceChildren(...(show.length ? show.map((b) => h('a', { href: '#/topic/' + b.key }, Icons.tile(TILE[b.key]), h('div', null, h('strong', null, b.name), h('p', null, b.say), h('small', null, `${b.posts} 篇帖子`)))) : [none('没有这个话题。')])); };
    draw();
    return h('div.pz.sc', null, back('find', '发现'), h('h1', null, '话题广场'), h('label.pz-find', null, icon('search'), input), list, writeButton(''));
  }
  async function topic(key) {
    const { boards } = await api('/boards'), b = boards.find((v) => v.key === key);
    if (!b) { go('topics'); return h('div'); }
    const bar = h('div'), box = h('div'), count = h('p'), fans = () => { count.textContent = `${b.posts} 篇帖子 · ${b.fans} 人关注`; };
    let at = 'hot';
    const follow = press('button', b.followed ? '已关注' : '＋ 关注', async () => { if (!need('topic/' + key)) return; await api('/boards/follow', { board: key, on: !b.followed }); b.followed = !b.followed; b.fans += b.followed ? 1 : -1; follow.textContent = b.followed ? '已关注' : '＋ 关注'; fans(); });
    async function paint() {
      bar.replaceChildren(tabs('排序', [['hot', '精选'], ['new', '最新']], at, (k) => { at = k; paint().catch((e) => toast(e.message)); }));
      const mine = at, got = await postList(`board=${key}&sort=${mine}`, '还没有人发，你来写第一篇。');
      if (mine === at) box.replaceChildren(got);
    }
    fans();
    await paint();
    return h('div.pz.sc', null, back('topics', '话题广场'), h('div.sc-head', { 'data-b': key }, Icons.tile(TILE[key]), h('div', null, h('h1', null, '#' + b.name), count), follow, h('p.say', null, b.say)), bar, box, writeButton(key));
  }
  const strip = async () => { const { boards } = await api('/boards'); return h('div.sc-strip', { tabindex: 0, role: 'group', 'aria-label': '话题' }, boards.map((b, i) => h('a', { href: '#/topic/' + b.key, 'data-c': i % 3 }, h('span', null, Icons.tile(TILE[b.key])), h('b', null, b.name), h('small', null, b.posts ? `${b.posts} 篇帖子` : '等你来写')))); };

  // ---------- 看帖、发帖 ----------
  async function post(id) {
    const { post: p, says, moreSays, totalSays } = await api('/posts/' + id);
    const like = press('button.sc-like', [icon('heart'), h('span', null, p.likes)], async () => { if (!need('post/' + id)) return; const d = await api(`/posts/${id}/like`, { on: !p.liked }); p.liked = !p.liked; like.setAttribute('aria-pressed', p.liked); like.lastChild.textContent = d.likes; });
    like.setAttribute('aria-pressed', p.liked);
    like.setAttribute('aria-label', '点赞');
    const kill = (say, text) => press('button.link', '删除', async () => { if (!confirm(text)) return; await api(`/posts/${id}/delete`, say ? { say } : {}); toast('已删除'); if (say) x.route(); else go('posts/mine'); });
    const renderSay = (s) => h('div' + (s.who === 'host' || s.who === 'admin' ? '.by-host' : ''), null, face(s.nick, seed(s.nick)), h('div', null, h('p.sc-by', null, h('span', null, s.nick), s.author ? tag('楼主') : null, who(s.who), h('small', null, ago(s.created))), h('p', null, s.text), s.canDelete ? kill(s.id, '删掉这条评论？') : null, user() && !s.mine && !isAdmin() ? h('button.link', { type: 'button', onclick: () => report('say', s.id) }, '举报') : null));
    const sayBox = h('div.sc-says', null, says.map(renderSay));
    let oldestId = says.length ? says[0].id : 0;
    const olderBtn = moreSays ? press('button.link', '查看更早的评论', async () => {
      const more = await api(`/posts/${id}?before=${oldestId}`);
      if (more.says.length) {
        oldestId = more.says[0].id;
        sayBox.prepend(...more.says.map(renderSay));
      }
      if (!more.moreSays) olderBtn.remove();
    }) : null;
    const ask = !p.wait && form([h('textarea', { name: 'text', maxlength: 200, required: true, 'aria-label': '评论', placeholder: '说说你的看法，对事不对人' })], '发评论', async (f, el) => { const got = await api(`/posts/${id}/say`, { text: f.get('text') }); if (cared(got, el)) return; toast(got.coins ? `已评论，得到 ${got.coins} 星币` : '已评论'); x.route(); });
    return h('div.narrow.sc', null, back('topic/' + p.board, p.boardName), p.pics.length ? gallery(p.pics) : cover(p, true), h('h1', null, p.title),
      h('p.sc-by.big', null, face(p.nick, seed(p.nick)), h('span', null, p.nick), who(p.who), h('small', null, ago(p.created))),
      p.wait ? h('p.wl-fake', null, h('b', null, '审核中'), '通过后大家才能看到。') : null, h('p.sc-body', null, p.body), p.toolName ? h('a.sc-tool', { href: '#/t/' + p.tool }, Icons.tile(p.tool), h('span', null, `看的是${p.toolName}`), h('small', null, '我也试试 ›')) : null,
      h('div.sc-acts', null, p.wait ? null : like, p.mine || isAdmin() ? kill(0, '删掉这篇帖子和下面的评论，找不回来，确定吗？') : user() ? h('button.link', { type: 'button', onclick: () => report('post', id) }, '举报') : null, p.host && !p.mine && !isAdmin() ? h('button.link', { type: 'button', onclick: () => x.chat(p) }, '私聊这位老师') : null),
      p.wait ? null : [h('h2', null, `评论 ${totalSays ?? says.length}`), says.length ? [olderBtn, sayBox] : h('p.muted', null, '还没有人评论。'),
        user() ? h('div.card.form-card', null, ask) : press('button.main', '登录后评论', async () => { need('post/' + id); })]);
  }
  // 图片先在手机上缩小，重画一遍也就去掉了拍摄地点；服务器还会再去一遍
  const PICS = 3;
  async function shrink(file) {
    const url = URL.createObjectURL(file), img = new Image();
    try {
      img.src = url;
      try { await img.decode(); } catch (_) { throw new Error('有一张图片打不开，请换成 JPG、PNG，或者截个图再传'); }
      let k = Math.min(1, 1080 / img.naturalWidth, 1920 / img.naturalHeight);
      for (const q of [0.82, 0.7, 0.6, 0.6, 0.5]) {
        const c = h('canvas', { width: Math.max(1, Math.round(img.naturalWidth * k)), height: Math.max(1, Math.round(img.naturalHeight * k)) }), ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';      // 透明的地方垫成白色
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const s = c.toDataURL('image/jpeg', q);
        if (s.length < 262000) return s;
        if (q <= 0.7) k *= 0.75;
      }
      throw new Error('有一张图片太大，请换一张');
    } finally { URL.revokeObjectURL(url); }
  }
  function picker(initial = []) {
    const list = initial.slice(0, PICS), row = h('div.sc-pick'), note = h('p.muted', { role: 'status' });
    let work = Promise.resolve();
    const say = () => { note.textContent = `最多 ${PICS} 张，已选 ${list.length} 张。图里请不要有别人的脸、名字、电话和聊天头像。`; };
    async function add(files) {
      let bad = '';
      note.textContent = '正在处理图片…';
      for (const file of files) { if (list.length >= PICS) { bad = `最多放 ${PICS} 张，多的没有加`; break; } try { list.push(await shrink(file)); } catch (e) { bad = e.message; } }
      draw();
      if (bad) toast(bad);
    }
    function draw() {
      say();
      row.replaceChildren(...list.map((src, i) => h('div', null, h('img', { src, alt: `第 ${i + 1} 张` }), h('button', { type: 'button', 'aria-label': `去掉第 ${i + 1} 张`, onclick: () => { list.splice(i, 1); draw(); } }, icon('close')))),
        list.length < PICS ? h('label', null, icon('plus'), h('span', null, '加图片'), h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: (e) => { const files = [...e.target.files]; e.target.value = ''; work = work.then(() => add(files)); } })) : '');
    }
    draw();
    return { el: h('div.sc-picks', { role: 'group', 'aria-label': '图片' }, h('p', null, '图片（可以不放）'), row, note), addDataUrl: (url) => { if (list.length < PICS) { list.push(url); draw(); } }, read: async () => { await work; return list.map((s) => s.split(',')[1]); } };
  }
  async function write() {
    const v = store.get('post') || {}, boards = x.info().boards, tool = v.tool && (v.tool === 'many' ? '一问多占' : (x.tool(v.tool) || {}).name);
    const initialPics = [];
    if (v.attachCard) {
      const last = store.get('last');
      if (last && last.tool === v.tool && last.view) {
        try {
          await x.loadScript('/share.js');
          const canvas = Share.drawCard(last.view.sides ? '双人合盘' : last.view.title, '', last.view, '');
          let url = canvas.toDataURL('image/jpeg', 0.82);
          if (url.length >= 262000) url = canvas.toDataURL('image/jpeg', 0.68);
          if (url.length < 262000) initialPics.push(url);
        } catch (_) { /* 生成失败时仍允许文字发帖 */ }
      }
    }
    const pics = picker(initialPics);
    return h('div.narrow.sc', null, back(v.board ? 'topic/' + v.board : 'find', '返回'), h('h1', null, '发帖子'), h('div.card.form-card', null, form([
      h('fieldset.chips', null, h('legend', null, '发到哪个话题'), boards.map((b, i) => h('label', null, h('input', { type: 'radio', name: 'board', value: b.key, checked: v.board ? b.key === v.board : !i }), h('span', null, b.name)))),
      field('标题', h('input', { name: 'title', maxlength: 30, required: true, autocomplete: 'off', value: v.title || '' })), field('正文', h('textarea.tall', { name: 'body', maxlength: 1000, required: true })), pics.el,
      tool ? check('withTool', `带上“${tool}”标签（不含出生资料）`, true) : null, isAdmin() ? null : check('anon', '匿名发，别人看不到我的称呼（管理员看得到）', false),
      h('p.muted', null, '请不要写别人的真名、电话和微信。审核通过后大家才能看到。老师发的文字直接显示，带图片的也要先审核。')], '发布', async (f, el) => {
      const got = await api('/posts', { board: f.get('board'), title: f.get('title'), body: f.get('body'), tool: f.get('withTool') ? v.tool : '', anon: !!f.get('anon'), pics: await pics.read() });
      if (cared(got, el)) return;
      store.set('post', null);
      toast(got.wait ? '已提交，等审核' : '已发布');
      go('post/' + got.id, true);
    })));
  }
  const LISTS = [['mine', '我发的', '还没有发过帖子。'], ['said', '我评论的', '还没有评论过。'], ['liked', '我赞过的', '还没有赞过。']];
  async function posts(key) {
    const one = LISTS.find((v) => v[0] === key) || LISTS[0];
    return h('div.pz.sc', null, back('me', '我的'), h('h1.pz-h1', null, '我的帖子'), tabs('哪一类', LISTS, one[0], (k) => go('posts/' + k)), await postList('who=' + one[0], one[2]), writeButton(''));
  }
  async function follows() {
    const [{ boards }, d] = await Promise.all([api('/boards'), api('/plaza')]), mine = boards.filter((b) => b.followed), hosts = [...d.rooms, ...d.away].filter((t) => t.followed);
    return h('div.pz.sc', null, back('me', '我的'), h('h1', null, '我的关注'), h('h2', null, '老师'), hosts.length ? x.rows(hosts, () => x.route()) : h('p.muted', null, '还没有关注老师。'),
      h('h2', null, '话题'), mine.length ? h('div.sc-topics', null, mine.map((b) => h('a', { href: '#/topic/' + b.key }, Icons.tile(TILE[b.key]), h('div', null, h('strong', null, b.name), h('p', null, b.say))))) : h('p.muted', null, '还没有关注话题。'));
  }

  // ---------- 消息和私聊 ----------
  async function msg() {
    const d = await api('/notices');
    x.unread();
    return h('div.narrow.sc', null, h('h1', null, '消息'), isAdmin() ? h('a.card.sc-msg', { href: '#/admin' }, h('span.sc-dot', null, icon('admin')), h('div', null, h('strong', null, '等处理的事'), h('p', null, '待审的帖子、老师申请和举报，都在后台'))) : null,
      d.chats.length ? h('section', { 'aria-label': '私聊' }, d.chats.map((c) => h('a.card.sc-msg', { href: '#/chat/' + c.id }, face(c.nick, seed(c.nick)), h('div', null, h('strong', null, c.nick, c.teacher ? tag('老师', 'gold') : null), h('p', null, c.words || '还没有说话')), h('small', null, ago(c.last), c.n ? h('b.sc-n', { 'aria-label': `${c.n} 条没看` }, c.n) : null)))) : null,
      h('h2', null, '提醒'), d.notices.length ? d.notices.map((n) => h('a.card.sc-msg', { href: '#/' + n.link }, h('span.sc-dot', null, icon('ring')), h('div', null, h('strong', null, n.text)), h('small', null, ago(n.created), n.fresh ? h('b.sc-n', { 'aria-label': '新的' }) : null))) : h('p.muted', null, isAdmin() ? '没有。' : '还没有。有人评论你的帖子，或者帖子审核好了，会在这里告诉你。'));
  }
  async function chat(id) {
    let d = await api('/chats/' + id), seen = '';
    const log = h('div.sc-log', { role: 'log', 'aria-label': '私聊' }), top = h('div'), foot = h('div.sc-send');
    const act = async (path, body, words) => { await api(`/chats/${id}/${path}`, body); toast(words); };
    const input = h('textarea', { name: 'text', maxlength: 300, required: true, rows: 1, 'aria-label': '想说的话', placeholder: '说点什么' });
    const sending = form([input], '发送', async (f, el) => { const got = await api('/chats/' + id, { text: f.get('text') }); if (cared(got, el)) return; el.reset(); await load(); });
    function paint() {
      const key = JSON.stringify([d.says, d.blocked, d.open, d.live]);
      if (key === seen) return;
      const end = !seen || innerHeight + scrollY > document.body.scrollHeight - 160;
      seen = key;
      top.replaceChildren(h('div.sc-chat-top', null, h('div', null, h('h1', null, d.nick), h('p.muted', null, d.asker ? (d.host.title || '') : '来找你私聊的人')),
        d.asker ? h('button.main', { type: 'button', disabled: !d.live, onclick: () => { store.set('want', 'private'); go('room/' + d.live); } }, d.live ? '通话咨询' : '老师没开播') : null));
      log.replaceChildren(h('p.muted.center', null, `只有你们两个人看得到。文字私聊免费，要是有人让你私下转账，请不要付。${d.keepDays} 天没有新消息会自动删掉。`), ...d.says.map((s) => h('div' + (s.me ? '.me' : ''), null, h('p', null, s.text), h('small', null, ago(s.created)))));
      foot.replaceChildren(d.blocked ? h('p.muted', null, d.blocked === 'me' ? '你停了这段私聊。' : '对方停了这段私聊。') : !d.open ? h('p.muted', null, '这位老师暂时不接私聊。') : sending);
      if (end) requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight));
    }
    async function load() { d = await api('/chats/' + id); paint(); }
    paint();
    x.unread();
    const more = h('details', null, h('summary', null, '举报、停止或删除'), h('div.share-bar', null, h('button', { type: 'button', onclick: () => report('chat', id) }, '举报'),
      d.blocked === 'other' ? null : press('button', d.blocked ? '恢复私聊' : '不再接收', async () => { await act('block', { on: !d.blocked }, d.blocked ? '已恢复' : '对方不能再发了'); x.route(); }),
      d.blocked === 'other' ? null : press('button', '删掉这段私聊', async () => { if (!confirm('两个人的消息都会删掉，找不回来，确定吗？')) return; await act('delete', {}, '已删掉'); go('msg'); })));
    const el = h('div.narrow.sc.sc-chat', null, back('msg', '消息'), top, more, log, foot);
    const again = () => setTimeout(async () => { if (!el.isConnected) return; if (!document.hidden) { try { await load(); } catch (_) { /* 下次再试 */ } } again(); }, 5000);
    again();
    return el;
  }

  // ---------- 签到和星币 ----------
  const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  async function coins() {
    let d = await api('/coins'), key = newKey();
    const el = h('div.narrow.sc'), r = d.rule;
    const step = (name, say, at, most) => h('div', null, h('div', null, h('b', null, name), h('small', null, say)), h('span', null, `${Math.min(at, most)}/${most}`));
    function draw() {
      const run = d.days % 7 || (d.days ? 7 : 0), full = d.signed ? run : d.days % 7;
      el.replaceChildren(back('me', '我的'), h('h1', null, '签到领星币'),
        h('div.sc-coin', null, h('p', null, h('b', null, d.n), ' 星币'), h('div.sc-week', { role: 'img', 'aria-label': `连着签到 ${d.days} 天` }, Array.from({ length: 7 }, (_, i) => h('span' + (i < full ? '.on' : ''), null, i < full ? icon('check') : `+${i === 6 ? r.sign + r.week : r.sign}`, h('small', null, `${i + 1} 天`)))),
          d.signed ? h('button.main', { type: 'button', disabled: true }, '今天签过了') : press('button.main', '签到', async () => { d = await api('/coins/sign', {}); toast(`得到 ${d.got} 星币`); draw(); })),
        h('h2', null, '参与任务'), h('div.card.sc-steps', null, step('评论帖子', `评论别人的帖子，写满 ${r.sayLong} 个字，每条 1 枚`, d.said, r.sayMost), step('连着评论 3 天', '另加 5 枚', d.sayDays % 7, 3), step('连着评论 7 天', '另加 15 枚，之后重新算', d.sayDays % 7 || (d.sayDays ? 7 : 0), 7), h('div', null, h('div', null, h('b', null, '发帖子'), h('small', null, `通过审核，每篇 ${r.post} 枚`)), h('a', { href: '#/write', onclick: () => store.set('post', null) }, '去写'))),
        h('p.muted', null, '一样的话重复发，不算。'),
        h('h2', null, '星币商城'), h('div.sc-shop', null, d.shop.map((s) => h('div', null, h('b', null, `${s.minutes} 分钟连麦`), h('small', null, '放进时长包（模拟）'), press('button', `${s.coins} 星币换`, async () => { if (!confirm(`用 ${s.coins} 星币换 ${s.minutes} 分钟（模拟）？`)) return; d = await api('/coins/shop', { item: s.key, key }); key = newKey(); toast('已放进时长包（模拟）'); draw(); })))),
        h('p.muted', null, `时长包里现在有 ${d.minutes} 分钟（模拟）。星币不能买，也不能换钱或转给别人。正式收费前，星币和时长会另行说明怎么处理。`),
        h('h2', null, '明细'), d.log.length ? h('div.card.wl-log', null, d.log.map((v) => h('p', null, h('span', null, v.what, h('small', null, ago(v.created))), h('b', null, `${v.n > 0 ? '+' : '−'}${Math.abs(v.n)}`)))) : h('p.muted', null, '还没有。'));
    }
    draw();
    return el;
  }

  // ---------- 亲友档案 ----------
  async function people() {
    const d = await api('/people');
    return h('div.narrow.sc', null, back('me', '我的'), h('h1', null, '亲友档案'), h('p.muted', null, '存下常看的人，做合盘时直接选。只有你自己看得到。'),
      d.people.map((p) => h('div.card.sc-msg', null, face(p.name, seed(p.name)), h('div', null, h('strong', null, p.name), h('p', null, x.bornText(p.birth))), press('button.link', '删除', async () => { if (!confirm(`删掉 ${p.name} 的档案？`)) return; await api(`/people/${p.id}/delete`, {}); toast('已删除'); x.route(); }))),
      h('div.card.form-card', null, h('h2', null, '添加'), form([field('称呼', h('input', { name: 'name', maxlength: 12, required: true, autocomplete: 'off' })), await x.birthFields(null), h('label.check', null, h('input', { type: 'checkbox', name: 'agreed', required: true }), h('span', null, '对方满 18 岁，也同意我存这些资料'))], '保存', async (f) => { await api('/people', { ...x.readBirth(f), name: f.get('name'), agreed: !!f.get('agreed') }); toast('已保存'); x.route(); })),
      h('p.muted', null, '不方便问生日？', h('a', { href: '#/duo' }, '发个链接，让 TA 自己填')));
  }

  // ---------- 更多工具 ----------
  const EXTRA = { '#/chart': ['星盘台', 'natal'], '#/year': ['2027 年运', 'daily'], '#/book': ['我的书', 'book'], '#/transits': ['三十天行运', 'natal'], '#/duo': ['双人关系', 'pair'], '#/walk': ['人生预演', 'walk'] };
  async function more() {
    await x.loadScript('/quiz.js');
    const MORE = [['推荐', ['pair', 'tarot3', 'dice', 'many', ...(x.info().ai ? ['#/walk'] : ['daily'])]], ['感情测评', Object.keys(Quiz).filter((k) => Quiz[k].board === 'love')], ['自己', Object.keys(Quiz).filter((k) => Quiz[k].board !== 'love')], ['解读', ['#/chart', 'natal', 'bigthree', 'bazi', 'ziwei', 'jyotish', '#/year', '#/book', '#/transits']], ['探索', ['liuyao', 'meihua', 'qimen', 'xiaoliu', 'tarot1', '#/duo', ...(x.info().ai ? ['daily'] : [])]]];
    const cell = (k) => { const [href, name, tile] = EXTRA[k] ? [k, ...EXTRA[k]] : Quiz[k] ? ['#/quiz/' + k, Quiz[k].short, Quiz[k].tile] : ['#/t/' + k, k === 'many' ? '一问多占' : x.tool(k).name, k]; return h('a', { href }, Icons.tile(tile), h('span', null, name)); };
    return h('div.pz.sc.sc-more-page', null,
      h('div.sc-more-top', null, h('a', { href: '#/', 'aria-label': '返回首页' }, '‹'), h('h1', null, '更多'), h('span')),
      MORE.map(([name, keys]) => h('section.sc-more', null, h('h2', null, name), h('div.gd.five', null, keys.map(cell)))));
  }

  // 首页右上角的加号浮层菜单
  function plus(anchor) {
    const old = document.querySelector('.sc-pop-mask');
    if (old) { old.remove(); return; }
    const close = () => mask.remove();
    const item = (href, name, ico, tone) => h('a', { href, onclick: () => { store.set('post', null); close(); } }, h('span.sc-pop-ico', { 'data-c': tone }, icon(ico)), h('b', null, name));
    const pop = h('div.sc-pop', { role: 'menu', 'aria-label': '快捷操作', onclick: (e) => e.stopPropagation() },
      item('#/duo', '邀请好友合盘', 'heart', 'rose'),
      item('#/people', '添加亲友档案', 'me', 'blue'),
      x.info().plaza ? item('#/write', '发帖子互动', 'pen', 'green') : null,
      !user() ? item('#/login', '登录 / 切换账号', 'spark', 'gold') : null);
    if (anchor) {
      const r = anchor.getBoundingClientRect();
      pop.style.top = `${Math.round(r.bottom + 8)}px`;
      pop.style.right = `${Math.max(12, Math.round(window.innerWidth - r.right))}px`;
    }
    const mask = h('div.sc-pop-mask', { onclick: close }, pop);
    window.addEventListener('hashchange', close, { once: true });
    document.body.append(mask);
  }

  // ---------- 我的 ----------
  function starAva() {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 60 60');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<defs><linearGradient id="mesta" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe780"/><stop offset="1" stop-color="#f7b73b"/></linearGradient></defs><circle cx="30" cy="30" r="30" fill="#f7efff"/><path d="M30 10l6.2 12.2 13.4 2-9.6 9.4 2.2 13.4L30 40.6 17.8 47l2.2-13.4-9.6-9.4 13.4-2z" fill="url(#mesta)" stroke="#ec9e24" stroke-width="1.4" stroke-linejoin="round"/><circle cx="25.2" cy="29" r="2" fill="#4a3a18"/><circle cx="34.8" cy="29" r="2" fill="#4a3a18"/><path d="M25.8 34.4q4.2 3.2 8.4 0" fill="none" stroke="#4a3a18" stroke-width="1.9" stroke-linecap="round"/>';
    return h('span.me-ava', null, svg);
  }
  async function me() {
    const u = user(), on = !!x.info().plaza, d = await api('/mine');
    const cell = (href, name, ico, onTap) => h('a', { href, onclick: () => { store.set('meet', null); store.set('post', null); if (onTap) onTap(); } }, h('span.sc-ico', null, icon(ico)), h('span', null, name));
    const num = (href, n, unit, name) => h('a', { href }, h('span.me-val', null, h('b', null, n), unit ? h('em', null, unit) : null), h('small', null, name));
    const orderTile = (href, name, ico, tone, onTap) => h('a', { href, onclick: () => { if (onTap) onTap(); } }, h('span.me-oico', { 'data-c': tone }, icon(ico)), h('span', null, name));
    const pct = u.member ? 100 : Math.min(92, Math.max(8, Math.round((d.records / 20) * 100)));
    return h('div.narrow.sc.me-page', null,
      h('div.sc-me.me-gold', null,
        h('div.who', null, starAva(), h('div', null, h('h1', null, u.nick), h('p', null, isAdmin() ? '管理员' : u.member ? '会员有效' : `LV1 · ${u.name}`)),
          h('div.me-top-acts', null, h('a', { href: '#/about', 'aria-label': '关于与帮助' }, icon('chat')), h('a', { href: '#/settings', 'aria-label': '设置' }, icon('gear')))),
        isAdmin() ? null : [
          h('div.me-priv-head', null,
            h('strong', null, u.member ? '会员权益卡' : '普通权益卡'),
            h('span.me-prog', { 'aria-hidden': 'true' }, h('i', { style: `width:${pct}%` })),
            h('a.me-priv-btn', { href: '#/vip' }, '权益中心 ›')),
          h('div.me-priv-cards', null,
            h('a', { href: '#/vip' }, h('strong', null, '深度解读'), h('span.me-pc-ico', { 'data-c': 'gold' }, icon('vip')), h('small', null, '星盘 · 八字 · 紫微 ›')),
            h('a', { href: '#/year' }, h('strong', null, '2027 年运'), h('span.me-pc-ico', { 'data-c': 'violet' }, icon('calendar')), h('small', null, '按本命盘看全年 ›')))]),
      isAdmin() ? h('a.button.main', { href: '#/admin' }, '打开后台') : [
        h('div.card.sc-nums.me-assets', null,
          hasCoins() ? num('#/coins', d.coins, '枚', '星币') : null,
          x.info().talk ? num('#/wallet', d.minutes, '分钟', '时长包') : null,
          num('#/records', d.records, '条', '记录'),
          x.info().talk ? num('#/wallet', Math.round(d.fen) / 100, '点', '钱包') : h('a', { href: '#/book' }, h('span.me-val', null, icon('book')), h('small', null, '我的书'))),
        h('div.card.me-orders', null,
          h('h2', null, '我的服务'),
          h('div.sc-grid', null,
            on ? orderTile('#/plaza', '问答', 'chat', 'violet', () => store.set('pzTab', 'ask')) : orderTile('#/book', '我的书', 'book', 'violet'),
            orderTile('#/find', '测评', 'spark', 'blue', () => store.set('findTab', 'quiz')),
            on ? orderTile('#/plaza', '连麦', 'mic', 'rose', () => store.set('pzTab', 'on')) : orderTile('#/records', '记录', 'records', 'rose'),
            x.info().meet ? orderTile('#/meet', '预约', 'calendar', 'amber') : orderTile('#/duo', '双人关系', 'heart', 'amber'))),
        h('div.card.me-tools', null,
          h('h2', null, '我的工具'),
          h('div.sc-grid', null,
            on ? [cell('#/follows', '我的关注', 'spark'), cell('#/posts/mine', '我的帖子', 'pen'), cell('#/posts/said', '我的互动', 'chat')] : null,
            cell('#/people', '我的档案', 'me'),
            hasCoins() ? cell('#/coins', '任务中心', 'check') : null,
            hasCoins() ? cell('#/coins', '星币商城', 'coin') : null,
            cell('#/book', '我的书', 'book'),
            cell('#/chart/sky', '星历', 'calendar'),
            on ? cell('#/host', d.teacher ? '我要开播' : '申请当老师', 'mic') : null,
            cell('#/settings', '账号设置', 'gear')))]);
  }

  // ---------- 后台 ----------
  function admin(d) {
    if (!d.on) return null;
    const act = (label, body, ask) => press('button', label, async () => { if (ask && !confirm(ask)) return; await api('/admin/social', body); toast('已处理'); x.route(); });
    return [h('h2', null, '社区'), d.wait.length ? [h('p.name', null, `等审核的帖子 ${d.wait.length} 篇`), d.wait.map((p) => h('div.card', null, h('p.row', null, h('span.name', null, p.title), h('span.muted', null, p.boardName)), h('p.sc-body', null, p.body), p.pics.length ? [gallery(p.pics), h('p.muted', null, `有 ${p.pics.length} 张图，请每张都点开看。`)] : null, h('p.muted', null, `账号 ${p.account}${p.anon ? '，选了匿名' : ''} · ${ago(p.created)}`),
      h('div.share-bar', null, act('通过', { act: 'pass', id: p.id }), press('button', '不通过', async () => { const box = dialog('不通过的原因', form([field('对方会看到', h('input', { name: 'note', maxlength: 100, required: true }))], '提交', async (f) => { await api('/admin/social', { act: 'refuse', id: p.id, note: f.get('note') }); box.close(); x.route(); })); }))))] : h('p.muted', null, '没有等审核的帖子。'),
    d.reports.length ? [h('p.name', null, `等处理的举报 ${d.reports.length} 条`), d.reports.map((r) => h('div.card', null, h('p.row', null, h('span.name', null, `${r.nick}${r.account ? `（${r.account}）` : ''}`), tag({ post: '帖子', say: '评论', chat: '私聊' }[r.kind], 'gold')), h('p', null, r.reason), h('details', null, h('summary', null, '被举报的内容'), h('div', null, r.says.map(([n, t]) => h('p', null, h('b', null, n), ' ' + t))), r.pics.length ? gallery(r.pics) : null),
      h('div.share-bar', null, act('没问题', { act: 'handled', id: r.id }), act(r.kind === 'chat' ? '删掉这段私聊' : '删掉这条', { act: 'remove', id: r.id }, '删掉后找不回来，确定吗？'), r.target ? press('button', '禁止发言', async () => { if (!confirm(`禁止 ${r.nick} 在社区、私聊和连麦广场发言？`)) return; await api('/admin/plaza', { act: 'ban', id: r.target }); toast('已处理'); x.route(); }) : null)))] : h('p.muted', null, `没有等处理的社区举报。最多留 ${d.keepDays} 天。`)];
  }

  return { find, sign, quiz, topics, topic, strip, post, write, posts, follows, msg, chat, coins, people, more, plus, me, admin };
};
