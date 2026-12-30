"""印度占星（Jyotish），只做基础结果：恒星黄道（Lahiri 岁差）、整宫制、月亮星宿、当前大运。

位置和岁差来自 vendor/astroengine。没有出生时间时不给上升和宫位；月亮当天换星宿的话也不显示星宿。
"""
from datetime import date, datetime, timedelta, timezone

import astro
from astroengine import vedic

SIGNS = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼']
GRAHA = [('sun', '太阳', '苏利耶', '自我和活力'), ('moon', '月亮', '旃陀罗', '心情和安全感'), ('mars', '火星', '曼伽罗', '行动和勇气'), ('mercury', '水星', '布陀', '说话和学习'), ('jupiter', '木星', '祭主', '智慧和老师'),
         ('venus', '金星', '太白', '喜欢和关系'), ('saturn', '土星', '沙尼', '耐心和责任'), ('rahu', '罗睺', '月交点', '想要更多的心'), ('ketu', '计都', '月交点', '想放下的心')]
STARS = [  # 中文名、梵文名、象征、图案键、月亮在这里的说法
    ('娄宿', 'Ashwini', '马头', 'horse', '说走就走，喜欢新的开始，也爱帮人救急。'), ('胃宿', 'Bharani', '孕育之门', 'gate', '能承受，也敢承担，感情来得很满。'), ('昴宿', 'Krittika', '火焰', 'flame', '眼光利，说话直，做事要做到干净。'),
    ('毕宿', 'Rohini', '牛车', 'cart', '懂得美，也会养东西，喜欢踏实的好日子。'), ('觜宿', 'Mrigashira', '鹿头', 'deer', '一直在找，好奇心重，心也软。'), ('参宿', 'Ardra', '泪滴', 'drop', '感受来得猛，像一场雨，下完会更清楚。'),
    ('井宿', 'Punarvasu', '箭袋', 'bow', '丢了也能找回来，天性乐观，恋家。'), ('鬼宿', 'Pushya', '莲花', 'lotus', '会照顾人，给人安定的感觉。'), ('柳宿', 'Ashlesha', '盘蛇', 'snake', '看人很准，心思深，不轻易说破。'),
    ('星宿', 'Magha', '王座', 'throne', '看重出身和传统，有派头，也讲情义。'), ('张宿', 'Purva Phalguni', '吊床', 'bed', '会享受，会玩，跟你在一起很放松。'), ('翼宿', 'Uttara Phalguni', '床榻', 'bed', '答应了就做到，是靠得住的朋友。'),
    ('轸宿', 'Hasta', '手掌', 'hand', '手巧，脑子活，什么都能捣鼓出来。'), ('角宿', 'Chitra', '宝石', 'gem', '对好看的东西有天赋，也想做出漂亮的作品。'), ('亢宿', 'Swati', '风中嫩芽', 'sprout', '要自由，能弯也能站，适应力很强。'),
    ('氐宿', 'Vishakha', '凯旋门', 'gate', '认准目标就不放手，越到后面越有劲。'), ('房宿', 'Anuradha', '莲花', 'lotus', '重朋友，走到哪里都能交到人。'), ('心宿', 'Jyeshtha', '护身符', 'amulet', '早早学会担事，习惯护着别人。'),
    ('尾宿', 'Mula', '树根', 'root', '爱刨根问底，敢把旧的连根拔起。'), ('箕宿', 'Purva Ashadha', '扇子', 'fan', '有信心，能鼓动人，不轻易认输。'), ('斗宿', 'Uttara Ashadha', '象牙', 'tusk', '慢热，持久，赢得让人服气。'),
    ('女宿', 'Shravana', '耳朵', 'ear', '会听，学得进去，别人愿意跟你说话。'), ('虚宿', 'Dhanishta', '手鼓', 'drum', '有节奏感，合群，做事有劲。'), ('危宿', 'Shatabhisha', '空圆', 'circle', '喜欢独处，爱研究，有自己的一套办法。'),
    ('室宿', 'Purva Bhadrapada', '双面人', 'face', '有理想，也有烈性，心里住着两个自己。'), ('壁宿', 'Uttara Bhadrapada', '深海蛇', 'snake', '沉得住气，想得深，让人安心。'), ('奎宿', 'Revati', '鱼', 'fish', '温柔，有同情心，爱照看弱小。')]
LORD = {'ketu': ('计都', '收一收、放一放的几年，适合整理和学会放手。'), 'venus': ('金星', '关系、喜好和生活的舒服变得重要。'), 'sun': ('太阳', '想清楚自己是谁，适合站出来。'), 'moon': ('月亮', '心情、家和照顾变得重要。'), 'mars': ('火星', '行动多，劲头足，也要管好火气。'),
        'rahu': ('罗睺', '想要的东西变多，适合尝试，也要防贪多。'), 'jupiter': ('木星', '适合学习、找老师，也适合教别人。'), 'saturn': ('土星', '适合打基础，慢慢来，靠的是耐心。'), 'mercury': ('水星', '学习、说话和做买卖的事变多。')}
