"""连麦的点数和时长包，全部是模拟的：不收钱，也没有接任何支付。App 继承这里的 Wallet。

1 点对应 1 元，库里按“分”存整数（100 分 = 1 点）。每一笔都记在 wallet_log，余额永远等于明细加起来。
扣费：上麦不满 30 秒不扣；过了 30 秒，按已经开始的分钟一分钟一分钟地扣，先用时长包，再用点数。
哪一分钟扣过，记在 live_queue.billed，所以不管怎么下麦、请求来几次，都不会重复扣。
两边的页面有一边断了，就只算到断开那一刻。余额不够下一分钟，自动下麦，不会欠费。

接真支付时：充值要改成收到支付平台的通知才加点数；模拟的明细 mock=1，不能带到真余额里。
"""
import re

from common import Err

FREE_SECONDS = 30
PRICE = {'open': 260, 'private': 300}      # 每分钟多少分。试验价，所有老师一样
TIERS = (1000, 3000, 6000, 9800, 18800, 38800)      # 能充多少，1 点对应 1 元
PACKS = {'30': (30, 7200), '60': (60, 13800), '120': (120, 26400)}      # 分钟、多少分。公开和私人都能用
MOST = 500000      # 余额最多 5000 点

SCHEMA = """
CREATE TABLE IF NOT EXISTS wallets(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, fen INTEGER NOT NULL DEFAULT 0 CHECK(fen>=0), minutes INTEGER NOT NULL DEFAULT 0 CHECK(minutes>=0));
CREATE TABLE IF NOT EXISTS wallet_log(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('topup','pack','talk')),
  what TEXT NOT NULL, fen INTEGER NOT NULL, minutes INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0, ref TEXT NOT NULL UNIQUE, mock INTEGER NOT NULL, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS wallet_log_user ON wallet_log(user_id, id);
"""
ROUTES = [
    ('GET', '/api/wallet', 'any', 'wallet'),
    ('POST', '/api/wallet/topup', 'any', 'wallet_topup'),
    ('POST', '/api/wallet/pack', 'any', 'wallet_pack'),
]


