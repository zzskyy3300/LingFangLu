import { useReducer, useEffect, useRef, useState } from 'react';
import type { AlchemyResult, GameState, Heat, HerbSlot, Courier, Route, ContractFaction, TrusteeKind, SaveSlotInfo, EndingSnapshotInfo, StageId, ArrivalFlashPayload, Shipment } from './types/game';
import type { AuditResult } from './engine/economy';
import {
  reducer, initialGameState, saveGame, migrateLegacySave, migrateSlotTimestamps,
  migrateSavesToFileIfNeeded, listSlots, listEndingSnapshots, lastSlot, setSaveSuppressed, saveOnQuit
} from './engine/state';
import type { TestSaveLoadResult } from './engine/testSaves';
import { requestHearing } from './engine/stages';
import { initAudio, playBgm, playSfx } from './engine/audio';
import { preloadBootAssets } from './engine/boot';
import { recruitUnlocked } from './engine/recruit';
import { checkDispatch } from './engine/contracts';
import { ASSISTANT } from './engine/data';
import { TitleScreen } from './components/TitleScreen';
import { PrologueScreen } from './components/PrologueScreen';
import { AccountRoom } from './components/AccountRoom';
import { ContractBoard } from './components/ContractBoard';
import { AlchemyTable, RECIPE_HINTS } from './components/AlchemyTable';
import { AlchemyResultModal } from './components/AlchemyResultModal';
import { HerbShop } from './components/HerbShop';
import { InventoryPanel } from './components/InventoryPanel';
import { MeritHall } from './components/MeritHall';
import { KarmaLedger } from './components/KarmaLedger';
import { DisciplesPanel } from './components/DisciplesPanel';
import { AuditModal } from './components/AuditModal';
import { EventModal } from './components/EventModal';
import { InfoModal } from './components/InfoModal';
import { HearingScreen } from './components/HearingScreen';
import { EndingScreen } from './components/EndingScreen';
import { DebugPanel } from './components/DebugPanel';
import { AssistantBoy } from './components/AssistantBoy';
import { CourierPage } from './components/CourierPage';
import { MarketPanel } from './components/MarketPanel';
import { CodexPage } from './components/CodexPage';
import { ContactsPage } from './components/ContactsPage';
import { StageModal, StageHintModal } from './components/StageModal';
import { RaidModal, JourneyEventModal, ArrivalModal, ShipmentModal, KarmaReminderModal, HearingConfirmModal, CloseConfirmModal } from './components/NewModals';
import { WorkshopView } from './components/WorkshopView';
import { VisitorPage } from './components/VisitorPage';
import { ReputationPage } from './components/ReputationPage';
import { OfficePage } from './components/OfficePage';
import { SettingsPage } from './components/SettingsPage';
import { ReliefPage } from './components/ReliefPage';
import { ShipmentDock, dockEnabled } from './components/ShipmentDock';
import { GlobalInfoBar } from './components/GlobalInfoBar';
import { LoreModal } from './components/LoreModal';
import { NavRail } from './components/NavRail';
import { AssetImage } from './components/AssetImage';
import { NoticeBar } from './components/NoticeBar';
import { assetUrl, ORNAMENT_CORNER, eventArt, MODAL_ART } from './engine/newAssets';
// v2.27 视觉体系
import { SceneBackdrop } from './components/SceneBackdrop';
import { PaperPanel } from './components/PaperPanel';
import { ActIntro } from './components/ActIntro';
import { WeatherLayer } from './components/WeatherLayer';
import { weatherOf } from './engine/data';

type Page = 'hub' | 'contract' | 'alchemy' | 'herbShop' | 'inventory' | 'merit'
  | 'karma' | 'disciples' | 'courier' | 'market' | 'codex' | 'contacts'
  | 'visitor' | 'reputation' | 'settings' | 'relief';

/** v2.27：页面键 → 场景键。页名与图名并非同名（contract → contract_wall、merit → merit_hall） */
const PAGE_SCENE: Record<Page, string> = {
  // v2.29 CR-49：玄圃玉主页换成灵坊全景（山坳主殿 + 层叠药圃 + 木桥溪流）
  hub: 'lingfang',
  contract: 'contract_wall',
  alchemy: 'alchemy',
  herbShop: 'herb_shop',
  inventory: 'inventory',
  merit: 'merit_hall',
  karma: 'karma',
  disciples: 'disciples',
  courier: 'courier',
  market: 'market',
  codex: 'codex',
  contacts: 'contacts',
  visitor: 'visitor',
  reputation: 'reputation',
  settings: 'settings',
  relief: 'relief',
};

interface ShipmentDraft { contractIds: string[]; courier: Courier; route: Route; escort: boolean }

