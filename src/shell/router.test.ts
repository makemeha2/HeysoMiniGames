import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { parseHash, toHash, useRoute, type Route } from './router';

afterEach(() => {
  window.location.hash = '';
});

describe('parseHash / toHash', () => {
  it("parseHash('#/game/gomoku')는 오목 게임 화면이다", () => {
    expect(parseHash('#/game/gomoku')).toEqual({ page: 'game', gameId: 'gomoku' });
  });

  it('모르는 주소나 빈 주소는 홈이다', () => {
    expect(parseHash('#/xyz')).toEqual({ page: 'home' });
    expect(parseHash('')).toEqual({ page: 'home' });
    expect(parseHash('#/game/')).toEqual({ page: 'home' });
    expect(parseHash('#/game/a/b')).toEqual({ page: 'home' });
  });

  it('깨진 퍼센트 인코딩 주소는 에러 없이 홈이다', () => {
    expect(parseHash('#/game/%')).toEqual({ page: 'home' });
    expect(parseHash('#/game/%E0%A4%A')).toEqual({ page: 'home' });
  });

  it('toHash와 parseHash는 왕복 변환이 일치한다', () => {
    const routes: Route[] = [
      { page: 'home' },
      { page: 'game', gameId: 'gomoku' },
      { page: 'stats' },
      { page: 'settings' },
    ];
    for (const r of routes) {
      expect(parseHash(toHash(r))).toEqual(r);
    }
  });
});

describe('useRoute', () => {
  it('이동하면 화면과 주소가 함께 바뀐다', () => {
    const { result } = renderHook(() => useRoute());
    expect(result.current[0]).toEqual({ page: 'home' });
    act(() => result.current[1]({ page: 'game', gameId: 'gomoku' }));
    expect(result.current[0]).toEqual({ page: 'game', gameId: 'gomoku' });
    expect(window.location.hash).toBe('#/game/gomoku');
  });

  it('주소가 바깥에서 바뀌면(hashchange) 화면을 따라 바꾼다', () => {
    const { result } = renderHook(() => useRoute());
    act(() => {
      window.location.hash = '#/stats';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(result.current[0]).toEqual({ page: 'stats' });
  });
});
