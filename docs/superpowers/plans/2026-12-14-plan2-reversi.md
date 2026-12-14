# 계획 2: 돼지 리버시 구현 계획

**Goal:** "둘이서" 구역에 8×8 리버시를 추가한다. 원판의 앞뒤는 검은 돼지와 핑크 돼지이고, 뒤집힐 때 빙글 돈다. 둘 곳이 없으면 자동으로 차례를 넘기고 안내한다. 둘 다 못 두면 끝나고 돌 수로 승패를 가린다.

**Architecture:** 규칙은 기존 `TurnBasedRules<S, M>` 순수 함수로 쓴다(`src/games/reversi/rules.ts`). **패스는 따로 수가 아니라 `apply` 안에서 처리한다.** 둔 뒤 상대가 둘 곳이 없고 둔 사람은 둘 곳이 있으면 차례가 그대로 남고 `passed`에 넘어간 사람을 적는다. 그래서 되돌리기·저장·기권·"차례!" 표시가 셸을 고치지 않고 그대로 돈다. 돌 수, 패스 안내, 판은 모두 `TurnGameFrame`의 `children` 안에 둔다. 셸(공통 코드)은 고치지 않는다.

**Tech Stack:** 계획 1·4와 같다. 새 의존성은 없다.

**Spec:** `docs/superpowers/specs/2026-12-13-heyso-minigames-design.md` §6.7(리버시 돼지 원판), §7.2

## Global Constraints

- 모든 화면 문구는 한글, 고학년 눈높이. 완전 오프라인, 새 npm 의존성 없음
- 명령 실행 전 Node 활성화(PowerShell): `fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression; fnm use 26`
- **건드리지 않는 파일:** `index.html`, `src/shell/HomePage.tsx`, `vite.config.ts`의 manifest 이름. 사용자가 커밋하지 않은 제목 변경이 있다. `src/App.test.tsx > 앱 제목이 보인다`는 시작부터 실패하는 "예상된 실패"다
- **커밋 규칙:** 바꾼 파일을 이름으로 `git add`한다. `git add -A`, `git add .`은 쓰지 않는다. `index.html`, `src/shell/HomePage.tsx`, `.claude/`는 넣지 않는다
- 브랜치: `feat/plan2-reversi`
- 돌: `0` = 검은 돼지(선공), `1` = 핑크 돼지. 시작 배치는 (4,4)·(5,5) 핑크, (4,5)·(5,4) 검정(1부터 센 행·열)
- 도움 표시(둘 수 있는 칸의 점)는 기존 설정 `showHints`("도움 표시")를 따른다. 새 설정이나 `DATA_VERSION` 변경은 없다
- 되돌리기는 켠다(오목과 같다)
- 마스코트 차례 안내·진 사람 위로는 이번에 넣지 않는다(사용자 결정, 2026-12-14). 규칙 창 그림(`RulesPicture`)은 넣는다
- `order: 2`(오목 1 다음)

## Review Focus

1. **가장자리 넘김:** 방향을 칸 번호 더하기로 걸으면 줄 끝에서 다음 줄로 넘어간다. 반드시 (행, 열) 범위를 확인하며 걷는다 → Task 1 테스트
2. **패스:** 상대가 둘 곳이 없으면 차례가 그대로이고 `passed`가 상대다. 되돌리면 패스도 함께 사라진다 → Task 1, Task 2 테스트
3. **판이 다 차기 전에 끝남:** 둘 다 둘 곳이 없으면 빈칸이 남아도 끝난다 → Task 1 테스트
4. **뒤집기 연출:** 방금 뒤집힌 원판만 돈다. 되돌리기, 새로고침(이어서 하기)에서는 다시 돌지 않는다. 결과 카드 지연(1.5초) 안에 끝난다. `prefers-reduced-motion`이면 돌지 않는다

---

### Task 1: 리버시 규칙 (`rules.ts`)

**Files:** Create `src/games/reversi/rules.ts`, `src/games/reversi/rules.test.ts`

**Interfaces:**
- `SIZE = 8`
- `type Cell = PlayerIndex | null`
- `interface ReversiState { board: Cell[]; turn: PlayerIndex; last: number | null; flipped: number[]; passed: PlayerIndex | null; moves: number }`
- `type ReversiMove = number` (칸 index = row*8+col)
- `flipsFor(s, idx): number[]` 그 칸에 두면 뒤집히는 칸들(둘 수 없으면 빈 배열)
- `countDiscs(s): [number, number]`
- `reversiRules: TurnBasedRules<ReversiState, ReversiMove>`

**Tests:** 처음 둘 수 있는 칸 4곳, 8방향 뒤집기, 줄 끝에서 넘어가지 않음, 패스(차례 유지, `passed`), 빈칸이 남은 채 끝남, 승·무 판정, `isValidState`(돌 수 = 4 + 둔 수, 범위 검사)

- [ ] 실패하는 테스트 → 구현 → 통과 → 커밋 `feat: 리버시 규칙(뒤집기, 자동 패스, 돌 수 승부)`

### Task 2: 리버시 화면과 등록

**Files:** Create `src/games/reversi/index.ts`, `Reversi.tsx`, `Board.tsx`, `Disc.tsx`, `RulesPicture.tsx`, `reversi.css`, `Reversi.test.tsx`

- 판 위쪽 띠: 두 사람의 돌 수(원판 + 숫자)와 패스 안내("핑크 돼지는 둘 곳이 없어서 차례를 넘겨요"). 안내는 다음 수까지 남는다. 결과 화면에서 "판 보기"를 해도 보인다
- 도움 표시가 켜져 있으면 둘 수 있는 칸에 점. 둘 수 없는 칸은 `aria-disabled`
- 원판: `rotateY`와 `backface-visibility: hidden`으로 앞뒤 두 면. `state.flipped`만, `game.lastMoveIndex`를 key로 돌린다. 둔 칸에서 먼 순서로 조금씩 늦게
- 소리: 두면 `'place'`, 패스가 생기면 `'oops'`
- 끝난 판 안내: 돌 수로 승부가 났다는 것은 띠의 숫자로 보인다

**Tests:** Gomoku.test 방식 — 64칸, 처음 둘 수 있는 칸 4곳, 두면 뒤집히고 차례가 넘어감, 둘 수 없는 칸 클릭 무시, 도움 표시 끄면 점 없음, 깨진 저장은 새 판, 되돌리기

- [ ] 커밋 `feat: 돼지 리버시 화면(뒤집기 연출, 패스 안내, 돌 수)과 등록`

### Task 3: 마무리 점검

- [ ] `npm test`(예상된 실패 1개만), `npm run lint`, `npm run build`
- [ ] 브라우저에서 패스가 생기는 판과 끝까지 둔 판을 확인한다. 1366×768에서 스크롤 없이 판과 상단바가 보인다
