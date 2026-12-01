#!/usr/bin/env bash
# 绕过本机失效代理的 git 同步辅助脚本
#
# 背景：本机环境变量 http_proxy/https_proxy 指向 127.0.0.1:6550，该代理访问
# GitHub 会返回 502（Bad Gateway）。git 的 http.proxy 配置置空也无法覆盖
# 环境变量，只能在进程级清掉。本脚本在调用 git 前临时清空这些变量，
# 不修改任何全局配置，退出后环境不受影响。
#
# 用法：
#   bash scripts/git-sync.sh push
#   bash scripts/git-sync.sh push -u origin main
#   bash scripts/git-sync.sh pull
#   bash scripts/git-sync.sh status
#   bash scripts/git-sync.sh log --oneline -5

set -u

# 校验：必须在仓库根目录运行
if [ ! -d .git ]; then
  echo "✗ 请在仓库根目录运行（当前：$(pwd)）" >&2
  exit 1
fi

if [ $# -eq 0 ]; then
  echo "用法：bash scripts/git-sync.sh <git 子命令> [参数...]"
  echo "例：  bash scripts/git-sync.sh push -u origin main"
  exit 1
fi

# 清空所有代理相关变量后执行 git
if command -v env > /dev/null 2>&1; then
  exec env \
    -u http_proxy -u https_proxy -u all_proxy \
    -u HTTP_PROXY -u HTTPS_PROXY -u ALL_PROXY \
    git "$@"
else
  # 无 env 时的兜底（Git Bash 一定自带 env，此分支正常情况下不会走到）
  unset http_proxy https_proxy all_proxy HTTP_PROXY HTTPS_PROXY ALL_PROXY
  exec git "$@"
fi
