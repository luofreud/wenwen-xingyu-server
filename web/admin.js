/* 管理员后台：总览、用户、行为分析、大模型、内容与连麦、操作记录。只有管理员打开后台时才加载。 */
const AdminUi = (x) => {
  const { h, api, go, toast, press, form, field, tag, day, when } = x;
  const TABS = [['', '总览'], ['users', '用户'], ['behavior', '用户行为'], ['ai', '大模型'], ['content', '内容和连麦'], ['log', '操作记录']];
  const redo = () => x.route();
  const act = async (path, body, said) => { await api(path, body); toast(said || '已更新'); redo(); };
  const table = (heads, rows, none = '还没有。') => (rows.length ? h('div.card.ad-table', null, h('table', null, h('thead', null, h('tr', null, heads.map((t) => h('th', { scope: 'col' }, t)))), h('tbody', null, rows.map((r) => h('tr', null, r.map((c) => h('td', null, c === null || c === undefined ? '—' : typeof c === 'number' ? c.toLocaleString('zh-CN') : c))))))) : h('p.muted', null, none));
  const tile = (label, value, say) => h('div.card.ad-tile', null, h('p.muted', null, label), h('p.name', null, value), say ? h('p.muted', null, say) : null);
  const of = (a, b, none) => (b ? `${b} 人里 ${a} 人` : none || '还没有人');
  const few = (n) => (n < 30 ? h('p.ad-note', null, `现在只有 ${n} 个人的数据，太少了，先别按它下结论。`) : null);

  // ---------- 总览 ----------
  async function home() {
    const [d, ai] = await Promise.all([api('/admin'), api('/admin/ai')]);
    const v = d.visits;
    return [x.info().user.firstLogin ? h('div.card.ad-warn', null, h('b', null, '管理员还在用初始密码'), h('p', null, '请先改掉，改完后存着初始密码的文件会自动删除。'), h('a.button.main', { href: '#/settings' }, '去改密码')) : null,
      h('div.card-grid.ad-tiles', null,
        tile('注册用户', `${d.users} 人`, `会员 ${d.members} 人`),
        tile('打开过的人', `${v.came} 人`, `其中 ${v.used} 人用了工具，按浏览器算`),
        tile('七天回访', v.ripe ? `${v.ripe} 人里 ${v.back} 人` : '还没有人满七天', `还有 ${v.waiting} 人没满七天`),
        tile('存下的记录', `${d.records} 份`, `写了“后来”的 ${d.reviews} 份`),
        tile('AI 追问', ai.mode === 'live' ? '真模型' : ai.mode === 'mock' ? '模拟的' : '关着', `今天 ${d.asks.today} 次，全站最多 ${d.asks.most} 次`),
        tile('用了不止一次', of(v.again, v.used), `换一天又来用的 ${v.otherDay} 人`)),
      h('h2', null, '第一个用的是什么'),
      table(['工具', '第一个用它的人', '后来又用过工具的人'], v.first.map((f) => [f.name, f.n, f.again])),
      h('p.muted', null, `按浏览器算人：同一个人换手机、从微信换到浏览器、清了缓存，会算成两个人。超过 ${v.keepDays} 天没来的会自动删掉。登录过管理员的浏览器不算在内。`),
      h('h2', null, '使用次数'),
      table(['项目', '今天', '7 天', '全部'], d.counts.map((c) => [c.what, c.today, c.week, c.all]))];
  }

  // ---------- 用户 ----------
  let look = { q: '', kind: '', page: 1 };
  async function users() {
    const d = await api('/admin/users?' + new URLSearchParams(look));
    const pick = (kind, name) => h('button', { type: 'button', 'aria-pressed': String(look.kind === kind), onclick: () => { look = { ...look, kind, page: 1 }; redo(); } }, name);
    const turn = (n, name) => h('button', { type: 'button', disabled: n < 1 || n > d.pages, onclick: () => { look.page = n; redo(); } }, name);
    const card = (u) => {
      const room = h('div'), user = (body, ask, said) => press('button', ask[0], async () => { if (ask[1] && !confirm(ask[1])) return; await act('/admin/users', { id: u.id, ...body }, said); });
      return h('div.card.ad-user', null, h('p.row', null, h('span.name', null, u.nick), u.blocked ? tag('已停用', 'gold') : null, u.until ? tag('会员') : null, u.host ? tag('老师') : null),
        h('p.muted', null, `账号 ${u.name} · 注册 ${when(u.created)} · 最近来过 ${u.last ? day(u.last) : '没有记录'} · 存了 ${u.kept} 份` + (u.until ? ` · 会员到 ${day(u.until)}` : '')),
        h('details', null, h('summary', null, '管理'), h('div', null, h('div.share-bar', null,
          u.blocked ? user({ act: 'unblock' }, ['恢复账号'], '已恢复') : user({ act: 'block' }, ['停用账号', `停用 ${u.name}？会马上退出登录，正在开的房间会关掉。发过的帖子还在，要去“内容和连麦”里处理。`], '已停用'),
          user({ act: 'logout' }, ['让所有设备退出', `让 ${u.name} 在所有设备上退出登录？`]),
          press('button', '重置密码', async () => {
            if (!confirm(`重置 ${u.name} 的密码吗？原来的密码会马上失效。`)) return;
            const { password } = await api('/admin/reset-password', { account: u.name });
            room.replaceChildren(h('p', null, '新密码：', h('b.ad-code', null, password)), h('p.muted', null, '只显示这一次，请转告本人，登录后马上修改。'));
          })),
        h('p.muted', null, '会员（后台赠送，不收钱）'),
        h('div.share-bar', null, d.gifts.map((g) => user({ act: 'gift', days: g.days }, ['送 ' + g.name, `送 ${u.name} ${g.name}会员？`], '已送出')), u.until ? user({ act: 'ungift' }, ['取消会员', `取消 ${u.name} 的会员？`]) : null), room)));
    };
    return [h('div.card.form-card', null, h('p.row', null, h('span.name', null, d.open ? '正在开放注册' : '已暂停注册')), h('p.muted', null, '暂停后，新用户不能注册，老用户照常登录。'),
      press('button', d.open ? '暂停注册' : '开放注册', async () => { await api('/admin/signup', { open: !d.open }); await x.refresh(); toast('已更新'); redo(); })),
      form([field('按账号或称呼找', h('input', { name: 'q', maxlength: 20, value: look.q, autocapitalize: 'none' }))], '查找', async (f) => { look = { ...look, q: f.get('q').trim(), page: 1 }; redo(); }),
      h('div.ad-pick', { role: 'group', 'aria-label': '筛选' }, pick('', '全部'), pick('new', '七天内注册'), pick('member', '会员'), pick('blocked', '已停用')),
      h('p.muted', null, `共 ${d.total} 人。这里看不到用户的出生资料、问题和记录内容。`),
      d.users.map(card),
      d.pages > 1 ? h('div.ad-turn', null, turn(d.page - 1, '上一页'), h('span', null, `${d.page} / ${d.pages}`), turn(d.page + 1, '下一页')) : null];
  }

  // ---------- 行为分析 ----------
  let span = 30;
  function bars(daily) {
    const most = Math.max(1, ...daily.map((d) => d.fresh + d.back)), say = h('p.ad-say', { 'aria-live': 'polite' }, `最多的一天 ${most} 人。点一根柱子看那天。`);
    return h('div.card', null, h('div.ad-bars', null, daily.map((d) => {
      const n = d.fresh + d.back, words = `${day(d.day)}：来了 ${n} 人，新来 ${d.fresh}，回来 ${d.back}`, tell = () => { say.textContent = words; };
      return h('button', { type: 'button', title: words, 'aria-label': words, onclick: tell, onmouseenter: tell, onfocus: tell }, h('i', { style: `height:${n ? Math.max(3, Math.round(n / most * 100)) : 0}%` }));
    })), h('div.ad-axis', null, h('span', null, day(daily[0].day)), h('span', null, day(daily[daily.length - 1].day))), say,
    h('details', null, h('summary', null, '看表格'), h('div', null, table(['日期', '新来', '回来'], [...daily].reverse().map((d) => [day(d.day), d.fresh, d.back])))));
  }
  const meter = (rows, most) => h('div.card', null, rows.map((r) => h('div.ad-row', null, h('span', null, r.name), h('span.ad-line', { 'aria-hidden': 'true' }, h('i', { style: `width:${most ? r.n / most * 100 : 0}%` })), h('b', null, String(r.n)))));
  async function behavior() {
    const d = await api('/admin/behavior?days=' + span);
    return [h('div.ad-pick', { role: 'group', 'aria-label': '看多久' }, [7, 30, 90].map((n) => h('button', { type: 'button', 'aria-pressed': String(n === span), onclick: () => { span = n; redo(); } }, `近 ${n} 天`))),
      d.on ? null : h('p.ad-note', null, '现在暂停了统计，数字不会再增加。'), few(d.people),
      h('h2', null, '每天来了多少人'), bars(d.daily),
      h('h2', null, '来过的人有没有再来'), h('p.muted', null, '看近 90 天里第一次来的人，不跟着上面选的天数变。'),
      h('div.card-grid.ad-tiles', null, d.keep.map((k) => tile(k.name + '又来', of(k.n, k.of, '还没到时候')))),
      h('h2', null, '他们是哪类人'), h('p.muted', null, '按做得最多的事来分，一个人只算一类。'),
      h('div.card-grid', null, d.kinds.filter((k) => k.n).map((k) => h('div.card', null, h('p.row', null, h('span.name', null, k.name), tag(`${k.n} 人`)), h('p.muted', null, `其中 ${k.back} 人换一天又来过`), h('p', null, h('b', null, '可以这样做：'), k.todo)))),
      d.people ? null : h('p.muted', null, '还没有人来过。'),
      h('h2', null, '走到了哪一步'), h('p.muted', null, '一步套一步，看人在哪里走掉的。'), meter(d.way, d.people),
      h('p.muted', null, d.also.map((a) => `${a.name} ${a.n} 人`).join('，') + '。'),
      h('h2', null, '什么时候来'), h('p.muted', null, '一个人一天在一个时段只算一次。'), meter(d.hours, Math.max(1, ...d.hours.map((t) => t.n))),
      h('h2', null, '用完一样，接着用什么'), table(['先用', '接着用', '人数'], d.links.map((l) => [l.from, l.to, l.n])),
      h('h2', null, '用得最多的工具'), table(['工具', '人数', '次数'], d.tools.map((t) => [t.name, t.people, t.times])),
      h('h2', null, '打开的页面和动作'), table(['页面或动作', '人数', '次数'], d.pages.map((t) => [t.name, t.people, t.times])),
      h('h2', null, '管理统计'),
      h('div.card', null, h('p', null, '只记随机编号、日期、钟点、页面和工具名，不记账号、问题、出生资料、帖子和聊天，也看不到某一个人的轨迹。用户可以在隐私政策里退出。'),
        h('div.share-bar', null, press('button', d.on ? '暂停统计' : '继续统计', () => act('/admin/behavior', { act: d.on ? 'off' : 'on' })),
          press('button', '清空全部统计', async () => { if (confirm('全部行为统计都会删掉，找不回来，确定吗？')) await act('/admin/behavior', { act: 'clear' }, '已清空'); })))];
  }

  // ---------- 大模型 ----------
  let editing = null;
  function modelForm(d) {
    const m = editing, num = (name, label, value, step) => field(label, h('input', { name, type: 'number', step: step || 1, min: 0, required: true, value: String(value) }));
    return h('div.card.form-card.ad-model', null, h('h2', null, m.id ? '修改模型' : '添加模型'),
      m.id ? null : h('div.ad-pick', { role: 'group', 'aria-label': '常用的' }, d.presets.map((p) => h('button', { type: 'button', 'aria-pressed': String(m.url === p.url), onclick: () => { editing = { ...p, priceIn: 0, priceOut: 0 }; redo(); } }, `${p.name}：${p.say}`))),
      form([field('名称（用户也会看到，用来说明是谁写的）', h('input', { name: 'name', maxlength: 20, required: true, value: m.name || '' })),
        field('地址', h('input', { name: 'url', type: 'url', maxlength: 200, required: true, value: m.url || '', placeholder: 'https://' })),
        field('模型名', h('input', { name: 'model', maxlength: 120, required: true, value: m.model || '', autocapitalize: 'none' })),
        field(m.hasKey ? '密钥（已填，不改就空着）' : '密钥', h('input', { name: 'key', type: 'password', maxlength: 500, autocomplete: 'off', required: !m.hasKey })),
        h('details', null, h('summary', null, '更多设置'), h('div', null, num('tokens', '最多输出（tokens）', m.tokens || 4096), num('seconds', '最多等几秒', m.seconds || 60),
          num('priceIn', '输入单价（每百万 tokens 多少元，不知道就填 0）', m.priceIn || 0, 'any'), num('priceOut', '输出单价（每百万 tokens 多少元）', m.priceOut || 0, 'any')))], '保存', async (f) => {
        const body = { name: f.get('name'), url: f.get('url'), model: f.get('model'), key: f.get('key') };
        for (const k of ['tokens', 'seconds', 'priceIn', 'priceOut']) body[k] = Number(f.get(k));
        if (m.id) body.id = m.id;
        await api('/admin/ai/model', body);
        editing = null;
        toast('已保存');
        redo();
      }), h('p.muted', null, '密钥只存在服务器上，保存后谁也看不到，包括你。'), h('button.link', { type: 'button', onclick: () => { editing = null; redo(); } }, '不改了'));
  }
  async function ai() {
    const d = await api('/admin/ai'), ready = d.models.filter((m) => m.hasKey), use = d.picked || {};
    const pick = (name, value, none) => h('select', { name }, none ? h('option', { value: '' }, none) : null, ready.map((m) => h('option', { value: m.id, selected: m.id === value }, `${m.name}（${m.model}）`)));
    const card = (m) => {
      const out = h('div', { 'aria-live': 'polite' });
      return h('div.card', null, h('p.row', null, h('span.name', null, m.name), tag(m.hasKey ? '密钥已填' : '没有密钥', m.hasKey ? '' : 'gold'), d.mode === 'live' && use.main === m.id ? tag('主用') : null, d.mode === 'live' && use.backup === m.id ? tag('备用') : null),
        h('p.muted', null, `${m.model} · ${m.url}`),
        h('div.share-bar', null, press('button', '测试', async () => {
          out.replaceChildren(h('p.muted', null, '正在问它一句话，可能要十几秒…'));
          try {
            const r = await api('/admin/ai/test', { id: m.id });
            out.replaceChildren(h('p' + (r.ok ? '' : '.error'), null, r.ok ? `可以用，用了 ${r.seconds} 秒。它的回答：` : '没有成功：', r.say));
          } catch (e) { out.replaceChildren(h('p.error', null, e.message)); }
        }), press('button', '看有哪些模型', async () => { const r = await api('/admin/ai/names', { id: m.id }); out.replaceChildren(h('p.muted', null, r.names.length ? r.names.join('、') : '没有取到。')); }),
        h('button', { type: 'button', onclick: () => { editing = m; redo(); } }, '修改'),
        press('button', '删除', async () => { if (confirm(`删除 ${m.name}？密钥也会一起删掉。`)) await act('/admin/ai/delete', { id: m.id }, '已删除'); })), out);
    };
    const swap = (mode, name, ask) => press('button', name, async () => { if (confirm(ask)) { await api('/admin/ai/use', { mode }); await x.refresh(); toast('已切换'); redo(); } });
    return [h('div.card', null, h('p.muted', null, '用户现在用的是'), h('p.name', null, d.mode === 'live' ? '真模型' + (d.fromStart ? '（启动时指定的）' : '') : d.mode === 'mock' ? '模拟的 AI，不花钱' : 'AI 追问关着'),
      h('p.muted', null, `今天问了 ${d.today} 次。`),
      h('div.share-bar', null, d.mode !== 'off' && d.mode ? swap('off', '关掉 AI 追问', '关掉后，用户看不到“接着问”，确定吗？') : null, d.mockOk && d.mode !== 'mock' ? swap('mock', '换回模拟的', '换回模拟的 AI？') : null)),
    editing ? modelForm(d) : [h('h2', null, '模型'), d.models.map(card), d.models.length ? null : h('p.muted', null, '还没有。先添加智谱 GLM，就是罗导说星座用的那个，密钥到智谱开放平台取。'),
      d.models.length < d.most ? h('button.main', { type: 'button', onclick: () => { editing = d.models.length ? {} : { ...d.presets[0], priceIn: 0, priceOut: 0 }; redo(); } }, '添加模型') : null],
    ready.length && !editing ? h('div.card.form-card', null, h('h2', null, '给用户用哪个'), form([field('主用', pick('main', use.main)), field('备用（主用答不上来时用）', pick('backup', use.backup, '不用备用'))], '用真模型', async (f) => {
      if (!confirm('换成真模型后，用户每问一次都会花你在服务商那里的钱。确定吗？')) return;
      await api('/admin/ai/use', { mode: 'live', main: f.get('main'), backup: f.get('backup') });
      await x.refresh();
      toast('已换成真模型');
      redo();
    })) : null,
    h('div.card.form-card', null, h('h2', null, '每天最多问几次'), form(d.limits.map((l) => field(l.name, h('input', { name: l.key, type: 'number', min: 0, max: l.most, required: true, value: String(l.n) }))), '保存次数', async (f) => { await act('/admin/ai/limits', Object.fromEntries(d.limits.map((l) => [l.key, Number(f.get(l.key))])), '已保存'); await x.refresh(); }), h('p.muted', null, '“全站每天”是花钱的上限，刚开始可以设小一点。')),
    h('h2', null, '近 30 天的用量'),
    table(['模型', '今天', '答上来', '没答上来', '平均几秒', '输入 tokens', '输出 tokens', '估算花费'], d.used.map((u) => [u.name, u.today, u.ok, u.bad, u.seconds, u.tin, u.tout, u.yuan === null ? '没填单价' : `¥${u.yuan}`])),
    h('p.muted', null, '包括后台的测试。花费按你填的单价估算，以服务商的账单为准。')];
  }

  // ---------- 内容和连麦、操作记录 ----------
  const content = async () => x.content();
  async function log() {
    const d = await api('/admin/log');
    return [h('p.muted', null, `管理员在后台做过的事，留 ${d.keepDays} 天，最多显示最近 200 条。`), table(['时间', '账号', '做了什么', '具体'], d.rows.map((r) => [r.at, r.who, r.what, r.about]))];
  }

  async function page(id) {
    const key = TABS.some(([k]) => k === id) ? id : '', draw = { '': home, users, behavior, ai, content, log }[key];
    const body = await draw();
    return h('div.narrow-wide.ad', null, h('h1', null, '后台'),
      h('div.ad-tabs', { role: 'navigation', 'aria-label': '后台分类' }, TABS.map(([k, name]) => h('a', { href: '#/admin' + (k && '/' + k), 'aria-current': k === key ? 'page' : null }, name))), body);
  }
  return { page };
};
