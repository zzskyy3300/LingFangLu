// v2.26 A13：图片资源审计
// 目的：把"哪张图有没有被引用"从人工 grep 变成可失败的断言。
//
// 为什么不能用 grep：源码里有大量模板拼接，完整文件名根本不存在于代码中。
//   effect_${e.id}.png / quality_${q}.png / odd_p${nn}.png / ${a.id}.png
//   faction_${g.key}.png / quality_frame_${n}.png / visitor_${..}.png ...
// 早期靠 grep 判断，把在用的 quality_1~6 判成死图（差点被删）。
//
// 用法：node scripts/asset-audit.mjs        正常审计，有问题 exit 1
//       node scripts/asset-audit.mjs --list 额外打印全部在用清单

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname, basename } from 'node:path';
import { inflateSync } from 'node:zlib';

const root = process.cwd();
const FINAL = join(root, 'public', 'assets', 'final');
const PH = join(root, 'public', 'assets', 'placeholder');
const IMG_EXT = /\.(png|webp)$/i;

/**
 * 接线期临时豁免：这些图已入仓但组件尚未接线（A13/CR-28 的待办）。
 * 接线完成后必须清空本数组——PENDING 非空即代表图片体系还没收口。
 * 清空后脚本回到"零豁免"状态，此后任何新入仓但未引用的图都会让审计失败。
 *
 * v2.33 V33-13：已清空。
 *   · 三位固定 NPC 立绘（portrait_npc_steward / demon / assistant）——
 *     CR-30（v2.27）规划但从未安排登场位，PortraitSlot 的 npc 属性也无任何调用点，
 *     全库零引用；且与 v2.27 起的人脉立绘路线（20 位具名人物 + 访客）功能重叠。
 *     2026-12-02 连同 final/placeholder 两侧共 6 张一并撤除。
 *   · portrait_assistant.png —— V33-04 把阿墨换成四张情绪半身像后零引用。
 *     它并非"降级兜底"：AssetImage 的 onError 走的是同名 placeholder 双胞胎，
 *     assistantMoodImage() 另有 calm 兜底，没有任何代码路径会加载这一张。
 */
const PENDING = [];

// ---------- 1. 收集源码 ----------
function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|js|jsx|json|css|html)$/.test(f)) out.push(p);
  }
  return out;
}

const srcFiles = [
  ...walk(join(root, 'src')),
  join(root, 'index.html'),
].filter(existsSync);

let blob = '';
for (const f of srcFiles) blob += `\n/*FILE:${f}*/\n` + readFileSync(f, 'utf8');

// 字面量文件名
const literalRefs = new Set();
for (const m of blob.matchAll(/[A-Za-z0-9_]+\.(?:png|webp)\b/g)) literalRefs.add(m[0]);

// 模板前缀：`prefix${...}.ext`，前缀可为 `effect_` / `odd_p` / `product_p0` 等任意形态
// 注意不能要求前缀以 `_` 结尾——`odd_p${nn}`、`product_p0${n}` 都不带下划线
const templatePrefixes = new Set();
for (const m of blob.matchAll(/([A-Za-z][A-Za-z0-9_]*)`?\$\{[^}]*\}(\.(?:png|webp))/g)) {
  if (m[1]) templatePrefixes.add(m[1]);
}

// 无前缀模板 `${a.id}.png`：只能靠已知数据源展开
const hasBareTemplate = /\$\{[^}]*\}\.(?:png|webp)/.test(
  blob.replace(/[A-Za-z][A-Za-z0-9_]*`?\$\{[^}]*\}\.(?:png|webp)/g, '')
);

// ---------- 2. 展开模板（穷举校验：模板能产出的 vs 目录里真有的） ----------
const DATA = join(root, 'src', 'data');
const readJson = n => JSON.parse(readFileSync(join(DATA, n), 'utf8'));
const arrOf = (j, k) => (Array.isArray(j) ? j : j[k]);

