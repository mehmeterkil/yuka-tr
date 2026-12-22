// Nevar maskotu: barkodun arkasından bakan gözler. Kaynak: assets/brand/nevar-mark.svg
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { color } from '../lib/theme.ts';

export const BARS = [[337, 347], [357, 379], [387, 396], [408, 422], [430, 457], [467, 475], [487, 500], [508, 533], [545, 555], [564, 583], [593, 602], [611, 623]];

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 0.78} viewBox="330 288 300 222" accessibilityElementsHidden importantForAccessibility="no">
      <Defs>
        <ClipPath id="nevarEyes"><Rect x={300} y={250} width={400} height={146} /></ClipPath>
      </Defs>
      <G clipPath="url(#nevarEyes)">
        <Circle cx={428} cy={370} r={43} fill={color.ink} />
        <Circle cx={532} cy={370} r={43} fill={color.ink} />
        <Circle cx={438} cy={378} r={17} fill={color.paper} />
        <Circle cx={542} cy={378} r={17} fill={color.paper} />
      </G>
      <Path d="M509 305 Q530 295 552 302" stroke={color.accent} strokeWidth={8} strokeLinecap="round" fill="none" />
      {BARS.map(([a, b]) => <Rect key={a} x={a} y={397} width={b - a} height={108} fill={color.accent} />)}
    </Svg>
  );
}
