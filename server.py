"""问问星座入口。用法（在本文件夹里）：python server.py

只在本机监听。放到服务器上时，前面要有 Caddy 之类的程序提供 https。
"""
import argparse
import getpass
import gzip
import hashlib
import json
import os
import re
import sys
import threading
import time
import traceback
from http.cookies import CookieError, SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

from app import SESSION_SECONDS, App
from draw import CARD
from social import PIC_MAX, PICS

HERE = Path(__file__).resolve().parent
WEB = HERE / 'web'
FILES = {
    '/': ('index.html', 'text/html; charset=utf-8'),
    '/logo.jpg': ('logo.jpg', 'image/jpeg'),
    '/favicon.ico': ('logo.jpg', 'image/jpeg'),
    '/app.js': ('app.js', 'text/javascript; charset=utf-8'),
    '/duo.js': ('duo.js', 'text/javascript; charset=utf-8'),
    '/social.js': ('social.js', 'text/javascript; charset=utf-8'),
    '/quiz.js': ('quiz.js', 'text/javascript; charset=utf-8'),
    '/icons.js': ('icons.js', 'text/javascript; charset=utf-8'),
    **{f'/demo/{i}.jpg': (f'demo/{i}.jpg', 'image/jpeg') for i in range(1, 5)},
    '/art.js': ('art.js', 'text/javascript; charset=utf-8'),
    '/chart.js': ('chart.js', 'text/javascript; charset=utf-8'),
    '/scenes.js': ('scenes.js', 'text/javascript; charset=utf-8'),
    '/views.js': ('views.js', 'text/javascript; charset=utf-8'),
    '/ritual.js': ('ritual.js', 'text/javascript; charset=utf-8'),
    '/walk.js': ('walk.js', 'text/javascript; charset=utf-8'),
    '/skyway.js': ('skyway.js', 'text/javascript; charset=utf-8'),
    '/walk-long.svg': ('walk-long.svg', 'image/svg+xml'),
    '/admin.js': ('admin.js', 'text/javascript; charset=utf-8'),
    '/share.js': ('share.js', 'text/javascript; charset=utf-8'),
    '/voice.js': ('voice.js', 'text/javascript; charset=utf-8'),
    '/plaza.js': ('plaza.js', 'text/javascript; charset=utf-8'),
    '/agora-rtc.js': ('agora-rtc.js', 'text/javascript; charset=utf-8'),
    '/style.css': ('style.css', 'text/css; charset=utf-8'),
    **{f'/tarot/{k}.jpg': (f'tarot/{k}.jpg', 'image/jpeg') for k in (*CARD, 'back')},
}
BIG = {'/api/walk/go': 60000, '/api/plaza/photo': 350000, '/api/posts': 20000 + PICS * (PIC_MAX * 4 // 3 + 10)}      # 带图片的请求可以大一点，别的都是 20000
COMPRESSIBLE = ('text/', 'application/json')
LOCAL_PROXIES = ('127.0.0.1', '::1')


class DaemonHTTPServer(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128      # 默认只有 5：页面一次要十几个文件，排不下的会被拒绝，少一个脚本就是白屏


def make_server(app, port=0, host='127.0.0.1', access_log=False):
    static_cache = {}
    # 有连麦声音时，网页才需要连到声网
    voice = " connect-src 'self' https: wss:; media-src 'self' blob: data:;" if app.plaza and all(app.agora) else ''
    cache_lock = threading.Lock()

    def load_static(rel, kind):
        path = WEB / rel
        st = path.stat()
        stamp = (st.st_mtime_ns, st.st_size)
        with cache_lock:
            cached = static_cache.get(rel)
            if cached and cached[0] == stamp:
                return cached[1], cached[2], cached[3]
        body = path.read_bytes()
        gz = gzip.compress(body, compresslevel=5) if len(body) >= 512 and kind.startswith(COMPRESSIBLE) else None
        etag = '"' + hashlib.sha256(body).hexdigest()[:16] + '"'
        with cache_lock:
            static_cache[rel] = (stamp, body, gz, etag)
        return body, gz, etag

    class Handler(BaseHTTPRequestHandler):
        timeout = 30

        def log_message(self, *args):
            pass

        def from_local_proxy(self):
            return self.client_address[0] in LOCAL_PROXIES

        def client_ip(self):
            if self.from_local_proxy():
                forwarded = self.headers.get('X-Forwarded-For', '').split(',')[-1].strip()
                if forwarded:
                    return forwarded
            return self.client_address[0]

        def send(self, status, body, kind, cookie=None, etag=None, cache=None, gz=None):
            t0 = getattr(self, '_t0', None)
            if status == 304:
                self.send_response(304)
                if etag:
                    self.send_header('ETag', etag)
                self.send_header('Cache-Control', 'public, max-age=604800' if kind == 'image/jpeg' else 'no-cache')
                self.send_header('X-Content-Type-Options', 'nosniff')
                self.end_headers()
            else:
                compressed = False
                if 'gzip' in self.headers.get('Accept-Encoding', '').lower():
                    if gz is not None:
                        body = gz
                        compressed = True
                    elif len(body) >= 512 and kind.startswith(COMPRESSIBLE):
                        body = gzip.compress(body, compresslevel=5)
                        compressed = True
                self.send_response(status)
                self.send_header('Content-Type', kind)
                if compressed:
                    self.send_header('Content-Encoding', 'gzip')
                    self.send_header('Vary', 'Accept-Encoding')
                self.send_header('Content-Length', str(len(body)))
                self.send_header('Cache-Control', cache if cache else 'no-store' if kind.startswith('application/json') else 'public, max-age=604800' if kind == 'image/jpeg' else 'no-cache')
                if etag:
                    self.send_header('ETag', etag)
                self.send_header('X-Content-Type-Options', 'nosniff')
                self.send_header('Referrer-Policy', 'no-referrer')
                self.send_header('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self';" + voice + " frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
                if cookie is not None:
                    secure = '; Secure' if (self.from_local_proxy() and self.headers.get('X-Forwarded-Proto') == 'https') else ''
                    self.send_header('Set-Cookie', f'zb={cookie}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION_SECONDS if cookie else 0}{secure}')
                self.end_headers()
                self.wfile.write(body)
            if access_log:
                ms = int((time.monotonic() - t0) * 1000) if t0 is not None else 0
                sys.stderr.write(f'{self.command} {urlsplit(self.path).path} {status} {ms}ms\n')

        def reply(self, status, data, cookie=None):
            self.send(status, json.dumps(data, ensure_ascii=False).encode(), 'application/json; charset=utf-8', cookie)

        def token(self):
            try:
                sid = SimpleCookie(self.headers.get('Cookie', '')).get('zb')
            except CookieError:
                sid = None
            return sid.value if sid else ''

        def api(self, method, path, data):
            ip = self.client_ip()
            try:
                answer = app.handle(method, path, data, self.token(), ip)
            except Exception:
                traceback.print_exc()
                answer = 500, {'error': '程序出错了，请稍后再试'}, None
            self.reply(*answer)

        def do_GET(self):
            self._t0 = time.monotonic()
            parsed = urlsplit(self.path)
            path = parsed.path
            if path.startswith('/api/'):
                return self.api('GET', path, dict(parse_qsl(parsed.query)))
            photo = re.fullmatch(r'/plaza-photo/(\d{1,12})-(\d{1,12})\.jpg', path)
            if photo:
                found = app.plaza_photo(int(photo[1]), int(photo[2]), self.token())
                return self.send(200, found[0], 'image/jpeg', cache='public, max-age=604800' if found[1] else 'no-store') if found else self.reply(404, {'error': '不存在'})
            pic = re.fullmatch(r'/post-pic/([0-9a-f]{24})\.jpg', path)
            if pic:
                found = app.post_pic(self.token(), pic[1])
                return self.send(200, found[0], 'image/jpeg', cache='private, max-age=86400' if found[1] else 'no-store') if found else self.reply(404, {'error': '不存在'})
            target = FILES.get(path)
            if not target or not (WEB / target[0]).is_file():      # 示例照片可能没带
                return self.reply(404, {'error': '不存在'})
            body, gz, etag = load_static(target[0], target[1])
            if self.headers.get('If-None-Match') == etag:
                return self.send(304, b'', target[1], etag=etag)
            self.send(200, body, target[1], etag=etag, gz=gz)

        def do_POST(self):
            self._t0 = time.monotonic()
            path = urlsplit(self.path).path
            origin = self.headers.get('Origin')
            try:
                size = int(self.headers.get('Content-Length', '0'))
                if not 0 < size <= BIG.get(path, 20000):
                    raise ValueError
                data = json.loads(self.rfile.read(size))
                if not isinstance(data, dict) or not self.headers.get('Content-Type', '').startswith('application/json'):
                    raise ValueError
            except ValueError:
                return self.reply(400, {'error': '请求格式不对'})
            if origin and urlsplit(origin).netloc != self.headers.get('Host'):
                return self.reply(403, {'error': '请从本程序的页面操作'})
            self.api('POST', path, data)

    return DaemonHTTPServer((host, port), Handler)


def main():
    parser = argparse.ArgumentParser(description='问问星座')
    parser.add_argument('--host', default='127.0.0.1', help='监听地址，默认只监听本机 127.0.0.1')
    parser.add_argument('--port', type=int, default=4180)
    parser.add_argument('--data', default=os.environ.get('ZHANBU_DATA', HERE / 'data'), help='数据文件夹，默认是本文件夹里的 data')
    parser.add_argument('--no-mock-pay', action='store_true', help='禁用模拟开通会员接口')
    parser.add_argument('--no-mock-ai', action='store_true', help='关掉模拟的 AI 追问')
    parser.add_argument('--no-plaza', action='store_true', help='不开放连麦广场')
    parser.add_argument('--voice', action='store_true', help='启动时问声网的 App ID 和证书，输入时不显示、不保存')
    parser.add_argument('--quiet', action='store_true', help='不输出访问日志')
    args = parser.parse_args()
    mock_pay = False if args.no_mock_pay else None
    agora = tuple(os.environ.get(k, '').strip() for k in ('AGORA_APP_ID', 'AGORA_APP_CERTIFICATE'))
    if args.voice and not all(agora):
        agora = getpass.getpass('声网 App ID（输入时不显示）：').strip(), getpass.getpass('声网 App 证书（输入时不显示）：').strip()
    app = App(args.data, mock_pay=mock_pay, mock_ai=False if args.no_mock_ai else None, plaza_on=not args.no_plaza, agora=agora)
    shown_host = 'localhost' if args.host == '127.0.0.1' else args.host
    print(f'本机地址：http://{shown_host}:{args.port}/')
    if not app.mock_pay:
        print('模拟支付已关闭。')
    if app.ai_mode == 'live':
        print('AI 追问：已接真实模型。')
    if app.plaza:
        print('连麦广场：' + ('有声音' if all(agora) else '没填声网资料，流程能走，但没有声音'))
    if app.first_login.exists():
        print(f'管理员初始密码在：{app.first_login}')
    print('按 Ctrl+C 停止。', flush=True)
    try:
        make_server(app, args.port, host=args.host, access_log=not args.quiet).serve_forever()
    except KeyboardInterrupt:
        print('\n已停止。')


if __name__ == '__main__':
    main()