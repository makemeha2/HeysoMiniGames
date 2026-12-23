import { Chess } from 'chess.js';
import type { ChessMove } from '../chess/rules';
import { MATE, type Candidate, type Uci } from './uci';

export type LevelId = '1' | '2' | '3' | '4';

export const LEVELS: readonly { id: LevelId; name: string }[] = [
  { id: '1', name: '아기 돼지' },
  { id: '2', name: '꼬마 돼지' },
  { id: '3', name: '똑똑 돼지' },
  { id: '4', name: '박사 돼지' },
];

export const isLevel = (v: string | undefined): v is LevelId => LEVELS.some((l) => l.id === v);

interface Style {
  depth: number; // 엔진이 내다보는 깊이
  slack: number; // 평소에 고르는 수: 가장 좋은 수보다 이만큼까지 나빠도 된다
  slipChance: number; // 위험이나 공짜 말을 못 볼 확률
  slipMax: number; // 못 봤을 때 가장 크게 잃는 정도(폰 = 100, 룩 = 500쯤)
  missMate: number; // 체크메이트를 못 볼 확률
}

const STYLES: Record<Exclude<LevelId, '4'>, Style> = {
  '1': { depth: 3, slack: 130, slipChance: 0.5, slipMax: 650, missMate: 0.7 },
  '2': { depth: 2, slack: 90, slipChance: 0.26, slipMax: 450, missMate: 0.4 },
  '3': { depth: 2, slack: 70, slipChance: 0.14, slipMax: 320, missMate: 0.2 },
};
const TOP_ELO = 1600; // 공식 최저인 1320은 3단계보다 약했다(npm run chess:ladder)
const TOP_DEPTH = 8;

// 이보다 크게 이기거나 지고 있으면 더 세밀하게 따지지 않는다.
// 이미 크게 진 판에서는 체크메이트를 당하는 수도 다른 수와 같아 보여서, 아이가 판을 끝낼 수 있다
const CLEAR = 1200;
const flatten = (score: number) => Math.max(-CLEAR, Math.min(CLEAR, score));
const isMate = (score: number) => score > MATE - 200;

// 옮긴 말이 바로 잡힐 칸으로 들어가는 수(잡으면서 들어가는 수는 뺀다): 일부러 던지는 것처럼 보인다
function walksIntoDanger(fen: string, move: ChessMove): boolean {
  const chess = new Chess(fen);
  const played = chess.move(move);
  return played.piece !== 'p' && !played.captured && chess.isAttacked(move.to, chess.turn());
}

/** 후보 수 가운데 하나를 사람처럼 고른다. 후보는 좋은 순서로 하나 이상 있어야 한다. */
export function pickMove(fen: string, candidates: readonly Candidate[], style: Style, random: () => number): ChessMove {
  let pool = candidates;
  const quiet = pool.filter((c) => !isMate(c.score));
  if (quiet.length < pool.length && quiet.length > 0 && random() < style.missMate) pool = quiet;
  else if (isMate(pool[0].score)) return pool[0].move;

  const best = flatten(pool[0].score);
  const lossOf = (c: Candidate) => best - flatten(c.score);
  const fine = pool.filter((c) => lossOf(c) <= style.slack);
  const slips = pool.filter((c) => lossOf(c) > style.slack && lossOf(c) <= style.slipMax);

  if (slips.length > 0 && random() < style.slipChance) {
    // 말을 던지는 수보다, 위험을 못 보고 딴 데를 두는 수를 훨씬 자주 고른다
    const weights = slips.map((c) => (walksIntoDanger(fen, c.move) ? 0.15 : 1));
    let r = random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < slips.length; i++) {
      r -= weights[i];
      if (r < 0) return slips[i].move;
    }
  }
  return fine[Math.min(fine.length - 1, Math.floor(random() * fine.length))].move;
}

/** 이 난이도의 컴퓨터가 둘 수 */
export async function thinkMove(uci: Uci, fen: string, level: LevelId, random: () => number = Math.random): Promise<ChessMove> {
  if (level === '4') return uci.bestMove(fen, TOP_ELO, TOP_DEPTH);
  const style = STYLES[level];
  const candidates = await uci.scoreAll(fen, style.depth);
  if (candidates.length === 0) throw new Error('엔진이 둘 수를 찾지 못했어요');
  return pickMove(fen, candidates, style, random);
}
