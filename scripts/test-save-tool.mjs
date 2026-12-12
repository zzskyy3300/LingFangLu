// 测试存档读取/调试工具：不限数量，读取 tests/ending-saves 下任意存档。
// 存档为 { _meta, state } 结构；state 为完整 GameState（2.14）。
//
// 用法（node scripts/test-save-tool.mjs <命令> [参数]）：
//   list                          列出全部测试存档（按方案分组）
//   info <文件或序号>              查看单份存档摘要（关键字段、结局、阶段）
//   run <文件或序号> [月数]        载入存档到引擎继续推进 N 月（默认1），打印每月摘要
//   grep <关键词>                 按方案/结局/阶段筛选存档
//   export <文件或序号> <槽位1-3>  把存档写成游戏槽位 JSON（供手动放入 localStorage 调试）
//   json <文件或序号>              输出原始存档 JSON
//
// “文件或序号”支持：相对 tests/ending-saves 的路径、绝对路径、或 list 显示的序号。
import { build } from 'esbuild';
import { resolve, join, dirname, relative, isAbsolute } from 'node:path';
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const SAVE_ROOT = join(root, 'tests', 'ending-saves');

const [, , cmd, ...args] = process.argv;

function walk(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.json') && name !== 'manifest.json') out.push(p);
  }
  return out;
}

let cache = null;
function allSaves() {
  if (!cache) {
    // v2.52 V52-01：测试存档目录已移除，给出明确提示而非静默返回空列表
    if (!existsSync(SAVE_ROOT)) {
      console.warn('提示：测试存档目录不存在，请先运行 node scripts/ending-scenarios.mjs 生成。');
    }
    cache = walk(SAVE_ROOT).map(p => {
      try {
        const d = JSON.parse(readFileSync(p, 'utf8'));
        return { path: p, rel: relative(SAVE_ROOT, p).replace(/\\/g, '/'), meta: d._meta ?? {}, state: d.state ?? d };
      } catch { return null; }
    }).filter(Boolean);
    // 稳定排序：按方案 + 月份 + 阶段
    cache.sort((a, b) => {
      const ka = `${a.meta.scenario ?? ''}|${String(a.meta.month ?? 0).padStart(3, '0')}|${a.meta.phaseLabel ?? ''}`;
      const kb = `${b.meta.scenario ?? ''}|${String(b.meta.month ?? 0).padStart(3, '0')}|${b.meta.phaseLabel ?? ''}`;
      return ka.localeCompare(kb, 'zh');
    });
  }
  return cache;
}

function resolveSave(ref) {
  if (!ref) return null;
  const saves = allSaves();
  if (/^\d+$/.test(ref)) return saves[Number(ref) - 1] ?? null;
  const abs = isAbsolute(ref) ? ref : resolve(root, ref);
  const hit = saves.find(s => s.path === abs || s.rel === ref || s.path.endsWith(ref));
  return hit ?? null;
}

function brief(s) {
  const m = s.meta;
  const st = s.state;
  return `[${m.scenario ?? '?'}] 第${String(st.month ?? m.month ?? '?').padStart(2, '0')}月 · 结局=${m.targetEnding ?? '?'}(${m.targetEndingName ?? '?'}) · ${m.phaseLabel ?? st.phase ?? '?'} · phase=${st.phase ?? '?'} · 功德=${st.resources?.merit ?? '?'} 业障=${st.resources?.karma ?? '?'} 证据=${st.evidence?.length ?? 0}`;
}

async function loadEngine() {
  const mockStorage = {};
  globalThis.localStorage = {
    getItem: k => (k in mockStorage ? mockStorage[k] : null),
    setItem: (k, v) => { mockStorage[k] = String(v); },
    removeItem: k => { delete mockStorage[k]; }
  };
  const outfile = join(__dirname, '.tmp-toolsave-engine.mjs');
  await build({
    stdin: {
      contents: `
        export { reducer } from './src/engine/state.ts';
        export { getEnding } from './src/engine/data.ts';
      `,
      resolveDir: root, loader: 'ts'
    },
    bundle: true, platform: 'node', format: 'esm', outfile, logLevel: 'silent'
  });
  const E = await import('file://' + outfile.replace(/\\/g, '/') + '?t=' + Date.now());
  return { E, mockStorage, outfile };
}

function needRef() {
  console.error('缺少存档参数。先用 list 查看序号，再传序号或路径。');
  process.exit(1);
}

