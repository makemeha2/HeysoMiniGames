import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX, type ReactNode } from 'react';
import type { PlayerIndex } from '../../core/types';
import { ChessPiece, type Mood } from './ChessPiece';
import { PIECE_NAMES, SIDE_NAMES } from './look';
import { turnOf, type ChessState, type Piece, type Square, type Target } from './rules';

const FILES = 'abcdefgh';

// 화면의 왼쪽 위부터 칸을 늘어놓는 방법. 보통은 분홍이 아래, 뒤집으면 갈색이 아래에 있다
function createView(files: string, ranks: string) {
  return {
    cells: [...ranks].flatMap((rank) => [...files].map((file) => (file + rank) as Square)),
    colOf: (s: Square) => files.indexOf(s[0]),
    rowOf: (s: Square) => ranks.indexOf(s[1]),
    // 판 밖으로는 나가지 않는다
    stepFrom(s: Square, [dx, dy]: readonly [number, number]): Square {
      const clamp = (v: number) => Math.min(Math.max(v, 0), 7);
      return (files[clamp(files.indexOf(s[0]) + dx)] + ranks[clamp(ranks.indexOf(s[1]) + dy)]) as Square;
    },
  };
}
type View = ReturnType<typeof createView>;
const PINK_VIEW = createView(FILES, '87654321');
const BROWN_VIEW = createView('hgfedcba', '12345678');

const ARROW_STEPS: Record<string, readonly [number, number]> = {
  ArrowUp: [0, -1],
  ArrowRight: [1, 0],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
};

// 방금 움직인 말의 도착 칸 → 떠난 칸. 캐슬링이면 룩도 함께 움직인다
function slidesOf(last: ChessState['last'], pieces: ReadonlyMap<Square, Piece>): Map<Square, Square> {
  const slides = new Map<Square, Square>();
  if (!last) return slides;
  slides.set(last.to, last.from);
  const step = FILES.indexOf(last.to[0]) - FILES.indexOf(last.from[0]);
  if (pieces.get(last.to)?.type === 'k' && Math.abs(step) === 2) {
    const rank = last.to[1];
    if (step > 0) slides.set(`f${rank}` as Square, `h${rank}` as Square);
    else slides.set(`d${rank}` as Square, `a${rank}` as Square);
  }
  return slides;
}

function Arrow({ from, to, view: { colOf, rowOf } }: { from: Square; to: Square; view: View }) {
  const [x1, y1, x2, y2] = [colOf(from) + 0.5, rowOf(from) + 0.5, colOf(to) + 0.5, rowOf(to) + 0.5];
  const length = Math.hypot(x2 - x1, y2 - y1);
  const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length];
  // 말 얼굴을 가리지 않게 칸 가장자리 가까이에서 멈춘다
  const [tipX, tipY] = [x2 - ux * 0.38, y2 - uy * 0.38];
  const [baseX, baseY] = [tipX - ux * 0.26, tipY - uy * 0.26];
  return (
    <g className="chess-arrow" data-from={from} data-to={to}>
      <path d={`M${x1 + ux * 0.3} ${y1 + uy * 0.3} L${baseX} ${baseY}`} />
      <polygon
        points={`${tipX},${tipY} ${baseX - uy * 0.17},${baseY + ux * 0.17} ${baseX + uy * 0.17},${baseY - ux * 0.17}`}
      />
    </g>
  );
}

