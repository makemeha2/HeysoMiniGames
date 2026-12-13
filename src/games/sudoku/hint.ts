// 스도쿠 힌트: 틀린 칸 짚기 → 이유 있는 한 수 → 그냥 공개(설계 6.3).
// 메모는 쓰지 않는다. 풀이기는 판의 숫자만 보고 후보를 직접 계산한다.
import { getGeometry, parseGrid, type Geometry } from './geometry.ts';
import { wrongCells, type SudokuAction, type SudokuPuzzle, type SudokuState } from './rules.ts';
import { findSingle, type SingleStep } from './solver.ts';

export type HintResult =
  | { kind: 'wrong'; cell: number }
  | { kind: 'single'; step: SingleStep }
  | { kind: 'reveal'; cell: number; digit: number }
  | { kind: 'none' };

export function findHint(p: SudokuPuzzle, s: SudokuState): HintResult {
  // 틀린 숫자가 있으면 풀이기가 잘못된 전제로 추론하므로 먼저 짚는다
  const wrong = wrongCells(p, s);
  if (wrong.length > 0) return { kind: 'wrong', cell: wrong[0] };
  const step = findSingle(parseGrid(s.values), getGeometry(p.size));
  if (step) return { kind: 'single', step };
  const empty = s.values.indexOf('0');
  if (empty >= 0) return { kind: 'reveal', cell: empty, digit: Number(p.solution[empty]) };
  return { kind: 'none' };
}

const UNIT_NAME = { row: '가로줄', col: '세로줄', box: '상자' } as const;

/** 숫자 읽는 소리에 맞는 주격 조사: 2(이), 4(사), 5(오), 9(구)는 받침이 없어 '가', 나머지는 '이' */
export function subjectParticle(digit: number): '이' | '가' {
  return digit === 2 || digit === 4 || digit === 5 || digit === 9 ? '가' : '이';
}

export function hintMessage(h: HintResult, geo: Geometry): string {
  switch (h.kind) {
    case 'wrong':
      return '이 칸 숫자를 다시 볼까?';
    case 'reveal':
      return '이건 어려운 단계라 하나 알려 줄게!';
    case 'none':
      return '벌써 다 풀었어!';
    case 'single': {
      const { digit, technique, unit } = h.step;
      const name = UNIT_NAME[geo.unitKinds[unit]];
      if (technique === 'lastInUnit') return `이 ${name}에는 ${digit}만 빠졌어!`;
      if (technique === 'hiddenSingle') return `이 ${name}에서 ${digit}${subjectParticle(digit)} 갈 곳은 여기뿐이야!`;
      return `이 칸에 들어갈 수 있는 숫자는 ${digit}뿐이야!`;
    }
  }
}

/** 힌트가 판에 채울 숫자. 틀린 칸 짚기와 다 푼 판은 채우지 않는다 */
export function hintAction(h: HintResult): SudokuAction | null {
  if (h.kind === 'single') return { type: 'set', cell: h.step.cell, digit: h.step.digit };
  if (h.kind === 'reveal') return { type: 'set', cell: h.cell, digit: h.digit };
  return null;
}
