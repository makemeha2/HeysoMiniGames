import { useState, type CSSProperties, type JSX, type ReactNode } from 'react';
import { PigFace } from '../../art/PigFace';
import type { PlayerIndex } from '../../core/types';
import type { CountStep } from './counting';
import { PIG_NAMES, VARIANTS, WALK_MS } from './look';
import { Piglet } from './Piglet';
import { CELLS, colOf, DIRS, edgeOf, rowOf, SIZE, type Edge, type Region, type WallGoState } from './rules';

const WALL_NAMES = { up: '위', right: '오른쪽', down: '아래', left: '왼쪽' } as const;
const pct = (cells: number) => `${(cells / SIZE) * 100}%`;

// 길에서 마지막으로 옆으로 간 쪽(왼쪽이면 -1, 오른쪽이면 1). 위아래로만 갔으면 0
function lastTurnSide(path: number[]): number {
  let side = 0;
  for (let i = 1; i < path.length; i++) side = Math.sign(colOf(path[i]) - colOf(path[i - 1])) || side;
  return side;
}

// 벽 자리의 한가운데(칸 단위)
function edgeCenter(e: Edge): { x: number; y: number; vertical: boolean } {
  const cell = e % CELLS;
  return e < CELLS
    ? { x: colOf(cell) + 1, y: rowOf(cell) + 0.5, vertical: true }
    : { x: colOf(cell) + 0.5, y: rowOf(cell) + 1, vertical: false };
}

function Wall({ edge, color, className = '' }: { edge: Edge; color: string; className?: string }): JSX.Element {
  const { x, y, vertical } = edgeCenter(edge);
  return (
    <span
      className={`wallgo-wall wallgo-wall--${vertical ? 'v' : 'h'} ${className}`}
      style={{ left: pct(x), top: pct(y), '--wall': color } as CSSProperties}
    />
  );
}

/**
 * 7×7 벽바둑판. 칸은 버튼이고, 그 위에 돼지와 벽을 겹쳐 그린다(겹친 그림은 누를 수 없다).
 * 걷기와 벽 떨어지기는 방금 둔 수에서만 보여 준다. 되돌리기·새 판·이어서 하기에서는 움직이지 않는다.
 */