function effectsIds() {
  // codexRewards.json 的 id 形如 E_qingxin，去掉 E_ 前缀即 effect_*.png 的中间段
  const j = readJson('codexRewards.json');
  const list = Array.isArray(j) ? j : (j.rewards || j.entries || Object.values(j)[0]);
  return list.map(x => String(x.id).replace(/^E_/, ''));
}
function meritsIds() {
  return arrOf(readJson('meritActions.json'), 'actions').map(x => x.id);
}
function countOf(file, key) {
  const j = readJson(file);
  return arrOf(j, key).length;
}

// 前缀 → 该前缀"理论可产出"的文件名集合（null 表示无法穷举，只能按目录兜底）
const EXPAND = {
  'effect_': () => effectsIds().map(id => `effect_${id}.png`),
  'quality_': () => [1, 2, 3, 4, 5, 6].map(q => `quality_${q}.png`),
  'quality_frame_': () => [2, 3, 4, 5, 6].map(q => `quality_frame_${q}.png`),
  'odd_p': () => [1, 2, 3, 4, 5, 6, 7, 8].map(i => `odd_p${String(i).padStart(2, '0')}.png`),
  'faction_': () => ['sect', 'guild', 'ghost'].map(f => `faction_${f}.png`),
  'visitor_': () => Array.from({ length: countOf('visitorNames.json', 'visitors') },
    (_, i) => `visitor_${String(i + 1).padStart(2, '0')}.png`),
  'servant_': () => Array.from({ length: countOf('recruitNames.json', 'names') },
    (_, i) => `servant_${String(i + 1).padStart(2, '0')}.png`),
  'product_p0': () => [1, 2, 3, 4, 5].map(i => `product_p0${i}.png`),
  'garden_': () => ['empty', 'seed', 'leaf', 'fruit'].map(s => `garden_${s}.png`),
  // v2.31：结局插画与朱印改由 endingImageById / sealName 模板产出，
  // 有了确定的取值集合，展开表能穷举，从 PENDING 白名单里正式收口。
  'ending_': () => ['wash', 'market', 'demon', 'ascend'].map(e => `ending_${e}.webp`),
  'seal_': () => ['lingfang', 'xianmeng', 'momen'].map(s => `seal_${s}.png`),
  // v2.31：actImageName() 拼出的幕间插画名字是 act_01~05.webp，
  // 源码里没有字面量文件名，缺展开表会被误判成"待接线"（实际 ActIntro 已在渲染）。
  'act_': () => [1, 2, 3, 4, 5].map(i => `act_0${i}.webp`),
  // v2.31：天时图标按天时中文名映射，取值集合固定（months.json 的 12 个天时），
  // 展开表能穷举，故不再计入"无法穷举前缀"。
  'ui_weather_': () => [
    '灵雨如酥', '灵风拂柳', '骄阳灼灵', '地气蒸腾', '金风肃灵', '月蚀天晦',
    '雷雨洗尘', '流火铄金', '天高云阔', '寒露凝霜', '玄雪封灵', '岁暮天寒',
  ].map((_, i) => `ui_weather_${String(i + 1).padStart(2, '0')}.png`),
  // v2.31：品质图标 1~6。
  'ui_quality_': () => [1, 2, 3, 4, 5, 6].map(q => `ui_quality_${q}.png`),
  // v2.35：18 张逐买家画像按 clientId 拼名，4 张月末水墨小插画按序号拼名。
  // 不补这两条 EXPAND 就会判成"无法穷举模板前缀"，22 张图永远算待接线。
  'buyer_portrait_': () => readJson('clients.json').map(c => `buyer_portrait_${c.id}.png`),
  'audit_scene_': () => [1, 2, 3, 4].map(i => `audit_scene_0${i}.png`),
  // v2.48 V48-06：5 张事件选项精细图标（optionIconName 模板拼名）。
  // 不补这条 EXPAND 会被判"无法穷举前缀"，5 张全进 PENDING（v2.33 起 PENDING 必须为空）。
  'ui_opt_': () => ['trade', 'force', 'doc', 'aid', 'generic'].map(s => `ui_opt_${s}.png`),
};

const expanded = new Set();
const unexpandable = [];
for (const pre of templatePrefixes) {
  const fn = EXPAND[pre];
  if (fn) for (const n of fn()) expanded.add(n);
  else unexpandable.push(pre);
}
if (hasBareTemplate) for (const id of meritsIds()) expanded.add(`${id}.png`);

