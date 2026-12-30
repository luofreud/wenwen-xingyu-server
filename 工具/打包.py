"""把问问星座打成开发包，再解压到临时文件夹跑一遍全部测试。

用法：python 工具/打包.py [压缩包路径]
不写路径时，压缩包放在本项目文件夹的上一级。已有同名压缩包时会停下，不覆盖。
"""
import re
import subprocess
import sys
import tempfile
import time
import zipfile
from pathlib import Path

HOME = Path(__file__).resolve().parent.parent
TOP = '问问星座'
SKIP_SUFFIX = {'.pyc', '.log', '.zip', '.tgz', '.db', '.sqlite3', '.sqlite3-shm', '.sqlite3-wal'}
# 少了这些，程序能启动，但一排盘就报错
MUST = [
    'server.py', 'app.py', 'book.py', 'plaza.py', 'social.py', 'wallet.py', 'duo.py', 'yearly.py', 'luck_text.py', 'manage.py', 'models.py', 'web/walk.js', 'web/walk-long.svg', 'web/skyway.js', 'skyway.py', 'walk_story.py', 'walk_mock.py', 'content/slow.json', 'web/admin.js', 'content/sky2027.json', 'test_app.py', 'web/agora-rtc.js', 'web/index.html', 'web/logo.jpg', 'content/cities.json',
    'vendor/astroengine/data/moon_cheb.full.json',
    *(f'vendor/astroengine/data/vsop87d_{p}.full.json'
      for p in ('earth', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune')),
]
SECRET = re.compile(r'BEGIN [A-Z ]*PRIVATE KEY|sk-[A-Za-z0-9]{20}')


def wanted(path):
    parts = path.relative_to(HOME).parts
    # 只排除最外层的 data（用户数据）。vendor 里也有叫 data 的文件夹，那是星历，必须带上。
    if parts[0] == 'data' or parts[0].startswith(('占卜大全-', '太极星座-', '问问星座-')) or '__pycache__' in parts or '.git' in parts:
        return False
    return path.is_file() and path.suffix not in SKIP_SUFFIX and path.name != '.env'


def main():
    default = HOME.parent / f'问问星座-开发包-{time.strftime("%Y%m%d-%H%M")}.zip'
    out = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else default
    if out.exists():
        sys.exit(f'已经有这个压缩包，没有覆盖：{out}')
    files = [p for p in sorted(HOME.rglob('*')) if wanted(p)]
    names = {p.relative_to(HOME).as_posix() for p in files}
    lost = [m for m in MUST if m not in names]
    if lost:
        sys.exit('缺少必需的文件，没有打包：\n' + '\n'.join(lost))
    for p in files:
        if p.suffix in ('.py', '.js', '.md', '.json', '.csv', '.html') and 'vendor' not in p.parts:
            if SECRET.search(p.read_text(encoding='utf-8-sig')):
                sys.exit(f'文件里像是有密钥，没有打包：{p}')
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for p in files:
            z.write(p, f'{TOP}/{p.relative_to(HOME).as_posix()}')
    print(f'{len(files)} 个文件，{out.stat().st_size / 1048576:.1f} MB：{out}')

    with tempfile.TemporaryDirectory() as tmp:
        with zipfile.ZipFile(out) as z:
            z.extractall(tmp)
        # -S：不加载已装的第三方库，确认新电脑上不用装别的
        run = subprocess.run([getattr(sys, '_base_executable', sys.executable), '-S', '-B', '-W', 'ignore', '-m', 'unittest'],
                             cwd=Path(tmp) / TOP, stderr=subprocess.PIPE)
    print(run.stderr.decode('utf-8', 'replace').strip()[-200:])
    if run.returncode:
        bad = out.with_name(out.stem + '-测试没过.zip')
        out.rename(bad)
        sys.exit(f'解压后测试没有通过，压缩包改名为：{bad}')
    print('解压后测试全部通过')


if __name__ == '__main__':
    main()
