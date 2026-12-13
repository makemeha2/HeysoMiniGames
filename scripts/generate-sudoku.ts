// 스도쿠 퍼즐 묶음 만들기: node scripts/generate-sudoku.ts [시드]
// 결과는 src/games/sudoku/puzzles.json. 같은 시드면 늘 같은 묶음이 나온다.
import { writeFileSync } from 'node:fs';
import { getGeometry, gridToString, type Geometry, type Grid } from '../src/games/sudoku/geometry.ts';
import { LEVELS, LEVEL_ORDER, type Level } from '../src/games/sudoku/levels.ts';
import type { RawPuzzle } from '../src/games/sudoku/shuffle.ts';
import { countSolutions, grade } from '../src/games/sudoku/solver.ts';

export const COUNTS: Record<Level, number> = { p4: 50, p6: 100, easy: 200, medium: 200, hard: 200 };
const DEFAULT_SEED = 20261213;
/** 단계마다 시도 횟수 상한 = 필요한 개수 × 이 값 */
const ATTEMPTS_PER_PUZZLE = 2000;
const OUT = new URL('../src/games/sudoku/puzzles.json', import.meta.url);

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 빈 판을 무작위 순서의 백트래킹으로 채운다 */
function randomSolution(geo: Geometry, random: () => number): Grid {
  const g: Grid = new Array<number>(geo.size * geo.size).fill(0);
  const digits = Array.from({ length: geo.size }, (_, i) => i + 1);
  const fill = (cell: number): boolean => {
    if (cell === g.length) return true;
    for (const d of shuffled(digits, random)) {
      if (geo.peers[cell].some((p) => g[p] === d)) continue;
      g[cell] = d;
      if (fill(cell + 1)) return true;
    }
    g[cell] = 0;
    return false;
  };
  fill(0);
  return g;
}

/** 퍼즐 하나 시도. 목표 개수까지 못 지우거나 난이도가 다르면 null */
export function tryPuzzle(level: Level, random: () => number): RawPuzzle | null {
  const { size, tier, givens } = LEVELS[level];
  const geo = getGeometry(size);
  const solution = randomSolution(geo, random);
  const target = givens[0] + Math.floor(random() * (givens[1] - givens[0] + 1));
  const q = solution.slice();
  let left = q.length;
  for (const cell of shuffled([...q.keys()], random)) {
    if (left === target) break;
    q[cell] = 0;
    if (countSolutions(q, geo) === 1) left--;
    else q[cell] = solution[cell];
  }
  if (left !== target || grade(q, geo) !== tier) return null;
  return { q: gridToString(q), a: gridToString(solution) };
}

function generateLevel(level: Level, random: () => number): RawPuzzle[] {
  const need = COUNTS[level];
  const limit = need * ATTEMPTS_PER_PUZZLE;
  const seen = new Set<string>();
  const out: RawPuzzle[] = [];
  const started = Date.now();
  let attempts = 0;
  while (out.length < need) {
    if (attempts >= limit) {
      console.error(`${level}: 시도 상한(${limit})에 닿음. 모인 개수 ${out.length}/${need}`);
      process.exit(1);
    }
    attempts++;
    const p = tryPuzzle(level, random);
    if (!p || seen.has(p.q)) continue;
    seen.add(p.q);
    out.push(p);
    if (out.length % 20 === 0 || out.length === need) {
      const sec = ((Date.now() - started) / 1000).toFixed(1);
      console.log(`${level}: ${out.length}/${need} (시도 ${attempts}, ${sec}초)`);
    }
  }
  return out;
}

function main(): void {
  const seed = process.argv[2] ? Number(process.argv[2]) : DEFAULT_SEED;
  if (!Number.isInteger(seed)) {
    console.error(`시드는 정수여야 한다: ${process.argv[2]}`);
    process.exit(1);
  }
  const random = mulberry32(seed);
  const lines: string[] = [];
  for (const level of LEVEL_ORDER) {
    const entries = generateLevel(level, random).map((p) => JSON.stringify(p));
    lines.push(`${JSON.stringify(level)}: [\n${entries.join(',\n')}\n]`);
  }
  writeFileSync(OUT, `{\n${lines.join(',\n')}\n}\n`);
  console.log(`시드 ${seed}로 ${OUT.pathname} 작성 완료`);
}

if (import.meta.main) main();
