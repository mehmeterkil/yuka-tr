// Uygulamaya özel çizgi ikonlar (1.6 px, yuvarlak uçlu).
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { color as palette } from '../lib/theme.ts';

type Props = { name: IconName; size?: number; color?: string; strokeWidth?: number };
export type IconName = 'scan' | 'history' | 'profile' | 'back' | 'chevron' | 'camera' | 'torch' | 'info' | 'check' | 'close' | 'leaf' | 'keyboard' | 'share' | 'alert' | 'drop' | 'shield' | 'wheat' | 'milk' | 'nut' | 'egg' | 'fish' | 'seed' | 'salt' | 'sprout' | 'text' | 'search';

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
      {name === 'share' && <Path d="M12 4v11M7 9l5-5 5 5M5 14v5h14v-5" {...p} />}
      {name === 'alert' && (
        <>
          <Path d="M12 4 2.8 19.5h18.4z" {...p} />
          <Path d="M12 10v4M12 17h.01" {...p} />
        </>
      )}
      {name === 'drop' && <Path d="M12 3.5c3 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-10z" {...p} />}
      {name === 'shield' && (
        <>
          <Path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" {...p} />
          <Path d="m9 12 2 2 4-4" {...p} />
        </>
      )}
      {name === 'wheat' && <Path d="M12 21V8M12 8c-2-1-3-3-3-5 2 0 3 2 3 5zm0 0c2-1 3-3 3-5-2 0-3 2-3 5zM12 13c-2-1-3.5-2.5-3.5-4.5 2 0 3.5 2 3.5 4.5zm0 0c2-1 3.5-2.5 3.5-4.5-2 0-3.5 2-3.5 4.5z" {...p} />}
      {name === 'milk' && (
        <>
          <Path d="M9 3h6M9.5 3v3L8 9v11a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V9l-1.5-3V3" {...p} />
          <Path d="M8 13h8" {...p} />
        </>
      )}
      {name === 'nut' && <Path d="M9 4.5a4 4 0 0 1 6 3.5c0 1.5-1 2.2-1 4s1 2.5 1 4a4 4 0 0 1-8 0c0-1.5 1-2.2 1-4S7 9.5 7 8a4 4 0 0 1 2-3.5z" {...p} />}
      {name === 'egg' && <Path d="M12 3.5c3.3 0 6 5 6 9.5a6 6 0 0 1-12 0c0-4.5 2.7-9.5 6-9.5z" {...p} />}
      {name === 'fish' && (
        <>
          <Path d="M3 12c3-4 7-5.5 10.5-5 2.7.4 4.8 2.4 5.5 5-.7 2.6-2.8 4.6-5.5 5C10 17.5 6 16 3 12z" {...p} />
          <Path d="M3 12 1.5 9M3 12l-1.5 3M15.5 11h.01" {...p} />
        </>
      )}
      {name === 'seed' && (
        <>
          <Path d="M8 5.5c2.5 0 3.5 2 3.5 4S10.5 13 8 13s-3.5-1.5-3.5-3.5S5.5 5.5 8 5.5z" {...p} />
          <Path d="M16 11c2.5 0 3.5 2 3.5 4s-1 3.5-3.5 3.5-3.5-1.5-3.5-3.5 1-4 3.5-4z" {...p} />
        </>
      )}
      {name === 'salt' && (
        <>
          <Path d="M8.5 9h7l1 11a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1z" {...p} />
          <Path d="M9 9c0-3 1.3-5 3-5s3 2 3 5M11 6.5h.01M13 6.5h.01" {...p} />
        </>
      )}
      {name === 'sprout' && <Path d="M12 20v-8M12 12c0-3-2-5-6-5 0 3 2 5 6 5zm0 0c0-3.5 2.5-6 6.5-6 0 3.5-2.5 6-6.5 6z" {...p} />}
      {name === 'search' && (
        <>
          <Circle cx="10.5" cy="10.5" r="6" {...p} />
          <Path d="m15 15 4.5 4.5" {...p} />
        </>
      )}
      {name === 'text' && <Path d="M4 18 8.5 6h1L14 18M5.5 14h6.5M15 18l3-8h.6l3 8M16 15.5h4.4" {...p} />}
    </Svg>
  );
}
