"""连麦广场：老师开播，大家免费旁听，排队上麦。App 继承这里的 Plaza。

一个房间同时只有老师和一位上麦的人能说话。公开连麦大家都能听；私人专线换到另一个声音频道，只有两个人能听。
人数、排队都是真的数，没有人就显示没有人。
房间里的公屏、排队和名单，下播就全部删掉；只有被举报时，才留下当时最后 20 条公屏。
"""
import base64
import binascii
import json
import re
import secrets

from agora_token import build_token
from common import CARE, HURT, Err, text
from social import clean_jpeg

HOST_GONE = 90          # 老师的页面这么久没有消息，自动下播
USER_GONE = 40          # 排麦或上麦的人这么久没有消息，让出位置
HERE = 15               # 这么久之内有消息，算在房间里
INVITE = 45             # 请上麦后，等这么久
MIC_MAX = 20 * 60       # 每个人最多连这么久
TOKEN_SECONDS = 600     # 声音凭证的有效时间，页面会自动续
MAX_HERE, MAX_QUEUE = 200, 30
REPORT_DAYS = 90
HOST_UID = 1
BIRTH = ('natal', 'bigthree', 'bazi', 'ziwei', 'jyotish')      # 结果里有自己的出生资料，要另外勾选同意才带给老师。合盘里有别人的资料，不能带
TAGS = ('感情', '工作', '学业', '家庭', '星盘', '塔罗', '骰子', '八字', '紫微', '六爻')
PHOTO_MAX = 250000

SCHEMA = """
CREATE TABLE IF NOT EXISTS hosts(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, intro TEXT NOT NULL, about TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','ok','rejected','off')), note TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS lives(id TEXT PRIMARY KEY, host_id INTEGER NOT NULL UNIQUE REFERENCES hosts(user_id) ON DELETE CASCADE, topic TEXT NOT NULL, opened INTEGER NOT NULL, seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS live_people(live TEXT NOT NULL REFERENCES lives(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, uid INTEGER NOT NULL,
  seen INTEGER NOT NULL, hushed INTEGER NOT NULL DEFAULT 0, kicked INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(live, user_id));
CREATE TABLE IF NOT EXISTS live_queue(id TEXT PRIMARY KEY, live TEXT NOT NULL REFERENCES lives(id) ON DELETE CASCADE, user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  ask TEXT NOT NULL, tool TEXT NOT NULL DEFAULT '', facts TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT 'waiting' CHECK(state IN ('waiting','invited','on')), created INTEGER NOT NULL, changed INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS live_one_mic ON live_queue(live) WHERE state<>'waiting';
CREATE TABLE IF NOT EXISTS live_says(id INTEGER PRIMARY KEY AUTOINCREMENT, live TEXT NOT NULL REFERENCES lives(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS live_reports(id TEXT PRIMARY KEY, target INTEGER REFERENCES users(id) ON DELETE SET NULL, nick TEXT NOT NULL, room TEXT NOT NULL, what TEXT NOT NULL, reason TEXT NOT NULL,
  says TEXT NOT NULL, created INTEGER NOT NULL, handled INTEGER);
CREATE TABLE IF NOT EXISTS follows(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, host_id INTEGER NOT NULL REFERENCES hosts(user_id) ON DELETE CASCADE, created INTEGER NOT NULL, PRIMARY KEY(user_id, host_id));
CREATE TABLE IF NOT EXISTS live_bans(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, created INTEGER NOT NULL);
"""

# 后来加的列，旧数据库启动时补上。mics 是这位老师真的连过几次
ADDED = [('hosts', 'tags', "TEXT NOT NULL DEFAULT ''"), ('hosts', 'photo', 'BLOB'), ('hosts', 'photo_ok', 'INTEGER NOT NULL DEFAULT 0'), ('hosts', 'photo_at', 'INTEGER NOT NULL DEFAULT 0'),
         ('hosts', 'mics', 'INTEGER NOT NULL DEFAULT 0'), ('lives', 'notice', "TEXT NOT NULL DEFAULT ''"), ('live_people', 'joined', 'INTEGER NOT NULL DEFAULT 0'), ('live_queue', 'private', 'INTEGER NOT NULL DEFAULT 0'),
         ('live_queue', 'billed', 'INTEGER NOT NULL DEFAULT 0')]


