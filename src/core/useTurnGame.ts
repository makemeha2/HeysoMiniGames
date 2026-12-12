import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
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

function isPairSave(save: SavedTurnGame | undefined, id0: string, id1: string): save is SavedTurnGame {
  return save !== undefined && save.playerIds[0] === id0 && save.playerIds[1] === id1;
}

// 저장된 판이 지금 고른 두 사람(같은 순서)의 것이면 이어서 하고, 아니면 새 판.
// 그 판의 상태가 올바르지 않으면(깨졌거나 옛 모양) 새 판으로 시작하고, 저장은 버리라고 알린다.
function restoreSession<S, M>(
  data: AppData,
  gameId: string,
  rules: TurnBasedRules<S, M>,
  id0: string,
  id1: string,
): { session: TurnSession<S>; discardSave: boolean } {
  const saved = data.saves[gameId];
  if (isPairSave(saved, id0, id1) && saved.history.length > 0) {
    const { isValidState } = rules;
    if (isValidState && !saved.history.every((s) => isValidState(s))) {
      return { session: createSession(rules), discardSave: true };
    }
    return {
      session: { history: saved.history as S[], resignedBy: saved.resignedBy, recorded: false },
      discardSave: false,
    };
  }
  return { session: createSession(rules), discardSave: false };
}

function withoutSave(d: AppData, gameId: string): AppData {
  const saves = { ...d.saves };
  delete saves[gameId];
  return { ...d, saves };
}

/**
 * 2인 턴제 게임 한 판의 세션(되돌리기·기권·새 판·전적 기록·저장/복원).
 *
 * `players`와 `gameId`는 마운트할 때 정해진다. 바꾸려면 `key`를 바꿔 다시 마운트한다.
 * `rules`는 매 렌더마다 새 객체여도 된다(최신 값을 ref로 읽는다).
 */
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

  // rules는 매 렌더 새 객체일 수 있다. 효과와 send는 의존성 대신 ref로 최신 값을 읽어서
  // rules가 바뀌어도 다시 실행되지 않는다(렌더 무한 반복 방지).
  const rulesRef = useRef(rules);
  useLayoutEffect(() => {
    rulesRef.current = rules;
  });

  const reducer = useMemo(() => turnReducer(rules, allowUndo), [rules, allowUndo]);
  const [restored] = useState(() => restoreSession(data, gameId, rules, id0, id1));
  const initial = restored.session;
  const [session, dispatch] = useReducer(reducer, initial);

  // 이어서 할 수 없는 저장은 지운다. 그대로 두면 다음에도 같은 판을 이어서 하려 한다.
  useEffect(() => {
    if (!restored.discardSave) return;
    update((d) => (isPairSave(d.saves[gameId], id0, id1) ? withoutSave(d, gameId) : d));
  }, [restored, gameId, id0, id1, update]);

  // dispatch는 비동기라서, play()가 바로 결과를 알 수 있도록 최신 세션을 따로 들고 있는다.
  // 모든 행동이 send를 거치므로 리듀서 상태와 항상 같은 값이다.
  const latest = useRef(initial);
  const send = useCallback(
    (a: TurnAction<M>): boolean => {
      const prev = latest.current;
      const next = turnReducer(rulesRef.current, allowUndo)(prev, a);
      if (next === prev) return false;
      latest.current = next;
      dispatch(a);
      return true;
    },
    [allowUndo],
  );

  // 승부가 나면 한 번만 기록한다. StrictMode가 효과를 다시 실행해도 같은 세션은 건너뛴다.
  const recordedFor = useRef<TurnSession<S> | null>(null);
  useEffect(() => {
    const outcome = sessionOutcome(rulesRef.current, session);
    if (outcome === null || session.recorded || recordedFor.current === session) return;
    recordedFor.current = session;
    update((d) => recordResult(d, gameId, [id0, id1], outcome));
    send({ type: 'markRecorded' });
  }, [session, gameId, id0, id1, update, send]);

  // 세션이 바뀔 때마다 저장한다. 끝난 판이나 아직 수가 없는 판은 저장을 지운다.
  // 다른 사람들의 저장은 지우지 않는다: 이 두 사람이 수를 두어 자기 저장을 쓸 때까지 그대로 둔다.
  // 마운트 직후의 세션은 건너뛴다.
  useEffect(() => {
    if (session === initial) return;
    const keep = session.history.length > 1 && sessionOutcome(rulesRef.current, session) === null;
    update((d) => {
      if (keep) {
        const save: SavedTurnGame = {
          playerIds: [id0, id1],
          history: session.history,
          resignedBy: session.resignedBy,
        };
        return { ...d, saves: { ...d.saves, [gameId]: save } };
      }
      return isPairSave(d.saves[gameId], id0, id1) ? withoutSave(d, gameId) : d;
    });
  }, [session, initial, gameId, id0, id1, update]);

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
