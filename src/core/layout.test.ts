import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { layoutOf, useLayout } from './layout';

describe('layoutOf', () => {
  it.each([
    ['노트북', 1366, 768, false, 'desktop', false],
    ['낮은 PC 창', 1366, 560, false, 'desktop', false],
    ['폰 세로', 375, 812, true, 'stack', true],
    ['폰 가로', 844, 390, true, 'side', true],
    ['태블릿 세로', 768, 1024, true, 'stack', false],
    ['태블릿 가로', 1024, 768, true, 'side', false],
    ['큰 태블릿 가로', 1366, 1024, true, 'side', false],
    ['좁은 PC 창', 500, 900, false, 'stack', true],
  ] as const)('%s', (_, width, height, coarse, mode, phone) => {
    expect(layoutOf(width, height, coarse)).toEqual({ mode, phone });
  });
});

it('matchMedia가 없으면 데스크톱으로 본다', () => {
  expect(renderHook(() => useLayout()).result.current).toEqual({ mode: 'desktop', phone: false });
});
