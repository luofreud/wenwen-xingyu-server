"""问问星座的业务逻辑：账号、工具、存档、订阅、后台。

接口都登记在 ROUTES 里。工具不用登录就能用，结果不自动保存，用户点了“存下来”才存。
每份结果的要点（facts）带一个签名（seal），保存时核对，所以存进来的一定是真的算出来或抽出来的。
"""
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import sys
import threading
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import ask
import astro
import bazi
import book
import draw
import duo
import jyotish
import liuyao
import luck
import skyway
import manage
import many
import models
import pair
import plaza
import qimen
import social
import walk_story
import wallet
import yearly
import yishu
import ziwei
from common import CARE, HURT, Err, text

BEIJING = timezone(timedelta(hours=8))
SESSION_SECONDS = 30 * 86400
FREE_RECORDS = 20
VISIT_DAYS = 90        # 回访统计只留这么多天
MEET_DAYS = 90         # 老师预约最多留这么多天
MEET_TIMES = ('工作日白天', '工作日晚上', '周末白天', '周末晚上')
MEET_KINDS = {'wechat': ('微信号', r'[A-Za-z0-9_-]{5,30}'), 'phone': ('手机号', r'1\d{10}')}
MEET_STATUS = ('new', 'talking', 'done', 'off')      # 等联系、已联系、聊过了、没约成。后两种会马上清掉联系方式和说明
YEAR_FEN = 990         # 一份年运多少分，试验价
PLANS = {'month': ('一个月', 31, 2990), 'year': ('一年', 366, 19900)}   # 名称、天数、价格（分）。试验价
TOOLS = [  # 键、名称、一句话、分类
    ('natal', '本命星盘', '出生那一刻，天上的星在哪里', '认识自己'),
    ('bigthree', '日月升', '太阳、月亮、上升，三句话看个大概', '认识自己'),
    ('bazi', '八字排盘', '四柱、十神和五行，一张表看清', '认识自己'),
    ('ziwei', '紫微斗数', '十二宫，十四颗主星', '认识自己'),
    ('jyotish', '印度占星', '你的月亮，住在哪个星宿', '认识自己'),
    ('pair', '合盘', '两个人的星放在一起，看怎么相处', '你和 TA'),
    ('tarot1', '塔罗单张', '抽一张牌，换个角度想', '有件事想不通'),
    ('tarot3', '塔罗三张', '现状、阻碍、下一步', '有件事想不通'),
    ('dice', '占星骰子', '三颗骰子，拼成一句话', '有件事想不通'),
    ('liuyao', '六爻', '三枚铜钱掷六次，得出一卦', '有件事想不通'),
    ('meihua', '梅花易数', '摘三朵梅花，看一幅画', '有件事想不通'),
    ('qimen', '奇门遁甲', '把这一刻，转成一张盘', '有件事想不通'),
    ('xiaoliu', '小六壬', '六盏灯，停在哪一盏', '今天'),
    ('daily', '每日提示', '每天一件小事', '今天'),
]
TOOL = {t[0]: t for t in TOOLS}
TOOL['many'] = ('many', '一问多占', '一个问题，三种说法放在一起看', '')      # 由三件工具拼成，不算进 14 件里

SCHEMA = """
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, nick TEXT NOT NULL, pw TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin')), created INTEGER NOT NULL, birth TEXT, member_until INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, tool TEXT NOT NULL, facts TEXT NOT NULL,
  question TEXT NOT NULL, note TEXT NOT NULL, review_date TEXT, review TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS records_user ON records(user_id, created);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, plan TEXT NOT NULL, fen INTEGER NOT NULL, mock INTEGER NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS years(id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, year INTEGER NOT NULL, birth TEXT NOT NULL, mock INTEGER NOT NULL, created INTEGER NOT NULL, UNIQUE(user_id, year, birth));
CREATE TABLE IF NOT EXISTS books(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, data TEXT NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS asks(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(user_id, day));
CREATE TABLE IF NOT EXISTS visitors(id TEXT PRIMARY KEY, first_day TEXT NOT NULL, last_day TEXT NOT NULL, first_tool TEXT, skip INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS visits(visitor TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE, day TEXT NOT NULL, uses INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(visitor, day));
CREATE TABLE IF NOT EXISTS meets(id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, tool TEXT NOT NULL, kind TEXT NOT NULL, contact TEXT NOT NULL,
  times TEXT NOT NULL, about TEXT NOT NULL, question TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS counts(day TEXT NOT NULL, what TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(day, what));
"""


def hash_password(password, salt=None):
    salt = salt or secrets.token_hex(16)
    return salt + ':' + hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1).hex()


def password_ok(password, stored):
    return hmac.compare_digest(hash_password(password, stored.split(':')[0]), stored)


def hashed(token):
    return hashlib.sha256(token.encode()).hexdigest()


