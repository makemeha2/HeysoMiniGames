import { MAX_NAME } from './profileLimits';
import type { Profile } from './types';

export const STORAGE_KEY = 'heyso.data';
export const BACKUP_KEY = 'heyso.data.backup';
export const DATA_VERSION = 1;

export interface WLD {
  win: number;
  loss: number;
  draw: number;
}
export interface Settings {
  sound: boolean;
  volume: number; // 0~1
  showHints: boolean;
}
export interface SavedTurnGame {
  playerIds: [string, string];
  history: unknown[];
  resignedBy: 0 | 1 | null;
}
export interface AppData {
  version: 1;
  profiles: Profile[];
  stats: Record<string, Record<string, WLD>>;
  settings: Settings;
  saves: Record<string, SavedTurnGame>;
}

const INVALID_MESSAGE = '올바른 기록 파일이 아니에요';

function defaultSettings(): Settings {
  return { sound: true, volume: 0.7, showHints: true };
}

export function defaultData(): AppData {
  return {
    version: DATA_VERSION,
    profiles: [
      { id: crypto.randomUUID(), name: '플레이어 1', color: '#E5779F' },
      { id: crypto.randomUUID(), name: '플레이어 2', color: '#5A3E4B' },
    ],
    stats: {},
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

function isSavedTurnGame(v: unknown): v is SavedTurnGame {
  return (
    isRecord(v) &&
    Array.isArray(v.playerIds) &&
    v.playerIds.length === 2 &&
    v.playerIds.every((id) => typeof id === 'string') &&
    Array.isArray(v.history) &&
    (v.resignedBy === 0 || v.resignedBy === 1 || v.resignedBy === null)
  );
}

function isRecordOf<T>(v: unknown, guard: (x: unknown) => x is T): v is Record<string, T> {
  return isRecord(v) && Object.values(v).every(guard);
}

function parseSettings(v: unknown): Settings | null {
  if (v === undefined) return defaultSettings();
  if (!isRecord(v)) return null;
  const d = defaultSettings();
  const { sound = d.sound, volume = d.volume, showHints = d.showHints } = v;
  if (typeof sound !== 'boolean' || typeof showHints !== 'boolean') return null;
  if (typeof volume !== 'number' || !Number.isFinite(volume)) return null;
  return { sound, volume: Math.min(1, Math.max(0, volume)), showHints };
}

// 하나의 검증기. 올바르지 않으면 null.
function validate(value: unknown): AppData | null {
  if (!isRecord(value) || value.version !== DATA_VERSION) return null;
  const { profiles, stats = {}, saves = {} } = value;
  if (!Array.isArray(profiles) || profiles.length < 2 || !profiles.every(isProfile)) return null;
  if (!isRecordOf(stats, (x): x is Record<string, WLD> => isRecordOf(x, isWLD))) return null;
  if (!isRecordOf(saves, isSavedTurnGame)) return null;
  const settings = parseSettings(value.settings);
  if (!settings) return null;
  return {
    version: DATA_VERSION,
    profiles: profiles.map((p) => ({ id: p.id, name: p.name, color: p.color })),
    stats,
    settings,
    saves,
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
  const data = validate(tryParseJson(raw));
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
  const data = validate(tryParseJson(json));
  if (!data) throw new Error(INVALID_MESSAGE);
  return data;
}