(async () => {
  if (!cmd) {
    console.log('测试存档读取/调试工具。命令：list | info | run | grep | export | json');
    console.log('详细用法见 scripts/test-save-tool.mjs 顶部注释。');
    return;
  }

  if (cmd === 'list') {
    const saves = allSaves();
    console.log(`测试存档共 ${saves.length} 份（不限槽位）\n`);
    let lastSc = null;
    saves.forEach((s, i) => {
      if (s.meta.scenario !== lastSc) { console.log(`\n--- 方案 ${s.meta.scenario} · ${s.meta.scenarioName ?? ''} ---`); lastSc = s.meta.scenario; }
      console.log(`${String(i + 1).padStart(3)}. ${s.rel}`);
    });
    return;
  }

  if (cmd === 'grep') {
    const kw = args[0];
    if (!kw) { console.error('用法：grep <关键词>'); process.exit(1); }
    const saves = allSaves().filter(s => JSON.stringify(s.meta).includes(kw) || s.rel.includes(kw));
    console.log(`匹配 ${saves.length} 份：`);
    saves.forEach(s => console.log('  ' + brief(s)));
    return;
  }

  if (cmd === 'info') {
    if (!args[0]) needRef();
    const s = resolveSave(args[0]);
    if (!s) { console.error('未找到存档：' + args[0]); process.exit(1); }
    console.log('文件：' + s.rel);
    console.log(brief(s));
    console.log('\n_meta：');
    console.log(JSON.stringify(s.meta, null, 2));
    console.log('\nstate 关键字段：');
    const st = s.state;
    console.log(JSON.stringify({
      version: st.version, month: st.month, day: st.day, phase: st.phase,
      act: st.act, stage: st.stage, ending: st.ending, freeRoam: st.freeRoam,
      resources: st.resources, factions: st.factions,
      marketRank: st.marketRank, sectRank: st.sectRank,
      evidence: st.evidence, disciples: st.disciples?.length,
      contracts: st.contracts?.length, shipments: st.shipments?.length
    }, null, 2));
    return;
  }

  if (cmd === 'json') {
    if (!args[0]) needRef();
    const s = resolveSave(args[0]);
    if (!s) { console.error('未找到存档：' + args[0]); process.exit(1); }
    console.log(JSON.stringify({ _meta: s.meta, state: s.state }, null, 2));
    return;
  }

  if (cmd === 'run') {
    if (!args[0]) needRef();
    const s = resolveSave(args[0]);
    if (!s) { console.error('未找到存档：' + args[0]); process.exit(1); }
    const months = Math.max(0, Math.min(240, Number(args[1] ?? 1)));
    const { E, outfile } = await loadEngine();
    console.log('载入：' + brief(s));
    let st = s.state;
    if (st.phase !== 'playing') {
      st = E.reducer(st, { type: 'FREE_ROAM' });
      console.log('（存档非 playing，已自动 FREE_ROAM 解锁）');
    }
    for (let i = 1; i <= months; i++) {
      st = E.reducer(st, { type: 'RUN_AUDIT' });
      console.log(`  推进第${i}月 → 第${st.month}月 · ending=${st.ending} · phase=${st.phase} · 功德=${st.resources.merit} 业障=${st.resources.karma}`);
    }
    try { const { rmSync } = await import('node:fs'); rmSync(outfile, { force: true }); } catch {}
    return;
  }

  if (cmd === 'export') {
    if (!args[0]) needRef();
    const s = resolveSave(args[0]);
    if (!s) { console.error('未找到存档：' + args[0]); process.exit(1); }
    const slot = Math.max(1, Math.min(3, Number(args[1] ?? 1)));
    const outPath = join(SAVE_ROOT, `_exported_slot${slot}.json`);
    // 游戏槽位里存的是 GameState 本体（不含 _meta），用 saveSlot 标记槽位
    const st = { ...s.state, saveSlot: slot };
    writeFileSync(outPath, JSON.stringify(st, null, 2), 'utf8');
    console.log(`已导出槽位 ${slot} 存档：${relative(root, outPath)}`);
    console.log('调试用法：在浏览器/Electron 控制台把该 JSON 内容写入 localStorage：');
    console.log(`  localStorage.setItem('sanxiu_flow_slot_${slot}', JSON.stringify(<该JSON>))`);
    return;
  }

  console.error('未知命令：' + cmd);
  process.exit(1);
})().catch(e => { console.error('出错：', e); process.exit(1); });
