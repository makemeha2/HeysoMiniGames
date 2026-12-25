import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type JSX } from 'react';
import { PigFace } from '../../art/PigFace';
import type { GameDefinition, GameProps, PlayerIndex, Profile } from '../../core/types';
import { useLayout } from '../../core/layout';
import { useSound } from '../../core/useSound';
import { useTurnGame } from '../../core/useTurnGame';
import { TurnGameFrame } from '../../shell/TurnGameFrame';
import { Board, HammerIcon } from './Board';
import { explainResult, useCounting } from './counting';
import { VARIANTS, WALK_MS } from './look';
import { Piglet } from './Piglet';
import { RulesPicture } from './RulesPicture';
import { breakableFrom, createWallGoRules, edgeOf, pathsFrom, regionsOf, scoreOf, type Dir, type Edge } from './rules';
import { wallHexes } from './wallColors';
import { WallPopup } from './WallPopup';
import './wallgo.css';

export const WALLGO_NAME = '벽바둑';
export const WALLGO_RULES_HELP =
  '먼저 아기돼지를 한 마리씩 빈칸에 놓아요. 분홍, 갈색, 갈색, 분홍 순서예요. 다 놓으면 분홍 돼지부터 움직여요.\n\n' +
  '내 차례에는 돼지 한 마리를 골라 두 칸까지 걸어가요. 움직이지 않아도 돼요. 벽과 다른 돼지는 지나갈 수 없어요.\n\n' +
  '그다음 그 돼지가 있는 칸의 위, 아래, 왼쪽, 오른쪽 가운데 한 곳에 벽을 꼭 세워요. 제자리에 벽만 세우고 싶으면 고른 돼지를 한 번 더 눌러요.\n\n' +
  '분홍 돼지 땅과 갈색 돼지 땅이 벽으로 모두 나뉘면 끝나요. 땅이 더 넓은 쪽이 이겨요. 칸 수가 같으면 가장 넓은 땅 하나를 견줘요. 돼지가 없는 땅은 누구 것도 아니에요.\n\n' +
  "'벽 부수기'를 골랐다면 한 사람이 한 번씩, 길을 막은 벽을 부수고 지나갈 수 있어요.";

const INFO: Pick<GameDefinition, 'name' | 'rulesHelp' | 'RulesPicture'> = {
  name: WALLGO_NAME,
  rulesHelp: WALLGO_RULES_HELP,
  RulesPicture,
};

// 벽이 떨어지기 시작해서 바닥에 닿을 때까지
const DROP_MS = 190;

const pieceFor = (i: PlayerIndex) => <PigFace variant={VARIANTS[i]} size={38} />;

// 이번 차례에 고르고 있는 것
interface Choice {
  from: number;
  breaking: boolean; // 벽 부수기를 켰는지
  broken: Edge | null; // 부수기로 한 벽
  to: number | null; // 정해지면 벽 고르는 창이 뜬다
}

