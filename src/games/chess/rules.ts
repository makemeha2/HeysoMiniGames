import { Chess, SQUARES, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { PlayerIndex, TurnBasedRules } from '../../core/types';

export type { PieceSymbol, Square };
export type Promotion = 'q' | 'r' | 'b' | 'n';

export interface ChessMove {
  from: Square;
  to: Square;
  promotion?: Promotion; // 폰이 끝줄에 닿는 수에는 꼭 있어야 한다
}

export interface ChessState {
  fen: string;
  last: { from: Square; to: Square } | null;
  // 되돌아갈 수 없는 수(폰 이동, 잡기) 뒤로 나온 판 모양들(지금 판 포함). 같은 모양 세 번을 센다
  seen: string[];
}

export interface Piece {
  type: PieceSymbol;
  owner: PlayerIndex;
}

export type EndReason = 'checkmate' | 'stalemate' | 'repetition' | 'fifty' | 'material';

const COLORS: readonly [Color, Color] = ['w', 'b'];
const ownerOf = (c: Color): PlayerIndex => (c === 'w' ? 0 : 1);
const other = (p: PlayerIndex): PlayerIndex => (p === 0 ? 1 : 0);

// 말 놓임, 차례, 캐슬링, 앙파상까지 같아야 같은 모양이다(수를 센 숫자는 뺀다)
const positionKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

function start(): ChessState {
  return stateFromFen(new Chess().fen());
}

/** 테스트와 예시용: FEN으로 판을 만든다 */
export function stateFromFen(fen: string): ChessState {
  return { fen, last: null, seen: [positionKey(fen)] };
}

export const turnOf = (s: ChessState): PlayerIndex => ownerOf(s.fen.split(' ')[1] as Color);

/** 말이 있는 칸 → 말 */
export function piecesOf(s: ChessState): Map<Square, Piece> {
  const map = new Map<Square, Piece>();
  for (const row of new Chess(s.fen).board()) {
    for (const p of row) if (p) map.set(p.square, { type: p.type, owner: ownerOf(p.color) });
  }
  return map;
}

const toMove = (m: Move): ChessMove => ({
  from: m.from,
  to: m.to,
  ...(m.promotion ? { promotion: m.promotion as Promotion } : {}),
});

const same = (a: ChessMove, b: ChessMove) => a.from === b.from && a.to === b.to && a.promotion === b.promotion;

export interface Target {
  capture: boolean; // 앙파상이면 도착 칸은 비어 있어도 true
  promotes: boolean;
}

/** 이 칸의 말이 갈 수 있는 칸들. 승진은 말 종류가 달라도 한 칸으로 센다. */
export function targetsFrom(s: ChessState, from: Square): Map<Square, Target> {
  const map = new Map<Square, Target>();
  for (const m of new Chess(s.fen).moves({ square: from, verbose: true })) {
    map.set(m.to, { capture: m.captured !== undefined, promotes: m.promotion !== undefined });
  }
  return map;
}

export const isCheck = (s: ChessState): boolean => new Chess(s.fen).isCheck();

export function endReason(s: ChessState): EndReason | null {
  const chess = new Chess(s.fen);
  if (chess.isCheckmate()) return 'checkmate';
  if (chess.isStalemate()) return 'stalemate';
  if (chess.isInsufficientMaterial()) return 'material';
  const now = positionKey(s.fen);
  if (s.seen.filter((k) => k === now).length >= 3) return 'repetition';
  if (chess.isDrawByFiftyMoves()) return 'fifty';
  return null;
}

/**
 * 지금 차례인 사람의 말 중 상대가 다음 수에 잡을 수 있는 말 → 그 말을 노리는 상대 말들.
 * 자기 킹이 위험해져서 실제로는 잡을 수 없는 말은 뺀다. 킹은 묶인 말에게도 체크를 당하므로 그대로 센다.
 */
export function threatsOf(s: ChessState): Map<Square, Square[]> {
  const me = turnOf(s);
  const mine = COLORS[me];
  const foe = COLORS[other(me)];
  const chess = new Chess(s.fen);
  const pieces = piecesOf(s);
  const foeKing = [...pieces].find(([, p]) => p.type === 'k' && p.owner !== me)?.[0];
  const threats = new Map<Square, Square[]>();

  for (const [square, piece] of pieces) {
    if (piece.owner !== me) continue;
    let from = chess.attackers(square, foe);
    if (piece.type !== 'k') {
      from = from.filter((attacker) => {
        const moved = pieces.get(attacker)!;
        const after = new Chess(s.fen);
        after.remove(square);
        after.remove(attacker);
        after.put({ type: moved.type, color: foe }, square);
        const king = moved.type === 'k' ? square : foeKing;
        return king === undefined || !after.isAttacked(king, mine);
      });
    }
    if (from.length > 0) threats.set(square, from);
  }
  return threats;
}

// 말 놓임에 있는 한 사람의 말 수(종류별). FEN에서 분홍(먼저)은 대문자다
function countOf(s: ChessState, owner: PlayerIndex, type: PieceSymbol): number {
  const letter = owner === 0 ? type.toUpperCase() : type;
  return s.fen.split(' ')[0].split(letter).length - 1;
}

const BY_VALUE: readonly PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];

