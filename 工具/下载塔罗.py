"""从 Wikimedia Commons 下载 1909 年首版韦特塔罗，核对校验值，生成网页用的图和来源记录。

用法：
  python 工具/下载塔罗.py            需要联网；已经下载过的原图不会重复下载
  python 工具/下载塔罗.py --regen    不联网，用本地原图重新生成网页用图（调过处理参数后用）

网页用图统一做白点校正和轻微暖化，让 78 张摆在一起是同一套牌的质感；原图一个字节不动，
处理方式记在来源记录的“处理说明”一列。牌背是自制鎏金背（玄夜紫底、金线星轨罗盘），
1909 原版牌背保留在原图文件夹，来源记录里照旧登记。
"""
import argparse
import csv
import hashlib
import io
import json
import math
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parent.parent
RAW, WEB, LOG = ROOT / '素材来源' / '塔罗1909原图', ROOT / 'web' / 'tarot', ROOT / '素材来源' / '塔罗来源记录.csv'
CATEGORY = 'Category:Rider-Waite tarot deck (Roses & Lilies)'
RANKS = ['ace', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'page', 'knight', 'queen', 'king']
FACE_NOTE = '白点校正 + 轻微暖化，缩放至 640×1096'
BACK_NOTE = '网页用图为自制鎏金牌背（玄夜紫底金线星轨），1909 原版牌背见原图文件夹'


def fetch(url):
    for wait in (2, 5, 15, 40, 0):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'tarot-image-archiver/1.0'}), timeout=60).read()
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as e:
            if isinstance(e, urllib.error.HTTPError) and e.code not in (429, 500, 502, 503) or not wait:
                raise
            time.sleep(wait)


def card_id(title):
    if title == 'File:Waite–Smith Tarot Roses and Lilies.jpg':
        return 'back'
    m = re.fullmatch(r'File:RWS1909 - (\d\d) .+\.jpeg', title)
    if m:
        return 'major-' + m[1]
    m = re.fullmatch(r'File:RWS1909 - (Cups|Pentacles|Swords|Wands) (\d\d)\.jpeg', title)
    return f'{m[1].lower()}-{RANKS[int(m[2]) - 1]}' if m else None


def grade(im):
    """统一色调：按亮度做白点校正（不偏色），再整体加一点暖，饱和度微提。
    只用在网页缩放图上；原图永远保持下载时的样子，校验值才对得上。"""
    im = im.convert('RGB')
    im = ImageOps.autocontrast(im, cutoff=(0, 0.6), preserve_tone=True)
    r, g, b = im.split()
    r = r.point(lambda x: min(255, round(x * 1.014 + 2)))
    b = b.point(lambda x: round(x * 0.986))
    return ImageEnhance.Color(Image.merge('RGB', (r, g, b))).enhance(1.03)


def face(raw, size=(640, 1096)):
    return grade(Image.open(io.BytesIO(raw.read_bytes()))).resize(size, Image.LANCZOS)


