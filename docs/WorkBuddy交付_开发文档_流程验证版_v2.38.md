# 《散修灵坊录》v2.38 开发文档 —— 灵墟香火回收 + 炼丹台改造 + 存档加密

> 日期：2026-12-06
> 依据：`docs/WorkBuddy交付_需求文档_流程验证版_v2.38.md`（**已闭合版**，V38-01 ~ V38-16，含 23:45 追加的 V38-10「展示开炉动画」开关）
> 基线：v2.37（`selfcheck 786/0`、`e2e 151/0`、`ui-audit 全项 ✅`、`asset-audit 296 在用/0/0`）
> 用户原话：「进行开发」（2026-12-06 23:49）
> 状态：**施工蓝图**。自动复核记录见 §8；复核通过后才按 §7 批次动代码。
> 纪律：出文档 → 自动复核 → 版本同步 → 全量回归 → 一次性打包 → 包内复验。**不中途停等确认。**

---

## 1. 版本与范围

| 项 | 值 |
|---|---|
| 版本号 | **2.38**（源码已是 2.38：`version.json`、`package.json`、`src/data/initialState.json`、`src/engine/state.ts` 的 `next.version`；脚本写死版本见 §9.2） |
| 打包目录 | `release/LingFang_v2.38/LingFang_v2.38.exe`（**全版唯一一个包**；现存同目录是 22:49 误打包产物，§7 批次末重打覆盖） |
| 施工条目 | V38-04 ~ V38-16 共 **13 项**；V38-01~03 已施工，本文档只做补录（§3.0） |
| 新增素材 | 3 张炼丹台分层图（V38-07）：`bg_alchemy_base.webp`（1920×1080 不透明底图）、`furnace_body.png`、`furnace_lid.png`（RGBA 抠底），各 `final` + `placeholder` 双胞胎。注：body/lid 原计划命名 `bg_alchemy_*`，因 `asset-audit` 对 `bg_*` 强制 1920×1080 不透明，故改 `furnace_*`（见 §8.5） |
| 新增依赖 | 无（AES 用 Node 内置 `crypto`，不装第三方包） |
| 新增存档字段 | 无（存档**文件**替换 localStorage，但 `GameState` 结构不变；V38-11~16 改的是存储层） |
| 新增偏好键 | `sanxiu_opening_anim`（V38-10 展示开关，localStorage，默认 on） |
| 机制变化 | 无。V38-01~03 只加消耗端；其余条目不动成丹率、品质、火候、奇方判定与事件概率 |

---

## 2. 文件改动总表

| # | 文件 | 改动 | 对应需求 |
|---|---|---|---|
| 1 | `src/components/NavRail.tsx` | `ICON_FOR_PAGE.inventory: 'storage'` → `'inventory'`（已施工，补录） | V38-04 |
| 2 | `scripts/selfcheck.mjs` | §39 四条（图标键一致性，已施工，补录） | V38-04 |
| 3 | `src/components/InfoModal.tsx` | 新建通用「详细说明」弹窗（已施工，补录） | V38-05 |
| 4 | `src/components/DisciplesPanel.tsx` / `WorkshopView.tsx` / `AlchemyTable.tsx` | 三处长说明改「详细说明」按钮 + `InfoModal`（已施工，补录） | V38-05 |
| 5 | `src/styles/grammar-v235.css` | 新增 `.info-modal` 一族（已施工，补录） | V38-05 |
| 6 | `scripts/selfcheck.mjs` | §40 十五条（已施工，补录） | V38-05 |
| 7 | `src/components/AlchemyTable.tsx` | 「配方速查」「奇方传闻」两块改折叠，默认收起 | V38-06 |
| 8 | `public/assets/{final,placeholder}/bg_alchemy_{base,body,lid}.webp` | 新增炉体分层三图（MiniMax + 抠底） | V38-07 |
| 9 | `src/components/AlchemyTable.tsx` / `src/styles/anim-v232.css` | 炉体容器 150 → 450px，`object-position:center bottom`，三层叠放 | V38-07 |
| 10 | `src/components/AlchemyTable.tsx` | 投料飞行 470ms → 1500ms，起点跟随被点卡片 | V38-08 |
| 11 | `src/styles/anim-v232.css` | 炉火三档高度随 `--flame-h`，相冲配色保留 | V38-09 |
| 12 | `src/components/AlchemyTable.tsx` / `src/App.tsx` | 开炉演出门控：结果落 pending → 演出 → 弹结算窗 | V38-10 |
| 13 | `src/utils/prefs.ts` / `src/components/AlchemyResultModal.tsx` | 新增 `sanxiu_opening_anim` 偏好 + 结算窗勾选框 | V38-10 |
| 14 | `src/engine/saveStore.ts` | **新建**：游戏存档目录、文件名映射、原子写入、迁移入口 | V38-11/13 |
| 15 | `electron/main.cjs` | 新增游戏存档 IPC（`game-saves:*`）：目录解析、AES-256-GCM 加解密、读写、打开文件夹 | V38-12/15 |
| 16 | `electron/preload.cjs` | 新增 `gameSaves` 同步/异步桥 | V38-12/16 |
| 17 | `src/engine/state.ts` | 存档函数切换到文件桥，保留 localStorage 迁移与浏览器回退 | V38-13 |
| 18 | `src/components/TitleScreen.tsx` / `SettingsPage.tsx` | 显示存档目录、「打开存档文件夹」入口、存档位置说明 | V38-15 |
| 19 | `.gitignore` | 加入 `sav/` | V38-11 |
| 20 | `scripts/selfcheck.mjs` | 新增 §41~§46（折叠/演出/开关/存档）断言 | 全版 |
| 21 | `scripts/e2e.cjs`、`scripts/ui-audit.mjs` | 写死版本号实核**无需改**（见 §9.2）；e2e 仅顺手改一处断言文案尾注 | 全版 |

