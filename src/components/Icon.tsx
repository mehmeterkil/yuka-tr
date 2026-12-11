// Uygulamaya özel çizgi ikonlar (1.6 px, yuvarlak uçlu).
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { color as palette } from '../lib/theme.ts';

type Props = { name: IconName; size?: number; color?: string; strokeWidth?: number };
export type IconName = 'scan' | 'history' | 'profile' | 'back' | 'chevron' | 'camera' | 'torch' | 'info' | 'check' | 'close' | 'leaf' | 'keyboard';

export function Icon({ name, size = 22, color = palette.ink, strokeWidth = 1.6 }: Props) {
  const p = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'scan' && (
        <>
          <Path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" {...p} />
          <Path d="M8 9v6M11 9v6M14 9v6M16.5 9v6" {...p} />
        </>
      )}
      {name === 'history' && (
        <>
          <Path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" {...p} />
          <Path d="M4.5 5v4h4M12 8.5V12l2.5 1.5" {...p} />
        </>
      )}
      {name === 'profile' && (
        <>
          <Circle cx="12" cy="8.5" r="3.5" {...p} />
          <Path d="M5 19.5c1.2-3.2 3.8-4.8 7-4.8s5.8 1.6 7 4.8" {...p} />
        </>
      )}
      {name === 'back' && <Path d="M14.5 5.5 8 12l6.5 6.5" {...p} />}
      {name === 'chevron' && <Path d="m9.5 6 6 6-6 6" {...p} />}
      {name === 'camera' && (
        <>
          <Path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.4-2h5.8l1.4 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" {...p} />
          <Circle cx="12" cy="13" r="3.3" {...p} />
        </>
      )}
      {name === 'torch' && <Path d="M9 3h6l-1 6h3l-7 12 1.5-8.5H8z" {...p} />}
      {name === 'info' && (
        <>
          <Circle cx="12" cy="12" r="8.5" {...p} />
          <Path d="M12 11v5M12 8h.01" {...p} />
        </>
      )}
      {name === 'check' && <Path d="m5.5 12.5 4 4 9-9" {...p} />}
      {name === 'close' && <Path d="m6.5 6.5 11 11M17.5 6.5l-11 11" {...p} />}
      {name === 'leaf' && (
        <>
          <Path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z" {...p} />
          <Path d="M5 19 13 11" {...p} />
        </>
      )}
      {name === 'keyboard' && (
        <>
          <Rect x="3.5" y="6.5" width="17" height="11" rx="1.5" {...p} />
          <Path d="M7 10h.01M10 10h.01M13 10h.01M16.5 10h.01M8 14h8" {...p} />
        </>
      )}
    </Svg>
  );
}
