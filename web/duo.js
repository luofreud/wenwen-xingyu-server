'use strict';
// 双人关系：发链接，各填各的，各自决定给对方看什么
const Duo = (x) => {
  const { h, api, go, toast, press, form, field, check, tag, back, store, Art, birthFields, readBirth, bornText, when, stat, refresh } = x;
  const HINT = { signs: '太阳、月亮、水星、金星、火星', love: '用月亮、金星、火星说的三句话，懂的人能看出星座', birth: '对方会看到你的生日' };
  const link = (code) => `${location.origin}/#/with/${code}`;
  const local = () => /^(localhost|127\.|\[::1\])/.test(location.host);

  async function copy(words) {
    if (navigator.clipboard && navigator.clipboard.writeText) { try { await navigator.clipboard.writeText(words); return toast('已复制，发给对方就行'); } catch (_) { /* 下面再试一种 */ } }
    const t = h('textarea', { readonly: true });
    t.value = words; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.append(t); t.select();
    const ok = document.execCommand('copy');
    t.remove();
    toast(ok ? '已复制，发给对方就行' : '没有复制成功，请长按链接自己复制');
  }

  // 称呼、给对方看什么、想说的话。d 里有 show 和 words 两张名称表
  function shareFields(d, old) {
    const o = old || { name: x.info().user.nick, show: [], words: {} };
    return [field('对方看到的称呼', h('input', { name: 'name', maxlength: 12, required: true, autocomplete: 'off', value: o.name })),
      h('fieldset.duo-show', null, h('legend', null, '给对方看什么（不勾就不给看）'),
        Object.entries(d.show).map(([k, label]) => h('label.check', null, h('input', { type: 'checkbox', name: 'show', value: k, checked: o.show.includes(k) }), h('span', null, label, h('small', null, HINT[k]))))),
      h('fieldset.duo-show', null, h('legend', null, '想让对方知道的（写了就会给对方看，可以都不写）'),
        Object.entries(d.words).map(([k, label]) => field(label, h('input', { name: 'w_' + k, maxlength: 60, autocomplete: 'off', value: o.words[k] || '' }))))];
  }
  const readShare = (f, d) => ({ name: String(f.get('name') || '').trim(), show: f.getAll('show'), words: Object.fromEntries(Object.keys(d.words).map((k) => [k, String(f.get('w_' + k) || '')])) });
  const RULE = '不管勾什么，两个人都会看到“相处”那几条说法，它们是用两份资料一起算的。没勾星座和生日的，说法里不写是哪颗星；懂占星的人仍可能猜到一点。';
  async function wholeForm(d, button, send) {
    const u = x.info().user;
    return h('div.card.form-card', null, form([h('h2', null, '你的出生资料'), await birthFields(u.birth), check('remember', '记住我的出生资料，下次不用再填', !!u.birth), h('h2', null, '你来决定'), shareFields(d), h('p.muted', null, RULE)], button, async (f, el) => {
      const got = await send({ ...readBirth(f), ...readShare(f, d), remember: !!f.get('remember') });
      if (got.care) { el.replaceChildren(h('p.care', { role: 'alert' }, got.care)); return; }
      stat.send('duo');
      if (f.get('remember')) await refresh();
      go('duo/' + got.id);
    }));
  }

  const steps = () => h('ol.duo-steps', null, ['填你自己的，选好给对方看什么', '把链接发给对方', '对方也填好，两个人就都能看结果'].map((s) => h('li', null, s)));
  async function list() {
    const top = [back('', '首页'), h('div.tool-banner', null, Icons.tile('pair'), h('div', null, h('h1', null, '双人关系'), h('p.muted', null, '各填各的，给对方看什么，各自说了算')))];
    if (!x.info().user) return h('div.narrow', null, top, h('div.card', null, steps(), h('p.muted', null, '恋人、家人、朋友都可以，两个人都要满 18 岁。不打分，也不说配不配。'), h('button.main', { type: 'button', onclick: () => { store.set('next', 'duo'); go('login'); } }, '登录后开始')));
    const d = await api('/duo');
    return h('div.narrow', null, top,
      d.duos.length ? [h('h2', null, '你的双人关系'), d.duos.map((r) => h('a.card.duo-row', { href: '#/duo/' + r.id }, h('span', null, h('b', null, r.ready ? `和${r.name}` : '等对方填'), h('small', null, when(r.created))), r.fresh ? tag('对方填好了', 'gold') : r.ready ? tag('可以看了') : tag('等待中')))] : null,
      h('h2', null, d.duos.length ? '再发一个链接' : '发一个链接'), h('div.card', null, steps(), h('p.muted', null, `恋人、家人、朋友都可以，两个人都要满 18 岁。链接 ${d.waitDays} 天内有效，只能给一个人用。不打分，也不说配不配。`)),
      await wholeForm(d, '生成链接', (b) => api('/duo', b)));
  }

  const wrote = (d, s) => Object.entries(d.words).filter(([k]) => s.words[k]);
  // 一个人给出来的内容。对方的和自己的预览用同一个样子
  const given = (d, s) => {
    const parts = [
      s.signs ? h('div.duo-signs', null, s.signs.map((g) => h('span', null, h('i', { 'aria-hidden': 'true' }, Art.glyph(g.key)), g.name, h('b', null, g.sign)))) : null,
      s.love && s.love.length ? h('ul.list', null, s.love.map((t) => h('li', null, t))) : null,
      s.birth ? h('p', null, h('span.muted', null, '出生：'), bornText(s.birth)) : null].filter(Boolean);
    return parts;
  };
  function editBox(d, title, open) {
    return h('details.gap', { open }, h('summary', null, title), h('div', null, form([shareFields(d, d.mine), h('p.muted', null, '改完马上生效，但对方已经看过的收不回来。出生资料不能改，要换就删掉重新发。')], '保存', async (f, el) => {
      const got = await api('/duo/' + d.id, readShare(f, d));
      if (got.care) { el.replaceChildren(h('p.care', { role: 'alert' }, got.care)); return; }
      toast('已保存');
      x.route();
    })));
  }
  const wipe = (d) => press('button.link.bad', '删掉这一份', async () => {
    if (!confirm(d.ready ? '两个人填的资料和结果会一起删掉，对方也看不到了，找不回来。确定吗？' : '链接会马上失效，你填的也会删掉。确定吗？')) return;
    await api(`/duo/${d.id}/delete`, {});
    toast('已删掉');
    go('duo');
  });

  async function one(id) {
    const d = await api('/duo/' + id), head = back('duo', '双人关系');
    if (!d.ready) {
      const url = link(d.code), words = `我想和你一起看看我们的相处。各填各的，给我看什么由你自己定：${url}`;
      return h('div.narrow', null, head, h('h1', null, '把链接发给对方'), h('div.card', null, h('p.duo-link', null, url), press('button.main', '复制邀请的话', () => copy(words)),
        h('p.muted', null, `还有 ${d.left} 天有效，只能给一个人用。谁拿到链接谁就能填，所以只发给 TA 本人。`),
        local() ? h('p.care', null, '现在是在这台电脑上试用，这个链接只有这台电脑能打开，发到别的手机上打不开。') : null, press('button', '看看对方填好没有', async () => { const now = await api('/duo/' + id); if (now.ready) x.route(); else toast('还没有填好'); })),
        editBox(d, '改我给对方看的', false), wipe(d));
    }
    const o = d.other, m = d.mine, both = Object.entries(d.words).filter(([k]) => o.words[k] || m.words[k]), gave = given(d, o);
    const part = (title, kind) => { const l = d.links.filter((k) => k.kind === kind); return l.length ? [h('h3', null, title), l.map((k) => h('div.card', null, k.title ? h('p.row', null, h('span.name', null, k.title), tag(k.aspect)) : null, h('p', null, k.text)))] : null; };
    return h('div.narrow', null, head, h('h1', null, `你和${o.name}`), h('p.muted', null, '只有你们两个人能看到。'),
      both.length ? [h('h2', null, '你们自己说的'), both.map(([k, label]) => h('div.card.duo-said', null, h('p.muted', null, label), [[o.name, o.words[k]], ['你', m.words[k]]].map(([who, t]) => h('p' + (t ? '' : '.none'), null, h('b', null, who), h('span', null, t || '没有写')))))] : null,
      h('h2', null, '你们怎么相处'), d.notes.map((n) => h('p.muted', null, n)), d.named || !d.links.length ? null : h('p.muted', null, `${o.name}没有给你看星座，所以这里不写是哪颗星。`),
      part('容易合拍', 'soft'), part('影响很强', 'joint'), part('要多说一句', 'hard'),
      h('h2', null, `${o.name}给你看的`), gave.length ? h('div.card', null, gave) : h('p.muted', null, '星座和出生资料都没有给你看。这是 TA 的选择，不用追问。'),
      h('h2', null, '想一想'), h('p.ask', null, d.ask),
      h('h2', null, `${o.name}能看到你的什么`), h('div.card', null, given(d, m).length ? given(d, m) : h('p', null, '没有给 TA 看星座和出生资料。'), wrote(d, m).length ? h('p.muted', null, `还有你写的 ${wrote(d, m).length} 句话。`) : null),
      editBox(d, '改我给对方看的', false), wipe(d), h('p.edge', null, d.edge));
  }

  // 收到链接的人
  async function invited(code) {
    const d = await api('/duo/open', { code: code || '' });
    if (d.id) { go('duo/' + d.id, true); return h('div'); }
    const gives = [...d.gives.map((k) => d.show[k]), ...(d.said ? [`自己写的 ${d.said} 句话`] : [])];
    const top = [h('div.tool-banner', null, Icons.tile('pair'), h('div', null, h('h1', null, `${d.name}想和你看看双人关系`), h('p.muted', null, '各填各的，给对方看什么，各自说了算'))),
      h('div.card', null, h('p.name', null, `你填好以后，${d.name}会给你看`), gives.length ? h('ul.list', null, gives.map((g) => h('li', null, g))) : h('p', null, '只有两个人相处的说法，没有给看别的。'),
        h('p.muted', null, `你填的出生资料，你不勾选，${d.name}就看不到。填好后两个人都能看到相处的说法。不想填可以直接关掉，对方不会收到通知。以后随时能删掉。`))];
    if (!x.info().user) return h('div.narrow', null, top, h('div.card', null, h('p', null, '要先登录，这样只有你们两个人能打开，你也能随时改和删。两个人都要满 18 岁。'), h('button.main', { type: 'button', onclick: () => { store.set('next', 'with/' + code); go('login'); } }, '登录或注册，再来填')));
    return h('div.narrow', null, top, await wholeForm(d, '填好了，一起看', (b) => api('/duo/join', { ...b, code })));
  }

  const card = () => h('a.duo-card', { href: '#/duo' }, h('span', null, h('strong', null, '和 TA 一起看'), h('small', null, '发个链接，各填各的。给对方看什么，自己说了算')), Art.icon('arrow', 'ico-xs'));
  return { page: (id) => (id ? one(id) : list()), invited, card };
};
