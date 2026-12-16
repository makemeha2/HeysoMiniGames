import type { Outcome, PlayerIndex, TurnBasedRules } from '../../core/types';

export const SIZE = 7;
export const CELLS = SIZE * SIZE;
/** 벽 자리 번호. 0~48 = 그 칸의 오른쪽 면, 49~97 = 그 칸의 아래쪽 면. 판 가장자리는 벽 자리가 아니다. */
export type Edge = number;
export const EDGES = CELLS * 2;

export const DIRS = ['up', 'right', 'down', 'left'] as const;
export type Dir = (typeof DIRS)[number];
export type PigCount = 2 | 4;

/** 한 차례에 한 일(걷는 모습과 새 벽을 보여 주는 데 쓴다) */
export interface LastTurn {
  path: number[]; // 출발 칸부터 도착 칸까지(1~3칸). 배치면 놓은 칸 하나
  wall: Edge | null; // 배치면 null
  broken: Edge | null;
}

export interface WallGoState {
  pigs: [number[], number[]]; // 사람마다 돼지가 있는 칸. 순서는 끝까지 바뀌지 않는다
  walls: (PlayerIndex | null)[]; // 벽 자리마다 세운 사람
  breaks: [number, number]; // 남은 벽 부수기 횟수
  turn: PlayerIndex;
  last: LastTurn | null;
}

export type WallGoMove =
  | { kind: 'place'; cell: number }
  // path[0]이 움직일 돼지의 칸, 마지막이 도착 칸. 길이 1이면 제자리
  | { kind: 'turn'; path: number[]; wall: Edge; broken: Edge | null };

export interface Region {
  cells: number[]; // 돼지가 있는 칸에서 가까운 순서
  owner: PlayerIndex | null; // 한 사람의 돼지만 있을 때 그 사람
  shared: boolean; // 두 사람의 돼지가 함께 있는지
}

const other = (p: PlayerIndex): PlayerIndex => (p === 0 ? 1 : 0);
// 1번-2번-2번-1번 순서로 놓는다. 다 놓으면 1번부터 움직인다
const PLACE_ORDER: readonly PlayerIndex[] = [0, 1, 1, 0];

export const rowOf = (cell: number): number => Math.floor(cell / SIZE);
export const colOf = (cell: number): number => cell % SIZE;

/** 그 칸에서 한쪽으로 한 칸 간 칸. 판 밖이면 null */
export function neighbor(cell: number, dir: Dir): number | null {
  switch (dir) {
    case 'up':
      return rowOf(cell) > 0 ? cell - SIZE : null;
    case 'down':
      return rowOf(cell) < SIZE - 1 ? cell + SIZE : null;
    case 'left':
      return colOf(cell) > 0 ? cell - 1 : null;
    case 'right':
      return colOf(cell) < SIZE - 1 ? cell + 1 : null;
  }
}

/** 그 칸의 한쪽 면의 벽 자리. 판 가장자리면 null */
export function edgeOf(cell: number, dir: Dir): Edge | null {
  const next = neighbor(cell, dir);
  if (next === null) return null;
  switch (dir) {
    case 'up':
      return CELLS + next;
    case 'down':
      return CELLS + cell;
    case 'left':
      return next;
    case 'right':
      return cell;
  }
}

const isEdge = (e: unknown): e is Edge =>
  Number.isInteger(e) &&
  (e as number) >= 0 &&
  (e as number) < EDGES &&
  edgeOf((e as number) % CELLS, (e as number) < CELLS ? 'right' : 'down') !== null;

function edgeBetween(a: number, b: number): Edge | null {
  for (const d of DIRS) if (neighbor(a, d) === b) return edgeOf(a, d);
  return null;
}

/** 벽으로 나뉜 땅들. 돼지는 땅을 나누지 않는다. */
export function regionsOf(s: Pick<WallGoState, 'pigs' | 'walls'>): Region[] {
  const seen = new Set<number>();
  const regions: Region[] = [];
  const everyCell = Array.from({ length: CELLS }, (_, i) => i);
  // 돼지가 있는 칸부터 번져 나가야 세는 순서가 돼지에게서 시작한다
  for (const start of [...s.pigs[0], ...s.pigs[1], ...everyCell]) {
    if (seen.has(start)) continue;
    seen.add(start);
    const cells = [start];
    for (let i = 0; i < cells.length; i++) {
      for (const d of DIRS) {
        const next = neighbor(cells[i], d);
        if (next === null || seen.has(next) || s.walls[edgeOf(cells[i], d)!] !== null) continue;
        seen.add(next);
        cells.push(next);
      }
    }
    const has = ([0, 1] as const).map((p) => s.pigs[p].some((c) => cells.includes(c)));
    regions.push({ cells, owner: has[0] === has[1] ? null : has[0] ? 0 : 1, shared: has[0] && has[1] });
  }
  return regions;
}