export function Board({
  state,
  lastMoveIndex,
  names,
  colors,
  regions,
  selected,
  targets,
  breakable,
  broken,
  counted,
  winner,
  blocked,
  onCell,
  onBreak,
  children,
}: {
  state: WallGoState;
  lastMoveIndex: number;
  names: readonly [string, string];
  colors: readonly [string, string];
  regions: Region[]; // 다 나뉜 땅을 옅게 칠한다
  selected: number | null;
  targets: ReadonlySet<number>; // 갈 수 있는 칸(배치할 때는 비운다)
  breakable: readonly Edge[]; // 부술 벽을 고르는 중이면 그 후보
  broken: Edge | null; // 이번 차례에 부수기로 한 벽
  counted: readonly CountStep[];
  winner: PlayerIndex | null; // 다 센 뒤 이긴 사람
  blocked: boolean; // 끝난 판
  onCell: (cell: number) => void;
  onBreak: (edge: Edge) => void;
  children?: ReactNode; // 벽 고르는 창
}): JSX.Element {
  const [seenIndex, setSeenIndex] = useState(lastMoveIndex);
  const [animate, setAnimate] = useState(false);
  // 돼지('사람-번호')가 왼쪽을 보는지. 다시 움직일 때까지 보던 쪽을 본다. 처음에는 갈색 돼지만 왼쪽을 본다
  const [facingLeft, setFacingLeft] = useState<Readonly<Record<string, boolean>>>({});
  if (seenIndex !== lastMoveIndex) {
    const forward = lastMoveIndex > seenIndex;
    setSeenIndex(lastMoveIndex);
    setAnimate(forward);
    const path = state.last?.path ?? [];
    const to = path.at(-1);
    const side = lastTurnSide(path);
    if (forward && to !== undefined && side !== 0) {
      const owner = state.pigs[0].includes(to) ? 0 : 1;
      const key = `${owner}-${state.pigs[owner].indexOf(to)}`;
      setFacingLeft({ ...facingLeft, [key]: side < 0 });
    }
  }

  const last = animate ? state.last : null;
  const steps = last ? last.path.length - 1 : 0;
  const territory = new Map<number, PlayerIndex>();
  for (const r of regions) if (r.owner !== null) for (const c of r.cells) territory.set(c, r.owner);
  const countedCells = new Map(counted.map((c) => [c.cell, c]));

  return (
    <div className="wallgo-board">
      <div
        className="wallgo-board__inner"
        style={{ '--walk': `${WALK_MS}ms`, '--walk-total': `${steps * WALK_MS}ms` } as CSSProperties}
      >
        <div className="wallgo-cells" role="group" aria-label="벽바둑판">
          {Array.from({ length: CELLS }, (_, cell) => {
            const owner = state.pigs[0].includes(cell) ? 0 : state.pigs[1].includes(cell) ? 1 : null;
            const target = targets.has(cell);
            const land = territory.get(cell);
            const walls = DIRS.filter((d) => {
              const e = edgeOf(cell, d);
              return e !== null && state.walls[e] !== null;
            });
            let label = `${rowOf(cell) + 1}행 ${colOf(cell) + 1}열`;
            if (owner !== null) label += `, ${names[owner]}의 ${PIG_NAMES[owner]}`;
            if (walls.length > 0) label += `, 벽 ${walls.map((d) => WALL_NAMES[d]).join(' ')}`;
            if (cell === selected) label += ', 골랐어요';
            if (target) label += ', 갈 수 있어요';
            if (land !== undefined) label += `, ${names[land]} 땅`;
            const classes = ['wallgo-cell'];
            if (land !== undefined) classes.push(`wallgo-cell--land${land}`);
            if (target) classes.push('wallgo-cell--target');
            if (cell === selected) classes.push('wallgo-cell--selected');
            if (!blocked && owner === state.turn) classes.push('wallgo-cell--mine');
            return (
              <button
                key={cell}
                type="button"
                className={classes.join(' ')}
                aria-label={label}
                aria-disabled={blocked ? 'true' : undefined}
                onClick={() => {
                  if (!blocked) onCell(cell);
                }}
              >
                {target && cell !== selected && <span className="wallgo-cell__dot" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div className="wallgo-layer" aria-hidden="true">
          {state.pigs.flatMap((cells, p) =>
            cells.map((cell, i) => {
              const path = last && last.path.at(-1) === cell ? last.path : [cell];
              const classes = ['wallgo-pig'];
              if (path.length > 1) classes.push(`wallgo-pig--walk${path.length - 1}`);
              else if (last && last.wall === null && last.path[0] === cell) classes.push('wallgo-pig--new');
              if (cell === selected) classes.push('wallgo-pig--selected');
              if (facingLeft[`${p}-${i}`] ?? p === 1) classes.push('wallgo-pig--left');
              const spots = Object.fromEntries(
                path.flatMap((c, n) => [
                  [`--x${n}`, `${colOf(c) * 100}%`],
                  [`--y${n}`, `${rowOf(c) * 100}%`],
                ]),
              );
              return (
                <span
                  key={`${p}-${i}`}
                  className={classes.join(' ')}
                  style={{ transform: `translate(${colOf(cell) * 100}%, ${rowOf(cell) * 100}%)`, ...spots } as CSSProperties}
                >
                  <span className="wallgo-pig__body">
                    <Piglet variant={VARIANTS[p]} />
                  </span>
                </span>
              );
            }),
          )}

          {[...countedCells.values()].map(({ cell, owner, nth }) => (
            <span
              key={`count-${cell}`}
              className={`wallgo-count wallgo-count--${owner}`}
              style={{ left: pct(colOf(cell)), top: pct(rowOf(cell)) }}
            >
              <PigFace variant={VARIANTS[owner]} expression={winner === owner ? 'joy' : 'normal'} size={60} />
              <span className="wallgo-count__number">{nth}</span>
            </span>
          ))}

          {state.walls.map(
            (w, e) =>
              w !== null && (
                <Wall
                  key={`wall-${e}`}
                  edge={e}
                  color={colors[w]}
                  className={[
                    e === state.last?.wall ? 'wallgo-wall--last' : '',
                    e === last?.wall ? 'wallgo-wall--drop' : '',
                    e === broken ? 'wallgo-wall--cracked' : '',
                  ].join(' ')}
                />
              ),
          )}
          {/* 방금 부순 벽이 부서지는 모습 */}
          {last && last.broken !== null && last.broken !== last.wall && (
            <Wall key={`crumble-${lastMoveIndex}`} edge={last.broken} color="#9b8a7c" className="wallgo-wall--crumble" />
          )}
        </div>

        {breakable.length > 0 && (
          <div className="wallgo-layer">
            {breakable.map((e) => {
              const { x, y, vertical } = edgeCenter(e);
              const cell = e % CELLS;
              return (
                <button
                  key={e}
                  type="button"
                  className="wallgo-hammer"
                  style={{ left: pct(x), top: pct(y) }}
                  aria-label={`${rowOf(cell) + 1}행 ${colOf(cell) + 1}열 ${vertical ? '오른쪽' : '아래쪽'} 벽 부수기`}
                  onClick={() => onBreak(e)}
                >
                  <HammerIcon />
                </button>
              );
            })}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export function HammerIcon(): JSX.Element {
  return (
    <svg className="wallgo-hammer__icon" viewBox="0 0 24 24" aria-hidden="true">
      <g transform="rotate(-40 12 12)">
        <rect x={10.4} y={8} width={3.2} height={14} rx={1.4} fill="#B98156" stroke="#5a3e4b" strokeWidth={1} />
        <rect x={4.5} y={2.5} width={15} height={7} rx={2} fill="#9FB0BC" stroke="#5a3e4b" strokeWidth={1.2} />
      </g>
    </svg>
  );
}
