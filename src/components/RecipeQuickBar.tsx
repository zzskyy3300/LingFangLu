import { useState } from 'react';
import type { Dispatch } from 'react';
import type { Action, BrewPlan, GameState } from '../types/game';
import { ODD_RECIPES, RECIPES, getHeat, getHerb, getProductDef } from '../engine/data';
import { buildBrewPlan, findBrewDefByCodexId } from '../engine/alchemy';
import { InfoModal } from './InfoModal';
import { MODAL_ART } from '../engine/newAssets';

interface Props {
  state: GameState;
  dispatch: Dispatch<Action>;
  /** 药材园入口：配料完成后跳炼丹台开炉 */
  onPicked?: () => void;
}

interface Pending {
  codexId: string;
  label: string;
  plan: BrewPlan;
}

/**
 * v2.3 CR-02：丹方快捷栏。
 * 与丹卷「首次炼成」同源（state.codex），普通丹 P_Pxx 与奇方 O_Oxx 都支持。
 */
export function RecipeQuickBar({ state, dispatch, onPicked }: Props) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [notice, setNotice] = useState('');

  const items = [
    ...RECIPES.filter(r => state.codex.includes(`P_${r.productId}`)).map(r => ({
      codexId: `P_${r.productId}`, label: getProductDef(r.productId).name, heat: r.heat, odd: false
    })),
    ...ODD_RECIPES.filter(o => state.codex.includes(`O_${o.id}`)).map(o => ({
      codexId: `O_${o.id}`, label: o.name, heat: o.heat, odd: true
    }))
  ];

  const apply = (codexId: string, autoBuy: boolean) => {
    dispatch({ type: 'APPLY_RECIPE', codexId, autoBuy });
    setNotice(autoBuy ? '已自动购药并配好投料，药材同时飞入，点「开始炼丹」即可。' : '已按现有药材配料，药材同时飞入，点「开始炼丹」即可。');
    onPicked?.();
  };

  const pick = (codexId: string) => {
    const def = findBrewDefByCodexId(codexId);
    if (!def) return;
    const label = 'productId' in def ? getProductDef(def.productId).name : def.name;
    const plan = buildBrewPlan(def, state.inventory);
    if (plan.missingCount === 0) {
      apply(codexId, false);
      return;
    }
    setPending({ codexId, label, plan });
  };

  const gapText = pending
    ? Object.entries(pending.plan.missing)
      .map(([id, n]) => `${getHerb(id).name}×${n}`).join('、')
    : '';

  return (
    <div className="recipe-quick-bar">
      <div className="recipe-quick-head">
        <b>丹方 · 一键配料</b>
        <span className="muted">已炼成的丹方，点一下配好主药/辅药/药引与火候</span>
      </div>
      <div className="recipe-quick-list">
        {items.length === 0 && <span className="muted">尚无已炼成的丹方，先开一炉吧。</span>}
        {items.map(it => (
          <button key={it.codexId} className={`recipe-quick-btn${it.odd ? ' odd' : ''}`}
            onClick={() => pick(it.codexId)} title={`推荐火候：${getHeat(it.heat).name}`}>
            {it.label}<span className="muted"> · {getHeat(it.heat).name}</span>
          </button>
        ))}
      </div>
      {notice && <div className="recipe-quick-notice">{notice}</div>}
      {pending && (
        <InfoModal
          title={`药材不足 · ${pending.label}`}
          testId="recipe-herb-short"
          art={MODAL_ART.brew}
          onClose={() => setPending(null)}
          actions={<>
            <button data-testid="recipe-short-yes"
              disabled={state.resources.clean < pending.plan.cost}
              onClick={() => { apply(pending.codexId, true); setPending(null); }}>是</button>
            <button className="ghost" data-testid="recipe-short-no"
              onClick={() => { apply(pending.codexId, false); setPending(null); }}>否</button>
          </>}>
          <p>缺少 {gapText}，是否从药材店自动购买（约 {pending.plan.cost} 灵石）？</p>
          {state.resources.clean < pending.plan.cost && (
            <p className="warn-text">香火不足（当前 {state.resources.clean}），将只配已有部分。</p>
          )}
        </InfoModal>
      )}
    </div>
  );
}
