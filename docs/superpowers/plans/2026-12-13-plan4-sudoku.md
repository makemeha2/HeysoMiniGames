# 계획 4: 스도쿠 + 1인 퍼즐 틀 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 처음 스도쿠를 하는 아이를 위해 5단계(4×4 연습 ~ 9×9 어려움) 스도쿠를 "혼자서" 구역에 추가한다. 이유를 말해 주는 힌트를 넣는다. 그 바탕이 되는 1인 퍼즐 공통 틀과 데이터 v2(저장 묶음, 퍼즐 기록, 변환 단계), 게임 옵션을 셸에 만든다.

**Architecture:** 데이터는 `DATA_VERSION` 2로 올린다. 읽을 때 v1→v2 변환을 거친 뒤 검사한다. 저장은 `kind`로 나눈 묶음이다. 1인 퍼즐은 `PuzzleRules<P, S, A>` 순수 함수로 쓰고, 세션(되돌리기·힌트 표시·타이머·저장·기록)은 `usePuzzleGame` 훅이, 화면 틀은 `PuzzleFrame`이 맡는다. 스도쿠 퍼즐은 개발 때 생성 스크립트로 만든 JSON 묶음에서 꺼내 섞는다. 같은 사람처럼 푸는 풀이기가 묶음 검사와 앱 안 힌트에 함께 쓰인다.

**Tech Stack:** Node 26(fnm), Vite, React 19, TypeScript 7, Vitest + @testing-library/react + jsdom. 새 의존성은 없다.

**Spec:** `docs/superpowers/specs/2026-12-13-sudoku-design.md` (상위: `docs/superpowers/specs/2026-12-13-heyso-minigames-design.md`)

## Global Constraints

- 모든 화면 문구는 한글로, 고학년 눈높이로 쓴다. 완전 오프라인, 서버·분석 도구 없음, 새 npm 의존성 없음
- 명령 실행 전 Node 활성화(PowerShell): `fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression; fnm use 26`
- **건드리지 않는 파일:** `index.html`, `src/shell/HomePage.tsx`의 제목, `vite.config.ts`의 manifest 이름. 사용자가 커밋하지 않은 제목 변경이 있다. 그래서 `src/App.test.tsx > 앱 제목이 보인다` 1개는 이 계획을 시작할 때부터 실패한다. 이 테스트는 고치지 말고, 이 실패 하나만 "예상된 실패"로 본다. 시작 시점에 `npx tsc -b`, `npm run lint`(경고 1개, 오류 0), `npm run build`(precache 1914 KiB)는 모두 통과한다
- **커밋 규칙:** 각 Task의 커밋 단계에서는 `git status`로 그 Task에서 바꾼 파일을 모두 확인하고 그 파일들을 `git add`한다. Files 목록에 없더라도 기존 테스트가 새 타입 때문에 바뀌었으면 함께 넣는다. `index.html`, `src/shell/HomePage.tsx`, `vite.config.ts`, `.claude/`는 절대 넣지 않는다. `git add -A`와 `git add .`는 쓰지 않는다
- 브랜치: `feat/plan4-sudoku` (설계 문서 커밋이 이미 있다)
- 난이도 id와 이름(정확히 이 문구): `p4` "4×4 연습", `p6` "6×6 연습", `easy` "9×9 쉬움", `medium` "9×9 보통", `hard` "9×9 어려움". 기본 선택은 `p4`
- 상자 모양: 4×4는 2행×2열, 6×6은 2행×3열, 9×9는 3행×3열
- 연습 판(`p4`, `p6`)은 푼 수만 센다. 9×9는 힌트 없이 푼 판만 최고 기록 후보가 된다
- 새 설정: `showTimer`(기본 `true`, 화면 이름 "시간 보이기"), `showMistakes`(기본 `true`, 화면 이름 "실수 표시"). 같은 숫자 강조와 줄·상자 칠하기는 기존 `showHints`("도움 표시")를 따른다. 힌트 버튼은 늘 보인다
- 실수 횟수 제한, 시간 제한, 감점은 만들지 않는다
- `src/games/sudoku/`의 순수 로직 파일(`geometry.ts`, `solver.ts`, `shuffle.ts`, `levels.ts`)은 서로를 **`.ts` 확장자를 붙여** import한다(예: `import { getGeometry } from './geometry.ts'`). React, Vite 전용 기능(`import.meta.glob` 등), JSON import를 쓰지 않는다. 생성 스크립트를 `node`로 바로 실행하기 위해서다(`tsconfig.app.json`에 `allowImportingTsExtensions`와 `erasableSyntaxOnly`가 이미 켜져 있다)
- 마스코트 이름은 `src/art/mascotName.ts`의 상수를 쓴다. 표정은 `'normal' | 'joy' | 'surprised' | 'thinking' | 'sleepy'`
- 화면 크기: 1366×768에서 스크롤 없이 9×9 판, 숫자판, 상단바가 모두 보여야 한다

## Review Focus

1. **업데이트 직후의 가족 데이터:** v1 데이터(프로필, 오목 전적, 진행 중인 오목 판)와 v1으로 내보낸 기록 파일이 v2로 그대로 넘어와야 한다. 하나도 잃지 않는다 → Task 1 테스트
2. **저장 하나만 깨진 경우:** `saves` 안의 한 항목이 모르는 `kind`이거나 모양이 틀리면, 그 항목만 버리고 프로필·전적·다른 저장은 남긴다(지금은 전체가 초기화된다) → Task 1 테스트
3. **꽉 찼지만 틀린 판:** 빈칸이 없는데 겹치는 숫자가 있으면 다 푼 것으로 치지 않는다. 결과 화면도 띄우지 않는다. 마스코트가 "다 채웠는데 어딘가 숫자가 겹쳐! 힌트로 찾아볼까?"라고 말한다. 실수 표시를 꺼도 같다 → Task 8, Task 9 테스트
4. **틀린 숫자가 있는 판에서 힌트:** 틀린 칸을 짚기만 하고 채우지 않는다. 그래도 "힌트 사용"으로 친다 → Task 8, Task 4 테스트
5. **창이 가려졌다가 다시 열림, 새로고침, 다 푼 뒤 나가기:** 창이 가려진 동안 시간은 멈춘다. 새로고침하면 경과 시간, 힌트 사용 여부, 판이 그대로 이어진다. 다 푼 판은 StrictMode에서도 기록이 한 번만 남는다. 다 푼 뒤 홈이나 "다른 난이도"로 나가도 언마운트나 `visibilitychange` 때의 저장이 끝난 판을 되살리지 않는다. 다음에 들어와도 "이어서 하기"가 뜨지 않는다 → Task 4 테스트

---

### Task 1: 데이터 v2 — 변환 단계, 저장 묶음, 퍼즐 기록, 새 설정

