"""八字排盘，只做基础结果：四柱、藏干、十神、五行个数和日主说明。

口径：立春换年，节气换月，23 点换日；时辰用当地标准时间（夏令时先换回来），不自动改成真太阳时，
真太阳时会换时辰的话写在提示里。节气用太阳的实际黄经判断，不查表。
"""
import math
from datetime import datetime, timedelta, timezone
from functools import lru_cache

import astro

STEMS, BRANCHES = '甲乙丙丁戊己庚辛壬癸', '子丑寅卯辰巳午未申酉戌亥'
ANIMALS = '鼠牛虎兔龙蛇马羊猴鸡狗猪'
WUXING = '木火土金水'
STEM_WX = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]
BRANCH_WX = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4]
HIDDEN = ['癸', '己癸辛', '甲丙戊', '乙', '戊乙癸', '丙庚戊', '丁己', '己丁乙', '庚壬戊', '辛', '戊辛丁', '壬甲']
GODS = [('比肩', '劫财'), ('食神', '伤官'), ('偏财', '正财'), ('七杀', '正官'), ('偏印', '正印')]   # 阴阳相同、阴阳不同
GOD_SAY = {'比肩': '自己人、同伴，也说的是自主', '劫财': '分享和竞争', '食神': '表达、享受和才艺', '伤官': '有主见，想说不一样的话', '偏财': '灵活的机会，对人大方', '正财': '踏实的收入，实际的事',
           '七杀': '压力、挑战和魄力', '正官': '规矩、责任和名声', '偏印': '独特的想法，喜欢钻研', '正印': '学习、保护和被照顾'}
MASTER = ['像一棵大树：想往上长，有原则，不容易弯。累的时候，也可以靠一靠别人。', '像花草藤蔓：柔软，会找路，能适应不同的环境。别忘了自己想往哪边长。', '像太阳：热情，坦白，愿意照亮别人。也要给自己留点休息的时间。', '像灯火：细心，温暖，懂得看人。别为了照亮别人，把自己耗完。',
          '像高山：稳重，守信，让人觉得靠得住。偶尔也可以改改主意。', '像田地：包容，肯花时间，会照顾事情慢慢长大。别什么都往自己身上揽。', '像矿石和刀斧：直接，讲义气，做事干脆。话说出口前可以缓一缓。', '像珠玉：讲究，敏锐，对自己有要求。不完美的时候，也值得被喜欢。',
          '像江河：想得快，走得远，不喜欢被困住。有时候要定一个方向。', '像雨露：安静，细腻，能慢慢影响别人。有感受的时候，可以早点说出来。']
WX_SAY = ['生长、计划和往前走', '热情、表达和被看见', '稳定、信用和照顾', '规则、判断和做决定', '思考、流动和休息']
EDGE = '八字是传统文化里的一套说法，用来帮你想事情，不能预测会发生什么，也不说命好命坏。不同流派的排法会有差别。'


def god(day, other):
    turn = (STEM_WX[other] - STEM_WX[day]) % 5
    return GODS[turn][(other - day) % 2]


