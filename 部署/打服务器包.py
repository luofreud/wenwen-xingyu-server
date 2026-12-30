"""打出传到服务器的包 zhanbu.tgz。用法：python 部署/打服务器包.py [输出文件夹]，不写就放在本文件夹。

只带运行要用的文件，不带用户数据、塔罗原图、测试和说明。
"""
import sys
import tarfile
from pathlib import Path

HOME = Path(__file__).resolve().parent.parent
KEEP = ('web', 'content', 'vendor')


def files():
    for p in sorted(HOME.glob('*.py')):
        if not p.name.startswith('test_'):
            yield p, p.name
    for folder in KEEP:
        for p in sorted((HOME / folder).rglob('*')):
            if p.is_file() and '__pycache__' not in p.parts and p.suffix != '.pyc':
                yield p, p.relative_to(HOME).as_posix()
    for name in ('install.py', 'backup.py'):
        yield HOME / '部署' / name, name


def main():
    out = (Path(sys.argv[1]) if len(sys.argv) > 1 else HOME / '部署') / 'zhanbu.tgz'
    listed = list(files())
    names = {n for _, n in listed}
    for must in ('server.py', 'app.py', 'book.py', 'plaza.py', 'wallet.py', 'social.py', 'web/social.js', 'web/index.html', 'web/logo.jpg', 'web/agora-rtc.js', 'content/cities.json', 'yearly.py', 'luck_text.py', 'manage.py', 'models.py', 'web/walk.js', 'web/walk-long.svg', 'web/skyway.js', 'skyway.py', 'walk_story.py', 'walk_mock.py', 'content/slow.json', 'web/admin.js', 'content/sky2027.json', 'vendor/astroengine/data/vsop87d_earth.full.json', 'install.py'):
        if must not in names:
            sys.exit('缺少必需的文件，没有打包：' + must)
    with tarfile.open(out, 'w:gz') as t:
        for p, name in listed:
            t.add(p, 'zhanbu/' + name, recursive=False)
    print(f'{len(listed)} 个文件，{out.stat().st_size / 1048576:.1f} MB：{out}')


if __name__ == '__main__':
    main()
