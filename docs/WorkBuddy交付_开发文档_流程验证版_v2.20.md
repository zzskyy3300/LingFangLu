# 《散修灵坊录》WorkBuddy 交付开发文档 · 流程验证版 v2.20

日期：2026-11-30
需求依据：`docs/WorkBuddy交付_需求文档_流程验证版_v2.20.md`（四项决策已由用户拍板：Q1=A、Q2=A、Q3=A、Q4=A）
基线：`release/LingFang_v2.19`
状态：**已执行完成（2026-11-30）**

---

## 〇、已确认决策摘要

| 编号 | 决策 | 落实位置 |
|---|---|---|
| Q1=A | 允许死事件提前给 E02/E03，总数仍恒 3 | `applyEventEffects`（已有去重）+ 自检断言 |
| Q2=A | 月末事件空档 50% → 75% | `events.ts:decideEvent` |
| Q3=A | 心魔仅业障 ≥70 触发 | `events.ts:NORMAL_EVENTS` / 条件 push |
| Q4=A | 天衡拦路 / 商队遇劫作为月末事件 | `events.ts:decideEvent` 条件层 |

---

## 一、CR-01 补齐 6 个死事件触发点

### 1.1 文件：`src/engine/events.ts`

#### 改动 1：导入月份配置

第 2 行当前为：

```ts
import { clamp, getEvent, factionName } from './data';
```

改为：

```ts
import { clamp, getEvent, factionName, getMonthConfig } from './data';
```

#### 改动 2：`NORMAL_EVENTS` 移除心魔（CR-03 同步）

第 7-10 行当前为：

```ts
const NORMAL_EVENTS = [
  'ev_audit', 'ev_ambush', 'ev_bribe_disciple', 'ev_magic_offer',
  'ev_alliance_help', 'ev_caravan', 'ev_inner_demon', 'ev_tax'
];
```

改为（删除 `'ev_inner_demon',`）：

```ts
const NORMAL_EVENTS = [
  'ev_audit', 'ev_ambush', 'ev_bribe_disciple', 'ev_magic_offer',
  'ev_alliance_help', 'ev_caravan', 'ev_tax'
];
```

#### 改动 3：新增条件事件常量与辅助

在 `NORMAL_EVENTS` 之后插入：

```ts
/** v2.20 CR-01：条件事件（一次性），优先级低于强制事件、高于普通池 */
const CONDITIONAL_EVENTS: { id: string; flag: string; when: (s: GameState) => boolean }[] = [
  {
    id: 'ev_old_letter', flag: 'eventOldLetterDone',
    when: s => s.stage >= 2 && !s.evidence.includes('E02') && s.factions.sect >= 40
  },
  {
    id: 'ev_ghost_client', flag: 'eventGhostClientDone',
    when: s => s.stage >= 3 && !s.evidence.includes('E03') && s.factions.magic >= 50
  },
  { id: 'ev_betrayal', flag: 'eventBetrayalDone',
    when: s => s.disciples.filter(d => d.hired).length > 0 && s.month >= 4 },
  { id: 'ev_road_audit', flag: 'eventRoadAuditDone',
    when: s => s.shipments.some(x => !x.failed) && s.heat >= 40 },
  { id: 'ev_caravan_ambush', flag: 'eventCaravanAmbushDone',
    when: s => s.shipments.some(x => !x.failed) && (s.reputation >= 50 || isBlackMarketPeriod(s)) },
];
```

需要额外导入 `isBlackMarketPeriod`（第 1 行下方新增）：

```ts
import { isBlackMarketPeriod } from './blackMarket';
```

#### 改动 4：重写 `decideEvent`

整个函数替换为：

