import { useEffect, useRef, type JSX } from 'react';
import { FrameIcon, type FrameIconName } from './FrameIcon';

/** 상단바의 버튼 하나. 폰에서는 메뉴 안의 한 줄이 된다. */
export interface FrameAction {
  icon: FrameIconName;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  keys?: string; // aria-keyshortcuts
}

export function FrameActionButton({ icon, label, onClick, disabled, keys }: FrameAction): JSX.Element {
  return (
    <button type="button" className="frame-btn" disabled={disabled} aria-keyshortcuts={keys} onClick={onClick}>
      <FrameIcon name={icon} />
      <span>{label}</span>
    </button>
  );
}

export function FrameMenuButton({ onClick }: { onClick: () => void }): JSX.Element {
  return (
    <button type="button" className="frame-btn frame-menu-btn" aria-label="메뉴" aria-haspopup="dialog" onClick={onClick}>
      <FrameIcon name="menu" size={26} />
    </button>
  );
}

/**
 * 폰의 ☰ 메뉴: 화면 아래에서 올라오는 창. 열려 있는 동안만 그린다.
 * 버튼을 고르면 onClose를 먼저 부른다. 창을 직접 close()하지 않는 까닭은, 늦게 오는 close 이벤트가
 * 방금 연 확인 창까지 닫지 않게 하려는 것이다(창은 부모가 지우면서 사라진다).
 */
export function FrameMenu({ actions, onClose }: { actions: FrameAction[]; onClose: () => void }): JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="frame-menu"
      aria-label="메뉴"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close(); // 바깥을 누르면 닫는다
      }}
    >
      <div className="frame-menu__list">
        {actions.map((a) => (
          <FrameActionButton
            key={a.label}
            {...a}
            onClick={() => {
              onClose();
              a.onClick();
            }}
          />
        ))}
        <FrameActionButton icon="close" label="닫기" onClick={() => ref.current?.close()} />
      </div>
    </dialog>
  );
}
