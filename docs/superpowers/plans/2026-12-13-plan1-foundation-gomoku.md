# 계획 1: 앱 기반 + 오목 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 돼지 컨셉 앱 셸(홈, 프로필, 공통 게임 틀, 기록, 설정, 효과음, 저장, PWA 배포)과 첫 게임인 오목을 만들어 GitHub Pages에서 설치해 쓸 수 있게 한다.

**Architecture:** Vite + React + TypeScript 단일 페이지 앱이다. 게임 규칙은 화면과 분리된 순수 함수(`TurnBasedRules`)로 만들고, 공통 세션 로직(되돌리기, 기권, 기록, 저장)은 `useTurnGame` 훅 하나에 둔다. 게임은 `src/games/<id>/index.ts`를 `import.meta.glob`으로 자동 수집한다.

**Tech Stack:** Node 26(fnm), Vite, React, TypeScript, Vitest + @testing-library/react + jsdom, vite-plugin-pwa, @fontsource/jua, GitHub Actions + GitHub Pages

**Spec:** `docs/superpowers/specs/2026-12-13-heyso-minigames-design.md`

**이후 계획(이 계획 범위 밖):** 계획 2 리버시 → 계획 3 기억력 카드(그림 세트 시스템 포함) → 계획 4 스도쿠(1인 퍼즐 세션 포함) → 계획 5 체스. 각 계획은 앞 계획이 배포된 뒤에 작성한다.

## Global Constraints

- 모든 화면 문구는 한글로 쓴다. 고학년 눈높이에 맞춘다
- 완전 오프라인 동작. 런타임에 외부 네트워크 요청이 없어야 한다(글꼴도 번들에 포함)
- 저장은 localStorage 키 `heyso.data` 하나만 쓴다. 형식에는 `version` 필드를 둔다
- 서버, API, 분석 도구를 두지 않는다
- 그림은 직접 만든 SVG만 쓴다. 기존 만화 캐릭터를 따라 그리지 않는다. 소리는 Web Audio로 합성한다. 외부 소재를 쓰면 `CREDITS.md`에 출처를 적는다
- 아이 실명이나 사진을 코드에 넣지 않는다
- 색 토큰: 주 색 연분홍 `#F7A8C4`, 진분홍 `#E5779F`, 크림 배경 `#FFF6EC`, 하늘 보조 `#BFE3F5`, 글자 `#5A3E4B`
- 화면 크기: 1366×768부터 1920×1080까지 스크롤 없이 판 전체가 보여야 한다
- 마우스를 올려야만 보이는 기능은 만들지 않는다. 모든 단축키는 화면 버튼으로도 할 수 있어야 한다
- 마스코트 임시 이름: "꿀꿀이" (`src/art/mascotName.ts`의 상수 하나로 관리)
- 명령 실행 전 Node 활성화: PowerShell에서 `fnm env --use-on-cd | Out-String | Invoke-Expression; fnm use 26`

## Review Focus

1. **깨지거나 오래된 저장 데이터:** localStorage 값이 JSON이 아니거나, 필드가 빠졌거나, 더 높은 `version`이면 앱은 기본값으로 뜨고, 원본은 `heyso.data.backup`에 보존한다 → Task 3 테스트
2. **같은 프로필을 두 자리에 고름:** 플레이어 선택에서 같은 사람을 흑과 백에 동시에 고를 수 없다 → Task 7 테스트
3. **판 도중 업데이트 안내:** 새 버전 안내가 떠도 자동으로 새로고침하지 않는다. 새로고침한 뒤에는 진행 중이던 판이 그대로 복원된다 → Task 5 테스트(복원), Task 12 확인(안내)
4. **끝난 판에서 클릭이나 연타:** 승부가 난 뒤의 클릭, 같은 칸 연타, 결과가 난 직후의 되돌리기는 무시한다. 전적은 정확히 한 번만 기록한다 → Task 5 테스트
5. **프로필 삭제:** 진행 중인 판에 참여한 프로필을 지우면 그 저장 판도 함께 지워진다. 그 프로필의 전적이 다른 사람에게 붙지 않는다 → Task 4 테스트

---

### Task 1: 프로젝트 뼈대

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `.node-version`, `.gitignore`, `src/main.tsx`, `src/App.tsx`, `src/test/setup.ts`
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces: `npm run dev`, `npm run build`, `npm test`(= `vitest run`), `npm run preview`. `vite.config.ts`의 `base`는 `process.env.BASE_PATH ?? '/'`

