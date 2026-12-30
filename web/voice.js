'use strict';
// 房间里的声音。用声网组件，只在进房间时才下载。只播放老师和当前上麦的人，别的声音一律不放。
window.Voice = (() => {
  let session = null, sdk = null, allowed = new Set();

  function load() {
    sdk = sdk || new Promise((ok, bad) => {
      const el = document.createElement('script');
      el.src = '/agora-rtc.js';
      el.onload = ok;
      el.onerror = () => { sdk = null; el.remove(); bad(new Error('声音组件下载失败，请检查网络')); };
      document.head.append(el);
    });
    return sdk;
  }

  function why(err) {
    const all = `${(err && (err.name || err.code)) || ''} ${(err && err.message) || ''}`;
    if (/NotAllowed|PERMISSION_DENIED/i.test(all)) return '麦克风没有被允许。请在手机设置里打开麦克风权限，再试一次';
    if (/NotFound|DEVICE_NOT_FOUND/i.test(all)) return '没有找到麦克风';
    if (/NotReadable|NOT_READABLE/i.test(all)) return '麦克风被别的应用占用了，关掉其他通话再试';
    if (/invalid vendor|invalid token|GATEWAY|dynamic use static/i.test(all)) return '声网没有放行，请管理员检查 App ID 和证书';
    return (err && err.message) || '声音没有接通';
  }

  // 开播或上麦前先要麦克风权限，免得接通了才发现说不了话
  async function check() {
    if (!window.isSecureContext) throw new Error('这个地址不是 https，浏览器不给麦克风');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('这里没有麦克风接口，请换个浏览器打开');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch (err) { throw new Error(why(err)); }
  }

  async function sync(me) {
    for (const [uid, p] of me.peers) {
      if (allowed.has(uid) && !p.on) {
        p.on = true;
        try {
          await me.client.subscribe(p.user, 'audio');
          if (session !== me) return;
          if (allowed.has(uid) && me.peers.get(uid) === p) p.user.audioTrack.play();
        } catch (_) { p.on = false; }
      } else if (!allowed.has(uid) && p.on) {
        p.on = false;
        try { if (p.user.audioTrack) p.user.audioTrack.stop(); await me.client.unsubscribe(p.user, 'audio'); } catch (_) { /* 对方已经离开 */ }
      }
    }
  }

  // getCfg 取声音凭证；凭证快到期时会再取一次
  async function join(getCfg, on) {
    await leave();
    const me = session = { peers: new Map(), mic: null, client: null };
    const gone = () => session !== me;
    try {
      const [cfg] = await Promise.all([getCfg(), load()]);
      if (gone()) return;
      const RTC = window.AgoraRTC;
      RTC.setLogLevel(3);
      RTC.onAutoplayFailed = () => { if (!gone()) on.blocked(); };
      const client = me.client = RTC.createClient({ mode: 'live', codec: 'vp8' });
      await client.setClientRole(cfg.speak ? 'host' : 'audience');
      client.on('user-published', (user, kind) => { if (kind === 'audio' && !gone()) { me.peers.set(user.uid, { user, on: false }); sync(me); } });
      client.on('user-unpublished', (user, kind) => { if (kind === 'audio') me.peers.delete(user.uid); });
      client.on('user-left', (user) => me.peers.delete(user.uid));
      client.on('connection-state-change', (now, before) => {
        if (gone()) return;
        if (now === 'RECONNECTING') on.state('网络断了，正在重连…');
        if (now === 'CONNECTED' && before === 'RECONNECTING') on.state('');
        if (now === 'DISCONNECTED') on.state('声音断开了', true);
      });
      client.on('token-privilege-will-expire', async () => { try { const next = await getCfg(); if (!gone()) await client.renewToken(next.token); } catch (_) { /* 到期后会提示重新接通 */ } });
      client.on('token-privilege-did-expire', () => { if (!gone()) on.state('声音断开了', true); });
      await client.join(cfg.appId, cfg.channel, cfg.token, cfg.uid);
      if (gone()) { await client.leave(); return; }
      if (cfg.speak) {
        const mic = await RTC.createMicrophoneAudioTrack();
        if (gone()) { mic.close(); await client.leave(); return; }
        me.mic = mic;
        mic.on('track-ended', () => { if (!gone()) on.state('麦克风被系统关掉了', true); });
        await client.publish([mic]);
      }
    } catch (err) {
      if (gone()) return;
      await leave();
      throw new Error(why(err));
    }
  }

  async function leave() {
    const old = session;
    session = null;
    if (!old) return;
    if (old.mic) { old.mic.stop(); old.mic.close(); }
    try { if (old.client) await old.client.leave(); } catch (_) { /* 已经断开 */ }
  }

  return {
    check, join, leave,
    allow: (uids) => { allowed = new Set(uids); if (session && session.client) sync(session); },
    mute: async (off) => { if (session && session.mic) await session.mic.setMuted(off); },
    replay: () => { if (session) session.peers.forEach((p) => p.on && p.user.audioTrack && p.user.audioTrack.play()); },
    level: (uid) => { const p = session && session.peers.get(uid); return p && p.on && p.user.audioTrack ? p.user.audioTrack.getVolumeLevel() : 0; },
    mine: () => (session && session.mic ? session.mic.getVolumeLevel() : 0),
  };
})();
