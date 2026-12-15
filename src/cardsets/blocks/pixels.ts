// 16×16 픽셀 그림을 짧은 글로 적는 법:
//   '색 네모 네모 … / 색 네모 …'   색은 #을 뺀 16진수, 네모는 x,y,너비,높이
//   네모 앞에 m을 붙이면 좌우로 하나씩 더 그린다(x,y → 16-x-너비,y)
// 뒤에 적은 색이 앞에 적은 색을 덮는다.

export const GRID = 16;

export interface PixelLayer {
  color: string;
  d: string;
}

export function parsePixels(art: string): PixelLayer[] {
  return art.split('/').map((layer) => {
    const [color, ...rects] = layer.trim().split(/\s+/);
    if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/.test(color) || rects.length === 0) throw new Error(`잘못된 픽셀 줄: "${layer}"`);
    const d = rects.map((token) => {
      const mirror = token.startsWith('m');
      const nums = token.slice(mirror ? 1 : 0).split(',').map(Number);
      const [x, y, w, h] = nums;
      const ok = nums.length === 4 && nums.every(Number.isInteger) && x >= 0 && y >= 0 && w > 0 && h > 0;
      if (!ok || x + w > GRID || y + h > GRID) throw new Error(`잘못된 네모: "${token}"`);
      const box = (left: number) => `M${left} ${y}h${w}v${h}h${-w}z`;
      return mirror ? box(x) + box(GRID - x - w) : box(x);
    });
    return { color: `#${color}`, d: d.join('') };
  });
}
