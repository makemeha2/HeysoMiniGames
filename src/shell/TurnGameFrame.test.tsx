import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Outcome, PlayerIndex, Profile } from '../core/types';
import type { TurnGame } from '../core/useTurnGame';
import { TurnGameFrame } from './TurnGameFrame';

const sound = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock('../core/useSound', () => ({ useSound: () => sound.play }));

const MOM: Profile = { id: 'a', name: '엄마', color: '#E5779F' };
const KID: Profile = { id: 'b', name: '아이', color: '#7FB8D8' };
const DEF = { name: '오목', rulesHelp: '다섯 개를 먼저 잇는 사람이 이겨요.\n\n가로, 세로, 대각선 모두 돼요.', keysHelp: '화살표로 옮겨요' };

function fakeGame(over: Partial<TurnGame<unknown, unknown>> = {}): TurnGame<unknown, unknown> {
  return {
    state: null,
    current: 0,
    outcome: null,
    canUndo: true,
    history: [],
    lastMoveIndex: 3,
    play: vi.fn(() => true),
    undo: vi.fn(),
    resign: vi.fn(),
    agreeDraw: vi.fn(),
    newGame: vi.fn(),
    ...over,
  };
}

function frame(game: TurnGame<unknown, unknown>, onExit = vi.fn()) {
  return (
    <TurnGameFrame
      def={DEF}
      players={[MOM, KID]}
      game={game}
      pieceFor={(i: PlayerIndex) => <span>말{i}</span>}
      onExit={onExit}
    >
      <p>판</p>
    </TurnGameFrame>
  );
}

function setup(over: Partial<TurnGame<unknown, unknown>> = {}) {
  const user = userEvent.setup();
  const game = fakeGame(over);
  const onExit = vi.fn();
  const utils = render(frame(game, onExit));
  return { user, game, onExit, ...utils };
}

function playerItem(name: string): HTMLElement {
  return screen.getByText(name).closest('li')!;
}

beforeEach(() => {
  sound.play.mockClear();
});

