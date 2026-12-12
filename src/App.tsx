import { useCallback } from 'react';
import { Mascot } from './art/Mascot';
import { AppDataProvider } from './core/AppDataContext';
import { GamePage } from './shell/GamePage';
import { HomePage } from './shell/HomePage';
import { useRoute } from './shell/router';

// 기록·설정 화면이 생기기 전까지 보여 주는 자리
function ComingSoon({ onHome }: { onHome: () => void }) {
  return (
    <div className="page coming-soon">
      <Mascot expression="thinking" message="준비 중이에요" size={120} />
      <button type="button" className="btn btn--primary" onClick={onHome}>
        홈으로
      </button>
    </div>
  );
}

function Shell() {
  const [route, navigate] = useRoute();
  const goHome = useCallback(() => navigate({ page: 'home' }), [navigate]);

  switch (route.page) {
    case 'game':
      return <GamePage key={route.gameId} gameId={route.gameId} onExit={goHome} />;
    case 'stats':
    case 'settings':
      return <ComingSoon onHome={goHome} />;
    default:
      return <HomePage onNavigate={navigate} />;
  }
}

export default function App() {
  return (
    <AppDataProvider>
      <Shell />
    </AppDataProvider>
  );
}
