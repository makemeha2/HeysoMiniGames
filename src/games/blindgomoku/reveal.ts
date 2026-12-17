import { useEffect, useState } from 'react';
import { SIZE, type GomokuState } from '../gomoku/rules';

const START_MS = 500; // 마지막 돌이 놓이는 모습을 보고 나서
const STEP_MS = 70; // 한 칸 멀어질 때마다
export const FLIP_MS = 440; // 한 마리가 뒤집히는 시간(board.css의 애니메이션과 같다)

/** 그 칸의 돌이 뒤집히기 시작하는 때(ms). 마지막에 놓은 돌에서 물결처럼 퍼져 나간다. */
export function revealDelay(s: GomokuState, idx: number): number {
  if (s.last === null) return START_MS;
  const rows = Math.floor(idx / SIZE) - Math.floor(s.last / SIZE);
  const cols = (idx % SIZE) - (s.last % SIZE);
  return START_MS + Math.round(Math.hypot(rows, cols) * STEP_MS);
}

/** 모든 돌이 다 뒤집힐 때까지 걸리는 시간(ms). 돌이 없으면 0. */
export function revealDuration(s: GomokuState): number {
  let longest = 0;
  s.board.forEach((cell, idx) => {
    if (cell !== null) longest = Math.max(longest, revealDelay(s, idx) + FLIP_MS);
  });
  return longest;
}

/** `active`가 되고 `duration`이 지나면 true. 꺼지면(새 판) 바로 false로 돌아간다. */
export function useRevealed(active: boolean, duration: number): boolean {
  const [done, setDone] = useState(false);
  if (!active && done) setDone(false);

  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => setDone(true), duration);
    return () => clearTimeout(t);
  }, [active, duration]);

  return active && done;
}
