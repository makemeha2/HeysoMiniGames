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

describe('녹음 파일 소리', () => {
  const RECORDED = { duration: 0.8 };

  // 필요한 것만 흉내 낸 오디오 컨텍스트: 만든 노드를 기록한다
  function fakeCtx() {
    const nodes: { kind: string; n: { buffer: unknown } }[] = [];
    const node = (kind: string) => {
      const n = {
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        gain: { value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        frequency: { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        type: '',
        buffer: null as unknown,
      };
      nodes.push({ kind, n });
      return n;
    };
    // 녹음 파일(decodeAudioData로 푼 것)을 튼 소스는 'file', 그 밖의 버퍼 소스(합성 잡음)는 'source'
    const made = {
      get list() {
        return nodes.map(({ kind, n }) => (kind === 'source' && n.buffer === RECORDED ? 'file' : kind));
      },
      clear: () => void (nodes.length = 0),
    };
    const ctx = {
      currentTime: 0,
      sampleRate: 8000,
      destination: {},
      createGain: () => node('gain'),
      createOscillator: () => node('osc'),
      createBiquadFilter: () => node('filter'),
      createBufferSource: () => node('source'),
      createBuffer: () => ({ getChannelData: () => new Float32Array(10) }),
      decodeAudioData: vi.fn(() => Promise.resolve(RECORDED)),
    };
    return { ctx: ctx as unknown as AudioContext, made };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('파일을 읽기 전에는 합성 소리를, 읽은 뒤에는 파일을 튼다', async () => {
    const { pigSynthSet, preloadSoundFiles, SOUND_FILES } = await loadSound();
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(4)) }));
    vi.stubGlobal('fetch', fetchMock);
    const { ctx, made } = fakeCtx();

    pigSynthSet.play(ctx, 'oops', 0.5);
    expect(made.list).not.toContain('file');

    preloadSoundFiles(ctx, '/base/');
    expect(fetchMock).toHaveBeenCalledWith('/base/' + SOUND_FILES.oops);
    await vi.waitFor(() => expect(ctx.decodeAudioData).toHaveBeenCalledTimes(Object.keys(SOUND_FILES).length));
    await Promise.resolve();

    made.clear();
    pigSynthSet.play(ctx, 'oops', 0.5);
    expect(made.list.filter((k) => k === 'file')).toHaveLength(1);
    expect(made.list).not.toContain('osc');

    // 이겼을 때는 파일 뒤에 아르페지오(음 4개)가 이어진다
    made.clear();
    pigSynthSet.play(ctx, 'win', 0.5);
    expect(made.list.filter((k) => k === 'file')).toHaveLength(1);
    expect(made.list.filter((k) => k === 'osc')).toHaveLength(4);

    // 카드가 틀렸을 때는 녹음 파일 없이 짧은 두 음만 낸다
    made.clear();
    pigSynthSet.play(ctx, 'miss', 0.5);
    expect(made.list).not.toContain('file');
    expect(made.list.filter((k) => k === 'osc')).toHaveLength(2);

    // 파일이 없는 소리는 그대로 합성한다
    made.clear();
    pigSynthSet.play(ctx, 'place', 0.5);
    expect(made.list).not.toContain('file');
  });

  it('파일을 읽지 못하면 오류 없이 합성 소리를 쓴다', async () => {
    const { pigSynthSet, preloadSoundFiles } = await loadSound();
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, statusText: 'Not Found' })));
    const { ctx, made } = fakeCtx();
    preloadSoundFiles(ctx, '/');
    await new Promise((r) => setTimeout(r, 0));
    pigSynthSet.play(ctx, 'oops', 0.5);
    expect(made.list).not.toContain('file');
    expect(made.list).toContain('osc');
  });
});
