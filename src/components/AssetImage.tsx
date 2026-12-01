import { useEffect, useState } from 'react';

interface Props {
  name: string;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * final 优先，placeholder 回退；相对路径，兼容 Electron file://。
 * v2.16 BUGFIX：name 变化时重置 src，否则药圃播种/采收后图片仍停留在首次加载的那张。
 */
export function AssetImage({ name, alt, className, style }: Props) {
  const finalSrc = `${import.meta.env.BASE_URL}assets/final/${name}`;
  const phSrc = `${import.meta.env.BASE_URL}assets/placeholder/${name}`;
  const [src, setSrc] = useState(finalSrc);

  useEffect(() => { setSrc(finalSrc); }, [finalSrc]);

  return (
    <img
      src={src}
      alt={alt ?? name}
      className={className}
      style={style}
      onError={() => {
        if (!src.endsWith(phSrc)) setSrc(phSrc);
      }}
    />
  );
}
