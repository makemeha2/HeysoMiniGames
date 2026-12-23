import { useMemo, useState, type JSX } from 'react';
import type { GameDefinition, GameProps, PlayerIndex, Profile } from '../../core/types';
import { useSound } from '../../core/useSound';
import { useTurnGame } from '../../core/useTurnGame';
import { TurnGameFrame } from '../../shell/TurnGameFrame';
import { Board } from './Board';
import { ChessPiece } from './ChessPiece';
import { AGREED_TEXT, END_TEXT, listWithSubject } from './look';
import { PromotionPopup } from './PromotionPopup';
import { RulesPicture } from './RulesPicture';
import {
  chessRules,
  endReason,
  isCheck,
  piecesOf,
  targetsFrom,
  threatsOf,
  turnOf,
  type Promotion,
  type Square,
  type Target,
} from './rules';
import './chess.css';

export const CHESS_NAME = '체스';
export const CHESS_RULES_HELP =
  '분홍 돼지와 갈색 돼지가 번갈아 말을 하나씩 움직여요. 분홍 돼지가 먼저예요. 상대 말이 있는 칸으로 가면 그 말을 잡아요.\n\n' +
  '킹이 잡힐 위험에 놓이면 체크예요. 꼭 킹을 지켜야 해요. 지킬 방법이 없으면 체크메이트이고, 체크메이트를 한 쪽이 이겨요.\n\n' +
  '폰이 맨 끝줄에 닿으면 퀸, 룩, 비숍, 나이트 중 하나로 변해요.\n\n' +
  '캐슬링: 킹과 룩이 아직 안 움직였고 사이가 비어 있으면, 킹을 룩 쪽으로 두 칸 옮길 때 룩이 킹을 넘어와요. 체크일 때나 킹이 지나갈 칸이 위험할 때는 못 해요.\n\n' +
  '앙파상: 상대 폰이 두 칸을 가서 내 폰 바로 옆에 서면, 바로 다음 차례에만 한 칸 간 것처럼 잡을 수 있어요.\n\n' +
  '체크가 아닌데 둘 수 있는 수가 없거나, 똑같은 판 모양이 세 번 나오거나, 남은 말로 이길 수 없으면 비겨요.\n\n' +
  '키보드로도 둘 수 있어요. 화살표로 칸을 옮기고, 스페이스로 말을 고르고 갈 칸을 정해요. 고른 말에서 스페이스를 한 번 더 누르면 취소돼요.';

const INFO: Pick<GameDefinition, 'name' | 'rulesHelp' | 'RulesPicture'> = {
  name: CHESS_NAME,
  rulesHelp: CHESS_RULES_HELP,
  RulesPicture,
};

const NO_TARGETS: ReadonlyMap<Square, Target> = new Map();

const pieceFor = (i: PlayerIndex) => (
  <span className="chess-badge">
    <ChessPiece type="k" owner={i} />
  </span>
);

