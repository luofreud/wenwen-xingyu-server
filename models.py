"""大模型的管理：管理员在后台填地址、模型名和密钥，选主用和备用，看用量。

密钥不进数据库，单独放在数据文件夹的 ai-keys.json：Windows 上用系统的加密（换电脑、换用户就读不出来，要重新填）；
别的系统靠文件权限，只有运行程序的用户能读。接口从不把密钥送回网页，出错时也不留下密钥和用户的话。

默认的模型和罗导说星座的日常对话一样：智谱 glm-5.3-flashx。它要边写边收（不然久了会断线），思考用 low。
"""
import base64
import ctypes
import json
import math
import os
import re
import secrets
import sys
import threading
import time
import urllib.error
import urllib.request
from datetime import timedelta
from urllib.parse import urlsplit

import ask
from common import Err, text

SCHEMA = """
CREATE TABLE IF NOT EXISTS ai_models(id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL, model TEXT NOT NULL, tokens INTEGER NOT NULL, seconds INTEGER NOT NULL, price_in REAL NOT NULL, price_out REAL NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ai_use(day TEXT NOT NULL, model TEXT NOT NULL, ok INTEGER NOT NULL DEFAULT 0, bad INTEGER NOT NULL DEFAULT 0, tin INTEGER NOT NULL DEFAULT 0, tout INTEGER NOT NULL DEFAULT 0, ms INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day, model));
"""
PRESETS = [
    {'name': '智谱 GLM', 'say': '和罗导说星座的日常对话一样', 'url': 'https://open.bigmodel.cn/api/paas/v4', 'model': 'glm-5.3-flashx', 'tokens': 4096, 'seconds': 60},
    {'name': 'DeepSeek', 'say': '更快，适合当备用', 'url': 'https://api.deepseek.com', 'model': 'deepseek-flash', 'tokens': 1400, 'seconds': 30},
]
MOST_MODELS, KEEP_DAYS, AT_ONCE = 10, 90, 8
LIMITS = {'free': (0, 100, '免费用户每人每天'), 'member': (0, 500, '会员每人每天'), 'all': (0, 100000, '全站每天')}
ROUTES = [
    ('GET', '/api/admin/ai', 'admin', 'admin_ai'),
    ('POST', '/api/admin/ai/model', 'admin', 'admin_ai_save'),
    ('POST', '/api/admin/ai/delete', 'admin', 'admin_ai_delete'),
    ('POST', '/api/admin/ai/use', 'admin', 'admin_ai_use'),
    ('POST', '/api/admin/ai/limits', 'admin', 'admin_ai_limits'),
    ('POST', '/api/admin/ai/test', 'admin', 'admin_ai_test'),
    ('POST', '/api/admin/ai/names', 'admin', 'admin_ai_names'),
]


class ModelError(Exception):
    """message 是能给管理员看的话，里面没有密钥，也没有服务商的原话。"""


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *_):      # 不跟着跳转，免得把密钥带到别的网站
        return None


def dpapi(raw, back=False):
    class Blob(ctypes.Structure):
        _fields_ = [('size', ctypes.c_uint32), ('data', ctypes.POINTER(ctypes.c_ubyte))]
    buf = ctypes.create_string_buffer(raw, len(raw))
    src, out = Blob(len(raw), ctypes.cast(buf, ctypes.POINTER(ctypes.c_ubyte))), Blob()
    lib = ctypes.WinDLL('crypt32')
    fn = lib.CryptUnprotectData if back else lib.CryptProtectData
    fn.argtypes, fn.restype = [ctypes.POINTER(Blob), ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_uint32, ctypes.POINTER(Blob)], ctypes.c_int
    if not fn(ctypes.byref(src), None, None, None, None, 1, ctypes.byref(out)):
        raise OSError('dpapi')
    try:
        return ctypes.string_at(out.data, out.size)
    finally:
        free = ctypes.WinDLL('kernel32').LocalFree
        free.argtypes = [ctypes.c_void_p]
        free(out.data)


