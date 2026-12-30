'use strict';
// 各个工具的玩法和结果画面。h、tag 由 app.js 传进来。
const Views = (h, tag) => {
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, calm() ? 0 : ms));
  const try1 = (text) => h('p', null, h('span.name', null, '可以试试：'), text);
  const ask = (v) => [h('h2', null, '想一想'), h('p.ask', null, v.ask)];
  const notes = (v) => (v.notes || []).map((x) => h('p.muted', null, x));

  // ---------- 塔罗：一排背着的牌，自己挑 ----------
  function fan(count, done) {
    const picks = [], tip = h('p.muted.center', { 'aria-live': 'polite' }, `左右滑动，凭感觉挑 ${count} 张`);
    const row = h('div.fan', { role: 'group', 'aria-label': '78 张背着的牌' }, Array.from({ length: 78 }, (_, i) => {
      const b = h('button.leaf', { type: 'button', 'aria-label': `第 ${i + 1} 张`, style: `--a:${(((i % 13) - 6) * 0.9).toFixed(1)}deg;--y:${Math.abs((i % 13) - 6)}px` });
      b.onclick = async () => {
        if (picks.length === count || picks.includes(i)) return;
        picks.push(i); b.classList.add('taken'); b.disabled = true;
        const left = count - picks.length;
        tip.textContent = left ? `再挑 ${left} 张` : '好了，看看是哪几张';
        if (!left) {
          await wait(600);
          try { await done(picks); } catch (x) { tip.textContent = x.message; picks.length = 0; row.querySelectorAll('.taken').forEach((e) => { e.classList.remove('taken'); e.disabled = false; }); }
        }
      };
      return b;
    }));
    requestAnimationFrame(() => { row.scrollLeft = (row.scrollWidth - row.clientWidth) / 2; });
    return h('div', null, tip, row);
  }

  // ---------- 梅花：在枝上摘三朵 ----------
  function plumPick(done) {
    const hidden = Array.from(crypto.getRandomValues(new Uint16Array(12)), (x) => (x % 99) + 1), got = [], tip = h('p.muted.center', { 'aria-live': 'polite' }, '点枝上的花，摘三朵。每朵花后面藏着一个数');
    const tree = Scene.plum(async (i, el) => {
      if (got.length === 3 || el.classList.contains('taken')) return;
      el.classList.add('taken'); el.lastChild.textContent = hidden[i]; got.push(hidden[i]);
      tip.textContent = got.length < 3 ? `摘到 ${got.join('、')}，再摘 ${3 - got.length} 朵` : `三个数是 ${got.join('、')}`;
      if (got.length === 3) {
        await wait(900);
        try { await done(got); } catch (x) {
          tip.textContent = x.message;
          got.length = 0;
          tree.querySelectorAll('.pick.taken').forEach((e) => { e.classList.remove('taken'); e.lastChild.textContent = ''; });
        }
      }
    });
    return h('div', null, tree, tip);
  }
  function meihua(v) {
    const small = (g, label) => h('div', null, Scene.landscape(g, label), h('p.name', null, g.name), h('p.muted', null, label));
    return [h('div.stage', null, Scene.landscape(v.now, '本卦')), h('p.muted.center', null, `${v.numbers.join('、')} 三个数，画出来是这一幅`), h('h2.center', null, v.now.name), h('p.lead', null, v.scene), h('p', null, v.now.text), try1(v.now.todo),
      h('h2', null, '你和这件事'), h('div.duo', null, h('div', null, h('p.muted', null, '体 · 你'), h('p.han', null, v.body), h('p.muted', null, `属${v.bodyWx}`)), h('div', null, h('p.name', null, v.relation)), h('div', null, h('p.muted', null, '用 · 这件事'), h('p.han', null, v.use), h('p.muted', null, `属${v.useWx}`))),
      h('p', null, v.relationText), try1(v.relationTodo), h('h2', null, '画面怎么变'), h('div.scapes', null, small(v.mid, '互卦 · 中间的过程'), small(v.then, `变卦 · 第 ${v.line + 1} 爻动了以后`)), h('p', null, v.then.text), ask(v)];
  }

  // ---------- 六爻：六次，一次一次掷 ----------
  function liuyao(v, fresh) {
    const moved = v.rows.filter((r) => r.moved).map((r) => r.n - 1);
    const say = (g, label) => h('div.card.pic', null, Scene.landscape(g, label), h('div', null, h('p.muted', null, label), h('h3', null, g.name), h('p', null, g.text), try1(g.todo)));
    const side = (g, label, red) => h('div', null, Art.gua(g, red), h('p.name', null, g.name), h('p.muted', null, label));
    const rest = h('div', null, h('div.guas', null, side(v.now, '本卦', moved), v.then ? side(v.then, '变卦', []) : null), say(v.now, '本卦 · 现在的样子'), h('p', null, v.moveText), v.then ? say(v.then, '变卦 · 可能走向的样子') : null, ask(v),
      h('details.gap', null, h('summary', null, '排盘细节'), h('div', null, h('p.muted', null, `${v.palace}宫` + (v.meta ? ` · ${v.meta.month} ${v.meta.day} · 旬空${v.meta.empty}` : '') + '。给懂六爻的人看，不懂可以跳过。'), h('table', null, h('thead', null, h('tr', null, [v.meta ? '六神' : null, '爻', '六亲', '世应', '变出'].filter(Boolean).map((x) => h('th', null, x)))),
        h('tbody', null, [...v.rows].reverse().map((r) => h('tr', null, v.meta ? h('td', null, r.god) : null, h('td', null, `${r.n} ${r.yang ? '阳' : '阴'}${r.moved ? ' 动' : ''}`), h('td', null, `${r.kin}${r.branch}${r.wx}`), h('td', null, r.role), h('td', null, r.to ? `${r.to.kin}${r.to.branch}${r.to.wx}` : '')))))))) ;
    if (!fresh) return rest;
    const coins = h('div.coins', null, [0, 1, 0].map((x) => Scene.coin(x))), lines = h('div.stack'), tip = h('p.muted.center', { 'aria-live': 'polite' }, '想着那件事，掷第一次'), box = h('div.tossing');
    const go = h('button.main', { type: 'button' }, '掷铜钱'), all = h('button.link', { type: 'button' }, '一次掷完');
    let at = 0, busy = false;
    const show = () => { box.classList.remove('tossing'); box.replaceChildren(rest); };
    const toss = async (quick) => {
      const r = v.rows[at], backs = r.yang ? (r.moved ? 3 : 1) : (r.moved ? 0 : 2), first = Math.floor(Math.random() * 3);   // 三枚里几枚是背，由这一爻定；哪一枚是背不影响结果
      const face = [0, 1, 2].map((i) => (backs === 3 ? 1 : backs === 0 ? 0 : (i === first) === (backs === 1) ? 1 : 0));
      coins.classList.remove('toss'); void coins.offsetWidth; coins.replaceChildren(...face.map((x) => Scene.coin(x))); coins.classList.add('toss');
      await wait(quick ? 260 : 850);
      lines.prepend(h('div.line' + (r.yang ? '.yang' : '') + (r.moved ? '.moved' : ''), null, h('i'), r.yang ? null : h('i')));
      at++; tip.textContent = at < 6 ? `${r.yang ? '阳' : '阴'}爻${r.moved ? '，会动' : ''}。再掷 ${6 - at} 次` : '六爻齐了';
    };
    go.onclick = async () => { if (busy) return; busy = true; await toss(false); if (at === 6) { await wait(700); show(); } busy = false; };
    all.onclick = async () => { if (busy) return; busy = true; while (at < 6) await toss(true); await wait(500); show(); };
    box.append(h('div.stage.table', null, coins, lines), tip, go, h('p.center', null, all));
    return box;
  }

  // ---------- 小六壬：灯一盏一盏亮过去 ----------
  function xiaoliu(v, fresh) {
    const art = Scene.lanterns(v.six), lamps = [...art.querySelectorAll('.lantern')], tip = h('p.muted.center', { 'aria-live': 'polite' }, v.date + ' ' + v.hour);
    const light = (i) => lamps.forEach((x, j) => x.classList.toggle('lit', i === j));
    const rest = h('div', null, h('h2.center', null, v.name), h('p.lead.center', null, v.text), try1(v.todo), h('h2', null, '怎么数出来的'), h('p.muted', null, '从“大安”起，先数农历月份，再从那一盏接着数日子，最后数时辰。'),
      h('div.card', null, v.steps.map((x) => h('p', null, h('span.name', null, x.name + '。'), x.text))), ask(v));
    light(v.stops[2]);
    if (fresh && !calm()) {
      rest.hidden = true; rest.className = 'tossing';
      (async () => {
        let i = 0;
        for (const [k, name] of ['月', '日', '时'].entries()) {
          tip.textContent = `数${name}：${v.counts[k]}`;
          for (let left = v.counts[k] - 1, pace = Math.max(60, 1300 / v.counts[k]); left >= 0; left--) { light(i); await wait(pace); if (left) i = (i + 1) % 6; }
          await wait(420);
        }
        tip.textContent = v.date + ' ' + v.hour; rest.hidden = false; rest.className = ''; art.classList.add('done');
      })();
    }
    return [h('div.stage', null, art), tip, rest];
  }

  // ---------- 奇门 ----------
  function qimen(v, fresh) {
    const art = Scene.qimen(v), when = v.when.replace('T', ' ').replace(/^(\d+)-0?(\d+)-0?(\d+)/, '$1年$2月$3日'), focus = v.cells.find((c) => c.palace === v.focus);
    if (fresh) art.classList.add('fresh');
    return [
      h('div.split-stage', null,
        h('div.stage-visual', null,
          h('div.stage', null, art),
          h('p.muted.center', null, `${when} · ${v.term}后 · ${v.yang ? '阳' : '阴'}遁${v.ju}局`)),
        h('div.stage-body', null,
          h('p.lead', null, `看${v.topic}，找`, h('b', null, `“${v.look}”`), `，落在${focus.where}边亮格。盘的上方是南。`),
          h('p.muted', null, v.why + '。'),
          h('div.trio', null, v.read.map((r) => h('div.card', null, h('p.muted', null, r.role), h('h3', null, r.name), h('p', null, r.text)))),
          try1(v.todo))),
      ask(v),
      h('details.gap', null, h('summary', null, '排盘细节'), h('div', null, h('p.muted', null, `四柱 ${v.pillars.join(' ')}，旬首${v.lead}，值符${v.chief}，值使${v.door}，时空亡${v.empty}` + (v.horse ? `，马星${v.horse}` : '') + '，中五寄坤二。给懂奇门的人看，不懂可以跳过。'),
        h('div.nine', null, [4, 9, 2, 3, 5, 7, 8, 1, 6].map((p) => {
          const c = v.cells.find((x) => x.palace === p);
          if (!c) return h('div.qi-center', null, h('b', null, '中5'), v.center);
          const badges = [
            v.horsePalace === p ? h('span.qi-badge.horse', null, '马') : null,
            (v.emptyPalaces || []).includes(p) ? h('span.qi-badge.empty', null, '空') : null,
          ];
          const earthText = c.earth + (p === 2 && v.center ? `(${v.center})` : '');
          return h('div' + (p === v.focus ? '.on' : ''), null, h('b', null, `${c.gua}${p}`, badges), c.god, h('br'), c.star, h('br'), c.gate, h('br'), `${c.sky}${c.extra}／${earthText}`);
        })))) ];
  }

  // ---------- 紫微：十二宫，点哪宫看哪宫 ----------
  function ziwei(v, fresh) {
    const POS = { 巳: [1, 1], 午: [2, 1], 未: [3, 1], 申: [4, 1], 辰: [1, 2], 酉: [4, 2], 卯: [1, 3], 戌: [4, 3], 寅: [1, 4], 丑: [2, 4], 子: [3, 4], 亥: [4, 4] }, out = h('div.card', { 'aria-live': 'polite' });
    const star = (x) => h('span', null, x.name, x.change ? h('em', { 'data-c': x.change }, x.change) : null);
    const buttons = v.cells.map((c, i) => {
      const [x, y] = POS[c.branch], b = h('button.cell', { type: 'button', style: `grid-area:${y}/${x};--d:${i * 70}ms`, 'aria-label': `${c.name}，${c.main.map((s) => s.name).join('、') || '没有主星'}` }, h('span.main-star', null, c.main.length ? c.main.map(star) : h('span.muted', null, '借星')), h('span.minor', null, c.minor.map(star)), h('span.foot', null, h('b', null, c.name + (c.body ? '·身' : '')), c.stem + c.branch));
      b.onclick = () => { buttons.forEach((o) => o.classList.toggle('on', o === b)); out.replaceChildren(h('p.muted', null, c.about), h('h3', null, c.name + (c.main.length ? ' · ' + c.main.map((s) => s.name).join('、') : '')), h('p', null, c.text)); };
      return b;
    });
    buttons[0].click();
    return [
      h('p.muted', null, v.lunar),
      h('div.split-stage', null,
        h('div.stage-visual', null,
          h('div.palaces' + (fresh ? '.fresh' : ''), null, buttons, h('div.hub', null, h('p.muted', null, v.ju), h('p.han', null, v.lead.map((s) => s.name).join(' ')), h('p.muted', null, v.empty ? '命宫借来的主星' : '命宫主星'))),
          h('p.muted.center', null, '轻触宫格，查看该宫详解')),
        h('div.stage-body', null,
          out,
          h('h2', null, '你的主星'),
          v.lead.map((s) => h('div.card', null, h('p.muted', null, s.like), h('h3', null, s.name), h('p', null, s.text))))),
      notes(v), ask(v),
      h('div.card.vip-cta', null, h('h3', null, '想看得更细'), h('p.muted', null, '紫微深度解读会再讲三方四正联动、身宫重心和生年四化落宫。'), h('a.button', { href: '#/deep-ziwei' }, '紫微深度解读（会员）'))];
  }

  // ---------- 印度占星 ----------
  const HP = [[160, 78], [80, 34], [34, 80], [80, 160], [34, 240], [80, 288], [160, 242], [240, 288], [286, 240], [240, 160], [286, 80], [240, 34]], TINY = { sun: '日', moon: '月', mars: '火', mercury: '水', jupiter: '木', venus: '金', saturn: '土', rahu: '罗', ketu: '计' };
  function diamond(v) {
    const { s, svg, word } = Art, out = [s('rect', { x: 2, y: 2, width: 316, height: 316, rx: 4, class: 'dia' }), s('path', { d: 'M2 2 L318 318 M318 2 L2 318 M160 2 L318 160 L160 318 L2 160Z', class: 'dia-line' })];
    HP.forEach(([x, y], i) => {
      const here = v.bodies.filter((b) => b.house === i + 1).map((b) => TINY[b.key]), per = [0, 3, 6, 9].includes(i) ? 4 : 2, rows = [];
      while (here.length) rows.push(here.splice(0, per).join(' '));
      out.push(word(x, y - rows.length * 9 - 2, ((v.lagna + i) % 12) + 1, 'dia-no'), rows.map((r, j) => word(x, y + 6 + (j - (rows.length - 1) / 2) * 18, r, 'dia-word')));
    });
    return svg(320, 320, '印度式命盘，最上面的菱形是第一宫', 'diamond', out);
  }
  function jyotish(v) {
    const m = v.moonStar;
    return [
      m ? h('div.split-stage', null,
        h('div.stage-visual', null, h('div.stage', null, Scene.mansion(m))),
        h('div.stage-body', null,
          h('p.eyebrow', null, 'NAKSHATRA · 月亮星宿'),
          h('h2.big-name', null, m.name),
          h('p.muted', null, `${m.sanskrit} · 象征是${m.symbol}` + (m.pada ? ` · 第 ${m.pada} 段` : '')),
          h('p.lead', null, m.text),
          v.compare ? h('div.card', null, h('h3', null, '星座怎么变了？'), h('p', null, v.compare)) : null,
          v.period ? h('div.card', null, h('p.row', null, h('span.name', null, `当前大运 · ${v.period.name}`), tag(`${v.period.from} - ${v.period.to}`, 'gold')), h('p', null, v.period.text), h('p.muted', null, '印度占星把一生分成几段，每段由一颗星当主题。只说重心，不说好坏。')) : null)) : null,
      notes(v),
      !m && v.compare ? h('div.card', null, h('h3', null, '星座怎么变了？'), h('p', null, v.compare)) : null,
      !m && v.period ? [h('h2', null, '现在走的大运'), h('div.card', null, h('p.row', null, h('span.name', null, v.period.name), tag(`${v.period.from} 到 ${v.period.to} 年`, 'gold')), h('p', null, v.period.text))] : null,
      v.full ? [h('h2', null, '印度菱形命盘'), h('div.plate', null, diamond(v)), h('p.muted.center', null, `上升是${v.lagnaName}。最上面的菱形是第一宫，逆时针数；小数字是星座的序号。`)] : null,
      h('details.gap', null, h('summary', null, '全部星体位置'), h('div', null, h('table', null, h('thead', null, h('tr', null, h('th', null, '星'), h('th', null, '位置'), v.full ? h('th', null, '宫位') : null)), h('tbody', null, v.bodies.map((b) => h('tr', null, h('td', null, b.name), h('td', null, b.vague ? '要有时间才知道' : `${b.signName} ${b.deg}°${String(b.min).padStart(2, '0')}′`), v.full ? h('td', null, `${b.house} · ${v.houses[b.house - 1]}`) : null)))))), ask(v)];
  }
  return { fan, plumPick, meihua, liuyao, xiaoliu, qimen, ziwei, jyotish };
};
