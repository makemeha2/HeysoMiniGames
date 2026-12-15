import type { ComponentType } from 'react';

/** 가장 큰 판(10×10)에 필요한 그림 수. 모든 세트는 이만큼은 있어야 한다. */
export const MIN_CARDS = 50;

export interface CardPicture {
  id: string;
  name: string; // 화면 안내에 쓰는 이름
  background: string; // 카드 앞면 바탕색
  Picture: ComponentType; // 부모를 꽉 채우는 정사각형 그림
}

/** 기억력 카드의 그림 세트. `src/cardsets/<id>/index.ts`가 기본 내보내기로 내보낸다. */
export interface CardSet {
  id: string; // 폴더명과 같음
  name: string;
  order: number;
  cards: CardPicture[];
}
