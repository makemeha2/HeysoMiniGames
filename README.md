# 이혀니 오락실

온 가족이 함께 즐기는 돼지 마을 미니게임 모음이다. PC, 태블릿, 폰의 브라우저에서 모두 놀 수 있고, 새 게임은 업데이트로 계속 늘어난다.
설치하고 나면 인터넷 없이도 놀 수 있다.

## 집 PC에 설치하기

1. Edge나 Chrome으로 배포 주소에 들어간다.
2. 주소창 오른쪽에 나타나는 **앱 설치** 아이콘을 누르고 "설치"를 고른다.
3. 바탕화면이나 시작 메뉴의 "이혀니 오락실"로 열면 된다. 한 번 열어 두면 인터넷이 없어도 열린다.

새 게임이 추가되면 앱 아래쪽에 "새 게임이 추가됐어요! 지금 새로고침할까요?"라는 안내가 뜬다. "새로고침"을 누르면 최신 버전으로 바뀐다.

## 게임 추가하기

1. `src/games/` 아래에 게임 이름으로 새 폴더를 만든다.
2. 폴더 안에 `index.ts`를 만들고 게임 정의를 기본 내보내기(`export default`)로 내보낸다. 만드는 법은 `src/games/gomoku/index.ts`를 보고 따라 하면 된다.
3. 따로 등록할 필요는 없다. `src/games/*/index.ts`를 자동으로 찾아서 홈 화면에 카드가 생긴다.
4. 폰과 태블릿 배치는 공통 틀이 맡는다. 판 옆에 안내가 있는 게임이면 CSS에서 `[data-layout]`일 때 겉껍질을 `display: contents`로, 안내를 `grid-area: info`로, 판을 `grid-area: board`로 둔다. `src/games/reversi/reversi.css` 맨 아래를 보면 된다.

## 로컬에서 실행하기

PowerShell에서 Node를 먼저 켠다.

```powershell
fnm env --use-on-cd | Out-String | Invoke-Expression; fnm use 26
```

```powershell
npm install        # 처음 한 번
npm run dev        # 개발 서버
npm test           # 테스트
npm run build      # 배포용 빌드 (dist/)
npm run preview    # 빌드 결과를 로컬에서 확인 (오프라인 설치 테스트용)
```

## 배포

Cloudflare Pages에 올린다. 저장소를 Cloudflare Pages 프로젝트(`heyso-minigames`)에 연결해 두면 `main` 브랜치에 push할 때마다 Cloudflare가 테스트와 빌드를 한 뒤 배포한다.

- 빌드 명령: `npm test && npm run build`
- 출력 폴더: `dist` (`wrangler.toml`에도 적혀 있다)
- Node 버전: `.node-version` 파일을 Cloudflare가 읽는다
- 캐시 규칙: `public/_headers` (`sw.js`와 첫 화면은 캐시하지 않고, 해시가 붙은 파일은 1년 동안 캐시한다)

다른 브랜치에 push하면 그 브랜치만의 미리보기 주소가 생긴다.

글꼴 출처는 [CREDITS.md](CREDITS.md)에 있다.
