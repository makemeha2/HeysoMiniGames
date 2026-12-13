import { useState, type JSX } from 'react';
import type { OptionSpec } from '../core/types';

/** 게임 시작 전에 난이도 같은 옵션을 고르는 화면. 처음에는 기본값(또는 넘겨준 이전 선택)이 골라져 있다. */
export function OptionPicker({
  options,
  initial,
  onStart,
  onBack,
}: {
  options: OptionSpec[];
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
      {options.map((spec) => (
        <div key={spec.id} role="group" aria-label={spec.label} className="panel option-picker__group">
          <h2 className="option-picker__label">{spec.label}</h2>
          <div className="option-picker__choices">
            {spec.choices.map((c) => (
              <button
                key={c.value}
                type="button"
                className="btn option-picker__choice"
                aria-pressed={values[spec.id] === c.value}
                onClick={() => setValues((prev) => ({ ...prev, [spec.id]: c.value }))}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      ))}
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