> `bump-version.mjs` 只改 `version.json`；源码三处（v2.38 已是目标值）与脚本写死版本的实核结论见 §9.2，不再按旧版行号盲改。

---

## 3. 逐项施工细节

### 3.0 V38-01 ~ V38-03 补录（已施工，仅存档凭证）

这三项在 22:32 已按需求施工完毕，门禁全绿并打过一次 `LingFang_v2.38.exe`（181 MB，待重打）。本版不重复施工，只在开发文档留档：

- `src/data/void.json`（唯一数值源）+ `src/engine/void.ts`（纯函数：`guildDues` / `ascendStatus` / `nextMemory` 等）。
- `src/engine/state.ts`：`doAudit()` 加仙盟常例扣费；新增 `VOID_ASCEND` / `RESTORE_MEMORY` 动作；飞升规则加第五条。
- `src/components/MeritHall.tsx`：功德堂「灵墟 · 香火工程」三张卡。
- `scripts/selfcheck.mjs` §38 共 42 条断言；`selfcheck` 725 → 767。
- 关键坑（已处理）：`state.phase !== 'playing'` 早退导致断言假通过，§38 显式设 phase；月初扣费写在新月月志，断言看 `state.monthLog`。

### 3.1 V38-04 · 左栏「库房」图标（已施工，先改后补文档）

**根因**：不是缺图，是键名错配。`NavRail.tsx:48-67` 的 `ICON_FOR_PAGE.inventory` 原写 `'storage'`，而 `assetNames.ts:236-257` 的 `NAV_ICON_IDS` 键名是 `inventory`，`navIconName('storage')` 返回 `null`，`NavIcon` 整块不渲染。`ui_nav_storage.png` 在 `final/` 与 `placeholder/` 都在位。

```tsx
// NavRail.tsx:56（已改）
inventory: 'inventory',   // 原 'storage'
```

`selfcheck.mjs:3311-3335` §39 四条：每条映射都能命中 `NAV_ICON_IDS`（最值钱的一条，以后新增菜单键名写错直接红）、库房键已修正、图在双目录均在位、映射条数 ≥18。

> **开发文档必须注明**：本项属「先改后补文档」，见需求文档 §7.2；不得伪装成按流程产出。

### 3.2 V38-05 · 三处长说明改弹窗（已施工，先改后补文档）

- 新建 `src/components/InfoModal.tsx`：× / 确认 / 遮罩空白 / Esc 四种关闭方式，统一 `data-testid` 派生。
- `DisciplesPanel.tsx`：原「托管说明」常驻卡移除，按钮旁挂 `InfoModal`。
- `WorkshopView.tsx`：坊内动画说明收进弹窗，`workshop-anim-note` 文案保留（ui-audit 在读）。
- `AlchemyTable.tsx:85-87, 291-309`：奇方规则/成丹率/演出/品质档位四段收进弹窗，**文案一字未改**（含字符串 `炼丹演出：炉火常亮`、`品质档位：`）。
- `grammar-v235.css:106-118`：`.info-modal` 一族。
- `selfcheck.mjs:3342-3376` §40 十五条。
- **未完成项**：坊内动态那处弹窗未做运行时实测（只在有在册灵仆时渲染）；本版复核阶段造一个有灵仆的存档补测，方法见 §8.4。

### 3.3 V38-06 · 配方速查 / 奇方传闻折叠

**现状**：`AlchemyTable.tsx:255-287` 两块 `.recipe-list` 常驻展开，是第二列高度的主要来源。

**改法**（组件内 `useState`，不记忆——§5.8 第 2 项已拍板）：

```tsx
const [listOpen, setListOpen] = useState({ recipe: false, odd: false });

// 配方速查标题：可点，带三角
<h3 style={{ marginTop: 12 }}>
  <button className="fold-toggle" data-testid="fold-recipe"
    onClick={() => setListOpen(o => ({ ...o, recipe: !o.recipe }))}>
    <span className={`fold-caret ${listOpen.recipe ? 'open' : ''}`}>▾</span> 配方速查
  </button>
</h3>
{listOpen.recipe && <div className="recipe-list">…原样…</div>}

// 奇方传闻同理：data-testid="fold-odd"，listOpen.odd
```

- **点标题与点三角等效**：三角在按钮内，不单独绑事件。
- 展开后内容**一字不改**：`主：${fmt(o.main)}`、`系统不会记住上次用的差方`、`成丹即入册` 等字符串保持（ui-audit 在读，见 §5.7）。
- `.fold-toggle` / `.fold-caret` 样式加到 `grammar-v235.css`，只做按钮复位与三角旋转，不影响 `.brew-layout` 列宽。

### 3.4 V38-07 · 炉子主图 ×3 高 + 分层素材

