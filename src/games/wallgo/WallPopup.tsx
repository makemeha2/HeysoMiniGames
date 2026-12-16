import { useEffect, useLayoutEffect, useRef, type CSSProperties, type JSX } from 'react';
import { Piglet, type PigletVariant } from './Piglet';
import { colOf, DIRS, edgeOf, rowOf, SIZE, type Dir, type Edge, type WallGoState } from './rules';

const DIR_NAMES: Record<Dir, string> = { up: '위쪽', right: '오른쪽', down: '아래쪽', left: '왼쪽' };
const ARROWS: Record<string, Dir> = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left' };

// 창 크기(칸 단위). 구석 칸에서도 판 밖으로 나가지 않게 자리를 맞춘다
const WIDTH = 3;
const HEIGHT = 3.7;
const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);

/**
 * 도착할 칸을 크게 확대해 벽을 세울 면을 고르는 창.
 * 돼지와 벽은 아직 정해지지 않았다는 뜻으로 반투명하고, 마우스나 초점이 간 벽만 또렷해진다.
 */
export function WallPopup({
  state,
  cell,
  broken,
  variant,
  colors,
  onPick,
  onCancel,
}: {
  state: WallGoState;
  cell: number;
  broken: Edge | null; // 이번에 부수는 벽(그 자리는 비어 있는 것으로 본다)
  variant: PigletVariant;
  colors: readonly [string, string];
  onPick: (dir: Dir) => void;
  onCancel: () => void;
}): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const cancel = useRef(onCancel);
  useLayoutEffect(() => {
    cancel.current = onCancel;
  });

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    // 틀의 Esc(홈으로)보다 먼저 받아서 이 창만 닫는다
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      cancel.current();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  const left = clamp(colOf(cell) + 0.5 - WIDTH / 2, SIZE - WIDTH);
  const top = clamp(rowOf(cell) + 0.5 - WIDTH / 2, SIZE - HEIGHT);

  return (
    <div className="wallgo-popup-layer" onClick={onCancel}>
      <div
        ref={ref}
        className="wallgo-popup"
        role="dialog"
        aria-label="벽을 세울 곳 고르기"
        tabIndex={-1}
        style={
          {
            left: `${(left / SIZE) * 100}%`,
            top: `${(top / SIZE) * 100}%`,
            width: `${(WIDTH / SIZE) * 100}%`,
            height: `${(HEIGHT / SIZE) * 100}%`,
            '--wall': colors[state.turn],
          } as CSSProperties
        }
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          const dir = ARROWS[e.key];
          if (!dir) return;
          e.preventDefault();
          ref.current?.querySelector<HTMLButtonElement>(`.wallgo-side--${dir}`)?.focus();
        }}
      >
        <div className="wallgo-popup__cell">
          <span className="wallgo-popup__pig">
            <Piglet variant={variant} />
          </span>
          {DIRS.map((dir) => {
            const edge = edgeOf(cell, dir);
            const owner = edge === null || edge === broken ? null : state.walls[edge];
            if (edge === null || owner !== null) {
              // 판 가장자리이거나 이미 벽이 있는 면
              return (
                <span
                  key={dir}
                  className={`wallgo-blocked wallgo-blocked--${dir}${edge === null ? ' wallgo-blocked--border' : ''}`}
                  style={owner === null ? undefined : { background: colors[owner] }}
                  aria-hidden="true"
                />
              );
            }
            return (
              <button
                key={dir}
                type="button"
                className={`wallgo-side wallgo-side--${dir}`}
                aria-label={`${DIR_NAMES[dir]}에 벽 세우기`}
                onClick={() => onPick(dir)}
              >
                <span className="wallgo-side__wall" />
              </button>
            );
          })}
        </div>
        <button type="button" className="wallgo-popup__cancel" onClick={onCancel}>
          취소
        </button>
      </div>
    </div>
  );
}