**Files:**
- Modify: `src/core/storage.ts`, `src/core/useTurnGame.ts`(저장 쓰기/비교), `src/core/profiles.ts`(`removeProfile`의 저장 필터만), `src/shell/GamePage.tsx`(이어서 하기에서 `kind === 'turn'`만 보기)
- Test: `src/core/storage.test.ts`(기존 기대값 갱신 + 새 테스트). 저장 모양이나 `version: 1`을 직접 쓰는 기존 테스트도 새 타입에 맞게 고친다: `src/core/profiles.test.ts`, `src/core/useTurnGame.test.tsx`(저장된 값에 `kind: 'turn'`), `src/shell/GamePage.test.tsx`, `src/core/sound.test.ts`, `src/shell/ErrorBoundary.test.tsx`(`Settings`에 새 키). `version: 1`로 심는 테스트는 그대로 두어도 변환 덕분에 통과해야 하며, 그것 자체가 변환 테스트 역할을 한다

**Interfaces:**
- Produces (모두 `src/core/storage.ts`):
  - `DATA_VERSION = 2`
  - `interface Settings { sound: boolean; volume: number; showHints: boolean; showTimer: boolean; showMistakes: boolean }`
  - `interface SavedTurnGame { kind: 'turn'; playerIds: [string, string]; history: unknown[]; resignedBy: 0 | 1 | null }`
  - `interface SavedPuzzleGame { kind: 'puzzle'; profileId: string; options: Record<string, string>; puzzle: unknown; history: unknown[]; elapsedMs: number; hintUsed: boolean }`
  - `type SavedGame = SavedTurnGame | SavedPuzzleGame`
  - `interface PuzzleRecord { solved: number; bestMs: number | null }`
  - `interface AppData { version: 2; profiles; stats; puzzleStats: Record<string, Record<string, Record<string, PuzzleRecord>>>; settings: Settings; saves: Record<string, SavedGame> }` (`puzzleStats[gameId][profileId][recordKey]`)
  - `withoutSave(d: AppData, gameId: string): AppData` (`useTurnGame.ts`에 있던 것을 옮긴다)
  - `migrate(value: unknown): unknown`: `version`이 `DATA_VERSION`보다 작으면 v→v+1 함수를 차례로 적용한다. 변환표는 `const MIGRATIONS: Record<number, (v: Record<string, unknown>) => Record<string, unknown>>`이다. 키는 "이 버전에서 다음 버전으로"를 뜻한다
  - `parseData`, `loadData`, `importData`는 `validate(migrate(json))` 순서를 따른다

- [ ] **Step 1: 실패하는 테스트 작성** (`storage.test.ts`)

```ts
const v1 = {
  version: 1,
  profiles: [{ id: 'a', name: '엄마', color: '#E5779F' }, { id: 'b', name: '아이', color: '#7FB8D8' }],
  stats: { gomoku: { a: { win: 2, loss: 1, draw: 0 } } },
  settings: { sound: false, volume: 0.3, showHints: false },
  saves: { gomoku: { playerIds: ['a', 'b'], history: [[0]], resignedBy: null } },
};

it('v1 데이터를 v2로 바꿔도 프로필·전적·저장이 그대로다', () => {
  const r = parseData(JSON.stringify(v1));
  expect(r.wasInvalid).toBe(false);
  expect(r.data.version).toBe(2);
  expect(r.data.profiles.map((p) => p.name)).toEqual(['엄마', '아이']);
  expect(r.data.stats).toEqual(v1.stats);
  expect(r.data.puzzleStats).toEqual({});
  expect(r.data.saves.gomoku).toEqual({ kind: 'turn', playerIds: ['a', 'b'], history: [[0]], resignedBy: null });
  expect(r.data.settings).toEqual({ sound: false, volume: 0.3, showHints: false, showTimer: true, showMistakes: true });
});

it('v1으로 내보낸 기록 파일도 가져올 수 있다', () => {
  const d = importData(JSON.stringify(v1, null, 2));
  expect(d.stats.gomoku.a.win).toBe(2);
  expect(d.saves.gomoku.kind).toBe('turn');
});

it('저장 하나가 깨져도 그 저장만 버린다', () => {
  const v2 = { ...parseData(JSON.stringify(v1)).data };
  const raw = { ...v2, saves: { ...v2.saves, sudoku: { kind: 'mystery' }, memory: { kind: 'puzzle', profileId: 3 } } };
  const r = parseData(JSON.stringify(raw));
  expect(r.wasInvalid).toBe(false);
  expect(Object.keys(r.data.saves)).toEqual(['gomoku']);
  expect(r.data.profiles).toHaveLength(2);
});

it('퍼즐 저장과 퍼즐 기록이 저장 후 다시 읽어도 같다', () => {
  const d = defaultData();
  d.puzzleStats = { sudoku: { [d.profiles[0].id]: { easy: { solved: 3, bestMs: 61000 }, p4: { solved: 2, bestMs: null } } } };
  d.saves.sudoku = { kind: 'puzzle', profileId: d.profiles[0].id, options: { level: 'easy' }, puzzle: { x: 1 }, history: [{}], elapsedMs: 5000, hintUsed: true };
  expect(parseData(exportData(d)).data).toEqual(d);
});

it('v2 데이터를 쓴 뒤 v1 데이터를 다시 읽어도 프로필과 전적이 남는다', () => {
  saveData(parseData(JSON.stringify(v1)).data);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(v1)); // 옛 창이 덮어쓴 경우
  expect(loadData().stats).toEqual(v1.stats);
});
```

  기존 테스트의 `settings` 기대값 `{ sound: true, volume: 0.7, showHints: true }`는 `showTimer: true, showMistakes: true`를 더한 값으로 바꾼다. "모르는 버전(99)은 wasInvalid" 테스트는 그대로 통과해야 한다. `puzzleStats`의 값이 숫자가 아니거나 `bestMs`가 `null`도 숫자도 아니면 전체가 올바르지 않은 데이터로 본다(`stats`와 같은 엄격함). 이 경우도 테스트한다.
- [ ] **Step 2:** `npx vitest run src/core/storage.test.ts` → 새 테스트 FAIL
- [ ] **Step 3: 구현** — `storage.ts`의 타입과 `defaultData`(`puzzleStats: {}`)를 바꾼다. `parseSettings`에 새 키 두 개를 기본값과 함께 넣는다. v1→v2 변환은 v1 저장마다 `kind: 'turn'`을 붙이고 `puzzleStats: {}`를 넣는다. `validate`는 저장 항목을 하나씩 검사해서 올바르지 않은 항목만 뺀다(`isSavedTurnGame`, `isSavedPuzzleGame`). 퍼즐 저장의 `elapsedMs`는 0 이상 유한수, `options` 값은 모두 문자열이어야 한다
- [ ] **Step 4: 호출하는 곳 고치기** — `useTurnGame.ts`: `isPairSave`가 `save.kind === 'turn'`도 확인하게 하고, 저장할 때 `kind: 'turn'`을 넣는다. `withoutSave`는 storage에서 import한다. `profiles.ts` `removeProfile`: 턴 저장은 `playerIds.includes(id)`로, 퍼즐 저장은 `profileId === id`로 지운다(퍼즐 기록 정리는 Task 2). `GamePage.tsx`: `save?.kind === 'turn'`일 때만 지금의 이어서 하기를 보여 준다
- [ ] **Step 5:** `npx vitest run` → `App.test.tsx`의 예상된 실패 1개 말고는 모두 PASS. `npx tsc -b` 오류 없음
- [ ] **Step 6: 커밋** — Global Constraints의 커밋 규칙대로 바꾼 파일을 넣고 `git commit -m "feat: 데이터 v2 — 변환 단계, 저장 묶음, 퍼즐 기록, 새 설정"`

