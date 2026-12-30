"""社区、和老师私聊、消息、签到和星币、亲友档案。App 继承这里的 Social。和连麦广场一起开关。

帖子先审后发（管理员发的、老师发的纯文字直接显示），评论直接显示、可以举报。每篇最多三张图，没审核的图只有本人和管理员打得开；不收视频。没有图的帖子，封面由网页自己画。
私聊只在用户和审核过的老师之间，管理员平时看不到；被举报时，才把最后 20 句留给管理员。
星币只能靠签到和参与得到，不能买，也不能换钱；换来的是模拟的连麦时长。
"""
import base64
import binascii
import json
import re
import secrets
from datetime import timedelta

from common import CARE, Err, text

BOARDS = [      # 键、名称、一句话
    ('heart', '说说心事', '不想跟熟人说的，写在这里，可以匿名'),
    ('star', '星座日常', '你身边的十二星座，都是什么样'),
    ('love', '感情里的事', '相处、吵架、分开、重新开始'),
    ('read', '一起看盘', '看完塔罗、星盘、卦象，聊聊你怎么想'),
    ('work', '工作和选择', '换工作、做决定、和同事相处'),
    ('later', '后来怎么样了', '当时问的那件事，现在有结果了吗'),
]
BOARD = {b[0]: b for b in BOARDS}
QUIZ = {'love': '恋爱里的你是什么样', 'crush': '暧昧期，你在等什么', 'again': '想复合，还是舍不得', 'move': '主动这件事，你卡在哪', 'mines': '你在感情里容易踩哪种坑', 'still': '你对 TA 还动心吗',
        'fight': '吵架以后，你是哪种人', 'wait': '你在感情里最需要什么', 'rest': '你最近适合怎么休息', 'choose': '你习惯怎么做决定'}      # 题目在 web/quiz.js
PAGE = 20
SAY_PAGE = 50
PICS, PIC_MAX, PIC_SIDE = 3, 200000, 2000      # 每篇几张、每张多少字节、最长的边
KEEP_DAYS = 90      # 私聊和提醒最多留这么多天没有新动静
UNANSWERED = 10     # 老师没回之前，最多连着发这么多句
PEOPLE = 20
SIGN, WEEK = 2, 10                      # 每天签到，连着七天再加
SAY_MOST, SAY_LONG, POST = 5, 10, 5     # 每天前几条评论各 1 枚、至少几个字；帖子通过审核
SHOP = {'3': (3, 30), '10': (10, 90)}   # 分钟、多少星币

SCHEMA = """
CREATE TABLE IF NOT EXISTS posts(id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, board TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, tool TEXT NOT NULL, anon INTEGER NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('wait','ok')), created INTEGER NOT NULL, likes_n INTEGER NOT NULL DEFAULT 0, talks_n INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS posts_board ON posts(state, board, created);
CREATE TABLE IF NOT EXISTS post_pics(id TEXT PRIMARY KEY, post TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, n INTEGER NOT NULL, w INTEGER NOT NULL, h INTEGER NOT NULL, pic BLOB NOT NULL);
CREATE INDEX IF NOT EXISTS post_pics_post ON post_pics(post, n);
CREATE TABLE IF NOT EXISTS post_likes(post TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(post, user_id));
CREATE TABLE IF NOT EXISTS comments(id INTEGER PRIMARY KEY AUTOINCREMENT, post TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS comments_post ON comments(post, id);
CREATE TABLE IF NOT EXISTS board_follows(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, board TEXT NOT NULL, PRIMARY KEY(user_id, board));
CREATE TABLE IF NOT EXISTS notices(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL, link TEXT NOT NULL, seen INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS chats(id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, host_id INTEGER NOT NULL REFERENCES hosts(user_id) ON DELETE CASCADE, blocked INTEGER NOT NULL DEFAULT 0,
  user_seen INTEGER NOT NULL DEFAULT 0, host_seen INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL, UNIQUE(user_id, host_id));
CREATE TABLE IF NOT EXISTS chat_says(id INTEGER PRIMARY KEY AUTOINCREMENT, chat TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE, user_id INTEGER NOT NULL, text TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS chat_says_chat ON chat_says(chat, id);
CREATE TABLE IF NOT EXISTS social_reports(id TEXT PRIMARY KEY, target INTEGER REFERENCES users(id) ON DELETE SET NULL, nick TEXT NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL, reason TEXT NOT NULL, says TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS coin_log(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, what TEXT NOT NULL, n INTEGER NOT NULL, ref TEXT NOT NULL UNIQUE, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS coin_log_user ON coin_log(user_id, id);
CREATE TABLE IF NOT EXISTS people(id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, birth TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TRIGGER IF NOT EXISTS post_likes_ins AFTER INSERT ON post_likes BEGIN UPDATE posts SET likes_n=likes_n+1 WHERE id=NEW.post; END;
CREATE TRIGGER IF NOT EXISTS post_likes_del AFTER DELETE ON post_likes BEGIN UPDATE posts SET likes_n=MAX(0,likes_n-1) WHERE id=OLD.post; END;
CREATE TRIGGER IF NOT EXISTS comments_ins AFTER INSERT ON comments BEGIN UPDATE posts SET talks_n=talks_n+1 WHERE id=NEW.post; END;
CREATE TRIGGER IF NOT EXISTS comments_del AFTER DELETE ON comments BEGIN UPDATE posts SET talks_n=MAX(0,talks_n-1) WHERE id=OLD.post; END;
"""
ADDED = [('posts', 'likes_n', 'INTEGER NOT NULL DEFAULT 0'), ('posts', 'talks_n', 'INTEGER NOT NULL DEFAULT 0')]
TRIGGERS = """
CREATE TRIGGER IF NOT EXISTS post_likes_ins AFTER INSERT ON post_likes BEGIN UPDATE posts SET likes_n=likes_n+1 WHERE id=NEW.post; END;
CREATE TRIGGER IF NOT EXISTS post_likes_del AFTER DELETE ON post_likes BEGIN UPDATE posts SET likes_n=MAX(0,likes_n-1) WHERE id=OLD.post; END;
CREATE TRIGGER IF NOT EXISTS comments_ins AFTER INSERT ON comments BEGIN UPDATE posts SET talks_n=talks_n+1 WHERE id=NEW.post; END;
CREATE TRIGGER IF NOT EXISTS comments_del AFTER DELETE ON comments BEGIN UPDATE posts SET talks_n=MAX(0,talks_n-1) WHERE id=OLD.post; END;
"""


