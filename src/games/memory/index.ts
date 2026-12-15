import { cardSets } from '../../cardsets/registry';
import type { GameDefinition, OptionSpec } from '../../core/types';
import { MEMORY_NAME, MEMORY_RULES_HELP, Memory, MemoryIcon } from './Memory';
import { RulesPicture } from './RulesPicture';
import { DEFAULT_SIZE, pairsFor, SIZES } from './rules';

const sizeOption: OptionSpec = {
  id: 'size',
  label: '판 크기',
  choices: SIZES.map((s) => ({ value: String(s), label: `${s}×${s} (${pairsFor(s)}쌍)` })),
  default: String(DEFAULT_SIZE),
};

// 그림 세트가 하나뿐이면 고를 것이 없으므로 묻지 않는다
const setOption: OptionSpec = {
  id: 'set',
  label: '카드 그림',
  choices: cardSets.map((s) => ({ value: s.id, label: s.name })),
  default: cardSets[0].id,
};

const memory: GameDefinition = {
  id: 'memory',
  name: MEMORY_NAME,
  category: 'duo',
  playerCount: 2,
  order: 3,
  description: '블록 동물과 괴물의 짝을 찾아요',
  options: cardSets.length > 1 ? [sizeOption, setOption] : [sizeOption],
  rulesHelp: MEMORY_RULES_HELP,
  RulesPicture,
  Icon: MemoryIcon,
  Component: Memory,
};

export default memory;
