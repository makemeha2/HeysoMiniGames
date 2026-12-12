import type { GameDefinition } from '../../core/types';
import { GOMOKU_NAME, GOMOKU_RULES_HELP, Gomoku, GomokuIcon } from './Gomoku';

const gomoku: GameDefinition = {
  id: 'gomoku',
  name: GOMOKU_NAME,
  category: 'duo',
  playerCount: 2,
  order: 1,
  description: '돼지 다섯 마리를 한 줄로!',
  rulesHelp: GOMOKU_RULES_HELP,
  Icon: GomokuIcon,
  Component: Gomoku,
};

export default gomoku;
