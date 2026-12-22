// Cihazda saklanan, bütün ekranların aynı anda gördüğü küçük bir değer (profil, yazı boyutu).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/** parse: diskten okunan bozuk ya da eski veriyi geçerli bir değere çevirir. */
export function createStore<T>(key: string, initial: T, parse: (raw: unknown) => T) {
  let state = { value: initial, ready: false };
  const listeners = new Set<() => void>();
  const publish = (value: T) => {
    state = { value, ready: true };
    listeners.forEach((l) => l());
  };

  AsyncStorage.getItem(key)
    .then((raw) => (raw === null ? initial : parse(JSON.parse(raw))))
    .catch(() => initial)
    // Okuma bitmeden kullanıcı bir şey değiştirdiyse onun seçimi geçerlidir.
    .then((value) => { if (!state.ready) publish(value); });

  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => { listeners.delete(l); };
  };
  const snapshot = () => state;

  return {
    set(value: T) {
      publish(value);
      AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
    },
    use: () => useSyncExternalStore(subscribe, snapshot, snapshot),
  };
}
