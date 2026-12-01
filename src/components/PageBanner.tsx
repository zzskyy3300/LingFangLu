import { AssetImage } from './AssetImage';

/** 页面顶部装饰横幅。精细图只需同名覆盖 public/assets/final/ 即可，代码零改动。 */
export function PageBanner({ name, alt, height = 96 }: { name: string; alt: string; height?: number }) {
  return (
    <AssetImage
      name={name}
      alt={alt}
      style={{ width: '100%', height, objectFit: 'cover', borderRadius: 3, marginBottom: 12 }}
    />
  );
}
