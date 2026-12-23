import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../core/AppDataContext';
import { getGames } from '../../core/registry';
import { defaultData, loadData, STORAGE_KEY } from '../../core/storage';
import type { Profile } from '../../core/types';
import chess from './index';
import { stateFromFen } from './rules';

const sound = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock('../../core/useSound', () => ({ useSound: () => sound.play }));

const MOM: Profile = { id: 'a', name: '엄마', color: '#E5779F' };
const KID: Profile = { id: 'b', name: '아이', color: '#7FB8D8' };

function setup({ fen, options = { moves: '1', danger: '1' } }: { fen?: string; options?: Record<string, string> } = {}) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      ...defaultData(),
      profiles: [MOM, KID],
      saves: fen
        ? { chess: { kind: 'turn', playerIds: ['a', 'b'], history: [stateFromFen(fen)], resignedBy: null, options } }
        : {},
    }),
  );
  const user = userEvent.setup();
  const onExit = vi.fn();
  render(
    <AppDataProvider>
      <chess.Component players={[MOM, KID]} options={options} onExit={onExit} onSetup={vi.fn()} />
    </AppDataProvider>,
  );
  const click = async (...squares: string[]) => {
    for (const s of squares) await user.click(cell(s));
  };
  return { user, onExit, click };
}

const cell = (square: string) => screen.getByRole('button', { name: new RegExp(`^${square}($|,)`) });
const labelled = (text: string) => screen.queryAllByRole('button', { name: new RegExp(`, ${text}`) });
const notice = () => screen.getByRole('status');
const mood = (square: string) => cell(square).querySelector('.chess-piece')?.getAttribute('data-mood');
const playerItem = (name: string) => screen.getAllByText(name)[0].closest('li')!;

// 분홍 나이트 b3를 갈색 비숍 e6이 노린다
const DANGER = 'k7/7p/4b3/8/8/1N6/8/K6R w - - 0 1';

beforeEach(() => sound.play.mockClear());