---

### Task 2: 퍼즐 기록과 프로필 정리

**Files:**
- Modify: `src/core/profiles.ts`
- Test: `src/core/profiles.test.ts`

**Interfaces:**
- Consumes: Task 1의 `AppData`, `PuzzleRecord`, `SavedPuzzleGame`
- Produces: `recordPuzzleSolve(d: AppData, gameId: string, profileId: string, recordKey: string, run: { elapsedMs: number; bestEligible: boolean }): AppData`, `bestBefore(d: AppData, gameId: string, profileId: string, recordKey: string): number | null`

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
it('푼 수를 올리고, 자격이 있을 때만 더 빠른 시간을 최고 기록으로 둔다', () => {
  let d = defaultData();
  const id = d.profiles[0].id;
  d = recordPuzzleSolve(d, 'sudoku', id, 'easy', { elapsedMs: 90000, bestEligible: true });
  d = recordPuzzleSolve(d, 'sudoku', id, 'easy', { elapsedMs: 80000, bestEligible: false }); // 힌트 사용
  d = recordPuzzleSolve(d, 'sudoku', id, 'easy', { elapsedMs: 95000, bestEligible: true });
  expect(d.puzzleStats.sudoku[id].easy).toEqual({ solved: 3, bestMs: 90000 });
  expect(bestBefore(d, 'sudoku', id, 'easy')).toBe(90000);
  expect(bestBefore(d, 'sudoku', id, 'hard')).toBeNull();
});

it('연습 판처럼 자격이 없으면 bestMs는 null로 남는다', () => {
  let d = defaultData();
  const id = d.profiles[0].id;
  d = recordPuzzleSolve(d, 'sudoku', id, 'p4', { elapsedMs: 20000, bestEligible: false });
  expect(d.puzzleStats.sudoku[id].p4).toEqual({ solved: 1, bestMs: null });
});

it('프로필을 지우면 그 사람의 퍼즐 저장과 퍼즐 기록도 지운다', () => {
  // 프로필 3명, 지울 사람의 sudoku 퍼즐 저장과 puzzleStats 준비 → removeProfile 후
  // saves.sudoku 없음, puzzleStats.sudoku[지운 id] 없음, 남은 사람 기록은 그대로
});
```

- [ ] **Step 2:** `npx vitest run src/core/profiles.test.ts` → FAIL
- [ ] **Step 3:** 두 함수를 구현하고, `removeProfile`이 `puzzleStats[*][id]`도 지우게 한다. 불변으로 새 객체를 돌려준다
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** — `feat: 퍼즐 기록(푼 수, 최고 기록)과 프로필 삭제 정리`

---

### Task 3: 게임 옵션, 다시 고르기, 규칙 그림, 퍼즐 이어서 하기

**Files:**
- Modify: `src/core/types.ts`, `src/shell/GamePage.tsx`, `src/shell/RulesDialog.tsx`, `src/shell/TurnGameFrame.tsx`(`RulesDialog`에 그림 넘기기만), `src/games/gomoku/Gomoku.tsx`(새 `GameProps`에 맞추기만), `src/shell/Pages.css`
- Create: `src/shell/OptionPicker.tsx`
- Test: `src/shell/GamePage.test.tsx`, `src/shell/OptionPicker.test.tsx`. `GameProps`를 만드는 기존 테스트(`src/games/gomoku/Gomoku.test.tsx` 등)에도 `options: {}`와 `onSetup`을 넣는다

**Interfaces:**
- Produces (`types.ts`):
  - `interface OptionSpec { id: string; label: string; choices: { value: string; label: string }[]; default: string }`
  - `GameDefinition`에 `options?: OptionSpec[]`, `RulesPicture?: ComponentType` 추가
  - `interface GameProps { players: Profile[]; options: Record<string, string>; onExit: () => void; onSetup: () => void }`. `onSetup`은 **같은 플레이어로 옵션 고르기 단계**로 돌아간다(결과 화면의 "다른 난이도"용). 옵션이 없는 게임이면 플레이어 고르기로 돌아간다
  - `optionLabel(def: GameDefinition, options: Record<string, string>): string`: 고른 값의 `label`을 " · "로 잇는다(예: "9×9 쉬움")
- Produces (`OptionPicker.tsx`): `OptionPicker({ options: OptionSpec[], onStart: (values: Record<string, string>) => void, onBack: () => void })`. 선택지마다 큰 버튼(`aria-pressed`)을 두고, 처음에는 `default`가 골라져 있다. "시작" 버튼과 "뒤로" 버튼이 있다
- `RulesDialog`에 `picture?: ReactNode` prop을 추가한다. 글 아래, 단축키 줄 위에 그린다

- [ ] **Step 1: 실패하는 테스트 작성** (`GamePage.test.tsx`에서 등록부 mock에 `options`가 있는 solo 게임 `puz`를 추가한다. 이 게임의 컴포넌트는 `options.level`과 플레이어 이름을 글자로 보여 준다)

```tsx
it('혼자 게임은 한 명을 고르고 난이도를 고른 뒤 시작한다', async () => {
  // 프로필 '아이' 고르기 → '시작' → OptionPicker에서 '보통' → '시작'
  expect(await screen.findByText('판: 아이 · medium')).toBeInTheDocument();
});

it('퍼즐 저장이 있으면 이름과 난이도로 이어서 하기를 보여 주고, 저장된 옵션으로 연다', async () => {
  // seed: saves.puz = { kind: 'puzzle', profileId: 'b', options: { level: 'hard' }, ... }
  expect(screen.getByText('지난번 판이 남아 있어요: 아이 · 어려움')).toBeInTheDocument();
  // '이어서 하기' → '판: 아이 · hard'
});

it('퍼즐 게임을 새로 시작하면 이전 퍼즐 저장을 지운다', async () => {
  // 위 seed에서 프로필 고르기 → 옵션 → 시작 → localStorage의 saves.puz 없음
});