describe('TurnGameFrame', () => {
  it('현재 차례 플레이어에 aria-current="true"', () => {
    setup({ current: 1 });
    expect(playerItem('아이')).toHaveAttribute('aria-current', 'true');
    expect(playerItem('엄마')).not.toHaveAttribute('aria-current');
    expect(screen.getByText('판')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '오목' })).toBeInTheDocument();
  });

  it('canUndo=false면 되돌리기 버튼 disabled', () => {
    setup({ canUndo: false });
    expect(screen.getByRole('button', { name: '되돌리기' })).toBeDisabled();
  });

  it('기권 확인 후 game.resign 호출', async () => {
    const { user, game } = setup();

    // 취소하면 호출 안 됨
    await user.click(screen.getByRole('button', { name: '기권' }));
    const ask = screen.getByRole('dialog');
    expect(ask).toHaveTextContent('엄마, 정말 기권할까요? 기권하면 진 걸로 기록돼요.');
    await user.click(within(ask).getByRole('button', { name: '아니요' }));
    expect(game.resign).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '기권' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '기권할게요' }));
    expect(game.resign).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it("'무승부 제안'은 allowDraw일 때만 있고, 상대가 받아들여야 비긴다", async () => {
    const { user, game, onExit, rerender } = setup();
    expect(screen.queryByRole('button', { name: '무승부 제안' })).not.toBeInTheDocument();

    rerender(
      <TurnGameFrame def={DEF} players={[MOM, KID]} game={game} pieceFor={() => null} onExit={onExit} allowDraw>
        <p>판</p>
      </TurnGameFrame>,
    );
    await user.click(screen.getByRole('button', { name: '무승부 제안' }));
    const ask = screen.getByRole('dialog');
    expect(ask).toHaveTextContent('엄마의 무승부 제안이에요. 아이, 이 판은 비길까요?');
    await user.keyboard('{Escape}');
    expect(onExit).not.toHaveBeenCalled();
    await user.click(within(ask).getByRole('button', { name: '아니요' }));
    expect(game.agreeDraw).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: '무승부 제안' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '비길래요' }));
    expect(game.agreeDraw).toHaveBeenCalledTimes(1);
  });

  it('기권 확인 창은 지금 차례인 사람의 이름을 부른다', async () => {
    const { user } = setup({ current: 1 });
    await user.click(screen.getByRole('button', { name: '기권' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('아이, 정말 기권할까요? 기권하면 진 걸로 기록돼요.');
  });

  it('새 판은 확인 후 game.newGame 호출', async () => {
    const { user, game } = setup();
    await user.click(screen.getByRole('button', { name: '새 판' }));
    const ask = screen.getByRole('dialog');
    expect(ask).toHaveTextContent('새 판을 시작할까요? 지금 판은 기록되지 않아요.');
    await user.click(within(ask).getByRole('button', { name: '새 판 시작' }));
    expect(game.newGame).toHaveBeenCalledTimes(1);
  });

  it("outcome이 있으면 결과 화면에 '<이름> 승리!'", async () => {
    const { user, game, onExit } = setup({ outcome: { kind: 'win', winner: 1 }, canUndo: false });
    expect(screen.getByText('아이 승리!')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '꿀꿀이' })).toHaveAttribute('data-expression', 'joy');

    await user.click(screen.getByRole('button', { name: '한 판 더' }));
    expect(game.newGame).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: '홈으로' }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it("무승부면 결과 화면에 '비겼어요!'", () => {
    setup({ outcome: { kind: 'draw' }, canUndo: false });
    expect(screen.getByText('비겼어요!')).toBeInTheDocument();
    expect(screen.queryByText(/승리!/)).not.toBeInTheDocument();
  });

  it('Ctrl+Z 키가 game.undo 호출', async () => {
    const { user, game } = setup();
    await user.keyboard('{Control>}z{/Control}');
    expect(game.undo).toHaveBeenCalledTimes(1);
  });

  it('canUndo=false면 Ctrl+Z를 눌러도 되돌리지 않는다', async () => {
    const { user, game } = setup({ canUndo: false });
    await user.keyboard('{Control>}z{/Control}');
    expect(game.undo).not.toHaveBeenCalled();
  });

  it('Esc 키는 확인 없이 onExit 호출', async () => {
    const { user, onExit } = setup();
    await user.keyboard('{Escape}');
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('F1 키와 규칙 버튼은 규칙 창을 연다', async () => {
    const { user } = setup();
    const f1 = new KeyboardEvent('keydown', { key: 'F1', code: 'F1', bubbles: true, cancelable: true });
    window.dispatchEvent(f1);
    expect(f1.defaultPrevented).toBe(true);
    const rules = await screen.findByRole('dialog', { name: '오목 규칙' });
    expect(rules).toHaveTextContent('다섯 개를 먼저 잇는 사람이 이겨요.');
    expect(rules).toHaveTextContent('가로, 세로, 대각선 모두 돼요.');

    await user.click(within(rules).getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '규칙' }));
    expect(screen.getByRole('dialog', { name: '오목 규칙' })).toBeInTheDocument();
  });

  it('창이 열려 있으면 단축키가 동작하지 않는다', async () => {
    const { user, game, onExit } = setup();
    await user.click(screen.getByRole('button', { name: '규칙' }));
    await user.keyboard('{Control>}z{/Control}');
    await user.keyboard('{Escape}');
    expect(game.undo).not.toHaveBeenCalled();
    expect(onExit).not.toHaveBeenCalled();
  });

  it('승부가 나는 순간에만 소리를 한 번 낸다(승리는 win, 무승부는 match)', () => {
    const game = fakeGame();
    const { rerender } = render(frame(game));
    expect(sound.play).not.toHaveBeenCalled();

    const won = { ...game, outcome: { kind: 'win', winner: 0 } as Outcome };
    rerender(frame(won));
    rerender(frame({ ...won }));
    expect(sound.play.mock.calls).toEqual([['win']]);

    rerender(frame(game));
    rerender(frame({ ...game, outcome: { kind: 'draw' } }));
    expect(sound.play.mock.calls).toEqual([['win'], ['match']]);
  });

  describe('결과 카드 지연과 판 보기', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    const WIN: Outcome = { kind: 'win', winner: 1 };

    it('승부가 나면 소리는 바로, 결과 카드는 1.5초 뒤에 뜬다', () => {
      const game = fakeGame();
      const { rerender } = render(frame(game));
      rerender(frame({ ...game, outcome: WIN, canUndo: false }));

      expect(sound.play.mock.calls).toEqual([['win']]);
      expect(screen.queryByText('아이 승리!')).not.toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1499));
      expect(screen.queryByText('아이 승리!')).not.toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1));
      expect(screen.getByText('아이 승리!')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '한 판 더' })).toHaveFocus();
    });

    it('기다리는 동안 새 판을 시작하면 결과 카드가 뜨지 않는다', () => {
      const game = fakeGame();
      const { rerender } = render(frame(game));
      rerender(frame({ ...game, outcome: WIN }));
      act(() => vi.advanceTimersByTime(1000));

      rerender(frame(game)); // 새 판
      expect(vi.getTimerCount()).toBe(0);
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.queryByText('아이 승리!')).not.toBeInTheDocument();

      // 다음 판이 끝나면 다시 기다렸다가 뜬다
      rerender(frame({ ...game, outcome: WIN }));
      expect(screen.queryByText('아이 승리!')).not.toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1500));
      expect(screen.getByText('아이 승리!')).toBeInTheDocument();
    });

    it('기다리는 동안 나가면 남는 타이머가 없다', () => {
      const game = fakeGame();
      const { rerender, unmount } = render(frame(game));
      rerender(frame({ ...game, outcome: WIN }));
      expect(vi.getTimerCount()).toBe(1);
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    });

    it('판 보기는 결과 카드를 숨기고, 결과 보기는 다시 연다', () => {
      const game = fakeGame({ outcome: WIN, canUndo: false });
      render(frame(game));
      expect(screen.queryByRole('button', { name: '결과 보기' })).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: '판 보기' }));
      expect(screen.queryByText('아이 승리!')).not.toBeInTheDocument();
      const reopen = screen.getByRole('button', { name: '결과 보기' });
      expect(reopen).toHaveFocus();

      // 카드가 숨어 있어도 상단바의 새 판은 동작한다(끝난 판이라 바로 시작)
      fireEvent.click(screen.getByRole('button', { name: '새 판' }));
      expect(game.newGame).toHaveBeenCalledTimes(1);

      fireEvent.click(reopen);
      expect(screen.getByText('아이 승리!')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: '결과 보기' })).not.toBeInTheDocument();
    });
  });

  it('처음부터 끝난 판이면 소리를 내지 않는다', () => {
    render(frame(fakeGame({ outcome: { kind: 'win', winner: 0 } })));
    expect(sound.play).not.toHaveBeenCalled();
  });
});
