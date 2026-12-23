import type { Outcome } from './types';
import { MAX_NAME } from './profileLimits';
import type { AppData, PuzzleRecord, WLD } from './storage';

export { MAX_NAME };
export const PROFILE_COLORS: string[] = [
  '#E5779F',
  '#5A3E4B',
  '#7FB8D8',
  '#F2B544',
  '#8CC084',
  '#B38BD6',
];

const MIN_PROFILES = 2;

export function newId(): string {
  return crypto.randomUUID();
}

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) throw new Error('이름을 입력해 주세요');
  if ([...trimmed].length > MAX_NAME) throw new Error(`이름은 ${MAX_NAME}글자까지예요`);
  return trimmed;
}

function requireProfile(d: AppData, id: string): void {
  if (!d.profiles.some((p) => p.id === id)) throw new Error('찾을 수 없는 프로필이에요');
}

export function addProfile(d: AppData, name: string, color: string): AppData {
  const cleaned = cleanName(name);
  return { ...d, profiles: [...d.profiles, { id: newId(), name: cleaned, color }] };
}

export function renameProfile(d: AppData, id: string, name: string): AppData {
  const cleaned = cleanName(name);
  requireProfile(d, id);
  return { ...d, profiles: d.profiles.map((p) => (p.id === id ? { ...p, name: cleaned } : p)) };
}

export function removeProfile(d: AppData, id: string): AppData {
  requireProfile(d, id);
  if (d.profiles.length <= MIN_PROFILES) throw new Error('플레이어는 최소 2명이 있어야 해요');
  const stats: AppData['stats'] = {};
  for (const [gameId, perPlayer] of Object.entries(d.stats)) {
    stats[gameId] = Object.fromEntries(Object.entries(perPlayer).filter(([pid]) => pid !== id));
  }
  const saves = Object.fromEntries(
    Object.entries(d.saves).filter(([, s]) => (s.kind === 'turn' ? !s.playerIds.includes(id) : s.profileId !== id)),
  );
  const puzzleStats: AppData['puzzleStats'] = {};
  for (const [gameId, perProfile] of Object.entries(d.puzzleStats)) {
    puzzleStats[gameId] = Object.fromEntries(Object.entries(perProfile).filter(([pid]) => pid !== id));
  }
  return { ...d, profiles: d.profiles.filter((p) => p.id !== id), stats, puzzleStats, saves };
}

// 퍼즐을 푼 기록: 푼 수는 항상 올리고, 최고 기록은 자격이 있고 더 빠를 때만 바꾼다
export function recordPuzzleSolve(
  d: AppData,
  gameId: string,
  profileId: string,
  recordKey: string,
  run: { elapsedMs: number; bestEligible: boolean },
): AppData {
  const cur = d.puzzleStats[gameId]?.[profileId]?.[recordKey] ?? { solved: 0, bestMs: null };
  const better = run.bestEligible && (cur.bestMs === null || run.elapsedMs < cur.bestMs);
  const next: PuzzleRecord = { solved: cur.solved + 1, bestMs: better ? run.elapsedMs : cur.bestMs };
  const perProfile = { ...(d.puzzleStats[gameId]?.[profileId] ?? {}), [recordKey]: next };
  const perGame = { ...(d.puzzleStats[gameId] ?? {}), [profileId]: perProfile };
  return { ...d, puzzleStats: { ...d.puzzleStats, [gameId]: perGame } };
}

// 이번 판 전의 최고 기록(없으면 null) — 새 기록 표시에 쓴다
export function bestBefore(d: AppData, gameId: string, profileId: string, recordKey: string): number | null {
  return d.puzzleStats[gameId]?.[profileId]?.[recordKey]?.bestMs ?? null;
}

/** 컴퓨터와 둔 전적은 난이도마다 따로 센다. 2인 전적과 섞이지 않게 stats의 칸 이름을 나눈다 */
export const levelStatsKey = (gameId: string, level: string): string => `${gameId}:${level}`;

/** 컴퓨터와 둔 한 판: 사람의 기록만 남긴다 */
export function recordVsComputer(d: AppData, statsKey: string, profileId: string, result: keyof WLD): AppData {
  const perPlayer = d.stats[statsKey] ?? {};
  const cur = perPlayer[profileId] ?? { win: 0, loss: 0, draw: 0 };
  const next = { ...perPlayer, [profileId]: { ...cur, [result]: cur[result] + 1 } };
  return { ...d, stats: { ...d.stats, [statsKey]: next } };
}

export function recordResult(
  d: AppData,
  gameId: string,
  playerIds: [string, string],
  outcome: Exclude<Outcome, null>,
): AppData {
  const game = { ...(d.stats[gameId] ?? {}) };
  const bump = (id: string, key: keyof WLD) => {
    const cur = game[id] ?? { win: 0, loss: 0, draw: 0 };
    game[id] = { ...cur, [key]: cur[key] + 1 };
  };
  if (outcome.kind === 'draw') {
    bump(playerIds[0], 'draw');
    bump(playerIds[1], 'draw');
  } else {
    bump(playerIds[outcome.winner], 'win');
    bump(playerIds[outcome.winner === 0 ? 1 : 0], 'loss');
  }
  return { ...d, stats: { ...d.stats, [gameId]: game } };
}
