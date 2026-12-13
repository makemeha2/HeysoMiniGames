import { StrictMode, type ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider, useAppData } from './AppDataContext';
import { STORAGE_KEY, defaultData, saveData, type AppData, type SavedPuzzleGame } from './storage';
import type { Profile, PuzzleRules } from './types';
import { usePuzzleGame } from './usePuzzleGame';

// 가짜 퍼즐: 숫자 n칸(0 또는 1)을 모두 1로 채우면 다 푼다. 행동 = 1로 바꿀 칸 번호.
type P = { n: number };
type S = number[];
const fillRules: PuzzleRules<P, S, number> = {
  create: () => ({ n: 3 }),
  start: (p) => Array.from({ length: p.n }, () => 0),
  apply: (_p, s, a) => (s[a] === 0 ? s.map((x, i) => (i === a ? 1 : x)) : s),
  isSolved: (_p, s) => s.every((x) => x === 1),
  isValidPuzzle: (v): v is P => typeof v === 'object' && v !== null && (v as P).n === 3,
  isValidState: (p, v): v is S =>
    Array.isArray(v) && v.length === p.n && v.every((x) => x === 0 || x === 1),
};

const GAME = 'fill';
const KEY = 'easy';
const OPTIONS = { level: 'easy' };
const A: Profile = { id: 'a', name: '가', color: '#E5779F' };
const B: Profile = { id: 'b', name: '나', color: '#5A3E4B' };

let hidden = false;

beforeEach(() => {
  vi.useFakeTimers();
  hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
});

afterEach(() => {
  vi.useRealTimers();
});

