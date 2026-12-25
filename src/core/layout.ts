import { useSyncExternalStore } from 'react';

/**
 * 화면 배치.
 * - desktop: 마우스로 쓰는 넓은 화면
 * - stack: 세로 화면. 위에서 아래로 쌓는다
 * - side: 가로로 든 폰·태블릿. 왼쪽에 판, 오른쪽에 나머지
 */
export interface Layout {
  mode: 'desktop' | 'stack' | 'side';
  phone: boolean; // 짧은 변이 폰만 한 화면
}

const TOUCH_WIDTH = 1100; // 이보다 좁으면 마우스를 쓰더라도 데스크톱 배치가 들어가지 않는다
const PHONE_SIDE = 600;

const DESKTOP: Layout = { mode: 'desktop', phone: false };

export function layoutOf(width: number, height: number, coarse: boolean): Layout {
  if (!coarse && width > TOUCH_WIDTH) return DESKTOP;
  return { mode: height >= width ? 'stack' : 'side', phone: Math.min(width, height) < PHONE_SIDE };
}

let current: Layout | null = null;

function measure(): Layout {
  if (typeof window.matchMedia !== 'function') return DESKTOP; // 테스트 환경
  // innerWidth는 내용이 넘치면 폰에서 함께 커지므로 쓰지 않는다
  const { clientWidth, clientHeight } = document.documentElement;
  return layoutOf(clientWidth, clientHeight, window.matchMedia('(pointer: coarse)').matches);
}

// 값이 그대로면 같은 객체를 돌려준다. CSS는 <html>의 data-layout, data-phone만 보고 배치를 바꾼다.
function read(): Layout {
  const next = measure();
  if (current && current.mode === next.mode && current.phone === next.phone) return current;
  current = next;
  const root = document.documentElement;
  if (next.mode === 'desktop') delete root.dataset.layout;
  else root.dataset.layout = next.mode;
  root.toggleAttribute('data-phone', next.phone);
  return next;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
}

export function useLayout(): Layout {
  return useSyncExternalStore(subscribe, read);
}