def upgrade(db):
    added = False
    for table, name, kind in ADDED:
        if name not in [r[1] for r in db.execute(f'PRAGMA table_info({table})')]:
            db.execute(f'ALTER TABLE {table} ADD COLUMN {name} {kind}')
            added = True
    db.executescript(TRIGGERS)
    if added:
        db.execute('UPDATE posts SET likes_n=(SELECT count(*) FROM post_likes l WHERE l.post=posts.id), talks_n=(SELECT count(*) FROM comments c WHERE c.post=posts.id)')
        db.commit()
ID = '([0-9a-f]{24})'
ROUTES = [
    ('GET', '/api/boards', '', 'boards'),
    ('POST', '/api/boards/follow', 'any', 'board_follow'),
    ('GET', '/api/posts', '', 'posts'),
    ('POST', '/api/posts', 'any', 'post_new'),
    ('GET', '/api/posts/' + ID, '', 'post_one'),
    ('POST', '/api/posts/' + ID + '/like', 'any', 'post_like'),
    ('POST', '/api/posts/' + ID + '/say', 'any', 'post_say'),
    ('POST', '/api/posts/' + ID + '/delete', 'any', 'post_delete'),
    ('POST', '/api/report', 'any', 'social_report'),
    ('GET', '/api/unread', 'any', 'unread'),
    ('GET', '/api/notices', 'any', 'notices'),
    ('POST', '/api/chats', 'any', 'chat_open'),
    ('GET', '/api/chats/' + ID, 'any', 'chat_one'),
    ('POST', '/api/chats/' + ID, 'any', 'chat_say'),
    ('POST', '/api/chats/' + ID + '/block', 'any', 'chat_block'),
    ('POST', '/api/chats/' + ID + '/delete', 'any', 'chat_delete'),
    ('GET', '/api/coins', 'any', 'coins'),
    ('POST', '/api/coins/sign', 'any', 'coin_sign'),
    ('POST', '/api/coins/shop', 'any', 'coin_shop'),
    ('GET', '/api/people', 'any', 'people'),
    ('POST', '/api/people', 'any', 'people_add'),
    ('POST', '/api/people/' + ID + '/delete', 'any', 'people_delete'),
    ('GET', '/api/quiz', '', 'quiz'),
    ('POST', '/api/quiz', '', 'quiz_done'),
    ('GET', '/api/mine', 'any', 'mine_counts'),
    ('GET', '/api/admin/social', 'admin', 'admin_social'),
    ('POST', '/api/admin/social', 'admin', 'admin_social_do'),
]
CARD = '''SELECT p.*, u.nick, u.role, EXISTS(SELECT 1 FROM hosts h WHERE h.user_id=p.user_id AND h.state='ok') teacher,
  p.likes_n likes, p.talks_n talks FROM posts p JOIN users u ON u.id=p.user_id '''


def clean_jpeg(raw):
    """去掉拍摄地点、手机型号这类附加信息，返回（图片，宽，高）；不是能用的 JPEG 就返回 None。网页已经去过一遍，这里不靠它。"""
    if raw[:2] != b'\xff\xd8':
        return None
    out, at, size = [raw[:2]], 2, None
    while at + 4 <= len(raw) and raw[at] == 0xFF:
        mark, end = raw[at + 1], at + 2 + int.from_bytes(raw[at + 2:at + 4], 'big')
        if mark < 0xC0 or 0xD0 <= mark <= 0xD9 or end < at + 4 or end > len(raw):
            return None
        if mark in (0xC0, 0xC1, 0xC2) and end >= at + 10:
            size = int.from_bytes(raw[at + 7:at + 9], 'big'), int.from_bytes(raw[at + 5:at + 7], 'big')
        if mark == 0xDA:
            stop = raw.find(b'\xff\xd9', end)      # 结尾后面多出来的也不要
            if stop < 0 or not size or not all(0 < v <= PIC_SIDE for v in size):
                return None
            return b''.join(out) + raw[at:stop + 2], *size
        if mark != 0xFE and not (0xE1 <= mark <= 0xEF and mark != 0xEE):
            out.append(raw[at:end])
        at = end
    return None