- [ ] **Step 1:** `npm create vite@latest . -- --template react-ts`로 생성한다. 그다음 `vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom`를 dev 의존성으로 설치한다. `.node-version`에는 `26`을 적는다
- [ ] **Step 2:** `vite.config.ts`에 `test: { environment: 'jsdom', setupFiles: './src/test/setup.ts', globals: true }`와 `base` 설정을 넣는다. `setup.ts`는 `@testing-library/jest-dom/vitest`를 import하고, 각 테스트 전에 `localStorage.clear()`를 호출한다
- [ ] **Step 3: 실패하는 테스트 작성**

```tsx
test('앱 제목이 보인다', () => {
  render(<App />);
  expect(screen.getByText('헤이소 미니게임')).toBeInTheDocument();
});
```

- [ ] **Step 4:** `npm test`를 실행한다 → FAIL(텍스트 없음)
- [ ] **Step 5:** `App.tsx`가 `<h1>헤이소 미니게임</h1>`을 렌더링하게 한다. `index.html`에는 `lang="ko"`와 `<title>헤이소 미니게임</title>`을 넣는다
- [ ] **Step 6:** `npm test`(PASS)와 `npm run build`(성공)를 실행한다
- [ ] **Step 7:** 커밋 `chore: Vite+React+TS 프로젝트 뼈대`

### Task 2: 핵심 타입과 게임 등록부

**Files:**
- Create: `src/core/types.ts`, `src/core/registry.ts`
- Test: `src/core/registry.test.ts`

**Interfaces:**
- Produces (`types.ts`):

```ts
export type PlayerIndex = 0 | 1;
export type Outcome = { kind: 'win'; winner: PlayerIndex } | { kind: 'draw' } | null;

export interface TurnBasedRules<S, M> {
  init(): S;
  currentPlayer(s: S): PlayerIndex;
  isLegal(s: S, m: M): boolean;
  apply(s: S, m: M): S;          // 불변: 새 상태를 반환한다
  outcome(s: S): Outcome;        // 승부가 안 났으면 null
  legalMoves(s: S): M[];
}

export interface Profile { id: string; name: string; color: string; }

export interface GameProps { players: Profile[]; onExit: () => void; }

export interface GameDefinition {
  id: string;                    // 소문자 영문, 폴더명과 같음
  name: string;                  // '오목'
  category: 'duo' | 'solo';
  playerCount: 1 | 2;
  order: number;                 // 홈 화면 정렬용
  description: string;           // 한 줄 소개
  rulesHelp: string;             // 규칙 설명(문단은 빈 줄로 구분)
  Icon: React.ComponentType<{ size: number }>;
  Component: React.ComponentType<GameProps>;
}
```

- Produces (`registry.ts`): `collectGames(modules: Record<string, { default: GameDefinition }>): GameDefinition[]`, `getGames(): GameDefinition[]`, `getGame(id: string): GameDefinition | undefined`

- [ ] **Step 1: 실패하는 테스트 작성**
  - `collectGames가 order 순으로 정렬한다`: order 2와 1인 가짜 정의 → id 순서가 `['a','b']`
  - `collectGames는 id가 중복되면 에러를 던진다`: `toThrow(/중복/)`
  - `collectGames는 id가 폴더명과 다르면 에러를 던진다`: 키 `'../games/foo/index.ts'`, `id: 'bar'` → `toThrow(/폴더/)`
- [ ] **Step 2:** `npx vitest run src/core/registry.test.ts`를 실행한다 → FAIL
- [ ] **Step 3:** `registry.ts`를 구현한다. `getGames`는 `import.meta.glob<{ default: GameDefinition }>('../games/*/index.ts', { eager: true })`의 결과를 `collectGames`에 넘기고 그 결과를 캐시한다
- [ ] **Step 4:** 테스트 실행 → PASS
- [ ] **Step 5:** 커밋 `feat: 게임 정의 타입과 자동 등록부`

### Task 3: 저장소(버전 관리, 백업, 내보내기·가져오기)

**Files:**
- Create: `src/core/storage.ts`, `src/core/AppDataContext.tsx`
- Test: `src/core/storage.test.ts`

**Interfaces:**
- Produces (`storage.ts`):