class Keys:
    def __init__(self, path):
        self.path = path

    def _all(self):
        try:
            return json.loads(self.path.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            return {}

    def get(self, model_id):
        kept = self._all().get(model_id, '')
        try:
            return dpapi(base64.b64decode(kept[6:]), True).decode() if kept.startswith('dpapi:') else kept[6:]
        except (OSError, ValueError, AttributeError):
            return ''

    def put(self, model_id, key):
        kept = self._all()
        kept.pop(model_id, None)
        if key:
            kept[model_id] = 'dpapi:' + base64.b64encode(dpapi(key.encode())).decode() if os.name == 'nt' else 'plain:' + key
        new = self.path.with_suffix('.new')
        new.unlink(missing_ok=True)
        with os.fdopen(os.open(new, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w', encoding='utf-8') as f:
            json.dump(kept, f)
        os.replace(new, self.path)


def clean_url(value):
    url = value.strip().rstrip('/')
    if url.endswith('/chat/completions'):
        url = url[:-len('/chat/completions')]
    try:
        p = urlsplit(url)
        p.port
    except ValueError:
        raise Err(400, '地址写得不对') from None
    if p.scheme != 'https' or not p.hostname or p.username or p.password or p.query or p.fragment:
        raise Err(400, '地址要以 https:// 开头，不能带账号、密码和问号后面的内容')
    return url


def explain(e):
    if isinstance(e, ModelError):
        return str(e)
    if isinstance(e, urllib.error.HTTPError):
        with e:
            body = e.read(4096).decode('utf-8', 'replace').lower()
        if e.code == 402 or any(w in body for w in ('insufficient', 'quota', '余额不足', '额度不足', '欠费')):
            return f'服务商账户的额度不够（{e.code}），请去服务商那里充值'
        return {400: '服务商不接受这次请求（400），多半是模型名不对', 401: '密钥不对或已经过期（401）', 403: '密钥没有权限用这个模型（403）', 404: '地址或模型名不对（404）', 429: '服务商说太忙，或超过了限制（429）'}.get(e.code, f'服务商出错了（{e.code}）')
    if isinstance(e, TimeoutError) or isinstance(getattr(e, 'reason', None), TimeoutError):
        return '等太久了，没有收到完整的回答'
    if isinstance(e, OSError):
        return '连不上，请检查地址和服务器的网络'
    return '收到的内容看不懂，请检查地址和模型名'


def talk(cfg, key, messages, send):
    """问一次模型，返回（回答，收了多少，写了多少）。边写边收，超过时间就停。"""
    body = {'model': cfg['model'], 'messages': messages, 'max_tokens': cfg['tokens'], 'stream': True}
    if cfg['model'].lower().startswith('glm-5'):      # 它的思考也占输出额度，而且不能关
        body.update(max_tokens=max(cfg['tokens'], 4096), reasoning_effort='low')
    elif urlsplit(cfg['url']).hostname == 'api.deepseek.com':
        body['thinking'] = {'type': 'disabled'}
    req = urllib.request.Request(cfg['url'] + '/chat/completions', json.dumps(body, ensure_ascii=False).encode(), {'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key})
    end, said, usage, reason = time.monotonic() + cfg['seconds'], '', {}, None
    with send(req, timeout=cfg['seconds']) as res:
        if 'event-stream' not in (res.headers.get('Content-Type') or '').lower():
            got = json.loads(res.read(2_000_000))
            said, usage, reason = got['choices'][0]['message'].get('content') or '', got.get('usage') or {}, got['choices'][0].get('finish_reason')
        else:
            done = False
            for line in res:
                if time.monotonic() > end:
                    raise TimeoutError
                line = line.decode('utf-8', 'replace').strip()
                if not line.startswith('data:'):
                    continue
                if line[5:].strip() == '[DONE]':
                    done = True
                    break
                part = json.loads(line[5:])
                if part.get('error'):
                    raise ModelError('服务商中途出错了')
                usage = part.get('usage') or usage
                for c in (part.get('choices') or [])[:1]:
                    said += (c.get('delta') or {}).get('content') or ''
                    if c.get('finish_reason'):
                        reason, done = c['finish_reason'], True
                if len(said) > 200000:
                    raise ModelError('回答太长了')
            if not done:
                raise ModelError('中途断线，没有收到完整的回答')
    said = re.sub(r'<(think(?:ing)?)>.*?(?:</\1>|$)', '', said, flags=re.I | re.S).strip()
    if reason == 'length':
        raise ModelError('没写完就到了输出上限，请把“最多输出”调大')
    if not said:
        raise ModelError('模型没有给出回答')
    count = lambda k: usage[k] if isinstance(usage.get(k), int) else 0
    return said, count('prompt_tokens'), count('completion_tokens')


class Models:
    def ai_start(self, folder, mock_ai):
        self.ai_keys, self.ai_gate = Keys(folder / 'ai-keys.json'), threading.BoundedSemaphore(AT_ONCE)
        self.ai_send = urllib.request.build_opener(NoRedirect).open
        self.mock_ok = (os.environ.get('ZHANBU_MOCK_AI', '1') != '0') if mock_ai is None else bool(mock_ai)
        self.ai_load()

    def ai_load(self):
        """后台选过就听后台的，没选过才看启动时的设置。选了真模型却用不了时关掉，不拿模拟的顶替。"""
        use = json.loads(self.setting('ai_use', 'null'))
        if not use:
            self.ai, self.ai_mode = ask.from_env()
            if not self.ai and self.mock_ok:
                self.ai, self.ai_mode = ask.mock, 'mock'
            return
        self.ai, self.ai_mode = None, ''
        if use['mode'] == 'live' and self.ai_line(use):
            self.ai, self.ai_mode = self.ai_live, 'live'
        elif use['mode'] == 'mock' and self.mock_ok:
            self.ai, self.ai_mode = ask.mock, 'mock'

    def ai_line(self, use):
        """主用和备用里，能用的（有密钥的）按顺序排好。"""
        rows = [self.one('SELECT * FROM ai_models WHERE id=?', use.get(k) or '') for k in ('main', 'backup')]
        return [(dict(r), key) for r in rows if r and (key := self.ai_keys.get(r['id']))]

    def ai_who(self):
        """回答是哪家写的，给用户看。"""
        if self.ai_mode != 'live':
            return ''
        use = json.loads(self.setting('ai_use', 'null'))
        return '、'.join(dict.fromkeys(r['name'] for r, _ in self.ai_line(use))) if use else 'AI 服务商'

    def ai_limit(self, kind):
        kept = json.loads(self.setting('ai_limits', '{}'))
        return kept.get(kind, {'free': ask.FREE_ASKS, 'member': ask.MEMBER_ASKS, 'all': ask.ALL_ASKS}[kind])

    def ai_call(self, cfg, key, messages):
        """问一个模型，顺便记用量。不能拿着锁调用。"""
        began, got = time.monotonic(), None
        try:
            got = talk(cfg, key, messages, self.ai_send)
            return got[0]
        finally:
            ms = int((time.monotonic() - began) * 1000)
            with self.lock, self.db:
                day = self.today()
                self.db.execute('DELETE FROM ai_use WHERE day<?', ((day - timedelta(days=KEEP_DAYS)).isoformat(),))
                self.db.execute('''INSERT INTO ai_use VALUES(?,?,?,?,?,?,?) ON CONFLICT(day,model) DO UPDATE SET ok=ok+excluded.ok, bad=bad+excluded.bad,
                    tin=tin+excluded.tin, tout=tout+excluded.tout, ms=ms+excluded.ms''', (day.isoformat(), cfg['id'], int(bool(got)), int(not got), got[1] if got else 0, got[2] if got else 0, ms if got else 0))

    def ai_live(self, job):
        with self.lock:
            line = self.ai_line(json.loads(self.setting('ai_use', '{}')))
        if not self.ai_gate.acquire(timeout=10):
            raise ModelError('同时问的人太多')
        try:
            for i, (cfg, key) in enumerate(line):
                try:
                    return self.ai_call(cfg, key, job['messages'])
                except Exception as e:
                    print('AI 模型出错：' + explain(e), file=sys.stderr)
            raise ModelError('主用和备用都没有答上来')
        finally:
            self.ai_gate.release()

    # ---------- 后台 ----------
    def admin_ai(self, *_):
        use = json.loads(self.setting('ai_use', 'null'))
        rows, since = self.all('SELECT * FROM ai_models ORDER BY created'), (self.today() - timedelta(days=29)).isoformat()
        used = self.all('SELECT model, sum(ok) ok, sum(bad) bad, sum(tin) tin, sum(tout) tout, sum(ms) ms, sum(CASE WHEN day=? THEN ok+bad ELSE 0 END) today FROM ai_use WHERE day>=? GROUP BY model', self.today().isoformat(), since)
        by = {r['id']: r for r in rows}
        return {'mode': self.ai_mode, 'picked': use, 'mockOk': self.mock_ok, 'fromStart': not use and self.ai_mode == 'live', 'presets': PRESETS, 'most': MOST_MODELS,
                'models': [{**{k: r[k] for k in ('id', 'name', 'url', 'model', 'tokens', 'seconds')}, 'priceIn': r['price_in'], 'priceOut': r['price_out'], 'hasKey': bool(self.ai_keys.get(r['id']))} for r in rows],
                'limits': [{'key': k, 'name': v[2], 'most': v[1], 'n': self.ai_limit(k)} for k, v in LIMITS.items()],
                'today': self.one('SELECT coalesce(sum(n),0) n FROM asks WHERE day=?', self.today().isoformat())['n'],
                'used': [{'name': by[u['model']]['name'] if u['model'] in by else '已删除的模型', 'today': u['today'], 'ok': u['ok'], 'bad': u['bad'], 'tin': u['tin'], 'tout': u['tout'], 'seconds': round(u['ms'] / u['ok'] / 1000, 1) if u['ok'] else None,
                          'yuan': round((u['tin'] * by[u['model']]['price_in'] + u['tout'] * by[u['model']]['price_out']) / 1e6, 2) if u['model'] in by and (by[u['model']]['price_in'] or by[u['model']]['price_out']) else None} for u in used]}

    def ai_row(self, data):
        row = self.one('SELECT * FROM ai_models WHERE id=?', data['id'] if isinstance(data.get('id'), str) else '')
        if not row:
            raise Err(404, '没有这个模型')
        return row

    def admin_ai_save(self, _, data):
        old = self.ai_row(data) if data.get('id') else None
        name, model, url = text(data, 'name', '名称', 20), text(data, 'model', '模型名', 120), clean_url(text(data, 'url', '地址', 200))
        key = text(data, 'key', '密钥', 500, 0)
        if re.search(r'[^\x21-\x7e]', key):
            raise Err(400, '密钥里有空格或中文，请重新复制')
        whole = lambda k, a, b, label: data[k] if type(data.get(k)) is int and a <= data[k] <= b else self.ai_wrong(f'{label}要填 {a} 到 {b} 之间的整数')
        price = lambda k: float(data[k]) if type(data.get(k)) in (int, float) and math.isfinite(data[k]) and 0 <= data[k] <= 10000 else self.ai_wrong('单价要填 0 到 10000 之间的数')
        values = name, url, model, whole('tokens', 200, 32000, '最多输出'), whole('seconds', 5, 120, '最多等几秒'), price('priceIn'), price('priceOut')
        if old and not key and old['url'] != url:
            raise Err(400, '换了地址，要重新填一次密钥')
        if old:
            model_id = old['id']
            self.db.execute('UPDATE ai_models SET name=?, url=?, model=?, tokens=?, seconds=?, price_in=?, price_out=? WHERE id=?', (*values, model_id))
        else:
            if not key:
                raise Err(400, '请填写密钥')
            if self.one('SELECT count(*) n FROM ai_models')['n'] >= MOST_MODELS:
                raise Err(400, f'最多存 {MOST_MODELS} 个模型')
            model_id = secrets.token_hex(8)
            self.db.execute('INSERT INTO ai_models VALUES(?,?,?,?,?,?,?,?,?)', (model_id, *values, self.now()))
        if key:
            self.ai_keys.put(model_id, key)
        self.ai_load()
        self.did = name + ('，换了密钥' if key and old else '')
        return {'id': model_id}

    def ai_wrong(self, message):
        raise Err(400, message)

    def admin_ai_delete(self, _, data):
        row = self.ai_row(data)
        use = json.loads(self.setting('ai_use', 'null')) or {}
        if use.get('mode') == 'live' and row['id'] in (use.get('main'), use.get('backup')):
            raise Err(400, '这个模型正在用，请先换成别的')
        self.db.execute('DELETE FROM ai_models WHERE id=?', (row['id'],))
        self.ai_keys.put(row['id'], '')
        self.did = row['name']

    def admin_ai_use(self, _, data):
        mode, main, backup = data.get('mode'), data.get('main') or '', data.get('backup') or ''
        if mode not in ('off', 'mock', 'live') or not isinstance(main, str) or not isinstance(backup, str):
            raise Err(400, '请求格式不对')
        if mode == 'mock' and not self.mock_ok:
            raise Err(400, '这里启动时关掉了模拟的 AI')
        if mode == 'live':
            for one, label in ((main, '主用'), (backup, '备用')):
                if (one or label == '主用') and not (self.one('SELECT 1 FROM ai_models WHERE id=?', one) and self.ai_keys.get(one)):
                    raise Err(400, f'{label}模型还没有填好密钥')
            if main == backup:
                raise Err(400, '主用和备用不能是同一个')
        self.put('ai_use', json.dumps({'mode': mode, 'main': main, 'backup': backup}))
        self.ai_load()
        self.did = {'off': '关掉', 'mock': '模拟的 AI', 'live': '真模型：' + self.ai_who()}[mode]

    def admin_ai_limits(self, _, data):
        for k, (least, most, label) in LIMITS.items():
            if type(data.get(k)) is not int or not least <= data[k] <= most:
                raise Err(400, f'{label}要填 {least} 到 {most} 之间的整数')
        self.put('ai_limits', json.dumps({k: data[k] for k in LIMITS}))
        self.did = '、'.join(f'{v[2]} {data[k]} 次' for k, v in LIMITS.items())

    def ai_ready(self, data):
        self.limit('ai admin', 30)
        row = self.ai_row(data)
        key = self.ai_keys.get(row['id'])
        if not key:
            raise Err(400, '还没有密钥，或换了电脑读不出来，请重新填')
        return dict(row), key

    def admin_ai_test(self, _, data):
        """拿一份假的塔罗结果真的问一次，走和用户一样的核对。"""
        cfg, key = self.ai_ready(data)
        self.did = cfg['name']

        def work():
            items = ask.number([('现状：星星', '心里还有盼头，只是走得慢一点。')])
            began = time.monotonic()
            try:
                raw = self.ai_call(cfg, key, ask.messages('塔罗单张', items, '', '为什么这么说？', []))
            except Exception as e:
                return {'ok': False, 'say': explain(e)}
            good = ask.checked(raw, items, '')
            seconds = round(time.monotonic() - began, 1)
            return {'ok': bool(good), 'seconds': seconds, 'say': good['text'] if good else '连得上，但这次的回答没有通过核对。可以再测一次；一直这样就换个模型。'}
        return work

    def admin_ai_names(self, _, data):
        cfg, key = self.ai_ready(data)
        self.did = cfg['name']

        def work():
            try:
                with self.ai_send(urllib.request.Request(cfg['url'] + '/models', headers={'Authorization': 'Bearer ' + key}), timeout=20) as res:
                    names = sorted({x['id'] for x in json.loads(res.read(2_000_000))['data'] if isinstance(x.get('id'), str) and len(x['id']) <= 120})
            except Exception as e:
                raise Err(502, '没有取到模型列表：' + explain(e)) from None
            return {'names': names[:200]}
        return work
