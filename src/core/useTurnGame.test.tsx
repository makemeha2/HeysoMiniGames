import { StrictMode, type ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppDataProvider, useAppData } from './AppDataContext';
import { STORAGE_KEY, defaultData, saveData, type AppData } from './storage';
import type { PlayerIndex, Profile, TurnBasedRules } from './types';
import { useTurnGame } from './useTurnGame';

// 가짜 "숫자 세기" 게임: 상태 = 둔 수의 배열, 다음 수는 길이+1만 둘 수 있다.
// 3수가 놓이면 그때 차례인 사람이 이긴다(3수째 → 1번 플레이어 승).
const countRules: TurnBasedRules<number[], number> = {
  init: () => [],
  currentPlayer: (s) => (s.length % 2) as PlayerIndex,
  isLegal: (s, m) => m === s.length + 1,
  apply: (s, m) => [...s, m],
  outcome: (s) => (s.length >= 3 ? { kind: 'win', winner: (s.length % 2) as PlayerIndex } : null),
  legalMoves: (s) => (s.length >= 3 ? [] : [s.length + 1]),
};

// 저장된 상태를 검사하는 판: 상태는 정수 배열이어야 한다.
const checkedRules: TurnBasedRules<number[], number> = {
  ...countRules,
  isValidState: (s): s is number[] => Array.isArray(s) && s.every((x) => Number.isInteger(x)),
};

const GAME = 'count';
const A: Profile = { id: 'a', name: '가', color: '#E5779F' };
const B: Profile = { id: 'b', name: '나', color: '#5A3E4B' };
const C: Profile = { id: 'c', name: '다', color: '#7FB8D8' };

function seed(extra: Partial<AppData> = {}): void {
  saveData({ ...defaultData(), profiles: [A, B, C], ...extra });
}

