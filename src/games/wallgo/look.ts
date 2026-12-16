import type { PigletVariant } from './Piglet';

/** [첫 번째 사람, 두 번째 사람]의 돼지 */
export const VARIANTS: readonly [PigletVariant, PigletVariant] = ['pink', 'brown'];
export const PIG_NAMES = ['분홍 돼지', '갈색 돼지'] as const;
/** 한 칸 걷는 데 걸리는 시간 */
export const WALK_MS = 340;
