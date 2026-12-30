"""抽取类工具：塔罗、占星骰子、每日提示卡。

抽取只做一次，记下抽到了什么（facts）；之后不管打开多少次，都由 facts 还原同一份结果。
"""
import hashlib
import json
import secrets
from pathlib import Path

HERE = Path(__file__).resolve().parent
CARDS = json.loads((HERE / 'content' / 'tarot.json').read_text(encoding='utf-8'))
DAILY = json.loads((HERE / 'content' / 'daily.json').read_text(encoding='utf-8'))
CARD = {c['id']: c for c in CARDS}
SIGNS = ['白羊座', '金牛座', '双子座', '巨蟹座', '狮子座', '处女座', '天秤座', '天蝎座', '射手座', '摩羯座', '水瓶座', '双鱼座']
EDGE = '抽到什么是随机的，不能预测会发生什么。把它当成一个换角度想事情的由头，决定还是你来做。'

STARS = [  # 键、名称、象征、反思时的问题
    ('sun', '太阳', '你真正想要的', '你真正想要的'), ('moon', '月亮', '情绪和安全感', '你心里的感受'), ('mercury', '水星', '想法、说话和消息', '你想说的话'),
    ('venus', '金星', '喜欢、关系和舒服', '你喜欢的东西'), ('mars', '火星', '行动、冲劲和脾气', '你想动手做的事'), ('jupiter', '木星', '信心、机会和扩展', '你想多要一点的东西'),
    ('saturn', '土星', '责任、规矩和时间', '你扛着的责任'), ('uranus', '天王星', '变化、独立和意外', '你想改变的地方'), ('neptune', '海王星', '想象、理想和模糊', '你还看不清的地方'),
    ('pluto', '冥王星', '执着和深层的转变', '你放不下的事'), ('north_node', '北交点', '还不熟、但值得试的方向', '你没试过的做法'), ('south_node', '南交点', '熟悉的老路子', '你一直用的老办法')]
WAYS = ['直接去做，不绕弯', '慢慢来，求稳', '多问多聊，换几种说法', '先照顾感受和自己人', '大方站出来，让人看见', '抓细节，一条条理清', '两边都听，找个平衡', '往深处挖，不急着说',
        '看远一点，给自己空间', '定目标，守规矩', '换个和别人不一样的角度', '凭感觉，放柔软一点']
FIELDS = ['自己：状态、形象和开始', '收入：钱和自己的价值', '沟通：说话、学习和身边人', '家：住处、家人和根基', '喜欢：恋爱、创作和玩', '日常：工作、作息和琐事', '一对一：伴侣和合作的人',
          '深处：信任和共同的资源', '远方：学习、旅行和信念', '事业：成绩、名声和责任', '人群：朋友、团队和愿望', '独处：休息、收尾和内心']
THREE = [('现状', '这件事现在的样子'), ('阻碍', '可能卡住你的地方'), ('下一步', '可以试试的一小步')]


def new_tarot(count, picks=None):
    """先把 78 张洗乱，再翻开用户点的那几张；picks 是牌的位置，没给就拿最上面的。"""
    picks = list(range(count)) if picks is None else picks
    if not isinstance(picks, list) or len(picks) != count or any(type(p) is not int or not 0 <= p < len(CARDS) for p in picks) or len(set(picks)) != count:
        raise ValueError(f'请选 {count} 张牌')
    deck = [c['id'] for c in CARDS]
    secrets.SystemRandom().shuffle(deck)
    return {'cards': [deck[p] for p in picks]}


def tarot(facts):
    cards = []
    for i, key in enumerate(facts['cards']):
        c = CARD[key]
        place, about = THREE[i] if len(facts['cards']) == 3 else ('这张牌', '给你换个角度')
        if place == '阻碍':
            said = '放在这个位置，说的是它不顺的一面：' + c['reversed_summary']
        elif place == '下一步':
            said = c['advice_upright']
        else:
            said = c['upright_summary']
        cards.append({'id': key, 'name': c['name'], 'numeral': c['numeral'], 'suit': c['suit'], 'element': c['element'], 'astro': c['astro'],
                      'place': place, 'about': about, 'words': c['upright_keywords'], 'text': said, 'todo': c['advice_upright'] if place == '这张牌' else ''})
    ask = '这三张里，哪一张最像你现在的处境？为什么是它？' if len(cards) == 3 else f'“{cards[0]["words"][0]}”这几个字，让你最先想到哪件事？'
    return {'title': '塔罗三张' if len(cards) == 3 else '塔罗单张', 'cards': cards, 'ask': ask, 'edge': EDGE}


def new_dice():
    return {'star': secrets.randbelow(12), 'sign': secrets.randbelow(12), 'house': secrets.randbelow(12)}


def dice(facts):
    key, star, about, thing = STARS[facts['star']]
    sign, house = facts['sign'], facts['house']
    field, detail = FIELDS[house].split('：')
    return {'title': '占星骰子', 'dice': [
        {'key': key, 'kind': '星体', 'name': star, 'say': '说的是什么', 'text': about},
        {'key': sign, 'kind': '星座', 'name': SIGNS[sign], 'say': '用什么方式', 'text': WAYS[sign]},
        {'key': house + 1, 'kind': '宫位', 'name': f'第 {house + 1} 宫', 'say': '落在哪方面', 'text': FIELDS[house]}],
        'text': f'连起来看：在{field}这方面（{detail}），看一看{thing}，可以试着{WAYS[sign]}。', 'ask': f'最近在{field}这方面，有没有一件事，你可以这样试一次？', 'edge': EDGE}


def new_daily(seed, day):
    return {'day': day, 'n': int(hashlib.sha256(f'{seed}|{day}'.encode()).hexdigest(), 16) % len(DAILY)}


def daily(facts):
    d = DAILY[facts['n']]
    return {'title': '每日提示', 'day': facts['day'], 'word': d[0], 'text': d[1], 'todo': d[2], 'edge': '每天一张，同一天不会变。不合适就跳过。'}