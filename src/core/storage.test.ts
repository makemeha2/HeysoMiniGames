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
    expect(r.data.settings).toEqual({ sound: true, volume: 0.7, showHints: true, showTimer: true, showMistakes: true });
  });

  it('깨진 JSON은 wasInvalid와 기본값', () => {
    const r = parseData('{망가짐');
    expect(r.wasInvalid).toBe(true);
    expect(r.data.profiles).toHaveLength(2);
  });

  it('모르는 버전은 wasInvalid', () => {
    expect(parseData(JSON.stringify({ version: 99 })).wasInvalid).toBe(true);
  });

  it('settings가 없는 데이터는 기본 settings로 채운다', () => {
    const d = defaultData();
    const { settings: _s, ...rest } = d;
    const r = parseData(JSON.stringify(rest));
    expect(r.wasInvalid).toBe(false);
    expect(r.data.settings).toEqual({ sound: true, volume: 0.7, showHints: true, showTimer: true, showMistakes: true });
    expect(r.data.profiles).toEqual(d.profiles);
  });

  it('settings 일부 필드가 없으면 기본값으로 채운다', () => {
    const d = defaultData();
    const r = parseData(JSON.stringify({ ...d, settings: { volume: 0.2 } }));
    expect(r.wasInvalid).toBe(false);
    expect(r.data.settings).toEqual({ sound: true, volume: 0.2, showHints: true, showTimer: true, showMistakes: true });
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
    d.saves.gomoku = { kind: 'turn', playerIds: [d.profiles[0].id, d.profiles[1].id], history: [[1, 2]], resignedBy: null };
    expect(importData(exportData(d))).toEqual(d);
    expect(exportData(d)).toContain('\n  "version": 2');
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

  const v1 = {
    version: 1,
    profiles: [{ id: 'a', name: '엄마', color: '#E5779F' }, { id: 'b', name: '아이', color: '#7FB8D8' }],
    stats: { gomoku: { a: { win: 2, loss: 1, draw: 0 } } },
    settings: { sound: false, volume: 0.3, showHints: false },
    saves: { gomoku: { playerIds: ['a', 'b'], history: [[0]], resignedBy: null } },
  };

  it('v1 데이터를 v2로 바꿔도 프로필·전적·저장이 그대로다', () => {
    const r = parseData(JSON.stringify(v1));
    expect(r.wasInvalid).toBe(false);
    expect(r.data.version).toBe(2);
    expect(r.data.profiles.map((p) => p.name)).toEqual(['엄마', '아이']);
    expect(r.data.stats).toEqual(v1.stats);
    expect(r.data.puzzleStats).toEqual({});
    expect(r.data.saves.gomoku).toEqual({ kind: 'turn', playerIds: ['a', 'b'], history: [[0]], resignedBy: null });
    expect(r.data.settings).toEqual({ sound: false, volume: 0.3, showHints: false, showTimer: true, showMistakes: true });
  });

  it('v1으로 내보낸 기록 파일도 가져올 수 있다', () => {
    const d = importData(JSON.stringify(v1, null, 2));
    expect(d.stats.gomoku.a.win).toBe(2);
    expect(d.saves.gomoku.kind).toBe('turn');
  });

  it('저장 하나가 깨져도 그 저장만 버린다', () => {
    const v2 = { ...parseData(JSON.stringify(v1)).data };
    const raw = { ...v2, saves: { ...v2.saves, sudoku: { kind: 'mystery' }, memory: { kind: 'puzzle', profileId: 3 } } };
    const r = parseData(JSON.stringify(raw));
    expect(r.wasInvalid).toBe(false);
    expect(Object.keys(r.data.saves)).toEqual(['gomoku']);
    expect(r.data.profiles).toHaveLength(2);
  });

  it('v1 저장 하나가 깨져도 그 저장만 버린다', () => {
    const raw = { ...v1, saves: { ...v1.saves, broken: { playerIds: ['a'] }, junk: 5 } };
    const r = parseData(JSON.stringify(raw));
    expect(r.wasInvalid).toBe(false);
    expect(Object.keys(r.data.saves)).toEqual(['gomoku']);
    expect(r.data.stats).toEqual(v1.stats);
  });

  it('퍼즐 저장과 퍼즐 기록이 저장 후 다시 읽어도 같다', () => {
    const d = defaultData();
    d.puzzleStats = { sudoku: { [d.profiles[0].id]: { easy: { solved: 3, bestMs: 61000 }, p4: { solved: 2, bestMs: null } } } };
    d.saves.sudoku = { kind: 'puzzle', profileId: d.profiles[0].id, options: { level: 'easy' }, puzzle: { x: 1 }, history: [{}], elapsedMs: 5000, hintUsed: true };
    expect(parseData(exportData(d)).data).toEqual(d);
  });

  it('퍼즐 저장의 모양이 틀리면 그 저장만 버린다', () => {
    const d = defaultData();
    const good = { kind: 'puzzle', profileId: 'p', options: { level: 'easy' }, puzzle: {}, history: [], elapsedMs: 0, hintUsed: false };
    const saves = {
      good,
      negative: { ...good, elapsedMs: -1 },
      infinite: { ...good, elapsedMs: 'Infinity' },
      badOption: { ...good, options: { level: 3 } },
      noPuzzle: { ...good, puzzle: undefined },
      badHint: { ...good, hintUsed: 'yes' },
      badHistory: { ...good, history: {} },
    };
    const r = parseData(JSON.stringify({ ...d, saves }));
    expect(r.wasInvalid).toBe(false);
    expect(Object.keys(r.data.saves)).toEqual(['good']);
  });

  it('퍼즐 기록의 값이 숫자가 아니면 wasInvalid', () => {
    const d = defaultData();
    const withRecord = (rec: unknown) => JSON.stringify({ ...d, puzzleStats: { sudoku: { a: { easy: rec } } } });
    expect(parseData(withRecord({ solved: 1, bestMs: 1000 })).wasInvalid).toBe(false);
    expect(parseData(withRecord({ solved: '1', bestMs: 1000 })).wasInvalid).toBe(true);
    expect(parseData(withRecord({ solved: 1, bestMs: '1000' })).wasInvalid).toBe(true);
    expect(parseData(withRecord({ solved: 1 })).wasInvalid).toBe(true);
    expect(parseData(JSON.stringify({ ...d, puzzleStats: 5 })).wasInvalid).toBe(true);
  });

  it('v2 데이터를 쓴 뒤 v1 데이터를 다시 읽어도 프로필과 전적이 남는다', () => {
    saveData(parseData(JSON.stringify(v1)).data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(v1)); // 옛 창이 덮어쓴 경우
    expect(loadData().stats).toEqual(v1.stats);
  });

  it("importData('[]')는 오류", () => {
    expect(() => importData('[]')).toThrow('올바른 기록 파일이 아니에요');
    expect(() => importData('not json')).toThrow('올바른 기록 파일이 아니에요');
  });
});