def pack(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'))


NOBODY = hash_password('nobody')   # 账号不存在时也算一遍，免得从快慢看出账号有没有注册


class App(plaza.Plaza, wallet.Wallet, duo.Duo, social.Social, manage.Manage, models.Models, walk_story.Walks):
    def __init__(self, folder, now=time.time, mock_pay=None, mock_ai=None, plaza_on=True, agora=('', '')):
        self.plaza, self.agora = plaza_on, agora      # agora：声网 App ID 和证书，空着就没有声音
        self.clock, self.lock, self.hits = now, threading.RLock(), {}
        self.mock_pay = (os.environ.get('ZHANBU_MOCK_PAY', '1') != '0') if mock_pay is None else bool(mock_pay)
        folder = Path(folder)
        folder.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(folder / 'zhanbu.sqlite3', check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.db.execute('PRAGMA journal_mode=WAL')
        self.db.execute('PRAGMA foreign_keys=ON')
        self.db.executescript(SCHEMA + plaza.SCHEMA + wallet.SCHEMA + duo.SCHEMA + social.SCHEMA + manage.SCHEMA + models.SCHEMA + walk_story.SCHEMA)
        plaza.upgrade(self.db)
        social.upgrade(self.db)
        manage.upgrade(self.db)
        self.first_login = folder / 'admin-first-login.txt'
        with self.db:
            self.db.execute("INSERT OR IGNORE INTO meta VALUES('seal',?)", (secrets.token_hex(32),))
            if not self.one("SELECT 1 FROM users WHERE role='admin'"):
                password = secrets.token_urlsafe(9)
                self.add_user('admin', '管理员', password, 'admin')
                self.first_login.write_text(f'账号：admin\n初始密码：{password}\n登录后请在“我的”里改密码，再删掉这个文件。\n', encoding='utf-8')
        self.key = bytes.fromhex(self.one("SELECT value FROM meta WHERE key='seal'")['value'])
        self.did = ''      # 后台这次改了什么，写进操作记录
        self.ai_start(folder, mock_ai)

    # ---------- 小工具 ----------
    def now(self):
        return int(self.clock())

    def today(self):
        return datetime.fromtimestamp(self.now(), BEIJING).date()

    def hour(self):
        return datetime.fromtimestamp(self.now(), BEIJING).hour

    def day_of(self, seconds):
        return datetime.fromtimestamp(seconds, BEIJING).date().isoformat()

    def clock_of(self, seconds):
        return datetime.fromtimestamp(seconds, BEIJING).strftime('%Y-%m-%d %H:%M')

    def same(self, secret, stored):
        return password_ok(secret, stored or NOBODY)

    scramble, hash_token = staticmethod(hash_password), staticmethod(hashed)

    def tool_keys(self):
        return list(TOOL)

    def one(self, sql, *args):
        return self.db.execute(sql, args).fetchone()

    def all(self, sql, *args):
        return self.db.execute(sql, args).fetchall()

    def add_user(self, name, nick, password, role='user'):
        return self.db.execute('INSERT INTO users(name,nick,pw,role,created) VALUES(?,?,?,?,?)', (name, nick, hash_password(password), role, self.now())).lastrowid

    def limit(self, key, most, seconds=600):
        now = self.now()
        window = max(seconds, 600)
        if len(self.hits) > 5000:
            self.hits = {k: v for k, v in self.hits.items() if v and v[1] and v[1][-1] > now - max(v[0], window)}
        entry = self.hits.get(key)
        seen = entry[1] if isinstance(entry, tuple) else (entry or [])
        recent = [t for t in seen if t > now - seconds]
        if len(recent) >= most:
            raise Err(429, '操作太频繁，请过几分钟再来')
        prev_win = entry[0] if isinstance(entry, tuple) else seconds
        self.hits[key] = (max(prev_win, seconds), recent + [now])

    def count(self, what):
        self.db.execute('INSERT INTO counts VALUES(?,?,1) ON CONFLICT(day,what) DO UPDATE SET n=n+1', (self.today().isoformat(), what))

    def seal(self, tool, facts):
        return hmac.new(self.key, f'{tool}|{pack(facts)}'.encode(), 'sha256').hexdigest()

    def good_seal(self, tool, facts, seal):
        return hmac.compare_digest(self.seal(tool, facts).encode(), seal.encode())

    def new_session(self, user_id):
        token = secrets.token_urlsafe(32)
        self.db.execute('DELETE FROM sessions WHERE expires<?', (self.now(),))
        self.db.execute('INSERT INTO sessions VALUES(?,?,?)', (hashed(token), user_id, self.now() + SESSION_SECONDS))
        self.db.execute(
            'DELETE FROM sessions WHERE user_id=? AND token NOT IN '
            '(SELECT token FROM sessions WHERE user_id=? ORDER BY expires DESC, rowid DESC LIMIT 10)',
            (user_id, user_id),
        )
        return token

    def who(self, token):
        return token and self.one('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>? AND u.blocked=0', hashed(token), self.now())

    def member(self, user):
        return bool(user) and user['member_until'] > self.now()

    # ---------- 请求入口 ----------
    def handle(self, method, path, data, token, ip):
        """返回（状态码，内容，新的登录凭证）。登录凭证为 None 表示不变，空字符串表示退出。"""
        for want, pattern, role, name in ROUTES:
            found = want == method and re.fullmatch(pattern, path)
            if not found:
                continue
            try:
                with self.lock, self.db:
                    user = self.who(token)
                    if role and not user:
                        raise Err(401, '请先登录')
                    if role == 'admin' and user['role'] != 'admin':
                        raise Err(403, '这个账号不能做这件事')
                    if role == 'member' and not self.member(user):
                        raise Err(402, '这是会员内容')
                    self.ip, self.token, self.cookie, self.did = ip, token, None, ''
                    result = getattr(self, name)(user, data, *found.groups())
                    if role == 'admin' and want == 'POST':
                        self.logged(user, name)
                    cookie = self.cookie
                if callable(result):   # 星盘计算比较慢，放到锁外面做，不挡别人
                    result = result()
                return 200, result if result is not None else {'ok': True}, cookie
            except Err as e:
                self._plaza_sweep = None
                self._plaza_rep_sweep = -999999
                return e.status, {'error': e.message}, None
        return 404, {'error': '不存在'}, None

    # ---------- 账号 ----------
    def register(self, _, data):
        if self.setting('signup', '1') != '1':
            raise Err(403, '现在暂停注册，请过些天再来')
        name = text(data, 'name', '账号', 20)
        if not re.fullmatch(r'[A-Za-z0-9_]{4,20}', name):
            raise Err(400, '账号用 4 到 20 位字母、数字或下划线，手机号也可以')
        nick, password = self.new_nick(data), self.new_password(data)
        self.strong(password, name)
        if data.get('adult') is not True:
            raise Err(400, '请确认你已满 18 岁')
        self.limit('register ' + self.ip, 10)
        if self.one('SELECT 1 FROM users WHERE name=?', name):
            raise Err(409, '这个账号已经有人用了')
        user_id = self.add_user(name, nick, password)
        self.cookie = self.new_session(user_id)
        self.count('注册')
        return {'code': self.fresh_code(user_id)}

    def new_nick(self, data):
        nick = text(data, 'nick', '称呼', 12)
        if re.search('官方|管理员|客服', nick):
            raise Err(400, '称呼里不能有“官方”“管理员”“客服”，免得别人认错')
        return nick

    def new_password(self, data):
        password = data.get('password')
        if not isinstance(password, str) or not 8 <= len(password) <= 64:
            raise Err(400, '密码要 8 到 64 位')
        return password

    def login(self, _, data):
        name, password = text(data, 'name', '账号', 20), data.get('password')
        self.limit('login ' + self.ip, 50)
        self.limit(f'login {self.ip} {name.lower()}', 10)
        user = self.one('SELECT * FROM users WHERE name=?', name)
        good = password_ok(password if isinstance(password, str) else '', user['pw'] if user else NOBODY)
        if not (user and good):
            raise Err(403, '账号或密码不对')
        if user['blocked']:
            raise Err(403, '这个账号已停用')
        self.cookie = self.new_session(user['id'])

    def logout(self, user, _):
        if user:
            self.db.execute('DELETE FROM sessions WHERE token=?', (hashed(self.token),))
        self.cookie = ''

    def me(self, user, _):
        out = {'user': None, 'signup': self.setting('signup', '1') == '1', 'freeRecords': FREE_RECORDS, 'mockPay': self.mock_pay, 'meet': self.meet_open(), 'plaza': {'voice': all(self.agora)} if self.plaza else None, 'year': {'year': yearly.YEAR, 'fen': YEAR_FEN}, 'plans': [{'key': k, 'name': v[0], 'fen': v[2]} for k, v in PLANS.items()],
               'topics': [{'key': k, 'name': v[0]} for k, v in qimen.TOPIC.items()], 'tools': [dict(zip(('key', 'name', 'say', 'group'), t)) for t in TOOLS]}
        if self.plaza:
            out['boards'] = [{'key': k, 'name': n, 'say': s} for k, n, s in social.BOARDS]
        if self.plaza and self.mock_pay:
            out['talk'] = {'price': wallet.PRICE, 'freeSeconds': wallet.FREE_SECONDS}
        if self.ai:
            out['ai'] = {'mode': self.ai_mode, 'who': self.ai_who(), 'free': self.ai_limit('free'), 'member': self.ai_limit('member'), 'me': ask.ME, 'thing': ask.THING, 'left': self.asks_left(user) if user else 0,
                         'walks': {'left': self.walks_left(user) if user else 0, 'most': walk_story.MOST['go']}}
        if user:
            if user['last_day'] != self.today().isoformat():
                self.db.execute('UPDATE users SET last_day=? WHERE id=?', (self.today().isoformat(), user['id']))
            out['user'] = {'name': user['name'], 'hasCode': bool(user['code']), 'firstLogin': user['role'] == 'admin' and self.first_login.exists(), 'nick': user['nick'], 'role': user['role'], 'member': self.member(user), 'birth': json.loads(user['birth']) if user['birth'] else None,
                           'until': datetime.fromtimestamp(user['member_until'], BEIJING).date().isoformat() if self.member(user) else None}
        return out

    def rename(self, user, data):
        self.db.execute('UPDATE users SET nick=? WHERE id=?', (text(data, 'nick', '称呼', 12) if user['role'] == 'admin' else self.new_nick(data), user['id']))

    def check_password(self, user, data, key):
        self.limit(f'password {user["id"]}', 10)
        old = data.get(key)
        if not password_ok(old if isinstance(old, str) else '', user['pw']):
            raise Err(403, '原来的密码不对' if key == 'old' else '密码不对')

    def change_password(self, user, data):
        self.check_password(user, data, 'old')
        password = self.new_password(data)
        self.strong(password, user['name'])
        self.set_password(user['id'], password)
        if user['role'] == 'admin':
            self.first_login.unlink(missing_ok=True)
        self.cookie = self.new_session(user['id'])

    def set_password(self, user_id, password):
        self.db.execute('UPDATE users SET pw=? WHERE id=?', (hash_password(password), user_id))
        self.db.execute('DELETE FROM sessions WHERE user_id=?', (user_id,))

    def close_account(self, user, data):
        self.check_password(user, data, 'password')
        if user['role'] == 'admin':
            raise Err(400, '管理员账号不能注销')
        self.talk_bill(plaza.MIC_MAX)      # 老师注销会连房间一起删，先把麦上的人算清
        self.db.execute('DELETE FROM users WHERE id=?', (user['id'],))
        self.cookie = ''

    def birth_of(self, data):
        try:
            return astro.clean_birth(data, self.today())
        except ValueError as e:
            raise Err(400, str(e)) from None

    def save_birth(self, user, data):
        birth = None if data.get('clear') is True else pack(self.birth_of(data))
        self.db.execute('UPDATE users SET birth=? WHERE id=?', (birth, user['id']))

    # ---------- 工具 ----------
    def cities(self, *_):
        return {'cities': [[k, v[0]] for k, v in astro.CITIES.items()]}

    def home(self, user, _):
        due = self.all("SELECT * FROM records WHERE user_id=? AND review_date<=? AND review='' ORDER BY review_date LIMIT 5", user['id'], self.today().isoformat()) if user else []
        fresh = self.duo_fresh(user) if user else []
        hour, today = datetime.fromtimestamp(self.now(), BEIJING).strftime('%Y-%m-%dT%H:00'), self.today().isoformat()
        return lambda: {'today': today, 'sky': astro.sky_now(hour), 'due': [self.brief(r) for r in due], 'duos': fresh}

    def sky_chart(self, _, data):
        when = str(data.get('when') or datetime.fromtimestamp(self.now(), BEIJING).strftime('%Y-%m-%dT%H:%M')).strip()
        city = str(data.get('city') or '北京').strip()
        if not re.fullmatch(r'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}', when):
            raise Err(400, '时间格式不对，请用 YYYY-MM-DDTHH:MM')
        try:
            datetime.fromisoformat(when)
        except ValueError:
            raise Err(400, '时间格式不对') from None
        return lambda: astro.sky_chart(when, city)

    def luck(self, user, data):
        """今日运势。登录并存过生日的人，看按自己星盘算的；指定了星座就看星座的。"""
        want, today = str(data.get('sign', '')), self.today()
        birth = json.loads(user['birth']) if user and user['birth'] else None
        if want and not (want.isdigit() and len(want) < 3 and int(want) < 12):
            raise Err(400, '没有这个星座')

        def work():
            return {'signs': [[n + '座', luck.DATES[i]] for i, n in enumerate(astro.SIGNS)], 'luck': luck.luck(int(want), today) if want else luck.mine(birth, today) if birth else None}
        return work

    def luck_mine(self, user, data):
        """没登录或这次换了一份资料：只拿来算一次，不保存。"""
        self.limit('run ' + self.ip, 120)
        birth, today = self.birth_of(data), self.today()
        return lambda: {'luck': luck.mine(birth, today)}

    def sky_way(self, user, data):
        """首页推运动画：从出生那天走到今天。只算一次，不保存。"""
        self.limit('run ' + self.ip, 120)
        birth, today = self.birth_of(data), self.today()
        return lambda: skyway.way(birth, today)

    def temper(self, user, data):
        """人生预演：看一个人平时的脾气。只算一次，不保存。"""
        self.limit('run ' + self.ip, 120)
        birth = self.birth_of(data)
        return lambda: skyway.temper(birth)

    def run(self, user, data, tool):
        self.limit('run ' + self.ip, 120)
        question = text(data, 'question', '你想问的事', 100, 0)
        if tool in ('natal', 'bigthree', 'bazi', 'ziwei', 'jyotish'):
            facts = birth = self.birth_of(data)
            if tool == 'ziwei' and not birth['time']:
                raise Err(400, '紫微斗数一定要有出生时间才能排')
            if tool == 'jyotish':
                facts = {'birth': birth, 'today': self.today().isoformat()}
            if user and data.get('remember') is True:
                self.db.execute('UPDATE users SET birth=? WHERE id=?', (pack(birth), user['id']))
        elif tool == 'pair':
            try:
                facts = pair.clean(data, self.today())
            except ValueError as e:
                raise Err(400, str(e)) from None
            if user and data.get('remember') is True:      # 只记自己的，不记对方的
                self.db.execute('UPDATE users SET birth=? WHERE id=?', (pack(facts['me']), user['id']))
        elif tool == 'meihua':
            try:
                facts = yishu.new_meihua(data.get('numbers'))
            except ValueError as e:
                raise Err(400, str(e)) from None
        elif tool == 'qimen':
            if data.get('topic') not in qimen.TOPIC:
                raise Err(400, '请选一件你想看的事')
            facts = qimen.new_qimen(data['topic'], datetime.fromtimestamp(self.now(), BEIJING))
        elif tool == 'xiaoliu':
            facts = yishu.new_xiaoliu(datetime.fromtimestamp(self.now(), BEIJING))
        elif tool == 'liuyao':
            facts = liuyao.new_liuyao(datetime.fromtimestamp(self.now(), BEIJING))
        elif tool == 'daily':
            seed = f'u{user["id"]}' if user else text(data, 'seed', '设备编号', 40)
            facts = draw.new_daily(seed, self.today().isoformat())
        elif tool == 'many':
            text(data, 'question', '你想问的事', 100)
            facts = many.new_many()
        elif tool == 'dice':
            facts = draw.new_dice()
        else:
            try:
                facts = draw.new_tarot(3 if tool == 'tarot3' else 1, data.get('picks'))
            except ValueError as e:
                raise Err(400, str(e)) from None
        self.count(TOOL[tool][1])
        care = CARE if HURT.search(question) else ''
        return lambda: {'tool': tool, 'facts': facts, 'seal': self.seal(tool, facts), 'view': show(tool, facts), 'question': question, 'care': care}

    # ---------- 存档 ----------
    def brief(self, r):
        return {'id': r['id'], 'tool': r['tool'], 'name': TOOL[r['tool']][1], 'question': r['question'], 'note': r['note'], 'reviewDate': r['review_date'], 'review': r['review'], 'created': r['created'],
                'due': bool(r['review_date'] and not r['review'] and r['review_date'] <= self.today().isoformat())}

    def sealed(self, data):
        tool, facts, seal = data.get('tool'), data.get('facts'), data.get('seal')
        if tool not in TOOL or not isinstance(facts, dict) or not isinstance(seal, str) or not hmac.compare_digest(self.seal(tool, facts).encode(), seal.encode()):
            raise Err(400, '这份结果已经失效，请重新做一次')
        return tool, facts

    def save(self, user, data):
        tool, facts = self.sealed(data)
        question, note, review = text(data, 'question', '你想问的事', 100, 0), text(data, 'note', '你的想法', 500, 0), self.review_day(data)
        if not self.member(user) and self.one('SELECT count(*) n FROM records WHERE user_id=?', user['id'])['n'] >= FREE_RECORDS:
            raise Err(402, f'免费账号可以存 {FREE_RECORDS} 条。删掉几条旧的，或者开通会员')
        record_id = secrets.token_hex(12)
        self.db.execute('INSERT INTO records(id,user_id,tool,facts,question,note,review_date,created) VALUES(?,?,?,?,?,?,?,?)', (record_id, user['id'], tool, pack(facts), question, note, review, self.now()))
        self.count('存档')
        return {'id': record_id}

    def review_day(self, data, old=None):
        value = data.get('reviewDate')
        if not value:
            return None
        try:
            day = date.fromisoformat(str(value))
        except ValueError:
            raise Err(400, '请核对回头看的日子') from None
        if day.isoformat() != old and not self.today() < day <= self.today() + timedelta(days=366):
            raise Err(400, '回头看的日子要在明天到一年之内')
        return day.isoformat()

    def mine(self, user, record_id):
        row = self.one('SELECT * FROM records WHERE id=? AND user_id=?', record_id, user['id'])
        if not row:
            raise Err(404, '没有找到这条记录')
        return row

    def records(self, user, data):
        where = ['user_id=?']
        args = [user['id']]
        tool = data.get('tool', '')
        if isinstance(tool, str) and tool in TOOL:
            where.append('tool=?')
            args.append(tool)
        q = data.get('q', '').strip() if isinstance(data.get('q'), str) else ''
        if q:
            like = '%' + q.replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_') + '%'
            where.append("(question LIKE ? ESCAPE '\\' OR note LIKE ? ESCAPE '\\' OR review LIKE ? ESCAPE '\\')")
            args.extend([like, like, like])
        try:
            offset = max(0, int(data.get('offset', 0)))
        except (TypeError, ValueError):
            offset = 0
        try:
            limit = min(100, max(1, int(data.get('limit', 50))))
        except (TypeError, ValueError):
            limit = 50
        cond = ' AND '.join(where)
        total = self.one(f'SELECT count(*) n FROM records WHERE {cond}', *args)['n']
        rows = self.all(f'SELECT * FROM records WHERE {cond} ORDER BY created DESC, rowid DESC LIMIT ? OFFSET ?', *args, limit, offset)
        return {'records': [self.brief(r) for r in rows], 'total': total, 'offset': offset, 'limit': limit, 'hasMore': offset + len(rows) < total}

    def record(self, user, _, record_id):
        r = self.mine(user, record_id)
        out, tool, facts = self.brief(r), r['tool'], json.loads(r['facts'])
        return lambda: {**out, 'view': show(tool, facts)}

    def edit_record(self, user, data, record_id):
        r = self.mine(user, record_id)
        self.db.execute('UPDATE records SET note=?,review_date=?,review=? WHERE id=?',
                        (text(data, 'note', '你的想法', 500, 0), self.review_day(data, r['review_date']), text(data, 'review', '后来怎么样了', 500, 0), record_id))

    def delete_record(self, user, _, record_id):
        self.db.execute('DELETE FROM records WHERE id=?', (self.mine(user, record_id)['id'],))

    # ---------- 我的书 ----------
    def book(self, user, data):
        self.limit('run ' + self.ip, 120)
        if not user and not isinstance(data.get('birth'), dict):
            raise Err(409, '请先填出生资料')
        birth = self.my_birth(user, data)
        self.count('翻开我的书')
        return lambda: book.book(birth)

    def book_mine(self, user, _):
        row = self.one('SELECT data FROM books WHERE user_id=?', user['id'])
        done = self.all("SELECT * FROM records WHERE user_id=? AND review<>'' ORDER BY created DESC LIMIT 20", user['id'])
        return {'mine': json.loads(row['data']) if row else {'marks': {}, 'words': {}}, 'choices': [self.brief(r) for r in done]}

    def book_save(self, user, data):
        try:
            mine = book.clean(data)
        except ValueError as e:
            raise Err(400, str(e)) from None
        self.db.execute('INSERT INTO books VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, updated=excluded.updated', (user['id'], pack(mine), self.now()))
        return {'care': CARE if any(HURT.search(x) for x in mine['words'].values()) else ''}

    def book_clear(self, user, _):
        self.db.execute('DELETE FROM books WHERE user_id=?', (user['id'],))

    # ---------- AI 追问 ----------
    def asked(self, user):
        row = self.one('SELECT n FROM asks WHERE user_id=? AND day=?', user['id'], self.today().isoformat())
        return row['n'] if row else 0

    def asks_left(self, user):
        return max(0, self.ai_limit('member' if self.member(user) else 'free') - self.asked(user))

    def ask(self, user, data):
        """对着一份结果、一条记录或书里的一章接着问。问的和答的都不存，只记今天用了几次。"""
        if not self.ai:
            raise Err(503, 'AI 追问还没有开放')
        self.limit(f'ask {user["id"]}', 40)
        question, name, load, about = text(data, 'question', '想问的话', 100), *self.ask_from(user, data)
        history = self.ask_history(data)
        if HURT.search(question) or HURT.search(about):
            return {'kind': 'care', 'text': CARE, 'left': self.asks_left(user)}
        say = ask.stopped(question)
        if say:
            self.count('追问：不该由 AI 答的')
            return {'kind': 'stop', 'text': say, 'left': self.asks_left(user)}
        today = self.today().isoformat()
        if not self.asks_left(user):
            raise Err(429, '今天的次数用完了，明天再来问')
        if self.one('SELECT coalesce(sum(n),0) n FROM asks WHERE day=?', today)['n'] >= self.ai_limit('all'):
            raise Err(503, '今天问的人太多了，明天再来')
        self.db.execute('DELETE FROM asks WHERE day<?', (today,))
        self.db.execute('INSERT INTO asks VALUES(?,?,1) ON CONFLICT(user_id,day) DO UPDATE SET n=n+1', (user['id'], today))     # 先记一次，免得同时发很多条
        left = self.asks_left(user)

        def work():
            got = None
            try:
                got = ask.answer(self.ai, name, load(), about, question, history)
            except Exception as e:      # 模型不通、超时：不算次数。只留下错误的种类，不留用户的话
                print('AI 追问出错：' + type(e).__name__, file=sys.stderr)
            with self.lock, self.db:
                self.count('AI 追问' if got else '追问：没有答好')
                if not got:
                    self.db.execute('UPDATE asks SET n=n-1 WHERE user_id=? AND day=? AND n>0', (user['id'], today))
            if not got:
                raise Err(502, '这次没有答好，不算次数，请再问一次')
            return {'kind': 'ai', **got, 'left': left, 'seal': self.seal('ask', {'q': question, 'a': got['text']})}
        return work

    def ask_from(self, user, data):
        """返回（结果名称，取依据的函数，用户原来写的问题）。"""
        if 'record' in data:
            r = self.mine(user, data['record'] if isinstance(data['record'], str) else '')
            tool, facts, about = r['tool'], json.loads(r['facts']), r['question']
        elif 'chapter' in data:
            if data['chapter'] not in ('self', 'love', 'work'):
                raise Err(400, '请求格式不对')
            birth = self.my_birth(user, data)
            return '我的书', lambda: ask.number([(x['title'], x['text']) for c in book.book(birth)['chapters'] if c['key'] == data['chapter'] for x in c['items']]), ''
        else:
            tool, facts = self.sealed(data)
            about = text(data, 'about', '你想问的事', 100, 0)
        if tool == 'pair':
            facts = {**facts, 'name': '对方'}
        return TOOL[tool][1], lambda: ask.grounds(tool, show(tool, facts)), about

    def ask_history(self, data):
        """前几轮由网页带回来，答的那句要有签名，免得有人假造 AI 说过的话。"""
        turns = data.get('history', [])
        if not isinstance(turns, list):
            raise Err(400, '请求格式不对')
        out = []
        for t in turns[-ask.TURNS:]:
            if not isinstance(t, dict) or not all(isinstance(t.get(k), str) for k in ('q', 'a', 'seal')) or not hmac.compare_digest(self.seal('ask', {'q': t['q'], 'a': t['a']}).encode(), t['seal'].encode()):
                raise Err(400, '前面的对话对不上，请刷新后再问')
            out.append({'q': t['q'], 'a': t['a']})
        return out

    # ---------- 给连麦广场用 ----------
    def look(self, tool, facts):
        return show(tool, facts)

    def tool_name(self, tool):
        return TOOL[tool][1] if tool else ''

    # ---------- 老师预约 ----------
    def meet_open(self):
        row = self.one("SELECT value FROM meta WHERE key='meet'")
        return not row or row['value'] == '1'

    def meet_clean(self):
        self.db.execute('DELETE FROM meets WHERE created<?', (self.now() - MEET_DAYS * 86400,))

    def meet_brief(self, r):
        return {**{k: r[k] for k in ('id', 'contact', 'about', 'question', 'status', 'created')}, 'kind': MEET_KINDS[r['kind']][0], 'times': json.loads(r['times']), 'tool': TOOL[r['tool']][1] if r['tool'] else ''}

    def meet_mine(self, user, _):
        self.meet_clean()
        row = self.one('SELECT * FROM meets WHERE user_id=? ORDER BY created DESC, rowid DESC LIMIT 1', user['id'])
        return {'times': MEET_TIMES, 'mine': self.meet_brief(row) if row else None}

    def meet(self, user, data):
        """只是登记：不收费，不排时间，也不接连麦。只带工具名称，结果和出生资料不会跟过来。"""
        if not self.meet_open():
            raise Err(503, '现在暂停登记，请过些天再来')
        if user['role'] == 'admin':
            raise Err(400, '管理员账号不用登记')
        tool, kind, times = data.get('tool') or '', data.get('kind'), data.get('times')
        if not isinstance(tool, str) or (tool and tool not in TOOL):
            raise Err(400, '请求格式不对')
        if not isinstance(kind, str) or kind not in MEET_KINDS:
            raise Err(400, '请选用微信还是手机联系')
        label, pattern = MEET_KINDS[kind]
        contact = re.sub(r'[\s-]', '', text(data, 'contact', label, 40)) if kind == 'phone' else text(data, 'contact', label, 40)
        if not re.fullmatch(pattern, contact, re.ASCII):
            raise Err(400, f'请核对{label}')
        if not isinstance(times, list) or not times or any(t not in MEET_TIMES for t in times):
            raise Err(400, '请至少选一个方便的时间')
        about, question = text(data, 'about', '想聊什么', 200), text(data, 'question', '你想问的事', 100, 0)
        if data.get('agreed') is not True:
            raise Err(400, '请先同意把这些内容给我们看')
        if HURT.search(about) or HURT.search(question):
            return {'care': CARE + '这次没有登记，请先联系上面的热线。'}
        self.meet_clean()
        if self.one("SELECT 1 FROM meets WHERE user_id=? AND status IN ('new','talking')", user['id']):
            raise Err(409, '你已经登记过了，不用重复填')
        self.limit(f'meet {user["id"]}', 5, 86400)
        self.db.execute('INSERT INTO meets(id,user_id,tool,kind,contact,times,about,question,created) VALUES(?,?,?,?,?,?,?,?,?)',
                        (secrets.token_hex(12), user['id'], tool, kind, contact, pack([t for t in MEET_TIMES if t in times]), about, question, self.now()))
        self.count('老师预约')
        return {'care': ''}

    def meet_cancel(self, user, _):
        self.db.execute('DELETE FROM meets WHERE user_id=?', (user['id'],))

    def admin_meets(self, *_):
        self.meet_clean()
        rows = self.all("SELECT m.*, u.nick, u.name FROM meets m JOIN users u ON u.id=m.user_id ORDER BY CASE m.status WHEN 'new' THEN 0 WHEN 'talking' THEN 1 ELSE 2 END, m.created, m.rowid LIMIT 200")
        return {'open': self.meet_open(), 'keepDays': MEET_DAYS, 'meets': [{**self.meet_brief(r), 'nick': r['nick'], 'account': r['name']} for r in rows]}

    def admin_meet(self, _, data, meet_id):
        status, row = data.get('status'), self.one('SELECT status FROM meets WHERE id=?', meet_id)
        if not row:
            raise Err(404, '这条预约已经取消了')
        if status not in MEET_STATUS[1:]:
            raise Err(400, '请求格式不对')
        if row['status'] in ('done', 'off'):
            raise Err(409, '这条预约已经处理完了')
        self.db.execute('UPDATE meets SET status=? WHERE id=?', (status, meet_id))
        if status in ('done', 'off'):
            self.db.execute("UPDATE meets SET contact='',about='',question='',times='[]' WHERE id=?", (meet_id,))

    def admin_meet_open(self, _, data):
        self.db.execute("INSERT INTO meta VALUES('meet',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", ('1' if data.get('open') is True else '0',))

    # ---------- 会员 ----------
    def my_birth(self, user, data):
        if isinstance(data.get('birth'), dict):      # 只用这一次：算完就丢，不写进数据库
            return self.birth_of(data['birth'])
        if not user['birth']:
            raise Err(409, '请先填出生资料')
        return json.loads(user['birth'])

    def deep(self, user, data):
        birth = self.my_birth(user, data)
        self.count('全盘解读')
        return lambda: astro.deep(birth)

    def deep_bazi(self, user, data):
        birth, year = self.my_birth(user, data), self.today().year
        self.count('八字深度解读')
        return lambda: bazi.deep(birth, year)

    def deep_ziwei(self, user, data):
        birth = self.my_birth(user, data)
        if not birth['time']:
            raise Err(409, '紫微深度解读需要填写出生时间')
        self.count('紫微深度解读')
        return lambda: ziwei.deep(birth)

    def transits(self, user, data):
        birth, today = self.my_birth(user, data), self.today()
        self.count('三十天行运')
        return lambda: astro.transits(birth, today)

    def buy(self, user, data):
        """试用阶段：不收钱，点了就开通，订单标明是模拟的。接真支付时，要改成收到支付平台的通知才开通。"""
        if not self.mock_pay:
            raise Err(503, '在线支付暂未开通，请稍后再来')
        plan = data.get('plan')
        if plan not in PLANS:
            raise Err(400, '请选一种会员')
        self.limit(f'buy {user["id"]}', 5)
        _, days, fen = PLANS[plan]
        until = max(user['member_until'], self.now()) + days * 86400
        self.db.execute('INSERT INTO orders VALUES(?,?,?,?,1,?)', (secrets.token_hex(12), user['id'], plan, fen, self.now()))
        self.db.execute('UPDATE users SET member_until=? WHERE id=?', (until, user['id']))
        self.count('模拟开通会员')

    # ---------- 年运 ----------
    def year_free(self, user, data):
        """免费版。没登录也能看，资料只用这一次。"""
        self.limit('run ' + self.ip, 120)
        if not user and not isinstance(data.get('birth'), dict):
            raise Err(409, '请先填出生资料')
        birth = self.my_birth(user, data)
        rows = self.all('SELECT * FROM years WHERE user_id=? AND (mock=0 OR ?) ORDER BY created DESC, rowid DESC', user['id'], self.mock_pay) if user else []
        mine = [{'id': r['id'], 'year': r['year'], 'birth': json.loads(r['birth'])} for r in rows]
        self.count(f'{yearly.YEAR} 年运：免费版')
        return lambda: {**yearly.free(birth), 'mine': mine, 'bought': next((m['id'] for m in mine if m['year'] == yearly.YEAR and m['birth'] == birth), '')}

    def year_buy(self, user, data):
        """单份的年运，一份对应一份出生资料，同一份不会买两次。试用阶段不收钱；接真支付时，要改成收到支付平台的通知才写进 years，mock 写 0。"""
        if not self.mock_pay:
            raise Err(503, '在线支付暂未开通，请稍后再来')
        birth = pack(self.my_birth(user, data))
        old = self.one('SELECT id FROM years WHERE user_id=? AND year=? AND birth=?', user['id'], yearly.YEAR, birth)
        if old:
            return {'id': old['id']}
        self.limit(f'year {user["id"]}', 10, 86400)
        year_id = secrets.token_hex(12)
        self.db.execute('INSERT INTO years VALUES(?,?,?,?,1,?)', (year_id, user['id'], yearly.YEAR, birth, self.now()))
        self.db.execute('INSERT INTO orders VALUES(?,?,?,?,1,?)', (secrets.token_hex(12), user['id'], f'year{yearly.YEAR}', YEAR_FEN, self.now()))
        self.count(f'{yearly.YEAR} 年运：模拟购买')
        return {'id': year_id}

    def year_one(self, user, _, year_id):
        row = self.one('SELECT * FROM years WHERE id=? AND user_id=? AND year=? AND (mock=0 OR ?)', year_id, user['id'], yearly.YEAR, self.mock_pay)
        if not row:
            raise Err(404, '没有找到这份年运')
        self.limit('run ' + self.ip, 120)
        birth, mock = json.loads(row['birth']), bool(row['mock'])
        return lambda: {**yearly.full(birth), 'mock': mock}

    def year_delete(self, user, _, year_id):
        if not self.db.execute('DELETE FROM years WHERE id=? AND user_id=?', (year_id, user['id'])).rowcount:
            raise Err(404, '没有找到这份年运')

    # ---------- 使用统计 ----------
    def visit(self, user, data):
        """只记一个打乱过的随机编号、哪天几点来过、用了哪个工具、打开了哪类页面、做了哪种动作。不记账号、网络地址、问题和出生资料。"""
        vid, used, did = data.get('vid'), data.get('used'), data.get('did')
        if not isinstance(vid, str) or not re.fullmatch(r'[0-9a-f]{32}', vid) or used not in (None, 'book', 'duo', 'year', *TOOL) or did not in (None, *manage.PAGES, *manage.ACTS):
            raise Err(400, '请求格式不对')
        self.limit('visit ' + self.ip, 2000)      # 同一个网络后面可能有很多人
        who, today = hmac.new(self.key, ('visit|' + vid).encode(), 'sha256').hexdigest()[:32], self.today().isoformat()
        if data.get('stop') is True:
            self.db.execute('DELETE FROM visitors WHERE id=?', (who,))
            return
        if self.setting('stat', '1') != '1':
            return
        self.db.execute('DELETE FROM visitors WHERE last_day<?', ((self.today() - timedelta(days=VISIT_DAYS)).isoformat(),))
        self.db.execute('INSERT INTO visitors(id,first_day,last_day) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET last_day=excluded.last_day', (who, today, today))
        if user and user['role'] == 'admin':      # 管理员用过的浏览器不算进去
            self.db.execute('UPDATE visitors SET skip=1 WHERE id=?', (who,))
        if used:
            self.db.execute('UPDATE visitors SET first_tool=coalesce(first_tool,?) WHERE id=?', (used, who))
        self.db.execute('INSERT INTO visits VALUES(?,?,?) ON CONFLICT(visitor,day) DO UPDATE SET uses=uses+excluded.uses', (who, today, int(bool(used))))
        for what in filter(None, (used, did)):
            self.step(who, what)

    def visit_stats(self):
        people = self.all('''SELECT v.first_day, v.first_tool, sum(d.uses) uses, sum(d.uses>0) days,
            max(d.day>v.first_day AND d.day<=date(v.first_day,'+7 days')) back
            FROM visitors v JOIN visits d ON d.visitor=v.id WHERE v.skip=0 GROUP BY v.id''')
        due = (self.today() - timedelta(days=7)).isoformat()
        ripe, used = [p for p in people if p['first_day'] <= due], [p for p in people if p['uses']]
        first = {}
        for p in used:
            row = first.setdefault(p['first_tool'], [0, 0])
            row[0] += 1
            row[1] += p['uses'] > 1
        return {'came': len(people), 'used': len(used), 'again': sum(p['uses'] > 1 for p in used), 'otherDay': sum(p['days'] > 1 for p in used),
                'ripe': len(ripe), 'back': sum(p['back'] for p in ripe), 'waiting': len(people) - len(ripe), 'keepDays': VISIT_DAYS,
                'first': [{'name': {'book': '我的书', 'duo': '双人关系', 'year': '年运'}.get(k) or TOOL[k][1], 'n': n, 'again': m} for k, (n, m) in sorted(first.items(), key=lambda x: -x[1][0])]}

    # ---------- 后台 ----------
    def admin(self, *_):
        """只看得到数量，看不到任何人的出生资料、问题和记录内容。用户自己登记的老师预约在 admin_meets。"""
        week = (self.today() - timedelta(days=6)).isoformat()
        return {'asks': {'mode': self.ai_mode, 'today': self.one('SELECT coalesce(sum(n),0) n FROM asks WHERE day=?', self.today().isoformat())['n'], 'most': self.ai_limit('all')}, 'visits': self.visit_stats(), 'users': self.one("SELECT count(*) n FROM users WHERE role='user'")['n'], 'members': self.one('SELECT count(*) n FROM users WHERE member_until>?', self.now())['n'],
                'records': self.one('SELECT count(*) n FROM records')['n'], 'reviews': self.one("SELECT count(*) n FROM records WHERE review<>''")['n'],
                'counts': [{'what': r['what'], 'today': r['t'], 'week': r['w'], 'all': r['a']} for r in self.all(
                    'SELECT what, sum(CASE WHEN day=? THEN n ELSE 0 END) t, sum(CASE WHEN day>=? THEN n ELSE 0 END) w, sum(n) a FROM counts GROUP BY what ORDER BY w DESC, a DESC', self.today().isoformat(), week)]}

    def reset_password(self, user, data):
        target = self.one('SELECT * FROM users WHERE name=?', text(data, 'account', '账号', 20))
        if not target:
            raise Err(404, '没有这个账号')
        if target['id'] == user['id']:
            raise Err(400, '自己的密码请在“我的”里改')
        password = secrets.token_urlsafe(9)
        self.set_password(target['id'], password)
        self.did = target['name']
        return {'password': password}


def show(tool, facts):
    """由要点还原完整结果。"""
    if tool == 'natal':
        return astro.natal(facts)
    if tool == 'bigthree':
        return astro.big_three(facts)
    return {'many': many.many, 'dice': draw.dice, 'daily': draw.daily, 'bazi': bazi.bazi, 'pair': pair.pair, 'liuyao': liuyao.liuyao,
            'meihua': yishu.meihua, 'xiaoliu': yishu.xiaoliu, 'qimen': qimen.qimen, 'ziwei': ziwei.ziwei, 'jyotish': jyotish.jyotish}.get(tool, draw.tarot)(facts)


RECORD = r'/api/records/([0-9a-f]{24})'
ROUTES = [   # 方法、地址、谁能用（空=不用登录，any=登录就行）、处理函数
    ('POST', '/api/register', '', 'register'),
    ('POST', '/api/login', '', 'login'),
    ('POST', '/api/logout', '', 'logout'),
    ('GET', '/api/me', '', 'me'),
    ('POST', '/api/me', 'any', 'rename'),
    ('POST', '/api/password', 'any', 'change_password'),
    ('POST', '/api/close-account', 'any', 'close_account'),
    ('GET', '/api/luck', '', 'luck'),
    ('POST', '/api/luck', '', 'luck_mine'),
    ('POST', '/api/sky-way', '', 'sky_way'),
    ('POST', '/api/temper', '', 'temper'),
    ('POST', '/api/birth', 'any', 'save_birth'),
    ('GET', '/api/cities', '', 'cities'),
    ('GET', '/api/home', '', 'home'),
    ('GET', '/api/sky-chart', '', 'sky_chart'),
    ('POST', '/api/run/(' + '|'.join(TOOL) + ')', '', 'run'),
    ('POST', '/api/records', 'any', 'save'),
    ('GET', '/api/records', 'any', 'records'),
    ('GET', RECORD, 'any', 'record'),
    ('POST', RECORD, 'any', 'edit_record'),
    ('POST', RECORD + '/delete', 'any', 'delete_record'),
    # GET 用存着的出生资料；POST 带 birth，只用这一次（不放进网址，也不保存）
    *((method, '/api/' + name, 'member', name.replace('-', '_')) for name in ('deep', 'deep-bazi', 'deep-ziwei', 'transits') for method in ('GET', 'POST')),
    ('GET', '/api/book', 'any', 'book'),
    ('POST', '/api/book', '', 'book'),
    ('GET', '/api/book/mine', 'any', 'book_mine'),
    ('POST', '/api/book/mine', 'any', 'book_save'),
    ('POST', '/api/book/clear', 'any', 'book_clear'),
    ('POST', '/api/ask', 'any', 'ask'),
    *plaza.ROUTES,
    *wallet.ROUTES,
    *duo.ROUTES,
    *social.ROUTES,
    *manage.ROUTES,
    *models.ROUTES,
    *walk_story.ROUTES,
    ('GET', '/api/meet', 'any', 'meet_mine'),
    ('POST', '/api/meet', 'any', 'meet'),
    ('POST', '/api/meet/cancel', 'any', 'meet_cancel'),
    ('GET', '/api/admin/meets', 'admin', 'admin_meets'),
    ('POST', '/api/admin/meets/([0-9a-f]{24})', 'admin', 'admin_meet'),
    ('POST', '/api/admin/meet-open', 'admin', 'admin_meet_open'),
    ('POST', '/api/buy', 'any', 'buy'),
    ('GET', '/api/year', 'any', 'year_free'),
    ('POST', '/api/year', '', 'year_free'),
    ('POST', '/api/year/buy', 'any', 'year_buy'),
    ('GET', '/api/year/([0-9a-f]{24})', 'any', 'year_one'),
    ('POST', '/api/year/([0-9a-f]{24})/delete', 'any', 'year_delete'),
    ('POST', '/api/visit', '', 'visit'),
    ('GET', '/api/admin', 'admin', 'admin'),
    ('POST', '/api/admin/reset-password', 'admin', 'reset_password'),
]