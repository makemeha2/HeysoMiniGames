import { memo, useId, type JSX, type ReactNode } from 'react';
import type { PlayerIndex } from '../../core/types';
import type { PieceSymbol } from './rules';

export type Mood = 'normal' | 'scared' | 'joy';

interface Palette {
  body: string;
  far: string;
  line: string;
  ear: string;
  snout: string;
  nostril: string;
  light: string;
  pale: string; // 겁먹어 파랗게 질린 색
  paleEar: string;
}

const PALETTES: readonly [Palette, Palette] = [
  {
    body: '#F9B4CC',
    far: '#EE97B7',
    line: '#C9648C',
    ear: '#E5779F',
    snout: '#EE8DB0',
    nostril: '#9E3F63',
    light: '#FFE3EC',
    pale: '#7DBBEA',
    paleEar: '#5E9FD2',
  },
  {
    body: '#A9713F',
    far: '#8A5730',
    line: '#5A3620',
    ear: '#D99A80',
    snout: '#DDAA82',
    nostril: '#5A3620',
    light: '#C99668',
    pale: '#5C9AC9',
    paleEar: '#477FAB',
  },
];

const EYE = '#3E2833';
const GOLD = '#FFD257';
const GOLD_LINE = '#B07A12';
const RED = '#E5484D';
const SIDES = [1, -1] as const;

const outline = (c: Palette, strokeWidth = 2.8) =>
  ({ stroke: c.line, strokeWidth, strokeLinejoin: 'round', strokeLinecap: 'round' }) as const;
const gold = (strokeWidth = 2.6) =>
  ({ fill: GOLD, stroke: GOLD_LINE, strokeWidth, strokeLinejoin: 'round' }) as const;

interface Look {
  c: Palette;
  mood: Mood;
  gradientId: string;
}

// 위는 파랗고 아래로 갈수록 제 색으로 돌아온다
function PaleGradient({ id, c, y1, y2 }: { id: string; c: Palette; y1: number; y2: number }) {
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={y1} y2={y2}>
      <stop offset={0} stopColor={c.pale} />
      <stop offset={0.55} stopColor={c.pale} />
      <stop offset={1} stopColor={c.body} />
    </linearGradient>
  );
}

function Snout({ x, y, w, c }: { x: number; y: number; w: number; c: Palette }) {
  return (
    <>
      <ellipse cx={x} cy={y} rx={w} ry={w * 0.72} fill={c.snout} {...outline(c, 2.2)} />
      {SIDES.map((k) => (
        <ellipse key={k} cx={x + k * w * 0.36} cy={y} rx={w * 0.15} ry={w * 0.26} fill={c.nostril} />
      ))}
    </>
  );
}

function CalmEyes({ x, y, d, r, joy }: { x: number; y: number; d: number; r: number; joy: boolean }) {
  return SIDES.map((k) =>
    joy ? (
      <path
        key={k}
        d={`M${x + k * d - r * 1.3} ${y + r * 0.6} q${r * 1.3} ${-r * 2.4} ${r * 2.6} 0`}
        fill="none"
        stroke={EYE}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
    ) : (
      <g key={k}>
        <circle cx={x + k * d} cy={y} r={r} fill={EYE} />
        <circle cx={x + k * d + r * 0.3} cy={y - r * 0.35} r={r * 0.35} fill="#fff" />
      </g>
    ),
  );
}

// 걱정하는 눈썹, 동그래진 눈과 눈물, 덜덜 떨리는 입
function ScaredFeatures({
  x,
  brow,
  eye,
  mouth,
}: {
  x: number;
  brow: { y: number; d: number; w: number; h: number };
  eye: { y: number; d: number; r: number };
  mouth: { y: number; w: number };
}) {
  const half = mouth.w / 2;
  return (
    <>
      {SIDES.map((k) => (
        <g key={k}>
          <path
            d={`M${x + k * (brow.d + brow.w)} ${brow.y + brow.h} L${x + k * (brow.d - brow.w * 0.6)} ${brow.y}`}
            stroke={EYE}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
          <circle cx={x + k * eye.d} cy={eye.y} r={eye.r} fill="#fff" stroke={EYE} strokeWidth={1.6} />
          <circle cx={x + k * eye.d} cy={eye.y + eye.r * 0.1} r={eye.r * 0.3} fill={EYE} />
          <ellipse
            cx={x + k * (eye.d + eye.r * 0.75)}
            cy={eye.y + eye.r * 1.05}
            rx={eye.r * 0.42}
            ry={eye.r * 0.55}
            fill="#CDEBFB"
            stroke="#2E86B8"
            strokeWidth={1.1}
          />
        </g>
      ))}
      <path
        d={`M${x - mouth.w} ${mouth.y} q${mouth.w / 4} ${-mouth.w * 0.35} ${half} 0 t${half} 0 t${half} 0 t${half} 0`}
        fill="none"
        stroke={EYE}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </>
  );
}

