import type { CSSProperties, JSX, Ref } from 'react';
import { PigFace } from '../../art/PigFace';
import { SIZE, type GomokuState } from './rules';
import './board.css';

const NAMES = ['검은 돼지', '핑크 돼지'] as const;
const VARIANTS = ['black', 'pink'] as const;
// 화점: 판 위의 작은 점(눈금 자리를 쉽게 찾게)
const STAR_POINTS = [
  [3, 3],
  [3, 11],
  [7, 7],
  [11, 3],
  [11, 11],
] as const;

function GridLines(): JSX.Element {
  const lines = Array.from({ length: SIZE }, (_, i) => i + 0.5);
  const end = SIZE - 0.5;
  return (
    <svg className="gomoku-board__lines" viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
      {lines.map((p) => (
        <g key={p}>
          <line x1={0.5} y1={p} x2={end} y2={p} />
          <line x1={p} y1={0.5} x2={p} y2={end} />
        </g>
      ))}
      {STAR_POINTS.map(([r, c]) => (
        <circle key={`${r}-${c}`} cx={c + 0.5} cy={r + 0.5} r={0.11} />
      ))}
    </svg>
  );
}

function Heart(): JSX.Element {
  return (
    <svg className="gomoku-cell__heart" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 21 C5 15.5 2 12.3 2 8.4 C2 5.4 4.4 3 7.3 3 C9.2 3 10.9 4 12 5.6 C13.1 4 14.8 3 16.7 3 C19.6 3 22 5.4 22 8.4 C22 12.3 19 15.5 12 21 Z" />
    </svg>
  );
}

/**
 * 돌 색을 감추는 정도(일색오목).
 * - hidden: 모든 돌이 하늘 돼지다. 누구 돌인지는 화면에도 접근성 이름에도 남기지 않는다.
 * - revealing: `delay`(ms) 뒤에 한 마리씩 뒤집혀 제 색을 드러낸다.
 */
export type Cover = { kind: 'hidden' } | { kind: 'revealing'; delay: (idx: number) => number };

/**
 * 15×15 오목판. 칸 하나가 교차점 하나이고, 저마다 버튼이다.
 * 돌이 있는 칸과 끝난 판의 칸은 aria-disabled로 막는다.
 */
export function Board({
  state,
  winLine,
  over,
  cover,
  boardRef,
  pending = null,
  pendingVariant,
  onPlay,
}: {
  state: GomokuState;
  winLine: readonly number[] | null;
  over: boolean;
  cover?: Cover; // 없으면 돌 색을 그대로 보여 준다
  boardRef?: Ref<HTMLDivElement>;
  pending?: number | null; // 고르기만 하고 아직 놓지 않은 자리(두 번에 놓기)
  pendingVariant?: 'black' | 'pink' | 'sky'; // 그 자리에 흐리게 보일 돼지
  onPlay: (idx: number) => void;
}): JSX.Element {
  const win = new Set(winLine ?? []);
  return (
    <div className="gomoku">
      <div className="gomoku-board" ref={boardRef}>
        <GridLines />
        <div className="gomoku-board__cells" role="group" aria-label="오목판">
          {state.board.map((cell, idx) => {
            const row = Math.floor(idx / SIZE) + 1;
            const col = (idx % SIZE) + 1;
            const blocked = over || cell !== null;
            const hidden = cover?.kind === 'hidden';
            const label = `${row}행 ${col}열${cell === null ? (idx === pending ? ', 고른 자리' : '') : `, ${hidden ? '하늘 돼지' : NAMES[cell]}`}`;
            const classes = ['gomoku-cell'];
            if (win.has(idx)) classes.push('gomoku-cell--win');
            return (
              <button
                key={idx}
                type="button"
                className={classes.join(' ')}
                aria-label={label}
                aria-disabled={blocked ? 'true' : undefined}
                onClick={() => {
                  if (!blocked) onPlay(idx);
                }}
              >
                {cell !== null && (
                  <span
                    className={`gomoku-cell__stone${cover?.kind === 'revealing' ? ' gomoku-cell__stone--revealing' : ''}`}
                    style={
                      cover?.kind === 'revealing'
                        ? ({ '--reveal-delay': `${cover.delay(idx)}ms` } as CSSProperties)
                        : undefined
                    }
                    aria-hidden="true"
                  >
                    <PigFace
                      variant={hidden ? 'sky' : VARIANTS[cell]}
                      expression={win.has(idx) ? 'joy' : 'normal'}
                      size={40}
                    />
                    {cover?.kind === 'revealing' && (
                      <span className="gomoku-cell__cover">
                        <PigFace variant="sky" size={40} />
                      </span>
                    )}
                  </span>
                )}
                {idx === pending && cell === null && (
                  <span className="gomoku-cell__pending" aria-hidden="true">
                    <PigFace variant={pendingVariant ?? 'sky'} size={40} />
                  </span>
                )}
                {idx === state.last && <Heart />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
