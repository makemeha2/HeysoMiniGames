import { useEffect, useLayoutEffect, useRef } from 'react';

// 눌린 키를 'ctrl+z', 'escape', 'f1' 같은 이름으로 바꾼다.
// 글자 키는 e.code로 읽는다: 한글 입력 상태에서는 e.key가 'ㅋ'처럼 나오기 때문이다.
function comboOf(e: KeyboardEvent): string {
  const key = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key.toLowerCase();
  const mods = [e.ctrlKey || e.metaKey ? 'ctrl' : '', e.altKey ? 'alt' : '', e.shiftKey ? 'shift' : ''];
  return [...mods.filter(Boolean), key].join('+');
}

/** 창 전체 단축키. 맞는 키를 누르면 브라우저 기본 동작(F1 도움말 등)을 막고 실행한다. */
export function useHotkeys(map: Record<string, () => void>): void {
  const mapRef = useRef(map);
  useLayoutEffect(() => {
    mapRef.current = map;
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const run = mapRef.current[comboOf(e)];
      if (!run) return;
      e.preventDefault();
      if (!e.repeat) run(); // 꾹 누르고 있어도 한 번만

    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