```ts
export function decideEvent(state: GameState, auditMonth: number): string | null {
  if (state.flags.ambushedThisMonth) return 'ev_ambush';

  // 鬼市熟人：魔门掌柜关系 ≥85 时提供 E02 的替代线索（若尚未获得）
  if (state.contacts.magicPatron >= 85 && !state.evidence.includes('E02')) {
    return 'ev_ghost_contact';
  }

  // v2.20 CR-01：一次性条件事件（师叔旧信 / 鬼市来客 / 叛门 / 拦路 / 遇劫）
  for (const c of CONDITIONAL_EVENTS) {
    if (!state.flags[c.flag] && c.when(state)) {
      state.flags[c.flag] = true;
      return c.id;
    }
  }

  // v2.20：月蚀天晦余波 —— 每 12 个月的「月蚀」月触发（第 6/18/30… 月）
  if (getMonthConfig(auditMonth).weather === '月蚀天晦') return 'ev_eclipse';

  const pool = [...NORMAL_EVENTS];
  // v2.3.4：灵仆相关事件仅在门下有人时才可能触发（初始无灵仆）
  if (state.disciples.filter(d => d.hired).length === 0) {
    const i = pool.indexOf('ev_bribe_disciple');
    if (i >= 0) pool.splice(i, 1);
  }
  // v2.20 Q3=A：心魔仅在业障 ≥70 时加入池子（已从基础池移除）
  if (state.resources.karma >= 70) pool.push('ev_inner_demon');
  // v2.20 Q2=A：空档率 50% → 75%
  if (rng() < 0.75) return pick(pool);
  return null;
}
```

**注意**：`state.flags[c.flag] = true` 写在 `decideEvent` 内，会在月末结算并入存档。旧档没有这些 flag 时视为 false，自动补触发，无需 migrate。

### 1.2 关于 `ev_betrayal` 的效果通道（CR-04）

上面的 `decideEvent` 返回 `'ev_betrayal'` 后，`runAudit`（`src/engine/state.ts:645`）会把 id 写入 `flags.pendingEventId`，App.tsx 走 `pendingEventId` 分支：

```tsx
<EventModal state={state} eventId={pendingEventId} onResolve={optionId => dispatch({ type: 'RESOLVE_EVENT', optionId })} />
```

这条通道**已经**调用 `applyEventEffects`（`state.ts:1022-1029`），所以选项效果天然生效，无需另改引擎。

但 App.tsx 第 401-403 行还留着旧的 `showBetrayal` 分支（`flags.pendingBetrayal`）。为防止旧档里残留 `pendingBetrayal=true` 时效果仍丢失，**顺手修这一处**：

```tsx
{playing && !journeyShipment && !journeyResult?.length && !arrivalShipment && !showRaid && !auditResult && !showStage && !showStageHint && showBetrayal && (
  <EventModal state={state} eventId="ev_betrayal"
    onResolve={optionId => {
      const ev = getEvent('ev_betrayal');
      const opt = ev?.options.find(o => o.id === optionId);
      if (opt) dispatch({ type: 'DEBUG_SET', patch: { effectsToApply: opt.effects } });
      dispatch({ type: 'DEBUG_SET', patch: { flags: { ...state.flags, pendingBetrayal: false } } });
    }} />
)}
```

> 若不想引入 `effectsToApply` 新字段，**更简的等价做法**：在该分支里直接 `dispatch({ type: 'RESOLVE_EVENT', optionId })`，并把引擎 `RESOLVE_EVENT` 的取 id 逻辑改为 `String(next.flags.pendingEventId || (next.flags.pendingBetrayal ? 'ev_betrayal' : ''))`，同时清 `pendingBetrayal`。开发时优先采用这个更简方案，**不要新增 flags 字段**。

### 1.3 不改 `events.json` / `journeyEvents.json`

Q4=A：天衡拦路与商队遇劫沿用月末效果通道（`applyEventEffects` 已支持 `clean` / `factions` / `delay` / `reputation`），数据文件保持原样。

`ev_road_audit` 的 `delay:1` 会作用于 `state.shipments[0]`（`events.ts:84-88` 已有实现），满足「延误 1 天」。

---

## 二、CR-05 自检断言

### 2.1 `scripts/selfcheck.mjs`

#### 改动 1：esbuild 导出段（第 19-20 行附近）

在 `export { ... } from './src/engine/contracts.ts';` 之后新增一行：

```js
export { decideEvent } from './src/engine/events.ts';
```

#### 改动 2：在 v2.19 断言块之后（第 1475 行 `}` 之前）新增 v2.20 块

