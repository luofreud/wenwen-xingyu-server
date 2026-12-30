/* 人生预演：没定的事，先走一遍看看。上面是故事，下面是画面和流程。
   两种走法：上面这件写好的示例，不用登录、不接 AI；用户自己的事，要登录，由后台的 walk_story.py 一段一段写。
   答案、经过和走到哪里都只记在这台设备上（示例在 walkFilm，自己的事在 walkOwn），后台不存。
   一天写四样：过了几天、发生的事、感受、想法，外加这件事凭什么这么写。
   别人的大决定不替 TA 写，由用户来猜（第二个路口）。
   第三段接在“猜 TA 怎么回”后面，结尾接在第三个路口后面，所以 3 段中间、3 段后面、9 个结尾，一共 27 条路。
   {why} 这类记号，用用户前面回答的内容填。 */
const WalkStory = {
  title: '要不要跟 TA 复合',
  asks: [
    ['why', '当初为什么分开？', [
      ['离得太远', { why: '离得远，见一次要坐四个小时的车', issue: '离得远', ask: '以后在哪里过', same: '还是在两个城市' }],
      ['老是吵架', { why: '老为小事吵，吵完谁也不理谁', issue: '老吵架', ask: '吵起来怎么办', same: '一急还是会呛人' }],
      ['慢慢淡了', { why: '消息越回越少，后来就没话说了', issue: '越来越淡', ask: '忙的时候怎么说一声', same: '忙起来还是半天没消息' }],
    ]],
    ['gap', '分开多久了？', [['一两个月', { gap: '一个多月' }], ['半年左右', { gap: '半年' }], ['一年以上', { gap: '一年多' }]]],
  ],
  // [过了几天, 发生的事, 感受, 想法, 凭什么]
  open: {
    days: [
      [1, '翻到以前一起吃饭的照片。分开{gap}了，当初是因为{why}。', '舍不得，也有点不甘心。', '我想的是 TA 这个人，还是想有个人陪？', '你说的'],
      [3, '问了共同的朋友。朋友说 TA 还在原来的公司，别的没多说。', '听到 TA 好好的，放心了，又有点失落。', '问来问去，不如想想{issue}这件事，变了没有。', '假设'],
      [3, '写了一条消息，问 TA 最近好不好。写完放着，没有发。', '怕 TA 不回，更怕只回一个“嗯”。', '再拖下去，我每天都会想这件事。', '假设'],
    ],
    fork: ['消息写好了，怎么办？', [['meet', '往前一步', '约 TA 当面聊聊'], ['say', '说出来', '发消息，把当初的事说清楚'], ['wait', '先放一放', '先过一个月自己的日子']]],
  },
  middle: {
    meet: {
      days: [
        [1, '我把消息改成一句：周六有空吗，想当面聊聊。晚上十点，TA 回了：有空。', '一下子精神了，接着开始紧张。', '见了面第一句说什么，我还没想好。', '你选的'],
        [6, '在以前常去的面馆见面。聊了半小时工作，没人提以前。', '熟悉，又有点生分。', '不能吃完就走，来都来了。', '假设'],
        [0, '出门的时候我说，{issue}那件事，我这段时间想过。TA 听着，没有接话。', '说出来了，手心是热的。', '该说的我说了，剩下的看 TA。', '你选的'],
      ],
      hard: '第 14 天，那顿饭吃到最后，谁都没有先提以前。',
    },
    say: {
      days: [
        [1, '我发了一长段，把当初{issue}的事说了，也写了哪些是我没做好的。', '发完很轻松，过了十分钟又想撤回。', '写的都是真话，不撤了。', '你选的'],
        [2, 'TA 回：看到了，我想想。', '有回音就不算坏，可是心悬着。', '“想想”是多久，我没有问。', '假设'],
        [5, '又过了五天，没有新消息。我没有追着问。', '着急，也有点委屈。', '话已经说清楚了，再催就变味了。', '假设'],
      ],
      hard: '第 15 天，话都发出去了，一直没有下文。',
    },
    wait: {
      days: [
        [8, '把周末排满了，学游泳，见老朋友。那条消息还在草稿里。', '累，但是踏实。', '原来不想这件事的时候，我也过得下去。', '你选的'],
        [22, '一个月过去，想起 TA 的次数少了。路过那家面馆，还是停了一下。', '有点酸，没有以前那么难受。', '还会停下来，说明这件事没完。', '假设'],
        [1, '我把草稿删短，只留一句：最近好吗，想跟你聊聊{issue}那件事。发了。', '比一个月前平静。', '这次不是因为冲动。', '假设'],
      ],
      hard: '第 37 天，以为放下了，又在面馆门口停住了。',
    },
  },
  guess: ['你猜，TA 多半会怎么回？', [['yes', '愿意谈', '可以再谈谈，但别急着定'], ['no', '不愿意', '谢谢你，可是不想回头了'], ['slow', '没准话', '最近有点乱，再看看吧']]],
  later: {
    yes: {
      days: [
        [4, 'TA 说，可以再谈谈，但不想马上说在一起。我们说好一个星期见一次。', '高兴，又不敢太高兴。', '慢一点也好，上次就是太急了。', '你猜的'],
        [21, '见了三次，前两次都挺好。第三次说到{ask}，两个人都不说话了。', '心往下沉，这个场面太熟了。', '人是回来了，可是{same}。', '你说的'],
      ],
      fork: ['老问题又出来了，怎么办？', [['rule', '说出来', '定一条两个人都做得到的规矩'], ['hide', '先放一放', '先不提，好好相处再说'], ['end', '停下', '承认过不去，好好说再见']]],
    },
    no: {
      days: [
        [3, 'TA 说：谢谢你告诉我，可是我不想回头了。', '难受，也有一点松快，总算有了回话。', '我听懂了，只是还不想承认。', '你猜的'],
        [7, '照常上班，照常吃饭。晚上把对话又看了一遍。', '丢脸，还有点生自己的气。', '再看多少遍，那句话也不会变。', '假设'],
      ],
      fork: ['TA 说了不，接下来呢？', [['box', '停下', '收好东西，不再联系'], ['thanks', '说出来', '回一句心里话，就到这里'], ['again', '往前一步', '过一阵子，再问一次']]],
    },
    slow: {
      days: [
        [5, 'TA 说：最近有点乱，再看看吧。没有说到哪一天。', '不上不下，比听到“不”还难受。', '这算是给我留门，还是不好意思说？', '你猜的'],
        [21, '三个星期里聊过四次，每次都是我先开口。', '有点累，也有点不值。', '我在等一个 TA 没有答应过的东西。', '假设'],
      ],
      fork: ['要一直等下去吗？', [['date', '说出来', '告诉 TA，我再等十天'], ['still', '先放一放', '不催，也不再先开口'], ['leave', '停下', '告诉 TA，我不等了']]],
    },
  },
  ends: {
    rule: { name: '慢慢来', days: [
      [5, '我们说好一条：每次见面，只说一件心里不舒服的事，说完就放下。', '踏实了一些。', '比起“以后会好的”，我更信这个。', '你选的'],
      [40, '大半做到了。有两次没做到，第二天补上了。算不算在一起，还没有人说。', '安心，偶尔还是会担心。', '问题还在，只是现在说得开了。', '假设']],
      letter: ['还在见面。{issue}的事说得开了，关系还没有定。', '有一条做得到的规矩。', '这条规矩，我自己做得到吗？'] },
    hide: { name: '又绕回来', days: [
      [15, '这些天都挺开心。谁也没有提{ask}。', '开心，心里又留着一块不敢碰。', '不提，是因为没事了，还是因为怕？', '你选的'],
      [20, '因为一件小事，又绕回了那个老问题。和上次差不多。', '泄气。', '绕了一圈，还是要面对它。', '前面发生过的']],
      letter: ['还没有散，可是又走到了上次停住的地方。', '舍不得那些开心的日子。', '这件事不说，它自己会好吗？'] },
    end: { name: '好好说再见', days: [
      [2, '我说，这件事我们都过不去，就到这里吧。说完陪 TA 走到了车站。', '难过，没有后悔。', '这次是好好说完的，不像上次。', '你选的'],
      [30, '把 TA 的书寄了回去。晚上一个人去吃了那家面。', '有点空，面还是好吃的。', '不用再猜如果了。', '假设']],
      letter: ['没有复合，话都说完了。', '真的试过一次。', '我要的是和好，还是一个说法？'] },
    box: { name: '收进盒子', days: [
      [1, '把 TA 的东西装进一个盒子，放到柜子最上面。', '舍不得扔，也不想再看见。', '先放着，不用今天就想通。', '你选的'],
      [30, '有一天忙到晚上，才发现一整天没有想起这件事。', '有点意外，也轻松。', '原来是这样一点一点过去的。', '假设']],
      letter: ['没有复合，日子慢慢过顺了。', '得到了一句准话。', 'TA 说不，我能不能就当成答案？'] },
    thanks: { name: '说完了', days: [
      [1, '我回：知道了，谢谢你说得这么直接。那段日子，我挺感谢你。', '打字的时候哭了一会儿。', '这句不是为了让 TA 改主意。', '你选的'],
      [30, 'TA 没有再回，我也没有等。', '平静。', '那句话说出去，就算放下了。', '假设']],
      letter: ['没有复合，该说的都说了。', '说完了想说的那句话。', '有没有哪句话，不说会后悔？'] },
    again: { name: '听明白了', days: [
      [30, '过了一个月，我又问了一次。TA 的回答和上次一样。', '丢脸，心里却安静了。', '第一次我没信，这次信了。', '你选的'],
      [3, '我把对话收了起来，决定不问第三次。', '难受，但是不乱了。', 'TA 说了两次，我该听进去了。', '前面发生过的']],
      letter: ['没有复合，这次我听明白了。', '同一句话听到第二遍。', '再问一次，是为了 TA，还是为了我自己？'] },
    date: { name: '自己定日子', days: [
      [1, '我说，我愿意再等十天。到时候没有说法，我就往前走了。', '说完有点怕，也有了底气。', '这不是吓唬 TA，我是真的这么想。', '你选的'],
      [10, '第十天，还是没有准话。我没有再往后延。', '失望，可是不用再猜了。', '没有回答，我也可以自己定。', '假设']],
      letter: ['没有等到准话，我自己定了。', '给等待定了一个日子。', '我愿意等几天？过了那天怎么办？'] },
    still: { name: '停在原地', days: [
      [7, '我没有先开口。一个星期，对话停在原来那句。', '头两天总想看，后来好一点。', '原来一直是我在往前走。', '你选的'],
      [23, 'TA 发来一次问候，聊了几句，又停了。', '有点高兴，很快就过去了。', '这样算什么，我说不清。', '假设']],
      letter: ['没有断，也没有往前。花在上面的心思少了。', '不催 TA，也不逼自己。', '如果一直是这样，我接受吗？'] },
    leave: { name: '我先放下', days: [
      [1, '我说，我不等了，你也别有负担。', '说出口的时候，比想的容易。', '早一点说，也许早一点轻松。', '你选的'],
      [24, '周末和朋友去爬山，一天没怎么惦记这件事。', '腿很酸，心里不沉了。', '这一步是我自己走的。', '假设']],
      letter: ['没有复合，是我先放下的。', '不想再把日子停在这里。', '我是真的不想等了，还是想让 TA 着急？'] },
  },
};

