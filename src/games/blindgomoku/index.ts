import type { GameDefinition } from '../../core/types';
import { BLIND_GOMOKU_NAME, BLIND_GOMOKU_RULES_HELP, BlindGomoku, BlindGomokuIcon } from './BlindGomoku';
import { RulesPicture } from './RulesPicture';

const blindgomoku: GameDefinition = {
  id: 'blindgomoku',
  name: BLIND_GOMOKU_NAME,
  category: 'duo',
  playerCount: 2,
  order: 5,
  description: '모두 같은 색! 내 돼지를 외워요',
  rulesHelp: BLIND_GOMOKU_RULES_HELP,
  Icon: BlindGomokuIcon,
  RulesPicture,
  Component: BlindGomoku,
};

export default blindgomoku;
