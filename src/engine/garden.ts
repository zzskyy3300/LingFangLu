import type { GameState, GardenPlot } from '../types/game';
import { getHerb } from './data';
import { addMonthLog } from './time';

/** 绝对天数（跨月连续），用于药圃成熟判定 */
export function absoluteDay(state: GameState): number {
  return (state.month - 1) * 30 + state.day;
}

/** 播种：扣种子费，写入成熟绝对天数 */
export function plant(state: GameState, plotIndex: number, herbId: string): boolean {
  const plot: GardenPlot | undefined = state.garden[plotIndex];
  const herb = getHerb(herbId);
  const seedCost = herb.seedCost ?? Math.ceil(herb.cost * 0.5);
  if (!plot || plot.herbId || state.resources.clean < seedCost) return false;
  state.resources.clean -= seedCost;
  plot.herbId = herbId;
  plot.plantedDay = absoluteDay(state);
  plot.readyDay = plot.plantedDay + (herb.growthDays ?? 3);
  addMonthLog(state, '药圃播种', herb.name, `第 ${plot.readyDay} 日成熟（种子费 ${seedCost} 香火）`);
  return true;
}

/** 采收：成熟后 +2 份药材，清空地块 */
export function harvest(state: GameState, plotIndex: number): boolean {
  const plot: GardenPlot | undefined = state.garden[plotIndex];
  if (!plot?.herbId || absoluteDay(state) < plot.readyDay) return false;
  const name = getHerb(plot.herbId).name;
  state.inventory[plot.herbId] = (state.inventory[plot.herbId] ?? 0) + 2;
  addMonthLog(state, '药圃采收', name, '收获 2 份');
  plot.herbId = null;
  plot.plantedDay = 0;
  plot.readyDay = 0;
  return true;
}

/** 距离成熟还需天数 */
export function daysToReady(state: GameState, plot: GardenPlot): number {
  if (!plot.herbId) return 0;
  return Math.max(0, plot.readyDay - absoluteDay(state));
}
