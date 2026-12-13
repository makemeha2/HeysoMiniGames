// 미리 만든 퍼즐을 섞어 새 판처럼 보이게 한다. 해의 개수와 필요한 기술은 바뀌지 않는다.
// 6×6은 상자가 2행×3열이라 전치·90° 회전을 쓰면 규칙이 깨진다. 그래서 6×6에서는 쓰지 않는다.
import { getGeometry, type Size } from './geometry.ts';

/** q: 문제(0은 빈칸), a: 정답. 둘 다 n² 글자 */
export interface RawPuzzle {
  q: string;
  a: string;
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * 새 줄 순서: 띠(묶음)끼리 섞고, 띠 안에서 줄을 섞고, 절반 확률로 전체를 뒤집는다.
 * 결과[i]는 새 i번째 줄에 올 원래 줄 번호
 */
function lineOrder(n: number, groupSize: number, random: () => number): number[] {
  const groups = shuffled(Array.from({ length: n / groupSize }, (_, g) => g), random);
  const order = groups.flatMap((g) =>
    shuffled(Array.from({ length: groupSize }, (_, i) => g * groupSize + i), random),
  );
  return random() < 0.5 ? order.reverse() : order;
}

export function shufflePuzzle(p: RawPuzzle, size: Size, random: () => number): RawPuzzle {
  const n = size;
  const { boxRows, boxCols } = getGeometry(size);
  const digits = shuffled(Array.from({ length: n }, (_, i) => i + 1), random);
  const rows = lineOrder(n, boxRows, random);
  const cols = lineOrder(n, boxCols, random);
  // 상자가 정사각형일 때만 전치한다(뒤집기와 합치면 90° 회전도 된다)
  const transpose = boxRows === boxCols && random() < 0.5;
  const map = (s: string): string => {
    let out = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const [sr, sc] = transpose ? [rows[c], cols[r]] : [rows[r], cols[c]];
        const v = Number(s[sr * n + sc]);
        out += v ? digits[v - 1] : 0;
      }
    }
    return out;
  };
  return { q: map(p.q), a: map(p.a) };
}
