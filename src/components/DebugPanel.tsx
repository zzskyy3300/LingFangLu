import { useEffect, useMemo, useState } from 'react';
import type { GameState } from '../types/game';
import { debugSnapshot } from '../engine/state';
import { INITIAL_INVENTORY, getEnding } from '../engine/data';
import {
  parseTestSave, testSavesBridge,
  type TestSaveEntry, type TestSaveLoadResult
} from '../engine/testSaves';

interface Props {
  state: GameState;
  onPatch: (patch: Partial<GameState>) => void;
  onClose: () => void;
  /** v2.15：文件式测试存档载入（只读内存，不写 localStorage） */
  onLoadTestSave?: (result: TestSaveLoadResult, label: string) => void;
  testMode?: boolean;
  onExitTest?: () => void;
}

const PAGE_SIZE = 10;

export function DebugPanel({ state, onPatch, onClose, onLoadTestSave, testMode, onExitTest }: Props) {
  const [tab, setTab] = useState<'res' | 'faction' | 'brew' | 'end' | 'saves'>('res');
  const snap = debugSnapshot(state);

  // v2.15 测试存档列表
  const [entries, setEntries] = useState<TestSaveEntry[]>([]);
  const [localFiles, setLocalFiles] = useState<Record<string, string>>({});
  const [dir, setDir] = useState('');
  const [listError, setListError] = useState('');
  const [busy, setBusy] = useState(false);
  const [scenarioFilter, setScenarioFilter] = useState('all');
  const [phaseFilter, setPhaseFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const refresh = async () => {
    const bridge = testSavesBridge();
    if (!bridge) {
      setListError('当前为浏览器预览模式，请在下方手动选择 JSON 存档文件。');
      return;
    }
    setBusy(true);
    setListError('');
    try {
      const res = await bridge.list();
      setEntries(res.entries);
      setLocalFiles({});
      setDir(res.dir);
      setPage(1);
    } catch (err) {
      setListError(`读取存档目录失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { if (tab === 'saves') void refresh(); }, [tab]);

  const scenarioOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of entries) {
      const id = String(e.meta.scenario ?? '');
      if (id && !map.has(id)) map.set(id, String(e.meta.scenarioName ?? id));
    }
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [entries]);
  const phaseOptions = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) {
      const p = String(e.meta.phaseLabel ?? '');
      if (p) set.add(p);
    }
    return Array.from(set);
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter(e => {
      if (scenarioFilter !== 'all' && String(e.meta.scenario ?? '') !== scenarioFilter) return false;
      if (phaseFilter !== 'all' && String(e.meta.phaseLabel ?? '') !== phaseFilter) return false;
      if (!q) return true;
      const hay = [e.name, e.meta.note, e.meta.scenarioName, e.meta.targetEndingName, e.meta.actualEnding]
        .map(v => String(v ?? '')).join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [entries, scenarioFilter, phaseFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageEntries = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handlePickDir = async () => {
    const bridge = testSavesBridge();
    if (!bridge) return;
    setBusy(true);
    try {
      const picked = await bridge.pickDir();
      if (picked) await refresh();
    } finally {
      setBusy(false);
    }
  };

  const handlePickFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list: TestSaveEntry[] = [];
    const texts: Record<string, string> = {};
    for (const file of Array.from(files)) {
      try {
        const text = await file.text();
        const parsed = parseTestSave(text, file.name);
        list.push({ id: file.name, name: file.name, meta: parsed.meta });
        texts[file.name] = text;
      } catch (err) {
        setListError(`${file.name}：${err instanceof Error ? err.message : '无法解析'}`);
      }
    }
    setEntries(list);
    setLocalFiles(texts);
    setDir('本地文件（浏览器模式）');
    setPage(1);
    setScenarioFilter('all');
    setPhaseFilter('all');
  };

  const handleLoad = async (entry: TestSaveEntry) => {
    if (!onLoadTestSave) return;
    setBusy(true);
    setListError('');
    try {
      let result: TestSaveLoadResult;
      const text = localFiles[entry.id];
      if (text !== undefined) {
        result = parseTestSave(text, entry.id);
      } else {
        const bridge = testSavesBridge();
        if (!bridge) throw new Error('测试存档通道不可用');
        result = await bridge.load(entry.id);
      }
      const label = `${entry.meta.scenarioName ?? entry.meta.scenario ?? '测试存档'} · 第${entry.meta.month ?? '?'}月 · ${entry.meta.phaseLabel ?? ''}`;
      onLoadTestSave(result, label);
    } catch (err) {
      setListError(`载入失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const patchRes = (key: string, value: number) => {
    onPatch({ resources: { ...state.resources, [key]: value } });
  };
  const patchFaction = (key: string, value: number) => {
    onPatch({ factions: { ...state.factions, [key]: value } });
  };

  return (
    <div className={`debug-panel ${tab === 'saves' ? 'wide' : ''}`}>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <h3 style={{ margin: 0, flex: 1 }}>开发者面板</h3>
        <button className="ghost small" onClick={onClose}>✕</button>
      </div>
      <p className="muted">仅用于验证流程，不影响正常存档逻辑。</p>
      {testMode && (
        <div className="debug-test-banner">
          测试存档模式：本地 3 槽未被改动
          {onExitTest && <button className="ghost small" onClick={onExitTest}>退出测试</button>}
        </div>
      )}
      <div className="tabs" style={{ marginBottom: 8 }}>
        <button className={`small ${tab === 'res' ? 'active' : 'ghost'}`} onClick={() => setTab('res')}>资源</button>
        <button className={`small ${tab === 'faction' ? 'active' : 'ghost'}`} onClick={() => setTab('faction')}>势力</button>
        <button className={`small ${tab === 'brew' ? 'active' : 'ghost'}`} onClick={() => setTab('brew')}>炼丹</button>
        <button className={`small ${tab === 'end' ? 'active' : 'ghost'}`} onClick={() => setTab('end')}>终局</button>
        <button className={`small ${tab === 'saves' ? 'active' : 'ghost'}`} onClick={() => setTab('saves')}>测试存档</button>
      </div>

      {tab === 'res' && (
        <div className="debug-grid">
          {([['tainted', '因果'], ['clean', '香火'], ['merit', '功德'], ['karma', '业障']] as const).map(([k, label]) => (
            <label key={k}>{label}
              <input type="number" value={state.resources[k]} onChange={e => patchRes(k, Number(e.target.value))} />
            </label>
          ))}
          <label>当月天数<input type="number" min={1} max={30} value={state.day} onChange={e => onPatch({ day: Number(e.target.value) })} /></label>
          <label>天衡警戒<input type="number" min={0} max={100} value={state.heat} onChange={e => onPatch({ heat: Number(e.target.value) })} /></label>
          <label>阶段（1–5）<input type="number" min={1} max={5} value={state.stage} onChange={e => onPatch({ stage: Number(e.target.value) as GameState['stage'] })} /></label>
          <label>月份<input type="number" value={state.month} onChange={e => onPatch({ month: Number(e.target.value) })} /></label>
          <label>坊市身份<input type="number" value={state.marketRank} onChange={e => onPatch({ marketRank: Number(e.target.value) })} /></label>
          <label>宗门编制<input type="number" value={state.sectRank} onChange={e => onPatch({ sectRank: Number(e.target.value) })} /></label>
          <label>本月功绩<input type="number" value={state.monthlyMeritGain} onChange={e => onPatch({ monthlyMeritGain: Number(e.target.value) })} /></label>
          <label>本月功德<input type="number" value={state.monthlyVirtueGain} onChange={e => onPatch({ monthlyVirtueGain: Number(e.target.value) })} /></label>
          <label style={{ gridColumn: '1 / -1' }}>证据（逗号分隔）
            <input
              type="text"
              value={state.evidence.join(',')}
              onChange={e => onPatch({ evidence: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
            />
          </label>
        </div>
      )}

      {tab === 'faction' && (
        <div className="debug-grid">
          {([['tianTiao', '天衡司交情'], ['magic', '魔门'], ['alliance', '散修盟'], ['officials', '坊官'], ['sect', '宗门']] as const).map(([k, label]) => (
            <label key={k}>{label}
              <input type="number" min={0} max={100} value={state.factions[k]} onChange={e => patchFaction(k, Number(e.target.value))} />
            </label>
          ))}
        </div>
      )}

      {tab === 'brew' && (
        <div className="debug-grid">
          <label>失败连击
            <input
              type="number"
              min={0}
              value={Number(state.flags.failStreak ?? 0)}
              onChange={e => onPatch({ flags: { ...state.flags, failStreak: Number(e.target.value) } })}
            />
          </label>
          <label>药渣
            <input
              type="number"
              min={0}
              value={Number(state.flags.potionDregs ?? 0)}
              onChange={e => onPatch({ flags: { ...state.flags, potionDregs: Number(e.target.value) } })}
            />
          </label>
          <label style={{ gridColumn: '1 / -1' }}>
            <button className="small" onClick={() => onPatch({ inventory: { ...INITIAL_INVENTORY } })}>
              补充启动药材
            </button>
          </label>
          <p className="muted" style={{ gridColumn: '1 / -1' }}>
            失败连击设为 3 后，下一次开炉成丹率 +15%，结算后无论成败清零。
          </p>
        </div>
      )}

      {tab === 'end' && (
        <div>
          <p className="muted">当前可触发结局：</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            {snap.availableEndings.length === 0
              ? <span className="tag">无</span>
              : snap.availableEndings.map(id => <span className="tag q2" key={id}>{getEnding(id)?.name ?? id}</span>)}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['wash', 'market', 'demon', 'ascend', 'fallback'].map(id => (
              <button className="small" key={id} onClick={() => onPatch({ phase: 'ending', ending: id })}>{getEnding(id)?.name ?? id}</button>
            ))}
          </div>
          <p className="muted" style={{ marginTop: 12 }}>
            提示：先切到「资源」页补齐功德/业障/证据，再回此页选择结局。
          </p>
        </div>
      )}

      {tab === 'saves' && (
        <div className="debug-saves">
          <p className="muted" style={{ margin: '0 0 8px' }}>
            游戏内直接载入测试存档，可翻页浏览不限数量。载入后不写入本地存档。
          </p>
          <div className="debug-save-tools">
            <button className="small" onClick={() => void refresh()} disabled={busy}>刷新</button>
            {testSavesBridge() && <button className="small" onClick={() => void handlePickDir()} disabled={busy}>选择目录</button>}
            <span className="debug-save-count">共 {filtered.length} / {entries.length} 份</span>
          </div>
          {!testSavesBridge() && (
            <label className="debug-file-picker">
              选择 JSON 存档（可多选）
              <input type="file" accept=".json,application/json" multiple
                onChange={e => void handlePickFiles(e.target.files)} />
            </label>
          )}
          {dir && <div className="debug-save-dir" title={dir}>目录：{dir}</div>}
          <div className="debug-save-filters">
            <select value={scenarioFilter} onChange={e => { setScenarioFilter(e.target.value); setPage(1); }}>
              <option value="all">全部方案</option>
              {scenarioOptions.map(o => <option value={o.id} key={o.id}>{o.name}</option>)}
            </select>
            <select value={phaseFilter} onChange={e => { setPhaseFilter(e.target.value); setPage(1); }}>
              <option value="all">全部阶段</option>
              {phaseOptions.map(p => <option value={p} key={p}>{p}</option>)}
            </select>
            <input type="text" placeholder="搜索结局 / 备注 / 文件名"
              value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} />
          </div>
          {listError && <div className="debug-save-error">{listError}</div>}
          <div className="debug-save-list">
            {pageEntries.length === 0 && <div className="muted" style={{ padding: 12 }}>没有匹配的存档。</div>}
            {pageEntries.map(entry => {
              const m = entry.meta;
              const actual = m.actualEnding ? (getEnding(m.actualEnding)?.name ?? m.actualEnding) : '';
              return (
                <div className="debug-save-row" key={entry.id}>
                  <div className="debug-save-info">
                    <div className="debug-save-title">
                      <b>{m.scenarioName ?? m.scenario ?? '测试存档'}</b>
                      <span className="tag q2">{m.targetEndingName ?? m.targetEnding ?? '—'}</span>
                      <span className="tag">{m.phaseLabel ?? '—'}</span>
                      {actual && <span className="tag q3">实际：{actual}</span>}
                    </div>
                    <div className="debug-save-sub">
                      第 {m.month ?? '?'} 月 · 功德 {m.merit ?? 0} / 业障 {m.karma ?? 0} · 证据 {m.evidence ?? 0} · {entry.name}
                    </div>
                  </div>
                  <button className="small" disabled={busy} onClick={() => void handleLoad(entry)}>载入</button>
                </div>
              );
            })}
          </div>
          <div className="debug-save-pager">
            <button className="small ghost" disabled={safePage <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>上一页</button>
            <span>第 {safePage} / {totalPages} 页</span>
            <button className="small ghost" disabled={safePage >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>下一页</button>
          </div>
        </div>
      )}

      <div className="divider-line" />
      <button className="small danger" onClick={() => onPatch({ month: Math.min(9, state.month + 1) })}>
        月份 +1（当前 {state.month}）
      </button>
    </div>
  );
}
