# 출처와 저작권

앱의 설정 화면 맨 아래 "이 앱에 쓰인 것들"에도 같은 내용이 있다(`src/shell/credits.ts`). 고칠 때는 둘을 함께 고친다.

## 글꼴

- **주아체 (Jua)** — 배민 / 우아한형제들, SIL Open Font License 1.1 (OFL-1.1)
  - `@fontsource/jua` 패키지로 앱에 함께 넣어 배포한다 (인터넷 연결 없이 쓸 수 있다). 전문은 `public/licenses/jua.txt`이다.

## 그림과 소리

- 돼지 그림(마스코트, 말 등)은 모두 직접 그린 SVG이다. 기존 만화 캐릭터를 따라 그리지 않았다.
- 기억력 카드 그림(`src/cardsets/blocks/`)의 블록 동물과 괴물은 이름, 모양, 색을 모두 직접 정해 그린 픽셀 그림이다. 다른 게임의 캐릭터나 그림을 쓰거나 본뜨지 않았다.
- 효과음은 대부분 Web Audio로 직접 합성한 소리이다.
- 녹음 파일 소리(`public/sounds/`). 모두 CC0(퍼블릭 도메인, https://creativecommons.org/publicdomain/zero/1.0/)이다:
  - `pig-oink.mp3` (실수, 차례 건너뛰기): "Pig Oink" by qubodup, https://freesound.org/people/qubodup/sounds/442906/
  - `pig-squeak.mp3` (이겼을 때, 기억력 카드에서 짝을 찾았을 때): "Pig Squeak" by qubodup, https://freesound.org/people/qubodup/sounds/442904/
  - 두 소리는 josepharaoh99의 CC0 녹음 "Angry Pig Oinking"(https://freesound.org/people/Jofae/sounds/352698/)을 다듬은 것이다. freesound의 고음질 미리듣기 mp3를 그대로 썼다.

## 라이브러리

- **chess.js** — Jeff Hlywa, BSD 2-Clause. 체스 규칙 검사에 쓴다. 전문은 `public/licenses/chess.js.txt`이고 앱과 함께 배포한다.
- **Stockfish.js 19** (경량판, `public/engine/`) — Chess.com, LLC와 Stockfish 개발자들, GPL v3. "컴퓨터와 체스"에서 컴퓨터가 둘 수를 계산한다.
  - npm 패키지 `stockfish@19.0.2`의 `stockfish-19-lite-single.js`와 `.wasm`을 고치지 않고 그대로 쓴다.
  - 소스: https://github.com/nmrugg/stockfish.js/tree/v19.0.2 (원본 엔진: https://github.com/official-stockfish/Stockfish)
  - 라이선스 전문은 `public/licenses/stockfish.js.txt`이고 앱과 함께 배포한다.
- **React** — Meta Platforms, Inc., MIT. 화면을 그린다. 전문은 `public/licenses/react.txt`이다.
- **Workbox** — Google LLC, MIT. 오프라인 실행에 쓴다. 전문은 `public/licenses/workbox.txt`이다.
