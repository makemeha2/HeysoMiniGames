import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CREDITS } from './credits';
import { CreditsSection } from './CreditsSection';

describe('CreditsSection', () => {
  it('체스 엔진의 만든 사람, 라이선스, 전문과 소스 링크를 보여 준다', () => {
    render(<CreditsSection />);
    const item = screen.getByText('Stockfish.js 19').closest('li')!;
    expect(item).toHaveTextContent('Chess.com, LLC');
    expect(item).toHaveTextContent('GPL v3');
    expect(within(item).getByRole('link', { name: 'Stockfish.js 19 라이선스 전문' })).toHaveAttribute(
      'href',
      '/licenses/stockfish.js.txt',
    );
    // 배포한 엔진과 같은 버전의 소스여야 한다
    expect(within(item).getByRole('link', { name: 'Stockfish.js 19 소스' })).toHaveAttribute(
      'href',
      'https://github.com/nmrugg/stockfish.js/tree/v19.0.2',
    );
  });

  it('쓰인 것마다 이름이 보이고 모든 링크는 새 창으로 연다', () => {
    render(<CreditsSection />);
    for (const c of CREDITS) expect(screen.getByText(c.name)).toBeInTheDocument();
    for (const a of screen.getAllByRole('link')) {
      expect(a).toHaveAttribute('target', '_blank');
      expect(a).toHaveAttribute('rel', 'noreferrer');
    }
  });

  it('라이선스 전문 파일이 실제로 앱에 들어 있다', () => {
    const shipped = Object.keys(import.meta.glob('/public/licenses/*.txt'));
    const files = CREDITS.flatMap((c) => (c.licenseFile ? [c.licenseFile] : []));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(shipped).toContain(`/public/licenses/${f}`);
  });
});
