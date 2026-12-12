import { describe, expect, it } from 'vitest';
import { SIZE, gomokuRules, winningLine, type GomokuState } from './rules';

const at = (row: number, col: number) => row * SIZE + col;

function play(...moves: number[]): GomokuState {
  return moves.reduce((s, m) => gomokuRules.apply(s, m), gomokuRules.init());
}

// 흑(짝수 번째 수)이 줄을 만들고, 백은 멀리 떨어진 칸에 둔다.
function blackLine(line: number[], whiteFillers: number[]): GomokuState {
  const moves: number[] = [];
  line.forEach((m, i) => {
    moves.push(m);
    if (i < line.length - 1) moves.push(whiteFillers[i]);
  });
  return play(...moves);
}

const fillers = [at(14, 0), at(14, 2), at(14, 4), at(14, 6), at(14, 8), at(14, 10)];

describe('gomokuRules', () => {
  it('흑이 먼저 두고 빈 판으로 시작한다', () => {
    const s = gomokuRules.init();
    expect(gomokuRules.currentPlayer(s)).toBe(0);
    expect(s.board).toHaveLength(225);
    expect(gomokuRules.legalMoves(s)).toHaveLength(225);
    expect(gomokuRules.outcome(s)).toBeNull();
  });

  it('가로 5개 승리', () => {
    const s = blackLine([at(7, 3), at(7, 4), at(7, 5), at(7, 6), at(7, 7)], fillers);
    expect(winningLine(s)).toEqual([at(7, 3), at(7, 4), at(7, 5), at(7, 6), at(7, 7)]);
    expect(gomokuRules.outcome(s)).toEqual({ kind: 'win', winner: 0 });
  });

  it('세로 5개 승리', () => {
    const s = blackLine([at(2, 5), at(3, 5), at(4, 5), at(5, 5), at(6, 5)], fillers);
    expect(winningLine(s)).toEqual([at(2, 5), at(3, 5), at(4, 5), at(5, 5), at(6, 5)]);
    expect(gomokuRules.outcome(s)).toEqual({ kind: 'win', winner: 0 });
  });

  it('↘ 대각선 승리', () => {
    const s = blackLine([at(3, 3), at(4, 4), at(5, 5), at(6, 6), at(7, 7)], fillers);
    expect(winningLine(s)).toEqual([at(3, 3), at(4, 4), at(5, 5), at(6, 6), at(7, 7)]);
  });

  it('↙ 대각선 승리 (판 가장자리 포함)', () => {
    const s = blackLine([4, 18, 32, 46, 60], fillers);
    expect(winningLine(s)).toEqual([4, 18, 32, 46, 60]);
    expect(gomokuRules.outcome(s)).toEqual({ kind: 'win', winner: 0 });
  });

  it('백도 이길 수 있다', () => {
    const s = play(at(0, 0), at(7, 3), at(0, 2), at(7, 4), at(0, 4), at(7, 5), at(0, 6), at(7, 6), at(0, 8), at(7, 7));
    expect(gomokuRules.outcome(s)).toEqual({ kind: 'win', winner: 1 });
  });

  it('6개 이어도 승리, winningLine 길이 6', () => {
    // 흑 가로: 3,4,5,7,8 을 먼저 두고 6 으로 한 번에 이어 붙인다
    const s = play(
      at(7, 3), at(14, 0),
      at(7, 4), at(14, 2),
      at(7, 5), at(14, 4),
      at(7, 7), at(14, 6),
      at(7, 8), at(14, 8),
      at(7, 6),
    );
    const line = winningLine(s);
    expect(line).toHaveLength(6);
    expect(line).toEqual([at(7, 3), at(7, 4), at(7, 5), at(7, 6), at(7, 7), at(7, 8)]);
    expect(gomokuRules.outcome(s)).toEqual({ kind: 'win', winner: 0 });
  });

  it('4개는 승리 아님', () => {
    const s = blackLine([at(7, 3), at(7, 4), at(7, 5), at(7, 6)], fillers);
    expect(winningLine(s)).toBeNull();
    expect(gomokuRules.outcome(s)).toBeNull();
  });

  it('줄이 판 끝에서 다음 줄로 넘어가면 승리 아님', () => {
    const s = blackLine([12, 13, 14, 15, 16], fillers);
    expect(winningLine(s)).toBeNull();
    expect(gomokuRules.outcome(s)).toBeNull();
  });

  it('이미 돌이 있는 칸은 isLegal false', () => {
    const s = play(at(7, 7));
    expect(gomokuRules.isLegal(s, at(7, 7))).toBe(false);
    expect(gomokuRules.isLegal(s, at(7, 8))).toBe(true);
  });

  it('범위 밖이거나 정수가 아닌 칸은 isLegal false', () => {
    const s = gomokuRules.init();
    expect(gomokuRules.isLegal(s, -1)).toBe(false);
    expect(gomokuRules.isLegal(s, 225)).toBe(false);
    expect(gomokuRules.isLegal(s, 1.5)).toBe(false);
    expect(gomokuRules.isLegal(s, Number.NaN)).toBe(false);
  });

  it('수를 두면 새 상태를 돌려주고 턴이 바뀐다', () => {
    const s0 = gomokuRules.init();
    const s1 = gomokuRules.apply(s0, at(7, 7));
    expect(s0.board[at(7, 7)]).toBeNull();
    expect(s1.board[at(7, 7)]).toBe(0);
    expect(s1.turn).toBe(1);
    expect(s1.last).toBe(at(7, 7));
    expect(s1.moves).toBe(1);
  });

  it('불법 수는 상태를 그대로 돌려준다', () => {
    const s = play(at(7, 7));
    expect(gomokuRules.apply(s, at(7, 7))).toBe(s);
    expect(gomokuRules.apply(s, 999)).toBe(s);
  });

  it('승부 후 legalMoves는 빈 배열이고 더 둘 수 없다', () => {
    const s = blackLine([at(7, 3), at(7, 4), at(7, 5), at(7, 6), at(7, 7)], fillers);
    expect(gomokuRules.legalMoves(s)).toEqual([]);
    expect(gomokuRules.isLegal(s, at(0, 0))).toBe(false);
    expect(gomokuRules.apply(s, at(0, 0))).toBe(s);
  });

  it('상태는 JSON으로 저장했다 읽어도 같다', () => {
    const s = play(at(7, 7), at(7, 8));
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  it('225칸이 다 차면 무승부', () => {
    const board = Array.from({ length: SIZE * SIZE }, (_, i) => {
      const row = Math.floor(i / SIZE);
      const col = i % SIZE;
      return ((((col + 2 * row) >> 1) & 1) as 0 | 1);
    });
    for (let i = 0; i < board.length; i++) {
      expect(winningLine({ board, turn: 0, last: i, moves: 225 })).toBeNull();
    }
    const s: GomokuState = { board, turn: 1, last: 112, moves: 225 };
    expect(gomokuRules.outcome(s)).toEqual({ kind: 'draw' });
    expect(gomokuRules.legalMoves(s)).toEqual([]);
  });

  it('isValidState: 올바른 오목 상태만 받는다', () => {
    const valid = (s: unknown) => gomokuRules.isValidState!(s);
    const start = gomokuRules.init();
    expect(valid(start)).toBe(true);
    expect(valid(play(at(7, 7), at(7, 8)))).toBe(true);
    expect(valid(JSON.parse(JSON.stringify(play(at(0, 0)))))).toBe(true);

    const one = play(at(7, 7));
    const bad: unknown[] = [
      null,
      'board',
      [],
      {},
      { cells: [], turn: 0 }, // 옛 모양
      { ...start, board: start.board.slice(1) }, // 224칸
      { ...start, board: [...start.board.slice(1), 2] }, // 0|1|null이 아닌 칸
      { ...start, board: 'x'.repeat(225) },
      { ...start, turn: 2 },
      { ...start, turn: '0' },
      { ...start, last: 225 },
      { ...start, last: -1 },
      { ...start, last: 1.5 },
      { ...start, last: undefined },
      { ...start, moves: -1 },
      { ...start, moves: 0.5 },
      { ...start, moves: 226 },
      { ...one, moves: 2 }, // 돌 수와 맞지 않음
      { ...one, moves: 0 },
    ];
    for (const s of bad) expect(valid(s)).toBe(false);
  });
});
