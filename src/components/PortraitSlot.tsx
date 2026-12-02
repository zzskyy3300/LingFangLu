import { AssetImage } from './AssetImage';
import { contactImageName, npcPortraitName } from '../engine/assetNames';
import type { NpcKey } from '../engine/assetNames';

type Props = {
  /** 固定 NPC：执事 / 魔门使者 / 助手少年 */
  npc?: NpcKey | null;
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
 * 有专属立绘用立绘，否则降级为头像放大 + 轻微模糊，
 * 明确传达「这里会站一个人」，而不是留一块空白。
 *
 * v2.33 V33-05：扩展叠放模式 —— 多张图同在 DOM 内交叉淡入淡出，
 * 切换时不会出现空白帧。
 */
export function PortraitSlot({ npc, contactId, imageName, side = 'right', images, activeKey }: Props) {
  const big = npc ? npcPortraitName(npc) : null;
  const fallback = imageName ?? (contactId ? contactImageName(contactId) : null);
  // v2.33 V33-05：叠放模式优先；单图模式保持原行为
  const stack = images && images.length > 0 ? images : null;
  if (!big && !fallback && !stack) return null;

  return (
    <div
      className={`portrait-slot ${big ? '' : 'portrait-slot--fallback'} ${side === 'left' ? 'portrait-slot--left' : ''}`}
      aria-hidden="true"
      data-testid="portrait-slot"
      data-fallback={big ? 'false' : 'true'}
    >
      {stack
        ? stack.map(im => (
          <AssetImage key={im.key} name={im.name} alt=""
            className={`portrait-img portrait-img--stack${im.key === activeKey ? ' is-active' : ''}`} />
        ))
        : <AssetImage name={big ?? fallback!} alt="" className="portrait-img" />}
      <div className="portrait-fade" />
    </div>
  );
}