class Social:
    def social_ready(self, user=None, write=False):
        if not self.plaza:
            raise Err(503, '社区还没有开放')
        if write and self.one('SELECT 1 FROM live_bans WHERE user_id=?', user['id']):
            raise Err(403, '你暂时不能发言，有疑问请联系管理员')

    def notify(self, user_id, words, link):
        self.db.execute('INSERT INTO notices(user_id,text,link,created) VALUES(?,?,?,?)', (user_id, words, link, self.now()))
        self.db.execute('DELETE FROM notices WHERE user_id=? AND (created<? OR id NOT IN (SELECT id FROM notices WHERE user_id=? ORDER BY id DESC LIMIT 100))', (user_id, self.now() - KEEP_DAYS * 86400, user_id))

    # ---------- 话题和帖子 ----------
    def boards(self, user, _):
        self.social_ready()
        n = {r['board']: r['n'] for r in self.all("SELECT board, count(*) n FROM posts WHERE state='ok' GROUP BY board")}
        fans = {r['board']: r['n'] for r in self.all('SELECT board, count(*) n FROM board_follows GROUP BY board')}
        mine = {r['board'] for r in self.all('SELECT board FROM board_follows WHERE user_id=?', user['id'])} if user else set()
        return {'boards': [{'key': k, 'name': name, 'say': say, 'posts': n.get(k, 0), 'fans': fans.get(k, 0), 'followed': k in mine} for k, name, say in BOARDS]}

    def board_follow(self, user, data):
        self.social_ready()
        if data.get('board') not in BOARD:
            raise Err(400, '没有这个话题')
        if data.get('on') is True:
            self.db.execute('INSERT OR IGNORE INTO board_follows VALUES(?,?)', (user['id'], data['board']))
        else:
            self.db.execute('DELETE FROM board_follows WHERE user_id=? AND board=?', (user['id'], data['board']))

    def pics_of(self, post_id):
        return [{'src': f'/post-pic/{p["id"]}.jpg', 'w': p['w'], 'h': p['h']} for p in self.all('SELECT id, w, h FROM post_pics WHERE post=? ORDER BY n', post_id)]

    def read_pics(self, data):
        pics = data.get('pics') or []
        if not isinstance(pics, list) or len(pics) > PICS:
            raise Err(400, f'每篇最多放 {PICS} 张图片')
        out = []
        for i, p in enumerate(pics, 1):
            try:
                raw = base64.b64decode(p if isinstance(p, str) else '', validate=True)
            except (binascii.Error, ValueError):
                raw = b''
            pic = clean_jpeg(raw) if len(raw) <= PIC_MAX else None
            if not pic:
                raise Err(400, f'第 {i} 张图片用不了，请换一张')
            out.append(pic)
        return out

    def post_pic(self, token, pic_id):
        """返回（图片，是不是已经公开）。没审核的，只给本人和管理员。"""
        with self.lock:
            r = self.plaza and self.one('SELECT i.pic, p.user_id, p.state FROM post_pics i JOIN posts p ON p.id=i.post WHERE i.id=?', pic_id)
            if r and r['state'] != 'ok':
                user = self.who(token)
                if not user or (user['id'] != r['user_id'] and user['role'] != 'admin'):
                    r = None
        return (bytes(r['pic']), r['state'] == 'ok') if r else None

    def post_card(self, r, user, whole=False):
        """匿名帖不带称呼、身份和账号编号，只有本人知道是自己的。"""
        body = r['body'] if whole or len(r['body']) <= 80 else r['body'][:80] + '…'
        return {'id': r['id'], 'board': r['board'], 'boardName': BOARD[r['board']][1], 'title': r['title'], 'body': body, 'pics': self.pics_of(r['id']), 'tool': r['tool'], 'toolName': self.tool_name(r['tool']), 'anon': bool(r['anon']),
                'nick': '匿名' if r['anon'] else r['nick'], 'who': '' if r['anon'] else 'admin' if r['role'] == 'admin' else 'host' if r['teacher'] else '', 'host': r['user_id'] if r['teacher'] and not r['anon'] else 0,
                'likes': r['likes'], 'talks': r['talks'], 'wait': r['state'] == 'wait', 'created': r['created'], 'mine': bool(user) and r['user_id'] == user['id'],
                'liked': bool(user and self.one('SELECT 1 FROM post_likes WHERE post=? AND user_id=?', r['id'], user['id']))}

    def posts(self, user, data):
        self.social_ready()
        where, args, who = "p.state='ok'", [], data.get('who')
        if who in ('mine', 'liked', 'said'):
            if not user:
                raise Err(401, '请先登录')
            where = {'mine': 'p.user_id=?', 'liked': "p.state='ok' AND p.id IN (SELECT post FROM post_likes WHERE user_id=?)", 'said': "p.state='ok' AND p.id IN (SELECT post FROM comments WHERE user_id=?)"}[who]
            args.append(user['id'])
        if data.get('board'):
            if data['board'] not in BOARD:
                raise Err(400, '没有这个话题')
            where += ' AND p.board=?'
            args.append(data['board'])
        page = int(data['page']) if re.fullmatch(r'\d{1,3}', str(data.get('page', ''))) else 0
        order = 'p.created DESC, p.rowid DESC'
        if data.get('sort') == 'hot':      # 有人回应的靠前，每过半天往后退一点
            order = f'likes + talks*2 - ({self.now()}-p.created)/43200.0 DESC, ' + order
        rows = self.all(f'{CARD} WHERE {where} ORDER BY {order} LIMIT ? OFFSET ?', *args, PAGE + 1, page * PAGE)
        return {'posts': [self.post_card(r, user) for r in rows[:PAGE]], 'more': len(rows) > PAGE}

    def post_new(self, user, data):
        self.social_ready(user, True)
        if data.get('board') not in BOARD:
            raise Err(400, '请选一个话题')
        title, body = text(data, 'title', '标题', 30), text(data, 'body', '正文', 1000)
        tool = data.get('tool') or ''
        try:
            self.tool_name(tool)
        except (KeyError, TypeError):
            raise Err(400, '请求格式不对') from None
        if self.plaza_nice(title + ' / ' + body, '帖子'):
            return {'care': CARE + '这篇没有发出去。'}
        pics = self.read_pics(data)
        self.limit(f'post {user["id"]}', 5, 86400)
        straight = user['role'] == 'admin' or not pics and bool(self.one("SELECT 1 FROM hosts WHERE user_id=? AND state='ok'", user['id']))
        anon = data.get('anon') is True and user['role'] != 'admin'
        post_id = secrets.token_hex(12)
        self.db.execute('INSERT INTO posts(id,user_id,board,title,body,tool,anon,state,created) VALUES(?,?,?,?,?,?,?,?,?)', (post_id, user['id'], data['board'], title, body, tool, int(anon), 'ok' if straight else 'wait', self.now()))
        self.db.executemany('INSERT INTO post_pics VALUES(?,?,?,?,?,?)', [(secrets.token_hex(12), post_id, n, w, h, pic) for n, (pic, w, h) in enumerate(pics)])
        self.count('社区：发帖')
        if straight:
            self.earn(user['id'], '发帖', POST, 'post:' + post_id)
        return {'id': post_id, 'wait': not straight, 'care': ''}

    def post_row(self, user, post_id, live=True):
        self.social_ready()
        r = self.one(CARD + 'WHERE p.id=?', post_id)
        own = r and user and (r['user_id'] == user['id'] or user['role'] == 'admin')
        if not r or (r['state'] != 'ok' and (live or not own)):
            raise Err(404, '这篇帖子不在了，或者还在审核')
        return r

    def post_one(self, user, data, post_id):
        r = self.post_row(user, post_id, False)
        before = int(data['before']) if data and re.fullmatch(r'\d{1,12}', str(data.get('before', ''))) else None
        limit = max(1, min(200, int(data['limit']))) if data and re.fullmatch(r'\d{1,3}', str(data.get('limit', ''))) else SAY_PAGE
        sql = "SELECT c.*, u.nick, u.role, EXISTS(SELECT 1 FROM hosts h WHERE h.user_id=c.user_id AND h.state='ok') teacher FROM comments c JOIN users u ON u.id=c.user_id WHERE c.post=?"
        args = [post_id]
        if before is not None:
            sql += ' AND c.id<?'
            args.append(before)
        rows = self.all(sql + ' ORDER BY c.id DESC LIMIT ?', *args, limit + 1)
        more_says = len(rows) > limit
        rows = rows[:limit]
        says = []
        for c in reversed(rows):
            author = c['user_id'] == r['user_id']
            hide = author and r['anon']      # 匿名帖的楼主回评论，也不能露出称呼和身份
            says.append({'id': c['id'], 'nick': '匿名' if hide else c['nick'], 'author': author, 'who': '' if hide else 'admin' if c['role'] == 'admin' else 'host' if c['teacher'] else '', 'text': c['text'], 'created': c['created'],
                         'mine': bool(user) and c['user_id'] == user['id'], 'canDelete': bool(user) and (user['id'] in (c['user_id'], r['user_id']) or user['role'] == 'admin')})
        return {'post': self.post_card(r, user, True), 'says': says, 'moreSays': more_says, 'totalSays': r['talks']}

    def post_like(self, user, data, post_id):
        self.post_row(user, post_id)
        self.limit(f'like {user["id"]}', 120)
        if data.get('on') is True:
            self.db.execute('INSERT OR IGNORE INTO post_likes VALUES(?,?)', (post_id, user['id']))
        else:
            self.db.execute('DELETE FROM post_likes WHERE post=? AND user_id=?', (post_id, user['id']))
        return {'likes': self.one('SELECT likes_n n FROM posts WHERE id=?', post_id)['n']}

    def post_say(self, user, data, post_id):
        self.social_ready(user, True)
        r, words = self.post_row(user, post_id), text(data, 'text', '评论', 200)
        if self.plaza_nice(words, '评论'):
            return {'care': CARE + '这条评论没有发出去。', 'coins': 0}
        self.limit(f'comment {user["id"]}', 20)
        fresh = not self.one('SELECT 1 FROM comments WHERE user_id=? AND text=?', user['id'], words)
        self.db.execute('INSERT INTO comments(post,user_id,text,created) VALUES(?,?,?,?)', (post_id, user['id'], words, self.now()))
        self.count('社区：评论')
        own = r['user_id'] == user['id']
        if not own:
            self.notify(r['user_id'], f'{user["nick"]}评论了你的《{r["title"]}》', 'post/' + post_id)
        return {'care': '', 'coins': self.coin_say(user) if fresh and not own and len(words) >= SAY_LONG else 0}

    def post_delete(self, user, data, post_id):
        r = self.post_row(user, post_id, False)
        if type(data.get('say')) is int:
            c = self.one('SELECT user_id FROM comments WHERE id=? AND post=?', data['say'], post_id)
            if not c:
                raise Err(404, '这条评论已经删了')
            if user['id'] not in (c['user_id'], r['user_id']) and user['role'] != 'admin':
                raise Err(403, '只能删自己的评论')
            self.db.execute('DELETE FROM comments WHERE id=?', (data['say'],))
            return
        if r['user_id'] != user['id'] and user['role'] != 'admin':
            raise Err(403, '只能删自己的帖子')
        self.db.execute('DELETE FROM posts WHERE id=?', (post_id,))

    # ---------- 举报 ----------
    def social_report(self, user, data):
        self.social_ready()
        kind, ref, reason = data.get('kind'), str(data.get('ref', '')), text(data, 'reason', '发生了什么', 200)
        if kind == 'post':
            r = self.post_row(user, ref)
            who, says = r['user_id'], [[r['title'], r['body']]]
        elif kind == 'say' and re.fullmatch(r'\d{1,12}', ref):
            r = self.one("SELECT c.user_id, c.text FROM comments c JOIN posts p ON p.id=c.post WHERE c.id=? AND p.state='ok'", int(ref))
            who, says = (r['user_id'], [['评论', r['text']]]) if r else (None, [])
        elif kind == 'chat':
            c = self.chat_of(user, ref)
            who = c['host_id'] if c['user_id'] == user['id'] else c['user_id']
            says = [['对方' if s['user_id'] == who else '举报的人', s['text']] for s in reversed(self.all('SELECT * FROM chat_says WHERE chat=? ORDER BY id DESC LIMIT 20', ref))]
        else:
            raise Err(400, '请求格式不对')
        if not who:
            raise Err(404, '这条内容已经删了')
        if who == user['id']:
            raise Err(400, '不能举报自己')
        self.limit(f'report-dup {user["id"]} {kind} {ref}', 1, 3600)
        self.limit(f'report {user["id"]}', 5)
        self.db.execute('INSERT INTO social_reports VALUES(?,?,?,?,?,?,?,?)', (secrets.token_hex(12), who, self.one('SELECT nick FROM users WHERE id=?', who)['nick'], kind, ref, reason, json.dumps(says, ensure_ascii=False), self.now()))

    # ---------- 和老师私聊 ----------
    def chat_of(self, user, chat_id):
        self.social_ready()
        c = self.one('SELECT * FROM chats WHERE id=? AND ? IN (user_id, host_id)', chat_id, user['id'])
        if not c:
            raise Err(404, '这段私聊不在了')
        return c

    def chat_open(self, user, data):
        self.social_ready(user, True)
        host = data.get('host')
        if user['role'] == 'admin' or type(host) is not int or host == user['id'] or not self.one("SELECT 1 FROM hosts WHERE user_id=? AND state='ok'", host):
            raise Err(400, '不能和这个账号私聊')
        old = self.one('SELECT id FROM chats WHERE user_id=? AND host_id=?', user['id'], host)
        if old:
            return {'id': old['id']}
        self.limit(f'chat {user["id"]}', 10, 86400)
        chat_id = secrets.token_hex(12)
        self.db.execute('INSERT INTO chats(id,user_id,host_id,last) VALUES(?,?,?,?)', (chat_id, user['id'], host, self.now()))
        self.count('私聊：找老师')
        return {'id': chat_id}

    def chat_one(self, user, _, chat_id):
        c = self.chat_of(user, chat_id)
        asker = c['user_id'] == user['id']
        rows = self.all('SELECT * FROM chat_says WHERE chat=? ORDER BY id DESC LIMIT 100', chat_id)
        if rows:
            self.db.execute(f'UPDATE chats SET {"user_seen" if asker else "host_seen"}=? WHERE id=?', (rows[0]['id'], chat_id))
        other = self.one('SELECT nick FROM users WHERE id=?', c['host_id'] if asker else c['user_id'])
        host = self.one('SELECT h.*, u.nick FROM hosts h JOIN users u ON u.id=h.user_id WHERE h.user_id=?', c['host_id'])
        live = self.one('SELECT id FROM lives WHERE host_id=? AND seen>?', c['host_id'], self.now() - 90)
        return {'id': chat_id, 'nick': other['nick'], 'asker': asker, 'host': self.host_card(host, user), 'live': live['id'] if live else None, 'blocked': '' if not c['blocked'] else 'me' if c['blocked'] == user['id'] else 'other', 'open': host['state'] == 'ok', 'keepDays': KEEP_DAYS,
                'says': [{'id': s['id'], 'text': s['text'], 'me': s['user_id'] == user['id'], 'created': s['created']} for s in reversed(rows)]}

    def chat_say(self, user, data, chat_id):
        self.social_ready(user, True)
        c, words = self.chat_of(user, chat_id), text(data, 'text', '想说的话', 300)
        if c['blocked']:
            raise Err(403, '这段私聊已经停了')
        if not self.one("SELECT 1 FROM hosts WHERE user_id=? AND state='ok'", c['host_id']):
            raise Err(403, '这位老师暂时不接私聊')
        if self.plaza_nice(words, '私聊'):
            return {'care': CARE + '这句话没有发出去。'}
        if c['user_id'] == user['id']:
            answered = self.one('SELECT coalesce(max(id),0) n FROM chat_says WHERE chat=? AND user_id=?', chat_id, c['host_id'])['n']
            if self.one('SELECT count(*) n FROM chat_says WHERE chat=? AND id>?', chat_id, answered)['n'] >= UNANSWERED:
                raise Err(429, '老师还没回，先等一等')
        self.limit(f'dm {user["id"]}', 60)
        self.db.execute('INSERT INTO chat_says(chat,user_id,text,created) VALUES(?,?,?,?)', (chat_id, user['id'], words, self.now()))
        self.db.execute('UPDATE chats SET last=? WHERE id=?', (self.now(), chat_id))
        return {'care': ''}

    def chat_block(self, user, data, chat_id):
        c = self.chat_of(user, chat_id)
        if c['blocked'] not in (0, user['id']):
            raise Err(403, '对方已经停了这段私聊')
        self.db.execute('UPDATE chats SET blocked=? WHERE id=?', (user['id'] if data.get('on') is True else 0, chat_id))

    def chat_delete(self, user, _, chat_id):
        c = self.chat_of(user, chat_id)
        if c['blocked'] not in (0, user['id']):      # 免得被停了以后，删掉重开继续发
            raise Err(403, '对方已经停了这段私聊，过些天会自动删掉')
        self.db.execute('DELETE FROM chats WHERE id=?', (chat_id,))

    # ---------- 消息 ----------
    def chat_list(self, user):
        self.db.execute('DELETE FROM chats WHERE last<?', (self.now() - KEEP_DAYS * 86400,))
        return self.all('''SELECT c.*, u.nick, c.user_id=? asker, (SELECT text FROM chat_says s WHERE s.chat=c.id ORDER BY s.id DESC LIMIT 1) words,
            (SELECT count(*) FROM chat_says s WHERE s.chat=c.id AND s.user_id<>? AND s.id>CASE WHEN c.user_id=? THEN c.user_seen ELSE c.host_seen END) n
            FROM chats c JOIN users u ON u.id=CASE WHEN c.user_id=? THEN c.host_id ELSE c.user_id END WHERE ? IN (c.user_id, c.host_id) ORDER BY c.last DESC''', *[user['id']] * 5)

    def unread(self, user, _):
        if user['role'] == 'admin':      # 管理员看到的是等处理的件数
            n = self.one("SELECT count(*) n FROM meets WHERE status='new'")['n']
            if self.plaza:
                n += self.one("SELECT (SELECT count(*) FROM posts WHERE state='wait')+(SELECT count(*) FROM social_reports)+(SELECT count(*) FROM hosts WHERE state='pending')+(SELECT count(*) FROM hosts WHERE state IN ('ok','off') AND photo IS NOT NULL AND photo_ok=0)+(SELECT count(*) FROM live_reports WHERE handled IS NULL) n")['n']
            return {'n': n}
        if not self.plaza:
            return {'n': 0}
        return {'n': self.one('SELECT count(*) n FROM notices WHERE user_id=? AND seen=0', user['id'])['n'] + sum(c['n'] for c in self.chat_list(user))}

    def notices(self, user, _):
        self.social_ready()
        rows = self.all('SELECT * FROM notices WHERE user_id=? ORDER BY id DESC LIMIT 100', user['id'])
        chats = [{'id': c['id'], 'nick': c['nick'], 'teacher': bool(c['asker']), 'words': c['words'] or '', 'n': c['n'], 'last': c['last']} for c in self.chat_list(user) if c['words'] or c['asker']]
        self.db.execute('UPDATE notices SET seen=1 WHERE user_id=?', (user['id'],))
        return {'chats': chats, 'notices': [{'text': r['text'], 'link': r['link'], 'fresh': not r['seen'], 'created': r['created']} for r in rows]}

    # ---------- 签到和星币 ----------
    def earn(self, user_id, what, n, ref):
        """ref 不能重复，所以同一件事只会算一次。返回这次真的加了多少。"""
        if not self.mock_pay or self.one("SELECT 1 FROM users WHERE id=? AND role='admin'", user_id):
            return 0
        return n if self.db.execute('INSERT OR IGNORE INTO coin_log(user_id,what,n,ref,created) VALUES(?,?,?,?,?)', (user_id, what, n, ref, self.now())).rowcount else 0

    def streak(self, user_id, kind, tail=''):
        """到今天为止连着几天；今天还没做，就算到昨天。"""
        day, n = self.today(), 0
        have = {r['ref'] for r in self.all('SELECT ref FROM coin_log WHERE user_id=? AND ref LIKE ?', user_id, f'{kind}:{user_id}:%')}
        if f'{kind}:{user_id}:{day}{tail}' not in have:
            day -= timedelta(days=1)
        while f'{kind}:{user_id}:{day}{tail}' in have:
            n, day = n + 1, day - timedelta(days=1)
        return n

    def coin_say(self, user):
        me, day = user['id'], self.today()
        done = self.one('SELECT count(*) n FROM coin_log WHERE user_id=? AND ref LIKE ?', me, f'say:{me}:{day}:%')['n']
        got = self.earn(me, '评论', 1, f'say:{me}:{day}:{done + 1}') if done < SAY_MOST else 0
        if got and done == 0:
            run = self.streak(me, 'say', ':1') % 7
            extra = {3: 5, 0: 15}.get(run)
            if extra:
                got += self.earn(me, f'连着评论 {run or 7} 天', extra, f'saybonus:{me}:{day}')
        return got

    def coins_ready(self, user):
        self.social_ready()
        if not self.mock_pay:
            raise Err(503, '签到和星币还没有开通')
        if user['role'] == 'admin':
            raise Err(400, '管理员账号没有星币')

    def coin_sum(self, user_id):
        return self.one('SELECT coalesce(sum(n),0) n FROM coin_log WHERE user_id=?', user_id)['n']

    def coins(self, user, _):
        self.coins_ready(user)
        me, day = user['id'], self.today()
        return {'n': self.coin_sum(me), 'signed': bool(self.one('SELECT 1 FROM coin_log WHERE ref=?', f'sign:{me}:{day}')), 'days': self.streak(me, 'sign'), 'rule': {'sign': SIGN, 'week': WEEK, 'sayMost': SAY_MOST, 'sayLong': SAY_LONG, 'post': POST},
                'said': self.one('SELECT count(*) n FROM coin_log WHERE user_id=? AND ref LIKE ?', me, f'say:{me}:{day}:%')['n'], 'sayDays': self.streak(me, 'say', ':1'),
                'shop': [{'key': k, 'minutes': m, 'coins': n} for k, (m, n) in SHOP.items()], 'minutes': self.balance(me)[1],
                'log': [{'what': r['what'], 'n': r['n'], 'created': r['created']} for r in self.all('SELECT * FROM coin_log WHERE user_id=? ORDER BY id DESC LIMIT 50', me)]}

    def coin_sign(self, user, _):
        self.coins_ready(user)
        me, day = user['id'], self.today()
        got = self.earn(me, '签到', SIGN, f'sign:{me}:{day}')
        if got and self.streak(me, 'sign') % 7 == 0:
            got += self.earn(me, '连着签到 7 天', WEEK, f'week:{me}:{day}')
        return {**self.coins(user, None), 'got': got}

    def coin_shop(self, user, data):
        """换来的分钟进时长包，走 wallet 的 move，和买来的一样用。"""
        self.coins_ready(user)
        item = data.get('item')
        if not isinstance(item, str) or item not in SHOP:
            raise Err(400, '请选一样')
        minutes, n = SHOP[item]
        ref = self.wallet_key(user, data)
        if ref:
            if self.coin_sum(user['id']) < n:
                raise Err(402, '星币还不够')
            self.db.execute('INSERT INTO coin_log(user_id,what,n,ref,created) VALUES(?,?,?,?,?)', (user['id'], f'换 {minutes} 分钟连麦', -n, 'shop:' + ref, self.now()))
            self.move(user['id'], 'pack', f'星币换的 {minutes} 分钟', 0, minutes, ref)
        return self.coins(user, None)

    # ---------- 亲友档案 ----------
    def people(self, user, _):
        return {'most': PEOPLE, 'people': [{'id': r['id'], 'name': r['name'], 'birth': json.loads(r['birth'])} for r in self.all('SELECT * FROM people WHERE user_id=? ORDER BY created, rowid', user['id'])]}

    def people_add(self, user, data):
        name, birth = text(data, 'name', '称呼', 12), self.birth_of(data)
        if data.get('agreed') is not True:
            raise Err(400, '请确认对方满 18 岁，也同意你存这些资料')
        if self.one('SELECT count(*) n FROM people WHERE user_id=?', user['id'])['n'] >= PEOPLE:
            raise Err(409, f'最多存 {PEOPLE} 份，先删掉不用的')
        self.db.execute('INSERT INTO people VALUES(?,?,?,?,?)', (secrets.token_hex(12), user['id'], name, json.dumps(birth, ensure_ascii=False), self.now()))

    def people_delete(self, user, _, person):
        if not self.db.execute('DELETE FROM people WHERE id=? AND user_id=?', (person, user['id'])).rowcount:
            raise Err(404, '这份档案不在了')

    # ---------- 小测试和“我的” ----------
    def quiz(self, *_):
        """做过几次，都是真的数。"""
        n = {r['what']: r['n'] for r in self.all("SELECT what, sum(n) n FROM counts WHERE what LIKE '测试：%' GROUP BY what")}
        return {'done': {k: n.get('测试：' + name, 0) for k, name in QUIZ.items()}}

    def quiz_done(self, _, data):
        if not isinstance(data.get('quiz'), str) or data['quiz'] not in QUIZ:
            raise Err(400, '没有这个测试')
        self.limit('quiz ' + self.ip, 60)
        self.count('测试：' + QUIZ[data['quiz']])

    def mine_counts(self, user, _):
        me, money = user['id'], self.balance(user['id'])
        return {'coins': self.coin_sum(me), 'fen': money[0], 'minutes': money[1], 'records': self.one('SELECT count(*) n FROM records WHERE user_id=?', me)['n'],
                'teacher': bool(self.one("SELECT 1 FROM hosts WHERE user_id=? AND state='ok'", me))}

    # ---------- 后台 ----------
    def admin_social(self, user, _):
        if not self.plaza:
            return {'on': False}
        self.db.execute('DELETE FROM social_reports WHERE created<?', (self.now() - KEEP_DAYS * 86400,))
        return {'on': True, 'wait': [{**self.post_card(r, user, True), 'account': self.one('SELECT name FROM users WHERE id=?', r['user_id'])['name']} for r in self.all(CARD + "WHERE p.state='wait' ORDER BY p.created LIMIT 50")],
                'reports': [{**dict(r), 'says': json.loads(r['says']), 'pics': self.pics_of(r['ref']) if r['kind'] == 'post' else []} for r in self.all('SELECT r.*, u.name account FROM social_reports r LEFT JOIN users u ON u.id=r.target ORDER BY r.created LIMIT 100')], 'keepDays': KEEP_DAYS}

    def admin_social_do(self, _, data):
        self.social_ready()
        act, key = data.get('act'), data.get('id')
        if not isinstance(key, str):
            raise Err(400, '请求格式不对')
        if act in ('pass', 'refuse'):
            r = self.one("SELECT * FROM posts WHERE id=? AND state='wait'", key)
            if not r:
                raise Err(409, '这篇已经处理过，或者本人删掉了')
            if act == 'pass':
                self.db.execute("UPDATE posts SET state='ok',created=? WHERE id=?", (self.now(), key))
                got = self.earn(r['user_id'], '帖子通过审核', POST, 'post:' + key)
                self.notify(r['user_id'], f'《{r["title"]}》通过审核，大家能看到了' + (f'，得到 {got} 星币' if got else ''), 'post/' + key)
            else:
                note = text(data, 'note', '没通过的原因', 100)
                self.db.execute('DELETE FROM posts WHERE id=?', (key,))
                self.notify(r['user_id'], f'《{r["title"]}》没有通过：{note}', 'write')
        elif act in ('handled', 'remove'):
            r = self.one('SELECT * FROM social_reports WHERE id=?', key)
            if not r:
                raise Err(409, '这条举报已经处理过')
            if act == 'remove' and r['kind'] == 'post':
                self.db.execute('DELETE FROM posts WHERE id=?', (r['ref'],))
            elif act == 'remove' and r['kind'] == 'say':
                self.db.execute('DELETE FROM comments WHERE id=?', (int(r['ref']),))
            elif act == 'remove':
                c = self.one('SELECT blocked FROM chats WHERE id=?', r['ref'])
                if c and c['blocked']:
                    self.db.execute('DELETE FROM chat_says WHERE chat=?', (r['ref'],))
                    self.db.execute('UPDATE chats SET user_seen=0,host_seen=0 WHERE id=?', (r['ref'],))
                else:
                    self.db.execute('DELETE FROM chats WHERE id=?', (r['ref'],))
            self.db.execute('DELETE FROM social_reports WHERE id=?', (key,))
        else:
            raise Err(400, '请求格式不对')
