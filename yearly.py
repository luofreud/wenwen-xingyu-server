"""2027 年运：按本人的出生盘，看这一年天上的星走到哪里、哪天碰到盘里的哪颗星。

free 是免费版：全年主题、三方面的星级、十二个月的标题，加上一月份的完整内容当样子。
full 是单份内容：十二个月的详细说法、每方面全年的重点、水星和火星往回走的日子。
全年的星位预先算好，放在 content/sky2027.json（工具/算一年天象.py 生成），现算要十几秒。
只说倾向和可以怎么做，不说会发生什么；星级最低两星，不吓人。
"""
import json
from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path

from astro import ASPECTS, DO, EDGE, MOVER, NAME, SIGNS, WORD, chart, house_of
from luck import CARE, HEAVY, LEVEL

YEAR = 2027
FIRST = date(YEAR, 1, 1)
DAYS = (date(YEAR + 1, 1, 1) - FIRST).days
SKY = json.loads((Path(__file__).resolve().parent / 'content' / f'sky{YEAR}.json').read_text(encoding='utf-8'))
SLOW = ('jupiter', 'saturn', 'uranus', 'neptune', 'pluto')
WEIGHT = {'sun': 0.35, 'mercury': 0.3, 'venus': 0.5, 'mars': 0.5, 'jupiter': 0.9, 'saturn': 0.9, 'uranus': 0.7, 'neptune': 0.6, 'pluto': 0.7}
AREAS = (('love', '感情'), ('work', '工作'), ('mood', '心情'))
HOME = {'venus': 'love', 'mars': 'love', 'mercury': 'work', 'mc': 'work', 'saturn': 'work', 'sun': 'work', 'moon': 'mood', 'asc': 'mood'}      # 每颗星只算在一方面里，免得重复说

