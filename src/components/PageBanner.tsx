import { AssetImage } from './AssetImage';

/**
 * 页面装饰横幅。
 *
 * v2.27：页首横幅已全面停用 —— 10 个业务页改由 App 的 SceneBackdrop 作全屏底图。
 * 默认 height=0 时不再渲染，保留组件只为兼容旧调用；
 * 若要临时恢复某页的页首图，传 height >= 60 即可。
 */
export function PageBanner({ name, alt, height = 0 }: { name: string; alt: string; height?: number }) {
  if (height <= 0) return null;
  return (
    <AssetImage
      name={name}
      alt={alt}
      style={{ width: '100%', height, objectFit: 'cover', borderRadius: 3, marginBottom: 12 }}
    />
  );
}
