import { useEffect, useRef, useState, type ChangeEvent, type JSX } from 'react';
import { useAppData } from '../core/AppDataContext';
import { addProfile, MAX_NAME, PROFILE_COLORS, removeProfile, renameProfile } from '../core/profiles';
import { playSound } from '../core/sound';
import { exportData, importData, type AppData, type Settings } from '../core/storage';
import { CreditsSection } from './CreditsSection';
import './Pages.css';

const COLOR_NAMES: Record<string, string> = {
  '#E5779F': '분홍',
  '#5A3E4B': '갈색',
  '#7FB8D8': '하늘',
  '#F2B544': '노랑',
  '#8CC084': '초록',
  '#B38BD6': '보라',
};

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : '문제가 생겼어요';
}

// 예/아니요 확인 창. 어느 쪽을 골라도(또는 Esc) close 이벤트로 닫힌다.
function ConfirmDialog({
  message,
  yes,
  onYes,
  onClose,
}: {
  message: string;
  yes: string;
  onYes: () => void;
  onClose: () => void;
}): JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="pages-dialog" aria-label={message} onClose={onClose}>
      <p className="pages-dialog__message">{message}</p>
      <div className="actions">
        <button type="button" className="btn btn--soft" autoFocus onClick={() => ref.current?.close()}>
          아니요
        </button>
        <button
          type="button"
          className="btn btn--accent"
          onClick={() => {
            onYes();
            ref.current?.close();
          }}
        >
          {yes}
        </button>
      </div>
    </dialog>
  );
}

function ColorPicker({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (c: string) => void;
  label: string;
}): JSX.Element {
  return (
    <div className="color-picker" role="radiogroup" aria-label={label}>
      {PROFILE_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={c === value}
          aria-label={COLOR_NAMES[c] ?? c}
          className="color-picker__swatch"
          style={{ background: c }}
          onClick={() => onChange(c)}
        />
      ))}
    </div>
  );
}

