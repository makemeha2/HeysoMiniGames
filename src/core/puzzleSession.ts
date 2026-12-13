import type { PuzzleRules } from './types';

export interface PuzzleSession<P, S> {
  puzzle: P;
  history: S[];
  hintUsed: boolean;
  recorded: boolean;
}

export type PuzzleAction<P, A> =
  | { type: 'act'; action: A; viaHint?: boolean }
  | { type: 'markHint' }
  | { type: 'undo' }
  | { type: 'newGame'; puzzle: P }
  | { type: 'markRecorded' };

function last<P, S>(s: PuzzleSession<P, S>): S {
  return s.history[s.history.length - 1];
}

export function createPuzzleSession<P, S, A>(rules: PuzzleRules<P, S, A>, puzzle: P): PuzzleSession<P, S> {
  return { puzzle, history: [rules.start(puzzle)], hintUsed: false, recorded: false };
}

export function isSessionSolved<P, S, A>(rules: PuzzleRules<P, S, A>, s: PuzzleSession<P, S>): boolean {
  return rules.isSolved(s.puzzle, last(s));
}

// 무시되는 행동은 같은 세션 객체를 그대로 돌려준다. 되돌려도 힌트를 쓴 사실은 남는다.
export function puzzleReducer<P, S, A>(
  rules: PuzzleRules<P, S, A>,
): (s: PuzzleSession<P, S>, a: PuzzleAction<P, A>) => PuzzleSession<P, S> {
  return (s, a) => {
    switch (a.type) {
      case 'act': {
        if (isSessionSolved(rules, s)) return s;
        const cur = last(s);
        const next = rules.apply(s.puzzle, cur, a.action);
        const hintUsed = s.hintUsed || a.viaHint === true;
        if (next === cur) return hintUsed === s.hintUsed ? s : { ...s, hintUsed };
        return { ...s, history: [...s.history, next], hintUsed };
      }
      case 'markHint':
        if (isSessionSolved(rules, s) || s.hintUsed) return s;
        return { ...s, hintUsed: true };
      case 'undo':
        if (isSessionSolved(rules, s) || s.history.length <= 1) return s;
        return { ...s, history: s.history.slice(0, -1) };
      case 'newGame':
        return createPuzzleSession(rules, a.puzzle);
      case 'markRecorded':
        return s.recorded ? s : { ...s, recorded: true };
    }
  };
}
