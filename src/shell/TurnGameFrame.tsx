import { useEffect, useRef, useState, type CSSProperties, type JSX, type ReactNode } from 'react';
import type { GameDefinition, PlayerIndex, Profile } from '../core/types';
import { useSound } from '../core/useSound';
import type { TurnGame } from '../core/useTurnGame';
import { FrameIcon } from './FrameIcon';
import { ResultOverlay } from './ResultOverlay';
import { RulesDialog } from './RulesDialog';
import { useHotkeys } from './useHotkeys';
import './TurnGameFrame.css';

type OpenDialog = 'resign' | 'newGame' | 'rules' | null;

const RESULT_DELAY_MS = 1500;

// 기권은 지금 차례인 사람이 하므로, 다른 사람이 실수로 누르지 않게 그 이름을 부른다.
const CONFIRMS = {
  resign: { message: (name: string) => `${name}, 정말 기권할까요? 기권하면 진 걸로 기록돼요.`, yes: '기권할게요' },
  newGame: { message: () => '새 판을 시작할까요? 지금 판은 기록되지 않아요.', yes: '새 판 시작' },
} as const;

/** 예/아니요 확인 창. 열려 있는 동안만 그린다. 어느 쪽을 골라도(또는 Esc) close 이벤트로 닫힌다. */
function ConfirmDialog({
  message,
  yes,
  onYes,
  onClose,
}: {
  message: string;
  yes: string;
  onYes: () => void;
  onClose: () => void;
}): JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog ref={ref} className="frame-dialog" aria-label={message} onClose={onClose}>
      <p className="frame-dialog__message">{message}</p>
      <div className="frame-dialog__actions">
        {/* 실수로 Enter를 눌러도 괜찮도록 '아니요'에 먼저 초점을 둔다 */}
        <button type="button" className="frame-btn" autoFocus onClick={() => ref.current?.close()}>
          <FrameIcon name="close" />
          <span>아니요</span>
        </button>
        <button
          type="button"
          className="frame-btn frame-btn--primary"
          onClick={() => {
            onYes();
            ref.current?.close();
          }}
        >
          <FrameIcon name="check" />
          <span>{yes}</span>
        </button>
      </div>
    </dialog>
  );
}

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
  children,
}: {
  def: Pick<GameDefinition, 'name' | 'rulesHelp' | 'RulesPicture'>;
  players: [Profile, Profile];
  game: TurnGame<unknown, unknown>;
  pieceFor: (i: PlayerIndex) => ReactNode;
  onExit: () => void;
  children: ReactNode;
}): JSX.Element {
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const close = () => setDialog(null);
  const finished = game.outcome !== null;

  // 승부가 나는 순간에만 소리를 낸다. 처음부터 끝난 판이거나 다시 그릴 때는 내지 않는다.
  const playSound = useSound();
  const prevOutcome = useRef(game.outcome);
  useEffect(() => {
    if (prevOutcome.current === null && game.outcome !== null) {
      playSound(game.outcome.kind === 'win' ? 'win' : 'match');
    }
    prevOutcome.current = game.outcome;
  }, [game.outcome, playSound]);

  // 결과 카드는 승부가 나고 잠깐 뒤에 띄운다. 그동안 이긴 줄에서 웃는 돼지들을 볼 수 있다.
  // (처음부터 끝난 판이면 바로 띄운다.) '판 보기'를 누르면 카드를 숨기고 상단바에 '결과 보기'를 둔다.
  const [cardReady, setCardReady] = useState(finished);
  const [peeking, setPeeking] = useState(false);
  const [wasFinished, setWasFinished] = useState(finished);
  if (wasFinished !== finished) {
    // 새 판이 되면 다음 승부를 위해 처음 상태로 되돌린다(렌더 중 조정: 카드가 한 번도 번쩍이지 않는다)
    setWasFinished(finished);
    if (!finished) {
      setCardReady(false);
      setPeeking(false);
    }
  }
  useEffect(() => {
    if (!finished) return;
    const t = setTimeout(() => setCardReady(true), RESULT_DELAY_MS);
    return () => clearTimeout(t);
  }, [finished]);
  const showCard = finished && cardReady && !peeking;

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
          {finished && peeking && (
            <button
              type="button"
              className="frame-btn frame-btn--primary frame-btn--result"
              autoFocus
              onClick={() => setPeeking(false)}
            >
              <FrameIcon name="star" />
              <span>결과 보기</span>
            </button>
          )}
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
          <button type="button" className="frame-btn" onClick={askNewGame}>
            <FrameIcon name="restart" />
            <span>새 판</span>
          </button>
          <button type="button" className="frame-btn" disabled={finished} onClick={() => setDialog('resign')}>
            <FrameIcon name="flag" />
            <span>기권</span>
          </button>
          <button type="button" className="frame-btn" aria-keyshortcuts="F1" onClick={() => setDialog('rules')}>
            <FrameIcon name="rules" />
            <span>규칙</span>
          </button>
          <button type="button" className="frame-btn" aria-keyshortcuts="Escape" onClick={onExit}>
            <FrameIcon name="home" />
            <span>홈</span>
          </button>
        </nav>
      </header>

      <main className="frame-board">
        {children}
        {showCard && game.outcome && (
          <ResultOverlay
            outcome={game.outcome}
            players={players}
            pieceFor={pieceFor}
            onAgain={game.newGame}
            onHome={onExit}
            onPeek={() => setPeeking(true)}
          />
        )}
      </main>

      {(dialog === 'resign' || dialog === 'newGame') && (
        <ConfirmDialog
          key={dialog}
          message={CONFIRMS[dialog].message(players[game.current].name)}
          yes={CONFIRMS[dialog].yes}
          onYes={dialog === 'resign' ? game.resign : game.newGame}
          onClose={close}
        />
      )}
      {dialog === 'rules' && (
        <RulesDialog
          name={def.name}
          rulesHelp={def.rulesHelp}
          picture={def.RulesPicture && <def.RulesPicture />}
          onClose={close}
        />
      )}
    </div>
  );
}
