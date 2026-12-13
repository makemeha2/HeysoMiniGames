import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useAppData } from './AppDataContext';
import { bestBefore, recordPuzzleSolve } from './profiles';
import {
  createPuzzleSession,
  isSessionSolved,
  puzzleReducer,
  type PuzzleAction,
  type PuzzleSession,
} from './puzzleSession';
import { withoutSave, type AppData, type SavedGame, type SavedPuzzleGame } from './storage';
import type { Profile, PuzzleRules } from './types';

export interface PuzzleResult {
  elapsedMs: number;
  isNewBest: boolean;
  bestMs: number | null; // 이번 판을 기록한 뒤의 최고 기록
  bestEligible: boolean; // 이 판이 최고 기록 후보였는지(최고 기록을 재는 판이고 힌트를 안 썼음)
  bestTime: boolean; // 이 난이도가 최고 기록을 재는지
}

export interface PuzzleGame<P, S, A> {
  puzzle: P;
  state: S;
  solved: boolean;
  canUndo: boolean;
  hintUsed: boolean;
  elapsedMs: number;
  paused: boolean;
  result: PuzzleResult | null;
  act(a: A, opts?: { viaHint?: boolean }): boolean;
  markHint(): void;
  undo(): void;
  newGame(): void;
  pause(): void;
  resume(): void;
}

// 걸린 시간: base는 멈춰 있을 때까지 모은 시간, since는 지금 돌고 있는 구간의 시작(멈췄으면 null)
interface Clock {
  base: number;
  since: number | null;
}

function readClock(c: Clock): number {
  return c.base + (c.since === null ? 0 : Date.now() - c.since);
}

function stopClock(c: Clock): void {
  c.base = readClock(c);
  c.since = null;
}

function sameOptions(a: Record<string, string>, b: Record<string, string>): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k]);
}

function isOwnSave(save: SavedGame | undefined, profileId: string): save is SavedPuzzleGame {
  return save?.kind === 'puzzle' && save.profileId === profileId;
}

// 저장할 만한 판: 아직 안 풀었고, 무언가를 했다(행동이나 힌트)
function worthSaving<P, S, A>(rules: PuzzleRules<P, S, A>, s: PuzzleSession<P, S>): boolean {
  return !isSessionSolved(rules, s) && (s.history.length > 1 || s.hintUsed);
}

// 저장된 판이 이 사람·이 옵션의 올바른 판이고 아직 안 풀었으면 이어서 한다.
// 아니면 새 판을 만들고, 남아 있던 퍼즐 저장은 버리라고 알린다.
function restoreSession<P, S, A>(
  data: AppData,
  gameId: string,
  rules: PuzzleRules<P, S, A>,
  profileId: string,
  options: Record<string, string>,
  random: () => number,
): { session: PuzzleSession<P, S>; elapsedMs: number; discardSave: boolean } {
  const saved = data.saves[gameId];
  if (isOwnSave(saved, profileId) && sameOptions(saved.options, options) && rules.isValidPuzzle(saved.puzzle)) {
    const puzzle = saved.puzzle;
    if (saved.history.length > 0 && saved.history.every((s) => rules.isValidState(puzzle, s))) {
      const session: PuzzleSession<P, S> = {
        puzzle,
        history: saved.history as S[],
        hintUsed: saved.hintUsed,
        recorded: false,
      };
      if (!isSessionSolved(rules, session)) return { session, elapsedMs: saved.elapsedMs, discardSave: false };
    }
  }
  return {
    session: createPuzzleSession(rules, rules.create(options, random)),
    elapsedMs: 0,
    discardSave: saved?.kind === 'puzzle',
  };
}

/**
 * 1인 퍼즐 한 판의 세션(되돌리기·힌트 표시·시간 재기·저장/복원·기록).
 *
 * `gameId`, `profile`, `options`는 마운트할 때 정해진다. 바꾸려면 `key`를 바꿔 다시 마운트한다.
 * `rules`는 매 렌더마다 새 객체여도 된다(최신 값을 ref로 읽는다).
 */