```ts
export const STORAGE_KEY = 'heyso.data';
export const BACKUP_KEY = 'heyso.data.backup';
export const DATA_VERSION = 1;

export interface WLD { win: number; loss: number; draw: number; }
export interface Settings { sound: boolean; volume: number; /* 0~1 */ showHints: boolean; }
export interface SavedTurnGame { playerIds: [string, string]; history: unknown[]; resignedBy: 0 | 1 | null; }
export interface AppData {
  version: 1;
  profiles: Profile[];
  stats: Record<string /*gameId*/, Record<string /*profileId*/, WLD>>;
  settings: Settings;
  saves: Record<string /*gameId*/, SavedTurnGame>;
}
export function defaultData(): AppData;          // 프로필 2개: '플레이어 1'(#E5779F), '플레이어 2'(#5A3E4B), sound true, volume 0.7, showHints true
export function parseData(raw: string | null): { data: AppData; wasInvalid: boolean };
export function loadData(): AppData;             // wasInvalid면 원본 문자열을 BACKUP_KEY에 복사한 뒤 기본값 반환
export function saveData(d: AppData): void;
export function exportData(d: AppData): string;  // 들여쓰기 2칸 JSON
export function importData(json: string): AppData; // 잘못된 형식이면 Error('올바른 기록 파일이 아니에요')
```

- Produces (`AppDataContext.tsx`): `<AppDataProvider>`, `useAppData(): { data: AppData; update: (fn: (d: AppData) => AppData) => void }`. `update`는 상태를 바꾸고 `saveData`를 호출한다

- [ ] **Step 1: 실패하는 테스트 작성**
  - `parseData(null)` → `wasInvalid: false`, 기본값
  - `parseData('{망가짐')` → `wasInvalid: true`, 기본값
  - `parseData(JSON.stringify({version: 99}))` → `wasInvalid: true`
  - `parseData`가 `settings` 없는 v1 데이터를 받으면 기본 settings로 채운다(`wasInvalid: false`)
  - `loadData`: 저장값이 깨져 있으면 `localStorage.getItem(BACKUP_KEY)`가 원본과 같다
  - `importData(exportData(d))`는 `d`와 같다(toEqual)
  - `importData('[]')` → `toThrow('올바른 기록 파일이 아니에요')`
- [ ] **Step 2:** 테스트 실행 → FAIL
- [ ] **Step 3:** 구현한다. 검증은 손으로 작성한 타입 가드로 한다. 스키마 라이브러리는 쓰지 않는다
- [ ] **Step 4:** 테스트 실행 → PASS
- [ ] **Step 5:** 커밋 `feat: 버전 관리되는 로컬 저장소`

### Task 4: 프로필과 전적 로직

**Files:**
- Create: `src/core/profiles.ts`
- Test: `src/core/profiles.test.ts`

**Interfaces:**
- Consumes: `AppData`, `Profile`, `Outcome`
- Produces:

```ts
export const MAX_NAME = 8;
export const PROFILE_COLORS: string[]; // 6개: '#E5779F','#5A3E4B','#7FB8D8','#F2B544','#8CC084','#B38BD6'
export function addProfile(d: AppData, name: string, color: string): AppData;    // 이름 앞뒤 공백 제거. 빈 이름이나 MAX_NAME 초과면 Error
export function renameProfile(d: AppData, id: string, name: string): AppData;
export function removeProfile(d: AppData, id: string): AppData;  // 마지막 2명은 삭제 불가(Error). stats에서 그 id를 지우고, playerIds에 그 id가 든 saves를 지운다
export function recordResult(d: AppData, gameId: string, playerIds: [string, string], outcome: Exclude<Outcome, null>): AppData;
export function newId(): string; // crypto.randomUUID()
```

- [ ] **Step 1: 실패하는 테스트 작성**
  - `renameProfile 뒤에도 전적이 유지된다`
  - `addProfile('   ')`와 9글자 이름 → throw
  - `removeProfile은 그 사람의 저장 판과 전적을 지우고 다른 사람 것은 남긴다`
  - `removeProfile은 프로필이 2명뿐이면 throw`
  - `recordResult win: 승자 win+1, 패자 loss+1` / `draw: 둘 다 draw+1`
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 순수 함수로 구현한다(입력을 변경하지 않는다)
- [ ] **Step 4:** 실행 → PASS
- [ ] **Step 5:** 커밋 `feat: 프로필 관리와 전적 기록`

### Task 5: 2인 턴제 세션(`useTurnGame`)

**Files:**
- Create: `src/core/turnSession.ts`, `src/core/useTurnGame.ts`
- Test: `src/core/turnSession.test.ts`, `src/core/useTurnGame.test.tsx`

**Interfaces:**
- Consumes: `TurnBasedRules`, `useAppData`, `recordResult`, `SavedTurnGame`
- Produces:

```ts
// turnSession.ts (순수)
export interface TurnSession<S> { history: S[]; resignedBy: PlayerIndex | null; recorded: boolean; }
export type TurnAction<M> =
  | { type: 'move'; move: M } | { type: 'undo' } | { type: 'resign' }
  | { type: 'newGame' } | { type: 'markRecorded' };
export function createSession<S>(rules: TurnBasedRules<S, unknown>): TurnSession<S>;
export function sessionOutcome<S>(rules, s: TurnSession<S>): Outcome; // 기권이 있으면 상대 승
export function turnReducer<S, M>(rules: TurnBasedRules<S, M>, allowUndo: boolean): (s: TurnSession<S>, a: TurnAction<M>) => TurnSession<S>;

// useTurnGame.ts
export function useTurnGame<S, M>(o: { gameId: string; rules: TurnBasedRules<S, M>; players: [Profile, Profile]; allowUndo: boolean }): {
  state: S; current: PlayerIndex; outcome: Outcome; canUndo: boolean; lastMoveIndex: number;
  play(m: M): boolean; undo(): void; resign(): void; newGame(): void;
};
```

- 규칙: `move`는 승부가 났거나 `isLegal`이 false면 무시한다. `undo`는 `allowUndo`가 false이거나, 승부가 났거나, history가 1개뿐이면 무시한다. `resign`은 현재 차례인 사람이 기권한다. `newGame`은 기록하지 않고 새 판을 만든다
- 훅: 승부가 나고 `recorded === false`이면 `recordResult`를 호출한 뒤 `markRecorded`를 보낸다. 세션이 바뀔 때마다 `saves[gameId]`에 저장하고, 승부가 기록되면 그 저장을 지운다. 마운트할 때 저장된 `playerIds`가 지금 고른 두 사람과 같은 순서로 같으면 복원하고, 다르면 새 판을 시작한다
- 테스트에는 가짜 규칙을 쓴다: "숫자 세기" 게임(상태 = 수 배열, 3수째에 차례인 사람 승)

- [ ] **Step 1: 실패하는 리듀서 테스트 작성**
  - `승부 후 move는 상태를 바꾸지 않는다`
  - `같은 move 연타: isLegal false면 history 길이 불변`
  - `allowUndo=false면 undo 무시` / `승부 후 undo 무시` / `처음 상태에서 undo 무시`
  - `resign: 현재 차례의 상대가 승리`
  - `newGame: history 길이 1, resignedBy null, recorded false`
- [ ] **Step 2: 실패하는 훅 테스트 작성** (`renderHook` + `AppDataProvider` 래퍼)
  - `승부가 나면 전적이 정확히 한 번 기록된다`: 승부가 난 뒤 rerender 3회 → 승자 `win === 1`
  - `새로고침 복원`: 2수 둔 뒤 언마운트하고 같은 players로 다시 마운트 → history 길이 3
  - `다른 플레이어로 시작하면 복원하지 않는다`
- [ ] **Step 3:** 실행 → FAIL
- [ ] **Step 4:** `turnSession.ts`와 `useTurnGame.ts`를 구현한다(`useReducer` + `useEffect`)
- [ ] **Step 5:** 실행 → PASS
- [ ] **Step 6:** 커밋 `feat: 2인 턴제 세션 훅(되돌리기·기권·기록·저장)`

### Task 6: 돼지 그림과 효과음

**Files:**
- Create: `src/art/PigFace.tsx`, `src/art/Mascot.tsx`, `src/art/mascotName.ts`, `src/core/sound.ts`, `src/core/useSound.ts`
- Test: `src/art/PigFace.test.tsx`, `src/core/sound.test.ts`

**Interfaces:**
- Produces:

```ts
export type PigVariant = 'pink' | 'black';
export type PigExpression = 'normal' | 'joy' | 'surprised' | 'thinking' | 'sleepy';
export function PigFace(p: { variant: PigVariant; expression?: PigExpression; size: number; title?: string }): JSX.Element;
export function Mascot(p: { expression: PigExpression; message?: string; size?: number }): JSX.Element; // 핑크 돼지 + 말풍선
export const MASCOT_NAME = '꿀꿀이';

export type SoundName = 'place' | 'match' | 'oops' | 'win' | 'click';
export interface SoundSet { id: string; name: string; play(ctx: AudioContext, name: SoundName, volume: number): void; }
export const pigSynthSet: SoundSet;
export function playSound(name: SoundName, settings: Settings, set?: SoundSet): void; // sound=false면 AudioContext를 만들지 않는다
export function useSound(): (name: SoundName) => void;  // 설정을 읽어 playSound 호출
```

