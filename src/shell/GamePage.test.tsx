import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../core/AppDataContext';
import { STORAGE_KEY } from '../core/storage';
import type { GameDefinition, GameProps } from '../core/types';
import { GamePage } from './GamePage';

vi.mock('../core/registry', async (importActual) => {
  const actual = await importActual<typeof import('../core/registry')>();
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
  const PuzBoard = ({ players, options, onSetup }: GameProps) => (
    <div>
      <p>
        판: {players[0].name} · {options.level}
      </p>
      <button type="button" onClick={onSetup}>
        다시 고르기
      </button>
    </div>
  );
  const puz: GameDefinition = {
    id: 'puz',
    name: '퍼즐',
    category: 'solo',
    playerCount: 1,
    order: 2,
    description: '',
    rulesHelp: '',
    Icon: () => null,
    options: [
      {
        id: 'level',
        label: '난이도',
        default: 'easy',
        choices: [
          { value: 'easy', label: '쉬움' },
          { value: 'medium', label: '보통' },
          { value: 'hard', label: '어려움' },
        ],
      },
    ],
    Component: PuzBoard,
  };
  const all = [def, puz];
  return { ...actual, getGames: () => all, getGame: (id: string) => all.find((g) => g.id === id) };
});

const PUZZLE_SAVE = {
  kind: 'puzzle',
  profileId: 'b',
  options: { level: 'hard' },
  puzzle: {},
  history: [],
  elapsedMs: 0,
  hintUsed: false,
};

function seed(saveIds?: [string, string], extraSaves: Record<string, unknown> = {}) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 2,
      profiles: [
        { id: 'a', name: '엄마', color: '#E5779F' },
        { id: 'b', name: '아이', color: '#7FB8D8' },
      ],
      stats: {},
      saves: {
        ...(saveIds ? { gomoku: { kind: 'turn', playerIds: saveIds, history: [null, null], resignedBy: null } } : {}),
        ...extraSaves,
      },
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

  async function pickKid(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: '아이' }));
    await user.click(screen.getByRole('button', { name: '시작하기' }));
  }

  it('혼자 게임은 한 명을 고르고 난이도를 고른 뒤 시작한다', async () => {
    const user = userEvent.setup();
    seed();
    renderPage('puz');
    await pickKid(user);
    await user.click(screen.getByRole('button', { name: '보통' }));
    await user.click(screen.getByRole('button', { name: '시작' }));
    expect(await screen.findByText('판: 아이 · medium')).toBeInTheDocument();
  });

  it('퍼즐 저장이 있으면 이름과 난이도로 이어서 하기를 보여 주고, 저장된 옵션으로 연다', async () => {
    const user = userEvent.setup();
    seed(undefined, { puz: PUZZLE_SAVE });
    renderPage('puz');
    expect(screen.getByText('지난번 판이 남아 있어요: 아이 · 어려움')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '이어서 하기' }));
    expect(screen.getByText('판: 아이 · hard')).toBeInTheDocument();
  });

  it('저장된 퍼즐의 프로필이 없어졌으면 이어서 하기를 보여 주지 않는다', () => {
    seed(undefined, { puz: { ...PUZZLE_SAVE, profileId: 'gone' } });
    renderPage('puz');
    expect(screen.queryByRole('button', { name: '이어서 하기' })).not.toBeInTheDocument();
  });

  it('퍼즐 게임을 새로 시작하면 이전 퍼즐 저장을 지운다', async () => {
    const user = userEvent.setup();
    seed(undefined, { puz: PUZZLE_SAVE });
    renderPage('puz');
    await pickKid(user);
    await user.click(screen.getByRole('button', { name: '시작' }));
    await screen.findByText('판: 아이 · easy');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).saves.puz).toBeUndefined();
  });

  it('이어서 하기는 저장을 지우지 않는다', async () => {
    const user = userEvent.setup();
    seed(undefined, { puz: PUZZLE_SAVE });
    renderPage('puz');
    await user.click(screen.getByRole('button', { name: '이어서 하기' }));
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).saves.puz).toBeDefined();
  });

  it('onSetup을 부르면 같은 플레이어로 옵션 고르기로 돌아간다', async () => {
    const user = userEvent.setup();
    seed();
    renderPage('puz');
    await pickKid(user);
    await user.click(screen.getByRole('button', { name: '시작' }));
    await user.click(await screen.findByRole('button', { name: '다시 고르기' }));
    await user.click(screen.getByRole('button', { name: '어려움' }));
    await user.click(screen.getByRole('button', { name: '시작' }));
    expect(screen.getByText('판: 아이 · hard')).toBeInTheDocument();
  });

  it('게임에서 다시 고르러 오면 하던 옵션이 골라져 있고, 처음 고를 때는 기본값이다', async () => {
    const user = userEvent.setup();
    seed();
    renderPage('puz');
    await pickKid(user);
    expect(screen.getByRole('button', { name: '쉬움' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: '보통' }));
    await user.click(screen.getByRole('button', { name: '시작' }));
    await user.click(await screen.findByRole('button', { name: '다시 고르기' }));
    expect(screen.getByRole('button', { name: '보통' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '쉬움' })).toHaveAttribute('aria-pressed', 'false');
  });
});
