// v2.47 结局继续 → 退出的新槽号实测（用真实存档副本）
import { build } from 'esbuild';
import { resolve, join } from 'node:path';
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { createRequire } from 'node:module';

const root = resolve('.');
const require = createRequire(import.meta.url);
const { decrypt } = require(join(root, 'electron', 'saveCrypto.cjs'));

const savSrc = join(root, 'release', 'LingFang_v2.44', 'sav');
const workDir = join(root, 'scripts', '.tmp-sav-v47');
if (existsSync(workDir)) rmSync(workDir, { recursive: true, force: true });
mkdirSync(workDir, { recursive: true });
cpSync(savSrc, workDir, { recursive: true });

// ---- 按 main.cjs 的命名规则 mock 存档桥 ----
const slotFile = n => (Number(n) === 6 ? '06_auto.sav' : `${String(n).padStart(2, '0')}.sav`);
const endingFile = n => `ending_${String(n).padStart(2, '0')}.sav`;
const indexFile = '00_index.sav';

function readIdx() {
  try {
    const j = JSON.parse(decrypt(readFileSync(join(workDir, indexFile))));
    return Number(j.slot ?? j.lastSlot ?? 1);
  } catch { return 1; }
}
let lastSlotVal = readIdx();

globalThis.window = {
  gameSaves: {
    dir: () => workDir,
    openFolder: () => ({ ok: true, dir: workDir }),
    readSlot: n => {
      const p = join(workDir, slotFile(n));
      if (!existsSync(p)) return { ok: false, error: 'missing' };
      return { ok: true, text: decrypt(readFileSync(p)) };
    },
    writeSlot: (n, text) => {
      const p = join(workDir, slotFile(n));
      writeFileSync(p, Buffer.from(text, 'utf8'));
      return { ok: true };
    },
    readEnding: n => {
      const p = join(workDir, endingFile(n));
      if (!existsSync(p)) return { ok: false, error: 'missing' };
      return { ok: true, text: decrypt(readFileSync(p)) };
    },
    writeEnding: (n, text) => {
      const p = join(workDir, endingFile(n));
      writeFileSync(p, Buffer.from(text, 'utf8'));
      return { ok: true };
    },
    lastSlot: () => ({ ok: true, slot: lastSlotVal }),
    setLastSlot: n => { lastSlotVal = Number(n); return { ok: true }; },
    existsAny: () => true,
    migrate: () => ({ ok: true, written: 0 }),
    compactSlots: () => ({ ok: true, moved: [] }),
    listSlots: () => {
      const slots = [], endings = [];
      for (const f of require('node:fs').readdirSync(workDir)) {
        let m = /^(\d+)\.sav$/.exec(f);
        if (m) { const n = Number(m[1]); if (n >= 1 && n !== 6) slots.push(n); continue; }
        m = /^ending_(\d+)\.sav$/.exec(f);
        if (m) endings.push(Number(m[1]));
      }
      return { ok: true, slots: slots.sort((a, b) => a - b), endings: endings.sort((a, b) => a - b) };
    }
  }
};

const outfile = join(root, 'scripts', '.tmp-v47slot.mjs');
await build({
  stdin: {
    contents: `
      export { stateFromEndingSnapshot, loadGameFromSlot, saveOnQuit, reducer, listSlots } from './src/engine/state.ts';
      export { freshState } from './src/engine/data.ts';
    `,
    resolveDir: root,
    loader: 'ts'
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile,
  logLevel: 'error'
});

const E = await import('file:///' + outfile.replace(/\\/g, '/'));
const fs = require('node:fs');
const ls = () => fs.readdirSync(workDir).sort().join(' ');
const ok = (c, m) => console.log(`${c ? '✅' : '❌'} ${m}`);

console.log('初始存档目录：', ls());
console.log('索引 lastSlot =', lastSlotVal, '\n');

// ---------- 场景 A：从 ending_03.sav 读档 → 直接退出 ----------
{
  const st = E.stateFromEndingSnapshot(3);
  console.log('【A】从 ending_03 读档：saveSlot =', st?.saveSlot, 'readOnly =', st?.readOnly);
  const n = E.saveOnQuit(st);
  console.log('   退出后新槽号 =', n, '| 目录：', ls());
  ok(n === 8, `A：从结局快照读档后退出 → 新槽 08（原 03 不被覆盖）`);
  ok(fs.existsSync(join(workDir, '08.sav')), 'A：生成 08.sav');
  const before = decrypt(readFileSync(join(workDir, '03.sav')));
  ok(before.includes('"saveSlot":3'), 'A：03.sav 原样保留，未被改写');
  ok(fs.existsSync(join(workDir, 'ending_03.sav')), 'A：ending_03.sav 结局快照保留');
  // 复原
  if (fs.existsSync(join(workDir, '08.sav'))) fs.rmSync(join(workDir, '08.sav'));
}

// ---------- 场景 B：普通会话（槽 7）打完结局 → FREE_ROAM 重开 ----------
{
  const st = E.loadGameFromSlot(7);
  console.log('\n【B】读 07.sav：saveSlot =', st?.saveSlot, 'phase =', st?.phase, 'ending =', st?.ending);
  const after = E.reducer(st, { type: 'FREE_ROAM' });
  console.log('   FREE_ROAM 后 saveSlot =', after.saveSlot, 'readOnly =', after.readOnly,
    'freeRoamFromSlot =', after.flags.freeRoamFromSlot);
  ok(after.saveSlot === 8, 'B：重开玄圃玉 → 另存为槽 08');
  ok(after.readOnly === undefined, 'B：重开后解除只读');
  ok(fs.existsSync(join(workDir, '08.sav')), 'B：生成 08.sav');
  const s7 = decrypt(readFileSync(join(workDir, '07.sav')));
  ok(s7.includes('"saveSlot":7'), 'B：07.sav 未被改写');
  if (fs.existsSync(join(workDir, '08.sav'))) fs.rmSync(join(workDir, '08.sav'));
}

// ---------- 场景 C：从 ending_03 读档 → FREE_ROAM 重开 ----------
{
  const st = E.stateFromEndingSnapshot(3);
  const after = E.reducer(st, { type: 'FREE_ROAM' });
  console.log('\n【C】ending_03 读档后 FREE_ROAM：saveSlot =', after.saveSlot,
    'readOnly =', after.readOnly);
  ok(after.saveSlot === 8, 'C：重开玄圃玉 → 另存为槽 08');
  ok(fs.existsSync(join(workDir, '08.sav')), 'C：生成 08.sav');
  if (fs.existsSync(join(workDir, '08.sav'))) fs.rmSync(join(workDir, '08.sav'));
}

// ---------- 场景 D：普通会话退出（不涉及结局） ----------
{
  const st = E.loadGameFromSlot(5);
  const n = E.saveOnQuit(st);
  console.log('\n【D】普通会话 05 退出：saveOnQuit 返回', n);
  ok(n === 5, 'D：普通会话退出照旧写回当前槽 05，不另开新槽');
}

rmSync(workDir, { recursive: true, force: true });
console.log('\n=== 新槽号实测结束 ===');