# 木星走到第几宫：这一年容易打开的地方。题目、说法、想一想
JUP = [
    ('把自己放到前面来', '木星走到管“自己”的地方。你会比往年更想试试新样子，别人也更容易注意到你。适合开始一件早就想做的事，先做小的那一版。', '要是不用等别人点头，你最想先做什么？'),
    ('把手上的东西养大', '木星走到管收入和自我价值的地方。适合学一样能用很多年的本事，也适合重新想想自己的时间值多少。钱上照旧量力而行。', '哪一样本事，你愿意再花一年把它做好？'),
    ('多说、多学、多走动', '木星走到管说话和学习的地方。消息多、认识的人多，适合上课、写东西，把想法讲给人听。', '有什么话，你想了很久还没说出口？'),
    ('把家和根基弄舒服', '木星走到管家的地方。适合整理住处、和家人把关系理顺，也适合想清楚哪里让你觉得安稳。', '什么样的地方，让你一进门就松一口气？'),
    ('允许自己喜欢和被喜欢', '木星走到管恋爱和玩乐的地方。更容易动心，也更愿意表达。适合约会、创作，找回一样只为开心做的事。', '上一次只为开心做一件事，是什么时候？'),
    ('把日子过顺', '木星走到管日常工作和作息的地方。变化不在大事上，在每天的安排里。养成一个小习惯，年底回头看差别会很明显。', '改哪一个小习惯，会让你每天轻松一点？'),
    ('和人一起走', '木星走到管伴侣和合作的地方。一对一的关系会多起来，适合认真谈一段感情，或者找个合得来的搭档。', '和谁在一起，你会更像你自己？'),
    ('把信任往深里放', '木星走到管亲密和共同资源的地方。适合谈一直绕开的话题，比如钱怎么分、怕的是什么。说开了，关系会更踏实。', '有哪件事，你想让对方知道，又怕对方知道？'),
    ('往远处看', '木星走到管远方和学习的地方。适合出门、读书、接触和你不一样的人，眼前的事也会跟着变小。', '你一直想去、一直没去的地方是哪里？'),
    ('被人看见', '木星走到管事业和名声的地方。做的事更容易被注意到，适合拿出一件完整的成果，也适合想清楚要被人记住什么。', '你希望别人提起你时，先想到哪一件事？'),
    ('和朋友一起做点事', '木星走到管朋友和愿望的地方。帮手多在朋友里，适合加入一个圈子，或者把一个愿望说给人听。', '有哪个愿望，说出来就会有人愿意帮你？'),
    ('给自己留一块安静的地方', '木星走到管独处和休整的地方。这一年不用急着证明什么，适合收尾、休息，把旧事想明白，为下一段做准备。', '有什么该放下了，你还一直提着？'),
]
# 土星走到第几宫：要慢慢练的地方。题目、说法
SAT = [
    ('学着自己拿主意', '土星在管“自己”的地方。会觉得担子重一点，也会更清楚自己是谁。不用一下子变得很厉害，说到做到就够了。'),
    ('把账理清楚', '土星在管收入的地方。适合记账、定预算、把手艺练扎实。慢，但是稳。'),
    ('把话说准', '土星在管说话和学习的地方。话会变少，但更算数。适合认真学完一门东西，答应别人之前先想想。'),
    ('担起家里的一件事', '土星在管家的地方。家里可能有事要你多出点力。一次担一件，做不到的也可以说。'),
    ('认真对待喜欢', '土星在管恋爱和创作的地方。玩不起来的时候，别怪自己无趣，你只是更在意认不认真。慢慢来的喜欢也很好。'),
    ('照顾好每天', '土星在管作息和日常工作的地方。事情多，要学会排先后。先把睡觉和吃饭固定下来，别的才撑得住。'),
    ('关系里说清楚责任', '土星在管伴侣和合作的地方。会更想知道这段关系算什么、谁该做什么。把话说清楚，比猜来猜去省力。'),
    ('练习信任，也守住边界', '土星在管亲密和共同资源的地方。跟人一起的钱和约定，要写明白。心事可以慢慢说，不用一次全说完。'),
    ('把想法落到实处', '土星在管远方和学习的地方。适合把一个大计划拆小，一段一段走完。学得慢没关系，学完最要紧。'),
    ('在正事上站稳', '土星在管事业的地方。要求变高，也是攒口碑的时候。挑一件最重要的做完整，别的先往后排。'),
    ('朋友不用多', '土星在管朋友的地方。会自然少掉一些应酬，留下来的人更可靠。帮忙也要看看自己有没有余力。'),
    ('学会真正休息', '土星在管独处的地方。累的时候别硬撑，也别把心事都藏着。给自己定一个不被打扰的时间。'),
]
# 太阳这个月主要在第几宫：标题、说法、心情、适合、先放放
SUN = [
    ('重新开个头', '这个月的重心在你自己身上。想变的地方先动一小步，换个发型、定个目标都算。', '精神比较足，也容易心急。', '开始一件只跟自己有关的事', '等别人先给意见'),
    ('稳住手上的', '这个月适合理一理钱、东西和时间。留下真正用得上的。', '有着落，心就定。吃好一点，睡早一点。', '列一张这个月的开销', '心情不好时买东西'),
    ('把话说出去', '这个月消息多、见的人多。该问的问，该回的回，别攒着。', '脑子停不下来，睡前把事写在纸上。', '约一个很久没聊的人', '同时答应好几件事'),
    ('回家待一待', '这个月心会往家里靠。适合收拾屋子、陪家人，也适合想想以前的事。', '容易念旧，想过就好，不用回去重来。', '把家里一个角落收拾好', '在饭桌上翻旧账'),
    ('做点开心的', '这个月适合玩、约会，做自己喜欢的事。想表现就表现，不用太谦虚。', '高兴的时候多，也会想被人夸。', '安排一次只为好玩的出门', '用忙来躲开约会'),
    ('把日常理顺', '这个月杂事多，适合一件一件划掉。身体累了就停一停。', '容易挑毛病，对自己也一样。先休息再说话。', '固定一个睡觉时间', '帮所有人收拾烂摊子'),
    ('两个人的事', '这个月的重心在你和另一个人之间，可能是伴侣，也可能是搭档。先听完，再说自己的。', '别人的情绪容易带着你走，分清哪份是自己的。', '跟对方对一对各自的期待', '用沉默逼对方开口'),
    ('往深处谈', '这个月适合处理一直绕开的事，比如共同的钱、旧的心结。谈不完可以分几次。', '心思重，写下来比憋着好。', '把一个约定写清楚', '半夜做大决定'),
    ('出去看看', '这个月适合走远一点、学点新的。换个地方，想法也会跟着换。', '心情开阔，也容易坐不住。', '定一次短途，或者报一门课', '许一个还没把握的诺'),
    ('把正事做完整', '这个月做的事容易被人看见。挑最重要的那件，交一份完整的。', '责任感重，记得给自己留半天空。', '跟管事的人说说你的进展', '在人前争输赢'),
    ('找人一起', '这个月帮手在朋友里。一个人卡住的事，说出来就有人搭把手。', '和聊得来的人待着，会轻松很多。', '参加一次聚会或小组', '一个人把活全扛下'),
    ('收个尾', '这个月适合收尾和休息。没做完的挑一件做完，其余的先放下。', '容易累，想一个人待着，这很正常。', '留出一个什么都不安排的下午', '赶着开新的头'),
]
# 金星这个月主要在第几宫：题目、说法
VEN = [
    ('你自己的吸引力', '你比平时更招人喜欢，大方一点就好。想见谁，主动约。'),
    ('踏实和安心', '你在意对方做了什么，多过说了什么。一起吃顿好饭，比送贵的东西管用。'),
    ('聊得来', '好感从聊天里来。短消息多发几次，比一次长谈轻松。'),
    ('家的感觉', '想要安稳。单身的人可能想起旧人，有伴的人适合一起待在家里。'),
    ('心动和约会', '容易动心，也适合重新约会。喜欢就表现出来，别用忽冷忽热试探。'),
    ('日常里的小事', '感情在帮忙和陪伴里慢慢长。多夸，少挑毛病。'),
    ('两个人的约定', '适合把关系说清楚，也适合和好。先说“我希望”，别说“你总是”。'),
    ('信任和秘密', '想要更深的靠近。能说到哪一步就到哪一步，不用查手机来换安心。'),
    ('不一样的人', '和你很不同的人会吸引你。有伴的人，一起出门会比待在家里好聊。'),
    ('认真和体面', '你希望关系被认真对待。忙的时候提前说一声，就少很多误会。'),
    ('从朋友开始', '好感可能在朋友圈子里。有伴的人，可以一起见见朋友。'),
    ('放在心里的喜欢', '有些喜欢想先放一放，这也可以。需要安静就直说，别让对方猜。'),
]
# 火星这个月主要在第几宫：题目、说法
MAR = [
    ('自己先动手', '做事有冲劲，适合主动提一个想法。说话前先停一秒，不容易得罪人。'),
    ('把本事换成结果', '适合把手上的活做扎实，也适合谈谈报酬。先准备好你做过什么。'),
    ('沟通和跑动', '会议、消息、短途都多。先回最要紧的，争对错的先放一放。'),
    ('家里和工作两头跑', '家里的事会分走一些力气。提前跟同事说好时间，两边都轻松。'),
    ('有创意的活', '点子多，挑一个做出来就好。适合展示、提案、带点玩心的工作。'),
    ('处理积压的细节', '干活利索，适合清掉拖着的事。别把自己排得太满。'),
    ('跟人合作', '适合找搭档、谈分工。意见不同时，先对一对目标是不是一样。'),
    ('钱和约定', '适合查账、看合同、处理共同的事。看不懂的地方，问清楚再签字。'),
    ('学习和远处的机会', '适合进修、出差、写方案。想法很大时，先定下第一步。'),
    ('往前站一步', '工作上更想争一争，也更容易被看见。拿结果说话，少跟人比。'),
    ('和一群人做事', '适合小组和合作项目。分工写下来，就不会都落在你身上。'),
    ('幕后和收尾', '适合安静地做准备、补漏洞。没力气的时候，先减一件事。'),
]
# 走得慢的星碰到盘里的星：每颗星在三方面各有（顺的时候，拧的时候）
LONG = {
    'jupiter': {'love': ('愿意多给一点，也更容易遇到好意。想靠近谁，这几天开口比较自然。', '容易把期待放得太大。先看对方做了什么，再决定要不要多给。'),
                'work': ('机会和帮手会多一些，适合把想做的事讲给管事的人听。', '容易一口气答应太多。接新活之前，先看看手上还有几件。'),
                'mood': ('心比较宽，看事情会往好处想。适合见人、出门。', '高兴起来容易过头，吃、买、熬夜都留一点余地。')},
    'saturn': {'love': ('适合认真谈以后，也适合把说过的话做到。', '会觉得关系有点累，或者有点冷。先分清是不喜欢了，还是只是太忙。'),
               'work': ('耐心用得上，适合做难的、慢的、别人不愿意做细的事。', '担子会重一点。把事情分小，一次只做一段，也可以开口要帮手。'),
               'mood': ('心比较定，适合立一个能守住的小规矩。', '容易对自己太严。做到七成也算做到，累了就停。')},
    'uranus': {'love': ('适合换一种相处的办法，去一个没去过的地方。', '会突然想要空间，或者想推翻重来。想法先放一周，再决定说不说。'),
               'work': ('新工具、新做法用起来顺手，可以拿一件小事试。', '计划容易变。重要的事留一个备用的安排。'),
               'mood': ('想给生活换个样子，换个小习惯就很有感觉。', '容易坐不住、睡不稳。少一点咖啡，多走走路。')},
    'neptune': {'love': ('柔软的时候多，适合一起听歌、看电影，说说心里话。', '容易把人想得太好。喜欢归喜欢，事实也要看一眼。'),
                'work': ('想象力好，适合写、画、设计和策划。', '细节容易看漏。数字和日期请人再核对一遍。'),
                'mood': ('适合发呆、睡觉、做点不赶时间的事。', '方向感会弱一点，不急着下结论，先把日子过规律。')},
    'pluto': {'love': ('能谈到很深的地方，也更清楚自己要什么。', '容易想抓得很紧。越想查、越想问的时候，先去做点别的。'),
              'work': ('专注力强，适合钻一件难事。', '容易和人较上劲。先想清楚这件事值不值得争。'),
              'mood': ('适合把旧的心结翻出来看一看，写下来最好。', '容易钻牛角尖。找一个信得过的人说说，别一个人想到半夜。')},
}
BACK = {'mercury': ('水星往回走', '占星里说，这段时间适合检查、修改，联系老朋友。行程和约定多核对一遍就好，不用什么都不敢做。'), 'mars': ('火星往回走', '占星里说，这段时间冲劲会收回来，适合把旧事重新做好。急着开始的事，可以再准备准备。')}


