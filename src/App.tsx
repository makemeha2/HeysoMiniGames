import { useCallback } from 'react';
import { AppDataProvider } from './core/AppDataContext';
import { useLayout } from './core/layout';
import { ErrorBoundary } from './shell/ErrorBoundary';
import { GamePage } from './shell/GamePage';
import { HomePage } from './shell/HomePage';
import { SettingsPage } from './shell/SettingsPage';
import { StatsPage } from './shell/StatsPage';
import { UpdatePrompt } from './shell/UpdatePrompt';
import { useRoute } from './shell/router';

function Shell() {
  const [route, navigate] = useRoute();
  const goHome = useCallback(() => navigate({ page: 'home' }), [navigate]);

  switch (route.page) {
    case 'game':
      return <GamePage key={route.gameId} gameId={route.gameId} onExit={goHome} />;
    case 'stats':
      return <StatsPage onHome={goHome} />;
    case 'settings':
      return <SettingsPage onHome={goHome} />;
    default:
      return <HomePage onNavigate={navigate} />;
  }
}

export default function App() {
  useLayout(); // 모든 화면의 CSS가 보는 data-layout을 <html>에 적어 둔다
  return (
    <ErrorBoundary>
      <AppDataProvider>
        <UpdatePrompt />
        <Shell />
      </AppDataProvider>
    </ErrorBoundary>
  );
}