**现状**：`AlchemyTable.tsx:226-241` 炉体容器包一张 `bg_alchemy.webp`（1920×1080），`style={{ width:'100%', height:150, objectFit:'cover' }}`；`global.css:291` 三列栅格 `minmax(220px,.9fr) minmax(280px,1.1fr) minmax(260px,1fr)`。

**§5.8 第 3 项已拍板**：图片向下拓展到 450px，**三列列宽一律不改**，同列下方内容顺延，页面变长、允许滚动。不做加宽左栏、不做压缩补偿。

**Three-layer 分层**（为 V38-08 开盖 / V38-10 掀盖服务）：

| 层 | 文件 | 内容 | z-index |
|---|---|---|---|
| 底 | `bg_alchemy_base.webp` | 桌案 + 炭盆 + 炉脚（炉口以上留空） | 1 |
| 身 | `furnace_body.png` | 炉身（RGBA 抠底，炉口边缘可裁） | 2 |
| 盖 | `furnace_lid.png` | 炉盖（RGBA 抠底，可单独上抬后仰） | 3 |

**素材生成步骤**（本机 MiniMax + ComfyUI，`E:\AI_Video`）：

```bash
# 1) 起 ComfyUI（若未运行）
#    E:\AI_Video\ComfyUI_windows_portable\run_nvidia_gpu.bat

# 2) 三张图，参考图 bg_alchemy.webp + ui_nav_alchemy.png
python scripts/minimax_image.py "<base 提示词>" bg_alchemy_base 2688 1504 \
  public/assets/final/bg_alchemy.webp public/assets/final/ui_nav_alchemy.png
python scripts/minimax_image.py "<body 提示词>" bg_alchemy_body 2688 1504 <同上参考图>
python scripts/minimax_image.py "<lid 提示词>" bg_alchemy_lid 2688 1504 <同上参考图>

# 3) 后处理（scripts/v238_furnace_assets.py）：底图缩 1920×1080 webp；
#    body/lid 按自适应棋盘格基色抠底（浅格 226/236、深格 62/75）→ RGBA PNG；
#    lid 额外用椭圆羽化蒙版清掉外围暖色光晕。final/ 与 placeholder/ 同名同规格。
python scripts/v238_furnace_assets.py
```

- 出图参数：6 步 / CFG 1 / euler+simple（脚本默认）；禁照片写实；炉身铭文只做纹样不写字。
- 硬约束：落盘原生像素 ≥ 显示尺寸 ×2；**禁止小图放大**；三张图光位与色温一致。
- 底图裁切：容器 450×约 420（比例 ≈1.07），底图 4:5（0.8）按 `object-fit: cover` 会裁上下，**必须配 `object-position: center bottom`**，保住桌案、炭盆、炉脚；炉口位置以「合成后炉身落在容器垂直 45%~55%」回调。

**接线**（替换 `AlchemyTable.tsx:232-236` 的单张图）：

```tsx
<div className="alchemy-furnace" data-testid="alchemy-furnace" ref={furnaceRef}
  style={{ '--flame-h': `${flameH}px` } as React.CSSProperties}>
  <AssetImage name="bg_alchemy_base.webp" className="furnace-layer furnace-base" alt="炼丹台丹炉" />
  <AssetImage name="furnace_body.png" className="furnace-layer furnace-body" alt="" />
  <AssetImage name="furnace_lid.png" className="furnace-layer furnace-lid" alt="" />
  {animOn ? <i className={`flame flame-${taste}`} aria-hidden="true" />
          : <i className="flame-static" data-testid="flame-static" aria-hidden="true" />}
</div>
```

- CSS：`.furnace-layer { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:center bottom; }`，底/身/盖分别 z-index 1/2/3；容器内联 `height:450` 替代原 150。
- 新增素材进 `asset-audit`（当前 296 在用），门禁要求零引用 0。

### 3.5 V38-08 · 投料动画（开盖 → 慢飞 → 入炉 → 合盖）

**现状**：`AlchemyTable.tsx:59-75` 的 `addHerb()` 用 `window.setTimeout(..., 470)` 清 `flying`；`:243-254` 渲染 `.herb-flying`。

**§5.8 第 4 项已拍板**：`FLY_MS = 1500`（开盖/合盖时长单独常量）。

```tsx
const FLY_MS = 1500;
const LID_MS = 300;   // 开盖 + 合盖各 300ms，与飞行分开定义
// addHerb 内：立即开盖 → 飞行 → 入炉 → 合盖
setLidOpen(true);
setFlying({ ... });
window.setTimeout(() => { setFlying(null); setLidOpen(false); }, LID_MS + FLY_MS + LID_MS);
```

- 起点跟随被点卡片：`from = srcEl.getBoundingClientRect()`（已有，保留）；终点炉口 `.alchemy-furnace`。
- 关动效（`!animOn` 或降级）时跳过动画直接 `onAdd`，不等待（与现状一致）。
- `.herb-flying` / `.flame-static` / `flame` 类名与 `炼丹演出：炉火常亮` 文案**必须保留**（ui-audit 读）。

### 3.6 V38-09 · 火候三档炉体状态

**现状**：`AlchemyTable.tsx:50` 已算 `flameH`（mild 30 / medium 46 / 武 64），`:230` 写入 `--flame-h`；`anim-v232.css:59-81` 的 `.flame` 读该变量。

**改法**：三档炉体明暗/火焰可辨，过渡平滑：

