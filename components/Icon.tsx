import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, iconSize } from '../constants/theme';

/**
 * One consistent stroke-icon family (24x24 grid, rounded caps) drawn in-repo on react-native-svg, which the project already
 * depends on, so no new package is needed. Replaces emoji/text glyphs, which render differently per OS, cannot be recoloured
 * and are announced oddly by screen readers. Icons are decorative by default: the visible text label carries the meaning.
 */
type Shape = { d?: string; circle?: [number, number, number] };

const P = (...d: string[]): Shape[] => d.map((x) => ({ d: x }));
const C = (cx: number, cy: number, r: number): Shape => ({ circle: [cx, cy, r] });

export const ICONS = {
  home: P('M3 11l9-8 9 8', 'M5 10v10h14V10', 'M10 20v-6h4v6'),
  market: P('M6 7h12l1 13H5L6 7z', 'M9 7V6a3 3 0 016 0v1'),
  ride: [...P('M5 16v-5l2-5h10l2 5v5', 'M3 16h18', 'M5 11h14'), C(7.5, 17.5, 1.5), C(16.5, 17.5, 1.5)],
  savings: P('M7 7c0-1.1 2.2-2 5-2s5 .9 5 2-2.2 2-5 2-5-.9-5-2z', 'M7 7v4c0 1.1 2.2 2 5 2s5-.9 5-2V7', 'M7 11v4c0 1.1 2.2 2 5 2s5-.9 5-2v-4', 'M7 15v2.5c0 1.1 2.2 2 5 2s5-.9 5-2V15'),
  user: [C(12, 8, 4), ...P('M4 21c0-4 3.6-7 8-7s8 3 8 7')],
  bell: P('M6 16v-5a6 6 0 0112 0v5l2 2H4l2-2z', 'M10 21h4'),
  wallet: P('M3 7h15a3 3 0 013 3v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z', 'M3 7V6a2 2 0 012-2h11', 'M16 14h3'),
  shield: P('M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z', 'M9 12l2 2 4-4'),
  sprout: P('M12 21v-9', 'M12 12c0-4 3-6 7-6 0 4-3 6-7 6z', 'M12 14c0-3-2-5-6-5 0 3 2 5 6 5z'),
  help: [C(12, 12, 9), ...P('M9.5 9a2.5 2.5 0 015 0c0 1.5-2.5 2-2.5 3.5', 'M12 17h.01')],
  refund: P('M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8', 'M3 3v5h5'),
  receipt: P('M6 3h12v18l-3-2-3 2-3-2-3 2V3z', 'M9 8h6', 'M9 12h6'),
  briefcase: P('M4 8h16v11H4z', 'M9 8V6a1 1 0 011-1h4a1 1 0 011 1v2', 'M4 13h16'),
  users: [C(9, 8, 3.5), ...P('M2 20c0-3.5 3-6 7-6s7 2.5 7 6', 'M16 5a3.5 3.5 0 010 7', 'M18 14c2.5.6 4 2.6 4 5')],
  settings: [...P('M4 7h10', 'M18 7h2', 'M4 17h2', 'M10 17h10'), C(16, 7, 2), C(8, 17, 2)],
  search: [C(11, 11, 7), ...P('M20 20l-4-4')],
  plus: P('M12 5v14', 'M5 12h14'),
  check: P('M5 12l5 5L20 7'),
  x: P('M6 6l12 12', 'M18 6L6 18'),
  chevronRight: P('M9 5l7 7-7 7'),
  chevronLeft: P('M15 5l-7 7 7 7'),
  alert: P('M12 3l10 18H2L12 3z', 'M12 10v5', 'M12 18h.01'),
  info: [C(12, 12, 9), ...P('M12 11v6', 'M12 7.5h.01')],
  wifiOff: P('M2 8.8a15 15 0 0112-3', 'M5 12.5a10 10 0 015-2.5', 'M8.5 16a5 5 0 013.5-1.5', 'M12 20h.01', 'M3 3l18 18'),
  cart: [...P('M3 4h2l2.4 11h11l2-8H6.5'), C(9, 20, 1.3), C(17, 20, 1.3)],
  message: P('M4 5h16v11H9l-5 4V5z'),
  logout: P('M10 4H5v16h5', 'M16 8l4 4-4 4', 'M20 12H9'),
  file: P('M6 3h8l4 4v14H6V3z', 'M14 3v4h4', 'M9 13h6', 'M9 17h6'),
  store: P('M4 9l1-5h14l1 5', 'M4 9a2.5 2.5 0 005 0 2.5 2.5 0 006 0 2.5 2.5 0 005 0', 'M5 12v8h14v-8', 'M10 20v-5h4v5'),
  truck: [...P('M2 6h12v10H2z', 'M14 9h4l4 4v3h-8'), C(7, 18, 2), C(18, 18, 2)],
  book: P('M4 4h7a2 2 0 012 2v14a2 2 0 00-2-2H4V4z', 'M20 4h-7a2 2 0 00-2 2v14a2 2 0 012-2h7V4z'),
  chart: P('M5 20v-9', 'M12 20V4', 'M19 20v-6'),
  trending: P('M3 17l6-6 4 4 8-8', 'M15 7h6v6'),
  lock: P('M5 11h14v10H5z', 'M8 11V8a4 4 0 018 0v3'),
  clock: [C(12, 12, 9), ...P('M12 7v5l3 2')],
  pin: [...P('M12 21s7-6 7-12a7 7 0 10-14 0c0 6 7 12 7 12z'), C(12, 9, 2.5)],
  food: P('M7 3v8', 'M5 3v5a2 2 0 004 0V3', 'M7 11v10', 'M17 3c-2 2-3 4.5-3 7h3v11'),
  split: P('M12 3v7', 'M12 10l-6 5v6', 'M12 10l6 5v6'),
  admin: P('M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z', 'M12 8v5', 'M12 16h.01'),
} satisfies Record<string, Shape[]>;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = iconSize.lg,
  color = colors.ink,
  strokeWidth = 2,
}: {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {ICONS[name].map((shape, i) =>
        shape.circle ? (
          <Circle key={i} cx={shape.circle[0]} cy={shape.circle[1]} r={shape.circle[2]} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <Path key={i} d={shape.d!} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
        ),
      )}
    </Svg>
  );
}
