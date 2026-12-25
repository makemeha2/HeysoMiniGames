import { useEffect, useRef, useState, type JSX } from 'react';
import { Mascot } from '../../art/Mascot';
import { PigFace, type PigExpression } from '../../art/PigFace';
import { useAppData } from '../../core/AppDataContext';
import type { GameDefinition, GameProps } from '../../core/types';
import { usePuzzleGame, type PuzzleGame } from '../../core/usePuzzleGame';
import { useSound } from '../../core/useSound';
import { FrameIcon } from '../../shell/FrameIcon';
import { PuzzleFrame } from '../../shell/PuzzleFrame';
import { Board } from './Board';
import { getGeometry } from './geometry';
import { findHint, hintAction, hintMessage } from './hint';
import { isLevel, LEVELS } from './levels';
import { NumberPad } from './NumberPad';
import { RulesPicture } from './RulesPicture';
import {
  completedUnits,
  isFullWithConflicts,
  sudokuRules,
  wrongCells,
  type SudokuAction,
  type SudokuState,
} from './rules';
import './sudoku.css';

export const SUDOKU_NAME = '스도쿠';
export const SUDOKU_RULES_HELP =
  '가로줄, 세로줄, 굵은 선으로 묶인 상자 안에 숫자가 한 번씩만 들어가도록 빈칸을 채워요.\n\n' +
  '메모 버튼을 켜면 숫자를 쓰는 대신 그 칸에 들어갈 것 같은 숫자를 작게 적어 둘 수 있어요. 숫자를 쓰면 같은 줄과 상자에 적어 둔 그 숫자 메모는 저절로 지워져요.\n\n' +
  '막히면 힌트를 눌러요. 돼지가 이유와 함께 한 칸을 알려 줘요. 틀린 숫자가 있으면 그 칸을 먼저 짚어 줘요. 9×9에서 힌트를 쓴 판은 최고 기록에 들어가지 않아요.';
export const SUDOKU_KEYS_HELP = '방향키 이동 · 숫자키 쓰기 · Backspace 지우기 · N 메모';

const INFO: Pick<GameDefinition, 'name' | 'rulesHelp' | 'keysHelp' | 'RulesPicture'> = {
  name: SUDOKU_NAME,
  rulesHelp: SUDOKU_RULES_HELP,
  keysHelp: SUDOKU_KEYS_HELP,
  RulesPicture,
};

const DEFAULT_MESSAGE = '같이 풀어 보자!';
const FULL_MESSAGE = '다 채웠는데 어딘가 숫자가 겹쳐! 힌트로 찾아볼까?';
const FLASH_MS = 800;
const HINT_MARK_MS = 2000;
const NONE: ReadonlySet<number> = new Set();

// 판 모양을 글자 하나로. 힌트 말은 이 모양이 그대로일 때만 보인다(다음 행동이나 되돌리기로 사라진다).
const stateKey = (s: SudokuState) => `${s.values}|${s.notes.join(',')}`;

const firstEmpty = (s: SudokuState) => Math.max(0, s.values.indexOf('0'));

interface Said {
  text: string;
  expression: PigExpression;
  key: string;
}