it('onSetup을 부르면 같은 플레이어로 옵션 고르기로 돌아간다', async () => { /* 컴포넌트의 '다시 고르기' 버튼 → 난이도 선택지가 보이고, 다시 시작하면 '판: 아이 · …' */ });
```

  `OptionPicker.test.tsx`: 기본 선택이 `aria-pressed="true"`인지, 다른 선택지를 누르고 "시작"을 누르면 `onStart({ level: 'medium' })`가 불리는지 확인한다.
- [ ] **Step 2:** `npx vitest run src/shell` → FAIL
- [ ] **Step 3: 구현** — `GamePage`의 상태를 `{ step: 'pick' } | { step: 'options'; players } | { step: 'play'; players; options }`로 바꾼다. 옵션이 없는 게임은 `options: {}`로 바로 `play`로 간다. 피커나 옵션 고르기로 새로 시작할 때 이 게임의 저장이 `kind === 'puzzle'`이면 `update((d) => withoutSave(d, gameId))`를 부른다. 턴 저장은 지금처럼 둔다. 퍼즐 이어서 하기는 프로필이 아직 있을 때만 보여 준다. 컴포넌트 `key`는 플레이어 id들과 옵션 값으로 만든다. `TurnGameFrame`은 `def.RulesPicture`가 있으면 `<def.RulesPicture />`를 `picture`로 넘긴다(`def` prop 타입에 `RulesPicture`를 더한다)
- [ ] **Step 4:** `npx vitest run` → 예상된 실패 1개 말고 PASS, `npx tsc -b` 통과
- [ ] **Step 5: 커밋** — `feat: 게임 옵션 고르기, 퍼즐 이어서 하기, 규칙 그림 자리`

---

### Task 4: 1인 퍼즐 세션 (`PuzzleRules`, `puzzleSession`, `usePuzzleGame`)

**Files:**
- Modify: `src/core/types.ts`
- Create: `src/core/puzzleSession.ts`, `src/core/usePuzzleGame.ts`, `src/core/time.ts`
- Test: `src/core/puzzleSession.test.ts`, `src/core/usePuzzleGame.test.tsx`, `src/core/time.test.ts`

**Interfaces:**
- Consumes: Task 1 `SavedPuzzleGame`, `withoutSave`; Task 2 `recordPuzzleSolve`, `bestBefore`
- Produces:
  - `types.ts`:
    ```ts
    interface PuzzleRules<P, S, A> {
      create(options: Record<string, string>, random: () => number): P;
      start(p: P): S;
      apply(p: P, s: S, a: A): S; // 바뀌지 않으면 같은 객체
      isSolved(p: P, s: S): boolean;
      isValidPuzzle(v: unknown): v is P;
      isValidState(p: P, v: unknown): v is S;
    }
    ```
  - `puzzleSession.ts`: `interface PuzzleSession<P, S> { puzzle: P; history: S[]; hintUsed: boolean; recorded: boolean }`, `type PuzzleAction<P, A> = { type: 'act'; action: A; viaHint?: boolean } | { type: 'markHint' } | { type: 'undo' } | { type: 'newGame'; puzzle: P } | { type: 'markRecorded' }`, `puzzleReducer<P, S, A>(rules): (s, a) => PuzzleSession<P, S>`. 무시하는 행동은 같은 객체를 돌려준다: 다 푼 판에서의 `act`·`undo`·`markHint`, 기록이 하나뿐일 때의 `undo`, 상태가 바뀌지 않는 `act`(단 `viaHint`면 `hintUsed`는 켠다). `undo`해도 `hintUsed`는 그대로다
  - `time.ts`: `formatElapsed(ms: number): string` → `0:05`, `3:12`, `1:02:03`(초 단위 버림)
  - `usePuzzleGame.ts`:
    ```ts
    interface PuzzleGame<P, S, A> {
      puzzle: P; state: S; solved: boolean; canUndo: boolean; hintUsed: boolean;
      elapsedMs: number; paused: boolean;
      result: { elapsedMs: number; isNewBest: boolean; bestMs: number | null; bestEligible: boolean } | null;
      act(a: A, opts?: { viaHint?: boolean }): boolean;
      markHint(): void; undo(): void; newGame(): void; pause(): void; resume(): void;
    }
    function usePuzzleGame<P, S, A>(args: {
      gameId: string; rules: PuzzleRules<P, S, A>; profile: Profile;
      options: Record<string, string>; recordKey: string; bestTime: boolean;
      random?: () => number; // 기본 Math.random
    }): PuzzleGame<P, S, A>
    ```

- [ ] **Step 1: 실패하는 테스트 작성** — 테스트용 가짜 규칙은 "숫자 세 칸을 1로 채우면 다 풂"이다(`P = { n: number }`, `S = number[]`, `A = number`)

```ts
// puzzleSession.test.ts
it('viaHint 행동과 markHint는 hintUsed를 켜고, undo해도 남는다', ...);
it('다 푼 판에서는 act/undo/markHint를 무시한다(같은 객체)', ...);
it('newGame은 받은 퍼즐로 처음부터, hintUsed와 recorded를 끈다', ...);

