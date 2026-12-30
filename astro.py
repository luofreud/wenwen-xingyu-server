"""星盘和天象计算。

位置全部来自 vendor/astroengine（MIT 授权），这里只做整理和配文字。
没有出生时间，就不给上升、宫位；当天会换星座的星体会标出来。整理方法参考自星宇宙项目的 natal.py。
"""
import json
import re
import sys
from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
from itertools import combinations
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'vendor'))

from zoneinfo import ZoneInfo  # noqa: E402

from astroengine import Engine  # noqa: E402
from astroengine.core import julian_day  # noqa: E402

import natal_text as T  # noqa: E402

VERSION = 'natal-1'
BEIJING = timezone(timedelta(hours=8))
CITIES = json.loads((HERE / 'content' / 'cities.json').read_text(encoding='utf-8'))
SIGNS = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼']
PLANETS = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto']
NAME = {'sun': '太阳', 'moon': '月亮', 'mercury': '水星', 'venus': '金星', 'mars': '火星', 'jupiter': '木星', 'saturn': '土星', 'uranus': '天王星',
        'neptune': '海王星', 'pluto': '冥王星', 'true_node': '北交点', 'asc': '上升', 'mc': '天顶'}
WORD = {'sun': '自我和方向', 'moon': '情绪和安全感', 'mercury': '思考和表达', 'venus': '喜欢和关系', 'mars': '行动和脾气', 'jupiter': '信念和机会', 'saturn': '责任和限制',
        'uranus': '变化和独立', 'neptune': '想象和模糊', 'pluto': '深层的转变', 'true_node': '要学着走的方向', 'asc': '给人的第一印象', 'mc': '事业和公开的样子'}
AREA = ['自己和开始的方式', '收入和自我价值', '说话、学习和身边人', '家和根基', '恋爱、创作和玩乐', '日常工作和作息', '伴侣和合作', '亲密和共同的资源', '远方、学习和信念', '事业和名声', '朋友和愿望', '独处和休整']
ASPECTS = [(0, '合', 'joint', 8), (60, '六合', 'soft', 5), (90, '刑', 'hard', 6), (120, '拱', 'soft', 6), (180, '冲', 'hard', 8)]
PHASES = ['新月', '蛾眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月']
EDGE = '占星是一种传统的象征说法，用来帮你想事情，不能预测会发生什么，也不能代替医生、律师和理财方面的专业意见。'

_engine = Engine(level='full')


def gap(a, b):
    return abs((a - b + 180) % 360 - 180)


def jd_of(moment):
    m = moment.astimezone(timezone.utc)
    return julian_day(m.year, m.month, m.day, m.hour, m.minute, m.second)


def lon(body, jd):
    return _engine.longitude(body, jd) % 360


