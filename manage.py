"""账号的找回与停用、后台的用户管理和操作记录、用户行为分析。

行为分析按浏览器的随机编号算，不和账号连在一起：只记打开了哪类页面、用了哪个工具、做了哪种动作、在几点。
不记用户写的问题、出生资料、结果、帖子和聊天。后台只给合计，看不到某一个人的轨迹。
用户管理看得到账号、称呼、注册和最近来的日子，看不到出生资料、问题和记录内容。
"""
import re
import secrets
from datetime import date, timedelta

import plaza
from common import Err, text

SCHEMA = """
CREATE TABLE IF NOT EXISTS admin_log(id INTEGER PRIMARY KEY, who TEXT NOT NULL, what TEXT NOT NULL, about TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS steps(id INTEGER PRIMARY KEY, visitor TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE, day TEXT NOT NULL, hour INTEGER NOT NULL, what TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1, UNIQUE(visitor, day, hour, what));
CREATE INDEX IF NOT EXISTS steps_day ON steps(day);
"""
ADDED = [('code', "TEXT NOT NULL DEFAULT ''"), ('blocked', 'INTEGER NOT NULL DEFAULT 0'), ('last_day', "TEXT NOT NULL DEFAULT ''")]
LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'      # 不用容易看错的 0 O 1 I L
PAGE, LOG_DAYS = 20, 180
GIFTS = {7: '7 天', 31: '一个月', 366: '一年'}
WEAK = {'password', 'password123', 'qwertyui', 'qwerty123', 'abc12345', 'abcd1234', 'a1234567', 'iloveyou', '1qaz2wsx', '88888888', '66668888', '5201314520'}

ROUTES = [
    ('POST', '/api/forgot', '', 'forgot'),
    ('POST', '/api/recovery', 'any', 'recovery'),
    ('POST', '/api/logout-others', 'any', 'logout_others'),
    ('GET', '/api/admin/users', 'admin', 'admin_users'),
    ('POST', '/api/admin/users', 'admin', 'admin_user'),
    ('POST', '/api/admin/signup', 'admin', 'admin_signup'),
    ('GET', '/api/admin/log', 'admin', 'admin_logs'),
    ('GET', '/api/admin/behavior', 'admin', 'admin_behavior'),
    ('POST', '/api/admin/behavior', 'admin', 'admin_behavior_do'),
]
# 后台做过的事，写进操作记录时叫什么
DONE = {'admin_user': '用户', 'admin_signup': '注册开关', 'admin_behavior_do': '行为统计', 'reset_password': '重置密码', 'admin_ai_save': '保存模型', 'admin_ai_delete': '删除模型', 'admin_ai_use': '切换 AI',
        'admin_ai_limits': '追问次数', 'admin_ai_test': '测试模型', 'admin_ai_names': '读取模型列表', 'admin_meet': '处理预约', 'admin_meet_open': '预约开关', 'admin_plaza_do': '连麦管理', 'admin_social_do': '社区管理'}

# 页面和动作。工具由 app.py 的 TOOL 补进来
PAGES = {'home': '首页', 'luck': '展开运势', 'more': '更多', 'walk': '人生预演', 'quiz': '小测试', 'find': '发现', 'post': '看帖子', 'plaza': '连麦广场', 'room': '进连麦房间', 'msg': '消息', 'me': '我的', 'records': '记录', 'vip': '会员页', 'wallet': '余额页', 'chart': '星盘台', 'login': '登录注册页'}
ACTS = {'signup': '注册', 'signin': '登录', 'save': '存下结果', 'ask': 'AI 追问', 'write': '发帖或评论', 'meet': '约老师', 'buy': '模拟付款'}
MADE = {'book': '我的书', 'duo': '双人关系', 'year': '年运'}
ASKING = ('tarot1', 'tarot3', 'dice', 'daily', 'many', 'liuyao', 'meihua', 'qimen', 'xiaoliu')
SELF = ('natal', 'bigthree', 'bazi', 'ziwei', 'jyotish', 'book', 'year', 'quiz', 'chart')
KINDS = [   # 键、叫什么、做了哪些算、可以怎么做
    ('bond', '看关系的', ('pair', 'duo'), '他们心里多半有一个人。可以把双人关系和复合、暧昧的小测试放到结果页下面。'),
    ('asking', '带着事来问的', ASKING, '来的时候就有事。结果页下面放“接着问”和“过些天回来看”，提醒他们回来对一对。'),
    ('self', '想了解自己的', SELF, '愿意慢慢看。可以引到“我的书”和年运，适合长一点的内容。'),
    ('talk', '来看人和聊天的', ('find', 'post', 'plaza', 'room', 'msg', 'write'), '要有新帖子、有老师在线，他们才会再来。'),
    ('luck', '只看运势的', ('luck',), '每天花不到一分钟。别加步骤，把第二天的内容写得不一样就好。'),
    ('look', '逛一逛就走的', (), '没有用到任何东西。先看首页第一屏能不能让人马上点一下。'),
]
HOURS = [('凌晨 0–5 点', 0, 5), ('早上 6–10 点', 6, 10), ('中午 11–13 点', 11, 13), ('下午 14–17 点', 14, 17), ('晚上 18–21 点', 18, 21), ('深夜 22–23 点', 22, 23)]


