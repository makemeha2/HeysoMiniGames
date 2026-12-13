import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../core/AppDataContext';
import { getGames } from '../../core/registry';
import { defaultData, saveData, STORAGE_KEY, type AppData, type Settings } from '../../core/storage';
import type { Profile } from '../../core/types';
import type { SudokuPuzzle } from './rules';
import sudoku from './index';

const sound = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock('../../core/useSound', () => ({ useSound: () => sound.play }));

const KID: Profile = { id: 'kid', name: '하연', color: '#E5779F' };
const MOM: Profile = { id: 'mom', name: '엄마', color: '#5A3E4B' };

// 4×4 정답(2×2 상자)
const SOLUTION4 = '1234' + '3412' + '2143' + '4321';
// 빈칸: 0(1행 1열, 답 1), 5·6(2행 2·3열, 답 4·1), 10·11, 12·13
const BASE4: SudokuPuzzle = { level: 'p4', size: 4, givens: '0234' + '3002' + '2100' + '0021', solution: SOLUTION4 };
// 1행 1열 하나만 빈 판(답 1)
const LAST4: SudokuPuzzle = { level: 'p4', size: 4, givens: '0234' + '3412' + '2143' + '4321', solution: SOLUTION4 };
// 6×6 정답(2행×3열 상자), 빈칸 0·1·7·14
const SOLUTION6 = '123456' + '456123' + '231564' + '564231' + '312645' + '645312';
const BASE6: SudokuPuzzle = {
  level: 'p6',
  size: 6,
  givens: '003456' + '406123' + '231504' + '564231' + '312645' + '645312',
  solution: SOLUTION6,
};

function seed(puzzle: SudokuPuzzle, settings: Partial<Settings> = {}): void {
  const d = defaultData();
  saveData({
    ...d,
    profiles: [KID, MOM],
    settings: { ...d.settings, ...settings },
    saves: {
      sudoku: {
        kind: 'puzzle',
        profileId: KID.id,
        options: { level: puzzle.level },
        puzzle,
        history: [{ values: puzzle.givens, notes: new Array<number>(puzzle.size * puzzle.size).fill(0) }],
        elapsedMs: 0,
        hintUsed: false,
      },
    },
  });
}

function setup(puzzle: SudokuPuzzle, settings: Partial<Settings> = {}) {
  seed(puzzle, settings);
  const user = userEvent.setup();
  const utils = render(
    <AppDataProvider>
      <sudoku.Component players={[KID]} options={{ level: puzzle.level }} onExit={vi.fn()} onSetup={vi.fn()} />
    </AppDataProvider>,
  );
  // 저장한 판이 그대로 떴는지 먼저 확인한다(아니면 아무 판으로 시험하게 된다)
  expect(cellAt(1, 2)).toHaveAccessibleName(`1행 2열, ${puzzle.givens[1] === '0' ? '빈칸' : puzzle.givens[1]}`);
  return { user, ...utils };
}

const cellAt = (row: number, col: number) =>
  screen.getByRole('gridcell', { name: new RegExp(`^${row}행 ${col}열,`) });
const pad = (d: number) => screen.getByRole('button', { name: `숫자 ${d}` });
const bubble = () => document.querySelector('.mascot__bubble');
const mascotFace = () => document.querySelector('.sudoku-side svg');
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as AppData;

beforeEach(() => {
  sound.play.mockClear();
});