// usePuzzleGame.test.tsx (vi.useFakeTimers, AppDataProvider로 감싼 renderHook)
it('시간은 1초마다 늘고, pause 동안과 document.hidden 동안은 멈춘다', ...);
it('다 풀면 recordPuzzleSolve를 한 번만 부르고 result.isNewBest를 알려 준다 (StrictMode)', ...);
it('힌트를 쓴 판은 solved만 오르고 bestMs는 그대로다', ...);
it('bestTime: false면 result.bestEligible이 false이고 bestMs는 null로 남는다', ...);
it('행동마다 SavedPuzzleGame을 저장하고, 다시 마운트하면 판·elapsedMs·hintUsed가 이어진다', ...);
it('같은 프로필의 저장이 아니거나 isValidPuzzle/isValidState를 통과하지 못하면 새 판을 만들고 저장을 지운다', ...);
it('다 푼 판은 저장을 지운다', ...);
it('다 푼 뒤 visibilitychange(hidden)와 언마운트가 일어나도 saves[gameId]는 undefined로 남는다', ...);
```

- [ ] **Step 2:** `npx vitest run src/core` → FAIL
- [ ] **Step 3: 구현** — `useTurnGame`과 같은 짜임으로 만든다(규칙은 ref로 읽기, `latest` ref로 `act`의 결과를 바로 돌려주기, `recordedFor` ref로 기록 한 번만). 시간 재기: 돌고 있는 동안(`!solved && !paused && !document.hidden`) 1초 `setInterval`이 `Date.now()` 차이를 더한다. `visibilitychange`를 듣는다. 저장은 세션이 바뀔 때와 `pause`, `visibilitychange`(hidden), 언마운트 때 `elapsedMs`와 함께 쓴다. 매초 쓰지는 않는다. **모든 저장 경로는 다 푼 세션이면 쓰지 않는다**(최신 세션을 ref로 읽어 확인한다). 다 풀면 `bestBefore`로 이전 최고를 읽고, `recordPuzzleSolve(d, gameId, profile.id, recordKey, { elapsedMs, bestEligible: bestTime && !hintUsed })`를 부른다. 그 값으로 `result`를 만든다
- [ ] **Step 4:** `npx vitest run src/core` → PASS
- [ ] **Step 5: 커밋** — `feat: 1인 퍼즐 세션(되돌리기, 힌트 표시, 타이머, 저장, 기록)`

---

### Task 5: 퍼즐 화면 틀 (`PuzzleFrame`)

**Files:**
- Create: `src/shell/PuzzleFrame.tsx`, `src/shell/PuzzleFrame.css`, `src/shell/PuzzleResult.tsx`
- Modify: `src/shell/FrameIcon.tsx`(아이콘 `pause`, `play`, `bulb`(힌트), `pencil`(메모), `clock` 추가), `src/shell/TurnGameFrame.tsx`(`ConfirmDialog`를 export만 한다)
- Test: `src/shell/PuzzleFrame.test.tsx`

**Interfaces:**
- Consumes: Task 4 `PuzzleGame`, `formatElapsed`; Task 3 `RulesDialog`의 `picture`; 기존 `useHotkeys`, `useSound`, `useAppData`
- Produces:
  ```ts
  function PuzzleFrame(props: {
    def: Pick<GameDefinition, 'name' | 'rulesHelp' | 'RulesPicture'>;
    subtitle: string;                  // '6×6 연습 · 하연'
    game: PuzzleGame<unknown, unknown, unknown>;
    tools?: ReactNode;                 // 게임 전용 버튼(힌트, 메모). 되돌리기 오른쪽에 둔다
    side?: ReactNode;                  // 판 옆(마스코트 말풍선)
    below?: ReactNode;                 // 판 아래(숫자판)
    hotkeys?: Record<string, () => void>; // 게임 전용 단축키. 창이 열렸거나 일시정지 중이면 끈다
    onExit: () => void;
    onSetup: () => void;               // 결과 화면 '다른 난이도'
    children: ReactNode;               // 판
  }): JSX.Element
  ```
- 상단바 순서: 제목과 `subtitle`, 시간(`settings.showTimer`일 때만, `aria-label="걸린 시간"`), 되돌리기, `tools`, 일시정지, 새 판, 규칙, 홈. 일시정지 중에는 판 자리를 "쉬는 중이에요" 덮개와 "계속하기" 버튼으로 가린다. 덮개가 떠 있는 동안 `below`(숫자판)도 끈다. 새 판은 다 푼 판이면 바로 시작하고, 아니면 "새 판을 시작할까요? 지금 판은 기록되지 않아요."를 확인한다. 이 확인 창은 `TurnGameFrame`의 `ConfirmDialog`를 export해서 같이 쓴다
- `PuzzleResult`는 다 풀고 1초 뒤에 뜬다. 내용: `Mascot`(joy, "다 풀었어요!"), "걸린 시간 3:12". `isNewBest`면 "새 최고 기록!"을 보여 준다. 9×9인데 힌트를 썼으면 "힌트를 써서 최고 기록에는 들어가지 않아요"를 보여 준다(`bestTime`이 있고 `hintUsed`일 때). 버튼은 "한 판 더"(newGame), "다른 난이도"(onSetup), "홈으로"(onExit)다. 다 푸는 순간 `win` 소리를 낸다
- 공통 단축키: `ctrl+z`, `escape`, `f1`(TurnGameFrame과 같다). `RulesDialog`의 단축키 줄은 그대로 둔다. 스도쿠 키는 `rulesHelp` 글에 적는다

- [ ] **Step 1: 실패하는 테스트 작성** — 가짜 `PuzzleGame` 객체를 넘겨서 확인한다: `showTimer: false`면 시간이 없다. 일시정지를 누르면 `game.pause`가 불리고, `paused: true`면 "쉬는 중이에요"와 "계속하기"(→ `resume`)가 보이며 `below`가 사라진다. 다 풀지 않은 판의 새 판은 확인 창을 거친다. `result`가 있으면 1초 뒤 "새 최고 기록!"과 세 버튼이 보이고 "다른 난이도"가 `onSetup`을 부른다. 일시정지 중에는 `hotkeys`의 키가 실행되지 않는다
- [ ] **Step 2:** `npx vitest run src/shell/PuzzleFrame.test.tsx` → FAIL
- [ ] **Step 3:** 구현한다. 모양은 `TurnGameFrame.css`의 상단바·버튼 클래스(`frame-bar`, `frame-btn`)를 다시 쓰고, 판·옆·아래 배치만 `PuzzleFrame.css`에 둔다
- [ ] **Step 4:** 같은 명령 → PASS, `npx tsc -b` 통과
- [ ] **Step 5: 커밋** — `feat: 1인 퍼즐 화면 틀(시간, 일시정지, 결과 화면)`

---

### Task 6: 스도쿠 판 구조와 풀이기

**Files:**
- Create: `src/games/sudoku/geometry.ts`, `src/games/sudoku/solver.ts`
- Test: `src/games/sudoku/solver.test.ts`

**Interfaces:**
- Produces:
  - `geometry.ts`: `type Size = 4 | 6 | 9`, `interface Geometry { size: Size; boxRows: number; boxCols: number; units: number[][]; unitKinds: ('row' | 'col' | 'box')[]; unitsOf: number[][]; peers: number[][] }`, `getGeometry(size: Size): Geometry`(크기마다 한 번만 만들어 둔다). `units`의 순서는 가로줄 0..n-1, 세로줄 0..n-1, 상자 0..n-1(왼쪽 위부터 가로로)이다. 판은 `Grid = number[]`(길이 n², 0은 빈칸)이고 칸 번호는 `row * n + col`이다. `parseGrid(s: string): Grid`, `gridToString(g: Grid): string`
  - `solver.ts`:
    - `countSolutions(g: Grid, geo: Geometry, limit = 2): number`(비트마스크 + 후보가 가장 적은 칸부터 백트래킹)
    - `type Technique = 'lastInUnit' | 'hiddenSingle' | 'nakedSingle' | 'pointing' | 'claiming' | 'nakedPair' | 'hiddenPair' | 'nakedTriple' | 'hiddenTriple' | 'xWing'`
    - `type Tier = 'basic' | 'medium' | 'hard'`. 기본: `lastInUnit`, `hiddenSingle`, `nakedSingle`. 중간: `pointing`, `claiming`, `nakedPair`, `hiddenPair`. 고급: 나머지
    - `grade(g: Grid, geo: Geometry): Tier | null`: 쉬운 기술부터 적용한다(진전이 생기면 다시 처음 기술부터). 끝까지 풀리면 가장 어려웠던 단계를 돌려주고, 막히면 `null`을 돌려준다
    - `interface SingleStep { cell: number; digit: number; technique: 'lastInUnit' | 'hiddenSingle' | 'nakedSingle'; unit: number /* units의 번호. nakedSingle이면 그 칸의 가로줄 */ }`
    - `findSingle(g: Grid, geo: Geometry): SingleStep | null`: 판의 숫자만으로 후보를 계산한다. 찾는 순서는 `lastInUnit`(빈칸이 하나 남은 줄) → `hiddenSingle` → `nakedSingle`이다. 같은 기술 안에서는 칸 번호가 작은 것부터 찾는다

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
it('6×6 상자는 2행×3열이다', () => {
  const geo = getGeometry(6);
  expect(geo.units[12]).toEqual([0, 1, 2, 6, 7, 8]); // 첫 상자
  expect(geo.peers[0]).toHaveLength(5 + 5 + 2);
});
it('countSolutions: 알려진 퍼즐은 1, 숫자를 하나 지워 해가 여럿이면 2, 모순이면 0', ...);
it('grade: 기본 기술만 필요한 9×9 퍼즐은 basic', ...);
it('grade: pointing이 꼭 필요한 퍼즐은 medium', ...);   // 테스트용 고정 퍼즐 문자열을 둔다
it('grade: X-wing이 꼭 필요한 퍼즐은 hard', ...);
it('grade: 추측 없이는 막히는 퍼즐은 null', ...);
it('findSingle: 빈칸 하나 남은 가로줄을 먼저 찾고 unit은 그 가로줄', ...);
it('findSingle: 상자 안에서 7이 갈 곳이 한 칸뿐이면 hiddenSingle과 그 상자 번호', ...);
```

  각 기술 테스트 퍼즐은 "앞 단계 기술로는 막히고, 그 기술을 더하면 풀린다"는 조건을 테스트 안에서 함께 확인한다(퍼즐 문자열이 잘못 골라졌을 때 바로 드러나게).
