import type { CSSProperties, JSX } from 'react';
import { getGeometry } from './geometry';
import type { SudokuPuzzle, SudokuState } from './rules';

const NONE: ReadonlySet<number> = new Set();

function cellLabel(row: number, col: number, value: string, notes: number, size: number): string {
  const where = `${row + 1}행 ${col + 1}열`;
  if (value !== '0') return `${where}, ${value}`;
  const memo = Array.from({ length: size }, (_, i) => i + 1).filter((d) => notes & (1 << (d - 1)));
  return memo.length > 0 ? `${where}, 빈칸, 메모 ${memo.join(' ')}` : `${where}, 빈칸`;
}

/**
 * 스도쿠 판. 칸을 누르면 고르기만 한다(숫자는 숫자판이나 키보드로 쓴다).
 * showHints면 고른 칸의 줄·세로줄·상자를 옅게(area), 같은 숫자 칸을 진하게(same) 칠한다.
 */
export function Board({
  puzzle,
  state,
  selected,
  showHints,
  mistakes = NONE,
  hinted = NONE,
  flashing = NONE,
  onSelect,
}: {
  puzzle: SudokuPuzzle;
  state: SudokuState;
  selected: number;
  showHints: boolean;
  mistakes?: ReadonlySet<number>;
  hinted?: ReadonlySet<number>;
  flashing?: ReadonlySet<number>;
  onSelect: (cell: number) => void;
}): JSX.Element {
  const n = puzzle.size;
  const geo = getGeometry(n);
  const area = showHints ? new Set(geo.peers[selected]) : NONE;
  const selectedValue = state.values[selected];
  const rows = Array.from({ length: n }, (_, r) => r);

  return (
    <div
      className={`sudoku-board sudoku-board--${n}`}
      role="grid"
      aria-label="스도쿠 판"
      style={{ '--n': n, '--box-rows': geo.boxRows, '--box-cols': geo.boxCols } as CSSProperties}
    >
      {rows.map((r) => (
        <div key={r} role="row" className="sudoku-row">
          {rows.map((c) => {
            const cell = r * n + c;
            const value = state.values[cell];
            const given = puzzle.givens[cell] !== '0';
            const classes = ['sudoku-cell', given ? 'sudoku-cell--given' : 'sudoku-cell--user'];
            if ((c + 1) % geo.boxCols === 0 && c < n - 1) classes.push('sudoku-cell--box-right');
            if ((r + 1) % geo.boxRows === 0 && r < n - 1) classes.push('sudoku-cell--box-bottom');
            if (cell === selected) classes.push('sudoku-cell--selected');
            else if (showHints && value !== '0' && value === selectedValue) classes.push('sudoku-cell--same');
            else if (area.has(cell)) classes.push('sudoku-cell--area');
            if (mistakes.has(cell)) classes.push('sudoku-cell--mistake');
            if (hinted.has(cell)) classes.push('sudoku-cell--hint');
            if (flashing.has(cell)) classes.push('sudoku-cell--flash');
            return (
              <div
                key={c}
                role="gridcell"
                className={classes.join(' ')}
                aria-label={cellLabel(r, c, value, state.notes[cell], n)}
                aria-selected={cell === selected}
                aria-readonly={given ? 'true' : undefined}
                tabIndex={cell === selected ? 0 : -1}
                onClick={() => onSelect(cell)}
              >
                {value !== '0' ? (
                  <span className="sudoku-cell__value" aria-hidden="true">
                    {value}
                  </span>
                ) : (
                  state.notes[cell] > 0 && (
                    <span className="sudoku-cell__notes" aria-hidden="true">
                      {Array.from({ length: n }, (_, i) => (
                        <span key={i}>{state.notes[cell] & (1 << i) ? i + 1 : ''}</span>
                      ))}
                    </span>
                  )
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
