"""奇门遁甲，只做基础结果：时家、转盘、拆补法定局，中五宫寄坤二宫。

用起局那一刻的北京时间排盘。排盘照规矩来，说法换成大白话，不断吉凶、不指方向化解。
"""
from datetime import datetime, timedelta
from functools import lru_cache

import astro
from bazi import BRANCHES, STEMS, _pillars

TERMS = ['冬至', '小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪']
JU = [174, 285, 396, 852, 963, 174, 396, 417, 528, 417, 528, 639, 936, 825, 714, 258, 147, 936, 714, 693, 582, 693, 582, 471]
YI = '戊己庚辛壬癸丁丙乙'
RING = [1, 8, 3, 4, 9, 2, 7, 6]            # 从正北开始顺时针
STAR = ['天蓬', '天任', '天冲', '天辅', '天英', '天芮', '天柱', '天心']
GATE = ['休门', '生门', '伤门', '杜门', '景门', '死门', '惊门', '开门']
GOD = ['值符', '腾蛇', '太阴', '六合', '白虎', '玄武', '九地', '九天']
WHERE = {1: '北', 8: '东北', 3: '东', 4: '东南', 9: '南', 2: '西南', 7: '西', 6: '西北', 5: '中'}
GUA = {1: '坎', 8: '艮', 3: '震', 4: '巽', 9: '离', 2: '坤', 7: '兑', 6: '乾', 5: '中'}
GATE_SAY = {  # 一句话，可以怎么做
    '休门': ('先歇一歇，见见人，气氛会松下来。', '约个轻松的见面，别一上来就谈正事。'), '生门': ('有东西正在长出来，适合经营和积累。', '把精力放在能慢慢长大的那一件上。'),
    '伤门': ('劲头很冲，动起来快，也容易碰伤人。', '适合去追、去催；说话前先缓一口气。'), '杜门': ('路暂时关着，适合躲起来把功夫练好。', '先不公开，把细节准备好再说。'),
    '景门': ('光照过来了，适合展示、写东西、谈想法。', '把想法画出来或写下来，拿给别人看。'), '死门': ('像冬天的地，适合收尾，不适合硬推。', '先了结一件旧事，新的先放一放。'),
    '惊门': ('动静大，话也多，容易自己吓自己。', '把担心写下来，一条条核实。'), '开门': ('门开着，适合开口、开工、见重要的人。', '挑一件拖着的事，今天开个头。')}
STAR_SAY = {'天蓬': '胆子大，也要留心冒进', '天任': '稳，肯慢慢来', '天冲': '说动就动', '天辅': '有人教，有东西可学', '天英': '热闹，好面子', '天芮': '有毛病要先修', '天柱': '有话要说，也要防说过头', '天心': '有办法，适合想清楚再动'}
GOD_SAY = {'值符': '有靠山，抓住最要紧的', '腾蛇': '心里绕，想得多', '太阴': '适合安静地准备', '六合': '适合合作和说和', '白虎': '压力直接，别硬碰', '玄武': '有看不清的地方，多问一句', '九地': '慢，稳，往深处扎', '九天': '往高处、远处看'}
TOPIC = {  # 键：名称、看什么、为什么
    'work': ('工作', '开门', '开门代表开始和公开的事'), 'money': ('生意和收入', '生门', '生门代表生长和经营'), 'love': ('感情和关系', '六合', '六合代表两个人之间的往来'),
    'study': ('学习和考试', '天辅', '天辅代表老师和学问'), 'talk': ('见人和谈话', '休门', '休门代表见面和放松'), 'other': ('别的事', '值使', '值使是这一局里管事的门')}
TOPIC_ASK = {
    'work': '关于工作，此刻最该先落定的一件小事是什么？',
    'money': '关于收入和生意，哪一部分是在慢慢积累、哪一部分只是在着急？',
    'love': '这段关系里，有没有一句真实的感受你还没说出口？',
    'study': '关于学习和考试，你现在是缺方法，还是缺一段不被打扰的时间？',
    'talk': '这次见面或谈话，你最希望对方听明白的那一句话是什么？',
    'other': '这件事，你现在更想往前走一步，还是先停下来看清？',
}
HORSE_MAP = {'申': ('寅', 8), '子': ('寅', 8), '辰': ('寅', 8), '寅': ('申', 2), '午': ('申', 2), '戌': ('申', 2),
             '巳': ('亥', 6), '酉': ('亥', 6), '丑': ('亥', 6), '亥': ('巳', 4), '卯': ('巳', 4), '未': ('巳', 4)}
