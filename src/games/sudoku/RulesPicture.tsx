import type { JSX } from 'react';

// 규칙 창의 예시 판: 4×4, 2×2 상자. 첫 가로줄과 오른쪽 아래 상자를 칠해 "한 번씩"을 보여 준다.
const VALUES = '1234' + '3412' + '2143' + '4321';
const SHOWN = '1234' + '3002' + '0140' + '4021'; // 0은 빈칸으로 그린다
const CELL = 30;
const PAD = 4;
const SIDE = CELL * 4;

export function RulesPicture(): JSX.Element {
  return (
    <svg
      className="sudoku-rules-picture"
      viewBox={`0 0 ${SIDE + PAD * 2} ${SIDE + PAD * 2}`}
      width={200}
      height={200}
      role="img"
      aria-label="4×4 예시 판: 칠한 가로줄과 칠한 상자에 1부터 4까지가 한 번씩 들어 있어요"
    >
      <g transform={`translate(${PAD} ${PAD})`}>
        <rect width={SIDE} height={SIDE} rx={6} fill="#ffffff" />
        {/* 강조: 첫 가로줄(분홍), 오른쪽 아래 상자(하늘) */}
        <rect width={SIDE} height={CELL} fill="#f7a8c4" opacity={0.55} />
        <rect x={CELL * 2} y={CELL * 2} width={CELL * 2} height={CELL * 2} fill="#bfe3f5" />
        {[1, 2, 3].map((i) => (
          <g key={i} stroke="#5a3e4b" strokeWidth={i === 2 ? 3 : 1} opacity={i === 2 ? 1 : 0.5}>
            <line x1={i * CELL} y1={0} x2={i * CELL} y2={SIDE} />
            <line x1={0} y1={i * CELL} x2={SIDE} y2={i * CELL} />
          </g>
        ))}
        <rect width={SIDE} height={SIDE} rx={6} fill="none" stroke="#5a3e4b" strokeWidth={3} />
        {[...VALUES].map((v, cell) =>
          SHOWN[cell] === '0' ? null : (
            <text
              key={cell}
              x={(cell % 4) * CELL + CELL / 2}
              y={Math.floor(cell / 4) * CELL + CELL / 2}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={18}
              fill="#5a3e4b"
            >
              {v}
            </text>
          ),
        )}
      </g>
    </svg>
  );
}
