import type { JSX } from 'react';

export type PigletVariant = 'pink' | 'brown';

const COLORS: Record<PigletVariant, Record<'body' | 'far' | 'line' | 'ear' | 'snout' | 'nostril' | 'hoof' | 'cheek', string>> = {
  pink: {
    body: '#F9B4CC',
    far: '#EE97B7',
    line: '#D97A9F',
    ear: '#E5779F',
    snout: '#EE8DB0',
    nostril: '#9E3F63',
    hoof: '#B9587F',
    cheek: '#FF7FA6',
  },
  brown: {
    body: '#B98156',
    far: '#9C6840',
    line: '#7A4D2E',
    ear: '#E0A58C',
    snout: '#E3B48F',
    nostril: '#6B4027',
    hoof: '#5A3620',
    cheek: '#F0907C',
  },
};

function Leg({ x, fill, line, hoof, order }: { x: number; fill: string; line: string; hoof: string; order: 'a' | 'b' }) {
  return (
    <g className={`piglet__leg piglet__leg--${order}`} style={{ transformOrigin: `${x + 8}px 74px` }}>
      <rect x={x} y={68} width={16} height={21.5} rx={7} fill={fill} stroke={line} strokeWidth={2.4} />
      <path d={`M${x + 1.2} 84 h13.6 a5.8 4.6 0 0 1 -5.8 4.3 h-2 a5.8 4.6 0 0 1 -5.8 -4.3 Z`} fill={hoof} />
    </g>
  );
}

/** 네 발로 걷는 아기돼지(오른쪽을 본 옆모습). 걷는 움직임은 CSS가 다리(piglet__leg)에 준다. 장식이라 이름은 없다. */
export function Piglet({ variant }: { variant: PigletVariant }): JSX.Element {
  const c = COLORS[variant];
  return (
    <svg className="piglet" viewBox="0 0 100 100" aria-hidden="true" data-variant={variant}>
      <ellipse cx={49} cy={90} rx={36} ry={4.5} fill="#5a3e4b" opacity={0.16} />
      {/* 먼 쪽 다리 */}
      <Leg x={27} fill={c.far} line={c.line} hoof={c.hoof} order="b" />
      <Leg x={56} fill={c.far} line={c.line} hoof={c.hoof} order="a" />
      {/* 돌돌 말린 꼬리 */}
      <path
        d="M16 55 C8 55 6 47 11 45 C15.5 43.5 17 49.5 12.5 50.5 C7 51.5 4 45 6 40"
        fill="none"
        stroke={c.line}
        strokeWidth={3.4}
        strokeLinecap="round"
      />
      {/* 통통한 몸 */}
      <ellipse cx={44} cy={60} rx={31} ry={22.5} fill={c.body} stroke={c.line} strokeWidth={2.6} />
      <ellipse cx={37} cy={48} rx={13} ry={5} fill="#FFFFFF" opacity={0.22} />
      {/* 가까운 쪽 다리 */}
      <Leg x={16} fill={c.body} line={c.line} hoof={c.hoof} order="a" />
      <Leg x={44} fill={c.body} line={c.line} hoof={c.hoof} order="b" />
      {/* 큰 머리 */}
      <g className="piglet__head">
        {/* 짧고 끝이 둥근 귀: 머리 뒤에 그려 윗부분만 쏙 나온다 */}
        <path d="M76 23 C79 18.5 85 15.8 88.5 17.2 C92 18.8 92 26 89.5 33 Z" fill={c.body} stroke={c.line} strokeWidth={2.4} strokeLinejoin="round" />
        <path d="M81 23.5 C83 21 86 19.8 87.5 20.6 C89 21.6 89 25 88 28.5 Z" fill={c.ear} />
        <path d="M48.5 35 C45 28 45 19.5 49 17.6 C53 16 60.5 18.5 65 23 Z" fill={c.body} stroke={c.line} strokeWidth={2.4} strokeLinejoin="round" />
        <path d="M50 30 C48.3 26 48.3 22.2 50.4 21.2 C52.6 20.4 56.5 21.8 59 24 Z" fill={c.ear} />
        <circle cx={70} cy={43} r={23.5} fill={c.body} stroke={c.line} strokeWidth={2.6} />
        <ellipse cx={63} cy={52} rx={5} ry={3.6} fill={c.cheek} opacity={0.7} />
        <ellipse cx={82.5} cy={49} rx={10.5} ry={8.2} fill={c.snout} stroke={c.line} strokeWidth={2.2} />
        <ellipse cx={79.5} cy={49} rx={1.9} ry={2.6} fill={c.nostril} />
        <ellipse cx={86.5} cy={49} rx={1.9} ry={2.6} fill={c.nostril} />
        <ellipse cx={67.5} cy={40} rx={3.1} ry={3.7} fill="#3E2833" />
        <ellipse cx={84} cy={36.5} rx={2.7} ry={3.3} fill="#3E2833" />
        <circle cx={68.6} cy={38.5} r={1.1} fill="#FFFFFF" />
        <circle cx={84.9} cy={35.2} r={1} fill="#FFFFFF" />
        <path d="M73.5 59.5 Q78 63 82.5 60" fill="none" stroke={c.nostril} strokeWidth={2.3} strokeLinecap="round" />
      </g>
    </svg>
  );
}
