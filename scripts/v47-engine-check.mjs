// v2.47 施工后行为抽检：按天到账 / 岗位递进 / 播报队列 / 结局另存新槽
import { build } from 'esbuild';
import { resolve, join } from 'node:path';

const root = resolve('.');
const outfile = join(root, 'scripts', '.tmp-v47check.mjs');
await build({
  stdin: {
    contents: `
      export { freshState } from './src/engine/data.ts';
      export { reducer } from './src/engine/state.ts';
      export { spendDays } from './src/engine/time.ts';
      export {
        setTrustee, canTakePost, trusteeActionsFor, trusteeAffinityBonus,
        buildTrusteePlans, advanceTrusteeWork, pushQuip, executeTrusteeship
      } from './src/engine/trusteeship.ts';
      export { seedFrom } from './src/utils/rng.ts';
    `,
    resolveDir: root,
    loader: 'ts'
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile,
  logLevel: 'error'
});

const E = await import('file:///' + outfile.replace(/\\/g,'/'));
const ok = (c, m) => console.log(`${c ? '✅' : '❌'} ${m}`);

// ---------- 1. 按天到账：库存逐日 +1，月志日期 = 真实当天 ----------
{
  const s = E.reducer(E.freshState(), { type: 'START_PLAY' });
  s.stage = 3; s.day = 30;
  s.disciples = [{ id: 'D1', name: '青禾', affinity: 'wood', salary: 10, hired: true, rank: 2 }];
  E.setTrustee(s, 'D1', 'purchase');
  const st = E.reducer(s, { type: 'RUN_AUDIT' });
  const plan = st.trusteeship[0].plan;
  console.log(`\n【排期】${plan.days.join(',')}（共 ${plan.days.length} 次）`);
  const snap = [];
  for (let i = 0; i < 29; i++) {
    E.spendDays(st, 1);
    snap.push({ day: st.day, done: st.trusteeship[0].plan.done,
      inv: Object.values(st.inventory).reduce((a, b) => a + (b || 0), 0) });
  }
  const changed = snap.filter(x => x.done > (snap[snap.indexOf(x) - 1]?.done ?? 0));
  console.log('推进到的天：', changed.map(x => `第${x.day}天(done=${x.done})`).join(' '));
  ok(changed.length === plan.days.length, `共到账 ${changed.length} 次，与排期次数一致`);
  const logs = st.monthLog.filter(e => e.title === '托管' || e.title === '托管失误');
  console.log('月志日期：', logs.map(e => e.day).join(','));
  ok(JSON.stringify(logs.map(e => e.day)) === JSON.stringify(plan.days),
    '每次到账的真实日期与排期日一一对应');
  ok(logs.every((e, i) => i === 0 || e.day >= logs[i - 1].day), '月志日期单调不减');
  ok(st.flags.pendingAssistantQuips?.length >= 0, `播报队列长度 ${st.flags.pendingAssistantQuips?.length ?? 0}`);
}

// ---------- 2. 岗位名额递进 ----------
{
  const s = E.freshState();
  s.stage = 3;
  s.disciples = [1, 2, 3, 4].map(i => ({
    id: `D${i}`, name: `弟子${i}`, affinity: 'fire', salary: 10, hired: true, rank: 3 }));
  E.setTrustee(s, 'D1', 'purchase');
  console.log('\n【岗位递进】');
  console.log('  D2 想采购 →', JSON.stringify(E.canTakePost(s, 'D2', 'purchase')));
  ok(E.canTakePost(s, 'D2', 'purchase').ok === false, '三岗未满：D2 同岗被拒');
  E.setTrustee(s, 'D2', 'brew');
  E.setTrustee(s, 'D3', 'deliver');
  ok(E.canTakePost(s, 'D4', 'purchase').ok === true, '三岗满员：D4 可进采购');
  E.setTrustee(s, 'D4', 'purchase');
  ok(s.trusteeship.length === 4, 'D4 同岗成功，共 4 人在 3 个岗位上');
}

// ---------- 3. 五行加成 ----------
{
  console.log('\n【五行加成】');
  const rows = ['wood', 'fire', 'earth', 'metal', 'water'];
  for (const a of rows) {
    console.log('  ', a, '采购/开炉/运货 =',
      E.trusteeActionsFor(3, 2, 'purchase', a),
      E.trusteeActionsFor(3, 2, 'brew', a),
      E.trusteeActionsFor(3, 2, 'deliver', a));
  }
  ok(E.trusteeActionsFor(3, 2, 'purchase', 'wood') === 3
    && E.trusteeActionsFor(3, 2, 'brew', 'fire') === 3
    && E.trusteeActionsFor(3, 2, 'deliver', 'earth') === 3,
    '木采购 / 火开炉 / 土运货 各 +1 次');
  ok(E.trusteeActionsFor(3, 2, 'purchase', 'metal') === 2
    && E.trusteeActionsFor(3, 2, 'brew', 'water') === 2,
    '金 / 水无对口，无加成');
}

// ---------- 4. 播报队列合并 ----------
{
  const s = E.freshState();
  E.pushQuip(s, '青禾采回 甘露根 ×1', '青禾采回 甘露根');
  E.pushQuip(s, '青禾采回 甘露根 ×1', '青禾采回 甘露根');
  E.pushQuip(s, '青禾开炉，成丹 清心丹 ×1', '青禾开炉，成丹 清心丹');
  console.log('\n【播报队列】', JSON.stringify(s.flags.pendingAssistantQuips));
  ok(s.flags.pendingAssistantQuips.length === 2, '同类同弟子合并为一条，不同类各一条');
}

// ---------- 5. 结局后重开另开新槽 ----------
{
  const s = E.reducer(E.freshState(), { type: 'START_PLAY' });
  s.saveSlot = 3;
  const after = E.reducer(s, { type: 'FREE_ROAM' });
  console.log('\n【结局重开】原槽 3 → 新槽', after.saveSlot, 'readOnly =', after.readOnly,
    'freeRoamFromSlot =', after.flags.freeRoamFromSlot);
  ok(after.saveSlot !== 3 && after.saveSlot !== 6, '重开后落到新槽，不再写回 03');
  ok(after.readOnly === undefined, '重开后解除只读标记');
}

// ---------- 6. 托管运单字段 ----------
{
  const s = E.freshState();
  s.stage = 3;
  s.disciples = [{ id: 'D1', name: '青禾', affinity: 'fire', salary: 10, hired: true, rank: 3 }];
  E.setTrustee(s, 'D1', 'deliver');
  E.buildTrusteePlans(s);
  const run = s.trusteeRuns?.[0];
  console.log('\n【托管运单】', JSON.stringify(run));
  ok(!!run && typeof run.totalDays === 'number' && run.totalDays >= 4 && run.totalDays <= 8,
    '跑单带 totalDays（4~8 天）');
  ok(run?.phase === 'travel', '出发即为 travel 阶段，可出运单卡');
}

console.log('\n=== 抽检结束 ===');
