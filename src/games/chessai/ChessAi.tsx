import { useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { levelStatsKey } from '../../core/profiles';
import { COMPUTER_ID, type GameDefinition, type GameProps, type PlayerIndex, type Profile } from '../../core/types';
import { useSound } from '../../core/useSound';
import { useTurnGame } from '../../core/useTurnGame';
import { CHESS_KEYS_HELP, CHESS_RULES_HELP } from '../chess/Chess';
import { ChessPiece } from '../chess/ChessPiece';
import { ChessTable } from '../chess/ChessTable';
import { RulesPicture } from '../chess/RulesPicture';
import { chessRules, targetsFrom } from '../chess/rules';
import { startEngine, type Engine } from './engine';
import { isLevel, LEVELS } from './levels';

export const CHESSAI_ID = 'chessai';
export const CHESSAI_NAME = '컴퓨터와 체스';
export const CHESSAI_RULES_HELP =
  '컴퓨터 돼지와 체스를 둬요. 아기 돼지가 가장 쉽고, 꼬마 돼지, 똑똑 돼지, 박사 돼지로 갈수록 잘 둬요.\n\n' +
  '두기 전에 살펴봐요. 내 말이 잡힐 수 있나요? 공짜로 잡을 수 있는 상대 말이 있나요?\n\n' +
  '되돌리기를 누르면 컴퓨터가 둔 수와 내가 둔 수를 함께 되돌려요.\n\n' +
  CHESS_RULES_HELP;

const INFO: Pick<GameDefinition, 'name' | 'rulesHelp' | 'keysHelp' | 'RulesPicture'> = {
  name: CHESSAI_NAME,
  rulesHelp: CHESSAI_RULES_HELP,
  keysHelp: CHESS_KEYS_HELP,
  RulesPicture,
};

const THINK_MS = 1000; // 컴퓨터가 생각하는 모습을 보이는 시간
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export function ChessAi({ players, options, onExit, onSetup }: GameProps): JSX.Element {
  const level = isLevel(options.level) ? options.level : '1';
  const computer: PlayerIndex = options.side === '1' ? 0 : 1;
  const rival = LEVELS.find((l) => l.id === level)!.name;
  const pair = useMemo<[Profile, Profile]>(() => {
    const pig: Profile = { id: COMPUTER_ID, name: rival, color: '#7FB8D8' };
    return computer === 0 ? [pig, players[0]] : [players[0], pig];
  }, [computer, rival, players]);

  const game = useTurnGame({
    gameId: CHESSAI_ID,
    rules: chessRules,
    players: pair,
    allowUndo: true,
    options,
    computer: { seat: computer, statsKey: levelStatsKey(CHESSAI_ID, level) },
  });
  const { state, play } = game;
  const playSound = useSound();
  const thinking = game.outcome === null && game.current === computer;

  // 엔진이 멈추면 새로 켤 수 있게 몇 번째 엔진인지 센다
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const engine = useRef<Engine | null>(null);
  useEffect(() => {
    const started = startEngine();
    engine.current = started;
    return () => started.stop();
  }, [attempt]);

  useEffect(() => {
    if (!thinking) return;
    let alive = true; // 되돌리거나 새 판을 하면 그 전에 생각하던 수는 버린다
    Promise.all([engine.current!.think(state.fen, level), wait(THINK_MS)]).then(
      ([move]) => {
        if (!alive) return;
        const capture = targetsFrom(state, move.from).get(move.to)?.capture ?? false;
        const ok = play(move);
        setFailed(!ok);
        if (ok) playSound(capture ? 'thump' : 'place');
      },
      () => {
        if (alive) setFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [thinking, state, level, attempt, play, playSound]);

  const waiting = failed ? (
    <>
      <span>{rival}가 잠들었어요</span>
      <button
        type="button"
        className="btn btn--primary"
        onClick={() => {
          setFailed(false);
          setAttempt((n) => n + 1);
        }}
      >
        깨우기
      </button>
    </>
  ) : (
    `${rival}가 생각하고 있어요…`
  );

  return (
    <ChessTable
      def={INFO}
      players={pair}
      options={options}
      game={game}
      computer={computer}
      waiting={waiting}
      onExit={onExit}
      onSetup={onSetup}
    />
  );
}

/** 홈 카드용 아이콘: 모니터 안의 갈색 킹 돼지와 마주 보는 분홍 폰 돼지 */
export function ChessAiIcon({ size }: { size: number }): JSX.Element {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <path d="M44 66 H70 V80 H44Z" fill="#5E8FB0" />
      <rect x={36} y={78} width={42} height={8} rx={4} fill="#4A7795" />
      <rect x={18} y={6} width={78} height={64} rx={10} fill="#7FB8D8" stroke="#4A7795" strokeWidth={4} />
      <rect x={27} y={14} width={60} height={48} rx={5} fill="#F4F8E8" />
      <svg x={34} y={14} width={48} height={48}>
        <ChessPiece type="k" owner={1} />
      </svg>
      <svg x={0} y={46} width={50} height={50}>
        <ChessPiece type="p" owner={0} />
      </svg>
    </svg>
  );
}
