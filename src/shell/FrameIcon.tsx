import type { JSX } from 'react';

// 게임 틀 버튼에 붙는 작은 아이콘. 버튼 이름은 옆의 글자가 맡으므로 그림은 읽지 않게 한다.
const PATHS = {
  undo: ['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 0 11H11'],
  restart: ['M3 12a9 9 0 0 1 15-6.7L21 8', 'M21 3v5h-5', 'M21 12a9 9 0 0 1-15 6.7L3 16', 'M3 21v-5h5'],
  flag: ['M5 21V4', 'M5 4h12l-2.5 4.5L17 13H5'],
  draw: ['M5 9h14', 'M5 15h14'],
  rules: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M9.3 9.2a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.2 1-1.2 1.9', 'M12 17h.01'],
  home: ['M3 11.5 12 4l9 7.5', 'M5.5 10v10h13V10', 'M10 20v-5h4v5'],
  menu: ['M4 6.5h16', 'M4 12h16', 'M4 17.5h16'],
  check: ['M4.5 12.5 9.5 17.5 19.5 6.5'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  eye: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z', 'M12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6Z'],
  first: ['M6 5v14', 'M19 5l-9 7 9 7'],
  prev: ['M15 5l-8 7 8 7'],
  next: ['M9 5l8 7-8 7'],
  last: ['M18 5v14', 'M5 5l9 7-9 7'],
  pause: ['M8 5v14', 'M16 5v14'],
  play: ['M7 4.5v15l12-7.5Z'],
  bulb: ['M9 18h6', 'M10 21h4', 'M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z'],
  pencil: ['M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19Z', 'M14.5 6.5l3 3'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 7v5l3 2'],
  star: ['M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z'],
} as const;

export type FrameIconName = keyof typeof PATHS;

export function FrameIcon({ name, size = 22 }: { name: FrameIconName; size?: number }): JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
