import { AssetImage } from './AssetImage';
import { contactImageName } from '../engine/assetNames';

type Props = {
  /** 人脉人物 id，无专属立绘时降级为头像放大 */
  contactId?: string | null;
  /** 直接给图名（访客、灵仆等按名取图的场景） */
  imageName?: string | null;
  side?: 'right' | 'left';
  /** v2.33 V33-05：叠放模式 —— 传入多张图做交叉淡入淡出 */
  images?: { name: string; key: string }[];
  /** v2.33 V33-05：叠放模式下哪一张是当前激活的 */
  activeKey?: string;
};

/**
 * v2.27 CR-32：右侧立绘位（L4 层）。
 * v2.33 V33-13：三位固定 NPC 立绘（900×1350 全身像）已随素材清理撤除，
 * 立绘位只剩「头像放大 + 轻微模糊」一档，因此统一走 --fallback 降级样式。
 *
 * v2.34 V34-02：**「头像放大」才是需要模糊的那一档**，不能一刀切。
 * 之前 --fallback 无条件带 blur(1.2px)+opacity.8，导致访客立绘（真立绘）
 * 也一律被糊掉；现在只有「拿人脉头像放大的兜底」才加 --soft，
 * 访客立绘走清晰分支（600×900 素材 + object-fit: contain）。
 *
 * v2.33 V33-05：扩展叠放模式 —— 多张图同在 DOM 内交叉淡入淡出，
 * 切换时不会出现空白帧。
 */
export function PortraitSlot({ contactId, imageName, side = 'right', images, activeKey }: Props) {
  const fallback = imageName ?? (contactId ? contactImageName(contactId) : null);
  // v2.33 V33-05：叠放模式优先；单图模式保持原行为
  const stack = images && images.length > 0 ? images : null;
  if (!fallback && !stack) return null;
  // v2.34 V34-02：只有「无专属立绘、拿头像放大」时才柔化
  const soft = !stack && !imageName && !!contactId;

  return (
    <div
      className={`portrait-slot portrait-slot--fallback${soft ? ' portrait-slot--soft' : ''}${side === 'left' ? ' portrait-slot--left' : ''}`}
      aria-hidden="true"
      data-testid="portrait-slot"
    >
      {stack
        ? stack.map(im => (
          <AssetImage key={im.key} name={im.name} alt=""
            className={`portrait-img portrait-img--stack${im.key === activeKey ? ' is-active' : ''}`} />
        ))
        : <AssetImage name={fallback!} alt="" className="portrait-img" />}
      <div className="portrait-fade" />
    </div>
  );
}
