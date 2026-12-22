import { EMPTY_PROFILE, parseProfile, type Profile } from './profile.ts';
import { createStore } from './store.ts';

const store = createStore<Profile>('etiket.profile.v1', EMPTY_PROFILE, parseProfile);

/** ready: profil diskten okundu mu? Okunmadan "uyarı yok" gösterilmez. */
export function useProfile() {
  const { value, ready } = store.use();
  return { profile: value, ready, setProfile: store.set };
}
