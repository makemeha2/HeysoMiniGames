import { MAX_NAME } from './profileLimits';
import type { Profile } from './types';

export const STORAGE_KEY = 'heyso.data';
export const BACKUP_KEY = 'heyso.data.backup';
export const DATA_VERSION = 2;

export interface WLD {
  win: number;
  loss: number;
  draw: number;
}
export interface Settings {
  sound: boolean;
  volume: number; // 0~1
  showHints: boolean;
  showTimer: boolean;
  showMistakes: boolean;
}
// 2인 턴제 게임의 저장(두 사람이 같은 순서로 다시 고르면 이어서 한다)
export interface SavedTurnGame {
  kind: 'turn';
  playerIds: [string, string];
  history: unknown[];
  resignedBy: 0 | 1 | null;
  options?: Record<string, string>; // 시작 전에 고른 옵션(판 크기 등). 옵션이 없는 게임은 비워 둔다
}
// 1인 퍼즐 게임의 저장(한 사람의 진행 중인 판)
export interface SavedPuzzleGame {
  kind: 'puzzle';
  profileId: string;
  options: Record<string, string>;
  puzzle: unknown;
  history: unknown[];
  elapsedMs: number;
  hintUsed: boolean;
}
export type SavedGame = SavedTurnGame | SavedPuzzleGame;
export interface PuzzleRecord {
  solved: number;
  bestMs: number | null;
}
export interface AppData {
  version: 2;
  profiles: Profile[];
  stats: Record<string, Record<string, WLD>>;
  // puzzleStats[gameId][profileId][recordKey]
  puzzleStats: Record<string, Record<string, Record<string, PuzzleRecord>>>;
  settings: Settings;
  saves: Record<string, SavedGame>;
}

const INVALID_MESSAGE = '올바른 기록 파일이 아니에요';

function defaultSettings(): Settings {
  return { sound: true, volume: 0.7, showHints: true, showTimer: true, showMistakes: true };
}

