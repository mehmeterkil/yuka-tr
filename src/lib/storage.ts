// Cihazda saklanan veriler: profil ve tarama geçmişi.
// İleride Supabase ile hesaplar arası eşitlenecek.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { EMPTY_PROFILE, type Profile } from './profile.ts';

const PROFILE_KEY = 'etiket.profile.v1';
const HISTORY_KEY = 'etiket.history.v1';
const HISTORY_LIMIT = 100;

export type HistoryItem = {
  code: string;
  name: string;
  brand?: string;
  image?: string;
  total: number | null;
  scannedAt: number;
};

async function read<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const loadProfile = () => read<Profile>(PROFILE_KEY, EMPTY_PROFILE);
export const saveProfile = (p: Profile) => AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(p));

export const loadHistory = () => read<HistoryItem[]>(HISTORY_KEY, []);
export async function addToHistory(item: HistoryItem) {
  const list = await loadHistory();
  const next = [item, ...list.filter((i) => i.code !== item.code)].slice(0, HISTORY_LIMIT);
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
}
export const clearHistory = () => AsyncStorage.removeItem(HISTORY_KEY);

// Basit bir paylaşımlı profil durumu: profil ekranında yapılan değişiklik
// ürün ekranına anında yansısın.
let current: Profile | null = null;
const listeners = new Set<(p: Profile) => void>();

export function useProfile() {
  const [profile, setProfile] = useState<Profile>(current ?? EMPTY_PROFILE);
  useEffect(() => {
    listeners.add(setProfile);
    if (!current) loadProfile().then((p) => { current = p; listeners.forEach((l) => l(p)); });
    return () => { listeners.delete(setProfile); };
  }, []);
  const update = useCallback((p: Profile) => {
    current = p;
    listeners.forEach((l) => l(p));
    saveProfile(p);
  }, []);
  return [profile, update] as const;
}
