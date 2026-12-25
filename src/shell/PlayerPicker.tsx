import { useState, type CSSProperties, type JSX } from 'react';
import { PigFace } from '../art/PigFace';
import { useAppData } from '../core/AppDataContext';
import type { Profile } from '../core/types';

const SLOT_LABELS: Record<1 | 2, string[]> = {
  1: ['플레이어'],
  2: ['흑(먼저)', '백'],
};

export function PlayerPicker({
  count,
  seatLabels,
  onStart,
  onCancel,
}: {
  count: 1 | 2;
  seatLabels?: string[]; // 흑백 돌을 쓰지 않는 게임의 자리 이름
  onStart: (players: Profile[]) => void;
  onCancel: () => void;
}): JSX.Element {
  const { data } = useAppData();
  const labels = seatLabels ?? SLOT_LABELS[count];
  const [picked, setPicked] = useState<(string | null)[]>(() => labels.map(() => null));

  const chosen = picked.map((id) => data.profiles.find((p) => p.id === id) ?? null);
  const ready = chosen.every((p) => p !== null);

  // 이미 고른 프로필을 다시 누르면 그 자리를 비운다(바꾸거나 자리를 맞바꿀 수 있게)
  const choose = (slot: number, id: string) =>
    setPicked((prev) => prev.map((cur, i) => (i !== slot ? cur : cur === id ? null : id)));

  return (
    <div className="picker">
      <div className="picker__slots" style={{ '--count': count } as CSSProperties}>
        {labels.map((label, slot) => (
          <div
            key={label}
            role="group"
            aria-label={label}
            className={`panel picker__slot picker__slot--${count === 2 && !seatLabels ? slot : 'solo'}`}
          >
            <h2 className="picker__label">{label}</h2>
            <div className="picker__profiles">
              {data.profiles.map((p) => {
                const takenElsewhere = picked.some((id, i) => i !== slot && id === p.id);
                const selected = picked[slot] === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className="profile-card"
                    aria-pressed={selected}
                    disabled={takenElsewhere}
                    onClick={() => choose(slot, p.id)}
                  >
                    <span className="profile-card__badge" style={{ background: p.color }} aria-hidden="true">
                      <PigFace variant="pink" size={58} expression={selected ? 'joy' : 'normal'} />
                    </span>
                    <span className="profile-card__name">{p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="actions">
        <button type="button" className="btn btn--soft" onClick={onCancel}>
          돌아가기
        </button>
        <button
          type="button"
          className="btn btn--primary"
          disabled={!ready}
          onClick={() => onStart(chosen as Profile[])}
        >
          시작하기
        </button>
      </div>
    </div>
  );
}
