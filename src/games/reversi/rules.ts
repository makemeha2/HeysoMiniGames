import type { Outcome, PlayerIndex, TurnBasedRules } from '../../core/types';

export const SIZE = 8;
const CELLS = SIZE * SIZE;

// 0 = 검은 돼지(선공), 1 = 핑크 돼지
export type Cell = PlayerIndex | null;
export interface ReversiState {
  board: Cell[]; // 길이 64, index = row*8+col
  turn: PlayerIndex;
  last: number | null; // 마지막으로 둔 칸
  flipped: number[]; // 마지막 수로 뒤집힌 칸들(연출용)
  passed: PlayerIndex | null; // 마지막 수 뒤에 둘 곳이 없어 차례를 넘긴 사람
  moves: number; // 둔 수(돌 수 = 4 + moves)
}
export type ReversiMove = number; // 칸 index

const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

const other = (p: PlayerIndex): PlayerIndex => (p === 0 ? 1 : 0);
const inside = (r: number, c: number) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;

/** `player`가 `idx`에 두면 뒤집히는 칸들. 둘 수 없는 칸이면 빈 배열. */
function flipsOf(board: readonly Cell[], player: PlayerIndex, idx: number): number[] {
  if (!Number.isInteger(idx) || idx < 0 || idx >= CELLS || board[idx] !== null) return [];
  const row = Math.floor(idx / SIZE);
  const col = idx % SIZE;
  const result: number[] = [];
  // 칸 번호를 더해 걸으면 줄 끝에서 다음 줄로 넘어간다. 행·열로 걸으며 범위를 확인한다.
  for (const [dr, dc] of DIRECTIONS) {
    const line: number[] = [];
    let r = row + dr;
    let c = col + dc;
    while (inside(r, c) && board[r * SIZE + c] === other(player)) {
      line.push(r * SIZE + c);
      r += dr;
      c += dc;
    }
    if (line.length > 0 && inside(r, c) && board[r * SIZE + c] === player) result.push(...line);
  }
  return result.sort((a, b) => a - b);
}

function movesOf(board: readonly Cell[], player: PlayerIndex): number[] {
  const result: number[] = [];
  for (let i = 0; i < CELLS; i++) {
    if (flipsOf(board, player, i).length > 0) result.push(i);
  }
  return result;
}

const hasMove = (board: readonly Cell[], player: PlayerIndex) => {
  for (let i = 0; i < CELLS; i++) {
    if (flipsOf(board, player, i).length > 0) return true;
  }
  return false;
};

/** 지금 차례인 사람이 `idx`에 두면 뒤집히는 칸들(둘 수 없으면 빈 배열). */
export function flipsFor(s: ReversiState, idx: number): number[] {
  return flipsOf(s.board, s.turn, idx);
}

/** [검은 돼지 수, 핑크 돼지 수] */
export function countDiscs(s: ReversiState): [number, number] {
  let black = 0;
  let pink = 0;
  for (const c of s.board) {
    if (c === 0) black++;
    else if (c === 1) pink++;
  }
  return [black, pink];
}

// 둘 다 둘 곳이 없으면 끝난다(판이 다 찼을 때도 이렇다). apply가 차례를 늘 둘 수 있는 사람에게 넘기므로
// 지금 차례인 사람이 둘 곳이 없으면 끝난 판이다.
const isOver = (s: ReversiState) => !hasMove(s.board, s.turn);

function isLegal(s: ReversiState, m: ReversiMove): boolean {
  return flipsFor(s, m).length > 0;
}

function init(): ReversiState {
  const board = Array<Cell>(CELLS).fill(null);
  const mid = SIZE / 2;
  board[(mid - 1) * SIZE + (mid - 1)] = 1;
  board[mid * SIZE + mid] = 1;
  board[(mid - 1) * SIZE + mid] = 0;
  board[mid * SIZE + (mid - 1)] = 0;
  return { board, turn: 0, last: null, flipped: [], passed: null, moves: 0 };
}

function apply(s: ReversiState, m: ReversiMove): ReversiState {
  const flipped = flipsFor(s, m);
  if (flipped.length === 0) return s;
  const board = s.board.slice();
  board[m] = s.turn;
  for (const i of flipped) board[i] = s.turn;

  // 상대가 둘 곳이 없고 나는 둘 곳이 있으면 차례가 나에게 남는다(상대는 패스).
  // 둘 다 없으면 판이 끝난 것이고, 차례는 상대로 넘겨 둔다.
  const next = other(s.turn);
  const passes = !hasMove(board, next) && hasMove(board, s.turn);
  return {
    board,
    turn: passes ? s.turn : next,
    last: m,
    flipped,
    passed: passes ? next : null,
    moves: s.moves + 1,
  };
}

const isPlayer = (v: unknown): v is PlayerIndex => v === 0 || v === 1;
const isIndex = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < CELLS;

// 저장소에서 읽은 값이 리버시 상태 모양인지: 64칸(0|1|null), 돌 수 = 4 + 둔 수, 칸 번호는 판 안.
function isValidState(v: unknown): v is ReversiState {
  if (typeof v !== 'object' || v === null) return false;
  const { board, turn, last, flipped, passed, moves } = v as Record<string, unknown>;
  if (!Array.isArray(board) || board.length !== CELLS) return false;
  if (!board.every((c) => c === null || isPlayer(c))) return false;
  if (!isPlayer(turn)) return false;
  if (last !== null && !isIndex(last)) return false;
  if (!Array.isArray(flipped) || !flipped.every(isIndex)) return false;
  if (passed !== null && !isPlayer(passed)) return false;
  if (!Number.isInteger(moves) || (moves as number) < 0) return false;
  return board.filter((c) => c !== null).length === 4 + (moves as number);
}

export const reversiRules: TurnBasedRules<ReversiState, ReversiMove> = {
  init,
  currentPlayer: (s) => s.turn,
  isLegal,
  apply,
  outcome(s): Outcome {
    if (!isOver(s)) return null;
    const [black, pink] = countDiscs(s);
    if (black === pink) return { kind: 'draw' };
    return { kind: 'win', winner: black > pink ? 0 : 1 };
  },
  legalMoves: (s) => movesOf(s.board, s.turn),
  isValidState,
};
