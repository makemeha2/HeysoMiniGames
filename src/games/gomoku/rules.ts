import type { Outcome, PlayerIndex, TurnBasedRules } from '../../core/types';

export const SIZE = 15;
const CELLS = SIZE * SIZE;

// 0 = 흑(검은 돼지), 1 = 백(핑크 돼지)
export type Cell = PlayerIndex | null;
export interface GomokuState {
  board: Cell[]; // 길이 225, index = row*15+col
  turn: PlayerIndex;
  last: number | null;
  moves: number;
}
export type GomokuMove = number; // 칸 index

const DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], // 가로
  [1, 0], // 세로
  [1, 1], // ↘
  [1, -1], // ↙
];

/** 마지막 수를 지나는 줄 중 5개 이상 이어진 것의 칸 index(오름차순). 없으면 null. */
export function winningLine(s: GomokuState): number[] | null {
  if (s.last === null) return null;
  const color = s.board[s.last];
  if (color === null || color === undefined) return null;
  const row = Math.floor(s.last / SIZE);
  const col = s.last % SIZE;

  for (const [dr, dc] of DIRECTIONS) {
    const line = [s.last];
    for (const sign of [1, -1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && s.board[r * SIZE + c] === color) {
        line.push(r * SIZE + c);
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (line.length >= 5) return line.sort((a, b) => a - b);
  }
  return null;
}

function isOver(s: GomokuState): boolean {
  return winningLine(s) !== null || s.moves >= CELLS;
}

function isLegal(s: GomokuState, m: GomokuMove): boolean {
  return Number.isInteger(m) && m >= 0 && m < CELLS && s.board[m] === null && !isOver(s);
}

const isPlayer = (v: unknown): v is PlayerIndex => v === 0 || v === 1;
const isIntIn = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

// 저장소에서 읽은 값이 오목 상태 모양인지: 225칸(0|1|null), 차례, 마지막 수, 둔 수(= 돌 수).
function isValidState(v: unknown): v is GomokuState {
  if (typeof v !== 'object' || v === null) return false;
  const { board, turn, last, moves } = v as Record<string, unknown>;
  if (!Array.isArray(board) || board.length !== CELLS) return false;
  if (!board.every((c) => c === null || isPlayer(c))) return false;
  if (!isPlayer(turn)) return false;
  if (last !== null && !isIntIn(last, 0, CELLS - 1)) return false;
  return isIntIn(moves, 0, CELLS) && moves === board.filter((c) => c !== null).length;
}

export const gomokuRules: TurnBasedRules<GomokuState, GomokuMove> = {
  init: () => ({ board: Array<Cell>(CELLS).fill(null), turn: 0, last: null, moves: 0 }),
  currentPlayer: (s) => s.turn,
  isLegal,
  apply(s, m) {
    if (!isLegal(s, m)) return s;
    const board = s.board.slice();
    board[m] = s.turn;
    return { board, turn: s.turn === 0 ? 1 : 0, last: m, moves: s.moves + 1 };
  },
  outcome(s): Outcome {
    if (winningLine(s) !== null && s.last !== null) {
      return { kind: 'win', winner: s.board[s.last] as PlayerIndex };
    }
    return s.moves >= CELLS ? { kind: 'draw' } : null;
  },
  legalMoves(s) {
    if (isOver(s)) return [];
    const result: number[] = [];
    s.board.forEach((cell, i) => {
      if (cell === null) result.push(i);
    });
    return result;
  },
  isValidState,
};