def _day(i):
    return (FIRST + timedelta(days=i)).isoformat()


def _month(i):
    return (FIRST + timedelta(days=i)).month


MONTH_DAYS = {m: [i for i in range(DAYS) if _month(i) == m] for m in range(1, 13)}


def _spans(track):
    """每个宫待在哪几个月，按待的天数从多到少；少于 30 天的不提。"""
    out = []
    for h in sorted(set(track), key=lambda x: -track.count(x)):
        if track.count(h) < 30:
            continue
        runs, start = [], None
        for i, x in enumerate([*track, None]):
            if x == h and start is None:
                start = i
            elif x != h and start is not None:
                runs.append((start, i - 1))
                start = None
        runs = [r for r in runs if r[1] - r[0] >= 13]
        if runs:
            out.append((h, '、'.join('全年' if b - a > DAYS - 15 else f'{_month(a)} 月' if _month(a) == _month(b) else f'{_month(a)} 月到 {_month(b)} 月' for a, b in runs)))
    return out


def _back():
    out = []
    for p, (title, text) in BACK.items():
        x, start = SKY[p], None
        for i in range(DAYS + 1):
            back = i < DAYS and (x[i + 1] - x[i] + 180) % 360 - 180 < 0
            if back and start is None:
                start = i
            elif not back and start is not None:
                out.append({'title': title, 'from': _day(start), 'to': _day(i), 'text': text})
                start = None
    return sorted(out, key=lambda b: b['from'])


