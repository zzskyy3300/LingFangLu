import { usePref } from '../utils/prefs';

/**
 * v2.27 CR-31：天时氛围层（L1 层）。
 * 纯 CSS，不读图 —— ui_weather_01~12 是 v2.26 CR-28 的图标（按月份下标命名），
 * 与本层无关；assetNames.ts 里也还没有 weatherIconName，别提前引用。
 *
 * 天时以 months.json 的实际取值为准：12 个中文全名，不是短键。
 * 不按月份下标映射 —— 数据顺序将来可能调整，按名字映射才稳。
 */
const KIND: Record<string, 'rain' | 'snow' | 'frost' | 'fog' | 'eclipse' | 'none'> = {
  灵雨如酥: 'rain',
  雷雨洗尘: 'rain',
  玄雪封灵: 'snow',
  寒露凝霜: 'frost',
  岁暮天寒: 'frost',
  地气蒸腾: 'fog',
  灵风拂柳: 'fog',
  月蚀天晦: 'eclipse',
  骄阳灼灵: 'none',
  流火铄金: 'none',
  金风肃灵: 'none',
  天高云阔: 'none',
};

export function WeatherLayer({ weather }: { weather: string }) {
  const motion = usePref('sanxiu_motion');
  const k = KIND[weather] ?? 'none';
  if (k === 'none') return null;
  return (
    <div
      className={`weather-layer w-${k}`}
      aria-hidden="true"
      data-testid="weather-layer"
      data-kind={k}
      data-motion={motion ? 'on' : 'off'}
    />
  );
}
