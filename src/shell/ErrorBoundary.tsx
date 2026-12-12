import { Component, type ReactNode } from 'react';
import { Mascot } from '../art/Mascot';
import { STORAGE_KEY, parseData, saveData } from '../core/storage';
import { parseHash, toHash } from './router';

// 게임 화면에서 문제가 났으면 그 게임의 저장된 판을 지운다(깨진 판이 다시 열리지 않게).
// 기록 파일 자체가 깨져 있으면 건드리지 않는다: 앱이 다시 열릴 때 스스로 백업하고 처음 상태로 연다.
function dropCurrentGameSave(): void {
  const route = parseHash(window.location.hash);
  if (route.page !== 'game') return;
  const { data, wasInvalid } = parseData(localStorage.getItem(STORAGE_KEY));
  if (wasInvalid || !(route.gameId in data.saves)) return;
  const saves = { ...data.saves };
  delete saves[route.gameId];
  saveData({ ...data, saves });
}

/** 화면 어디선가 오류가 나면 흰 화면 대신 돼지 안내 화면을 보여준다. */
export class ErrorBoundary extends Component<
  { children: ReactNode; onReload?: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  private reload(): void {
    (this.props.onReload ?? (() => window.location.reload()))();
  }

  private restart = (): void => {
    dropCurrentGameSave();
    window.location.hash = toHash({ page: 'home' });
    this.reload();
  };

  private restartKeepingAll = (): void => {
    this.reload();
  };

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="page error-page">
        <Mascot expression="surprised" message="앗, 문제가 생겼어요!" size={140} />
        <div className="actions">
          <button type="button" className="btn btn--primary" onClick={this.restart}>
            다시 시작
          </button>
          <button type="button" className="btn btn--soft" onClick={this.restartKeepingAll}>
            기록 지키며 다시 시작
          </button>
        </div>
      </div>
    );
  }
}
