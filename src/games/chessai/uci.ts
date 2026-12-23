import type { ChessMove, Promotion, Square } from '../chess/rules';

export interface Candidate {
  move: ChessMove;
  score: number; // 두는 쪽에서 본 점수(폰 하나 = 약 100). 체크메이트는 MATE에서 남은 수만큼 뺀다
}

export const MATE = 10_000;

export function parseMove(text: string): ChessMove {
  const promotion = text[4] as Promotion | undefined;
  return { from: text.slice(0, 2) as Square, to: text.slice(2, 4) as Square, ...(promotion ? { promotion } : {}) };
}

/** 엔진의 info 줄 하나를 읽는다. 후보 수의 점수가 아닌 줄이면 null */
export function parseInfo(line: string): Candidate | null {
  const m = /^info .*?\bscore (cp|mate) (-?\d+)(?! (?:lower|upper)bound)\b.*? pv ([a-h][1-8][a-h][1-8][qrbn]?)/.exec(line);
  if (!m) return null;
  const n = Number(m[2]);
  const score = m[1] === 'cp' ? n : n > 0 ? MATE - n : -MATE - n;
  return { move: parseMove(m[3]), score };
}

/** 엔진과 글자를 주고받는 통로. 브라우저에서는 Web Worker, 자동 대국에서는 자식 프로세스 */
export interface Port {
  send(line: string): void;
  onLine(listener: (line: string) => void): void;
}

export interface Uci {
  /** 둘 수 있는 모든 수의 점수를 좋은 순서로 */
  scoreAll(fen: string, depth: number): Promise<Candidate[]>;
  /** 엔진이 정해진 실력(Elo)으로 고른 수 */
  bestMove(fen: string, elo: number, depth: number): Promise<ChessMove>;
}

export function createUci(port: Port): Uci {
  let listener: (line: string) => void = () => {};
  port.onLine((line) => listener(line));

  const until = (commands: string[], isEnd: (line: string) => boolean) =>
    new Promise<string[]>((resolve) => {
      const lines: string[] = [];
      listener = (line) => {
        lines.push(line);
        if (isEnd(line)) resolve(lines);
      };
      commands.forEach((c) => port.send(c));
    });

  // 엔진은 한 번에 하나만 생각할 수 있으므로 차례대로 시킨다
  let queue: Promise<unknown> = until(['uci'], (l) => l === 'uciok');
  const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
    const next = queue.then(job);
    queue = next.catch(() => {});
    return next;
  };
  const isBest = (l: string) => l.startsWith('bestmove');

  return {
    scoreAll: (fen, depth) =>
      enqueue(async () => {
        const lines = await until(
          [
            'setoption name UCI_LimitStrength value false',
            'setoption name MultiPV value 256',
            `position fen ${fen}`,
            `go depth ${depth}`,
          ],
          isBest,
        );
        // 깊이마다 다시 알려 주므로 수마다 마지막 점수만 남긴다
        const last = new Map<string, Candidate>();
        for (const c of lines.map(parseInfo)) if (c) last.set(c.move.from + c.move.to + (c.move.promotion ?? ''), c);
        return [...last.values()].sort((a, b) => b.score - a.score);
      }),
    bestMove: (fen, elo, depth) =>
      enqueue(async () => {
        const lines = await until(
          [
            'setoption name MultiPV value 1',
            'setoption name UCI_LimitStrength value true',
            `setoption name UCI_Elo value ${elo}`,
            `position fen ${fen}`,
            `go depth ${depth}`,
          ],
          isBest,
        );
        return parseMove(lines.at(-1)!.split(' ')[1]);
      }),
  };
}
