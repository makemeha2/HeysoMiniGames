import { useEffect, useMemo, useState } from 'react';
import type { PlayerIndex } from '../../core/types';
import { regionsOf, scoreOf, type WallGoState } from './rules';

export interface CountStep {
  cell: number;
  owner: PlayerIndex;
  region: number; // 그 사람의 몇 번째 땅인지(0부터)
  nth: number; // 그 사람이 지금까지 센 칸 수
}

/** 칸을 세는 순서: 첫 번째 사람의 땅을 넓은 것부터 다 세고, 두 번째 사람의 땅을 센다. */
export function countSteps(s: WallGoState): CountStep[] {
  const regions = regionsOf(s);
  return ([0, 1] as const).flatMap((owner) => {
    let nth = 0;
    return regions
      .filter((r) => r.owner === owner)
      .sort((a, b) => b.cells.length - a.cells.length)
      .flatMap((r, region) => r.cells.map((cell) => ({ cell, owner, region, nth: ++nth })));
  });
}

// 세는 빠르기
const START_MS = 1500; // 마지막 벽이 놓이는 모습을 보고 나서
const STEP_MS = 230;
const REGION_MS = 750; // 다음 땅으로 넘어갈 때
const OWNER_MS = 1300; // 다음 사람으로 넘어갈 때
const END_MS = 1100;

function delayBefore(steps: CountStep[], i: number): number {
  if (i === 0) return START_MS;
  if (i === steps.length) return END_MS;
  const [prev, next] = [steps[i - 1], steps[i]];
  if (prev.owner !== next.owner) return OWNER_MS;
  return prev.region === next.region ? STEP_MS : REGION_MS;
}

export interface Counting {
  shown: CountStep[]; // 지금까지 센 칸
  done: boolean; // 다 셌으니 승부를 알려도 되는지
  skip: () => void;
}

/** `active`인 동안 칸을 하나씩 센다. 꺼지면(새 판) 처음으로 돌아간다. `onStep`은 한 칸 셀 때마다 불린다. */
export function useCounting(state: WallGoState, active: boolean, onStep: () => void): Counting {
  const steps = useMemo(() => (active ? countSteps(state) : []), [active, state]);
  // 0~steps.length = 센 칸 수, steps.length + 1 = 다 세고 마무리까지 끝남
  const [count, setCount] = useState(0);
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    setCount(0);
  }

  useEffect(() => {
    if (!active || count > steps.length) return;
    const t = setTimeout(() => {
      if (count < steps.length) onStep();
      setCount(count + 1);
    }, delayBefore(steps, count));
    return () => clearTimeout(t);
  }, [active, count, steps, onStep]);

  return {
    shown: steps.slice(0, count),
    done: active && count > steps.length,
    skip: () => setCount(steps.length + 1),
  };
}

/** 왜 이런 결과인지 아이에게 설명하는 한 줄 */
export function explainResult(s: WallGoState, names: readonly [string, string]): string {
  const { total, largest } = scoreOf(s);
  if (total[0] !== total[1]) {
    const winner = total[0] > total[1] ? 0 : 1;
    const diff = Math.abs(total[0] - total[1]);
    return `${names[0]}: ${total[0]}칸, ${names[1]}: ${total[1]}칸! ${names[winner]} 땅이 ${diff}칸 더 넓어요.`;
  }
  if (largest[0] !== largest[1]) {
    return `둘 다 ${total[0]}칸이에요. 그래서 가장 넓은 땅을 견줘요. ${names[0]}: ${largest[0]}칸, ${names[1]}: ${largest[1]}칸!`;
  }
  return `둘 다 ${total[0]}칸이고, 가장 넓은 땅도 ${largest[0]}칸으로 같아요.`;
}
