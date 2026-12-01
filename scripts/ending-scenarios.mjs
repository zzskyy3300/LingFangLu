// 《散修灵坊录》结局自动化测试：5 方案（4 正式结局 + 失败收尾），每月导出存档。
// 用法：node scripts/ending-scenarios.mjs
// 输出：tests/ending-saves/<结局ID>/第NN月_结局<ID>_<阶段>.json + manifest.json
import { build } from 'esbuild';
import { resolve, join, dirname } from 'node:path';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const SAVE_ROOT = join(root, 'tests', 'ending-saves');

// ---- mock localStorage（Node 环境）----
const mockStorage = {};
globalThis.localStorage = {
  getItem: k => (k in mockStorage ? mockStorage[k] : null),
  setItem: (k, v) => { mockStorage[k] = String(v); },
  removeItem: k => { delete mockStorage[k]; },
  clear: () => { for (const k of Object.keys(mockStorage)) delete mockStorage[k]; }
};

// ---- 用 esbuild 打包引擎（stdin 虚拟入口，复用 selfcheck 方式）----
const outfile = join(__dirname, '.tmp-ending-engine.mjs');
await build({
  stdin: {
    contents: `
      export { freshState } from './src/engine/data.ts';
      export { reducer } from './src/engine/state.ts';
      export { endingRules, getAvailableEndings } from './src/engine/endings.ts';
      export { getEnding } from './src/engine/data.ts';
      export { DAYS_PER_MONTH } from './src/engine/time.ts';
    `,
    resolveDir: root,
    loader: 'ts'
  },
  bundle: true, platform: 'node', format: 'esm', outfile, logLevel: 'silent'
});
const E = await import('file://' + outfile.replace(/\\/g, '/'));

// ---- 5 方案定义：结局 ID / 达成条件 patch / 听证前铺垫月数 ----
// 结局规则见 src/engine/endings.ts：
//   wash   证据>=3 且 功德>=60 且 宗门>=60
//   market 坊市身份>=4 且 散修盟>=70
//   demon  魔门>=75 且 业障>=60
//   ascend 功德>=80 且 业障<=20 且 宗门编制>=4 且 证据>=3
//   fallback 无自动条件：残账未清（失败收尾，条件不满足时的兜底）
const SCENARIOS = [
  {
    id: 'wash', name: '洗冤昭雪', target: 'wash', preMonths: 3,
    patch: { evidence: ['E01', 'E02', 'E03'], resources: { tainted: 0, clean: 400, merit: 65, karma: 10 }, factions: { tianTiao: 50, magic: 20, alliance: 50, officials: 50, sect: 65 } },
    note: '证据三份 + 功德65 + 宗门65 → 满足洗冤昭雪'
  },
  {
    id: 'market', name: '建市立坊', target: 'market', preMonths: 2,
    patch: { marketRank: 4, factions: { tianTiao: 50, magic: 20, alliance: 72, officials: 50, sect: 40 } },
    note: '坊市身份4 + 散修盟72 → 满足建市立坊'
  },
  {
    id: 'demon', name: '投魔问道', target: 'demon', preMonths: 4,
    patch: { factions: { tianTiao: 30, magic: 78, alliance: 40, officials: 30, sect: 35 }, resources: { tainted: 0, clean: 300, merit: 0, karma: 65 } },
    note: '魔门78 + 业障65 → 满足投魔问道'
  },
  {
    id: 'ascend', name: '飞升仙盟', target: 'ascend', preMonths: 3,
    patch: { evidence: ['E01', 'E02', 'E03'], sectRank: 4, resources: { tainted: 0, clean: 500, merit: 85, karma: 15 }, factions: { tianTiao: 50, magic: 20, alliance: 50, officials: 50, sect: 60 } },
    note: '功德85 + 业障15 + 宗门编制4 + 证据3 → 满足飞升仙盟'
  },
  {
    id: 'fallback', name: '残账未清（失败收尾）', target: 'fallback', preMonths: 2,
    patch: { evidence: [], resources: { tainted: 0, clean: 60, merit: 10, karma: 30 }, factions: { tianTiao: 45, magic: 25, alliance: 45, officials: 45, sect: 40 } },
    note: '证据不足、各项不达标 → 只剩残账未清'
  }
];

const POST_MONTHS = 24; // 结局后再跑两年
const manifest = [];
let totalSaves = 0;
const errors = [];

function pad(n) { return String(n).padStart(2, '0'); }

// 导出一份存档（wrapper：meta + state），文件内注明结局
function exportSave(state, scenario, phaseLabel, monthLabel) {
  const dir = join(SAVE_ROOT, scenario.id);
  mkdirSync(dir, { recursive: true });
  const endingName = E.getEnding(scenario.target)?.name ?? scenario.target;
  const meta = {
    scenario: scenario.id,
    scenarioName: scenario.name,
    targetEnding: scenario.target,
    targetEndingName: endingName,
    phaseLabel,
    month: state.month,
    day: state.day,
    gamePhase: state.phase,
    actualEnding: state.ending,
    stage: state.stage,
    merit: state.resources.merit,
    karma: state.resources.karma,
    evidence: state.evidence.length,
    note: scenario.note,
    savedAt: new Date().toISOString()
  };
  const fileName = `第${monthLabel}_结局${scenario.target}_${phaseLabel}.json`;
  const filePath = join(dir, fileName);
  // state 去掉运行时临时字段，保持与游戏存档同构
  const { lastAlchemyResult: _ignored, ...persisted } = state;
  writeFileSync(filePath, JSON.stringify({ _meta: meta, state: persisted }, null, 2), 'utf8');
  totalSaves++;
  manifest.push({
    scenario: scenario.id, scenarioName: scenario.name,
    targetEnding: scenario.target, targetEndingName: endingName,
    phaseLabel, month: state.month, file: `tests/ending-saves/${scenario.id}/${fileName}`
  });
}

