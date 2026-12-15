import { MIN_CARDS, type CardSet } from './types';

type CardSetModules = Record<string, { default: CardSet }>;

export function collectCardSets(modules: CardSetModules): CardSet[] {
  const sets = Object.entries(modules).map(([path, mod]) => {
    const set = mod.default;
    const folder = /\/([^/]+)\/index\.ts$/.exec(path)?.[1];
    if (folder !== set.id) throw new Error(`그림 세트 id "${set.id}"가 폴더 이름 "${folder}"과 다릅니다 (${path})`);
    if (set.cards.length < MIN_CARDS) {
      throw new Error(`그림 세트 "${set.id}"에는 그림이 ${MIN_CARDS}장 이상 있어야 합니다 (지금 ${set.cards.length}장)`);
    }
    if (new Set(set.cards.map((c) => c.id)).size !== set.cards.length) {
      throw new Error(`그림 세트 "${set.id}"에 id가 같은 그림이 있습니다`);
    }
    return set;
  });
  return sets.sort((a, b) => a.order - b.order);
}

export const cardSets: CardSet[] = collectCardSets(
  import.meta.glob<{ default: CardSet }>('./*/index.ts', { eager: true }),
);

/** 모르는 id면 첫 번째 세트 */
export function getCardSet(id: string | undefined): CardSet {
  return cardSets.find((s) => s.id === id) ?? cardSets[0];
}
