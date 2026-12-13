import { useEffect, useState, type JSX } from 'react';
import { Mascot } from '../art/Mascot';
import { useAppData } from '../core/AppDataContext';
import { getGame } from '../core/registry';
import type { Profile } from '../core/types';
import { PlayerPicker } from './PlayerPicker';

export function GamePage({ gameId, onExit }: { gameId: string; onExit: () => void }): JSX.Element | null {
  const def = getGame(gameId);
  const { data } = useAppData();
  const [players, setPlayers] = useState<Profile[] | null>(null);

  // 모르는 게임이면 홈으로
  useEffect(() => {
    if (!def) onExit();
  }, [def, onExit]);

  if (!def) return null;

  if (players) {
    // useTurnGame은 플레이어가 바뀌면 다시 마운트해야 하므로 key로 묶는다
    return <def.Component key={players.map((p) => p.id).join('|')} players={players} onExit={onExit} />;
  }

  // 저장된 턴제 판의 두 사람이 아직 있을 때만 이어서 할 수 있다
  const save = data.saves[gameId];
  const savedPlayers = save?.kind !== 'turn' ? undefined : save.playerIds.map((id) => data.profiles.find((p) => p.id === id));
  const resumable = savedPlayers?.every((p) => p !== undefined) ? (savedPlayers as Profile[]) : null;

  return (
    <div className="page game-setup">
      <header className="game-setup__header">
        <span className="game-setup__icon" aria-hidden="true">
          <def.Icon size={72} />
        </span>
        <h1 className="game-setup__title">{def.name}</h1>
        <Mascot expression="normal" message="누가 놀까?" size={80} />
      </header>
      {resumable && (
        <div className="panel game-setup__resume">
          <p className="game-setup__resume-text">
            지난번 판이 남아 있어요: {resumable.map((p) => p.name).join(' 대 ')}
          </p>
          <button type="button" className="btn btn--primary" onClick={() => setPlayers(resumable)}>
            이어서 하기
          </button>
        </div>
      )}
      <PlayerPicker count={def.playerCount} onStart={setPlayers} onCancel={onExit} />
    </div>
  );
}
