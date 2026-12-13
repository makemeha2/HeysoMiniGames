import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../core/AppDataContext';
import { STORAGE_KEY } from '../../core/storage';
import { getGames } from '../../core/registry';
import type { Profile } from '../../core/types';
import gomoku from './index';

const sound = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock('../../core/useSound', () => ({ useSound: () => sound.play }));

const MOM: Profile = { id: 'a', name: '엄마', color: '#E5779F' };
const KID: Profile = { id: 'b', name: '아이', color: '#7FB8D8' };

function setup() {
  const user = userEvent.setup();
  render(
    <AppDataProvider>
      <gomoku.Component players={[MOM, KID]} options={{}} onExit={vi.fn()} onSetup={vi.fn()} />
    </AppDataProvider>,
  );
  return { user };
}

const cell = (row: number, col: number) => screen.getByRole('button', { name: `${row}행 ${col}열` });
const stones = (who: '검은 돼지' | '핑크 돼지') => screen.queryAllByRole('button', { name: new RegExp(`, ${who}$`) });
const playerItem = (name: string) => screen.getByText(name).closest('li')!;

beforeEach(() => {
  sound.play.mockClear();
});

describe('오목 화면', () => {
  it('저장된 판의 모양이 깨졌거나 옛것이면 오류 없이 새 판으로 시작하고 저장을 지운다', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        profiles: [MOM, KID],
        stats: {},
        saves: { gomoku: { playerIds: ['a', 'b'], history: [{ cells: [], turn: 0 }, { cells: [3], turn: 1 }], resignedBy: null } },
      }),
    );
    expect(() => setup()).not.toThrow();
    expect(screen.getAllByRole('button', { name: /^\d+행 \d+열$/ })).toHaveLength(225);
    expect(playerItem('엄마')).toHaveAttribute('aria-current', 'true');
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as { saves: Record<string, unknown> };
    expect(saved.saves.gomoku).toBeUndefined();
  });

  it('빈 칸 클릭 시 검은 돼지가 놓이고 차례가 백으로', async () => {
    const { user } = setup();
    expect(screen.getAllByRole('button', { name: /^\d+행 \d+열/ })).toHaveLength(225);
    expect(playerItem('엄마')).toHaveAttribute('aria-current', 'true');

    await user.click(cell(8, 8));

    const placed = screen.getByRole('button', { name: '8행 8열, 검은 돼지' });
    expect(placed).toHaveAttribute('aria-disabled', 'true');
    expect(stones('검은 돼지')).toHaveLength(1);
    expect(playerItem('아이')).toHaveAttribute('aria-current', 'true');
    expect(playerItem('엄마')).not.toHaveAttribute('aria-current');
    expect(sound.play).toHaveBeenCalledWith('place');

    // 다음 수는 핑크 돼지
    await user.click(cell(8, 9));
    expect(screen.getByRole('button', { name: '8행 9열, 핑크 돼지' })).toBeInTheDocument();
  });

  it('같은 칸 두 번 클릭해도 돌은 하나', async () => {
    const { user } = setup();
    await user.click(cell(3, 4));
    await user.click(screen.getByRole('button', { name: '3행 4열, 검은 돼지' }));

    expect(stones('검은 돼지')).toHaveLength(1);
    expect(stones('핑크 돼지')).toHaveLength(0);
    expect(playerItem('아이')).toHaveAttribute('aria-current', 'true');
    // 놓이지 않은 클릭에는 소리를 내지 않는다
    expect(sound.play).toHaveBeenCalledTimes(1);
  });

  it('다섯 줄 완성 시 결과 화면, 이후 판 클릭 무시', async () => {
    const { user } = setup();
    for (let col = 1; col <= 4; col++) {
      await user.click(cell(8, col)); // 검은 돼지
      await user.click(cell(9, col)); // 핑크 돼지
    }
    await user.click(cell(8, 5));

    // 결과 카드는 이긴 줄을 볼 수 있게 1.5초 뒤에 뜬다
    expect(await screen.findByRole('dialog', {}, { timeout: 2500 })).toHaveTextContent('엄마 승리!');
    // 이긴 줄의 돼지들은 웃는다
    for (let col = 1; col <= 5; col++) {
      const pig = screen.getByRole('button', { name: `8행 ${col}열, 검은 돼지` }).querySelector('svg');
      expect(pig).toHaveAttribute('data-expression', 'joy');
    }
    const loser = screen.getByRole('button', { name: '9행 1열, 핑크 돼지' }).querySelector('svg');
    expect(loser).toHaveAttribute('data-expression', 'normal');

    // 끝난 판에서는 빈 칸도 막혀 있고, 눌러도 아무 일도 없다
    expect(cell(1, 1)).toHaveAttribute('aria-disabled', 'true');
    sound.play.mockClear();
    await user.click(cell(1, 1));
    expect(cell(1, 1)).toBeInTheDocument();
    expect(stones('검은 돼지')).toHaveLength(5);
    expect(stones('핑크 돼지')).toHaveLength(4);
    expect(sound.play).not.toHaveBeenCalledWith('place');
  }, 10_000);

  it('getGames()에 gomoku 포함', () => {
    const def = getGames().find((g) => g.id === 'gomoku');
    expect(def).toMatchObject({
      id: 'gomoku',
      name: '오목',
      category: 'duo',
      playerCount: 2,
      order: 1,
      description: '돼지 다섯 마리를 한 줄로!',
      rulesHelp:
        '검은 돼지와 핑크 돼지가 번갈아 한 마리씩 놓아요.\n\n가로, 세로, 대각선으로 다섯 마리 이상을 먼저 한 줄로 세우면 이겨요.\n\n검은 돼지가 먼저 시작해요.',
    });
  });
});
