// 스도쿠 풀이기: 해 세기(백트래킹), 사람처럼 푸는 난이도 판정, 힌트용 한 수 찾기.
// 숫자 d의 후보는 비트 1 << (d - 1)로 나타낸다.
import type { Geometry, Grid } from './geometry.ts';

export type Technique =
  | 'lastInUnit'
  | 'hiddenSingle'
  | 'nakedSingle'
  | 'pointing'
  | 'claiming'
  | 'nakedPair'
  | 'hiddenPair'
  | 'nakedTriple'
  | 'hiddenTriple'
  | 'xWing';

export type Tier = 'basic' | 'medium' | 'hard';

/** 쉬운 것부터. grade는 이 순서대로 적용한다 */
export const TECHNIQUES: readonly Technique[] = [
  'lastInUnit',
  'hiddenSingle',
  'nakedSingle',
  'pointing',
  'claiming',
  'nakedPair',
  'hiddenPair',
  'nakedTriple',
  'hiddenTriple',
  'xWing',
];

export const TIER_OF: Record<Technique, Tier> = {
  lastInUnit: 'basic',
  hiddenSingle: 'basic',
  nakedSingle: 'basic',
  pointing: 'medium',
  claiming: 'medium',
  nakedPair: 'medium',
  hiddenPair: 'medium',
  nakedTriple: 'hard',
  hiddenTriple: 'hard',
  xWing: 'hard',
};

const TIER_RANK: Record<Tier, number> = { basic: 0, medium: 1, hard: 2 };

export interface SingleStep {
  cell: number;
  digit: number;
  technique: 'lastInUnit' | 'hiddenSingle' | 'nakedSingle';
  /** units의 번호. nakedSingle이면 그 칸의 가로줄 */
  unit: number;
}

const POP = new Uint8Array(1 << 9);
for (let m = 1; m < POP.length; m++) POP[m] = POP[m >> 1] + (m & 1);

const bit = (d: number) => 1 << (d - 1);
const lowDigit = (mask: number) => 31 - Math.clz32(mask & -mask) + 1;
const fullMask = (geo: Geometry) => (1 << geo.size) - 1;

/** 판의 숫자만으로 칸마다 후보를 계산한다. 채운 칸은 0. 숫자가 겹치면 null */
function baseCandidates(g: Grid, geo: Geometry): number[] | null {
  const used = new Array<number>(geo.units.length).fill(0);
  for (let u = 0; u < geo.units.length; u++) {
    for (const cell of geo.units[u]) {
      const v = g[cell];
      if (!v) continue;
      if (used[u] & bit(v)) return null;
      used[u] |= bit(v);
    }
  }
  const full = fullMask(geo);
  return g.map((v, cell) => {
    if (v) return 0;
    const [r, c, b] = geo.unitsOf[cell];
    return full & ~(used[r] | used[c] | used[b]);
  });
}

/** 해의 개수를 limit까지만 센다(후보가 가장 적은 칸부터 백트래킹). 숫자가 겹치면 0 */
export function countSolutions(g: Grid, geo: Geometry, limit = 2): number {
  const n = geo.size;
  const full = fullMask(geo);
  const grid = g.slice();
  const rowM = new Array<number>(n).fill(0);
  const colM = new Array<number>(n).fill(0);
  const boxM = new Array<number>(n).fill(0);
  const boxOf = grid.map((_, cell) => geo.unitsOf[cell][2] - 2 * n);
  for (let cell = 0; cell < grid.length; cell++) {
    const v = grid[cell];
    if (!v) continue;
    const r = Math.floor(cell / n);
    const c = cell % n;
    const m = bit(v);
    if ((rowM[r] | colM[c] | boxM[boxOf[cell]]) & m) return 0;
    rowM[r] |= m;
    colM[c] |= m;
    boxM[boxOf[cell]] |= m;
  }
  let count = 0;
  const search = (): void => {
    let best = -1;
    let bestMask = 0;
    let bestPop = 99;
    for (let cell = 0; cell < grid.length; cell++) {
      if (grid[cell]) continue;
      const mask = full & ~(rowM[Math.floor(cell / n)] | colM[cell % n] | boxM[boxOf[cell]]);
      const p = POP[mask];
      if (p < bestPop) {
        best = cell;
        bestMask = mask;
        bestPop = p;
        if (p <= 1) break;
      }
    }
    if (best < 0) {
      count++;
      return;
    }
    const r = Math.floor(best / n);
    const c = best % n;
    const b = boxOf[best];
    let mask = bestMask;
    while (mask && count < limit) {
      const m = mask & -mask;
      mask &= ~m;
      grid[best] = lowDigit(m);
      rowM[r] |= m;
      colM[c] |= m;
      boxM[b] |= m;
      search();
      rowM[r] &= ~m;
      colM[c] &= ~m;
      boxM[b] &= ~m;
    }
    grid[best] = 0;
  };
  search();
  return count;
}