export interface Score {
  total: [number, number];
  largest: [number, number]; // 가장 넓은 땅 하나의 칸 수(같을 때 견준다)
}

export function scoreOf(s: Pick<WallGoState, 'pigs' | 'walls'>): Score {
  const total: [number, number] = [0, 0];
  const largest: [number, number] = [0, 0];
  for (const { cells, owner } of regionsOf(s)) {
    if (owner === null) continue;
    total[owner] += cells.length;
    largest[owner] = Math.max(largest[owner], cells.length);
  }
  return { total, largest };
}

/** 그 칸에서 벽을 세울 수 있는 면 */
export function openSides(s: WallGoState, cell: number, broken: Edge | null = null): Dir[] {
  return DIRS.filter((d) => {
    const e = edgeOf(cell, d);
    return e !== null && (s.walls[e] === null || e === broken);
  });
}

/**
 * `from`의 돼지가 갈 수 있는 칸과 그 길. 벽과 다른 돼지는 지나갈 수 없다.
 * `broken`을 주면 그 벽을 부수고 지나가는 길만 찾는다.
 */
export function pathsFrom(s: WallGoState, from: number, broken: Edge | null = null): Map<number, number[]> {
  const found = new Map<number, number[]>();
  const pigs = new Set([...s.pigs[0], ...s.pigs[1]]);
  let frontier: { path: number[]; crossed: boolean }[] = [{ path: [from], crossed: false }];
  for (let steps = 0; steps <= 2; steps++) {
    const next: typeof frontier = [];
    for (const { path, crossed } of frontier) {
      const at = path[path.length - 1];
      if ((broken === null || crossed) && !found.has(at) && openSides(s, at, broken).length > 0) found.set(at, path);
      for (const d of DIRS) {
        const to = neighbor(at, d);
        if (to === null || (to !== from && pigs.has(to))) continue;
        const e = edgeOf(at, d)!;
        if (s.walls[e] !== null && e !== broken) continue;
        next.push({ path: [...path, to], crossed: crossed || e === broken });
      }
    }
    frontier = next;
  }
  return found;
}

/** `from`의 돼지가 길을 막은 벽 가운데 부수고 지나갈 수 있는 것 */
export function breakableFrom(s: WallGoState, from: number): Edge[] {
  if (s.breaks[s.turn] <= 0) return [];
  return s.walls.flatMap((w, e) => (w !== null && pathsFrom(s, from, e).size > 0 ? [e] : []));
}

const isPlayer = (v: unknown): v is PlayerIndex => v === 0 || v === 1;
const isCell = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < CELLS;

