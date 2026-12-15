import { describe, expect, it } from 'vitest';
import { parsePixels } from './blocks/pixels';
import { SPRITES } from './blocks/sprites';
import { cardSets, collectCardSets, getCardSet } from './registry';
import { MIN_CARDS, type CardSet } from './types';

const fake = (id: string, count: number): CardSet => ({
  id,
  name: id,
  order: 1,
  cards: Array.from({ length: count }, (_, i) => ({ id: `c${i}`, name: `${i}`, background: '#fff', Picture: () => null })),
});

describe('그림 세트', () => {
  it('블록 친구들이 등록되어 있고, 모르는 id면 첫 세트를 준다', () => {
    expect(cardSets.map((s) => s.id)).toContain('blocks');
    expect(getCardSet('nope')).toBe(cardSets[0]);
  });

  it('id가 폴더와 다르거나 그림이 모자라면 오류를 낸다', () => {
    expect(() => collectCardSets({ './a/index.ts': { default: fake('b', MIN_CARDS) } })).toThrow(/폴더/);
    expect(() => collectCardSets({ './a/index.ts': { default: fake('a', MIN_CARDS - 1) } })).toThrow(/이상/);
  });

  it('블록 친구들의 이름과 그림은 모두 다르고, 돼지는 없다', () => {
    expect(SPRITES.length).toBeGreaterThanOrEqual(MIN_CARDS);
    for (const key of ['id', 'name', 'background', 'art'] as const) {
      expect(new Set(SPRITES.map((s) => s[key])).size).toBe(SPRITES.length);
    }
    expect(SPRITES.some((s) => s.name.includes('돼지'))).toBe(false);
  });

  it('픽셀 글: m은 좌우로 그리고, 잘못 적으면 오류를 낸다', () => {
    expect(parsePixels('fff m1,2,3,4')).toEqual([{ color: '#fff', d: 'M1 2h3v4h-3zM12 2h3v4h-3z' }]);
    for (const bad of ['fff', 'zzz 0,0,1,1', 'fff 15,0,2,1', 'fff 1,1,1']) expect(() => parsePixels(bad)).toThrow();
  });
});