// ---- 난이도 판정 ----

/** grade 안에서 쓰는 상태: 판과 칸마다 남은 후보(지운 후보 포함) */
interface State {
  geo: Geometry;
  grid: Grid;
  cand: number[];
  /** 후보가 하나도 없는 빈칸이 생겼는지 */
  broken: boolean;
}

function place(s: State, cell: number, digit: number): void {
  const m = bit(digit);
  s.grid[cell] = digit;
  s.cand[cell] = 0;
  for (const p of s.geo.peers[cell]) {
    if (s.grid[p] || !(s.cand[p] & m)) continue;
    s.cand[p] &= ~m;
    if (!s.cand[p]) s.broken = true;
  }
}

/** 후보 지우기. 무언가 지웠으면 true */
function eliminate(s: State, cells: number[], mask: number): boolean {
  let changed = false;
  for (const cell of cells) {
    if (s.grid[cell] || !(s.cand[cell] & mask)) continue;
    s.cand[cell] &= ~mask;
    if (!s.cand[cell]) s.broken = true;
    changed = true;
  }
  return changed;
}

/** 줄 안에서 숫자 d가 갈 수 있는 칸들 */
function placesOf(s: State, unit: number[], m: number): number[] {
  const out: number[] = [];
  for (const cell of unit) if (!s.grid[cell] && s.cand[cell] & m) out.push(cell);
  return out;
}

function unitHas(s: State, unit: number[], digit: number): boolean {
  for (const cell of unit) if (s.grid[cell] === digit) return true;
  return false;
}

function applyLastInUnit(s: State): boolean {
  for (const unit of s.geo.units) {
    let empty = -1;
    let emptyCount = 0;
    for (const cell of unit) {
      if (!s.grid[cell]) {
        empty = cell;
        emptyCount++;
      }
    }
    if (emptyCount === 1 && POP[s.cand[empty]] === 1) {
      place(s, empty, lowDigit(s.cand[empty]));
      return true;
    }
  }
  return false;
}

function applyHiddenSingle(s: State): boolean {
  for (const unit of s.geo.units) {
    for (let d = 1; d <= s.geo.size; d++) {
      const places = placesOf(s, unit, bit(d));
      if (places.length === 1) {
        place(s, places[0], d);
        return true;
      }
      if (places.length === 0 && !unitHas(s, unit, d)) s.broken = true;
    }
  }
  return false;
}

function applyNakedSingle(s: State): boolean {
  for (let cell = 0; cell < s.grid.length; cell++) {
    if (!s.grid[cell] && POP[s.cand[cell]] === 1) {
      place(s, cell, lowDigit(s.cand[cell]));
      return true;
    }
  }
  return false;
}