/** 한 사람이 `pigCount`마리씩 갖는 벽바둑. `wallBreak`면 한 사람당 한 번 벽을 부술 수 있다. */
export function createWallGoRules(pigCount: PigCount, wallBreak: boolean): TurnBasedRules<WallGoState, WallGoMove> {
  const placed = (s: WallGoState) => s.pigs[0].length + s.pigs[1].length;
  const placing = (s: WallGoState) => placed(s) < pigCount * 2;

  function isLegal(s: WallGoState, m: WallGoMove): boolean {
    if (m.kind === 'place') {
      return placing(s) && isCell(m.cell) && !s.pigs[0].includes(m.cell) && !s.pigs[1].includes(m.cell);
    }
    if (placing(s)) return false;
    const { path, wall, broken } = m;
    if (path.length < 1 || path.length > 3 || !s.pigs[s.turn].includes(path[0])) return false;
    if (broken !== null && (s.breaks[s.turn] <= 0 || !isEdge(broken) || s.walls[broken] === null)) return false;
    let crossed = false;
    for (let i = 1; i < path.length; i++) {
      const e = edgeBetween(path[i - 1], path[i]);
      if (e === null || (s.walls[e] !== null && e !== broken)) return false;
      if (path[i] !== path[0] && (s.pigs[0].includes(path[i]) || s.pigs[1].includes(path[i]))) return false;
      if (e === broken) crossed = true;
    }
    if (broken !== null && !crossed) return false; // 지나가는 길의 벽만 부술 수 있다
    const to = path[path.length - 1];
    return openSides(s, to, broken).some((d) => edgeOf(to, d) === wall);
  }

  function isValidState(v: unknown): v is WallGoState {
    if (typeof v !== 'object' || v === null) return false;
    const { pigs, walls, breaks, turn, last } = v as Record<string, unknown>;
    if (!Array.isArray(pigs) || pigs.length !== 2 || !pigs.every((p) => Array.isArray(p) && p.every(isCell))) return false;
    const all = (pigs as number[][]).flat();
    if (all.length > pigCount * 2 || new Set(all).size !== all.length) return false;
    // 지금까지 놓은 수에 맞게 나뉘어 있어야 한다
    const firsts = all.filter((_, i) => PLACE_ORDER[i % 4] === 0).length;
    if ((pigs as number[][])[0].length !== firsts) return false;
    if (!Array.isArray(walls) || walls.length !== EDGES) return false;
    if (!walls.every((w, e) => w === null || (isPlayer(w) && isEdge(e)))) return false;
    if (!Array.isArray(breaks) || breaks.length !== 2) return false;
    if (!breaks.every((b) => b === 0 || (wallBreak && b === 1))) return false;
    if (!isPlayer(turn)) return false;
    if (all.length < pigCount * 2) {
      if (turn !== PLACE_ORDER[all.length % 4] || walls.some((w) => w !== null)) return false;
    }
    if (last === null) return true;
    if (typeof last !== 'object') return false;
    const { path, wall, broken } = last as Record<string, unknown>;
    return (
      Array.isArray(path) &&
      path.length >= 1 &&
      path.length <= 3 &&
      path.every(isCell) &&
      (wall === null || isEdge(wall)) &&
      (broken === null || isEdge(broken))
    );
  }

  return {
    init: () => ({
      pigs: [[], []],
      walls: Array<PlayerIndex | null>(EDGES).fill(null),
      breaks: wallBreak ? [1, 1] : [0, 0],
      turn: 0,
      last: null,
    }),
    currentPlayer: (s) => s.turn,
    isLegal,
    apply(s, m) {
      if (!isLegal(s, m)) return s;
      const pigs: [number[], number[]] = [s.pigs[0].slice(), s.pigs[1].slice()];
      if (m.kind === 'place') {
        pigs[s.turn].push(m.cell);
        const count = placed(s) + 1;
        const turn = count === pigCount * 2 ? 0 : PLACE_ORDER[count % 4];
        return { ...s, pigs, turn, last: { path: [m.cell], wall: null, broken: null } };
      }
      const mine = pigs[s.turn];
      mine[mine.indexOf(m.path[0])] = m.path[m.path.length - 1];
      const walls = s.walls.slice();
      const breaks: [number, number] = [...s.breaks];
      if (m.broken !== null) {
        walls[m.broken] = null;
        breaks[s.turn] -= 1;
      }
      walls[m.wall] = s.turn;
      return { pigs, walls, breaks, turn: other(s.turn), last: { path: m.path, wall: m.wall, broken: m.broken } };
    },
    // 두 사람의 돼지가 함께 있는 땅이 하나도 없으면 끝난다.
    // 건너뛰기 규칙은 필요 없다: 제자리에서도 벽을 세울 수 있으므로, 할 일이 없는 사람은 돼지가 모두 한 칸에
    // 갇힌 것이고 그러면 땅이 이미 다 나뉘어 있다.
    outcome(s): Outcome {
      if (placing(s) || regionsOf(s).some((r) => r.shared)) return null;
      const { total, largest } = scoreOf(s);
      const diff = total[0] - total[1] || largest[0] - largest[1];
      return diff === 0 ? { kind: 'draw' } : { kind: 'win', winner: diff > 0 ? 0 : 1 };
    },
    legalMoves(s) {
      if (placing(s)) {
        return Array.from({ length: CELLS }, (_, cell) => ({ kind: 'place' as const, cell })).filter((m) => isLegal(s, m));
      }
      return s.pigs[s.turn].flatMap((from) =>
        [null, ...breakableFrom(s, from)].flatMap((broken) =>
          [...pathsFrom(s, from, broken)].flatMap(([to, path]) =>
            openSides(s, to, broken).map((d) => ({ kind: 'turn' as const, path, wall: edgeOf(to, d)!, broken })),
          ),
        ),
      );
    },
    isValidState,
  };
}