export function defaultData(): AppData {
  return {
    version: DATA_VERSION,
    profiles: [
      { id: crypto.randomUUID(), name: '플레이어 1', color: '#E5779F' },
      { id: crypto.randomUUID(), name: '플레이어 2', color: '#5A3E4B' },
    ],
    stats: {},
    puzzleStats: {},
    settings: defaultSettings(),
    saves: {},
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

// 색은 화면 스타일에 그대로 들어가므로 #RRGGBB만 받는다(url(...) 같은 값을 막는다).
const COLOR = /^#[0-9a-fA-F]{6}$/;

function isProfileName(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const length = [...v.trim()].length; // 글자 수는 코드 포인트로 센다
  return length >= 1 && length <= MAX_NAME;
}

function isProfile(v: unknown): v is Profile {
  return (
    isRecord(v) &&
    typeof v.id === 'string' &&
    isProfileName(v.name) &&
    typeof v.color === 'string' &&
    COLOR.test(v.color)
  );
}

function isCount(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isWLD(v: unknown): v is WLD {
  return isRecord(v) && isCount(v.win) && isCount(v.loss) && isCount(v.draw);
}

function isPuzzleRecord(v: unknown): v is PuzzleRecord {
  return isRecord(v) && isCount(v.solved) && (v.bestMs === null || isCount(v.bestMs));
}

function isSavedTurnGame(v: unknown): v is SavedTurnGame {
  return (
    isRecord(v) &&
    v.kind === 'turn' &&
    Array.isArray(v.playerIds) &&
    v.playerIds.length === 2 &&
    v.playerIds.every((id) => typeof id === 'string') &&
    Array.isArray(v.history) &&
    (v.resignedBy === 0 || v.resignedBy === 1 || v.resignedBy === null) &&
    (v.options === undefined || isRecordOf(v.options, (x): x is string => typeof x === 'string'))
  );
}

function isSavedPuzzleGame(v: unknown): v is SavedPuzzleGame {
  return (
    isRecord(v) &&
    v.kind === 'puzzle' &&
    typeof v.profileId === 'string' &&
    isRecord(v.options) &&
    Object.values(v.options).every((x) => typeof x === 'string') &&
    v.puzzle !== undefined &&
    Array.isArray(v.history) &&
    isCount(v.elapsedMs) &&
    v.elapsedMs >= 0 &&
    typeof v.hintUsed === 'boolean'
  );
}

function isSavedGame(v: unknown): v is SavedGame {
  return isSavedTurnGame(v) || isSavedPuzzleGame(v);
}

function isRecordOf<T>(v: unknown, guard: (x: unknown) => x is T): v is Record<string, T> {
  return isRecord(v) && Object.values(v).every(guard);
}

function parseSettings(v: unknown): Settings | null {
  if (v === undefined) return defaultSettings();
  if (!isRecord(v)) return null;
  const d = defaultSettings();
  const {
    sound = d.sound,
    volume = d.volume,
    showHints = d.showHints,
    showTimer = d.showTimer,
    showMistakes = d.showMistakes,
  } = v;
  if (
    typeof sound !== 'boolean' ||
    typeof showHints !== 'boolean' ||
    typeof showTimer !== 'boolean' ||
    typeof showMistakes !== 'boolean'
  ) {
    return null;
  }
  if (typeof volume !== 'number' || !Number.isFinite(volume)) return null;
  return { sound, volume: Math.min(1, Math.max(0, volume)), showHints, showTimer, showMistakes };
}

// 버전 바꾸기 표. 키는 "이 버전에서 다음 버전으로"를 뜻한다.
// 모양 검사는 하지 않는다(그건 validate가 한다). 모르는 모양은 그대로 넘긴다.
const MIGRATIONS: Record<number, (v: Record<string, unknown>) => Record<string, unknown>> = {
  // v1 → v2: 저장마다 kind: 'turn'을 붙이고, 퍼즐 기록 칸을 만든다
  1: (v) => {
    const saves = isRecord(v.saves)
      ? Object.fromEntries(
          Object.entries(v.saves).map(([gameId, s]) => [gameId, isRecord(s) ? { ...s, kind: 'turn' } : s]),
        )
      : v.saves;
    return { ...v, version: 2, saves, puzzleStats: {} };
  },
};

// 옛 버전 데이터를 지금 버전으로 차례로 바꾼다. 바꿀 수 없으면 그대로 돌려준다.
export function migrate(value: unknown): unknown {
  if (!isRecord(value)) return value;
  let v = value;
  while (typeof v.version === 'number' && v.version < DATA_VERSION) {
    const step = MIGRATIONS[v.version];
    if (!step) return v;
    v = step(v);
  }
  return v;
}

export function withoutSave(d: AppData, gameId: string): AppData {
  const saves = { ...d.saves };
  delete saves[gameId];
  return { ...d, saves };
}

// 하나의 검증기. 올바르지 않으면 null.
function validate(value: unknown): AppData | null {
  if (!isRecord(value) || value.version !== DATA_VERSION) return null;
  const { profiles, stats = {}, puzzleStats = {}, saves = {} } = value;
  if (!Array.isArray(profiles) || profiles.length < 2 || !profiles.every(isProfile)) return null;
  if (!isRecordOf(stats, (x): x is Record<string, WLD> => isRecordOf(x, isWLD))) return null;
  const isPerProfile = (x: unknown): x is Record<string, PuzzleRecord> => isRecordOf(x, isPuzzleRecord);
  const isPerGame = (x: unknown): x is Record<string, Record<string, PuzzleRecord>> => isRecordOf(x, isPerProfile);
  if (!isRecordOf(puzzleStats, isPerGame)) return null;
  // 저장은 하나씩 본다: 올바르지 않은 저장만 버리고 나머지 데이터는 지킨다
  if (!isRecord(saves)) return null;
  const goodSaves: Record<string, SavedGame> = {};
  for (const [gameId, s] of Object.entries(saves)) {
    if (isSavedGame(s)) goodSaves[gameId] = s;
  }
  const settings = parseSettings(value.settings);
  if (!settings) return null;
  return {
    version: DATA_VERSION,
    profiles: profiles.map((p) => ({ id: p.id, name: p.name, color: p.color })),
    stats,
    puzzleStats,
    settings,
    saves: goodSaves,
  };
}

function tryParseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function parseData(raw: string | null): { data: AppData; wasInvalid: boolean } {
  if (raw === null) return { data: defaultData(), wasInvalid: false };
  const data = validate(migrate(tryParseJson(raw)));
  return data ? { data, wasInvalid: false } : { data: defaultData(), wasInvalid: true };
}

export function loadData(): AppData {
  const raw = localStorage.getItem(STORAGE_KEY);
  const { data, wasInvalid } = parseData(raw);
  if (wasInvalid && raw !== null) localStorage.setItem(BACKUP_KEY, raw);
  return data;
}

export function saveData(d: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
}

export function exportData(d: AppData): string {
  return JSON.stringify(d, null, 2);
}

export function importData(json: string): AppData {
  const data = validate(migrate(tryParseJson(json)));
  if (!data) throw new Error(INVALID_MESSAGE);
  return data;
}
