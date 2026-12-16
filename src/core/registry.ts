import type { GameDefinition } from './types';

type GameModules = Record<string, { default: GameDefinition }>;

export function collectGames(modules: GameModules): GameDefinition[] {
  const seen = new Set<string>();
  const games: GameDefinition[] = [];
  for (const [path, mod] of Object.entries(modules)) {
    const game = mod.default;
    const folder = /\/games\/([^/]+)\/index\.ts$/.exec(path)?.[1];
    if (seen.has(game.id)) {
      throw new Error(`게임 id가 중복됩니다: "${game.id}"`);
    }
    if (folder !== game.id) {
      throw new Error(`게임 id "${game.id}"가 폴더 이름 "${folder}"과 다릅니다 (${path})`);
    }
    seen.add(game.id);
    games.push(game);
  }
  return games.sort((a, b) => a.order - b.order);
}

let cache: GameDefinition[] | null = null;

export function getGames(): GameDefinition[] {
  cache ??= collectGames(
    import.meta.glob<{ default: GameDefinition }>('../games/*/index.ts', { eager: true }),
  );
  return cache;
}

export function getGame(id: string): GameDefinition | undefined {
  return getGames().find((g) => g.id === id);
}

/** 고른 옵션 값의 이름을 " · "로 이어 붙인다(예: "9×9 · 쉬움"). 한 사람만의 옵션(색 등)은 뺀다. */
export function optionLabel(def: GameDefinition, options: Record<string, string>): string {
  return (def.options ?? [])
    .filter((spec) => spec.seat === undefined)
    .map((spec) => spec.choices.find((c) => c.value === (options[spec.id] ?? spec.default))?.label)
    .filter((l): l is string => l !== undefined)
    .join(' · ');
}
