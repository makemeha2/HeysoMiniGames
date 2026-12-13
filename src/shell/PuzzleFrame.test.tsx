import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PuzzleGame, PuzzleResult } from '../core/usePuzzleGame';
import { PuzzleFrame } from './PuzzleFrame';

const sound = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock('../core/useSound', () => ({ useSound: () => sound.play }));

const app = vi.hoisted(() => ({ showTimer: true }));
vi.mock('../core/AppDataContext', () => ({
  useAppData: () => ({ data: { settings: { showTimer: app.showTimer } } }),
}));

const DEF = { name: '스도쿠', rulesHelp: '빈칸에 숫자를 채워요.' };

function fakeGame(over: Partial<PuzzleGame<unknown, unknown, unknown>> = {}): PuzzleGame<unknown, unknown, unknown> {
  return {
    puzzle: null,
    state: null,
    solved: false,
    canUndo: true,
    hintUsed: false,
    elapsedMs: 192000,
    paused: false,
    result: null,
    act: vi.fn(() => true),
    markHint: vi.fn(),
    undo: vi.fn(),
    newGame: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    ...over,
  };
}

const RESULT: PuzzleResult = { elapsedMs: 192000, isNewBest: true, bestMs: 192000, bestEligible: true, bestTime: true };

interface Extra {
  hotkeyA?: () => void;
  onExit?: () => void;
  onSetup?: () => void;
}

function frame(game: PuzzleGame<unknown, unknown, unknown>, extra: Extra = {}) {
  return (
    <PuzzleFrame
      def={DEF}
      subtitle="6×6 연습 · 하연"
      game={game}
      tools={<button type="button">힌트</button>}
      below={<button type="button">숫자 5</button>}
      hotkeys={extra.hotkeyA ? { a: extra.hotkeyA } : undefined}
      onExit={extra.onExit ?? vi.fn()}
      onSetup={extra.onSetup ?? vi.fn()}
    >
      <p>판</p>
    </PuzzleFrame>
  );
}

function setup(over: Partial<PuzzleGame<unknown, unknown, unknown>> = {}, extra: Extra = {}) {
  const user = userEvent.setup();
  const game = fakeGame(over);
  const onExit = extra.onExit ?? vi.fn();
  const onSetup = extra.onSetup ?? vi.fn();
  const utils = render(frame(game, { ...extra, onExit, onSetup }));
  return { user, game, onExit, onSetup, ...utils };
}

beforeEach(() => {
  sound.play.mockClear();
  app.showTimer = true;
});

