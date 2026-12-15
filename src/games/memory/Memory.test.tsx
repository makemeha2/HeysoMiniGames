import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../core/AppDataContext';
import { defaultData, STORAGE_KEY, type SavedTurnGame } from '../../core/storage';
import type { Profile } from '../../core/types';
import { GamePage } from '../../shell/GamePage';
import memory from './index';
import { COVER_DELAY_MS } from './Memory';
import { createMemoryRules, type MemoryState } from './rules';

const sound = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock('../../core/useSound', () => ({ useSound: () => sound.play }));

const MOM: Profile = { id: 'a', name: '엄마', color: '#E5779F' };
const KID: Profile = { id: 'b', name: '아이', color: '#7FB8D8' };

// 카드가 0,0,1,1,2,2,…로 놓인 6×6 판
const SORTED: MemoryState = {
  ...createMemoryRules(6, 52).init(),
  deck: Array.from({ length: 36 }, (_, i) => Math.floor(i / 2)),
};

function seed(state?: MemoryState, options: Record<string, string> = { size: '6' }, start = SORTED) {
  const save = { kind: 'turn', playerIds: ['a', 'b'], history: [start, state], resignedBy: null, options };
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...defaultData(), profiles: [MOM, KID], saves: state ? { memory: save } : {} }),
  );
}

const saved = () =>
  (JSON.parse(localStorage.getItem(STORAGE_KEY)!) as { saves: { memory?: SavedTurnGame } }).saves.memory;

function setup(size = '6') {
  render(
    <StrictMode>
      <AppDataProvider>
        <memory.Component players={[MOM, KID]} options={{ size }} onExit={vi.fn()} onSetup={vi.fn()} />
      </AppDataProvider>
    </StrictMode>,
  );
}

const cards = () => screen.getAllByRole('button', { name: /^\d+행 \d+열/ });
const click = (i: number) => fireEvent.click(cards()[i]);
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const turn = () => within(screen.getByRole('list', { name: '플레이어' })).getAllByRole('listitem').findIndex((li) => li.getAttribute('aria-current') === 'true');
const score = () => within(screen.getByRole('list', { name: '모은 짝' })).getAllByLabelText(/쌍$/).map((e) => e.textContent);

