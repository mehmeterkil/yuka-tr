// Uygulama içi yazı boyutu. Telefonun kendi yazı boyutu ayarı (iOS Dynamic Type,
// Android yazı tipi ölçeği) React Native tarafından ayrıca uygulanır; bu ayar onun üstüne çarpılır.
import { createStore } from './store.ts';

export const TEXT_STEPS = [
  { scale: 0.92, label: 'Küçük' },
  { scale: 1, label: 'Normal' },
  { scale: 1.12, label: 'Büyük' },
  { scale: 1.25, label: 'En büyük' },
] as const;

const store = createStore('etiket.textScale.v1', 1, (raw) => (typeof raw === 'number' && TEXT_STEPS[raw] ? raw : 1));

export const setTextStep = (n: number) => { if (TEXT_STEPS[n]) store.set(n); };
export const useTextStep = () => store.use().value;
export const useTextScale = () => TEXT_STEPS[useTextStep()].scale;