```css
/* anim-v232.css：在三档 flame-* 上补 body 明暗与过渡 */
.alchemy-furnace .furnace-body { transition: filter .35s ease; }
.alchemy-furnace[data-heat="mild"]   .furnace-body { filter: brightness(.88); }
.alchemy-furnace[data-heat="medium"] .furnace-body { filter: brightness(1); }
.alchemy-furnace[data-heat="fierce"] .furnace-body { filter: brightness(1.12) saturate(1.08); } /* 武火实际枚举是 fierce，不是 hot */
```

- `AlchemyTable.tsx:227` 容器加 `data-heat={state.brew.heat}`，只读 heat，不改判定。
- 相冲投料（`taste === 'clash'`）时火焰转红但高度仍随档位：`.flame-clash` 只改配色，不覆盖 `height: var(--flame-h)`。
- 关闭动效时 `flame-static` 高度仍读 `--flame-h`，三档差保留。

### 3.7 V38-10 · 开炉演出 + 结算窗「展示开炉动画」开关

**现状**：`App.tsx:149-156` 监听到 `state.lastAlchemyResult` 就 `setAlchemyResult` 立即弹窗；结算窗 `AlchemyResultModal.tsx` 的 `reveal-*` 只在弹窗内播，炉子本体无表现。

**演出门控**（不改 reducer 结算逻辑，只改「何时把结果交给弹窗」）：

```tsx
// App.tsx:142 附近新增
const [pendingAlchemy, setPendingAlchemy] = useState<AlchemyResult | null>(null);
const [alchemyStage, setAlchemyStage] = useState<'idle' | 'quiet' | 'open' | 'rise'>('idle');

// 原 useEffect（:149-156）改为：结果先落 pending
useEffect(() => {
  const result = state.lastAlchemyResult;
  if (!result) return;
  dispatch({ type: 'CLEAR_ALCHEMY_RESULT' });
  const show = usePref('sanxiu_opening_anim') && animOn() && !smallScreen && !reducedMotion;
  if (!show) { setAlchemyResult(result); return; }   // 降级 / 关开关：直接弹
  setPendingAlchemy(result);
  runOpeningSequence(() => { setAlchemyResult(pending); setPendingAlchemy(null); });
}, [state.lastAlchemyResult]);
```

**时序**（需求 §3.10 已定死）：① 静场 0.2s → ② 掀盖 0.6s → ③ 出炉 0.9s → ④ 弹窗，总约 1.7~1.9s；失败时掀盖冒灰烟无丹药；演出期间「开炉」按钮置灰。

- `AlchemyResultModal.tsx:87-92` 的 `.actions` 上方加勾选框：

```tsx
<label className="opening-anim-toggle">
  <input type="checkbox" data-testid="opening-anim-toggle"
    checked={openingAnimOn} onChange={e => setPref('sanxiu_opening_anim', e.target.checked)} />
  展示开炉动画
</label>
```

- `prefs.ts:8` 的 `PrefKey` 联合类型加 `'sanxiu_opening_anim'`；`usePref` 默认 `!== 'off'` 即默认 on，无需改 `readFromStorage`。
- **只控炉上演出**，不动 `reveal-*`（`reveal-spin` / `reveal-flash` / `screen-shake`）与 §5.7 字符串。
- **时序约定**：开关在结算窗，演出在弹窗前 → 本次切换只影响下一次开炉，本次不召回；状态即写即存（`setPref` 已广播）。
- 降级优先：全局动效关 / ≤900px / `prefers-reduced-motion` 时演出跳过，勾选框仍可见可切换。
- 演出期间切页/关窗兜底：门控在 unmount 时直接把 pending 交给弹窗或丢弃，不卡后续开炉。

### 3.8 V38-11 ~ V38-13 · 存档目录、加密容器、读写与迁移

**总体架构**：渲染层 API 不变（`saveGameToSlot` / `listSlots` / `loadGameFromSlot` / `lastSlot` 等仍同步），底层改走 preload 同步桥；主进程负责目录、AES 与文件。

**新增 `src/engine/saveStore.ts`**（渲染侧薄封装）：

```ts
const bridge = (window as any).gameSaves;
export function saveAvailable(): boolean { return !!bridge; }
export function readSlot(slot: number): string | null { return bridge?.readSlot(slot) ?? null; }
export function writeSlot(slot: number, data: string): void { bridge?.writeSlot(slot, data); }
export function saveDir(): string { return bridge?.dir() ?? ''; }
// 未在 Electron 内（npm run dev 浏览器）→ 返回 null，调用方回退 localStorage
```

**主进程 `electron/main.cjs` 新增**（在测试存档桥之后）：

