import type { GameDefinition } from '../../core/types';
import chess from '../chess/index';
import { RulesPicture } from '../chess/RulesPicture';
import { CHESS_KEYS_HELP } from '../chess/Chess';
import { ChessAi, ChessAiIcon, CHESSAI_ID, CHESSAI_NAME, CHESSAI_RULES_HELP } from './ChessAi';
import { LEVELS } from './levels';

const chessai: GameDefinition = {
  id: CHESSAI_ID,
  name: CHESSAI_NAME,
  category: 'solo',
  playerCount: 1,
  order: 11,
  description: '컴퓨터 돼지를 이겨 보자!',
  options: [
    {
      id: 'level',
      label: '상대',
      choices: LEVELS.map((l) => ({ value: l.id, label: l.name })),
      default: '1',
    },
    {
      id: 'side',
      label: '내 말',
      choices: [
        { value: '0', label: '분홍 돼지(먼저)' },
        { value: '1', label: '갈색 돼지' },
      ],
      default: '0',
    },
    ...(chess.options ?? []), // 갈 수 있는 칸, 위험 알림
  ],
  rulesHelp: CHESSAI_RULES_HELP,
  keysHelp: CHESS_KEYS_HELP,
  RulesPicture,
  Icon: ChessAiIcon,
  Component: ChessAi,
};

export default chessai;
