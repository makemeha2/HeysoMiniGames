import type { JSX } from 'react';
import { PigFace, type PigVariant } from '../../art/PigFace';

// 규칙 창의 예시: 놓을 때는 모두 하늘 돼지, 승부가 나면 제 색으로 돌아온다.
const PIG = 30;
const STEP = 34;
const COLORS: PigVariant[] = ['pink', 'black', 'black', 'black', 'black', 'black', 'pink'];

function Row({ y, label, pigs, joy }: { y: number; label: string; pigs: PigVariant[]; joy?: boolean }): JSX.Element {
  return (
    <g transform={`translate(0 ${y})`}>
      <text x={0} y={PIG / 2} dominantBaseline="central" fontSize={15} fill="#5a3e4b">
        {label}
      </text>
      {pigs.map((variant, i) => (
        <g key={i} transform={`translate(${72 + i * STEP} 0)`}>
          <PigFace variant={variant} expression={joy && variant === 'black' ? 'joy' : 'normal'} size={PIG} />
        </g>
      ))}
    </g>
  );
}

export function RulesPicture(): JSX.Element {
  return (
    <svg
      viewBox="0 0 330 130"
      width={373}
      height={147}
      role="img"
      aria-label="예시: 놓는 동안에는 일곱 마리가 모두 하늘 돼지예요. 승부가 나면 가운데 다섯 마리가 검은 돼지, 양 끝이 핑크 돼지로 드러나요"
    >
      <rect width={330} height={130} rx={12} fill="#f3d9a4" />
      <g transform="translate(12 0)">
        <Row y={14} label="놓는 동안" pigs={COLORS.map(() => 'sky')} />
        <path
          d="M189 53 v18 M181 65 l8 9 l8 -9"
          fill="none"
          stroke="#e5779f"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Row y={84} label="승부가 나면" pigs={COLORS} joy />
      </g>
    </svg>
  );
}
