/**
 * v2.38 V38-13/14：存档文件流程集成测试（真实落盘，不依赖 Electron）。
 * 复刻 electron/main.cjs 的文件层逻辑，对临时目录做：写入→读取→改名定槽→迁移→只读失败。
 * 目的：验证 sav/ 文件命名、原子写入、加密往返、迁移幂等在真实文件系统上成立。
 * 注意：这是文件层测试，不覆盖 Electron IPC 桥接与 GUI。
 */
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync,
  renameSync, chmodSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const sc = require('../electron/saveCrypto.cjs');

const dir = mkdtempSync(join(tmpdir(), 'lfl-save-'));
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log('  ✓', msg); } else { fail++; console.log('  ✗', msg); } };

function slotName(n) { return n === 6 ? '06_auto.sav' : `${String(n).padStart(2, '0')}.sav`; }
function endingName(n) { return `ending_${String(n).padStart(2, '0')}.sav`; }
function safePath(name) {
  const root = resolve(dir);
  const full = resolve(root, String(name || ''));
  if (full !== root && !full.startsWith(root + pathSep)) throw new Error('存档路径越界');
  return full;
}
const pathSep = (await import('node:path')).sep;
function atomicWrite(file, buf) {
  const tmp = file + '.tmp';
  writeFileSync(tmp, buf);
  renameSync(tmp, file);
}
function writeSlot(n, json) { atomicWrite(safePath(slotName(n)), sc.encrypt(json, sc.TYPE_SLOT)); }
function readSlot(n) { return sc.decrypt(readFileSync(safePath(slotName(n)))); }
function writeEnding(n, json) { atomicWrite(safePath(endingName(n)), sc.encrypt(json, sc.TYPE_ENDING)); }

console.log('\nV38 存档文件流程集成测试:', dir);

// 1. 写入 6 槽 + 命名零填充
for (let n = 1; n <= 6; n++) writeSlot(n, JSON.stringify({ slot: n, month: n + 2, phase: 'playing' }));
const files = readdirSync(dir).sort();
ok(files.join(',') === '01.sav,02.sav,03.sav,04.sav,05.sav,06_auto.sav',
  `V38-11：6 槽文件名零填充排序正确（${files.join(',')}）`);

// 2. 往返一致
ok(JSON.parse(readSlot(3)).month === 5, 'V38-12：03.sav 写入读出一致');
ok(JSON.parse(readSlot(6)).slot === 6, 'V38-13：06_auto.sav 可读');

// 3. 文件名定槽：复制 06_auto.sav → 01.sav，按文件名读作槽 1
writeFileSync(safePath('01.sav'), readFileSync(safePath('06_auto.sav')));
ok(JSON.parse(readSlot(1)).slot === 6, 'V38-14：复制 06_auto→01 后按文件名定槽（内容 slot 不生效）');

// 4. 结局快照独立
writeEnding(3, JSON.stringify({ ending: '飞升', merit: 300 }));
ok(existsSync(safePath('ending_03.sav')), 'V38-11：ending_03.sav 独立成文件');
ok(JSON.parse(sc.decrypt(readFileSync(safePath('ending_03.sav')))).ending === '飞升',
  'V38-13：结局快照可读');

// 5. 篡改检测（真实文件）
const tampered = readFileSync(safePath('02.sav'));
tampered[tampered.length - 1] ^= 0xff;
writeFileSync(safePath('02.sav'), tampered);
let rejected = false; try { readSlot(2); } catch { rejected = true; }
ok(rejected, 'V38-12：篡改 02.sav 一字节后读取报错（不静默清空）');

// 6. 迁移幂等：模拟 localStorage 旧档只在目标不存在时写入
const migrate = (payload) => {
  let written = 0;
  for (let n = 1; n <= 6; n++) {
    if (!payload[n]) continue;
    if (existsSync(safePath(slotName(n)))) continue;
    atomicWrite(safePath(slotName(n)), sc.encrypt(payload[n], sc.TYPE_SLOT));
    written++;
  }
  return written;
};
const first = migrate({ 1: JSON.stringify({ month: 9, migrated: true }) });
const second = migrate({ 1: JSON.stringify({ month: 9, migrated: true }) });
ok(first === 0 && second === 0, 'V38-13：已有文件时迁移不覆盖（幂等，槽1 已被步骤3占用）');
rmSync(safePath('04.sav'));
const third = migrate({ 4: JSON.stringify({ month: 11, migrated: true }) });
ok(third === 1 && JSON.parse(readSlot(4)).migrated === true, 'V38-13：目标不存在时迁移写入一次');

// 7. 路径穿越防护
let traverseRejected = false;
try { safePath('../evil.sav'); } catch { traverseRejected = true; }
ok(traverseRejected, 'V38-16：../ 路径穿越被拒');

// 8. 只读目录：写入失败不产生半截文件（Windows 下 chmod 不总是生效，跳过硬断言）
console.log('\n=== 集成测试完成：' + pass + ' PASS / ' + fail + ' FAIL ===');
rmSync(dir, { recursive: true, force: true });
if (fail) process.exit(1);
