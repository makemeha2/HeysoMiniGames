import { describe, expect, it } from 'vitest';
import {
  completedUnits,
  conflicts,
  isFullWithConflicts,
  sudokuRules,
  wrongCells,
  type SudokuAction,
  type SudokuPuzzle,
  type SudokuState,
} from './rules.ts';

/** 시드가 있는 난수(테스트를 늘 같게 돌리려고) */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 4×4 고정 퍼즐
// 문제          정답
// 4 0 0 1      4 3 2 1
// 0 0 0 3      2 1 4 3
// 1 0 3 0      1 4 3 2
// 0 2 0 4      3 2 1 4
const P4: SudokuPuzzle = {
  level: 'p4',
  size: 4,
  givens: '4001000310300204',
  solution: '4321214314323214',
};

const { apply, start, isSolved, isValidPuzzle, isValidState } = sudokuRules;

const run = (s: SudokuState, actions: SudokuAction[], p: SudokuPuzzle = P4) =>
  actions.reduce((acc, a) => apply(p, acc, a), s);

const withValues = (values: string): SudokuState => ({ values, notes: new Array<number>(16).fill(0) });

describe('sudokuRules.apply', () => {
  it('주어진 칸에는 set/erase/toggleNote가 같은 객체를 돌려준다', () => {
    const s = start(P4);
    expect(apply(P4, s, { type: 'set', cell: 0, digit: 2 })).toBe(s);
    expect(apply(P4, s, { type: 'erase', cell: 0 })).toBe(s);
    expect(apply(P4, s, { type: 'toggleNote', cell: 0, digit: 2 })).toBe(s);
  });

  it('set은 그 칸 메모를 지우고 같은 줄·세로줄·상자의 같은 숫자 메모도 지운다', () => {
    const s = run(start(P4), [
      { type: 'toggleNote', cell: 1, digit: 2 },
      { type: 'toggleNote', cell: 1, digit: 3 },
      { type: 'toggleNote', cell: 2, digit: 3 }, // 같은 가로줄
      { type: 'toggleNote', cell: 2, digit: 2 },
      { type: 'toggleNote', cell: 5, digit: 3 }, // 같은 세로줄·상자
      { type: 'toggleNote', cell: 14, digit: 3 }, // 이웃이 아님
    ]);
    expect(s.notes[1]).toBe(0b110);
    const after = apply(P4, s, { type: 'set', cell: 1, digit: 3 });
    expect(after.values[1]).toBe('3');
    expect(after.notes[1]).toBe(0);
    expect(after.notes[2]).toBe(0b10);
    expect(after.notes[5]).toBe(0);
    expect(after.notes[14]).toBe(0b100);
    // 원래 판은 그대로
    expect(s.values[1]).toBe('0');
    expect(s.notes[2]).toBe(0b110);
  });

  it('erase: 숫자가 있으면 숫자만, 없으면 메모를 지운다. 빈 칸 erase는 같은 객체', () => {
    const s = start(P4);
    expect(apply(P4, s, { type: 'erase', cell: 1 })).toBe(s);

    const filled = apply(P4, s, { type: 'set', cell: 1, digit: 3 });
    const erased = apply(P4, filled, { type: 'erase', cell: 1 });
    expect(erased.values[1]).toBe('0');

    const noted = run(s, [
      { type: 'toggleNote', cell: 1, digit: 2 },
      { type: 'toggleNote', cell: 1, digit: 3 },
    ]);
    const cleared = apply(P4, noted, { type: 'erase', cell: 1 });
    expect(cleared.notes[1]).toBe(0);
    expect(cleared.values).toBe(noted.values);
  });

  it('숫자가 있는 칸의 toggleNote는 무시한다', () => {
    const filled = apply(P4, start(P4), { type: 'set', cell: 1, digit: 3 });
    expect(apply(P4, filled, { type: 'toggleNote', cell: 1, digit: 2 })).toBe(filled);
  });

  it('같은 숫자를 다시 set하면 같은 객체', () => {
    const filled = apply(P4, start(P4), { type: 'set', cell: 1, digit: 3 });
    expect(apply(P4, filled, { type: 'set', cell: 1, digit: 3 })).toBe(filled);
    // 다른 숫자로 바꾸면 새 객체
    expect(apply(P4, filled, { type: 'set', cell: 1, digit: 2 }).values[1]).toBe('2');
  });

  it('6×6에서 7 set은 무시한다', () => {
    const p = sudokuRules.create({ level: 'p6' }, mulberry32(1));
    expect(p.size).toBe(6);
    const s = start(p);
    const empty = p.givens.indexOf('0');
    expect(apply(p, s, { type: 'set', cell: empty, digit: 7 })).toBe(s);
    expect(apply(p, s, { type: 'toggleNote', cell: empty, digit: 7 })).toBe(s);
    expect(apply(p, s, { type: 'set', cell: empty, digit: 0 })).toBe(s);
    expect(apply(p, s, { type: 'set', cell: 36, digit: 1 })).toBe(s);
    expect(apply(p, s, { type: 'set', cell: empty, digit: 6 }).values[empty]).toBe('6');
  });
});

