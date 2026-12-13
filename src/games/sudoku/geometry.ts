// 스도쿠 판의 모양(줄·상자·이웃 칸). 순수 로직이라 node로도 바로 불러 쓸 수 있다.

export type Size = 4 | 6 | 9;

/** 판: 길이 n², 0은 빈칸. 칸 번호는 row * n + col */
export type Grid = number[];

export interface Geometry {
  size: Size;
  boxRows: number;
  boxCols: number;
  /** 가로줄 0..n-1, 세로줄 0..n-1, 상자 0..n-1(왼쪽 위부터 가로로) 순서 */
  units: number[][];
  unitKinds: ('row' | 'col' | 'box')[];
  /** 칸마다 [가로줄, 세로줄, 상자]의 units 번호 */
  unitsOf: number[][];
  /** 칸마다 같은 줄·상자에 있는 다른 칸들(작은 번호부터) */
  peers: number[][];
}

const BOX_SHAPE: Record<Size, [number, number]> = { 4: [2, 2], 6: [2, 3], 9: [3, 3] };

const cache = new Map<Size, Geometry>();

function build(size: Size): Geometry {
  const n = size;
  const [boxRows, boxCols] = BOX_SHAPE[size];
  const boxesAcross = n / boxCols;
  const units: number[][] = [];
  const unitKinds: ('row' | 'col' | 'box')[] = [];
  for (let r = 0; r < n; r++) {
    units.push(Array.from({ length: n }, (_, c) => r * n + c));
    unitKinds.push('row');
  }
  for (let c = 0; c < n; c++) {
    units.push(Array.from({ length: n }, (_, r) => r * n + c));
    unitKinds.push('col');
  }
  for (let b = 0; b < n; b++) {
    const top = Math.floor(b / boxesAcross) * boxRows;
    const left = (b % boxesAcross) * boxCols;
    const cells: number[] = [];
    for (let r = top; r < top + boxRows; r++) {
      for (let c = left; c < left + boxCols; c++) cells.push(r * n + c);
    }
    units.push(cells);
    unitKinds.push('box');
  }
  const unitsOf: number[][] = Array.from({ length: n * n }, () => []);
  units.forEach((cells, u) => cells.forEach((cell) => unitsOf[cell].push(u)));
  const peers = unitsOf.map((us, cell) => {
    const set = new Set<number>();
    for (const u of us) for (const p of units[u]) if (p !== cell) set.add(p);
    return [...set].sort((a, b) => a - b);
  });
  return { size, boxRows, boxCols, units, unitKinds, unitsOf, peers };
}

/** 크기마다 한 번만 만들어 둔다 */
export function getGeometry(size: Size): Geometry {
  let geo = cache.get(size);
  if (!geo) {
    geo = build(size);
    cache.set(size, geo);
  }
  return geo;
}

/** "530070000..." 같은 문자열을 판으로. '0'이나 '.'은 빈칸 */
export function parseGrid(s: string): Grid {
  return [...s].map((ch) => (ch === '.' ? 0 : Number(ch)));
}

export function gridToString(g: Grid): string {
  return g.join('');
}
