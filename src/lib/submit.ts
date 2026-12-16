// Bulunamayan ürünü fotoğraflarıyla gönderme.
// Fotoğraflar cihazda küçültülür (uzun kenar 1280 px, JPEG %60): ürün başına
// toplam birkaç yüz KB mobil veri gider. Okuma sunucuda, toplu ve arka planda yapılır.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { authHeaders, dbProduct, functionUrl, submissionStatus } from './supabase.ts';

export const SUBMIT_API = functionUrl('submit-product');
export const PHOTO_SLOTS = ['front', 'ingredients', 'nutrition'] as const;
export type PhotoSlot = (typeof PHOTO_SLOTS)[number];

const LONG_EDGE = 1280;
const QUALITY = 0.6;
const DEVICE_KEY = 'etiket.device.v1';

/** Fotoğrafı küçültüp sıkıştırır; yeni dosyanın adresini döndürür. */
export async function shrink(uri: string, width: number, height: number): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > LONG_EDGE) ctx.resize(width >= height ? { width: LONG_EDGE } : { height: LONG_EDGE });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ compress: QUALITY, format: SaveFormat.JPEG });
  return out.uri;
}

/** Günlük gönderim sınırı için cihaza özgü rastgele kimlik (kişisel veri içermez). */
async function deviceId(): Promise<string> {
  const saved = await AsyncStorage.getItem(DEVICE_KEY);
  if (saved) return saved;
  const id = Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join('-');
  await AsyncStorage.setItem(DEVICE_KEY, id);
  return id;
}

export type SubmitResult = 'pending' | 'queued' | 'done' | 'exists' | 'limit';

export async function submitProduct(code: string, photos: Record<PhotoSlot, string>): Promise<SubmitResult> {
  if (!SUBMIT_API) throw new Error('not-configured');
  // Önce sor: ürün zaten varsa ya da gönderildiyse fotoğraflar boşuna yüklenmesin.
  const [existing, status] = await Promise.all([dbProduct(code).catch(() => null), submissionStatus(code).catch(() => null)]);
  if (existing) return 'exists';
  if (status === 'pending' || status === 'queued') return status;
  const form = new FormData();
  form.append('code', code);
  form.append('device', await deviceId());
  for (const slot of PHOTO_SLOTS) {
    if (Platform.OS === 'web') {
      form.append(slot, await (await fetch(photos[slot])).blob(), `${slot}.jpg`);
    } else {
      // React Native, dosyayı adresinden okuyup gönderir.
      form.append(slot, { uri: photos[slot], name: `${slot}.jpg`, type: 'image/jpeg' } as unknown as Blob);
    }
  }
  const res = await fetch(SUBMIT_API, { method: 'POST', headers: authHeaders(), body: form });
  if (res.status === 429) return 'limit';
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { status: SubmitResult | 'failed' };
  if (data.status === 'failed') throw new Error('failed');
  return data.status;
}