def minutes_of(seconds):
    """连了这么多秒，算几分钟。"""
    return 0 if seconds < FREE_SECONDS else -(-seconds // 60)


class Wallet:
    def balance(self, user_id):
        row = self.one('SELECT fen,minutes FROM wallets WHERE user_id=?', user_id)
        return (row['fen'], row['minutes']) if row else (0, 0)

    def can_talk(self, user_id, private):
        """现在的余额还能连几分钟。"""
        fen, minutes = self.balance(user_id)
        return minutes + fen // PRICE['private' if private else 'open']

    def need_minute(self, user, private):
        if self.mock_pay and not self.can_talk(user['id'], private):
            raise Err(402, '余额不够连一分钟，请先充值（模拟）')

    def move(self, user_id, kind, what, fen, minutes, ref, used=0):
        """唯一能改余额的地方：余额和明细一起改。同一次连麦合成一条明细。"""
        self.db.execute('INSERT OR IGNORE INTO wallets(user_id) VALUES(?)', (user_id,))
        self.db.execute('UPDATE wallets SET fen=fen+?,minutes=minutes+? WHERE user_id=?', (fen, minutes, user_id))
        self.db.execute('INSERT INTO wallet_log(user_id,kind,what,fen,minutes,used,ref,mock,created) VALUES(?,?,?,?,?,?,?,1,?) ON CONFLICT(ref) DO UPDATE SET fen=fen+excluded.fen,minutes=minutes+excluded.minutes,used=used+excluded.used',
                        (user_id, kind, what, fen, minutes, used, ref, self.now()))

    def wallet_ready(self, user):
        if not self.mock_pay:
            raise Err(503, '充值还没有开通')
        if user['role'] == 'admin':
            raise Err(400, '管理员账号不用充值')
        if self.plaza:
            self.plaza_ready()      # 先把正在连的算清，再看余额

    def wallet(self, user, _):
        self.wallet_ready(user)
        fen, minutes = self.balance(user['id'])
        return {'mock': True, 'fen': fen, 'minutes': minutes, 'price': PRICE, 'tiers': TIERS, 'packs': [{'key': k, 'minutes': m, 'fen': f, 'usual': m * PRICE['open']} for k, (m, f) in PACKS.items()], 'freeSeconds': FREE_SECONDS,
                'log': [{k: r[k] for k in ('kind', 'what', 'fen', 'minutes', 'used', 'created')} | {'call': r['ref'][5:] if r['kind'] == 'talk' else ''} for r in self.all('SELECT * FROM wallet_log WHERE user_id=? ORDER BY id DESC LIMIT 50', user['id'])]}

    def wallet_key(self, user, data):
        """页面每打开一次就给一个编号，同一个编号只算一次：连点两下、断网重试都不会充两遍。返回 None 表示已经做过。"""
        key = data.get('key')
        if not isinstance(key, str) or not re.fullmatch(r'[0-9a-f]{32}', key):
            raise Err(400, '请求格式不对')
        ref = f'{user["id"]}:{key}'
        return None if self.one('SELECT 1 FROM wallet_log WHERE ref=?', ref) else ref

    def wallet_topup(self, user, data):
        self.wallet_ready(user)
        fen = data.get('fen')
        if type(fen) is not int or fen not in TIERS:
            raise Err(400, '请选一个数额')
        ref = self.wallet_key(user, data)
        if ref:
            if self.balance(user['id'])[0] + fen > MOST:
                raise Err(409, f'余额最多 {MOST // 100} 点')
            self.limit(f'topup {user["id"]}', 20)
            self.move(user['id'], 'topup', '充值', fen, 0, ref)
            self.count('模拟充值')
        return self.wallet(user, None)

    def wallet_pack(self, user, data):
        self.wallet_ready(user)
        pack = data.get('pack')
        if not isinstance(pack, str) or pack not in PACKS:
            raise Err(400, '请选一个时长包')
        minutes, fen = PACKS[pack]
        ref = self.wallet_key(user, data)
        if ref:
            if self.balance(user['id'])[0] < fen:
                raise Err(402, '点数不够，请先充值（模拟）')
            self.limit(f'pack {user["id"]}', 20)
            self.move(user['id'], 'pack', f'{minutes} 分钟时长包', -fen, minutes, ref)
            self.count('模拟买时长包')
        return self.wallet(user, None)

    # ---------- 连麦扣费 ----------
    def talk_bill(self, most):
        """每个广场接口都会先走这里。most：一个人最多连多少秒。"""
        if not self.mock_pay:
            return
        for q in self.all('''SELECT q.id, q.user_id, q.private, q.changed, q.billed, l.seen host_seen, p.seen my_seen, u.nick FROM live_queue q JOIN lives l ON l.id=q.live JOIN users u ON u.id=l.host_id
                JOIN live_people p ON p.live=q.live AND p.user_id=q.user_id WHERE q.state='on' '''):
            need = minutes_of(min(self.now(), q['host_seen'], q['my_seen'], q['changed'] + most) - q['changed'])
            price, what = PRICE['private' if q['private'] else 'open'], f'和{q["nick"]}{"私人" if q["private"] else "公开"}连麦'
            for _ in range(q['billed'], need):
                fen, minutes = self.balance(q['user_id'])
                if not minutes and fen < price:
                    self.db.execute('DELETE FROM live_queue WHERE id=?', (q['id'],))      # 不够下一分钟，自动下麦
                    break
                self.move(q['user_id'], 'talk', what, *((0, -1) if minutes else (-price, 0)), 'talk:' + q['id'], 1)
                self.db.execute('UPDATE live_queue SET billed=billed+1 WHERE id=?', (q['id'],))

    def talk_state(self, row, most):
        """上麦的人自己看的：还能连多久，是不是因为余额快到头。"""
        gone = self.now() - row['changed']
        paid = (row['billed'] + self.can_talk(row['user_id'], row['private'])) * 60 if self.mock_pay else most
        return {'id': row['id'], 'left': max(0, min(most, paid) - gone), 'low': paid < most and paid - gone <= 120, 'minutes': row['billed']}

    def wallet_stats(self):
        r = self.one("SELECT coalesce(sum(CASE WHEN kind='topup' THEN fen END),0) topup, coalesce(sum(kind='pack' AND fen<0),0) packs, coalesce(sum(used),0) used FROM wallet_log")
        return dict(r)
