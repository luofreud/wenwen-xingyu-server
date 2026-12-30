"""合盘，只做基础结果：两个人的日、月、水、金、火互相形成的角度。不打分，不说配不配。"""
import astro

STARS = ['sun', 'moon', 'mercury', 'venus', 'mars']
ORB = {0: 6, 60: 4, 90: 5, 120: 5, 180: 6}
# (顺的时候, 拧的时候)。两颗星不分谁是谁的
SAY = {
    ('sun', 'sun'): ('想去的方向比较像，容易互相支持。', '各有各的主意，谁也不想先让。大事可以轮流拿主意。'),
    ('sun', 'moon'): ('一个人想做的，正好能让另一个人安心。', '一个人在往前赶，另一个人觉得没被顾到。先问一句感受，再说事情。'),
    ('sun', 'mercury'): ('聊得到一起，愿意听对方在想什么。', '容易变成一个讲道理，一个觉得被否定。先听完，再回答。'),
    ('sun', 'venus'): ('容易欣赏对方，相处起来舒服。', '喜欢的表达方式不一样，可以直接说自己想要什么。'),
    ('sun', 'mars'): ('能带动对方，一起做事有劲。', '容易较劲。先说清楚谁负责哪一块。'),
    ('moon', 'moon'): ('情绪的节奏比较像，不用多解释。', '难受的时候，需要的东西不一样：可能一个想聊，一个想静。'),
    ('moon', 'mercury'): ('能把感受说出来，对方也接得住。', '一个在说感受，另一个在给办法。先问对方想要哪一种。'),
    ('moon', 'venus'): ('容易对彼此温柔，懂得照顾。', '都是好意，方式却对不上。可以告诉对方，怎么做你会觉得暖。'),
    ('moon', 'mars'): ('一个有感受，另一个能马上行动。', '一个急，一个容易受伤。火气上来时，先停十分钟。'),
    ('mercury', 'mercury'): ('说话的节奏合得来，容易聊开。', '说同一件事，想的可能不一样。重要的事，互相复述一遍。'),
    ('mercury', 'venus'): ('说话让对方舒服，也会夸人。', '有些话怕伤感情就没说，可以挑个轻松的时候讲。'),
    ('mercury', 'mars'): ('一个出主意，一个去做，配合快。', '说着说着容易变成争论。先弄清楚，是在商量还是在比输赢。'),
    ('venus', 'venus'): ('喜欢的东西和相处方式比较像。', '对怎么花钱、怎么表达在意，想法不同，可以先说好。'),
    ('venus', 'mars'): ('互相吸引，愿意主动靠近。', '一个热，一个还没准备好。节奏要两个人都愿意。'),
    ('mars', 'mars'): ('做事的劲头合拍，适合一起完成一件事。', '都急的时候容易碰上，可以约好谁先停。'),
}
EDGE = '合盘是一种传统的象征说法，不能判断两个人配不配，也不能决定要不要在一起。怎么相处，要看你们平时怎么对待彼此。如果这段关系让你害怕或受伤，请先保护好自己。'


def clean(data, today):
    other = data.get('other')
    if data.get('agreed') is not True:
        raise ValueError('请先确认对方同意你用 TA 的出生资料')
    name = other.get('name').strip() if isinstance(other, dict) and isinstance(other.get('name'), str) else ''
    if len(name) > 12:
        raise ValueError('称呼最多 12 个字')
    try:
        me = astro.clean_birth(data, today)
    except ValueError as e:
        raise ValueError(f'你的资料：{e}') from None
    try:
        return {'me': me, 'other': astro.clean_birth(other if isinstance(other, dict) else {}, today), 'name': name or 'TA'}
    except ValueError as e:
        raise ValueError(f'对方的资料：{e}') from None


def pair(facts):
    charts, name = [astro.chart(facts['me']), astro.chart(facts['other'])], facts['name']
    sides, points, notes = [], [], []
    for c, who in zip(charts, ('你', name)):
        by = {b['key']: b for b in c['bodies']}
        points.append({k: by[k]['lon'] for k in STARS if c['full'] or k != 'moon'})
        sides.append({'who': who, 'stars': [{'key': k, 'name': astro.NAME[k], 'sign': '不能确定' if by[k]['vague'] else by[k]['signName']} for k in STARS]})
        if not c['full']:
            notes.append(f'{who}没有填出生时间，月亮的角度没有算进来。')
    found = []
    for a, x in points[0].items():
        for b, y in points[1].items():
            for angle, aspect, kind, _ in astro.ASPECTS:
                off = abs(astro.gap(x, y) - angle)
                if off <= ORB[angle]:
                    soft, hard = SAY[tuple(sorted((a, b), key=STARS.index))]
                    text = {'soft': soft, 'hard': hard}.get(kind) or f'顺的时候：{soft}拧的时候：{hard}'
                    found.append({'title': f'你的{astro.NAME[a]}和{name}的{astro.NAME[b]}', 'aspect': aspect, 'kind': kind, 'orb': round(off, 1), 'text': text})
                    break
    found.sort(key=lambda x: x['orb'])
    merged = {}                                   # 说法一样的（比如互相的太阳和水星）合成一条
    for x in found:
        if x['text'] in merged:
            merged[x['text']]['title'] += '，' + x['title']
        else:
            merged[x['text']] = x
    found = list(merged.values())
    if not found:
        notes.append('这几颗星之间没有形成明显的角度。这只是没有特别突出的地方，不代表合不来。')
    return {'title': f'你和{name}的合盘', 'me': facts['me'], 'other': facts['other'], 'name': name, 'sides': sides, 'links': found,
            'ask': '上一次你们相处得很舒服，是在做什么？', 'notes': notes, 'edge': EDGE}
