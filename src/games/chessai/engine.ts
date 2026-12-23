import type { ChessMove } from '../chess/rules';
import { thinkMove, type LevelId } from './levels';
import { createUci } from './uci';

const ENGINE_URL = `${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`;
// 한 수는 보통 0.1초도 안 걸린다. 처음에 파일을 읽는 시간까지 넉넉히 기다린다
const GIVE_UP_MS = 20_000;

export interface Engine {
  think(fen: string, level: LevelId): Promise<ChessMove>;
  stop(): void;
}

/** 체스 엔진을 화면과 분리된 곳(Web Worker)에서 띄운다 */
export function startEngine(): Engine {
  const worker = new Worker(ENGINE_URL);
  const crashed = new Promise<never>((_, reject) => {
    worker.addEventListener('error', () => reject(new Error('체스 엔진을 켜지 못했어요')));
  });
  crashed.catch(() => {}); // 생각을 시키기 전에 멈춰도 처리되지 않은 오류로 남지 않게
  const uci = createUci({
    send: (line) => worker.postMessage(line),
    onLine: (listener) =>
      worker.addEventListener('message', (e: MessageEvent<unknown>) => {
        for (const line of String(e.data).split('\n')) listener(line.trim());
      }),
  });
  return {
    async think(fen, level) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('체스 엔진이 대답하지 않아요')), GIVE_UP_MS);
      });
      try {
        return await Promise.race([thinkMove(uci, fen, level), crashed, late]);
      } finally {
        clearTimeout(timer);
      }
    },
    stop: () => worker.terminate(),
  };
}