export function Chess({ players, options, onExit, onSetup }: GameProps): JSX.Element {
  const pair = players as [Profile, Profile];
  const showMoves = options.moves !== '0';
  const showDanger = options.danger !== '0';
  const game = useTurnGame({ gameId: 'chess', rules: chessRules, players: pair, allowUndo: true, options });
  const playSound = useSound();
  const { state, play } = game;
  const over = game.outcome !== null;

  // 판이 바뀌면(두기, 되돌리기, 새 판) 고르던 것을 비운다
  const [selected, setSelected] = useState<Square | null>(null);
  const [promoting, setPromoting] = useState<Square | null>(null); // 승진할 폰이 갈 칸
  const [pickedOn, setPickedOn] = useState(state);
  if (pickedOn !== state) {
    setPickedOn(state);
    setSelected(null);
    setPromoting(null);
  }

  const turn = turnOf(state);
  const pieces = useMemo(() => piecesOf(state), [state]);
  const threats = useMemo(() => threatsOf(state), [state]);
  const check = useMemo(() => isCheck(state), [state]);
  const reason = useMemo(() => endReason(state), [state]);
  const targets = useMemo(() => (selected ? targetsFrom(state, selected) : NO_TARGETS), [state, selected]);

  // 체크를 당한 킹은 위험 알림을 꺼도 겁먹는다. 끝난 판에서는 체크메이트를 당한 킹만 겁먹은 채 남는다
  const scared = useMemo(() => {
    const set = new Set<Square>();
    const everyone = showDanger && !over;
    for (const square of threats.keys()) {
      if (everyone || (pieces.get(square)?.type === 'k' && (!over || reason === 'checkmate'))) set.add(square);
    }
    return set;
  }, [threats, pieces, showDanger, over, reason]);
  const attackers = useMemo(
    () => new Set(showDanger && (!over || reason === 'checkmate') ? [...scared].flatMap((s) => threats.get(s) ?? []) : []),
    [showDanger, over, reason, scared, threats],
  );
  const arrows = (showDanger && selected && !over && threats.get(selected)) || [];

  const move = (to: Square, promotion?: Promotion) => {
    if (!selected) return;
    const capture = targets.get(to)?.capture ?? false;
    const ok = play({ from: selected, to, ...(promotion ? { promotion } : {}) });
    playSound(!ok ? 'oops' : capture ? 'thump' : 'place');
  };

  const onCell = (square: Square) => {
    const target = targets.get(square);
    if (target?.promotes) setPromoting(square);
    else if (target) move(square);
    else if (square === selected) setSelected(null);
    else if (pieces.get(square)?.owner === turn) {
      playSound('click');
      setSelected(square);
    } else playSound('oops');
  };

  const name = pair[turn].name;
  let notice: string;
  if (over) notice = reason ? END_TEXT[reason] : game.outcome?.kind === 'draw' ? AGREED_TEXT : '여기까지!';
  else if (promoting) notice = '폰이 변할 말을 골라요';
  else if (arrows.length > 0) {
    notice = `조심해요! 상대 ${listWithSubject(arrows.map((s) => pieces.get(s)!.type))} 이 말을 노리고 있어요`;
  } else if (check) notice = `${name}, 체크예요! 킹을 지켜요`;
  else if (!selected) notice = `${name}, 움직일 말을 골라요`;
  else if (showMoves && targets.size === 0) notice = '이 말은 지금 갈 곳이 없어요';
  else notice = '어디로 갈까요?';

  return (
    <TurnGameFrame
      def={INFO}
      players={pair}
      game={game}
      pieceFor={pieceFor}
      onExit={onExit}
      onSetup={onSetup}
      allowDraw
      resultDetail={reason ? END_TEXT[reason] : game.outcome?.kind === 'draw' ? AGREED_TEXT : undefined}
    >
      <div className="chess">
        <aside className="chess-info">
          <p className={`chess-notice${check && !over ? ' chess-notice--check' : ''}`} role="status">
            {notice}
          </p>
          {showDanger && (
            <ul className="chess-legend" aria-label="위험 알림 보는 법">
              <li>
                <span className="chess-legend__pig">
                  <ChessPiece type="p" owner={turn} mood="scared" />
                </span>
                잡힐 수 있는 내 말
              </li>
              <li>
                <span className="chess-legend__ring" />
                그 말을 노리는 상대 말
              </li>
            </ul>
          )}
        </aside>
        <div className="chess-area">
          <Board
            state={state}
            pieces={pieces}
            lastMoveIndex={game.lastMoveIndex}
            selected={over ? null : selected}
            targets={showMoves && !over ? targets : NO_TARGETS}
            scared={scared}
            attackers={attackers}
            arrows={arrows}
            winner={game.outcome?.kind === 'win' ? game.outcome.winner : null}
            blocked={over}
            onCell={onCell}
          >
            {promoting && !over && (
              <PromotionPopup owner={turn} onPick={(p) => move(promoting, p)} onCancel={() => setPromoting(null)} />
            )}
          </Board>
        </div>
      </div>
    </TurnGameFrame>
  );
}

/** 홈 카드용 아이콘: 체스판 위의 킹 돼지와 나이트 돼지 */
export function ChessIcon({ size }: { size: number }): JSX.Element {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <rect x={4} y={4} width={92} height={92} rx={16} fill="#F4F8E8" />
      <path d="M50 4 H80 A16 16 0 0 1 96 20 V50 H50Z M4 50 H50 V96 H20 A16 16 0 0 1 4 80Z" fill="#B5D398" />
      <rect x={4} y={4} width={92} height={92} rx={16} fill="none" stroke="#8DB06C" strokeWidth={4} />
      <svg x={2} y={32} width={62} height={62}>
        <ChessPiece type="k" owner={0} />
      </svg>
      <svg x={46} y={6} width={50} height={50}>
        <ChessPiece type="n" owner={1} />
      </svg>
    </svg>
  );
}
