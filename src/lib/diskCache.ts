// Cihazda sınırlı sayıda kayıt tutan önbellek. Android'de AsyncStorage varsayılan olarak
// 6 MB ile sınırlıdır; sınır dolarsa profil ve geçmiş de kaydedilemez. Bu yüzden en eski
// kayıtlar silinir.

export type KeyValue = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<unknown>;
  removeItem(key: string): Promise<unknown>;
};

export function createDiskCache<T>(storage: KeyValue, prefix: string, maxEntries: number, ttlMs = Infinity) {
  const indexKey = `${prefix}index`;
  let queue: Promise<unknown> = Promise.resolve(); // dizini aynı anda iki yazma bozmasın

  const readIndex = async (): Promise<string[]> => {
    try {
      const list = JSON.parse((await storage.getItem(indexKey)) ?? '[]');
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  };

  return {
    async get(key: string): Promise<T | null> {
      try {
        const raw = await storage.getItem(prefix + key);
        if (!raw) return null;
        const { at, value } = JSON.parse(raw) as { at: number; value: T };
        return Date.now() - at < ttlMs ? value : null;
      } catch {
        return null;
      }
    },
    /** Hata fırlatmaz: önbellek yazılamazsa uygulama önbelleksiz devam eder. */
    put(key: string, value: T): Promise<void> {
      const task = queue.then(async () => {
        const keys = [key, ...(await readIndex()).filter((k) => k !== key)];
        for (const old of keys.splice(maxEntries)) await storage.removeItem(prefix + old);
        await storage.setItem(indexKey, JSON.stringify(keys));
        await storage.setItem(prefix + key, JSON.stringify({ at: Date.now(), value }));
      }).catch(() => {});
      queue = task;
      return task;
    },
  };
}