// ---------- 3. 读目录 ----------
const listImg = dir => readdirSync(dir).filter(f => IMG_EXT.test(f)).sort();
const finalNames = listImg(FINAL);
const phNames = listImg(PH);
const finalSet = new Set(finalNames);
const phSet = new Set(phNames);

// ---------- 4. 分类 ----------
const used = [];
const pending = [];
const unused = [];
const missing = [];

for (const n of finalNames) {
  if (literalRefs.has(n) || expanded.has(n)) used.push(n);
  else if (PENDING.includes(n)) pending.push(n);
  else unused.push(n);
}
for (const n of literalRefs) {
  // 只校验带图片扩展名、且看起来像资源名的引用
  if (!IMG_EXT.test(n)) continue;
  if (!finalSet.has(n) && !phSet.has(n)) missing.push(n);
}

const onlyFinal = finalNames.filter(n => !phSet.has(n));
const onlyPh = phNames.filter(n => !finalSet.has(n));

// ---------- 5. 规格校验 ----------
function imageInfo(path) {
  const b = readFileSync(path);
  if (b.length < 30) return null;
  if (b[0] === 0x89 && b[1] === 0x50) {
    return { fmt: 'png', w: b.readUInt32BE(16), h: b.readUInt32BE(20), colorType: b[25] };
  }
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const type = b.toString('ascii', 12, 16);
    if (type === 'VP8 ') {
      return { fmt: 'webp', w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff, colorType: -1 };
    }
    if (type === 'VP8L') {
      const bits = b.readUInt32LE(21);
      return { fmt: 'webp', w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1, colorType: -1 };
    }
    if (type === 'VP8X') {
      return { fmt: 'webp', w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1, colorType: -1 };
    }
  }
  return null;
}

const specErrors = [];
const EXPECT = [
  { re: /^ui_/, w: 128, h: 128, alpha: true, label: 'ui_* 图标' },
  { re: /^contact_/, w: 192, h: 240, alpha: true, label: 'contact_* 头像（v2.27 起 2 倍图）' },
  { re: /^component_/, w: 256, h: 256, alpha: true, label: 'component_* 阵材' },
  { re: /^bg_/, w: 1920, h: 1080, alpha: false, label: 'bg_* 场景底图（v2.27 起 1920x1080）' },
  { re: /^(act_|ending_)/, w: 1920, h: 1080, alpha: false, label: 'act_/ending_ 大图' },
  { re: /^seal_/, w: 512, h: 512, alpha: true, label: 'seal_* 朱印' },
  { re: /^tile_paper/, w: 512, h: 512, alpha: false, label: 'tile_paper 纸纹' },
];

// 铺满背景与平铺纹理本就不需要 alpha，dock_* 是用作卡片 background-image 的整幅底图
const NO_ALPHA_OK = /^(tile_paper|bg_|act_|ending_|dock_)/;

for (const n of finalNames) {
  const info = imageInfo(join(FINAL, n));
  if (!info) { specErrors.push(`${n}: 无法解析图片头`); continue; }
  const rule = EXPECT.find(r => r.re.test(n));
  if (rule) {
    if (info.w !== rule.w || info.h !== rule.h) {
      specErrors.push(`${n}: 尺寸 ${info.w}×${info.h}，应为 ${rule.w}×${rule.h}（${rule.label}）`);
    }
    if (rule.alpha && info.fmt === 'png' && info.colorType !== 6) {
      specErrors.push(`${n}: PNG colorType=${info.colorType}，应为 6（RGBA 透明底）`);
    }
  }
  // 全库禁止无 alpha 的 PNG（历史坑：portrait_disciple 是 colorType=2，570KB 且不可叠纸面）
  if (info.fmt === 'png' && info.colorType === 2 && !NO_ALPHA_OK.test(n)) {
    specErrors.push(`${n}: colorType=2 无 alpha 通道，全库要求 RGBA`);
  }
  // 背景类（bg_ / dock_）本就是满幅不透明图，不要求 alpha 通道
}

