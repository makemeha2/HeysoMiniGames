import type { Settings } from './storage';

export type SoundName = 'place' | 'match' | 'oops' | 'win' | 'click';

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

// "킁?": bandpass 700Hz 노이즈 0.08초 뒤에 sine 300→420Hz 0.2초 상승
function sniff(ctx: BaseAudioContext, out: AudioNode, t: number): void {
  const length = 0.08;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.value = 700;
  noise.connect(bandpass);
  bandpass.connect(envelope(ctx, out, t, 0.8, 0.005, length));
  noise.start(t);
  noise.stop(t + length);

  tone(ctx, out, t + length, 'sine', 300, 420, 0.2, 0.5);
}

const ARPEGGIO = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6

// 꿀꿀을 세 번 한 뒤 장조 아르페지오
function victory(ctx: BaseAudioContext, out: AudioNode, t: number): void {
  for (let i = 0; i < 3; i++) oinkOink(ctx, out, t + i * 0.42);
  const start = t + 3 * 0.42;
  ARPEGGIO.forEach((freq, i) => tone(ctx, out, start + i * 0.12, 'triangle', freq, freq, 0.12, 0.4));
}

function click(ctx: BaseAudioContext, out: AudioNode, t: number): void {
  tone(ctx, out, t, 'sine', 880, 880, 0.04, 0.35, 0.004);
}

export const pigSynthSet: SoundSet = {
  id: 'pig-synth',
  name: '돼지 소리',
  play(ctx, name, volume) {
    const master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    const t = ctx.currentTime;
    switch (name) {
      case 'place':
        return oink(ctx, master, t);
      case 'match':
        return oinkOink(ctx, master, t);
      case 'oops':
        return sniff(ctx, master, t);
      case 'win':
        return victory(ctx, master, t);
      case 'click':
        return click(ctx, master, t);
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
