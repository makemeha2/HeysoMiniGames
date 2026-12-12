import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../core/AppDataContext';
import { STORAGE_KEY } from '../core/storage';
import type { GameDefinition, GameProps } from '../core/types';
import { GamePage } from './GamePage';

vi.mock('../core/registry', () => {
  const FakeBoard = ({ players }: GameProps) => <p>판: {players.map((p) => p.name).join(' 대 ')}</p>;
  const def: GameDefinition = {
    id: 'gomoku',
    name: '오목',
    category: 'duo',
    playerCount: 2,
    order: 1,
    description: '',
    rulesHelp: '',
    Icon: () => null,
    Component: FakeBoard,
  };
  return { getGames: () => [def], getGame: (id: string) => (id === def.id ? def : undefined) };
});

function seed(saveIds?: [string, string]) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 1,
      profiles: [
        { id: 'a', name: '엄마', color: '#E5779F' },
        { id: 'b', name: '아이', color: '#7FB8D8' },
      ],
      stats: {},
      saves: saveIds ? { gomoku: { playerIds: saveIds, history: [null, null], resignedBy: null } } : {},
    }),
  );
}

function renderPage(gameId: string) {
  const onExit = vi.fn();
  render(
    <AppDataProvider>
      <GamePage gameId={gameId} onExit={onExit} />
    </AppDataProvider>,
  );
  return { onExit };
}

describe('GamePage', () => {
  it('모르는 게임이면 홈으로 돌아간다', () => {
    const { onExit } = renderPage('nope');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('플레이어를 고르면 흑(먼저)이 첫 번째인 게임을 보여준다', async () => {
    const user = userEvent.setup();
    seed();
    renderPage('gomoku');
    expect(screen.queryByRole('button', { name: '이어서 하기' })).not.toBeInTheDocument();
    await user.click(within(screen.getByRole('group', { name: '흑(먼저)' })).getByRole('button', { name: '아이' }));
    await user.click(within(screen.getByRole('group', { name: '백' })).getByRole('button', { name: '엄마' }));
    await user.click(screen.getByRole('button', { name: '시작하기' }));
    expect(screen.getByText('판: 아이 대 엄마')).toBeInTheDocument();
  });

  it('저장된 판이 있으면 "이어서 하기"로 저장된 순서 그대로 시작한다', async () => {
    const user = userEvent.setup();
    seed(['b', 'a']);
    renderPage('gomoku');
    await user.click(screen.getByRole('button', { name: '이어서 하기' }));
    expect(screen.getByText('판: 아이 대 엄마')).toBeInTheDocument();
  });

  it('저장된 판의 플레이어가 없어졌으면 "이어서 하기"를 보여주지 않는다', () => {
    seed(['b', 'gone']);
    renderPage('gomoku');
    expect(screen.queryByRole('button', { name: '이어서 하기' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: '흑(먼저)' })).toBeInTheDocument();
  });
});