def _hits(targets):
    """哪一天，天上的哪颗星和盘里的星形成准确的角度。两天中午之间按直线算，归到最近的那一天。"""
    out, seen = [], set()
    for mover, track in SKY.items():
        for t, x in targets.items():
            for angle, name, kind, _ in ASPECTS:
                for goal in {(x + angle) % 360, (x - angle) % 360}:
                    off = [(v - goal + 180) % 360 - 180 for v in track]
                    for i in range(DAYS):
                        a, b = off[i], off[i + 1]
                        if abs(a) < 10 and a * b <= 0 and a != b:
                            at = i + (abs(a) > abs(b))
                            title = f'{NAME[mover]}{name}你的{NAME[t]}'
                            if at >= DAYS or (at, title) in seen:
                                continue
                            seen.add((at, title))
                            good = {'soft': 1, 'hard': -1}.get(kind, -0.5 if mover in HEAVY else 0.8)
                            out.append({'at': at, 'title': title, 'text': f'{MOVER[mover]}，碰到你的{WORD[t]}。{DO[kind][mover]}'.replace('你的给人', '你给人'), 'by': mover, 'link': name, 'easy': kind == 'soft' or kind == 'joint' and mover in ('jupiter', 'uranus'), 'to': t, 'slow': mover in SLOW, 'force': good * WEIGHT[mover]})
    return sorted(out, key=lambda x: x['at'])


def _stars(raw):
    return max(2, min(5, int(raw + 0.5)))


