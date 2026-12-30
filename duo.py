"""双人关系：一个人发链接，两个人各填各的，各自决定给对方看什么。App 继承这里的 Duo。

对方没勾选的内容，这里就不发给网页，不是只在页面上藏起来。
没给看星座的，相处的说法里也不写是哪颗星、什么角度，免得倒推出来。
任何一个人删掉，两边的资料和结果一起删。
"""
import json
import secrets

import astro
import natal_text
import pair
from common import CARE, HURT, Err, text

WAIT_DAYS = 7           # 链接没人填，过这么多天失效并删掉
MOST_WAIT, MOST = 3, 20      # 同时等人填的、一共能有的
SHOW = {'signs': '五颗星在哪个星座', 'love': '感情里的样子', 'birth': '出生日期、时间和城市'}
WORDS = {'need': '难过的时候，希望对方怎么做', 'warm': '什么会让我觉得被在意', 'stop': '我不太能接受的是'}

SCHEMA = """
CREATE TABLE IF NOT EXISTS duos(id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, a INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, b INTEGER REFERENCES users(id) ON DELETE CASCADE,
  a_data TEXT NOT NULL, b_data TEXT, created INTEGER NOT NULL, joined INTEGER, seen INTEGER NOT NULL DEFAULT 0);
"""
ONE = r'/api/duo/([0-9a-f]{24})'
ROUTES = [
    ('GET', '/api/duo', 'any', 'duo_list'),
    ('POST', '/api/duo', 'any', 'duo_new'),
    ('POST', '/api/duo/open', '', 'duo_open'),
    ('POST', '/api/duo/join', 'any', 'duo_join'),
    ('GET', ONE, 'any', 'duo_one'),
    ('POST', ONE, 'any', 'duo_edit'),
    ('POST', ONE + '/delete', 'any', 'duo_delete'),
]


def shown(side, who):
    """这个人愿意给对方看的内容。who 是说法里怎么称呼 TA。"""
    out = {'name': side['name'], 'show': side['show'], 'words': side['words']}
    stars = {b['key']: b for b in astro.chart(side['birth'])['bodies']}
    if 'signs' in side['show']:
        out['signs'] = [{'key': k, 'name': astro.NAME[k], 'sign': '不能确定' if stars[k]['vague'] else stars[k]['signName']} for k in pair.STARS]
    if 'love' in side['show']:
        out['love'] = [natal_text.SIGN[k][stars[k]['sign']].replace('你', who) for k in ('moon', 'venus', 'mars') if not stars[k]['vague']]
    if 'birth' in side['show']:
        out['birth'] = side['birth']
    return out


def together(mine, other):
    """以 mine 的角度看两个人。"""
    v = pair.pair({'me': mine['birth'], 'other': other['birth'], 'name': other['name']})
    named = bool({'signs', 'birth'} & set(other['show']))
    links = [{'kind': x['kind'], 'text': x['text'], **({'title': x['title'], 'aspect': x['aspect']} if named else {})} for x in v['links']]
    if not named:      # 原来按角度远近排，也会透露一点，改成按文字排
        links.sort(key=lambda x: x['text'])
    notes = ['没填出生时间的人，月亮不会算进来。']      # 一直显示，免得让人看出对方填没填时间
    if not links:
        notes.append('这几颗星之间没有特别突出的地方。这不代表合不来。')
    return {'other': shown(other, 'TA '), 'mine': shown(mine, '你'), 'named': named, 'links': links, 'notes': notes, 'ask': v['ask'], 'edge': v['edge']}