- [ ] **Step 2:** `npx vitest run src/games/sudoku/solver.test.ts` → FAIL
- [ ] **Step 3:** 구현한다(Global Constraints의 `.ts` import 규칙을 지킨다)
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** — `feat: 스도쿠 판 구조와 사람처럼 푸는 풀이기`

---

### Task 7: 난이도 설정, 섞기, 퍼즐 묶음과 생성 스크립트

**Files:**
- Create: `src/games/sudoku/levels.ts`, `src/games/sudoku/shuffle.ts`, `scripts/generate-sudoku.ts`, `src/games/sudoku/puzzles.json`(생성 결과, 커밋)
- Modify: `package.json`(스크립트 `"gen:sudoku": "node scripts/generate-sudoku.ts"`)
- Test: `src/games/sudoku/shuffle.test.ts`, `src/games/sudoku/puzzles.test.ts`

**Interfaces:**
- Consumes: Task 6 전부
- Produces:
  - `levels.ts`: `type Level = 'p4' | 'p6' | 'easy' | 'medium' | 'hard'`, `LEVELS: Record<Level, { label: string; size: Size; tier: Tier; bestTime: boolean; givens: [min: number, max: number] }>`, `LEVEL_ORDER: Level[]`, `isLevel(v: unknown): v is Level`
    - 값: `p4` 4×4 basic false [6, 8], `p6` 6×6 basic false [12, 16], `easy` 9 basic true [36, 40], `medium` 9 medium true [27, 32], `hard` 9 hard true [22, 28]. 라벨은 Global Constraints 문구를 쓴다. `hard`를 범위 안에서 충분히 만들지 못하면 하한을 낮춰도 된다. 그 경우 커밋 메시지에 적는다
  - `shuffle.ts`: `interface RawPuzzle { q: string; a: string }`, `shufflePuzzle(p: RawPuzzle, size: Size, random: () => number): RawPuzzle`. 설계 문서 5.3 표를 따른다. 문제와 정답에 같은 변환을 적용한다. **6×6에는 전치와 90° 회전을 쓰지 않는다**
  - `puzzles.json` 모양: `Record<Level, RawPuzzle[]>`. 개수: `p4` 50, `p6` 100, `easy`·`medium`·`hard` 각 200. 같은 단계 안에 같은 문제가 없어야 한다
  - `scripts/generate-sudoku.ts`: 시드가 있는 난수(예: mulberry32, 시드는 인자로, 기본값 고정)를 쓴다. 퍼즐 하나는 이렇게 만든다(단순히 "해가 하나인 동안 계속 지우기"를 하면 9×9가 22~27개 근처의 최소 퍼즐까지 내려가서 `easy`·`medium`·`p6`·`p4` 범위에 닿지 못한다)
    1. 정답 판을 무작위로 채운다
    2. 그 단계의 `givens` 범위 안에서 목표 개수를 무작위로 정한다
    3. 칸을 무작위 순서로 돌며 지운다. 지웠을 때 `countSolutions`가 1이 아니면 되살리고 다음 칸으로 간다. 남은 숫자가 목표에 닿으면 멈춘다(모든 칸을 돌아도 못 닿으면 이번 시도는 버린다)
    4. `grade`가 그 단계의 `tier`와 같고 이미 뽑은 문제와 겹치지 않을 때만 넣는다
  - 단계마다 시도 횟수 상한(예: 필요한 개수 × 2000)을 둔다. 상한에 닿으면 그 단계 이름과 모인 개수를 출력하고 0이 아닌 코드로 끝낸다. 끝없이 돌지 않게 하기 위해서다. 결과는 `src/games/sudoku/puzzles.json`에 쓴다

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// shuffle.test.ts — 크기마다 시드 20개로 반복
it.each([4, 6, 9] as const)('%i×%i: 섞어도 정답이 규칙에 맞고, 문제의 해가 하나이고 그것이 정답이며, 난이도가 같다', ...);
it('6×6: 섞은 결과에서 상자(2행×3열)마다 1~6이 한 번씩 있다', ...);
it('주어진 숫자 자리는 섞은 정답과 일치한다', ...);

