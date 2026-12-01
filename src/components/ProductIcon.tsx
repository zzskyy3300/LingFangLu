import { AssetImage } from './AssetImage';
import { productImageName } from '../engine/assetNames';

interface Props {
  productId: string;
  quality?: number;
  size?: number;
  /** 丹方录/配方速查只显示丹药本身，不叠品阶框 */
  showFrame?: boolean;
  title?: string;
}

/** 丹药图 + 品阶外框：下品铜 / 中品银 / 上品金 / 极品金辉 / 绝品金白爆闪 */
export function ProductIcon({ productId, quality, size = 56, showFrame = true, title }: Props) {
  const frame = quality && quality >= 2 ? `quality_frame_${Math.min(quality, 6)}.png` : '';
  return (
    <span className="product-icon" style={{ width: size, height: size }} title={title}>
      <AssetImage name={productImageName(productId)} className="product-icon-pill" />
      {showFrame && frame && (
        <AssetImage name={frame} className={`product-icon-frame ${quality && quality >= 4 ? 'sparkle' : ''}`} />
      )}
    </span>
  );
}
