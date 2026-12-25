import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../core/AppDataContext';
import blindgomoku from '../blindgomoku/index';
import gomoku from './index';

vi.mock('../../core/useSound', () => ({ useSound: () => vi.fn() }));
vi.mock('../../core/layout', () => ({ useLayout: () => ({ mode: 'stack', phone: true }) }));

let boardWidth = 0;
let resized = () => {};

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(run: () => void) {
        resized = run;
      }
      observe() {
        resized();
      }
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ width: boardWidth }) as DOMRect);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setup(width: number, { Component } = gomoku) {
  boardWidth = width;
  render(
    <AppDataProvider>
      <Component
        players={[
          { id: 'a', name: '엄마', color: '#E5779F' },
          { id: 'b', name: '아이', color: '#7FB8D8' },
        ]}
        options={{}}
        onExit={vi.fn()}
        onSetup={vi.fn()}
      />
    </AppDataProvider>,
  );
  return userEvent.setup();
}

const button = (name: string) => screen.getByRole('button', { name });
const stones = () => screen.queryAllByRole('button', { name: /돼지$/ });

describe('두 번에 놓기', () => {
  it("작은 칸은 누르면 고르기만 하고 '여기 놓기'로 놓는다", async () => {
    const user = setup(355);
    expect(button('여기 놓기')).toBeDisabled();
    await user.click(button('8행 8열'));
    expect(stones()).toHaveLength(0);
    await user.click(button('8행 9열')); // 자리를 옮긴다
    expect(button('8행 8열')).toBeInTheDocument();
    expect(button('8행 9열, 고른 자리')).toBeInTheDocument();
    await user.click(button('여기 놓기'));
    expect(button('8행 9열, 검은 돼지')).toBeInTheDocument();
    expect(stones()).toHaveLength(1);
    expect(button('여기 놓기')).toBeDisabled();
  });

  it('되돌리면 고른 자리를 비운다', async () => {
    const user = setup(355);
    await user.click(button('1행 1열'));
    await user.click(button('여기 놓기'));
    await user.click(button('2행 2열'));
    await user.click(button('되돌리기'));
    expect(stones()).toHaveLength(0);
    expect(button('여기 놓기')).toBeDisabled();
  });

  it('칸이 넉넉하면 바로 놓는다', async () => {
    const user = setup(720);
    expect(screen.queryByRole('button', { name: '여기 놓기' })).not.toBeInTheDocument();
    await user.click(button('8행 8열'));
    expect(button('8행 8열, 검은 돼지')).toBeInTheDocument();
  });

  it('일색오목도 두 번에 놓는다', async () => {
    const user = setup(355, blindgomoku);
    await user.click(button('8행 8열'));
    expect(stones()).toHaveLength(0);
    await user.click(button('여기 놓기'));
    expect(button('8행 8열, 하늘 돼지')).toBeInTheDocument();
  });
});
