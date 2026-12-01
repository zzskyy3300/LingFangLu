import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * 版本号自增：每次有改动时运行 `npm run bump`，版本号 +0.01。
 * version.json 是唯一版本源，前端标题页与 exe 文件名都读取它。
 * 格式 MAJOR.MINOR（两位小数），如 1.01 -> 1.02 -> 1.10。
 */
const path = fileURLToPath(new URL('../version.json', import.meta.url));
const { version } = JSON.parse(readFileSync(path, 'utf-8'));

const [major, minor] = version.split('.').map(Number);
const totalHundredths = major * 100 + minor + 1; // +0.01
const nextMajor = Math.floor(totalHundredths / 100);
const nextMinor = totalHundredths % 100;
const nextVersion = `${nextMajor}.${String(nextMinor).padStart(2, '0')}`;

writeFileSync(path, JSON.stringify({ version: nextVersion }, null, 2) + '\n', 'utf-8');
console.log(`版本已更新: ${version} -> ${nextVersion}`);
