// Okutulan ürünlerin geçmişi (yalnızca bu cihazda).
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'etiket.history.v1';
const LIMIT = 100;

export type HistoryItem = {
  code: string;
  name: string;
  brand?: string;
  total: number | null;
  scannedAt: number;
  /** Etiketten okundu, doğrulanmadı. */
  preliminary?: boolean;
};

const isItem = (v: unknown): v is HistoryItem => {
  const i = v as HistoryItem;
  return !!i && typeof i.code === 'string' && typeof i.name === 'string' && typeof i.scannedAt === 'number' && (i.total === null || typeof i.total === 'number');
};

export async function loadHistory(): Promise<HistoryItem[]> {
  try {
    const list = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
    return Array.isArray(list) ? list.filter(isItem) : [];
  } catch {
    return [];
  }
}

// Okuma ve yazma sırayla yapılır; peş peşe okutulan iki üründen biri kaybolmasın.
let queue: Promise<unknown> = Promise.resolve();
function change(next: (list: HistoryItem[]) => HistoryItem[]): Promise<void> {
  const task = queue.then(async () => AsyncStorage.setItem(KEY, JSON.stringify(next(await loadHistory())))).catch(() => {});
  queue = task;
  return task as Promise<void>;
}

export const addToHistory = (item: HistoryItem) => change((list) => [item, ...list.filter((i) => i.code !== item.code)].slice(0, LIMIT));
export const clearHistory = () => change(() => []);

/** "Bugün", "Dün" ya da "12 Aralık" */
export function dayLabel(time: number, now = new Date()): string {
  const day = new Date(time);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (day.toDateString() === now.toDateString()) return 'Bugün';
  if (day.toDateString() === yesterday.toDateString()) return 'Dün';
  return day.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
}