/** 돼지 얼굴. x, y는 가운데, r은 머리 반지름이다. */
function Face({ x, y, r, look }: { x: number; y: number; r: number; look: Look }) {
  const { c, mood, gradientId } = look;
  const scared = mood === 'scared';
  const scale = r / 25;
  return (
    <>
      {scared && <PaleGradient id={gradientId} c={c} y1={y - r} y2={y + r * 0.45} />}
      {SIDES.map((k) => (
        <g key={k} transform={`translate(${x} ${y}) scale(${k * scale} ${scale})`}>
          <path
            d="M7 -21 C12 -31 22 -35 26 -31 C29 -27 27 -16 21 -9Z"
            fill={scared ? c.pale : c.body}
            {...outline(c, 2.8 / scale)}
          />
          <path d="M13 -21 C17 -27 22 -29 23.5 -27 C25 -25 24 -18 20 -13Z" fill={scared ? c.paleEar : c.ear} />
        </g>
      ))}
      <circle cx={x} cy={y} r={r} fill={scared ? `url(#${gradientId})` : c.body} {...outline(c)} />
      {scared ? (
        <>
          <ScaredFeatures
            x={x}
            brow={{ y: y - r * 0.6, d: r * 0.42, w: r * 0.22, h: r * 0.14 }}
            eye={{ y: y - r * 0.14, d: r * 0.43, r: r * 0.22 }}
            mouth={{ y: y + r * 0.68, w: r * 0.26 }}
          />
          <Snout x={x} y={y + r * 0.3} w={r * 0.32} c={c} />
          {/* 턱 밑에 모은 두 발 */}
          {SIDES.map((k) => (
            <ellipse
              key={k}
              cx={x + k * r * 0.52}
              cy={y + r * 0.84}
              rx={r * 0.23}
              ry={r * 0.19}
              fill={c.far}
              {...outline(c, 2)}
            />
          ))}
        </>
      ) : (
        <>
          {SIDES.map((k) => (
            <ellipse key={k} cx={x + k * r * 0.66} cy={y + r * 0.28} rx={r * 0.17} ry={r * 0.12} fill="#FF7FA6" opacity={0.7} />
          ))}
          <CalmEyes x={x} y={y - r * 0.16} d={r * 0.45} r={r * 0.13} joy={mood === 'joy'} />
          <Snout x={x} y={y + r * 0.3} w={r * 0.38} c={c} />
        </>
      )}
    </>
  );
}

function SittingBody({ c }: { c: Palette }) {
  return (
    <>
      <ellipse cx={50} cy={81} rx={25} ry={12.5} fill={c.body} {...outline(c)} />
      <ellipse cx={37} cy={89} rx={7.5} ry={4.5} fill={c.far} {...outline(c, 2.2)} />
      <ellipse cx={63} cy={89} rx={7.5} ry={4.5} fill={c.far} {...outline(c, 2.2)} />
    </>
  );
}

function King({ look }: { look: Look }) {
  const { c } = look;
  return (
    <>
      <path d="M30 66 C20 74 17 86 17 92 H83 C83 86 80 74 70 66Z" fill={RED} {...outline(c)} />
      <SittingBody c={c} />
      <Face x={50} y={55} r={24} look={look} />
      <path d="M47 8 h6 v6 h6 v6 h-6 v8 h-6 v-8 h-6 v-6 h6Z" {...gold(2.4)} />
      <path d="M30 40 L26 21 L39 29 L50 19 L61 29 L74 21 L70 40 Q50 31 30 40Z" {...gold()} />
      <circle cx={50} cy={29} r={3} fill={RED} />
    </>
  );
}

const TIARA_GEMS = [
  [25, 16],
  [50, 8],
  [75, 16],
] as const;
const PEARLS = [-14, -7, 0, 7, 14] as const;

function Queen({ look }: { look: Look }) {
  const { c } = look;
  return (
    <>
      <SittingBody c={c} />
      <Face x={50} y={55} r={24} look={look} />
      <path d="M32 38 L25 17 L41 27 L50 9 L59 27 L75 17 L68 38 Q50 30 32 38Z" {...gold()} />
      {TIARA_GEMS.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r={3.8} fill="#7CC4EC" stroke={GOLD_LINE} strokeWidth={1.8} />
      ))}
      <path d="M35.8 50 l-3.6 -2.4 M64.2 50 l3.6 -2.4" stroke={EYE} strokeWidth={1.7} strokeLinecap="round" />
      {PEARLS.map((d) => (
        <circle key={d} cx={50 + d} cy={80 - (d * d) / 45} r={2.8} fill="#fff" {...outline(c, 1.4)} />
      ))}
    </>
  );
}

