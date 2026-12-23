import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../core/AppDataContext';
import { getGames } from '../../core/registry';
import { defaultData, loadData, STORAGE_KEY, type AppData } from '../../core/storage';
import type { Profile } from '../../core/types';
import { GamePage } from '../../shell/GamePage';
import { StatsPage } from '../../shell/StatsPage';
import { stateFromFen, type ChessMove } from '../chess/rules';
import { parseMove } from './uci';

const sound = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock('../../core/useSound', () => ({ useSound: () => sound.play }));

// 엔진 대역: 시킨 일을 모아 두고, 테스트가 답을 정한다
const fake = vi.hoisted(() => ({
  asks: [] as { fen: string; level: string; answer: (m: unknown) => void; fail: () => void }[],
  started: 0,
  stopped: 0,
}));
vi.mock('./engine', () => ({
  startEngine: () => {
    fake.started++;
    return {
      think: (fen: string, level: string) =>
        new Promise((answer, reject) => fake.asks.push({ fen, level, answer, fail: () => reject(new Error('x')) })),
      stop: () => void fake.stopped++,
    };
  },
}));

const KID: Profile = { id: 'b', name: '아이', color: '#7FB8D8' };
const MOM: Profile = { id: 'a', name: '엄마', color: '#E5779F' };