- PigFace SVG(viewBox `0 0 100 100`): 둥근 얼굴, 삼각 귀 두 개, 타원 코와 콧구멍 두 개, 눈, 볼터치로 구성한다. 부품은 각각 `<g>` 함수로 나눈다. 색은 pink 변형이 얼굴 `#F7A8C4`/코 `#E5779F`, black 변형이 얼굴 `#3B3036`/코 `#5A4A52`, 볼터치는 둘 다 `#FF8FB1`이다. 표정은 눈과 입 모양만 바꾼다(joy는 ^ ^ 눈과 크게 웃는 입, surprised는 동그란 눈과 o 입, thinking은 한쪽 눈썹, sleepy는 감은 눈)
- 돼지 소리 합성 파라미터(`pigSynthSet`):

| 이름 | 구성 |
|---|---|
| place "꿀" | sawtooth 460→240Hz, 0.16초 지수 하강, lowpass 1000Hz, 짧은 attack 0.01초 |
| match "꿀꿀" | place를 0.18초 간격으로 2번, 두 번째는 1.15배 높게 |
| oops "킁?" | 노이즈 버스트 0.08초(bandpass 700Hz) + sine 300→420Hz 상승 0.2초 |
| win | 꿀꿀 3번 + 장조 아르페지오(C5–E5–G5–C6, triangle, 각 0.12초) |
| click | sine 880Hz 0.04초 |

- [ ] **Step 1: 실패하는 테스트 작성**
  - `PigFace는 variant와 expression을 data 속성으로 노출한다`(`data-variant="black"`, `data-expression="joy"`)
  - `PigFace title이 접근성 이름이 된다`(`getByTitle('핑크 돼지')`)
  - `playSound: sound=false면 AudioContext 생성자가 호출되지 않는다`(`vi.stubGlobal('AudioContext', spy)`)
  - `playSound: sound=true면 set.play가 volume과 함께 호출된다`
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 구현한다. AudioContext는 모듈 안에서 처음 소리를 낼 때 하나만 만들어 재사용한다
- [ ] **Step 4:** 실행 → PASS
- [ ] **Step 5:** 커밋 `feat: 돼지 얼굴 SVG, 마스코트, 돼지 효과음 합성`

### Task 7: 테마, 라우팅, 홈 화면, 플레이어 선택

**Files:**
- Create: `src/styles/theme.css`, `src/shell/router.ts`, `src/shell/HomePage.tsx`, `src/shell/PlayerPicker.tsx`, `src/shell/GamePage.tsx`
- Modify: `src/App.tsx`, `src/main.tsx`
- Test: `src/shell/router.test.ts`, `src/shell/PlayerPicker.test.tsx`, `src/shell/HomePage.test.tsx`

**Interfaces:**
- Consumes: `getGames`, `getGame`, `useAppData`, `Mascot`, `PigFace`
- Produces:

```ts
export type Route = { page: 'home' } | { page: 'game'; gameId: string } | { page: 'stats' } | { page: 'settings' };
export function parseHash(hash: string): Route;   // '#/game/gomoku' → game, 모르는 값 → home
export function toHash(r: Route): string;
export function useRoute(): [Route, (r: Route) => void];
export function PlayerPicker(p: { count: 1 | 2; onStart: (players: Profile[]) => void; onCancel: () => void }): JSX.Element;
```

- `theme.css`: Global Constraints의 색 토큰을 CSS 변수로 둔다. `@fontsource/jua`를 import하고 `font-family: 'Jua', sans-serif`, 모서리는 16px로 한다
- 홈 화면: 상단에 마스코트와 "안녕! 오늘은 뭐 하고 놀까?", "둘이서"와 "혼자서" 구역에 게임 카드(아이콘, 이름, 설명), 하단에 "기록"과 "설정" 버튼을 둔다
- GamePage: 플레이어를 고르기 전에는 PlayerPicker를 보여준다(2인은 "흑(먼저)"/"백" 자리). 고른 뒤에는 `def.Component`를 렌더링한다. 저장된 판이 있으면 PlayerPicker 위에 "이어서 하기" 버튼을 보여주고, 저장된 playerIds로 바로 시작한다

- [ ] **Step 1: 실패하는 테스트 작성**
  - `parseHash('#/game/gomoku')`는 `{page:'game',gameId:'gomoku'}`, `parseHash('#/xyz')`는 home, 왕복 변환 일치
  - `PlayerPicker: 한 자리에 고른 프로필은 다른 자리에서 선택 불가(disabled)`
  - `PlayerPicker: 두 자리를 다 골라야 시작 버튼 활성화`
  - `HomePage: duo 게임은 '둘이서' 구역에, solo는 '혼자서' 구역에 표시`(가짜 등록부를 `vi.mock`)
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 구현한다. 라우팅은 `hashchange` 이벤트를 쓴다. react-router는 쓰지 않는다
- [ ] **Step 4:** 실행 → PASS
- [ ] **Step 5:** 커밋 `feat: 돼지 테마, 홈 화면, 플레이어 선택`