/** 한 수를 두면서 잡은 말. 없으면 null */
export function capturedIn(before: ChessState, after: ChessState): PieceSymbol | null {
  const victim = other(turnOf(before));
  return BY_VALUE.find((t) => countOf(after, victim, t) < countOf(before, victim, t)) ?? null;
}

/** 자리마다 지금까지 잡은 상대 말들. 퀸부터 폰까지 차례로 */
export function capturesOf(history: readonly ChessState[]): [PieceSymbol[], PieceSymbol[]] {
  const taken: [PieceSymbol[], PieceSymbol[]] = [[], []];
  for (let i = 1; i < history.length; i++) {
    const type = capturedIn(history[i - 1], history[i]);
    if (type) taken[turnOf(history[i - 1])].push(type);
  }
  for (const list of taken) list.sort((a, b) => BY_VALUE.indexOf(a) - BY_VALUE.indexOf(b));
  return taken;
}

function isSquare(v: unknown): v is Square {
  return (SQUARES as unknown[]).includes(v);
}

function isValidFen(fen: string): boolean {
  try {
    new Chess(fen);
    return true;
  } catch {
    return false;
  }
}

export const chessRules: TurnBasedRules<ChessState, ChessMove> = {
  init: start,
  currentPlayer: turnOf,
  legalMoves: (s) => (endReason(s) ? [] : new Chess(s.fen).moves({ verbose: true }).map(toMove)),
  isLegal: (s, m) => chessRules.legalMoves(s).some((l) => same(l, m)),
  apply(s, m) {
    const chess = new Chess(s.fen);
    chess.move(m);
    const fen = chess.fen();
    const irreversible = fen.split(' ')[4] === '0';
    return {
      fen,
      last: { from: m.from, to: m.to },
      seen: [...(irreversible ? [] : s.seen), positionKey(fen)],
    };
  },
  outcome(s) {
    const reason = endReason(s);
    if (reason === null) return null;
    return reason === 'checkmate' ? { kind: 'win', winner: other(turnOf(s)) } : { kind: 'draw' };
  },
  isValidState(v): v is ChessState {
    if (typeof v !== 'object' || v === null) return false;
    const { fen, last, seen } = v as Record<string, unknown>;
    if (typeof fen !== 'string' || !isValidFen(fen)) return false;
    if (!Array.isArray(seen) || !seen.every((k) => typeof k === 'string')) return false;
    if (last === null) return true;
    if (typeof last !== 'object') return false;
    const { from, to } = last as Record<string, unknown>;
    return isSquare(from) && isSquare(to);
  },
};
