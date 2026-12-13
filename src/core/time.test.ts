import { describe, expect, it } from 'vitest';
import { formatElapsed } from './time';

describe('formatElapsed', () => {
  it('분:초, 한 시간이 넘으면 시:분:초로 쓰고 초 아래는 버린다', () => {
    expect(formatElapsed(0)).toBe('0:00');
    expect(formatElapsed(5_999)).toBe('0:05');
    expect(formatElapsed(192_000)).toBe('3:12');
    expect(formatElapsed(3_723_400)).toBe('1:02:03');
  });
});