beforeEach(() => {
  vi.useFakeTimers();
  sound.play.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('기억력 카드 화면', () => {
  it('덮인 카드는 이름을 알려 주지 않고, 홀수 판 가운데에는 돼지가 앉아 있다', () => {
    seed();
    setup('7');
    expect(cards()).toHaveLength(48);
    expect(cards().every((c) => c.getAttribute('aria-label')!.endsWith('덮인 카드'))).toBe(true);
    expect(screen.getByRole('img', { name: '구경하는 돼지' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '되돌리기' })).not.toBeInTheDocument();
  });

  it('짝을 맞히면 점수가 오르고 한 번 더 하며, 돼지 녹음 소리(pair)가 난다', () => {
    seed(SORTED);
    setup();
    click(0);
    expect(sound.play).toHaveBeenLastCalledWith('place');
    expect(cards()[0]).toHaveAccessibleName('1행 1열, 젖소');
    click(1);
    expect(sound.play).toHaveBeenLastCalledWith('pair');
    expect(score()).toEqual(['1', '0']);
    expect(turn()).toBe(0);
    expect(cards()[1]).toHaveAccessibleName('1행 2열, 젖소, 엄마 카드');
    expect(screen.getByRole('status')).toHaveTextContent('젖소 짝! 엄마, 한 번 더!');
  });

  it('틀리면 돼지 소리가 아닌 짧은 소리(miss)가 나고, 잠깐 보여 준 뒤 덮고 차례가 넘어간다', () => {
    seed(SORTED);
    setup();
    click(0);
    click(2);
    expect(sound.play).toHaveBeenLastCalledWith('miss');
    const calls = sound.play.mock.calls.length;
    click(4); // 기다리는 동안은 눌러도 소용없다
    expect(sound.play).toHaveBeenCalledTimes(calls);
    expect(cards()[4]).toHaveAccessibleName('1행 5열, 덮인 카드');
    expect(turn()).toBe(0);
    pass(COVER_DELAY_MS);
    expect(turn()).toBe(1);
    expect(cards()[0]).toHaveAccessibleName('1행 1열, 덮인 카드');
    expect(saved()).toMatchObject({ options: { size: '6' }, history: [{}, { open: [], turn: 1 }] });
  });

  it('틀린 두 장이 펼쳐진 채 저장된 판도 이어서 하면 덮인다', () => {
    seed({ ...SORTED, open: [0, 2] });
    setup();
    expect(cards()[0]).toHaveAccessibleName('1행 1열, 젖소');
    pass(COVER_DELAY_MS);
    expect(turn()).toBe(1);
  });

  it('마지막 짝을 찾으면 이긴 소리만 나고, 판 고르기를 보여 준다', () => {
    seed({ ...SORTED, owner: SORTED.deck.map((c) => (c === 17 ? null : c < 6 ? 1 : 0)) });
    setup();
    click(34);
    click(35);
    expect(sound.play).toHaveBeenLastCalledWith('win');
    expect(sound.play).not.toHaveBeenCalledWith('pair');
    pass(1600);
    expect(screen.getByText('엄마 승리!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '판 고르기' })).toBeInTheDocument();
    expect(saved()).toBeUndefined();
  });

  it('새 판은 다시 섞이고, 화면에 보이는 카드와 실제 판이 같다', () => {
    seed();
    setup();
    click(0);
    fireEvent.click(screen.getByRole('button', { name: '새 판' }));
    fireEvent.click(screen.getByRole('button', { name: '새 판 시작' }));
    expect(cards().every((c) => c.getAttribute('aria-label')!.endsWith('덮인 카드'))).toBe(true);
    click(5);
    const now = saved()!.history[1] as MemoryState;
    expect(now.open).toEqual([5]);
    const label = cards()[5].getAttribute('aria-label')!;
    const name = label.split(', ')[1];
    const mate = now.deck.findIndex((c, i) => i !== 5 && c === now.deck[5]);
    click(mate);
    expect(cards()[mate]).toHaveAccessibleName(expect.stringContaining(`${name}, 엄마 카드`));
  });
});

describe('기억력 카드 이어서 하기', () => {
  const page = () =>
    render(
      <AppDataProvider>
        <GamePage gameId="memory" onExit={vi.fn()} />
      </AppDataProvider>,
    );
  const big = createMemoryRules(8, 52);

  it('저장된 판 크기로 이어진다', () => {
    const start = big.init();
    seed(big.apply(start, 0), { size: '8' }, start);
    page();
    expect(screen.getByText('지난번 판이 남아 있어요: 엄마 대 아이 · 8×8 (32쌍)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '이어서 하기' }));
    expect(cards()).toHaveLength(64);
    expect(cards()[0]).not.toHaveAccessibleName('1행 1열, 덮인 카드');
  });

  it('같은 두 사람이 크기를 새로 고르면 옛 판을 이어 하지 않는다', () => {
    seed({ ...SORTED, open: [0] });
    page();
    const [first, second] = screen.getAllByRole('group');
    fireEvent.click(within(first).getByRole('button', { name: '엄마' }));
    fireEvent.click(within(second).getByRole('button', { name: '아이' }));
    fireEvent.click(screen.getByRole('button', { name: '시작하기' }));
    fireEvent.click(screen.getByRole('button', { name: '6×6 (18쌍)' }));
    fireEvent.click(screen.getByRole('button', { name: '시작' }));
    expect(cards()).toHaveLength(36);
    expect(cards()[0]).toHaveAccessibleName('1행 1열, 덮인 카드');
  });
});
