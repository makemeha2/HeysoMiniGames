import type { CSSProperties, JSX } from 'react';
import { PigFace, type PigExpression } from '../../art/PigFace';
import type { PlayerIndex } from '../../core/types';

/**
 * 앞면은 검은 돼지, 뒷면은 핑크 돼지인 원판. 색이 바뀌면 세로축으로 빙글 돈다(reversi.css).
 * 그림은 꾸밈이다: 이름은 칸 버튼의 라벨이 알려 준다.
 */
export function Disc({
  color,
  expression = 'normal',
  style,
}: {
  color: PlayerIndex;
  expression?: PigExpression;
  style?: CSSProperties;
}): JSX.Element {
  return (
    <span className="reversi-disc" data-color={color} style={style} aria-hidden="true">
      <span className="reversi-disc__flipper">
        <span className="reversi-disc__face reversi-disc__face--black">
          <PigFace variant="black" expression={color === 0 ? expression : 'normal'} size={40} />
        </span>
        <span className="reversi-disc__face reversi-disc__face--pink">
          <PigFace variant="pink" expression={color === 1 ? expression : 'normal'} size={40} />
        </span>
      </span>
    </span>
  );
}

/** 상단바·돌 수 띠·홈 아이콘에 쓰는 납작한 원판 하나(SVG). */
export function DiscIcon({ color, size }: { color: PlayerIndex; size: number }): JSX.Element {
  const bg = color === 0 ? '#3B3036' : '#F7A8C4';
  const rim = color === 0 ? '#241C21' : '#E5779F';
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <circle cx={50} cy={50} r={46} fill={bg} stroke={rim} strokeWidth={6} />
      <g transform="translate(14 16) scale(0.72)">
        <PigFace variant={color === 0 ? 'black' : 'pink'} size={100} />
      </g>
    </svg>
  );
}
