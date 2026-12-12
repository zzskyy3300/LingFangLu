import { AssetImage } from './AssetImage';

interface Props {
  onStart: () => void;
}

export function PrologueScreen({ onStart }: Props) {
  return (
    <div className="title-screen">
      <AssetImage name="bg_title.webp" className="bg" alt="" />
      <div className="content prologue-text">
        <h2 style={{ color: 'var(--teal-dark)', letterSpacing: 4, textAlign: 'center' }}>序幕 · 残账</h2>
        <p>雨下了三天。拾云观里，只剩你一人。</p>
        <p>师叔被天衡司带走那日，把半卷《因果簿》塞进你手里。最后一页写着一行字：</p>
        <p style={{ color: 'var(--red)', fontWeight: 600 }}>「先别还债，先把账做平。」</p>
        <p>血骨教递来的三万灵石欠债压在案头，纸角还沾着旧血。仙盟听证的日子已经定了。</p>
        <p>你手握玄圃玉，微微感受到玉石里面有股力量在召唤你。第一笔账，要从今天开始。</p>
        <div style={{ textAlign: 'center', marginTop: 28 }}>
          <button onClick={onStart} style={{ fontSize: 16, padding: '10px 28px' }}>进入玄圃玉</button>
        </div>
      </div>
    </div>
  );
}