describe('PuzzleFrame', () => {
  it('제목, 부제, 시간, 도구, 판이 보인다', () => {
    setup();
    expect(screen.getByRole('heading', { name: '스도쿠' })).toBeInTheDocument();
    expect(screen.getByText('6×6 연습 · 하연')).toBeInTheDocument();
    expect(screen.getByLabelText('걸린 시간')).toHaveTextContent('3:12');
    expect(screen.getByRole('button', { name: '힌트' })).toBeInTheDocument();
    expect(screen.getByText('판')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '숫자 5' })).toBeInTheDocument();
  });

  it('showTimer가 꺼져 있으면 시간이 없다', () => {
    app.showTimer = false;
    setup();
    expect(screen.queryByLabelText('걸린 시간')).not.toBeInTheDocument();
  });

  it('되돌리기를 누르면 game.undo', async () => {
    const { user, game } = setup();
    await user.click(screen.getByRole('button', { name: '되돌리기' }));
    expect(game.undo).toHaveBeenCalledTimes(1);
  });

  it('canUndo=false면 되돌리기 버튼이 disabled', () => {
    setup({ canUndo: false });
    expect(screen.getByRole('button', { name: '되돌리기' })).toBeDisabled();
  });

  it('일시정지를 누르면 game.pause가 불린다', async () => {
    const { user, game } = setup();
    await user.click(screen.getByRole('button', { name: '일시정지' }));
    expect(game.pause).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('쉬는 중이에요')).not.toBeInTheDocument();
  });

  it('paused면 덮개가 판과 below를 가리고 계속하기는 resume을 부른다', async () => {
    const { user, game } = setup({ paused: true });
    expect(screen.getByText('쉬는 중이에요')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '숫자 5' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '일시정지' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '계속하기' }));
    expect(game.resume).toHaveBeenCalledTimes(1);
  });

  it('다 풀지 않은 판의 새 판은 확인 창을 거친다', async () => {
    const { user, game } = setup();
    await user.click(screen.getByRole('button', { name: '새 판' }));
    const ask = screen.getByRole('dialog');
    expect(ask).toHaveTextContent('새 판을 시작할까요? 지금 판은 기록되지 않아요.');
    expect(game.newGame).not.toHaveBeenCalled();
    await user.click(within(ask).getByRole('button', { name: '새 판 시작' }));
    expect(game.newGame).toHaveBeenCalledTimes(1);
  });

  it('다 푼 판의 새 판은 바로 시작한다', async () => {
    const { user, game } = setup({ solved: true, result: RESULT, canUndo: false });
    await user.click(screen.getByRole('button', { name: '새 판' }));
    expect(game.newGame).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('새 판을 시작할까요? 지금 판은 기록되지 않아요.')).not.toBeInTheDocument();
  });

  it('Ctrl+Z는 undo, Esc는 onExit, F1은 규칙 창', async () => {
    const { user, game, onExit } = setup();
    await user.keyboard('{Control>}z{/Control}');
    expect(game.undo).toHaveBeenCalledTimes(1);
    await user.keyboard('{F1}');
    expect(await screen.findByRole('dialog', { name: '스도쿠 규칙' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '닫기' }));
    await user.keyboard('{Escape}');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('hotkeys의 키가 실행된다', async () => {
    const hotkeyA = vi.fn();
    const { user } = setup({}, { hotkeyA });
    await user.keyboard('a');
    expect(hotkeyA).toHaveBeenCalledTimes(1);
  });

  it('일시정지 중에는 hotkeys와 Ctrl+Z가 실행되지 않는다', async () => {
    const hotkeyA = vi.fn();
    const { user, game } = setup({ paused: true }, { hotkeyA });
    await user.keyboard('a');
    await user.keyboard('{Control>}z{/Control}');
    expect(hotkeyA).not.toHaveBeenCalled();
    expect(game.undo).not.toHaveBeenCalled();
  });

  it('창이 열려 있으면 hotkeys가 실행되지 않는다', async () => {
    const hotkeyA = vi.fn();
    const { user } = setup({}, { hotkeyA });
    await user.click(screen.getByRole('button', { name: '규칙' }));
    await user.keyboard('a');
    expect(hotkeyA).not.toHaveBeenCalled();
  });

  it('규칙 창에 그림이 들어간다', async () => {
    const user = userEvent.setup();
    const Pic = () => <i>규칙그림</i>;
    render(
      <PuzzleFrame
        def={{ ...DEF, RulesPicture: Pic }}
        subtitle="x"
        game={fakeGame()}
        onExit={vi.fn()}
        onSetup={vi.fn()}
      >
        <p>판</p>
      </PuzzleFrame>,
    );
    await user.click(screen.getByRole('button', { name: '규칙' }));
    expect(screen.getByText('규칙그림')).toBeInTheDocument();
  });

  describe('결과 화면', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('다 풀면 소리는 바로, 결과 카드는 1초 뒤에 뜬다', () => {
      const game = fakeGame();
      const { rerender } = render(frame(game));
      rerender(frame({ ...game, solved: true, canUndo: false, result: RESULT }));

      expect(sound.play.mock.calls).toEqual([['win']]);
      expect(screen.queryByText('다 풀었어요!')).not.toBeInTheDocument();
      act(() => vi.advanceTimersByTime(999));
      expect(screen.queryByText('다 풀었어요!')).not.toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1));
      expect(screen.getByText('다 풀었어요!')).toBeInTheDocument();
      expect(screen.getByRole('img', { name: '꿀꿀이' })).toHaveAttribute('data-expression', 'joy');
      expect(screen.getByText('걸린 시간 3:12')).toBeInTheDocument();
      expect(screen.getByText('새 최고 기록!')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '한 판 더' })).toHaveFocus();
    });

    it('버튼: 한 판 더, 다른 난이도, 홈으로', () => {
      const onSetup = vi.fn();
      const onExit = vi.fn();
      const game = fakeGame({ solved: true, result: RESULT, canUndo: false });
      render(frame(game, { onSetup, onExit }));
      act(() => screen.getByRole('button', { name: '한 판 더' }).click());
      expect(game.newGame).toHaveBeenCalledTimes(1);
      act(() => screen.getByRole('button', { name: '다른 난이도' }).click());
      expect(onSetup).toHaveBeenCalledTimes(1);
      act(() => screen.getByRole('button', { name: '홈으로' }).click());
      expect(onExit).toHaveBeenCalledTimes(1);
    });

    it('처음부터 다 푼 판이면 바로 뜨고 소리는 내지 않는다', () => {
      render(frame(fakeGame({ solved: true, result: RESULT, canUndo: false })));
      expect(screen.getByText('다 풀었어요!')).toBeInTheDocument();
      expect(sound.play).not.toHaveBeenCalled();
    });

    it('새 최고 기록이 아니면 문구가 없다', () => {
      render(
        frame(fakeGame({ solved: true, canUndo: false, result: { ...RESULT, isNewBest: false } })),
      );
      expect(screen.queryByText('새 최고 기록!')).not.toBeInTheDocument();
      expect(screen.queryByText(/힌트를 써서/)).not.toBeInTheDocument();
    });

    it('최고 기록을 재는 난이도에서 힌트를 썼으면 안내한다', () => {
      render(
        frame(
          fakeGame({
            solved: true,
            canUndo: false,
            hintUsed: true,
            result: { ...RESULT, isNewBest: false, bestEligible: false },
          }),
        ),
      );
      expect(screen.getByText('힌트를 써서 최고 기록에는 들어가지 않아요')).toBeInTheDocument();
    });

    it('최고 기록을 재지 않는 난이도에서는 힌트를 써도 안내하지 않는다', () => {
      render(
        frame(
          fakeGame({
            solved: true,
            canUndo: false,
            hintUsed: true,
            result: { ...RESULT, isNewBest: false, bestEligible: false, bestTime: false },
          }),
        ),
      );
      expect(screen.queryByText(/힌트를 써서/)).not.toBeInTheDocument();
    });

    it('기다리는 동안 새 판이 되면 카드가 뜨지 않고 타이머가 남지 않는다', () => {
      const game = fakeGame();
      const { rerender, unmount } = render(frame(game));
      rerender(frame({ ...game, solved: true, result: RESULT }));
      expect(vi.getTimerCount()).toBe(1);
      rerender(frame(game));
      expect(vi.getTimerCount()).toBe(0);
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.queryByText('다 풀었어요!')).not.toBeInTheDocument();
      unmount();
    });
  });
});
