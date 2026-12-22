import AsyncStorage from '@react-native-async-storage/async-storage';

/** Eski sürümün sınırsız büyüyen arama önbelleğini siler; profil ve geçmişe dokunmaz. */
export async function removeOldCache() {
  try {
    const old = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('etiket.search.'));
    await Promise.all(old.map((k) => AsyncStorage.removeItem(k)));
  } catch {
    // bir sonraki açılışta yeniden denenir
  }
}
