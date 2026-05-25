import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

// expo-secure-store is native-only; fall back to localStorage on web
const webStorage = {
  get: (key: string): Promise<string | null> => {
    try { return Promise.resolve(localStorage.getItem(key)) } catch { return Promise.resolve(null) }
  },
  set: (key: string, value: string): Promise<void> => {
    try { localStorage.setItem(key, value) } catch { /* quota / private mode */ }
    return Promise.resolve()
  },
  delete: (key: string): Promise<void> => {
    try { localStorage.removeItem(key) } catch { /* ignore */ }
    return Promise.resolve()
  },
}

export const Storage = Platform.OS === 'web'
  ? webStorage
  : {
      get: (key: string): Promise<string | null> => SecureStore.getItemAsync(key),
      set: (key: string, value: string): Promise<void> => SecureStore.setItemAsync(key, value),
      delete: (key: string): Promise<void> => SecureStore.deleteItemAsync(key),
    }
