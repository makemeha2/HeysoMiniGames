import type { JSX } from 'react';
import { cardSets } from '../../cardsets/registry';
import { PigSnout } from './Board';

// 규칙 창의 예시: 덮인 카드 두 장을 뒤집었더니 같은 그림
export function RulesPicture(): JSX.Element {
  const { background, Picture } = cardSets[0].cards[6];
  const front = (
    <span className="memory-rules-picture__card" style={{ background }}>
      <Picture />
    </span>
  );
  const back = (
    <span className="memory-rules-picture__card" style={{ background: 'var(--pink)' }}>
      <PigSnout />
    </span>
  );
  return (
    <div className="memory-rules-picture" role="img" aria-label="예시: 덮인 카드 두 장을 뒤집어 같은 그림이 나오면 짝이에요">
      {back}
      {back}
      <span>→</span>
      {front}
      {front}
      <span>짝!</span>
    </div>
  );
}
