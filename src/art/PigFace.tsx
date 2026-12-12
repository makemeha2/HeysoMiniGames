import { useId, type JSX } from 'react';

export type PigVariant = 'pink' | 'black';
export type PigExpression = 'normal' | 'joy' | 'surprised' | 'thinking' | 'sleepy';

interface Palette {
  face: string;
  outline: string;
  innerEar: string;
  snout: string;
  snoutOutline: string;
  nostril: string;
  cheek: string;
  cheekOpacity: number;
  eye: string;
  eyeRing: string | null; // 검은 돼지는 눈 둘레를 밝게 해서 얼굴과 구분한다
  line: string; // 입·눈썹·감은 눈 선
  tongue: string;
}

const PALETTES: Record<PigVariant, Palette> = {
  pink: {
    face: '#F7A8C4',
    outline: '#E58AAE',
    innerEar: '#E5779F',
    snout: '#E5779F',
    snoutOutline: '#D2628B',
    nostril: '#9E3F63',
    cheek: '#FF8FB1',
    cheekOpacity: 0.75,
    eye: '#3E2833',
    eyeRing: null,
    line: '#3E2833',
    tongue: '#FF8FB1',
  },
  black: {
    face: '#3B3036',
    outline: '#241C21',
    innerEar: '#8E5A70',
    snout: '#5A4A52',
    snoutOutline: '#6E5C66',
    nostril: '#241C21',
    cheek: '#FF8FB1',
    cheekOpacity: 0.6,
    eye: '#140E12',
    eyeRing: '#FFF6EC',
    line: '#FFD3E2',
    tongue: '#FF8FB1',
  },
};

const DEFAULT_TITLE: Record<PigVariant, string> = {
  pink: '핑크 돼지',
  black: '검은 돼지',
};

const OUTLINE = 3.5;
const LINE = 4.5;

const EYE_LEFT = { x: 34, y: 50 };
const EYE_RIGHT = { x: 66, y: 50 };

// 왼쪽 귀를 그리고, 오른쪽 귀는 좌우로 뒤집어 쓴다.
function Ear({ c, mirror }: { c: Palette; mirror?: boolean }) {
  return (
    <g transform={mirror ? 'translate(100 0) scale(-1 1)' : undefined}>
      <path
        d="M18 44 C11 32 9 19 14 13 C20 8 35 15 46 25 Z"
        fill={c.face}
        stroke={c.outline}
        strokeWidth={OUTLINE}
        strokeLinejoin="round"
      />
      <path d="M23 36 C19 29 17 22 19.5 19 C23 16.5 31 21 37 26 Z" fill={c.innerEar} />
    </g>
  );
}

function Ears({ c }: { c: Palette }) {
  return (
    <g>
      <Ear c={c} />
      <Ear c={c} mirror />
    </g>
  );
}

function Head({ c }: { c: Palette }) {
  return (
    <g>
      <ellipse cx="50" cy="56" rx="40" ry="36" fill={c.face} stroke={c.outline} strokeWidth={OUTLINE} />
    </g>
  );
}

function Cheeks({ c }: { c: Palette }) {
  return (
    <g fill={c.cheek} opacity={c.cheekOpacity}>
      <ellipse cx="22" cy="64" rx="7.5" ry="5" />
      <ellipse cx="78" cy="64" rx="7.5" ry="5" />
    </g>
  );
}

function Snout({ c }: { c: Palette }) {
  return (
    <g>
      <ellipse cx="50" cy="67" rx="17" ry="11.5" fill={c.snout} stroke={c.snoutOutline} strokeWidth={3} />
      <ellipse cx="43.5" cy="67" rx="3.5" ry="5" fill={c.nostril} />
      <ellipse cx="56.5" cy="67" rx="3.5" ry="5" fill={c.nostril} />
    </g>
  );
}

function DotEye({ c, x, y, r }: { c: Palette; x: number; y: number; r: number }) {
  return (
    <g>
      {c.eyeRing && <circle cx={x} cy={y} r={r + 1.8} fill={c.eyeRing} />}
      <circle cx={x} cy={y} r={r} fill={c.eye} />
      <circle cx={x + r * 0.38} cy={y - r * 0.38} r={r * 0.38} fill="#FFFFFF" />
    </g>
  );
}

function Eyes({ c, expression }: { c: Palette; expression: PigExpression }) {
  const line = {
    fill: 'none',
    stroke: c.line,
    strokeWidth: LINE,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  if (expression === 'joy') {
    // ^ ^
    return (
      <g {...line}>
        <path d="M28 52 L34 45.5 L40 52" />
        <path d="M60 52 L66 45.5 L72 52" />
      </g>
    );
  }
  if (expression === 'sleepy') {
    // 감은 눈
    return (
      <g {...line}>
        <path d="M28 50 Q34 55 40 50" />
        <path d="M60 50 Q66 55 72 50" />
      </g>
    );
  }
  const r = expression === 'surprised' ? 6.5 : 5.2;
  return (
    <g>
      <DotEye c={c} x={EYE_LEFT.x} y={EYE_LEFT.y} r={r} />
      <DotEye c={c} x={EYE_RIGHT.x} y={EYE_RIGHT.y} r={r} />
    </g>
  );
}

function Brow({ c }: { c: Palette }) {
  // 생각하는 표정: 오른쪽 눈썹 하나만 치켜 올린다
  return (
    <g fill="none" stroke={c.line} strokeWidth={LINE - 0.5} strokeLinecap="round">
      <path d="M59 39 Q66 33.5 73 38" />
    </g>
  );
}

function Mouth({ c, expression }: { c: Palette; expression: PigExpression }) {
  const line = { fill: 'none', stroke: c.line, strokeWidth: LINE - 1, strokeLinecap: 'round' as const };
  switch (expression) {
    case 'joy':
      return (
        <g>
          <path d="M41 81 Q50 93 59 81 Z" fill={c.line} stroke={c.line} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M45.5 86.5 Q50 83.5 54.5 86.5 Q50 90 45.5 86.5 Z" fill={c.tongue} />
        </g>
      );
    case 'surprised':
      return (
        <g>
          <ellipse cx="50" cy="85" rx="3.6" ry="4.2" fill={c.line} />
        </g>
      );
    case 'thinking':
      return (
        <g {...line}>
          <path d="M45 85 Q50 82.5 55 84" />
        </g>
      );
    case 'sleepy':
      return (
        <g {...line}>
          <path d="M47 84 Q50 86 53 84" />
        </g>
      );
    default:
      return (
        <g {...line}>
          <path d="M45 83 Q50 87.5 55 83" />
        </g>
      );
  }
}

export function PigFace({
  variant,
  expression = 'normal',
  size,
  title,
}: {
  variant: PigVariant;
  expression?: PigExpression;
  size: number;
  title?: string;
}): JSX.Element {
  const titleId = useId();
  const c = PALETTES[variant];
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-labelledby={titleId}
      data-variant={variant}
      data-expression={expression}
    >
      <title id={titleId}>{title ?? DEFAULT_TITLE[variant]}</title>
      <Ears c={c} />
      <Head c={c} />
      <Cheeks c={c} />
      <Snout c={c} />
      <Eyes c={c} expression={expression} />
      {expression === 'thinking' && <Brow c={c} />}
      <Mouth c={c} expression={expression} />
    </svg>
  );
}