function tickMonth(s) {
  // 推进一个月：RUN_AUDIT 内部 spendDays 到月末 + doAudit（month+1）
  return E.reducer(s, { type: 'RUN_AUDIT' });
}

console.log('=== 散修灵坊录 · 结局自动化测试（5 方案）===\n');

// 清空旧测试存档
if (existsSync(SAVE_ROOT)) rmSync(SAVE_ROOT, { recursive: true, force: true });
mkdirSync(SAVE_ROOT, { recursive: true });

for (const sc of SCENARIOS) {
  console.log(`\n【方案 ${sc.id}】${sc.name} — ${sc.note}`);
  let s = E.freshState();
  s = E.reducer(s, { type: 'NEW_GAME', slot: 1 });
  s = E.reducer(s, { type: 'START_PLAY' });

  // 阶段一：经营期，每月导出存档（标注"经营中"）
  for (let m = 1; m <= sc.preMonths; m++) {
    exportSave(s, sc, '经营中', pad(s.month));
    s = tickMonth(s);
  }
  exportSave(s, sc, '经营中', pad(s.month)); // 听证前最后一月

  // 阶段二：注入达成条件 → 触发结局
  s = E.reducer(s, { type: 'DEBUG_SET', patch: sc.patch });
  const available = E.getAvailableEndings(s);
  if (sc.target !== 'fallback') {
    if (!available.includes(sc.target)) {
      errors.push(`${sc.id}: 注入条件后 getAvailableEndings=${JSON.stringify(available)} 未含目标 ${sc.target}`);
      console.log(`  ✗ 条件未满足：${JSON.stringify(available)}`);
    } else {
      console.log(`  ✓ 达成条件满足：${available.join('、')}`);
    }
  } else {
    console.log(`  ✓ 失败收尾：可用结局 ${available.length ? available.join('、') : '无'} → 选残账未清`);
  }

  // 从 playing 阶段直接 SET_ENDING（state.ts playing 分支放行）
  if (s.phase !== 'playing') s = E.reducer(s, { type: 'DEBUG_SET', patch: { phase: 'playing' } });
  s = E.reducer(s, { type: 'SET_ENDING', id: sc.target });
  if (s.ending !== sc.target) {
    errors.push(`${sc.id}: SET_ENDING 后 ending=${s.ending} 期望 ${sc.target}`);
    console.log(`  ✗ 结局未落地：ending=${s.ending}`);
  } else {
    console.log(`  ✓ 结局落地：ending=${s.ending} phase=${s.phase} 第${s.month}月`);
  }
  exportSave(s, sc, '结局达成', pad(s.month));

  // 阶段三：结局后继续运行两年（FREE_ROAM 解锁 → 每月 RUN_AUDIT）
  if (s.phase !== 'playing') s = E.reducer(s, { type: 'FREE_ROAM' });
  console.log(`  → 自由经营解锁：phase=${s.phase} freeRoam=${s.freeRoam}，继续 ${POST_MONTHS} 个月`);
  for (let k = 1; k <= POST_MONTHS; k++) {
    s = tickMonth(s);
    if (s.ending !== sc.target) {
      errors.push(`${sc.id}: 结局后续第${k}月 ending 被覆盖为 ${s.ending}`);
    }
    exportSave(s, sc, '结局后续', pad(s.month));
  }
  console.log(`  ✓ 结局后两年完成：第${s.month}月，ending 保持 ${s.ending}`);
}

// 写 manifest
writeFileSync(join(SAVE_ROOT, 'manifest.json'), JSON.stringify({
  generatedAt: new Date().toISOString(),
  totalSaves,
  postMonthsPerScenario: POST_MONTHS,
  scenarios: SCENARIOS.map(s => ({ id: s.id, name: s.name, target: s.target, note: s.note })),
  saves: manifest
}, null, 2), 'utf8');

// 清理临时打包文件
try { rmSync(outfile, { force: true }); } catch {}

console.log(`\n=== 汇总 ===`);
console.log(`方案数：${SCENARIOS.length}（${SCENARIOS.map(s => s.id).join(' / ')}）`);
console.log(`存档总数：${totalSaves}`);
console.log(`结局后继续：每方案 ${POST_MONTHS} 个月`);
console.log(`输出目录：tests/ending-saves/`);
if (errors.length) {
  console.log(`\n✗ 失败 ${errors.length} 项：`);
  errors.forEach(e => console.log('  -', e));
  process.exitCode = 1;
} else {
  console.log(`\n✓ 全部 5 方案通过，无失败项`);
}
