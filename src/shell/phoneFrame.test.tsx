import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { TurnGame } from '../core/useTurnGame';
import { TurnGameFrame } from './TurnGameFrame';

vi.mock('../core/useSound', () => ({ useSound: () => vi.fn() }));
vi.mock('../core/layout', () => ({ useLayout: () => ({ mode: 'stack', phone: true }) }));

function setup() {
  const game: TurnGame<unknown, unknown> = {
    state: null,
    current: 0,
    outcome: null,
    canUndo: true,
    history: [],
    lastMoveIndex: 3,
    play: () => true,
    undo: vi.fn(),
    resign: vi.fn(),
    agreeDraw: vi.fn(),
    newGame: vi.fn(),
  };
  const onExit = vi.fn();
  render(
    <TurnGameFrame
      def={{ name: '오목', rulesHelp: '다섯 개', keysHelp: '화살표로 옮겨요' }}
      players={[
        { id: 'a', name: '엄마', color: '#E5779F' },
        { id: 'b', name: '아이', color: '#7FB8D8' },
      ]}
      game={game}
      pieceFor={() => null}
      onExit={onExit}
    >
      <p>판</p>
    </TurnGameFrame>,
  );
  return { user: userEvent.setup(), game, onExit };
}

it('폰에서는 되돌리기만 바로 보이고 나머지는 메뉴에 있다', async () => {
  const { user, onExit } = setup();
  expect(screen.getByRole('button', { name: '되돌리기' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '기권' })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: '메뉴' }));
  const menu = screen.getByRole('dialog', { name: '메뉴' });
  await user.keyboard('{Escape}'); // 메뉴가 열려 있으면 홈으로 나가지 않는다
  expect(onExit).not.toHaveBeenCalled();
  await user.click(within(menu).getByRole('button', { name: '홈' }));
  expect(onExit).toHaveBeenCalledTimes(1);
});

it('메뉴에서 기권을 고르면 메뉴는 닫히고 확인 창만 남는다', async () => {
  const { user, game } = setup();
  await user.click(screen.getByRole('button', { name: '메뉴' }));
  await user.click(screen.getByRole('button', { name: '기권' }));
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  await user.click(screen.getByRole('button', { name: '기권할게요' }));
  expect(game.resign).toHaveBeenCalledTimes(1);
});

it('폰의 규칙 창에는 단축키 안내가 없다', async () => {
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: '메뉴' }));
  await user.click(screen.getByRole('button', { name: '규칙' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('다섯 개');
  expect(screen.queryByText(/단축키|화살표/)).not.toBeInTheDocument();
});
