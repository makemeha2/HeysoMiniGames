import type { JSX } from 'react';
import type { PlayerIndex } from '../../core/types';
import { ChessPiece } from './ChessPiece';
import { PIECE_NAMES, SIDE_NAMES } from './look';
import type { PieceSymbol } from './rules';

/** 잡은 말을 작게 모아 보여 준다. 아래쪽에 앉은 사람이 잡은 말이 아래에 있다. 아직 없으면 비워 둔다. */
export function Taken({
  taken,
  bottom,
  solo,
}: {
  taken: readonly [PieceSymbol[], PieceSymbol[]]; // 자리마다 잡은 상대 말
  bottom: PlayerIndex;
  solo: boolean; // 컴퓨터와 둘 때는 '내가', '상대가'로 부른다
}): JSX.Element {
  const top: PlayerIndex = bottom === 0 ? 1 : 0;
  return (
    <div className="chess-taken">
      {[top, bottom].map((by) => {
        const list = taken[by];
        const label = `${solo ? (by === bottom ? '내가' : '상대가') : `${SIDE_NAMES[by]}이`} 잡은 말`;
        return (
          <div key={by}>
            {list.length > 0 && (
              <div role="group" aria-label={`${label}: ${list.map((t) => PIECE_NAMES[t]).join(', ')}`}>
                <p className="chess-taken__label">{label}</p>
                <div className="chess-taken__pieces">
                  {list.map((type, i) => (
                    <ChessPiece key={i} type={type} owner={by === 0 ? 1 : 0} />
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
