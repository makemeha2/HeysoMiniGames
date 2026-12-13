import { describe, expect, it } from 'vitest';
import { getGeometry, gridToString, parseGrid } from './geometry.ts';
import { countSolutions, findSingle, grade, type Technique } from './solver.ts';

const geo9 = getGeometry(9);

const BASIC: Technique[] = ['lastInUnit', 'hiddenSingle', 'nakedSingle'];
const MEDIUM: Technique[] = [...BASIC, 'pointing', 'claiming', 'nakedPair', 'hiddenPair'];

// 테스트용 고정 퍼즐(모두 해가 하나이고, 숫자를 하나만 지워도 해가 여럿이 되는 최소 퍼즐)
const BASIC_PUZZLE = '506082900040000630800070010060000000000140090900000400001000000029006000000000507';
const POINTING_PUZZLE = '050014000008000200000030400030000716400000090600002800200640300000001000703000080';
const XWING_PUZZLE = '000000900540000800002070000000300000009000680067590020000052000970068000004003096';
const STUCK_PUZZLE = '000000000000800002200100068000605309140030000090200000000090070802000015006000000';

/** 판에 숫자 놓기: [가로줄, 세로줄, 숫자] */
function board9(...placed: [number, number, number][]) {
  const g = new Array<number>(81).fill(0);
  for (const [r, c, d] of placed) g[r * 9 + c] = d;
  return g;
}

