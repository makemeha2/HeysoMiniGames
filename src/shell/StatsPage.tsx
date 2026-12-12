import type { JSX } from 'react';
import { Mascot } from '../art/Mascot';
import { useAppData } from '../core/AppDataContext';
import { getGames } from '../core/registry';
import './Pages.css';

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

  return (
    <div className="page pages">
      <header className="pages__header">
        <h1 className="pages__title">기록</h1>
        <button type="button" className="btn btn--soft" onClick={onHome}>
          홈으로
        </button>
      </header>

      {tables.length === 0 ? (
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
        </div>
      )}
    </div>
  );
}
