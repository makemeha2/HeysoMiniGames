import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UpdatePrompt } from './UpdatePrompt';

const pwa = vi.hoisted(() => ({
  needRefresh: false,
  setNeedRefresh: vi.fn(),
  updateServiceWorker: vi.fn(),
}));

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [pwa.needRefresh, pwa.setNeedRefresh],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: pwa.updateServiceWorker,
  }),
}));

describe('UpdatePrompt', () => {
  beforeEach(() => {
    pwa.needRefresh = false;
    pwa.setNeedRefresh.mockReset();
    pwa.updateServiceWorker.mockReset();
  });

  it('needRefresh=false면 아무것도 표시 안 함', () => {
    const { container } = render(<UpdatePrompt />);
    expect(container).toBeEmptyDOMElement();
  });

  it('needRefresh=true면 안내 표시, updateServiceWorker는 "새로고침" 클릭 전까지 호출되지 않음', async () => {
    pwa.needRefresh = true;
    render(<UpdatePrompt />);
    expect(screen.getByText('새 게임이 추가됐어요! 지금 새로고침할까요?')).toBeInTheDocument();
    expect(pwa.updateServiceWorker).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: '새로고침' }));
    expect(pwa.updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('"나중에" 클릭 시 안내 닫힘', async () => {
    pwa.needRefresh = true;
    render(<UpdatePrompt />);
    await userEvent.click(screen.getByRole('button', { name: '나중에' }));
    expect(pwa.setNeedRefresh).toHaveBeenCalledWith(false);
    expect(pwa.updateServiceWorker).not.toHaveBeenCalled();
  });
});
