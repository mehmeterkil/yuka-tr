import { Alert, Platform } from 'react-native';

/** Geri alınamayan işlemlerden önce sorulan onay. */
export function confirm({ title, message, action }: { title: string; message: string; action: string }, onYes: () => void) {
  if (Platform.OS === 'web') { // Alert web'de çalışmaz
    if (globalThis.confirm(`${title}\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onYes },
  ]);
}
