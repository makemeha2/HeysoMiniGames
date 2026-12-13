import { useEffect, useRef, type JSX } from 'react';
import { FrameIcon } from './FrameIcon';

/** 예/아니요 확인 창. 열려 있는 동안만 그린다. 어느 쪽을 골라도(또는 Esc) close 이벤트로 닫힌다. */
export function ConfirmDialog({
  message,
  yes,
  onYes,
  onClose,
}: {
  message: string;
  yes: string;
  onYes: () => void;
  onClose: () => void;
}): JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog ref={ref} className="frame-dialog" aria-label={message} onClose={onClose}>
      <p className="frame-dialog__message">{message}</p>
      <div className="frame-dialog__actions">
        {/* 실수로 Enter를 눌러도 괜찮도록 '아니요'에 먼저 초점을 둔다 */}
        <button type="button" className="frame-btn" autoFocus onClick={() => ref.current?.close()}>
          <FrameIcon name="close" />
          <span>아니요</span>
        </button>
        <button
          type="button"
          className="frame-btn frame-btn--primary"
          onClick={() => {
            onYes();
            ref.current?.close();
          }}
        >
          <FrameIcon name="check" />
          <span>{yes}</span>
        </button>
      </div>
    </dialog>
  );
}
