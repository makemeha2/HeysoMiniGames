import { describe, expect, it } from 'vitest';
import {
  breakableFrom,
  CELLS,
  createWallGoRules,
  edgeOf,
  EDGES,
  openSides,
  pathsFrom,
  regionsOf,
  scoreOf,
  type WallGoState,
} from './rules';

const at = (row: number, col: number) => (row - 1) * 7 + (col - 1);
const right = (row: number, col: number) => edgeOf(at(row, col), 'right')!;
const down = (row: number, col: number) => edgeOf(at(row, col), 'down')!;
const rules = createWallGoRules(2, false);
const breaking = createWallGoRules(2, true);

function board(over: Partial<WallGoState> = {}, walls: number[] = []): WallGoState {
  const s: WallGoState = {
    pigs: [
      [at(1, 1), at(7, 1)],
      [at(1, 7), at(7, 7)],
    ],
    walls: Array(EDGES).fill(null),
    breaks: [0, 0],
    turn: 0,
    last: null,
    ...over,
  };
  for (const e of walls) s.walls[e] = 1;
  return s;
}
// col열과 그다음 열 사이를 위에서 아래까지 막는다
const column = (col: number) => Array.from({ length: 7 }, (_, i) => right(i + 1, col));

describe('배치', () => {
  it('1번-2번-2번-1번 순서로 놓고, 다 놓으면 1번부터 움직인다', () => {
    for (const [count, order] of [
      [2, [0, 1, 1, 0]],
      [4, [0, 1, 1, 0, 0, 1, 1, 0]],
    ] as const) {
      const r = createWallGoRules(count, false);
      let s = r.init();
      const turns: number[] = [];
      for (let i = 0; i < count * 2; i++) {
        turns.push(s.turn);
        expect(r.outcome(s)).toBeNull(); // 한 사람의 돼지만 있어도 아직 끝이 아니다
        expect(r.isValidState!(s)).toBe(true);
        s = r.apply(s, { kind: 'place', cell: i * 3 });
      }
      expect(turns).toEqual(order);
      expect(s.turn).toBe(0);
      expect(s.pigs.map((p) => p.length)).toEqual([count, count]);
      expect(r.isLegal(s, { kind: 'place', cell: 48 })).toBe(false);
    }
  });

  it('이미 돼지가 있는 칸에는 놓을 수 없고, 다 놓기 전에는 움직일 수 없다', () => {
    const s = rules.apply(rules.init(), { kind: 'place', cell: 5 });
    expect(rules.isLegal(s, { kind: 'place', cell: 5 })).toBe(false);
    expect(rules.isLegal({ ...s, turn: 0 }, { kind: 'turn', path: [5], wall: 5, broken: null })).toBe(false);
  });
});

describe('이동', () => {
  it('0~2칸 갈 수 있다', () => {
    const s = board({ pigs: [[at(4, 4), at(7, 1)], [at(1, 7), at(7, 7)]] });
    // 제자리 1 + 한 칸 4 + 두 칸 8
    expect(pathsFrom(s, at(4, 4)).size).toBe(13);
  });

  it('다른 돼지와 벽을 지나갈 수 없다', () => {
    const s = board({ pigs: [[at(1, 1), at(1, 2)], [at(7, 7), at(7, 6)]] }, [down(1, 1)]);
    expect([...pathsFrom(s, at(1, 1)).keys()]).toEqual([at(1, 1)]);
    expect(rules.isLegal(s, { kind: 'turn', path: [at(1, 1), at(1, 2), at(1, 3)], wall: right(1, 3), broken: null })).toBe(false);
    expect(rules.isLegal(s, { kind: 'turn', path: [at(1, 1), at(2, 1)], wall: down(2, 1), broken: null })).toBe(false);
  });

  it('상대 돼지나 떨어진 칸, 세 칸은 안 된다', () => {
    const s = board();
    expect(rules.isLegal(s, { kind: 'turn', path: [at(1, 7)], wall: down(1, 7), broken: null })).toBe(false);
    expect(rules.isLegal(s, { kind: 'turn', path: [at(1, 1), at(2, 2)], wall: down(2, 2), broken: null })).toBe(false);
    expect(
      rules.isLegal(s, { kind: 'turn', path: [at(1, 1), at(1, 2), at(1, 3), at(1, 4)], wall: down(1, 4), broken: null }),
    ).toBe(false);
  });
});

describe('벽', () => {
  it('도착한 칸의 빈 면에만 세운다. 판 가장자리와 이미 있는 벽은 안 된다', () => {
    const s = board({}, [right(1, 1)]);
    expect(openSides(s, at(1, 1))).toEqual(['down']);
    const stay = { kind: 'turn' as const, path: [at(1, 1)], broken: null };
    expect(rules.isLegal(s, { ...stay, wall: right(1, 1) })).toBe(false);
    expect(rules.isLegal(s, { ...stay, wall: down(3, 3) })).toBe(false);
    const next = rules.apply(s, { ...stay, wall: down(1, 1) });
    expect(next.walls[down(1, 1)]).toBe(0);
    expect(next.turn).toBe(1);
    expect(s.walls[down(1, 1)]).toBeNull(); // 원래 상태는 그대로
  });
});

