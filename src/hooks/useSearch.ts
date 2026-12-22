// Arama ekranının verisi. Yeni arama başlayınca öncekinin yanıtı yok sayılır.
import { useCallback, useEffect, useRef, useState } from 'react';
import { loadHistory } from '../lib/history.ts';
import type { Failure } from '../lib/http.ts';
import { offSearchByName } from '../lib/off.ts';
import { searchProducts, searchWords, type Hit, type Sources } from '../lib/search.ts';
import { dbSearch } from '../lib/supabase.ts';

const SOURCES: Sources = {
  local: loadHistory,
  remote: [dbSearch, (words) => offSearchByName(words, 'en:turkey')],
  wider: (words) => offSearchByName(words),
};

export type SearchState =
  | { kind: 'idle' }
  | { kind: 'short' }
  | { kind: 'loading' | 'done'; query: string; hits: Hit[]; failure: Failure | null };

export function useSearch() {
  const [state, setState] = useState<SearchState>({ kind: 'idle' });
  const run = useRef(0);
  useEffect(() => () => { run.current++; }, []);

  const search = useCallback(async (text: string) => {
    const id = ++run.current;
    const query = text.trim();
    const words = searchWords(query);
    if (!words.length) return setState({ kind: query ? 'short' : 'idle' });
    const show = (kind: 'loading' | 'done', hits: Hit[], failure: Failure | null = null) => {
      if (id === run.current) setState({ kind, query, hits, failure });
    };
    show('loading', []);
    const { hits, failure } = await searchProducts(words, SOURCES, (found) => show('loading', found));
    show('done', hits, failure);
  }, []);

  return { state, search };
}
