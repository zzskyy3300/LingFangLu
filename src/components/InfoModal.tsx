import { useEffect } from 'react';
import { modalArtVar } from '../engine/newAssets';

interface Props {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  /** 测试/巡检用的根 testid，关闭按钮与确认按钮由它派生 */
  testId: string;
  /** v2.48 V48-02：顶部叙事切片文件名；不传则保持 info-modal 紧凑版式（顶部不留白） */
  art?: string;
  /** v2.48 V48-03：自定义底部按钮区；不传则只有默认「确认」按钮 */
  actions?: React.ReactNode;
}

/**
 * v2.38 V38-05：通用「详细说明」弹窗。
 * v2.48 V48-02：有 art 时贴顶部切片（标准 176px 图位）；无 art 时用 info-modal-compact 紧凑版式。
 * v2.48 V48-03：有 actions 时替换默认确认按钮区（药材不足确认框用）。
 * 点遮罩空白处、按 Esc、右上角 × 同样关闭。
 */
export function InfoModal({ title, children, onClose, testId, art, actions }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" data-testid={testId}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal info-modal${art ? '' : ' info-modal-compact'}`}
        data-art="1" data-kind="info"
        style={art ? modalArtVar(art) as React.CSSProperties : undefined}
        role="dialog" aria-modal="true" aria-label={title}>
        <button className="info-modal-close" data-testid={`${testId}-close`}
          onClick={onClose} aria-label="关闭" title="关闭">×</button>
        <h2>{title}</h2>
        <div className="info-modal-body">{children}</div>
        <div className="actions">
          {actions ?? <button data-testid={`${testId}-ok`} onClick={onClose}>确认</button>}
        </div>
      </div>
    </div>
  );
}
