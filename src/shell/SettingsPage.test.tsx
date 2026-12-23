import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../core/AppDataContext';
import { defaultData, exportData, STORAGE_KEY, saveData } from '../core/storage';
import { SettingsPage } from './SettingsPage';

vi.mock('../core/registry', () => ({ getGames: () => [], getGame: () => undefined }));

function renderPage() {
  return render(
    <AppDataProvider>
      <SettingsPage onHome={() => {}} />
    </AppDataProvider>,
  );
}
const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
const file = (text: string) => new File([text], 'x.json', { type: 'application/json' });

describe('SettingsPage', () => {
  it('맨 아래에 이 앱에 쓰인 것들 칸이 있다', () => {
    renderPage();
    const headings = screen.getAllByRole('heading', { level: 2 });
    expect(headings.at(-1)).toHaveTextContent('이 앱에 쓰인 것들');
  });

  it('효과음 끄기 토글이 settings.sound를 false로 저장', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('checkbox', { name: /효과음/ }));
    expect(saved().settings.sound).toBe(false);
  });

  it('시간 보이기·실수 표시 스위치를 끄면 settings에 false로 저장', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('checkbox', { name: /시간 보이기/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: /실수 표시/ }));
    expect(saved().settings.showTimer).toBe(false);
    expect(saved().settings.showMistakes).toBe(false);
  });

  it('볼륨을 바꾸면 저장한다', () => {
    renderPage();
    fireEvent.change(screen.getByRole('slider', { name: '볼륨' }), { target: { value: '0.3' } });
    expect(saved().settings.volume).toBe(0.3);
  });

  it('프로필 추가 후 목록에 표시', async () => {
    renderPage();
    await userEvent.type(screen.getByLabelText('새 플레이어 이름'), '하늘이');
    await userEvent.click(screen.getByRole('button', { name: '추가' }));
    expect(screen.getByDisplayValue('하늘이')).toBeInTheDocument();
    expect(saved().profiles).toHaveLength(3);
  });

  it('빈 이름은 글자로 안내하고 저장하지 않는다', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: '추가' }));
    expect(screen.getByRole('alert')).toHaveTextContent('이름을 입력해 주세요');
  });

  it('2명뿐일 때는 지울 수 없다고 안내한다', async () => {
    renderPage();
    await userEvent.click(screen.getAllByRole('button', { name: '지우기' })[0]);
    expect(screen.getByRole('alert')).toHaveTextContent('플레이어는 최소 2명이 있어야 해요');
  });

  it('삭제는 확인 창을 거친다', async () => {
    const d = defaultData();
    d.profiles.push({ id: 'p3', name: '셋째', color: '#7FB8D8' });
    saveData(d);
    renderPage();
    await userEvent.click(screen.getAllByRole('button', { name: '지우기' })[2]);
    expect(screen.getByText('셋째을(를) 지울까요? 이 사람의 기록과 저장된 판도 함께 지워져요.')).toBeInTheDocument();
    expect(saved().profiles).toHaveLength(3);
    await userEvent.click(screen.getByRole('button', { name: '지울게요' }));
    expect(saved().profiles).toHaveLength(2);
  });

  it('잘못된 파일을 가져오면 안내를 보이고 데이터는 그대로', async () => {
    saveData(defaultData());
    const before = localStorage.getItem(STORAGE_KEY);
    renderPage();
    await userEvent.upload(screen.getByLabelText('기록 파일 고르기'), file('이건 json이 아니에요'));
    expect(await screen.findByText('올바른 기록 파일이 아니에요')).toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before);
  });

  it('올바른 파일은 확인 후에 덮어쓴다', async () => {
    const incoming = defaultData();
    incoming.profiles[0].name = '가져온이';
    renderPage();
    await userEvent.upload(screen.getByLabelText('기록 파일 고르기'), file(exportData(incoming)));
    expect(await screen.findByText('지금 기록을 이 파일로 바꿀까요?')).toBeInTheDocument();
    expect(saved()?.profiles?.[0]?.name).not.toBe('가져온이');
    await userEvent.click(screen.getByRole('button', { name: '바꿀게요' }));
    expect(saved().profiles[0].name).toBe('가져온이');
  });

  it('내보내기는 오늘 날짜 이름의 파일을 내려받고 주소를 거둔다', async () => {
    const create = vi.fn(() => 'blob:fake');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    let name = '';
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download;
    });
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: '기록 내보내기' }));
    const t = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    expect(name).toBe(`heyso-기록-${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}.json`);
    expect(revoke).toHaveBeenCalledWith('blob:fake');
    click.mockRestore();
  });
});
