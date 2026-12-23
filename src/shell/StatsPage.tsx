import type { JSX } from 'react';
import { Mascot } from '../art/Mascot';
import { useAppData } from '../core/AppDataContext';
import { levelStatsKey } from '../core/profiles';
import { getGames } from '../core/registry';
import type { PuzzleRecord, WLD } from '../core/storage';
import { formatElapsed } from '../core/time';
import './Pages.css';

// 칸 내용: 최고 기록이 있으면 '3:12 · 5판', 없고 푼 판만 있으면 '5판', 기록이 없으면 '–'
function recordText(rec: PuzzleRecord | undefined): string {
  if (!rec) return '–';
  if (rec.bestMs !== null) return `${formatElapsed(rec.bestMs)} · ${rec.solved}판`;
  return rec.solved > 0 ? `${rec.solved}판` : '–';
}

const wldText = (wld: WLD): string => `${wld.win}승 ${wld.loss}패 ${wld.draw}무`;

export function StatsPage({ onHome }: { onHome: () => void }): JSX.Element {
  const { data } = useAppData();

  // 등록된 게임만, 지금 있는 프로필의 기록만 보여 준다
  const tables = getGames()
    .map((game) => {
      const perPlayer = data.stats[game.id] ?? {};
      const rows = data.profiles.flatMap((p) => (perPlayer[p.id] ? [{ profile: p, wld: perPlayer[p.id] }] : []));
      return { game, rows };
    })
    .filter((t) => t.rows.length > 0);

  // 혼자 하는 게임: 행은 프로필, 열은 첫 번째 옵션(난이도)의 선택지. 기록이 하나도 없는 사람은 뺀다.
  // 퍼즐은 푼 기록을, 컴퓨터와 두는 게임은 난이도별 전적을 보여 준다
  const puzzleTables = getGames()
    .filter((game) => game.category === 'solo' && game.options && game.options.length > 0)
    .map((game) => {
      const columns = game.options![0].choices;
      const perPlayer = data.puzzleStats[game.id] ?? {};
      const rows = data.profiles.flatMap((p) => {
        const cells = columns.map((c) => {
          const wld = data.stats[levelStatsKey(game.id, c.value)]?.[p.id];
          return wld ? wldText(wld) : recordText(perPlayer[p.id]?.[c.value]);
        });
        return cells.some((text) => text !== '–') ? [{ profile: p, cells }] : [];
      });
      return { game, columns, rows };
    })
    .filter((t) => t.rows.length > 0);

  return (
    <div className="page pages">
      <header className="pages__header">
        <h1 className="pages__title">기록</h1>
        <button type="button" className="btn btn--soft" onClick={onHome}>
          홈으로
        </button>
      </header>

      {tables.length === 0 && puzzleTables.length === 0 ? (
        <section className="panel pages__empty">
          <Mascot expression="sleepy" message="아직 기록이 없어요" size={110} />
        </section>
      ) : (
        <div className="pages__tables">
          {tables.map(({ game, rows }) => (
            <section key={game.id} className="panel">
              <h2 className="pages__section-title">{game.name}</h2>
              <table className="stats-table">
                <thead>
                  <tr>
                    <th scope="col">이름</th>
                    <th scope="col">승</th>
                    <th scope="col">패</th>
                    <th scope="col">무</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ profile, wld }) => (
                    <tr key={profile.id}>
                      <th scope="row">
                        <span className="stats-table__dot" style={{ background: profile.color }} aria-hidden="true" />
                        {profile.name}
                      </th>
                      <td>{wld.win}</td>
                      <td>{wld.loss}</td>
                      <td>{wld.draw}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
          {puzzleTables.map(({ game, columns, rows }) => (
            <section key={game.id} className="panel">
              <h2 className="pages__section-title">{game.name}</h2>
              <table className="stats-table">
                <thead>
                  <tr>
                    <th scope="col">이름</th>
                    {columns.map((c) => (
                      <th key={c.value} scope="col">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ profile, cells }) => (
                    <tr key={profile.id}>
                      <th scope="row">
                        <span className="stats-table__dot" style={{ background: profile.color }} aria-hidden="true" />
                        {profile.name}
                      </th>
                      {columns.map((c, i) => (
                        <td key={c.value}>{cells[i]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
