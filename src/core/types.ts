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
