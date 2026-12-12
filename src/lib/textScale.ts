// Uygulama içi yazı boyutu. Telefonun kendi yazı boyutu ayarı (iOS Dynamic Type,
// Android yazı tipi ölçeği) React Native tarafından ayrıca uygulanır; bu ayar onun üstüne çarpılır.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

export const TEXT_STEPS = [
  { scale: 0.92, label: 'Küçük' },
  { scale: 1, label: 'Normal' },
  { scale: 1.12, label: 'Büyük' },
  { scale: 1.25, label: 'En büyük' },
] as const;

const KEY = 'etiket.textScale.v1';
let step = 1;
const listeners = new Set<() => void>();

AsyncStorage.getItem(KEY)
  .then((v) => {
    const n = Number(v);
    if (v !== null && Number.isInteger(n) && TEXT_STEPS[n]) {
      step = n;
      listeners.forEach((l) => l());
    }
  })
  .catch(() => {});

function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

export function setTextStep(n: number) {
  if (!TEXT_STEPS[n] || n === step) return;
  step = n;
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, String(n)).catch(() => {});
}

export function useTextStep() {
  return useSyncExternalStore(subscribe, () => step, () => step);
}

export function useTextScale() {
  return TEXT_STEPS[useTextStep()].scale;
}
