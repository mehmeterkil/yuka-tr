// Ana sayfadaki büyük maskot: gözler ve kaş ara sıra barkodun arkasına saklanıp geri çıkar.
import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useReducedMotion } from '../hooks/useReducedMotion.ts';
import { color } from '../lib/theme.ts';
import { BARS } from './Logo.tsx';

export function Mascot({ size = 220 }: { size?: number }) {
  const k = size / 300; // çizim birimi → piksel (Logo ile aynı koordinatlar)
  const eyesH = 108 * k;
  const y = useRef(new Animated.Value(0)).current;

  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced !== false) return;
    const move = (toValue: number) =>
      Animated.timing(y, { toValue, duration: 550, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
    const loop = Animated.loop(Animated.sequence([Animated.delay(4000), move(eyesH), Animated.delay(600), move(0)]));
    loop.start();
    return () => { loop.stop(); y.setValue(0); };
  }, [eyesH, reduced, y]);

  return (
    <View style={{ width: size, height: 222 * k }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ height: eyesH, overflow: 'hidden' }}>
        <Animated.View style={{ transform: [{ translateY: y }] }}>
          <Svg width={size} height={eyesH} viewBox="330 288 300 108">
            <Circle cx={428} cy={370} r={43} fill={color.ink} />
            <Circle cx={532} cy={370} r={43} fill={color.ink} />
            <Circle cx={438} cy={378} r={17} fill={color.paper} />
            <Circle cx={542} cy={378} r={17} fill={color.paper} />
            <Path d="M509 305 Q530 295 552 302" stroke={color.accent} strokeWidth={8} strokeLinecap="round" fill="none" />
          </Svg>
        </Animated.View>
      </View>
      <Svg width={size} height={222 * k} viewBox="330 288 300 222" style={{ position: 'absolute' }}>
        {BARS.map(([a, b]) => <Rect key={a} x={a} y={397} width={b - a} height={108} fill={color.accent} />)}
      </Svg>
    </View>
  );
}
