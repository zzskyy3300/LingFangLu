// v2.44 V44-10：首页标题毛笔字资源生成器
// 输入：tmp/title_wordmark_src.png（用户提供的透明底毛笔字，887×278，墨迹 785×166）
// 输出：public/assets/final/title_wordmark.png + public/assets/placeholder/title_wordmark.png
// 处理：等比放大到墨迹宽 950 → 烘入米白描边（#FBF8F0，半径 6px）→ 裁到内容框
//
// 用法：electron scripts/gen-title-wordmark.cjs
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'tmp', 'title_wordmark_src.png');
const OUT_FINAL = path.join(ROOT, 'public', 'assets', 'final', 'title_wordmark.png');
const OUT_PH = path.join(ROOT, 'public', 'assets', 'placeholder', 'title_wordmark.png');
const LOG = path.join(ROOT, 'tmp', 'gen-title.log');

const TARGET_INK_W = 770;   // 显示用墨迹宽度（1920 基准下占页宽约 40%，14:51 用户要求调小）
const STROKE_R = 6;         // 描边半径（px）
const STROKE_COLOR = '#FBF8F0';

const log = (...a) => { const s = a.join(' '); console.log(s); try { fs.appendFileSync(LOG, s + '\n'); } catch {} };

try { fs.unlinkSync(LOG); } catch {}

process.on('uncaughtException', e => { log('UNCAUGHT', e.stack || e.message); app.exit(1); });
process.on('unhandledRejection', e => { log('UNHANDLED', (e && e.stack) || String(e)); app.exit(1); });

app.whenReady().then(async () => {
  log('start');
  if (!fs.existsSync(SRC)) { log('✗ 缺少源图', SRC); app.exit(1); return; }

  const win = new BrowserWindow({ width: 1400, height: 600, show: false });
  // 必须用 file:// 页面加载，data: 页面无法读取 file:// 图片（跨 scheme 被拦）
  const pagePath = path.join(ROOT, 'tmp', 'gen-title.html');
  fs.mkdirSync(path.dirname(pagePath), { recursive: true });
  fs.writeFileSync(pagePath, '<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>', 'utf-8');
  await win.loadFile(pagePath);
  log('window loaded');

  const srcUrl = 'file:///' + SRC.replace(/\\/g, '/');
  let result;
  try {
    result = await win.webContents.executeJavaScript(`(async () => {
      const TARGET_INK_W = ${TARGET_INK_W};
      const STROKE_R = ${STROKE_R};
      const STROKE_COLOR = '${STROKE_COLOR}';
      const INK_W_SRC = 785, SRC_W = 887, SRC_H = 278;

      const img = await new Promise((res, rej) => {
        const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img load fail'));
        i.src = '${srcUrl}';
      });

      const s = TARGET_INK_W / INK_W_SRC;
      const dw = Math.round(SRC_W * s);
      const dh = Math.round(SRC_H * s);
      const pad = STROKE_R * 2 + 4;
      const cw = dw + pad * 2, ch = dh + pad * 2;

      const sil = document.createElement('canvas');
      sil.width = dw; sil.height = dh;
      const sx = sil.getContext('2d');
      sx.drawImage(img, 0, 0, dw, dh);
      sx.globalCompositeOperation = 'source-in';
      sx.fillStyle = STROKE_COLOR;
      sx.fillRect(0, 0, dw, dh);

      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      const ctx = c.getContext('2d');
      const N = 128;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        ctx.drawImage(sil, pad + Math.cos(a) * STROKE_R, pad + Math.sin(a) * STROKE_R);
      }
      ctx.drawImage(img, pad, pad, dw, dh);

      const data = ctx.getImageData(0, 0, cw, ch).data;
      let minX = cw, maxX = -1, minY = ch, maxY = -1;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        if (data[(y * cw + x) * 4 + 3] > 2) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
      const outW = maxX - minX + 1, outH = maxY - minY + 1;
      const out = document.createElement('canvas');
      out.width = outW; out.height = outH;
      out.getContext('2d').drawImage(c, -minX, -minY);

      return { dataUrl: out.toDataURL('image/png'), outW, outH, dw, dh, s: +s.toFixed(4) };
    })()`);
  } catch (e) {
    log('✗ executeJavaScript 失败:', (e && e.message) || String(e));
    app.exit(1);
    return;
  }

  log('rendered', JSON.stringify({ outW: result.outW, outH: result.outH, dw: result.dw, dh: result.dh, s: result.s }));

  const buf = Buffer.from(result.dataUrl.split(',')[1], 'base64');
  fs.mkdirSync(path.dirname(OUT_FINAL), { recursive: true });
  fs.mkdirSync(path.dirname(OUT_PH), { recursive: true });
  fs.writeFileSync(OUT_FINAL, buf);
  fs.writeFileSync(OUT_PH, buf);

  log('写入', OUT_FINAL);
  log('写入', OUT_PH);
  log('完成');
  app.exit(0);
});
