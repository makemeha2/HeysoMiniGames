import { useState, type CSSProperties, type JSX } from 'react';
import type { PigExpression } from '../../art/PigFace';
import type { PlayerIndex } from '../../core/types';
import { Disc } from './Disc';
import { SIZE, type ReversiState } from './rules';

const NAMES = ['검은 돼지', '핑크 돼지'] as const;
const FLIP_STEP_MS = 90; // 둔 칸에서 한 칸 멀어질 때마다 이만큼 늦게 뒤집는다

const moodOf = (color: PlayerIndex, winner: PlayerIndex | null): PigExpression =>
  winner === null ? 'normal' : color === winner ? 'joy' : 'cry';

const distance = (a: number, b: number) =>
  Math.max(Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)), Math.abs((a % SIZE) - (b % SIZE)));

function Heart(): JSX.Element {
  return (
    <svg className="reversi-cell__heart" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 21 C5 15.5 2 12.3 2 8.4 C2 5.4 4.4 3 7.3 3 C9.2 3 10.9 4 12 5.6 C13.1 4 14.8 3 16.7 3 C19.6 3 22 5.4 22 8.4 C22 12.3 19 15.5 12 21 Z" />
    </svg>
  );
}

/**
 * 8×8 리버시판. 칸마다 버튼이다. 돌이 있는 칸과 끝난 판은 aria-disabled로 막는다.
 * 둘 수 없는 빈칸은 막지 않는다: 도움 표시를 끈 사람에게 둘 곳을 알려 주지 않기 위해서다(누르면 onPlay가 무시한다).
 * 원판은 방금 둔 수로 뒤집힌 것만 돈다. 되돌리기·새 판·이어서 하기에서는 돌지 않는다.
 */
export function Board({
  state,
  lastMoveIndex,
  legal,
  showHints,
  over,
  winner,
  onPlay,
}: {
  state: ReversiState;
  lastMoveIndex: number;
  legal: ReadonlySet<number>;
  showHints: boolean;
  over: boolean;
  winner: PlayerIndex | null; // 이긴 색 돼지는 웃고, 진 색 돼지는 운다
  onPlay: (idx: number) => void;
}): JSX.Element {
  // 수가 앞으로 나아갔을 때만 뒤집기를 보여 준다(렌더 중 조정)
  const [seenIndex, setSeenIndex] = useState(lastMoveIndex);
  const [animate, setAnimate] = useState(false);
  if (seenIndex !== lastMoveIndex) {
    setSeenIndex(lastMoveIndex);
    setAnimate(lastMoveIndex > seenIndex);
  }
  const flipped = new Set(state.flipped);
  const turnName = NAMES[state.turn];

  return (
    <div className="reversi-board">
      <div
        className={`reversi-board__cells${animate ? ' reversi-board__cells--animate' : ''}`}
        role="group"
        aria-label="리버시판"
      >
        {state.board.map((cell, idx) => {
          const row = Math.floor(idx / SIZE) + 1;
          const col = (idx % SIZE) + 1;
          const blocked = over || cell !== null;
          const hint = showHints && !over && legal.has(idx);
          let label = `${row}행 ${col}열`;
          if (cell !== null) label += `, ${NAMES[cell]}`;
          else if (hint) label += `, ${turnName}가 둘 수 있어요`;
          const classes = ['reversi-cell'];
          if (hint) classes.push(`reversi-cell--hint`, `reversi-cell--turn${state.turn}`);
          const delay =
            flipped.has(idx) && state.last !== null ? (distance(idx, state.last) - 1) * FLIP_STEP_MS : 0;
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
                <Disc
                  color={cell}
                  expression={moodOf(cell, winner)}
                  style={{ '--flip-delay': `${delay}ms` } as CSSProperties}
                />
              )}
              {hint && <span className="reversi-cell__dot" aria-hidden="true" />}
              {idx === state.last && <Heart />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
