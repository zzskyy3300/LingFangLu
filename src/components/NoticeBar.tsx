import { useEffect, useState } from 'react';
import { usePref } from '../utils/prefs';

/**
 * v2.28：深墨长条通知（方案 A）。
 * 只承载一次性急报，出现位置固定在常驻栏下方、游戏内容上方；
 * 设置页可关（sanxiu_notice），关闭后不再出现，书童气泡仍照常播报。
 */
export function NoticeBar({ text }: { text: string }) {
  const enabled = usePref('sanxiu_notice');
  const [hiddenFor, setHiddenFor] = useState('');
  useEffect(() => { setHiddenFor(''); }, [text]);
  if (!enabled || !text || hiddenFor === text) return null;
  return (
    <div className="notice-bar" data-testid="notice-bar" role="status">
      <span className="notice-seal" aria-hidden="true">示</span>
      <span className="notice-text">{text}</span>
      <button className="notice-close" data-testid="notice-close"
        aria-label="关闭通知" title="关闭通知"
        onClick={() => setHiddenFor(text)}>×</button>
    </div>
  );
}
