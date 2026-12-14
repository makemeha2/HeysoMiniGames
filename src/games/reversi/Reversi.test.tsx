import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../core/AppDataContext';
import { getGames } from '../../core/registry';
import { defaultData, STORAGE_KEY } from '../../core/storage';
import type { Profile } from '../../core/types';
import reversi from './index';
import { reversiRules, SIZE, type Cell, type ReversiState } from './rules';

const sound = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock('../../core/useSound', () => ({ useSound: () => sound.play }));

const MOM: Profile = { id: 'a', name: '엄마', color: '#E5779F' };
const KID: Profile = { id: 'b', name: '아이', color: '#7FB8D8' };

function seed(extra: { showHints?: boolean; history?: ReversiState[] } = {}) {
  const d = defaultData();
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      ...d,
      profiles: [MOM, KID],
      settings: { ...d.settings, showHints: extra.showHints ?? true },
      saves: extra.history
        ? { reversi: { kind: 'turn', playerIds: ['a', 'b'], history: extra.history, resignedBy: null } }
        : {},
    }),
  );
}

function setup() {
  const user = userEvent.setup();
  render(
    <AppDataProvider>
      <reversi.Component players={[MOM, KID]} options={{}} onExit={vi.fn()} onSetup={vi.fn()} />
    </AppDataProvider>,
  );
  return { user };
}

const cell = (row: number, col: number) => screen.getByRole('button', { name: new RegExp(`^${row}행 ${col}열($|,)`) });
const discs = (who: '검은 돼지' | '핑크 돼지') => screen.queryAllByRole('button', { name: new RegExp(`, ${who}$`) });
const hints = () => screen.queryAllByRole('button', { name: /둘 수 있어요$/ });
const playerItem = (name: string) => screen.getAllByText(name)[0].closest('li')!;
const count = (name: string) => screen.getByRole('list', { name: '원판 수' }).querySelector(`li:nth-child(${name === '엄마' ? 1 : 2}) .reversi-score__count`)!.textContent;

beforeEach(() => {
  localStorage.clear();
  sound.play.mockClear();
});

