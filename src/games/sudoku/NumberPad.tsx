import type { JSX } from 'react';

/**
 * 판 아래 숫자판: 판 크기만큼 숫자 버튼과 "지우기".
 * 판에 다 놓인 숫자는 흐리게만 한다(메모나 바꿔 쓰기에는 여전히 쓸 수 있다).
 */
export function NumberPad({
  size,
  values,
  onDigit,
  onErase,
}: {
  size: number;
  values: string;
  onDigit: (digit: number) => void;
  onErase: () => void;
}): JSX.Element {
  const counts = new Array<number>(size + 1).fill(0);
  for (const v of values) counts[Number(v)]++;
  return (
    <div className="sudoku-pad" role="group" aria-label="숫자판">
      {Array.from({ length: size }, (_, i) => i + 1).map((d) => (
        <button
          key={d}
          type="button"
          className={counts[d] >= size ? 'frame-btn sudoku-pad__digit sudoku-pad__digit--done' : 'frame-btn sudoku-pad__digit'}
          aria-label={`숫자 ${d}`}
          onClick={() => onDigit(d)}
        >
          {d}
        </button>
      ))}
      <button type="button" className="frame-btn sudoku-pad__erase" aria-keyshortcuts="Backspace" onClick={onErase}>
        지우기
      </button>
    </div>
  );
}
