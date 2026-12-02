import { useCallback, useEffect, useMemo, useState } from 'react';
import type { GameState } from '../types/game';
import {
  ASSISTANT, contractFactionName, factionName, getHeat, getHerb, getProductDef, getStage,
  HEAT_CONFIG, monthLabel, qualityName, RECIPES, weatherOf
} from '../engine/data';
import { shipmentDaysLeft } from '../engine/time';
import { daysToReady } from '../engine/garden';
import { reliefVisible } from '../engine/relief';
import { sampleProgress } from '../engine/market';
import { AssetImage } from './AssetImage';
import {
  assistantMoodImage, ASSISTANT_BOW_FRAMES, ASSISTANT_BOW_FALLBACK, type AssistantMood
} from '../engine/assetNames';
import { useAnim } from '../utils/prefs';

interface Props {
  state: GameState;
  onNavigate?: (page: string) => void;
  notice?: string;
}

/** v2.28：书童按钮两级化——常驻高频 4 话题 + 5 引路，其余收进二级纸条 */
const PRIMARY_TOPICS = new Set(['tasks', 'ledger', 'contracts', 'alchemy']);
const PRIMARY_LINKS = new Set(['contract', 'alchemy', 'inventory', 'garden', 'hub']);

/** v2.33 V33-04：表情改用精细半身像，emoji 角标退场 */
type Mood = AssistantMood;

/** v2.33 V33-04：按情绪切整张半身像 + 可选作揖帧 */
function BoyAvatar({ mood, animClass, bowFrame }: {
  mood: Mood; animClass?: string; bowFrame?: number | null;
}) {
  // v2.13：书童头像改为半身像（保留「阿墨」名字）
  // v2.33 V33-04：作揖帧优先；序列不可用时回退到静态兜底帧
  const src = bowFrame != null
    ? (ASSISTANT_BOW_FRAMES[bowFrame] ?? ASSISTANT_BOW_FALLBACK)
    : assistantMoodImage(mood);
  return (
    <span className={`assistant-avatar-wrap${animClass ? ' ' + animClass : ''}${bowFrame != null ? ' is-bowing' : ''}`}>
      <AssetImage name={src} className="assistant-avatar halfbody" alt="书童阿墨" />
    </span>
  );
}

