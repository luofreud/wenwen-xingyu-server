"""备份用户数据库，只留最近 14 份。服务器每天自动运行一次。用法：python3 backup.py /var/lib/zhanbu"""
import sqlite3
import sys
import time
from pathlib import Path


def backup(state, keep=14):
    state = Path(state)
    out = state / 'backup' / f'zhanbu-{time.strftime("%Y%m%d-%H%M%S")}.sqlite3'
    out.parent.mkdir(exist_ok=True)
    source, target = sqlite3.connect(state / 'data' / 'zhanbu.sqlite3'), sqlite3.connect(out)
    try:
        source.backup(target)      # 程序开着也能备份出完整的一份
        if target.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
            raise RuntimeError('备份文件不完整')
    finally:
        source.close()
        target.close()
    for old in sorted(out.parent.glob('zhanbu-*.sqlite3'))[:-keep]:
        old.unlink()
    return out


if __name__ == '__main__':
    print(backup(sys.argv[1]))