class Duo:
    def duo_side(self, data, birth=None):
        show, words = data.get('show'), data.get('words')
        if not isinstance(show, list) or any(not isinstance(k, str) or k not in SHOW for k in show) or not isinstance(words, dict):
            raise Err(400, '请求格式不对')
        said = {k: text(words, k, label, 60, 0) for k, label in WORDS.items()}
        return {'name': text(data, 'name', '称呼', 12), 'birth': birth or self.birth_of(data), 'show': [k for k in SHOW if k in show], 'words': {k: v for k, v in said.items() if v}}

    @staticmethod
    def duo_worry(side):
        return any(HURT.search(x) for x in (side['name'], *side['words'].values()))

    def duo_clean(self):
        self.db.execute('DELETE FROM duos WHERE b IS NULL AND created<?', (self.now() - WAIT_DAYS * 86400,))

    def duo_room(self, user):
        if self.one('SELECT count(*) n FROM duos WHERE a=? OR b=?', user['id'], user['id'])['n'] >= MOST:
            raise Err(409, f'最多同时留 {MOST} 份，请先删掉几份旧的')

    def duo_remember(self, user, data, side):
        if data.get('remember') is True:
            self.db.execute('UPDATE users SET birth=? WHERE id=?', (json.dumps(side['birth'], ensure_ascii=False), user['id']))

    def duo_mine(self, user, duo_id):
        self.duo_clean()
        r = self.one('SELECT * FROM duos WHERE id=? AND (a=? OR b=?)', duo_id, user['id'], user['id'])
        if not r:
            raise Err(404, '没有找到。可能已经过期，或者有一个人删掉了')
        return r, r['a'] == user['id']

    def duo_list(self, user, _):
        self.duo_clean()
        out = []
        for r in self.all('SELECT * FROM duos WHERE a=? OR b=? ORDER BY coalesce(joined,created) DESC, rowid DESC', user['id'], user['id']):
            first = r['a'] == user['id']
            other = r['b_data'] if first else r['a_data']
            out.append({'id': r['id'], 'ready': bool(r['b']), 'name': json.loads(other)['name'] if other else '', 'fresh': bool(first and r['b'] and not r['seen']), 'created': r['joined'] or r['created']})
        return {'duos': out, 'show': SHOW, 'words': WORDS, 'waitDays': WAIT_DAYS}

    def duo_fresh(self, user):
        """首页提醒：对方填好了，发起的人还没看过。"""
        return [{'id': r['id'], 'name': json.loads(r['b_data'])['name']} for r in self.all('SELECT id,b_data FROM duos WHERE a=? AND b IS NOT NULL AND seen=0 ORDER BY joined DESC LIMIT 3', user['id'])]

    def duo_new(self, user, data):
        side = self.duo_side(data)
        if self.duo_worry(side):
            return {'care': CARE + '这次没有生成链接，请先联系上面的热线。'}
        self.duo_clean()
        self.duo_room(user)
        if self.one('SELECT count(*) n FROM duos WHERE a=? AND b IS NULL', user['id'])['n'] >= MOST_WAIT:
            raise Err(409, f'已经有 {MOST_WAIT} 个链接在等人填了，请先删掉一个')
        self.limit(f'duo {user["id"]}', 20, 86400)
        duo_id = secrets.token_hex(12)
        self.db.execute('INSERT INTO duos(id,code,a,a_data,created) VALUES(?,?,?,?,?)', (duo_id, secrets.token_urlsafe(16), user['id'], json.dumps(side, ensure_ascii=False), self.now()))
        self.duo_remember(user, data, side)
        self.count('双人关系：发出链接')
        return {'id': duo_id}

    def duo_code(self, user, data):
        """按链接找。自己的，或者已经填过的，直接给编号。"""
        self.limit('duo open ' + self.ip, 60)
        self.duo_clean()
        code = data.get('code')
        r = self.one('SELECT * FROM duos WHERE code=?', code) if isinstance(code, str) and len(code) < 60 else None
        if not r:
            raise Err(404, '这个链接已经失效了，请让对方重新发一个')
        if user and user['id'] in (r['a'], r['b']):
            return r, r['id']
        if r['b']:
            raise Err(409, '这个链接已经有人填过了。每个链接只能给一个人用')
        return r, None

    def duo_open(self, user, data):
        """没登录也能看：是谁发的、会给我看哪几类。内容要自己也填好才看得到。"""
        r, own = self.duo_code(user, data)
        if own:
            return {'id': own}
        side = json.loads(r['a_data'])
        return {'name': side['name'], 'gives': side['show'], 'said': len(side['words']), 'show': SHOW, 'words': WORDS, 'waitDays': WAIT_DAYS}

    def duo_join(self, user, data):
        r, own = self.duo_code(user, data)
        if own:
            return {'id': own}
        side = self.duo_side(data)
        if self.duo_worry(side):
            return {'care': CARE + '这次没有提交，请先联系上面的热线。'}
        self.duo_room(user)
        self.db.execute('UPDATE duos SET b=?,b_data=?,joined=? WHERE id=?', (user['id'], json.dumps(side, ensure_ascii=False), self.now(), r['id']))
        self.duo_remember(user, data, side)
        self.count('双人关系：两个人都填了')
        return {'id': r['id']}

    def duo_one(self, user, _, duo_id):
        self.limit('run ' + self.ip, 120)
        r, first = self.duo_mine(user, duo_id)
        a, b = json.loads(r['a_data']), json.loads(r['b_data']) if r['b'] else None
        out = {'id': r['id'], 'ready': bool(b), 'show': SHOW, 'words': WORDS}
        if not b:
            left = WAIT_DAYS - (self.now() - r['created']) // 86400
            return lambda: {**out, 'code': r['code'], 'left': max(1, left), 'mine': shown(a, '你')}
        if first and not r['seen']:
            self.db.execute('UPDATE duos SET seen=1 WHERE id=?', (duo_id,))
        return lambda: {**out, **(together(a, b) if first else together(b, a))}

    def duo_edit(self, user, data, duo_id):
        """能改称呼、写的话和给对方看什么。出生资料不能改，免得换着日期去试对方的星。"""
        r, first = self.duo_mine(user, duo_id)
        self.limit(f'duo edit {user["id"]}', 40)
        col = 'a_data' if first else 'b_data'
        side = self.duo_side(data, json.loads(r[col])['birth'])
        if self.duo_worry(side):
            return {'care': CARE + '这次没有保存，请先联系上面的热线。'}
        self.db.execute(f'UPDATE duos SET {col}=? WHERE id=?', (json.dumps(side, ensure_ascii=False), duo_id))

    def duo_delete(self, user, _, duo_id):
        self.db.execute('DELETE FROM duos WHERE id=?', (self.duo_mine(user, duo_id)[0]['id'],))