```js
  // ========== v2.20：死事件激活 / 条件修正 / 频率 ==========
  {
    const evSrc = readFileSync('src/engine/events.ts', 'utf8');
    const allEvents = read('src/data/events.json');
    const dead = ['ev_old_letter','ev_eclipse','ev_ghost_client','ev_caravan_ambush','ev_road_audit','ev_betrayal'];

    // CR-01：6 个死事件均有触发路径（源码级）
    for (const id of dead) {
      ok(evSrc.includes(`'${id}'`) || evSrc.includes(`"${id}"`),
        `v2.20 CR-01：死事件 ${id} 已接入触发逻辑`);
    }

    // CR-01：条件事件一次性标记
    for (const f of ['eventOldLetterDone','eventGhostClientDone','eventBetrayalDone','eventRoadAuditDone','eventCaravanAmbushDone']) {
      ok(evSrc.includes(f), `v2.20 CR-01：一次性标记 ${f} 存在`);
    }

    // Q3=A：心魔不在基础池，仅 karma>=70 push
    const poolSeg = evSrc.slice(evSrc.indexOf('const NORMAL_EVENTS'), evSrc.indexOf('/** v2.20'));
    ok(!poolSeg.includes('ev_inner_demon'), 'v2.20 Q3=A：ev_inner_demon 已从基础池移除');
    ok(/karma >= 70\) pool\.push\('ev_inner_demon'\)/.test(evSrc),
      'v2.20 Q3=A：心魔仅业障 ≥70 加入池子');

    // Q2=A：空档率 0.75
    ok(evSrc.includes('rng() < 0.75'), 'v2.20 Q2=A：月末事件触发率 75%');

    // Q4=A：月蚀按月份触发
    ok(evSrc.includes("getMonthConfig(auditMonth).weather === '月蚀天晦'"),
      'v2.20 Q4=A：月蚀天晦余波按月份触发');

    // Q1=A：证据总数恒 3（applyEventEffects 已有去重）
    const fxSrc = readFileSync('src/engine/events.ts', 'utf8');
    ok(fxSrc.includes("if (!state.evidence.includes(e))"),
      'v2.20 Q1=A：事件证据发放有去重，总数不会超过 3');
    const stages = read('src/data/stages.json');
    ok(stages.filter(s => s.evidence).length === 3,
      'v2.20 Q1=A：阶段证据仍为 E01/E02/E03 三份');

    // 引擎级：条件事件确实能触发
    const s1 = E.freshState();
    s1.stage = 2; s1.factions.sect = 60; s1.flags.ambushedThisMonth = false;
    s1.contacts.magicPatron = 0;
    ok(E.decideEvent(s1, 1) === 'ev_old_letter',
      'v2.20 引擎：stage2+宗门≥40 触发师叔旧信');
    ok(s1.flags.eventOldLetterDone === true,
      'v2.20 引擎：条件事件一次性标记已写入');

    const s2 = E.freshState();
    s2.stage = 3; s2.factions.magic = 60; s2.flags.ambushedThisMonth = false;
    s2.contacts.magicPatron = 0;
    ok(E.decideEvent(s2, 1) === 'ev_ghost_client',
      'v2.20 引擎：stage3+魔门≥50 触发鬼市来客');

    const s3 = E.freshState();
    s3.flags.ambushedThisMonth = false; s3.contacts.magicPatron = 0;
    ok(E.decideEvent(s3, 6) === 'ev_eclipse',
      'v2.20 引擎：第 6 月触发月蚀天晦余波');

    // 优先级：强制事件不被条件事件挤掉
    const s4 = E.freshState();
    s4.stage = 2; s4.factions.sect = 60; s4.flags.ambushedThisMonth = true;
    ok(E.decideEvent(s4, 1) === 'ev_ambush',
      'v2.20 回归红线：被劫强制事件优先级高于条件事件');

    // 证据恒 3：模拟事件给 E02 后再走阶段推进不重复
    const s5 = E.freshState();
    s5.evidence.push('E02');
    E.advanceStage(s5); // stage 1 → 2，发 E01
    E.advanceStage(s5); // 若条件满足 stage 2 → 3，发 E02（应去重）
    ok(s5.evidence.filter(x => x === 'E02').length === 1,
      'v2.20 Q1=A：提前拿到 E02 后阶段推进不重复发放');

    // CR-07：版本号四处
    const srcState = readFileSync('src/engine/state.ts', 'utf8');
    const migrateSeg3 = srcState.slice(srcState.indexOf('function migrate('), srcState.indexOf('export function loadGame()'));
    ok(read('version.json').version === '2.20', 'v2.20 CR-07：version.json 为 2.20');
    ok(read('package.json').version === '2.20', 'v2.20 CR-07：package.json 为 2.20');
    ok(initial.version === '2.20', 'v2.20 CR-07：initialState.json 为 2.20');
    ok(migrateSeg3.includes("next.version = '2.20'"), 'v2.20 CR-07：migrate 升级版本号为 2.20');

    // CR-04：叛门走 RESOLVE_EVENT 通道
    const appSrc2 = readFileSync('src/App.tsx', 'utf8');
    ok(/eventId=\{pendingEventId\}[^>]*onResolve=\{optionId => dispatch\(\{ type: 'RESOLVE_EVENT'/.test(appSrc2),
      'v2.20 CR-04：普通事件弹窗走 RESOLVE_EVENT（效果通道）');
  }
```

