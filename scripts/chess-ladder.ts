// 난이도끼리 자동으로 두게 해서 위 단계가 더 센지 본다: npm run chess:ladder -- [짝마다 판 수] [짝, 예: 12,23,34]
import { spawn } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { registerHooks } from 'node:module';

// 앱 코드는 확장자 없이 불러오므로 .ts를 붙여 찾는다
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (e) {
      if (specifier.startsWith('.')) return next(`${specifier}.ts`, context);
      throw e;
    }
  },
});
const { chessRules, endReason } = await import('../src/games/chess/rules.ts');
const { thinkMove } = await import('../src/games/chessai/levels.ts');
const { createUci } = await import('../src/games/chessai/uci.ts');
type LevelId = import('../src/games/chessai/levels.ts').LevelId;

const games = Number(process.argv[2] ?? 20);
const pairs = (process.argv[3] ?? '12,23,34').split(',');
const MAX_PLIES = 240;

// 이 저장소는 ES 모듈이라 엔진(CommonJS)을 임시 폴더에 옮겨 띄운다
const dir = mkdtempSync(join(tmpdir(), 'chess-ladder-'));
const NAME = 'stockfish-19-lite-single';
for (const ext of ['js', 'wasm']) copyFileSync(`public/engine/${NAME}.${ext}`, join(dir, `${NAME}.${ext}`));

function startEngine() {
  const child = spawn(process.execPath, [join(dir, `${NAME}.js`)], { stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = createInterface({ input: child.stdout });
  const uci = createUci({
    send: (l) => void child.stdin.write(`${l}\n`),
    onLine: (f) => void lines.on('line', (l) => f(l.trim())),
  });
  return { uci, stop: () => new Promise<void>((done) => (child.once('exit', () => done()), child.kill())) };
}

const jobs = pairs.flatMap((p) => Array.from({ length: games }, (_, i) => ({ low: p[0], high: p[1], highFirst: i % 2 === 0 })));
const table = new Map(pairs.map((p) => [p, { high: 0, low: 0, draw: 0, plies: 0 }]));
const times: Record<string, number[]> = {};
const slips: Record<string, { moves: number; big: number }> = {}; // 승부가 기울지 않은 판에서 말 하나(300점)쯤 넘게 잃은 수

async function worker() {
  const { uci, stop } = startEngine();
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const seats = job.highFirst ? [job.high, job.low] : [job.low, job.high];
    let s = chessRules.init();
    let plies = 0;
    while (endReason(s) === null && plies < MAX_PLIES) {
      const level = seats[chessRules.currentPlayer(s)] as LevelId;
      const t = performance.now();
      const move = await thinkMove(uci, s.fen, level);
      (times[level] ??= []).push(performance.now() - t);
      if (!chessRules.isLegal(s, move)) throw new Error(`둘 수 없는 수: ${JSON.stringify(move)} ${s.fen}`);
      const scores = await uci.scoreAll(s.fen, 6);
      const chosen = scores.find((c: any) => c.move.from + c.move.to + (c.move.promotion ?? '') === move.from + move.to + (move.promotion ?? ''));
      if (chosen && Math.abs(scores[0].score) < 600) {
        const row = (slips[level] ??= { moves: 0, big: 0 });
        row.moves++;
        if (scores[0].score - chosen.score >= 300) row.big++;
      }
      s = chessRules.apply(s, move);
      plies++;
    }
    const o = chessRules.outcome(s);
    const row = table.get(job.low + job.high)!;
    row.plies += plies / games;
    if (o?.kind === 'win') row[seats[o.winner] === job.high ? 'high' : 'low']++;
    else row.draw++;
  }
  await stop();
}

// 컴퓨터가 버벅이지 않게 코어의 절반만 쓴다
await Promise.all(Array.from({ length: Math.max(1, Math.floor(availableParallelism() / 2)) }, worker));
rmSync(dir, { recursive: true, force: true });
for (const [p, r] of table) {
  console.log(`${p[1]}단계 대 ${p[0]}단계: ${r.high}승 ${r.draw}무 ${r.low}패 (평균 ${Math.round(r.plies)}수)`);
}
for (const [l, ts] of Object.entries(times)) {
  ts.sort((a, b) => a - b);
  const { moves, big } = slips[l] ?? { moves: 1, big: 0 };
  console.log(`${l}단계 크게 잃는 수: ${((big / moves) * 100).toFixed(1)}% (${moves}수 가운데)`);
  console.log(`${l}단계 한 수: 보통 ${ts[ts.length >> 1].toFixed(0)}ms, 느릴 때 ${ts[Math.floor(ts.length * 0.99)].toFixed(0)}ms`);
}
