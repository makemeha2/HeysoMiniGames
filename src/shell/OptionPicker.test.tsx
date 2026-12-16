import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { OptionSpec } from '../core/types';
import { OptionPicker } from './OptionPicker';

const LEVEL: OptionSpec = {
  id: 'level',
  label: '난이도',
  default: 'easy',
  choices: [
    { value: 'easy', label: '쉬움' },
    { value: 'medium', label: '보통' },
  ],
};

describe('OptionPicker', () => {
  it('처음에는 기본 선택지가 눌려 있다', () => {
    render(<OptionPicker options={[LEVEL]} onStart={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByRole('button', { name: '쉬움' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '보통' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('다른 선택지를 누르고 시작하면 고른 값으로 onStart를 부른다', async () => {
    const user = userEvent.setup();
    const onStart = vi.fn();
    render(<OptionPicker options={[LEVEL]} onStart={onStart} onBack={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: '보통' }));
    expect(screen.getByRole('button', { name: '보통' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: '시작' }));
    expect(onStart).toHaveBeenCalledWith({ level: 'medium' });
  });

  it('두 사람의 색은 이름과 함께 나오고, 상대가 고른 색은 고를 수 없다', async () => {
    const user = userEvent.setup();
    const onStart = vi.fn();
    const choices = [
      { value: 'red', label: '빨강', color: '#FF0000' },
      { value: 'blue', label: '파랑', color: '#0000FF' },
      { value: 'green', label: '초록', color: '#00FF00' },
    ];
    const specs: OptionSpec[] = [
      { id: 'w0', label: '벽 색', default: 'red', choices, seat: 0, differsFrom: 'w1' },
      { id: 'w1', label: '벽 색', default: 'blue', choices, seat: 1, differsFrom: 'w0' },
    ];
    const players = [
      { id: 'a', name: '엄마', color: '#E5779F' },
      { id: 'b', name: '아이', color: '#7FB8D8' },
    ];
    render(<OptionPicker options={specs} players={players} onStart={onStart} onBack={vi.fn()} />);
    const mom = within(screen.getByRole('group', { name: '엄마 · 벽 색' }));
    const kid = within(screen.getByRole('group', { name: '아이 · 벽 색' }));
    expect(mom.getByRole('button', { name: '파랑' })).toBeDisabled();
    await user.click(mom.getByRole('button', { name: '초록' }));
    expect(kid.getByRole('button', { name: '초록' })).toBeDisabled();
    expect(kid.getByRole('button', { name: '빨강' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: '시작' }));
    expect(onStart).toHaveBeenCalledWith({ w0: 'green', w1: 'blue' });
  });

  it('뒤로 버튼은 onBack을 부른다', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(<OptionPicker options={[LEVEL]} onStart={vi.fn()} onBack={onBack} />);
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
