import type { Outcome, PlayerIndex, TurnBasedRules } from '../../core/types';

export const SIZES = [6, 7, 8, 9, 10] as const;
export type Size = (typeof SIZES)[number];
export const DEFAULT_SIZE: Size = 6;

/** 홀수 판 가운데의 "돼지 칸". 뒤집지 않는다. */
export const PIG = -1;

export interface MemoryState {
  deck: number[]; // 칸마다 카드 번호(같은 번호가 두 장). 돼지 칸은 PIG
  owner: (PlayerIndex | null)[]; // 그 칸의 카드를 가져간 사람
  open: number[]; // 지금 앞면인 칸(0~2개). 둘이면 짝이 아니어서 곧 덮을 카드다
  turn: PlayerIndex;
  matched: number | null; // 방금 한 수로 맞힌 카드 번호(안내용)
}
/** 칸 번호 = 그 카드를 뒤집기, 'cover' = 틀린 두 장을 덮고 차례 넘기기 */
export type MemoryMove = number | 'cover';

export function parseSize(v: string | undefined): Size {
  return SIZES.find((s) => String(s) === v) ?? DEFAULT_SIZE;
}

export const pairsFor = (size: number): number => Math.floor((size * size) / 2);

const pigIndexOf = (size: number): number | null => (size % 2 === 1 ? (size * size - 1) / 2 : null);

/** [첫 번째 사람, 두 번째 사람]이 모은 짝 수 */
export function countPairs(s: MemoryState): [number, number] {
  const cards = (p: PlayerIndex) => s.owner.filter((o) => o === p).length;
  return [cards(0) / 2, cards(1) / 2];
}

export function pairsLeft(s: MemoryState): number {
  return s.deck.filter((c, i) => c !== PIG && s.owner[i] === null).length / 2;
}

// 피셔-예이츠 섞기(새 배열)
function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const isPlayer = (v: unknown): v is PlayerIndex => v === 0 || v === 1;

/** `cardCount`장짜리 그림 세트로 size×size 판을 하는 규칙. */
export function createMemoryRules(
  size: Size,
  cardCount: number,
  random: () => number = Math.random,
): TurnBasedRules<MemoryState, MemoryMove> {
  const cells = size * size;
  const pairs = pairsFor(size);
  const pigIndex = pigIndexOf(size);
  if (cardCount < pairs) throw new Error(`그림이 모자랍니다: ${pairs}장이 필요한데 ${cardCount}장뿐입니다`);

  const canFlip = (s: MemoryState, i: number) =>
    Number.isInteger(i) &&
    i >= 0 &&
    i < cells &&
    s.open.length < 2 &&
    s.deck[i] !== PIG &&
    s.owner[i] === null &&
    !s.open.includes(i);

  const isLegal = (s: MemoryState, m: MemoryMove) => (m === 'cover' ? s.open.length === 2 : canFlip(s, m));

  // 저장소에서 읽은 값이 이 크기의 기억력 판인지: 모든 카드가 꼭 두 장, 가져간 카드는 짝째로, 펼친 카드는 주인이 없다
  function isValidState(v: unknown): v is MemoryState {
    if (typeof v !== 'object' || v === null) return false;
    const { deck, owner, open, turn, matched } = v as Record<string, unknown>;
    if (!Array.isArray(deck) || deck.length !== cells) return false;
    if (!Array.isArray(owner) || owner.length !== cells || !owner.every((o) => o === null || isPlayer(o))) return false;
    const cellsOf = new Map<number, number[]>();
    for (let i = 0; i < cells; i++) {
      const card: unknown = deck[i];
      if (i === pigIndex) {
        if (card !== PIG || owner[i] !== null) return false;
        continue;
      }
      if (!Number.isInteger(card) || (card as number) < 0 || (card as number) >= cardCount) return false;
      cellsOf.set(card as number, [...(cellsOf.get(card as number) ?? []), i]);
    }
    for (const where of cellsOf.values()) {
      if (where.length !== 2 || owner[where[0]] !== owner[where[1]]) return false;
    }
    if (!Array.isArray(open) || open.length > 2) return false;
    if (!open.every((i) => Number.isInteger(i) && i >= 0 && i < cells && i !== pigIndex && owner[i] === null)) return false;
    if (open.length === 2 && deck[open[0]] === deck[open[1]]) return false; // 같은 칸 두 번도 여기서 걸린다
    if (!isPlayer(turn)) return false;
    return matched === null || (Number.isInteger(matched) && cellsOf.has(matched as number));
  }

  return {
    init() {
      const picked = shuffled(Array.from({ length: cardCount }, (_, i) => i), random).slice(0, pairs);
      const deck = shuffled([...picked, ...picked], random);
      if (pigIndex !== null) deck.splice(pigIndex, 0, PIG);
      return { deck, owner: Array<PlayerIndex | null>(cells).fill(null), open: [], turn: 0, matched: null };
    },
    currentPlayer: (s) => s.turn,
    isLegal,
    apply(s, m) {
      if (!isLegal(s, m)) return s;
      if (m === 'cover') return { ...s, open: [], turn: s.turn === 0 ? 1 : 0, matched: null };
      if (s.open.length === 0) return { ...s, open: [m], matched: null };
      const first = s.open[0];
      if (s.deck[first] !== s.deck[m]) return { ...s, open: [first, m], matched: null };
      // 짝이 맞으면 가져가고 차례는 그대로(한 번 더)
      const owner = s.owner.slice();
      owner[first] = s.turn;
      owner[m] = s.turn;
      return { ...s, owner, open: [], matched: s.deck[m] };
    },
    outcome(s): Outcome {
      if (pairsLeft(s) > 0) return null;
      const [a, b] = countPairs(s);
      if (a === b) return { kind: 'draw' };
      return { kind: 'win', winner: a > b ? 0 : 1 };
    },
    legalMoves: (s) => (s.open.length === 2 ? ['cover'] : s.deck.flatMap((_, i) => (canFlip(s, i) ? [i] : []))),
    isValidState,
  };
}
