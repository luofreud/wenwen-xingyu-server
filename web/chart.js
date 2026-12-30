'use strict';
// 一体化星盘工作台：合盘 / 天象 / 本命 / 行运 / 八字 / 紫微，统一切换档案、星盘换肤、推运时间步进与今日星历。
window.ChartBench = (x) => {
  const { h, api, go, toast, press, form, field, check, tag, store, Art, birthFields, readBirth, bornText, body, info, refresh, luckBirth, loadScript } = x;
  const MODES = [['pair', '合盘'], ['sky', '天象'], ['natal', '本命'], ['transit', '行运'], ['bazi', '八字'], ['ziwei', '紫微']];
  const SKINS = [['navy', '星空蓝'], ['light', '象牙白'], ['gold', '暗金']];
  const UNITS = [['hour', '时'], ['day', '日'], ['month', '月']];
  const ELEMENTS = [['火象', 'fire'], ['土象', 'earth'], ['风象', 'air'], ['水象', 'water']];
  const ASPECT_TEXT = { soft: '顺', hard: '紧', joint: '合', ingress: '换座' };
  let skin = store.get('chSkin') || 'navy', cn = store.get('chCn') !== false, hideAspects = false, unit = 'day', activePerson = null;

  const two = (n) => String(n).padStart(2, '0');
  const bjNow = () => {
    const d = new Date(Date.now() + 8 * 3600000);
    return `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())}T${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
  };
  function shiftWhen(whenStr, stepUnit, dir) {
    const [dp, tp] = whenStr.split('T');
    const [y, m, d] = dp.split('-').map(Number);
    const [hh, mm] = tp.split(':').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, hh, mm));
    if (stepUnit === 'hour') dt.setUTCHours(dt.getUTCHours() + dir);
    else if (stepUnit === 'day') dt.setUTCDate(dt.getUTCDate() + dir);
    else dt.setUTCMonth(dt.getUTCMonth() + dir);
    if (dt.getUTCFullYear() < 1900 || dt.getUTCFullYear() > 2100) return whenStr;
    return `${dt.getUTCFullYear()}-${two(dt.getUTCMonth() + 1)}-${two(dt.getUTCDate())}T${two(dt.getUTCHours())}:${two(dt.getUTCMinutes())}`;
  }
  const activeBirth = () => (activePerson ? activePerson.birth : luckBirth());
  const activeName = () => (activePerson ? activePerson.name : (info().user ? info().user.nick : '天象'));

  function modal(title, ...kids) {
    const shut = () => box.close();
    const box = h('dialog.share-dialog.ch-dlg', { 'aria-label': title },
      h('h2', null, title), kids, h('button.gap', { type: 'button', onclick: shut }, '关闭'));
    box.onclick = (e) => { if (e.target === box) shut(); };
    box.onclose = () => box.remove();
    window.addEventListener('hashchange', () => box.remove(), { once: true });
    document.body.append(box);
    box.showModal();
    return box;
  }

  function planetTable(data) {
    const mark = (b) => (b.key === 'asc' ? '↑' : b.key === 'mc' ? '⊤' : Art.glyph(b.key));
    return h('div.card.ch-table', null,
      h('table', null,
        h('thead', null, h('tr', null, ['星体', '位置', '宫位'].map((t) => h('th', null, t)))),
        h('tbody', null, data.bodies.map((b) => h('tr', null,
          h('td', null, h('span.glyph', null, mark(b)), ' ', b.name, b.retro ? h('small.muted', null, ' 逆行') : null),
          h('td', null, b.vague ? '不确定' : `${b.signName} ${b.degree}°`),
          h('td', null, b.house ? `第 ${b.house} 宫` : '—'))))));
  }

  function elementBar(data) {
    const core = data.bodies.filter((b) => !b.vague && !['asc', 'mc', 'true_node'].includes(b.key));
    const total = Math.max(1, core.length);
    return h('div.card.ch-elbar', null,
      h('p.ch-subh', null, '四元素分布'),
      h('div.ch-el-rows', null, ELEMENTS.map(([name, key], i) => {
        const list = core.filter((b) => b.sign % 4 === i);
        const pct = Math.round((list.length / total) * 100);
        return h('div.ch-el-row', null,
          h('span.ch-el-name', { 'data-e': key }, name),
          h('span.ch-el-track', null, h('span.ch-el-fill', { 'data-e': key, style: `width:${pct}%` })),
          h('b', null, list.length));
      })));
  }

  async function saveBirth(b, remember) {
    const u = info().user;
    if (remember && u) {
      await api('/birth', b);
      await refresh();
    } else if (remember) {
      try { localStorage.setItem('birth', JSON.stringify(b)); } catch (_) { /* ignore */ }
    }
    activePerson = remember ? null : { name: '临时资料', birth: b };
  }

  async function birthPrompt(needTime, title, onDone) {
    const fields = await birthFields(activeBirth(), '', needTime);
    const keep = check('remember', info().user ? '存到我的账号，下次直接看' : '记在这台设备上，下次直接看', true);
    return h('div.card.form-card.ch-form', null,
      h('h3', null, title),
      h('p.muted', null, needTime ? '这个工具需要知道出生时间与城市。' : '填一次出生资料，可一键切换本命、行运、八字与紫微。'),
      form([...fields, keep], '开始排盘', async (f) => {
        const b = readBirth(f);
        await saveBirth(b, !!f.get('remember'));
        await onDone(b);
      }));
  }

  async function openArchive(onPick) {
    const u = info().user;
    let people = [];
    if (u) {
      try { people = (await api('/people')).people; } catch (_) { /* ignore */ }
    }
    const mine = luckBirth();
    const box = modal('切换档案',
      h('div.ch-arch', null,
        h('button.ch-arch-item' + (!activePerson ? '.on' : ''), { type: 'button', onclick: () => { activePerson = null; box.close(); onPick(); } },
          h('strong', null, u ? `${u.nick}（本人）` : '我的出生资料'),
          h('small', null, mine ? bornText(mine) : '还没填写出生资料')),
        people.map((p) => h('button.ch-arch-item' + (activePerson && activePerson.id === p.id ? '.on' : ''), { type: 'button', onclick: () => { activePerson = p; box.close(); onPick(); } },
          h('strong', null, p.name),
          h('small', null, bornText(p.birth)))),
        u ? h('a.button.ch-arch-add', { href: '#/people' }, '＋ 管理亲友档案') : h('a.button.ch-arch-add', { href: '#/login' }, '登录后可保存多个亲友档案')));
  }

  async function page(tabArg) {
    const valid = MODES.some(([k]) => k === tabArg);
    let tab = valid ? tabArg : (activeBirth() ? 'natal' : 'sky');
    let whenStr = bjNow();
    let picked = null;
    let showParams = false;
    const root = h('div.ch'), stageHost = h('div'), bodyHost = h('div.ch-body');

    function wheelStage(data, scrollTarget) {
      const tip = picked ? h('div.ch-pick', { role: 'status' },
        h('b', null, picked.name),
        h('span', null, picked.vague ? '位置待定' : `${picked.signName} ${picked.degree}°` + (picked.house ? ` · 第 ${picked.house} 宫` : '') + (picked.retro ? ' · 逆行' : '')))
        : null;
      const skinIdx = Math.max(0, SKINS.findIndex(([k]) => k === skin));
      const nextSkin = SKINS[(skinIdx + 1) % SKINS.length];
      return h('div.ch-stage', { 'data-skin': skin },
        h('button.ch-pill.tl', { type: 'button', onclick: () => { skin = nextSkin[0]; store.set('chSkin', skin); drawCurrent(); toast(`已切换为${nextSkin[1]}`); } }, '✧ 换肤'),
        h('button.ch-pill.tr', { type: 'button', 'aria-pressed': showParams ? 'true' : 'false', onclick: () => { showParams = !showParams; drawCurrent(); } }, '参数'),
        h('button.ch-pill.bl', { type: 'button', onclick: () => { cn = !cn; store.set('chCn', cn); drawCurrent(); } }, cn ? '⇄ 中文' : '⇄ 符号'),
        h('button.ch-pill.br', { type: 'button', onclick: () => { if (scrollTarget && scrollTarget.isConnected) scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, '解读'),
        Art.wheel(data, {
          skin,
          cn,
          onPick: (b) => { picked = b; drawCurrent(); },
        }),
        tip);
    }

    function timeBar() {
      const unitObj = UNITS.find(([k]) => k === unit) || UNITS[1];
      const step = (dir) => { whenStr = shiftWhen(whenStr, unit, dir); drawCurrent(); };
      return h('div.ch-time', null,
        h('button.ch-step', { type: 'button', 'aria-label': '往前', onclick: () => step(-1) }, '‹'),
        h('span.ch-time-txt', null, `推运时间 ${whenStr.replace('T', ' ')}`),
        h('button.ch-unit', { type: 'button', 'aria-label': `切换步长，当前${unitObj[1]}`, onclick: () => { const idx = UNITS.findIndex(([k]) => k === unit); unit = UNITS[(idx + 1) % UNITS.length][0]; drawCurrent(); } }, unitObj[1]),
        h('button.ch-step', { type: 'button', 'aria-label': '往后', onclick: () => step(1) }, '›'));
    }

    const noteBar = () => h('p.ch-note', null, '当前内容为免费内容，仅供您在探索自我时参考，不预测未来。');

    let renderSeq = 0;
    async function drawCurrent() {
      const seq = ++renderSeq;
      const top = h('div.ch-top', null,
        h('a.ch-icon', { href: '#/', 'aria-label': '返回首页' }, '‹'),
        h('button.ch-who', { type: 'button', onclick: () => openArchive(() => drawCurrent()) }, h('span', null, activeName()), h('i', { 'aria-hidden': 'true' }, '⌄')),
        h('div.ch-top-r', null,
          h('button.ch-icon', { type: 'button', 'aria-label': '修改出生资料', onclick: async () => { const formEl = await birthPrompt(false, '修改出生资料', () => { box.close(); drawCurrent(); }); const box = modal('出生资料', formEl); } }, Art.icon('me')),
          h('button.ch-icon', { type: 'button', 'aria-label': '回到当前时间', onclick: () => { whenStr = bjNow(); picked = null; drawCurrent(); toast('已回到当前时间'); } }, '↻')));

      const tabs = h('div.ch-tabs', { role: 'tablist', 'aria-label': '排盘切换' },
        MODES.map(([k, name]) => h('button', { type: 'button', role: 'tab', 'aria-selected': k === tab ? 'true' : 'false', onclick: () => { tab = k; picked = null; history.replaceState(null, '', '#/chart/' + k); drawCurrent(); } }, name)));

      root.replaceChildren(top, tabs, stageHost, bodyHost);
      bodyHost.replaceChildren(h('p.muted.center.ch-wait', null, '正在排盘…'));

      try {
        if (tab === 'sky') {
          const data = await api(`/sky-chart?when=${encodeURIComponent(whenStr)}`);
          if (seq !== renderSeq) return;
          const ephem = h('section.card.ch-ephem', null,
            h('div.ch-ephem-h', null, h('h3', null, '今日星历'), h('button.link', { type: 'button', onclick: () => { tab = 'natal'; picked = null; drawCurrent(); } }, '看我的本命 ›')),
            data.ephemeris.length ? h('ul.ch-tl', null, data.ephemeris.map((ev) => h('li', { 'data-k': ev.kind },
              h('time', null, ev.time),
              h('span.ch-tl-dot', { 'aria-hidden': 'true' }),
              h('span.ch-tl-txt', null, ev.title),
              ev.kind !== 'ingress' ? h('em.ch-tl-tag', { 'data-k': ev.kind }, ASPECT_TEXT[ev.kind] || '') : null)))
              : h('p.muted', null, '这一天月亮没有形成主要准确相位或换座，按平常节奏过就好。'),
            h('a.ch-banner', { href: '#/year' }, h('span', null, h('b', null, `${info().year.year} 年运`), h('small', null, '按你自己的星盘看全年节奏')), Art.icon('arrow', 'ico-xs')));
          stageHost.replaceChildren(wheelStage(data, ephem), timeBar(), noteBar());
          bodyHost.replaceChildren(ephem, showParams ? planetTable(data) : '');
          return;
        }

        if (tab === 'natal') {
          const b = activeBirth();
          if (!b) {
            stageHost.replaceChildren();
            bodyHost.replaceChildren(await birthPrompt(false, '填写出生资料看本命星盘', () => drawCurrent()));
            return;
          }
          const run = await api('/run/natal', b);
          if (seq !== renderSeq) return;
          const v = run.view;
          const readBox = h('section.ch-reads', null,
            h('h3.ch-sec-t', null, '核心三要素'),
            v.three.map((t, i) => h('details.ch-det', { open: i === 0 }, h('summary', null, t.title), h('div', null, h('p.muted', null, t.about), h('p', null, t.text)))),
            h('h3.ch-sec-t', null, '五颗个人星'),
            v.more.map((t) => h('details.ch-det', null, h('summary', null, t.title), h('div', null, h('p.muted', null, t.about), h('p', null, t.text)))),
            h('a.button.main.ch-cta', { href: '#/deep' }, '查看全盘深度解读'));
          stageHost.replaceChildren(wheelStage(v, readBox), noteBar());
          bodyHost.replaceChildren(h('p.ch-born', null, bornText(v.birth)), elementBar(v), readBox, showParams ? planetTable(v) : '');
          return;
        }

        if (tab === 'transit') {
          const b = activeBirth();
          if (!b) {
            stageHost.replaceChildren();
            bodyHost.replaceChildren(await birthPrompt(false, '填写出生资料看行运', () => drawCurrent()));
            return;
          }
          const [skyData, lk] = await Promise.all([api(`/sky-chart?when=${encodeURIComponent(whenStr)}`), api('/luck', b)]);
          if (seq !== renderSeq) return;
          const marks = (lk.luck && lk.luck.days && lk.luck.days[0] && lk.luck.days[0].marks) || [];
          const hitBox = h('section.card.ch-ephem', null,
            h('div.ch-ephem-h', null, h('h3', null, '今日行运触发'), h('a', { href: '#/transits' }, '三十天行运 ›')),
            marks.length ? h('ul.ch-tl', null, marks.map((m) => h('li', { 'data-k': m.kind },
              h('span.ch-tl-dot', { 'aria-hidden': 'true' }),
              h('div', null, h('strong', null, m.title), h('p.muted', null, m.text)))))
              : h('p.muted', null, '今天天上的星没有紧密碰到你盘里的核心星体，按平常节奏过就好。'));
          stageHost.replaceChildren(wheelStage(skyData, hitBox), timeBar(), noteBar());
          bodyHost.replaceChildren(hitBox, showParams ? planetTable(skyData) : '');
          return;
        }

        if (tab === 'pair') {
          stageHost.replaceChildren();
          const b = activeBirth();
          let people = [];
          if (info().user) {
            try { people = (await api('/people')).people; } catch (_) { /* ignore */ }
          }
          const oName = h('input', { name: 'o_name', maxlength: 12, placeholder: '例如 TA', autocomplete: 'off' });
          const oBirthWrap = h('div', null, await birthFields(people[0] ? people[0].birth : null, 'o_'));
          const pickSel = people.length ? field('从亲友档案选对方', h('select', { onchange: async (e) => {
            const p = people[e.target.value];
            oName.value = p ? p.name : '';
            oBirthWrap.replaceChildren(...(await birthFields(p ? p.birth : null, 'o_')).filter(Boolean));
          } }, h('option', { value: '' }, '不选，自己填'), people.map((p, i) => h('option', { value: i }, p.name)))) : null;
          const outBox = h('div');
          const meWrap = h('div', null, b ? h('p.ch-born', null, `甲方（${activeName()}）：${bornText(b)}`) : await birthFields(null, ''));
          bodyHost.replaceChildren(
            h('div.card.form-card.ch-form', null,
              h('h3', null, '双人合盘'),
              h('p.muted', null, '不打分，不说配不配。也可以发链接让对方自己填。'),
              form([meWrap, pickSel, field('对方称呼', oName), oBirthWrap, check('agreed', '对方已满 18 岁，并且同意我看这段关系', false)], '生成合盘', async (f) => {
                const meBirth = b || readBirth(f);
                if (!b) await saveBirth(meBirth, true);
                const other = { ...readBirth(f, 'o_'), name: String(f.get('o_name') || '').trim() };
                const res = await api('/run/pair', { ...meBirth, other, agreed: !!f.get('agreed') });
                outBox.replaceChildren(body('pair', res.view, false));
                outBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }),
              h('a.button.ch-cta', { href: '#/duo' }, '不方便问生日？发链接让 TA 自己填')),
            outBox);
          return;
        }

        if (tab === 'bazi' || tab === 'ziwei') {
          stageHost.replaceChildren();
          const b = activeBirth();
          if (!b || (tab === 'ziwei' && (!b.time || !b.city))) {
            bodyHost.replaceChildren(await birthPrompt(tab === 'ziwei', tab === 'bazi' ? '填写出生资料排八字' : '填写出生时间与城市排紫微', () => drawCurrent()));
            return;
          }
          await loadScript('/scenes.js');
          const res = await api('/run/' + tab, b);
          if (seq !== renderSeq) return;
          bodyHost.replaceChildren(
            noteBar(),
            h('div.ch-east', null, body(tab, res.view, false)),
            h('a.button.main.ch-cta', { href: tab === 'bazi' ? '#/deep-bazi' : '#/deep-ziwei' }, tab === 'bazi' ? '查看八字深度解读' : '查看紫微深度解读'));
        }
      } catch (e) {
        if (seq !== renderSeq) return;
        bodyHost.replaceChildren(h('div.card', null, h('p.error', null, e.message || '排盘没有成功，请再试一次')));
      }
    }

    await drawCurrent();
    return root;
  }

  return { page };
};
