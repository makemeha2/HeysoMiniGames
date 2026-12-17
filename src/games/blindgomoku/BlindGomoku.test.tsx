import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../core/AppDataContext';
import { getGames } from '../../core/registry';
import { STORAGE_KEY } from '../../core/storage';
import type { Profile } from '../../core/types';
import { gomokuRules } from '../gomoku/rules';
import blindgomoku from './index';
import { FLIP_MS, revealDelay, revealDuration } from './reveal';

const sound = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock('../../core/useSound', () => ({ useSound: () => sound.play }));

const MOM: Profile = { id: 'a', name: '엄마', color: '#E5779F' };
const KID: Profile = { id: 'b', name: '아이', color: '#7FB8D8' };

function setup() {
  const user = userEvent.setup();
  render(
    <AppDataProvider>
      <blindgomoku.Component players={[MOM, KID]} options={{}} onExit={vi.fn()} onSetup={vi.fn()} />
    </AppDataProvider>,
  );
  return { user };
}

const cell = (row: number, col: number) => screen.getByRole('button', { name: `${row}행 ${col}열` });
const stones = (who: string) => screen.queryAllByRole('button', { name: new RegExp(`, ${who}$`) });
const board = () => screen.getByRole('group', { name: '오목판' });

beforeEach(() => {
  sound.play.mockClear();
});

describe('일색오목 화면', () => {
  it('두는 동안 모든 돌이 하늘 돼지이고, 판 어디에도 누구 돌인지 남지 않는다', async () => {
    const { user } = setup();
    await user.click(cell(8, 8));
    await user.click(cell(8, 9));
    await user.click(cell(9, 9));

    expect(stones('하늘 돼지')).toHaveLength(3);
    expect(board().querySelectorAll('[data-variant="sky"]')).toHaveLength(3);
    expect(board().innerHTML).not.toMatch(/black|pink|검은|핑크/);
  });

  it('되돌리기가 없다(Ctrl+Z도 듣지 않는다)', async () => {
    const { user } = setup();
    await user.click(cell(8, 8));
    expect(screen.queryByRole('button', { name: '되돌리기' })).not.toBeInTheDocument();
    await user.keyboard('{Control>}z{/Control}');
    expect(stones('하늘 돼지')).toHaveLength(1);
  });

  it('다섯 줄이 되면 색이 드러나고, 그다음에 이긴 소리와 결과가 나온다. 새 판은 다시 감춘다', async () => {
    const { user } = setup();
    for (let col = 1; col <= 4; col++) {
      await user.click(cell(8, col));
      await user.click(cell(9, col));
    }
    expect(stones('하늘 돼지')).toHaveLength(8);
    await user.click(cell(8, 5));

    expect(stones('검은 돼지')).toHaveLength(5);
    expect(stones('핑크 돼지')).toHaveLength(4);
    // 아직 뒤집히는 중: 하늘 돼지가 덮고 있고, 승부는 알리지 않는다
    expect(board().querySelectorAll('[data-variant="sky"]')).toHaveLength(9);
    expect(board().querySelector('[data-expression="joy"]')).toBeNull();
    expect(sound.play).not.toHaveBeenCalledWith('win');

    expect(await screen.findByRole('dialog', {}, { timeout: 5000 })).toHaveTextContent('엄마 승리!');
    expect(sound.play).toHaveBeenCalledWith('win');
    expect(board().querySelectorAll('[data-variant="sky"]')).toHaveLength(0);
    expect(board().querySelectorAll('[data-variant="black"][data-expression="joy"]')).toHaveLength(5);

    await user.click(screen.getByRole('button', { name: '한 판 더' }));
    await user.click(cell(1, 1));
    expect(stones('하늘 돼지')).toHaveLength(1);
  }, 15_000);

  it('기권해도 색을 드러낸다', async () => {
    const { user } = setup();
    await user.click(cell(8, 8));
    await user.click(cell(8, 9));
    await user.click(screen.getByRole('button', { name: '기권' }));
    await user.click(screen.getByRole('button', { name: '기권할게요' }));

    expect(stones('검은 돼지')).toHaveLength(1);
    expect(stones('핑크 돼지')).toHaveLength(1);
    expect(await screen.findByText('아이 승리!', {}, { timeout: 5000 })).toBeInTheDocument();
  }, 10_000);

  it('이어서 하는 판도 색을 감춘다', () => {
    const start = gomokuRules.init();
    const now = [112, 113].reduce((s, m) => gomokuRules.apply(s, m), start);
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 2,
        profiles: [MOM, KID],
        stats: {},
        saves: { blindgomoku: { kind: 'turn', playerIds: ['a', 'b'], history: [start, now], resignedBy: null } },
      }),
    );
    setup();
    expect(stones('하늘 돼지')).toHaveLength(2);
  });

  it('getGames()에 일색오목 포함', () => {
    expect(getGames().find((g) => g.id === 'blindgomoku')).toMatchObject({ name: '일색오목', category: 'duo', order: 5 });
  });
});

describe('색 드러내기', () => {
  it('마지막 돌에서 멀수록 늦게 뒤집히고, 가장 먼 돌까지 기다린다', () => {
    const s = [0, 112, 113].reduce((st, m) => gomokuRules.apply(st, m), gomokuRules.init());
    expect(revealDelay(s, 113)).toBeLessThan(revealDelay(s, 112));
    expect(revealDelay(s, 112)).toBeLessThan(revealDelay(s, 0));
    expect(revealDuration(s)).toBe(revealDelay(s, 0) + FLIP_MS);
    expect(revealDuration(gomokuRules.init())).toBe(0);
  });
});
