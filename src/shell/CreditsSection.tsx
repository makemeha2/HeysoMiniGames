import type { JSX } from 'react';
import { CREDITS } from './credits';

export function CreditsSection(): JSX.Element {
  return (
    <section className="panel pages__group" aria-labelledby="set-credits">
      <h2 id="set-credits" className="pages__section-title">
        이 앱에 쓰인 것들
      </h2>
      <ul className="credits">
        {CREDITS.map((c) => (
          <li key={c.name} className="credits__item">
            <div>
              <p>
                <strong className="credits__name">{c.name}</strong> <span>{c.use}</span>
              </p>
              <p className="credits__by">
                {c.by} · {c.license}
              </p>
            </div>
            <div className="credits__links">
              {c.licenseFile && (
                <a
                  href={`${import.meta.env.BASE_URL}licenses/${c.licenseFile}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${c.name} 라이선스 전문`}
                >
                  라이선스 전문
                </a>
              )}
              <a href={c.source} target="_blank" rel="noreferrer" aria-label={`${c.name} 소스`}>
                소스
              </a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
