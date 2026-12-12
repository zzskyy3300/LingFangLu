import type { GameState, VisitorOrder, Quality, ReputationEntry } from '../types/game';
import { BALANCE, ODD_RECIPES, VISITOR_NAMES, getProductDef, qualityName } from './data';
import { randInt, rng } from '../utils/rng';
import { addMonthLog } from './time';

/** 市场基准价：不读取预算/额度，与普通榜文体系完全隔离 */
function basePrice(quality: number): number {
  return 60 + quality * 20;
}

/** 每日生成普通访客单；奇方求购每月最多 1 条，独立计数 */
export function rollVisitors(s: GameState): VisitorOrder[] {
  const cfg = BALANCE.visitor;
  // v2.39 V39-11/12：跨月清空全部访客单（奇方单的 expireDay 是本月日号，跨月会「复活」并阻塞次月），额度同步重置
  if (s.visitorOddMonth !== s.month) {
    s.visitorOrders = [];
    s.visitorOddMonth = s.month;
    s.visitorOddCount = 0;
    s.visitorSeedDay = 0;
  }
  const existingNormal = s.visitorOrders.filter(o => o.type === 'normal' && o.expireDay >= s.day);
  const stillValid = s.visitorOrders.filter(o => o.expireDay >= s.day);
  s.visitorOrders = stillValid;

  if (s.visitorSeedDay !== s.day) {
    s.visitorSeedDay = s.day;
    const want = cfg.normalPerDay - existingNormal.length;
    for (let i = 0; i < want; i++) {
      const q = randInt(2, 4) as Quality;
      const pid = ['P01', 'P02', 'P03', 'P04', 'P05'][randInt(0, 4)];
      const price = Math.round(basePrice(q) * (cfg.priceMulMin + rng() * (cfg.priceMulMax - cfg.priceMulMin)));
      s.visitorOrders.push({
        id: `V_${s.month}_${s.day}_${i}`,
        type: 'normal',
        visitorName: VISITOR_NAMES.visitors[randInt(0, VISITOR_NAMES.visitors.length - 1)],
        productId: pid, quality: q, quantity: 1, price,
        expireDay: s.day + cfg.expiryDays - 1,
        createdMonth: s.month
      });
    }
  }

  const hasOdd = s.visitorOrders.some(o => o.type === 'odd');
  // v2.39 V39-11：「每月最多 1 条」用配置计数，不再只看「当前有没有」
  if (s.visitorOddEnabled && !hasOdd && (s.visitorOddCount ?? 0) < cfg.oddPerMonth
    && s.visitorSeedDay === s.day && rng() < 0.35) {
    s.visitorOddCount = (s.visitorOddCount ?? 0) + 1;
    const odd = ODD_RECIPES[randInt(0, ODD_RECIPES.length - 1)];
    const price = Math.round(basePrice(3) * cfg.oddPriceMulCap);
    s.visitorOrders.push({
      id: `VO_${s.month}_${randInt(1, 9999)}`,
      type: 'odd',
      // v2.36 V36-01：奇方访客名必须登记在 visitorNames.json，否则会兜底成 visitor_01 与游方郎中撞图
      visitorName: VISITOR_NAMES.visitors[VISITOR_NAMES.visitors.length - 1],
      productId: odd.id, quality: 3, quantity: 1, price,
      expireDay: s.day + cfg.oddExpiryDays - 1,
      createdMonth: s.month
    });
    addMonthLog(s, '奇方求购', odd.name, `开价 ${price} 因果灵石`);
  }
  return s.visitorOrders;
}

/**
 * v2.8：访客单是否可交货。UI 灰显与 claimVisitor 共用同一判定，避免按钮可点却扣不到货。
 * 返回不可交货的原因；可交货时返回 null。
 */
export function visitorClaimBlocker(s: GameState, o: VisitorOrder): string | null {
  if (o.expireDay < s.day) return '订单已过期';
  const ready = s.products.some(
    p => p.id === o.productId && p.quality >= o.quality && p.quantity >= o.quantity
  );
  if (!ready) return `库存缺 ${getProductDef(o.productId).name}（${qualityName(o.quality)}以上）×${o.quantity}`;
  return null;
}

/**
 * 领取访客单：完全隔离，不占榜文持有上限/熟客额度/人物关系/预算。
 * 普通单只计 fulfilledTotal，奇方单另计声望。
 */
export function claimVisitor(s: GameState, id: string): boolean {
  const idx = s.visitorOrders.findIndex(o => o.id === id);
  if (idx < 0) return false;
  const order = s.visitorOrders[idx];
  if (order.expireDay < s.day) {
    s.visitorOrders.splice(idx, 1);
    return false;
  }
  if (visitorClaimBlocker(s, order)) return false;
  const product = s.products.find(
    p => p.id === order.productId && p.quality >= order.quality && p.quantity >= order.quantity
  );
  if (!product) return false;
  product.quantity -= order.quantity;
  if (product.quantity <= 0) s.products = s.products.filter(p => p !== product);
  s.resources.tainted += order.price;
  s.stats.fulfilledTotal += 1;
  if (order.type === 'odd') {
    s.reputation += 5;
    addMonthLog(s, '奇方求购', `${order.visitorName} · ${getProductDef(order.productId).name}`, `因果 +${order.price}，声望 +5`);
  } else {
    addMonthLog(s, '访客订单', `${order.visitorName} · ${getProductDef(order.productId).name}`, `因果 +${order.price}`);
  }
  s.visitorOrders.splice(idx, 1);
  return true;
}

/** 本地声望榜：不联网、不写云，前 10 名 */
export function buildReputationBoard(s: GameState) {
  const rivals: ReputationEntry[] = VISITOR_NAMES.rivals.map((name, i) => ({
    name, value: Math.max(0, 40 - i * 3 + ((s.month + i) % 7) - 3)
  }));
  const all: ReputationEntry[] = [
    ...rivals, { name: '你的灵坊', value: s.reputation, isPlayer: true }
  ];
  all.sort((a, b) => b.value - a.value);
  const board = all.slice(0, 10);
  if (!board.some(x => x.isPlayer)) {
    board[board.length - 1] = all.find(x => x.isPlayer)!;
    board.sort((a, b) => b.value - a.value);
  }
  s.reputationBoard = board;
  return s.reputationBoard;
}
