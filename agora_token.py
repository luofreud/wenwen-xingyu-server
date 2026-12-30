"""生成声网 RTC 通话凭证（AccessToken2，'007' 开头），只用 Python 自带的库。"""
import base64
import hashlib
import hmac
import secrets
import struct
import time
import zlib

SERVICE_RTC = 1
JOIN_CHANNEL, PUBLISH_AUDIO = 1, 2


def _u16(n):
    return struct.pack('<H', n)


def _u32(n):
    return struct.pack('<I', n)


def _text(s):
    raw = s if isinstance(s, bytes) else s.encode()
    return _u16(len(raw)) + raw


def build_token(app_id, certificate, channel, uid, seconds, speak):
    """给一个人进一个频道用的凭证，seconds 秒后失效。speak 为假时只能听。

    声网后台要打开“连麦鉴权”，才会真的拦住没有说话权限的人；页面自己也只播放老师和当前上麦的人。
    """
    if not (app_id and certificate and channel and uid):
        raise ValueError('App ID、证书、频道和用户编号都不能为空')
    issued, salt = int(time.time()), secrets.randbelow(99999999) + 1
    rights = (JOIN_CHANNEL, PUBLISH_AUDIO) if speak else (JOIN_CHANNEL,)
    service = (_u16(SERVICE_RTC) + _u16(len(rights)) + b''.join(_u16(r) + _u32(seconds) for r in rights)
               + _text(channel) + _text(str(uid)))
    content = _text(app_id) + _u32(issued) + _u32(seconds) + _u32(salt) + _u16(1) + service
    key = hmac.new(_u32(issued), certificate.encode(), hashlib.sha256).digest()
    key = hmac.new(_u32(salt), key, hashlib.sha256).digest()
    signature = hmac.new(key, content, hashlib.sha256).digest()
    return '007' + base64.b64encode(zlib.compress(_text(signature) + content)).decode()