def upgrade(db):
    for table, name, kind in ADDED:
        if name not in [r[1] for r in db.execute(f'PRAGMA table_info({table})')]:
            db.execute(f'ALTER TABLE {table} ADD COLUMN {name} {kind}')


ROOM = r'/api/plaza/room/([0-9a-f]{24})'
ROUTES = [
    ('GET', '/api/plaza', '', 'plaza_list'),
    ('GET', '/api/plaza/host', 'any', 'host_mine'),
    ('POST', '/api/plaza/host', 'any', 'host_save'),
    ('POST', '/api/plaza/photo', 'any', 'host_photo'),
    ('POST', '/api/plaza/follow', 'any', 'follow'),
    ('POST', '/api/plaza/open', 'any', 'live_open'),
    ('POST', ROOM + '/poll', 'any', 'live_poll'),
    ('POST', ROOM + '/leave', 'any', 'live_leave'),
    ('POST', ROOM + '/voice', 'any', 'live_voice'),
    ('POST', ROOM + '/say', 'any', 'live_say'),
    ('POST', ROOM + '/queue', 'any', 'live_line'),
    ('POST', ROOM + '/accept', 'any', 'live_accept'),
    ('POST', ROOM + '/off', 'any', 'live_off'),
    ('POST', ROOM + '/manage', 'any', 'live_manage'),
    ('POST', ROOM + '/report', 'any', 'live_report'),
    ('GET', ROOM + '/look/([0-9a-f]{24})', 'any', 'live_look'),
    ('GET', '/api/admin/plaza', 'admin', 'admin_plaza'),
    ('POST', '/api/admin/plaza', 'admin', 'admin_plaza_do'),
]


