"""首页的今日运势，有两种。给用户看的话都在 luck_text.py，只说看得见的事，不出现术语；依据单独放在 why、marks、sky。

mine：按本人的星盘，看当天中午天上的星碰到出生盘的哪颗星、月亮走到自己的第几宫，每个人不一样。
luck：没有出生资料时，按太阳星座看个大概，同一个星座的人都一样。
星级都是由星的位置算出来的，不是随机数；最低两星，不吓人。
"""
from datetime import datetime, timedelta

from luck_text import CALM, FILL, SAY, SPELL, WEATHER
from astro import ASPECTS, BEIJING, DO, NAME, SIGNS, chart, gap, house_of, jd_of, lon

DATES = ['3.21-4.19', '4.20-5.20', '5.21-6.21', '6.22-7.22', '7.23-8.22', '8.23-9.22', '9.23-10.23', '10.24-11.22', '11.23-12.21', '12.22-1.19', '1.20-2.18', '2.19-3.20']
LEVEL = {2: '慢一点', 3: '平稳', 4: '比较顺', 5: '挺顺'}
LUCKY_COLORS = [
    ('奶油黄', '#f8df81'), ('冰川蓝', '#8ec5fc'), ('浅丁香', '#c7b8ff'), ('珊瑚粉', '#ffa6b8'),
    ('薄荷绿', '#8ce0c3'), ('珍珠白', '#eef1f8'), ('雾霾蓝', '#95b3e8'), ('暖杏色', '#f6c69f'),
    ('樱花粉', '#f7b7d2'), ('晴空蓝', '#7dd3fc'), ('浅琥珀', '#f4ca78'), ('柔雾紫', '#bca8f0'),
]


def _lucky(sign, date):
    seed = date.toordinal() * 13 + sign * 7
    color, hex_code = LUCKY_COLORS[(seed * 3 + sign) % len(LUCKY_COLORS)]
    return {
        'num': (seed % 89) + 10,
        'color': color,
        'hex': hex_code,
    }


def _score(raw_val):
    return max(64, min(95, int(round(44.6 + raw_val * 9.5))))      # 3.2 正好是 75 分：够 75 说顺的话，不够才提醒