// puzzles.test.ts — 묶음 전체 검사
it('단계마다 정해진 개수이고 중복이 없다', ...);
it('모든 퍼즐: 길이와 글자가 맞고, a가 완성된 올바른 판, q의 숫자가 a와 일치, countSolutions(q) === 1', ...);
it('모든 퍼즐: grade(q)가 LEVELS[level].tier와 같고, 주어진 숫자 수가 givens 범위 안', ...);
```

- [ ] **Step 2:** `npx vitest run src/games/sudoku` → FAIL
- [ ] **Step 3:** `levels.ts`, `shuffle.ts`, 생성 스크립트를 구현한다
- [ ] **Step 4:** `npm run gen:sudoku` → `puzzles.json` 생성(어려움이 오래 걸리면 진행 상황을 출력한다)
- [ ] **Step 5:** `npx vitest run src/games/sudoku` → PASS. 묶음 검사가 10초를 넘으면 `puzzles.test.ts`에만 `testTimeout`을 늘린다
- [ ] **Step 6: 커밋** — `feat: 스도쿠 난이도, 섞기, 미리 만든 퍼즐 묶음` (`puzzles.json`, `scripts/generate-sudoku.ts`, `package.json` 포함)

---

### Task 8: 스도쿠 규칙과 힌트

**Files:**
- Create: `src/games/sudoku/rules.ts`, `src/games/sudoku/hint.ts`
- Test: `src/games/sudoku/rules.test.ts`, `src/games/sudoku/hint.test.ts`

**Interfaces:**
- Consumes: Task 4 `PuzzleRules`; Task 6, 7 전부(`puzzles.json`은 `rules.ts`에서만 import한다)
- Produces:
  - `rules.ts`:
    - `interface SudokuPuzzle { level: Level; size: Size; givens: string; solution: string }`
    - `interface SudokuState { values: string; notes: number[] }`: `values`는 칸마다 `'0'`~`'9'` 한 글자다. 주어진 칸도 들어 있다. `notes[i]`의 비트 `d-1`은 메모 숫자 d다
    - `type SudokuAction = { type: 'set'; cell: number; digit: number } | { type: 'erase'; cell: number } | { type: 'toggleNote'; cell: number; digit: number }`
    - `sudokuRules: PuzzleRules<SudokuPuzzle, SudokuState, SudokuAction>`. `create`는 `options.level`(모르면 `'p4'`)의 묶음에서 무작위로 골라 `shufflePuzzle`을 적용한다. `isSolved`는 빈칸이 없고 `conflicts`가 비어 있을 때 참이다
    - `conflicts(p, s): Set<number>`(같은 줄·세로줄·상자에 같은 숫자가 있는 칸들), `wrongCells(p, s): number[]`(주어진 칸이 아닌데 정답과 다른 칸), `completedUnits(p, before, after): number[]`(after에서 새로 "빈칸 없음 + 겹침 없음"이 된 unit 번호), `isFullWithConflicts(p, s): boolean`
  - `hint.ts`:
    - `type HintResult = { kind: 'wrong'; cell: number } | { kind: 'single'; step: SingleStep } | { kind: 'reveal'; cell: number; digit: number } | { kind: 'none' }`
    - `findHint(p: SudokuPuzzle, s: SudokuState): HintResult`: 설계 6.3 순서대로 찾는다. 틀린 칸(가장 작은 번호) → `findSingle` → 정답으로 공개할 가장 작은 번호의 빈칸 → (다 풀었으면) `none`
    - `hintMessage(h: HintResult, geo: Geometry): string`. 문구는 정확히 아래와 같다(N은 숫자)
      - wrong: `이 칸 숫자를 다시 볼까?`
      - lastInUnit: 가로줄 `이 가로줄에는 N만 빠졌어!` / 세로줄 `이 세로줄에는 N만 빠졌어!` / 상자 `이 상자에는 N만 빠졌어!`
      - hiddenSingle: `이 가로줄에서 N이 갈 곳은 여기뿐이야!` (세로줄/상자도 같은 꼴)
      - nakedSingle: `이 칸에 들어갈 수 있는 숫자는 N뿐이야!`
      - reveal: `이건 어려운 단계라 하나 알려 줄게!`
      - none: `벌써 다 풀었어!`
    - `hintAction(h: HintResult): SudokuAction | null`: single과 reveal은 `set`, wrong과 none은 `null`

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// rules.test.ts
it('주어진 칸에는 set/erase/toggleNote가 같은 객체를 돌려준다', ...);
it('set은 그 칸 메모를 지우고 같은 줄·세로줄·상자의 같은 숫자 메모도 지운다', ...);
it('erase: 숫자가 있으면 숫자만, 없으면 메모를 지운다. 빈 칸 erase는 같은 객체', ...);
it('숫자가 있는 칸의 toggleNote는 무시한다', ...);
it('같은 숫자를 다시 set하면 같은 객체', ...);
it('6×6에서 7 set은 무시한다', ...);
it('isSolved: 정답대로 채우면 참, 빈칸 없지만 겹침이 있으면 거짓이고 isFullWithConflicts는 참', ...);
it('completedUnits: 겹침 없이 줄을 다 채운 순간에만 그 줄 번호를 돌려준다(정답과 달라도 겹침이 없으면 포함)', ...);
it('create: 같은 random이면 같은 퍼즐, level이 size를 정한다, 모르는 level은 p4', ...);
it('isValidPuzzle/isValidState: 길이·글자·notes 범위가 틀리면 거짓, givens 칸이 values와 다르면 거짓', ...);

// hint.test.ts
it('틀린 숫자가 있으면 wrong이고 hintAction은 null', ...);
it('빈칸 하나 남은 세로줄이면 "이 세로줄에는 3만 빠졌어!"', ...);
it('기본 기술로 채울 칸이 없으면 reveal과 정답 숫자', ...);   // medium 고정 퍼즐의 첫 고비 상태
it('다 푼 판은 none', ...);
```

- [ ] **Step 2:** `npx vitest run src/games/sudoku` → FAIL
- [ ] **Step 3:** 구현한다
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** — `feat: 스도쿠 규칙(쓰기, 지우기, 메모, 완성 판단)과 이유를 말하는 힌트`

---

### Task 9: 스도쿠 화면과 등록

**Files:**
- Create: `src/games/sudoku/Sudoku.tsx`, `src/games/sudoku/Board.tsx`, `src/games/sudoku/NumberPad.tsx`, `src/games/sudoku/RulesPicture.tsx`, `src/games/sudoku/sudoku.css`, `src/games/sudoku/index.ts`
- Test: `src/games/sudoku/Sudoku.test.tsx`

**Interfaces:**
- Consumes: Task 3 `GameProps`·`OptionSpec`, Task 4 `usePuzzleGame`, Task 5 `PuzzleFrame`, Task 7 `LEVELS`·`LEVEL_ORDER`, Task 8 전부, 기존 `Mascot`, `useSound`, `useAppData`
- Produces: `index.ts` 기본 내보내기는 `{ id: 'sudoku', name: '스도쿠', category: 'solo', playerCount: 1, order: 10, description: '숫자 돼지를 빈칸에 쏙쏙!', options: [{ id: 'level', label: '난이도', choices: LEVEL_ORDER.map(l => ({ value: l, label: LEVELS[l].label })), default: 'p4' }], rulesHelp, RulesPicture, Icon, Component: Sudoku }`
- 동작(설계 6장):
  - 고른 칸은 `Sudoku` 안의 상태다. 처음에는 첫 빈칸을 고른다. 메모 모드도 화면 상태로 두고 저장하지 않는다
  - `showHints`면 고른 칸의 줄·세로줄·상자를 옅게, 같은 숫자 칸을 진하게 칠한다. `showMistakes`면 `wrongCells`를 빨간색으로 칠한다
  - 숫자 쓰기: `act`가 참을 돌려주면 소리를 낸다. 실수 표시가 켜져 있고 틀린 숫자면 `oops`, 아니면 `place`다. 이때 `completedUnits`가 있으면 `match`를 내고, 그 칸들에 반짝임 클래스를 0.8초 붙이고, 마스코트를 `joy`로 바꾼다
  - 힌트 버튼: `findHint` → `game.markHint()` → `hintAction`이 있으면 `game.act(action, { viaHint: true })`. 근거 unit(또는 짚은 칸)을 2초 강조하고, 마스코트(`thinking`)가 `hintMessage`를 말한다
  - 마스코트 기본 말: 처음에는 `같이 풀어 보자!`. 판이 `isFullWithConflicts`면 `surprised`로 `다 채웠는데 어딘가 숫자가 겹쳐! 힌트로 찾아볼까?`라고 말한다
  - 숫자판: 판 크기만큼 버튼을 두고, 다 놓인 숫자는 흐리게 한다(`disabled`는 아님). "지우기" 버튼을 둔다. "메모" 버튼은 `tools`에 넣는다(`aria-pressed`, 단축키 N)
  - 단축키(`hotkeys`): `arrowup/down/left/right`(끝에서 멈춤), `1`~`9`(크기를 넘으면 무시), `backspace`·`delete`·`0` 지우기, `n` 메모 전환
  - 판은 `role="grid"`로, 칸은 `role="gridcell"`로 만든다. `aria-label`은 `3행 5열, 7`이나 `3행 5열, 빈칸, 메모 1 4`처럼 쓰고, 주어진 칸은 `aria-readonly`로 표시한다
  - 크기: 판은 남은 높이에 맞춰 정사각형으로 둔다. 1366×768에서 스크롤이 없어야 한다
  - `RulesPicture`: 2×2 상자가 보이는 4×4 예시 판 SVG다. 한 가로줄과 한 상자를 색으로 강조한다
  - `rulesHelp`(문단은 빈 줄로 나눔): 규칙(가로줄·세로줄·굵은 선 상자에 숫자가 한 번씩), 메모 모드 설명, 힌트 설명, 키(`방향키 이동 · 숫자키 쓰기 · Backspace 지우기 · N 메모`)
  - `Icon`: 3×3 칸 위에 작은 핑크 돼지 얼굴(`PigFace`)을 얹은 SVG
  - 결과 화면의 `bestTime`은 `LEVELS[level].bestTime`이고, `recordKey`는 level이다

