import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../core/AppDataContext';
import { PlayerPicker } from './PlayerPicker';

function renderPicker(count: 1 | 2) {
  const onStart = vi.fn();
  const onCancel = vi.fn();
  render(
    <AppDataProvider>
      <PlayerPicker count={count} onStart={onStart} onCancel={onCancel} />
    </AppDataProvider>,
  );
  return { onStart, onCancel };
}

describe('PlayerPicker', () => {
  it('PlayerPicker: 한 자리에 고른 프로필은 다른 자리에서 선택 불가(disabled)', async () => {
    const user = userEvent.setup();
    renderPicker(2);
    const black = screen.getByRole('group', { name: '흑(먼저)' });
    const white = screen.getByRole('group', { name: '백' });

    await user.click(within(black).getByRole('button', { name: '플레이어 1' }));

    expect(within(black).getByRole('button', { name: '플레이어 1' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(white).getByRole('button', { name: '플레이어 1' })).toBeDisabled();
    expect(within(white).getByRole('button', { name: '플레이어 2' })).toBeEnabled();
  });

  it('PlayerPicker: 두 자리를 다 골라야 시작 버튼 활성화', async () => {
    const user = userEvent.setup();
    const { onStart } = renderPicker(2);
    const start = screen.getByRole('button', { name: '시작하기' });
    const black = screen.getByRole('group', { name: '흑(먼저)' });
    const white = screen.getByRole('group', { name: '백' });

    expect(start).toBeDisabled();
    await user.click(within(white).getByRole('button', { name: '플레이어 1' }));
    expect(start).toBeDisabled();
    await user.click(within(black).getByRole('button', { name: '플레이어 2' }));
    expect(start).toBeEnabled();

    await user.click(start);
    expect(onStart).toHaveBeenCalledTimes(1);
    const players = onStart.mock.calls[0][0] as { name: string }[];
    // players[0]이 흑(먼저)
    expect(players.map((p) => p.name)).toEqual(['플레이어 2', '플레이어 1']);
  });

  it('이미 고른 프로필을 다시 누르면 그 자리가 비고, 다른 자리에서 고를 수 있게 된다', async () => {
    const user = userEvent.setup();
    renderPicker(2);
    const start = screen.getByRole('button', { name: '시작하기' });
    const black = screen.getByRole('group', { name: '흑(먼저)' });
    const white = screen.getByRole('group', { name: '백' });

    await user.click(within(black).getByRole('button', { name: '플레이어 1' }));
    await user.click(within(white).getByRole('button', { name: '플레이어 2' }));
    expect(start).toBeEnabled();

    await user.click(within(black).getByRole('button', { name: '플레이어 1' }));
    expect(within(black).getByRole('button', { name: '플레이어 1' })).toHaveAttribute('aria-pressed', 'false');
    expect(start).toBeDisabled();

    await user.click(within(white).getByRole('button', { name: '플레이어 2' }));
    expect(within(white).getByRole('button', { name: '플레이어 2' })).toHaveAttribute('aria-pressed', 'false');
    await user.click(within(white).getByRole('button', { name: '플레이어 1' }));
    expect(within(white).getByRole('button', { name: '플레이어 1' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('1인 게임은 "플레이어" 자리 하나만 있다', async () => {
    const user = userEvent.setup();
    const { onStart } = renderPicker(1);
    expect(screen.getAllByRole('group')).toHaveLength(1);
    const slot = screen.getByRole('group', { name: '플레이어' });
    await user.click(within(slot).getByRole('button', { name: '플레이어 2' }));
    await user.click(screen.getByRole('button', { name: '시작하기' }));
    expect((onStart.mock.calls[0][0] as { name: string }[]).map((p) => p.name)).toEqual(['플레이어 2']);
  });

  it('취소 버튼은 onCancel을 부른다', async () => {
    const user = userEvent.setup();
    const { onCancel } = renderPicker(2);
    await user.click(screen.getByRole('button', { name: '돌아가기' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