def sparkle(d, x, y, r, color, w):
    d.line([(x - r, y), (x + r, y)], fill=color, width=w)
    d.line([(x, y - r), (x, y + r)], fill=color, width=w)
    rr = max(2, r // 3)
    d.polygon([(x, y - rr), (x + rr, y), (x, y + rr), (x - rr, y)], fill=color)


def draw_back(size=(640, 1096)):
    """自制鎏金牌背：玄夜紫底，金线星轨罗盘，中央月牙。两倍尺寸绘制再缩小，边缘干净。"""
    S = 2
    W, H = size[0] * S, size[1] * S
    im = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(im)
    top, bottom = (48, 40, 84), (33, 27, 60)
    for y in range(H):
        t = y / (H - 1)
        d.line([(0, y), (W, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(top, bottom)))
    hi, mid, deep = (232, 200, 126), (201, 160, 92), (160, 122, 60)
    cx, cy = W // 2, int(H * 0.40)
    # 柔光：罗盘外一圈淡淡的金晕
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([cx - 224 * S, cy - 224 * S, cx + 224 * S, cy + 224 * S], outline=(232, 200, 126, 34), width=14 * S)
    im = Image.alpha_composite(im.convert('RGBA'), glow).convert('RGB')
    d = ImageDraw.Draw(im)
    # 双层描边框和四角菱星
    d.rectangle([26 * S, 26 * S, W - 26 * S, H - 26 * S], outline=mid, width=2 * S)
    d.rectangle([40 * S, 40 * S, W - 40 * S, H - 40 * S], outline=deep, width=S)
    for px, py in ((26 * S, 26 * S), (W - 26 * S, 26 * S), (26 * S, H - 26 * S), (W - 26 * S, H - 26 * S)):
        r = 6 * S
        d.polygon([(px, py - r), (px + r, py), (px, py + r), (px - r, py)], fill=hi)
    # 星轨罗盘：外环刻度、中环虚线、内环
    r1, r2, r3 = 205 * S, 156 * S, 110 * S
    d.ellipse([cx - r1, cy - r1, cx + r1, cy + r1], outline=mid, width=3 * S)
    for i in range(72):
        ang, big = i * math.pi / 36, i % 6 == 0
        rr = r1 - (16 if big else 8) * S
        d.line([(cx + r1 * math.cos(ang), cy + r1 * math.sin(ang)), (cx + rr * math.cos(ang), cy + rr * math.sin(ang))],
               fill=hi if big else mid, width=(2 if big else 1) * S)
    for i in range(48):
        a0 = i * 7.5 + 2.4
        d.arc([cx - r2, cy - r2, cx + r2, cy + r2], a0, a0 + 4.6, fill=deep, width=S)
    d.ellipse([cx - r3, cy - r3, cx + r3, cy + r3], outline=deep, width=S)
    for i in range(4):
        ang = math.pi / 4 + i * math.pi / 2
        x, y, r = cx + r2 * math.cos(ang), cy + r2 * math.sin(ang), 7 * S
        d.polygon([(x, y - r), (x + r, y), (x, y + r), (x - r, y)], fill=hi)
    # 中央月牙（模板抠出）
    mr = 40 * S
    mask = Image.new('L', (mr * 2 + 4, mr * 2 + 4), 0)
    md = ImageDraw.Draw(mask)
    md.ellipse([2, 2, 2 + mr * 2, 2 + mr * 2], fill=255)
    md.ellipse([2 + mr * 0.62, 2 - mr * 0.22, 2 + mr * 0.62 + mr * 2, 2 - mr * 0.22 + mr * 2], fill=0)
    im.paste(hi, (cx - mr - 2, cy - mr - 2), mask)
    d = ImageDraw.Draw(im)
    # 散落的星、底部的收尾线
    spots = [(.16, .13, 9), (.84, .10, 5), (.10, .50, 5), (.90, .52, 9), (.20, .84, 5), (.80, .88, 5), (.50, .07, 5), (.06, .28, 4), (.94, .72, 4), (.62, .93, 4)]
    for fx, fy, fr in spots:
        sparkle(d, fx * W, fy * H, fr * S, hi if fr > 6 else mid, S)
    oy = H - 96 * S
    d.line([(cx - 58 * S, oy), (cx + 58 * S, oy)], fill=deep, width=S)
    d.polygon([(cx, oy - 6 * S), (cx + 6 * S, oy), (cx, oy + 6 * S), (cx - 6 * S, oy)], fill=hi)
    return im.resize(size, Image.LANCZOS)


def save_web(key, image):
    image.save(WEB / (key + '.jpg'), quality=80, optimize=True, progressive=True)


def regenerate():
    """不联网：从本地原图重生成 78 张牌面，牌背用自制鎏金背，并给来源记录补“处理说明”。"""
    raws = sorted(RAW.glob('*.jpg'))
    assert len(raws) == 79, f'原图应有三十九对加牌背共 79 张，实际 {len(raws)} 张'
    for raw in raws:
        if raw.stem == 'back':
            save_web('back', draw_back())
        else:
            save_web(raw.stem, face(raw))
    with LOG.open(encoding='utf-8-sig', newline='') as f:
        rows = list(csv.DictReader(f))
        fields = list(rows[0])
    if '处理说明' not in fields:
        fields.append('处理说明')
    for r in rows:
        r['处理说明'] = BACK_NOTE if r['牌'] == 'back' else FACE_NOTE
    with LOG.open('w', encoding='utf-8-sig', newline='') as f:
        out = csv.DictWriter(f, fields)
        out.writeheader()
        out.writerows(rows)
    print('重新生成', len(raws), '张网页用图，记录已补“处理说明”。', flush=True)


def main():
    parser = argparse.ArgumentParser(description='塔罗图生成')
    parser.add_argument('--regen', action='store_true', help='不联网，用本地原图重新生成网页用图')
    args = parser.parse_args()
    for folder in (RAW, WEB):
        folder.mkdir(parents=True, exist_ok=True)
    if args.regen:
        return regenerate()
    query = {'action': 'query', 'format': 'json', 'generator': 'categorymembers', 'gcmtitle': CATEGORY, 'gcmlimit': 100, 'gcmtype': 'file',
             'prop': 'imageinfo', 'iiprop': 'url|size|sha1|user|timestamp|extmetadata', 'iiextmetadatafilter': 'License|LicenseShortName|Credit|Artist|DateTimeOriginal|Categories|ImageDescription'}
    pages = json.loads(fetch('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(query)))['query']['pages'].values()
    wanted = {card_id(p['title']): p for p in pages if card_id(p['title'])}
    print('找到', len(wanted), '张；没用上的：', [p['title'] for p in pages if not card_id(p['title'])], flush=True)
    assert len(wanted) == 79
    plain = lambda s: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', s)).strip()
    rows = []
    for key, p in sorted(wanted.items()):
        info = p['imageinfo'][0]
        meta = {k: plain(v['value']) for k, v in info['extmetadata'].items()}
        assert meta.get('License') == 'pd', (key, meta)
        raw = RAW / (key + '.jpg')
        if not raw.exists() or hashlib.sha1(raw.read_bytes()).hexdigest() != info['sha1']:
            data = fetch(info['url'].split('?')[0])
            assert hashlib.sha1(data).hexdigest() == info['sha1'], key
            raw.write_bytes(data)
            time.sleep(.6)
        save_web(key, draw_back() if key == 'back' else face(raw))
        rows.append([key, p['title'], info['descriptionurl'], meta.get('LicenseShortName'), meta.get('Categories'), meta.get('Artist', ''), meta.get('DateTimeOriginal'), meta.get('Credit'), info['user'], info['timestamp'],
                     f'{info["width"]}x{info["height"]}', info['sha1'], datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC'),
                     BACK_NOTE if key == 'back' else FACE_NOTE])
    with LOG.open('w', encoding='utf-8-sig', newline='') as f:
        out = csv.writer(f)
        out.writerow(['牌', 'Commons 文件名', '来源页', '授权', 'Commons 分类（含公版标记）', '作者', '原作年份', '扫描来源', '上传者', '上传时间', '原图尺寸', '原图 SHA1', '核对时间', '处理说明'])
        out.writerows(rows)
    print('完成', len(rows), '网页用图共', sum(x.stat().st_size for x in WEB.glob('*.jpg')) // 1024, 'KB', flush=True)


if __name__ == '__main__':
    main()
