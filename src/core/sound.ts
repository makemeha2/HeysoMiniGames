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

// ── 돼지 목소리 재료 ──
// 진짜 돼지 소리는 맑은 음이 아니다. 목에서 "드드득" 끊기는 거친 떨림(초당 20~40번)이 코와 입을 지나
// 콧소리 섞인 낮은 울림이 된다. 그래서 톱니파+잡음을 떨림으로 끊고, 코·입 울림 필터를 지나게 한 뒤 살짝 찌그러뜨린다.

function noiseBuffer(ctx: BaseAudioContext, length: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

// 부드럽게 찌그러뜨려 꺼끌꺼끌한 느낌을 낸다
function grit(ctx: BaseAudioContext, out: AudioNode, amount: number): WaveShaperNode {
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(512);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  shaper.curve = curve;
  shaper.connect(out);
  return shaper;
}

// 필터를 지나면 소리가 작아지므로 이만큼 키워서 찌그러뜨리기 단계로 보낸다
const DRIVE = 3;

// 울림 필터 여러 개를 나란히 둔다(코·입이 만드는 소리 빛깔)
function formants(ctx: BaseAudioContext, out: AudioNode, bands: ReadonlyArray<readonly [number, number, number]>): GainNode {
  const input = ctx.createGain();
  const drive = ctx.createGain();
  drive.gain.value = DRIVE;
  drive.connect(out);
  for (const [freq, q, gain] of bands) {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    input.connect(bp);
    bp.connect(g);
    g.connect(drive);
  }
  return input;
}

// 소리를 rate(초당 횟수)로 끊어 "드드득" 떨게 한다. depth 0~1
function flutter(ctx: BaseAudioContext, t: number, length: number, rate: number, depth: number): GainNode {
  const am = ctx.createGain();
  am.gain.value = 1 - depth / 2;
  const lfo = ctx.createOscillator();
  lfo.type = 'square';
  lfo.frequency.setValueAtTime(rate, t);
  lfo.frequency.linearRampToValueAtTime(rate * 0.8, t + length);
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.value = depth / 2;
  lfo.connect(lfoDepth);
  lfoDepth.connect(am.gain);
  lfo.start(t);
  lfo.stop(t + length + 0.05);
  return am;
}

const GRUNT_BANDS = [
  [260, 2.5, 1.2], // 콧속 낮은 울림
  [650, 3, 0.9],
  [1500, 5, 0.35],
] as const;

/**
 * "꿀" 한 번: 낮고 거친 콧소리 꿀꿀거림.
 * pitch는 목소리 높이 배율, length는 길이(초).
 */
function grunt(ctx: BaseAudioContext, out: AudioNode, t: number, pitch = 1, length = 0.2, peak = 0.9): void {
  const body = envelope(ctx, out, t, peak, 0.02, length);
  const shaped = grit(ctx, body, 3);
  const tract = formants(ctx, shaped, GRUNT_BANDS);
  const am = flutter(ctx, t, length, 28 * pitch, 0.85);
  am.connect(tract);

  // 목소리: 낮은 톱니파, 끝으로 갈수록 처진다
  const voice = ctx.createOscillator();
  voice.type = 'sawtooth';
  voice.frequency.setValueAtTime(150 * pitch, t);
  voice.frequency.exponentialRampToValueAtTime(95 * pitch, t + length);
  const voiceGain = ctx.createGain();
  voiceGain.gain.value = 0.7;
  voice.connect(voiceGain);
  voiceGain.connect(am);
  voice.start(t);
  voice.stop(t + length + 0.05);

  // 숨소리: 잡음이 섞여야 꺼칠하다
  const breath = ctx.createBufferSource();
  breath.buffer = noiseBuffer(ctx, length + 0.05);
  const breathGain = ctx.createGain();
  breathGain.gain.value = 0.45;
  breath.connect(breathGain);
  breathGain.connect(am);
  breath.start(t);
  breath.stop(t + length + 0.05);
}

/** "킁": 코로 세게 내쉬는 짧은 콧김. 콧구멍이 떨리며 푸르르 소리가 난다. */
function snort(ctx: BaseAudioContext, out: AudioNode, t: number, pitch = 1): void {
  const length = 0.16;
  const body = envelope(ctx, out, t, 1, 0.006, length);
  const shaped = grit(ctx, body, 2.5);
  const nose = formants(ctx, shaped, [
    [420 * pitch, 2, 1.3],
    [1100 * pitch, 3, 0.8],
    [2600 * pitch, 4, 0.3],
  ]);
  const am = flutter(ctx, t, length, 55, 0.7);
  am.connect(nose);
  const air = ctx.createBufferSource();
  air.buffer = noiseBuffer(ctx, length + 0.05);
  air.connect(am);
  air.start(t);
  air.stop(t + length + 0.05);
  // 콧김 끝에 붙는 낮은 "흥"
  const hum = ctx.createOscillator();
  hum.type = 'sawtooth';
  hum.frequency.setValueAtTime(130 * pitch, t);
  hum.frequency.exponentialRampToValueAtTime(90 * pitch, t + length);
  const humGain = ctx.createGain();
  humGain.gain.value = 0.35;
  hum.connect(humGain);
  humGain.connect(am);
  hum.start(t);
  hum.stop(t + length + 0.05);
}

/** "꾸엑!": 높고 날카로운 돼지 비명. 확 올라갔다가 떨면서 꺾여 내려온다. */
function squeal(ctx: BaseAudioContext, out: AudioNode, t: number, pitch = 1, length = 0.55): void {
  const body = envelope(ctx, out, t, 0.55, 0.03, length);
  const shaped = grit(ctx, body, 4);
  const mouth = formants(ctx, shaped, [
    [1300 * pitch, 2, 1],
    [2800 * pitch, 3, 0.7],
    [4200 * pitch, 5, 0.3],
  ]);

  const voice = ctx.createOscillator();
  voice.type = 'sawtooth';
  const f = 700 * pitch;
  voice.frequency.setValueAtTime(f * 0.7, t); // "꾸"
  voice.frequency.exponentialRampToValueAtTime(f * 1.6, t + length * 0.25); // "엑!"
  voice.frequency.exponentialRampToValueAtTime(f * 1.25, t + length * 0.6);
  voice.frequency.exponentialRampToValueAtTime(f * 0.8, t + length);

  // 빠르고 거친 떨림
  const wobble = ctx.createOscillator();
  wobble.frequency.value = 38;
  const wobbleDepth = ctx.createGain();
  wobbleDepth.gain.value = 70 * pitch;
  wobble.connect(wobbleDepth);
  wobbleDepth.connect(voice.frequency);

  const am = flutter(ctx, t, length, 45, 0.35);
  voice.connect(am);
  am.connect(mouth);

  voice.start(t);
  wobble.start(t);
  voice.stop(t + length + 0.05);
  wobble.stop(t + length + 0.05);
}

// "꿀꿀": 두 번, 두 번째는 조금 높고 짧게
function oinkOink(ctx: BaseAudioContext, out: AudioNode, t: number): void {
  grunt(ctx, out, t, 1, 0.17);
  grunt(ctx, out, t + 0.2, 1.12, 0.14);
}

// "킁킁?": 콧김 두 번
function sniff(ctx: BaseAudioContext, out: AudioNode, t: number): void {
  snort(ctx, out, t);
  snort(ctx, out, t + 0.2, 1.1);
}

const ARPEGGIO = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6

// "꾸엑!" 신나게 두 번, 꿀꿀, 그리고 장조 아르페지오
function victory(ctx: BaseAudioContext, out: AudioNode, t: number): void {
  squeal(ctx, out, t, 1, 0.5);
  squeal(ctx, out, t + 0.55, 1.15, 0.4);
  oinkOink(ctx, out, t + 1.05);
  const start = t + 1.5;
  ARPEGGIO.forEach((freq, i) => tone(ctx, out, start + i * 0.12, 'triangle', freq, freq, 0.12, 0.35));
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
        return grunt(ctx, master, t);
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
