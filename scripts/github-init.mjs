#!/usr/bin/env node
/**
 * 用 Personal Access Token 创建远程仓库并推送。
 *
 * 用法（token 只从环境变量读，不落盘、不进 git config）：
 *   GH_TOKEN=ghp_xxx GITHUB_USER=zzskyy3300 REPO_NAME=LingFangLu PRIVATE=true \
 *     node scripts/github-init.mjs
 *
 * 安全约定：
 *  - token 只在内存与子进程环境里，不写入 .git/config、不写入任何文件
 *  - 推送用一次性 URL，完成后把 origin 重置为不含 token 的干净地址
 *  - 结束时提示去撤销 token
 */

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const TOKEN = process.env.GH_TOKEN;
const USER = process.env.GITHUB_USER || 'zzskyy3300';
const REPO = process.env.REPO_NAME || 'LingFangLu';
const PRIVATE = (process.env.PRIVATE ?? 'true') !== 'false';
const BRANCH = process.env.BRANCH || 'main';

// 与 scripts/git-sync.sh 同一套代理规避逻辑：本机 6550 代理访问 GitHub 返回 502
const GIT_ENV = { ...process.env };
for (const k of ['http_proxy', 'https_proxy', 'all_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY']) {
  delete GIT_ENV[k];
}

function git(args, opts = {}) {
  return execFileSync('git', args, { encoding: 'utf8', env: GIT_ENV, ...opts }).trim();
}

function log(step, msg) {
  console.log(`\n[${step}] ${msg}`);
}

async function api(path, init = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'lingfanglu-init',
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { status: res.status, ok: res.ok, body };
}

async function main() {
  if (!TOKEN) {
    console.error('✗ 缺少 GH_TOKEN 环境变量');
    process.exit(1);
  }
  if (!existsSync('.git')) {
    console.error('✗ 请在仓库根目录运行（当前目录没有 .git）');
    process.exit(1);
  }

  log('1/5', '校验 token 与账号');
  const me = await api('/user');
  if (!me.ok) {
    console.error(`✗ token 无效（HTTP ${me.status}）：${JSON.stringify(me.body?.message || me.body)}`);
    process.exit(1);
  }
  console.log(`  已认证：${me.body.login}`);
  if (me.body.login.toLowerCase() !== USER.toLowerCase()) {
    console.log(`  ⚠ token 属于 ${me.body.login}，与目标账号 ${USER} 不一致，将按 token 所属账号建仓`);
  }
  const owner = me.body.login;

  log('2/5', `检查 ${owner}/${REPO} 是否已存在`);
  const existing = await api(`/repos/${owner}/${REPO}`);
  let created = false;
  if (existing.ok) {
    console.log(`  仓库已存在：${existing.body.html_url}（private=${existing.body.private}）`);
    if (existing.body.private !== PRIVATE) {
      console.log(`  注意：现有仓库可见性为 ${existing.body.private ? '私有' : '公开'}，本脚本不修改`);
    }
  } else if (existing.status === 404) {
    log('3/5', `创建${PRIVATE ? '私有' : '公开'}仓库 ${owner}/${REPO}`);
    const made = await api('/user/repos', {
      method: 'POST',
      body: JSON.stringify({
        name: REPO,
        private: PRIVATE,
        description: '散修灵坊录 · 修仙宗门经营模拟（Vite + React 18 + TS + Electron）',
        has_issues: true,
        has_wiki: false,
        has_projects: false,
        auto_init: false, // 关键：不初始化，避免与本地已有提交冲突
      }),
    });
    if (!made.ok) {
      console.error(`✗ 创建失败（HTTP ${made.status}）：${JSON.stringify(made.body?.message || made.body)}`);
      if (made.status === 403 || made.status === 401) {
        console.error('  可能原因：token 没有 repo 权限（classic PAT 需勾 repo；fine-grained 需 Administration: Read and write）');
      }
      process.exit(1);
    }
    created = true;
    console.log(`  已创建：${made.body.html_url}`);
  } else {
    console.error(`✗ 查询仓库失败（HTTP ${existing.status}）`);
    process.exit(1);
  }

  log('4/5', `推送 ${BRANCH} 到远程`);
  const cleanUrl = `https://github.com/${owner}/${REPO}.git`;
  // 一次性带凭据的 URL：仅存在于本次子进程参数，不写入配置
  const pushUrl = `https://x-access-token:${TOKEN}@github.com/${owner}/${REPO}.git`;

  if (git(['remote']).split('\n').includes('origin')) {
    git(['remote', 'set-url', 'origin', cleanUrl]);
  } else {
    git(['remote', 'add', 'origin', cleanUrl]);
  }

  try {
    const out = git(['push', '--porcelain', pushUrl, `${BRANCH}:${BRANCH}`]);
    console.log(out ? out.split('\n').map(l => '  ' + l).join('\n') : '  推送完成');
  } catch (e) {
    console.error('✗ 推送失败：');
    console.error(String(e.stderr || e.message).split('\n').map(l => '  ' + l).join('\n'));
    process.exit(1);
  }

  // 建立上游跟踪（不带 token 的干净地址）
  try { git(['branch', `--set-upstream-to=origin/${BRANCH}`, BRANCH]); } catch { /* 忽略 */ }

  log('5/5', '校验');
  console.log(`  origin 指向：${git(['remote', 'get-url', 'origin'])}`);
  if (git(['remote', 'get-url', 'origin']).includes('@')) {
    console.error('  ✗ origin 里残留凭据，请手动执行：git remote set-url origin ' + cleanUrl);
  }
  console.log(`  本地提交数：${git(['rev-list', '--count', 'HEAD'])}`);
  console.log(`  仓库地址：${cleanUrl}`);
  console.log(`  网页地址：https://github.com/${owner}/${REPO}`);
  if (created) console.log('  仓库为新建，首次提交后 GitHub 会自动识别 main 为默认分支');
  console.log('\n完成。建议现在去 Settings → Developer settings 撤销这个临时 token。');
}

main().catch(e => {
  console.error('✗ 未预期错误：', e?.message || e);
  process.exit(1);
});