function ProfileRow({
  profile,
  onRename,
  onRecolor,
  onDelete,
}: {
  profile: AppData['profiles'][number];
  onRename: (name: string) => string | null;
  onRecolor: (color: string) => void;
  onDelete: () => void;
}): JSX.Element {
  const [name, setName] = useState(profile.name);
  const [error, setError] = useState<string | null>(null);
  const save = () => setError(onRename(name));
  return (
    <li className="profile-row">
      <div className="profile-row__main">
        <span className="stats-table__dot" style={{ background: profile.color }} aria-hidden="true" />
        <input
          type="text"
          className="text-input"
          aria-label={`${profile.name} 이름`}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />
        <button type="button" className="btn btn--soft btn--small" onClick={save}>
          이름 바꾸기
        </button>
        <button type="button" className="btn btn--soft btn--small" onClick={onDelete}>
          지우기
        </button>
      </div>
      <ColorPicker value={profile.color} onChange={onRecolor} label={`${profile.name} 색`} />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}

function localDateStamp(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function SettingsPage({ onHome }: { onHome: () => void }): JSX.Element {
  const { data, update } = useAppData();
  const { settings } = data;

  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PROFILE_COLORS[0]);
  const [addError, setAddError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [imported, setImported] = useState<AppData | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const setSetting = (patch: Partial<Settings>) =>
    update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

  const onVolume = (e: ChangeEvent<HTMLInputElement>) => {
    const volume = Number(e.target.value);
    setSetting({ volume });
    if (settings.sound) playSound('click', { ...settings, volume });
  };

  // 프로필을 바꾸는 일은 이름 검사에 걸리면 던지므로, 여기서 문구로 바꿔 보여 준다.
  const tryUpdate = (fn: (d: AppData) => AppData): string | null => {
    try {
      fn(data); // 먼저 검사해서 실패하면 저장하지 않는다
    } catch (e) {
      return errorMessage(e);
    }
    update(fn);
    return null;
  };

  const onAdd = () => {
    const err = tryUpdate((d) => addProfile(d, newName, newColor));
    setAddError(err);
    if (!err) setNewName('');
  };

  const deletingProfile = data.profiles.find((p) => p.id === deleting);

  const onDeleteClick = (id: string) => {
    if (data.profiles.length <= 2) {
      setListError('플레이어는 최소 2명이 있어야 해요');
      return;
    }
    setListError(null);
    setDeleting(id);
  };

  const onExport = () => {
    const blob = new Blob([exportData(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `heyso-기록-${localDateStamp(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // 같은 파일을 다시 골라도 반응하도록
    if (!file) return;
    try {
      setImported(importData(await file.text()));
      setImportError(null);
    } catch (err) {
      setImported(null);
      setImportError(errorMessage(err));
    }
  };

  return (
    <div className="page pages">
      <header className="pages__header">
        <h1 className="pages__title">설정</h1>
        <button type="button" className="btn btn--soft" onClick={onHome}>
          홈으로
        </button>
      </header>

      <section className="panel pages__group" aria-labelledby="set-sound">
        <h2 id="set-sound" className="pages__section-title">
          소리와 도움
        </h2>
        <label className="toggle">
          <input type="checkbox" checked={settings.sound} onChange={(e) => setSetting({ sound: e.target.checked })} />
          <span>효과음</span>
          <span className="toggle__state">{settings.sound ? '켜짐' : '꺼짐'}</span>
        </label>
        <label className="toggle">
          <span>볼륨</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.1}
            value={settings.volume}
            aria-label="볼륨"
            onChange={onVolume}
          />
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={settings.showHints}
            onChange={(e) => setSetting({ showHints: e.target.checked })}
          />
          <span>도움 표시</span>
          <span className="toggle__state">{settings.showHints ? '켜짐' : '꺼짐'}</span>
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={settings.showTimer}
            onChange={(e) => setSetting({ showTimer: e.target.checked })}
          />
          <span>시간 보이기</span>
          <span className="toggle__state">{settings.showTimer ? '켜짐' : '꺼짐'}</span>
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={settings.showMistakes}
            onChange={(e) => setSetting({ showMistakes: e.target.checked })}
          />
          <span>실수 표시</span>
          <span className="toggle__state">{settings.showMistakes ? '켜짐' : '꺼짐'}</span>
        </label>
      </section>

      <section className="panel pages__group" aria-labelledby="set-profiles">
        <h2 id="set-profiles" className="pages__section-title">
          플레이어
        </h2>
        <ul className="profile-list">
          {data.profiles.map((p) => (
            <ProfileRow
              key={`${p.id}:${p.name}`}
              profile={p}
              onRename={(name) => tryUpdate((d) => renameProfile(d, p.id, name))}
              onRecolor={(color) =>
                update((d) => ({ ...d, profiles: d.profiles.map((q) => (q.id === p.id ? { ...q, color } : q)) }))
              }
              onDelete={() => onDeleteClick(p.id)}
            />
          ))}
        </ul>
        {listError && (
          <p className="form-error" role="alert">
            {listError}
          </p>
        )}

        <div className="profile-add">
          <label className="profile-add__field">
            <span>새 플레이어 이름</span>
            <input
              type="text"
              className="text-input"
              value={newName}
              maxLength={MAX_NAME * 2}
              onChange={(e) => {
                setNewName(e.target.value);
                setAddError(null);
              }}
            />
          </label>
          <ColorPicker value={newColor} onChange={setNewColor} label="새 플레이어 색" />
          <button type="button" className="btn btn--soft" onClick={onAdd}>
            추가
          </button>
        </div>
        {addError && (
          <p className="form-error" role="alert">
            {addError}
          </p>
        )}
      </section>

      <section className="panel pages__group" aria-labelledby="set-backup">
        <h2 id="set-backup" className="pages__section-title">
          기록 옮기기
        </h2>
        <div className="actions">
          <button type="button" className="btn btn--soft" onClick={onExport}>
            기록 내보내기
          </button>
          <button type="button" className="btn btn--soft" onClick={() => fileRef.current?.click()}>
            기록 가져오기
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            aria-label="기록 파일 고르기"
            tabIndex={-1}
            onChange={onFile}
          />
        </div>
        {importError && (
          <p className="form-error" role="alert">
            {importError}
          </p>
        )}
      </section>

      <CreditsSection />

      {deletingProfile && (
        <ConfirmDialog
          key={deletingProfile.id}
          message={`${deletingProfile.name}을(를) 지울까요? 이 사람의 기록과 저장된 판도 함께 지워져요.`}
          yes="지울게요"
          onYes={() => setListError(tryUpdate((d) => removeProfile(d, deletingProfile.id)))}
          onClose={() => setDeleting(null)}
        />
      )}
      {imported && (
        <ConfirmDialog
          message="지금 기록을 이 파일로 바꿀까요?"
          yes="바꿀게요"
          onYes={() => update(() => imported)}
          onClose={() => setImported(null)}
        />
      )}
    </div>
  );
}