```js
const crypto = require('crypto');
const SAVE_HEADER = Buffer.from('LFLS', 'ascii');
const KEY = crypto.createHash('sha256').update('LingFangLu/save/v1').digest();
function saveDir() {
  return path.join(path.dirname(app.getPath('exe')), 'sav');  // 打包版：exe 同级
}
function openSaveDir() { fs.mkdirSync(saveDir(), { recursive: true }); return saveDir(); }

function encrypt(plain, type) {
  const iv = crypto.randomBytes(12);
  const aad = Buffer.alloc(8);
  aad.write('LFLS', 0, 'ascii'); aad[4] = 1; aad[5] = type;
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  cipher.setAAD(aad);
  const ct = Buffer.concat([cipher.update(Buffer.from(plain, 'utf8')), cipher.final()]);
  return Buffer.concat([aad, iv, cipher.getAuthTag(), ct]);       // 头8 + IV12 + tag16 + 密文
}
function decrypt(buf) {
  if (buf.length < 36 || !buf.subarray(0, 4).equals(SAVE_HEADER)) throw new Error('bad header');
  if (buf[4] !== 1) throw new Error('bad version');
  const aad = buf.subarray(0, 8), iv = buf.subarray(8, 20);
  const tag = buf.subarray(20, 36), ct = buf.subarray(36);
  const d = crypto.createDecipheriv('aes-256-gcm', KEY, iv);
  d.setAAD(aad); d.setAuthTag(tag);
  return Buffer.concat([d.update(ct), d.final()]).toString('utf8');
}
function atomicWrite(file, buf) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, file);                // 原子替换，失败保留旧文件
}
```

- IPC channel：`game-saves:dir` / `:read-slot` / `:write-slot` / `:read-ending` / `:write-ending` / `:last-slot` / `:set-last-slot` / `:migrate` / `:open-folder`。
- 路径安全：`path.resolve(dir, name)` 后校验仍在 `saveDir()` 内；槽位参数 `1..6` 钳位；文件名固定映射 `01.sav`~`05.sav` / `06_auto.sav` / `ending_NN.sav` / `00_index.sav`。
- `preload.cjs` 暴露 `gameSaves`：`readSlot` / `writeSlot` / `dir` 等走 `ipcRenderer.sendSync`（同步，保持调用方不变）；`openFolder` 走 `invoke`。

**`state.ts` 切换**（保持函数签名）：

- `:90-107` `saveGameToSlot()`：优先 `writeSlot(n, serialize(toSave))`，无桥则回退原 `localStorage.setItem`。
- `:194-229` `listSlots()`：优先从 `readSlot(n)` 解密读摘要，空槽/损坏槽返回 `empty`。
- `:516-529` `loadGameFromSlot()`：优先 `readSlot(slot)` 解密 → `migrate()` → `seedFrom()`；**文件名决定 saveSlot**，文件内 `saveSlot` 不作准。
- `:150-162` `migrateLegacySave()` 扩展为启动迁移：仅当 `sav/` 全空且 localStorage 有旧档时，逐槽写 `01.sav`~`06_auto.sav` 等；**只写不存在的文件，不覆盖**；成功后旧 localStorage 保留只读备份。
- `saveSuppressed` 测试模式：所有文件写入前先判断该标志，为真则跳过，不碰玩家存档。
- 结局快照 `saveEndingSnapshot()` / `listEndingSnapshots()` / `stateFromEndingSnapshot()` 同样切到 `ending_NN.sav`。

**验收对应**：乱码、改字节提示损坏、同状态两次保存哈希不同、复制单文件可读、改名定槽、迁移幂等、只读目录不丢档、浏览器回退。

### 3.9 V38-14 ~ V38-16 · 搬运、界面提示与测试

- **V38-14**：文件名定槽、无机器/账号/路径绑定（§3.8 的容器不含环境信息天然满足）；验收用「两个独立目录」手动实测，不写入口。
- **V38-15**：`TitleScreen.tsx` 标题页底部加小字「存档目录：<路径>」（调 `gameSaves.dir()`）、按钮「打开存档文件夹」（`gameSaves.openFolder()`）；`SettingsPage.tsx` 加「存档位置」一行；目录不可写回退 `app.getPath('userData')/sav` 并提示。
- **V38-16**：预加载同步 IPC 路径校验（§3.8 已含）；`selfcheck` §46 加七条（往返、篡改、迁移幂等、文件名定槽、复制可读、只读失败、浏览器回退）；`e2e` / `ui-audit` 版本号同步。

---

## 4. 断言设计（本版新增，本节先给出计划，施工时以实际 PASS 数为准）

| 章节 | 覆盖 | 关键断言 | 防假通过要点 |
|---|---|---|---|
| §39（已施工） | V38-04 | 每条映射命中 `NAV_ICON_IDS`；库房键已修正；图双目录在位 | 直接读源码映射表比对，不靠截图 |
| §40（已施工） | V38-05 | × / 确认 / Esc / 遮罩四种关闭；三处常驻文字已移入弹窗 | 检查 `src.indexOf('<InfoModal')` 与文字位置关系 |
| §41 | V38-06 | 两块 list 初始 `false`；标题与三角同一按钮；展开后 `主：${fmt(o.main)}` 仍在源码 | 断言字符串在源码存在，不依赖 DOM 展开态 |
| §42 | V38-07 | 三张新素材在 `final`/`placeholder`；容器 `height:450`；`object-position:center bottom`；`--flame-h` 仍被读 | `asset-audit` 零引用 0；`global.css` 列宽字符串未变 |
| §43 | V38-08/09 | `FLY_MS=1500`、`LID_MS` 独立；`flame-static` / `herb-flying` / `炼丹演出：炉火常亮` 仍在；`data-heat` 三档 | 防早退：构造临时 state 时显式设 `phase='playing'`（§38 踩过的坑） |
| §44 | V38-10 | 门控 `pending` → 演出 → `setAlchemyResult`；`sanxiu_opening_anim` 在 `PrefKey`；结算窗有 data-testid；`reveal-spin` 断言不变 | 关开关 / 降级两条路径都要断言「直接弹窗」 |
| §45 | V38-11/12 | 6 文件名映射唯一、零填充；AES 往返、篡改头/密文失败；两次保存哈希不同 | 篡改断言改头 1 字节与密文 1 字节各一条 |
| §46 | V38-13~16 | 迁移只写不存在、幂等；文件名定槽；复制可读；只读失败保留旧文件；浏览器回退 | 迁移测试用临时目录，不碰真实 `sav/` |

