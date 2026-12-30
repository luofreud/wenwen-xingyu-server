"""各个业务文件共用的几样东西。"""
import re

HURT = re.compile(r'不想活|想死|去死|自杀|自尽|轻生|活不下去|结束生命|自残|割腕|跳楼|被打|家暴')
CARE = '你写的话让人担心。如果你有伤害自己的念头，请现在拨打 12356 心理援助热线，或者 120。如果有人在伤害你，请拨打 110。先保证安全，别的可以晚点再说。'


class Err(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status, self.message = status, message


def text(data, key, label, most, least=1):
    value = data.get(key)
    value = value.strip() if isinstance(value, str) else ''
    if len(value) < least:
        raise Err(400, f'请填写{label}')
    if len(value) > most:
        raise Err(400, f'{label}最多 {most} 个字')
    return value
