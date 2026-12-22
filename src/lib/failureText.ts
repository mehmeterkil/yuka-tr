import type { Failure } from './http.ts';

/** Ürün getirilemediğinde ya da aranamadığında gösterilen sebep. */
export const FAILURE_TEXT: Record<Failure['kind'], { title: string; body: string }> = {
  offline: { title: 'Bağlantı kurulamadı.', body: 'İnternet bağlantınızı kontrol edip tekrar deneyin.' },
  timeout: { title: 'Yanıt çok uzun sürdü.', body: 'Ürün veritabanı şu an yavaş. Birazdan tekrar deneyin.' },
  server: { title: 'Ürün veritabanı yanıt vermiyor.', body: 'Sorun internetinizde değil. Birkaç dakika sonra tekrar deneyin.' },
};
