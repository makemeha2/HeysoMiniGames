import { useEffect, useId, useRef, type JSX, type ReactNode } from 'react';
import { FrameIcon } from './FrameIcon';

/**
 * 게임 규칙 창. 열려 있는 동안만 그린다(부모가 조건부로 렌더).
 * 닫기 버튼과 Esc 모두 dialog의 close 이벤트를 거쳐 onClose로 알린다.
 */
export function RulesDialog({
  name,
  rulesHelp,
  picture,
  onClose,
}: {
  name: string;
  rulesHelp: string;
  picture?: ReactNode;
  onClose: () => void;
}): JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const paragraphs = rulesHelp
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <dialog ref={ref} className="frame-dialog frame-rules" aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId} className="frame-dialog__title">
        {name} 규칙
      </h2>
      <div className="frame-rules__body">
        {paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      {picture && <div className="frame-rules__picture">{picture}</div>}
      <p className="frame-rules__keys">
        단축키: <kbd>Ctrl</kbd>+<kbd>Z</kbd> 되돌리기 · <kbd>Esc</kbd> 홈으로 · <kbd>F1</kbd> 규칙
      </p>
      <div className="frame-dialog__actions">
        <button type="button" className="frame-btn frame-btn--primary" autoFocus onClick={() => ref.current?.close()}>
          <FrameIcon name="check" />
          <span>닫기</span>
        </button>
      </div>
    </dialog>
  );
}
