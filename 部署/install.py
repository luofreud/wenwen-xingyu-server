"""在 Ubuntu 服务器上安装或更新问问星座。要用 root 运行：python3 install.py 域名

也可以通过环境变量 ZHANBU_DOMAIN 传域名；若服务器连 GitHub 慢，可先把 caddy 或 caddy.tgz 放到同目录，或设置 CADDY_URL。
重复运行就是更新：先备份用户数据，再换代码，新版起不来会自动换回旧版。
程序放在 /opt/zhanbu，用户数据在 /var/lib/zhanbu/data，备份在 /var/lib/zhanbu/backup。不改防火墙，也不动别的程序。
"""
import hashlib
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import tarfile
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
OPT, STATE = Path('/opt/zhanbu'), Path('/var/lib/zhanbu')
PORT = 4180
CADDY_VERSION = '2.11.9'
CADDY_SHA256 = '5b8cb7faf8726a2028ad96a66e54e6e81e8f361bc6175e5d22bbd997cc5177fb'
CADDY_URL = f'https://github.com/caddyserver/caddy/releases/download/v{CADDY_VERSION}/caddy_{CADDY_VERSION}_linux_amd64.tar.gz'

SAFE = """NoNewPrivileges=yes
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=strict
Restart=always
RestartSec=3
"""


def stop(message):
    sys.exit('\n没有装好：' + message)


def run(*cmd, check=True):
    done = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace')
    if check and done.returncode:
        stop(f'{" ".join(cmd)}\n{done.stdout.strip()[-800:]}')
    return done.stdout.strip()


def units():
    """--no-mock-pay：公开的网址上不能让人免费点成会员。--no-mock-ai：不让用户看到假的 AI 回答。--no-plaza：连麦广场的真声音测好以前先不开放。"""
    return {
        'zhanbu.service': f"""[Unit]
Description=Zhanbu web app
After=network.target

[Service]
User=zhanbu
Group=zhanbu
UMask=0077
WorkingDirectory={OPT}/current
ExecStart=/usr/bin/python3 -B {OPT}/current/server.py --port {PORT} --data {STATE}/data --no-mock-pay --no-mock-ai --no-plaza --quiet
ReadWritePaths={STATE}
MemoryMax=1G
{SAFE}
[Install]
WantedBy=multi-user.target
""",
        'zhanbu-web.service': f"""[Unit]
Description=Zhanbu https (Caddy)
After=network-online.target
Wants=network-online.target

[Service]
User=zhanbu-web
Group=zhanbu-web
StateDirectory=zhanbu-web
StateDirectoryMode=0700
Environment=XDG_DATA_HOME=/var/lib/zhanbu-web XDG_CONFIG_HOME=/var/lib/zhanbu-web
ExecStart={OPT}/caddy run --config {OPT}/Caddyfile --adapter caddyfile
AmbientCapabilities=CAP_NET_BIND_SERVICE
CapabilityBoundingSet=CAP_NET_BIND_SERVICE
{SAFE}
[Install]
WantedBy=multi-user.target
""",
        'zhanbu-backup.service': f"""[Unit]
Description=Zhanbu daily backup

[Service]
Type=oneshot
User=zhanbu
Group=zhanbu
UMask=0077
ExecStart=/usr/bin/python3 -B {OPT}/current/backup.py {STATE}
""",
        'zhanbu-backup.timer': """[Unit]
Description=Zhanbu daily backup

[Timer]
OnCalendar=*-*-* 20:00:00 UTC
Persistent=true

[Install]
WantedBy=timers.target
""",
    }


def caddyfile(domain):
    """noindex：试用期间不让搜索引擎收录。"""
    return f"""{domain} {{
	header X-Robots-Tag "noindex, nofollow"
	reverse_proxy 127.0.0.1:{PORT}
}}
"""


def check_app(base=f'http://127.0.0.1:{PORT}', wait=30):
    """程序能打开、模拟开通已关、星盘能算，三样都对才算好。返回空字符串表示没问题。"""
    def ask(path, body=None):
        req = urllib.request.Request(base + path, json.dumps(body).encode() if body is not None else None, {'Content-Type': 'application/json'})
        with urllib.request.urlopen(req, timeout=15) as res:
            return json.loads(res.read())
    end, last = time.time() + wait, ''
    while time.time() < end:
        try:
            me = ask('/api/me')
            if me['mockPay']:
                return '模拟开通会员没有关掉'
            if (me.get('ai') or {}).get('mode') == 'mock':
                return '模拟的 AI 追问没有关掉'
            if me.get('plaza'):
                return '连麦广场没有关掉'
            ask('/api/run/natal', {'date': '1990-05-01', 'time': '08:30', 'city': '北京'})
            return ''
        except Exception as e:
            last = str(e)
            time.sleep(1)
    return '程序没有正常启动：' + last


