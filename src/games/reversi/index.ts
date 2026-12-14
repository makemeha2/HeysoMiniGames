import type { GameDefinition } from '../../core/types';
import { RulesPicture } from './RulesPicture';
import { REVERSI_NAME, REVERSI_RULES_HELP, Reversi, ReversiIcon } from './Reversi';

const reversi: GameDefinition = {
  id: 'reversi',
  name: REVERSI_NAME,
  category: 'duo',
  playerCount: 2,
  order: 2,
  description: '끼우면 뒤집혀요! 내 돼지를 늘려요',
  rulesHelp: REVERSI_RULES_HELP,
  Icon: ReversiIcon,
  RulesPicture,
  Component: Reversi,
};

export default reversi;
