import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Mascot } from './Mascot';
import { MASCOT_NAME } from './mascotName';
import { PigFace } from './PigFace';

describe('PigFace', () => {
  it('PigFace는 variant와 expression을 data 속성으로 노출한다', () => {
    const { container } = render(<PigFace variant="black" expression="joy" size={40} />);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('data-variant', 'black');
    expect(svg).toHaveAttribute('data-expression', 'joy');
  });

  it('PigFace title이 접근성 이름이 된다', () => {
    render(<PigFace variant="pink" size={40} title="핑크 돼지" />);
    expect(screen.getByTitle('핑크 돼지')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '핑크 돼지' })).toBeInTheDocument();
  });

  it('title이 없으면 변형에 맞는 기본 이름을 쓴다', () => {
    render(<PigFace variant="black" size={24} />);
    expect(screen.getByRole('img', { name: '검은 돼지' })).toBeInTheDocument();
  });
});

describe('Mascot', () => {
  it('핑크 돼지와 말풍선 메시지를 보여 준다', () => {
    render(<Mascot expression="joy" message="네 차례야!" />);
    const pig = screen.getByRole('img', { name: MASCOT_NAME });
    expect(pig).toHaveAttribute('data-variant', 'pink');
    expect(pig).toHaveAttribute('data-expression', 'joy');
    expect(screen.getByText('네 차례야!')).toBeInTheDocument();
  });

  it('메시지가 없으면 말풍선을 그리지 않는다', () => {
    const { container } = render(<Mascot expression="normal" />);
    expect(container.querySelector('.mascot__bubble')).toBeNull();
  });
});