describe('체스 화면', () => {
  it('2인 게임 목록 맨 뒤에 있다', () => {
    expect(getGames().filter((g) => g.category === 'duo').at(-1)?.id).toBe('chess');
  });

  it('말을 누르면 갈 수 있는 칸이 보이고, 누르면 움직인다', async () => {
    const { click } = setup();
    expect(screen.getAllByRole('button', { name: /^[a-h][1-8]/ })).toHaveLength(64);
    await click('e2');
    expect(labelled('갈 수 있어요')).toHaveLength(2);
    await click('e4');
    expect(cell('e4')).toHaveAccessibleName('e4, 분홍 폰');
    expect(labelled('갈 수 있어요')).toHaveLength(0);
    expect(playerItem('아이')).toHaveAttribute('aria-current', 'true');
    expect(sound.play).toHaveBeenLastCalledWith('place');
    // 상대 말은 고를 수 없다
    await click('d2');
    expect(sound.play).toHaveBeenLastCalledWith('oops');
  });

  it('갈 칸 보이기를 끄면 표시와 이름에 드러나지 않지만 둘 수는 있다', async () => {
    const { click } = setup({ options: { moves: '0', danger: '1' } });
    await click('e2');
    expect(labelled('갈 수 있어요')).toHaveLength(0);
    expect(document.querySelector('.chess-cell__dot')).toBeNull();
    await click('e4');
    expect(cell('e4')).toHaveAccessibleName('e4, 분홍 폰');
  });

  it('위험한 말은 겁먹고, 노리는 말이 표시되며, 누르면 화살표가 나온다', async () => {
    const { click } = setup({ fen: DANGER });
    expect(mood('b3')).toBe('scared');
    expect(mood('h1')).toBe('normal');
    expect(cell('e6')).toHaveAccessibleName('e6, 갈색 비숍, 노리고 있어요');
    expect(document.querySelector('.chess-arrow')).toBeNull();
    await click('b3');
    expect(document.querySelectorAll('.chess-arrow')).toHaveLength(1);
    expect(notice()).toHaveTextContent('상대 비숍이 이 말을 노리고 있어요');
  });

  it('여러 말이 노리면 이름을 잇고 화살표도 그만큼 나온다', async () => {
    const { click } = setup({ fen: 'k7/1r6/4b3/8/8/1N6/8/K6R w - - 0 1' });
    await click('b3');
    expect(document.querySelectorAll('.chess-arrow')).toHaveLength(2);
    expect(notice()).toHaveTextContent(/상대 (룩, 비숍이|비숍, 룩이) 이 말을 노리고 있어요/);
  });

  it('위험 알림을 끄면 잡힐 수 있어도 겁먹지 않는다', () => {
    setup({ fen: DANGER, options: { moves: '1', danger: '0' } });
    expect(mood('b3')).toBe('normal');
    expect(labelled('노리고 있어요')).toHaveLength(0);
  });

  it('위험 알림을 꺼도 체크는 알린다', () => {
    setup({ fen: 'k6r/8/8/8/8/8/P7/7K w - - 0 1', options: { moves: '1', danger: '0' } });
    expect(mood('h1')).toBe('scared');
    expect(labelled('노리고 있어요')).toHaveLength(0);
    expect(notice()).toHaveTextContent('엄마, 체크예요!');
  });

  it('승진: 창에서 고른 말로 변하고, Esc는 창만 닫는다', async () => {
    const { user, click, onExit } = setup({ fen: '7k/P7/8/8/8/8/8/K7 w - - 0 1' });
    await click('a7', 'a8');
    await user.keyboard('{Escape}');
    expect(onExit).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cell('a7')).toHaveAccessibleName('a7, 분홍 폰');
    await click('a8');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '룩' }));
    expect(cell('a8')).toHaveAccessibleName('a8, 분홍 룩, 노리고 있어요'); // 바로 체크
    expect(mood('h8')).toBe('scared');
  });

  it('체크메이트: 이유를 알리고 이긴 돼지는 웃고 전적을 남긴다', async () => {
    const { click } = setup();
    await click('f2', 'f3', 'e7', 'e5', 'g2', 'g4', 'd8', 'h4');
    expect(notice()).toHaveTextContent('체크메이트!');
    expect(mood('e1')).toBe('scared');
    expect(mood('h4')).toBe('joy');
    expect(loadData().stats.chess).toEqual({ a: { win: 0, loss: 1, draw: 0 }, b: { win: 1, loss: 0, draw: 0 } });
  });

  it('무승부 제안을 받아들이면 둘 다 무승부로 한 번 기록하고 저장을 지운다', async () => {
    const { user, click } = setup();
    await click('e2', 'e4');
    expect(loadData().saves.chess).toBeDefined();
    await user.click(screen.getByRole('button', { name: '무승부 제안' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('아이의 무승부 제안이에요. 엄마, 이 판은 비길까요?');
    await user.click(screen.getByRole('button', { name: '비길래요' }));
    expect(notice()).toHaveTextContent('둘이 비기기로 했어요.');
    expect(loadData().stats.chess).toEqual({ a: { win: 0, loss: 0, draw: 1 }, b: { win: 0, loss: 0, draw: 1 } });
    expect(loadData().saves.chess).toBeUndefined();
    expect(cell('e4')).toHaveAttribute('aria-disabled', 'true');
  });

  it('되돌리면 고르던 말이 풀리고 앞 판으로 돌아간다', async () => {
    const { user, click } = setup();
    await click('e2', 'e4', 'e7');
    await user.click(screen.getByRole('button', { name: '되돌리기' }));
    expect(cell('e2')).toHaveAccessibleName('e2, 분홍 폰');
    expect(labelled('갈 수 있어요')).toHaveLength(0);
  });

  describe('키보드', () => {
    it('화살표로 옮기고 스페이스로 골라 움직이며, 옮긴 말에서 이어진다', async () => {
      const { user } = setup();
      // 처음에는 초점이 없어도 e2에서 시작한다
      await user.keyboard(' ');
      expect(cell('e2')).toHaveAttribute('aria-pressed', 'true');
      await user.keyboard('{ArrowUp}{ArrowUp} ');
      expect(cell('e4')).toHaveAccessibleName('e4, 분홍 폰');
      expect(cell('e4')).toHaveFocus();
      await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp} {ArrowDown}{ArrowDown} ');
      expect(cell('e5')).toHaveAccessibleName('e5, 갈색 폰');
    });

    it('마우스로 누른 말에서 시작하고, 판 끝에서는 멈춘다', async () => {
      const { user, click } = setup();
      await click('b1');
      await user.keyboard('{ArrowDown}{ArrowLeft}{ArrowLeft}');
      expect(cell('a1')).toHaveFocus();
      expect(cell('b1')).toHaveAttribute('aria-pressed', 'true');
    });

    it('되돌리면 돌아간 말의 칸에서 이어지고, 초점이 상단바에 있어도 판으로 들어온다', async () => {
      const { user, click } = setup();
      await click('g1', 'f3');
      await user.click(screen.getByRole('button', { name: '되돌리기' }));
      await user.keyboard('{ArrowUp}');
      expect(cell('g2')).toHaveFocus();
    });

    it('승진 창도 화살표와 스페이스로 고르고, 닫히면 판으로 돌아온다', async () => {
      const { user, click } = setup({ fen: '7k/P7/8/8/8/8/8/K7 w - - 0 1' });
      await click('a7');
      await user.keyboard('{ArrowUp} ');
      expect(screen.getByRole('button', { name: '퀸' })).toHaveFocus();
      await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight} ');
      expect(cell('a8')).toHaveAccessibleName('a8, 분홍 나이트');
      expect(cell('a8')).toHaveFocus();
    });

    it('확인 창이 열려 있으면 판이 움직이지 않는다', async () => {
      const { user, click } = setup();
      await click('e2');
      await user.click(screen.getByRole('button', { name: '무승부 제안' }));
      await user.keyboard('{ArrowUp}');
      expect(cell('e3')).not.toHaveFocus();
    });
  });
});