function stored(): AppData {
  return JSON.parse(localStorage.getItem(STORAGE_KEY)!) as AppData;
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

function renderGame(
  players: [Profile, Profile],
  {
    strict = false,
    allowUndo = true,
    rules = countRules,
  }: { strict?: boolean; allowUndo?: boolean; rules?: TurnBasedRules<number[], number> } = {},
) {
  return renderHook(
    () => ({
      game: useTurnGame({ gameId: GAME, rules, players, allowUndo }),
      app: useAppData(),
    }),
    { wrapper: strict ? Strict : Plain },
  );
}

function playAll(result: { current: { game: { play(m: number): boolean } } }, moves: number[]) {
  for (const m of moves) {
    act(() => {
      result.current.game.play(m);
    });
  }
}

describe('useTurnGame', () => {
  it('처음에는 초기 상태이고 차례는 0번', () => {
    seed();
    const { result } = renderGame([A, B]);
    expect(result.current.game.state).toEqual([]);
    expect(result.current.game.current).toBe(0);
    expect(result.current.game.outcome).toBeNull();
    expect(result.current.game.canUndo).toBe(false);
    expect(result.current.game.lastMoveIndex).toBe(0);
  });

  it('play는 둘 수 있을 때만 true를 돌려준다(같은 틱 연타 포함)', () => {
    seed();
    const { result } = renderGame([A, B]);
    let first = false;
    let second = true;
    act(() => {
      first = result.current.game.play(1);
      second = result.current.game.play(1);
    });
    expect(first).toBe(true);
    expect(second).toBe(false);
    expect(result.current.game.state).toEqual([1]);
    expect(result.current.game.current).toBe(1);
    expect(result.current.game.lastMoveIndex).toBe(1);
  });

  it('undo는 한 수를 되돌리고, allowUndo=false면 할 수 없다', () => {
    seed();
    const { result } = renderGame([A, B]);
    playAll(result, [1, 2]);
    expect(result.current.game.canUndo).toBe(true);
    act(() => result.current.game.undo());
    expect(result.current.game.state).toEqual([1]);

    const other = renderGame([A, C], { allowUndo: false });
    playAll(other.result, [1]);
    expect(other.result.current.game.canUndo).toBe(false);
    act(() => other.result.current.game.undo());
    expect(other.result.current.game.state).toEqual([1]);
  });

  it('승부가 나면 전적이 정확히 한 번 기록된다', () => {
    seed();
    const { result, rerender } = renderGame([A, B]);
    playAll(result, [1, 2, 3]);
    expect(result.current.game.outcome).toEqual({ kind: 'win', winner: 1 });
    rerender();
    rerender();
    rerender();
    expect(result.current.app.data.stats[GAME][B.id]).toEqual({ win: 1, loss: 0, draw: 0 });
    expect(result.current.app.data.stats[GAME][A.id]).toEqual({ win: 0, loss: 1, draw: 0 });
    expect(stored().stats[GAME][B.id].win).toBe(1);
    expect(result.current.game.canUndo).toBe(false);
  });

  it('StrictMode에서도 전적이 정확히 한 번 기록된다', () => {
    seed();
    const { result, rerender } = renderGame([A, B], { strict: true });
    playAll(result, [1, 2, 3]);
    rerender();
    expect(result.current.app.data.stats[GAME][B.id].win).toBe(1);
  });

  it('StrictMode에서 끝난 판을 복원해도 한 번만 기록된다', () => {
    seed({ saves: { [GAME]: { kind: 'turn', playerIds: ['a', 'b'], history: [[], [1]], resignedBy: 1 } } });
    const { result } = renderGame([A, B], { strict: true });
    expect(result.current.game.outcome).toEqual({ kind: 'win', winner: 0 });
    expect(result.current.app.data.stats[GAME][A.id].win).toBe(1);
    expect(result.current.app.data.stats[GAME][B.id].loss).toBe(1);
    expect(result.current.app.data.saves[GAME]).toBeUndefined();
  });

  it('둔 수는 저장되고, 승부가 기록되면 저장이 지워진다', () => {
    seed();
    const { result } = renderGame([A, B]);
    playAll(result, [1]);
    expect(stored().saves[GAME]).toEqual({ kind: 'turn', playerIds: ['a', 'b'], history: [[], [1]], resignedBy: null });
    playAll(result, [2, 3]);
    expect(stored().saves[GAME]).toBeUndefined();
    expect(result.current.app.data.saves[GAME]).toBeUndefined();
  });

  it('새로고침 복원: 2수 둔 뒤 다시 마운트하면 이어서 한다', () => {
    seed();
    const first = renderGame([A, B]);
    playAll(first.result, [1, 2]);
    first.unmount();

    const { result } = renderGame([A, B]);
    expect(result.current.game.state).toEqual([1, 2]);
    expect(result.current.game.lastMoveIndex).toBe(2); // history 길이 3
    expect(result.current.game.current).toBe(0);
    playAll(result, [3]);
    expect(result.current.game.outcome).toEqual({ kind: 'win', winner: 1 });
  });

  it('다른 플레이어로 시작하면 복원하지 않고, 기존 저장도 바로 지우지 않는다', () => {
    seed();
    const first = renderGame([A, B]);
    playAll(first.result, [1, 2]);
    first.unmount();

    const swapped = renderGame([B, A], { strict: true });
    expect(swapped.result.current.game.state).toEqual([]);
    expect(swapped.result.current.game.lastMoveIndex).toBe(0);
    expect(stored().saves[GAME]).toMatchObject({ kind: 'turn', playerIds: ['a', 'b'] });
    swapped.unmount();

    const others = renderGame([A, C], { strict: true });
    expect(others.result.current.game.state).toEqual([]);
    expect(stored().saves[GAME]).toMatchObject({ kind: 'turn', playerIds: ['a', 'b'] });
    playAll(others.result, [1]);
    expect(stored().saves[GAME]).toEqual({ kind: 'turn', playerIds: ['a', 'c'], history: [[], [1]], resignedBy: null });
  });

  it('resign: 현재 차례인 사람이 기권하고, 승부 후 resign은 무시된다', () => {
    seed();
    const { result } = renderGame([A, B]);
    playAll(result, [1]);
    act(() => result.current.game.resign());
    expect(result.current.game.outcome).toEqual({ kind: 'win', winner: 0 });
    expect(result.current.app.data.stats[GAME][A.id].win).toBe(1);
    act(() => result.current.game.resign());
    expect(result.current.game.outcome).toEqual({ kind: 'win', winner: 0 });
    expect(result.current.app.data.stats[GAME][A.id]).toEqual({ win: 1, loss: 0, draw: 0 });
    expect(result.current.app.data.stats[GAME][B.id]).toEqual({ win: 0, loss: 1, draw: 0 });
  });

  it('newGame: 전적은 유지하고 새 판을 시작하며, 다음 승부도 기록된다', () => {
    seed();
    const { result } = renderGame([A, B]);
    playAll(result, [1, 2, 3]);
    act(() => result.current.game.newGame());
    expect(result.current.game.state).toEqual([]);
    expect(result.current.game.outcome).toBeNull();
    expect(result.current.app.data.stats[GAME][B.id].win).toBe(1);
    expect(stored().saves[GAME]).toBeUndefined();

    playAll(result, [1, 2, 3]);
    expect(result.current.app.data.stats[GAME][B.id].win).toBe(2);
  });

  it('rules가 매 렌더마다 새 객체여도 렌더가 무한히 반복되지 않는다', () => {
    seed();
    let renders = 0;
    const { result } = renderHook(
      () => {
        renders += 1;
        return {
          game: useTurnGame({ gameId: GAME, rules: { ...countRules }, players: [A, B], allowUndo: true }),
          app: useAppData(),
        };
      },
      { wrapper: Plain },
    );
    playAll(result, [1, 2]);
    expect(result.current.game.state).toEqual([1, 2]);
    expect(stored().saves[GAME].history).toEqual([[], [1], [1, 2]]);
    expect(renders).toBeLessThan(20);
  });

  it('진행 중 newGame은 기록하지 않고 저장을 지운다', () => {
    seed();
    const { result } = renderGame([A, B]);
    playAll(result, [1, 2]);
    act(() => result.current.game.newGame());
    expect(result.current.game.state).toEqual([]);
    expect(result.current.app.data.stats[GAME]).toBeUndefined();
    expect(stored().saves[GAME]).toBeUndefined();
  });

  it('저장된 판의 상태가 올바르지 않으면 새 판으로 시작하고 그 저장을 지운다', () => {
    for (const strict of [false, true]) {
      seed({ saves: { [GAME]: { kind: 'turn', playerIds: ['a', 'b'], history: [[], 'junk', { old: true }], resignedBy: null } } });
      const { result, unmount } = renderGame([A, B], { strict, rules: checkedRules });
      expect(result.current.game.state).toEqual([]);
      expect(result.current.game.lastMoveIndex).toBe(0);
      expect(result.current.game.outcome).toBeNull();
      expect(result.current.app.data.saves[GAME]).toBeUndefined();
      expect(stored().saves[GAME]).toBeUndefined();
      unmount();
    }
  });

  it('올바른 저장은 검사를 통과해 그대로 이어서 한다', () => {
    seed({ saves: { [GAME]: { kind: 'turn', playerIds: ['a', 'b'], history: [[], [1]], resignedBy: null } } });
    const { result } = renderGame([A, B], { rules: checkedRules });
    expect(result.current.game.state).toEqual([1]);
    expect(stored().saves[GAME].history).toEqual([[], [1]]);
  });

  it('다른 두 사람의 깨진 저장은 건드리지 않는다(이어서 하려 할 때 지운다)', () => {
    const broken = { kind: 'turn' as const, playerIds: ['a', 'b'] as [string, string], history: ['junk'], resignedBy: null };
    seed({ saves: { [GAME]: broken } });
    const { result } = renderGame([A, C], { rules: checkedRules });
    expect(result.current.game.state).toEqual([]);
    expect(stored().saves[GAME]).toEqual(broken);
  });

  it('수를 두기 전에 새 판을 눌러도 다른 두 사람의 저장은 지우지 않는다', () => {
    seed({ saves: { [GAME]: { kind: 'turn', playerIds: ['a', 'b'], history: [[], [1]], resignedBy: null } } });
    const { result } = renderGame([A, C]);
    act(() => result.current.game.newGame());
    expect(result.current.game.state).toEqual([]);
    expect(stored().saves[GAME]).toEqual({ kind: 'turn', playerIds: ['a', 'b'], history: [[], [1]], resignedBy: null });

    // 이 두 사람이 수를 두면 그때 자기 저장으로 바꾸고, 그 뒤 새 판은 자기 저장을 지운다
    playAll(result, [1]);
    expect(stored().saves[GAME]).toMatchObject({ kind: 'turn', playerIds: ['a', 'c'] });
    act(() => result.current.game.newGame());
    expect(stored().saves[GAME]).toBeUndefined();
  });

  it('수를 두기 전에 기권해도 다른 두 사람의 저장은 지우지 않는다', () => {
    seed({ saves: { [GAME]: { kind: 'turn', playerIds: ['a', 'b'], history: [[], [1]], resignedBy: null } } });
    const { result } = renderGame([A, C]);
    act(() => result.current.game.resign());
    expect(result.current.game.outcome).toEqual({ kind: 'win', winner: 1 });
    expect(stored().saves[GAME]).toMatchObject({ kind: 'turn', playerIds: ['a', 'b'] });
  });
});
