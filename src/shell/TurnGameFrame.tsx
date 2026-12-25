import { useEffect, useRef, useState, type CSSProperties, type JSX, type ReactNode } from 'react';
import { useLayout } from '../core/layout';
import type { GameDefinition, PlayerIndex, Profile } from '../core/types';
import { useSound } from '../core/useSound';
import type { TurnGame } from '../core/useTurnGame';
import { ConfirmDialog } from './ConfirmDialog';
import { FrameIcon } from './FrameIcon';
import { FrameActionButton, FrameMenu, FrameMenuButton, type FrameAction } from './FrameMenu';
import { ResultOverlay } from './ResultOverlay';
import { RulesDialog } from './RulesDialog';
import { useHotkeys } from './useHotkeys';
import './TurnGameFrame.css';

type OpenDialog = 'resign' | 'draw' | 'newGame' | 'rules' | 'menu' | null;

const RESULT_DELAY_MS = 1500;

// 기권은 지금 차례인 사람이 하므로, 다른 사람이 실수로 누르지 않게 그 이름을 부른다.
// 무승부 제안은 반대로 상대에게 묻는다.
const CONFIRMS = {
  resign: { message: (name: string, _other: string) => `${name}, 정말 기권할까요? 기권하면 진 걸로 기록돼요.`, yes: '기권할게요' },
  draw: { message: (name: string, other: string) => `${name}의 무승부 제안이에요. ${other}, 이 판은 비길까요?`, yes: '비길래요' },
  newGame: { message: () => '새 판을 시작할까요? 지금 판은 기록되지 않아요.', yes: '새 판 시작' },
} as const;

/**
 * 2인 턴제 게임 공통 틀: 상단바(이름, 두 플레이어, 버튼), 결과 화면, 규칙 창, 단축키.
 * 판은 children으로 받아 남은 공간 한가운데에 둔다.
 */
