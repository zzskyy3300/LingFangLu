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
};

/**
 * v2.27 CR-32：右侧立绘位（L4 层）。
 * 有专属立绘用立绘，否则降级为头像放大 + 轻微模糊，
 * 明确传达「这里会站一个人」，而不是留一块空白。
 */
export function PortraitSlot({ npc, contactId, imageName, side = 'right' }: Props) {
  const big = npc ? npcPortraitName(npc) : null;
  const fallback = imageName ?? (contactId ? contactImageName(contactId) : null);
  if (!big && !fallback) return null;

  return (
    <div
      className={`portrait-slot ${big ? '' : 'portrait-slot--fallback'} ${side === 'left' ? 'portrait-slot--left' : ''}`}
      aria-hidden="true"
      data-testid="portrait-slot"
      data-fallback={big ? 'false' : 'true'}
    >
      <AssetImage name={big ?? fallback!} alt="" className="portrait-img" />
      <div className="portrait-fade" />
    </div>
  );
}
