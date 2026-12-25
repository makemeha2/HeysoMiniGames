import type { GameDefinition } from '../../core/types';
import { CHESS_NAME, CHESS_KEYS_HELP, CHESS_RULES_HELP, Chess, ChessIcon } from './Chess';
import { RulesPicture } from './RulesPicture';

const chess: GameDefinition = {
  id: 'chess',
  name: CHESS_NAME,
  category: 'duo',
  playerCount: 2,
  order: 6,
  description: '돼지 왕을 지켜라! 체크메이트!',
  options: [
    {
      id: 'moves',
      label: '갈 수 있는 칸',
      choices: [
        { value: '1', label: '갈 칸 보이기' },
        { value: '0', label: '갈 칸 안 보이기' },
      ],
      default: '1',
    },
    {
      id: 'danger',
      label: '위험 알림',
      choices: [
        { value: '1', label: '위험 알림 켜기' },
        { value: '0', label: '위험 알림 끄기' },
      ],
      default: '1',
    },
  ],
  seatLabels: ['분홍 돼지(먼저)', '갈색 돼지'],
  rulesHelp: CHESS_RULES_HELP,
  keysHelp: CHESS_KEYS_HELP,
  RulesPicture,
  Icon: ChessIcon,
  Component: Chess,
};

export default chess;
