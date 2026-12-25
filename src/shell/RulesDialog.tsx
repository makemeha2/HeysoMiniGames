import { useEffect, useId, useRef, type JSX, type ReactNode } from 'react';
import { useLayout } from '../core/layout';
import { FrameIcon } from './FrameIcon';

/**
 * 게임 규칙 창. 열려 있는 동안만 그린다(부모가 조건부로 렌더).
 * 닫기 버튼과 Esc 모두 dialog의 close 이벤트를 거쳐 onClose로 알린다.
 */
export function RulesDialog({
  name,
  rulesHelp,
  keysHelp,
  picture,
  canUndo = true,
  onClose,
}: {
  name: string;
  rulesHelp: string;
  keysHelp?: string;
  picture?: ReactNode;
  canUndo?: boolean; // 되돌리기가 없는 게임이면 단축키 안내에서 뺀다
  onClose: () => void;
}): JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { mode } = useLayout();

  useEffect(() => {
    const d = ref.current;
    if (!d || d.open) return;
    d.showModal();
    d.scrollTop = 0; // 맨 아래 '닫기'에 초점이 가면서 내려간 긴 글을 처음부터 보여 준다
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
        {keysHelp && mode === 'desktop' && <p>{keysHelp}</p>}
      </div>
      {picture && <div className="frame-rules__picture">{picture}</div>}
      {mode === 'desktop' && (
        <p className="frame-rules__keys">
          단축키:{' '}
          {canUndo && (
            <>
              <kbd>Ctrl</kbd>+<kbd>Z</kbd> 되돌리기 ·{' '}
            </>
          )}
          <kbd>Esc</kbd> 홈으로 · <kbd>F1</kbd> 규칙
        </p>
      )}
      <div className="frame-dialog__actions">
        <button type="button" className="frame-btn frame-btn--primary" autoFocus onClick={() => ref.current?.close()}>
          <FrameIcon name="check" />
          <span>닫기</span>
        </button>
      </div>
    </dialog>
  );
}
