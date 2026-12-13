import { describe, expect, it } from 'vitest';
import { getGeometry, gridToString, parseGrid } from './geometry.ts';
import { findHint, hintAction, hintMessage, subjectParticle } from './hint.ts';
import puzzles from './puzzles.json';
import type { SudokuPuzzle, SudokuState } from './rules.ts';
import type { RawPuzzle } from './shuffle.ts';
import { findSingle } from './solver.ts';

const bundle = puzzles as Record<string, RawPuzzle[]>;

// 4×4 고정 퍼즐(정답: 4321 / 2143 / 1432 / 3214)
const P4: SudokuPuzzle = {
  level: 'p4',
  size: 4,
  givens: '4001000310300204',
  solution: '4321214314323214',
};
const GEO4 = getGeometry(4);

const withValues = (values: string): SudokuState => ({ values, notes: new Array<number>(values.length).fill(0) });

describe('findHint', () => {
  it('틀린 숫자가 있으면 wrong이고 hintAction은 null', () => {
    // 칸 1(정답 3)에 2, 칸 6(정답 4)에 1: 가장 작은 번호의 틀린 칸을 짚는다
    const values = P4.givens.split('');
    values[6] = '1';
    values[1] = '2';
    const h = findHint(P4, withValues(values.join('')));
    expect(h).toEqual({ kind: 'wrong', cell: 1 });
    expect(hintMessage(h, GEO4)).toBe('이 칸 숫자를 다시 볼까?');
    expect(hintAction(h)).toBeNull();
  });

  it('빈칸 하나 남은 세로줄이면 "이 세로줄에는 3만 빠졌어!"', () => {
    // 정답에서 칸 1(3)과 칸 2(2)만 비운다: 가로줄 0은 빈칸이 둘, 세로줄 1은 하나
    const values = '4001' + P4.solution.slice(4);
    const h = findHint(P4, withValues(values));
    expect(h).toEqual({ kind: 'single', step: { cell: 1, digit: 3, technique: 'lastInUnit', unit: 5 } });
    expect(hintMessage(h, GEO4)).toBe('이 세로줄에는 3만 빠졌어!');
    expect(hintAction(h)).toEqual({ type: 'set', cell: 1, digit: 3 });
  });

  it('기본 기술로 채울 칸이 없으면 reveal과 정답 숫자', () => {
    // 보통 묶음의 첫 퍼즐을 기본 기술로 막힐 때까지 푼다(첫 고비)
    const { q, a } = bundle.medium[0];
    const p: SudokuPuzzle = { level: 'medium', size: 9, givens: q, solution: a };
    const geo = getGeometry(9);
    const g = parseGrid(q);
    for (let step = findSingle(g, geo); step; step = findSingle(g, geo)) g[step.cell] = step.digit;
    const values = gridToString(g);
    const empty = values.indexOf('0');
    expect(empty).toBeGreaterThanOrEqual(0);

    const h = findHint(p, withValues(values));
    expect(h).toEqual({ kind: 'reveal', cell: empty, digit: Number(a[empty]) });
    expect(hintMessage(h, geo)).toBe('이건 어려운 단계라 하나 알려 줄게!');
    expect(hintAction(h)).toEqual({ type: 'set', cell: empty, digit: Number(a[empty]) });
  });

  it('다 푼 판은 none', () => {
    const h = findHint(P4, withValues(P4.solution));
    expect(h).toEqual({ kind: 'none' });
    expect(hintMessage(h, GEO4)).toBe('벌써 다 풀었어!');
    expect(hintAction(h)).toBeNull();
  });
});

describe('hintMessage', () => {
  const single = (technique: 'lastInUnit' | 'hiddenSingle' | 'nakedSingle', unit: number) =>
    ({ kind: 'single', step: { cell: 0, digit: 7, technique, unit } }) as const;
  const geo = getGeometry(9);

  it('기술과 단위 종류마다 정해진 문구', () => {
    expect(hintMessage(single('lastInUnit', 0), geo)).toBe('이 가로줄에는 7만 빠졌어!');
    expect(hintMessage(single('lastInUnit', 9), geo)).toBe('이 세로줄에는 7만 빠졌어!');
    expect(hintMessage(single('lastInUnit', 18), geo)).toBe('이 상자에는 7만 빠졌어!');
    expect(hintMessage(single('hiddenSingle', 0), geo)).toBe('이 가로줄에서 7이 갈 곳은 여기뿐이야!');
    expect(hintMessage(single('hiddenSingle', 9), geo)).toBe('이 세로줄에서 7이 갈 곳은 여기뿐이야!');
    expect(hintMessage(single('hiddenSingle', 18), geo)).toBe('이 상자에서 7이 갈 곳은 여기뿐이야!');
    expect(hintMessage(single('nakedSingle', 0), geo)).toBe('이 칸에 들어갈 수 있는 숫자는 7뿐이야!');
  });

  it('hiddenSingle의 조사는 숫자 읽는 소리를 따른다: 2가, 7이', () => {
    const two = { kind: 'single', step: { cell: 0, digit: 2, technique: 'hiddenSingle', unit: 0 } } as const;
    expect(hintMessage(two, geo)).toBe('이 가로줄에서 2가 갈 곳은 여기뿐이야!');
    expect(hintMessage(single('hiddenSingle', 0), geo)).toBe('이 가로줄에서 7이 갈 곳은 여기뿐이야!');
  });

  it('subjectParticle: 1~9마다 이/가', () => {
    const got = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(subjectParticle).join('');
    expect(got).toBe('이가이가가이이이가');
  });
});
