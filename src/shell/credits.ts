export interface Credit {
  name: string;
  use: string;
  by: string;
  license: string;
  /** public/licenses/ 안의 라이선스 전문 파일 */
  licenseFile?: string;
  source: string;
}

// 앱과 함께 배포하는 남의 저작물 목록. 새로 넣거나 버전을 올리면 CREDITS.md와 함께 고친다.
export const CREDITS: Credit[] = [
  {
    name: 'Stockfish.js 19',
    use: '컴퓨터와 체스에서 컴퓨터가 둘 수를 계산해요',
    by: '© Chess.com, LLC, Stockfish 개발자들',
    license: 'GPL v3',
    licenseFile: 'stockfish.js.txt',
    // GPL v3: 배포한 파일(stockfish@19.0.2)과 같은 버전의 소스를 가리켜야 한다
    source: 'https://github.com/nmrugg/stockfish.js/tree/v19.0.2',
  },
  {
    name: 'chess.js',
    use: '체스 규칙을 확인해요',
    by: '© Jeff Hlywa',
    license: 'BSD 2-Clause',
    licenseFile: 'chess.js.txt',
    source: 'https://github.com/jhlywa/chess.js',
  },
  {
    name: '주아체 (Jua)',
    use: '앱의 둥근 글씨예요',
    by: '© The BM JUA Project Authors',
    license: 'OFL 1.1',
    licenseFile: 'jua.txt',
    source: 'https://fonts.google.com/specimen/Jua',
  },
  {
    name: 'React',
    use: '화면을 그려요',
    by: '© Meta Platforms, Inc.',
    license: 'MIT',
    licenseFile: 'react.txt',
    source: 'https://github.com/facebook/react',
  },
  {
    name: 'Workbox',
    use: '인터넷 없이도 열리게 해요',
    by: '© Google LLC',
    license: 'MIT',
    licenseFile: 'workbox.txt',
    source: 'https://github.com/GoogleChrome/workbox',
  },
  {
    name: 'Pig Oink',
    use: '실수했을 때 나는 돼지 소리예요',
    by: 'qubodup',
    license: 'CC0',
    source: 'https://freesound.org/people/qubodup/sounds/442906/',
  },
  {
    name: 'Pig Squeak',
    use: '이겼을 때 나는 돼지 소리예요',
    by: 'qubodup',
    license: 'CC0',
    source: 'https://freesound.org/people/qubodup/sounds/442904/',
  },
];
