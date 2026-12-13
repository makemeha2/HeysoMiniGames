import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../core/AppDataContext';
import { defaultData, saveData } from '../core/storage';
import type { GameDefinition } from '../core/types';
import { StatsPage } from './StatsPage';

vi.mock('../core/registry', () => ({
  getGames: () => [
    { id: 'gomoku', name: '오목' } as GameDefinition,
    {
      id: 'sudoku',
      name: '스도쿠',
      category: 'solo',
      options: [
        {
          id: 'level',
          label: '난이도',
          default: 'p4',
          choices: [
            { value: 'p4', label: '4×4 연습' },
            { value: 'easy', label: '9×9 쉬움' },
          ],
        },
      ],
    } as GameDefinition,
  ],
  getGame: () => undefined,
}));

describe('StatsPage', () => {
  it("StatsPage: 기록이 없으면 '아직 기록이 없어요'", () => {
    render(
      <AppDataProvider>
        <StatsPage onHome={() => {}} />
      </AppDataProvider>,
    );
    expect(screen.getByText('아직 기록이 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('게임별 표에 프로필의 승·패·무를 보이고, 등록되지 않은 게임과 없는 프로필은 건너뛴다', () => {
    const d = defaultData();
    const [a, b] = d.profiles;
    d.stats = {
      gomoku: { [a.id]: { win: 3, loss: 1, draw: 2 }, [b.id]: { win: 1, loss: 3, draw: 2 }, ghost: { win: 9, loss: 9, draw: 9 } },
      unknown: { [a.id]: { win: 5, loss: 5, draw: 5 } },
    };
    saveData(d);
    render(
      <AppDataProvider>
        <StatsPage onHome={() => {}} />
      </AppDataProvider>,
    );
    const table = screen.getByRole('table');
    expect(screen.getByRole('heading', { name: '오목' })).toBeInTheDocument();
    expect(screen.getAllByRole('table')).toHaveLength(1);
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(within(rows[1]).getAllByRole('cell').map((c) => c.textContent)).toEqual(['3', '1', '2']);
    expect(rows[1]).toHaveTextContent(a.name);
  });

  it('퍼즐 게임은 프로필 × 난이도 표에 최고 기록과 판수를 보인다', () => {
    const d = defaultData();
    const [a, b] = d.profiles;
    d.puzzleStats = {
      sudoku: { [a.id]: { easy: { solved: 5, bestMs: 192000 } }, [b.id]: { p4: { solved: 2, bestMs: null } } },
    };
    saveData(d);
    render(
      <AppDataProvider>
        <StatsPage onHome={() => {}} />
      </AppDataProvider>,
    );
    expect(screen.queryByText('아직 기록이 없어요')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '스도쿠' })).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['이름', '4×4 연습', '9×9 쉬움']);
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent(a.name);
    expect(within(rows[1]).getAllByRole('cell').map((c) => c.textContent)).toEqual(['–', '3:12 · 5판']);
    expect(rows[2]).toHaveTextContent(b.name);
    expect(within(rows[2]).getAllByRole('cell').map((c) => c.textContent)).toEqual(['2판', '–']);
  });

  it('기록이 없는 사람은 퍼즐 표에서 행을 그리지 않는다', () => {
    const d = defaultData();
    d.puzzleStats = { sudoku: { [d.profiles[0].id]: { p4: { solved: 1, bestMs: 60000 } } } };
    saveData(d);
    render(
      <AppDataProvider>
        <StatsPage onHome={() => {}} />
      </AppDataProvider>,
    );
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
  });
});
