import { describe, expect, it } from 'vitest';
import {
  capturesOf,
  chessRules as rules,
  endReason,
  isCheck,
  piecesOf,
  stateFromFen,
  targetsFrom,
  threatsOf,
  turnOf,
  type ChessMove,
  type ChessState,
  type Promotion,
  type Square,
} from './rules';

const mv = (text: string): ChessMove => ({
  from: text.slice(0, 2) as Square,
  to: text.slice(2, 4) as Square,
  ...(text[4] ? { promotion: text[4] as Promotion } : {}),
});

// 수마다 저장했다가 다시 읽은 것처럼 JSON을 거친다
function play(s: ChessState, moves: string): ChessState {
  return moves.split(' ').reduce((cur, text) => {
    expect(rules.isLegal(cur, mv(text)), text).toBe(true);
    return JSON.parse(JSON.stringify(rules.apply(cur, mv(text)))) as ChessState;
  }, s);
}

const at = (s: ChessState, sq: string) => piecesOf(s).get(sq as Square);

describe('체스 규칙', () => {
  it('처음 판: 말 32개, 분홍(0) 먼저, 둘 수 있는 수 20개', () => {
    const s = rules.init();
    expect(piecesOf(s).size).toBe(32);
    expect(turnOf(s)).toBe(0);
    expect(rules.legalMoves(s)).toHaveLength(20);
    expect(at(s, 'e1')).toEqual({ type: 'k', owner: 0 });
    expect(at(s, 'd8')).toEqual({ type: 'q', owner: 1 });
  });

  it('두면 차례가 바뀌고 앞 상태는 그대로다', () => {
    const s = rules.init();
    const next = rules.apply(s, mv('e2e4'));
    expect(turnOf(next)).toBe(1);
    expect(next.last).toEqual({ from: 'e2', to: 'e4' });
    expect(s).toEqual(rules.init());
    expect(rules.isLegal(s, mv('e2e5'))).toBe(false);
    expect(rules.isLegal(s, mv('e7e5'))).toBe(false);
  });

  it('체크메이트면 둔 사람이 이긴다', () => {
    const s = play(rules.init(), 'f2f3 e7e5 g2g4 d8h4');
    expect(endReason(s)).toBe('checkmate');
    expect(rules.outcome(s)).toEqual({ kind: 'win', winner: 1 });
    expect(rules.legalMoves(s)).toEqual([]);
  });

  it('캐슬링: 킹과 룩이 함께 움직인다', () => {
    const s = stateFromFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    const short = rules.apply(s, mv('e1g1'));
    expect(at(short, 'f1')?.type).toBe('r');
    const long = rules.apply(s, mv('e1c1'));
    expect(at(long, 'd1')?.type).toBe('r');
    // 지나가는 칸이 공격받으면 안 된다
    expect(rules.isLegal(stateFromFen('4k3/8/8/8/8/5r2/8/4K2R w K - 0 1'), mv('e1g1'))).toBe(false);
  });

  it('앙파상: 도착 칸이 비어 있어도 잡는 수로 알려 준다', () => {
    const s = play(rules.init(), 'e2e4 a7a6 e4e5 d7d5');
    expect(targetsFrom(s, 'e5').get('d6')).toEqual({ capture: true, promotes: false });
    expect(at(play(s, 'e5d6'), 'd5')).toBeUndefined();
  });

  it('승진: 말을 골라야 하고 네 가지가 한 칸으로 모인다', () => {
    const s = stateFromFen('7k/P7/8/8/8/8/8/K7 w - - 0 1');
    expect([...targetsFrom(s, 'a7')]).toEqual([['a8', { capture: false, promotes: true }]]);
    expect(rules.isLegal(s, mv('a7a8'))).toBe(false);
    expect(at(play(s, 'a7a8n'), 'a8')).toEqual({ type: 'n', owner: 0 });
    expect(at(play(s, 'a7a8q'), 'a8')).toEqual({ type: 'q', owner: 0 });
  });

  it.each([
    ['stalemate', '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'],
    ['material', '7k/8/8/8/8/8/8/K1B5 w - - 0 1'],
    ['fifty', '7k/8/8/8/8/8/8/K6R b - - 100 90'],
  ] as const)('무승부: %s', (reason, fen) => {
    const s = stateFromFen(fen);
    expect(endReason(s)).toBe(reason);
    expect(rules.outcome(s)).toEqual({ kind: 'draw' });
  });

  it('50수째에 체크메이트면 체크메이트가 먼저다', () => {
    expect(endReason(stateFromFen('R5k1/5ppp/8/8/8/8/8/K7 b - - 100 90'))).toBe('checkmate');
  });

  it('같은 모양이 세 번 나오면 무승부(저장했다 읽어도)', () => {
    const twice = play(rules.init(), 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1');
    expect(rules.outcome(twice)).toBeNull();
    const s = play(twice, 'f6g8');
    expect(endReason(s)).toBe('repetition');
  });

  it('폰이 움직이면 지난 모양은 잊는다', () => {
    expect(play(rules.init(), 'g1f3 g8f6 e2e4').seen).toHaveLength(1);
  });

  it('저장된 상태 검사', () => {
    const ok = play(rules.init(), 'e2e4');
    expect(rules.isValidState!(ok)).toBe(true);
    for (const bad of [null, {}, { ...ok, fen: 'x' }, { ...ok, seen: [1] }, { ...ok, last: { from: 'z9', to: 'e4' } }]) {
      expect(rules.isValidState!(bad)).toBe(false);
    }
  });
});

describe('위험한 말', () => {
  const threats = (fen: string) => Object.fromEntries(threatsOf(stateFromFen(fen)));

  it('지금 차례인 사람의 말만, 노리는 말과 함께', () => {
    // 분홍 나이트 b3를 갈색 비숍 e6이 노린다. 분홍 룩 h1이 노리는 갈색 폰 h7은 세지 않는다
    expect(threats('k7/7p/4b3/8/8/1N6/8/K6R w - - 0 1')).toEqual({ b3: ['e6'] });
    expect(threatsOf(rules.init()).size).toBe(0);
  });

  it('묶여서 잡을 수 없는 말은 노리는 말이 아니다', () => {
    // e6 나이트는 e8 킹 앞에 묶여 d4를 잡을 수 없다
    expect(threats('4k3/8/4n3/8/3P4/8/8/K3R3 w - - 0 1')).toEqual({});
  });

  it('지켜지는 말 옆의 킹은 노리는 말이 아니다', () => {
    expect(threats('8/8/8/3k4/3P4/4K3/8/8 w - - 0 1')).toEqual({});
    expect(threats('8/8/8/3k4/3P4/8/8/K7 w - - 0 1')).toEqual({ d4: ['d5'] });
  });

  it('묶인 말도 킹에게는 체크가 된다', () => {
    // e4 비숍은 e8 킹 앞에 묶였지만 h1 킹에게 체크를 준다
    const s = stateFromFen('4k3/8/8/8/4b3/8/8/4R2K w - - 0 1');
    expect(isCheck(s)).toBe(true);
    expect(threatsOf(s).get('h1')).toEqual(['e4']);
  });
});

describe('잡은 말', () => {
  const playFrom = (fen: string, ...moves: ChessMove[]) => {
    const history = [stateFromFen(fen)];
    for (const m of moves) history.push(rules.apply(history.at(-1)!, m));
    return history;
  };

  it('자리마다 잡은 말을 퀸부터 폰까지 차례로 모은다', () => {
    const h = playFrom(
      '3qk3/8/8/2p5/3P4/8/8/3QK3 w - - 0 1',
      { from: 'd4', to: 'c5' },
      { from: 'd8', to: 'd1' },
      { from: 'e1', to: 'd1' },
    );
    expect(capturesOf(h)).toEqual([['q', 'p'], ['q']]);
    expect(capturesOf(h.slice(0, 2))).toEqual([['p'], []]);
  });

  it('앙파상은 세고, 승진으로 사라진 폰은 세지 않는다', () => {
    expect(capturesOf(playFrom('k7/8/8/3pP3/8/8/8/K7 w - d6 0 1', { from: 'e5', to: 'd6' }))).toEqual([['p'], []]);
    expect(capturesOf(playFrom('k7/7P/8/8/8/8/8/K7 w - - 0 1', { from: 'h7', to: 'h8', promotion: 'q' }))).toEqual([[], []]);
    expect(capturesOf(playFrom('k5r1/7P/8/8/8/8/8/K7 w - - 0 1', { from: 'h7', to: 'g8', promotion: 'q' }))).toEqual([['r'], []]);
  });
});
