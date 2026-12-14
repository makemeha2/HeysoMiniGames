import { useId, type JSX } from 'react';
import { Mascot } from '../art/Mascot';
import { PigFace } from '../art/PigFace';
import { getGames } from '../core/registry';
import type { GameDefinition } from '../core/types';
import type { Route } from './router';

function GameSection({
  title,
  pigs,
  games,
  onNavigate,
}: {
  title: string;
  pigs: ('pink' | 'black')[];
  games: GameDefinition[];
  onNavigate: (r: Route) => void;
}) {
  const headingId = useId();
  return (
    <section className="panel home__section" aria-labelledby={headingId}>
      <h2 className="home__section-title">
        <span className="home__section-pigs" aria-hidden="true">
          {pigs.map((v, i) => (
            <PigFace key={i} variant={v} size={34} />
          ))}
        </span>
        <span id={headingId}>{title}</span>
      </h2>
      {games.length === 0 ? (
        <div className="home__empty">
          <Mascot expression="sleepy" message="곧 새 게임이 와요!" size={72} />
        </div>
      ) : (
        <ul className="home__cards">
          {games.map((g) => (
            <li key={g.id}>
              <button
                type="button"
                className="game-card"
                onClick={() => onNavigate({ page: 'game', gameId: g.id })}
              >
                <span className="game-card__icon" aria-hidden="true">
                  <g.Icon size={64} />
                </span>
                <span className="game-card__text">
                  <span className="game-card__name">{g.name}</span>
                  <span className="game-card__desc">{g.description}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function HomePage({ onNavigate }: { onNavigate: (r: Route) => void }): JSX.Element {
  const games = getGames();
  return (
    <div className="page home">
      <header className="home__header">
        <h1 className="home__title">
          <span className="home__title-name">이현</span>{'과 '}
          <span className="home__title-place">돼지파티</span>
        </h1>
        <Mascot expression="joy" message="안녕! 오늘은 뭐 하고 놀까?" size={120} />
      </header>
      <main className="home__sections">
        <GameSection
          title="둘이서"
          pigs={['pink', 'black']}
          games={games.filter((g) => g.category === 'duo')}
          onNavigate={onNavigate}
        />
        <GameSection
          title="혼자서"
          pigs={['pink']}
          games={games.filter((g) => g.category === 'solo')}
          onNavigate={onNavigate}
        />
      </main>
      <footer className="actions">
        <button type="button" className="btn btn--soft" onClick={() => onNavigate({ page: 'stats' })}>
          기록
        </button>
        <button type="button" className="btn btn--soft" onClick={() => onNavigate({ page: 'settings' })}>
          설정
        </button>
      </footer>
    </div>
  );
}
