import { capturedIn, isCheck, piecesOf, turnOf, type ChessState, type EndReason, type PieceSymbol } from './rules';

export const SIDE_NAMES = ['분홍', '갈색'] as const;

export const PIECE_NAMES: Record<PieceSymbol, string> = {
  k: '킹',
  q: '퀸',
  r: '룩',
  b: '비숍',
  n: '나이트',
  p: '폰',
};

/** '룩, 나이트가'처럼 이름을 잇고 마지막에만 조사를 붙인다. 같은 말은 한 번만 */
export function listWithSubject(types: readonly PieceSymbol[]): string {
  const kinds = [...new Set(types)];
  return `${kinds.map((t) => PIECE_NAMES[t]).join(', ')}${kinds.at(-1) === 'n' ? '가' : '이'}`;
}

/** 복기할 때 한 수를 말로 풀어 준다 */
export function describeMove(before: ChessState, after: ChessState): string {
  const { from, to } = after.last!;
  const type = piecesOf(before).get(from)!.type;
  const taken = capturedIn(before, after);
  const texts = [`${SIDE_NAMES[turnOf(before)]} ${PIECE_NAMES[type]} ${from} → ${to}`];
  if (taken) texts.push(`${PIECE_NAMES[taken]}${taken === 'n' ? '를' : '을'} 잡았어요!`);
  if (isCheck(after)) texts.push('체크예요!');
  return texts.join(', ');
}

/** 왜 끝났는지 한 줄로 */
export const END_TEXT: Record<EndReason, string> = {
  checkmate: '체크메이트! 킹이 피할 곳이 없어요.',
  stalemate: '체크는 아닌데 둘 수 있는 수가 없어서 비겼어요. (스테일메이트)',
  repetition: '똑같은 판 모양이 세 번 나와서 비겼어요.',
  fifty: '오랫동안 말을 잡지도, 폰을 움직이지도 않아서 비겼어요. (50수 규칙)',
  material: '남은 말로는 체크메이트를 할 수 없어서 비겼어요.',
};
export const AGREED_TEXT = '둘이 비기기로 했어요.';