**回归红线（实测后更新）**：`selfcheck` **850 / 0 FAIL**（§41~46 实加 64 条）、`e2e` 151 / 0 FAIL；`asset-audit` 在用数 299、0 待接线、0 零引用；`npm run build` 通过。

**必须保留的字符串（动了就红）**：`herb-flying`、`flame-static`、`炼丹演出：炉火常亮`、`主：${fmt(o.main)}`、`系统不会记住上次用的差方`、`成丹即入册`、`reveal-spin`。

---

## 5. 风险与对策

| 风险 | 对策 |
|---|---|
| V38-06 与 V38-07 分开做会显得版面被拉长 | **两项同批**：折叠抵消炉子 ×3 高度，§5.8 已写明必须同批验收 |
| 炉子底图裁掉桌案/炉脚 | `object-position:center bottom` + 合成后炉身落在垂直 45%~55% 回调 |
| 三张素材规格不符 / 零引用 | 双目录同名同规格；`asset-audit` 门禁；原生像素 ≥ 显示 ×2 |
| 投料 0.45s 与 1.5s 两处时长不一致 | 常量化 `FLY_MS`；开盖/合盖另设 `LID_MS`，不复用 |
| 开炉门控卡住后续开炉 | 切页/关窗 unmount 兜底直接弹或丢弃 pending，不依赖动画回调 |
| 开关误伤弹窗内动画 | 只改炉上演出门控；`reveal-*` 与三个保留字符串一律不动 |
| 存档改造污染前两批验收 | 存档批次排在 6~10 之后；11→12→13 必须连续 |
| 加密容器被当成强 DRM | 文档与设置页只写「防手改、防误读」，不宣称无法破解 |
| 改名定槽失效 | `saveSlot` 由文件名决定，文件内 `saveSlot` 不作为准；复制 `06_auto.sav`→`01.sav` 手动实测 |
| 只读目录静默丢档 | 写失败给中文提示且旧文件保留；`selfcheck` §46 覆盖 |
| 打包时旧版 exe 仍在运行 | 关闭运行实例；`package-portable.mjs` 已内置 dist 逐文件 md5 校验 |
| 版本号漏改假红 | 源码四处已是 2.38；三脚本实核无需改（见 §9.2）；打包版标题页复核 |

---

## 6. 验收映射

| 需求 | 开发文档 | 门禁 / 手段 |
|---|---|---|
| V38-01~03 | §3.0 | §38 已施工凭证 |
| V38-04 | §3.1 | §39 四条 |
| V38-05 | §3.2 | §40 十五条 + 坊内动态弹窗补测（§8.4） |
| V38-06 | §3.3 | §41 + 截图 |
| V38-07 | §3.4 | `asset-audit` + §42 + 截图 |
| V38-08 | §3.5 | §43 + 实测 |
| V38-09 | §3.6 | §43 + 截图 |
| V38-10 | §3.7 | §44 + 实测（含开关关/开两路径） |
| V38-11 | §3.8 | §45 + 文件列表 |
| V38-12 | §3.8 | §45 + 记事本打开乱码 |
| V38-13 | §3.8 | §46 + 手动迁移 |
| V38-14 | §3.9 | 双目录实测 |
| V38-15 | §3.9 | 手动 + 截图 |
| V38-16 | §3.9 | §46 + 全量门禁 |

---

## 7. 施工批次

| 批次 | 内容 | 状态 |
|---|---|---|
| 0 | 出开发文档 + 自动复核（本文档 §8） | ✅ 本文档 |
| 1 | V38-06 折叠 + V38-07 炉子分层（素材生成 + 布局）+ §41/§42（**必须同批**） | ⏳ |
| 2 | V38-08 投料 1.5s + V38-09 火候三档 + §43 | ⏳ |
| 3 | V38-10 开炉演出门控 + 展示开关 + §44 | ⏳ |
| 4 | V38-11 存档目录/文件名 + V38-12 加密桥（main/preload） | ⏳ |
| 5 | V38-13 state.ts 存储层切换 + 迁移 + §45/§46 | ⏳ |
| 6 | V38-14/15 搬运实测 + 标题页/设置页路径入口 | ⏳ |
| 7 | 坊内动态弹窗补测（造有灵仆存档）；版本号同步；全量门禁；重打 `LingFang_v2.38.exe`；包内复验 | ⏳ |

> 硬依赖：**11→12→13 连续**（批次 4→5）；存档整体排在 6~10（批次 1~3）之后。批次 7 是全版唯一一次打包，覆盖 22:49 的误打包目录。

---

## 8. 自动复核记录

### 8.1 复核前基线（v2.37 → 当前工作区）

- `selfcheck`：**786 PASS / 0 FAIL**（V38-04 §39 四条 + V38-05 §40 十五条，自 725 增长）
- `e2e`：**151 PASS / 0 FAIL**
- `asset-audit`：**296 在用 / 0 待接线 / 0 零引用**
- 工作区未提交：`NavRail.tsx`、`DisciplesPanel.tsx`、`WorkshopView.tsx`、`AlchemyTable.tsx`、`grammar-v235.css`、`selfcheck.mjs`、`InfoModal.tsx`（即 V38-04/05 已施工代码）