def get_caddy():
    if (OPT / 'caddy').exists():
        return
    local_bin = HERE / 'caddy'
    if local_bin.is_file():
        print('使用同目录里准备好的 Caddy…', flush=True)
        shutil.copy2(local_bin, OPT / 'caddy')
        (OPT / 'caddy').chmod(0o755)
        return
    local_pack = HERE / 'caddy.tgz'
    pack = local_pack if local_pack.is_file() else OPT / 'caddy.tgz'
    try:
        if local_pack.is_file():
            print('使用同目录里准备好的 caddy.tgz…', flush=True)
        else:
            url = os.environ.get('CADDY_URL', CADDY_URL).strip() or CADDY_URL
            print('正在下载 Caddy（负责 https，约 17 MB）…', flush=True)
            with urllib.request.urlopen(url, timeout=60) as res, pack.open('wb') as f:
                shutil.copyfileobj(res, f)
        if hashlib.sha256(pack.read_bytes()).hexdigest() != CADDY_SHA256:
            stop('Caddy 压缩包和官方校验值不一致，已拒绝安装。')
        with tarfile.open(pack) as t, (OPT / 'caddy').open('wb') as f:
            shutil.copyfileobj(t.extractfile('caddy'), f)
        (OPT / 'caddy').chmod(0o755)
    except OSError as e:
        stop(f'Caddy 下载失败（{e}），请过几分钟再运行一次，或先把 caddy/caddy.tgz 放到同目录，或设置 CADDY_URL。')
    finally:
        if pack != local_pack:
            pack.unlink(missing_ok=True)


def point(target):
    fresh = OPT / 'current.new'
    fresh.unlink(missing_ok=True)
    fresh.symlink_to(target)
    os.replace(fresh, OPT / 'current')


def main():
    domain = (sys.argv[1] if len(sys.argv) > 1 else os.environ.get('ZHANBU_DOMAIN', '')).strip().lower()
    if not domain:
        stop('请把域名写在后面，例子：python3 install.py zb.example.com')
    if not re.fullmatch(r'(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}', domain):
        stop('域名写法不对，例子：zb.example.com')
    if os.geteuid() != 0:
        stop('请用 root 运行。')
    if platform.machine() != 'x86_64':
        stop('这个包只支持 x64 服务器。')
    if sys.version_info < (3, 10):
        stop('服务器上的 Python 太旧，要 3.10 以上。')
    for tool in ('systemctl', 'ss', 'useradd', 'curl'):
        if not shutil.which(tool):
            stop(f'服务器上缺少 {tool}。')

    ours = {80: 'zhanbu-web', 443: 'zhanbu-web', PORT: 'zhanbu'}
    for port, name in ours.items():
        used = run('ss', '-ltnpH', f'sport = :{port}')
        if used and run('systemctl', 'is-active', name, check=False) != 'active':
            stop(f'{port} 端口已经有别的程序在用，我没有动它。请把下面这行发给我：\n{used}')

    for user in ('zhanbu', 'zhanbu-web'):
        if subprocess.run(['id', user], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode:
            run('useradd', '--system', '--user-group', '--no-create-home', '--shell', '/usr/sbin/nologin', user)
    OPT.mkdir(parents=True, exist_ok=True)
    OPT.chmod(0o755)
    for folder in (STATE, STATE / 'data', STATE / 'backup'):
        folder.mkdir(parents=True, exist_ok=True)
        shutil.chown(folder, 'zhanbu', 'zhanbu')
        folder.chmod(0o700)
    get_caddy()

    old = (OPT / 'current').resolve() if (OPT / 'current').exists() else None
    if old and (STATE / 'data' / 'zhanbu.sqlite3').exists():
        print('正在备份用户数据…', flush=True)
        run('systemctl', 'start', 'zhanbu-backup.service')

    new = OPT / 'releases' / time.strftime('%Y%m%d-%H%M%S')
    new.parent.mkdir(exist_ok=True)
    shutil.copytree(HERE, new)
    for path in (new, *new.rglob('*')):
        shutil.chown(path, 'root', 'root')
        path.chmod(0o755 if path.is_dir() else 0o644)
    point(new)
    for name, body in units().items():
        Path('/etc/systemd/system', name).write_text(body, encoding='utf-8')
    (OPT / 'Caddyfile').write_text(caddyfile(domain), encoding='utf-8')
    run(str(OPT / 'caddy'), 'validate', '--config', str(OPT / 'Caddyfile'), '--adapter', 'caddyfile')
    run('systemctl', 'daemon-reload')
    run('systemctl', 'enable', 'zhanbu', 'zhanbu-web', 'zhanbu-backup.timer')
    run('systemctl', 'restart', 'zhanbu')
    print('正在检查程序…', flush=True)
    bad = check_app()
    if bad:
        log = run('journalctl', '-u', 'zhanbu', '-n', '15', '--no-pager', check=False)
        if old:
            point(old)
            run('systemctl', 'restart', 'zhanbu')
            bad += '\n已经换回原来的版本。'
        else:
            run('systemctl', 'stop', 'zhanbu', check=False)
        stop(f'{bad}\n{log}')
    run('systemctl', 'restart', 'zhanbu-web')
    run('systemctl', 'start', 'zhanbu-backup.timer')
    for extra in sorted(new.parent.iterdir())[:-3]:          # 只留最近三版
        if extra not in (new, old):
            shutil.rmtree(extra)

    print(f'正在给 {domain} 申请 https 证书，最多等两分钟…', flush=True)
    for _ in range(40):
        if not subprocess.run(['curl', '-fsS', '-o', '/dev/null', '-m', '5', '--resolve', f'{domain}:443:127.0.0.1', f'https://{domain}/'],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode:
            break
        time.sleep(3)
    else:
        print(run('journalctl', '-u', 'zhanbu-web', '-n', '8', '--no-pager', check=False)[-1500:])
        stop('程序已经在运行，但 https 证书没有申请下来。先到服务商后台的“安全组”放行 TCP 80 和 443，再运行一次。')
    print(f'\n装好了。手机打开：https://{domain}/')
    if (STATE / 'data' / 'admin-first-login.txt').exists():
        print('管理员账号是 admin，初始密码在服务器的 /var/lib/zhanbu/data/admin-first-login.txt。')
    print('可以关掉这个窗口，网址会一直开着。')


if __name__ == '__main__':
    main()
