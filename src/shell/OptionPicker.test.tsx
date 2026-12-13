import { render, screen } from '@testing-library/react';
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

  it('뒤로 버튼은 onBack을 부른다', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(<OptionPicker options={[LEVEL]} onStart={vi.fn()} onBack={onBack} />);
    await user.click(screen.getByRole('button', { name: '뒤로' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
