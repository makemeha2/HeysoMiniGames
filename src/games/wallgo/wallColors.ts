// 고를 수 있는 벽 색. 저장에는 id만 남기고, 화면에 쓰는 색 값은 늘 여기서 찾는다.
export const WALL_COLORS = [
  { id: 'red', name: '빨강', hex: '#E5484D' },
  { id: 'orange', name: '주황', hex: '#F08A24' },
  { id: 'yellow', name: '노랑', hex: '#F2C300' },
  { id: 'green', name: '초록', hex: '#23874B' },
  { id: 'blue', name: '파랑', hex: '#2F7FD6' },
  { id: 'purple', name: '보라', hex: '#8E5BD0' },
] as const;

export const DEFAULT_WALLS = ['red', 'blue'] as const;

const hexOf = (id: string | undefined) => WALL_COLORS.find((c) => c.id === id)?.hex;

/** 두 사람의 벽 색. 모르는 색이거나 둘이 같으면 기본 색을 쓴다. */
export function wallHexes(first: string | undefined, second: string | undefined): [string, string] {
  const a = hexOf(first);
  const b = hexOf(second);
  if (a && b && a !== b) return [a, b];
  return [hexOf(DEFAULT_WALLS[0])!, hexOf(DEFAULT_WALLS[1])!];
}
