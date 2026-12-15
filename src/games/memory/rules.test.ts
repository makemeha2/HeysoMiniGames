import { describe, expect, it } from 'vitest';
import { countPairs, createMemoryRules, pairsFor, pairsLeft, parseSize, PIG, SIZES, type MemoryState } from './rules';

const rules = createMemoryRules(6, 52);

const mateOf = (s: MemoryState, i: number) => s.deck.findIndex((c, j) => j !== i && c === s.deck[i]);
const strangerOf = (s: MemoryState, i: number) => s.deck.findIndex((c) => c !== PIG && c !== s.deck[i]);

describe('기억력 카드 규칙', () => {
  it.each(SIZES)('한 변 %i칸 판: 모든 카드가 꼭 두 장이고, 홀수 판만 가운데가 돼지 칸이다', (size) => {
    const s = createMemoryRules(size, 52).init();
    expect(s.deck).toHaveLength(size * size);
    const counts = new Map<number, number>();
    for (const c of s.deck) if (c !== PIG) counts.set(c, (counts.get(c) ?? 0) + 1);
    expect(counts.size).toBe(pairsFor(size));
    expect([...counts.values()].every((n) => n === 2)).toBe(true);
    const pigs = s.deck.flatMap((c, i) => (c === PIG ? [i] : []));
    expect(pigs).toEqual(size % 2 === 1 ? [(size * size - 1) / 2] : []);
    expect(pairsLeft(s)).toBe(pairsFor(size));
  });

  it('짝 수는 18, 24, 32, 40, 50이다', () => {
    expect(SIZES.map(pairsFor)).toEqual([18, 24, 32, 40, 50]);
  });

  it('그림이 모자라면 규칙을 만들지 않는다', () => {
    expect(() => createMemoryRules(10, 49)).toThrow(/모자랍니다/);
  });

  it('짝이 맞으면 가져가고 같은 사람이 한 번 더 한다', () => {
    const s0 = rules.init();
    const s1 = rules.apply(s0, 0);
    expect(s1.open).toEqual([0]);
    const mate = mateOf(s0, 0);
    const s2 = rules.apply(s1, mate);
    expect(s2).toMatchObject({ open: [], turn: 0, matched: s0.deck[0] });
    expect([s2.owner[0], s2.owner[mate]]).toEqual([0, 0]);
    expect(countPairs(s2)).toEqual([1, 0]);
    expect(rules.isLegal(s2, 0)).toBe(false);
  });

  it('틀리면 두 장을 보여 준 채 멈추고, 덮으면 차례가 넘어간다', () => {
    const s0 = rules.init();
    const other = strangerOf(s0, 0);
    const s2 = rules.apply(rules.apply(s0, 0), other);
    expect(s2).toMatchObject({ open: [0, other], turn: 0 });
    expect(rules.legalMoves(s2)).toEqual(['cover']);
    expect(rules.isLegal(s2, mateOf(s0, 0))).toBe(false);
    const s3 = rules.apply(s2, 'cover');
    expect(s3).toMatchObject({ open: [], turn: 1 });
    expect(rules.legalMoves(s3)).toHaveLength(36);
  });

  it('같은 카드 다시 누르기, 판 밖, 돼지 칸, 이른 덮기는 할 수 없다', () => {
    const s1 = rules.apply(rules.init(), 0);
    for (const m of [0, -1, 36, 1.5, 'cover'] as const) {
      expect(rules.isLegal(s1, m)).toBe(false);
      expect(rules.apply(s1, m)).toBe(s1);
    }
    const odd = createMemoryRules(7, 52);
    expect(odd.isLegal(odd.init(), 24)).toBe(false);
  });

  it('모두 찾으면 짝이 많은 사람이 이기고, 같으면 비긴다', () => {
    const s = rules.init();
    expect(rules.outcome(s)).toBeNull();
    const cards = [...new Set(s.deck)];
    const split = (firstPairs: number): MemoryState => ({
      ...s,
      owner: s.deck.map((c) => (cards.indexOf(c) < firstPairs ? 0 : 1)),
    });
    expect(rules.outcome(split(10))).toEqual({ kind: 'win', winner: 0 });
    expect(rules.outcome(split(8))).toEqual({ kind: 'win', winner: 1 });
    expect(rules.outcome(split(9))).toEqual({ kind: 'draw' });
  });

  it('저장된 상태를 검사한다', () => {
    const s = rules.init();
    expect(rules.isValidState!(JSON.parse(JSON.stringify(s)))).toBe(true);
    expect(rules.isValidState!({ ...s, open: [0, strangerOf(s, 0)] })).toBe(true);
    const odd = createMemoryRules(7, 52);
    expect(odd.isValidState!(odd.init())).toBe(true);
    const bad: unknown[] = [
      null,
      {},
      odd.init(), // 다른 크기
      { ...s, deck: s.deck.map(() => 0) },
      { ...s, deck: s.deck.map((c) => c + 100) },
      { ...s, owner: s.owner.map((_, i) => (i === 0 ? 0 : null)) }, // 짝 중 한 장만 가져감
      { ...s, open: [0, 0] },
      { ...s, open: [0, mateOf(s, 0)] },
      { ...s, open: [99] },
      { ...s, turn: 2 },
      { ...s, matched: 'x' },
    ];
    for (const v of bad) expect(rules.isValidState!(v)).toBe(false);
  });

  it('모르는 크기 값은 기본 크기로 읽는다', () => {
    expect(parseSize('9')).toBe(9);
    expect(parseSize('12')).toBe(6);
    expect(parseSize(undefined)).toBe(6);
  });
});
