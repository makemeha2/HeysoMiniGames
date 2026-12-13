// 스도쿠 규칙: 숫자 쓰기·지우기·메모, 겹침과 완성 판단, 저장 검사.
import type { PuzzleRules } from '../../core/types';
import { getGeometry, type Size } from './geometry.ts';
import { isLevel, LEVELS, type Level } from './levels.ts';
import puzzles from './puzzles.json';
import { shufflePuzzle, type RawPuzzle } from './shuffle.ts';

export interface SudokuPuzzle {
  level: Level;
  size: Size;
  /** 처음 판(0은 빈칸), n² 글자 */
  givens: string;
  /** 정답, n² 글자 */
  solution: string;
}

export interface SudokuState {
  /** 칸마다 '0'~'9' 한 글자. 주어진 칸도 들어 있다 */
  values: string;
  /** notes[i]의 비트 d-1이 메모 숫자 d */
  notes: number[];
}

export type SudokuAction =
  | { type: 'set'; cell: number; digit: number }
  | { type: 'erase'; cell: number }
  | { type: 'toggleNote'; cell: number; digit: number };

const bundle = puzzles as Record<Level, RawPuzzle[]>;

const bit = (d: number) => 1 << (d - 1);

/** 같은 가로줄·세로줄·상자에 같은 숫자가 있는 칸들 */
export function conflicts(p: SudokuPuzzle, s: SudokuState): Set<number> {
  const out = new Set<number>();
  for (const unit of getGeometry(p.size).units) {
    const byDigit = new Map<string, number[]>();
    for (const cell of unit) {
      const v = s.values[cell];
      if (v === '0') continue;
      const cells = byDigit.get(v);
      if (cells) cells.push(cell);
      else byDigit.set(v, [cell]);
    }
    for (const cells of byDigit.values()) if (cells.length > 1) cells.forEach((cell) => out.add(cell));
  }
  return out;
}

/** 주어진 칸이 아닌데 정답과 다른 숫자가 들어 있는 칸들(작은 번호부터) */
export function wrongCells(p: SudokuPuzzle, s: SudokuState): number[] {
  const out: number[] = [];
  for (let cell = 0; cell < s.values.length; cell++) {
    const v = s.values[cell];
    if (p.givens[cell] === '0' && v !== '0' && v !== p.solution[cell]) out.push(cell);
  }
  return out;
}

/** 그 단위에 빈칸이 없고 겹치는 숫자도 없는지 */
function unitComplete(unit: number[], values: string): boolean {
  const seen = new Set<string>();
  for (const cell of unit) {
    const v = values[cell];
    if (v === '0' || seen.has(v)) return false;
    seen.add(v);
  }
  return true;
}

/** after에서 새로 "빈칸 없음 + 겹침 없음"이 된 단위 번호들(정답과는 비교하지 않는다) */
export function completedUnits(p: SudokuPuzzle, before: SudokuState, after: SudokuState): number[] {
  const out: number[] = [];
  getGeometry(p.size).units.forEach((unit, u) => {
    if (unitComplete(unit, after.values) && !unitComplete(unit, before.values)) out.push(u);
  });
  return out;
}

/** 빈칸은 없는데 겹치는 숫자가 있는 판 */
export function isFullWithConflicts(p: SudokuPuzzle, s: SudokuState): boolean {
  return !s.values.includes('0') && conflicts(p, s).size > 0;
}

const isCell = (p: SudokuPuzzle, cell: number) => Number.isInteger(cell) && cell >= 0 && cell < p.size * p.size;
const isDigit = (p: SudokuPuzzle, d: number) => Number.isInteger(d) && d >= 1 && d <= p.size;

function apply(p: SudokuPuzzle, s: SudokuState, a: SudokuAction): SudokuState {
  if (!isCell(p, a.cell) || p.givens[a.cell] !== '0') return s;
  const { cell } = a;
  const current = s.values[cell];
  const replace = (v: string) => s.values.slice(0, cell) + v + s.values.slice(cell + 1);

  if (a.type === 'set') {
    if (!isDigit(p, a.digit) || current === String(a.digit)) return s;
    const m = bit(a.digit);
    const notes = s.notes.slice();
    notes[cell] = 0;
    for (const peer of getGeometry(p.size).peers[cell]) notes[peer] &= ~m;
    return { values: replace(String(a.digit)), notes };
  }
  if (a.type === 'erase') {
    if (current !== '0') return { values: replace('0'), notes: s.notes };
    if (!s.notes[cell]) return s;
    const notes = s.notes.slice();
    notes[cell] = 0;
    return { values: s.values, notes };
  }
  // toggleNote: 숫자가 있는 칸은 메모를 받지 않는다
  if (current !== '0' || !isDigit(p, a.digit)) return s;
  const notes = s.notes.slice();
  notes[cell] ^= bit(a.digit);
  return { values: s.values, notes };
}

function isValidPuzzle(v: unknown): v is SudokuPuzzle {
  if (typeof v !== 'object' || v === null) return false;
  const { level, size, givens, solution } = v as Record<string, unknown>;
  if (!isLevel(level) || size !== LEVELS[level].size) return false;
  if (typeof givens !== 'string' || typeof solution !== 'string') return false;
  const n = LEVELS[level].size;
  if (!new RegExp(`^[0-${n}]{${n * n}}$`).test(givens)) return false;
  if (!new RegExp(`^[1-${n}]{${n * n}}$`).test(solution)) return false;
  for (let cell = 0; cell < givens.length; cell++) {
    if (givens[cell] !== '0' && givens[cell] !== solution[cell]) return false;
  }
  return true;
}

function isValidState(p: SudokuPuzzle, v: unknown): v is SudokuState {
  if (typeof v !== 'object' || v === null) return false;
  const { values, notes } = v as Record<string, unknown>;
  const cells = p.size * p.size;
  if (typeof values !== 'string' || !new RegExp(`^[0-${p.size}]{${cells}}$`).test(values)) return false;
  for (let cell = 0; cell < cells; cell++) {
    if (p.givens[cell] !== '0' && values[cell] !== p.givens[cell]) return false;
  }
  const maxNotes = (1 << p.size) - 1;
  return (
    Array.isArray(notes) &&
    notes.length === cells &&
    notes.every((n) => Number.isInteger(n) && n >= 0 && n <= maxNotes)
  );
}

export const sudokuRules: PuzzleRules<SudokuPuzzle, SudokuState, SudokuAction> = {
  create(options, random) {
    const level: Level = isLevel(options.level) ? options.level : 'p4';
    const { size } = LEVELS[level];
    const list = bundle[level];
    const raw = list[Math.min(list.length - 1, Math.floor(random() * list.length))];
    const { q, a } = shufflePuzzle(raw, size, random);
    return { level, size, givens: q, solution: a };
  },
  start: (p) => ({ values: p.givens, notes: new Array<number>(p.size * p.size).fill(0) }),
  apply,
  isSolved: (p, s) => !s.values.includes('0') && conflicts(p, s).size === 0,
  isValidPuzzle,
  isValidState,
};
