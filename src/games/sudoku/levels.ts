// 스도쿠 난이도 다섯 가지. 순수 로직이라 생성 스크립트(node)에서도 불러 쓴다.
import type { Size } from './geometry.ts';
import type { Tier } from './solver.ts';

export type Level = 'p4' | 'p6' | 'easy' | 'medium' | 'hard';

export interface LevelInfo {
  label: string;
  size: Size;
  /** 풀이에 필요한 가장 어려운 기술 단계 */
  tier: Tier;
  /** 최고 기록을 남기는지(연습 판은 푼 수만 센다) */
  bestTime: boolean;
  /** 처음 주어지는 숫자 개수 범위 */
  givens: [min: number, max: number];
}

export const LEVELS: Record<Level, LevelInfo> = {
  p4: { label: '4×4 연습', size: 4, tier: 'basic', bestTime: false, givens: [6, 8] },
  p6: { label: '6×6 연습', size: 6, tier: 'basic', bestTime: false, givens: [12, 16] },
  easy: { label: '9×9 쉬움', size: 9, tier: 'basic', bestTime: true, givens: [36, 40] },
  medium: { label: '9×9 보통', size: 9, tier: 'medium', bestTime: true, givens: [27, 32] },
  hard: { label: '9×9 어려움', size: 9, tier: 'hard', bestTime: true, givens: [22, 28] },
};

export const LEVEL_ORDER: Level[] = ['p4', 'p6', 'easy', 'medium', 'hard'];

export function isLevel(v: unknown): v is Level {
  return typeof v === 'string' && (LEVEL_ORDER as string[]).includes(v);
}
