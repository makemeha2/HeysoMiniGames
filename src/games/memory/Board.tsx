import type { CSSProperties, JSX } from 'react';
import { PigFace } from '../../art/PigFace';
import type { CardPicture } from '../../cardsets/types';
import type { PlayerIndex, Profile } from '../../core/types';
import { PIG, type MemoryState } from './rules';

/** 카드 뒷면의 돼지 코 무늬 */
export function PigSnout(): JSX.Element {
  return (
    <svg className="memory-card__snout" viewBox="0 0 60 60" aria-hidden="true">
      <ellipse cx={30} cy={30} rx={21} ry={15} fill="#E5779F" stroke="#D2628B" strokeWidth={2.5} />
      <ellipse cx={22} cy={30} rx={4} ry={5.5} fill="#9E3F63" />
      <ellipse cx={38} cy={30} rx={4} ry={5.5} fill="#9E3F63" />
    </svg>
  );
}

function Card({
  label,
  picture,
  up,
  missed,
  owner,
  ownerColor,
  blocked,
  onFlip,
}: {
  label: string;
  picture: CardPicture;
  up: boolean;
  missed: boolean;
  owner: PlayerIndex | null;
  ownerColor: string | undefined;
  blocked: boolean;
  onFlip: () => void;
}): JSX.Element {
  const classes = ['memory-card'];
  if (up) classes.push('memory-card--up');
  if (missed) classes.push('memory-card--missed');
  if (owner !== null) classes.push('memory-card--taken');
  return (
    <button
      type="button"
      className={classes.join(' ')}
      style={{ '--owner': ownerColor } as CSSProperties}
      aria-label={label}
      aria-disabled={blocked ? 'true' : undefined}
      onClick={() => {
        if (!blocked) onFlip();
      }}
    >
      <span className="memory-card__flipper">
        <span className="memory-card__face memory-card__face--back">
          <PigSnout />
        </span>
        <span className="memory-card__face memory-card__face--front" style={{ background: picture.background }}>
          <picture.Picture />
        </span>
      </span>
    </button>
  );
}

/**
 * 기억력 카드판. 칸마다 버튼이고, 홀수 판의 가운데는 구경하는 돼지다.
 * 덮인 카드의 라벨에는 그림 이름을 넣지 않는다. 가져간 카드는 주인 색 테를 두르고 흐리게 남긴다.
 */
export function Board({
  state,
  size,
  cards,
  players,
  over,
  onFlip,
}: {
  state: MemoryState;
  size: number;
  cards: CardPicture[];
  players: [Profile, Profile];
  over: boolean;
  onFlip: (idx: number) => void;
}): JSX.Element {
  const waiting = state.open.length === 2;
  const mood = waiting ? 'surprised' : over || state.matched !== null ? 'joy' : 'normal';

  return (
    <div className="memory-board" role="group" aria-label="카드판" style={{ '--size': size } as CSSProperties}>
      {state.deck.map((card, idx) => {
        if (card === PIG) {
          return (
            <span key={idx} className="memory-pig">
              <PigFace variant="pink" expression={mood} size={40} title="구경하는 돼지" />
            </span>
          );
        }
        const open = state.open.includes(idx);
        const owner = state.owner[idx];
        const up = open || owner !== null;
        let label = `${Math.floor(idx / size) + 1}행 ${(idx % size) + 1}열`;
        if (owner !== null) label += `, ${cards[card].name}, ${players[owner].name} 카드`;
        else label += open ? `, ${cards[card].name}` : ', 덮인 카드';
        return (
          <Card
            key={idx}
            label={label}
            picture={cards[card]}
            up={up}
            missed={open && waiting}
            owner={owner}
            ownerColor={owner === null ? undefined : players[owner].color}
            blocked={over || waiting || up}
            onFlip={() => onFlip(idx)}
          />
        );
      })}
    </div>
  );
}
