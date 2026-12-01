import { readFileSync, writeFileSync, mkdirSync, cpSync, renameSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * 手动组装 Windows portable（绕开 electron-builder 需要符号链接权限的签名步骤）。
 * - 从 version.json 读取版本号
 * - 输出目录: release/LingFang_v{version}/
 * - 可执行文件: LingFang_v{version}.exe
 */
const ROOT = dirname(fileURLToPath(new URL('.', import.meta.url)));
const { version } = JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf-8'));

const outDir = join(ROOT, 'release', `LingFang_v${version}`);
const appDir = join(outDir, 'resources', 'app');
const electronDist = join(ROOT, 'node_modules', 'electron', 'dist');
const webDist = join(ROOT, 'dist');

console.log(`打包版本 v${version} -> ${outDir}`);

// 1. 复制 electron 运行时到输出目录
cpSync(electronDist, outDir, { recursive: true, force: true });

// 2. 组装 resources/app（先清空旧 dist，避免被替换的音频/图片残留在包内）
mkdirSync(appDir, { recursive: true });
rmSync(join(appDir, 'dist'), { recursive: true, force: true });
cpSync(webDist, join(appDir, 'dist'), { recursive: true, force: true });

// 3. package.json（改 main 指向我们的 main.cjs）
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8'));
pkg.main = 'main.cjs';
writeFileSync(join(appDir, 'package.json'), JSON.stringify(pkg, null, 2), 'utf-8');

// 4. 版本号 + Electron 主进程 / 预加载脚本（含只读测试存档 IPC）
writeFileSync(join(appDir, 'version.json'), JSON.stringify({ version }, null, 2) + '\n', 'utf-8');
cpSync(join(ROOT, 'electron', 'main.cjs'), join(appDir, 'main.cjs'), { force: true });
cpSync(join(ROOT, 'electron', 'preload.cjs'), join(appDir, 'preload.cjs'), { force: true });

// 4b. 内置测试存档（游戏内调试面板可分页读取，也可运行时改选外部目录）
const savesSrc = join(ROOT, 'tests', 'ending-saves');
if (existsSync(savesSrc)) {
  cpSync(savesSrc, join(appDir, 'tests', 'ending-saves'), { recursive: true, force: true });
  console.log(`已内置测试存档: ${savesSrc}`);
}

// 5. 重命名 electron.exe -> LingFang_v{version}.exe
const srcExe = join(outDir, 'electron.exe');
const dstExe = join(outDir, `LingFang_v${version}.exe`);
if (existsSync(srcExe)) renameSync(srcExe, dstExe);

console.log(`完成: ${dstExe}`);