@lru_cache(maxsize=64)
def _all(born, clock, city):
    c = chart({'date': born, 'time': clock, 'city': city})
    by = {b['key']: b for b in c['bodies']}
    targets = {k: by[k]['lon'] for k in HOME if k in by and not by[k]['vague'] and (c['full'] or k != 'moon')}
    solar = by['sun']['sign']
    where = (lambda x: house_of(x % 360, c['cusps']) - 1) if c['full'] else (lambda x: (int(x % 360 // 30) - solar) % 12)
    house = {p: [where(x) for x in SKY[p][:DAYS]] for p in ('sun', 'venus', 'mars', 'jupiter', 'saturn')}
    hits, months, last = _hits(targets), [], {}
    raws = {k: [] for k, _ in AREAS}
    for m, days in MONTH_DAYS.items():
        mine = [x for x in hits if _month(x['at']) == m]
        top = {p: max(set(house[p][i] for i in days), key=lambda h, p=p: sum(house[p][i] == h for i in days)) for p in ('sun', 'venus', 'mars')}
        same = {p: last.get(p) == top[p] for p in top}
        last = top
        title, text, mood, good, skip = SUN[top['sun']]
        rows = []
        for key, name in AREAS:
            raw = 3.2 + 0.8 * sum(x['force'] * CARE[key].get(x['to'], 0) for x in mine)
            raws[key].append(raw)
            topic, said = {'love': VEN[top['venus']], 'work': MAR[top['mars']], 'mood': ('', mood)}[key]
            if key != 'mood' and same['venus' if key == 'love' else 'mars']:
                said = f'重点还和上个月一样，在“{topic}”上。接着做就好，不用另起一头。'
            if key == 'mood' and same['sun']:
                said = '和上个月差不多，按自己的节奏来就好。'
            rows.append({'key': key, 'name': name, 'topic': topic, 'text': said, 'stars': _stars(raw), 'level': LEVEL[_stars(raw)]})
        near = sorted(sorted(mine, key=lambda x: -abs(x['force']))[:4], key=lambda x: x['at'])
        months.append({'n': m, 'title': title + ('（接着上个月）' if same['sun'] else ''), 'text': '还是上个月那件事。没做完的继续，做完的歇一歇。' if same['sun'] else text, 'good': good, 'skip': skip, 'rows': rows,
                       'stars': _stars(sum(raws[k][-1] for k in raws) / 3), 'days': [{'day': _day(x['at']), 'title': x['title'], 'text': x['text']} for x in near]})
    areas = []
    for key, name in AREAS:
        order = sorted(range(12), key=lambda i: -raws[key][i])
        n = _stars(sum(raws[key]) / 12)
        marks = {}
        for x in hits:
            if x['slow'] and HOME[x['to']] == key:
                one = marks.setdefault((x['by'], x['easy']), {'text': LONG[x['by']][key][not x['easy']], 'days': []})      # 同一颗星、同样顺或拧的，合成一条，话不重复说
                one['days'].append({'day': _day(x['at']), 'title': x['title']})
        areas.append({'key': key, 'name': name, 'stars': n, 'level': LEVEL[n], 'best': sorted(i + 1 for i in order[:2]), 'slow': sorted(i + 1 for i in order[-2:]), 'marks': list(marks.values())})
    open_, train = [(*JUP[h], when) for h, when in _spans(house['jupiter'])], [(*SAT[h], when) for h, when in _spans(house['saturn'])]
    three = [f'{NAME[k]}{SIGNS[by[k]["sign"]]}' for k in ('sun', 'moon', 'asc') if k in by and not by[k]['vague']]
    notes = [n for n in c['notes'] if '没有填出生时间' not in n] + ([] if c['full'] else ['没有出生时间，宫位从你的太阳星座数起，月亮、上升和天顶碰到的日子也不看。知道时间后再算，会更像你自己的。'])
    return {'title': open_[0][0], 'three': three, 'areas': areas, 'months': months, 'notes': notes, 'open': [{'title': t, 'text': s, 'when': w} for t, s, _, w in open_], 'train': [{'title': t, 'text': s, 'when': w} for t, s, w in train],
            'asks': [a for _, _, a, _ in open_] + ['到了年底，你希望自己少操心哪一件事？'], 'back': _back()}


def free(birth):
    d = _all(birth['date'], birth['time'], birth['city'])
    return {'year': YEAR, 'birth': birth, **{k: d[k] for k in ('title', 'three', 'open', 'train', 'notes')}, 'areas': [{k: a[k] for k in ('key', 'name', 'stars', 'level', 'best', 'slow')} for a in d['areas']],
            'months': [{k: m[k] for k in ('n', 'title', 'stars')} for m in d['months']], 'sample': d['months'][0], 'edge': EDGE}


def full(birth):
    return {'year': YEAR, 'birth': birth, **_all(birth['date'], birth['time'], birth['city']), 'edge': EDGE}