class Plaza:
    # ---------- 收尾和核对 ----------
    def plaza_ready(self):
        """每个广场接口先走这里：没开放就停下，先把麦上的人该扣的算清，再把走掉的人和超时的麦位收掉。"""
        if not self.plaza:
            raise Err(503, '连麦广场还没有开放')
        self.talk_bill(MIC_MAX)
        now, run = self.now(), self.db.execute
        if now != getattr(self, '_plaza_sweep', None):
            self._plaza_sweep = now
            run('DELETE FROM lives WHERE seen<=?', (now - HOST_GONE,))
            run("DELETE FROM live_queue WHERE state='invited' AND changed<=?", (now - INVITE,))
            run("DELETE FROM live_queue WHERE state='on' AND changed<=?", (now - MIC_MAX,))
            run('DELETE FROM live_queue WHERE EXISTS(SELECT 1 FROM live_people p WHERE p.live=live_queue.live AND p.user_id=live_queue.user_id AND p.seen<=?)', (now - USER_GONE,))
        if abs(now - getattr(self, '_plaza_rep_sweep', -999999)) >= 300:
            self._plaza_rep_sweep = now
            run('DELETE FROM live_reports WHERE created<?', (now - REPORT_DAYS * 86400,))

    def live_of(self, user, live_id):
        self.plaza_ready()
        live = self.one('SELECT l.*, u.nick, h.title, h.intro, h.tags, h.photo_ok, h.photo_at FROM lives l JOIN hosts h ON h.user_id=l.host_id JOIN users u ON u.id=l.host_id WHERE l.id=?', live_id)
        if not live:
            raise Err(410, '老师已经下播了')
        if self.one('SELECT 1 FROM live_bans WHERE user_id=?', user['id']):
            raise Err(403, '你暂时不能进连麦广场，有疑问请联系管理员')
        me = self.one('SELECT * FROM live_people WHERE live=? AND user_id=?', live_id, user['id'])
        if me and me['kicked']:
            raise Err(403, '你被请出了这个房间，这一场不能再进')
        return live, me

    def live_in(self, user, live_id):
        """要先进了房间，才能说话、排麦和举报。"""
        live, me = self.live_of(user, live_id)
        if not me and live['host_id'] != user['id']:
            raise Err(409, '请先进房间')
        return live, me

    def plaza_nice(self, words, what):
        if re.search(r'\d(?:[\s-]?\d){6,}', words):
            raise Err(400, f'{what}里不要写电话、微信号这类联系方式')
        return HURT.search(words)

    def host_card(self, r, user):
        """所有人能看到的老师资料。r 里要有 user_id、nick、title、intro、tags、photo_ok、photo_at。"""
        host = r['user_id']
        return {'host': host, 'nick': r['nick'], 'title': r['title'], 'intro': r['intro'], 'tags': [t for t in r['tags'].split(',') if t],
                'photo': f'/plaza-photo/{host}-{r["photo_at"]}.jpg' if r['photo_ok'] else '', 'fans': self.one('SELECT count(*) n FROM follows WHERE host_id=?', host)['n'],
                'followed': bool(user and self.one('SELECT 1 FROM follows WHERE user_id=? AND host_id=?', user['id'], host))}

    # ---------- 广场 ----------
    def plaza_list(self, user, _):
        self.plaza_ready()
        now = self.now()
        rows = self.all('''SELECT l.*, l.host_id user_id, u.nick, h.title, h.intro, h.tags, h.photo_ok, h.photo_at, h.mics,
            (SELECT count(*) FROM live_people p JOIN users x ON x.id=p.user_id WHERE p.live=l.id AND p.kicked=0 AND p.seen>? AND x.role<>'admin') here,
            (SELECT count(*) FROM live_queue q WHERE q.live=l.id AND q.state='waiting') waiting,
            (SELECT count(*) FROM live_queue q WHERE q.live=l.id AND q.state='on') busy,
            (SELECT max(q.private) FROM live_queue q WHERE q.live=l.id AND q.state='on') private
            FROM lives l JOIN hosts h ON h.user_id=l.host_id JOIN users u ON u.id=l.host_id ORDER BY here DESC, l.opened''', now - HERE)
        away = self.all("SELECT h.user_id, u.nick, h.title, h.intro, h.tags, h.photo_ok, h.photo_at, h.mics FROM hosts h JOIN users u ON u.id=h.user_id WHERE h.state='ok' AND h.user_id NOT IN (SELECT host_id FROM lives) ORDER BY h.created LIMIT 50")
        mine = user and self.one('SELECT id FROM lives WHERE host_id=?', user['id'])
        return {'rooms': [{**self.host_card(r, user), 'mics': r['mics'], 'id': r['id'], 'topic': r['topic'], 'private': bool(r['private']), 'here': r['here'], 'waiting': r['waiting'], 'busy': bool(r['busy']), 'secs': now - r['opened']} for r in rows],
                'away': [{**self.host_card(r, user), 'mics': r['mics']} for r in away], 'tags': TAGS, 'mine': mine['id'] if mine else None}

    # ---------- 老师 ----------
    def host_mine(self, user, _):
        self.plaza_ready()
        row = self.one('SELECT * FROM hosts WHERE user_id=?', user['id'])
        live = self.one('SELECT id FROM lives WHERE host_id=?', user['id'])
        return {'tags': TAGS, 'host': {**{k: row[k] for k in ('title', 'intro', 'about', 'state', 'note')}, 'tags': [t for t in row['tags'].split(',') if t],
                'photo': 'none' if not row['photo'] else 'ok' if row['photo_ok'] else 'wait'} if row else None, 'live': live['id'] if live else None}

    def host_save(self, user, data):
        """第一次是申请，等管理员通过；通过以后可以自己改介绍。"""
        self.plaza_ready()
        if user['role'] == 'admin':
            raise Err(400, '管理员账号不能当老师，请另外注册一个账号')
        title, intro = text(data, 'title', '一句话介绍', 24), text(data, 'intro', '详细介绍', 200)
        self.plaza_nice(title + ' / ' + intro, '介绍')
        tags = data.get('tags', [])
        if not isinstance(tags, list) or len(tags) > 4 or any(t not in TAGS for t in tags):
            raise Err(400, '擅长的内容最多选 4 个')
        tags = ','.join(t for t in TAGS if t in tags)
        row = self.one('SELECT state FROM hosts WHERE user_id=?', user['id'])
        if row and row['state'] == 'ok':
            self.db.execute('UPDATE hosts SET title=?,intro=?,tags=? WHERE user_id=?', (title, intro, tags, user['id']))
            return
        if row and row['state'] != 'rejected':
            raise Err(409, '你的申请正在审核，请等结果' if row['state'] == 'pending' else '你的老师身份已停用，请联系管理员')
        about = text(data, 'about', '你的经历和联系方式', 300)
        if self.one('SELECT 1 FROM live_bans WHERE user_id=?', user['id']):
            raise Err(403, '你暂时不能申请，有疑问请联系管理员')
        self.limit(f'host {user["id"]}', 5, 86400)
        self.db.execute("INSERT INTO hosts(user_id,title,intro,about,created,tags) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET title=excluded.title,intro=excluded.intro,about=excluded.about,state='pending',note='',created=excluded.created,tags=excluded.tags",
                        (user['id'], title, intro, about, self.now(), tags))

    def host_photo(self, user, data):
        """老师的照片，管理员看过才显示。网页先缩成小图再传，也就去掉了拍摄地点这类信息。"""
        self.plaza_ready()
        if not self.one('SELECT 1 FROM hosts WHERE user_id=?', user['id']):
            raise Err(409, '请先提交老师申请')
        self.limit(f'photo {user["id"]}', 10, 86400)
        try:
            raw = base64.b64decode(data.get('photo') if isinstance(data.get('photo'), str) else '', validate=True)
        except (binascii.Error, ValueError):
            raw = b''
        cleaned = clean_jpeg(raw) if len(raw) <= PHOTO_MAX else None
        if not cleaned:
            raise Err(400, '这张照片用不了，请换一张')
        self.db.execute('UPDATE hosts SET photo=?,photo_ok=0,photo_at=? WHERE user_id=?', (cleaned[0], self.now(), user['id']))

    def plaza_photo(self, host, at, token=''):
        with self.lock:
            row = self.plaza and self.one('SELECT photo, photo_ok, state FROM hosts WHERE user_id=? AND photo_at=?', host, at)
            if not row or not row['photo']:
                return None
            public = bool(row['photo_ok'] and row['state'] == 'ok')
            if not public:
                user = self.who(token)
                if not user or (user['id'] != host and user['role'] != 'admin'):
                    return None
            return bytes(row['photo']), public

    def follow(self, user, data):
        self.plaza_ready()
        host = data.get('host')
        if type(host) is not int or host == user['id'] or not self.one("SELECT 1 FROM hosts WHERE user_id=? AND state='ok'", host):
            raise Err(400, '不能关注这个账号')
        if data.get('on') is True:
            self.limit(f'follow {user["id"]}', 60)
            self.db.execute('INSERT OR IGNORE INTO follows VALUES(?,?,?)', (user['id'], host, self.now()))
        else:
            self.db.execute('DELETE FROM follows WHERE user_id=? AND host_id=?', (user['id'], host))

    def live_open(self, user, data):
        self.plaza_ready()
        row = self.one('SELECT state FROM hosts WHERE user_id=?', user['id'])
        if not row or row['state'] != 'ok':
            raise Err(403, '管理员通过申请后才能开播')
        old = self.one('SELECT id FROM lives WHERE host_id=?', user['id'])
        if old:
            return {'id': old['id']}
        topic, notice, live_id = text(data, 'topic', '今天聊什么', 30), text(data, 'notice', '房间公告', 100, 0), secrets.token_hex(12)
        self.plaza_nice(topic + ' / ' + notice, '标题和公告')
        self.limit(f'open {user["id"]}', 20)
        self.db.execute('DELETE FROM live_queue WHERE user_id=?', (user['id'],))
        self.db.execute('INSERT INTO lives(id,host_id,topic,opened,seen,notice) VALUES(?,?,?,?,?,?)', (live_id, user['id'], topic, self.now(), self.now(), notice))
        self.count('连麦：开播')
        return {'id': live_id}

    # ---------- 房间 ----------
    def live_poll(self, user, _, live_id):
        """进房间和刷新都是它，页面每隔两三秒问一次。"""
        live, me = self.live_of(user, live_id)
        now, host = self.now(), live['host_id'] == user['id']
        here = self.one("SELECT count(*) n FROM live_people p JOIN users x ON x.id=p.user_id WHERE p.live=? AND p.kicked=0 AND p.seen>? AND p.user_id<>? AND x.role<>'admin'", live_id, now - HERE, user['id'])['n']
        if host:
            if live['seen'] != now:
                self.db.execute('UPDATE lives SET seen=? WHERE id=?', (now, live_id))
        else:
            if user['role'] != 'admin':
                if here >= MAX_HERE and not (me and me['seen'] > now - HERE):
                    raise Err(503, '房间满了，请过会儿再来')
                here += 1
            if not (me and me['seen'] == now):
                self.db.execute('INSERT INTO live_people(live,user_id,uid,seen,joined) VALUES(?,?,?,?,?) ON CONFLICT(live,user_id) DO UPDATE SET joined=CASE WHEN live_people.seen<=? THEN excluded.joined ELSE live_people.joined END,seen=excluded.seen',
                                (live_id, user['id'], secrets.randbelow(2000000000) + 1000, now, now, now - HERE))
        line = self.all('SELECT q.*, u.nick, p.uid FROM live_queue q JOIN users u ON u.id=q.user_id LEFT JOIN live_people p ON p.live=q.live AND p.user_id=q.user_id WHERE q.live=? ORDER BY q.created, q.rowid', live_id)
        waiting, mic, own = [q for q in line if q['state'] == 'waiting'], next((q for q in line if q['state'] == 'on'), None), next((q for q in line if q['user_id'] == user['id']), None)
        boss = host or user['role'] == 'admin'
        talk = self.talk_state(mic, MIC_MAX) if mic else None
        mine = bool(mic) and mic['user_id'] == user['id']
        # 剩多久会看得出余额：只有本人一直看得到；老师在最后两分钟看得到，好收尾；别人看到的是最长时间
        left = talk['left'] if mic and (mine or host and talk['low']) else mic['changed'] + MIC_MAX - now if mic else 0
        stat = self.one('SELECT mics, created FROM hosts WHERE user_id=?', live['host_id'])
        near = self.all("SELECT x.nick, p.joined, p.user_id FROM live_people p JOIN users x ON x.id=p.user_id WHERE p.live=? AND p.kicked=0 AND p.seen>? AND x.role<>'admin' ORDER BY p.joined DESC LIMIT 4", live_id, now - HERE)
        came = next((p['nick'] for p in near if p['joined'] > now - 6 and p['user_id'] != user['id']), '')
        inside = bool(mic) and (host or mic['user_id'] == user['id'])      # 私人专线里的两个人
        says = self.all('SELECT s.*, u.nick FROM live_says s JOIN users u ON u.id=s.user_id WHERE s.live=? ORDER BY s.id DESC LIMIT 50', live_id)
        out = {**self.host_card({**dict(live), 'user_id': live['host_id']}, user), 'id': live_id, 'mics': stat['mics'], 'days': (now - stat['created']) // 86400, 'topic': live['topic'], 'notice': live['notice'], 'people': [p['nick'] for p in near], 'came': came,
               'order': ['私人专线' if q['private'] else q['nick'] for q in waiting], 'secs': now - live['opened'], 'here': here, 'waiting': len(waiting),
               'away': not host and live['seen'] <= now - 12, 'mic': {'nick': mic['nick'] if inside or boss or not mic['private'] else '私人专线', 'uid': mic['uid'] if inside or not mic['private'] else 0, 'private': bool(mic['private']), 'left': left, 'low': talk['low'] and (mine or host), 'me': mic['user_id'] == user['id']} if mic else None,
               'says': [{'id': s['id'], 'nick': s['nick'], 'text': s['text'], 'host': s['user_id'] == live['host_id'], 'me': s['user_id'] == user['id']} for s in reversed(says)],
               'my': {'role': 'host' if host else user['role'], 'hushed': bool(me and me['hushed']), 'state': own['state'] if own else '', 'private': bool(own and own['private']), 'line': mic['id'] if inside and mic['private'] else '', 'place': waiting.index(own) + 1 if own in waiting else 0,
                      'left': own['changed'] + INVITE - now if own and own['state'] == 'invited' else 0,
                      'talk': {'id': talk['id'], 'minutes': talk['minutes']} if mine else None, 'can': [self.can_talk(user['id'], p) for p in (0, 1)] if self.mock_pay and not boss else None}}
        if boss:
            out['line'] = [{'id': q['id'], 'nick': q['nick'], 'ask': q['ask'], 'tool': self.tool_name(q['tool']), 'look': bool(q['facts']), 'private': bool(q['private']), 'state': q['state'], 'secs': now - q['created']} for q in line]
        return out

    def live_leave(self, user, _, live_id):
        if not self.plaza:
            raise Err(503, '连麦广场还没有开放')
        self.talk_bill(MIC_MAX)
        self.db.execute('DELETE FROM live_queue WHERE live=? AND user_id=?', (live_id, user['id']))
        self.db.execute('UPDATE live_people SET seen=0 WHERE live=? AND user_id=?', (live_id, user['id']))

    def live_voice(self, user, _, live_id):
        """声音凭证。只有老师和当前上麦的人有说话的权限。私人专线用单独的频道，别人拿不到那个频道的凭证。"""
        live, me = self.live_in(user, live_id)
        if not all(self.agora):
            raise Err(503, '还没有填声网资料，现在没有声音')
        host = live['host_id'] == user['id']
        mic = self.one("SELECT id,user_id,private FROM live_queue WHERE live=? AND state='on'", live_id)
        speak = host or bool(mic and mic['user_id'] == user['id'])
        uid = HOST_UID if host else me['uid']
        channel = 'zhanbu_' + live_id + ('_' + mic['id'] if mic and mic['private'] and speak else '')
        return {'appId': self.agora[0], 'channel': channel, 'uid': uid, 'speak': speak, 'token': build_token(*self.agora, channel, uid, TOKEN_SECONDS, speak)}

    def live_say(self, user, data, live_id):
        _, me = self.live_in(user, live_id)
        words = text(data, 'text', '想说的话', 100)
        if me and me['hushed']:
            raise Err(403, '老师让你先不要在公屏发言')
        if self.plaza_nice(words, '公屏'):
            return {'care': CARE + '这句话没有发出去。'}
        self.limit(f'say {user["id"]}', 12, 60)
        self.db.execute('INSERT INTO live_says(live,user_id,text,created) VALUES(?,?,?,?)', (live_id, user['id'], words, self.now()))
        self.db.execute('DELETE FROM live_says WHERE live=? AND id<=(SELECT max(id) FROM live_says WHERE live=?)-2000', (live_id, live_id))

    # ---------- 排麦和上麦 ----------
    def live_line(self, user, data, live_id):
        live, me = self.live_in(user, live_id)
        if live['host_id'] == user['id'] or user['role'] == 'admin':
            raise Err(400, '这个账号不用排麦')
        ask = text(data, 'ask', '想聊什么', 60)
        if data.get('agreed') is not True:
            raise Err(400, '请先勾选确认')
        private = data.get('private') is True
        if self.plaza_nice(ask, '想聊的事'):
            return {'care': CARE + '这次没有排上，请先联系上面的热线。'}
        tool, facts = '', ''
        if isinstance(data.get('record'), str):
            r = self.mine(user, data['record'])
            tool, facts = r['tool'], r['facts']
        elif data.get('seal'):
            tool, raw = self.sealed(data)
            facts = json.dumps(raw, ensure_ascii=False)
        if tool == 'pair':
            raise Err(400, '合盘里有别人的出生资料，不能带给老师')
        if tool in BIRTH and data.get('birthOk') is not True:
            raise Err(400, '这份结果里有你的出生资料，要勾选同意才能带给老师')
        old = self.one('SELECT live FROM live_queue WHERE user_id=?', user['id'])
        if old:
            raise Err(409, '你已经在排麦了' if old['live'] == live_id else '你在另一个房间排着麦')
        if self.one('SELECT count(*) n FROM live_queue WHERE live=?', live_id)['n'] >= MAX_QUEUE:
            raise Err(409, '排麦的人满了，请过会儿再来')
        self.need_minute(user, private)
        self.limit(f'line {user["id"]}', 20)
        self.db.execute('INSERT INTO live_queue(id,live,user_id,ask,tool,facts,created,changed,private) VALUES(?,?,?,?,?,?,?,?,?)', (secrets.token_hex(12), live_id, user['id'], ask, tool, facts, self.now(), self.now(), int(private)))
        self.count('连麦：排麦')
        return {'care': ''}

    def live_accept(self, user, _, live_id):
        live, _ = self.live_in(user, live_id)
        row = self.one('SELECT id,state,private FROM live_queue WHERE live=? AND user_id=?', live_id, user['id'])
        if row and row['state'] == 'on':
            return
        if not row or row['state'] != 'invited':
            raise Err(409, '等太久了，请重新排麦' if not row else '还没轮到你')
        self.need_minute(user, row['private'])
        self.db.execute("UPDATE live_queue SET state='on',changed=? WHERE id=?", (self.now(), row['id']))
        self.db.execute('UPDATE hosts SET mics=mics+1 WHERE user_id=?', (live['host_id'],))
        self.count('连麦：上麦')

    def live_off(self, user, _, live_id):
        if not self.plaza:
            raise Err(503, '连麦广场还没有开放')
        self.talk_bill(MIC_MAX)
        self.db.execute('DELETE FROM live_queue WHERE live=? AND user_id=?', (live_id, user['id']))

    def live_look(self, user, _, live_id, line_id):
        """用户自己选了带过来的那份结果，只有老师能看。"""
        live, _ = self.live_in(user, live_id)
        if live['host_id'] != user['id']:
            raise Err(403, '只有老师能看')
        row = self.one("SELECT tool,facts FROM live_queue WHERE id=? AND live=? AND facts<>''", line_id, live_id)
        if not row:
            raise Err(404, '对方已经离开，或者没有带结果')
        tool, facts = row['tool'], json.loads(row['facts'])
        return lambda: {'tool': tool, 'view': self.look(tool, facts)}

    # ---------- 管理 ----------
    def live_manage(self, user, data, live_id):
        live, _ = self.live_in(user, live_id)
        host, act = live['host_id'] == user['id'], data.get('act')
        if not (host or user['role'] == 'admin'):
            raise Err(403, '只有老师能管理房间')
        if act == 'close':
            self.db.execute('DELETE FROM lives WHERE id=?', (live_id,))
            return
        if act == 'down':
            self.db.execute("DELETE FROM live_queue WHERE live=? AND state<>'waiting'", (live_id,))
            return
        line = self.one('SELECT * FROM live_queue WHERE id=? AND live=?', data['line'], live_id) if isinstance(data.get('line'), str) else None
        say = self.one('SELECT * FROM live_says WHERE id=? AND live=?', data['say'], live_id) if type(data.get('say')) is int else None
        if not (line or say):
            raise Err(404, '对方已经离开，或者这句话已经删了')
        if act == 'invite' and line and host:
            if self.one("SELECT 1 FROM live_queue WHERE live=? AND state<>'waiting'", live_id):
                raise Err(409, '麦上还有人，请先请对方下麦')
            self.db.execute("UPDATE live_queue SET state='invited',changed=? WHERE id=?", (self.now(), line['id']))
        elif act == 'skip' and line:
            self.db.execute('DELETE FROM live_queue WHERE id=?', (line['id'],))
        elif act == 'erase' and say:
            self.db.execute('DELETE FROM live_says WHERE id=?', (say['id'],))
        elif act in ('hush', 'kick'):
            who = (line or say)['user_id']
            if who in (live['host_id'], user['id']):
                raise Err(400, '不能对老师或自己这样做')
            if act == 'hush':
                self.db.execute('UPDATE live_people SET hushed=1 WHERE live=? AND user_id=?', (live_id, who))
            else:
                self.db.execute('UPDATE live_people SET kicked=1 WHERE live=? AND user_id=?', (live_id, who))
                self.db.execute('DELETE FROM live_queue WHERE live=? AND user_id=?', (live_id, who))
                self.db.execute('DELETE FROM live_says WHERE live=? AND user_id=?', (live_id, who))
        else:
            raise Err(400, '请求格式不对')

    def live_report(self, user, data, live_id):
        live, _ = self.live_in(user, live_id)
        what, reason = data.get('what'), text(data, 'reason', '发生了什么', 200)
        if what == 'host':
            who = live['host_id']
        elif what == 'mic':
            row = self.one("SELECT user_id FROM live_queue WHERE live=? AND state='on'", live_id)
            who = row and row['user_id']
        else:
            row = self.one('SELECT user_id FROM live_says WHERE id=? AND live=?', data.get('say') if type(data.get('say')) is int else 0, live_id)
            who = row and row['user_id']
        if not who:
            raise Err(404, '对方已经离开了')
        if who == user['id']:
            raise Err(400, '不能举报自己')
        self.limit(f'report {user["id"]}', 5)
        says = self.all('SELECT u.nick, s.text FROM live_says s JOIN users u ON u.id=s.user_id WHERE s.live=? ORDER BY s.id DESC LIMIT 20', live_id)
        self.db.execute('INSERT INTO live_reports(id,target,nick,room,what,reason,says,created) VALUES(?,?,?,?,?,?,?,?)',
                        (secrets.token_hex(12), who, self.one('SELECT nick FROM users WHERE id=?', who)['nick'], f"{live['nick']}：{live['topic']}", what if what in ('host', 'mic') else 'say', reason,
                         json.dumps([[s['nick'], s['text']] for s in reversed(says)], ensure_ascii=False), self.now()))

    # ---------- 后台 ----------
    def admin_plaza(self, user, _):
        if not self.plaza:
            return {'on': False}
        rooms = self.plaza_list(user, None)['rooms']
        return {'on': True, 'wallet': self.wallet_stats() if self.mock_pay else None, 'voice': all(self.agora), 'rooms': rooms, 'keepDays': REPORT_DAYS,
                'hosts': [{**{k: r[k] for k in r.keys() if k not in ('has_photo', 'photo_at')}, 'photo': f'/plaza-photo/{r["id"]}-{r["photo_at"]}.jpg' if r['has_photo'] and not r['photo_ok'] else ''} for r in self.all("SELECT h.photo IS NOT NULL has_photo, h.photo_ok, h.photo_at, h.tags, h.user_id id, u.nick, u.name account, h.title, h.intro, h.about, h.state, h.note, h.created FROM hosts h JOIN users u ON u.id=h.user_id WHERE h.state<>'rejected' ORDER BY h.state<>'pending', h.created")],
                'reports': [{**dict(r), 'says': json.loads(r['says'])} for r in self.all('SELECT r.id, r.target, r.nick, u.name account, r.room, r.what, r.reason, r.says, r.created FROM live_reports r LEFT JOIN users u ON u.id=r.target WHERE r.handled IS NULL ORDER BY r.created LIMIT 100')],
                'bans': [dict(r) for r in self.all('SELECT b.user_id id, u.nick, u.name account FROM live_bans b JOIN users u ON u.id=b.user_id ORDER BY b.created DESC')]}

    def admin_plaza_do(self, _, data):
        self.plaza_ready()
        act, key = data.get('act'), data.get('id')
        if act in ('approve', 'reject', 'off', 'on') and type(key) is int:
            want, state = {'approve': ('pending', 'ok'), 'reject': ('pending', 'rejected'), 'off': ('ok', 'off'), 'on': ('off', 'ok')}[act]
            note = text(data, 'note', '没通过的原因', 100) if act == 'reject' else ''
            if not self.db.execute('UPDATE hosts SET state=?,note=? WHERE user_id=? AND state=?', (state, note, key, want)).rowcount:
                raise Err(409, '状态已经变了，请刷新')
            if act == 'approve':
                self.db.execute('UPDATE hosts SET photo_ok=1 WHERE user_id=? AND photo IS NOT NULL', (key,))
            if act == 'off':
                self.db.execute('DELETE FROM lives WHERE host_id=?', (key,))
        elif act in ('photo_ok', 'photo_no') and type(key) is int:
            self.db.execute('UPDATE hosts SET photo_ok=1 WHERE user_id=? AND photo IS NOT NULL' if act == 'photo_ok' else 'UPDATE hosts SET photo=NULL,photo_ok=0 WHERE user_id=?', (key,))
        elif act == 'handled' and isinstance(key, str):
            self.db.execute('UPDATE live_reports SET handled=? WHERE id=?', (self.now(), key))
        elif act == 'ban' and type(key) is int:
            row = self.one('SELECT role FROM users WHERE id=?', key)
            if not row or row['role'] == 'admin':
                raise Err(404, '没有这个用户')
            self.db.execute('INSERT OR IGNORE INTO live_bans VALUES(?,?)', (key, self.now()))
            self.db.execute("UPDATE hosts SET state='off' WHERE user_id=? AND state='ok'", (key,))
            self.db.execute('DELETE FROM lives WHERE host_id=?', (key,))
            self.db.execute('DELETE FROM live_queue WHERE user_id=?', (key,))
        elif act == 'unban' and type(key) is int:
            self.db.execute('DELETE FROM live_bans WHERE user_id=?', (key,))
        else:
            raise Err(400, '请求格式不对')
