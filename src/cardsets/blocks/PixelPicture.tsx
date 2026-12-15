import type { ComponentType } from 'react';
import { GRID, parsePixels } from './pixels';

/** 픽셀 그림 글을 SVG 컴포넌트로 만든다. 이름은 카드 버튼의 라벨이 알려 주므로 그림은 읽지 않게 한다. */
export function pixelPicture(art: string): ComponentType {
  const layers = parsePixels(art);
  return function PixelPicture() {
    return (
      <svg viewBox={`0 0 ${GRID} ${GRID}`} width="100%" height="100%" shapeRendering="crispEdges" aria-hidden="true">
        {layers.map(({ color, d }, i) => (
          <path key={i} fill={color} d={d} />
        ))}
      </svg>
    );
  };
}