/* 画面和流程照罗导项目的 walk-ui.js，用户要求保持一样：
   门口说一件事 → 听 → 问你几句 → 还有谁 → 进门 → 一天一天自动放 → 三个岔路口 → 拆信 → 回去重选、放在一起看。
   me 是正在走的那一件：demo 是示例；自己的事多出 case、seal 和 nodes（走过的每一段，按选的路编号）。 */
const TRAITS = {
  mars: ['一急就想马上动手', '动得慢，也不轻易松手', '说动就动，手上同时好几件', '先顾着人，绕着弯使劲', '要做就做得漂亮，不肯认输', '一样一样做，做不细就难受', '要人推一把才动', '憋着劲，认准了不回头', '说走就走，不爱等', '按计划来，能熬', '不按老办法来，越催越不动', '凭感觉动，劲头忽高忽低'],
  mercury: ['想到就说，不绕弯', '想得慢，想定了难改', '同时好几个念头，想到就说', '先看对方脸色再开口', '说话要算数，喜欢自己拿主意', '总在挑哪里会出错', '两边都想一遍，难下结论', '心里有话不全说', '说话直，先说了再想', '事情要先列清楚', '想法跟别人不一样，讲道理', '凭感觉想，说不太清楚'],
  venus: ['喜欢就要，热得快', '舍不得安稳的日子', '图新鲜，怕闷', '看重家里人，念旧', '要面子，怕被看低', '看重有没有用，不乱花', '怕伤和气，想两边都好', '要么全心，要么不要', '看重自在，不愿被拴住', '看重长久，花钱有数', '要有自己的空间', '心软，怕别人失望'],
  moon: ['难受了就发出来，过得也快', '难受了要吃好睡好，慢慢缓', '难受了要找人说', '难过的时候要有人陪', '难受了想有人夸一句', '难受了就找事做', '难受了还想着别得罪人', '难受了谁也不说，自己记着', '难受了就想走开', '难处自己扛', '难受了先讲道理', '难受了就躲起来，容易心软'],
  sun: ['想自己闯出来', '想过得稳当', '想多见多试', '想有个安稳的落脚处', '想被人看见', '想做个有用的人', '想有人一起商量着过', '想把一件事做到底', '想去更远的地方', '想做出点样子', '想按自己的样子过', '想做点心里认的事'],
};
const ACTS = { mars: '做事', mercury: '说话', venus: '看重', moon: '难过时', sun: '骨子里' };

