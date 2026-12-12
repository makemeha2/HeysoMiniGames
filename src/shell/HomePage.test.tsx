import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { GameDefinition } from '../core/types';
import { HomePage } from './HomePage';

const games = vi.hoisted(() => ({ list: [] as GameDefinition[] }));

vi.mock('../core/registry', () => ({
  getGames: () => games.list,
  getGame: (id: string) => games.list.find((g) => g.id === id),
}));

function fake(id: string, name: string, category: 'duo' | 'solo'): GameDefinition {
  return {
    id,
    name,
    category,
    playerCount: category === 'duo' ? 2 : 1,
    order: 1,
    description: `${name} 설명`,
    rulesHelp: '',
    Icon: () => null,
    Component: () => null,
  };
}

describe('HomePage', () => {
  it("HomePage: duo 게임은 '둘이서' 구역에, solo는 '혼자서' 구역에 표시", () => {
    games.list = [fake('gomoku', '오목', 'duo'), fake('puzzle', '퍼즐', 'solo')];
    render(<HomePage onNavigate={() => {}} />);

    const duo = screen.getByRole('region', { name: '둘이서' });
    const solo = screen.getByRole('region', { name: '혼자서' });
    expect(within(duo).getByRole('button', { name: /오목/ })).toBeInTheDocument();
    expect(within(duo).queryByRole('button', { name: /퍼즐/ })).not.toBeInTheDocument();
    expect(within(solo).getByRole('button', { name: /퍼즐/ })).toBeInTheDocument();
    expect(within(solo).queryByRole('button', { name: /오목/ })).not.toBeInTheDocument();
    expect(within(duo).getByText('오목 설명')).toBeInTheDocument();
  });

  it('게임이 없는 구역은 "곧 새 게임이 와요!"를 보여준다', () => {
    games.list = [fake('gomoku', '오목', 'duo')];
    render(<HomePage onNavigate={() => {}} />);
    const solo = screen.getByRole('region', { name: '혼자서' });
    expect(within(solo).getByText('곧 새 게임이 와요!')).toBeInTheDocument();
    const duo = screen.getByRole('region', { name: '둘이서' });
    expect(within(duo).queryByText('곧 새 게임이 와요!')).not.toBeInTheDocument();
  });

  it('게임 카드, 기록, 설정 버튼은 해당 화면으로 이동한다', async () => {
    const user = userEvent.setup();
    games.list = [fake('gomoku', '오목', 'duo')];
    const onNavigate = vi.fn();
    render(<HomePage onNavigate={onNavigate} />);

    expect(screen.getByText('안녕! 오늘은 뭐 하고 놀까?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /오목/ }));
    await user.click(screen.getByRole('button', { name: '기록' }));
    await user.click(screen.getByRole('button', { name: '설정' }));
    expect(onNavigate.mock.calls.map((c) => c[0])).toEqual([
      { page: 'game', gameId: 'gomoku' },
      { page: 'stats' },
      { page: 'settings' },
    ]);
  });
});
