import { useId, type JSX, type ReactNode } from 'react';
import { Mascot } from '../art/Mascot';
import type { Outcome, PlayerIndex, Profile } from '../core/types';
import { FrameIcon } from './FrameIcon';

/**
 * 판 위에 뜨는 결과 화면. 이긴 사람만 축하하고, 진 쪽에는 아무 말도 하지 않는다.
 * 컴퓨터(computer 자리)가 이겼으면 보는 사람은 진 사람뿐이므로 응원한다.
 * '판 보기'(onPeek)는 카드를 잠깐 치워 끝난 판을 보게 한다.
 */
export function ResultOverlay({
  outcome,
  players,
  pieceFor,
  detail,
  computer,
  onAgain,
  onHome,
  onPeek,
  onSetup,
  onReplay,
}: {
  outcome: NonNullable<Outcome>;
  players: [Profile, Profile];
  pieceFor: (i: PlayerIndex) => ReactNode;
  detail?: string; // 왜 이런 결과인지 한 줄로
  computer?: PlayerIndex;
  onAgain: () => void;
  onHome: () => void;
  onPeek: () => void;
  onSetup?: () => void;
  onReplay?: () => void; // 처음부터 다시 보기
}): JSX.Element {
  const titleId = useId();
  const win = outcome.kind === 'win';

  const lostToComputer = win && outcome.winner === computer;
  const cheer = lostToComputer
    ? '잘 싸웠어요! 한 판 더 해 볼까요?'
    : win
      ? '축하해요!'
      : computer === undefined
        ? '둘 다 정말 잘했어요!'
        : '정말 잘했어요!';

  return (
    <div className="frame-result">
      <section className="frame-result__card" role="dialog" aria-labelledby={titleId}>
        <Mascot expression={lostToComputer ? 'normal' : 'joy'} message={cheer} size={110} />
        <h2 id={titleId} className="frame-result__title">
          {win && (
            <span className="frame-result__piece" aria-hidden="true">
              {pieceFor(outcome.winner)}
            </span>
          )}
          <span>{win ? `${players[outcome.winner].name} 승리!` : '비겼어요!'}</span>
        </h2>
        {detail && <p className="frame-result__detail">{detail}</p>}
        <div className="frame-result__actions">
          <button type="button" className="frame-btn frame-btn--primary frame-btn--big" autoFocus onClick={onAgain}>
            <FrameIcon name="restart" size={26} />
            <span>한 판 더</span>
          </button>
          {onReplay && (
            <button type="button" className="frame-btn frame-btn--big" onClick={onReplay}>
              <FrameIcon name="undo" size={26} />
              <span>복기하기</span>
            </button>
          )}
          {onSetup && (
            <button type="button" className="frame-btn frame-btn--big" onClick={onSetup}>
              <FrameIcon name="star" size={26} />
              <span>판 고르기</span>
            </button>
          )}
          <button type="button" className="frame-btn frame-btn--big" onClick={onHome}>
            <FrameIcon name="home" size={26} />
            <span>홈으로</span>
          </button>
          <button type="button" className="frame-btn frame-btn--big" onClick={onPeek}>
            <FrameIcon name="eye" size={26} />
            <span>판 보기</span>
          </button>
        </div>
      </section>
    </div>
  );
}
