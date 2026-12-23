import type { JSX } from 'react';
import { ChessPiece } from './ChessPiece';
import { PIECE_NAMES } from './look';
import type { PieceSymbol } from './rules';

const MOVES: readonly [PieceSymbol, string][] = [
  ['k', '모든 방향으로 한 칸'],
  ['q', '모든 방향으로 멀리'],
  ['r', '가로, 세로로 멀리'],
  ['b', '대각선으로 멀리'],
  ['n', '두 칸 가고 옆으로 한 칸. 말을 뛰어넘어요'],
  ['p', '앞으로 한 칸(처음엔 두 칸도). 잡을 땐 대각선 앞'],
];

/** 규칙 창의 말 소개: 어떤 돼지가 무슨 말이고 어떻게 가는지 */
export function RulesPicture(): JSX.Element {
  return (
    <ul className="chess-guide">
      {MOVES.map(([type, how]) => (
        <li key={type} className="chess-guide__item">
          <ChessPiece type={type} owner={0} />
          <span>
            <strong>{PIECE_NAMES[type]}</strong> {how}
          </span>
        </li>
      ))}
    </ul>
  );
}