### 8.2 文档自身复核（2026-12-06 23:5x）

| 复核项 | 结果 |
|---|---|
| 版本号一致性 | ✅ `version.json` / `package.json` / `state.ts` 均为 2.38；三脚本实核无需翻版本（见 §9.2） |
| 文件清单与现状 | ✅ 逐项对照磁盘：§2 表内文件均存在；`InfoModal.tsx` 为新增未提交 |
| 行号锚点 | ✅ `AlchemyTable.tsx:50/59-75/226-241/255-287/291-309`、`App.tsx:142-156/607-609`、`selfcheck.mjs:3311-3376`、`state.ts:49-55/90-107/194-229/516-529`、`assetNames.ts:236-257` 均与现状一致 |
| 断言设计 | ✅ §41~46 均给出「防假通过」要点；§38 的 `phase='playing'` 坑已写入 §4 |
| 必须保留字符串 | ✅ §4 列出 7 条，§5.7 对应表已在需求文档；开发文档 §3.5/3.7 明确「不动」 |
| 先改后补标注 | ✅ V38-04/05 在 §3.1/§3.2 显式注明，与需求 §7.2 一致 |
| 需求闭合 | ✅ V38-01~16 全覆盖，无「待定」；23:45 开关已并入 V38-10 |

### 8.3 复核发现并已在文档内更正

1. **基线数字**：需求文档 §6 写 725 是 v2.37 基线，但工作区已有 V38-04/05 的 786 PASS；本文档 §8.1 采用 786，回归红线用「≥786」，避免复核时误判。
2. **`asset-audit` 基数**：V38-07 新增 3 张素材后，在用数由 296 → 299，红线改为「≥299」。
3. **存档桥同步性**：需求写「优先同步 IPC」，确认 `ipcRenderer.sendSync` 在无桥（浏览器 dev）时返回 `undefined`，故 `saveStore.ts` 必须先判 `bridge` 再回退 localStorage，已写入 §3.8。
4. **KV 键名**：`NAV_ICON_IDS` 的键是 `inventory` 不是 `storage`，§3.1 已按现状写死，避免二次踩坑。
5. **「展示开炉动画」时序**：文中明确「本次切换只影响下一次」，避免开发时误做成即时回放。
6. **脚本写死版本号（重要更正）**：v2.37 开发文档 §9.2 列的 `selfcheck:298/1019/…`、`e2e:38/235/251`、`ui-audit:813/1611` 是**历史行号**。本次实核：`selfcheck.mjs` 已无写死 2.37（仅注释与文案标签）、`e2e.cjs:251` 已是 `'2.38'`（配套断言文案仍写 v2.37 属历史标注）、`ui-audit.mjs` 无写死 2.37。**三脚本无需再翻版本号**，§9.2 已据此更正，避免按旧行号误改。
7. **基线 PASS 实测**：`node scripts/selfcheck.mjs` 实跑 **786 PASS / 0 FAIL**，`asset-audit` 实跑 296 在用 / 0 待接线 / 0 零引用（§8.1 数字确认）。

### 8.4 坊内动态弹窗补测方法（V38-05 未完成项）

- 该弹窗只在 `state.disciples` 有在册灵仆时渲染，新档无灵仆、调试面板不能加人。
- 补测步骤：用 `tests/ending-saves/` 里带 `hired:true` 灵仆的存档（若无，复制一份并手工加 `disciples[0].hired=true`）→ 载入 → 进坊内页 → 点「详细说明」→ 断言弹窗开、×/确认/Esc/遮罩四种关闭 → 截图。
- 时机：批次 7（复核阶段），与全量门禁一起做。

> 复核结论：**文档自洽、锚点与现状一致、断言设计覆盖早退坑，可以动代码。** 施工从 §7 批次 1 开始。

### 8.5 施工实测记录（2026-12-07 00:xx，全部批次代码完成后）

**门禁实测（真实执行，非估算）**

| 项 | 结果 |
|---|---|
| `npm run build` | ✅ 通过（tsc --noEmit + vite build，149 模块） |
| `node scripts/selfcheck.mjs` | ✅ **850 PASS / 0 FAIL**（基线 786，§41~46 新增 64 条） |
| `node scripts/e2e.cjs` | ✅ **151 PASS / 0 FAIL** |
| `node scripts/asset-audit.mjs` | ✅ **299 在用 / 0 待接线 / 0 零引用 / 299 张规格合规**（基线 296，新增 3 张） |

**施工中发现的 6 个真实偏差（已在代码中修正，文档同步）**

