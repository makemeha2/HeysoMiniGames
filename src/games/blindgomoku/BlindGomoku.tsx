import type { JSX } from 'react';
import { PigFace } from '../../art/PigFace';
import type { GameDefinition, GameProps, PlayerIndex, Profile } from '../../core/types';
import { useSound } from '../../core/useSound';
import { useTurnGame } from '../../core/useTurnGame';
import { TurnGameFrame } from '../../shell/TurnGameFrame';
import { Board, type Cover } from '../gomoku/Board';
import { gomokuRules, winningLine } from '../gomoku/rules';
import { useTwoStep } from '../gomoku/useTwoStep';
import { revealDelay, revealDuration, useRevealed } from './reveal';
import { RulesPicture } from './RulesPicture';

export const BLIND_GOMOKU_NAME = '일색오목';
export const BLIND_GOMOKU_RULES_HELP =
  '오목과 똑같이 번갈아 한 마리씩 놓고, 가로, 세로, 대각선으로 다섯 마리 이상을 먼저 한 줄로 세우면 이겨요.\n\n그런데 놓는 순간 모두 하늘 돼지로 변해요! 어느 돼지가 내 돼지인지 잘 외워 두세요.\n\n승부가 나면 돼지들이 검은색과 분홍색으로 돌아와요.\n\n되돌리면 누구 돼지인지 알 수 있어서, 되돌리기는 없어요.';

const INFO: Pick<GameDefinition, 'name' | 'rulesHelp' | 'RulesPicture'> = {
  name: BLIND_GOMOKU_NAME,
  rulesHelp: BLIND_GOMOKU_RULES_HELP,
  RulesPicture,
};

const pieceFor = (i: PlayerIndex) => <PigFace variant={i === 0 ? 'black' : 'pink'} size={38} />;

/** 오목과 규칙이 같고, 승부가 날 때까지 돌 색만 감춘다. */
export function BlindGomoku({ players, onExit }: GameProps): JSX.Element {
  const pair = players as [Profile, Profile];
  // 되돌리기를 거듭하면 놓은 순서, 곧 누구 돌인지가 드러나므로 두지 않는다
  const game = useTurnGame({ gameId: 'blindgomoku', rules: gomokuRules, players: pair, allowUndo: false });
  const playSound = useSound();
  const { state } = game;

  // 이기든 비기든 기권하든, 끝나면 색을 드러내고 나서 결과를 알린다
  const over = game.outcome !== null;
  const revealed = useRevealed(over, revealDuration(state));
  const { boardRef, pending, tap, action } = useTwoStep({
    state,
    over,
    onPlay: (idx) => {
      if (game.play(idx)) playSound('place');
    },
  });
  let cover: Cover | undefined;
  if (!over) cover = { kind: 'hidden' };
  else if (!revealed) cover = { kind: 'revealing', delay: (idx) => revealDelay(state, idx) };

  return (
    <TurnGameFrame
      def={INFO}
      players={pair}
      game={game}
      pieceFor={pieceFor}
      onExit={onExit}
      allowUndo={false}
      resultReady={revealed}
      actions={action}
    >
      <Board
        state={state}
        winLine={revealed ? winningLine(state) : null}
        over={over}
        cover={cover}
        boardRef={boardRef}
        pending={pending}
        onPlay={tap}
      />
    </TurnGameFrame>
  );
}

/** 홈 카드용 아이콘: 하늘 돼지 뒤에 검은 돼지와 핑크 돼지가 숨어 있다. */
export function BlindGomokuIcon({ size }: { size: number }): JSX.Element {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <g transform="translate(0 4)">
        <PigFace variant="black" size={52} />
      </g>
      <g transform="translate(48 4)">
        <PigFace variant="pink" size={52} />
      </g>
      <g transform="translate(18 32)">
        <PigFace variant="sky" size={64} />
      </g>
    </svg>
  );
}
