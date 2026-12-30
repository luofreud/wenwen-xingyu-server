"""梅花易数和小六壬，只做基础结果。

梅花：三个数起卦（先天八卦数，除八取余定上下卦，三数之和除六取余定动爻），看本卦、互卦、变卦和体用。
小六壬：按农历月、日、时辰，从大安起顺数。农历用 vendor/lunar_python（MIT 授权）。
"""
from datetime import datetime, timedelta

import astro  # noqa: F401  先把 vendor 放进搜索路径
from lunar_python import Solar

import liuyao

ORDER = '天泽火雷风水山地'          # 先天数 1 到 8
WX = {'天': 3, '泽': 3, '火': 1, '雷': 0, '风': 0, '水': 4, '山': 2, '地': 2}
FEEL = {'天': '开阔、主动', '泽': '高兴、想说话', '火': '明亮、看得清', '雷': '一下子动起来', '风': '慢慢渗进去', '水': '流动、有点险', '山': '停住、稳住', '地': '承接、包容'}
BODY = [  # 用减体的五行差：同、我生、我克、克我、生我
    ('体用一样', '你和这件事劲头相同，像两个人并肩走。', '照自己的节奏来就好，记得互相商量。'),
    ('体生用', '你在往这件事里送力气，付出会多一些。', '先想好愿意给多少，到了就停。'),
    ('体克用', '你能拿主意，但要花力气去管。', '一次只抓一个重点，别样样都管。'),
    ('用克体', '这件事给你的压力比较大。', '先减掉一点，或者找个人一起扛。'),
    ('用生体', '这件事在给你补力气，外面有帮手。', '有人伸手就接着，也说声谢谢。')]
EDGE = '梅花易数是从身边的数和景象里取一个象，用来换个角度想事情，不能预测会发生什么，也不断吉凶。'


def new_meihua(numbers):
    if not isinstance(numbers, list) or len(numbers) != 3 or any(type(n) is not int or not 1 <= n <= 999 for n in numbers):
        raise ValueError('请选三朵花，或者写三个 1 到 999 的数')
    return {'numbers': numbers}


def meihua(facts):
    a, b, c = facts['numbers']
    upper, lower, line = ORDER[(a - 1) % 8], ORDER[(b - 1) % 8], (a + b + c - 1) % 6
    bits = liuyao.TRI[lower] + liuyao.TRI[upper]
    after = tuple(x ^ (i == line) for i, x in enumerate(bits))
    inner = bits[1:4] + bits[2:5]
    use, body = (lower, upper) if line < 3 else (upper, lower)      # 有动爻的是用，另一个是体
    title, text, todo = BODY[{0: 0, 1: 1, 2: 2, 3: 3, 4: 4}[(WX[use] - WX[body]) % 5]]
    return {'title': '梅花易数', 'numbers': [a, b, c], 'upper': upper, 'lower': lower, 'line': line, 'now': liuyao.one(bits), 'mid': liuyao.one(inner), 'then': liuyao.one(after),
            'body': body, 'use': use, 'relation': title, 'relationText': text, 'relationTodo': todo, 'bodyWx': liuyao.WUXING[WX[body]], 'useWx': liuyao.WUXING[WX[use]],
            'scene': f'上面是{upper}，{FEEL[upper]}；下面是{lower}，{FEEL[lower]}。', 'ask': '看着这幅画，你最先想到的是哪件事？', 'edge': EDGE}


SIX = [  # 名称、一句话、可以怎么做
    ('大安', '像一棵大树底下，稳，不用急。', '按原来的安排走，今天不用改主意。'), ('留连', '像路上起了雾，会慢一点，绕一点。', '多留些时间，重要的事再确认一遍。'),
    ('速喜', '像喜鹊落在窗口，消息来得快。', '有话趁早说，有事趁热做。'), ('赤口', '像嘴里含着辣椒，话容易冲。', '先听完，再开口；吵起来就先停。'),
    ('小吉', '像顺水的小船，有人搭把手。', '约个人一起，比一个人快。'), ('空亡', '像空着的碗，还没有东西可端。', '先别下结论，等有了消息再看。')]


def lunar_of(moment):
    """23 点以后算第二天。返回（年干支序号，月，日，时辰序号，是不是闰月，中文日期）。"""
    day = (moment + timedelta(hours=1)).date()
    x = Solar.fromYmd(day.year, day.month, day.day).getLunar()
    return {'year': (x.getYear() - 4) % 60, 'month': abs(x.getMonth()), 'day': x.getDay(), 'hour': (moment.hour + 1) // 2 % 12, 'leap': x.getMonth() < 0,
            'text': f'{x.getYearInGanZhi()}年{x.getMonthInChinese()}月{x.getDayInChinese()}'}


def new_xiaoliu(now):
    return {'when': now.strftime('%Y-%m-%dT%H:00')}


def xiaoliu(facts):
    m = lunar_of(datetime.fromisoformat(facts['when']))
    first = (m['month'] - 1) % 6
    second = (first + m['day'] - 1) % 6
    third = (second + m['hour']) % 6
    names = ['月', '日', '时']
    return {'title': '小六壬', 'date': m['text'], 'hour': '子丑寅卯辰巳午未申酉戌亥'[m['hour']] + '时', 'counts': [m['month'], m['day'], m['hour'] + 1], 'stops': [first, second, third], 'six': [s[0] for s in SIX],
            'steps': [{'name': f'{names[i]}上落在{SIX[n][0]}', 'text': SIX[n][1]} for i, n in enumerate((first, second, third))], 'name': SIX[third][0], 'text': SIX[third][1], 'todo': SIX[third][2],
            'ask': '手上这件事，今天非定下来不可吗？', 'edge': '小六壬是掐着手指算时辰的老办法，同一个时辰里谁来算都一样。它不能预测会发生什么，当个提醒就好。'}