describe('geometry', () => {
  it('6×6 상자는 2행×3열이다', () => {
    const geo = getGeometry(6);
    expect(geo.units[12]).toEqual([0, 1, 2, 6, 7, 8]); // 첫 상자
    expect(geo.units[13]).toEqual([3, 4, 5, 9, 10, 11]);
    expect(geo.unitKinds[12]).toBe('box');
    expect(geo.peers[0]).toHaveLength(5 + 5 + 2);
  });

  it('줄 순서는 가로줄, 세로줄, 상자이고 칸마다 자기 줄 세 개를 안다', () => {
    expect(geo9.units).toHaveLength(27);
    expect(geo9.units[0]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(geo9.units[9]).toEqual([0, 9, 18, 27, 36, 45, 54, 63, 72]);
    expect(geo9.units[26]).toEqual([60, 61, 62, 69, 70, 71, 78, 79, 80]);
    expect(geo9.unitsOf[40]).toEqual([4, 13, 22]);
    expect(geo9.peers[40]).toHaveLength(20);
    expect(getGeometry(4).units[8]).toEqual([0, 1, 4, 5]);
    expect(getGeometry(9)).toBe(geo9); // 한 번만 만든다
  });

  it('문자열과 판을 오간다', () => {
    const g = parseGrid(BASIC_PUZZLE);
    expect(g).toHaveLength(81);
    expect(g.slice(0, 3)).toEqual([5, 0, 6]);
    expect(gridToString(g)).toBe(BASIC_PUZZLE);
  });
});

describe('countSolutions', () => {
  it('알려진 퍼즐은 1, 숫자를 하나 지워 해가 여럿이면 2, 모순이면 0', () => {
    const g = parseGrid(BASIC_PUZZLE);
    expect(countSolutions(g, geo9)).toBe(1);

    const loose = g.slice();
    loose[0] = 0;
    expect(countSolutions(loose, geo9)).toBe(2);

    const clash = g.slice();
    clash[1] = 5; // 첫 가로줄에 5가 두 번
    expect(countSolutions(clash, geo9)).toBe(0);
  });

  it('limit까지만 센다', () => {
    const empty = new Array<number>(16).fill(0);
    expect(countSolutions(empty, getGeometry(4), 5)).toBe(5);
  });
});

describe('grade', () => {
  it('기본 기술만 필요한 9×9 퍼즐은 basic', () => {
    const g = parseGrid(BASIC_PUZZLE);
    expect(grade(g, geo9, { techniques: BASIC })).toBe('basic');
    expect(grade(g, geo9)).toBe('basic');
  });

  it('4×4 판도 푼다', () => {
    const g = parseGrid('1204341021034021');
    expect(countSolutions(g, getGeometry(4))).toBe(1);
    expect(grade(g, getGeometry(4))).toBe('basic');
  });

  it('pointing이 꼭 필요한 퍼즐은 medium', () => {
    const g = parseGrid(POINTING_PUZZLE);
    expect(countSolutions(g, geo9)).toBe(1);
    expect(grade(g, geo9, { techniques: BASIC })).toBeNull(); // 기본 기술만으로는 막힌다
    expect(grade(g, geo9, { techniques: [...BASIC, 'pointing'] })).toBe('medium');
    expect(grade(g, geo9)).toBe('medium');
  });

  it('X-wing이 꼭 필요한 퍼즐은 hard', () => {
    const g = parseGrid(XWING_PUZZLE);
    expect(countSolutions(g, geo9)).toBe(1);
    expect(grade(g, geo9, { techniques: MEDIUM })).toBeNull(); // 기본+중간 기술로는 막힌다
    expect(grade(g, geo9, { techniques: [...MEDIUM, 'xWing'] })).toBe('hard');
    expect(grade(g, geo9)).toBe('hard');
  });

  it('추측 없이는 막히는 퍼즐은 null', () => {
    const g = parseGrid(STUCK_PUZZLE);
    expect(countSolutions(g, geo9)).toBe(1); // 해는 하나지만
    expect(grade(g, geo9)).toBeNull(); // 아는 기술로는 끝까지 못 푼다
  });

  it('숫자가 겹치는 판은 null', () => {
    const g = parseGrid(BASIC_PUZZLE);
    g[1] = 5;
    expect(grade(g, geo9)).toBeNull();
  });

  it('받은 판을 바꾸지 않는다', () => {
    const g = parseGrid(POINTING_PUZZLE);
    grade(g, geo9);
    expect(gridToString(g)).toBe(POINTING_PUZZLE);
  });
});

describe('findSingle', () => {
  it('빈칸 하나 남은 가로줄을 먼저 찾고 unit은 그 가로줄', () => {
    // 셋째 가로줄은 끝 칸만 비었다. 첫 칸도 상자 안 hiddenSingle(9)이지만 lastInUnit이 먼저다
    const g = board9(
      [2, 0, 1], [2, 1, 2], [2, 2, 3], [2, 3, 4], [2, 4, 5], [2, 5, 6], [2, 6, 7], [2, 7, 8],
      [1, 4, 9], [3, 1, 9], [6, 2, 9],
    );
    expect(findSingle(g, geo9)).toEqual({ cell: 26, digit: 9, technique: 'lastInUnit', unit: 2 });
  });

  it('상자 안에서 7이 갈 곳이 한 칸뿐이면 hiddenSingle과 그 상자 번호', () => {
    // 첫 상자는 맨 위 두 칸만 비었고, 둘째 세로줄의 7 때문에 7은 맨 왼쪽 위에만 갈 수 있다.
    // 첫 가로줄과 첫 세로줄에는 7이 갈 곳이 여럿이라 상자가 근거가 된다
    const g = board9(
      [0, 2, 8], [1, 0, 5], [1, 1, 1], [1, 2, 2], [2, 0, 6], [2, 1, 3], [2, 2, 4],
      [4, 1, 7],
    );
    expect(findSingle(g, geo9)).toEqual({ cell: 0, digit: 7, technique: 'hiddenSingle', unit: 18 });
  });

  it('다른 칸에 숫자 하나만 남았으면 nakedSingle과 그 칸의 가로줄', () => {
    // 첫 칸은 가로줄의 1~4와 세로줄의 5~8이 막혀 9만 남는다(어느 줄·상자에서도 9가 갈 곳은 여럿)
    const g = board9(
      [0, 5, 1], [0, 6, 2], [0, 7, 3], [0, 8, 4],
      [3, 0, 5], [4, 0, 6], [5, 0, 7], [6, 0, 8],
    );
    expect(findSingle(g, geo9)).toEqual({ cell: 0, digit: 9, technique: 'nakedSingle', unit: 0 });
  });

  it('채울 수 있는 칸이 없으면 null', () => {
    expect(findSingle(new Array<number>(81).fill(0), geo9)).toBeNull();
  });
});
