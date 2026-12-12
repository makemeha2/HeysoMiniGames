import { describe, expect, it } from 'vitest';
import {
  BACKUP_KEY,
  STORAGE_KEY,
  defaultData,
  exportData,
  importData,
  loadData,
  parseData,
  saveData,
} from './storage';

describe('storage', () => {
  it('parseData(null)은 기본값을 돌려주고 잘못된 것은 아니다', () => {
    const r = parseData(null);
    expect(r.wasInvalid).toBe(false);
    expect(r.data.profiles).toHaveLength(2);
    expect(r.data.profiles[0].name).toBe('플레이어 1');
    expect(r.data.profiles[0].color).toBe('#E5779F');
    expect(r.data.profiles[1].name).toBe('플레이어 2');
    expect(r.data.profiles[1].color).toBe('#5A3E4B');
    expect(r.data.settings).toEqual({ sound: true, volume: 0.7, showHints: true });
  });

  it('깨진 JSON은 wasInvalid와 기본값', () => {
    const r = parseData('{망가짐');
    expect(r.wasInvalid).toBe(true);
    expect(r.data.profiles).toHaveLength(2);
  });

  it('모르는 버전은 wasInvalid', () => {
    expect(parseData(JSON.stringify({ version: 99 })).wasInvalid).toBe(true);
  });

  it('settings가 없는 v1 데이터는 기본 settings로 채운다', () => {
    const d = defaultData();
    const { settings: _s, ...rest } = d;
    const r = parseData(JSON.stringify(rest));
    expect(r.wasInvalid).toBe(false);
    expect(r.data.settings).toEqual({ sound: true, volume: 0.7, showHints: true });
    expect(r.data.profiles).toEqual(d.profiles);
  });

  it('settings 일부 필드가 없으면 기본값으로 채운다', () => {
    const d = defaultData();
    const r = parseData(JSON.stringify({ ...d, settings: { volume: 0.2 } }));
    expect(r.wasInvalid).toBe(false);
    expect(r.data.settings).toEqual({ sound: true, volume: 0.2, showHints: true });
  });

  it('타입이 틀린 stats는 wasInvalid', () => {
    const d = defaultData();
    expect(parseData(JSON.stringify({ ...d, stats: 5 })).wasInvalid).toBe(true);
  });

  it('프로필이 2개 미만이면 wasInvalid', () => {
    const d = defaultData();
    expect(parseData(JSON.stringify({ ...d, profiles: [d.profiles[0]] })).wasInvalid).toBe(true);
  });

  it('loadData: 저장값이 깨져 있으면 원본을 백업 키에 복사한다', () => {
    localStorage.setItem(STORAGE_KEY, '{망가짐');
    const d = loadData();
    expect(localStorage.getItem(BACKUP_KEY)).toBe('{망가짐');
    expect(d.profiles).toHaveLength(2);
  });

  it('saveData 후 loadData로 같은 값을 읽는다', () => {
    const d = defaultData();
    d.stats.gomoku = { [d.profiles[0].id]: { win: 1, loss: 2, draw: 3 } };
    saveData(d);
    expect(loadData()).toEqual(d);
    expect(localStorage.getItem(BACKUP_KEY)).toBeNull();
  });

  it('importData(exportData(d))는 d와 같다', () => {
    const d = defaultData();
    d.saves.gomoku = { playerIds: [d.profiles[0].id, d.profiles[1].id], history: [[1, 2]], resignedBy: null };
    expect(importData(exportData(d))).toEqual(d);
    expect(exportData(d)).toContain('\n  "version": 1');
  });

  it('프로필 색은 #RRGGBB만, 이름은 앞뒤 공백을 빼고 1~8글자만 받는다(아니면 파일 전체가 오류)', () => {
    const d = defaultData();
    const withFirst = (p: Partial<(typeof d.profiles)[0]>) =>
      exportData({ ...d, profiles: [{ ...d.profiles[0], ...p }, d.profiles[1]] });

    for (const color of ['url(https://example.com/x.png)', 'red', '#FFF', '#E5779F;x', '#GGGGGG', '']) {
      expect(() => importData(withFirst({ color }))).toThrow('올바른 기록 파일이 아니에요');
    }
    for (const name of ['', '   ', '아홉글자짜리이름요', 'abcdefghi']) {
      expect(() => importData(withFirst({ name }))).toThrow('올바른 기록 파일이 아니에요');
    }
    // 글자 수는 코드 포인트로 센다: 이모지 8개(UTF-16으로는 16)는 된다
    expect(importData(withFirst({ name: '🐷🐷🐷🐷🐷🐷🐷🐷', color: '#7fb8d8' })).profiles[0].name).toBe('🐷🐷🐷🐷🐷🐷🐷🐷');
    expect(importData(withFirst({ name: ' 여덟글자짜리임 ' })).profiles[0].name).toBe(' 여덟글자짜리임 ');
    // 저장소에서 읽을 때도 같은 규칙: 깨진 것으로 보고 기본값
    expect(parseData(withFirst({ color: 'url(x)' })).wasInvalid).toBe(true);
  });

  it("importData('[]')는 오류", () => {
    expect(() => importData('[]')).toThrow('올바른 기록 파일이 아니에요');
    expect(() => importData('not json')).toThrow('올바른 기록 파일이 아니에요');
  });
});
