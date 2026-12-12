import type { JSX } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Mascot } from '../art/Mascot';
import './UpdatePrompt.css';

// 새 버전이 준비되면 알려만 준다. 아이가 누르기 전에는 절대 새로고침하지 않는다.
export function UpdatePrompt(): JSX.Element | null {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div className="update-prompt" role="status">
      <Mascot expression="joy" size={56} />
      <p className="update-prompt__text">새 게임이 추가됐어요! 지금 새로고침할까요?</p>
      <div className="update-prompt__actions">
        <button type="button" className="update-prompt__button update-prompt__button--primary" onClick={() => void updateServiceWorker(true)}>
          새로고침
        </button>
        <button type="button" className="update-prompt__button" onClick={() => setNeedRefresh(false)}>
          나중에
        </button>
      </div>
    </div>
  );
}