function setHidden(v: boolean) {
  hidden = v;
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

function seed(extra: Partial<AppData> = {}): void {
  saveData({ ...defaultData(), profiles: [A, B], ...extra });
}

function stored(): AppData {
  return JSON.parse(localStorage.getItem(STORAGE_KEY)!) as AppData;
}

function save(extra: Partial<SavedPuzzleGame> = {}): SavedPuzzleGame {
  return {
    kind: 'puzzle',
    profileId: 'a',
    options: OPTIONS,
    puzzle: { n: 3 },
    history: [[0, 0, 0], [1, 0, 0]],
    elapsedMs: 42_000,
    hintUsed: true,
    ...extra,
  };
}

function Plain({ children }: { children: ReactNode }) {
  return <AppDataProvider>{children}</AppDataProvider>;
}

function Strict({ children }: { children: ReactNode }) {
  return (
    <StrictMode>
      <AppDataProvider>{children}</AppDataProvider>
    </StrictMode>
  );
}

function renderGame({
  strict = false,
  profile = A,
  bestTime = true,
}: { strict?: boolean; profile?: Profile; bestTime?: boolean } = {}) {
  return renderHook(
    () => ({
      game: usePuzzleGame({ gameId: GAME, rules: fillRules, profile, options: OPTIONS, recordKey: KEY, bestTime }),
      app: useAppData(),
    }),
    { wrapper: strict ? Strict : Plain },
  );
}

type R = ReturnType<typeof renderGame>['result'];

function actAll(result: R, cells: number[], viaHint = false) {
  for (const c of cells) {
    act(() => {
      result.current.game.act(c, { viaHint });
    });
  }
}

function wait(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('usePuzzleGame', () => {
  it('act는 판이 바뀔 때만 true를 돌려준다(같은 틱 연타 포함)', () => {
    seed();
    const { result } = renderGame();
    expect(result.current.game.state).toEqual([0, 0, 0]);
    expect(result.current.game.puzzle).toEqual({ n: 3 });
    expect(result.current.game.canUndo).toBe(false);
    let first = false;
    let second = true;
    act(() => {
      first = result.current.game.act(0);
      second = result.current.game.act(0);
    });
    expect(first).toBe(true);
    expect(second).toBe(false);
    expect(result.current.game.state).toEqual([1, 0, 0]);
    expect(result.current.game.canUndo).toBe(true);
    act(() => result.current.game.undo());
    expect(result.current.game.state).toEqual([0, 0, 0]);
  });

  it('시간은 1초마다 늘고, pause 동안과 document.hidden 동안은 멈춘다', () => {
    seed();
    const { result } = renderGame();
    expect(result.current.game.elapsedMs).toBe(0);
    wait(3000);
    expect(result.current.game.elapsedMs).toBe(3000);

    act(() => result.current.game.pause());
    expect(result.current.game.paused).toBe(true);
    wait(5000);
    expect(result.current.game.elapsedMs).toBe(3000);
    act(() => result.current.game.resume());
    expect(result.current.game.paused).toBe(false);
    wait(2000);
    expect(result.current.game.elapsedMs).toBe(5000);

    setHidden(true);
    wait(10_000);
    expect(result.current.game.elapsedMs).toBe(5000);
    setHidden(false);
    wait(1000);
    expect(result.current.game.elapsedMs).toBe(6000);
  });

  it('다 풀면 recordPuzzleSolve를 한 번만 부르고 result.isNewBest를 알려 준다 (StrictMode)', () => {
    seed({ puzzleStats: { [GAME]: { a: { [KEY]: { solved: 2, bestMs: 10_000 } } } } });
    const { result, rerender } = renderGame({ strict: true });
    wait(4000);
    actAll(result, [0, 1, 2]);
    rerender();
    rerender();
    expect(result.current.game.solved).toBe(true);
    expect(result.current.game.canUndo).toBe(false);
    expect(result.current.app.data.puzzleStats[GAME].a[KEY]).toEqual({ solved: 3, bestMs: 4000 });
    expect(stored().puzzleStats[GAME].a[KEY]).toEqual({ solved: 3, bestMs: 4000 });
    expect(result.current.game.result).toEqual({
      elapsedMs: 4000,
      isNewBest: true,
      bestMs: 4000,
      bestEligible: true,
      bestTime: true,
    });
    // 다 푼 뒤에는 시간이 멈춘다
    wait(5000);
    expect(result.current.game.elapsedMs).toBe(4000);

    // 새 판은 처음부터, 다음 풀이도 기록된다(이번엔 더 느려 새 기록이 아니다)
    act(() => result.current.game.newGame());
    expect(result.current.game.solved).toBe(false);
    expect(result.current.game.result).toBeNull();
    expect(result.current.game.elapsedMs).toBe(0);
    wait(6000);
    actAll(result, [0, 1, 2]);
    expect(result.current.app.data.puzzleStats[GAME].a[KEY]).toEqual({ solved: 4, bestMs: 4000 });
    expect(result.current.game.result).toMatchObject({ elapsedMs: 6000, isNewBest: false, bestMs: 4000 });
  });

  it('힌트를 쓴 판은 solved만 오르고 bestMs는 그대로다', () => {
    seed({ puzzleStats: { [GAME]: { a: { [KEY]: { solved: 1, bestMs: 10_000 } } } } });
    const { result } = renderGame();
    wait(2000);
    act(() => result.current.game.markHint());
    expect(result.current.game.hintUsed).toBe(true);
    actAll(result, [0, 1, 2]);
    expect(result.current.app.data.puzzleStats[GAME].a[KEY]).toEqual({ solved: 2, bestMs: 10_000 });
    expect(result.current.game.result).toEqual({
      elapsedMs: 2000,
      isNewBest: false,
      bestMs: 10_000,
      bestEligible: false,
      bestTime: true,
    });
  });

  it('bestTime: false면 result.bestEligible이 false이고 bestMs는 null로 남는다', () => {
    seed();
    const { result } = renderGame({ bestTime: false });
    wait(1000);
    actAll(result, [0, 1, 2]);
    expect(result.current.app.data.puzzleStats[GAME].a[KEY]).toEqual({ solved: 1, bestMs: null });
    expect(result.current.game.result).toEqual({
      elapsedMs: 1000,
      isNewBest: false,
      bestMs: null,
      bestEligible: false,
      bestTime: false,
    });
  });

  it('행동마다 SavedPuzzleGame을 저장하고, 다시 마운트하면 판·elapsedMs·hintUsed가 이어진다', () => {
    seed();
    const first = renderGame();
    wait(2000);
    actAll(first.result, [0], true);
    expect(stored().saves[GAME]).toEqual({
      kind: 'puzzle',
      profileId: 'a',
      options: OPTIONS,
      puzzle: { n: 3 },
      history: [[0, 0, 0], [1, 0, 0]],
      elapsedMs: 2000,
      hintUsed: true,
    });
    wait(3000);
    act(() => first.result.current.game.pause()); // pause도 시간과 함께 쓴다
    expect((stored().saves[GAME] as SavedPuzzleGame).elapsedMs).toBe(5000);
    act(() => first.result.current.game.resume());
    wait(1000);
    setHidden(true); // 가려질 때도 쓴다
    expect((stored().saves[GAME] as SavedPuzzleGame).elapsedMs).toBe(6000);
    setHidden(false);
    wait(1000);
    first.unmount(); // 나갈 때도 쓴다
    expect((stored().saves[GAME] as SavedPuzzleGame).elapsedMs).toBe(7000);

    const { result } = renderGame({ strict: true });
    expect(result.current.game.state).toEqual([1, 0, 0]);
    expect(result.current.game.elapsedMs).toBe(7000);
    expect(result.current.game.hintUsed).toBe(true);
    expect(result.current.game.canUndo).toBe(true);
    wait(1000);
    expect(result.current.game.elapsedMs).toBe(8000);
  });

  it('같은 프로필의 저장이 아니거나 isValidPuzzle/isValidState를 통과하지 못하면 새 판을 만들고 저장을 지운다', () => {
    const bad: SavedPuzzleGame[] = [
      save({ profileId: 'b' }),
      save({ options: { level: 'hard' } }),
      save({ puzzle: { n: 9 } }),
      save({ history: [[0, 0, 0], 'junk'] }),
      save({ history: [] }),
      save({ history: [[0, 0, 0], [1, 1, 1]] }), // 이미 다 푼 판
    ];
    for (const strict of [false, true]) {
      for (const s of bad) {
        seed({ saves: { [GAME]: s } });
        const { result, unmount } = renderGame({ strict });
        expect(result.current.game.state).toEqual([0, 0, 0]);
        expect(result.current.game.elapsedMs).toBe(0);
        expect(result.current.game.hintUsed).toBe(false);
        expect(result.current.game.solved).toBe(false);
        expect(result.current.app.data.saves[GAME]).toBeUndefined();
        expect(stored().saves[GAME]).toBeUndefined();
        unmount();
      }
    }
    expect(stored().puzzleStats[GAME]).toBeUndefined();
  });

  it('올바른 저장은 그대로 이어서 한다', () => {
    seed({ saves: { [GAME]: save() } });
    const { result } = renderGame();
    expect(result.current.game.state).toEqual([1, 0, 0]);
    expect(result.current.game.elapsedMs).toBe(42_000);
    expect(result.current.game.hintUsed).toBe(true);
    expect(stored().saves[GAME]).toEqual(save());
  });

  it('다 푼 판은 저장을 지운다', () => {
    seed({ saves: { [GAME]: save() } });
    const { result } = renderGame();
    actAll(result, [1, 2]);
    expect(result.current.game.solved).toBe(true);
    expect(result.current.app.data.saves[GAME]).toBeUndefined();
    expect(stored().saves[GAME]).toBeUndefined();
  });

  it('다 푼 뒤 visibilitychange(hidden)와 언마운트가 일어나도 saves[gameId]는 undefined로 남는다', () => {
    for (const strict of [false, true]) {
      seed();
      const { result, unmount } = renderGame({ strict });
      actAll(result, [0, 1]);
      expect(stored().saves[GAME]).toBeDefined();
      actAll(result, [2]);
      act(() => result.current.game.pause());
      setHidden(true);
      expect(stored().saves[GAME]).toBeUndefined();
      setHidden(false);
      unmount();
      expect(stored().saves[GAME]).toBeUndefined();
      expect(stored().puzzleStats[GAME].a[KEY].solved).toBe(1);
    }
  });

  it('아직 아무것도 하지 않은 판은 나가도 저장하지 않는다', () => {
    seed();
    const { unmount } = renderGame({ strict: true });
    wait(3000);
    setHidden(true);
    unmount();
    expect(stored().saves[GAME]).toBeUndefined();
  });

  it('rules가 매 렌더마다 새 객체여도 렌더가 무한히 반복되지 않는다', () => {
    seed();
    let renders = 0;
    const { result } = renderHook(
      () => {
        renders += 1;
        return usePuzzleGame({
          gameId: GAME,
          rules: { ...fillRules },
          profile: A,
          options: { ...OPTIONS },
          recordKey: KEY,
          bestTime: true,
        });
      },
      { wrapper: Plain },
    );
    act(() => {
      result.current.act(0);
    });
    expect(result.current.state).toEqual([1, 0, 0]);
    expect(renders).toBeLessThan(20);
  });
});