### Task 8: 공통 게임 틀(상단바, 결과 화면, 규칙 보기, 단축키)

**Files:**
- Create: `src/shell/TurnGameFrame.tsx`, `src/shell/ResultOverlay.tsx`, `src/shell/RulesDialog.tsx`, `src/shell/useHotkeys.ts`
- Test: `src/shell/TurnGameFrame.test.tsx`

**Interfaces:**
- Consumes: `useTurnGame`의 반환값, `Profile`, `PigFace`, `Mascot`, `useSound`
- Produces:

```ts
export function TurnGameFrame(p: {
  def: Pick<GameDefinition, 'name' | 'rulesHelp'>;
  players: [Profile, Profile];
  game: ReturnType<typeof useTurnGame<any, any>>;
  pieceFor: (i: PlayerIndex) => React.ReactNode;   // 차례 표시에 쓸 말 그림(오목은 PigFace)
  onExit: () => void;
  children: React.ReactNode;                       // 판
}): JSX.Element;
export function useHotkeys(map: Record<string, () => void>): void; // 키 예: 'ctrl+z', 'escape', 'f1'
```

- 상단바: 게임 이름, 두 플레이어(말 그림, 이름, 현재 차례면 강조하고 살짝 통통 튀는 애니메이션), 버튼(되돌리기, 새 판, 기권, 규칙, 홈)을 둔다. 버튼은 모두 글자와 아이콘을 함께 쓴다
- 기권과 새 판은 확인 창을 띄운다: "정말 기권할까요? 기권하면 진 걸로 기록돼요." / "새 판을 시작할까요? 지금 판은 기록되지 않아요."
- 결과 화면: 승리면 마스코트 joy 표정, "<이름> 승리!", `win` 소리를 낸다. 무승부면 "비겼어요!"를 띄운다. 버튼은 "한 판 더"(newGame)와 "홈으로"
- 단축키: `Ctrl+Z` 되돌리기, `Esc` 홈(확인 창 없이 나간다. 판은 저장된다), `F1` 규칙

- [ ] **Step 1: 실패하는 테스트 작성**
  - `현재 차례 플레이어에 aria-current="true"`
  - `canUndo=false면 되돌리기 버튼 disabled`
  - `기권 확인 후 game.resign 호출`(취소하면 호출 안 됨)
  - `outcome이 있으면 결과 화면에 '<이름> 승리!'`
  - `Ctrl+Z 키가 game.undo 호출`
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 구현한다. 확인 창과 규칙 창은 `<dialog>` 요소로 만든다
- [ ] **Step 4:** 실행 → PASS
- [ ] **Step 5:** 커밋 `feat: 2인 게임 공통 틀과 결과 화면`

### Task 9: 기록 화면과 설정 화면

**Files:**
- Create: `src/shell/StatsPage.tsx`, `src/shell/SettingsPage.tsx`
- Test: `src/shell/SettingsPage.test.tsx`, `src/shell/StatsPage.test.tsx`

**Interfaces:**
- Consumes: `useAppData`, `addProfile`, `renameProfile`, `removeProfile`, `exportData`, `importData`, `getGames`, `PROFILE_COLORS`

- 기록 화면: 게임별 표(프로필 이름, 승, 패, 무)를 보여준다. 기록이 없으면 마스코트 sleepy와 "아직 기록이 없어요"
- 설정 화면: 효과음 켜기/끄기, 볼륨 슬라이더(소리를 바꾸면 click 미리 듣기), 도움 표시 켜기/끄기, 프로필 관리(추가, 이름 바꾸기, 색, 삭제는 확인 창), 기록 내보내기(`heyso-기록-YYYY-MM-DD.json` 다운로드), 기록 가져오기(파일 선택, 덮어쓰기 확인, 실패하면 에러 문구 표시)

- [ ] **Step 1: 실패하는 테스트 작성**
  - `효과음 끄기 토글이 settings.sound를 false로 저장`
  - `프로필 추가 후 목록에 표시`
  - `잘못된 파일을 가져오면 '올바른 기록 파일이 아니에요' 표시, 데이터 불변`
  - `StatsPage: 기록이 없으면 '아직 기록이 없어요'`
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 구현한다
- [ ] **Step 4:** 실행 → PASS
- [ ] **Step 5:** 커밋 `feat: 기록·설정 화면, 기록 내보내기/가져오기`

