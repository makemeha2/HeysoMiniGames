import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useAppData } from './AppDataContext';
import { recordResult } from './profiles';
import type { AppData, SavedTurnGame } from './storage';
import {
  createSession,
  sessionOutcome,
  turnReducer,
  type TurnAction,
  type TurnSession,
} from './turnSession';
import type { Outcome, PlayerIndex, Profile, TurnBasedRules } from './types';

export interface TurnGame<S, M> {
  state: S;
  current: PlayerIndex;
  outcome: Outcome;
  canUndo: boolean;
  lastMoveIndex: number;
  play(m: M): boolean;
  undo(): void;
  resign(): void;
  newGame(): void;
}

// 저장된 판이 지금 고른 두 사람(같은 순서)의 것이면 이어서 하고, 아니면 새 판.
function restoreSession<S, M>(
  data: AppData,
  gameId: string,
  rules: TurnBasedRules<S, M>,
  id0: string,
  id1: string,
): TurnSession<S> {
  const saved = data.saves[gameId];
  if (saved && saved.playerIds[0] === id0 && saved.playerIds[1] === id1 && saved.history.length > 0) {
    return { history: saved.history as S[], resignedBy: saved.resignedBy, recorded: false };
  }
  return createSession(rules);
}

export function useTurnGame<S, M>({
  gameId,
  rules,
  players,
  allowUndo,
}: {
  gameId: string;
  rules: TurnBasedRules<S, M>;
  players: [Profile, Profile];
  allowUndo: boolean;
}): TurnGame<S, M> {
  const { data, update } = useAppData();
  const id0 = players[0].id;
  const id1 = players[1].id;

  const reducer = useMemo(() => turnReducer(rules, allowUndo), [rules, allowUndo]);
  const [initial] = useState(() => restoreSession(data, gameId, rules, id0, id1));
  const [session, dispatch] = useReducer(reducer, initial);

  // dispatch는 비동기라서, play()가 바로 결과를 알 수 있도록 최신 세션을 따로 들고 있는다.
  // 모든 행동이 send를 거치므로 리듀서 상태와 항상 같은 값이다.
  const latest = useRef(initial);
  const send = useCallback(
    (a: TurnAction<M>): boolean => {
      const prev = latest.current;
      const next = reducer(prev, a);
      if (next === prev) return false;
      latest.current = next;
      dispatch(a);
      return true;
    },
    [reducer],
  );

  // 승부가 나면 한 번만 기록한다. StrictMode가 효과를 다시 실행해도 같은 세션은 건너뛴다.
  const recordedFor = useRef<TurnSession<S> | null>(null);
  useEffect(() => {
    const outcome = sessionOutcome(rules, session);
    if (outcome === null || session.recorded || recordedFor.current === session) return;
    recordedFor.current = session;
    update((d) => recordResult(d, gameId, [id0, id1], outcome));
    send({ type: 'markRecorded' });
  }, [session, rules, gameId, id0, id1, update, send]);

  // 세션이 바뀔 때마다 저장한다. 끝난 판이나 아직 수가 없는 판은 저장을 지운다.
  // 마운트 직후의 세션은 건너뛴다: 다른 사람들의 저장을 새 판이 바로 지우지 않게.
  useEffect(() => {
    if (session === initial) return;
    const keep = session.history.length > 1 && sessionOutcome(rules, session) === null;
    update((d) => {
      if (keep) {
        const save: SavedTurnGame = {
          playerIds: [id0, id1],
          history: session.history,
          resignedBy: session.resignedBy,
        };
        return { ...d, saves: { ...d.saves, [gameId]: save } };
      }
      if (!(gameId in d.saves)) return d;
      const saves = { ...d.saves };
      delete saves[gameId];
      return { ...d, saves };
    });
  }, [session, initial, rules, gameId, id0, id1, update]);

  const play = useCallback((m: M) => send({ type: 'move', move: m }), [send]);
  const undo = useCallback(() => void send({ type: 'undo' }), [send]);
  const resign = useCallback(() => void send({ type: 'resign' }), [send]);
  const newGame = useCallback(() => void send({ type: 'newGame' }), [send]);

  const outcome = useMemo(() => sessionOutcome(rules, session), [rules, session]);
  const state = session.history[session.history.length - 1];

  return {
    state,
    current: rules.currentPlayer(state),
    outcome,
    canUndo: allowUndo && outcome === null && session.history.length > 1,
    lastMoveIndex: session.history.length - 1,
    play,
    undo,
    resign,
    newGame,
  };
}
