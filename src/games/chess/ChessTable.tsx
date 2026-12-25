import { useMemo, useState, type JSX, type ReactNode } from 'react';
import type { GameDefinition, GameProps, PlayerIndex, Profile } from '../../core/types';
import { useSound } from '../../core/useSound';
import type { TurnGame } from '../../core/useTurnGame';
import { TurnGameFrame } from '../../shell/TurnGameFrame';
import { Board } from './Board';
import { ChessPiece } from './ChessPiece';
import { AGREED_TEXT, describeMove, END_TEXT, listWithSubject } from './look';
import { PromotionPopup } from './PromotionPopup';
import { ReplayBar } from './ReplayBar';
import {
  capturesOf,
  endReason,
  isCheck,
  piecesOf,
  targetsFrom,
  threatsOf,
  turnOf,
  type ChessMove,
  type ChessState,
  type Promotion,
  type Square,
  type Target,
} from './rules';
import { Taken } from './Taken';
import { useReplay } from './useReplay';
import './chess.css';

const NO_TARGETS: ReadonlyMap<Square, Target> = new Map();

const pieceFor = (i: PlayerIndex) => (
  <span className="chess-badge">
    <ChessPiece type="k" owner={i} />
  </span>
);

/** 체스 화면: 판, 안내, 위험 알림. 2인 체스와 컴퓨터와 체스가 함께 쓴다. */
export function ChessTable({
  def,
  players: pair,
  options,
  game,
  computer,
  waiting,
  onExit,
  onSetup,
}: Omit<GameProps, 'players'> & {
  def: Pick<GameDefinition, 'name' | 'rulesHelp' | 'keysHelp' | 'RulesPicture'>;
  players: [Profile, Profile];
  game: TurnGame<ChessState, ChessMove>;
  computer?: PlayerIndex; // 컴퓨터가 두는 자리. 사람이 늘 아래에 앉는다
  waiting?: ReactNode; // 컴퓨터 차례에 보여 줄 안내
}): JSX.Element {
  const showMoves = options.moves !== '0';
  const showDanger = options.danger !== '0';
  const playSound = useSound();
  const { play, history } = game;
  const finished = game.outcome !== null;
  const replay = useReplay(history, finished);
  // 복기하는 동안은 그때의 판을 보여 준다. 아래에서 state는 늘 '보이는 판'이다
  const index = replay.at ?? history.length - 1;
  const state = replay.at === null ? game.state : history[replay.at];
  const over = finished && index === history.length - 1; // 끝난 모습을 보고 있는지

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
  const away = !over && turn === computer; // 컴퓨터 차례에는 말을 고를 수 없고, 겁먹는 표시도 없다
  const pieces = useMemo(() => piecesOf(state), [state]);
  const threats = useMemo(() => threatsOf(state), [state]);
  const check = useMemo(() => isCheck(state), [state]);
  const reason = useMemo(() => endReason(state), [state]);
  const taken = useMemo(() => capturesOf(history.slice(0, index + 1)), [history, index]);
  const targets = useMemo(() => (selected ? targetsFrom(state, selected) : NO_TARGETS), [state, selected]);

  // 체크를 당한 킹은 위험 알림을 꺼도 겁먹는다. 끝난 판에서는 체크메이트를 당한 킹만 겁먹은 채 남는다
  const scared = useMemo(() => {
    const set = new Set<Square>();
    const everyone = showDanger && !over && !away;
    for (const square of threats.keys()) {
      if (everyone || (pieces.get(square)?.type === 'k' && (!over || reason === 'checkmate'))) set.add(square);
    }
    return set;
  }, [threats, pieces, showDanger, over, away, reason]);
  const attackers = useMemo(
    () => new Set(showDanger && !away && (!over || reason === 'checkmate') ? [...scared].flatMap((s) => threats.get(s) ?? []) : []),
    [showDanger, over, away, reason, scared, threats],
  );
  const arrows = (showDanger && selected && !over && threats.get(selected)) || [];

  const move = (to: Square, promotion?: Promotion) => {
    if (!selected) return;
    const capture = targets.get(to)?.capture ?? false;
    const ok = play({ from: selected, to, ...(promotion ? { promotion } : {}) });
    playSound(!ok ? 'oops' : capture ? 'thump' : 'place');
  };

  const onCell = (square: Square) => {
    if (away) return;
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
  let notice: ReactNode;
  if (over) notice = reason ? END_TEXT[reason] : game.outcome?.kind === 'draw' ? AGREED_TEXT : '여기까지!';
  else if (replay.at === 0) notice = '처음 모습이에요. 다음을 눌러 봐요';
  else if (replay.at !== null) notice = describeMove(history[index - 1], state);
  else if (away) notice = waiting;
  else if (promoting) notice = '폰이 변할 말을 골라요';
  else if (arrows.length > 0) {
    notice = `조심해요! 상대 ${listWithSubject(arrows.map((s) => pieces.get(s)!.type))} 이 말을 노리고 있어요`;
  } else if (check) notice = `${name}, 체크예요! 킹을 지켜요`;
  else if (!selected) notice = `${name}, 움직일 말을 골라요`;
  else if (showMoves && targets.size === 0) notice = '이 말은 지금 갈 곳이 없어요';
  else notice = '어디로 갈까요?';

  return (
    <TurnGameFrame
      def={def}
      players={pair}
      game={game}
      pieceFor={pieceFor}
      onExit={onExit}
      onSetup={onSetup}
      allowDraw={computer === undefined}
      computer={computer}
      resultDetail={reason ? END_TEXT[reason] : game.outcome?.kind === 'draw' ? AGREED_TEXT : undefined}
      onReplay={history.length > 1 ? replay.show : undefined}
    >
      <div className="chess">
        <div className={`chess-layout${replay.at === null ? '' : ' chess-layout--replay'}`}>
          <aside className="chess-info">
            <div className={`chess-notice${check && !over && !away ? ' chess-notice--check' : ''}`} role="status">
              {notice}
            </div>
            {showDanger && (
              <ul className="chess-legend" aria-label="위험 알림 보는 법">
                <li>
                  <span className="chess-legend__pig">
                    <ChessPiece type="p" owner={computer === undefined ? turn : computer === 0 ? 1 : 0} mood="scared" />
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
              key={replay.at === null ? 'play' : 'replay'}
              state={state}
              pieces={pieces}
              lastMoveIndex={index}
              selected={finished ? null : selected}
              targets={showMoves && !over ? targets : NO_TARGETS}
              scared={scared}
              attackers={attackers}
              arrows={arrows}
              winner={over && game.outcome?.kind === 'win' ? game.outcome.winner : null}
              blocked={finished}
              flipped={computer === 0}
              onCell={onCell}
            >
              {promoting && !over && (
                <PromotionPopup owner={turn} onPick={(p) => move(promoting, p)} onCancel={() => setPromoting(null)} />
              )}
            </Board>
          </div>
          <Taken taken={taken} bottom={computer === 0 ? 1 : 0} solo={computer !== undefined} />
          {replay.at !== null && <ReplayBar replay={replay} last={history.length - 1} />}
        </div>
      </div>
    </TurnGameFrame>
  );
}
