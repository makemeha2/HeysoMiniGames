import { useEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import { useAppData } from '../core/AppDataContext';
import { formatElapsed } from '../core/time';
import { useLayout } from '../core/layout';
import type { GameDefinition } from '../core/types';
import type { PuzzleGame } from '../core/usePuzzleGame';
import { useSound } from '../core/useSound';
import { ConfirmDialog } from './ConfirmDialog';
import { FrameIcon } from './FrameIcon';
import { FrameActionButton, FrameMenu, FrameMenuButton, type FrameAction } from './FrameMenu';
import { PuzzleResult } from './PuzzleResult';
import { RulesDialog } from './RulesDialog';
import { useHotkeys } from './useHotkeys';
import './TurnGameFrame.css';
import './PuzzleFrame.css';

type OpenDialog = 'newGame' | 'rules' | 'menu' | null;

const RESULT_DELAY_MS = 1000;

/**
 * 1인 퍼즐 공통 틀: 상단바(이름, 시간, 버튼), 일시정지 덮개, 결과 화면, 규칙 창, 단축키.
 * 판은 children, 판 옆은 side, 판 아래(숫자판 등)는 below로 받는다.
 */
export function PuzzleFrame({
  def,
  subtitle,
  game,
  tools,
  side,
  below,
  hotkeys,
  onExit,
  onSetup,
  children,
}: {
  def: Pick<GameDefinition, 'name' | 'rulesHelp' | 'keysHelp' | 'RulesPicture'>;
  subtitle: string;
  game: PuzzleGame<unknown, unknown, unknown>;
  tools?: ReactNode;
  side?: ReactNode;
  below?: ReactNode;
  hotkeys?: Record<string, () => void>; // 게임 전용 단축키. 창이 열렸거나 일시정지 중이면 끈다
  onExit: () => void;
  onSetup: () => void;
  children: ReactNode;
}): JSX.Element {
  const { data } = useAppData();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const { mode, phone } = useLayout();
  const close = () => setDialog(null);
  const { solved, paused } = game;

  // 다 푸는 순간에만 소리를 낸다. 처음부터 다 푼 판이거나 다시 그릴 때는 내지 않는다.
  const playSound = useSound();
  const prevSolved = useRef(solved);
  useEffect(() => {
    if (!prevSolved.current && solved) playSound('win');
    prevSolved.current = solved;
  }, [solved, playSound]);

  // 결과 카드는 다 풀고 잠깐 뒤에 띄운다. (처음부터 다 푼 판이면 바로 띄운다.)
  const [cardReady, setCardReady] = useState(solved);
  const [wasSolved, setWasSolved] = useState(solved);
  if (wasSolved !== solved) {
    // 새 판이 되면 다음을 위해 처음 상태로 되돌린다(렌더 중 조정: 카드가 한 번도 번쩍이지 않는다)
    setWasSolved(solved);
    if (!solved) setCardReady(false);
  }
  useEffect(() => {
    if (!solved) return;
    const t = setTimeout(() => setCardReady(true), RESULT_DELAY_MS);
    return () => clearTimeout(t);
  }, [solved]);
  const showCard = solved && cardReady && game.result !== null;

  // 창이 열려 있으면 단축키를 끈다(Esc는 창이 스스로 닫는다). 일시정지 중에는 판 단축키와 되돌리기도 끈다.
  const gameKeys = dialog || paused ? {} : hotkeys;
  useHotkeys(
    dialog
      ? {}
      : {
          ...gameKeys,
          'ctrl+z': () => {
            if (!paused && game.canUndo) game.undo();
          },
          escape: onExit,
          f1: () => setDialog('rules'),
        },
  );

  // 다 푼 판은 이미 기록됐으니 새 판을 바로 시작한다
  const askNewGame = () => (solved ? game.newGame() : setDialog('newGame'));

  // 폰에서는 ☰ 메뉴에 들어가는 버튼들
  const more: FrameAction[] = [
    { icon: 'restart', label: '새 판', onClick: askNewGame },
    { icon: 'rules', label: '규칙', keys: 'F1', onClick: () => setDialog('rules') },
    { icon: 'home', label: '홈', keys: 'Escape', onClick: onExit },
  ];

  return (
    <div className="frame">
      <header className="frame-bar puzzle-bar">
        <div className="puzzle-bar__heading">
          <h1 className="frame-bar__title">{def.name}</h1>
          <span className="puzzle-bar__subtitle">{subtitle}</span>
        </div>

        <div className="puzzle-bar__time">
          {data.settings.showTimer && (
            <span className="puzzle-time" aria-label="걸린 시간">
              <FrameIcon name="clock" />
              <span>{formatElapsed(game.elapsedMs)}</span>
            </span>
          )}
        </div>

        <nav className="frame-bar__buttons" aria-label="게임 메뉴">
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
          {tools}
          {!paused && (
            <button type="button" className="frame-btn" disabled={solved} onClick={game.pause}>
              <FrameIcon name="pause" />
              <span>일시정지</span>
            </button>
          )}
          {!phone && more.map((a) => <FrameActionButton key={a.label} {...a} />)}
        </nav>
        {phone && <FrameMenuButton onClick={() => setDialog('menu')} />}
      </header>

      <main className="frame-board puzzle-main">
        <div className="puzzle-stage">
          <div className="puzzle-play">
            <div className="puzzle-play__board">
              {/* 일시정지 중에는 판을 숨기되(엿보기 방지) 상태는 그대로 둔다 */}
              <div className={paused ? 'puzzle-play__grid puzzle-play__grid--hidden' : 'puzzle-play__grid'} inert={paused}>
                {children}
              </div>
              {paused && (
                <div className="puzzle-pause">
                  <p className="puzzle-pause__text">쉬는 중이에요</p>
                  <button
                    type="button"
                    className="frame-btn frame-btn--primary frame-btn--big"
                    autoFocus
                    onClick={game.resume}
                  >
                    <FrameIcon name="play" size={26} />
                    <span>계속하기</span>
                  </button>
                </div>
              )}
            </div>
            {side && <aside className="puzzle-play__side">{side}</aside>}
          </div>
          {/* 폰·태블릿에서는 쉬는 동안에도 자리를 지켜서 판 크기가 흔들리지 않게 한다 */}
          {below && (!paused || mode !== 'desktop') && (
            <div className={`puzzle-play__below${paused ? ' puzzle-play__grid--hidden' : ''}`} inert={paused}>
              {below}
            </div>
          )}
        </div>

        {showCard && game.result && (
          <PuzzleResult
            result={game.result}
            hintUsed={game.hintUsed}
            onAgain={game.newGame}
            onSetup={onSetup}
            onHome={onExit}
          />
        )}
      </main>

      {dialog === 'newGame' && (
        <ConfirmDialog
          message="새 판을 시작할까요? 지금 판은 기록되지 않아요."
          yes="새 판 시작"
          onYes={game.newGame}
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
          onClose={close}
        />
      )}
    </div>
  );
}
