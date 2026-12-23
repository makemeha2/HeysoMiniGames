import type { JSX } from 'react';
import { FrameIcon, type FrameIconName } from '../../shell/FrameIcon';
import type { Replay } from './useReplay';

/** 판 아래의 복기 버튼 줄 */
export function ReplayBar({ replay, last }: { replay: Replay; last: number }): JSX.Element {
  const at = replay.at ?? 0;
  // 누를 수 없는 버튼도 초점은 잃지 않게 disabled 대신 aria-disabled를 쓴다
  const step = (label: string, icon: FrameIconName, to: number, off: boolean, first = false) => (
    <button
      type="button"
      className="frame-btn"
      aria-disabled={off ? 'true' : undefined}
      autoFocus={first}
      onClick={() => {
        if (!off) replay.go(to);
      }}
    >
      <FrameIcon name={icon} />
      <span>{label}</span>
    </button>
  );
  return (
    <div className="chess-replay" role="group" aria-label="복기">
      {step('처음', 'first', 0, at === 0)}
      {step('이전', 'prev', at - 1, at === 0)}
      <span className="chess-replay__count">
        {at} / {last}수
      </span>
      {step('다음', 'next', at + 1, at === last, true)}
      {step('끝', 'last', last, at === last)}
      <button type="button" className="frame-btn" onClick={replay.toggle}>
        <FrameIcon name={replay.playing ? 'pause' : 'play'} />
        <span>{replay.playing ? '멈추기' : '자동 재생'}</span>
      </button>
    </div>
  );
}
