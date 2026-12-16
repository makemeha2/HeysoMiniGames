import { useState, type JSX } from 'react';
import type { OptionSpec, Profile } from '../core/types';

/** 게임 시작 전에 난이도 같은 옵션을 고르는 화면. 처음에는 기본값(또는 넘겨준 이전 선택)이 골라져 있다. */
export function OptionPicker({
  options,
  players = [],
  initial,
  onStart,
  onBack,
}: {
  options: OptionSpec[];
  /** 한 사람만의 옵션(seat)에 이름을 붙이는 데 쓴다 */
  players?: Profile[];
  /** 이전에 하던 게임의 선택. 없거나 모르는 값이면 기본값 */
  initial?: Record<string, string>;
  onStart: (values: Record<string, string>) => void;
  onBack: () => void;
}): JSX.Element {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      options.map((o) => {
        const prev = initial?.[o.id];
        return [o.id, o.choices.some((c) => c.value === prev) && prev !== undefined ? prev : o.default];
      }),
    ),
  );

  return (
    <div className="option-picker">
      {options.map((spec) => {
        const owner = spec.seat === undefined ? undefined : players[spec.seat]?.name;
        const label = owner ? `${owner} · ${spec.label}` : spec.label;
        return (
          <div
            key={spec.id}
            role="group"
            aria-label={label}
            className={`panel option-picker__group${spec.seat === undefined ? '' : ' option-picker__group--seat'}`}
          >
            <h2 className="option-picker__label">{label}</h2>
            <div className="option-picker__choices">
              {spec.choices.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  className={`btn option-picker__choice${c.color ? ' option-picker__choice--color' : ''}`}
                  aria-pressed={values[spec.id] === c.value}
                  disabled={spec.differsFrom !== undefined && values[spec.differsFrom] === c.value}
                  onClick={() => setValues((prev) => ({ ...prev, [spec.id]: c.value }))}
                >
                  {c.color && (
                    <span className="option-picker__swatch" style={{ background: c.color }} aria-hidden="true" />
                  )}
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <div className="actions">
        <button type="button" className="btn btn--soft" onClick={onBack}>
          뒤로
        </button>
        <button type="button" className="btn btn--primary" onClick={() => onStart(values)}>
          시작
        </button>
      </div>
    </div>
  );
}
