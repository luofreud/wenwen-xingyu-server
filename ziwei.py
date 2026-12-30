"""紫微斗数，只做基础结果：十二宫、十四主星、左右昌曲、生年四化。

口径：农历初一换年；闰月十五以前算本月，十六以后算下月；23 点算第二天子时；时辰按标准时间。
四化用常见的一种（戊年右弼化科、庚年太阴化科天同化忌、壬年左辅化科）。没有大限、流年和性别相关的内容。
"""
from datetime import datetime, timedelta

import astro
from bazi import BRANCHES, STEMS, _solar
from yishu import lunar_of

PALACES = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '交友', '官禄', '田宅', '福德', '父母']
ABOUT = ['你给人的整体样子', '兄弟姐妹和亲近的同伴', '亲密关系里的相处', '孩子、晚辈和你的作品', '怎么挣钱、怎么花钱', '身体的感受和压力', '出门在外的样子', '朋友和一起做事的人', '工作和想做成的事', '家、住处和安定感', '一个人待着时的心情', '长辈和学到的规矩']
STAR = {  # 名称：（像什么，命宫里的说法）
    '紫微': ('帝王的星', '有主见，也有自尊，愿意担事。别忘了听听身边人的话。'), '天机': ('军师的星', '脑子转得快，爱琢磨，点子多。想太多的时候，先做一小步。'),
    '太阳': ('照亮别人的星', '热心，坦荡，愿意付出。也要记得给自己留一点光。'), '武曲': ('将军的星', '干脆，务实，说到做到。软一点说话，别人更容易靠近。'),
    '天同': ('有福气的星', '随和，会享受，不爱争。想要的东西，也可以开口去要。'), '廉贞': ('有魅力的星', '感情浓，有原则，也有个性。心里乱的时候，先把界线画清楚。'),
    '天府': ('管仓库的星', '稳当，会打理，让人安心。偶尔也可以冒一点险。'), '太阴': ('月亮的星', '细腻，会照顾人，记得住小事。难过的时候别一个人扛。'),
    '贪狼': ('爱玩的星', '好奇，有才艺，会跟人打交道。挑一两样做深，会更痛快。'), '巨门': ('会说话的星', '看得细，问得深，口才好。话重的时候，换个问法。'),
    '天相': ('掌印的星', '讲公道，会配合，做事有样子。别总替别人圆场，忘了自己。'), '天梁': ('长辈的星', '有担当，肯帮人，看得长远。不是每件事都要你来操心。'),
    '七杀': ('冲锋的星', '敢闯，独立，不怕从头来。冲之前，先看一眼退路。'), '破军': ('开路的星', '敢打破旧的，喜欢新的开始。拆之前，想好留下什么。'),
    '左辅': ('帮手', '身边容易有肯帮忙的人。'), '右弼': ('帮手', '有人缘，也会照应别人。'), '文昌': ('写字的手', '条理好，适合读和写。'), '文曲': ('唱歌的嘴', '有才艺，说话有味道。')}
SHORT = {'紫微': '想自己拿主意', '天机': '点子多，变化也多', '太阳': '愿意付出，要被看见', '武曲': '讲实际，动手快', '天同': '图个舒服自在', '廉贞': '投入得深，讲原则', '天府': '求稳，会打理', '太阴': '心细，慢慢攒', '贪狼': '想尝试，爱热闹',
         '巨门': '话要说开，别闷着', '天相': '讲公平，会配合', '天梁': '操心多，肯照顾', '七杀': '来得猛，喜欢自己闯', '破军': '常常换新的做法'}
