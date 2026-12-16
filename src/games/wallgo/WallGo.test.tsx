import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../core/AppDataContext';
import { getGames } from '../../core/registry';
import { defaultData, STORAGE_KEY, type AppData } from '../../core/storage';
import type { Profile } from '../../core/types';
import { GamePage } from '../../shell/GamePage';
import { countSteps, explainResult } from './counting';
import wallgo from './index';
import { createWallGoRules, edgeOf, EDGES, type WallGoState } from './rules';
import { wallHexes } from './wallColors';

const sound = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock('../../core/useSound', () => ({ useSound: () => sound.play }));

const MOM: Profile = { id: 'a', name: '엄마', color: '#E5779F' };
const KID: Profile = { id: 'b', name: '아이', color: '#7FB8D8' };
const OPTIONS = { pigs: '2', break: '0', wall0: 'red', wall1: 'blue' };

const at = (row: number, col: number) => (row - 1) * 7 + (col - 1);
const right = (row: number, col: number) => edgeOf(at(row, col), 'right')!;
const down = (row: number, col: number) => edgeOf(at(row, col), 'down')!;

function board(walls: number[] = [], over: Partial<WallGoState> = {}): WallGoState {
  const s: WallGoState = {
    pigs: [
      [at(1, 1), at(7, 1)],
      [at(1, 7), at(7, 7)],
    ],
    walls: Array(EDGES).fill(null),
    breaks: [0, 0],
    turn: 0,
    last: null,
    ...over,
  };
  for (const e of walls) s.walls[e] = 1;
  return s;
}
// 1열과 2열 사이가 첫 행만 빼고 막혀 있다. 엄마가 제자리에서 오른쪽에 벽을 세우면 7칸 대 42칸으로 끝난다
const ALMOST = board([2, 3, 4, 5, 6, 7].map((r) => right(r, 1)));

function seed(state?: WallGoState, options: Record<string, string> = OPTIONS) {
  const start = createWallGoRules(2, options.break === '1').init();
  const save = { kind: 'turn', playerIds: ['a', 'b'], history: [start, state], resignedBy: null, options };
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...defaultData(), profiles: [MOM, KID], saves: state ? { wallgo: save } : {} }),
  );
}
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as AppData;

function setup(options: Record<string, string> = OPTIONS) {
  const onExit = vi.fn();
  render(
    <StrictMode>
      <AppDataProvider>
        <wallgo.Component players={[MOM, KID]} options={options} onExit={onExit} onSetup={vi.fn()} />
      </AppDataProvider>
    </StrictMode>,
  );
  return { onExit };
}

const cell = (row: number, col: number) => screen.getByRole('button', { name: new RegExp(`^${row}행 ${col}열(,|$)`) });
const click = (row: number, col: number) => fireEvent.click(cell(row, col));
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const popup = () => screen.queryByRole('dialog', { name: '벽을 세울 곳 고르기' });
const notice = () => screen.getByRole('status').textContent;
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
// 세는 동안은 한 칸마다 화면을 다시 그려야 다음 칸의 시간이 잡힌다
const passSlowly = (ms: number) => {
  for (let t = 0; t < ms; t += 50) pass(50);
};
const score = () =>
  within(screen.getByRole('list', { name: '땅 넓이' }))
    .getAllByLabelText(/칸$/)
    .map((e) => e.textContent);
