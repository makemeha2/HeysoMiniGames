import type { JSX } from 'react';
import { Piglet } from './Piglet';

const CELL = 44;

// 규칙 창의 예시 한 장면: 3×2칸 위에 돼지와 벽
function Scene({ x, label, pigX, wall, land }: { x: number; label: string; pigX: number; wall: boolean; land: boolean }) {
  return (
    <g transform={`translate(${x} 0)`}>
      {Array.from({ length: 6 }, (_, i) => (
        <rect
          key={i}
          x={(i % 3) * CELL}
          y={Math.floor(i / 3) * CELL}
          width={CELL}
          height={CELL}
          fill={land ? (i % 3 < 2 ? '#fbd0df' : '#dcbb9f') : '#e2f0cf'}
          stroke="#a9c78a"
        />
      ))}
      <svg x={pigX * CELL + 3} y={3} width={CELL - 6} height={CELL - 6}>
        <Piglet variant="pink" />
      </svg>
      {land && (
        <svg x={2 * CELL + 3} y={CELL + 3} width={CELL - 6} height={CELL - 6}>
          <Piglet variant="brown" />
        </svg>
      )}
      {wall && <rect x={2 * CELL - 4} y={1} width={8} height={CELL - 2} rx={3} fill="#E5484D" stroke="#fff" strokeWidth={1.5} />}
      {land && <rect x={2 * CELL - 4} y={CELL + 1} width={8} height={CELL - 2} rx={3} fill="#2F7FD6" stroke="#fff" strokeWidth={1.5} />}
      <text x={CELL * 1.5} y={CELL * 2 + 22} textAnchor="middle" fontSize={15} fill="#5a3e4b">
        {label}
      </text>
    </g>
  );
}

export function RulesPicture(): JSX.Element {
  return (
    <svg
      viewBox="-4 -4 456 126"
      width={456}
      height={126}
      style={{ maxWidth: '100%' }}
      role="img"
      aria-label="예시: 돼지가 한 칸 걸어가서 오른쪽에 벽을 세우고, 벽으로 땅이 나뉘면 끝나요"
    >
      <Scene x={0} label="① 걸어가요" pigX={0} wall={false} land={false} />
      <path d={`M${CELL * 0.95} 8 q ${CELL * 0.4} -12 ${CELL * 0.75} 2`} fill="none" stroke="#e5779f" strokeWidth={4} strokeLinecap="round" />
      <Scene x={158} label="② 벽을 세워요" pigX={1} wall land={false} />
      <Scene x={316} label="③ 나뉘면 끝!" pigX={1} wall land />
    </svg>
  );
}
