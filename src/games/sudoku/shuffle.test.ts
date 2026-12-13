import { describe, expect, it } from 'vitest';
import { getGeometry, parseGrid, type Size } from './geometry.ts';
import { LEVELS, LEVEL_ORDER } from './levels.ts';
import puzzles from './puzzles.json';
import { shufflePuzzle, type RawPuzzle } from './shuffle.ts';
import { countSolutions, grade } from './solver.ts';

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

const bundle = puzzles as Record<string, RawPuzzle[]>;
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

/** 크기마다 단계별 첫 퍼즐(9×9는 쉬움·보통·어려움 하나씩) */
function samplesOf(size: Size) {
  return LEVEL_ORDER.filter((level) => LEVELS[level].size === size).map((level) => ({
    puzzle: bundle[level][0],
    tier: LEVELS[level].tier,
  }));
}

/** 완성된 판이 규칙에 맞는지: 모든 줄·상자에 1..n이 한 번씩 */
function isValidSolution(a: string, size: Size): boolean {
  const geo = getGeometry(size);
  const g = parseGrid(a);
  return geo.units.every((unit) => {
    const seen = new Set(unit.map((cell) => g[cell]));
    return seen.size === size && !seen.has(0);
  });
}

describe('shufflePuzzle', () => {
  it.each([4, 6, 9] as const)(
    '%i×%i: 섞어도 정답이 규칙에 맞고, 문제의 해가 하나이고 그것이 정답이며, 난이도가 같다',
    (size) => {
      const geo = getGeometry(size);
      for (const { puzzle, tier } of samplesOf(size)) {
        expect(grade(parseGrid(puzzle.q), geo)).toBe(tier);
        for (const seed of SEEDS) {
          const out = shufflePuzzle(puzzle, size, mulberry32(seed));
          expect(out.q).toHaveLength(size * size);
          expect(isValidSolution(out.a, size)).toBe(true);
          const q = parseGrid(out.q);
          expect(countSolutions(q, geo)).toBe(1);
          // 해가 하나뿐이므로, 정답을 넣은 판도 해가 하나(=정답이 그 해)
          expect(countSolutions(parseGrid(out.a), geo)).toBe(1);
          expect(grade(q, geo)).toBe(tier);
        }
      }
    },
  );

  it('6×6: 섞은 결과에서 상자(2행×3열)마다 1~6이 한 번씩 있다', () => {
    const geo = getGeometry(6);
    const puzzle = bundle.p6[0];
    let changed = 0;
    for (const seed of SEEDS) {
      const out = shufflePuzzle(puzzle, 6, mulberry32(seed));
      if (out.a !== puzzle.a) changed++;
      const a = parseGrid(out.a);
      for (let b = 0; b < 6; b++) {
        const top = Math.floor(b / 2) * 2;
        const left = (b % 2) * 3;
        const digits = new Set<number>();
        for (let r = top; r < top + 2; r++) for (let c = left; c < left + 3; c++) digits.add(a[r * 6 + c]);
        expect([...digits].sort()).toEqual([1, 2, 3, 4, 5, 6]);
      }
      expect(geo.units.slice(12).every((unit) => new Set(unit.map((cell) => a[cell])).size === 6)).toBe(true);
    }
    expect(changed).toBeGreaterThan(15); // 실제로 섞인다
  });

  it('주어진 숫자 자리는 섞은 정답과 일치한다', () => {
    for (const size of [4, 6, 9] as const) {
      for (const { puzzle } of samplesOf(size)) {
        const givens = [...puzzle.q].filter((ch) => ch !== '0').length;
        for (const seed of SEEDS) {
          const out = shufflePuzzle(puzzle, size, mulberry32(seed));
          const q = [...out.q];
          expect(q.filter((ch) => ch !== '0')).toHaveLength(givens);
          q.forEach((ch, cell) => {
            if (ch !== '0') expect(ch).toBe(out.a[cell]);
          });
        }
      }
    }
  });
});
