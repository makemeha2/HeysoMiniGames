import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { STORAGE_KEY, defaultData, saveData, type AppData } from '../core/storage';
import { ErrorBoundary } from './ErrorBoundary';

function Boom(): never {
  throw new Error('판이 깨졌어요');
}

function seedWithSaves(): AppData {
  const d = defaultData();
  const ids: [string, string] = [d.profiles[0].id, d.profiles[1].id];
  d.saves = {
    gomoku: { kind: 'turn', playerIds: ids, history: [{ broken: true }], resignedBy: null },
    other: { kind: 'turn', playerIds: ids, history: [[]], resignedBy: null },
  };
  saveData(d);
  return d;
}

function stored(): AppData {
  return JSON.parse(localStorage.getItem(STORAGE_KEY)!) as AppData;
}

function renderBroken() {
  const user = userEvent.setup();
  const onReload = vi.fn();
  render(
    <ErrorBoundary onReload={onReload}>
      <Boom />
    </ErrorBoundary>,
  );
  return { user, onReload };
}

describe('ErrorBoundary', () => {
  let consoleError: MockInstance<typeof console.error>;

  beforeEach(() => {
    // React는 잡은 오류도 console.error로 알린다. 테스트 출력이 지저분하지 않게 막는다.
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
    window.location.hash = '';
  });

  it('문제가 없으면 자식을 그대로 보여준다', () => {
    render(
      <ErrorBoundary onReload={vi.fn()}>
        <p>잘 돼요</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('잘 돼요')).toBeInTheDocument();
  });

  it('자식이 오류를 던지면 흰 화면 대신 돼지 안내 화면을 보여준다', () => {
    renderBroken();
    expect(screen.getByText('앗, 문제가 생겼어요!')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '꿀꿀이' })).toHaveAttribute('data-expression', 'surprised');
    expect(screen.getByRole('button', { name: '다시 시작' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '기록 지키며 다시 시작' })).toBeInTheDocument();
  });

  it('게임 화면에서 "다시 시작"을 누르면 그 게임의 저장만 지우고 홈으로 다시 연다', async () => {
    const before = seedWithSaves();
    window.location.hash = '#/game/gomoku';
    const { user, onReload } = renderBroken();

    await user.click(screen.getByRole('button', { name: '다시 시작' }));

    const after = stored();
    expect(after.saves.gomoku).toBeUndefined();
    expect(after.saves.other).toEqual(before.saves.other);
    expect(after.profiles).toEqual(before.profiles);
    expect(window.location.hash).toBe('#/');
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('게임 화면이 아니면 "다시 시작"은 저장을 건드리지 않는다', async () => {
    const before = seedWithSaves();
    window.location.hash = '#/stats';
    const { user, onReload } = renderBroken();

    await user.click(screen.getByRole('button', { name: '다시 시작' }));

    expect(stored()).toEqual(before);
    expect(window.location.hash).toBe('#/');
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('"기록 지키며 다시 시작"은 아무것도 지우지 않고 다시 연다', async () => {
    const before = seedWithSaves();
    window.location.hash = '#/game/gomoku';
    const { user, onReload } = renderBroken();

    await user.click(screen.getByRole('button', { name: '기록 지키며 다시 시작' }));

    expect(stored()).toEqual(before);
    expect(window.location.hash).toBe('#/game/gomoku');
    expect(onReload).toHaveBeenCalledTimes(1);
  });
});
