import { useEffect } from 'react';

interface Props {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  /** 测试/巡检用的根 testid，关闭按钮与确认按钮由它派生 */
  testId: string;
}

/**
 * v2.38 V38-05：通用「详细说明」弹窗。
 * 页面上那些长段解释文字（托管规则、动效说明、炼丹规则）不再常驻占版面，
 * 改为标题旁一个「详细说明」按钮，点开在弹窗里看，确认或右上角 × 关闭。
 * 点遮罩空白处、按 Esc 同样关闭。
 */
export function InfoModal({ title, children, onClose, testId }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" data-testid={testId}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal info-modal" data-art="1" data-kind="info"
        role="dialog" aria-modal="true" aria-label={title}>
        <button className="info-modal-close" data-testid={`${testId}-close`}
          onClick={onClose} aria-label="关闭" title="关闭">×</button>
        <h2>{title}</h2>
        <div className="info-modal-body">{children}</div>
        <div className="actions">
          <button data-testid={`${testId}-ok`} onClick={onClose}>确认</button>
        </div>
      </div>
    </div>
  );
}
