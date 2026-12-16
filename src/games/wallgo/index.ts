import type { GameDefinition, OptionSpec, PlayerIndex } from '../../core/types';
import { RulesPicture } from './RulesPicture';
import { WALLGO_NAME, WALLGO_RULES_HELP, WallGo, WallGoIcon } from './WallGo';
import { DEFAULT_WALLS, WALL_COLORS } from './wallColors';

const wallOption = (seat: PlayerIndex): OptionSpec => ({
  id: `wall${seat}`,
  label: '벽 색',
  choices: WALL_COLORS.map((c) => ({ value: c.id, label: c.name, color: c.hex })),
  default: DEFAULT_WALLS[seat],
  seat,
  differsFrom: `wall${seat === 0 ? 1 : 0}`,
});

const wallgo: GameDefinition = {
  id: 'wallgo',
  name: WALLGO_NAME,
  category: 'duo',
  playerCount: 2,
  order: 4,
  description: '벽을 쿵! 세워서 내 땅을 넓혀요',
  options: [
    {
      id: 'pigs',
      label: '아기돼지 수',
      choices: [
        { value: '2', label: '2마리씩' },
        { value: '4', label: '4마리씩' },
      ],
      default: '2',
    },
    {
      id: 'break',
      label: '벽 부수기',
      choices: [
        { value: '0', label: '벽 부수기 없음' },
        { value: '1', label: '벽 부수기 1번' },
      ],
      default: '0',
    },
    wallOption(0),
    wallOption(1),
  ],
  seatLabels: ['분홍 돼지(먼저)', '갈색 돼지'],
  rulesHelp: WALLGO_RULES_HELP,
  RulesPicture,
  Icon: WallGoIcon,
  Component: WallGo,
};

export default wallgo;
