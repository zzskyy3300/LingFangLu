# GitHub 同步说明

> 适用版本：v2.25 / v2.26 迭代期
> 远程仓库：<https://github.com/zzskyy3300/LingFangLu>
> 本地仓库：`D:\zs\WINproject\LinFangLu`（分支 `main`）

## 一、为什么文档能「自动」同步

本项目文档全部是 `docs/` 下的纯文本 Markdown，没有 Word / Excel 二进制，也没有图片版需求稿。因此**文档同步 = 提交这些 `.md` 文件**，不需要导出、转换或第三方同步工具。

GitHub 会在网页上直接渲染 Markdown：打开 `docs/WorkBuddy交付_需求文档_流程验证版_v2.26.md` 就是带标题层级和表格的阅读视图，点「Raw」可取原文。

唯一的例外是文档里引用的预览图（如 `docs/图标总览_40张.png`、`docs/客户头像预览_20张.png`），它们是二进制，走同样的 `git add` 流程即可，GitHub 会显示为图片并提供预览。

## 二、一次性配置（已完成，换机器时照做）

```bash
cd /d/zs/WINproject/LinFangLu

git init -b main
git remote add origin https://github.com/zzskyy3300/LingFangLu.git

# 本机环境变量里有 http_proxy=127.0.0.1:6550，该代理访问 GitHub 返回 502，
# 所以对这个仓库单独关闭代理（只影响本仓库，不动全局）
git config --local http.proxy ""
git config --local https.proxy ""

git add -A
git commit -m "chore: 初始化仓库"
git push -u origin main
```

`git push` 首次会要求登录，浏览器完成授权后凭据由 Git Credential Manager 记住，之后不再询问。

## 三、日常同步流程

### 1. 写完文档，先提交文档

```bash
git add docs/
git commit -m "docs: v2.26 需求与开发文档定稿（CR-01~CR-28 / A1~A13）"
git push
```

先提交文档的好处：需求一旦推上去，就有了带时间戳的版本记录。后面开发跑偏，可以直接对着 GitHub 上的那一版比对「当初定的是什么」，而不是凭记忆争论。

### 2. 开发完成，提交代码

```bash
git add -A
git commit -m "feat: v2.26 实现（CR-01~CR-28）"
git push
```

### 3. 打标签，锁住可回滚的版本点

```bash
git tag -a v2.26 -m "v2.26：接单上限放开、活动 1 天、精细图标、20 位客户"
git push --tags
```

标签比 commit 哈希好记。日后要回到 v2.25 的行为，`git checkout v2.25` 即可。

### 4. 发版产物不进仓库

`release/` 已被 `.gitignore` 排除。打包产物约 200MB 且可复现，放 GitHub 会撞 100MB 单文件上限。要发布二进制，用 GitHub 的 Releases 页面手动上传：

```bash
# 打包完成后，到 GitHub → Releases → Draft a new release → 选 v2.26 标签 → 上传 zip
```

## 四、哪些东西不入库

`.gitignore` 已配好，核对过实际效果：

| 排除项 | 原因 |
|---|---|
| `node_modules/` | 依赖，`npm install` 可还原 |
| `dist/` | 构建产物，可复现 |
| `release/` | 打包产物，约 200MB，改走 Releases |
| `.tmp_*` / `*.log` | 临时文件 |
| `.workbuddy/backup/` / `.workbuddy/tmp*` | 历史快照与临时目录 |

`.workbuddy/memory/` 是**有意保留**的：`MEMORY.md` 记录工程约定（根目录、版本号四处同步、打包命令），每日日志记录踩过的坑（CSS 特异性、巡检断言落错页面、生图脚本坑位）。换机器时它是恢复项目约定最快的入口，而且全是纯文本，仅 101KB。已确认不含密钥与本机绝对路径。

**入库的**：`src/`、`public/assets/`（218+218 张图 + 8 段音频，约 13MB）、`docs/`、`scripts/`、`electron/`、配置文件。仓库 `.git` 约 41MB。

`.gitattributes` 里把 `*.png` / `*.webp` / `*.mp3` 标为 binary，避免 Git 尝试按文本做行尾转换而损坏图片。

## 五、提交信息约定

统一用前缀，扫 `git log` 时一眼能分出类型：

| 前缀 | 用于 |
|---|---|
| `docs:` | 需求 / 开发 / 变更文档 |
| `feat:` | 新功能、新机制（对应某条 CR） |
| `fix:` | 修 bug |
| `assets:` | 图片、音频增删替换 |
| `chore:` | 仓库配置、脚本、版本号 |

涉及具体需求时把编号带上，例如 `feat: CR-27 接单上限随幕次放开 3/4/5/6/6`。这样 `git log --grep=CR-27` 就能拉出这条需求的全部相关提交。

## 六、常见问题

**Q：`git push` 报 `Failed to connect ... 502`**
本机代理 `127.0.0.1:6550` 访问 GitHub 会返回 502。已对本仓库关闭代理。若换机器复现，执行：

```bash
git config --local http.proxy ""
git config --local https.proxy ""
```

**Q：推送时提示文件过大**
单文件超 100MB 会被拒。目前最大的入库文件是 `bg_*` 之外的 PNG，均小于 2MB，正常不会触发。若日后加入大图，先转 WebP（本项目横幅已从 33MB 降到 4.2MB）。

**Q：改了图但 GitHub 上还是旧图**
浏览器缓存。GitHub 的 Raw 链接是强缓存的，按 `Ctrl+F5`，或改用提交页里的图片预览。

**Q：能不能只同步文档、不同步代码？**
可以，`git add docs/` 单独提交即可。但建议文档和代码一起推，否则远程会出现「文档说做了、代码里没有」的错位。

**Q：`release/` 里的 exe 想给别人怎么发？**
不要从仓库发。直接整目录拷 `release/LingFang_vX.Y/`（含 `ffmpeg.dll`），或压缩后上传到 Releases。单独拷 exe 会启动失败。

## 七、当前仓库状态

```
分支      main（已设为默认分支，origin/main 已跟踪）
提交      见 git log（初始化 → README/同步说明 → 脚本 → 清理试听页）
远程      828 个文件
          public 444（final 218 + placeholder 218 + audio 8）
          tests 145 · src 105 · docs 95 · scripts 21 · electron 2 · 根 8
资源      final 218 张（198 PNG + 20 WebP）、placeholder 218 张、音频 8 段
标签      暂无（建议 v2.26 开发完成后打第一个）
```

推送已实测通过并逐项校验：关键文件全部在位，`node_modules/`、`dist/`、`release/` 零泄漏；远程 `origin` 地址不含凭据。

初始化提交已包含：v2.25 全部源码、218×2 张图片、8 段音频、v1.4~v2.26 全部文档、v2.26 新增的 `scripts/asset-audit.mjs`。

> **已清理**：`docs/v2.14_音色对比试听.html`（4.6MB）与 `docs/v2.14_背景音乐与效果音试听.html`（4.3MB）是 v2.14 调音时的一次性验证页，内嵌 base64 音频，已删除，`docs/` 由 19MB 降到 9.9MB。
> 生成它们的 `scripts/gen_timbre_preview.py` 与 `scripts/gen_bgm_preview.py` 仍保留——需要再调音时重跑脚本即可重建，重建的产物已被 `.gitignore` 的 `docs/*_试听.html` 规则挡在版本库外，不会再次入库。
>
> 注意：删除只影响后续检出。历史提交里仍带着这两个文件，`.git` 仍是 41MB；要真正缩小得重写历史（`git filter-repo`），不建议为 9MB 冒改写全部提交哈希的风险。