export function WallGo({ players, options, onExit, onSetup }: GameProps): JSX.Element {
  const pair = players as [Profile, Profile];
  const names = [pair[0].name, pair[1].name] as const;
  const pigCount = options.pigs === '4' ? 4 : 2;
  const [rules] = useState(() => createWallGoRules(pigCount, options.break === '1'));
  const colors = wallHexes(options.wall0, options.wall1);
  const game = useTurnGame({ gameId: 'wallgo', rules, players: pair, allowUndo: true, options });
  const playSound = useSound();
  const { phone } = useLayout();
  const { state, play } = game;
  const over = game.outcome !== null;
  const placing = state.pigs[0].length + state.pigs[1].length < pigCount * 2;

  // 판이 바뀌면(두기, 되돌리기, 새 판) 고르던 것을 비운다
  const [pick, setPick] = useState<Choice | null>(null);
  const [pickedOn, setPickedOn] = useState(state);
  if (pickedOn !== state) {
    setPickedOn(state);
    setPick(null);
  }

  // 벽으로 나뉘어 끝났을 때만 칸을 센다(기권이면 세지 않는다)
  const naturalEnd = useMemo(() => rules.outcome(state) !== null, [rules, state]);
  const tick = useCallback(() => playSound('click'), [playSound]);
  const counting = useCounting(state, naturalEnd, tick);

  // "쿵"은 돼지가 다 걸어가고 벽이 바닥에 닿을 때 난다
  const thumpTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(thumpTimer.current), []);

  const choosingBreak = pick !== null && pick.breaking && pick.broken === null;
  const paths = useMemo(
    () => (pick && !choosingBreak ? pathsFrom(state, pick.from, pick.broken) : new Map<number, number[]>()),
    [state, pick, choosingBreak],
  );
  const targets = useMemo(() => new Set(paths.keys()), [paths]);
  const breakable = useMemo(() => (pick ? breakableFrom(state, pick.from) : []), [state, pick]);
  const regions = useMemo(() => (placing ? [] : regionsOf(state)), [placing, state]);
  const live = placing ? ([0, 0] as const) : scoreOf(state).total;

  const choosePig = (cell: number) => {
    // 사방이 막혀 할 일이 없는 돼지는 고를 수 없다
    const free = pathsFrom(state, cell).size > 0 || breakableFrom(state, cell).length > 0;
    if (!free) return playSound('oops');
    playSound('click');
    setPick({ from: cell, breaking: false, broken: null, to: null });
  };

  const onCell = (cell: number) => {
    if (placing) playSound(play({ kind: 'place', cell }) ? 'place' : 'oops');
    else if (pick && paths.has(cell)) setPick({ ...pick, to: cell });
    else if (state.pigs[state.turn].includes(cell)) choosePig(cell);
    else playSound('oops');
  };

  const buildWall = (dir: Dir) => {
    if (!pick || pick.to === null) return;
    const path = paths.get(pick.to);
    const wall = edgeOf(pick.to, dir);
    if (!path || wall === null || !play({ kind: 'turn', path, wall, broken: pick.broken })) return playSound('oops');
    if (pick.broken !== null) playSound('miss');
    clearTimeout(thumpTimer.current);
    thumpTimer.current = setTimeout(() => playSound('thump'), (path.length - 1) * WALK_MS + DROP_MS);
  };

  const turnName = names[state.turn];
  let notice: string;
  if (naturalEnd) {
    const now = counting.shown.at(-1);
    if (counting.done) notice = explainResult(state, names);
    else if (now) notice = `${names[now.owner]} 땅을 세고 있어요. ${now.nth}칸!`;
    else notice = '땅이 모두 나뉘었어요! 이제 칸을 세어 볼까요?';
  } else if (over) notice = '여기까지!';
  else if (placing) notice = `${turnName}, 아기돼지를 놓을 칸을 눌러요`;
  else if (!pick) notice = `${turnName}, 움직일 돼지를 골라요`;
  else if (choosingBreak) notice = '부수고 지나갈 벽의 망치를 눌러요';
  else if (pick.to !== null) notice = '벽을 어느 쪽에 세울까요?';
  else if (pick.broken !== null) notice = '벽을 부수고 어디로 갈까요?';
  else notice = '갈 칸을 눌러요. 제자리에 벽을 세우려면 돼지를 한 번 더 눌러요';

  const counted = (p: PlayerIndex) => counting.shown.filter((c) => c.owner === p);
  // 땅마다 센 칸 수를 "12 + 9"처럼 보여 준다
  const sums = (p: PlayerIndex) => {
    const perRegion: number[] = [];
    for (const c of counted(p)) perRegion[c.region] = (perRegion[c.region] ?? 0) + 1;
    return perRegion;
  };
  // 건너뛰면 남은 칸까지 한꺼번에 채워진다
  const winner = counting.done && game.outcome?.kind === 'win' ? game.outcome.winner : null;

  // 폰에서는 판 자리를 지키려고 두 버튼을 아래 버튼 줄에 둔다
  const breakButton = options.break === '1' && !over && !placing && (
    <button
      type="button"
      className="frame-btn wallgo-break"
      aria-pressed={pick?.breaking ?? false}
      disabled={!pick || breakable.length === 0}
      onClick={() => pick && setPick({ ...pick, breaking: !pick.breaking, broken: null, to: null })}
    >
      <HammerIcon />
      <span>벽 부수기 ({state.breaks[state.turn]}번 남음)</span>
    </button>
  );

  const skipButton = naturalEnd && !counting.done && (
    <button type="button" className="frame-btn" onClick={counting.skip}>
      건너뛰기
    </button>
  );

  return (
    <TurnGameFrame
      def={INFO}
      players={pair}
      game={game}
      pieceFor={pieceFor}
      onExit={onExit}
      onSetup={onSetup}
      resultReady={!naturalEnd || counting.done}
      resultDetail={naturalEnd ? explainResult(state, names) : undefined}
      actions={phone && (skipButton || breakButton)}
    >
      <div className="wallgo">
        <aside className="wallgo-info">
          <ol className="wallgo-score" aria-label="땅 넓이">
            {pair.map((p, i) => {
              const seat = i as PlayerIndex;
              const total = naturalEnd ? counted(seat).length : live[seat];
              const parts = naturalEnd ? sums(seat) : [];
              return (
                <li key={p.id} className="wallgo-score__item" style={{ '--wall': colors[seat] } as CSSProperties}>
                  <span className="wallgo-score__wall" aria-hidden="true" />
                  <span className="wallgo-score__name">{p.name}</span>
                  <span className="wallgo-score__count" aria-label={`${total}칸`}>
                    {total}
                  </span>
                  {parts.length > 1 && <span className="wallgo-score__parts">{parts.join(' + ')}</span>}
                </li>
              );
            })}
          </ol>
          <p className="wallgo-notice" role="status">
            {notice}
          </p>
          {!phone && skipButton}
          {!phone && breakButton}
        </aside>
        <div className="wallgo-area">
          <Board
            state={state}
            lastMoveIndex={game.lastMoveIndex}
            names={names}
            colors={colors}
            regions={regions}
            selected={pick?.from ?? null}
            targets={targets}
            breakable={choosingBreak ? breakable : []}
            broken={pick?.broken ?? null}
            counted={counting.shown}
            winner={winner}
            blocked={over}
            onCell={onCell}
            onBreak={(edge) => pick && setPick({ ...pick, broken: edge })}
          >
            {pick && pick.to !== null && !over && (
              <WallPopup
                state={state}
                cell={pick.to}
                broken={pick.broken}
                variant={VARIANTS[state.turn]}
                colors={colors}
                onPick={buildWall}
                onCancel={() => setPick({ ...pick, to: null })}
              />
            )}
          </Board>
        </div>
      </div>
    </TurnGameFrame>
  );
}

/** 홈 카드용 아이콘: 벽을 사이에 둔 분홍 아기돼지와 갈색 아기돼지 */
export function WallGoIcon({ size }: { size: number }): JSX.Element {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <rect x={4} y={4} width={92} height={92} rx={16} fill="#dcefc6" stroke="#a9c78a" strokeWidth={4} />
      <path d="M50 6 V94 M6 50 H94" stroke="#a9c78a" strokeWidth={2.5} />
      <svg x={5} y={50} width={46} height={46}>
        <Piglet variant="pink" />
      </svg>
      <g transform="translate(96 4) scale(-1 1)">
        <svg width={46} height={46}>
          <Piglet variant="brown" />
        </svg>
      </g>
      <rect x={45.5} y={8} width={9} height={42} rx={4} fill="#2F7FD6" stroke="#FFFFFF" strokeWidth={2.5} />
      <rect x={45.5} y={50} width={9} height={42} rx={4} fill="#E5484D" stroke="#FFFFFF" strokeWidth={2.5} />
    </svg>
  );
}
