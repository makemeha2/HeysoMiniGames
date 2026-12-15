import { useEffect, useState, type CSSProperties, type JSX } from 'react';
import { PigFace } from '../../art/PigFace';
import { getCardSet } from '../../cardsets/registry';
import type { GameDefinition, GameProps, PlayerIndex, Profile } from '../../core/types';
import { useSound } from '../../core/useSound';
import { useTurnGame } from '../../core/useTurnGame';
import { TurnGameFrame } from '../../shell/TurnGameFrame';
import { Board } from './Board';
import { RulesPicture } from './RulesPicture';
import { countPairs, createMemoryRules, pairsLeft, parseSize } from './rules';
import './memory.css';

export const MEMORY_NAME = '기억력 카드';
export const MEMORY_RULES_HELP =
  '뒤집힌 카드를 한 차례에 두 장씩 뒤집어요. 카드마다 똑같은 그림이 딱 두 장 있어요.\n\n' +
  '두 장이 같은 그림이면 내가 가져가고 한 번 더 해요!\n\n' +
  '다른 그림이면 잠깐 보여 준 뒤 다시 덮고 차례가 넘어가요. 어디에 무엇이 있었는지 잘 기억해 두세요.\n\n' +
  '카드를 모두 찾으면 끝나요. 짝을 더 많이 모은 사람이 이겨요. 가운데 돼지는 구경꾼이라 뒤집지 않아요.';

const INFO: Pick<GameDefinition, 'name' | 'rulesHelp' | 'RulesPicture'> = {
  name: MEMORY_NAME,
  rulesHelp: MEMORY_RULES_HELP,
  RulesPicture,
};

// 틀린 두 장을 보여 주는 시간
export const COVER_DELAY_MS = 1400;

const pieceFor = (i: PlayerIndex) => <PigFace variant={i === 0 ? 'black' : 'pink'} size={38} />;

export function Memory({ players, options, onExit, onSetup }: GameProps): JSX.Element {
  const pair = players as [Profile, Profile];
  const cardSet = getCardSet(options.set);
  const size = parseSize(options.size);
  const [rules] = useState(() => createMemoryRules(size, cardSet.cards.length));
  const game = useTurnGame({ gameId: 'memory', rules, players: pair, allowUndo: false, options });
  const playSound = useSound();
  const { state, play } = game;
  const over = game.outcome !== null;
  const counts = countPairs(state);
  const missed = state.open.length === 2;

  // 틀린 두 장은 잠깐 뒤에 덮는다. 그 사이에 나갔다가 이어서 해도 여기서 덮인다.
  useEffect(() => {
    if (!missed || over) return;
    const t = setTimeout(() => play('cover'), COVER_DELAY_MS);
    return () => clearTimeout(t);
  }, [missed, over, play]);

  const flip = (idx: number) => {
    const first = state.open.at(0);
    if (!play(idx)) return;
    if (first === undefined) playSound('place');
    else if (state.deck[first] !== state.deck[idx]) playSound('miss');
    // 마지막 짝이면 틀이 이긴 소리를 낸다
    else if (pairsLeft(state) > 1) playSound('pair');
  };

  const turnName = pair[state.turn].name;
  let notice = `${turnName}, 카드를 골라요`;
  if (over) notice = pairsLeft(state) === 0 ? '짝을 모두 찾았어요!' : '여기까지!';
  else if (missed) notice = '앗, 다른 그림이에요!';
  else if (state.matched !== null) notice = `${cardSet.cards[state.matched].name} 짝! ${turnName}, 한 번 더!`;
  else if (state.open.length === 1) notice = `${cardSet.cards[state.deck[state.open[0]]].name}! 짝은 어디 있을까?`;

  return (
    <TurnGameFrame
      def={INFO}
      players={pair}
      game={game}
      pieceFor={pieceFor}
      onExit={onExit}
      onSetup={onSetup}
      allowUndo={false}
    >
      <div className="memory">
        <aside className="memory-info">
          <ol className="memory-score" aria-label="모은 짝">
            {pair.map((p, i) => (
              <li key={p.id} className="memory-score__item" style={{ '--player-color': p.color } as CSSProperties}>
                <span className="memory-score__name">{p.name}</span>
                <span className="memory-score__count" aria-label={`${counts[i]}쌍`}>
                  {counts[i]}
                </span>
              </li>
            ))}
          </ol>
          <p className="memory-left">남은 짝 {pairsLeft(state)}</p>
          <p className="memory-notice" role="status">
            {notice}
          </p>
        </aside>
        <div className="memory-area">
          <Board state={state} size={size} cards={cardSet.cards} players={pair} over={over} onFlip={flip} />
        </div>
      </div>
    </TurnGameFrame>
  );
}

/** 홈 카드용 아이콘: 돼지 코 뒷면 카드와 앞면이 보이는 카드. */
export function MemoryIcon({ size }: { size: number }): JSX.Element {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <g transform="rotate(-9 34 54)">
        <rect x={8} y={24} width={50} height={60} rx={9} fill="#F7A8C4" stroke="#E5779F" strokeWidth={4} />
        <ellipse cx={33} cy={54} rx={16} ry={11} fill="#E5779F" />
        <circle cx={27} cy={54} r={3.4} fill="#9E3F63" />
        <circle cx={39} cy={54} r={3.4} fill="#9E3F63" />
      </g>
      <g transform="rotate(8 68 48)">
        <rect x={42} y={16} width={50} height={60} rx={9} fill="#26315E" stroke="#FFFFFF" strokeWidth={4} />
        <g transform="translate(47 26) scale(2.5)" shapeRendering="crispEdges">
          <path fill="#FFE14D" d="M7 0h2v3h-2z M6 2h4v3h-4z M0 5h16v3h-16z M2 8h12v2h-12z M3 10h10v2h-10z M2 12h4v3h-4z M10 12h4v3h-4z" />
          <path fill="#2B1D2E" d="M5 6h2v3h-2z M9 6h2v3h-2z M7 10h2v1h-2z" />
        </g>
      </g>
    </svg>
  );
}
