"""首页推运动画要的星位，和人生预演要的脾气。都只算一次，不保存资料。

走得慢的五颗星，一路的位置事先算好放在 content/slow.json（工具/算慢星.py），现场只算出发和今天两头。
"""
import json
from datetime import date, datetime
from functools import lru_cache
from pathlib import Path

from astro import BEIJING, chart, jd_of, lon
from luck import SKY

STEPS = 48
SLOW = json.loads((Path(__file__).with_name('content') / 'slow.json').read_text(encoding='utf-8'))


def _noon(day):
    return jd_of(datetime(day.year, day.month, day.day, 12, tzinfo=BEIJING))


@lru_cache(maxsize=4)
def _now(day):
    return {b: round(lon(b, _noon(day)), 2) for b in SKY}


def _at(row, jd):
    x = min(max((jd - SLOW['from']) / SLOW['step'], 0), len(row) - 1.001)
    i = int(x)
    step = (row[i + 1] - row[i] + 180) % 360 - 180      # 星会往回走，要分方向
    return round((row[i] + step * (x - i)) % 360, 2)


def way(birth, today):
    """从出生那天到今天：慢的星给出一路的位置，快的星只给今天的。"""
    c, born = chart(birth), date.fromisoformat(birth['date'])
    a, b, now = _noon(born), _noon(today), _now(today)
    path = {}
    for k, row in SLOW['lon'].items():
        path[k] = [round(lon(k, a), 2), *(_at(row, a + (b - a) * i / STEPS) for i in range(1, STEPS)), now[k]]
    natal = {x['key']: round(x['lon'], 2) for x in c['bodies'] if x['key'] in (*SKY, 'asc', 'mc') and not x['vague']}
    return {'from': birth['date'], 'to': today.isoformat(), 'natal': natal, 'way': path, 'now': now, 'asc': natal.get('asc') if c['full'] else None}


def temper(birth):
    """五颗星各在哪个星座，拿不准的不给。"""
    return {b['key']: b['sign'] for b in chart(birth)['bodies'] if b['key'] in ('sun', 'moon', 'mercury', 'venus', 'mars') and not b['vague']}