// ---------- 5b. 立绘 alpha 主体孔洞检测（v2.43 V43-06） ----------
// 历史坑：旧抠图脚本的 (sat<=30)&(mx>=150) 分支把肤色/白袍判成纸底，
// 泛洪从四边沿 1px 细缝爬进人物内部，RGB 保留但 alpha=0，画面出现半透明孔洞。
// 这里用与 tmp/recut_portraits.py 相同的口径：从四边泛洪标记「与边缘连通的透明区」
// 视为正常背景；仍透明且不与边缘连通的像素才是主体内部孔洞。
// 只查 final 交付立绘；placeholder 占位图不是抠图产物，不参与。
function decodePngRgba(file) {
  const b = readFileSync(file);
  if (b.length < 33 || !(b[0] === 0x89 && b[1] === 0x50)) return null;
  let pos = 8, w = 0, h = 0, depth = 0, ctype = 0, interlace = 0;
  const chunks = [];
  while (pos + 12 <= b.length) {
    const len = b.readUInt32BE(pos);
    const type = b.toString('ascii', pos + 4, pos + 8);
    if (pos + 12 + len > b.length) return null;
    if (type === 'IHDR') {
      w = b.readUInt32BE(pos + 8); h = b.readUInt32BE(pos + 12);
      depth = b[pos + 16]; ctype = b[pos + 17]; interlace = b[pos + 20];
    } else if (type === 'IDAT') chunks.push(b.subarray(pos + 8, pos + 8 + len));
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  // 本库立绘均为 8bit RGBA、非隔行；遇到其他格式直接报不可检测，避免误判通过。
  if (!w || !h || depth !== 8 || ctype !== 6 || interlace !== 0 || !chunks.length) return null;
  const raw = inflateSync(Buffer.concat(chunks));
  const stride = w * 4;
  if (raw.length < h * (stride + 1)) return null;
  const out = Buffer.alloc(h * stride);
  const paeth = (a, b2, c) => {
    const p = a + b2 - c;
    const pa = Math.abs(p - a), pb = Math.abs(p - b2), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : (pb <= pc ? b2 : c);
  };
  let p = 0;
  for (let y = 0; y < h; y++) {
    const ft = raw[p++];
    const src = raw.subarray(p, p + stride); p += stride;
    const dst = out.subarray(y * stride, (y + 1) * stride);
    const up = y > 0 ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let i = 0; i < stride; i++) {
      const a = i >= 4 ? dst[i - 4] : 0;
      const upv = up ? up[i] : 0;
      const c = up && i >= 4 ? up[i - 4] : 0;
      let v = src[i];
      if (ft === 1) v += a;
      else if (ft === 2) v += upv;
      else if (ft === 3) v += (a + upv) >> 1;
      else if (ft === 4) v += paeth(a, upv, c);
      else if (ft !== 0) return null;
      dst[i] = v & 0xff;
    }
  }
  return { w, h, data: out };
}

function centralHoleRatio(img) {
  const { w, h, data } = img;
  const n = w * h;
  const trans = new Uint8Array(n);
  for (let i = 0; i < n; i++) trans[i] = data[i * 4 + 3] < 40 ? 1 : 0;
  const seen = new Uint8Array(n);
  const q = new Int32Array(n);
  let head = 0, tail = 0;
  const push = idx => { if (trans[idx] && !seen[idx]) { seen[idx] = 1; q[tail++] = idx; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (head < tail) {
    const idx = q[head++];
    const y = Math.floor(idx / w), x = idx - y * w;
    if (y > 0) push(idx - w);
    if (y < h - 1) push(idx + w);
    if (x > 0) push(idx - 1);
    if (x < w - 1) push(idx + 1);
  }
  // 中心 60% 区域：主体所在范围，边缘正常透明不计入分母。
  const x0 = Math.floor(w * 0.2), x1 = Math.ceil(w * 0.8);
  const y0 = Math.floor(h * 0.2), y1 = Math.ceil(h * 0.8);
  let holes = 0, total = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      total++;
      const idx = y * w + x;
      if (trans[idx] && !seen[idx]) holes++;
    }
  }
  return total ? holes / total : 0;
}

