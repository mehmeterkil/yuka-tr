// Günlük okuma sınırı ve bildirimler için rastgele cihaz kimliği. Kişisel veri içermez;
// uygulama silinince o da silinir.
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'nevar.device.v1';
let pending: Promise<string> | null = null;

const create = () => Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10).padEnd(8, '0')).join('-');

export function deviceId(): Promise<string> {
  pending ??= (async () => {
    const saved = await AsyncStorage.getItem(KEY).catch(() => null);
    if (saved) return saved;
    const id = create();
    await AsyncStorage.setItem(KEY, id).catch(() => {});
    return id;
  })();
  return pending;
}