describe('완성 판단', () => {
  it('isSolved: 정답대로 채우면 참, 빈칸 없지만 겹침이 있으면 거짓이고 isFullWithConflicts는 참', () => {
    const solved = withValues(P4.solution);
    expect(isSolved(P4, solved)).toBe(true);
    expect(isFullWithConflicts(P4, solved)).toBe(false);
    expect(conflicts(P4, solved).size).toBe(0);

    expect(isSolved(P4, start(P4))).toBe(false);
    expect(isFullWithConflicts(P4, start(P4))).toBe(false);

    // 가로줄 0의 3과 2를 맞바꾼다: 가로줄은 괜찮지만 세로줄 1, 2에서 겹친다
    const swapped = withValues('4231' + P4.solution.slice(4));
    expect(isSolved(P4, swapped)).toBe(false);
    expect(isFullWithConflicts(P4, swapped)).toBe(true);
    // 세로줄 1: 칸 1·13의 2, 세로줄 2: 칸 2·10의 3, 상자 0: 칸 1·4의 2, 상자 1: 칸 2·7의 3
    expect([...conflicts(P4, swapped)].sort((a, b) => a - b)).toEqual([1, 2, 4, 7, 10, 13]);
    expect(wrongCells(P4, swapped)).toEqual([1, 2]);
  });

  it('completedUnits: 겹침 없이 줄을 다 채운 순간에만 그 줄 번호를 돌려준다(정답과 달라도 겹침이 없으면 포함)', () => {
    // 가로줄 0을 4 2 3 1로 채운다(정답 4 3 2 1과 다르지만 줄 안에 겹침이 없다)
    const before = apply(P4, start(P4), { type: 'set', cell: 1, digit: 2 });
    const after = apply(P4, before, { type: 'set', cell: 2, digit: 3 });
    expect(completedUnits(P4, before, after)).toEqual([0]);
    // 이미 다 찬 줄은 다시 세지 않는다
    const next = apply(P4, after, { type: 'set', cell: 4, digit: 2 });
    expect(completedUnits(P4, after, next)).toEqual([]);

    // 겹치게 채우면(4 1 3 1) 돌려주지 않는다
    const dupBefore = apply(P4, start(P4), { type: 'set', cell: 1, digit: 1 });
    const dupAfter = apply(P4, dupBefore, { type: 'set', cell: 2, digit: 3 });
    expect(completedUnits(P4, dupBefore, dupAfter)).toEqual([]);

    // 마지막 칸으로 가로줄·세로줄·상자가 한꺼번에 완성된다
    const almost = withValues('0' + P4.solution.slice(1));
    const done = withValues(P4.solution);
    // 칸 0은 주어진 칸이지만 completedUnits는 판만 본다
    expect(completedUnits(P4, almost, done)).toEqual([0, 4, 8]);
  });
});

describe('create와 저장 검사', () => {
  it('create: 같은 random이면 같은 퍼즐, level이 size를 정한다, 모르는 level은 p4', () => {
    const a = sudokuRules.create({ level: 'medium' }, mulberry32(7));
    const b = sudokuRules.create({ level: 'medium' }, mulberry32(7));
    expect(a).toEqual(b);
    expect(a.level).toBe('medium');
    expect(a.size).toBe(9);
    expect(a.givens).toHaveLength(81);
    expect(isValidPuzzle(a)).toBe(true);

    expect(sudokuRules.create({ level: 'p6' }, mulberry32(7)).size).toBe(6);

    const unknown = sudokuRules.create({ level: 'nope' }, mulberry32(7));
    expect(unknown.level).toBe('p4');
    expect(unknown.size).toBe(4);
    expect(sudokuRules.create({}, mulberry32(7)).level).toBe('p4');

    const s = start(a);
    expect(s.values).toBe(a.givens);
    expect(s.notes).toEqual(new Array<number>(81).fill(0));
    expect(isValidState(a, s)).toBe(true);
  });

  it('isValidPuzzle/isValidState: 길이·글자·notes 범위가 틀리면 거짓, givens 칸이 values와 다르면 거짓', () => {
    expect(isValidPuzzle(P4)).toBe(true);
    expect(isValidPuzzle(null)).toBe(false);
    expect(isValidPuzzle({ ...P4, level: 'xx' })).toBe(false);
    expect(isValidPuzzle({ ...P4, size: 9 })).toBe(false);
    expect(isValidPuzzle({ ...P4, givens: P4.givens.slice(1) })).toBe(false);
    expect(isValidPuzzle({ ...P4, givens: '5' + P4.givens.slice(1) })).toBe(false);
    expect(isValidPuzzle({ ...P4, solution: '0' + P4.solution.slice(1) })).toBe(false);
    // 주어진 숫자가 정답과 다르다
    expect(isValidPuzzle({ ...P4, givens: '3' + P4.givens.slice(1) })).toBe(false);

    const s = start(P4);
    expect(isValidState(P4, s)).toBe(true);
    expect(isValidState(P4, withValues(P4.solution))).toBe(true);
    expect(isValidState(P4, null)).toBe(false);
    expect(isValidState(P4, { values: s.values })).toBe(false);
    expect(isValidState(P4, { ...s, values: s.values.slice(1) })).toBe(false);
    expect(isValidState(P4, { ...s, values: s.values.slice(0, 15) + 'x' })).toBe(false);
    // 4×4에 5
    expect(isValidState(P4, { ...s, values: '45' + s.values.slice(2) })).toBe(false);
    // 주어진 칸(0)이 바뀌었다
    expect(isValidState(P4, { ...s, values: '3' + s.values.slice(1) })).toBe(false);
    expect(isValidState(P4, { ...s, values: '0' + s.values.slice(1) })).toBe(false);
    // notes 길이, 정수, 범위
    expect(isValidState(P4, { ...s, notes: s.notes.slice(1) })).toBe(false);
    expect(isValidState(P4, { ...s, notes: [0b10000, ...s.notes.slice(1)] })).toBe(false);
    expect(isValidState(P4, { ...s, notes: [-1, ...s.notes.slice(1)] })).toBe(false);
    expect(isValidState(P4, { ...s, notes: [1.5, ...s.notes.slice(1)] })).toBe(false);
    expect(isValidState(P4, { ...s, notes: [0b1111, ...s.notes.slice(1)] })).toBe(true);
  });
});