def _line(key, val, mine, house_text, date, shift):
    """这一方面今天说哪句话。碰到了就说碰到的，没碰到就说平常的一天；同一种情况的几句话按日期轮着用。"""
    n, good = date.toordinal() + shift, _score(val) >= 75
    top = next((x for x in mine if (x['force'] > 0) == good and x['to'] in SAY[key]), None)
    if top:
        lines = SAY[key][top['to']][0 if good else 1]
        return lines[n % len(lines)], top
    return (house_text if n % 2 else CALM[key][n // 2 % len(CALM[key])]), None


def _sky_like(score, date):
    for least, icon, word, lines in WEATHER:
        if score >= least:
            return {'icon': icon, 'word': word, 'text': lines[date.toordinal() % len(lines)]}


EASE = {0: 1, 2: 1, 10: 1, 4: 2, 8: 2, 3: -1, 9: -1}      # 隔几个星座：三分和六分顺，四分别扭，其余不加不减
# 月亮走到第几宫：标题、感情、工作、心情、(适合, 先放放) 两组，按月亮在星座的前半和后半选
MOON = [
    ('先照顾自己的感觉', '今天你的情绪写在脸上，对方看得出来。想要什么就直说，别等人猜。', '适合开个头，先做自己能定的那部分。', '感觉来得快，也去得快，不用急着下结论。', (('主动约一次', '替别人做决定'), ('换个新样子', '赌气不回消息'))),
    ('把心放稳一点', '比起甜言蜜语，你更想看到对方做了什么。也可以想想，自己给了什么。', '适合理账、整理手头的东西，慢工出细活。', '吃好睡好，心情就会稳。', (('一起吃顿饭', '为面子花钱'), ('算清一笔账', '拿钱试探感情'))),
    ('话说开了就轻松', '适合聊天，短一点、多几次，比一次长谈有用。', '消息和杂事会多，先回最要紧的那条。', '脑子转得快，睡前少看手机。', (('发出那条消息', '在群里争对错'), ('问一句“你怎么想”', '反复翻聊天记录'))),
    ('想回到熟悉的地方', '今天需要的是安心，不是热闹。在一起不说话也可以。', '先把手上的做完，再接新活，会很顺手。', '容易想起以前的事，想一想就好，不必当真重来。', (('早点回家', '翻旧账'), ('给家里打个电话', '把沉默当冷淡'))),
    ('允许自己开心一下', '有好感可以表现出来，玩笑和小惊喜都合适。已经在一起的，安排一次约会。', '点子多，先挑一个做出来。', '适合玩、看展、做喜欢的事。', (('穿喜欢的衣服出门', '用忽冷忽热试探'), ('夸对方一句具体的', '把暧昧当承诺'))),
    ('把小事理顺', '关心藏在小事里：提醒吃饭、顺手帮个忙。也别只挑毛病。', '适合处理积压的细节，列个单子一项项划掉。', '累了会变得挑剔，先休息再说话。', (('帮对方做件小事', '替对方改毛病'), ('早睡一小时', '边累边谈感情'))),
    ('重心在两个人之间', '今天很在意对方怎么看你。先听完，再说自己的。', '适合谈合作、对一对分工。', '别人的情绪容易影响你，分清哪份是自己的。', (('认真听完一次', '逼对方马上表态'), ('把期待说清楚', '拿别人作比较'))),
    ('有些话要慢慢说', '想要更深的连接，也更怕受伤。能说到哪一步，就先说到哪一步。', '适合查清楚细节，尤其是钱和约定。', '心思重的时候，写下来比憋着好。', (('说一件真心话', '查对方手机'), ('把边界讲明白', '在半夜做决定'))),
    ('看远一点', '聊聊以后想去哪、想过什么样的日子，会比聊眼前更近。', '适合学习、写方案，或者请教有经验的人。', '想出去走走，换个地方就松快了。', (('计划一次短途', '许做不到的诺'), ('聊聊将来', '讲大道理'))),
    ('先把正事做好', '忙起来容易忽略人，提前说一声就不会误会。', '今天容易被看见，把最重要的一件做完整。', '责任感重，也记得给自己留点空。', (('提前说今天会忙', '用工作躲开问题'), ('交一份完整的结果', '在人前争输赢'))),
    ('和朋友多走动', '好感可能从朋友开始，已经在一起的也可以一起见见朋友。', '适合找人搭把手，别一个人扛。', '和聊得来的人待一会儿，会轻松很多。', (('约老朋友见面', '让朋友替你传话'), ('参加一次聚会', '在朋友圈喊话'))),
    ('给自己留点安静', '不想说话不等于不在乎，告诉对方你需要一点时间就好。', '适合收尾和复盘，不急着开新的头。', '容易累，早点休息，明天再想。', (('独处半小时', '钻牛角尖'), ('写下最近的感受', '猜对方没说的话'))),
]
# 金星走到第几宫，大约一个月换一次：这阵子感情里的主题
VENUS = ['你比平时更有吸引力，大方一点。', '你在意踏实和长久。', '聊得来，比什么都重要。', '你想要家的感觉。', '适合心动，也适合重新约会。', '感情在日常里慢慢长。', '两个人的事放在前面。', '你想要的是信任，不是表面。', '不一样的人会吸引你。', '你希望关系能被认真对待。', '从朋友做起也很好。', '有些喜欢，先放在心里也行。']


def _day(sign, date):
    jd = jd_of(datetime(date.year, date.month, date.day, 12, tzinfo=BEIJING))
    at = {b: lon(b, jd) for b in ('moon', 'venus', 'mercury', 'mars', 'jupiter')}
    house = {b: (int(x // 30) - sign) % 12 for b, x in at.items()}
    ease = {b: EASE.get(n, 0) for b, n in house.items()}
    h = house['moon']
    raw = {'love': 3 + ease['venus'] * 0.6 + ease['moon'] * 0.4 + (h in (4, 6)) - (h in (7, 11)) * 0.5,
           'work': 3 + ease['mars'] * 0.4 + ease['mercury'] * 0.4 + (h in (1, 5, 9)) - (h == 11) * 0.5,
           'mood': 3 + ease['moon'] * 0.6 + ease['jupiter'] * 0.4 + (h == 10) * 0.5 - (h == 11) * 0.8}
    title, love, work, mood, pairs = MOON[h]
    good, skip = pairs[int(at['moon'] % 30 >= 15)]
    rows = []
    for key, name, words in (('love', '感情', love), ('work', '工作', work), ('mood', '心情', mood)):
        n = max(2, min(5, int(raw[key] + 0.5)))
        rows.append({'key': key, 'name': name, 'stars': n, 'score': _score(raw[key]), 'level': LEVEL[n], 'text': _line(key, 3, [], words, date, sign)[0]})
    score = round(sum(r['score'] for r in rows) / len(rows))
    return {'date': date.isoformat(), 'title': title, 'score': score, 'sky': _sky_like(score, date), 'lucky': _lucky(sign, date), 'rows': rows, 'good': good, 'skip': skip, 'theme': VENUS[house['venus']],
            'why': f'今天中午月亮在{SIGNS[int(at["moon"] // 30)]}座，是你的第 {h + 1} 宫；金星在{SIGNS[int(at["venus"] // 30)]}座，是第 {house["venus"] + 1} 宫。'}


def _tomorrow(d):
    """看明天时，文字里的“今天”换成“明天”。"""
    turn = lambda s: s.replace('明天再想', '睡醒再想').replace('今天', '明天')
    d['why'], d['sky']['text'] = turn(d['why']), turn(d['sky']['text'])
    if d.get('fill'):
        d['fill'] = turn(d['fill'])
    for r in d['rows']:
        r['text'] = turn(r['text'])
    return d


def luck(sign, today):
    days = [_day(sign, today), _tomorrow(_day(sign, today + timedelta(days=1)))]
    return {'sign': sign, 'name': SIGNS[sign] + '座', 'days': days}


def sign_of(birth):
    """生日当天中午太阳在哪个星座。生在换星座那天的人，以本命星盘为准。"""
    y, m, d = map(int, birth['date'].split('-'))
    return int(lon('sun', jd_of(datetime(y, m, d, 12, tzinfo=BEIJING))) // 30)


# ---------- 按本人星盘 ----------
# 每一方面看出生盘的哪几颗星，数字是分量
CARE = {'love': {'venus': 1.0, 'moon': 0.6, 'mars': 0.5}, 'work': {'mc': 1.0, 'sun': 0.7, 'mercury': 0.7, 'saturn': 0.6}, 'mood': {'moon': 1.0, 'asc': 0.8, 'sun': 0.4}}
AREA = {t: name for key, name in (('mood', '心情'), ('work', '工作'), ('love', '感情')) for t, w in CARE[key].items() if w == max(v.get(t, 0) for v in CARE.values())}      # 碰到哪颗星，主要说的是哪一方面
ORB = {'moon': 6, 'sun': 2.5, 'mercury': 2.5, 'venus': 2.5, 'mars': 2.5}      # 其余走得慢的星，只算 1.2 度以内
HEAVY = ('mars', 'saturn', 'uranus', 'neptune', 'pluto')
SKY = ('moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto')
MOVES = {**{k: dict(v) for k, v in DO.items()}}
MOVES['soft']['moon'] = '感觉比较顺，想做什么就去做。'
MOVES['hard']['moon'] = '情绪起伏会大一点，先缓一缓再回应。'
MOVES['joint']['moon'] = '这方面的感受会特别明显，留意自己想要什么。'


def _hours(targets, date):
    """月亮今天几点正好碰到出生盘的星：给出顺的和要慢一点的时段，只看早上七点到晚上十一点。"""
    start = jd_of(datetime(date.year, date.month, date.day, 7, tzinfo=BEIJING))
    track, found = [lon('moon', start + i / 24) for i in range(17)], []
    for t, y in targets.items():
        for angle, _, kind, _ in ASPECTS:
            for goal in {(y + angle) % 360, (y - angle) % 360}:
                off = [(x - goal + 180) % 360 - 180 for x in track]
                for i in range(16):
                    if abs(off[i]) < 5 and off[i] <= 0 < off[i + 1]:
                        found.append((7 + i, kind == 'hard'))
    out = {}
    for name, hard in (('good', False), ('slow', True)):
        for at, bad in sorted(found):
            span = [max(7, at - 1), min(23, at + 2)]
            other = out.get('good')
            if bad == hard and not (hard and other and span[0] < other[1] and other[0] < span[1]):
                out[name] = span
                break
    return out


def _spell(hits, targets, date):
    """这阵子最明显的一股劲，走到哪天为止。月亮走得太快，不算。"""
    slow = [x for x in hits if x['by'] != 'moon' and x['to'] in SPELL]
    if not slow:
        return None
    x = max(slow, key=lambda h: h['near'])
    orb, day = ORB.get(x['by'], 1.2), date
    for _ in range(40):
        after = day + timedelta(days=1)
        at = lon(x['by'], jd_of(datetime(after.year, after.month, after.day, 12, tzinfo=BEIJING)))
        if abs(abs(gap(at, targets[x['to']])) - x['angle']) > orb:
            break
        day = after
    return {'until': day.isoformat() if day > date else '', 'text': SPELL[x['to']][0 if x['force'] > 0 else 1]}


def _mine_day(c, targets, solar, date):
    jd = jd_of(datetime(date.year, date.month, date.day, 12, tzinfo=BEIJING))
    at = {b: lon(b, jd) for b in SKY}
    house = {b: house_of(at[b], c['cusps']) - 1 if c['full'] else (int(at[b] // 30) - solar) % 12 for b in ('moon', 'venus')}
    hits = []
    for m, x in at.items():
        orb = ORB.get(m, 1.2)
        for t, y in targets.items():
            for angle, name, kind, _ in ASPECTS:
                off = abs(gap(x, y) - angle)
                if off <= orb:
                    good = {'soft': 1, 'hard': -1}.get(kind, -0.5 if m in HEAVY else 0.8)
                    hits.append({'to': t, 'by': m, 'angle': angle, 'kind': kind, 'title': f'{NAME[m]}{name}你的{NAME[t]}', 'text': MOVES[kind][m], 'near': 1 - off / orb, 'force': good * (1 - off / orb)})
    h = house['moon']
    title, love, work, mood, pairs = MOON[h]
    base = {'love': (h in (4, 6)) * 0.6 - (h in (7, 11)) * 0.3, 'work': (h in (1, 5, 9)) * 0.6 - (h == 11) * 0.3, 'mood': (h in (3, 10)) * 0.4 - (h == 11) * 0.4}
    rows, used = [], []
    for key, name, words in (('love', '感情', love), ('work', '工作', work), ('mood', '心情', mood)):
        mine = sorted((x for x in hits if x['to'] in CARE[key]), key=lambda x: -abs(x['force']) * CARE[key][x['to']])
        val = 3.2 + base[key] + 1.5 * sum(x['force'] * CARE[key][x['to']] for x in mine)
        n = max(2, min(5, int(val + 0.5)))
        said, top = _line(key, val, mine, words, date, solar)
        if top:
            used.append((val, top['to']))
        rows.append({'key': key, 'name': name, 'stars': n, 'score': _score(val), 'level': LEVEL[n], 'text': said, 'sky': top and {'title': top['title'], 'text': top['text']}})
    good, skip = pairs[int(at['moon'] % 30 >= 15)]
    hits.sort(key=lambda x: -x['near'])
    where = f'第 {h + 1} 宫' + ('' if c['full'] else '（从你的太阳星座数起）')
    score = round(sum(r['score'] for r in rows) / len(rows))
    low = min(used)[1] if used else None      # 分数最低的那一方面碰到了哪一层，就补哪一层
    return {'date': date.isoformat(), 'title': title, 'score': score, 'sky': _sky_like(score, date), 'hours': _hours(targets, date), 'spell': _spell(hits, targets, date),
            'fill': low and FILL[low][date.toordinal() % 2], 'lucky': _lucky(solar, date), 'rows': rows, 'good': good, 'skip': skip, 'theme': VENUS[house['venus']],
            'marks': [{'title': x['title'], 'text': x['text'], 'kind': x['kind'], 'by': x['by'], 'to': x['to'], 'area': AREA.get(x['to'], '')} for x in hits[:5]],
            'why': f'中午月亮在{SIGNS[int(at["moon"] // 30)]}座，走到你的{where}。'}


def mine(birth, today):
    c = chart(birth)
    by = {b['key']: b for b in c['bodies']}
    targets = {k: by[k]['lon'] for k in ('sun', 'moon', 'mercury', 'venus', 'mars', 'saturn', 'asc', 'mc') if k in by and not by[k]['vague'] and (c['full'] or k != 'moon')}
    solar = by['sun']['sign']
    three = [f'{NAME[k]}{SIGNS[by[k]["sign"]]}' for k in ('sun', 'moon', 'asc') if k in by and not by[k]['vague']]
    return {'mine': True, 'full': c['full'], 'sign': solar, 'name': SIGNS[solar] + '座', 'three': three, 'days': [_mine_day(c, targets, solar, today), _tomorrow(_mine_day(c, targets, solar, today + timedelta(days=1)))]}
