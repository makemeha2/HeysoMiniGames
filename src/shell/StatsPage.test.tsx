import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../core/AppDataContext';
import { defaultData, saveData } from '../core/storage';
import type { GameDefinition } from '../core/types';
import { StatsPage } from './StatsPage';

vi.mock('../core/registry', () => ({
  getGames: () => [{ id: 'gomoku', name: '오목' } as GameDefinition],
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
});