def _year_month(jd, year):
    """返回年柱、月柱的序号（甲子是 0）和月令序号。year 是那一刻的公历年。"""
    sun = astro.lon('sun', jd)
    month = int((sun - 315) % 360 // 30)                      # 寅月是 0
    y = year - (1 if 270 <= sun < 315 and astro_month(jd) < 3 else 0)
    y60 = (y - 4) % 60
    stem = ((y60 % 5) * 2 + 2 + month) % 10
    branch = (month + 2) % 12
    return y60, next(n for n in range(60) if n % 10 == stem and n % 12 == branch)


def astro_month(jd):
    """北京时间的月份，用来分清 12 月和 1 月。"""
    return (datetime(2000, 1, 1, 12, tzinfo=timezone.utc) + timedelta(days=jd - 2451545)).astimezone(astro.BEIJING).month


def _solar(moment, longitude):
    """真太阳时：经度差加上均时差。"""
    utc = moment.astimezone(timezone.utc)
    b = math.radians(360 * (utc.timetuple().tm_yday - 81) / 364)
    return utc.replace(tzinfo=None) + timedelta(minutes=longitude * 4 + 9.87 * math.sin(2 * b) - 7.53 * math.cos(b) - 1.5 * math.sin(b))


@lru_cache(maxsize=256)
def _pillars(born, clock, city):
    notes, vague = [], []
    if clock:
        _, _, long, zone = astro.CITIES[city]
        moment = datetime.fromisoformat(f'{born}T{clock}').replace(tzinfo=astro.ZoneInfo(zone))
        dst = moment.dst() or timedelta()
        if dst:
            notes.append('出生那天实行夏令时，已经换回标准时间。')
        local = moment.replace(tzinfo=None) - dst
        jd = astro.jd_of(moment)
        hour = (local.hour + 1) // 2 % 12
        solar_dt = _solar(moment, long)
        sun_hour = (solar_dt.hour + 1) // 2 % 12
        if sun_hour != hour:
            notes.append(f'这里按标准时间排，是{BRANCHES[hour]}时。如果按当地的真太阳时，会是{BRANCHES[sun_hour]}时，有的老师会用那一种。')
        if (solar_dt + timedelta(hours=1)).date() != (local + timedelta(hours=1)).date():
            shift = '前一天' if (solar_dt + timedelta(hours=1)).date() < (local + timedelta(hours=1)).date() else '后一天'
            notes.append(f'按真太阳时算已经跨日，日柱也会变成{shift}的。如果接近午夜出生，建议两个日期都看看。')
        if local.hour == 23:
            notes.append('23 点以后，这里算第二天的日柱。也有流派算当天。')
    else:
        local = datetime.fromisoformat(f'{born}T12:00')
        start = astro.jd_of(local.replace(hour=0, tzinfo=astro.BEIJING))
        jd, hour = start + .5, None
        notes.append('没有填出生时间，所以没有时柱。如果是夜里 23 点以后出生，日柱会是后一天的。')
        a, b = _year_month(start, _beijing_year(start)), _year_month(start + 1, _beijing_year(start + 1 - 1e-4))
        vague = [i for i in (0, 1) if a[i] != b[i]]
        if vague:
            notes.append('那天正好换节气，没有出生时间，就分不清是换之前还是换之后，' + '和'.join(('年柱', '月柱')[i] for i in vague) + '先不显示。')
    y60, m60 = _year_month(jd, _beijing_year(jd))
    d60 = ((local + timedelta(hours=1)).date().toordinal() + 1721425 + 49) % 60
    out = [None if 0 in vague else y60, None if 1 in vague else m60, d60, None]
    if hour is not None:
        stem = ((d60 % 5) * 2 + hour) % 10
        out[3] = next(n for n in range(60) if n % 10 == stem and n % 12 == hour)
    return out, notes


def _beijing_year(jd):
    return (datetime(2000, 1, 1, 12, tzinfo=timezone.utc) + timedelta(days=jd - 2451545)).astimezone(astro.BEIJING).year


def bazi(birth):
    pillars, notes = _pillars(birth['date'], birth['time'], birth['city'])
    day = pillars[2] % 10
    columns, count, gods = [], [0] * 5, []
    for i, (name, n) in enumerate(zip(('年柱', '月柱', '日柱', '时柱'), pillars)):
        if n is None:
            columns.append({'name': name, 'stem': None})
            continue
        s, b = n % 10, n % 12
        count[STEM_WX[s]] += 1
        count[BRANCH_WX[b]] += 1
        said = '日主' if i == 2 else god(day, s)
        if i != 2 and said not in gods:
            gods.append(said)
        columns.append({'name': name, 'god': said, 'stem': STEMS[s], 'stemWx': STEM_WX[s], 'branch': BRANCHES[b], 'branchWx': BRANCH_WX[b],
                        'hidden': [{'stem': x, 'god': god(day, STEMS.index(x))} for x in HIDDEN[b]]})
    top = max(count)
    most, none = [i for i in range(5) if count[i] == top], [i for i in range(5) if not count[i]]
    text = '比较多的是' + '、'.join(WUXING[i] for i in most) + '，说的是' + '；'.join(WX_SAY[i] for i in most) + '。'
    if none:
        text += '没有出现的是' + '、'.join(WUXING[i] for i in none) + '。没有不等于不好，也不用特意去补。'
    return {'title': '八字排盘', 'birth': birth, 'columns': columns, 'animal': ANIMALS[pillars[0] % 12] if pillars[0] is not None else '',
            'master': {'title': f'日主是{STEMS[day]}{WUXING[STEM_WX[day]]}', 'text': MASTER[day]}, 'elements': [{'name': WUXING[i], 'n': count[i]} for i in range(5)], 'elementText': text,
            'gods': [{'name': g, 'text': GOD_SAY[g]} for g in gods], 'ask': '日主的说法里，哪一句像你，哪一句不像？', 'notes': notes, 'edge': EDGE}


LIUHE = {
    frozenset('子丑'): ('土', '子丑合', '做事喜欢先有踏实着落，细水长流。'),
    frozenset('寅亥'): ('木', '寅亥合', '想法一动就容易连起来，适合边聊边推进。'),
    frozenset('卯戌'): ('火', '卯戌合', '心里重情义，对认可的事愿意投入热情。'),
    frozenset('辰酉'): ('金', '辰酉合', '讲究分寸和实用，做事有条理。'),
    frozenset('巳申'): ('水', '巳申合', '脑子转得快，变化多，也懂得找变通办法。'),
    frozenset('午未'): ('土', '午未合', '外热内稳，愿意照顾身边人，重视温暖感。'),
}
LIUCHONG = {
    frozenset('子午'): ('子午冲', '一静一动、一冷一热，心里常在稳妥和冲劲之间来回换挡。'),
    frozenset('丑未'): ('丑未冲', '容易在“先忍一忍”和“干脆摊开说”之间拉扯，慢慢练会边界。'),
    frozenset('寅申'): ('寅申冲', '喜欢新变化，也爱自己拿主意，节奏快时记得留喘气空隙。'),
    frozenset('卯酉'): ('卯酉冲', '一边想柔软照顾，一边想照规矩办，说清楚优先级会轻松很多。'),
    frozenset('辰戌'): ('辰戌冲', '习惯反复掂量旧经验和现实条件，适合把想不清楚的事写下来。'),
    frozenset('巳亥'): ('巳亥冲', '直觉敏锐、心思活跃，遇到变动时先安顿好作息再做决定。'),
}
SANHE = [
    (set('申子辰'), '水局', '思考、流动和应变比较顺手，适合在交流和研究里找方向。'),
    (set('亥卯未'), '木局', '生长和协作的劲头足，愿意慢慢培养一件事或一段关系。'),
    (set('寅午戌'), '火局', '行动力和表达欲比较明显，认准目标后容易带着热情往前走。'),
    (set('巳酉丑'), '金局', '讲逻辑、重落地，擅长把零散的事整理出秩序和标准。'),
]
SEASON_SAY = [
    ('同旺', '月令与日主同一类五行，自己的节奏感较强。做事容易先按自己的想法走，也适合多听听不同意见。'),
    ('生扶', '月令在生扶日主，底气和学习接纳能力往往不错。遇到难处时，不妨主动向信得过的人请教。'),
    ('泄耗', '月令在引导日主往外表达或做事，想法和付出往往比较活跃。注意留出固定休息时间，别一口气透支。'),
    ('克制', '月令给日主带来一定的规则和要求，容易在压力下打磨出耐心。把大任务拆成小步骤会更稳。'),
    ('财耗', '月令偏重实际结果与目标感，容易惦记“怎么做才有用”。偶尔允许自己只图开心做点小事。'),
]
YEAR_SAY = {
    '比肩': '这一年重心偏向自己做主，适合把界线画清楚、找回自己的节奏。',
    '劫财': '人际往来、合作与比较会多一些，提前说好分工和预算会更顺。',
    '食神': '适合表达、创作、享受生活的小确幸，也适合把手艺打磨得更细腻。',
    '伤官': '点子多、想换做法，说话和提意见前稍微放慢半拍会更容易被听见。',
    '偏财': '灵活的机会和社交开销可能增加，做大决定前先给自己留一两天冷静期。',
    '正财': '更适合脚踏实地经营日常、整理财务和积累长期有用的东西。',
    '七杀': '会遇到需要扛起来的新挑战，先守住作息和底线，一次解决一件事。',
    '正官': '规矩、职责和被看见的机会增多，适合按计划兑现承诺。',
    '偏印': '适合安静独处、学习小众兴趣或换一种角度重新理解旧问题。',
    '正印': '适合充电、休整、靠近能给你稳定支持的人和环境。',
}


def deep(birth, year=None):
    """八字深度解读：全盘十神分布、地支合冲、月令节奏与近三年流年主题。"""
    base = bazi(birth)
    pillars, _ = _pillars(birth['date'], birth['time'], birth['city'])
    day_stem = pillars[2] % 10
    god_counts = {}
    branches = []
    for i, n in enumerate(pillars):
        if n is None:
            continue
        s, b = n % 10, n % 12
        branches.append(BRANCHES[b])
        if i != 2:
            g = god(day_stem, s)
            god_counts[g] = god_counts.get(g, 0) + 1
        for ch in HIDDEN[b]:
            g = god(day_stem, STEMS.index(ch))
            god_counts[g] = god_counts.get(g, 0) + 1
    god_list = sorted(god_counts.items(), key=lambda x: (-x[1], x[0]))
    top_gods = [{'name': k, 'n': v, 'text': GOD_SAY[k]} for k, v in god_list]

    relations, seen = [], set()
    bset = set(branches)
    for trio, label, desc in SANHE:
        if trio <= bset:
            relations.append({'kind': '三合', 'title': f'{"".join(sorted(trio))}三合{label}', 'text': desc})
    for i in range(len(branches)):
        for j in range(i + 1, len(branches)):
            pair = frozenset((branches[i], branches[j]))
            if pair in seen or branches[i] == branches[j]:
                continue
            if pair in LIUHE:
                seen.add(pair)
                _, title, desc = LIUHE[pair]
                relations.append({'kind': '六合', 'title': title, 'text': desc})
            elif pair in LIUCHONG:
                seen.add(pair)
                title, desc = LIUCHONG[pair]
                relations.append({'kind': '六冲', 'title': title, 'text': desc})

    season = None
    if pillars[1] is not None:
        m_branch = pillars[1] % 12
        turn = (BRANCH_WX[m_branch] - STEM_WX[day_stem]) % 5
        idx = {0: 0, 4: 1, 1: 2, 3: 3, 2: 4}[turn]
        label, desc = SEASON_SAY[idx]
        season = {'branch': BRANCHES[m_branch], 'wx': WUXING[BRANCH_WX[m_branch]], 'label': label, 'text': desc}

    base_year = year if year is not None else int(birth['date'][:4])
    years = []
    for y in (base_year, base_year + 1, base_year + 2):
        y60 = (y - 4) % 60
        s, b = y60 % 10, y60 % 12
        g = god(day_stem, s)
        years.append({'year': y, 'pillar': STEMS[s] + BRANCHES[b], 'god': g, 'text': YEAR_SAY[g]})

    return {
        'title': '八字深度解读',
        'birth': birth,
        'master': base['master'],
        'elements': base['elements'],
        'elementText': base['elementText'],
        'gods': top_gods,
        'relations': relations,
        'season': season,
        'years': years,
        'notes': base['notes'],
        'ask': '这三年里，哪个主题最贴近你最近心里正在琢磨的事？',
        'edge': EDGE + '这里不讲“补五行”或命运好坏，只把传统结构当成认识自己节奏的参考。',
    }
