import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { Settings } from './storage';
import type { SoundSet } from './sound';

// sound.ts는 AudioContext를 모듈 안에 하나만 들고 있으므로, 테스트마다 새로 불러온다.
async function loadSound() {
  vi.resetModules();
  return import('./sound');
}

type PlayMock = Mock<SoundSet['play']>;

function fakeSet(): SoundSet & { play: PlayMock } {
  return { id: 'fake', name: '가짜', play: vi.fn<SoundSet['play']>() };
}

const on: Settings = { sound: true, volume: 0.4, showHints: true, showTimer: true, showMistakes: true };
const off: Settings = { sound: false, volume: 0.4, showHints: true, showTimer: true, showMistakes: true };

describe('playSound', () => {
  let ctor: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    ctor = vi.fn(function (this: { state: string; resume: () => Promise<void> }) {
      this.state = 'running';
      this.resume = vi.fn(() => Promise.resolve());
    });
    vi.stubGlobal('AudioContext', ctor);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('playSound: sound=false면 AudioContext 생성자가 호출되지 않는다', async () => {
    const { playSound } = await loadSound();
    const set = fakeSet();
    playSound('place', off, set);
    expect(ctor).not.toHaveBeenCalled();
    expect(set.play).not.toHaveBeenCalled();
  });

  it('playSound: sound=true면 set.play가 volume과 함께 호출된다', async () => {
    const { playSound } = await loadSound();
    const set = fakeSet();
    playSound('match', on, set);
    expect(set.play).toHaveBeenCalledTimes(1);
    expect(set.play).toHaveBeenCalledWith(ctor.mock.instances[0], 'match', 0.4);
  });

  it('AudioContext는 처음 한 번만 만들고 다시 쓴다', async () => {
    const { playSound } = await loadSound();
    const set = fakeSet();
    playSound('place', on, set);
    playSound('click', on, set);
    expect(ctor).toHaveBeenCalledTimes(1);
    expect(set.play.mock.calls[0][0]).toBe(set.play.mock.calls[1][0]);
  });

  it('멈춘(suspended) AudioContext는 다시 깨운다', async () => {
    ctor.mockImplementation(function (this: { state: string; resume: () => Promise<void> }) {
      this.state = 'suspended';
      this.resume = vi.fn(() => Promise.resolve());
    });
    const { playSound } = await loadSound();
    playSound('place', on, fakeSet());
    const ctx = ctor.mock.instances[0] as { resume: ReturnType<typeof vi.fn> };
    expect(ctx.resume).toHaveBeenCalled();
  });

  it('set.play가 오류를 던져도 playSound 밖으로 나오지 않는다', async () => {
    const { playSound } = await loadSound();
    const set = fakeSet();
    set.play.mockImplementation(() => {
      throw new Error('오디오 고장');
    });
    expect(() => playSound('win', on, set)).not.toThrow();
    expect(set.play).toHaveBeenCalledTimes(1);
  });

  it('닫힌(closed) AudioContext로는 소리를 내지 않는다', async () => {
    ctor.mockImplementation(function (this: { state: string; resume: () => Promise<void> }) {
      this.state = 'closed';
      this.resume = vi.fn(() => Promise.resolve());
    });
    const { playSound } = await loadSound();
    const set = fakeSet();
    expect(() => playSound('place', on, set)).not.toThrow();
    expect(set.play).not.toHaveBeenCalled();
    const ctx = ctor.mock.instances[0] as { resume: ReturnType<typeof vi.fn> };
    expect(ctx.resume).not.toHaveBeenCalled();
  });

  it('AudioContext가 없는 환경에서는 조용히 아무것도 하지 않는다', async () => {
    vi.stubGlobal('AudioContext', undefined);
    const { playSound } = await loadSound();
    const set = fakeSet();
    expect(() => playSound('win', on, set)).not.toThrow();
    expect(set.play).not.toHaveBeenCalled();
  });
});