function Rook({ look }: { look: Look }) {
  const { c, mood, gradientId } = look;
  const scared = mood === 'scared';
  return (
    <>
      {scared && <PaleGradient id={gradientId} c={c} y1={40} y2={66} />}
      <path d="M69 66 C80 68 82 58 76 57 C71 57 72 64 78 63" fill="none" {...outline(c, 3)} />
      <rect x={21} y={81} width={58} height={12} rx={6} fill={c.far} {...outline(c)} />
      <rect x={28} y={73} width={44} height={9} rx={4.5} fill={c.body} {...outline(c)} />
      <path d="M35 44 H65 L69 74 H31Z" fill={scared ? `url(#${gradientId})` : c.body} {...outline(c)} />
      <path
        d="M27 19 h11 v8 h7 v-8 h10 v8 h7 v-8 h11 v19 l-8 7 H35 l-8 -7Z"
        fill={scared ? c.pale : c.body}
        {...outline(c)}
      />
      {SIDES.map((k) => (
        <g key={k} transform={`translate(50 0) scale(${k} 1)`}>
          <path d="M14 40 C20 36 27 38 27 43 C27 49 21 52 16 50Z" fill={scared ? c.paleEar : c.ear} {...outline(c)} />
        </g>
      ))}
      {scared ? (
        <>
          <ScaredFeatures
            x={50}
            brow={{ y: 40.5, d: 8, w: 4, h: 2.5 }}
            eye={{ y: 50, d: 8.5, r: 4.6 }}
            mouth={{ y: 69, w: 5.5 }}
          />
          <Snout x={50} y={60} w={6.5} c={c} />
        </>
      ) : (
        <>
          <CalmEyes x={50} y={50} d={8} r={2.3} joy={mood === 'joy'} />
          <Snout x={50} y={59} w={7.5} c={c} />
        </>
      )}
    </>
  );
}

function Bishop({ look }: { look: Look }) {
  const { c } = look;
  return (
    <>
      <SittingBody c={c} />
      <Face x={50} y={58} r={23} look={look} />
      <path d="M30 45 C29 28 38 15 50 6 C62 15 71 28 70 45 Q50 36 30 45Z" fill="#FFF8E8" {...outline(c)} />
      <path d="M50 16 V34 M43 24 H57" stroke={GOLD_LINE} strokeWidth={4} strokeLinecap="round" />
    </>
  );
}

function Knight({ look }: { look: Look }) {
  const { c } = look;
  return (
    <>
      <SittingBody c={c} />
      <Face x={50} y={61} r={22} look={look} />
      {/* 말 머리 모자 */}
      <g transform="translate(16 1) scale(.68)">
        <path
          d="M27 70 C35 60 47 57 47 47 C41 49 37 55 30 55 C23 55 20 48 23 42 L37 26 C39 21 40 17 41 6 L51 19 C69 23 78 45 75 70 Q51 58 27 70Z"
          fill="#FFF1D6"
          {...outline(c)}
        />
        <path d="M53 20 C69 26 76 45 72 65" fill="none" stroke={GOLD_LINE} strokeWidth={8} strokeLinecap="round" />
        <circle cx={42} cy={33} r={3.4} fill={EYE} />
        <circle cx={28} cy={47} r={2.2} fill={GOLD_LINE} />
      </g>
    </>
  );
}

function Pawn({ look }: { look: Look }) {
  return (
    <g transform="translate(9 17) scale(.82)">
      <SittingBody c={look.c} />
      <Face x={50} y={55} r={24} look={look} />
    </g>
  );
}

const SHAPES: Record<PieceSymbol, (p: { look: Look }) => ReactNode> = {
  k: King,
  q: Queen,
  r: Rook,
  b: Bishop,
  n: Knight,
  p: Pawn,
};

const DROPS = [
  [13, 40, 0.95],
  [88, 38, 1.15],
  [91, 62, 0.95],
] as const;
// 폰은 몸이 작아서 땀도 가까이 붙인다
const PAWN_DROPS = [
  [20, 48, 0.95],
  [81, 44, 1.15],
  [86, 66, 0.95],
] as const;

/** 돼지 체스 말. 겁먹으면 얼굴이 파랗게 질리고 땀을 흘리며 떤다(움직임은 CSS). 장식이라 이름은 없다. */
export const ChessPiece = memo(function ChessPiece({
  type,
  owner,
  mood = 'normal',
}: {
  type: PieceSymbol;
  owner: PlayerIndex;
  mood?: Mood;
}): JSX.Element {
  const gradientId = useId();
  const Shape = SHAPES[type];
  const scared = mood === 'scared';
  return (
    <svg className="chess-piece" viewBox="0 0 100 100" aria-hidden="true" data-type={type} data-owner={owner} data-mood={mood}>
      <g className={scared ? 'chess-piece__shake' : undefined}>
        <Shape look={{ c: PALETTES[owner], mood, gradientId }} />
      </g>
      {scared && (
        <>
          <path
            d="M7 70 q-3 3 0 6 t0 6 t0 6 M93 72 q3 3 0 6 t0 6 t0 5"
            fill="none"
            stroke={EYE}
            strokeWidth={1.7}
            strokeLinecap="round"
            opacity={0.7}
          />
          {(type === 'p' ? PAWN_DROPS : DROPS).map(([x, y, s], i) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
              <path
                className="chess-piece__sweat"
                style={{ animationDelay: `${-i * 0.45}s` }}
                d="M0 -7 C3 -2 4.5 0 4.5 3 A4.5 4.5 0 1 1 -4.5 3 C-4.5 0 -3 -2 0 -7Z"
                fill="#9BDBFA"
                stroke="#2E86B8"
                strokeWidth={1.5}
              />
            </g>
          ))}
        </>
      )}
    </svg>
  );
});
