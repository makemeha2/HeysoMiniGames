import { useEffect, useLayoutEffect, useRef, type JSX } from 'react';
import type { PlayerIndex } from '../../core/types';
import { ChessPiece } from './ChessPiece';
import { PIECE_NAMES } from './look';
import type { Promotion } from './rules';

const CHOICES: readonly Promotion[] = ['q', 'r', 'b', 'n'];

/** 끝줄에 닿은 폰이 무엇으로 변할지 고르는 창. Esc나 바깥을 누르면 수를 두지 않고 닫는다. */
export function PromotionPopup({
  owner,
  onPick,
  onCancel,
}: {
  owner: PlayerIndex;
  onPick: (p: Promotion) => void;
  onCancel: () => void;
}): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const cancel = useRef(onCancel);
  useLayoutEffect(() => {
    cancel.current = onCancel;
  });

  useEffect(() => {
    // 바로 스페이스로 고를 수 있게 퀸에 초점을 두고, 닫히면 있던 칸으로 돌려준다
    const before = document.activeElement;
    ref.current?.querySelector<HTMLButtonElement>('.chess-popup__choice')?.focus({ preventScroll: true });
    // 틀의 Esc(홈으로)보다 먼저 받아서 이 창만 닫는다
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      cancel.current();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div className="chess-popup-layer" onClick={onCancel}>
      <div
        ref={ref}
        className="chess-popup"
        role="dialog"
        aria-label="폰이 변할 말 고르기"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (step === 0) return;
          e.preventDefault();
          const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('.chess-popup__choice')];
          const now = buttons.findIndex((b) => b === document.activeElement);
          buttons[now < 0 ? 0 : (now + step + buttons.length) % buttons.length].focus();
        }}
      >
        <p className="chess-popup__title">끝까지 왔어요! 무엇으로 변할까요?</p>
        <div className="chess-popup__choices">
          {CHOICES.map((p) => (
            <button key={p} type="button" className="chess-popup__choice" onClick={() => onPick(p)}>
              <ChessPiece type={p} owner={owner} />
              <span>{PIECE_NAMES[p]}</span>
            </button>
          ))}
        </div>
        <button type="button" className="frame-btn" onClick={onCancel}>
          취소
        </button>
      </div>
    </div>
  );
}