/** 8×8 체스판. 칸마다 버튼이고, 화살표로 칸을 옮겨 다니며 스페이스로 누른다. 도움 표시를 끈 옵션은 부모가 빈 값을 넘기고, 이름(aria-label)에도 드러나지 않는다. */
export function Board({
  state,
  pieces,
  lastMoveIndex,
  selected,
  targets,
  scared,
  attackers,
  arrows,
  winner,
  blocked,
  flipped = false,
  onCell,
  children,
}: {
  state: ChessState;
  pieces: ReadonlyMap<Square, Piece>;
  lastMoveIndex: number;
  selected: Square | null;
  targets: ReadonlyMap<Square, Target>; // 표시할 칸
  scared: ReadonlySet<Square>; // 겁먹은 말
  attackers: ReadonlySet<Square>; // 주황 테두리를 두를 상대 말
  arrows: readonly Square[]; // 고른 말을 노리는 말들
  winner: PlayerIndex | null;
  blocked: boolean;
  flipped?: boolean; // 갈색이 아래에 오게 뒤집는다
  onCell: (s: Square) => void;
  children?: ReactNode; // 판 위에 뜨는 창
}): JSX.Element {
  const view = flipped ? BROWN_VIEW : PINK_VIEW;
  const { colOf, rowOf } = view;
  const startCursor: Square = flipped ? 'e7' : 'e2';

  // 앞으로 둔 수만 미끄러지듯 움직인다. 되돌리기·새 판·이어서 하기에서는 바로 놓인다(렌더 중 조정)
  const [seenIndex, setSeenIndex] = useState(lastMoveIndex);
  const [animate, setAnimate] = useState(false);
  // 키보드로 고르는 칸. 마지막으로 누른 칸에서 이어지므로, 말을 옮기면 그 말을 따라간다
  const [cursor, setCursor] = useState<Square>(state.last?.to ?? startCursor);
  const [seenLast, setSeenLast] = useState(state.last);
  const [ownMove, setOwnMove] = useState(state.last); // 아래쪽에 앉은 사람이 둔 마지막 수
  if (seenIndex !== lastMoveIndex) {
    setSeenIndex(lastMoveIndex);
    setSeenLast(state.last);
    if (lastMoveIndex > seenIndex && turnOf(state) === (flipped ? 0 : 1)) setOwnMove(state.last);
    // 되돌리면 말이 돌아간 칸으로(컴퓨터의 수와 함께 되돌리면 내 말 쪽으로), 새 판이면 처음 칸으로
    if (lastMoveIndex === seenIndex - 1 && seenLast) setCursor(seenLast.from);
    else if (lastMoveIndex === seenIndex - 2 && ownMove?.to === cursor) setCursor(ownMove.from);
    else if (lastMoveIndex === 0) setCursor(startCursor);
    setAnimate(lastMoveIndex > seenIndex);
  }
  const slides = animate ? slidesOf(state.last, pieces) : new Map<Square, Square>();

  const cells = useRef<HTMLDivElement>(null);
  const cellOf = (square: Square) => cells.current?.querySelector<HTMLButtonElement>(`[data-square="${square}"]`);

  // 되돌리기 등으로 칸이 바뀌었을 때, 초점이 판 안에 있었다면 함께 옮긴다
  useLayoutEffect(() => {
    const active = document.activeElement;
    const cell = cellOf(cursor);
    if (cell && active !== cell && cells.current?.contains(active)) cell.focus({ preventScroll: true });
  }, [cursor]);

  // 초점이 판 밖(상단바 등)에 있어도 화살표를 누르면 판으로 들어온다. 창이 떠 있으면 창이 받는다
  useEffect(() => {
    if (blocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      if (document.querySelector('dialog[open], [role="dialog"]')) return;
      const step = ARROW_STEPS[e.key];
      if (step) {
        e.preventDefault();
        const next = view.stepFrom(cursor, step);
        setCursor(next);
        cellOf(next)?.focus({ preventScroll: true });
      } else if (e.key === ' ' && document.activeElement === document.body) {
        // 초점이 아무 데도 없을 때만 대신 누른다. 칸에 초점이 있으면 버튼이 스스로 눌린다
        e.preventDefault();
        if (e.repeat) return;
        cellOf(cursor)?.focus({ preventScroll: true });
        cellOf(cursor)?.click();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cursor, blocked, view]);

  return (
    <div className="chess-board">
      <div className="chess-board__inner">
        <div ref={cells} className="chess-cells" role="group" aria-label="체스판">
          {view.cells.map((square) => {
            const piece = pieces.get(square);
            const target = targets.get(square);
            const isScared = scared.has(square);
            const row = rowOf(square);
            const col = colOf(square);
            const labels: string[] = [square];
            if (piece) labels.push(`${SIDE_NAMES[piece.owner]} ${PIECE_NAMES[piece.type]}`);
            if (isScared) labels.push('위험해요');
            if (attackers.has(square)) labels.push('노리고 있어요');
            if (target) labels.push(target.capture ? '잡을 수 있어요' : '갈 수 있어요');
            const classes = ['chess-cell', (row + col) % 2 === 1 ? 'chess-cell--dark' : 'chess-cell--light'];
            if (state.last && (state.last.from === square || state.last.to === square)) classes.push('chess-cell--last');
            if (selected === square) classes.push('chess-cell--selected');
            if (attackers.has(square)) classes.push('chess-cell--attacker');
            const from = slides.get(square);
            if (from) classes.push('chess-cell--moving');
            const mood: Mood = isScared ? 'scared' : piece && piece.owner === winner ? 'joy' : 'normal';
            return (
              <button
                key={square}
                type="button"
                className={classes.join(' ')}
                data-square={square}
                tabIndex={square === cursor ? 0 : -1}
                aria-label={labels.join(', ')}
                aria-pressed={selected === square ? 'true' : undefined}
                aria-disabled={blocked ? 'true' : undefined}
                onFocus={() => setCursor(square)}
                onClick={() => {
                  setCursor(square);
                  if (!blocked) onCell(square);
                }}
              >
                {col === 0 && <span className="chess-cell__rank">{square[1]}</span>}
                {row === 7 && <span className="chess-cell__file">{square[0]}</span>}
                {piece && (
                  <span
                    key={from ? `move-${lastMoveIndex}` : 'still'}
                    className={`chess-cell__piece${from ? ' chess-cell__piece--slide' : ''}`}
                    style={
                      from
                        ? ({ '--dx': `${(colOf(from) - col) * 100}%`, '--dy': `${(rowOf(from) - row) * 100}%` } as CSSProperties)
                        : undefined
                    }
                  >
                    <ChessPiece type={piece.type} owner={piece.owner} mood={mood} />
                  </span>
                )}
                {target && <span className={target.capture ? 'chess-cell__capture' : 'chess-cell__dot'} />}
              </button>
            );
          })}
        </div>
        {selected && arrows.length > 0 && (
          <svg className="chess-arrows" viewBox="0 0 8 8" aria-hidden="true">
            {arrows.map((from) => (
              <Arrow key={from} from={from} to={selected} view={view} />
            ))}
          </svg>
        )}
        {children}
      </div>
    </div>
  );
}
