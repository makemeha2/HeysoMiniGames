import { describe, expect, it } from 'vitest';
import type { PlayerIndex } from '../../core/types';
import { countDiscs, flipsFor, reversiRules, SIZE, type Cell, type ReversiState } from './rules';

const at = (row: number, col: number) => row * SIZE + col;

/** 8줄 그림으로 판을 만든다: B = 검은 돼지, P = 핑크 돼지, . = 빈칸. */
function fromPicture(rows: string[], turn: PlayerIndex = 0): ReversiState {
  const board: Cell[] = rows.join('').split('').map((ch) => (ch === 'B' ? 0 : ch === 'P' ? 1 : null));
  expect(board).toHaveLength(64);
  const discs = board.filter((c) => c !== null).length;
  return { board, turn, last: null, flipped: [], passed: null, moves: discs - 4 };
}

describe('리버시 규칙', () => {
  it('처음 판: 가운데 네 돌, 검은 돼지 차례, 둘 수 있는 칸 4곳', () => {
    const s = reversiRules.init();
    expect(countDiscs(s)).toEqual([2, 2]);
    expect(s.board[at(3, 3)]).toBe(1);
    expect(s.board[at(4, 4)]).toBe(1);
    expect(s.board[at(3, 4)]).toBe(0);
    expect(s.board[at(4, 3)]).toBe(0);
    expect(reversiRules.currentPlayer(s)).toBe(0);
    expect(reversiRules.legalMoves(s)).toEqual([at(2, 3), at(3, 2), at(4, 5), at(5, 4)]);
    expect(reversiRules.outcome(s)).toBeNull();
  });

  it('두면 사이에 낀 상대 돌이 뒤집히고 차례가 넘어간다', () => {
    const s = reversiRules.apply(reversiRules.init(), at(2, 3));
    expect(s.board[at(2, 3)]).toBe(0);
    expect(s.board[at(3, 3)]).toBe(0);
    expect(s.flipped).toEqual([at(3, 3)]);
    expect(s.last).toBe(at(2, 3));
    expect(s.turn).toBe(1);
    expect(s.passed).toBeNull();
    expect(s.moves).toBe(1);
    expect(countDiscs(s)).toEqual([4, 1]);
  });

  it('둘 수 없는 칸(뒤집을 돌이 없음, 이미 돌이 있음, 판 밖)은 막는다', () => {
    const s = reversiRules.init();
    expect(reversiRules.isLegal(s, at(0, 0))).toBe(false);
    expect(reversiRules.isLegal(s, at(3, 3))).toBe(false);
    expect(reversiRules.isLegal(s, -1)).toBe(false);
    expect(reversiRules.isLegal(s, 64)).toBe(false);
    expect(reversiRules.isLegal(s, 2.5)).toBe(false);
    expect(reversiRules.apply(s, at(0, 0))).toBe(s);
  });

  it('여덟 방향을 한꺼번에 뒤집는다', () => {
    const s = fromPicture([
      'B..B..B.',
      '.P.P.P..',
      '..PPP...',
      'BPP.PPPB',
      '..PPP...',
      '.P.P.P..',
      'B..B..B.',
      '........',
    ]);
    const flips = flipsFor(s, at(3, 3));
    expect(flips).toHaveLength(17);
    const next = reversiRules.apply(s, at(3, 3));
    expect(countDiscs(next)).toEqual([8 + 1 + 17, 0]);
  });

  it('끝에 내 돌이 없으면 그 방향은 뒤집지 않는다', () => {
    const s = fromPicture([
      '........',
      '........',
      '........',
      '.PPB....',
      '........',
      '........',
      '........',
      '........',
    ]);
    // (3,0)에 두면 오른쪽으로 P P 다음 B → 둘 다 뒤집힌다
    expect(flipsFor(s, at(3, 0))).toEqual([at(3, 1), at(3, 2)]);
    // (3,4)에서 왼쪽은 B가 바로 옆 → 뒤집을 것이 없다
    expect(flipsFor(s, at(3, 4))).toEqual([]);
  });

  it('줄 끝에서 다음 줄로 넘어가 뒤집지 않는다', () => {
    // 1행 끝(0,7)의 오른쪽은 판 밖이다. 칸 번호로 걸으면 (1,0),(1,1)로 넘어가 잘못 뒤집는다.
    const s = fromPicture([
      '......P.',
      'PB......',
      '........',
      '........',
      '........',
      '........',
      '........',
      '.......B',
    ]);
    expect(flipsFor(s, at(0, 7))).toEqual([]);
    // 같은 줄 안에서는 정상
    const t = fromPicture([
      '.....BP.',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
      '.......B',
    ]);
    expect(flipsFor(t, at(0, 7))).toEqual([at(0, 6)]);
  });

  it('상대가 둘 곳이 없으면 차례가 그대로 남고 패스를 적는다', () => {
    const s = fromPicture([
      '.PB.....',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
      'BP......',
    ]);
    // 검은 돼지가 (0,0)에 두면 위쪽 핑크가 뒤집힌다. 남은 핑크(7,1)는 아무것도 끼울 수 없다.
    const next = reversiRules.apply(s, at(0, 0));
    expect(next.board.slice(0, 3)).toEqual([0, 0, 0]);
    expect(reversiRules.legalMoves({ ...next, turn: 1 })).toEqual([]);
    expect(next.turn).toBe(0);
    expect(next.passed).toBe(1);
    expect(reversiRules.outcome(next)).toBeNull();
    expect(reversiRules.legalMoves(next)).toEqual([at(7, 2)]);
    // 다음 수에서는 패스 표시가 사라진다
    const after = reversiRules.apply(next, at(7, 2));
    expect(after.passed).toBeNull();
  });

  it('둘 다 둘 곳이 없으면 빈칸이 남아도 끝나고, 돌이 많은 쪽이 이긴다', () => {
    const s = fromPicture([
      '.PB.....',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
      'B.B.....',
    ]);
    const end = reversiRules.apply(s, at(0, 0));
    expect(end.board.filter((c) => c === null).length).toBe(59);
    expect(reversiRules.legalMoves(end)).toEqual([]);
    expect(reversiRules.outcome(end)).toEqual({ kind: 'win', winner: 0 });
    expect(end.passed).toBeNull();
  });

  it('돌 수가 같으면 무승부, 핑크가 많으면 핑크 승', () => {
    const draw = fromPicture([
      'BB......',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
      'PP......',
    ]);
    expect(reversiRules.outcome(draw)).toEqual({ kind: 'draw' });
    const pink = fromPicture([
      'B.......',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
      'PPP.....',
    ]);
    expect(reversiRules.outcome(pink)).toEqual({ kind: 'win', winner: 1 });
  });

  it('isValidState: 바른 상태만 받는다', () => {
    const { isValidState } = reversiRules;
    const s = reversiRules.init();
    const after = reversiRules.apply(s, at(2, 3));
    expect(isValidState!(s)).toBe(true);
    expect(isValidState!(after)).toBe(true);
    expect(isValidState!(JSON.parse(JSON.stringify(after)))).toBe(true);

    expect(isValidState!(null)).toBe(false);
    expect(isValidState!({ ...s, board: s.board.slice(1) })).toBe(false);
    expect(isValidState!({ ...s, board: s.board.map((c, i) => (i === 0 ? 2 : c)) })).toBe(false);
    expect(isValidState!({ ...s, turn: 2 })).toBe(false);
    expect(isValidState!({ ...s, last: 64 })).toBe(false);
    expect(isValidState!({ ...s, flipped: [70] })).toBe(false);
    expect(isValidState!({ ...s, flipped: undefined })).toBe(false);
    expect(isValidState!({ ...s, passed: 'x' })).toBe(false);
    expect(isValidState!({ ...s, moves: 3 })).toBe(false); // 돌 수와 맞지 않는다
    // 오목 상태 모양은 받지 않는다
    expect(isValidState!({ board: Array(225).fill(null), turn: 0, last: null, moves: 0 })).toBe(false);
  });

  it('끝까지 두면 언젠가 반드시 끝나고, 매 수마다 돌 수가 하나 늘어난다', () => {
    let s = reversiRules.init();
    let guard = 0;
    while (reversiRules.outcome(s) === null) {
      const moves = reversiRules.legalMoves(s);
      expect(moves.length).toBeGreaterThan(0);
      const before = countDiscs(s);
      s = reversiRules.apply(s, moves[(guard * 7) % moves.length]);
      const after = countDiscs(s);
      expect(after[0] + after[1]).toBe(before[0] + before[1] + 1);
      expect(reversiRules.isValidState!(s)).toBe(true);
      guard++;
      expect(guard).toBeLessThanOrEqual(60);
    }
    expect(reversiRules.legalMoves(s)).toEqual([]);
  });
});