### Task 10: 오목 규칙

**Files:**
- Create: `src/games/gomoku/rules.ts`
- Test: `src/games/gomoku/rules.test.ts`

**Interfaces:**
- Consumes: `TurnBasedRules`, `PlayerIndex`, `Outcome`
- Produces:

```ts
export const SIZE = 15;
export type Cell = PlayerIndex | null;
export interface GomokuState { board: Cell[]; /* 길이 225, index = row*15+col */ turn: PlayerIndex; last: number | null; moves: number; }
export type GomokuMove = number; // 칸 index
export const gomokuRules: TurnBasedRules<GomokuState, GomokuMove>;
export function winningLine(s: GomokuState): number[] | null; // 이긴 줄의 칸 index(5개 이상, 연속된 전체)
```

- 0 = 흑(핑크 돼지가 아니라 **검은 돼지**), 1 = 백(**핑크 돼지**). 흑이 먼저 둔다. 5개 **이상** 이으면 승리한다. 225칸이 다 차고 승부가 없으면 무승부다
- 승리 판정은 마지막 수(`last`)를 지나는 4방향만 검사한다

- [ ] **Step 1: 실패하는 테스트 작성** (헬퍼 `play(...moves)`로 상태를 만든다)
  - `가로 5개 승리`, `세로 5개 승리`, `↘ 대각선 승리`, `↙ 대각선 승리`(판 가장자리 포함: 칸 4, 18, 32, 46, 60)
  - `6개 이어도 승리, winningLine 길이 6`
  - `4개는 승리 아님`
  - `줄이 판 끝에서 다음 줄로 넘어가면 승리 아님`(칸 12, 13, 14, 15, 16 → null)
  - `이미 돌이 있는 칸은 isLegal false`
  - `승부 후 legalMoves는 빈 배열`
  - `225칸이 다 차면 무승부`(승부 없는 배치를 만드는 헬퍼로)
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 구현한다
- [ ] **Step 4:** 실행 → PASS
- [ ] **Step 5:** 커밋 `feat: 오목 규칙`

### Task 11: 오목 화면과 등록

**Files:**
- Create: `src/games/gomoku/Board.tsx`, `src/games/gomoku/Gomoku.tsx`, `src/games/gomoku/index.ts`, `src/games/gomoku/board.css`
- Test: `src/games/gomoku/Gomoku.test.tsx`

**Interfaces:**
- Consumes: `gomokuRules`, `winningLine`, `useTurnGame`, `TurnGameFrame`, `PigFace`, `useSound`, `useAppData`
- Produces: `export default` `GameDefinition` `{ id: 'gomoku', name: '오목', category: 'duo', playerCount: 2, order: 1, description: '돼지 다섯 마리를 한 줄로!' }`. `Gomoku.tsx`는 `useTurnGame({ gameId: 'gomoku', rules: gomokuRules, players, allowUndo: true })`를 호출한다

- 판: 나무색 바탕(`#F3D9A4`)에 15×15 격자선을 그린다. 돌은 교차점 위에 `PigFace`로 놓는다(흑은 black, 백은 pink). 마지막 수에는 작은 하트 표시를 단다. 이긴 줄의 돼지는 `expression="joy"`로 바꾼다
- 크기: 판의 한 변 = `min(화면 높이 - 상단바, 화면 너비 - 여백)`. 1366×768에서 스크롤이 생기지 않아야 한다
- 소리: 돌을 놓으면 `place`, 이기면 `win`(TurnGameFrame이 낸다)
- 규칙 설명(rulesHelp): "검은 돼지와 핑크 돼지가 번갈아 한 마리씩 놓아요.\n\n가로, 세로, 대각선으로 다섯 마리 이상을 먼저 한 줄로 세우면 이겨요.\n\n검은 돼지가 먼저 시작해요."
- 아이콘: 검은 돼지와 핑크 돼지 얼굴을 겹친 작은 SVG

- [ ] **Step 1: 실패하는 테스트 작성**
  - `빈 칸 클릭 시 검은 돼지가 놓이고 차례가 백으로`
  - `같은 칸 두 번 클릭해도 돌은 하나`
  - `다섯 줄 완성 시 결과 화면, 이후 판 클릭 무시`
  - `getGames()에 gomoku 포함`
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 구현한다. 칸은 `<button aria-label="7행 8열">`으로 만들어 키보드로도 접근할 수 있게 한다
- [ ] **Step 4:** 실행 → PASS
- [ ] **Step 5: 브라우저 확인:** `npm run dev`로 띄운다. 1366×768과 1920×1080에서 홈 → 오목 → 플레이어 선택 → 대국 → 승리 → 한 판 더 → 홈 흐름을 확인한다. 대국 중 새로고침했을 때 "이어서 하기"로 판이 복원되는지도 확인한다
- [ ] **Step 6:** 커밋 `feat: 오목 게임 화면`

