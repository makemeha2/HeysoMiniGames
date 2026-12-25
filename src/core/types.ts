import type { ComponentType } from 'react';

export type PlayerIndex = 0 | 1;
export type Outcome = { kind: 'win'; winner: PlayerIndex } | { kind: 'draw' } | null;

export interface TurnBasedRules<S, M> {
  init(): S;
  currentPlayer(s: S): PlayerIndex;
  isLegal(s: S, m: M): boolean;
  apply(s: S, m: M): S; // 불변: 새 상태를 반환한다
  outcome(s: S): Outcome; // 승부가 안 났으면 null
  legalMoves(s: S): M[];
  // 저장소에서 읽은 값이 이 게임의 상태 모양인지. 있으면 이어서 하기 전에 모든 수를 검사한다.
  isValidState?(s: unknown): s is S;
}

// 1인 퍼즐 규칙. P = 문제(처음 판과 답), S = 지금 판, A = 한 번의 행동
export interface PuzzleRules<P, S, A> {
  create(options: Record<string, string>, random: () => number): P;
  start(p: P): S;
  apply(p: P, s: S, a: A): S; // 바뀌지 않으면 같은 객체
  isSolved(p: P, s: S): boolean;
  // 저장소에서 읽은 값이 이 게임의 문제/판 모양인지
  isValidPuzzle(v: unknown): v is P;
  isValidState(p: P, v: unknown): v is S;
}

export interface Profile {
  id: string;
  name: string;
  color: string;
}

/** 컴퓨터와 두는 게임에서 컴퓨터 자리의 프로필 id. 저장에는 남지만 프로필 목록에는 없다 */
export const COMPUTER_ID = 'computer';

// 게임이 시작 전에 고르게 하는 옵션(난이도 등)
export interface OptionSpec {
  id: string;
  label: string;
  // color가 있으면 글자 앞에 그 색을 칠해 보여 준다
  choices: { value: string; label: string; color?: string }[];
  default: string;
  seat?: PlayerIndex; // 한 사람만의 옵션이면 그 자리. 화면에서 그 사람 이름을 함께 보여 준다
  differsFrom?: string; // 이 id의 옵션에서 고른 값은 고를 수 없다(두 사람의 색이 겹치지 않게)
}

export interface GameProps {
  players: Profile[];
  options: Record<string, string>;
  onExit: () => void;
  // 같은 플레이어로 옵션 고르기 단계로 돌아간다(옵션이 없는 게임이면 플레이어 고르기로)
  onSetup: () => void;
}

export interface GameDefinition {
  id: string; // 소문자 영문, 폴더명과 같음
  name: string; // '오목'
  category: 'duo' | 'solo';
  playerCount: 1 | 2;
  order: number; // 홈 화면 정렬용
  description: string; // 한 줄 소개
  rulesHelp: string; // 규칙 설명(문단은 빈 줄로 구분)
  keysHelp?: string; // 키보드 조작 안내. 데스크톱 배치의 규칙 창에서만 마지막 문단으로 보인다
  Icon: ComponentType<{ size: number }>;
  options?: OptionSpec[];
  seatLabels?: [string, string]; // 플레이어 고르기의 자리 이름. 없으면 '흑(먼저)', '백'
  RulesPicture?: ComponentType; // 규칙 창에 넣는 그림
  Component: ComponentType<GameProps>;
}