- [ ] **Step 1: 실패하는 테스트 작성** (`AppDataProvider`로 감싸고, 고정 `random` 대신 테스트용 퍼즐을 `saves`에 넣어 판을 정한다)

```tsx
it('칸을 누르고 숫자판을 누르면 숫자가 들어가고 되돌리기로 지워진다', ...);
it('실수 표시가 켜져 있으면 틀린 숫자 칸에 mistake 표시, 끄면 없다', ...);
it('메모 모드에서 숫자를 누르면 메모가 켜지고 꺼진다', ...);
it('힌트: 빈칸 하나 남은 줄이 있으면 말풍선에 "이 가로줄에는 N만 빠졌어!"가 뜨고 그 칸이 채워진다', ...);
it('힌트: 틀린 숫자가 있으면 "이 칸 숫자를 다시 볼까?"이고 판은 그대로다', ...);
it('꽉 찼지만 겹치는 판에서는 결과 화면이 없고 겹침 안내 말이 뜬다(실수 표시 꺼도)', ...);
it('마지막 칸을 채우면 결과 화면이 뜨고 기록 화면용 puzzleStats가 오른다', ...);
it('6×6에서 키보드 7은 무시하고, 방향키로 고른 칸이 움직인다', ...);
it('showHints가 꺼지면 같은 숫자 강조 클래스가 없다', ...);
```

- [ ] **Step 2:** `npx vitest run src/games/sudoku/Sudoku.test.tsx` → FAIL
- [ ] **Step 3:** 구현한다
- [ ] **Step 4:** `npx vitest run` → 예상된 실패 1개 말고 PASS, `npx tsc -b`, `npm run lint` 통과
- [ ] **Step 5: 커밋** — `feat: 스도쿠 화면(판, 숫자판, 메모, 힌트 말풍선)과 등록`

---

### Task 10: 기록 화면과 설정 화면

**Files:**
- Modify: `src/shell/StatsPage.tsx`, `src/shell/SettingsPage.tsx`, `src/shell/Pages.css`
- Test: `src/shell/StatsPage.test.tsx`, `src/shell/SettingsPage.test.tsx`

**Interfaces:**
- Consumes: Task 1 `puzzleStats`, `Settings`; Task 3 `OptionSpec`; Task 4 `formatElapsed`
- 기록 화면: `category === 'solo'`이고 `options`가 있는 게임마다 표를 하나 그린다. 행은 프로필, 열은 첫 번째 옵션의 선택지 순서다. 칸 내용: `bestMs`가 있으면 `3:12 · 5판`, 없고 `solved > 0`이면 `5판`, 기록이 없으면 `–`. 기록이 하나도 없는 사람은 행을 그리지 않는다. 기존 승/패/무 표는 그대로 둔다. "아직 기록이 없어요"는 두 종류 다 없을 때만 보여 준다
- 설정 화면: "도움 표시" 아래에 "시간 보이기"(`showTimer`), "실수 표시"(`showMistakes`) 스위치를 기존 `toggle` 모양으로 추가한다

- [ ] **Step 1: 실패하는 테스트 작성** — 기록: `puzzleStats.sudoku`에 easy `{ solved: 5, bestMs: 192000 }`, p4 `{ solved: 2, bestMs: null }`를 넣으면 '스도쿠' 표에 `3:12 · 5판`, `2판`, 나머지 칸은 `–`이다. 설정: 두 스위치를 끄면 저장된 `settings.showTimer`, `settings.showMistakes`가 `false`가 된다
- [ ] **Step 2:** `npx vitest run src/shell` → FAIL
- [ ] **Step 3:** 구현한다
- [ ] **Step 4:** 같은 명령 → PASS
- [ ] **Step 5: 커밋** — `feat: 기록 화면에 퍼즐 표, 설정에 시간 보이기·실수 표시`

---

### Task 11: 마무리 점검

- [ ] **Step 1:** `npx vitest run` → `App.test.tsx`의 예상된 실패 1개 말고 모두 PASS. `npx tsc -b`, `npm run lint`, `npm run build` 통과. 빌드 결과의 precache 크기를 적어 둔다(퍼즐 묶음 추가분 확인)
- [ ] **Step 2: 브라우저 확인** — `.claude/launch.json`에 `npm run dev`(port 5173) 설정이 없으면 추가한다. 내장 브라우저에서 1366×768로 다음을 확인한다
  - 1366×768에서 9×9 판, 숫자판, 상단바가 스크롤 없이 보이는지
  - 4×4 판을 한 판 끝까지 풀고, 결과 화면을 거쳐 기록 화면에 `1판`이 남는지
  - 9×9 쉬움에서 힌트 말풍선이 뜨는지, 일시정지 덮개가 판을 가리는지
  - 새로고침한 뒤 이어서 하기가 되는지
  - 오목 저장과 전적이 그대로인지
  - 콘솔 오류가 없는지
- [ ] **Step 3:** 메모리 파일 `plan-carryover.md`를 갱신한다: 데이터 변환 단계, 게임 옵션, 저장 묶음은 끝났다. 남은 항목은 그대로 둔다
- [ ] **Step 4: 커밋** — 남은 변경이 있으면 커밋한다. 브랜치 마무리(병합/PR)는 사용자에게 묻는다