/** 두 단위 a, b가 겹칠 때: a 안에서 d가 b와 겹친 칸에만 있으면 b의 나머지 칸에서 d를 지운다 */
function lockedCandidates(s: State, fromKind: 'box' | 'line'): boolean {
  const { units, unitKinds, unitsOf } = s.geo;
  for (let a = 0; a < units.length; a++) {
    const isBox = unitKinds[a] === 'box';
    if ((fromKind === 'box') !== isBox) continue;
    for (let d = 1; d <= s.geo.size; d++) {
      const m = bit(d);
      const places = placesOf(s, units[a], m);
      if (places.length < 2) continue;
      // 겹치는 상대 단위: 상자에서 시작하면 가로줄·세로줄, 줄에서 시작하면 상자
      const slots = isBox ? [0, 1] : [2];
      for (const slot of slots) {
        const target = unitsOf[places[0]][slot];
        if (!places.every((cell) => unitsOf[cell][slot] === target)) continue;
        const others = units[target].filter((cell) => !units[a].includes(cell));
        if (eliminate(s, others, m)) return true;
      }
    }
  }
  return false;
}

function combinations(items: number[], k: number): number[][] {
  const out: number[][] = [];
  const pick = (start: number, acc: number[]) => {
    if (acc.length === k) {
      out.push(acc.slice());
      return;
    }
    for (let i = start; i < items.length; i++) {
      acc.push(items[i]);
      pick(i + 1, acc);
      acc.pop();
    }
  };
  pick(0, []);
  return out;
}

/** 줄 안의 빈칸 k개의 후보를 합쳐 숫자가 k개뿐이면, 다른 칸에서 그 숫자들을 지운다 */
function nakedSubset(s: State, k: number): boolean {
  for (const unit of s.geo.units) {
    const empties = unit.filter((cell) => !s.grid[cell] && POP[s.cand[cell]] <= k);
    if (empties.length < k) continue;
    for (const group of combinations(empties, k)) {
      let union = 0;
      for (const cell of group) union |= s.cand[cell];
      if (POP[union] !== k) continue;
      const others = unit.filter((cell) => !group.includes(cell));
      if (eliminate(s, others, union)) return true;
    }
  }
  return false;
}

/** 줄 안에서 숫자 k개가 갈 수 있는 칸이 합쳐 k칸뿐이면, 그 칸들에서 다른 후보를 지운다 */
function hiddenSubset(s: State, k: number): boolean {
  for (const unit of s.geo.units) {
    const digits: number[] = [];
    const placeMask = new Map<number, number[]>();
    for (let d = 1; d <= s.geo.size; d++) {
      const places = placesOf(s, unit, bit(d));
      if (places.length >= 2 && places.length <= k) {
        digits.push(d);
        placeMask.set(d, places);
      }
    }
    if (digits.length < k) continue;
    for (const group of combinations(digits, k)) {
      const cells = new Set<number>();
      for (const d of group) for (const cell of placeMask.get(d)!) cells.add(cell);
      if (cells.size !== k) continue;
      let keep = 0;
      for (const d of group) keep |= bit(d);
      if (eliminate(s, [...cells], fullMask(s.geo) & ~keep)) return true;
    }
  }
  return false;
}

/** 두 가로줄(세로줄)에서 숫자 d가 같은 두 세로줄(가로줄)에만 있으면, 그 세로줄(가로줄)의 다른 칸에서 d를 지운다 */
function applyXWing(s: State): boolean {
  const n = s.geo.size;
  const { units } = s.geo;
  for (const base of [0, n]) {
    const cover = base === 0 ? n : 0; // 가로줄을 보면 세로줄을 지우고, 반대도 같다
    for (let d = 1; d <= n; d++) {
      const m = bit(d);
      const lines: { line: number; pos: number[] }[] = [];
      for (let i = 0; i < n; i++) {
        const places = placesOf(s, units[base + i], m);
        if (places.length === 2) {
          lines.push({ line: i, pos: places.map((cell) => (base === 0 ? cell % n : Math.floor(cell / n))) });
        }
      }
      for (let a = 0; a < lines.length; a++) {
        for (let b = a + 1; b < lines.length; b++) {
          const [p0, p1] = lines[a].pos;
          if (lines[b].pos[0] !== p0 || lines[b].pos[1] !== p1) continue;
          const keepLines = [lines[a].line, lines[b].line];
          const others = [...units[cover + p0], ...units[cover + p1]].filter((cell) => {
            const line = base === 0 ? Math.floor(cell / n) : cell % n;
            return !keepLines.includes(line);
          });
          if (eliminate(s, others, m)) return true;
        }
      }
    }
  }
  return false;
}