> 注意：`E.decideEvent(s1, 1)` 之前必须确保 `ambushedThisMonth=false`、`magicPatron<85`，否则强制事件会抢先返回；上面代码已处理。

### 2.2 `scripts/e2e.cjs`

在 e2e 尾部（`ok(s.day >= 1 && s.version === '2.19'…)` 之后的版本断言改为 2.20），新增：

```js
  // v2.20 CR-04：叛门事件选项效果生效
  {
    const st = JSON.parse(JSON.stringify(s));
    st.stage = 2;
    st.disciples = [{ id:'D_TEST', name:'测试', affinity:'wood', salary:0, hired:true, rank:1 }];
    st.month = 4;
    st.flags.pendingEventId = 'ev_betrayal';
    const cleanBefore = st.resources.clean;
    const allyBefore = st.factions.alliance;
    // 走统一 RESOLVE_EVENT 通道
    const resolved = reducer(st, { type: 'RESOLVE_EVENT', optionId: 'chase' });
    ok(resolved.resources.clean === Math.max(0, cleanBefore - 20),
      'v2.20 CR-04：叛门「托散修盟追回」扣香火 20');
    ok(resolved.factions.alliance === Math.min(100, allyBefore + 5),
      'v2.20 CR-04：叛门「托散修盟追回」散修盟 +5');
    ok(resolved.flags.pendingEventId === '', 'v2.20 CR-04：事件弹窗已清除');
  }
```

---

## 三、CR-06 UI 巡检（打包版实跑）

### 3.1 `scripts/ui-audit.mjs`

在 v2.19 断言块之后新增（找到 `// ===== v2.19 CR-05` 块之后插入）：

```js
// ===== v2.20：事件弹窗链路 =====
// 注入存档触发师叔旧信，验证弹窗渲染与按钮
await reloadTitle();
await injectSave({
  ...baseState, stage: 2, factions: { ...baseState.factions, sect: 60 },
  contacts: { ...baseState.contacts, magicPatron: 0 },
  flags: { ...baseState.flags, ambushedThisMonth: false }
});
await clickText('继续上次进度');
await sleep(300);
await evaluate(`(()=>{ const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('结算')); if(b) b.click(); })()`);
await sleep(400);
const v220Event = await evaluate(`(()=>{const t=document.querySelector('.modal')?.innerText||'';return {text:t.slice(0,120), hasOld:t.includes('师叔旧信'), btns:[...document.querySelectorAll('.ending-card')].map(b=>b.textContent)};})()`);
report.push(`[v2.20 死事件弹窗] ${v220Event.hasOld && v220Event.btns.length===2 ? '✅ 师叔旧信已可弹出（'+v220Event.btns.join(' / ')+'）' : '❌ '+JSON.stringify(v220Event)}`);
```

> 若触发条件受随机数影响（`rng()<0.75` 的兜底路径），条件事件优先于随机数，所以上面断言稳定。

### 3.2 巡检报告版本号

第 645 行：

