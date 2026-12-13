import { useId, type JSX } from 'react';
import { Mascot } from '../art/Mascot';
import { formatElapsed } from '../core/time';
import type { PuzzleResult as PuzzleResultData } from '../core/usePuzzleGame';
import { FrameIcon } from './FrameIcon';

/**
 * 판 위에 뜨는 퍼즐 결과 화면: 걸린 시간, 새 최고 기록, 힌트 안내, 다음에 할 일 버튼.
 * 최고 기록을 재는 난이도에서 힌트를 썼으면 기록에 안 들어간다고 알려 준다.
 */
export function PuzzleResult({
  result,
  hintUsed,
  onAgain,
  onSetup,
  onHome,
}: {
  result: PuzzleResultData;
  hintUsed: boolean;
  onAgain: () => void;
  onSetup: () => void;
  onHome: () => void;
}): JSX.Element {
  const titleId = useId();

  return (
    <div className="frame-result">
      <section className="frame-result__card" role="dialog" aria-labelledby={titleId}>
        <Mascot expression="joy" message="다 풀었어요!" size={110} />
        <h2 id={titleId} className="frame-result__title">
          {`걸린 시간 ${formatElapsed(result.elapsedMs)}`}
        </h2>
        {result.isNewBest && <p className="frame-result__note frame-result__note--best">새 최고 기록!</p>}
        {result.bestTime && hintUsed && (
          <p className="frame-result__note">힌트를 써서 최고 기록에는 들어가지 않아요</p>
        )}
        <div className="frame-result__actions">
          <button type="button" className="frame-btn frame-btn--primary frame-btn--big" autoFocus onClick={onAgain}>
            <FrameIcon name="restart" size={26} />
            <span>한 판 더</span>
          </button>
          <button type="button" className="frame-btn frame-btn--big" onClick={onSetup}>
            <FrameIcon name="rules" size={26} />
            <span>다른 난이도</span>
          </button>
          <button type="button" className="frame-btn frame-btn--big" onClick={onHome}>
            <FrameIcon name="home" size={26} />
            <span>홈으로</span>
          </button>
        </div>
      </section>
    </div>
  );
}