const HOLE_LIMIT = 0.03;
const portraitHoleErrors = [];
const portraitHoleReport = [];
for (const n of finalNames) {
  if (!/^(buyer_portrait_|visitor_)/.test(n)) continue;
  const img = decodePngRgba(join(FINAL, n));
  if (!img) { portraitHoleErrors.push(`${n}: 非 8bit RGBA 非隔行 PNG，无法检测孔洞`); continue; }
  const ratio = centralHoleRatio(img);
  portraitHoleReport.push([n, ratio]);
  if (ratio > HOLE_LIMIT) {
    portraitHoleErrors.push(`${n}: 中心区主体透明孔洞 ${(ratio * 100).toFixed(2)}% > 3%`);
  }
}

// ---------- 6. 报告 ----------
const fail = [];
const warn = [];

if (unused.length) fail.push(`零引用 ${unused.length} 张（不在 PENDING 白名单内）`);
if (missing.length) fail.push(`引用但缺文件 ${missing.length} 个`);
if (onlyFinal.length || onlyPh.length) fail.push('final 与 placeholder 文件名集合不一致');
if (specErrors.length) fail.push(`规格不符 ${specErrors.length} 项`);
if (portraitHoleErrors.length) fail.push(`立绘主体孔洞 ${portraitHoleErrors.length} 张`);
if (unexpandable.length) warn.push(`无法穷举的模板前缀：${unexpandable.join(', ')}`);

const bar = '─'.repeat(64);
console.log(bar);
console.log('图片资源审计 · v2.26 A13');
console.log(bar);
console.log(`源码引用  字面量 ${literalRefs.size} 个 / 模板前缀 ${templatePrefixes.size} 个`
  + (hasBareTemplate ? ' / 含无前缀模板' : ''));
console.log(`目录      final ${finalNames.length} 张 / placeholder ${phNames.length} 张`);
console.log(`分类      在用 ${used.length} / 待接线 ${pending.length} / 零引用 ${unused.length}`);
if (portraitHoleReport.length) {
  const worst = portraitHoleReport.reduce((a, b) => (b[1] > a[1] ? b : a));
  console.log(`立绘孔洞  检测 ${portraitHoleReport.length} 张 / 上限 ${HOLE_LIMIT * 100}% / 最大 ${(worst[1] * 100).toFixed(2)}%（${worst[0]}）`);
}
if (process.argv.includes('--list')) {
  console.log(bar);
  console.log('在用清单：');
  used.sort().forEach(n => console.log('  ✓ ' + n));
}
console.log(bar);

if (unused.length) {
  console.log('✗ 零引用（无任何代码引用，也不在 PENDING）：');
  unused.forEach(n => console.log('    ' + n));
}
if (missing.length) {
  console.log('✗ 引用但文件不存在：');
  missing.forEach(n => console.log('    ' + n));
}
if (onlyFinal.length) {
  console.log('✗ 仅 final 有（placeholder 缺同名占位，缺图时会二次 404）：');
  onlyFinal.forEach(n => console.log('    ' + n));
}
if (onlyPh.length) {
  console.log('✗ 仅 placeholder 有（final 缺正式图）：');
  onlyPh.forEach(n => console.log('    ' + n));
}
if (specErrors.length) {
  console.log('✗ 规格不符：');
  specErrors.forEach(s => console.log('    ' + s));
}
if (portraitHoleErrors.length) {
  console.log('✗ 立绘主体透明孔洞（RGB 保留、alpha 被误清）：');
  portraitHoleErrors.forEach(s => console.log('    ' + s));
}
warn.forEach(w => console.log('! ' + w));
if (pending.length) {
  console.log(`! 待接线 ${pending.length} 张（PENDING 白名单，接线完成后清空）`);
}

console.log(bar);
if (fail.length) {
  console.log(`图片审计：失败（${fail.join('；')}）`);
  process.exit(1);
}
console.log(`图片审计：通过（在用 ${used.length} / 零引用 0 / 规格合规 ${finalNames.length} 张已校验）`);
