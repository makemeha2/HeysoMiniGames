import { describe, expect, it } from 'vitest';
import { createPuzzleSession, isSessionSolved, puzzleReducer, type PuzzleSession } from './puzzleSession';
import type { PuzzleRules } from './types';

// 가짜 퍼즐: 숫자 n칸(0 또는 1)을 모두 1로 채우면 다 푼다. 행동 = 1로 바꿀 칸 번호.
type P = { n: number };
type S = number[];
const fillRules: PuzzleRules<P, S, number> = {
  create: () => ({ n: 3 }),
  start: (p) => Array.from({ length: p.n }, () => 0),
  apply: (_p, s, a) => (s[a] === 0 ? s.map((x, i) => (i === a ? 1 : x)) : s),
  isSolved: (_p, s) => s.every((x) => x === 1),
  isValidPuzzle: (v): v is P => typeof v === 'object' && v !== null && typeof (v as P).n === 'number',
  isValidState: (p, v): v is S => Array.isArray(v) && v.length === p.n,
};

const reduce = puzzleReducer(fillRules);
const fresh = (): PuzzleSession<P, S> => createPuzzleSession(fillRules, { n: 3 });

describe('puzzleSession', () => {
  it('act는 판을 history에 쌓고, 판이 그대로인 act는 같은 객체를 돌려준다', () => {
    const s0 = fresh();
    expect(s0).toEqual({ puzzle: { n: 3 }, history: [[0, 0, 0]], hintUsed: false, recorded: false });
    const s1 = reduce(s0, { type: 'act', action: 1 });
    expect(s1.history).toEqual([[0, 0, 0], [0, 1, 0]]);
    expect(reduce(s1, { type: 'act', action: 1 })).toBe(s1);
    expect(reduce(s0, { type: 'undo' })).toBe(s0); // 기록이 하나뿐
  });

  it('viaHint 행동과 markHint는 hintUsed를 켜고, undo해도 남는다', () => {
    const s1 = reduce(fresh(), { type: 'act', action: 0, viaHint: true });
    expect(s1.hintUsed).toBe(true);
    expect(s1.history).toHaveLength(2);
    const back = reduce(s1, { type: 'undo' });
    expect(back.history).toEqual([[0, 0, 0]]);
    expect(back.hintUsed).toBe(true);

    // 판이 바뀌지 않는 viaHint 행동도 hintUsed는 켠다
    const s2 = reduce(fresh(), { type: 'act', action: 0 });
    const same = reduce(s2, { type: 'act', action: 0, viaHint: true });
    expect(same.history).toBe(s2.history);
    expect(same.hintUsed).toBe(true);

    const marked = reduce(fresh(), { type: 'markHint' });
    expect(marked.hintUsed).toBe(true);
    expect(reduce(marked, { type: 'markHint' })).toBe(marked);
  });

  it('다 푼 판에서는 act/undo/markHint를 무시한다(같은 객체)', () => {
    const done = [0, 1, 2].reduce((acc, i) => reduce(acc, { type: 'act', action: i }), fresh());
    expect(isSessionSolved(fillRules, done)).toBe(true);
    expect(reduce(done, { type: 'act', action: 0, viaHint: true })).toBe(done);
    expect(reduce(done, { type: 'undo' })).toBe(done);
    expect(reduce(done, { type: 'markHint' })).toBe(done);
    const rec = reduce(done, { type: 'markRecorded' });
    expect(rec.recorded).toBe(true);
    expect(reduce(rec, { type: 'markRecorded' })).toBe(rec);
  });

  it('newGame은 받은 퍼즐로 처음부터, hintUsed와 recorded를 끈다', () => {
    let s = reduce(fresh(), { type: 'act', action: 0, viaHint: true });
    s = reduce(s, { type: 'markRecorded' });
    const next = reduce(s, { type: 'newGame', puzzle: { n: 2 } });
    expect(next).toEqual({ puzzle: { n: 2 }, history: [[0, 0]], hintUsed: false, recorded: false });
  });
});