const APPLY: Record<Technique, (s: State) => boolean> = {
  lastInUnit: applyLastInUnit,
  hiddenSingle: applyHiddenSingle,
  nakedSingle: applyNakedSingle,
  pointing: (s) => lockedCandidates(s, 'box'),
  claiming: (s) => lockedCandidates(s, 'line'),
  nakedPair: (s) => nakedSubset(s, 2),
  hiddenPair: (s) => hiddenSubset(s, 2),
  nakedTriple: (s) => nakedSubset(s, 3),
  hiddenTriple: (s) => hiddenSubset(s, 3),
  xWing: applyXWing,
};

export interface GradeOptions {
  /** 쓸 수 있는 기술만 고른다(테스트에서 "앞 단계 기술로는 막힌다"를 확인할 때). 기본은 모두 */
  techniques?: readonly Technique[];
}

/**
 * 쉬운 기술부터 적용하고, 진전이 생기면 다시 처음 기술부터 적용한다.
 * 끝까지 풀리면 실제로 쓴 가장 어려운 단계를, 막히거나 모순이면 null을 돌려준다.
 * 한 칸 기술(single)은 숫자를 채우고, 나머지 기술은 후보만 지운다.
 */
export function grade(g: Grid, geo: Geometry, options: GradeOptions = {}): Tier | null {
  const cand = baseCandidates(g, geo);
  if (!cand) return null;
  const s: State = { geo, grid: g.slice(), cand, broken: false };
  if (s.grid.some((v, cell) => !v && !cand[cell])) return null;
  const allowed = options.techniques;
  const order = allowed ? TECHNIQUES.filter((t) => allowed.includes(t)) : TECHNIQUES;
  let hardest: Tier = 'basic';
  while (s.grid.includes(0)) {
    let progressed = false;
    for (const t of order) {
      if (APPLY[t](s)) {
        if (TIER_RANK[TIER_OF[t]] > TIER_RANK[hardest]) hardest = TIER_OF[t];
        progressed = true;
        break;
      }
      if (s.broken) return null;
    }
    if (s.broken || !progressed) return null;
  }
  return hardest;
}

// ---- 힌트용 한 수 ----

/**
 * 판의 숫자만으로 후보를 계산해 기본 기술로 채울 수 있는 한 칸을 찾는다.
 * 순서: lastInUnit → hiddenSingle → nakedSingle. 같은 기술 안에서는 칸 번호가 작은 것부터,
 * 한 칸에서는 가로줄 → 세로줄 → 상자 순서로 근거 단위를 고른다. 숫자가 겹치는 판이면 null.
 */
export function findSingle(g: Grid, geo: Geometry): SingleStep | null {
  const cand = baseCandidates(g, geo);
  if (!cand) return null;
  const { units, unitsOf } = geo;
  const emptiesIn = (u: number) => units[u].filter((cell) => !g[cell]);

  for (let cell = 0; cell < g.length; cell++) {
    if (g[cell] || POP[cand[cell]] !== 1) continue;
    for (const u of unitsOf[cell]) {
      if (emptiesIn(u).length === 1) {
        return { cell, digit: lowDigit(cand[cell]), technique: 'lastInUnit', unit: u };
      }
    }
  }
  for (let cell = 0; cell < g.length; cell++) {
    if (g[cell]) continue;
    for (let d = 1; d <= geo.size; d++) {
      const m = bit(d);
      if (!(cand[cell] & m)) continue;
      for (const u of unitsOf[cell]) {
        if (units[u].every((other) => other === cell || g[other] || !(cand[other] & m))) {
          return { cell, digit: d, technique: 'hiddenSingle', unit: u };
        }
      }
    }
  }
  for (let cell = 0; cell < g.length; cell++) {
    if (!g[cell] && POP[cand[cell]] === 1) {
      return { cell, digit: lowDigit(cand[cell]), technique: 'nakedSingle', unit: unitsOf[cell][0] };
    }
  }
  return null;
}
