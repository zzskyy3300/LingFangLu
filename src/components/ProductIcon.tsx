import { AssetImage } from './AssetImage';
import { productImageName, qualityIconName } from '../engine/assetNames';

interface Props {
  productId: string;
  quality?: number;
  size?: number;
  /** 丹方录/配方速查只显示丹药本身，不叠品阶框 */
  showFrame?: boolean;
  title?: string;
}

/** 丹药图 + 品阶外框：下品铜 / 中品银 / 上品金 / 极品金辉 / 绝品金白爆闪
 *  v2.31：叠加 ui_quality_* 品阶实物角标（原空心外框保留），
 *  quality < 2 原本完全不显示品阶 —— 那是信息缺失（1 档是「下品」，有图标却不用），
 *  现在统一显示，角标尺寸随图标大小缩放。 */
export function ProductIcon({ productId, quality, size = 56, showFrame = true, title }: Props) {
  const frame = quality && quality >= 2 ? `quality_frame_${Math.min(quality, 6)}.png` : '';
  const hasQuality = typeof quality === 'number' && quality >= 1;
  const badgeSize = size >= 48 ? 22 : Math.max(14, Math.round(size * 0.42));
  return (
    <span className="product-icon" style={{ width: size, height: size }} title={title}>
      <AssetImage name={productImageName(productId)} className="product-icon-pill" />
      {showFrame && frame && (
        <AssetImage name={frame} className={`product-icon-frame ${quality && quality >= 4 ? 'sparkle' : ''}`} />
      )}
      {showFrame && hasQuality && (
        <AssetImage
          name={qualityIconName(quality)}
          className={`product-icon-quality ${quality >= 5 ? 'sparkle' : ''}`}
          alt=""
          style={{ width: badgeSize, height: badgeSize }}
        />
      )}
    </span>
  );
}