### Task 12: PWA, 업데이트 안내, GitHub Pages 배포

**Files:**
- Create: `src/shell/UpdatePrompt.tsx`, `public/pig-icon.svg`, `.github/workflows/deploy.yml`, `CREDITS.md`, `README.md`
- Modify: `vite.config.ts`, `src/App.tsx`, `tsconfig.json`(`vite-plugin-pwa/react` 타입)
- Test: `src/shell/UpdatePrompt.test.tsx`

**Interfaces:**
- Consumes: `virtual:pwa-register/react`의 `useRegisterSW` (`needRefresh: [boolean, setter]`, `offlineReady`, `updateServiceWorker(reloadPage?: boolean)`)
- Produces: `UpdatePrompt` 컴포넌트(App 최상단에 렌더링)

- `vite.config.ts`: `VitePWA({ registerType: 'prompt', includeAssets: ['pig-icon.svg'], manifest: { name: '헤이소 미니게임', short_name: '헤이소', lang: 'ko', theme_color: '#F7A8C4', background_color: '#FFF6EC', display: 'standalone', icons: [...] } })`. 아이콘 PNG(192, 512, maskable)는 `@vite-pwa/assets-generator`로 `pig-icon.svg`에서 생성해 `public/`에 커밋한다
- UpdatePrompt: `needRefresh`이면 화면 아래 토스트에 마스코트와 "새 게임이 추가됐어요! 지금 새로고침할까요?", 버튼 "새로고침"(`updateServiceWorker(true)`)과 "나중에"를 띄운다. **자동으로 새로고침하지 않는다**
- `deploy.yml`: main에 push하면 실행한다. Node 26 → `npm ci` → `npm test` → `npm run build`(환경변수 `BASE_PATH: /${{ github.event.repository.name }}/`) → `actions/upload-pages-artifact` → `actions/deploy-pages`. 권한은 `pages: write`, `id-token: write`
- README: 집 PC에 설치하는 방법(주소 접속 → 주소창의 "앱 설치" 아이콘), 게임 추가 방법(폴더 + index.ts), 로컬 실행 명령

- [ ] **Step 1: 실패하는 테스트 작성** (`vi.mock('virtual:pwa-register/react')`)
  - `needRefresh=false면 아무것도 표시 안 함`
  - `needRefresh=true면 안내 표시, updateServiceWorker는 '새로고침' 클릭 전까지 호출되지 않음`
  - `'나중에' 클릭 시 안내 닫힘`
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 구현한다
- [ ] **Step 4:** `npm test`(PASS), `npm run build`(성공, `dist/sw.js`와 `dist/manifest.webmanifest` 생성)를 실행한다
- [ ] **Step 5: 오프라인 확인:** `npm run preview`로 연다. 브라우저 개발자 도구에서 오프라인으로 전환한 뒤 새로고침해도 홈과 오목이 동작하는지 확인한다. 네트워크 탭에 외부 도메인 요청이 0건인지도 확인한다
- [ ] **Step 6:** 커밋 `feat: PWA 설치·업데이트 안내와 GitHub Pages 배포`
- [ ] **Step 7: (사용자 작업)** GitHub에 저장소를 만들고 원격 저장소를 연결해 push한다. 저장소 Settings → Pages → Source를 "GitHub Actions"로 바꾼다. 배포 주소를 집 PC의 Edge/Chrome에서 열고 "앱 설치"를 누른다

### Task 13: 마무리 점검

- [ ] **Step 1:** `npm test` 전체를 PASS하고, `npm run build`의 경고가 0건이어야 한다
- [ ] **Step 2:** 스펙 대조 체크리스트(이 계획 범위): 홈, 프로필 여러 명, 같은 사람 중복 선택 방지, 오목(돼지 돌, 5개 이상, 승리 줄 웃음, 마지막 수 표시), 되돌리기, 기권(패배 기록), 새 판(기록 안 함), 판 저장·복원, 기록 화면, 설정(소리, 볼륨, 도움 표시, 프로필, 내보내기·가져오기), 돼지 효과음, 업데이트 안내(자동 새로고침 없음), 오프라인 동작
- [ ] **Step 3:** 커밋하고, 계획 2(리버시) 작성을 요청한다