HOUSE = ['自己', '收入和家人', '勇气和手足', '家和内心', '创作和孩子', '日常和难题', '伴侣和合作', '变化和秘密', '信念和老师', '事业', '收获和朋友', '休息和远方']
EDGE = '印度占星是印度传统里的一套说法，和常见的西方星盘差了大约 24 度，所以星座常常会往前挪一个。它用来帮你想事情，不能预测会发生什么。'
ZODIAC = 'sidereal:lahiri'


def day_of(jd):
    return (datetime(2000, 1, 1, 12, tzinfo=timezone.utc) + timedelta(days=jd - 2451545)).astimezone(astro.BEIJING).date()


def jyotish(facts):
    birth, today = facts['birth'], date.fromisoformat(facts['today'])
    full = bool(birth['time'])
    if full:
        _, lat, long, zone = astro.CITIES[birth['city']]
        moment = datetime.fromisoformat(f'{birth["date"]}T{birth["time"]}').replace(tzinfo=astro.ZoneInfo(zone))
    else:
        lat = long = 0.0
        moment = datetime.fromisoformat(f'{birth["date"]}T12:00').replace(tzinfo=astro.BEIJING)
    jd = astro.jd_of(moment)
    e = astro._engine
    points = {k: e.longitude(k, jd, zodiac=ZODIAC) % 360 for k in ('sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn')}
    points['rahu'] = e.longitude('mean_node', jd, zodiac=ZODIAC) % 360
    points['ketu'] = (points['rahu'] + 180) % 360
    shift = (astro.lon('sun', jd) - points['sun']) % 360
    notes, lagna = [], None
    if full:
        c = e.chart_at(jd, lat, long, house_system='whole_sign')
        lagna = int((c['angles']['asc'] - shift) % 360 // 30)
    else:
        notes.append('没有填出生时间，所以不显示上升和宫位，也不算大运。')
    star = vedic.nakshatra(points['moon'])
    vague = []
    if not full:
        ends = [{k: e.longitude(k, jd + d, zodiac=ZODIAC) % 360 for k in points if k not in ('rahu', 'ketu')} for d in (-.5, .5)]
        vague = [k for k in ends[0] if int(ends[0][k] // 30) != int(ends[1][k] // 30)]
        if vedic.nakshatra(ends[0]['moon'])['index'] != vedic.nakshatra(ends[1]['moon'])['index']:
            star = None
            notes.append('月亮在你出生那天换了星宿，没有出生时间就分不清是哪一个。')
    bodies = []
    for key, name, sanskrit, word in GRAHA:
        p = astro.place(points[key])
        bodies.append({'key': key, 'name': name, 'sanskrit': sanskrit, 'word': word, 'sign': p['sign'], 'signName': SIGNS[p['sign']] + '座', 'deg': p['deg'], 'min': p['min'], 'vague': key in vague,
                       'house': (p['sign'] - lagna) % 12 + 1 if full else None})
    moon = None
    if star:
        cn, sa, symbol, art, text = STARS[star['index']]
        moon = {'index': star['index'], 'name': cn, 'sanskrit': sa, 'symbol': symbol, 'art': art, 'text': text, 'pada': star['pada'] if full else None}
    period = None
    if full:
        now = astro.jd_of(datetime(today.year, today.month, today.day, 12, tzinfo=astro.BEIJING))
        for d in vedic.vimshottari_dashas(points['moon'], jd, levels=1, count=10)['dashas']:
            if d['start'] <= now < d['end']:
                name, text = LORD[d['lord']]
                period = {'key': d['lord'], 'name': name, 'text': text, 'from': day_of(max(d['start'], jd)).year, 'to': day_of(d['end']).year}
    sun_west = SIGNS[int(astro.lon('sun', jd) // 30)] + '座'
    return {'title': '印度占星', 'birth': birth, 'full': full, 'lagna': lagna, 'lagnaName': SIGNS[lagna] + '座' if full else '', 'houses': HOUSE, 'bodies': bodies, 'moonStar': moon, 'period': period,
            'compare': '' if 'sun' in vague else f'西方星盘里你的太阳在{sun_west}，这里在{bodies[0]["signName"]}。' + ('不是算错了，是两边量天的起点不一样。' if sun_west != bodies[0]['signName'] else '两边正好一样。'),
            'shift': round(shift, 2), 'ask': '月亮星宿的说法，和你一个人待着的时候像不像？', 'notes': notes, 'edge': EDGE}