PALACE_BRANCHES = {1: '子', 8: '丑寅', 3: '卯', 4: '辰巳', 9: '午', 2: '未申', 7: '酉', 6: '戌亥'}
EDGE = '奇门遁甲是古人把时间和方位画成一张图的办法，这里拿来换个角度想事情，不能预测结果，也不用照着方位搬东西。不同流派的排法会有差别，这里用的是转盘、拆补法。'


def ring_from(palace):
    return RING.index(2 if palace == 5 else palace)


@lru_cache(maxsize=256)
def plate(when):
    """when：北京时间，如 2026-12-26T14:30。返回整盘的数据，不带说明。"""
    moment = datetime.fromisoformat(when)
    pillars, _ = _pillars(when[:10], when[11:16], '北京')
    day, hour = pillars[2], pillars[3]
    sun = astro.lon('sun', astro.jd_of(moment.replace(tzinfo=astro.BEIJING)))
    term = int((sun - 270) % 360 // 15)
    yang = term < 12
    head = day - day % 5                                         # 符头：最近的甲日或己日
    yuan = {0: 0, 2: 1, 1: 2}[head % 12 % 3]                      # 子午卯酉上元，寅申巳亥中元，辰戌丑未下元
    ju = int(str(JU[term])[yuan])
    step = 1 if yang else -1
    earth = {(ju - 1 + step * i) % 9 + 1: YI[i] for i in range(9)}
    at = {v: k for k, v in earth.items()}
    lead = YI[hour // 10]                                        # 旬首藏在哪个仪下面
    base = at[lead]                                              # 值符、值使原来的宫
    stem = STEMS[hour % 10]
    goal = base if stem == '甲' else at[stem]
    turn = (ring_from(goal) - ring_from(base)) % 8                # 星和天盘一起转几格
    door_at = (base - 1 + step * (hour % 10)) % 9 + 1             # 值使门走到哪一宫
    door_turn = (ring_from(door_at) - ring_from(base)) % 8
    empty = [(hour // 10 * -2 + 10) % 12, (hour // 10 * -2 + 11) % 12]
    empty_str = ''.join(BRANCHES[x] for x in empty)
    empty_palaces = [p for p in RING if any(ch in PALACE_BRANCHES[p] for ch in empty_str)]
    horse, horse_palace = HORSE_MAP[BRANCHES[hour % 12]]
    cells = {}
    for i, p in enumerate(RING):
        was = (i - turn) % 8
        home = RING[was]
        cells[p] = {'palace': p, 'where': WHERE[p], 'gua': GUA[p], 'earth': earth[p], 'sky': earth[home], 'extra': earth[5] if home == 2 else '',
                    'star': STAR[was], 'gate': GATE[(i - door_turn) % 8], 'god': GOD[(i - ring_from(goal)) * step % 8]}
    return {'when': when, 'term': TERMS[term], 'yang': yang, 'ju': ju, 'yuan': '上中下'[yuan], 'pillars': [STEMS[n % 10] + BRANCHES[n % 12] for n in pillars], 'lead': '甲' + BRANCHES[-2 * (hour // 10) % 12] + lead,
            'chief': STAR[ring_from(base)], 'door': GATE[ring_from(base)], 'empty': empty_str, 'emptyPalaces': empty_palaces, 'horse': horse, 'horsePalace': horse_palace,
            'center': earth[5], 'cells': cells, 'turn': turn, 'doorTurn': door_turn}


def new_qimen(topic, now):
    return {'when': now.strftime('%Y-%m-%dT%H:%M'), 'topic': topic}


def qimen(facts):
    p = plate(facts['when'])
    name, sign, why = TOPIC[facts['topic']]
    look = p['door'] if sign == '值使' else sign
    cell = next(c for c in p['cells'].values() if look in (c['gate'], c['star'], c['god']))
    say, todo = GATE_SAY[cell['gate']]
    return {'title': '奇门遁甲', **{k: v for k, v in p.items() if k != 'cells'}, 'cells': [p['cells'][k] for k in RING], 'topic': name, 'look': look, 'why': why, 'focus': cell['palace'],
            'read': [{'name': cell['gate'], 'role': '门 · 怎么行动', 'text': say}, {'name': cell['star'], 'role': '星 · 现在的条件', 'text': STAR_SAY[cell['star']] + '。'}, {'name': cell['god'], 'role': '神 · 背后的气氛', 'text': GOD_SAY[cell['god']] + '。'}],
            'todo': todo, 'ask': TOPIC_ASK[facts['topic']], 'edge': EDGE}
