import { readFileSync, writeFileSync, mkdirSync, cpSync, renameSync, existsSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

/**
 * 手动组装 Windows portable（绕开 electron-builder 需要符号链接权限的签名步骤）。
 * - 从 version.json 读取版本号
 * - 默认输出目录: release/LingFang_v{version}/，可执行文件 LingFang_v{version}.exe
 * - v2.50 预览版 P-V05：加 --preview 时输出 release/LingFang_PRV_v{version}/ 与 LingFang_PRV_v{version}.exe
 */
const ROOT = dirname(fileURLToPath(new URL('.', import.meta.url)));
const { version } = JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf-8'));

// v2.50 预览版 P-V05：预览版与主版产物隔离，避免互相覆盖
const preview = process.argv.includes('--preview');
const dirName = preview ? `LingFang_PRV_v${version}` : `LingFang_v${version}`;
const exeName = preview ? `LingFang_PRV_v${version}.exe` : `LingFang_v${version}.exe`;

const outDir = join(ROOT, 'release', dirName);
const appDir = join(outDir, 'resources', 'app');
const electronDist = join(ROOT, 'node_modules', 'electron', 'dist');
const webDist = join(ROOT, 'dist');

console.log(`打包版本 v${version} -> ${outDir}`);

// 1. 复制 electron 运行时到输出目录
cpSync(electronDist, outDir, { recursive: true, force: true });

// 1b. v2.46 V46-01：只保留中英文 Chromium 语言包，其余删除（约省 40 MB）
const localesDir = join(outDir, 'locales');
if (existsSync(localesDir)) {
  const keep = new Set(['zh-CN.pak', 'en-US.pak']);
  let removed = 0;
  for (const f of readdirSync(localesDir)) {
    if (f.endsWith('.pak') && !keep.has(f)) {
      rmSync(join(localesDir, f), { force: true });
      removed++;
    }
  }
  console.log(`语言包裁剪：保留 zh-CN / en-US，删除 ${removed} 个`);
}

// 2. 组装 resources/app（先清空旧 dist，避免被替换的音频/图片残留在包内）
mkdirSync(appDir, { recursive: true });
rmSync(join(appDir, 'dist'), { recursive: true, force: true });
cpSync(webDist, join(appDir, 'dist'), { recursive: true, force: true });

// 2b. 校验包内 dist 与源 dist 一致（v2.36 新增）
// 背景：Windows 下若打包时游戏仍在运行，exe 会锁住 resources/app/dist，
// 上面 rmSync + cpSync 不报错但**不生效**，包内会残留上一版的旧 CSS/JS，
// 表现为「代码改了、实机没变」。这里逐文件比对哈希，不一致直接失败。
function listFiles(dir, base = dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...listFiles(full, base));
    else out.push(relative(base, full).replace(/\\/g, '/'));
  }
  return out.sort();
}
function hashOf(p) {
  return createHash('md5').update(readFileSync(p)).digest('hex');
}
const srcFiles = listFiles(webDist);
const pkgFiles = listFiles(join(appDir, 'dist'));
const missing = srcFiles.filter(f => !pkgFiles.includes(f));
const extra = pkgFiles.filter(f => !srcFiles.includes(f));
const diffHash = srcFiles
  .filter(f => pkgFiles.includes(f))
  .filter(f => hashOf(join(webDist, f)) !== hashOf(join(appDir, 'dist', f)));
if (missing.length || extra.length || diffHash.length) {
  console.error('✗ 包内 dist 与源 dist 不一致（多半是游戏实例未关闭，文件被占用）：');
  if (missing.length) console.error('  缺失:', missing.slice(0, 5).join(', '));
  if (extra.length) console.error('  多余:', extra.slice(0, 5).join(', '));
  if (diffHash.length) console.error('  内容不同:', diffHash.slice(0, 5).join(', '));
  console.error('  请先关闭运行中的 LingFang_v*.exe 再打包。');
  process.exit(1);
}
console.log(`包内 dist 校验通过：${srcFiles.length} 个文件逐一比对一致`);

// 3. package.json（改 main 指向我们的 main.cjs）
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8'));
pkg.main = 'main.cjs';
writeFileSync(join(appDir, 'package.json'), JSON.stringify(pkg, null, 2), 'utf-8');

// 4. 版本号 + Electron 主进程 / 预加载脚本（含只读测试存档 IPC）
writeFileSync(join(appDir, 'version.json'), JSON.stringify({ version }, null, 2) + '\n', 'utf-8');
cpSync(join(ROOT, 'electron', 'main.cjs'), join(appDir, 'main.cjs'), { force: true });
cpSync(join(ROOT, 'electron', 'preload.cjs'), join(appDir, 'preload.cjs'), { force: true });
// v2.38 V38-12：存档加解密纯函数模块（main.cjs require('./saveCrypto.cjs')）
const saveCryptoSrc = join(ROOT, 'electron', 'saveCrypto.cjs');
if (existsSync(saveCryptoSrc)) cpSync(saveCryptoSrc, join(appDir, 'saveCrypto.cjs'), { force: true });
else { console.error('✗ 缺少 electron/saveCrypto.cjs，打包后存档功能不可用'); process.exit(1); }

// 4b. 内置测试存档（游戏内调试面板可分页读取，也可运行时改选外部目录）
const savesSrc = join(ROOT, 'tests', 'ending-saves');
if (existsSync(savesSrc)) {
  cpSync(savesSrc, join(appDir, 'tests', 'ending-saves'), { recursive: true, force: true });
  console.log(`已内置测试存档: ${savesSrc}`);
}

// 5. 重命名 electron.exe -> LingFang(_PRV)_v{version}.exe
const srcExe = join(outDir, 'electron.exe');
const dstExe = join(outDir, exeName);
if (existsSync(srcExe)) renameSync(srcExe, dstExe);

console.log(`完成: ${dstExe}`);