function open(data: Partial<AppData> = {}) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...defaultData(), profiles: [MOM, KID], ...data }));
  return render(
    <AppDataProvider>
      <GamePage gameId="chessai" onExit={vi.fn()} />
    </AppDataProvider>,
  );
}
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const cell = (s: string) => screen.getByRole('button', { name: new RegExp(`^${s}($|,)`) });
const click = (...squares: string[]) => squares.forEach((s) => fireEvent.click(cell(s)));
const notice = () => screen.getByRole('status');
const start = (...choices: string[]) => {
  press('아이');
  press('시작하기');
  choices.forEach((c) => press(c));
  press('시작');
};
const saved = (fen: string, side: '0' | '1', level = '2') => ({
  saves: {
    chessai: {
      kind: 'turn' as const,
      playerIds: (side === '0' ? ['b', 'computer'] : ['computer', 'b']) as [string, string],
      history: [stateFromFen(fen)],
      resignedBy: null,
      options: { level, side, moves: '1', danger: '1' },
    },
  },
});
const reply = async (move: string | ChessMove) => {
  await act(async () => {
    fake.asks.at(-1)!.answer(typeof move === 'string' ? parseMove(move) : move);
    await vi.advanceTimersByTimeAsync(1000);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
  sound.play.mockClear();
  fake.asks.length = 0;
  fake.started = fake.stopped = 0;
});
afterEach(() => vi.useRealTimers());

describe('컴퓨터와 체스', () => {
  it('혼자서 게임 목록에 있고, 처음에는 아기 돼지와 분홍 말이 골라져 있다', () => {
    expect(getGames().filter((g) => g.category === 'solo').map((g) => g.id)).toContain('chessai');
    open();
    press('아이');
    press('시작하기');
    expect(screen.getByRole('button', { name: '아기 돼지' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '분홍 돼지(먼저)' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('내가 두면 컴퓨터가 잠깐 생각하고 둔다. 그동안에는 말을 고를 수 없다', async () => {
    open();
    start();
    expect(fake.asks).toHaveLength(0);
    click('e2', 'e4');
    expect(notice()).toHaveTextContent('아기 돼지가 생각하고 있어요');
    expect(fake.asks).toHaveLength(1);
    expect(fake.asks[0].level).toBe('1');
    click('d2');
    expect(cell('d2')).not.toHaveAttribute('aria-pressed');
    await act(async () => {
      fake.asks[0].answer(parseMove('e7e5'));
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(cell('e5')).toHaveAccessibleName('e5');
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(cell('e5')).toHaveAccessibleName(/갈색 폰/);
    expect(notice()).toHaveTextContent('아이, 움직일 말을 골라요');
  });

  it('갈색을 고르면 판이 뒤집히고 컴퓨터가 먼저 둔다', async () => {
    open();
    start('갈색 돼지', '똑똑 돼지');
    const cells = within(screen.getByRole('group', { name: '체스판' })).getAllByRole('button');
    expect(cells[0]).toHaveAttribute('data-square', 'h1');
    expect(cells[63]).toHaveAttribute('data-square', 'a8');
    expect(fake.asks[0].level).toBe('3');
    await reply('e2e4');
    expect(screen.getByRole('button', { name: '되돌리기' })).toBeDisabled(); // 내가 둔 수가 아직 없다
    fireEvent.keyDown(window, { key: 'ArrowUp' }); // e7에서 화면 위쪽은 e6
    expect(document.activeElement).toHaveAttribute('data-square', 'e6');
  });

  it('되돌리면 컴퓨터 수와 내 수가 함께 돌아가고, 생각하던 수는 버린다', async () => {
    open();
    start();
    click('e2', 'e4');
    await reply('e7e5');
    press('되돌리기');
    expect(cell('e2')).toHaveAccessibleName(/분홍 폰/);
    expect(cell('e7')).toHaveAccessibleName(/갈색 폰/);
    expect(cell('e2')).toHaveAttribute('tabindex', '0'); // 내 말이 돌아간 칸에서 이어진다

    click('d2', 'd4');
    press('되돌리기'); // 생각하는 중에는 내 수만
    await reply('d7d5');
    expect(cell('d2')).toHaveAccessibleName(/분홍 폰/);
    expect(cell('d7')).toHaveAccessibleName(/갈색 폰/);
  });

  it('방금 옮긴 말이 잡힌 뒤 되돌려도 내 말이 있던 칸에서 이어진다', async () => {
    open();
    start();
    click('e2', 'e4');
    await reply('d7d5');
    click('e4', 'd5');
    await reply('d8d5'); // 퀸이 그 말을 잡는다
    expect(screen.getByRole('group', { name: '내가 잡은 말: 폰' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '상대가 잡은 말: 폰' })).toBeInTheDocument();
    press('되돌리기');
    expect(cell('e4')).toHaveAccessibleName(/분홍 폰/);
    expect(cell('e4')).toHaveAttribute('tabindex', '0');
  });

  it('겁먹는 표시는 내 차례에만 나온다', () => {
    // 분홍 나이트 b3를 비숍 e6이 노린다. 분홍 룩 h1은 갈색 폰 h7을 노린다
    open(saved('k7/7p/4b3/8/8/1N6/8/K6R w - - 0 1', '0'));
    press('이어서 하기');
    expect(cell('b3')).toHaveAccessibleName(/위험해요/);
    click('a1', 'a2');
    expect(screen.queryAllByRole('button', { name: /위험해요|노리고 있어요/ })).toHaveLength(0);
  });

  it('이기면 난이도 칸에 내 승리만 기록하고, 저장을 지운다', () => {
    const { unmount } = open(saved('7k/5ppp/8/8/8/8/8/K3R3 w - - 0 1', '0'));
    press('이어서 하기');
    click('e1', 'e8');
    expect(loadData().stats).toEqual({ 'chessai:2': { b: { win: 1, loss: 0, draw: 0 } } });
    expect(loadData().saves).toEqual({});
    act(() => void vi.advanceTimersByTime(1500));
    expect(screen.getByRole('dialog')).toHaveTextContent('아이 승리!');
    expect(sound.play).toHaveBeenCalledWith('win');
    unmount();
    render(
      <AppDataProvider>
        <StatsPage onHome={vi.fn()} />
      </AppDataProvider>,
    );
    const row = screen.getByRole('row', { name: /아이/ });
    expect(within(row).getAllByRole('cell').map((c) => c.textContent)).toEqual(['–', '1승 0패 0무', '–', '–']);
  });

  it('지면 축하 대신 응원한다', async () => {
    open(saved('k3r3/8/8/8/8/8/5PPP/7K b - - 0 1', '0'));
    press('이어서 하기');
    await reply('e8e1');
    expect(loadData().stats).toEqual({ 'chessai:2': { b: { win: 0, loss: 1, draw: 0 } } });
    act(() => void vi.advanceTimersByTime(1500));
    const card = screen.getByRole('dialog');
    expect(card).toHaveTextContent('꼬마 돼지 승리!');
    expect(card).toHaveTextContent('잘 싸웠어요!');
    expect(card).not.toHaveTextContent('축하해요');
    expect(sound.play).not.toHaveBeenCalledWith('win');
  });

  it('컴퓨터가 생각하는 중에 기권해도 내가 진다. 무승부 제안은 없다', () => {
    open();
    start();
    expect(screen.queryByRole('button', { name: '무승부 제안' })).toBeNull();
    click('e2', 'e4');
    press('기권');
    expect(screen.getByText(/^아이, 정말 기권할까요/)).toBeInTheDocument();
    press('기권할게요');
    expect(loadData().stats).toEqual({ 'chessai:1': { b: { win: 0, loss: 1, draw: 0 } } });
  });

  it('같은 사람이 옵션을 새로 고르면 옛 판을 이어 하지 않는다', () => {
    open(saved('7k/8/8/8/8/8/8/K3R3 w - - 0 1', '0'));
    start();
    expect(cell('e2')).toHaveAccessibleName(/분홍 폰/);
    expect(loadData().saves).toEqual({});
  });

  it('엔진이 멈추면 깨워서 이어 둔다', async () => {
    open();
    start();
    click('e2', 'e4');
    await act(async () => fake.asks[0].fail());
    expect(notice()).toHaveTextContent('아기 돼지가 잠들었어요');
    press('깨우기');
    expect([fake.started, fake.stopped]).toEqual([2, 1]);
    expect(fake.asks).toHaveLength(2);
    await reply('e7e5');
    expect(cell('e5')).toHaveAccessibleName(/갈색 폰/);
  });
});
