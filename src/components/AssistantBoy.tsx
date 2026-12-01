import { useMemo, useState } from 'react';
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

interface Props {
  state: GameState;
  onNavigate?: (page: string) => void;
  notice?: string;
}

/** 小童头像：final/placeholder 图片驱动，精细图同名覆盖 public/assets/final/ 即可 */
function BoyAvatar() {
  // v2.13：书童头像改为半身像（保留「阿墨」名字）
  return <AssetImage name="portrait_assistant.png" className="assistant-avatar halfbody" alt="书童阿墨" />;
}

export function AssistantBoy({ state, onNavigate, notice }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [topic, setTopic] = useState<string | null>(null);
  const [chatIndex, setChatIndex] = useState(0);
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
          `${c.title}：${getProductDef(c.requiredProduct).name}×${c.quantity}，${qualityName(c.minQuality)}以上，第${c.dueMonth}月前交。`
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

  const chooseTopic = (id: string) => {
    if (id === 'chat') setChatIndex(i => i + 1);
    setTopic(id);
  };

  if (collapsed) {
    return (
      <aside className="assistant assistant-collapsed">
        <button className="assistant-open" onClick={() => setCollapsed(false)} title="唤出书童阿墨">
          <BoyAvatar />
          <span>小童</span>
        </button>
      </aside>
    );
  }

  return (
    <aside className="assistant">
      <div className="assistant-head">
        <BoyAvatar />
        <div className="assistant-ident">
          <b>{ASSISTANT.name}</b>
          <span>{ASSISTANT.title}</span>
        </div>
        <button className="assistant-fold" onClick={() => setCollapsed(true)} title="收起小童">—</button>
      </div>

      <div className="assistant-bubble">
        <p className="assistant-speaker">{topic ? '阿墨答：' : '阿墨提醒：'}</p>
        {notice && <p className="assistant-line assistant-notice">· {notice}</p>}
        {lines.map((line, i) => <p key={i} className="assistant-line">· {line}</p>)}
      </div>

      <div className="assistant-topics">
        {ASSISTANT.topics.map(t => (
          <button
            key={t.id}
            className={`assistant-topic ${topic === t.id ? 'active' : ''}`}
            onClick={() => chooseTopic(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {topic && (
        <button className="assistant-reset" onClick={() => setTopic(null)}>再问点别的</button>
      )}

      {onNavigate && (
        <div className="assistant-quick">
          <span>阿墨引路：</span>
          <button onClick={() => onNavigate('contract')}>去榜文墙</button>
          <button onClick={() => onNavigate('alchemy')}>去炼丹台</button>
          <button onClick={() => onNavigate('inventory')}>去交货</button>
          <button onClick={() => onNavigate('courier')}>去驿传</button>
          <button onClick={() => onNavigate('garden')}>去药圃</button>
          <button onClick={() => onNavigate('market')}>去坊市</button>
          <button onClick={() => onNavigate('visitor')}>去访客</button>
          <button onClick={() => onNavigate('hub')}>回玄圃玉</button>
        </div>
      )}
    </aside>
  );
}