```js
const summary = `自动 UI 巡检报告 v2.19\n...
```

改为 `v2.20`。

---

## 四、CR-07 版本号与交付

四处版本号 + 三脚本断言全部从 `2.19` 改为 `2.20`：

| 文件 | 位置 |
|---|---|
| `version.json` | `version` 字段 |
| `package.json` | `version` 字段 |
| `src/data/initialState.json` | `version` 字段 |
| `src/engine/state.ts` | `migrate()` 中的 `next.version = '2.19'` → `'2.20'` |
| `scripts/selfcheck.mjs` | 见 2.1 改动 2 |
| `scripts/e2e.cjs` | 全局 `2.19` → `2.20` |
| `scripts/ui-audit.mjs` | 全局 `2.19` → `2.20` + 报告标题 |

---

## 五、CR-08 设置页「回到主界面」「退出游戏」

> 用户追加修改意见：设置页增加两个按钮，退出时自动保存当前进度。版本号仍为 2.20。

### 5.1 `src/components/SettingsPage.tsx`

组件 props 增加两个回调：

```ts
export function SettingsPage({ onBack, onLore, onHome, onQuit }: {
  onBack: () => void; onLore: () => void; onHome: () => void; onQuit: () => void;
}) { ... }
```

在世界观区之前插入：

```tsx
<div className="section-head">
  <h3>主界面与退出</h3>
  <button className="small" data-testid="settings-home" onClick={onHome}>回到主界面</button>
  <button className="small ghost" data-testid="settings-quit" onClick={onQuit}>退出游戏</button>
</div>
```

保留底部 `返回玄圃玉` 按钮，不做替换。

### 5.2 `src/App.tsx`

在 `navigate()` 之后新增：

```ts
const goHomeFromSettings = () => {
  if (!showTitle && !testMode) saveGame(state);
  navigate('hub');
  setShowLore(false);
  setAuditResult(null);
  setAlchemyResult(null);
  setShowTitle(true);
};

const quitFromSettings = () => {
  if (!showTitle && !testMode) saveGame(state);
  const bridge = window.desktopApp;
  if (bridge && typeof bridge.quit === 'function') void bridge.quit();
  else window.close();
};
```

`<SettingsPage>` 传入 `onHome={goHomeFromSettings}` 与 `onQuit={quitFromSettings}`。

### 5.3 Electron 退出桥

- `electron/main.cjs`：`ipcMain.handle('app:quit', async () => { app.quit(); });`
- `electron/preload.cjs`：`contextBridge.exposeInMainWorld('desktopApp', { quit: () => ipcRenderer.invoke('app:quit') })`
- `src/vite-env.d.ts`：声明 `Window.desktopApp?: { quit(): Promise<void> }`

### 5.4 断言

- `selfcheck.mjs`：源码级断言两个 `data-testid`、两个回调、`saveGame(state)` 至少两处、`app:quit` 主进程/预加载桥；
- `ui-audit.mjs`：断言按钮存在、退出桥可用，点击「回到主界面」后出现标题菜单「继续上次进度」。

---

## 六、执行顺序与验收命令

1. 按第一章改 `events.ts`，按 1.2 修 `App.tsx` 叛门分支
2. 按第五章改设置页按钮、App 回调与 Electron 退出桥
3. 按 2.1 / 2.2 补断言，按第三章补巡检
4. 按第四章升版本号
5. 验证命令：

```bash
cd D:/zs/WINproject/LinFangLu
npx tsc --noEmit
node scripts/selfcheck.mjs
node scripts/e2e.cjs
npm run build
node scripts/package-portable.mjs
```

6. 打包版启动巡检：

```bash
env -u ELECTRON_RUN_AS_NODE ./release/LingFang_v2.20/LingFang_v2.20.exe --remote-debugging-port=9224 --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling
AUDIT_PORT=9224 node scripts/ui-audit.mjs
```

7. 交付 `release/LingFang_v2.20/` 整目录（不生成 zip，含 `ffmpeg.dll`）。

---

## 七、回归红线

- 证据总数恒 3，E01/E02/E03 各最多一份（自检断言覆盖）
- `ev_ambush` / `ev_ghost_contact` / `ev_raid` 强制优先级不变
- 途中事件仍只影响当前运单，货全损 → 运单失败、契约保留
- v2.19 榜文机制不变：已接逾期扣声望 -5；未接逾期直接作废；每月补满 15 份
- 所有事件选项均不消耗天数（除明确写了「延误」的途中事件）
