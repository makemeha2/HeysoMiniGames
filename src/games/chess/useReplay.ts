import { useEffect, useState } from 'react';
import { useSound } from '../../core/useSound';
import { capturedIn, type ChessState } from './rules';

const AUTO_MS = 1000;

export interface Replay {
  at: number | null; // 보고 있는 수(0은 처음 모습). 복기하지 않을 때는 null
  playing: boolean; // 자동 재생 중인지
  show(on: boolean): void;
  go(to: number): void;
  toggle(): void;
}

/** 끝난 판을 한 수씩 다시 본다. 보기만 하므로 판과 기록은 바뀌지 않는다. */
export function useReplay(history: readonly ChessState[], finished: boolean): Replay {
  const playSound = useSound();
  const [stored, setAt] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  // 새 판이 되면 복기를 끝낸다(렌더 중 조정)
  if (!finished && stored !== null) {
    setAt(null);
    setPlaying(false);
  }
  const at = finished ? stored : null;
  const last = history.length - 1;

  const move = (to: number) => {
    if (at === null || to < 0 || to > last || to === at) return;
    setAt(to);
    if (to === at + 1) playSound(capturedIn(history[at], history[to]) ? 'thump' : 'place');
  };
  const go = (to: number) => {
    setPlaying(false);
    move(to);
  };

  useEffect(() => {
    if (!playing || at === null) return;
    const t = setTimeout(() => {
      move(at + 1);
      if (at + 1 >= last) setPlaying(false);
    }, AUTO_MS);
    return () => clearTimeout(t);
  });

  useEffect(() => {
    if (at === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      if (document.querySelector('dialog[open], [role="dialog"]')) return;
      const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: last }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      go(to);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return {
    at,
    playing,
    show: (on) => {
      setAt(on ? 0 : null);
      setPlaying(false);
    },
    go,
    toggle: () => {
      if (!playing && at === last) setAt(0); // 끝에서 누르면 처음부터
      setPlaying(!playing);
    },
  };
}
