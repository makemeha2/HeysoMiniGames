import type { Settings } from './storage';

export type SoundName = 'place' | 'match' | 'pair' | 'miss' | 'oops' | 'win' | 'click' | 'thump';

export interface SoundSet {
  id: string;
  name: string;
  play(ctx: AudioContext, name: SoundName, volume: number): void;
}

// 지수 곡선은 0에 닿을 수 없으므로 "거의 0"을 쓴다.
const SILENT = 0.0001;

// 짧게 올라갔다가 지수로 사라지는 소리 크기 곡선을 단다.
function envelope(ctx: BaseAudioContext, out: AudioNode, t: number, peak: number, attack: number, length: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(SILENT, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(SILENT, t + length);
  g.connect(out);
  return g;
}

function tone(
  ctx: BaseAudioContext,
  out: AudioNode,
  t: number,
  type: OscillatorType,
  from: number,
  to: number,
  length: number,
  peak: number,
  attack = 0.01,
): void {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + length);
  osc.connect(envelope(ctx, out, t, peak, attack, length));
  osc.start(t);
  osc.stop(t + length + 0.02);
}

// "꿀": sawtooth 460→240Hz, 0.16초 지수 하강, lowpass 1000Hz, attack 0.01초
function oink(ctx: BaseAudioContext, out: AudioNode, t: number, pitch = 1): void {
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 1000;
  lowpass.connect(out);
  tone(ctx, lowpass, t, 'sawtooth', 460 * pitch, 240 * pitch, 0.16, 0.6);
}

// "꿀꿀": 0.18초 간격으로 두 번, 두 번째는 1.15배 높게
function oinkOink(ctx: BaseAudioContext, out: AudioNode, t: number): void {
  oink(ctx, out, t);
  oink(ctx, out, t + 0.18, 1.15);
}

// 걸러 낸 짧은 잡음
function noiseBurst(
  ctx: BaseAudioContext,
  out: AudioNode,
  t: number,
  filter: BiquadFilterType,
  freq: number,
  length: number,
  peak: number,
): void {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const pass = ctx.createBiquadFilter();
  pass.type = filter;
  pass.frequency.value = freq;
  noise.connect(pass);
  pass.connect(envelope(ctx, out, t, peak, 0.005, length));
  noise.start(t);
  noise.stop(t + length);
}

// "킁?": bandpass 700Hz 노이즈 0.08초 뒤에 sine 300→420Hz 0.2초 상승
function sniff(ctx: BaseAudioContext, out: AudioNode, t: number): void {
  const length = 0.08;
  noiseBurst(ctx, out, t, 'bandpass', 700, length, 0.8);
  tone(ctx, out, t + length, 'sine', 300, 420, 0.2, 0.5);
}

const ARPEGGIO = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6

function arpeggio(ctx: BaseAudioContext, out: AudioNode, start: number): void {
  ARPEGGIO.forEach((freq, i) => tone(ctx, out, start + i * 0.12, 'triangle', freq, freq, 0.12, 0.4));
}

// 꿀꿀을 세 번 한 뒤 장조 아르페지오
function victory(ctx: BaseAudioContext, out: AudioNode, t: number): void {
  for (let i = 0; i < 3; i++) oinkOink(ctx, out, t + i * 0.42);
  arpeggio(ctx, out, t + 3 * 0.42);
}

// ── 녹음 파일 소리 ──
// 이 이름의 소리는 public/에 둔 녹음 파일을 튼다(출처는 CREDITS.md).
// 파일을 아직 못 읽었거나 읽지 못하면 아래 합성 소리를 대신 낸다.
export const SOUND_FILES: Partial<Record<SoundName, string>> = {
  oops: 'sounds/pig-oink.mp3', // 실수, 차례 건너뛰기
  pair: 'sounds/pig-squeak.mp3', // 카드 짝을 찾았을 때
  win: 'sounds/pig-squeak.mp3', // 이겼을 때(뒤에 아르페지오가 이어진다)
};

