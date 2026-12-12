import { describe, expect, it } from 'vitest';
import { collectGames } from './registry';
import type { GameDefinition } from './types';

function fake(id: string, order: number): GameDefinition {
  return {
    id,
    name: id,
    category: 'duo',
    playerCount: 2,
    order,
    description: '',
    rulesHelp: '',
    Icon: () => null,
    Component: () => null,
  };
}

describe('collectGames', () => {
  it('collectGames가 order 순으로 정렬한다', () => {
    const games = collectGames({
      '../games/b/index.ts': { default: fake('b', 2) },
      '../games/a/index.ts': { default: fake('a', 1) },
    });
    expect(games.map((g) => g.id)).toEqual(['a', 'b']);
  });

  it('collectGames는 id가 중복되면 에러를 던진다', () => {
    expect(() =>
      collectGames({
        '../games/a/index.ts': { default: fake('a', 1) },
        '../games/b/index.ts': { default: fake('a', 2) },
      }),
    ).toThrow(/중복/);
  });

  it('collectGames는 id가 폴더명과 다르면 에러를 던진다', () => {
    expect(() =>
      collectGames({ '../games/foo/index.ts': { default: fake('bar', 1) } }),
    ).toThrow(/폴더/);
  });
});
