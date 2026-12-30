"""一问多占：一个问题，同时看塔罗三张、梅花易数和占星骰子，再把三样放在一起对照。

三样各自独立随机，互不相关。这里只并排摆出来，不合成一个结论，也不说“几样都这么说就更准”。
"""
import secrets

import draw
import yishu

EDGE = '三样是各自随机得来的，彼此没有关系。说法一样不代表更准，不一样也不用纠结。它们只帮你换几个角度想，不预测未来。'


def new_many():
    return {'tarot3': draw.new_tarot(3), 'meihua': yishu.new_meihua([secrets.randbelow(999) + 1 for _ in range(3)]), 'dice': draw.new_dice()}


def many(facts):
    tarot, plum, dice = draw.tarot(facts['tarot3']), yishu.meihua(facts['meihua']), draw.dice(facts['dice'])
    now, _, step = tarot['cards']
    star, sign, house = dice['dice']
    rows = [
        {'tool': 'tarot3', 'name': '塔罗三张', 'got': '、'.join(c['name'] for c in tarot['cards']), 'said': now['text'], 'todo': step['text'], 'ask': tarot['ask']},
        {'tool': 'meihua', 'name': '梅花易数', 'got': plum['now']['name'], 'said': plum['now']['text'] + plum['relationText'], 'todo': plum['relationTodo'], 'ask': plum['ask']},
        {'tool': 'dice', 'name': '占星骰子', 'got': '、'.join(d['name'] for d in dice['dice']), 'said': f'看一看{star["text"]}，落在“{house["text"].split("：")[0]}”这方面。', 'todo': f'试着{sign["text"]}。', 'ask': dice['ask']},
    ]
    return {'title': '一问多占', 'rows': rows, 'parts': {'tarot3': tarot, 'meihua': plum, 'dice': dice},
            'ask': '三个说法里，哪一个你最想反驳？为什么？', 'edge': EDGE}