describe('리버시 화면', () => {
  it('홈 목록에 오목 다음으로 등록된다', () => {
    const duo = getGames().filter((g) => g.category === 'duo');
    expect(duo.map((g) => g.id).slice(0, 2)).toEqual(['gomoku', 'reversi']);
    expect(reversi.RulesPicture).toBeDefined();
  });

  it('처음 판: 64칸, 가운데 네 원판, 둘 수 있는 칸 4곳, 원판 수 2:2', () => {
    seed();
    setup();
    expect(screen.getAllByRole('button', { name: /^\d행 \d열/ })).toHaveLength(64);
    expect(discs('검은 돼지')).toHaveLength(2);
    expect(discs('핑크 돼지')).toHaveLength(2);
    expect(hints()).toHaveLength(4);
    expect(cell(3, 4)).toHaveAccessibleName('3행 4열, 검은 돼지가 둘 수 있어요');
    expect(count('엄마')).toBe('2');
    expect(count('아이')).toBe('2');
    expect(playerItem('엄마')).toHaveAttribute('aria-current', 'true');
  });

  it('두면 끼인 원판이 뒤집히고 차례가 넘어간다', async () => {
    seed();
    const { user } = setup();
    await user.click(cell(3, 4));
    expect(cell(3, 4)).toHaveAccessibleName('3행 4열, 검은 돼지');
    expect(cell(4, 4)).toHaveAccessibleName('4행 4열, 검은 돼지');
    expect(discs('검은 돼지')).toHaveLength(4);
    expect(discs('핑크 돼지')).toHaveLength(1);
    expect(count('엄마')).toBe('4');
    expect(count('아이')).toBe('1');
    expect(playerItem('아이')).toHaveAttribute('aria-current', 'true');
    expect(sound.play).toHaveBeenCalledWith('place');
    // 뒤집기 연출은 앞으로 둔 수에만
    expect(document.querySelector('.reversi-board__cells--animate')).not.toBeNull();
    expect(hints().every((b) => b.getAttribute('aria-label')!.endsWith('핑크 돼지가 둘 수 있어요'))).toBe(true);
  });

  it('둘 수 없는 빈칸을 누르면 아무것도 바뀌지 않고 "킁?" 소리만 난다', async () => {
    seed();
    const { user } = setup();
    await user.click(cell(1, 1));
    expect(discs('검은 돼지')).toHaveLength(2);
    expect(playerItem('엄마')).toHaveAttribute('aria-current', 'true');
    expect(sound.play).toHaveBeenCalledWith('oops');
    expect(sound.play).not.toHaveBeenCalledWith('place');
  });

  it('도움 표시를 끄면 점과 "둘 수 있어요" 안내가 없다', () => {
    seed({ showHints: false });
    setup();
    expect(hints()).toHaveLength(0);
    expect(document.querySelector('.reversi-cell__dot')).toBeNull();
  });

  it('되돌리면 뒤집힌 원판이 돌아오고, 이때는 돌지 않는다', async () => {
    seed();
    const { user } = setup();
    await user.click(cell(3, 4));
    await user.click(screen.getByRole('button', { name: '되돌리기' }));
    expect(discs('검은 돼지')).toHaveLength(2);
    expect(discs('핑크 돼지')).toHaveLength(2);
    expect(document.querySelector('.reversi-board__cells--animate')).toBeNull();
    expect(playerItem('엄마')).toHaveAttribute('aria-current', 'true');
  });

  it('상대가 둘 곳이 없으면 건너뛰기를 알리고 같은 사람이 한 번 더 둔다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const board: Cell[] = Array<Cell>(SIZE * SIZE).fill(null);
      board[1] = 1; // (1,2) 핑크
      board[2] = 0; // (1,3) 검정
      board[56] = 0; // (8,1) 검정
      board[57] = 1; // (8,2) 핑크
      const start: ReversiState = { board, turn: 0, last: null, flipped: [], passed: null, moves: 0 };
      seed({ history: [reversiRules.init(), start] });
      const { user } = setup();
      expect(screen.getByRole('status')).toHaveTextContent('');

      await user.click(cell(1, 1));
      expect(screen.getByRole('status')).toHaveTextContent('아이 차례는 건너뛰어요');
      expect(playerItem('엄마')).toHaveAttribute('aria-current', 'true');
      await act(() => vi.advanceTimersByTimeAsync(500));
      expect(sound.play).toHaveBeenCalledWith('oops');

      // 되돌리면 건너뛰기 안내도 사라지고, 다시 두면 다시 나온다
      await user.click(screen.getByRole('button', { name: '되돌리기' }));
      expect(screen.getByRole('status')).toHaveTextContent(/^$/);
      expect(playerItem('엄마')).toHaveAttribute('aria-current', 'true');
      expect(count('엄마')).toBe('2');
      expect(count('아이')).toBe('2');
      await user.click(cell(1, 1));
      expect(screen.getByRole('status')).toHaveTextContent('아이 차례는 건너뛰어요');

      // 마지막 수로 판이 끝난다
      await user.click(cell(8, 3));
      expect(screen.getByRole('status')).toHaveTextContent('둘 다 둘 곳이 없어서 끝났어요!');
      expect(sound.play).toHaveBeenCalledWith('win');
    } finally {
      vi.useRealTimers();
    }
  });

  it('승부가 나면 이긴 색 돼지는 웃고 진 색 돼지는 운다', async () => {
    seed();
    const { user } = setup();
    const faces = (variant: 'black' | 'pink') =>
      [...document.querySelectorAll(`.reversi-disc[data-color='${variant === 'black' ? 0 : 1}'] svg[data-variant='${variant}']`)].map(
        (svg) => svg.getAttribute('data-expression'),
      );
    expect(faces('black')).toEqual(['normal', 'normal']);
    // 엄마(검은 돼지)가 기권하면 핑크 돼지가 이긴다
    await user.click(screen.getByRole('button', { name: '기권' }));
    await user.click(screen.getByRole('button', { name: '기권할게요' }));
    expect(faces('pink')).toEqual(['joy', 'joy']);
    expect(faces('black')).toEqual(['cry', 'cry']);
  });

  it('저장된 판의 모양이 깨졌으면 오류 없이 새 판으로 시작하고 저장을 지운다', () => {
    seed({ history: [{ board: [], turn: 0 } as unknown as ReversiState, reversiRules.init()] });
    expect(() => setup()).not.toThrow();
    expect(discs('검은 돼지')).toHaveLength(2);
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as { saves: Record<string, unknown> };
    expect(saved.saves.reversi).toBeUndefined();
  });
});
