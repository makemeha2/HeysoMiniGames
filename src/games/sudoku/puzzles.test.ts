import { describe, expect, it } from 'vitest';
import { getGeometry, parseGrid } from './geometry.ts';
import { LEVELS, LEVEL_ORDER, type Level } from './levels.ts';
import puzzles from './puzzles.json';
import type { RawPuzzle } from './shuffle.ts';
import { countSolutions, grade } from './solver.ts';

const bundle = puzzles as Record<string, RawPuzzle[]>;

const COUNTS: Record<Level, number> = { p4: 50, p6: 100, easy: 200, medium: 200, hard: 200 };

describe('퍼즐 묶음', () => {
  it('단계마다 정해진 개수이고 중복이 없다', () => {
    expect(Object.keys(bundle).sort()).toEqual([...LEVEL_ORDER].sort());
    for (const level of LEVEL_ORDER) {
      expect(bundle[level], level).toHaveLength(COUNTS[level]);
      expect(new Set(bundle[level].map((p) => p.q)).size, level).toBe(COUNTS[level]);
    }
  });

  it('모든 퍼즐: 길이와 글자가 맞고, a가 완성된 올바른 판, q의 숫자가 a와 일치, countSolutions(q) === 1', () => {
    for (const level of LEVEL_ORDER) {
      const { size } = LEVELS[level];
      const geo = getGeometry(size);
      const qPattern = new RegExp(`^[0-${size}]{${size * size}}$`);
      const aPattern = new RegExp(`^[1-${size}]{${size * size}}$`);
      for (const { q, a } of bundle[level]) {
        expect(q, level).toMatch(qPattern);
        expect(a, level).toMatch(aPattern);
        const ag = parseGrid(a);
        const valid = geo.units.every((unit) => new Set(unit.map((cell) => ag[cell])).size === size);
        expect(valid, `${level} ${a}`).toBe(true);
        for (let cell = 0; cell < q.length; cell++) {
          if (q[cell] !== '0') expect(q[cell]).toBe(a[cell]);
        }
        expect(countSolutions(parseGrid(q), geo), `${level} ${q}`).toBe(1);
      }
    }
  });

  it('모든 퍼즐: grade(q)가 LEVELS[level].tier와 같고, 주어진 숫자 수가 givens 범위 안', () => {
    for (const level of LEVEL_ORDER) {
      const { size, tier, givens } = LEVELS[level];
      const geo = getGeometry(size);
      for (const { q } of bundle[level]) {
        expect(grade(parseGrid(q), geo), `${level} ${q}`).toBe(tier);
        const count = [...q].filter((ch) => ch !== '0').length;
        expect(count, `${level} ${q}`).toBeGreaterThanOrEqual(givens[0]);
        expect(count, `${level} ${q}`).toBeLessThanOrEqual(givens[1]);
      }
    }
  });
});