1. **武火枚举是 `fierce` 不是 `hot`**：`state.ts:1358` 的 `SET_HEAT` 只接受 `mild/medium/fierce`。初稿 CSS 写 `data-heat="hot"` 永远不命中，改为 `fierce`；断言同步用 `fierce` 并加 `SET_HEAT` 真实 reducer 测试（显式 `phase='playing'` 防早退假通过）。
2. **分层素材命名冲突**：`asset-audit` 对 `bg_*` 强制 1920×1080 不透明，透明分层图不能叫 `bg_alchemy_body.webp`。改为 `furnace_body.png` / `furnace_lid.png`（RGBA，不触发尺寸规则）；底图仍 `bg_alchemy_base.webp` 1920×1080 不透明。
3. **炉盖抠底需自适应基色**：body 棋盘格是浅色 226/236，lid 是深色 62/75，固定阈值（gray>180）会把 lid 全判前景。后处理脚本改为从四角采样自适应定基色，并对 lid 加椭圆羽化蒙版清外围暖色光晕。
4. **三脚本无需翻版本号**：实核发现 `selfcheck`/`ui-audit` 无写死 2.37、`e2e:251` 已是 2.38（见 §8.3 第 6 条、§9.2）。
5. **加密逻辑抽模块**：为让 selfcheck 能做真实 AES 往返/篡改测试，把加解密从 `main.cjs` 抽到 `electron/saveCrypto.cjs`（纯 CJS，无 Electron 依赖），main 与 selfcheck 共用；§45 的 12 条断言是真实算法测试，不是源码匹配。
6. **折叠断言误命中注释**：V38-06「不写 localStorage」断言初稿匹配到注释里的 `localStorage` 一词导致假红，改为先剔除注释行再断言。

**存档文件流程集成测试（`node scripts/v238_save_integration.mjs`）**

在临时目录真实落盘 10 条全过：6 槽零填充命名、加密往返、改名定槽（`06_auto.sav`→`01.sav` 按文件名读作槽 1）、结局快照独立、篡改一字节拒绝、迁移幂等（不覆盖已有/只写不存在）、`../` 路径穿越防护。这补足了 selfcheck 只做源码/算法断言的缺口，但仍是**文件层测试，不覆盖 Electron IPC 桥接与 GUI**。

**运行时验证状态（未覆盖项，如实记录）**

- 本轮 850 条自检 + 10 条集成测试覆盖源码接线、字符串保留、AES 算法、真实文件读写流程；**不覆盖真实 GUI 渲染与 Electron IPC 桥接**。
- 未做运行时实测的项：① 坊内动态弹窗（需有在册灵仆的存档，见 §8.4）；② 开炉演出 1.7s 的视觉时序与炉盖掀盖效果；③ 打包版 Electron 里 `sav/` 经 IPC 桥的实际读写与「打开文件夹」；④ 三张新素材在 450px 容器里的合成效果与接缝。
- 这些需在打包后用 GUI 手动验收；本轮交付的代码在源码/算法/文件层全绿，但**不等于 GUI 运行时已验收**。

---

## 9. 版本同步与打包清单

### 9.1 版本号四处源码（已是 2.38，复核确认）

| 文件 | 现值 | 目标 |
|---|---|---|
| `version.json` | `2.38` | `2.38`（无需改） |
| `package.json` | `2.38` | `2.38`（无需改） |
| `src/data/initialState.json` | `2.38` | `2.38`（无需改） |
| `src/engine/state.ts` `next.version` | `2.38` | `2.38`（无需改） |

### 9.2 写死版本号的脚本（2026-12-06 实核：无需再改）

v2.37 开发文档此处列的旧行号已失效，本次逐文件 `grep 2.37` 实核：

| 文件 | 实核结果 | 处理 |
|---|---|---|
| `scripts/selfcheck.mjs` | 无写死 `2.37` 的版本断言；`:1375/3080/3119/3161` 等仅是 `v2.37 V37-xx` 历史注释与文案标签 | **不改**（历史溯源标注，改了反而丢证据） |
| `scripts/e2e.cjs` | `:251` 已是 `s.version === '2.38'`；仅断言文案尾注仍写「v2.37 状态」 | **不改代码**；可在批次 7 顺手把文案尾注改成 2.38 |
| `scripts/ui-audit.mjs` | 无写死 `2.37` | **不改** |

> 教训：不要按旧版开发文档的行号直接翻版本号，必须以当前文件 `grep` 实核为准，否则会误改或漏改。

### 9.3 打包步骤（批次 7）

```bash
# 1) 关闭所有运行中的 LingFang_v*.exe（Windows 文件锁导致包内旧产物）
# 2) 版本同步后跑门禁
npm run build
node scripts/selfcheck.mjs
node scripts/e2e.cjs
node scripts/asset-audit.mjs

# 3) 打包（读 version.json，输出 release/LingFang_v2.38/，覆盖 22:49 误打包产物）
npm run package

# 4) 复验
# - 包内 dist 逐文件 md5 一致
# - 标题页 V2.38
# - release/LingFang_v2.38/LingFang_v2.38.exe 存在
# - sav/ 首次启动自动生成，且不在 resources/app 内
```

---

## 10. 交付物

- 需求：`docs/WorkBuddy交付_需求文档_流程验证版_v2.38.md`
- 开发：本文件
- 程序：`release/LingFang_v2.38/LingFang_v2.38.exe`（全版唯一包，188,784,128 字节；包内 631 文件逐一 md5 一致）
- 素材：`public/assets/{final,placeholder}/bg_alchemy_base.webp`、`furnace_body.png`、`furnace_lid.png`
- 验证：`selfcheck 850/0`、`e2e 151/0`、`asset-audit 299 在用/0/0`、`npm run build` 通过、`v238_save_integration 10/0`（真实文件层）
- 注：GUI 运行时项（坊内弹窗、开炉演出视觉、Electron IPC 读写、450px 合成接缝）未自动化，需打包后手动验收，见 §8.5