describe('벽 부수기', () => {
  const s = board({ breaks: [1, 0] }, [right(1, 1)]);
  const move = { kind: 'turn' as const, path: [at(1, 1), at(1, 2)], wall: right(1, 2), broken: right(1, 1) };

  it('길을 막은 벽을 한 번 부수고 지나간다', () => {
    expect(breakableFrom(s, at(1, 1))).toEqual([right(1, 1)]);
    expect(breaking.isLegal(s, move)).toBe(true);
    const next = breaking.apply(s, move);
    expect(next.walls[right(1, 1)]).toBeNull();
    expect(next.breaks).toEqual([0, 0]);
    expect(next.pigs[0]).toContain(at(1, 2));
  });

  it('부순 자리에 다시 벽을 세울 수 있다', () => {
    const next = breaking.apply(s, { ...move, wall: right(1, 1) });
    expect(next.walls[right(1, 1)]).toBe(0);
  });

  it('횟수가 없거나, 지나가지 않는 벽이면 안 된다', () => {
    expect(breaking.isLegal({ ...s, breaks: [0, 0] }, move)).toBe(false);
    expect(breakableFrom({ ...s, breaks: [0, 0] }, at(1, 1))).toEqual([]);
    expect(breaking.isLegal(s, { ...move, path: [at(1, 1), at(2, 1)], wall: down(2, 1) })).toBe(false);
  });

  it('부수는 길만 찾는다', () => {
    const through = pathsFrom(s, at(1, 1), right(1, 1));
    expect(through.get(at(1, 2))).toEqual([at(1, 1), at(1, 2)]);
    expect(through.has(at(2, 1))).toBe(false);
    for (const path of through.values()) expect(path).toContain(at(1, 2));
  });
});

describe('끝과 점수', () => {
  it('벽으로 나뉘기 전에는 끝나지 않는다', () => {
    expect(rules.outcome(board({}, column(3).slice(1)))).toBeNull();
  });

  it('땅이 나뉘면 넓은 쪽이 이긴다', () => {
    const s = board({}, column(3));
    expect(scoreOf(s).total).toEqual([21, 28]);
    expect(rules.outcome(s)).toEqual({ kind: 'win', winner: 1 });
  });

  it('돼지가 없는 땅은 누구의 것도 아니다', () => {
    const s = board({}, [...column(3), ...column(4)]);
    expect(scoreOf(s).total).toEqual([21, 21]);
    expect(regionsOf(s).filter((r) => r.owner === null && !r.shared)).toHaveLength(1);
    expect(rules.outcome(s)).toEqual({ kind: 'draw' });
  });

  it('칸이 같으면 가장 넓은 땅을 견준다', () => {
    const s = board({}, [...column(3), ...column(4), ...[1, 2, 3].map((c) => down(3, c))]);
    expect(scoreOf(s)).toEqual({ total: [21, 21], largest: [12, 21] });
    expect(rules.outcome(s)).toEqual({ kind: 'win', winner: 1 });
  });

  it('땅은 돼지에게서 가까운 칸부터 늘어놓는다', () => {
    const [first] = regionsOf(board({}, column(3)));
    expect(first.cells[0]).toBe(at(1, 1));
    expect(first.cells.slice(1, 3).sort((a, b) => a - b)).toEqual([at(1, 2), at(2, 1)]);
  });
});

describe('아무렇게나 끝까지 두기', () => {
  // 씨앗이 있는 간단한 난수(테스트가 매번 같은 판을 두게)
  const randomFrom = (seed: number) => () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };

  it.each([
    [2, false],
    [4, false],
    [2, true],
    [4, true],
  ] as const)('돼지 %i마리, 벽 부수기 %s: 언제나 끝나고, 둘 곳이 없는 차례는 오지 않는다', (count, wallBreak) => {
    const r = createWallGoRules(count, wallBreak);
    let problems = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const random = randomFrom(seed * 7919);
      let s = r.init();
      let turns = 0;
      while (r.outcome(s) === null && turns < 120) {
        const moves = r.legalMoves(s);
        if (moves.length === 0) break;
        const m = moves[Math.floor(random() * moves.length)];
        if (!r.isLegal(s, m)) problems++;
        s = r.apply(s, m);
        if (!r.isValidState!(s)) problems++;
        turns++;
      }
      expect(r.outcome(s)).not.toBeNull();
      expect(regionsOf(s).reduce((n, g) => n + g.cells.length, 0)).toBe(CELLS);
    }
    expect(problems).toBe(0);
  });
});

describe('저장된 판 검사', () => {
  it('깨졌거나 다른 설정의 판은 거른다', () => {
    const ok = board();
    const valid = rules.isValidState!;
    const wallAt = (cell: number) => ok.walls.map((_, e) => (e === cell ? 0 : null));
    expect(valid(ok)).toBe(true);
    expect(valid(JSON.parse(JSON.stringify(ok)))).toBe(true);
    expect(valid(null)).toBe(false);
    expect(valid({ ...ok, pigs: [[1, 1], [2, 3]] })).toBe(false);
    expect(valid({ ...ok, pigs: [[1, 2, 3], [4]] })).toBe(false);
    expect(valid({ ...ok, pigs: [[1, 49], [2, 3]] })).toBe(false);
    expect(valid({ ...ok, breaks: [1, 0] })).toBe(false);
    expect(breaking.isValidState!({ ...ok, breaks: [1, 0] })).toBe(true);
    expect(valid({ ...ok, walls: wallAt(0) })).toBe(true);
    expect(valid({ ...ok, walls: wallAt(at(1, 7)) })).toBe(false); // 오른쪽 끝 칸의 오른쪽은 판 가장자리
    expect(valid({ ...ok, last: { path: [], wall: null, broken: null } })).toBe(false);
    // 4마리 판이면 아직 놓는 중이라 벽이 있을 수 없다
    expect(createWallGoRules(4, false).isValidState!({ ...ok, walls: wallAt(0) })).toBe(false);
  });
});