const Walk = (x) => {
  const S = WalkStory, KEY = 'walkFilm', TEMPER = '念旧，容易往回看';
  const SIGNS = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
  const SAID = { ev: '', feel: '我的感受', think: '我的想法' };
  const SHOWN = [{ t: '示例', x: '写好的示例，不是按你的星盘写的' }];
  const RISK = /不想活|自杀|自残|轻生|想死|打我|家暴|威胁|杀/;
  const OWN = 'walkOwn', KEPT = 10, TRY = ['想从老家去成都，一直没下决心', '朋友借了我三万两年没还，要不要开口', '想辞职考研，又怕考不上'];
  let host = null, run = 0, timer = 0, tick = 0, at = 0, said = '', me = null, demo = null, list = [], signs = null;

  // 替用户去走的人：默认统一形象，文字里不写“她”或“他”
  const face = () => '/walk-long.svg';
  const el = (t, c, text) => { const n = document.createElement(t); if (c) n.className = c; if (text != null) n.textContent = text; return n; };
  const btn = (c, text, f) => { const b = el('button', c, text); b.type = 'button'; b.onclick = f; return b; };
  const pace = () => window.WalkPace || 1;      // 检查时调快
  const blank = () => ({ answers: [], ta: null, self: {}, picks: [], ended: [] });
  const read = (key, none) => { try { return JSON.parse(localStorage.getItem(key)) || none; } catch (_) { return none; } };
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(demo)); localStorage.setItem(OWN, JSON.stringify(list)); } catch (_) { /* 记不住就这一次有效 */ } };
  const user = () => (x.info().user || {}).name || '', fake = () => x.info().ai.mode === 'mock';
  // 一台设备可能几个人用，只看自己的
  const mine = () => list.filter((s) => s.user === user());
  const node = (picks, i) => me.nodes[picks.slice(0, i).join('')];
  const title = () => (me === demo ? S.title : me.text);

  /* ---------- 故事：27 条路，拼出走到现在的每一天 ---------- */
  const forkOf = (picks, i) => (me !== demo ? [node(picks, i).show.ask, node(picks, i).show.ways.map(([how, text], k) => [String(k), how, text])] : i === 0 ? S.open.fork : i === 1 ? S.guess : S.later[picks[1]].fork);
  const chosen = (picks, i) => forkOf(picks, i)[1].find(([k]) => k === picks[i]);
  const theirs = (i) => (me === demo ? i === 1 : node(me.picks, i).show.ta);      // 这个路口由对方定，用户来猜
  const asked = (s) => (/[？?]$/.test(s) ? s : s.replace(/。$/, '') + '？');
  const dot = (s) => (/[。？！]$/.test(s) ? s : s + '。');
  function trip(answers, picks) {
    if (me && me !== demo) {
      const parts = [...picks, ''].map((_, i) => node(picks, i).show), L = parts[parts.length - 1].letter;
      return { parts: parts.map((p) => p.days), letter: picks.length === 3 ? { hard: dot(L.最难), lines: [dot(L.结果), dot(L.留下), L.问自己] } : null };
    }
    const words = Object.assign({}, ...S.asks.map(([, , list], i) => (list[answers[i]] || list[0])[1]));
    const fill = (s) => s.replace(/\{(\w+)\}/g, (_, k) => words[k]);
    const [a, b, c] = picks, from = [S.open, a && S.middle[a], b && S.later[b], c && S.ends[c]].filter(Boolean);
    let day = 0;
    const parts = from.map((p, n) => p.days.map(([gap, did, feel, think, by]) => {
      day += gap;
      const why = { 你说的: '出发前你答过：' + words.why, 你选的: n ? chosen(picks, n - 1)[2] : '', 你猜的: n ? '你猜 TA 会说：' + chosen(picks, n - 1)[2] : '', 前面发生过的: '接着前面走过的日子', 假设: '你没说过，按常见的情况写的' }[by];
      return { d: day, same: gap === 0, lines: [{ k: 'ev', x: fill(did), by: [{ t: by, x: why }] }, { k: 'feel', x: fill(feel), by: SHOWN }, { k: 'think', x: fill(think), by: SHOWN }] };
    }));
    return { parts, letter: c ? { name: S.ends[c].name, hard: S.middle[a].hard, lines: S.ends[c].letter.map(fill) } : null };
  }
  const span = () => {
    const all = Object.keys(S.middle).flatMap((a) => Object.keys(S.later).flatMap((b) => S.later[b].fork[1].map(([c]) => trip([], [a, b, c]).parts[3].slice(-1)[0].d)));
    return `${Math.min(...all)} 到 ${Math.max(...all)} 天，三个岔路口`;
  };
  // 照你的脾气多半会选哪个：火星看冲不冲，月亮看说不说
  function own(ways) {
    const rush = signs ? (signs.mars ?? 1) % 2 === 0 : me.self.fire === 'rush', tell = signs ? [0, 3].includes((signs.moon ?? 1) % 4) : me.self.moon === 'tell';
    return ways.findIndex(([, how]) => how === (rush ? '往前一步' : tell ? '说出来' : '先放一放'));
  }

  /* ---------- 画面 ---------- */
  function stop() { clearTimeout(timer); clearInterval(tick); }
  let atDoor = false;
  function screen(back, dawn, ...nodes) {
    stop(); run += 1;
    host.classList.toggle('dawn', !!dawn); host.classList.toggle('home', atDoor);
    const top = el('div', 'top');
    const out = btn('', '‹', back || (() => { location.hash = '#/'; }));
    out.setAttribute('aria-label', back ? '返回' : '返回首页');
    top.append(out, el('b', '', '人生预演'), el('span', '', !me || me === demo ? (atDoor ? '' : '示例故事') : fake() ? '模拟的 AI' : 'AI 生成'));
    host.replaceChildren(top, ...nodes);
    window.scrollTo(0, 0);
  }
  const later = (ms, then) => { const mine = run; timer = setTimeout(() => { if (mine === run && host.isConnected) then(); }, ms * pace()); };
  function door(away) {
    const w = el('div'), d = el('div', 'door'), i = el('img');
    i.src = face(); i.alt = '另一个你站在亮着灯的门口';
    d.append(i); w.append(d, el('div', 'floor'));
    if (away) requestAnimationFrame(() => requestAnimationFrame(() => w.classList.add('away')));
    return w;
  }
  const row = (a, b) => { const p = el('p'); p.append(el('small', '', a), el('span', '', b)); return p; };

  /* ---------- 写下这件事 ---------- */
  function home(error) {
    const f = el('form'), t = el('textarea'), go = el('button', 'main', '说给另一个你听'), past = el('div', 'past'), note = el('p', 'note', typeof error === 'string' ? error : ''), tries = el('div', 'chips tries');
    const w = x.info().ai.walks, own = mine();
    me = demo;
    t.rows = 2; t.maxLength = 120; t.value = said; t.placeholder = '写下来就行，像跟熟人说话一样'; t.setAttribute('aria-label', '你一直没定的事');
    note.setAttribute('role', 'alert'); go.type = 'submit'; go.disabled = !!user() && !w.left; f.append(t, go);
    f.onsubmit = (e) => { e.preventDefault(); said = t.value.trim(); if (said.length < 2) return t.focus(); listen(); };
    TRY.forEach((s) => tries.append(btn('', s, () => { t.value = s; t.focus(); })));
    if (own.length || demo.on) past.append(el('p', 'q', '走过的事'));
    const row_ = (s, name) => past.append(btn('', name + (s.picks.length === 3 ? '（看信）' : '（接着走）'), () => { me = s; if (s.picks.length === 3) letter(); else film(); }));
    own.forEach((s) => row_(s, s.text));
    if (demo.on) row_(demo, S.title + '（示例）');
    atDoor = true;
    screen(null, false, door(), el('h1', '', '你一直没定的是什么事？'), el('p', 'sub', '什么事都行。另一个你先去走一遍，一天一天走给你看。'), f, note,
      el('p', 'small', (user() ? (w.left ? `今天还能走 ${w.left} 件。` : `今天的 ${w.most} 件走完了，明天再去。`) : `登录后每天能走 ${w.most} 件。`)
        + (fake() ? '现在是模拟的 AI，按几种常见情形写，用来试流程，还没有真的读懂你的事。' : `你写的会发给 AI（${x.info().ai.who}）来写经过，请不要写姓名、电话。`) + '走过的只记在这台设备上。'),
      btn('plain', '先看一个示例', () => { me = demo; atDoor = false; hush(() => { Object.assign(demo, blank(), { ended: demo.ended }); question(0); }); }), tries, past);
    atDoor = false;
  }
  function hush(then) { screen(home, false, door(), el('p', 'wait fade', '另一个你在听。')); later(1900, then); }
  function care() {
    screen(home, false, door(), el('h1', '', '这件事，不能拿来试'), el('p', 'sub', '你的安全比推演要紧。'),
      el('p', '', '现在有危险，先打 110。心里撑不住，可以打 12356 全国统一心理援助热线，有人听你说。'), btn('plain', '回到门口', () => { said = ''; home(); }));
  }
  function sorry(head, why) { screen(home, false, door(), el('h1', 'fade', head), el('p', 'sub', why), btn('main', '换个说法', home)); }
  // 请求和画面一起等，画面至少停够 ms；用户走开了就不再动画面
  async function wait(ms, work, then, fail) {
    const now = run;
    let got, wrong = null;
    try { [got] = await Promise.all([work(), new Promise((ok) => { setTimeout(ok, ms * pace()); })]); } catch (e) { wrong = e; }
    if (now !== run || !host.isConnected) return;
    if (wrong && wrong.status === 401) return x.login(said);
    if (wrong) fail(wrong.message); else then(got);
  }
  function listen() {
    if (RISK.test(said)) return care();
    if (!user()) {
      return screen(home, false, door(), el('h1', 'fade', '登录后，就去走你这件事'), el('p', 'sub', '你写的这句先留着，登录完回来接着说。'), btn('main', '登录或注册', () => x.login(said)), btn('plain', '回到门口', home));
    }
    me = { ...blank(), user: user(), text: said, ask: [], nodes: {} };
    screen(home, false, door(), el('p', 'wait fade', '另一个你在听。'), ...(fake() ? [] : [el('p', 'sub', '大约十秒。')]));
    wait(1900, () => x.api('/walk/hear', { text: said }), (r) => {
      if (r.risk) return care();
      if (r.stop) return sorry('这件事走不了', r.stop);
      if (r.unclear) return sorry('没听明白是什么事', '多写半句：想做什么，或者卡在哪儿。');
      Object.assign(me, { heard: r.heard, seal: r.seal, ask: r.heard.setup.ask });
      question(0);
    }, home);
  }

  /* ---------- 问你几句 ---------- */
  const steps = () => [...(me === demo ? S.asks.map((q, i) => () => pick(q, i)) : me.ask.map((q, i) => () => answer(q, i))), who, ...(signs ? [] : [
    () => tap('遇到事，你一般怎么动？', 'fire', [['rush', '一急就想马上动手'], ['slow', '先看看再说，动得慢']]),
    () => tap('难过的时候，你一般怎么办？', 'moon', [['tell', '要有人陪，说出来才好'], ['hide', '自己扛着，不想让人知道']])])];
  function question(i) { at = i; const q = steps(); if (i < q.length) q[i](); else set(); }
  const prev = () => (at ? question(at - 1) : home());
  const step = () => el('p', 'step', `${at + 1} / ${steps().length}`);
  const quotes = (list) => { const c = el('div', 'chips'); list.forEach(([text, f]) => c.append(btn('quote', text, f))); return c; };
  function pick([, words, list], i) {
    screen(prev, false, door(), step(), el('h1', 'fade', words), quotes(list.map(([name], n) => [name, () => { me.answers[i] = n; question(at + 1); }])));
  }
  function answer(q, i) {
    const money = i === me.heard.setup.money, f = el('form'), n = el('input'), own = el('div', 'own'), ok = el('button', 'main', '就这样');
    n.setAttribute('aria-label', q); n.required = true;
    if (money) Object.assign(n, { type: 'number', inputMode: 'numeric', min: 0, max: 99999999, step: 1, placeholder: '填个数' }); else Object.assign(n, { type: 'text', maxLength: 60, placeholder: '一句话就行' });
    if (me.answers[i] && me.answers[i] !== '不好说') n.value = money ? parseInt(me.answers[i], 10) : me.answers[i];
    own.append(n); if (money) own.append(el('span', '', '块'));
    ok.type = 'submit'; f.append(own, ok);
    f.onsubmit = (e) => { e.preventDefault(); const v = n.value.trim(); if (!v) return n.focus(); me.answers[i] = money ? Math.round(+v) + ' 块' : v; question(at + 1); };
    screen(prev, false, door(), step(), el('h1', 'fade', asked(q)), ...(money ? [el('p', 'sub', '往后花多少、剩多少，照这个数算。')] : []), f, btn('plain', '不好说', () => { me.answers[i] = '不好说'; question(at + 1); }));
  }
  function tap(q, key, choices) {
    screen(prev, false, door(), step(), el('h1', 'fade', q), el('p', 'sub', '还没有你的星盘，先照你说的来。'), quotes(choices.map(([v, text]) => [text, () => { me.self[key] = v; question(at + 1); }])));
  }
  function who() {
    const d = el('details'), g = el('div', 'signs');
    d.append(el('summary', '', '我只知道 TA 的星座'), g);
    SIGNS.forEach((s, n) => g.append(btn('', s, () => look({ sun: n }))));
    screen(prev, false, step(), el('h1', 'fade', '这件事里，还有谁？'), el('p', 'sub', '带上 TA，走到要猜 TA 的时候，会把 TA 的脾气放在旁边。'),
      quotes([['就我自己', () => { me.ta = null; question(at + 1); }], ['填 TA 的生日', () => birth()]]), d);
  }
  function birth(v = {}, error = '') {
    const f = el('form', 'birth'), note = el('p', 'note', error), go = el('button', 'main', '看看 TA 的脾气');
    note.setAttribute('role', 'alert'); go.type = 'submit';
    const field = (label, key, type, need) => { const l = el('label', '', label), n = el('input'); n.type = type; n.name = key; n.value = v[key] || ''; n.required = need; l.append(n); f.append(l); return n; };
    field('生日（公历）', 'date', 'date', true); field('出生时间，不知道就空着', 'time', 'time', false);
    field('出生城市，填了时间才用得上', 'city', 'text', false).maxLength = 60;
    f.append(note, go);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(f)), mine = run;
      go.disabled = true;
      try { const got = await x.api('/temper', data); if (mine === run) look(got); } catch (err) { if (mine === run) birth(data, err.message); }
    };
    screen(who, false, step(), el('h1', 'fade', 'TA 是哪天生的？'), el('p', 'sub', '只用来算一次，生日不保存。'), f);
  }
  const tempers = (s) => Object.keys(ACTS).filter((k) => s[k] != null).map((k) => row(ACTS[k], TRAITS[k][s[k]]));
  function look(s) {
    const card = el('div', 'temper fade');
    card.append(...tempers(s));
    screen(who, false, step(), el('h1', 'fade', 'TA 平时是这样的'), el('p', 'sub', '只当平时的样子，关键的决定不替 TA 做。'), card,
      btn('main', '带上 TA', () => { me.ta = s; question(at + 1); }), btn('plain', '换一个', who));
  }

  /* ---------- 进门，去走 ---------- */
  function set() {
    const card = el('div', 'temper fade'), own = me !== demo;
    card.append(row('这件事的脾气', own ? me.heard.setup.temper : TEMPER), row('要走多久', own ? `大约 ${me.heard.setup.days} 天，三个岔路口` : span()));
    if (!own) { me.on = true; me.picks = []; keep(); }
    screen(home, false, door(true), el('p', 'wait fade', '另一个你进门了。'), card, ...(own ? slow() : []));
    if (own) write('', 4200, () => question(0)); else later(4200, film);
  }
  const slow = () => (fake() ? [] : [el('p', 'small', '大约十几秒，慢的时候要一分钟。')]);
  /* 写一段。写好了先收下，再看用户还在不在这个画面 */
  function write(path, ms, back) {
    const s = me, first = !s.case;
    const body = first ? { heard: s.heard, seal: s.seal, answers: s.answers, ta: s.ta, ...(signs ? { signs } : { fire: s.self.fire, moon: s.self.moon }) }
      : { case: s.case, seal: s.seal, path, parts: [...path].map((_, i) => ({ raw: s.nodes[path.slice(0, i)].raw, seal: s.nodes[path.slice(0, i)].seal })) };
    wait(ms, async () => {
      const r = await x.api('/walk/go', body);
      if (!r.node) return r;
      s.nodes[path] = r.node; x.info().ai.walks.left = r.left;
      if (first) {
        Object.assign(s, { case: r.case, seal: r.seal, on: true }); delete s.heard; delete s.answers; delete s.self; delete s.ask; said = '';
        const others = list.filter((o) => o.user !== s.user);
        list = [s, ...mine()].slice(0, KEPT).concat(others);
      }
      s.picks = [...path]; keep();
      return r;
    }, (r) => { if (r.risk) care(); else if (r.stop) sorry('这件事走不了', r.stop); else film(); },
    (message) => screen(home, false, door(), el('h1', '', '这一段没走成'), el('p', 'sub', message), btn('main', '再走一次', () => { screen(home, false, door(), el('p', 'wait fade', '又去了。'), ...slow()); write(path, 1900, back); }), btn('plain', first ? '回去改改' : '回到岔路口', back)));
  }
  function go(n, key) {
    const picks = [...me.picks.slice(0, n), key], ta = theirs(n), text = chosen(picks, n)[2], card = el('div', 'temper fade'), path = picks.join(''), fresh = me !== demo && !me.nodes[path];
    if (!fresh) { me.picks = picks; keep(); }
    card.append(row(ta ? '你猜 TA' : '你选了', text));
    screen(home, false, door(), el('p', 'wait fade', ta ? 'TA 回话了。' : '照着去做了。'), card, ...(fresh ? slow() : []));
    if (fresh) write(path, 2600, () => fork(n)); else later(2600, film);
  }

  /* ---------- 一天一天放 ---------- */
  function script(days, start) {
    const q = [];
    days.forEach((day) => {
      const gap = Math.max(1, day.d - start), one = Math.min(150, 1100 / gap);
      q.push({ day, from: Math.min(start, day.d - 1), step: one, wait: one * gap + 900 }); start = day.d;
      day.lines.forEach((o, i) => q.push({ line: o, p: (i + 1) / day.lines.length, wait: 1300 + o.x.length * 125 + (i === day.lines.length - 1 ? 1500 : 300) }));
    });
    return q;
  }
  function left(ms) { const t = Math.max(10, Math.round(ms / 10000) * 10), m = Math.floor(t / 60), r = t % 60; return (m ? m + ' 分' + (r ? ' ' : '钟') : '') + (r ? r + ' 秒' : ''); }
  function spoken(o) { const p = el('p', o.k + ' fade'); if (SAID[o.k]) p.append(el('small', '', SAID[o.k])); p.append(o.x); return p; }
  function basis(lines) {
    return lines.map((o) => { const s = el('section'), u = el('ul'); o.by.forEach((b) => { const li = el('li'), g = el('b', '', b.t); g.dataset.t = b.t; li.append(g, el('span', '', b.x)); u.append(li); }); s.append(el('p', '', o.x), u); return s; });
  }
  function showWhy(day, after) {
    const w = el('dialog');
    w.append(el('h2', '', `第 ${day.d} 天，凭什么`), ...basis(day.lines), btn('main', '知道了', () => w.close()));
    w.onclose = () => { w.remove(); after(); };
    host.append(w); w.showModal(); w.scrollTop = 0;
  }
  function track(pct) {
    const line = el('div', 'line'), fill = el('i'); line.append(fill);
    [25, 50, 75].forEach((p) => { const b = el('b'); b.style.left = p + '%'; line.append(b); });
    line.setAttribute('role', 'progressbar'); line.setAttribute('aria-label', '走到哪儿了');
    const put = (v, ms) => { fill.style.setProperty('--ms', ms + 'ms'); fill.style.width = v + '%'; line.setAttribute('aria-valuenow', Math.round(v)); };
    put(pct, 0);
    return { line, fill, put };
  }
  function windowed(t) { const w = el('div', 'win'), im = el('img'); im.src = face(); im.alt = ''; w.append(im); w.dataset.t = t; return w; }

  function film() {
    const n = me.picks.length, { parts } = trip(me.answers, me.picks), days = parts[n], end = n === 3;
    const q = script(days, n ? parts[n - 1].slice(-1)[0].d : 0), all = q.reduce((s, k) => s + k.wait, 0);
    const win = windowed('am'), head = el('h1', 'day'), purse = el('p', 'purse'), stage = el('div', 'stage'), bar = el('div', 'bar'), prog = el('div', 'prog'), say = el('span'), t = track(n * 25);
    stage.setAttribute('aria-live', 'polite'); prog.append(t.line, say);
    const place = (ms) => n * 25 + 25 * ms / all;
    let i = 0, past = 0, paused = false, now = days[0];
    const left_ = parts.slice(0, n).flat().filter((d) => d.left != null).pop(), had = left_ ? left_.left : me.case && me.case.money;
    const money = (v) => { if (v != null) purse.textContent = `手里还有 ${v} 块`; };
    money(had);
    const light = (p) => { win.dataset.t = p < 0.3 ? 'am' : p < 0.6 ? 'noon' : p < 0.9 ? 'dusk' : 'night'; };
    const name = (day, k) => (day.same ? `第 ${day.d} 天，还是这天` : `第 ${k} 天`);
    const done = () => { stop(); if (end) arrive(); else fork(n); };
    const next = () => {
      stop();
      if (!view.isConnected) return;
      if (i >= q.length) return done();
      if (document.hidden && i > 0) { paused = true; hold.textContent = '继续'; return; }      // 切走了就停着，回来再点
      const s = q[i], rest = all - past; i += 1;
      t.put(place(past), 0); void t.fill.offsetWidth; past += s.wait; t.put(place(past), paused ? 0 : s.wait * pace());
      say.textContent = rest < 9000 ? (end ? '快走完了' : '快到岔路口了') : `${end ? '走完' : `到第 ${n + 1} 个岔路口`}，大约还有 ${left(rest)}`;
      if (s.day) {
        stage.replaceChildren(); light(0); now = s.day; money(now.left);
        let k = Math.min(s.day.d, s.from + 1); head.textContent = name(now, k);
        tick = setInterval(() => { if (k >= s.day.d) return clearInterval(tick); k += 1; head.textContent = name(now, k); }, s.step * pace());
      } else { head.textContent = name(now, now.d); light(s.p); stage.append(spoken(s.line)); }
      if (!paused) timer = setTimeout(next, s.wait * pace());
    };
    const freeze = () => { clearTimeout(timer); t.fill.style.width = getComputedStyle(t.fill).width; t.fill.style.setProperty('--ms', '0ms'); };
    const act = (text, f) => btn('', text, (e) => { e.stopPropagation(); f(); });
    const hold = act('暂停', () => { paused = !paused; hold.textContent = paused ? '继续' : '暂停'; if (paused) freeze(); else next(); });
    bar.append(hold, act('这一天凭什么', () => { freeze(); showWhy(now, () => { if (!paused && view.isConnected) next(); }); }), act('跳过这段', done));
    const view = el('div', 'film');
    view.append(win, head, ...(purse.textContent ? [purse] : []), stage, prog, bar);
    view.onclick = (e) => { if (!e.target.closest('button,dialog')) next(); };
    screen(home, false, view);
    next();
  }

  /* 第 n 个岔路口（从 0 数）。走过的也能回来重选 */
  function fork(n) {
    const { parts } = trip(me.answers, me.picks), day = parts[n].slice(-1)[0], [ask, ways] = forkOf(me.picks, n), again = me.picks.length > n, ta = theirs(n), nature = ta ? -1 : me === demo ? own(ways) : node(me.picks, n).show.own;
    const c = el('div', 'chips fade'), prog = el('div', 'prog'), small = windowed('night'), stage = el('div', 'stage fork');
    ways.forEach(([key, how, text], i) => {
      const b = btn('quote', text, () => go(n, key));
      b.append(el('small', '', how + (i === nature ? ' · 你的本能' : '') + (again && me.picks[n] === key ? ' · 上次选的' : ''))); c.append(b);
    });
    prog.append(track((n + 1) * 25).line, el('span', '', `第 ${n + 1} 个岔路口，一共三个`));
    small.classList.add('small');
    day.lines.forEach((o) => stage.append(spoken(o)));
    const guess = [];
    if (ta) {
      guess.push(el('p', 'sub', '这一步不由你定。你最了解 TA，你来猜。'));
      if (me.ta) { const card = el('div', 'temper'), k = ['mercury', 'venus', 'sun'].find((s) => me.ta[s] != null); if (k) { card.append(row('TA ' + ACTS[k], TRAITS[k][me.ta[k]])); guess.push(card); } }
    }
    screen(me.picks.length === 3 ? letter : home, false, small, el('h1', 'day', `第 ${day.d} 天`), stage, el('h1', 'fork-ask', asked(ask)), ...guess, c, prog);
  }

  /* ---------- 信 ---------- */
  function arrive() {
    const e = btn('envelope', '', letter), s = el('span');
    e.setAttribute('aria-label', '拆开信'); s.append(el('i', '', '星')); e.append(s, el('b', '', '拆开'));
    screen(home, true, el('h1', 'fade', '走完了，\n另一个你带回一封信'), e);
  }
  function letter() {
    const { parts, letter: L } = trip(me.answers, me.picks), p = el('article', 'letter fade'), key = me.picks.join('-');
    if (!me.ended.includes(key)) { me.ended.push(key); keep(); }
    p.append(el('p', 'from', title()), el('p', '', L.lines[0]), el('p', '', '最难的是' + L.hard), el('p', '', '让我走到这里的，是' + L.lines[1]), el('p', 'sign', '另一个你'));
    const pi = el('div', 'pi', L.lines[2]); pi.append(el('b', '', '—— 真到了那天，问自己'));
    p.append(pi, el('p', 'real', '这是预演，不是预测。' + (me === demo ? '这是一件写好的示例，不是按你的星盘写的。' : (fake() ? '这是模拟的 AI 按常见情形写的，还没有真的读懂你的事。' : '经过由 AI 生成。') + '你没说过的事是假设的，点开“每一天，凭什么”能看到。')));
    const picks = el('div', 'road'); picks.append(el('p', 'q', '你是这样选的。点一个，回去重选'));
    [0, 1, 2].forEach((n) => { const b = btn('', chosen(me.picks, n)[2], () => fork(n)); b.prepend(el('small', '', `第 ${parts[n].slice(-1)[0].d} 天，${asked(forkOf(me.picks, n)[0])}`)); picks.append(b); });
    const rec = el('details'), box = el('div', 'rec'); rec.append(el('summary', '', '每一天，凭什么'), box);
    parts.flat().forEach((d) => box.append(el('h2', '', `第 ${d.d} 天`), ...basis(d.lines)));
    screen(home, true, p, picks, ...(me.ended.length > 1 ? [btn('main', '把走过的路放在一起看', both)] : []), rec, btn('plain', '换一件事', home), btn('plain', '删掉这件事', drop));
  }
  function both() {
    const box = el('div', 'both');
    me.ended.forEach((key) => { const path = key.split('-'), t = trip(me.answers, path), s = el('section'); s.append(el('h2', '', [0, 1, 2].map((n) => chosen(path, n)[2]).join(' → ')), el('p', '', t.letter.lines[0]), el('p', '', '最难的是' + t.letter.hard)); box.append(s); });
    screen(letter, true, el('h1', '', `${me.ended.length} 条都走过了`), el('p', 'sub', '同一件事，选得不一样。'), box, btn('main', '回到信里', letter), el('p', 'small', '这是预演，不是预测。'));
  }
  function drop() {
    screen(letter, false, el('h1', '', '删掉这件事？'), el('p', 'sub', `“${title()}”走过的每一天都会删掉，找不回来。`), btn('main', '删掉', () => { if (me === demo) demo = blank(); else list = list.filter((s) => s !== me); said = ''; keep(); home(); }), btn('plain', '留着', letter));
  }

  async function page() {
    stop();
    host = el('section'); host.id = 'walkFilm';
    if (!x.info().ai) { host.append(el('h1', '', '人生预演'), el('p', 'sub', '还没有开放。')); return host; }
    me = demo = { ...blank(), ...read(KEY, {}) };
    list = read(OWN, []); if (!Array.isArray(list)) list = [];
    list = list.filter((s) => s && s.case && s.nodes && Array.isArray(s.picks) && Array.isArray(s.ended) && [...s.picks, ''].every((_, i) => s.nodes[s.picks.slice(0, i).join('')]));
    const good = me.answers.every((n, i) => S.asks[i] && S.asks[i][2][n]) && me.picks.every((k, i) => i < 3 && chosen(me.picks, i));
    if (!good) me = demo = blank();
    said = x.said() || said;
    signs = null;
    try { const mine = x.birth(); if (mine) signs = await x.api('/temper', mine); } catch (_) { /* 没有星盘就问两句 */ }
    home();
    return host;
  }
  return { page, trip };
};
