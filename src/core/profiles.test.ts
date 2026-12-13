import { describe, expect, it } from 'vitest';
import type { AppData } from './storage';
import { defaultData } from './storage';
import {
  MAX_NAME,
  PROFILE_COLORS,
  addProfile,
  bestBefore,
  newId,
  recordPuzzleSolve,
  recordResult,
  removeProfile,
  renameProfile,
} from './profiles';

function threePlayers(): AppData {
  const d = defaultData();
  return addProfile(d, '세번째', PROFILE_COLORS[2]);
}

describe('profiles', () => {
  it('상수', () => {
    expect(MAX_NAME).toBe(8);
    expect(PROFILE_COLORS).toEqual(['#E5779F', '#5A3E4B', '#7FB8D8', '#F2B544', '#8CC084', '#B38BD6']);
  });

  it('addProfile은 이름 공백을 지우고 추가한다', () => {
    const d = addProfile(defaultData(), '  꿀꿀  ', '#7FB8D8');
    const added = d.profiles[d.profiles.length - 1];
    expect(added.name).toBe('꿀꿀');
    expect(added.color).toBe('#7FB8D8');
    expect(d.profiles).toHaveLength(3);
  });

  it('addProfile(빈 이름)과 9글자 이름은 throw', () => {
    expect(() => addProfile(defaultData(), '   ', '#E5779F')).toThrow('이름을 입력해 주세요');
    expect(() => addProfile(defaultData(), '가나다라마바사아자', '#E5779F')).toThrow('이름은 8글자까지예요');
    expect(() => addProfile(defaultData(), '가나다라마바사아', '#E5779F')).not.toThrow();
  });

  it('renameProfile 뒤에도 전적이 유지된다', () => {
    let d = defaultData();
    const [a, b] = d.profiles;
    d = recordResult(d, 'gomoku', [a.id, b.id], { kind: 'win', winner: 0 });
    const renamed = renameProfile(d, a.id, '  새이름 ');
    expect(renamed.profiles[0].name).toBe('새이름');
    expect(renamed.stats.gomoku[a.id]).toEqual({ win: 1, loss: 0, draw: 0 });
  });

  it('renameProfile은 잘못된 이름이나 없는 id면 throw', () => {
    const d = defaultData();
    expect(() => renameProfile(d, d.profiles[0].id, ' ')).toThrow('이름을 입력해 주세요');
    expect(() => renameProfile(d, d.profiles[0].id, '가나다라마바사아자')).toThrow('이름은 8글자까지예요');
    expect(() => renameProfile(d, 'nope', '이름')).toThrow('찾을 수 없는 프로필이에요');
  });

  it('removeProfile은 그 사람의 저장 판과 전적을 지우고 다른 사람 것은 남긴다', () => {
    let d = threePlayers();
    const [a, b, c] = d.profiles;
    d = recordResult(d, 'gomoku', [a.id, b.id], { kind: 'win', winner: 0 });
    d = recordResult(d, 'gomoku', [b.id, c.id], { kind: 'draw' });
    d = {
      ...d,
      saves: {
        ab: { kind: 'turn', playerIds: [a.id, b.id], history: [], resignedBy: null },
        bc: { kind: 'turn', playerIds: [b.id, c.id], history: [], resignedBy: null },
        puzzleA: { kind: 'puzzle', profileId: a.id, options: {}, puzzle: {}, history: [], elapsedMs: 0, hintUsed: false },
        puzzleB: { kind: 'puzzle', profileId: b.id, options: {}, puzzle: {}, history: [], elapsedMs: 0, hintUsed: false },
      },
    };
    const r = removeProfile(d, a.id);
    expect(r.profiles.map((p) => p.id)).toEqual([b.id, c.id]);
    expect(r.stats.gomoku[a.id]).toBeUndefined();
    expect(r.stats.gomoku[b.id]).toEqual({ win: 0, loss: 1, draw: 1 });
    expect(r.stats.gomoku[c.id]).toEqual({ win: 0, loss: 0, draw: 1 });
    expect(Object.keys(r.saves)).toEqual(['bc', 'puzzleB']);
  });

  it('푼 수를 올리고, 자격이 있을 때만 더 빠른 시간을 최고 기록으로 둔다', () => {
    let d = defaultData();
    const id = d.profiles[0].id;
    d = recordPuzzleSolve(d, 'sudoku', id, 'easy', { elapsedMs: 90000, bestEligible: true });
    d = recordPuzzleSolve(d, 'sudoku', id, 'easy', { elapsedMs: 80000, bestEligible: false }); // 힌트 사용
    d = recordPuzzleSolve(d, 'sudoku', id, 'easy', { elapsedMs: 95000, bestEligible: true });
    expect(d.puzzleStats.sudoku[id].easy).toEqual({ solved: 3, bestMs: 90000 });
    expect(bestBefore(d, 'sudoku', id, 'easy')).toBe(90000);
    expect(bestBefore(d, 'sudoku', id, 'hard')).toBeNull();
  });

  it('연습 판처럼 자격이 없으면 bestMs는 null로 남는다', () => {
    let d = defaultData();
    const id = d.profiles[0].id;
    d = recordPuzzleSolve(d, 'sudoku', id, 'p4', { elapsedMs: 20000, bestEligible: false });
    expect(d.puzzleStats.sudoku[id].p4).toEqual({ solved: 1, bestMs: null });
  });

  it('recordPuzzleSolve는 입력 AppData를 변경하지 않는다', () => {
    const d = defaultData();
    const before = JSON.stringify(d);
    recordPuzzleSolve(d, 'sudoku', d.profiles[0].id, 'easy', { elapsedMs: 1000, bestEligible: true });
    expect(JSON.stringify(d)).toBe(before);
  });

  it('프로필을 지우면 그 사람의 퍼즐 저장과 퍼즐 기록도 지운다', () => {
    let d = threePlayers();
    const [a, b] = d.profiles;
    d = recordPuzzleSolve(d, 'sudoku', a.id, 'easy', { elapsedMs: 50000, bestEligible: true });
    d = recordPuzzleSolve(d, 'sudoku', b.id, 'easy', { elapsedMs: 70000, bestEligible: true });
    d = {
      ...d,
      saves: {
        sudoku: { kind: 'puzzle', profileId: a.id, options: {}, puzzle: {}, history: [], elapsedMs: 0, hintUsed: false },
      },
    };
    expect(d.puzzleStats.sudoku[a.id]).toBeDefined();
    const r = removeProfile(d, a.id);
    expect(r.saves.sudoku).toBeUndefined();
    expect(r.puzzleStats.sudoku[a.id]).toBeUndefined();
    expect(r.puzzleStats.sudoku[b.id]).toEqual({ easy: { solved: 1, bestMs: 70000 } });
  });

  it('removeProfile은 프로필이 2명뿐이면 throw', () => {
    const d = defaultData();
    expect(() => removeProfile(d, d.profiles[0].id)).toThrow('플레이어는 최소 2명이 있어야 해요');
  });

  it('removeProfile은 없는 id면 throw', () => {
    expect(() => removeProfile(threePlayers(), 'nope')).toThrow('찾을 수 없는 프로필이에요');
  });

  it('recordResult win: 승자 win+1, 패자 loss+1', () => {
    const d = defaultData();
    const [a, b] = d.profiles;
    const r = recordResult(d, 'gomoku', [a.id, b.id], { kind: 'win', winner: 1 });
    expect(r.stats.gomoku[a.id]).toEqual({ win: 0, loss: 1, draw: 0 });
    expect(r.stats.gomoku[b.id]).toEqual({ win: 1, loss: 0, draw: 0 });
  });

  it('recordResult draw: 둘 다 draw+1, 누적된다', () => {
    let d = defaultData();
    const [a, b] = d.profiles;
    d = recordResult(d, 'gomoku', [a.id, b.id], { kind: 'draw' });
    d = recordResult(d, 'gomoku', [a.id, b.id], { kind: 'draw' });
    expect(d.stats.gomoku[a.id].draw).toBe(2);
    expect(d.stats.gomoku[b.id].draw).toBe(2);
  });

  it('입력 AppData를 변경하지 않는다', () => {
    const d = threePlayers();
    const [a, b] = d.profiles;
    const snapshot = structuredClone(d);
    addProfile(d, '새', '#E5779F');
    renameProfile(d, a.id, '바꿈');
    removeProfile(d, a.id);
    recordResult(d, 'gomoku', [a.id, b.id], { kind: 'win', winner: 0 });
    expect(d).toEqual(snapshot);
  });

  it('newId는 매번 다른 문자열', () => {
    expect(newId()).not.toBe(newId());
    expect(typeof newId()).toBe('string');
  });
});
