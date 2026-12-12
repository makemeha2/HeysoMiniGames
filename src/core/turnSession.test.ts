import { describe, expect, it } from 'vitest';
import type { PlayerIndex, TurnBasedRules } from './types';
import { createSession, sessionOutcome, turnReducer, type TurnSession } from './turnSession';

// 가짜 "숫자 세기" 게임: 상태 = 둔 수의 배열, 다음 수는 길이+1만 둘 수 있다.
// 3수가 놓이면 그때 차례인 사람이 이긴다.
const countRules: TurnBasedRules<number[], number> = {
  init: () => [],
  currentPlayer: (s) => (s.length % 2) as PlayerIndex,
  isLegal: (s, m) => m === s.length + 1,
  apply: (s, m) => [...s, m],
  outcome: (s) => (s.length >= 3 ? { kind: 'win', winner: (s.length % 2) as PlayerIndex } : null),
  legalMoves: (s) => (s.length >= 3 ? [] : [s.length + 1]),
};

const reduce = turnReducer(countRules, true);

function playMoves(s: TurnSession<number[]>, moves: number[]): TurnSession<number[]> {
  return moves.reduce((acc, move) => reduce(acc, { type: 'move', move }), s);
}

describe('turnSession', () => {
  it('createSession은 초기 상태 하나로 시작한다', () => {
    const s = createSession(countRules);
    expect(s).toEqual({ history: [[]], resignedBy: null, recorded: false });
    expect(sessionOutcome(countRules, s)).toBeNull();
  });

  it('move는 새 상태를 history에 쌓는다', () => {
    const s = playMoves(createSession(countRules), [1, 2]);
    expect(s.history).toEqual([[], [1], [1, 2]]);
  });

  it('3수째에 차례인 사람이 이긴다', () => {
    const s = playMoves(createSession(countRules), [1, 2, 3]);
    expect(sessionOutcome(countRules, s)).toEqual({ kind: 'win', winner: 1 });
  });

  it('승부 후 move는 상태를 바꾸지 않는다', () => {
    const s = playMoves(createSession(countRules), [1, 2, 3]);
    expect(reduce(s, { type: 'move', move: 4 })).toBe(s);
  });

  it('같은 move 연타: isLegal false면 history 길이 불변', () => {
    const s = playMoves(createSession(countRules), [1]);
    const again = reduce(s, { type: 'move', move: 1 });
    expect(again).toBe(s);
    expect(again.history).toHaveLength(2);
  });

  it('undo는 한 수를 되돌린다', () => {
    const s = playMoves(createSession(countRules), [1, 2]);
    expect(reduce(s, { type: 'undo' }).history).toEqual([[], [1]]);
  });

  it('allowUndo=false면 undo 무시', () => {
    const noUndo = turnReducer(countRules, false);
    const s = playMoves(createSession(countRules), [1, 2]);
    expect(noUndo(s, { type: 'undo' })).toBe(s);
  });

  it('승부 후 undo 무시', () => {
    const s = playMoves(createSession(countRules), [1, 2, 3]);
    expect(reduce(s, { type: 'undo' })).toBe(s);
  });

  it('처음 상태에서 undo 무시', () => {
    const s = createSession(countRules);
    expect(reduce(s, { type: 'undo' })).toBe(s);
  });

  it('resign: 현재 차례의 상대가 승리', () => {
    const first = reduce(createSession(countRules), { type: 'resign' });
    expect(first.resignedBy).toBe(0);
    expect(sessionOutcome(countRules, first)).toEqual({ kind: 'win', winner: 1 });

    const second = reduce(playMoves(createSession(countRules), [1]), { type: 'resign' });
    expect(second.resignedBy).toBe(1);
    expect(sessionOutcome(countRules, second)).toEqual({ kind: 'win', winner: 0 });
  });

  it('기권 후에는 move, undo, resign이 무시된다', () => {
    const s = reduce(playMoves(createSession(countRules), [1]), { type: 'resign' });
    expect(reduce(s, { type: 'move', move: 2 })).toBe(s);
    expect(reduce(s, { type: 'undo' })).toBe(s);
    expect(reduce(s, { type: 'resign' })).toBe(s);
  });

  it('newGame: history 길이 1, resignedBy null, recorded false', () => {
    let s = reduce(playMoves(createSession(countRules), [1, 2]), { type: 'resign' });
    s = reduce(s, { type: 'markRecorded' });
    const fresh = reduce(s, { type: 'newGame' });
    expect(fresh.history).toHaveLength(1);
    expect(fresh.resignedBy).toBeNull();
    expect(fresh.recorded).toBe(false);
  });

  it('markRecorded는 recorded만 true로 바꾼다', () => {
    const s = playMoves(createSession(countRules), [1, 2, 3]);
    const marked = reduce(s, { type: 'markRecorded' });
    expect(marked.recorded).toBe(true);
    expect(marked.history).toBe(s.history);
    expect(reduce(marked, { type: 'markRecorded' })).toBe(marked);
  });
});
