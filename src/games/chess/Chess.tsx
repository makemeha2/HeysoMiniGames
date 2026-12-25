import type { JSX } from 'react';
import type { GameDefinition, GameProps, Profile } from '../../core/types';
import { useTurnGame } from '../../core/useTurnGame';
import { ChessPiece } from './ChessPiece';
import { ChessTable } from './ChessTable';
import { RulesPicture } from './RulesPicture';
import { chessRules } from './rules';

export const CHESS_NAME = '체스';
export const CHESS_RULES_HELP =
  '분홍 돼지와 갈색 돼지가 번갈아 말을 하나씩 움직여요. 분홍 돼지가 먼저예요. 상대 말이 있는 칸으로 가면 그 말을 잡아요.\n\n' +
  '킹이 잡힐 위험에 놓이면 체크예요. 꼭 킹을 지켜야 해요. 지킬 방법이 없으면 체크메이트이고, 체크메이트를 한 쪽이 이겨요.\n\n' +
  '폰이 맨 끝줄에 닿으면 퀸, 룩, 비숍, 나이트 중 하나로 변해요.\n\n' +
  '캐슬링: 킹과 룩이 아직 안 움직였고 사이가 비어 있으면, 킹을 룩 쪽으로 두 칸 옮길 때 룩이 킹을 넘어와요. 체크일 때나 킹이 지나갈 칸이 위험할 때는 못 해요.\n\n' +
  '앙파상: 상대 폰이 두 칸을 가서 내 폰 바로 옆에 서면, 바로 다음 차례에만 한 칸 간 것처럼 잡을 수 있어요.\n\n' +
  '체크가 아닌데 둘 수 있는 수가 없거나, 똑같은 판 모양이 세 번 나오거나, 남은 말로 이길 수 없으면 비겨요.\n\n' +
  '판이 끝나면 복기하기로 처음부터 한 수씩 다시 볼 수 있어요. 왼쪽, 오른쪽 화살표로 넘겨요.';
export const CHESS_KEYS_HELP =
  '키보드로도 둘 수 있어요. 화살표로 칸을 옮기고, 스페이스로 말을 고르고 갈 칸을 정해요. 고른 말에서 스페이스를 한 번 더 누르면 취소돼요.';

const INFO: Pick<GameDefinition, 'name' | 'rulesHelp' | 'keysHelp' | 'RulesPicture'> = {
  name: CHESS_NAME,
  rulesHelp: CHESS_RULES_HELP,
  keysHelp: CHESS_KEYS_HELP,
  RulesPicture,
};

export function Chess({ players, options, onExit, onSetup }: GameProps): JSX.Element {
  const pair = players as [Profile, Profile];
  const game = useTurnGame({ gameId: 'chess', rules: chessRules, players: pair, allowUndo: true, options });
  return <ChessTable def={INFO} players={pair} options={options} game={game} onExit={onExit} onSetup={onSetup} />;
}

/** 홈 카드용 아이콘: 체스판 위의 킹 돼지와 나이트 돼지 */
export function ChessIcon({ size }: { size: number }): JSX.Element {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <rect x={4} y={4} width={92} height={92} rx={16} fill="#F4F8E8" />
      <path d="M50 4 H80 A16 16 0 0 1 96 20 V50 H50Z M4 50 H50 V96 H20 A16 16 0 0 1 4 80Z" fill="#B5D398" />
      <rect x={4} y={4} width={92} height={92} rx={16} fill="none" stroke="#8DB06C" strokeWidth={4} />
      <svg x={2} y={32} width={62} height={62}>
        <ChessPiece type="k" owner={0} />
      </svg>
      <svg x={46} y={6} width={50} height={50}>
        <ChessPiece type="n" owner={1} />
      </svg>
    </svg>
  );
}