export function usePuzzleGame<P, S, A>({
  gameId,
  rules,
  profile,
  options,
  recordKey,
  bestTime,
  random,
}: {
  gameId: string;
  rules: PuzzleRules<P, S, A>;
  profile: Profile;
  options: Record<string, string>;
  recordKey: string;
  bestTime: boolean;
  random?: () => number; // 기본 Math.random
}): PuzzleGame<P, S, A> {
  const { data, update } = useAppData();
  const profileId = profile.id;

  // rules·options·random은 매 렌더 새 값일 수 있다. 효과와 콜백은 ref로 최신 값을 읽는다.
  const rulesRef = useRef(rules);
  const optionsRef = useRef(options);
  const randomRef = useRef(random);
  useLayoutEffect(() => {
    rulesRef.current = rules;
    optionsRef.current = options;
    randomRef.current = random;
  });

  const reducer = useMemo(() => puzzleReducer(rules), [rules]);
  const [restored] = useState(() =>
    restoreSession(data, gameId, rules, profileId, options, random ?? Math.random),
  );
  const initial = restored.session;
  const [session, dispatch] = useReducer(reducer, initial);

  // 이어서 할 수 없는 퍼즐 저장은 지운다. 그대로 두면 다음에도 "이어서 하기"가 뜬다.
  useEffect(() => {
    if (!restored.discardSave) return;
    update((d) => (d.saves[gameId]?.kind === 'puzzle' ? withoutSave(d, gameId) : d));
  }, [restored, gameId, update]);

  // dispatch는 비동기라서, act()가 바로 결과를 알 수 있도록 최신 세션을 따로 들고 있는다.
  // 모든 행동이 send를 거치므로 리듀서 상태와 항상 같은 값이다.
  const latest = useRef(initial);
  const send = useCallback((a: PuzzleAction<P, A>): PuzzleSession<P, S> => {
    const prev = latest.current;
    const next = puzzleReducer(rulesRef.current)(prev, a);
    if (next === prev) return prev;
    latest.current = next;
    dispatch(a);
    return next;
  }, []);

  const clock = useRef<Clock>({ base: restored.elapsedMs, since: null });
  const [elapsedMs, setElapsedMs] = useState(restored.elapsedMs);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const solved = useMemo(() => isSessionSolved(rules, session), [rules, session]);
  const running = !solved && !paused && !hidden;

  // 돌고 있는 동안만 시간을 잰다. 화면에는 1초마다 알린다.
  useEffect(() => {
    if (!running) return;
    const c = clock.current;
    c.since = Date.now();
    const id = setInterval(() => setElapsedMs(readClock(c)), 1000);
    return () => {
      clearInterval(id);
      stopClock(c);
      setElapsedMs(c.base);
    };
  }, [running]);

  // 최신 세션을 시간과 함께 저장한다. 다 푼 판이나 아무것도 안 한 판은 쓰지 않는다:
  // 다 푼 뒤의 저장(언마운트·창 가림)이 지운 저장을 되살리면 안 된다.
  const writeSave = useCallback(() => {
    const s = latest.current;
    if (!worthSaving(rulesRef.current, s)) return;
    const save: SavedPuzzleGame = {
      kind: 'puzzle',
      profileId,
      options: optionsRef.current,
      puzzle: s.puzzle,
      history: s.history,
      elapsedMs: readClock(clock.current),
      hintUsed: s.hintUsed,
    };
    update((d) => ({ ...d, saves: { ...d.saves, [gameId]: save } }));
  }, [gameId, profileId, update]);

  // 창이 가려지면 시간을 멈추고 저장한다
  useEffect(() => {
    const onChange = () => {
      if (document.hidden) writeSave();
      setHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, [writeSave]);

  // 나갈 때 저장한다
  useEffect(() => () => writeSave(), [writeSave]);

  // 세션이 바뀔 때마다 저장한다. 저장할 만하지 않은 판(다 풂, 새 판)은 이 사람의 저장을 지운다.
  // 마운트 직후의 세션은 건너뛴다.
  useEffect(() => {
    if (session === initial) return;
    if (worthSaving(rulesRef.current, session)) writeSave();
    else update((d) => (isOwnSave(d.saves[gameId], profileId) ? withoutSave(d, gameId) : d));
  }, [session, initial, gameId, profileId, update, writeSave]);

  // 다 풀면 한 번만 기록한다. StrictMode가 효과를 다시 실행해도 같은 세션은 건너뛴다.
  const [result, setResult] = useState<PuzzleResult | null>(null);
  const recordedFor = useRef<PuzzleSession<P, S> | null>(null);
  useEffect(() => {
    if (!isSessionSolved(rulesRef.current, session) || session.recorded || recordedFor.current === session) return;
    recordedFor.current = session;
    stopClock(clock.current);
    const elapsed = clock.current.base;
    const bestEligible = bestTime && !session.hintUsed;
    const before = { ms: null as number | null };
    update((d) => {
      before.ms = bestBefore(d, gameId, profileId, recordKey);
      return recordPuzzleSolve(d, gameId, profileId, recordKey, { elapsedMs: elapsed, bestEligible });
    });
    const isNewBest = bestEligible && (before.ms === null || elapsed < before.ms);
    setResult({ elapsedMs: elapsed, isNewBest, bestMs: isNewBest ? elapsed : before.ms, bestEligible, bestTime });
    send({ type: 'markRecorded' });
  }, [session, gameId, profileId, recordKey, bestTime, update, send]);

  const act = useCallback(
    (a: A, opts?: { viaHint?: boolean }): boolean => {
      const prev = latest.current;
      return send({ type: 'act', action: a, viaHint: opts?.viaHint }).history !== prev.history;
    },
    [send],
  );
  const markHint = useCallback(() => void send({ type: 'markHint' }), [send]);
  const undo = useCallback(() => void send({ type: 'undo' }), [send]);
  const newGame = useCallback(() => {
    const puzzle = rulesRef.current.create(optionsRef.current, randomRef.current ?? Math.random);
    send({ type: 'newGame', puzzle });
    // 시간이 돌고 있었으면 지금부터 다시, 멈춰 있었으면 다시 돌 때 시작한다
    const c = clock.current;
    c.base = 0;
    if (c.since !== null) c.since = Date.now();
    setElapsedMs(0);
    setResult(null);
  }, [send]);
  const pause = useCallback(() => {
    writeSave();
    setPaused(true);
  }, [writeSave]);
  const resume = useCallback(() => setPaused(false), []);

  return {
    puzzle: session.puzzle,
    state: session.history[session.history.length - 1],
    solved,
    canUndo: !solved && session.history.length > 1,
    hintUsed: session.hintUsed,
    elapsedMs,
    paused,
    result: solved ? result : null,
    act,
    markHint,
    undo,
    newGame,
    pause,
    resume,
  };
}
