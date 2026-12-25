import { useLayoutEffect, useState, type JSX } from 'react';
import { useLayout } from '../../core/layout';
import { FrameIcon } from '../../shell/FrameIcon';
import { SIZE } from './rules';

const SMALL_CELL = 32; // 이보다 작은 칸은 손가락으로 정확히 누르기 어렵다

/**
 * 칸이 작은 화면에서 두 번에 놓기: 칸을 누르면 자리만 고르고, '여기 놓기'를 눌러야 놓는다.
 * 칸이 넉넉하거나 데스크톱 배치면 누르는 대로 바로 놓는다.
 */
export function useTwoStep({
  state,
  over,
  onPlay,
}: {
  state: unknown; // 바뀌면(두기, 되돌리기, 새 판) 고른 자리를 비운다
  over: boolean;
  onPlay: (idx: number) => void;
}): {
  boardRef: (el: HTMLElement | null) => void;
  pending: number | null;
  tap: (idx: number) => void;
  action: JSX.Element | null;
} {
  const { mode } = useLayout();
  const [board, setBoard] = useState<HTMLElement | null>(null);
  const [smallCells, setSmallCells] = useState(false);
  // 그리기 전에 재야 판이 뜨자마자 누른 첫 수도 두 번에 놓인다
  useLayoutEffect(() => {
    if (!board || typeof ResizeObserver === 'undefined') return;
    const measure = () => setSmallCells(board.getBoundingClientRect().width / SIZE < SMALL_CELL);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(board);
    return () => observer.disconnect();
  }, [board]);
  const active = mode !== 'desktop' && smallCells && !over;

  const [picked, setPicked] = useState<number | null>(null);
  const [pickedOn, setPickedOn] = useState({ state, active });
  if (pickedOn.state !== state || pickedOn.active !== active) {
    setPickedOn({ state, active });
    setPicked(null);
  }

  return {
    boardRef: setBoard,
    pending: active ? picked : null,
    tap: active ? setPicked : onPlay,
    action: active ? (
      <button
        type="button"
        className="frame-btn frame-btn--primary gomoku-place"
        disabled={picked === null}
        onClick={() => {
          if (picked !== null) onPlay(picked);
        }}
      >
        <FrameIcon name="check" />
        <span>여기 놓기</span>
      </button>
    ) : null,
  };
}
