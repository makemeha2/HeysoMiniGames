import type { JSX } from 'react';
import { PigFace } from '../../art/PigFace';
import type { GameDefinition, GameProps, PlayerIndex, Profile } from '../../core/types';
import { useSound } from '../../core/useSound';
import { useTurnGame } from '../../core/useTurnGame';
import { TurnGameFrame } from '../../shell/TurnGameFrame';
import { Board } from './Board';
import { gomokuRules, winningLine } from './rules';
import { useTwoStep } from './useTwoStep';

export const GOMOKU_NAME = '오목';
export const GOMOKU_RULES_HELP =
  '검은 돼지와 핑크 돼지가 번갈아 한 마리씩 놓아요.\n\n가로, 세로, 대각선으로 다섯 마리 이상을 먼저 한 줄로 세우면 이겨요.\n\n검은 돼지가 먼저 시작해요.';

const INFO: Pick<GameDefinition, 'name' | 'rulesHelp'> = { name: GOMOKU_NAME, rulesHelp: GOMOKU_RULES_HELP };

const pieceFor = (i: PlayerIndex) => <PigFace variant={i === 0 ? 'black' : 'pink'} size={38} />;

export function Gomoku({ players, onExit }: GameProps): JSX.Element {
  const pair = players as [Profile, Profile];
  const game = useTurnGame({ gameId: 'gomoku', rules: gomokuRules, players: pair, allowUndo: true });
  const playSound = useSound();
  const over = game.outcome !== null;
  const { boardRef, pending, tap, action } = useTwoStep({
    state: game.state,
    over,
    onPlay: (idx) => {
      if (game.play(idx)) playSound('place');
    },
  });

  return (
    <TurnGameFrame def={INFO} players={pair} game={game} pieceFor={pieceFor} onExit={onExit} actions={action}>
      <Board
        state={game.state}
        winLine={winningLine(game.state)}
        over={over}
        boardRef={boardRef}
        pending={pending}
        pendingVariant={game.current === 0 ? 'black' : 'pink'}
        onPlay={tap}
      />
    </TurnGameFrame>
  );
}

/** 홈 카드용 아이콘: 검은 돼지 위에 핑크 돼지가 살짝 겹친다. */
export function GomokuIcon({ size }: { size: number }): JSX.Element {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <g transform="translate(2 4)">
        <PigFace variant="black" size={62} />
      </g>
      <g transform="translate(36 34)">
        <PigFace variant="pink" size={62} />
      </g>
    </svg>
  );
}