FOUR = ['廉贞 破军 武曲 太阳', '天机 天梁 紫微 太阴', '天同 天机 文昌 廉贞', '太阴 天同 天机 巨门', '贪狼 太阴 右弼 天机', '武曲 贪狼 天梁 文曲', '太阳 武曲 太阴 天同', '巨门 太阳 文曲 文昌', '天梁 紫微 左辅 武曲', '破军 巨门 太阴 贪狼']
FOUR_SAY = {'禄': '顺手、有滋味', '权': '想抓在手里', '科': '容易被看见', '忌': '放不下、多费心'}
JU = {4: ('水二局', 2), 0: ('木三局', 3), 3: ('金四局', 4), 2: ('土五局', 5), 1: ('火六局', 6)}
EDGE = '紫微斗数是传统文化里的一套说法，用来帮你想事情，不能预测会发生什么，也不说命好命坏。各家的排法有差别。'


def nayin(stem, branch):
    """纳音五行：木 0、火 1、土 2、金 3、水 4。"""
    return [0, 3, 4, 1, 2][(stem // 2 + 1 + branch % 6 // 2 + 1 - 1) % 5]


def star_of_ziwei(day, ju):
    q = -(-day // ju)
    r = q * ju - day
    return (2 + q - 1 + (-r if r % 2 else r)) % 12


def layout(year, month, day, hour):
    """year 是年干支序号，hour 是时辰序号。返回命宫、身宫、五行局和每颗星所在的地支。"""
    ming, body = (2 + month - 1 - hour) % 12, (2 + month - 1 + hour) % 12
    first = (year % 5 * 2 + 2) % 10                           # 寅宫的天干
    stems = [(first + (b - 2) % 12) % 10 for b in range(12)]
    name, ju = JU[nayin(stems[ming], ming)]
    z = star_of_ziwei(day, ju)
    f = (4 - z) % 12
    at = {'紫微': z, '天机': z - 1, '太阳': z - 3, '武曲': z - 4, '天同': z - 5, '廉贞': z - 8, '天府': f, '太阴': f + 1, '贪狼': f + 2, '巨门': f + 3, '天相': f + 4, '天梁': f + 5, '七杀': f + 6, '破军': f + 10,
          '左辅': 4 + month - 1, '右弼': 10 - (month - 1), '文昌': 10 - hour, '文曲': 4 + hour}
    return ming, body, stems, name, {k: v % 12 for k, v in at.items()}


def ziwei(birth):
    _, _, _, zone = astro.CITIES[birth['city']]
    moment = datetime.fromisoformat(f'{birth["date"]}T{birth["time"]}').replace(tzinfo=astro.ZoneInfo(zone))
    dst = moment.dst() or timedelta()
    local = moment.replace(tzinfo=None) - dst
    m = lunar_of(local)
    notes = []
    if dst:
        notes.append('出生那天实行夏令时，已经换回标准时间。')
    _, _, long, _ = astro.CITIES[birth['city']]
    solar_dt = _solar(moment, long)
    sun_hour = (solar_dt.hour + 1) // 2 % 12
    if sun_hour != m['hour']:
        notes.append(f'这里按标准时间排，是{BRANCHES[m["hour"]]}时。如果按当地真太阳时，会是{BRANCHES[sun_hour]}时，排盘位置会不同。')
    if (solar_dt + timedelta(hours=1)).date() != (local + timedelta(hours=1)).date():
        shift = '前一天' if (solar_dt + timedelta(hours=1)).date() < (local + timedelta(hours=1)).date() else '后一天'
        notes.append(f'按真太阳时算已经跨日，农历日期也会变成{shift}。接近午夜出生的话，建议对比两天看看。')
    month = m['month']
    if m['leap']:
        month = month % 12 + 1 if m['day'] > 15 else month
        notes.append('你出生在闰月。这里十五以前算本月，十六以后算下个月，也有别的算法。')
    if local.hour == 23:
        notes.append('23 点以后，这里算第二天。也有流派算当天。')
    ming, body, stems, ju, at = layout(m['year'], month, m['day'], m['hour'])
    change = dict(zip(FOUR[m['year'] % 10].split(), '禄权科忌'))
    cells = []
    for i, name in enumerate(PALACES):
        b = (ming - i) % 12
        main = [s for s in STAR if at[s] == b and s in SHORT]
        borrowed = not main
        shown = main or [s for s in SHORT if at[s] == (b + 6) % 12]
        said = '；'.join(SHORT[s] for s in shown)
        cells.append({'name': name, 'about': ABOUT[i], 'branch': BRANCHES[b], 'at': b, 'stem': STEMS[stems[b]], 'body': b == body, 'main': [{'name': s, 'change': change.get(s, '')} for s in main],
                      'minor': [{'name': s, 'change': change.get(s, '')} for s in STAR if at[s] == b and s not in SHORT],
                      'text': ('这一宫没有主星，借对面的来看：' if borrowed else '') + said + '。' + ''.join(f'{s}：{STAR[s][1]}' for s in STAR if at[s] == b and s not in SHORT)
                      + ''.join(f'{s}化{c}：{FOUR_SAY[c]}。' for s, c in change.items() if at[s] == b)})
    lead = [s for s in SHORT if at[s] == ming] or [s for s in SHORT if at[s] == (ming + 6) % 12]
    return {'title': '紫微斗数', 'birth': birth, 'lunar': f'{m["text"]} {BRANCHES[m["hour"]]}时', 'ju': ju, 'cells': cells, 'empty': not cells[0]['main'],
            'lead': [{'name': s, 'like': STAR[s][0], 'text': STAR[s][1]} for s in lead], 'ask': '命宫的说法里，哪一句像你，哪一句不像？', 'notes': notes, 'edge': EDGE}


FOUR_PALACE_SAY = {
    '禄': '更容易顺手找到入口、获得满足感',
    '权': '更想亲自把关、主动推动并承担份量',
    '科': '更容易通过口碑、条理或作品被看见',
    '忌': '更容易反复琢磨、花心思且一时不容易放下',
}


def deep(birth):
    """紫微深度解读：三方四正联动、身宫重心与生年四化落宫。"""
    base = ziwei(birth)
    by_name = {c['name']: c for c in base['cells']}
    by_branch = {c['at']: c for c in base['cells']}
    sanfang = []
    for pname, role in (('命宫', '核心底色'), ('财帛', '资源与花钱'), ('官禄', '工作与行动'), ('迁移', '外在表现')):
        c = by_name[pname]
        borrowed = not c['main']
        stars = [x['name'] for x in c['main']] if c['main'] else [x['name'] for x in by_branch[(c['at'] + 6) % 12]['main']]
        sanfang.append({
            'palace': pname,
            'role': role,
            'stars': stars,
            'borrowed': borrowed,
            'text': ('无主星，借对宫' + '、'.join(stars) + '参考：' if borrowed else '主星为' + '、'.join(stars) + '：') + '；'.join(SHORT[s] for s in stars) + '。',
        })
    body_cell = next(c for c in base['cells'] if c['body'])
    body_info = {
        'palace': body_cell['name'],
        'about': body_cell['about'],
        'text': f'你的身宫落在{body_cell["name"]}，随着阅历增加，你在“{body_cell["about"]}”上会越来越花心思，也更容易受这一块影响。',
    }
    transforms = []
    for c in base['cells']:
        for item in c['main'] + c['minor']:
            if item['change']:
                ch = item['change']
                transforms.append({
                    'star': item['name'],
                    'change': ch,
                    'palace': c['name'],
                    'about': c['about'],
                    'text': f'{item["name"]}化{ch}落在{c["name"]}：在“{c["about"]}”上，{FOUR_PALACE_SAY[ch]}（{FOUR_SAY[ch]}）。',
                })
    order = {'禄': 0, '权': 1, '科': 2, '忌': 3}
    transforms.sort(key=lambda x: order.get(x['change'], 9))
    return {
        'title': '紫微深度解读',
        'birth': birth,
        'lunar': base['lunar'],
        'ju': base['ju'],
        'sanfang': sanfang,
        'body': body_info,
        'transforms': transforms,
        'notes': base['notes'],
        'ask': '四化落宫里，哪一宫最像你平时花心思最多的地方？',
        'edge': EDGE + '这里只聊性格重心与生活主题，不作大限流年断事。',
    }
