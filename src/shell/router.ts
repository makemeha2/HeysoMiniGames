import { useCallback, useEffect, useState } from 'react';

export type Route =
  | { page: 'home' }
  | { page: 'game'; gameId: string }
  | { page: 'stats' }
  | { page: 'settings' };

// '#/game/gomoku' → 게임 화면, 모르는 값 → 홈
export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/');
  if (parts.length === 2 && parts[0] === 'game' && parts[1] !== '') {
    try {
      return { page: 'game', gameId: decodeURIComponent(parts[1]) };
    } catch {
      return { page: 'home' }; // '%' 같은 깨진 주소
    }
  }
  if (parts.length === 1 && (parts[0] === 'stats' || parts[0] === 'settings')) {
    return { page: parts[0] };
  }
  return { page: 'home' };
}

export function toHash(r: Route): string {
  switch (r.page) {
    case 'home':
      return '#/';
    case 'game':
      return `#/game/${encodeURIComponent(r.gameId)}`;
    default:
      return `#/${r.page}`;
  }
}

export function useRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  // 뒤로/앞으로 가기나 주소 직접 입력을 따라간다
  useEffect(() => {
    const onChange = () => {
      const next = parseHash(window.location.hash);
      // navigate가 이미 바꾼 화면이면 그대로 둔다(쓸데없는 다시 그리기 방지)
      setRoute((prev) => (toHash(prev) === toHash(next) ? prev : next));
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((r: Route) => {
    // hashchange는 비동기로 오므로 화면은 바로 바꾼다
    setRoute(r);
    window.location.hash = toHash(r);
  }, []);

  return [route, navigate];
}