export function TurnGameFrame({
  def,
  players,
  game,
  pieceFor,
  onExit,
  onSetup,
  allowUndo = true,
  allowDraw = false,
  computer,
  resultReady = true,
  resultDetail,
  onReplay,
  actions,
  children,
}: {
  def: Pick<GameDefinition, 'name' | 'rulesHelp' | 'keysHelp' | 'RulesPicture'>;
  players: [Profile, Profile];
  game: TurnGame<unknown, unknown>;
  pieceFor: (i: PlayerIndex) => ReactNode;
  onExit: () => void;
  onSetup?: () => void; // 있으면 결과 화면에 '판 고르기'를 둔다(판 크기 등 옵션이 있는 게임)
  allowUndo?: boolean; // false면 되돌리기 버튼을 두지 않는다
  allowDraw?: boolean; // true면 '무승부 제안' 버튼을 둔다
  computer?: PlayerIndex; // 컴퓨터가 두는 자리. 기권은 늘 사람이 하고, 컴퓨터가 이기면 축하 대신 응원한다
  resultReady?: boolean; // false인 동안은 승부가 나도 이긴 소리와 결과 화면을 미룬다(칸 세기 등)
  resultDetail?: string; // 결과 화면에 덧붙이는 한 줄 설명
  onReplay?: (on: boolean) => void; // 있으면 결과 화면에 '복기하기'를 둔다. 결과 화면으로 돌아오면 false로 부른다
  actions?: ReactNode; // 버튼 줄 맨 앞에 두는 게임만의 버튼. 폰에서도 메뉴에 넣지 않고 바로 보인다
  children: ReactNode;
}): JSX.Element {
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const { phone } = useLayout();
  const close = () => setDialog(null);
  const finished = game.outcome !== null;
  const asker: PlayerIndex = computer === undefined ? game.current : computer === 0 ? 1 : 0; // 버튼을 누르는 사람
  const revealed = finished && resultReady; // 승부를 알려도 되는지

  // 승부를 알리는 순간에만 소리를 낸다. 처음부터 끝난 판이거나 다시 그릴 때는 내지 않는다.
  const playSound = useSound();
  const prevRevealed = useRef(revealed);
  useEffect(() => {
    if (!prevRevealed.current && revealed && game.outcome !== null) {
      playSound(game.outcome.kind === 'win' && game.outcome.winner !== computer ? 'win' : 'match');
    }
    prevRevealed.current = revealed;
  }, [revealed, game.outcome, computer, playSound]);

  // 결과 카드는 승부가 나고 잠깐 뒤에 띄운다. 그동안 이긴 줄에서 웃는 돼지들을 볼 수 있다.
  // (처음부터 끝난 판이면 바로 띄운다.) '판 보기'를 누르면 카드를 숨기고 상단바에 '결과 보기'를 둔다.
  const [cardReady, setCardReady] = useState(revealed);
  const [peeking, setPeeking] = useState(false);
  const [wasRevealed, setWasRevealed] = useState(revealed);
  if (wasRevealed !== revealed) {
    // 새 판이 되면 다음 승부를 위해 처음 상태로 되돌린다(렌더 중 조정: 카드가 한 번도 번쩍이지 않는다)
    setWasRevealed(revealed);
    if (!revealed) {
      setCardReady(false);
      setPeeking(false);
    }
  }
  useEffect(() => {
    if (!revealed) return;
    const t = setTimeout(() => setCardReady(true), RESULT_DELAY_MS);
    return () => clearTimeout(t);
  }, [revealed]);
  const showCard = revealed && cardReady && !peeking;

  // 창이 열려 있으면 단축키를 끈다. Esc는 창이 스스로 닫는다.
  useHotkeys(
    dialog
      ? {}
      : {
          'ctrl+z': () => {
            if (game.canUndo) game.undo();
          },
          escape: onExit,
          f1: () => setDialog('rules'),
        },
  );

  // 끝난 판은 이미 기록됐으니 새 판을 바로 시작한다
  const askNewGame = () => (finished ? game.newGame() : setDialog('newGame'));

  // 폰에서는 ☰ 메뉴에 들어가는 버튼들
  const more: FrameAction[] = [
    { icon: 'restart', label: '새 판', onClick: askNewGame },
    { icon: 'flag', label: '기권', disabled: finished, onClick: () => setDialog('resign') },
    ...(allowDraw && !(finished && peeking)
      ? [{ icon: 'draw', label: '무승부 제안', disabled: finished, onClick: () => setDialog('draw') } as const]
      : []),
    { icon: 'rules', label: '규칙', keys: 'F1', onClick: () => setDialog('rules') },
    { icon: 'home', label: '홈', keys: 'Escape', onClick: onExit },
  ];

  return (
    <div className="frame">
      <header className="frame-bar">
        <h1 className="frame-bar__title">{def.name}</h1>

        <ol className="frame-players" aria-label="플레이어">
          {players.map((p, i) => {
            const isTurn = !finished && game.current === i;
            return (
              <li
                key={p.id}
                className="frame-player"
                aria-current={isTurn ? 'true' : undefined}
                style={{ '--player-color': p.color } as CSSProperties}
              >
                <span className="frame-player__piece">{pieceFor(i as PlayerIndex)}</span>
                <span className="frame-player__name">{p.name}</span>
                <span className="frame-player__turn">차례!</span>
              </li>
            );
          })}
        </ol>

        <nav className="frame-bar__buttons" aria-label="게임 메뉴">
          {actions}
          {finished && peeking && (
            <button
              type="button"
              className="frame-btn frame-btn--primary frame-btn--result"
              autoFocus
              onClick={() => {
                setPeeking(false);
                onReplay?.(false);
              }}
            >
              <FrameIcon name="star" />
              <span>결과 보기</span>
            </button>
          )}
          {allowUndo && (
            <button
              type="button"
              className="frame-btn"
              disabled={!game.canUndo}
              aria-keyshortcuts="Control+Z"
              onClick={game.undo}
            >
              <FrameIcon name="undo" />
              <span>되돌리기</span>
            </button>
          )}
          {!phone && more.map((a) => <FrameActionButton key={a.label} {...a} />)}
        </nav>
        {phone && <FrameMenuButton onClick={() => setDialog('menu')} />}
      </header>

      <main className="frame-board">
        {children}
        {showCard && game.outcome && (
          <ResultOverlay
            outcome={game.outcome}
            players={players}
            pieceFor={pieceFor}
            detail={resultDetail}
            computer={computer}
            onAgain={game.newGame}
            onHome={onExit}
            onSetup={onSetup}
            onPeek={() => setPeeking(true)}
            onReplay={
              onReplay &&
              (() => {
                setPeeking(true);
                onReplay(true);
              })
            }
          />
        )}
      </main>

      {(dialog === 'resign' || dialog === 'draw' || dialog === 'newGame') && (
        <ConfirmDialog
          key={dialog}
          message={CONFIRMS[dialog].message(players[asker].name, players[asker === 0 ? 1 : 0].name)}
          yes={CONFIRMS[dialog].yes}
          onYes={{ resign: game.resign, draw: game.agreeDraw, newGame: game.newGame }[dialog]}
          onClose={close}
        />
      )}
      {dialog === 'menu' && <FrameMenu actions={more} onClose={close} />}
      {dialog === 'rules' && (
        <RulesDialog
          name={def.name}
          rulesHelp={def.rulesHelp}
          keysHelp={def.keysHelp}
          picture={def.RulesPicture && <def.RulesPicture />}
          canUndo={allowUndo}
          onClose={close}
        />
      )}
    </div>
  );
}
