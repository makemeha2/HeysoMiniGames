import type { JSX } from 'react';

// 규칙 창의 예시: 한 줄에서 검은 돼지가 오른쪽 끝에 놓으면 사이의 핑크 돼지 둘이 뒤집힌다.
const R = 15;
const STEP = 38;
const COLORS = { B: { fill: '#3B3036', rim: '#241C21', snout: '#5A4A52' }, P: { fill: '#F7A8C4', rim: '#E5779F', snout: '#E5779F' } };

function Row({ y, discs, label }: { y: number; discs: string; label: string }): JSX.Element {
  return (
    <g transform={`translate(0 ${y})`}>
      <text x={0} y={0} dominantBaseline="central" fontSize={15} fill="#5a3e4b">
        {label}
      </text>
      {[...discs].map((d, i) => {
        const cx = 62 + i * STEP;
        if (d === '.') {
          return <rect key={i} x={cx - R} y={-R} width={R * 2} height={R * 2} rx={6} fill="none" stroke="#5a8f63" strokeDasharray="4 3" />;
        }
        const c = COLORS[d as 'B' | 'P'];
        return (
          <g key={i}>
            <circle cx={cx} cy={0} r={R} fill={c.fill} stroke={c.rim} strokeWidth={3} />
            <ellipse cx={cx} cy={3} rx={6} ry={4.5} fill={c.snout} />
          </g>
        );
      })}
    </g>
  );
}

export function RulesPicture(): JSX.Element {
  return (
    <svg
      className="reversi-rules-picture"
      viewBox="0 0 230 130"
      width={260}
      height={147}
      role="img"
      aria-label="예시: 검은 돼지, 핑크 돼지, 핑크 돼지, 빈칸 줄에서 검은 돼지가 빈칸에 놓으면 가운데 핑크 돼지 둘이 검은 돼지로 뒤집혀요"
    >
      <rect width={230} height={130} rx={12} fill="#cdebd2" />
      <g transform="translate(12 0)">
        <Row y={32} discs="BPP." label="놓기 전" />
        <path d="M138 52 v20" stroke="#e5779f" strokeWidth={4} strokeLinecap="round" />
        <path d="M130 66 l8 9 l8 -9" fill="none" stroke="#e5779f" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        <Row y={98} discs="BBBB" label="놓은 뒤" />
      </g>
    </svg>
  );
}
