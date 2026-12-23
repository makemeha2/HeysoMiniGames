import type { Outcome, PlayerIndex, TurnBasedRules } from './types';

export interface TurnSession<S> {
  history: S[];
  resignedBy: PlayerIndex | null;
  recorded: boolean;
  agreedDraw?: true; // 두 사람이 비기기로 했다(끝난 판은 저장하지 않으므로 저장에는 남지 않는다)
}

export type TurnAction<M> =
  | { type: 'move'; move: M }
  | { type: 'undo'; to?: PlayerIndex } // to가 있으면 그 사람의 차례가 나올 때까지 되돌린다(컴퓨터의 수도 함께)
  | { type: 'resign'; by?: PlayerIndex } // by가 없으면 지금 차례인 사람
  | { type: 'agreeDraw' }
  | { type: 'newGame' }
  | { type: 'markRecorded' };

function last<S>(s: TurnSession<S>): S {
  return s.history[s.history.length - 1];
}

/** 되돌리면 남는 수(history 길이). 되돌릴 수 없으면 0 */
export function undoLength<S, M>(rules: TurnBasedRules<S, M>, s: TurnSession<S>, to?: PlayerIndex): number {
  let n = s.history.length - 1;
  if (to !== undefined) while (n > 0 && rules.currentPlayer(s.history[n - 1]) !== to) n--;
  return n;
}

export function createSession<S, M>(rules: TurnBasedRules<S, M>): TurnSession<S> {
  return { history: [rules.init()], resignedBy: null, recorded: false };
}

// 기권이 있으면 상대가 이기고, 비기기로 했으면 무승부다.
export function sessionOutcome<S, M>(rules: TurnBasedRules<S, M>, s: TurnSession<S>): Outcome {
  if (s.resignedBy !== null) return { kind: 'win', winner: s.resignedBy === 0 ? 1 : 0 };
  if (s.agreedDraw) return { kind: 'draw' };
  return rules.outcome(last(s));
}

// 무시되는 행동은 같은 세션 객체를 그대로 돌려준다.
export function turnReducer<S, M>(
  rules: TurnBasedRules<S, M>,
  allowUndo: boolean,
): (s: TurnSession<S>, a: TurnAction<M>) => TurnSession<S> {
  return (s, a) => {
    switch (a.type) {
      case 'move': {
        if (sessionOutcome(rules, s) !== null) return s;
        const cur = last(s);
        if (!rules.isLegal(cur, a.move)) return s;
        const next = rules.apply(cur, a.move);
        // 되돌리기가 없는 게임은 처음과 지금 상태만 남긴다(수가 많은 게임의 저장이 커지지 않게)
        return { ...s, history: allowUndo ? [...s.history, next] : [s.history[0], next] };
      }
      case 'undo': {
        const length = undoLength(rules, s, a.to);
        if (!allowUndo || sessionOutcome(rules, s) !== null || length === 0) return s;
        return { ...s, history: s.history.slice(0, length) };
      }
      case 'resign':
        if (sessionOutcome(rules, s) !== null) return s;
        return { ...s, resignedBy: a.by ?? rules.currentPlayer(last(s)) };
      case 'agreeDraw':
        if (sessionOutcome(rules, s) !== null) return s;
        return { ...s, agreedDraw: true };
      case 'newGame':
        return createSession(rules);
      case 'markRecorded':
        return s.recorded ? s : { ...s, recorded: true };
    }
  };
}