def place(x):
    """黄经换成星座和度分，四舍五入到分，不会出现 60 分。"""
    m = round(x * 60) % 21600
    return {'lon': round(x % 360, 3), 'sign': m // 1800, 'deg': m % 1800 // 60, 'min': m % 60}


def house_of(x, cusps):
    return next(n + 1 for n in range(12) if (x - cusps[n]) % 360 < (cusps[(n + 1) % 12] - cusps[n]) % 360)


CITY_SUFFIXES = ('特别行政区', '自治区', '自治州', '自治县', '地区', '市', '州', '县', '区', '盟')


def resolve_city(raw):
    """解析城市名称：精确匹配 -> 去除常见后缀 -> 唯一前缀匹配（长度 >= 2）。"""
    city = raw.strip() if isinstance(raw, str) else ''
    if not city:
        return ''
    if city in CITIES:
        return city
    for suffix in CITY_SUFFIXES:
        if city.endswith(suffix):
            trimmed = city[:-len(suffix)].strip()
            if trimmed in CITIES:
                return trimmed
    if len(city) >= 2:
        hits = [k for k in CITIES if k.startswith(city)]
        if len(hits) == 1:
            return hits[0]
    return city


def clean_birth(data, today):
    """检查出生资料，返回可以存下来的 {date, time, city}。时间不知道就留空。"""
    get = lambda k: data.get(k).strip() if isinstance(data.get(k), str) else ''
    try:
        born = date.fromisoformat(get('date'))
    except ValueError:
        raise ValueError('请填出生日期') from None
    if not 1900 <= born.year or born > today:
        raise ValueError('请核对出生日期')
    if (today.year - born.year) - ((today.month, today.day) < (born.month, born.day)) < 18:
        raise ValueError('这里只给满 18 岁的人使用')
    clock, city = get('time'), get('city')
    if not clock:
        return {'date': born.isoformat(), 'time': '', 'city': ''}
    try:
        clock = datetime.strptime(clock, '%H:%M').strftime('%H:%M')
    except ValueError:
        raise ValueError('请核对出生时间') from None
    city = resolve_city(city)
    if city not in CITIES:
        raise ValueError('没有找到这个城市，请从列表里选，县城可以选所在的地级市')
    naive, zone = datetime.fromisoformat(f'{born}T{clock}'), ZoneInfo(CITIES[city][3])
    if naive.replace(tzinfo=zone).astimezone(timezone.utc).astimezone(zone).replace(tzinfo=None) != naive:
        raise ValueError('这个时间正好在夏令时跳过的那一小时，请核对出生时间')
    return {'date': born.isoformat(), 'time': clock, 'city': city}


@lru_cache(maxsize=256)
def _chart(born, clock, city):
    full = bool(clock)
    notes = []
    if full:
        _, lat, long, zone = CITIES[city]
        naive, zone = datetime.fromisoformat(f'{born}T{clock}'), ZoneInfo(zone)
        local = naive.replace(tzinfo=zone)
        if local.dst():
            notes.append('出生那天实行夏令时，已经换算。')
        if local.utcoffset() != naive.replace(tzinfo=zone, fold=1).utcoffset():
            notes.append('这个时间在夏令时切换当晚出现过两次，这里按第一次算。')
    else:
        lat = long = 0.0
        local = datetime.fromisoformat(f'{born}T12:00').replace(tzinfo=BEIJING)
        notes.append('没有填出生时间，所以不显示上升和宫位。知道时间后可以再算一次。')
    jd = jd_of(local)
    house_system = 'placidus' if full else 'equal'
    if full and abs(lat) > 66:
        house_system = 'equal'
        notes.append('出生在高纬度地区，Placidus 宫位容易失真，这里已自动改用等宫制。')
    c = _engine.chart_at(jd, lat, long, house_system=house_system)
    points = {k: c['bodies'][k]['lon'] % 360 for k in (*PLANETS, 'true_node')}
    cusps = [x % 360 for x in c['cusps']] if full else None
    if full:
        points.update(asc=c['angles']['asc'] % 360, mc=c['angles']['mc'] % 360)
    start = jd_of(datetime.fromisoformat(f'{born}T00:00').replace(tzinfo=BEIJING))
    bodies = []
    for k, x in points.items():
        p = place(x)
        vague = not full and lon(k, start) // 30 != lon(k, start + 1) // 30
        if vague:
            notes.append(f'{NAME[k]}在你出生那天换了星座，没有出生时间就分不清是哪一个。')
        bodies.append({'key': k, 'name': NAME[k], 'word': WORD[k], **p, 'signName': SIGNS[p['sign']] + '座', 'vague': vague,
                       'house': house_of(x, cusps) if full and k not in ('asc', 'mc') else None,
                       'retro': k in PLANETS[2:] and bool(c['bodies'][k]['retrograde'])})
    aspects = []
    for a, b in combinations([k for k in PLANETS if full or k != 'moon'], 2):
        for angle, name, kind, orb in ASPECTS:
            off = abs(gap(points[a], points[b]) - angle)
            if off <= orb:
                aspects.append({'a': a, 'b': b, 'name': name, 'kind': kind, 'orb': round(off, 1)})
                break
    aspects.sort(key=lambda x: x['orb'])
    return {'full': full, 'bodies': bodies, 'cusps': [round(x, 3) for x in cusps] if full else [], 'aspects': aspects, 'notes': notes, 'points': points}


def chart(birth):
    return _chart(birth['date'], birth['time'], birth['city'])


def _three(c):
    out, by = [], {b['key']: b for b in c['bodies']}
    for k, label in (('sun', '太阳'), ('moon', '月亮'), ('asc', '上升')):
        b = by.get(k)
        if b and not b['vague']:
            out.append({'key': k, 'title': f'{label}在{b["signName"]}', 'about': WORD[k], 'text': T.SIGN[k][b['sign']], 'ask': T.ASK[k]})
        else:
            out.append({'key': k, 'title': f'{label}：还不能确定', 'about': WORD[k], 'text': '需要出生时间' + ('和城市' if k == 'asc' else '') + '才能算出来。', 'ask': ''})
    return out


def big_three(birth):
    c = chart(birth)
    return {'title': '日月升', 'birth': birth, 'three': _three(c), 'notes': c['notes'], 'edge': EDGE}


def natal(birth):
    c = chart(birth)
    more = [{'title': f'{b["name"]}在{b["signName"]}', 'about': b['word'], 'text': T.SIGN[b['key']][b['sign']], 'ask': T.ASK[b['key']]} for b in c['bodies'] if b['key'] in PLANETS[2:7] and not b['vague']]
    return {'title': '本命星盘', 'birth': birth, 'three': _three(c), 'more': more, 'edge': EDGE, **{k: c[k] for k in ('full', 'bodies', 'cusps', 'aspects', 'notes')}}


def deep(birth):
    """全盘解读：每颗星在什么星座、什么宫，再加上星和星之间的关系。"""
    c = chart(birth)
    planets = []
    for b in c['bodies']:
        k = b['key']
        if b['vague'] or k in ('asc', 'mc'):
            continue
        if k in T.SIGN:
            lines = [T.SIGN[k][b['sign']]]
        elif k == 'true_node':
            lines = [T.NODE[b['sign']]]
        elif k in ('uranus', 'neptune', 'pluto'):
            lines = [T.GEN]
        else:
            lines = []
        if b['house'] and k in T.HOUSE:
            lines.append(T.HOUSE[k][b['house'] - 1])
        if lines:
            planets.append({'title': f'{b["name"]}在{b["signName"]}' + (f' · 第 {b["house"]} 宫' if b['house'] else ''), 'about': b['word'], 'lines': lines, 'ask': T.ASK.get(k, '')})
    links = []
    for a in c['aspects']:
        said = T.ASPECT.get((a['a'], a['b']))
        if said:
            links.append({'title': f'{NAME[a["a"]]}和{NAME[a["b"]]}', 'kind': a['kind'], 'text': {'soft': said[0], 'hard': said[1]}.get(a['kind']) or f'顺的时候：{said[0]}拧的时候：{said[1]}'})
    ten = [b for b in c['bodies'] if b['key'] in PLANETS and not b['vague']]
    elements = [{'name': n, 'bodies': [b['name'] for b in ten if b['sign'] % 4 == i]} for i, n in enumerate(('火象', '土象', '风象', '水象'))]
    return {'birth': birth, 'planets': planets, 'links': links[:12], 'elements': elements, 'notes': c['notes'], 'edge': EDGE}


# 行运：天上的星碰到本命盘的位置
MOVER = {'sun': '注意力', 'mercury': '说话和消息', 'venus': '相处和喜欢的东西', 'mars': '行动和火气', 'jupiter': '想扩大、想多要一点的心', 'saturn': '责任和现实的要求',
         'uranus': '想改变的念头', 'neptune': '想象和模糊的感觉', 'pluto': '深处的执着'}
DO = {'soft': {'sun': '适合把想做的事说出来。', 'mercury': '适合谈事、写东西、把话说开。', 'venus': '适合约人见面，或者对自己好一点。', 'mars': '适合动手做拖着的事。', 'jupiter': '适合学点新的，也记得量力而行。',
               'saturn': '适合做需要耐心的事。', 'uranus': '适合换个小做法试试。', 'neptune': '适合听音乐、画画、发发呆。', 'pluto': '适合想清楚什么对你最重要。'},
      'hard': {'sun': '容易较劲，先问清楚自己要什么。', 'mercury': '话容易说急，重要的事写下来再发。', 'venus': '容易为了气氛委屈自己，花钱前先等一天。', 'mars': '火气容易上来，先走开十分钟再说。', 'jupiter': '容易答应太多，先别急着点头。',
               'saturn': '会觉得累，把事情分小一点做。', 'uranus': '会突然想推翻一切，大决定先放一放。', 'neptune': '容易想岔，关键的事再确认一遍。', 'pluto': '容易钻牛角尖，找个人说说。'}}
DO['joint'] = {k: '这个题目会比较突出。' + v for k, v in DO['soft'].items()}


@lru_cache(maxsize=64)
def _sky(first, days):
    start = jd_of(datetime.fromisoformat(f'{first}T12:00').replace(tzinfo=BEIJING))
    return {p: [lon(p, start + i) for i in range(days + 1)] for p in MOVER}


def transits(birth, today, days=30):
    """接下来三十天，天上的星和本命盘形成准确角度的日子。"""
    c = chart(birth)
    targets = {b['key']: b['lon'] for b in c['bodies'] if b['key'] in ('sun', 'moon', 'mercury', 'venus', 'mars', 'asc') and not b['vague'] and (c['full'] or b['key'] != 'moon')}
    sky, found = _sky(today.isoformat(), days), []
    for mover, track in sky.items():
        for key, x in targets.items():
            for angle, name, kind, _ in ASPECTS:
                for goal in {(x + angle) % 360, (x - angle) % 360}:
                    off = [(t - goal + 180) % 360 - 180 for t in track]
                    for i in range(days):
                        if abs(off[i]) < 10 and off[i] * off[i + 1] <= 0 and off[i] != off[i + 1]:
                            at = i + (0 if abs(off[i]) <= abs(off[i + 1]) else 1)
                            found.append({'day': (today + timedelta(days=at)).isoformat(), 'title': f'{NAME[mover]}{name}你的{NAME[key]}', 'kind': kind,
                                          'text': f'{MOVER[mover]}，碰到你的{WORD[key]}。{DO[kind][mover]}', 'slow': mover in ('jupiter', 'saturn', 'uranus', 'neptune', 'pluto')})
    found.sort(key=lambda x: (x['day'], not x['slow']))
    unique = {(x['day'], x['title']): x for x in found}
    return {'birth': birth, 'from': today.isoformat(), 'to': (today + timedelta(days=days)).isoformat(), 'items': list(unique.values()), 'notes': c['notes'], 'edge': EDGE}


@lru_cache(maxsize=48)
def sky_now(hour):
    """首页用：这个钟点月亮的样子和星座。hour 是北京时间，精确到小时。"""
    jd = jd_of(datetime.fromisoformat(hour).replace(tzinfo=BEIJING))
    sun, moon = lon('sun', jd), lon('moon', jd)
    turn = (moon - sun) % 360
    return {'phase': PHASES[int((turn + 22.5) // 45) % 8], 'turn': round(turn, 1), 'moon': SIGNS[int(moon // 30)] + '座', 'sun': SIGNS[int(sun // 30)] + '座'}


@lru_cache(maxsize=64)
def ephemeris(day_iso):
    """算出当天北京时间真实的月亮相位与主要星体换座时间线。"""
    base = datetime.fromisoformat(f'{day_iso}T00:00').replace(tzinfo=BEIJING)
    tracked = ('moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn')
    samples = {k: [lon(k, jd_of(base + timedelta(hours=h))) for h in range(25)] for k in tracked}
    events = []

    def fmt(hour_idx, frac):
        mins = max(0, min(1439, int(round((hour_idx + max(0.0, min(1.0, frac))) * 60))))
        return f'{mins // 60:02d}:{mins % 60:02d}'

    for body in ('moon', 'sun', 'mercury', 'venus', 'mars'):
        track = samples[body]
        for h in range(24):
            s0, s1 = int(track[h] // 30), int(track[h + 1] // 30)
            if s0 != s1:
                step = (track[h + 1] - track[h] + 180) % 360 - 180
                if step != 0:
                    boundary = (s1 * 30.0) if step > 0 else (s0 * 30.0)
                    dist = (boundary - track[h] + 180) % 360 - 180
                    frac = dist / step
                    if 0 <= frac <= 1:
                        events.append({'time': fmt(h, frac), 'kind': 'ingress', 'title': f'{NAME[body]}进入{SIGNS[s1]}座'})

    moon_track = samples['moon']
    for other in ('sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'):
        otrack = samples[other]
        for angle, name, kind, _ in ASPECTS:
            goals = (0,) if angle == 0 else (180,) if angle == 180 else (angle, -angle)
            for g in goals:
                offs = [((moon_track[h] - otrack[h] - g + 180) % 360) - 180 for h in range(25)]
                for h in range(24):
                    o0, o1 = offs[h], offs[h + 1]
                    if abs(o0) < 12 and o0 * o1 <= 0 and o0 != o1:
                        frac = -o0 / (o1 - o0)
                        events.append({'time': fmt(h, frac), 'kind': kind, 'title': f'月亮{name}{NAME[other]}'})

    events.sort(key=lambda x: (x['time'], x['kind'] != 'ingress', x['title']))
    seen, out = set(), []
    for ev in events:
        key = (ev['time'], ev['title'])
        if key not in seen:
            seen.add(key)
            out.append(ev)
    return out


def sky_chart(when_iso, city='北京'):
    """工作台天象盘：给定北京时间与城市，返回完整星盘与当天真实星历。"""
    if not isinstance(when_iso, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}', when_iso):
        raise ValueError('时间格式不对，请用 YYYY-MM-DDTHH:MM')
    dt = datetime.fromisoformat(when_iso)
    if not 1900 <= dt.year <= 2100:
        raise ValueError('年份要在 1900 到 2100 之间')
    date_part, time_part = when_iso.split('T')
    resolved = city if city in CITIES else '北京'
    c = _chart(date_part, time_part, resolved)
    return {
        'when': when_iso,
        'city': resolved,
        'full': c['full'],
        'bodies': c['bodies'],
        'cusps': c['cusps'],
        'aspects': c['aspects'],
        'ephemeris': ephemeris(date_part),
    }