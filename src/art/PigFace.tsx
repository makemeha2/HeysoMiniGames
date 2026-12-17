import { useId, type JSX } from 'react';

export type PigVariant = 'pink' | 'black' | 'brown' | 'sky';
export type PigExpression = 'normal' | 'joy' | 'surprised' | 'thinking' | 'sleepy' | 'cry';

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
  eyeRing: string | null; // 검은 돼지는 눈에 얇고 밝은 테를 둘러 얼굴과 구분한다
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
    eyeRing: '#FFD3E2',
    line: '#FFD3E2',
    tongue: '#FF8FB1',
  },
  brown: {
    face: '#B98156',
    outline: '#8A5A38',
    innerEar: '#E0A58C',
    snout: '#E3B48F',
    snoutOutline: '#A8744C',
    nostril: '#6B4027',
    cheek: '#F0907C',
    cheekOpacity: 0.65,
    eye: '#2E1C12',
    eyeRing: null,
    line: '#3D2415',
    tongue: '#FF8FB1',
  },
  sky: {
    face: '#8CC8EC',
    outline: '#5A9CC6',
    innerEar: '#5FA6D2',
    snout: '#5FA6D2',
    snoutOutline: '#4585B0',
    nostril: '#2C5F84',
    cheek: '#FF8FB1',
    cheekOpacity: 0.6,
    eye: '#22384A',
    eyeRing: null,
    line: '#22384A',
    tongue: '#FF8FB1',
  },
};

const DEFAULT_TITLE: Record<PigVariant, string> = {
  pink: '핑크 돼지',
  black: '검은 돼지',
  brown: '갈색 돼지',
  sky: '하늘 돼지',
};

const OUTLINE = 3.5;
const LINE = 4.5;

const EYE_LEFT = { x: 33, y: 46 };
const EYE_RIGHT = { x: 67, y: 46 };

// 왼쪽 귀를 그리고, 오른쪽 귀는 좌우로 뒤집어 쓴다.
function Ear({ c, mirror }: { c: Palette; mirror?: boolean }) {
  return (
    <g transform={mirror ? 'translate(100 0) scale(-1 1)' : undefined}>
      <path
        d="M21 38 C15 31 14 22 18 18.5 C22 15 31 18.5 40 26 Z"
        fill={c.face}
        stroke={c.outline}
        strokeWidth={OUTLINE}
        strokeLinejoin="round"
      />
      <path d="M24.5 32.5 C21.5 28.5 20.5 24 22.5 22.5 C24.5 21 29 23.5 33 27 Z" fill={c.innerEar} />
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
      <ellipse cx="20" cy="62" rx="7" ry="5" />
      <ellipse cx="80" cy="62" rx="7" ry="5" />
    </g>
  );
}

function Snout({ c }: { c: Palette }) {
  return (
    <g>
      <ellipse cx="50" cy="65" rx="20.5" ry="14" fill={c.snout} stroke={c.snoutOutline} strokeWidth={3} />
      <circle cx="42" cy="65" r="4.2" fill={c.nostril} />
      <circle cx="58" cy="65" r="4.2" fill={c.nostril} />
    </g>
  );
}

// 작고 소박한 콩알 눈
function DotEye({ c, x, y, r }: { c: Palette; x: number; y: number; r: number }) {
  return (
    <g>
      <ellipse
        cx={x}
        cy={y}
        rx={r}
        ry={r * 1.12}
        fill={c.eye}
        stroke={c.eyeRing ?? 'none'}
        strokeWidth={c.eyeRing ? 1.6 : 0}
      />
      <circle cx={x + r * 0.3} cy={y - r * 0.4} r={r * 0.25} fill="#FFFFFF" opacity={0.85} />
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
    // 둥글게 휜 웃는 눈 ∩ ∩
    return (
      <g {...line}>
        <path d="M28 48.5 C29 42 37 42 38 48.5" />
        <path d="M62 48.5 C63 42 71 42 72 48.5" />
      </g>
    );
  }
  if (expression === 'cry') {
    // 꼭 감은 눈 > < 과 흘러내리는 눈물
    return (
      <g>
        <g {...line}>
          <path d="M28 43 L37 46.5 L28 50" />
          <path d="M72 43 L63 46.5 L72 50" />
        </g>
        <g fill="#8FD3F4" stroke="#FFFFFF" strokeWidth={1.4}>
          <path d="M26 51 C20.5 59.5 20 64.5 24 66.5 C28 68.5 31.5 64.5 29 58 Z" />
          <path d="M74 51 C79.5 59.5 80 64.5 76 66.5 C72 68.5 68.5 64.5 71 58 Z" />
        </g>
      </g>
    );
  }
  if (expression === 'sleepy') {
    // 감은 눈
    return (
      <g {...line}>
        <path d="M28 45 C29 50.5 37 50.5 38 45" />
        <path d="M62 45 C63 50.5 71 50.5 72 45" />
      </g>
    );
  }
  const r = expression === 'surprised' ? 4.6 : 3.6;
  return (
    <g>
      <DotEye c={c} x={EYE_LEFT.x} y={EYE_LEFT.y} r={r} />
      <DotEye c={c} x={EYE_RIGHT.x} y={EYE_RIGHT.y} r={r} />
    </g>
  );
}

// 우는 표정: 가운데가 올라간 축 처진 눈썹
function SadBrows({ c }: { c: Palette }) {
  return (
    <g fill="none" stroke={c.line} strokeWidth={LINE - 1} strokeLinecap="round">
      <path d="M26 37 Q32 36 38 32" />
      <path d="M74 37 Q68 36 62 32" />
    </g>
  );
}

function Brow({ c }: { c: Palette }) {
  // 생각하는 표정: 오른쪽 눈썹 하나만 치켜 올린다
  return (
    <g fill="none" stroke={c.line} strokeWidth={LINE - 0.5} strokeLinecap="round">
      <path d="M61 37 Q67.5 32 74 36" />
    </g>
  );
}

function Mouth({ c, expression }: { c: Palette; expression: PigExpression }) {
  const line = { fill: 'none', stroke: c.line, strokeWidth: LINE - 1, strokeLinecap: 'round' as const };
  switch (expression) {
    case 'joy':
      return (
        <g>
          <path d="M42.5 82 Q50 92 57.5 82 Z" fill={c.line} stroke={c.line} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M46.3 86.6 Q50 84.2 53.7 86.6 Q50 89.6 46.3 86.6 Z" fill={c.tongue} />
        </g>
      );
    case 'surprised':
      return (
        <g>
          <ellipse cx="50" cy="85.5" rx="3.4" ry="3.9" fill={c.line} />
        </g>
      );
    case 'thinking':
      return (
        <g {...line}>
          <path d="M45 86 Q50 83.5 55 85" />
        </g>
      );
    case 'cry':
      // 아래로 처진 채 벌린 입
      return (
        <g>
          <path d="M42 88 Q50 79 58 88 Q50 85.5 42 88 Z" fill={c.line} stroke={c.line} strokeWidth={2.5} strokeLinejoin="round" />
        </g>
      );
    case 'sleepy':
      return (
        <g {...line}>
          <path d="M47 85 Q50 87 53 85" />
        </g>
      );
    default:
      return (
        <g {...line}>
          <path d="M45 84 Q50 88.5 55 84" />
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
      {expression === 'cry' && <SadBrows c={c} />}
      <Mouth c={c} expression={expression} />
    </svg>
  );
}
