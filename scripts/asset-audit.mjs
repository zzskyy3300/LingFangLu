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

const root = process.cwd();
const FINAL = join(root, 'public', 'assets', 'final');
const PH = join(root, 'public', 'assets', 'placeholder');
const IMG_EXT = /\.(png|webp)$/i;

/**
 * 接线期临时豁免：这些图已入仓但组件尚未接线（A13/CR-28 的待办）。
 * 接线完成后必须清空本数组——PENDING 非空即代表图片体系还没收口。
 * 清空后脚本回到"零豁免"状态，此后任何新入仓但未引用的图都会让审计失败。
 */
const PENDING = [
  // v2.31：ui_*（40 张）与 component_*（7 张）已全部接线并从白名单移除；
  // act_*（5 张）由 EXPAND 展开表穷举，同步移出。
  // v2.32 V32-21：contact_05~20 已随 18 位具名客户接入 CONTACT_IDS（20 键一对一），从白名单移除。
  // 剩余一项是"内容未定"而非"接线未做"：三位固定 NPC 立绘待确定登场位。
  // CR-30（v2.27）：三位固定 NPC 立绘，待确定出场位（PortraitSlot 已支持 npc 属性，但无调用点）
  ...['portrait_npc_steward', 'portrait_npc_demon', 'portrait_npc_assistant'].map(n => `${n}.png`),
  // v2.33 V33-04：阿墨情绪半身像 8 张（阶段 0 已生成入库，阶段 4 §6.1 才接线到
  // src/engine/assetNames.ts）。接线完成后必须从本白名单移除。
  ...[
    'portrait_assistant_calm', 'portrait_assistant_urgent',
    'portrait_assistant_happy', 'portrait_assistant_tease',
    'portrait_assistant_bow', 'portrait_assistant_bow_f0',
    'portrait_assistant_bow_f1', 'portrait_assistant_bow_f2',
  ].map(n => `${n}.png`),
];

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
  { re: /^portrait_npc_/, w: 900, h: 1350, alpha: true, label: 'portrait_npc_* 立绘' },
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

// ---------- 6. 报告 ----------
const fail = [];
const warn = [];

if (unused.length) fail.push(`零引用 ${unused.length} 张（不在 PENDING 白名单内）`);
if (missing.length) fail.push(`引用但缺文件 ${missing.length} 个`);
if (onlyFinal.length || onlyPh.length) fail.push('final 与 placeholder 文件名集合不一致');
if (specErrors.length) fail.push(`规格不符 ${specErrors.length} 项`);
if (unexpandable.length) warn.push(`无法穷举的模板前缀：${unexpandable.join(', ')}`);

const bar = '─'.repeat(64);
console.log(bar);
console.log('图片资源审计 · v2.26 A13');
console.log(bar);
console.log(`源码引用  字面量 ${literalRefs.size} 个 / 模板前缀 ${templatePrefixes.size} 个`
  + (hasBareTemplate ? ' / 含无前缀模板' : ''));
console.log(`目录      final ${finalNames.length} 张 / placeholder ${phNames.length} 张`);
console.log(`分类      在用 ${used.length} / 待接线 ${pending.length} / 零引用 ${unused.length}`);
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
