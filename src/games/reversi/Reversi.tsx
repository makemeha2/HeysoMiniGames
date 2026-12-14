import { useEffect, useMemo, useRef, type CSSProperties, type JSX } from 'react';
import { PigFace } from '../../art/PigFace';
import { useAppData } from '../../core/AppDataContext';
import type { GameDefinition, GameProps, PlayerIndex, Profile } from '../../core/types';
import { useSound } from '../../core/useSound';
import { useTurnGame } from '../../core/useTurnGame';
import { TurnGameFrame } from '../../shell/TurnGameFrame';
import { Board } from './Board';
import { PigPiece } from './Disc';
import { RulesPicture } from './RulesPicture';
import { countDiscs, reversiRules } from './rules';
import './reversi.css';

export const REVERSI_NAME = '리버시';
export const REVERSI_RULES_HELP =
  '검은 돼지와 핑크 돼지가 번갈아 원판을 하나씩 놓아요. 검은 돼지가 먼저 시작해요.\n\n' +
  '내 원판 두 개 사이에 상대 원판을 끼우도록 놓아야 해요. 끼인 원판은 모두 뒤집혀서 내 색이 돼요. 가로, 세로, 대각선 모두 돼요.\n\n' +
  '상대 원판을 하나도 뒤집을 수 없는 칸에는 놓을 수 없어요. 둘 곳이 없으면 차례를 건너뛰어요.\n\n' +
  '둘 다 더 둘 곳이 없으면 끝나요. 원판이 더 많은 쪽이 이겨요.';

const INFO: Pick<GameDefinition, 'name' | 'rulesHelp' | 'RulesPicture'> = {
  name: REVERSI_NAME,
  rulesHelp: REVERSI_RULES_HELP,
  RulesPicture,
};

const PASS_SOUND_DELAY_MS = 450;

const pieceFor = (i: PlayerIndex) => <PigPiece color={i} size={38} />;

export function Reversi({ players, onExit }: GameProps): JSX.Element {
  const pair = players as [Profile, Profile];
  const game = useTurnGame({ gameId: 'reversi', rules: reversiRules, players: pair, allowUndo: true });
  const { showHints } = useAppData().data.settings;
  const playSound = useSound();
  const { state, lastMoveIndex } = game;
  const over = game.outcome !== null;
  const legal = useMemo(() => new Set(reversiRules.legalMoves(state)), [state]);
  const counts = countDiscs(state);
  // 둘 곳이 없어서 끝났는지(기권이 아니라)
  const naturalEnd = reversiRules.outcome(state) !== null;
  // 승부가 나면 이긴 색 돼지는 웃고 진 색 돼지는 운다(무승부면 그대로)
  const winner = game.outcome?.kind === 'win' ? game.outcome.winner : null;

  // 방금 둔 수로 상대가 패스하게 되면 "킁?" 소리. 되돌리기나 이어서 하기에서는 내지 않는다.
  const seenIndex = useRef(lastMoveIndex);
  useEffect(() => {
    const forward = lastMoveIndex > seenIndex.current;
    seenIndex.current = lastMoveIndex;
    if (!forward || state.passed === null) return;
    const t = setTimeout(() => playSound('oops'), PASS_SOUND_DELAY_MS);
    return () => clearTimeout(t);
  }, [lastMoveIndex, state.passed, playSound]);

  let notice: string | null = null;
  if (naturalEnd) {
    notice = state.board.includes(null) ? '둘 다 둘 곳이 없어서 끝났어요!' : '판이 꽉 찼어요!';
  } else if (state.passed !== null && !over) {
    notice = `${pair[state.passed].name} 차례는 건너뛰어요. 둘 곳이 없어요! ${pair[state.turn].name}, 한 번 더!`;
  }

  return (
    <TurnGameFrame def={INFO} players={pair} game={game} pieceFor={pieceFor} onExit={onExit}>
      <div className="reversi">
        <div className="reversi-info">
          <ol className="reversi-score" aria-label="원판 수">
            {pair.map((p, i) => (
              <li
                key={p.id}
                className="reversi-score__item"
                style={{ '--player-color': p.color } as CSSProperties}
              >
                <PigPiece color={i as PlayerIndex} size={30} />
                <span className="reversi-score__name">{p.name}</span>
                <span className="reversi-score__count" aria-label={`${counts[i]}개`}>
                  {counts[i]}
                </span>
              </li>
            ))}
          </ol>
          <p className="reversi-notice" role="status">
            {notice}
          </p>
        </div>
        <div className="reversi-area">
          <Board
            state={state}
            lastMoveIndex={lastMoveIndex}
            legal={legal}
            showHints={showHints}
            over={over}
            winner={winner}
            onPlay={(idx) => {
              if (game.play(idx)) playSound('place');
              else playSound('oops');
            }}
          />
        </div>
      </div>
    </TurnGameFrame>
  );
}

/** 홈 카드용 아이콘: 검은 돼지 옆에서 핑크 돼지가 빙글 뒤집히는 중이다. */
export function ReversiIcon({ size }: { size: number }): JSX.Element {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <g transform="translate(0 20)">
        <PigFace variant="black" size={58} />
      </g>
      <g transform="translate(60 22) scale(0.5 1)">
        <PigFace variant="pink" expression="joy" size={58} />
      </g>
      <path
        d="M58 16 Q76 2 92 16"
        fill="none"
        stroke="#E5779F"
        strokeWidth={5}
        strokeLinecap="round"
      />
      <path d="M86 9 L93 17 L83 20" fill="none" stroke="#E5779F" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