export function AssistantBoy({ state, onNavigate, notice }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [topic, setTopic] = useState<string | null>(null);
  const [chatIndex, setChatIndex] = useState(0);
  // v2.32 V32-16/20：表情角标与打字机统一读「界面动效」开关
  const animOn = useAnim();
  // 二级按钮默认收起，不写 localStorage：避免存档/巡检状态漂移
  const [moreTopics, setMoreTopics] = useState(false);
  const [moreLinks, setMoreLinks] = useState(false);
  const verbosity = (() => {
    try {
      const v = localStorage.getItem('sanxiu_verbosity');
      return v === 'more' || v === 'less' ? v : 'normal';
    } catch { return 'normal'; }
  })();

  /** 平时主动播报：按局势轻重缓急取第一条 */
  const idleTip = useMemo(() => {
    const accepted = state.contracts.filter(c => c.status === 'accepted');
    // 在途急报优先：有途中事件或即将抵岸
    const urgent = state.shipments.find(s => s.pendingEvent);
    if (urgent) return '驿传来急报！有运单在途遇事，阿墨请您到驿传处置，迟了可要误事。';
    // v2.1 CR-05：药圃成熟提醒置顶
    const ripe = state.garden.find(p => p.herbId && daysToReady(state, p) <= 0);
    if (ripe) return '灵田有药材成熟了，阿墨请您记得采收，好地别空占着。';
    if (state.debt) {
      return `魔门借贷到期在 ${monthLabel(state.debt.dueMonth)}，须还 ${state.debt.amount} 香火。逾期要添业障，阿墨提醒您早作准备。`;
    }
    if (state.resources.clean < 30) {
      return reliefVisible(state)
        ? '香火不足三十，药材园进不了货。阿墨建议您到坊市走四层救急：拾药渣、苦力令、典当、魔门借贷。'
        : '香火不足三十，本月的救急手段也已用完。阿墨建议您先把已炼成的丹尽快发运换钱。';
    }
    if (state.heat >= HEAT_CONFIG.threshold) {
      return `天衡警戒已到 ${state.heat}，月底恐遭突袭。打点须 ${HEAT_CONFIG.bribeCost} 香火，或硬扛没收一件至宝，阿墨请您早决断。`;
    }
    if (state.resources.karma >= 60) {
      const remain = HEAT_CONFIG.absolveQuotaBase + Math.floor(state.resources.merit / HEAT_CONFIG.absolveQuotaPerMerit) - state.absolveUsed;
      return `业障已过六十，开炉品质要受拖累。去功德堂做诵经悔过或礼忏大典，本月还能消 ${Math.max(0, remain)} 点；别等成丹率跟着遭殃。`;
    }
    if (verbosity === 'less') return ASSISTANT.fallbackTip;
    if (state.day >= 26 && verbosity === 'more' && ASSISTANT.blackMarketLine) {
      return ASSISTANT.blackMarketLine;
    }
    if (accepted.length === 0) {
      return '客卷上还没有委托。阿墨建议您先去榜文墙接一两道令，免得炼出的丹无处交割。';
    }
    for (const c of accepted) {
      const ready = state.products.some(
        p => p.id === c.requiredProduct && p.quality >= c.minQuality && p.quantity >= c.quantity
      );
      if (ready) {
        return `${c.title} 的货已备齐，阿墨建议您到货卷封装运走，别误了交期。`;
      }
    }
    const first = accepted[0];
    return `${first.title} 要的是${getProductDef(first.requiredProduct).name}（${qualityName(first.minQuality)}以上）×${first.quantity}，丹炉里还空着呢。`;
  }, [state, verbosity]);

  /** 选择式对话内容 */
  const lines = useMemo(() => {
    const accepted = state.contracts.filter(c => c.status === 'accepted');
    switch (topic) {
      case 'tasks': {
        const out = [idleTip];
        if (state.resources.tainted > 0 && state.resources.clean < 80) {
          out.push('因果灵石可去功德堂换香火，每月转换有额度，别攒着吃业障。');
        }
        out.push('若一时没了章程，点上面的话题，阿墨一一替您细说。');
        return out;
      }
      case 'ledger': {
        const last = state.log[state.log.length - 1];
        const stage = getStage(state.stage);
        return [
          `${monthLabel(state.month)} · 第${state.day}天 · ${stage.name} · ${weatherOf(state.month).weather}`,
          `因果 ${state.resources.tainted} · 香火 ${state.resources.clean} · 功德 ${state.resources.merit} · 业障 ${state.resources.karma}`,
          `坊市身份 ${state.marketRank} · 宗门编制 ${state.sectRank} · 证据 ${state.evidence.length}/3`,
          `天衡警戒 ${state.heat}/${HEAT_CONFIG.threshold}${state.heat >= HEAT_CONFIG.threshold ? '（月底恐遭突袭）' : ''}`,
          last ? `近事：${last}` : '玄圃玉流水尚空。'
        ];
      }
      case 'journey': {
        const out: string[] = [];
        if (state.shipments.length === 0) {
          out.push('驿传眼下没有在途运单。到货卷选好货、定好运送方式即可发出。');
        } else {
          out.push(...state.shipments.map(s => {
            const ids = s.contractIds?.length ? s.contractIds : [s.contractId];
            const first = state.contracts.find(x => x.id === ids[0]);
            const label = first
              ? `${first.title}${ids.length > 1 ? ` 等 ${ids.length} 份` : ''}`
              : `${contractFactionName('sect')}运单`;
            const left = shipmentDaysLeft(s);
            return `${label}：还有 ${left} 天抵达${s.pendingEvent ? '，途中来了急报！' : ''}`;
          }));
        }
        const growing = state.garden.filter(p => p.herbId);
        if (growing.length === 0) out.push('药圃三块地都空着。药铺可播种，成熟后跨月照常生长。');
        else out.push(...growing.map((p, i) => {
          const left = daysToReady(state, p);
          return `药圃第 ${i + 1} 块：${getHerb(p.herbId!).name}${left > 0 ? `，还需 ${left} 天` : '，已可采收'}。`;
        }));
        return out;
      }
      case 'relief': {
        const out = [
          `天衡警戒 ${state.heat}/${HEAT_CONFIG.threshold}，月底突袭需 ${HEAT_CONFIG.bribeCost} 香火打点或硬扛。`,
          `本月救急：拾药渣${state.reliefUsed.scavengeDay > 0 ? '已用' : '未用'} · 苦力令 ${state.reliefUsed.laborCount} 次 · 典当 ${state.reliefUsed.pawnCount} 次 · 借贷 ${state.reliefUsed.loanCount} 次`
        ];
        out.push(state.debt
          ? `尚欠魔门 ${state.debt.amount} 香火，${monthLabel(state.debt.dueMonth)} 到期。`
          : '眼下没有债务。');
        if (!reliefVisible(state)) out.push('香火充足或未到困顿，坊市四层救急暂不开放。');
        return out;
      }
      case 'contracts': {
        if (accepted.length === 0) {
          return ['客卷上尚无已接榜文。', '到榜文墙接令后，阿墨替您记着交期。'];
        }
        return accepted.map(c =>
          `${c.title}：${getProductDef(c.requiredProduct).name}×${c.quantity}，${qualityName(c.minQuality)}以上，${monthLabel(c.dueMonth)}前交。`
        );
      }
      case 'alchemy': {
        const inputs = state.brew.inputs.length
          ? state.brew.inputs.map(i => getHerb(i.herbId).name).join('、')
          : '空';
        const heat = getHeat(state.brew.heat);
        return [
          `丹炉现状：投料 ${inputs}；火候 ${heat.name}（${heat.hint}）。`,
          '口诀：主药定丹，辅药提成丹率，药引改异，火候定品质。',
          ...RECIPES.map(r => `${getProductDef(r.productId).name}宜用${getHeat(r.heat).name}`)
        ];
      }
      case 'factions': {
        const keys = ['tianTiao', 'magic', 'alliance', 'officials', 'sect'] as const;
        return [
          ...keys.map(k => {
            const v = state.factions[k];
            const note = v >= 70 ? '（偏高）' : v <= 20 ? '（偏低）' : '';
            return `${factionName(k)} ${v}${note}`;
          }),
          ...(['sect', 'guild', 'ghost'] as const).map(f => {
            const p = sampleProgress(state, f);
            return `${contractFactionName(f)}关系 ${p.current}/${p.threshold}${p.delta > 0
              ? `，再送约 ${p.approxOrders ?? 0} 单可解锁熟客榜文` : '，熟客榜文已开'}`;
          }),
          // v2.32 V32-24：残丹去向提示——榜文允许交残丹且手上确有焦味丹时才提
          ...(accepted.some(c => c.allowResidue) && state.products.some(p => p.isResidue && p.quantity > 0)
            ? [ASSISTANT.residueLine ?? '散修集市的孙牙人连残丹都收，焦味丹也有去处。']
            : []),
          '天衡司交情过高，近路履约吃亏；散修盟够高，听证才有人作证。'
        ];
      }
      case 'chat': {
        return [ASSISTANT.chats[chatIndex % ASSISTANT.chats.length]];
      }
      default:
        return [idleTip];
    }
  }, [topic, state, idleTip, chatIndex]);

  // v2.32 V32-16：表情判定（急报 / 欠债 / 缺香火 → 着急；闲聊 → 调侃；货备齐 → 高兴）
  const mood: Mood = useMemo(() => {
    if (state.shipments.some(s => s.pendingEvent) || state.debt || state.resources.clean < 30) return 'urgent';
    if (topic === 'chat') return 'tease';
    const ready = state.contracts.some(c => c.status === 'accepted'
      && state.products.some(p => p.id === c.requiredProduct && p.quality >= c.minQuality && p.quantity >= c.quantity));
    return ready ? 'happy' : 'calm';
  }, [state, topic]);

  // v2.32 V32-16：打字机（20~35ms 逐字），播完保留全文；
  // data-fulltext 从第一帧就写完整文本，巡检读该属性即可，不必等播完。
  const lastLine = lines[lines.length - 1] ?? '';
  const [typedCount, setTypedCount] = useState<number | null>(null);
  useEffect(() => {
    if (!animOn || !lastLine) { setTypedCount(null); return; }
    setTypedCount(0);
    let i = 0;
    const step = Math.max(20, Math.min(35, Math.round(1400 / Math.max(1, lastLine.length))));
    const timer = window.setInterval(() => {
      i += 1;
      if (i >= lastLine.length) {
        window.clearInterval(timer);
        setTypedCount(lastLine.length);
      } else {
        setTypedCount(i);
      }
    }, step);
    return () => window.clearInterval(timer);
  }, [lastLine, animOn]);

  const chooseTopic = (id: string) => {
    if (id === 'chat') setChatIndex(i => i + 1);
    setTopic(id);
  };

  // v2.33 V33-04：作揖动作 —— 点击面板按钮时播放一次三帧序列
  const [bowFrame, setBowFrame] = useState<number | null>(null);
  const [bowLock, setBowLock] = useState(false);

  const playBow = useCallback(() => {
    if (!animOn || bowLock) return;
    setBowLock(true);
    setBowFrame(0);
  }, [animOn, bowLock]);

  useEffect(() => {
    if (bowFrame === null) return;
    if (bowFrame >= ASSISTANT_BOW_FRAMES.length - 1) {
      const t = window.setTimeout(() => { setBowFrame(null); setBowLock(false); }, 180);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setBowFrame(bowFrame + 1), 180);
    return () => window.clearTimeout(t);
  }, [bowFrame]);

  if (collapsed) {
    return (
      <aside className="assistant assistant-collapsed">
        <button className="assistant-open" onClick={() => setCollapsed(false)} title="唤出书童阿墨">
          <BoyAvatar mood={mood} />
          <span>小童</span>
        </button>
      </aside>
    );
  }

  return (
    <aside className="assistant">
      <div className="assistant-head">
        {/* v2.32 V32-16：紧急抖动 / 闲聊歪头（受「界面动效」开关控制） */}
        <BoyAvatar
          mood={mood}
          bowFrame={bowFrame}
          animClass={animOn ? (mood === 'urgent' ? 'assistant-shake' : mood === 'tease' ? 'assistant-tilt' : '') : ''}
        />
        <div className="assistant-ident">
          <b>{ASSISTANT.name}</b>
          <span>{ASSISTANT.title}</span>
        </div>
        <button className="assistant-fold" onClick={() => { playBow(); setCollapsed(true); }} title="收起小童">—</button>
      </div>

      <div className={`assistant-bubble${mood === 'urgent' ? ' urgent' : ''}`}>
        <p className="assistant-speaker">{topic ? '阿墨答：' : '阿墨提醒：'}</p>
        {notice && <p className="assistant-line assistant-notice" data-fulltext={`· ${notice}`}>· {notice}</p>}
        {lines.map((line, i) => {
          const isLast = i === lines.length - 1;
          const typing = isLast && typedCount !== null && typedCount < line.length;
          const shown = isLast && typedCount !== null ? line.slice(0, typedCount) : line;
          return (
            <p key={i}
              className={`assistant-line${typing ? ' assistant-typing' : ''}`}
              data-fulltext={`· ${line}`}>
              · {shown}
            </p>
          );
        })}
      </div>

      <div className="assistant-topics">
        {ASSISTANT.topics.filter(t => PRIMARY_TOPICS.has(t.id)).map(t => (
          <button
            key={t.id}
            className={`assistant-topic ${topic === t.id ? 'active' : ''}`}
            disabled={bowLock}
            onClick={() => { playBow(); chooseTopic(t.id); }}
          >
            {t.label}
          </button>
        ))}
        <button className="assistant-more" data-testid="assistant-more-topics"
          aria-expanded={moreTopics}
          disabled={bowLock}
          onClick={() => { playBow(); setMoreTopics(v => !v); }}>
          {moreTopics ? '收起话题 ▴' : '更多话题 ▾'}
        </button>
      </div>
      <div className="assistant-more-row" hidden={!moreTopics}>
          {ASSISTANT.topics.filter(t => !PRIMARY_TOPICS.has(t.id)).map(t => (
            <button key={t.id}
              className={`assistant-topic ${topic === t.id ? 'active' : ''}`}
              disabled={bowLock}
              onClick={() => { playBow(); chooseTopic(t.id); }}>{t.label}</button>
          ))}
      </div>
      {topic && (
        <button className="assistant-reset" onClick={() => setTopic(null)}>再问点别的</button>
      )}

      {onNavigate && (
        <div className="assistant-quick">
          <span>阿墨引路：</span>
          <button disabled={bowLock} onClick={() => { playBow(); onNavigate('contract'); }}>去榜文墙</button>
          <button disabled={bowLock} onClick={() => { playBow(); onNavigate('alchemy'); }}>去炼丹台</button>
          <button disabled={bowLock} onClick={() => { playBow(); onNavigate('inventory'); }}>去交货</button>
          <button disabled={bowLock} onClick={() => { playBow(); onNavigate('garden'); }}>去药圃</button>
          <button disabled={bowLock} onClick={() => { playBow(); onNavigate('hub'); }}>回玄圃玉</button>
          <button className="assistant-more" data-testid="assistant-more-links"
            aria-expanded={moreLinks}
            disabled={bowLock}
            onClick={() => { playBow(); setMoreLinks(v => !v); }}>
            {moreLinks ? '收起去处 ▴' : '其他去处 ▾'}
          </button>
        </div>
      )}
      {onNavigate && (
        <div className="assistant-more-row" hidden={!moreLinks}>
          <button disabled={bowLock} onClick={() => { playBow(); onNavigate('courier'); }}>去驿传</button>
          <button disabled={bowLock} onClick={() => { playBow(); onNavigate('market'); }}>去坊市</button>
          <button disabled={bowLock} onClick={() => { playBow(); onNavigate('visitor'); }}>去访客</button>
        </div>
      )}
    </aside>
  );
}
