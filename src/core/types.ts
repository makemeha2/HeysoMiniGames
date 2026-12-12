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

export interface Profile {
  id: string;
  name: string;
  color: string;
}

export interface GameProps {
  players: Profile[];
  onExit: () => void;
}

export interface GameDefinition {
  id: string; // 소문자 영문, 폴더명과 같음
  name: string; // '오목'
  category: 'duo' | 'solo';
  playerCount: 1 | 2;
  order: number; // 홈 화면 정렬용
  description: string; // 한 줄 소개
  rulesHelp: string; // 규칙 설명(문단은 빈 줄로 구분)
  Icon: ComponentType<{ size: number }>;
  Component: ComponentType<GameProps>;
}