def upgrade(db):
    have = [r[1] for r in db.execute('PRAGMA table_info(users)')]
    for name, kind in ADDED:
        if name not in have:
            db.execute(f'ALTER TABLE users ADD COLUMN {name} {kind}')


def plain_code(value):
    return re.sub(r'[^A-Z0-9]', '', value.upper())


class Manage:
    def setting(self, key, default=''):
        row = self.one('SELECT value FROM meta WHERE key=?', key)
        return row['value'] if row else default

    def put(self, key, value):
        self.db.execute('INSERT INTO meta VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', (key, value))

    def logged(self, user, name):
        self.db.execute('DELETE FROM admin_log WHERE created<?', (self.now() - LOG_DAYS * 86400,))
        self.db.execute('INSERT INTO admin_log(who,what,about,created) VALUES(?,?,?,?)', (user['name'], DONE.get(name, name), self.did, self.now()))

    # ---------- 账号 ----------
    def strong(self, password, name):
        low = password.lower()
        steps = {ord(b) - ord(a) for a, b in zip(low, low[1:])}
        if low in WEAK or low == name.lower() or steps in ({0}, {1}, {-1}):
            raise Err(400, '这个密码太容易被猜到，请换一个')

    def fresh_code(self, user_id):
        """找回码只在生成时显示一次，存的是打乱后的。"""
        raw = ''.join(secrets.choice(LETTERS) for _ in range(12))
        self.db.execute('UPDATE users SET code=? WHERE id=?', (self.scramble(raw), user_id))
        return '-'.join(raw[i:i + 4] for i in (0, 4, 8))

    def forgot(self, _, data):
        name, code = text(data, 'name', '账号', 20), plain_code(text(data, 'code', '找回码', 40))
        password = self.new_password(data)
        self.limit('forgot ' + self.ip, 20)
        self.limit('forgot name ' + name.lower(), 10)
        user = self.one('SELECT * FROM users WHERE name=?', name)
        good = self.same(code, user['code'] if user and user['code'] else '')
        if not (user and user['code'] and good):
            raise Err(403, '账号或找回码不对')
        if user['blocked']:
            raise Err(403, '这个账号已停用')
        self.strong(password, name)
        self.set_password(user['id'], password)
        self.cookie = self.new_session(user['id'])
        return {'code': self.fresh_code(user['id'])}

    def recovery(self, user, data):
        self.check_password(user, data, 'password')
        return {'code': self.fresh_code(user['id'])}

    def logout_others(self, user, _):
        self.db.execute('DELETE FROM sessions WHERE user_id=? AND token<>?', (user['id'], self.hash_token(self.token)))

    # ---------- 后台：用户 ----------
    def admin_users(self, _, data):
        want, kind = str(data.get('q', '')).strip()[:20], data.get('kind', '')
        where, args = ["role='user'"], []
        if want:
            like = '%' + re.sub(r'([\\%_])', r'\\\1', want) + '%'
            where.append("(name LIKE ? ESCAPE '\\' OR nick LIKE ? ESCAPE '\\')")
            args += [like, like]
        more = {'member': ('member_until>?', self.now()), 'blocked': ('blocked=?', 1), 'new': ('created>?', self.now() - 7 * 86400)}.get(kind)
        if more:
            where.append(more[0])
            args.append(more[1])
        at = data.get('page', '1')
        at = max(1, int(at)) if isinstance(at, str) and re.fullmatch(r'\d{1,6}', at) else 1
        rule = ' AND '.join(where)
        total = self.one(f'SELECT count(*) n FROM users WHERE {rule}', *args)['n']
        rows = self.all(f'''SELECT u.*, (SELECT count(*) FROM records r WHERE r.user_id=u.id) kept, (SELECT state FROM hosts h WHERE h.user_id=u.id) host
            FROM users u WHERE {rule} ORDER BY created DESC, id DESC LIMIT ? OFFSET ?''', *args, PAGE, (at - 1) * PAGE)
        return {'total': total, 'page': at, 'pages': max(1, -(-total // PAGE)), 'open': self.setting('signup', '1') == '1',
                'gifts': [{'days': k, 'name': v} for k, v in GIFTS.items()],
                'users': [{'id': r['id'], 'name': r['name'], 'nick': r['nick'], 'created': r['created'], 'last': r['last_day'], 'blocked': bool(r['blocked']), 'kept': r['kept'], 'host': r['host'] == 'ok',
                           'until': self.day_of(r['member_until']) if r['member_until'] > self.now() else None} for r in rows]}

    def admin_user(self, _, data):
        target = self.one("SELECT * FROM users WHERE id=? AND role='user'", data['id'] if type(data.get('id')) is int else 0)
        if not target:
            raise Err(404, '没有这个用户')
        act, who = data.get('act'), (target['id'],)
        if act == 'block':
            self.talk_bill(plaza.MIC_MAX)      # 先把麦上的人算清
            self.db.execute('UPDATE users SET blocked=1 WHERE id=?', who)
            self.db.execute('DELETE FROM sessions WHERE user_id=?', who)
            self.db.execute('DELETE FROM lives WHERE host_id=?', who)
            said = '停用'
        elif act == 'unblock':
            self.db.execute('UPDATE users SET blocked=0 WHERE id=?', who)
            said = '恢复'
        elif act == 'logout':
            self.db.execute('DELETE FROM sessions WHERE user_id=?', who)
            said = '让所有设备退出'
        elif act == 'gift' and type(data.get('days')) is int and data['days'] in GIFTS:
            self.db.execute('UPDATE users SET member_until=max(member_until,?)+? WHERE id=?', (self.now(), data['days'] * 86400, target['id']))
            said = '送会员 ' + GIFTS[data['days']]
        elif act == 'ungift':
            self.db.execute('UPDATE users SET member_until=0 WHERE id=?', who)
            said = '取消会员'
        else:
            raise Err(400, '请求格式不对')
        self.did = f'{target["name"]}：{said}'

    def admin_signup(self, _, data):
        if type(data.get('open')) is not bool:
            raise Err(400, '请求格式不对')
        self.put('signup', '1' if data['open'] else '0')
        self.did = '开放注册' if data['open'] else '暂停注册'

    def admin_logs(self, *_):
        return {'keepDays': LOG_DAYS, 'rows': [{'who': r['who'], 'what': r['what'], 'about': r['about'], 'at': self.clock_of(r['created'])} for r in self.all('SELECT * FROM admin_log ORDER BY id DESC LIMIT 200')]}

    # ---------- 行为分析 ----------
    def step(self, who, what):
        hour = self.hour()
        self.db.execute('INSERT INTO steps(visitor,day,hour,what) VALUES(?,?,?,?) ON CONFLICT(visitor,day,hour,what) DO UPDATE SET n=n+1', (who, self.today().isoformat(), hour, what))

    def admin_behavior(self, _, data):
        days = int(data['days']) if data.get('days') in ('7', '30', '90') else 30
        today = self.today()
        since = (today - timedelta(days=days - 1)).isoformat()
        came = self.all('SELECT d.visitor, d.day, v.first_day FROM visits d JOIN visitors v ON v.id=d.visitor WHERE v.skip=0 AND d.day>=?', since)
        steps = self.all('SELECT s.* FROM steps s JOIN visitors v ON v.id=s.visitor WHERE v.skip=0 AND s.day>=? ORDER BY s.visitor, s.id', since)
        people, tools = {}, self.tool_words()
        for r in came:
            people.setdefault(r['visitor'], {'days': set(), 'first': r['first_day'], 'did': {}})['days'].add(r['day'])
        for s in steps:
            if s['visitor'] in people:
                did = people[s['visitor']]['did']
                did[s['what']] = did.get(s['what'], 0) + s['n']

        daily = []
        for i in range(min(days, 30) - 1, -1, -1):
            d = (today - timedelta(days=i)).isoformat()
            here = [p for p in people.values() if d in p['days']]
            daily.append({'day': d, 'fresh': sum(p['first'] == d for p in here), 'back': sum(p['first'] != d for p in here)})

        # 回来没有：看留着的全部数据里，第一次来已经满 n 天的人，n 天之内（不算当天）有没有再来
        keep, every = [], {}
        for r in self.all('SELECT d.visitor, d.day, v.first_day FROM visits d JOIN visitors v ON v.id=d.visitor WHERE v.skip=0'):
            every.setdefault(r['visitor'], {'first': r['first_day'], 'days': set()})['days'].add(r['day'])
        for n, label in ((1, '第二天'), (3, '三天内'), (7, '七天内')):
            ripe = [p for p in every.values() if p['first'] <= (today - timedelta(days=n)).isoformat()]
            back = sum(any(p['first'] < d <= (date.fromisoformat(p['first']) + timedelta(days=n)).isoformat() for d in p['days']) for p in ripe)
            keep.append({'name': label, 'of': len(ripe), 'n': back})

        has = lambda p, keys: any(k in p['did'] for k in keys)
        way = [('打开过', list(people.values()))]
        for label, keys in (('用过工具或小测试', [*tools, 'quiz']), ('存过结果或接着问过', ('save', 'ask'))):      # 一层套一层，下一步的人都从上一步来
            way.append((label, [p for p in way[-1][1] if has(p, keys)]))
        also = [(ACTS[k], sum(k in p['did'] for p in people.values())) for k in ('signup', 'write', 'meet', 'buy')]

        kinds = {k[0]: [] for k in KINDS}
        for p in people.values():
            score = [(sum(p['did'].get(w, 0) for w in words), -i, key) for i, (key, _, words, _) in enumerate(KINDS)]
            top = max(score)
            kinds[top[2] if top[0] else 'look'].append(p)

        names, tally = {**PAGES, **ACTS, **tools}, {}
        for p in people.values():
            for w, n in p['did'].items():
                row = tally.setdefault(w, [0, 0])
                row[0] += 1
                row[1] += n
        links, last = {}, (None, None)
        for s in steps:      # 同一个人用完一样，接着用了哪样
            if s['what'] not in tools and s['what'] != 'quiz':
                continue
            if last[0] == s['visitor'] and last[1] != s['what']:
                links.setdefault((last[1], s['what']), set()).add(s['visitor'])
            last = s['visitor'], s['what']
        table = lambda keys: [{'name': names[w], 'people': a, 'times': b} for w, (a, b) in sorted(tally.items(), key=lambda x: (-x[1][0], -x[1][1])) if w in keys]
        return {'on': self.setting('stat', '1') == '1', 'days': days, 'people': len(people), 'daily': daily, 'keep': keep,
                'way': [{'name': n, 'n': len(p)} for n, p in way], 'also': [{'name': n, 'n': c} for n, c in also],
                'kinds': [{'name': name, 'n': len(kinds[key]), 'back': sum(len(p['days']) > 1 for p in kinds[key]), 'todo': todo} for key, name, _, todo in KINDS],
                'hours': [{'name': name, 'n': len({(s['visitor'], s['day']) for s in steps if a <= s['hour'] <= b})} for name, a, b in HOURS],
                'tools': table(tools), 'pages': table({**PAGES, **ACTS}),
                'links': [{'from': names[a], 'to': names[b], 'n': len(who)} for (a, b), who in sorted(links.items(), key=lambda x: -len(x[1]))[:10]]}

    def admin_behavior_do(self, _, data):
        act = data.get('act')
        if act in ('on', 'off'):
            self.put('stat', '1' if act == 'on' else '0')
        elif act == 'clear':
            self.db.execute('DELETE FROM visitors')      # 其余的跟着删
        else:
            raise Err(400, '请求格式不对')
        self.did = {'on': '继续统计', 'off': '暂停统计', 'clear': '清空全部统计'}[act]

    def tool_words(self):
        return {**{k: self.tool_name(k) for k in self.tool_keys()}, **MADE}
