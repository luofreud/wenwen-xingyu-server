"""我的书：填一次出生资料，把星盘、八字、紫微的说法分章放在一起。

只摆出各套体系各自的说法，不替用户下结论。哪句像、哪句不像，由用户自己标；
标记和用户写的话存在 books 表里，出生资料不跟着存。
"""
from datetime import date, datetime

import astro
import bazi
import yishu
import ziwei

WEEK = '一二三四五六日'
MARKS = ('yes', 'no', 'maybe')          # 像我、不像我、说不准
WORDS = {                               # 用户自己写的几段
    'self': '用自己的话，说说我是一个怎样的人',
    'love': '我希望别人怎样对我',
    'work': '我做得最顺手的一件事',
    'past': '我做过的一个选择，现在回头看',
    'next': '接下来，我想试着做的一件事',
}
EDGE = '书里引用的是传统文化里的象征说法，几套说法各自独立，有时会打架，以你自己的经历为准。它不预测未来，也不能当作性格或职业测评。'


def _star(x):
    return {'id': f'{x["key"]}|{x["title"]}' if 'key' in x else x['title'], 'from': '西方星盘', 'title': x['title'], 'about': x['about'], 'text': x['text']}


def book(birth):
    natal, eight = astro.natal(birth), bazi.bazi(birth)
    stars = ziwei.ziwei(birth) if birth['time'] else None
    three = {x['key']: x for x in natal['three'] if '不能确定' not in x['title']}
    more = {x['title'][:2]: x for x in natal['more']}
    east = lambda title, about, text: {'id': '八字|' + title, 'from': '八字', 'title': title, 'about': about, 'text': text}
    palace = lambda name: next({'id': f'紫微|{name}|' + '、'.join(s['name'] for s in c['main']), 'from': '紫微斗数', 'title': f'{name}宫' if name != '命宫' else name, 'about': c['about'], 'text': c['text']}
                               for c in stars['cells'] if c['name'] == name)

    self_items = [_star(three[k]) for k in ('sun', 'moon', 'asc') if k in three]
    if eight['master'] and eight['columns'][2]['stem']:
        self_items.append(east(eight['master']['title'], '传统上用日柱的天干代表自己', eight['master']['text']))
    love = [_star(more[k]) for k in ('水星', '金星') if k in more]
    work = [_star(more[k]) for k in ('火星', '土星', '木星') if k in more]
    work += [east(g['name'], '八字里年、月、时上出现的十神', g['text'] + '。') for g in eight['gods'][:3]]
    if stars:
        self_items += [{'id': '紫微|' + s['name'], 'from': '紫微斗数', 'title': f'命宫主星 {s["name"]}', 'about': s['like'], 'text': s['text']} for s in stars['lead']]
        love += [palace('夫妻'), palace('交友')]
        work.append(palace('官禄'))

    born = date.fromisoformat(birth['date'])
    lon = {b['key']: b['lon'] for b in astro.chart(birth)['bodies']}
    turn = (lon['moon'] - lon['sun']) % 360
    phase = astro.PHASES[int((turn + 22.5) // 45) % 8]
    notes = list(dict.fromkeys(natal['notes'] + eight['notes'] + (stars['notes'] if stars else ['没有出生时间，这本书里先不放紫微斗数。'])))
    summer = [n for n in notes if '实行夏令时' in n]          # 几套体系各说一遍，留一句就够
    notes = [n for n in notes if n not in summer[1:]]
    if not birth['time']:
        notes.append('月相按出生当天中午算。')
    return {
        'birth': birth, 'moon': {'turn': round(turn, 1), 'phase': phase}, 'notes': notes, 'edge': EDGE,
        'arrive': [{'name': '那一天', 'text': f'{born.year}年{born.month}月{born.day}日，星期{WEEK[born.weekday()]}'},
                   {'name': '农历', 'text': yishu.lunar_of(datetime(born.year, born.month, born.day, 12))['text']},
                   {'name': '天上的月亮', 'text': phase},
                   *([{'name': '出生的地方', 'text': birth['city']}] if birth['city'] else [])],
        'chapters': [
            {'key': 'self', 'title': '我是一个怎样的人', 'items': self_items, 'word': WORDS['self']},
            {'key': 'love', 'title': '我怎样和人相处', 'items': love, 'word': WORDS['love']},
            {'key': 'work', 'title': '我怎样做事', 'items': work, 'word': WORDS['work']},
        ],
        'words': {k: WORDS[k] for k in ('past', 'next')},
    }


def clean(data):
    """检查用户标的和写的，返回可以存下来的 {marks, words}。标记里也记下那句说法，出生资料没存时也能翻看。"""
    marks, words = data.get('marks'), data.get('words')
    if not isinstance(marks, dict) or not isinstance(words, dict) or len(marks) > 80:
        raise ValueError('没有存上，请刷新后再试')
    out = {'marks': {}, 'words': {}}
    for k, v in marks.items():
        if len(k) > 60 or not isinstance(v, dict) or v.get('mark') not in MARKS or not all(isinstance(v.get(x), str) and len(v[x]) <= 200 for x in ('title', 'text')):
            raise ValueError('没有存上，请刷新后再试')
        out['marks'][k] = {x: v[x] for x in ('mark', 'title', 'text')}
    for k, v in words.items():
        if k not in WORDS or not isinstance(v, str):
            raise ValueError('没有存上，请刷新后再试')
        if len(v.strip()) > 500:
            raise ValueError('每一段最多写 500 个字')
        if v.strip():
            out['words'][k] = v.strip()
    return out