const fileBuffers = new WeakMap<BaseAudioContext, Partial<Record<SoundName, AudioBuffer>>>();

/** 녹음 파일을 미리 읽어 소리로 풀어 둔다. 실패하면 조용히 합성 소리를 쓴다. */
export function preloadSoundFiles(ctx: BaseAudioContext, base: string = import.meta.env.BASE_URL): void {
  if (fileBuffers.has(ctx) || typeof ctx.decodeAudioData !== 'function' || typeof fetch !== 'function') return;
  const buffers: Partial<Record<SoundName, AudioBuffer>> = {};
  fileBuffers.set(ctx, buffers);
  for (const [name, path] of Object.entries(SOUND_FILES) as [SoundName, string][]) {
    fetch(base + path)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText))))
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => {
        buffers[name] = buffer;
      })
      .catch(() => {});
  }
}

// 읽어 둔 파일을 튼다. 끝나는 시각을 돌려준다(없으면 null).
function playFile(ctx: BaseAudioContext, out: AudioNode, t: number, name: SoundName): number | null {
  const buffer = fileBuffers.get(ctx)?.[name];
  if (!buffer) return null;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(out);
  src.start(t);
  return t + buffer.duration;
}

function click(ctx: BaseAudioContext, out: AudioNode, t: number): void {
  tone(ctx, out, t, 'sine', 880, 880, 0.04, 0.35, 0.004);
}

// "동-동": 부드러운 두 음이 낮아진다. 자주 나는 소리라서 돼지 소리 대신 짧고 조용하게 낸다
function softMiss(ctx: BaseAudioContext, out: AudioNode, t: number): void {
  tone(ctx, out, t, 'sine', 440, 440, 0.14, 0.3);
  tone(ctx, out, t + 0.11, 'sine', 329.63, 329.63, 0.2, 0.3);
}

// "쿵": 묵직하게 떨어지는 낮은 음 + 부딪히는 잡음. 작은 스피커에서도 들리게 조금 높은 음을 겹친다
function thump(ctx: BaseAudioContext, out: AudioNode, t: number): void {
  tone(ctx, out, t, 'sine', 150, 42, 0.34, 1, 0.004);
  tone(ctx, out, t, 'triangle', 260, 80, 0.13, 0.5, 0.003);
  noiseBurst(ctx, out, t, 'lowpass', 420, 0.12, 0.8);
}

export const pigSynthSet: SoundSet = {
  id: 'pig-synth',
  name: '돼지 소리',
  play(ctx, name, volume) {
    const master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    const t = ctx.currentTime;
    const fileEnd = playFile(ctx, master, t, name);
    if (fileEnd !== null) {
      if (name === 'win') arpeggio(ctx, master, fileEnd);
      return;
    }
    switch (name) {
      case 'place':
        return oink(ctx, master, t);
      case 'match':
      case 'pair':
        return oinkOink(ctx, master, t);
      case 'oops':
        return sniff(ctx, master, t);
      case 'miss':
        return softMiss(ctx, master, t);
      case 'win':
        return victory(ctx, master, t);
      case 'click':
        return click(ctx, master, t);
      case 'thump':
        return thump(ctx, master, t);
    }
  },
};

let shared: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (shared) return shared;
  const Ctor = globalThis.AudioContext as typeof AudioContext | undefined;
  if (!Ctor) return null;
  try {
    shared = new Ctor();
  } catch {
    return null;
  }
  preloadSoundFiles(shared);
  return shared;
}

// sound=false면 AudioContext를 만들지 않는다.
// 소리는 덤이다: 닫힌 컨텍스트는 건너뛰고, 소리를 내다 오류가 나도 화면으로 번지지 않게 삼킨다.
export function playSound(name: SoundName, settings: Settings, set: SoundSet = pigSynthSet): void {
  if (!settings.sound) return;
  const ctx = audioContext();
  if (!ctx || ctx.state === 'closed') return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  try {
    set.play(ctx, name, settings.volume);
  } catch {
    // 소리 없이 계속한다
  }
}
