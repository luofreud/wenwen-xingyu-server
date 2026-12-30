"""把木土天海冥每 60 天的位置算好，存成 content/slow.json，给首页的推运动画用。一般不用重跑，够用到 2045 年。"""
import json
import sys
from datetime import datetime
from pathlib import Path

HOME = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HOME))
from astro import BEIJING, jd_of, lon  # noqa: E402

STEP = 60
first, last = (jd_of(datetime(y, 1, 1, 12, tzinfo=BEIJING)) for y in (1899, 2046))
days = [first + STEP * i for i in range(int((last - first) / STEP) + 1)]
rows = {k: [round(lon(k, d), 2) for d in days] for k in ('jupiter', 'saturn', 'uranus', 'neptune', 'pluto')}
(HOME / 'content' / 'slow.json').write_text(json.dumps({'from': first, 'step': STEP, 'lon': rows}, separators=(',', ':')), encoding='utf-8')
print(len(days), '个日子')
