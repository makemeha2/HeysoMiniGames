import { describe, expect, it } from 'vitest';
import { pickMove, thinkMove } from './levels';
import { createUci, MATE, parseInfo, parseMove, type Candidate } from './uci';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const STYLE = { depth: 2, slack: 50, slipChance: 0.5, slipMax: 400, missMate: 0.5 };
const c = (move: string, score: number): Candidate => ({ move: parseMove(move), score });
const sequence = (...values: number[]) => () => values.shift() ?? 0;

describe('엔진의 말 읽기', () => {
  it('후보 수와 점수를 읽는다', () => {
    expect(parseInfo('info depth 3 seldepth 4 multipv 2 score cp -31 nodes 9 nps 9 time 1 pv e7e5 g1f3')).toEqual(c('e7e5', -31));
    expect(parseInfo('info depth 3 multipv 1 score mate 2 nodes 9 pv a7a8q b1b2')).toEqual(c('a7a8q', MATE - 2));
    expect(parseInfo('info depth 3 multipv 1 score mate -1 nodes 9 pv a1a2')?.score).toBe(1 - MATE);
    expect(parseInfo('info string hello')).toBeNull();
    expect(parseInfo('info depth 0 score mate 0')).toBeNull();
  });

  it('여러 번 시키면 차례대로 하나씩 하고, 깊은 점수만 남긴다', async () => {
    const sent: string[] = [];
    let tell: (line: string) => void = () => {};
    const uci = createUci({ send: (l) => void sent.push(l), onLine: (f) => void (tell = f) });
    const first = uci.scoreAll(START, 2);
    const second = uci.bestMove(START, 1320, 8);
    expect(sent).toEqual(['uci']);
    tell('uciok');
    await Promise.resolve();
    await Promise.resolve();
    expect(sent.filter((l) => l.startsWith('go'))).toEqual(['go depth 2']);
    tell('info depth 1 multipv 1 score cp 90 pv e2e4');
    tell('info depth 2 multipv 1 score cp 20 pv d2d4');
    tell('info depth 2 multipv 2 score cp 10 pv e2e4');
    tell('bestmove d2d4');
    expect(await first).toEqual([c('d2d4', 20), c('e2e4', 10)]);
    await Promise.resolve();
    await Promise.resolve();
    expect(sent).toContain('setoption name UCI_Elo value 1320');
    tell('bestmove g1f3 ponder e7e5');
    expect(await second).toEqual({ from: 'g1', to: 'f3' });
  });
});

describe('난이도별 수 고르기', () => {
  it('실수하지 않을 때는 가장 좋은 수와 비슷한 수만 고른다', () => {
    const list = [c('e2e4', 30), c('d2d4', 0), c('a2a3', -100), c('b2b3', -900)];
    expect(pickMove(START, list, STYLE, sequence(0.9, 0.99))).toEqual(parseMove('d2d4'));
  });

  it('실수해도 정해진 것보다 크게 잃는 수는 고르지 않는다', () => {
    const list = [c('e2e4', 30), c('a2a3', -100), c('b2b3', -900)];
    expect(pickMove(START, list, STYLE, sequence(0.1, 0.99))).toEqual(parseMove('a2a3'));
  });

  it('말을 던지는 실수보다 위험을 못 본 실수를 자주 고른다', () => {
    // d1 퀸이 d5로 가면 바로 잡힌다. 같은 점수라면 대부분 다른 수를 둔다
    const fen = 'k7/8/4p3/8/8/8/P7/K2Q4 w - - 0 1';
    const list = [c('a2a4', 300), c('d1d5', 0), c('a2a3', 0)];
    const picks = Array.from({ length: 20 }, (_, i) => pickMove(fen, list, STYLE, sequence(0, (i + 0.5) / 20)));
    expect(picks.filter((m) => m.to === 'd5').length).toBeLessThanOrEqual(3);
    expect(picks.filter((m) => m.to === 'a3').length).toBeGreaterThanOrEqual(17);
  });

  it('체크메이트는 가끔 못 보지만, 그것밖에 없으면 둔다', () => {
    const list = [c('e2e4', MATE - 1), c('d2d4', 200)];
    expect(pickMove(START, list, STYLE, sequence(0.9))).toEqual(parseMove('e2e4'));
    expect(pickMove(START, list, STYLE, sequence(0.1, 0.9, 0))).toEqual(parseMove('d2d4'));
    expect(pickMove(START, [list[0]], STYLE, sequence(0))).toEqual(parseMove('e2e4'));
  });

  it('박사 돼지는 엔진이 스스로 고른 수를 둔다', async () => {
    const asked: number[] = [];
    const move = await thinkMove(
      { scoreAll: () => Promise.reject(new Error('안 부른다')), bestMove: (_f, elo) => (asked.push(elo), Promise.resolve(parseMove('e2e4'))) },
      START,
      '4',
    );
    expect([asked, move]).toEqual([[1600], parseMove('e2e4')]);
  });
});