export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, initialGameState);
  const [page, setPage] = useState<Page>('hub');
  const [hubTab, setHubTab] = useState<'customer' | 'goods' | 'karma' | 'alchemy'>('customer');
  const [herbInitialTab, setHerbInitialTab] = useState<'buy' | 'garden'>('buy');
  const [showTitle, setShowTitle] = useState(true);
  // v2.50 预览版 P-V16：启动页已整体移除，进入游戏后首屏直接是标题菜单
  // v2.15：文件式测试存档模式（只读内存，全程不写 localStorage）
  const [testMode, setTestMode] = useState(false);
  const [testLabel, setTestLabel] = useState('');
  // 必须放在其他 effect 之前：同一提交内后续 dispatch 已被拦截
  useEffect(() => {
    setSaveSuppressed(testMode);
    return () => setSaveSuppressed(false);
  }, [testMode]);

  // v2.14 CR-10：BGM 分段——splash/标题用 title 曲（切换不中断），
  // 玄圃玉小世界组内页面用 xuanpu 曲，其余游戏内页面用 game 曲
  useEffect(() => {
    initAudio();
    // v2.14 CR-10：全局按钮点击音
    const onAnyClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement)?.closest('button')) playSfx('click');
    };
    document.addEventListener('click', onAnyClick);
    return () => document.removeEventListener('click', onAnyClick);
  }, []);
  // v2.50 预览版 P-V16：启动页已整体移除，首屏直接标题菜单；预加载只做后台预热，不阻塞、不设门闩
  useEffect(() => {
    void preloadBootAssets();
  }, []);
  useEffect(() => {
    if (showTitle) { playBgm('title'); return; }
    const innerPages = ['hub', 'codex', 'herbShop', 'disciples'];
    playBgm(innerPages.includes(page) ? 'xuanpu' : 'game');
  }, [showTitle, page]);
  // v2.50 预览版 P-V17：存档唯一真源为 exe 同级 sav/，启动时只扫描目录，不回迁浏览器旧档
  const [slots, setSlots] = useState<SaveSlotInfo[]>(() => listSlots());
  const [endingSnapshots, setEndingSnapshots] = useState<EndingSnapshotInfo[]>(() => listEndingSnapshots());
  const [lastSlotNum] = useState(() => lastSlot());
  const [hearingConfirm, setHearingConfirm] = useState(false);
  // v2.33 V33-10：顶栏 × 关闭确认窗
  const [closeConfirm, setCloseConfirm] = useState(false);
  const [showLore, setShowLore] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [alchemyResult, setAlchemyResult] = useState<AlchemyResult | null>(null);
  // v2.38 V38-10：开炉演出门控——结果先落 pending，炉上演出播完再交给弹窗
  const [pendingAlchemy, setPendingAlchemy] = useState<AlchemyResult | null>(null);
  const [shipmentDraft, setShipmentDraft] = useState<ShipmentDraft | null>(null);
  // v2.24 CR-04：发货被拒时给玩家明确原因
  const [shipmentError, setShipmentError] = useState('');
  const [assistantNotice, setAssistantNotice] = useState('');

  // 开炉结算：v2.38 V38-10 结果先落 pending，演出门控完成后再弹窗
  useEffect(() => {
    const result = state.lastAlchemyResult;
    if (result) {
      setPendingAlchemy(result);
      dispatch({ type: 'CLEAR_ALCHEMY_RESULT' });
    }
  }, [state.lastAlchemyResult]);

  // 兜底：v2.42 炉上演出为「合盖炼制 2s + 开盖出丹 2.4s」，
  // 若切页/关窗导致 AlchemyTable 未回调，6s 后强制弹窗，不卡住后续开炉
  useEffect(() => {
    if (!pendingAlchemy) return;
    const t = window.setTimeout(() => {
      setAlchemyResult(pendingAlchemy);
      setPendingAlchemy(null);
    }, 6000);
    return () => window.clearTimeout(t);
  }, [pendingAlchemy]);

  // v2.5 CR-09：关闭窗口时自动保存到当前槽位
  useEffect(() => {
    const saveOnClose = () => { if (!showTitle && !testMode) saveOnQuit(state); };
    window.addEventListener('beforeunload', saveOnClose);
    return () => window.removeEventListener('beforeunload', saveOnClose);
  }, [state, showTitle, testMode]);

  // v2.50 预览版 P-V03：反引号 / ~ 快捷键已移除，调试面板只能从内部流程唤起，玩家无可见入口

  // v2.3.4：进入灵仆页时若无候选池，免费生成一批求门者
  useEffect(() => {
    if (page !== 'disciples') return;
    if (!recruitUnlocked(state)) return;
    if (state.candidates.length > 0) return;
    dispatch({ type: 'ENSURE_CANDIDATES' });
  }, [page, state.stage, state.candidates.length, state.disciples.length]);

  // v2.22：标题页每次显示前刷新槽位摘要，避免看到进入游戏前的旧列表
  const refreshTitleData = () => {
    migrateSlotTimestamps();
    setSlots(listSlots());
    setEndingSnapshots(listEndingSnapshots());
  };
  const beginSession = () => {
    setPage('hub');
    setShowTitle(false);
    refreshTitleData();
  };
  const handleNew = (slot: number) => {
    const target = slots.find(s => s.slot === slot);
    if (target?.month && !window.confirm(`槽位 ${slot} 已有存档，新开一局会覆盖，确定吗？`)) return;
    dispatch({ type: 'NEW_GAME', slot });
    beginSession();
  };
  const handleLoad = (slot: number) => { dispatch({ type: 'LOAD_GAME_SLOT', slot }); beginSession(); };
  const handleLoadSnapshot = (slot: number) => {
    // v2.45 V44-12：结局档只读，提前告知退出会自动另存新槽
    if (!window.confirm('这是结局存档，只读；退出时会自动存为新的进度')) return;
    dispatch({ type: 'LOAD_ENDING_SNAPSHOT', slot });
    beginSession();
  };
  const handleContinue = () => { dispatch({ type: 'LOAD_GAME' }); beginSession(); };

  // v2.15：从游戏内调试面板直接载入文件式测试存档
  const handleLoadTestSave = (result: TestSaveLoadResult, label: string) => {
    dispatch({ type: 'LOAD_TEST_SAVE', state: result.state, label });
    setTestMode(true);
    setTestLabel(label);
    setShowTitle(false);
    setDebugOpen(false);
    setAuditResult(null);
    setAlchemyResult(null);
    setShipmentDraft(null);
    setHearingConfirm(false);
    setPage('hub');
  };
  const handleExitTest = () => {
    setTestMode(false);
    setTestLabel('');
    setDebugOpen(false);
    setShowTitle(true);
    setPage('hub');
    refreshTitleData();
  };

  // 账期结算后从 state.flags 读明细
  // v2.43 V43-05：这里只把明细交给弹窗，**不再**顺手清引擎标志。
  // 清除点统一到 AuditModal.onClose 的 DISMISS_AUDIT_RESULT，保证玩家确认后才续跑静修。
  useEffect(() => {
    const info = state.flags.pendingAuditResult as unknown as AuditResult | undefined;
    if (info && typeof info === 'object' && 'score' in info) {
      setAuditResult(info);
    }
  }, [state.flags.pendingAuditResult]);

  // 书童播报：按优先级消费一次性 flag，不阻塞数值流程
  // v2.47 V47-05：托管播报改走队列 pendingAssistantQuips，逐条排队播、同类同弟子合并；
  // 队列节流 2.2 秒一条，否则一次结算里的多条播报会互相覆盖，只看得到最后一条。
  const quipAtRef = useRef(0);
  useEffect(() => {
    const f = state.flags;
    let key = '';
    let text = '';
    if (f.pendingStageUpgrade) {
      key = 'pendingStageUpgrade'; text = String(f.pendingStageUpgrade);
    } else if (f.pendingBlackMarket) {
      key = 'pendingBlackMarket'; text = ASSISTANT.blackMarketLine ?? '黑市暗涌期到了。';
    } else if (f.pendingSeasonLine) {
      key = 'pendingSeasonLine'; text = String(f.pendingSeasonLine);
    } else if (f.pendingAssistantQuip) {
      key = 'pendingAssistantQuip'; text = String(f.pendingAssistantQuip);
    }
    if (key) {
      setAssistantNotice(text);
      dispatch({ type: 'DEBUG_SET', patch: { flags: { ...f, [key]: '' } } });
      return;
    }
    const quips = Array.isArray(f.pendingAssistantQuips) ? (f.pendingAssistantQuips as string[]) : [];
    if (!quips.length) return;
    const wait = Math.max(0, 2200 - (Date.now() - quipAtRef.current));
    const timer = window.setTimeout(() => {
      quipAtRef.current = Date.now();
      setAssistantNotice(quips[0]);
      dispatch({ type: 'DEBUG_SET', patch: { flags: { ...f, pendingAssistantQuips: quips.slice(1) } } });
    }, wait);
    return () => window.clearTimeout(timer);
  }, [state.flags]);

  // v2.32 V32-15：抵达飘字载荷（数值只来自 FulfillResult.paid；2.6 秒后清掉，不入存档）
  const arrivalFlash = (state.flags.pendingArrivalFlash ?? null) as ArrivalFlashPayload | null;
  useEffect(() => {
    if (!arrivalFlash) return;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'DEBUG_SET', patch: { flags: { ...state.flags, pendingArrivalFlash: null } } });
    }, 2600);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrivalFlash]);

  const handleDebugPatch = (patch: Partial<GameState>) => { dispatch({ type: 'DEBUG_SET', patch }); };

  const navigate = (p: string) => {
    // v2.5 CR-06：仙盟听证先弹确认窗
    if (p === 'hearing') { setHearingConfirm(true); return; }
    // v2.3.3：离开榜文墙时统一结算本次接令耗时（整次只扣 1 天）
    if (page === 'contract' && p !== 'contract') dispatch({ type: 'LEAVE_BOARD' });
    // v2.19 CR-04/CR-05：进入榜文墙时刷新榜文（作废交期已过的未接榜文 + 补足每类），不耗天
    if (p === 'contract' && page !== 'contract') dispatch({ type: 'ENTER_BOARD' });
    // v2.16：离开药材铺时统一结算本次采购耗时（买多件也只扣 1 天）
    if (page === 'herbShop' && p !== 'herbShop') dispatch({ type: 'LEAVE_HERB_SHOP' });
    if (p === 'garden') { setHerbInitialTab('garden'); setPage('herbShop'); return; }
    if (p === 'herbShop') setHerbInitialTab('buy');
    setPage(p as Page);
  };

  // v2.20 CR-08：设置页「回到主界面」——先保存进度，再回标题菜单
  const goHomeFromSettings = () => {
    if (!showTitle && !testMode) saveGame(state);
    navigate('hub');
    setShowLore(false);
    setAuditResult(null);
    setAlchemyResult(null);
    // v2.22：回到标题页时重新读盘，立即显示刚写入的自动槽与保存时间
    refreshTitleData();
    setShowTitle(true);
  };

  // v2.20 CR-08 / v2.45 V44-12：设置页/首页「退出游戏」——普通档写回，只读结局档另存新槽
  const quitFromSettings = () => {
    if (!showTitle && !testMode) saveOnQuit(state);
    const bridge = window.desktopApp;
    // v2.22：优先走带落盘刷写的退出桥，旧桥/浏览器环境保留降级
    if (bridge && typeof bridge.saveAndQuit === 'function') void bridge.saveAndQuit();
    else if (bridge && typeof bridge.quit === 'function') void bridge.quit();
    else window.close();
  };

  const pendingEventId = String(state.flags.pendingEventId ?? '');
  const playing = !showTitle && state.phase === 'playing';
  // v2.3 CR-01：任职页也要能看到常驻信息栏
  const showInfoBar = !showTitle && (state.phase === 'playing' || state.phase === 'office');

  // v2.27：场景键推导 —— 标题/听证/任职/结局各有专属场景（v2.50 P-V16：启动页已移除）
  const currentScene = showTitle ? 'title'
    : state.phase === 'ending' ? 'ending'
      : state.phase === 'hearing' ? 'hearing'
        : state.phase === 'office' ? 'office'
          : PAGE_SCENE[page] ?? 'account_room';
  // v2.27：标题页与结局页不铺纸面，内容直接压景
  const bareShell = showTitle || state.phase === 'ending';
  const currentWeather = weatherOf(state.month).weather;
  // v2.28：香草社式密度切换——经营页紧、剧情页松
  const calmPages = new Set(['visitor', 'reputation', 'codex', 'contacts', 'relief', 'settings']);
  const dataDensity = !playing || calmPages.has(page)
    || state.phase === 'hearing' || state.phase === 'office' || state.phase === 'ending'
    ? 'calm' : 'dense';
  // 回纹角花：四角各一份，由 grammar 层的 background-position 分配
  const cornerArt = Array.from({ length: 4 }, () => `url(${assetUrl(ORNAMENT_CORNER)})`).join(', ');

  // v2.30 CR-01：顶栏实测高度 → --gib-h。
  // 左栏/右栏都是 sticky，用 top 吸附在顶栏下方；顶栏高度会随通知条出现/消失而变
  // （实测 169px ↔ 223px），写死数值必然对不上，所以这里用 ResizeObserver 实时量。
  const shellRef = useRef<HTMLDivElement>(null);
  const [gibHeight, setGibHeight] = useState(170);
  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    const bar = shell.querySelector('.global-info-bar');
    if (!bar) return;
    const read = () => {
      const h = Math.round(bar.getBoundingClientRect().height);
      if (h > 0) setGibHeight(h);
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(bar);
    return () => ro.disconnect();
  }, [showInfoBar, showTitle, playing]);

  // v2.27 CR-30：幕间过场 —— 只在「升幕那一刻」播一次。
  // 不能用「进入游戏时 stage>1」判定：读档进第二幕会莫名其妙再播一遍第二幕。
  const [actIntro, setActIntro] = useState<StageId | null>(null);
  const prevStageRef = useRef<StageId | null>(null);
  useEffect(() => {
    if (!playing) return;
    const prev = prevStageRef.current;
    prevStageRef.current = state.stage;
    // 首次进入（含读档/刷新）prev 为 null，不播
    if (prev === null || state.stage <= prev) return;
    setActIntro(state.stage);
  }, [state.stage, playing]);

  // v2.33 V33-10：关闭确认窗支持 Esc 关闭
  useEffect(() => {
    if (!closeConfirm) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setCloseConfirm(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeConfirm]);

  // 弹窗队列：途中事件 → 抵达 → 天衡突袭 → 月底结算 → 阶段 → 提示 → 叛门 → 普通事件
  const journeyShipment = state.shipments.find(s => s.pendingEvent);
  const journeyResult = state.flags.pendingJourneyResult as unknown as string[] | undefined;
  // v2.33 V33-07：pendingEvent 点选后即被清空，用 ref 记住「刚刚处理的那个运单」，
  // 结果态与运单仍在同一弹窗里显示，不再叠第二个模态。
  const lastJourneyShipmentRef = useRef<Shipment | null>(null);
  if (journeyShipment) lastJourneyShipmentRef.current = journeyShipment;
  const lastJourneyShipment = lastJourneyShipmentRef.current;
  const pendingArrival = state.flags.pendingArrival as unknown as string[] | undefined;
  const arrivalShipment = pendingArrival?.length
    ? state.shipments.find(s => s.id === pendingArrival[0]) : undefined;

  // v2.14 CR-10：运单抵达音效（新抵达弹窗出现时）
  const arrivalId = arrivalShipment?.id ?? null;
  useEffect(() => {
    if (arrivalId) playSfx('arrive');
  }, [arrivalId]);
  // v2.14 CR-10：结算音效（月度审计 / 开炉结果弹窗出现时）
  const hasAudit = !!auditResult;
  const hasAlchemy = !!alchemyResult;
  useEffect(() => {
    if (hasAudit || hasAlchemy) playSfx('settle');
  }, [hasAudit, hasAlchemy]);
  const showRaid = !!state.flags.pendingRaid;
  const showStage = !!state.flags.pendingStage;
  const showStageHint = !!state.flags.pendingStageHint;
  const showBetrayal = !!state.flags.pendingBetrayal;
  // v2.50 预览版 P-V14：过幕新丹方提示。排在阶段提示之后、背叛与普通事件之前。
  const recipeRevealIds = Array.isArray(state.flags.pendingRecipeReveal)
    ? state.flags.pendingRecipeReveal as unknown as string[] : [];
  const showRecipeReveal = playing && recipeRevealIds.length > 0;
  // v2.5 CR-05：每月第 29、30 天且因果≥100 时阿墨弹窗提醒一次
  const reminderMonth = Number(state.flags.karmaReminderMonth ?? 0);
  const showKarmaReminder = playing && !journeyShipment && !journeyResult?.length && !arrivalShipment
    && !showRaid && !auditResult && !showStage && !showStageHint && !showRecipeReveal
    && !showBetrayal && !pendingEventId
    && state.day >= 29 && state.day <= 30 && state.resources.tainted >= 100 && reminderMonth !== state.month;
  const dismissKarmaReminder = () => {
    dispatch({ type: 'DEBUG_SET', patch: { flags: { ...state.flags, karmaReminderMonth: state.month } } });
  };
  // v2.37 V37-08：幕间过场图必须排在全部待决弹窗之后。
  // 原实现 actIntro 只看 stage 变化，在月底事件选择尚未完成时就先出图；
  // 关掉图后选择窗仍在。这里复用弹窗队列的判据，待所有选择/结算关闭后再出图。
  const hasPendingDecision = !!journeyShipment || !!journeyResult?.length || !!arrivalShipment
    || showRaid || !!auditResult || showStage || showStageHint || showRecipeReveal
    || showBetrayal || !!pendingEventId
    || showKarmaReminder || !!alchemyResult || !!shipmentDraft || hearingConfirm || closeConfirm || debugOpen;

  return (
    <>
      <SceneBackdrop page={currentScene} />
      {playing && <WeatherLayer weather={currentWeather} />}
      <div className={`app-shell ${showInfoBar ? 'in-game' : ''} ${playing ? 'with-assistant has-nav' : ''} ${bareShell ? 'shell-bare' : ''}`}
        data-density={dataDensity}
        data-scene={currentScene}
        ref={shellRef}
        style={{ '--corner-art': cornerArt, '--gib-h': `${gibHeight}px` } as React.CSSProperties}>
        {!bareShell && <PaperPanel />}
      {showTitle && (
        <TitleScreen slots={slots} endingSnapshots={endingSnapshots} lastSlot={lastSlotNum}
          onNew={handleNew} onLoad={handleLoad} onLoadSnapshot={handleLoadSnapshot}
          onContinue={handleContinue} onLore={() => setShowLore(true)}
          onExit={quitFromSettings} />
      )}
      {showLore && <LoreModal onClose={() => setShowLore(false)} />}

      {testMode && !showTitle && (
        <div className="test-mode-banner" data-testid="test-mode-banner">
          <span>测试存档：{testLabel} · 本地 3 槽未改动</span>
          <button className="ghost small" onClick={handleExitTest}>退出测试</button>
        </div>
      )}

      {!showTitle && state.phase === 'prologue' && (
        <PrologueScreen onStart={() => dispatch({ type: 'START_PLAY' })} />
      )}

      {showInfoBar && <GlobalInfoBar state={state} onHearing={() => setHearingConfirm(true)}
        onClose={() => setCloseConfirm(true)}
        notice={assistantNotice} />}

      {playing && (
        <NavRail page={page} hubTab={hubTab} shipmentCount={state.shipments.length}
          onNavigate={navigate} onHubTab={t => setHubTab(t as typeof hubTab)} />
      )}

      {playing && (
        <>
          <div className="game-main">
            {page === 'hub' && <AccountRoom state={state} onNavigate={navigate}
              tab={hubTab} onTab={setHubTab}
              onRest={(days, toMonthEnd) => dispatch({ type: 'REST_DAYS', days, toMonthEnd })} />}
            {page === 'contract' && (
              <ContractBoard state={state}
                onAccept={id => dispatch({ type: 'ACCEPT_CONTRACT', id })}
                onSample={(f: ContractFaction) => dispatch({ type: 'SAMPLE_LOYAL', faction: f })}
                onBack={() => navigate('hub')} />
            )}
            {page === 'alchemy' && (
              <AlchemyTable state={state} dispatch={dispatch}
                pendingResult={pendingAlchemy}
                onResultReady={(r: AlchemyResult) => { setAlchemyResult(r); setPendingAlchemy(null); }}
                onAdd={(herbId: string, slot: HerbSlot) => dispatch({ type: 'ADD_HERB', herbId, slot })}
                onRemove={(herbId: string, slot: HerbSlot) => dispatch({ type: 'REMOVE_HERB', herbId, slot })}
                onHeat={(heat: Heat) => dispatch({ type: 'SET_HEAT', heat })}
                onCraft={() => { playSfx('brew'); dispatch({ type: 'CRAFT' }); }}
                onNavigateShop={() => setPage('herbShop')} onBack={() => setPage('hub')} />
            )}
            {page === 'herbShop' && <HerbShop state={state} dispatch={dispatch} initialTab={herbInitialTab}
              onNavigate={navigate} onBack={() => navigate('hub')} />}
            {page === 'inventory' && (
              <InventoryPanel state={state}
                onDispatch={(contractIds, courier, route) => {
                  setShipmentError('');
                  setShipmentDraft({ contractIds, courier, route, escort: false });
                }}
                onCancel={(id) => dispatch({ type: 'CANCEL_CONTRACT', id })}
                onBack={() => setPage('hub')} />
            )}
            {page === 'merit' && <MeritHall state={state} dispatch={dispatch} onBack={() => setPage('hub')} />}
            {page === 'karma' && <KarmaLedger state={state} onBack={() => setPage('hub')} />}
            {page === 'disciples' && (
              <DisciplesPanel state={state}
                onToggleCourier={() => dispatch({ type: 'TOGGLE_COURIER' })}
                onToggleCaravan={() => dispatch({ type: 'TOGGLE_BEAST_CARAVAN' })}
                onPromote={discipleId => dispatch({ type: 'PROMOTE_DISCIPLE', discipleId })}
                onDismiss={discipleId => dispatch({ type: 'DISMISS_DISCIPLE', discipleId })}
                onTrustee={(discipleId, kind: TrusteeKind | null) => dispatch({ type: 'SET_TRUSTEE', discipleId, kind })}
                onPref={(discipleId, pref) => dispatch({ type: 'SET_TRUSTEE_PREF', discipleId, pref })}
                onRecruit={candidateId => dispatch({ type: 'RECRUIT_DISCIPLE', candidateId })}
                onRefreshCandidates={() => dispatch({ type: 'REFRESH_CANDIDATES' })}
                onBack={() => setPage('hub')} />
            )}
            {page === 'courier' && <CourierPage state={state} onBack={() => setPage('hub')}
              onRemoveFailed={shipmentId => dispatch({ type: 'REMOVE_FAILED_SHIPMENT', shipmentId })} />}
            {page === 'market' && <MarketPanel state={state} dispatch={dispatch} onBack={() => setPage('hub')} />}
            {page === 'codex' && <CodexPage state={state} onBack={() => setPage('hub')} />}
            {page === 'contacts' && <ContactsPage state={state} onBack={() => setPage('hub')} />}
            {page === 'visitor' && (
              <VisitorPage state={state}
                onClaim={id => dispatch({ type: 'CLAIM_VISITOR', id })}
                onToggleOdd={() => dispatch({ type: 'TOGGLE_VISITOR_ODD' })}
                onBack={() => setPage('hub')} />
            )}
            {page === 'reputation' && <ReputationPage state={state} onBack={() => setPage('hub')} />}
            {page === 'relief' && <ReliefPage state={state} dispatch={dispatch} onBack={() => setPage('hub')} />}
            {page === 'settings' && <SettingsPage onBack={() => setPage('hub')}
              onLore={() => setShowLore(true)} onHome={goHomeFromSettings} onQuit={quitFromSettings} />}
            {/* v2.50 预览版 P-V02：设置页调试面板入口整块移除，玩家不可达 */}
          </div>
          <div className="side-column">
            <AssistantBoy state={state} onNavigate={navigate} notice={assistantNotice} />
            <WorkshopView state={state} />
          </div>
          {dockEnabled() && (
            <ShipmentDock state={state} onNavigate={navigate} alertShipmentId={journeyShipment?.id}
              arrivalFlash={arrivalFlash}
              onRemoveFailed={shipmentId => dispatch({ type: 'REMOVE_FAILED_SHIPMENT', shipmentId })} />
          )}
        </>
      )}

      {!showTitle && state.phase === 'hearing' && (
        <HearingScreen state={state} onChoose={id => dispatch({ type: 'SET_ENDING', id })} />
      )}
      {!showTitle && state.phase === 'office' && (
        <div className="game-main">
          <OfficePage state={state}
            onSetOffice={role => dispatch({ type: 'SET_OFFICE', role })}
            onCompleteTask={taskId => dispatch({ type: 'COMPLETE_OFFICE_TASK', taskId })}
            onDeclare={() => dispatch({ type: 'DECLARE_ENDING' })}
            onFreeRoam={() => { dispatch({ type: 'FREE_ROAM' }); setPage('hub'); }} />
        </div>
      )}
      {!showTitle && state.phase === 'ending' && (
        <EndingScreen state={state}
          onRestart={() => handleNew(state.saveSlot ?? 1)}
          onFreeRoam={() => { dispatch({ type: 'FREE_ROAM' }); setPage('hub'); }} />
      )}

      {/* 弹窗队列（严格优先级） */}
      {/* v2.33 V33-07：途中事件改为单弹窗二段式 —— 选项态与结果态在同一弹窗内切换
          v2.49 V49-04：结果态不再依赖 lastJourneyShipmentRef——读档后标志在、运单已清时会拿不到 ref，
          导致弹窗不渲染且 pendingJourneyResult 永久卡住静修。结果态允许 shipment 为空。 */}
      {playing && (journeyShipment || journeyResult?.length) && (
        <JourneyEventModal shipment={journeyShipment ?? lastJourneyShipment ?? undefined} state={state}
          resultLines={journeyResult}
          onChoose={choiceId => dispatch({ type: 'RESOLVE_JOURNEY', choiceId })}
          onResultClose={() => dispatch({ type: 'DISMISS_JOURNEY_RESULT' })} />
      )}
      {playing && !journeyShipment && !journeyResult?.length && arrivalShipment && (
        <ArrivalModal state={state} shipment={arrivalShipment}
          onHaggle={tier => dispatch({ type: 'APPLY_HAGGLE', shipmentId: arrivalShipment.id, tier })}
          onConfirm={() => dispatch({ type: 'RESOLVE_ARRIVAL', shipmentId: arrivalShipment.id })} />
      )}
      {playing && !journeyShipment && !journeyResult?.length && !arrivalShipment && showRaid && (
        <RaidModal onChoose={optionId => dispatch({ type: 'RESOLVE_RAID', optionId })} />
      )}
      {!showTitle && !journeyShipment && !journeyResult?.length && !arrivalShipment && !showRaid && auditResult && state.phase === 'playing' && (
        <AuditModal state={state} result={auditResult} onClose={() => {
          setAuditResult(null);
          // v2.43 V43-05：确认关闭后才清挂起标志并续跑静修（同时清掉救济提示，
          // 不再用闭包里的 state.flags 覆盖，避免把 pendingAuditResult 又写回去）
          dispatch({ type: 'DISMISS_AUDIT_RESULT' });
        }} />
      )}
      {playing && !journeyShipment && !journeyResult?.length && !arrivalShipment && !showRaid && !auditResult && showStage && (
        <StageModal state={state}
          onAdvance={() => dispatch({ type: 'ADVANCE_STAGE' })}
          onHold={() => dispatch({ type: 'HOLD_STAGE' })} />
      )}
      {playing && !journeyShipment && !journeyResult?.length && !arrivalShipment && !showRaid && !auditResult && !showStage && showStageHint && (
        <StageHintModal state={state}
          onClose={() => dispatch({ type: 'DEBUG_SET', patch: { flags: { ...state.flags, pendingStageHint: false } } })}
          onAdvance={() => dispatch({ type: 'ADVANCE_STAGE' })} />
      )}
      {playing && !journeyShipment && !journeyResult?.length && !arrivalShipment && !showRaid && !auditResult && !showStage && !showStageHint && showRecipeReveal && (
        <InfoModal
          title="新丹方可查"
          testId="recipe-reveal"
          art={MODAL_ART.brew}
          onClose={() => dispatch({ type: 'DEBUG_SET', patch: { flags: { ...state.flags, pendingRecipeReveal: [] } } })}
        >
          <p className="muted">炼丹台 · 配方速查已录下新的丹方，可随时翻阅：</p>
          <ul className="event-result-lines" data-testid="recipe-reveal-lines">
            {recipeRevealIds.map(id => (
              <li key={id} data-testid={`recipe-reveal-${id}`}>{RECIPE_HINTS[id] ?? id}</li>
            ))}
          </ul>
        </InfoModal>
      )}
      {playing && !journeyShipment && !journeyResult?.length && !arrivalShipment && !showRaid && !auditResult && !showStage && !showStageHint && !showRecipeReveal && showBetrayal && (
        <EventModal state={state} eventId="ev_betrayal"
          onResolve={optionId => dispatch({ type: 'RESOLVE_EVENT', optionId })} />
      )}
      {playing && !journeyShipment && !journeyResult?.length && !arrivalShipment && !showRaid && !auditResult && !showStage && !showStageHint && !showRecipeReveal && !showBetrayal && pendingEventId && (
        <EventModal state={state} eventId={pendingEventId} onResolve={optionId => dispatch({ type: 'RESOLVE_EVENT', optionId })} />
      )}
      {/* v2.42 V42-28：月底事件选完后弹结果信息框，逐条列出改了什么，点确认关闭 */}
      {playing && state.pendingEventResult && (
        <InfoModal
          title={`${state.pendingEventResult.title} · 结果`}
          testId="event-result"
          art={eventArt(state.pendingEventResult.eventId ?? '')}
          onClose={() => dispatch({ type: 'DISMISS_EVENT_RESULT' })}
        >
          <p className="muted" data-tone={state.pendingEventResult.tone} data-testid="event-result-choice">
            你的选择：{state.pendingEventResult.choice}
          </p>
          <ul className="event-result-lines" data-testid="event-result-lines">
            {state.pendingEventResult.lines.map((l, i) => <li key={i}>{l}</li>)}
          </ul>
        </InfoModal>
      )}
      {/* v2.5 CR-05：因果积压月末提醒，优先级低于途中事件/抵达弹窗，高于普通事件 */}
      {showKarmaReminder && (
        <KarmaReminderModal tainted={state.resources.tainted}
          onGoMerit={() => { dismissKarmaReminder(); setPage('merit'); }}
          onDismiss={dismissKarmaReminder} />
      )}

      {/* v2.5 CR-06：听证二次确认 */}
      {hearingConfirm && !showTitle && (
        <HearingConfirmModal state={state}
          onCancel={() => setHearingConfirm(false)}
          onConfirm={() => { setHearingConfirm(false); dispatch({ type: 'REQUEST_HEARING' }); }} />
      )}

      {/* v2.33 V33-10：× 关闭确认窗（回到主界面 / 退出游戏 / 取消） */}
      {closeConfirm && !showTitle && (
        <CloseConfirmModal
          onHome={() => { setCloseConfirm(false); goHomeFromSettings(); }}
          onQuit={() => { setCloseConfirm(false); quitFromSettings(); }}
          onCancel={() => setCloseConfirm(false)} />
      )}

      {!showTitle && alchemyResult && state.phase === 'playing' && (
        <AlchemyResultModal result={alchemyResult} onClose={() => setAlchemyResult(null)}
          onGoGoods={() => { setAlchemyResult(null); setPage('inventory'); }} />
      )}

      {shipmentDraft && playing && (
        <ShipmentModal state={state}
          contractIds={shipmentDraft.contractIds}
          courier={shipmentDraft.courier} route={shipmentDraft.route} escort={shipmentDraft.escort}
          error={shipmentError}
          onCourier={courier => setShipmentDraft(d => d ? { ...d, courier } : d)}
          onRoute={route => setShipmentDraft(d => d ? { ...d, route } : d)}
          onEscort={escort => setShipmentDraft(d => d ? { ...d, escort } : d)}
          onDispatch={() => {
            // v2.24 CR-04：发货前预检，被拒时给出原因且不改变任何状态
            const check = checkDispatch(state, shipmentDraft.contractIds);
            if (!check.ok) {
              setShipmentError(check.reason ?? '当前无法发出这批货');
              return;
            }
            setShipmentError('');
            dispatch({ type: 'DISPATCH', contractIds: shipmentDraft.contractIds, courier: shipmentDraft.courier, route: shipmentDraft.route, escort: shipmentDraft.escort });
            setShipmentDraft(null);
            setPage('courier');
          }}
          onClose={() => { setShipmentError(''); setShipmentDraft(null); }} />
      )}

      {debugOpen && <DebugPanel state={state} onPatch={handleDebugPatch}
        onClose={() => setDebugOpen(false)} onLoadTestSave={handleLoadTestSave}
        testMode={testMode} onExitTest={handleExitTest} />}
      </div>
      {/* v2.37 V37-08：等所有待决弹窗（尤其月底事件选择）关闭后才出过场图 */}
      {actIntro !== null && !hasPendingDecision && <ActIntro act={actIntro} onDone={() => setActIntro(null)} />}
    </>
  );
}