describe('스도쿠 화면', () => {
  it('칸을 누르고 숫자판을 누르면 숫자가 들어가고 되돌리기로 지워진다', async () => {
    const { user } = setup(BASE4);
    expect(screen.getByRole('grid')).toBeInTheDocument();
    expect(screen.getAllByRole('gridcell')).toHaveLength(16);
    expect(cellAt(1, 2)).toHaveAttribute('aria-readonly', 'true');
    expect(cellAt(1, 1)).not.toHaveAttribute('aria-readonly');
    // 처음에는 첫 빈칸을 고른다
    expect(cellAt(1, 1)).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('같이 풀어 보자!')).toBeInTheDocument();
    expect(screen.getByText('4×4 연습 · 하연')).toBeInTheDocument();

    await user.click(cellAt(2, 2));
    expect(cellAt(2, 2)).toHaveAttribute('aria-selected', 'true');
    await user.click(pad(4));
    expect(cellAt(2, 2)).toHaveAccessibleName('2행 2열, 4');
    expect(sound.play).toHaveBeenCalledWith('place');

    await user.click(screen.getByRole('button', { name: '되돌리기' }));
    expect(cellAt(2, 2)).toHaveAccessibleName('2행 2열, 빈칸');

    // 주어진 칸에는 쓸 수 없고 소리도 없다
    sound.play.mockClear();
    await user.click(cellAt(1, 2));
    await user.click(pad(3));
    expect(cellAt(1, 2)).toHaveAccessibleName('1행 2열, 2');
    expect(sound.play).not.toHaveBeenCalled();

    // 지우기
    await user.click(cellAt(2, 3));
    await user.click(pad(1));
    await user.click(screen.getByRole('button', { name: '지우기' }));
    expect(cellAt(2, 3)).toHaveAccessibleName('2행 3열, 빈칸');
  });

  it('실수 표시가 켜져 있으면 틀린 숫자 칸에 mistake 표시, 끄면 없다', async () => {
    const on = setup(BASE4);
    await on.user.click(cellAt(2, 2));
    await on.user.click(pad(1)); // 답은 4
    expect(cellAt(2, 2)).toHaveClass('sudoku-cell--mistake');
    expect(sound.play).toHaveBeenCalledWith('oops');
    on.unmount();

    sound.play.mockClear();
    const off = setup(BASE4, { showMistakes: false });
    await off.user.click(cellAt(2, 2));
    await off.user.click(pad(1));
    expect(cellAt(2, 2)).toHaveAccessibleName('2행 2열, 1');
    expect(cellAt(2, 2)).not.toHaveClass('sudoku-cell--mistake');
    expect(sound.play).toHaveBeenCalledWith('place');
    expect(sound.play).not.toHaveBeenCalledWith('oops');
  });

  it('메모 모드에서 숫자를 누르면 메모가 켜지고 꺼진다', async () => {
    const { user } = setup(BASE4);
    const memo = screen.getByRole('button', { name: '메모' });
    expect(memo).toHaveAttribute('aria-pressed', 'false');
    await user.click(memo);
    expect(memo).toHaveAttribute('aria-pressed', 'true');

    await user.click(cellAt(2, 2));
    await user.click(pad(1));
    await user.click(pad(4));
    expect(cellAt(2, 2)).toHaveAccessibleName('2행 2열, 빈칸, 메모 1 4');
    await user.click(pad(1));
    expect(cellAt(2, 2)).toHaveAccessibleName('2행 2열, 빈칸, 메모 4');

    // 메모를 끄고 숫자를 쓰면 같은 줄의 그 메모가 지워진다
    await user.keyboard('n');
    expect(memo).toHaveAttribute('aria-pressed', 'false');
    await user.click(cellAt(2, 3));
    await user.click(pad(4));
    expect(cellAt(2, 3)).toHaveAccessibleName('2행 3열, 4');
    expect(cellAt(2, 2)).toHaveAccessibleName('2행 2열, 빈칸');
  });

  it('힌트: 빈칸 하나 남은 줄이 있으면 말풍선에 "이 가로줄에는 N만 빠졌어!"가 뜨고 그 칸이 채워진다', async () => {
    const { user } = setup(BASE4);
    await user.click(screen.getByRole('button', { name: '힌트' }));
    expect(bubble()).toHaveTextContent('이 가로줄에는 1만 빠졌어!');
    // 힌트가 채운 칸으로 첫 가로줄이 완성되어 잠깐 기뻐한다
    expect(mascotFace()).toHaveAttribute('data-expression', 'joy');
    expect(sound.play).toHaveBeenCalledWith('match');
    expect(cellAt(1, 1)).toHaveAccessibleName('1행 1열, 1');
    // 근거 줄과 채운 칸을 강조한다
    expect(cellAt(1, 4)).toHaveClass('sudoku-cell--hint');
    expect(cellAt(2, 1)).not.toHaveClass('sudoku-cell--hint');

    // 다음 행동을 하면 말풍선은 기본 말로 돌아간다
    await user.click(cellAt(2, 2));
    await user.click(pad(4));
    expect(bubble()).toHaveTextContent('같이 풀어 보자!');
    // 힌트를 쓴 판으로 저장된다
    expect(stored().saves.sudoku).toMatchObject({ kind: 'puzzle', hintUsed: true });
  });

  it('힌트: 이 칸에 들어갈 숫자가 하나뿐이면 가로·세로·상자 이웃을 모두 강조한다', async () => {
    // 3행 6열의 답 4는 줄 하나만으로는 못 정하고, 이웃에 보이는 숫자들로만 정해진다
    const NAKED6: SudokuPuzzle = {
      level: 'p6',
      size: 6,
      givens: '100006000000000000000231000005600000',
      solution: SOLUTION6,
    };
    const { user } = setup(NAKED6);
    await user.click(screen.getByRole('button', { name: '힌트' }));
    expect(bubble()).toHaveTextContent('이 칸에 들어갈 수 있는 숫자는 4뿐이야!');
    expect(cellAt(3, 6)).toHaveClass('sudoku-cell--hint');
    expect(cellAt(3, 1)).toHaveClass('sudoku-cell--hint'); // 가로줄
    expect(cellAt(1, 6)).toHaveClass('sudoku-cell--hint'); // 세로줄
    expect(cellAt(4, 4)).toHaveClass('sudoku-cell--hint'); // 상자
    expect(cellAt(1, 1)).not.toHaveClass('sudoku-cell--hint'); // 이웃이 아님
  });

  it('힌트: 틀린 숫자가 있으면 "이 칸 숫자를 다시 볼까?"이고 판은 그대로다', async () => {
    const { user } = setup(BASE4, { showMistakes: false });
    await user.click(cellAt(2, 2));
    await user.click(pad(1)); // 답은 4
    await user.click(screen.getByRole('button', { name: '힌트' }));
    expect(bubble()).toHaveTextContent('이 칸 숫자를 다시 볼까?');
    expect(mascotFace()).toHaveAttribute('data-expression', 'thinking');
    expect(cellAt(2, 2)).toHaveAccessibleName('2행 2열, 1');
    expect(cellAt(2, 2)).toHaveClass('sudoku-cell--hint');
    expect(cellAt(1, 1)).toHaveAccessibleName('1행 1열, 빈칸');
    // 되돌리기 한 번이면 힌트 전이 아니라 쓰기 전으로 돌아간다(힌트가 판을 바꾸지 않았다)
    await user.click(screen.getByRole('button', { name: '되돌리기' }));
    expect(cellAt(2, 2)).toHaveAccessibleName('2행 2열, 빈칸');
  });

  it('꽉 찼지만 겹치는 판에서는 결과 화면이 없고 겹침 안내 말이 뜬다(실수 표시 꺼도)', async () => {
    const { user } = setup(LAST4, { showMistakes: false });
    await user.keyboard('2'); // 처음 고른 칸은 1행 1열, 답은 1
    expect(cellAt(1, 1)).toHaveAccessibleName('1행 1열, 2');
    expect(bubble()).toHaveTextContent('다 채웠는데 어딘가 숫자가 겹쳐! 힌트로 찾아볼까?');
    expect(mascotFace()).toHaveAttribute('data-expression', 'surprised');
    expect(cellAt(1, 1)).not.toHaveClass('sudoku-cell--mistake');

    // 결과 카드가 뜰 시간(1초)이 지나도 뜨지 않는다
    await new Promise((r) => setTimeout(r, 1200));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '일시정지' })).toBeEnabled();
    expect(stored().puzzleStats.sudoku).toBeUndefined();

    // 힌트가 틀린 칸을 짚어 준다
    await user.click(screen.getByRole('button', { name: '힌트' }));
    expect(bubble()).toHaveTextContent('이 칸 숫자를 다시 볼까?');
  });

  it('마지막 칸을 채우면 결과 화면이 뜨고 기록 화면용 puzzleStats가 오른다', async () => {
    const { user } = setup(LAST4);
    await user.click(pad(1));
    // 마지막 칸은 완성 소리만 난다(줄 완성 소리와 겹치지 않는다)
    expect(sound.play).toHaveBeenCalledWith('win');
    expect(sound.play).not.toHaveBeenCalledWith('match');
    expect(sound.play).not.toHaveBeenCalledWith('place');
    expect(cellAt(1, 1)).toHaveClass('sudoku-cell--flash');
    expect(mascotFace()).toHaveAttribute('data-expression', 'joy');

    const card = await screen.findByRole('dialog', {}, { timeout: 2500 });
    expect(card).toHaveTextContent('걸린 시간');
    expect(stored().puzzleStats.sudoku[KID.id].p4).toMatchObject({ solved: 1, bestMs: null });
    expect(stored().saves.sudoku).toBeUndefined();
  });

  it('6×6에서 키보드 7은 무시하고, 방향키로 고른 칸이 움직인다', async () => {
    const { user } = setup(BASE6);
    expect(screen.getAllByRole('gridcell')).toHaveLength(36);
    expect(screen.getAllByRole('button', { name: /^숫자 \d$/ })).toHaveLength(6);
    expect(cellAt(1, 1)).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('7');
    expect(cellAt(1, 1)).toHaveAccessibleName('1행 1열, 빈칸');
    expect(sound.play).not.toHaveBeenCalled();

    await user.keyboard('{ArrowLeft}{ArrowUp}'); // 끝에서는 멈춘다
    expect(cellAt(1, 1)).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowRight}');
    expect(cellAt(1, 2)).toHaveAttribute('aria-selected', 'true');
    expect(cellAt(1, 1)).toHaveAttribute('aria-selected', 'false');
    await user.keyboard('{ArrowDown}');
    expect(cellAt(2, 2)).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('5');
    expect(cellAt(2, 2)).toHaveAccessibleName('2행 2열, 5');
    await user.keyboard('{Backspace}');
    expect(cellAt(2, 2)).toHaveAccessibleName('2행 2열, 빈칸');
    await user.keyboard('5{Delete}');
    expect(cellAt(2, 2)).toHaveAccessibleName('2행 2열, 빈칸');
    await user.keyboard('50');
    expect(cellAt(2, 2)).toHaveAccessibleName('2행 2열, 빈칸');
    for (let i = 0; i < 8; i++) await user.keyboard('{ArrowRight}');
    expect(cellAt(2, 6)).toHaveAttribute('aria-selected', 'true');
  });

  it('showHints가 꺼지면 같은 숫자 강조 클래스가 없다', async () => {
    const on = setup(BASE4);
    await on.user.click(cellAt(1, 2)); // 숫자 2
    expect(cellAt(3, 1)).toHaveClass('sudoku-cell--same'); // 같은 숫자 2
    expect(cellAt(1, 4)).toHaveClass('sudoku-cell--area'); // 같은 가로줄
    on.unmount();

    const off = setup(BASE4, { showHints: false });
    await off.user.click(cellAt(1, 2));
    expect(document.querySelectorAll('.sudoku-cell--same')).toHaveLength(0);
    expect(document.querySelectorAll('.sudoku-cell--area')).toHaveLength(0);
    expect(cellAt(1, 2)).toHaveAttribute('aria-selected', 'true');
  });

  it('getGames()에 sudoku가 혼자서 게임으로 들어 있다', () => {
    const def = getGames().find((g) => g.id === 'sudoku');
    expect(def).toMatchObject({
      id: 'sudoku',
      name: '스도쿠',
      category: 'solo',
      playerCount: 1,
      order: 10,
      description: '숫자 돼지를 빈칸에 쏙쏙!',
      options: [
        {
          id: 'level',
          label: '난이도',
          default: 'p4',
          choices: [
            { value: 'p4', label: '4×4 연습' },
            { value: 'p6', label: '6×6 연습' },
            { value: 'easy', label: '9×9 쉬움' },
            { value: 'medium', label: '9×9 보통' },
            { value: 'hard', label: '9×9 어려움' },
          ],
        },
      ],
    });
    expect(def?.rulesHelp).toContain('방향키 이동 · 숫자키 쓰기 · Backspace 지우기 · N 메모');
    expect(def?.RulesPicture).toBeDefined();
  });
});
