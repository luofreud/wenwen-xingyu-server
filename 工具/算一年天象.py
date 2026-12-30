"""把一整年每天中午（北京时间）九颗星的位置算好，存成 content/sky2027.json。换年份时改 YEAR 再跑一次，约 20 秒。"""
import json
import sys
from datetime import datetime, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))
import astro  # noqa: E402

YEAR = int(sys.argv[1]) if len(sys.argv) > 1 else 2027
first = datetime(YEAR, 1, 1, 12, tzinfo=astro.BEIJING)
days = (datetime(YEAR + 1, 1, 1, 12, tzinfo=astro.BEIJING) - first).days
sky = {p: [round(astro.lon(p, astro.jd_of(first + timedelta(days=i))), 4) for i in range(days + 1)] for p in astro.MOVER}
out = HERE / 'content' / f'sky{YEAR}.json'
out.write_text(json.dumps(sky, separators=(',', ':')), encoding='utf-8')
print(out, out.stat().st_size, days)