import type { GameDefinition } from '../../core/types';
import { LEVEL_ORDER, LEVELS } from './levels';
import { RulesPicture } from './RulesPicture';
import { SUDOKU_NAME, SUDOKU_KEYS_HELP, SUDOKU_RULES_HELP, Sudoku, SudokuIcon } from './Sudoku';

const sudoku: GameDefinition = {
  id: 'sudoku',
  name: SUDOKU_NAME,
  category: 'solo',
  playerCount: 1,
  order: 10,
  description: '숫자 돼지를 빈칸에 쏙쏙!',
  options: [
    {
      id: 'level',
      label: '난이도',
      choices: LEVEL_ORDER.map((l) => ({ value: l, label: LEVELS[l].label })),
      default: 'p4',
    },
  ],
  rulesHelp: SUDOKU_RULES_HELP,
  keysHelp: SUDOKU_KEYS_HELP,
  RulesPicture,
  Icon: SudokuIcon,
  Component: Sudoku,
};

export default sudoku;