describe('잡은 말 보여주기', () => {
  it('잡은 쪽에 모이고, 되돌리면 사라진다', async () => {
    const { user, click } = setup();
    expect(screen.queryByText(/잡은 말$/)).toBeNull();
    await click('e2', 'e4', 'd7', 'd5', 'e4', 'd5');
    expect(screen.getByRole('group', { name: '분홍이 잡은 말: 폰' })).toBeInTheDocument();
    await click('d8', 'd5');
    expect(screen.getByRole('group', { name: '갈색이 잡은 말: 폰' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '되돌리기' }));
    expect(screen.queryByRole('group', { name: /갈색이 잡은 말/ })).toBeNull();
  });
});

describe('복기하기', () => {
  // 폰끼리 한 번, 퀸이 한 번 잡고 분홍이 기권한 판
  async function finishAndReplay() {
    vi.useFakeTimers();
    setup();
    for (const s of ['e2', 'e4', 'd7', 'd5', 'e4', 'd5', 'd8', 'd5']) fireEvent.click(cell(s));
    fireEvent.click(screen.getByRole('button', { name: '기권' }));
    fireEvent.click(screen.getByRole('button', { name: '기권할게요' }));
    act(() => void vi.advanceTimersByTime(1500));
    fireEvent.click(screen.getByRole('button', { name: '복기하기' }));
  }
  afterEach(() => void vi.useRealTimers());
  const count = () => within(screen.getByRole('group', { name: '복기' })).getByText(/수$/).textContent;
  const key = (k: string) => fireEvent.keyDown(window, { key: k });
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

  it('처음부터 한 수씩 넘겨 보고, 그때의 판과 잡은 말을 보여 준다', async () => {
    await finishAndReplay();
    const stats = loadData().stats;
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(count()).toBe('0 / 4수');
    expect(cell('e2')).toHaveAccessibleName(/분홍 폰/);
    expect(screen.getByRole('button', { name: '다음' })).toHaveFocus();
    press('이전');
    expect(count()).toBe('0 / 4수');
    press('다음');
    expect(notice()).toHaveTextContent('분홍 폰 e2 → e4');
    key('ArrowRight');
    key('ArrowRight');
    expect(notice()).toHaveTextContent('분홍 폰 e4 → d5, 폰을 잡았어요!');
    expect(screen.getByRole('group', { name: '분홍이 잡은 말: 폰' })).toBeInTheDocument();
    key('ArrowLeft');
    expect(screen.queryByRole('group', { name: /잡은 말/ })).toBeNull();
    key('End');
    key('ArrowRight');
    expect(count()).toBe('4 / 4수');
    key('Home');
    expect(count()).toBe('0 / 4수');
    fireEvent.click(cell('e2')); // 보기만 한다
    expect(labelled('갈 수 있어요')).toHaveLength(0);
    expect(loadData().stats).toEqual(stats);
  });

  it('자동 재생은 1초에 한 수씩 가다 끝에서 멈추고, 직접 넘기면 멈춘다', async () => {
    await finishAndReplay();
    press('자동 재생');
    act(() => void vi.advanceTimersByTime(1000));
    expect(count()).toBe('1 / 4수');
    key('ArrowRight');
    act(() => void vi.advanceTimersByTime(3000));
    expect(count()).toBe('2 / 4수');
    press('자동 재생');
    for (let i = 0; i < 4; i++) act(() => void vi.advanceTimersByTime(1000));
    expect(count()).toBe('4 / 4수');
    press('자동 재생'); // 끝에서 누르면 처음부터
    expect(count()).toBe('0 / 4수');
  });

  it('결과 보기로 돌아가거나 새 판을 하면 복기가 끝난다', async () => {
    await finishAndReplay();
    press('결과 보기');
    expect(screen.queryByRole('group', { name: '복기' })).toBeNull();
    expect(cell('d5')).toHaveAccessibleName(/갈색 퀸/);
    press('복기하기');
    press('새 판');
    expect(screen.queryByRole('group', { name: '복기' })).toBeNull();
    fireEvent.click(cell('e2'));
    expect(labelled('갈 수 있어요')).toHaveLength(2);
  });
});