const soundsOf = (name: string) => sound.play.mock.calls.filter(([n]) => n === name).length;

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  sound.play.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('벽바둑 화면', () => {
  it('홈 목록에 등록되어 있다', () => {
    expect(getGames().some((g) => g.id === 'wallgo' && g.category === 'duo')).toBe(true);
  });

  it('번갈아 돼지를 놓고 나면 움직일 돼지를 고르라고 한다', () => {
    seed();
    setup();
    expect(notice()).toContain('엄마, 아기돼지를 놓을 칸');
    click(2, 2);
    expect(sound.play).toHaveBeenLastCalledWith('place');
    click(2, 2); // 이미 있는 칸
    expect(sound.play).toHaveBeenLastCalledWith('oops');
    click(2, 6);
    click(6, 6);
    click(6, 2);
    expect(cell(2, 2)).toHaveAccessibleName('2행 2열, 엄마의 분홍 돼지');
    expect(cell(6, 6)).toHaveAccessibleName('6행 6열, 아이의 갈색 돼지');
    expect(notice()).toContain('엄마, 움직일 돼지');
  });

  it('4마리 판은 여덟 마리를 놓는다', () => {
    seed();
    setup({ ...OPTIONS, pigs: '4' });
    for (let c = 1; c <= 7; c++) click(1, c);
    expect(notice()).toContain('엄마, 아기돼지를 놓을 칸');
    click(2, 1);
    expect(notice()).toContain('움직일 돼지');
  });

  it('돼지를 고르고 갈 칸을 누르면 창이 뜨고, 벽을 고르면 쿵 소리와 함께 차례가 넘어간다', () => {
    seed(board());
    setup();
    click(1, 1);
    expect(cell(1, 3)).toHaveAccessibleName('1행 3열, 갈 수 있어요');
    click(1, 3);
    expect(popup()).toBeInTheDocument();
    // 맨 위 줄이라 위쪽에는 벽을 세울 수 없다
    expect(within(popup()!).queryByRole('button', { name: '위쪽에 벽 세우기' })).not.toBeInTheDocument();
    fireEvent.click(button('아래쪽에 벽 세우기'));
    expect(popup()).not.toBeInTheDocument();
    expect(cell(1, 3)).toHaveAccessibleName('1행 3열, 엄마의 분홍 돼지, 벽 아래');
    expect(notice()).toContain('아이, 움직일 돼지');
    // 돼지가 걸어간 뒤에 난다
    expect(soundsOf('thump')).toBe(0);
    pass(1000);
    expect(soundsOf('thump')).toBe(1);
  });

  it('고른 돼지를 한 번 더 누르면 제자리에 벽을 세운다', () => {
    seed(board());
    setup();
    click(1, 1);
    click(1, 1);
    fireEvent.click(button('오른쪽에 벽 세우기'));
    expect(cell(1, 1)).toHaveAccessibleName('1행 1열, 엄마의 분홍 돼지, 벽 오른쪽');
  });

  it('취소와 Esc는 창만 닫고 게임에서 나가지 않는다', () => {
    seed(board());
    const { onExit } = setup();
    click(1, 1);
    click(2, 1);
    fireEvent.click(button('취소'));
    expect(popup()).not.toBeInTheDocument();
    click(2, 1);
    fireEvent.keyDown(popup()!, { key: 'Escape' });
    expect(popup()).not.toBeInTheDocument();
    expect(onExit).not.toHaveBeenCalled();
    expect(cell(1, 1)).toHaveAccessibleName(/골랐어요/); // 이동부터 다시 고른다
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('화살표로 벽을 고를 수 있다', () => {
    seed(board());
    setup();
    click(1, 1);
    click(2, 1);
    fireEvent.keyDown(popup()!, { key: 'ArrowRight' });
    expect(button('오른쪽에 벽 세우기')).toHaveFocus();
    fireEvent.keyDown(popup()!, { key: 'ArrowLeft' }); // 판 가장자리라 그대로
    expect(button('오른쪽에 벽 세우기')).toHaveFocus();
  });

  it('되돌리면 이동과 벽이 함께 돌아가고, 고르던 창도 닫힌다', () => {
    seed(board());
    setup();
    click(1, 1);
    click(1, 2);
    fireEvent.click(button('아래쪽에 벽 세우기'));
    click(1, 7);
    click(1, 6);
    fireEvent.click(button('되돌리기'));
    expect(popup()).not.toBeInTheDocument();
    expect(cell(1, 1)).toHaveAccessibleName('1행 1열, 엄마의 분홍 돼지');
    expect(cell(1, 2)).toHaveAccessibleName('1행 2열');
  });
});

describe('벽 부수기', () => {
  it('고르지 않았으면 단추가 없다', () => {
    seed(board());
    setup();
    expect(screen.queryByRole('button', { name: /벽 부수기/ })).not.toBeInTheDocument();
  });

  it('벽을 고르면 그 벽을 지나는 칸으로만 갈 수 있고, 한 번 쓰면 끝이다', () => {
    const options = { ...OPTIONS, break: '1' };
    seed(board([right(1, 1)], { breaks: [1, 1] }), options);
    setup(options);
    expect(button(/벽 부수기/)).toBeDisabled();
    click(1, 1);
    expect(cell(1, 2)).toHaveAccessibleName('1행 2열, 벽 왼쪽');
    fireEvent.click(button(/^벽 부수기/));
    fireEvent.click(button('1행 1열 오른쪽 벽 부수기'));
    expect(cell(2, 1)).toHaveAccessibleName('2행 1열');
    click(1, 2);
    fireEvent.click(button('오른쪽에 벽 세우기'));
    expect(cell(1, 2)).toHaveAccessibleName('1행 2열, 엄마의 분홍 돼지, 벽 오른쪽');
    expect(stored().saves.wallgo).toMatchObject({ options, history: [{}, {}, { breaks: [0, 1], turn: 1 }] });
  });
});

describe('칸 세기와 결과', () => {
  function finish() {
    seed(ALMOST);
    setup();
    click(1, 1);
    click(1, 1);
    fireEvent.click(button('오른쪽에 벽 세우기'));
  }

  it('한 칸씩 세고 나서야 승부를 알린다', () => {
    finish();
    expect(notice()).toContain('이제 칸을 세어 볼까요?');
    expect(score()).toEqual(['0', '0']);
    passSlowly(2000);
    const [mom, kid] = score().map(Number);
    expect(mom).toBeGreaterThan(0);
    expect(mom).toBeLessThan(7);
    expect(kid).toBe(0); // 첫 번째 사람부터 다 센다
    expect(soundsOf('click')).toBeGreaterThanOrEqual(mom);
    expect(soundsOf('win')).toBe(0);
    expect(screen.queryByText('아이 승리!')).not.toBeInTheDocument();

    passSlowly(16000);
    expect(score()).toEqual(['7', '42']);
    expect(soundsOf('win')).toBe(1);
    const card = screen.getByRole('dialog', { name: /아이 승리!/ });
    expect(card).toHaveTextContent('엄마: 7칸, 아이: 42칸! 아이 땅이 35칸 더 넓어요.');
    expect(stored().stats.wallgo).toMatchObject({ a: { loss: 1 }, b: { win: 1 } });
  });

  it('건너뛰면 모두 채우고 바로 승부를 알린다. 한 판 더 하면 깨끗해진다', () => {
    finish();
    pass(300);
    fireEvent.click(button('건너뛰기'));
    expect(score()).toEqual(['7', '42']);
    expect(soundsOf('win')).toBe(1);
    pass(1600);
    fireEvent.click(button('한 판 더'));
    expect(score()).toEqual(['0', '0']);
    expect(notice()).toContain('아기돼지를 놓을 칸');
  });

  it('기권하면 칸을 세지 않고 결과를 보여 준다', () => {
    seed(board());
    setup();
    fireEvent.click(button('기권'));
    fireEvent.click(button('기권할게요'));
    expect(soundsOf('win')).toBe(1);
    expect(screen.queryByRole('button', { name: '건너뛰기' })).not.toBeInTheDocument();
    pass(1600);
    expect(screen.getByRole('dialog', { name: /아이 승리!/ })).not.toHaveTextContent('칸');
  });

  it('넓은 땅부터 세고, 빈 땅은 세지 않는다', () => {
    const column = (c: number) => [1, 2, 3, 4, 5, 6, 7].map((r) => right(r, c));
    const tied = board([...column(3), ...column(4), ...[1, 2, 3].map((c) => down(3, c))]);
    const steps = countSteps(tied);
    expect(steps).toHaveLength(42);
    expect(steps.filter((s) => s.owner === 0 && s.region === 0)).toHaveLength(12);
    expect(steps.filter((s) => s.owner === 0 && s.region === 1)).toHaveLength(9);
    expect(steps[20]).toMatchObject({ owner: 0, nth: 21 });
    expect(steps[21]).toMatchObject({ owner: 1, nth: 1 });
    expect(explainResult(tied, ['엄마', '아이'])).toBe(
      '둘 다 21칸이에요. 그래서 가장 넓은 땅을 견줘요. 엄마: 12칸, 아이: 21칸!',
    );
    expect(explainResult(board([...column(3), ...column(4)]), ['엄마', '아이'])).toBe(
      '둘 다 21칸이고, 가장 넓은 땅도 21칸으로 같아요.',
    );
  });
});

describe('벽 색', () => {
  it('모르는 색이거나 둘이 같으면 기본 색을 쓴다', () => {
    const fallback = wallHexes('red', 'blue');
    expect(wallHexes('green', 'green')).toEqual(fallback);
    expect(wallHexes('url(x)', 'green')).toEqual(fallback);
    expect(wallHexes(undefined, undefined)).toEqual(fallback);
    expect(wallHexes('green', 'red')).not.toEqual(fallback);
  });
});

describe('벽바둑 시작과 이어서 하기', () => {
  it('자리 이름은 돼지 색이고, 저장된 설정으로 이어진다', () => {
    seed(board(), { ...OPTIONS, wall0: 'green' });
    render(
      <AppDataProvider>
        <GamePage gameId="wallgo" onExit={vi.fn()} />
      </AppDataProvider>,
    );
    expect(screen.getByRole('group', { name: '분홍 돼지(먼저)' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '갈색 돼지' })).toBeInTheDocument();
    expect(screen.getByText('지난번 판이 남아 있어요: 엄마 대 아이 · 2마리씩 · 벽 부수기 없음')).toBeInTheDocument();
    fireEvent.click(button('이어서 하기'));
    expect(cell(1, 1)).toHaveAccessibleName('1행 1열, 엄마의 분홍 돼지');
  });
});