export function Sudoku({ players, options, onExit, onSetup }: GameProps): JSX.Element {
  const profile = players[0];
  const level = isLevel(options.level) ? options.level : 'p4';
  const { data } = useAppData();
  const { showHints, showMistakes } = data.settings;
  const game = usePuzzleGame({
    gameId: 'sudoku',
    rules: sudokuRules,
    profile,
    options,
    recordKey: level,
    bestTime: LEVELS[level].bestTime,
  });
  const playSound = useSound();
  const { puzzle, state, solved, paused } = game;
  const n = puzzle.size;
  const geo = getGeometry(n);
  const locked = solved || paused;

  const [selected, setSelected] = useState(() => firstEmpty(state));
  const [memo, setMemo] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  const [hinted, setHinted] = useState(NONE);
  const [flashing, setFlashing] = useState(NONE);

  // 새 판이 되면 첫 빈칸을 고르고 말과 강조를 지운다(렌더 중 조정)
  const [puzzleFor, setPuzzleFor] = useState(puzzle);
  if (puzzleFor !== puzzle) {
    setPuzzleFor(puzzle);
    setSelected(firstEmpty(state));
    setSaid(null);
    setHinted(NONE);
    setFlashing(NONE);
  }

  // 반짝임과 힌트 강조는 잠깐만. 나가면 남은 타이머를 지운다.
  const timers = useRef({ flash: 0, hint: 0 });
  useEffect(() => {
    const t = timers.current;
    return () => {
      clearTimeout(t.flash);
      clearTimeout(t.hint);
    };
  }, []);
  const showFor = (which: 'flash' | 'hint', cells: number[], ms: number) => {
    const set = which === 'flash' ? setFlashing : setHinted;
    clearTimeout(timers.current[which]);
    set(new Set(cells));
    timers.current[which] = window.setTimeout(() => set(NONE), ms);
  };

  // 숫자를 쓴 뒤: 소리, 줄 완성 반짝임
  const afterSet = (before: SudokuState, action: Extract<SudokuAction, { type: 'set' }>) => {
    const after = sudokuRules.apply(puzzle, before, action);
    const done = completedUnits(puzzle, before, after);
    const wrong = showMistakes && puzzle.solution[action.cell] !== String(action.digit);
    // 마지막 칸이면 완성 소리(win)가 따로 나므로 겹치지 않게 한다. 틀린 소리는 그대로.
    if (wrong) playSound('oops');
    else if (!sudokuRules.isSolved(puzzle, after)) playSound(done.length > 0 ? 'match' : 'place');
    if (done.length > 0) showFor('flash', done.flatMap((u) => geo.units[u]), FLASH_MS);
    return after;
  };

  const write = (digit: number) => {
    if (locked || digit > n) return;
    if (memo) {
      game.act({ type: 'toggleNote', cell: selected, digit });
      return;
    }
    const action = { type: 'set', cell: selected, digit } as const;
    if (game.act(action)) afterSet(state, action);
  };

  const erase = () => {
    if (!locked) game.act({ type: 'erase', cell: selected });
  };

  const giveHint = () => {
    if (locked) return;
    const hint = findHint(puzzle, state);
    game.markHint();
    const action = hintAction(hint);
    let after = state;
    if (action?.type === 'set' && game.act(action, { viaHint: true })) after = afterSet(state, action);
    setSaid({ text: hintMessage(hint, geo), expression: 'thinking', key: stateKey(after) });
    if (hint.kind === 'single') {
      setSelected(hint.step.cell);
      // 그 칸에 못 들어가는 숫자들이 보이도록, 가로·세로·상자 이웃을 모두 강조한다
      const area =
        hint.step.technique === 'nakedSingle' ? geo.peers[hint.step.cell] : geo.units[hint.step.unit];
      showFor('hint', [...area, hint.step.cell], HINT_MARK_MS);
    } else if (hint.kind === 'wrong' || hint.kind === 'reveal') {
      setSelected(hint.cell);
      showFor('hint', [hint.cell], HINT_MARK_MS);
    }
  };

  const move = (dr: number, dc: number) =>
    setSelected((cell) => {
      const r = Math.floor(cell / n) + dr;
      const c = (cell % n) + dc;
      return r < 0 || r >= n || c < 0 || c >= n ? cell : r * n + c;
    });

  const hotkeys: Record<string, () => void> = {
    arrowup: () => move(-1, 0),
    arrowdown: () => move(1, 0),
    arrowleft: () => move(0, -1),
    arrowright: () => move(0, 1),
    backspace: erase,
    delete: erase,
    0: erase,
    n: () => setMemo((m) => !m),
  };
  for (let d = 1; d <= 9; d++) hotkeys[String(d)] = () => write(d);

  // 말풍선: 방금 한 힌트 말 → 꽉 찼는데 겹침 → 기본 말
  const fresh = said !== null && said.key === stateKey(state) ? said : null;
  const full = isFullWithConflicts(puzzle, state);
  const message = fresh?.text ?? (full ? FULL_MESSAGE : DEFAULT_MESSAGE);
  const expression: PigExpression =
    flashing.size > 0 ? 'joy' : fresh ? fresh.expression : full ? 'surprised' : 'normal';

  const mistakes = showMistakes ? new Set(wrongCells(puzzle, state)) : NONE;

  return (
    <PuzzleFrame
      def={INFO}
      subtitle={`${LEVELS[level].label} · ${profile.name}`}
      game={game as PuzzleGame<unknown, unknown, unknown>}
      tools={
        <>
          <button type="button" className="frame-btn" disabled={locked} onClick={giveHint}>
            <FrameIcon name="bulb" />
            <span>힌트</span>
          </button>
          <button
            type="button"
            className="frame-btn sudoku-memo"
            aria-pressed={memo}
            aria-keyshortcuts="N"
            disabled={locked}
            onClick={() => setMemo((m) => !m)}
          >
            <FrameIcon name="pencil" />
            <span>메모</span>
          </button>
        </>
      }
      side={
        <div className="sudoku-side">
          <Mascot expression={expression} message={message} />
        </div>
      }
      below={<NumberPad size={n} values={state.values} onDigit={write} onErase={erase} />}
      hotkeys={hotkeys}
      onExit={onExit}
      onSetup={onSetup}
    >
      <Board
        puzzle={puzzle}
        state={state}
        selected={selected}
        showHints={showHints}
        mistakes={mistakes}
        hinted={hinted}
        flashing={flashing}
        onSelect={setSelected}
      />
    </PuzzleFrame>
  );
}

/** 홈 카드용 아이콘: 3×3 칸 위에 작은 핑크 돼지 얼굴 */
export function SudokuIcon({ size }: { size: number }): JSX.Element {
  const lines = [1, 2].map((i) => 8 + i * 24);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <rect x={8} y={8} width={72} height={72} rx={10} fill="#ffffff" stroke="#5a3e4b" strokeWidth={4} />
      {lines.map((p) => (
        <g key={p} stroke="#5a3e4b" strokeWidth={2.5}>
          <line x1={p} y1={8} x2={p} y2={80} />
          <line x1={8} y1={p} x2={80} y2={p} />
        </g>
      ))}
      <g fill="#5a3e4b" fontSize={17} fontWeight={700} textAnchor="middle" dominantBaseline="central">
        <text x={20} y={20}>
          1
        </text>
        <text x={44} y={44}>
          5
        </text>
        <text x={68} y={20}>
          9
        </text>
        <text x={20} y={68}>
          3
        </text>
      </g>
      <g transform="translate(50 50)">
        <PigFace variant="pink" size={48} />
      </g>
    </svg>
  );
}
