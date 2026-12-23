import { useEffect, useState, type JSX } from 'react';
import { Mascot } from '../art/Mascot';
import { useAppData } from '../core/AppDataContext';
import { getGame, optionLabel } from '../core/registry';
import { withoutSave } from '../core/storage';
import { COMPUTER_ID, type Profile } from '../core/types';
import { OptionPicker } from './OptionPicker';
import { PlayerPicker } from './PlayerPicker';

type Step =
  | { step: 'pick' }
  | { step: 'options'; players: Profile[]; initial?: Record<string, string> }
  | { step: 'play'; players: Profile[]; options: Record<string, string> };

export function GamePage({ gameId, onExit }: { gameId: string; onExit: () => void }): JSX.Element | null {
  const def = getGame(gameId);
  const { data, update } = useAppData();
  const [state, setState] = useState<Step>({ step: 'pick' });

  // 모르는 게임이면 홈으로
  useEffect(() => {
    if (!def) onExit();
  }, [def, onExit]);

  if (!def) return null;

  const save = data.saves[gameId];
  // 저장된 판의 사람들(컴퓨터 자리는 뺀다)
  const savedIds = save?.kind === 'turn' ? save.playerIds.filter((id) => id !== COMPUTER_ID) : [];
  const hasOptions = (def.options?.length ?? 0) > 0;

  // 새로 시작하면 이전 퍼즐 저장은 버린다. 턴 저장은 게임이 알아서 다루지만,
  // 옵션을 새로 골랐으면 같은 두 사람의 옛 판(다른 판 크기일 수 있다)을 이어 하지 않도록 버린다.
  const startNew = (players: Profile[], options: Record<string, string>) => {
    const samePair = save?.kind === 'turn' && savedIds.every((id, i) => id === players[i]?.id);
    if (save?.kind === 'puzzle' || (hasOptions && samePair)) update((d) => withoutSave(d, gameId));
    setState({ step: 'play', players, options });
  };

  if (state.step === 'play') {
    const { players, options } = state;
    // 플레이어나 옵션이 바뀌면 다시 마운트해야 하므로 key로 묶는다
    const key = [players.map((p) => p.id).join('|'), ...Object.entries(options).map(([k, v]) => `${k}=${v}`)].join('/');
    return (
      <def.Component
        key={key}
        players={players}
        options={options}
        onExit={onExit}
        onSetup={() => setState(hasOptions ? { step: 'options', players, initial: options } : { step: 'pick' })}
      />
    );
  }

  const header = (
    <header className="game-setup__header">
      <span className="game-setup__icon" aria-hidden="true">
        <def.Icon size={72} />
      </span>
      <h1 className="game-setup__title">{def.name}</h1>
      <Mascot expression="normal" message={state.step === 'options' ? '어떻게 놀까?' : '누가 놀까?'} size={80} />
    </header>
  );

  if (state.step === 'options') {
    const { players, initial } = state;
    return (
      <div className="page game-setup">
        {header}
        <OptionPicker
          options={def.options ?? []}
          players={players}
          initial={initial}
          onStart={(options) => startNew(players, options)}
          onBack={() => setState({ step: 'pick' })}
        />
      </div>
    );
  }

  // 저장된 판의 사람이 아직 있을 때만 이어서 할 수 있다
  let resume: { text: string; start: () => void } | null = null;
  if (save?.kind === 'turn') {
    const saved = savedIds.map((id) => data.profiles.find((p) => p.id === id));
    if (saved.every((p) => p !== undefined)) {
      const players = saved as Profile[];
      resume = {
        text: [players.map((p) => p.name).join(' 대 '), save.options && optionLabel(def, save.options)]
          .filter(Boolean)
          .join(' · '),
        start: () => setState({ step: 'play', players, options: save.options ?? {} }),
      };
    }
  } else if (save?.kind === 'puzzle') {
    const profile = data.profiles.find((p) => p.id === save.profileId);
    if (profile) {
      resume = {
        text: [profile.name, optionLabel(def, save.options)].filter(Boolean).join(' · '),
        start: () => setState({ step: 'play', players: [profile], options: save.options }),
      };
    }
  }

  return (
    <div className="page game-setup">
      {header}
      {resume && (
        <div className="panel game-setup__resume">
          <p className="game-setup__resume-text">지난번 판이 남아 있어요: {resume.text}</p>
          <button type="button" className="btn btn--primary" onClick={resume.start}>
            이어서 하기
          </button>
        </div>
      )}
      <PlayerPicker
        count={def.playerCount}
        seatLabels={def.seatLabels}
        onStart={(players) => (hasOptions ? setState({ step: 'options', players }) : startNew(players, {}))}
        onCancel={onExit}
      />
    </div>
  );
}
