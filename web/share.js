'use strict';
// 结果摘要复制、分享卡片、回头看手机日历 .ics 导出。全部在浏览器本机生成。
// 用户写的问题、想法和合盘对方的称呼是私人内容：默认都不带，问题要用户在预览里自己勾选才带上。
const Share = (() => {
  const SERIF = '"Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", "Microsoft YaHei UI", "PingFang SC", sans-serif';
  const SANS = '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Segoe UI", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif';

  function summarize(title, question, view) {
    const lines = [title];
    if (question) lines.push('问题：' + question);
    if (view.word) lines.push('今日一字：' + view.word);
    if (view.text) lines.push(view.text);
    if (view.todo) lines.push('可以试试：' + view.todo);
    if (view.rows && view.parts) view.rows.forEach((r) => lines.push(`${r.name}（${r.got}）：${r.said}`, `可以试试：${r.todo}`));
    if (view.cards) view.cards.forEach((c) => lines.push(`${c.place} · ${c.name}：${c.text}`));
    if (view.three) view.three.forEach((x) => lines.push(`${x.title}：${x.text}`));
    if (view.master) lines.push(`${view.master.title}：${view.master.text}`);
    if (view.elementText) lines.push(view.elementText);
    if (view.lead) view.lead.forEach((s) => lines.push(`命宫主星 ${s.name}：${s.text}`));
    if (view.moonStar) lines.push(`月亮星宿 ${view.moonStar.name}：${view.moonStar.text}`);
    if (view.now) lines.push(`本卦：${view.now.name} — ${view.now.text}`);
    if (view.then) lines.push(`变卦：${view.then.name} — ${view.then.text}`);
    if (view.name && view.steps) lines.push(`落在「${view.name}」：${view.text}`);
    if (view.read) view.read.forEach((r) => lines.push(`${r.role} · ${r.name}：${r.text}`));
    if (view.links && view.sides) lines.push(`两个人的盘里，有 ${view.links.length} 条重点相位`);
    if (view.ask) lines.push('想一想：' + view.ask);
    return lines.filter(Boolean);
  }

  async function copyText(title, question, view) {
    const text = summarize(title, question, view).join('\n') + '\n\n—— 来自「问问星座」（仅供换角度思考，不预测未来）';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }

  function wrapLines(ctx, text, maxWidth) {
    const out = [];
    for (const para of String(text).split('\n')) {
      let line = '';
      for (const ch of para) {
        const test = line + ch;
        if (ctx.measureText(test).width > maxWidth && line) {
          out.push(line);
          line = ch;
        } else {
          line = test;
        }
      }
      if (line) out.push(line);
    }
    return out;
  }

  function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
  }

  function drawCard(title, question, view, dateLabel) {
    const W = 750;
    const PAD = 56;
    const INNER = W - PAD * 2 - 64;
    const bodyLines = summarize(title, question, view).slice(question ? 2 : 1, 9);

    const probe = document.createElement('canvas').getContext('2d');
    probe.font = `28px ${SANS}`;
    const wrapped = [];
    bodyLines.forEach((p) => {
      wrapLines(probe, p, INNER).forEach((l) => wrapped.push(l));
      wrapped.push('');
    });
    while (wrapped.length && !wrapped[wrapped.length - 1]) wrapped.pop();
    const qLines = question ? wrapLines(probe, '问：' + question, INNER) : [];
    const H = Math.max(760, 290 + qLines.length * 42 + wrapped.length * 42 + 170);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#e4e6fb');
    bg.addColorStop(0.55, '#efe6f6');
    bg.addColorStop(1, '#fae9ee');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.strokeStyle = 'rgba(106, 98, 200, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(PAD, PAD, W - PAD * 2, H - PAD * 2, 24);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(106, 98, 200, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(PAD + 14, PAD + 14, W - PAD * 2 - 28, H - PAD * 2 - 28, 16);
    ctx.stroke();

    const x = PAD + 32;
    let y = PAD + 74;
    ctx.fillStyle = '#5f57bf';
    ctx.font = `20px ${SANS}`;
    ctx.fillText(`${dateLabel}`, x, y);

    y += 64;
    ctx.fillStyle = '#28253c';
    ctx.font = `600 44px ${SERIF}`;
    ctx.fillText(title, x, y);

    y += 28;
    ctx.strokeStyle = '#5f57bf';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 68, y);
    ctx.stroke();

    y += 44;
    if (qLines.length) {
      ctx.fillStyle = '#423caa';
      ctx.font = `600 28px ${SERIF}`;
      qLines.forEach((l) => { ctx.fillText(l, x, y); y += 42; });
      y += 16;
    }

    ctx.fillStyle = '#3b3752';
    ctx.font = `27px ${SANS}`;
    wrapped.forEach((l) => {
      if (!l) { y += 16; return; }
      ctx.fillText(l, x, y);
      y += 42;
    });

    ctx.fillStyle = '#8d8aa3';
    ctx.font = `20px ${SANS}`;
    ctx.fillText('传统文化象征说法 · 仅供换角度思考，不预测未来', x, H - PAD - 40);

    return canvas;
  }

  // 小测试的结果图，竖版 3:4。只有测试名、结果和那段说明，不带选了什么、称呼和账号。
  async function drawQuiz(q, title, text) {
    const W = 900, H = 1200, INNER = 640, canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    canvas.width = W;
    canvas.height = H;
    const bg = ctx.createLinearGradient(0, 0, W, H);
    [[0, '#dfe2fb'], [0.55, '#efe4f6'], [1, '#fbe3e9']].forEach(([at, color]) => bg.addColorStop(at, color));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(60, 190, W - 120, H - 250, 40);
    ctx.fill();
    // 图标是页面上同一个，转成图片画上来
    const svg = Icons.tile(q.tile).querySelector('svg'), img = new Image();
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.setAttribute('width', 220);
    svg.setAttribute('height', 220);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    try { await img.decode(); ctx.drawImage(img, (W - 220) / 2, 80, 220, 220); } catch (_) { /* 图标画不出来，也照样出图 */ }
    ctx.textAlign = 'center';
    let y = 382;
    const put = (words, font, color, high) => { ctx.font = font; ctx.fillStyle = color; for (const l of wrapLines(ctx, words, INNER)) { ctx.fillText(l, W / 2, y); y += high; } };
    put(q.name, `32px ${SANS}`, '#5f57bf', 46);
    y += 52;
    put('我的结果', `28px ${SANS}`, '#625e78', 40);
    y += 40;
    put(title, `600 68px ${SERIF}`, '#28253c', 88);
    ctx.fillStyle = '#b23c68';
    ctx.fillRect(W / 2 - 36, y - 34, 72, 5);
    y += 44;
    ctx.textAlign = 'left';
    ctx.font = `34px ${SANS}`;
    ctx.fillStyle = '#3b3752';
    for (const l of wrapLines(ctx, text, INNER)) { ctx.fillText(l, (W - INNER) / 2, y); y += 58; }
    ctx.textAlign = 'center';
    ctx.font = `600 32px ${SERIF}`;
    ctx.fillStyle = '#28253c';
    ctx.fillText('问问星座', W / 2, H - 136);
    ctx.font = `25px ${SANS}`;
    ctx.fillStyle = '#625e78';
    ctx.fillText('五道小题，图个乐，帮你想想自己', W / 2, H - 94);
    return canvas;
  }

  // 年运的分享图，竖版 3:4。参数里只有年份、全年主题和十二个月的星级；生日、星座、城市、称呼都不传进来。
  function drawYear(year, theme, stars) {
    const W = 900, H = 1200, canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    canvas.width = W;
    canvas.height = H;
    const bg = ctx.createLinearGradient(0, 0, W, H);
    [[0, '#2e2a6e'], [0.6, '#6a4aa8'], [1, '#b8688c']].forEach(([at, color]) => bg.addColorStop(at, color));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f1ecff';
    ctx.font = `34px ${SANS}`;
    ctx.fillText(`我的 ${year} 年主题`, W / 2, 128);
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 70px ${SERIF}`;
    ctx.font = `600 ${Math.min(70, Math.floor(70 * 780 / ctx.measureText(theme).width))}px ${SERIF}`;      // 长的主题字小一点，保持一行
    ctx.fillText(theme, W / 2, 256);
    ctx.beginPath();
    ctx.roundRect(50, 370, W - 100, 660, 40);
    ctx.fill();
    stars.forEach((n, i) => {
      const x = 183 + (i % 3) * 267, y = 458 + Math.floor(i / 3) * 154;
      ctx.fillStyle = '#28253c';
      ctx.font = `600 36px ${SERIF}`;
      ctx.fillText(`${i + 1} 月`, x, y);
      ctx.font = `34px ${SANS}`;
      const one = ctx.measureText('★').width + 3;
      for (let k = 0; k < 5; k += 1) { ctx.fillStyle = k < n ? '#b23c68' : '#ddd6e6'; ctx.fillText('★', x + (k - 2) * one, y + 52); }
    });
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 32px ${SERIF}`;
    ctx.fillText('问问星座', W / 2, 1096);
    ctx.font = `25px ${SANS}`;
    ctx.fillText('星多是顺一点，星少是慢一点，不预测未来', W / 2, 1138);
    return canvas;
  }

  function saveCard(canvas, title, dateLabel) {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `问问星座-${title}-${dateLabel.replace(/[^\d]/g, '') || 'card'}.png`);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }, 'image/png');
  }

  function icsEscape(s) {
    return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  }

  function downloadIcs(record) {
    if (!record || !record.reviewDate) return;
    const d = record.reviewDate.replace(/-/g, '');
    const dt = new Date(`${record.reviewDate}T00:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + 1);
    const next = dt.toISOString().slice(0, 10).replace(/-/g, '');
    const title = '回顾我的记录';
    const desc = '打开问问星座的“记录”，看看后来怎么样了。';
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Zhanbu//CN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:${record.id}@zhanbu`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${d}`,
      `DTEND;VALUE=DATE:${next}`,
      `SUMMARY:${icsEscape(title)}`,
      `DESCRIPTION:${icsEscape(desc)}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `问问星座-回头看-${record.reviewDate}.ics`);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  return { copyText, drawCard, drawQuiz, drawYear, saveCard, downloadIcs };
})();
