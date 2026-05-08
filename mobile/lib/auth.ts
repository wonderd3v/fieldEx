import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'fieldex.jwt';
const USER_KEY = 'fieldex.user';

const isWeb = Platform.OS === 'web';

const get = async (key: string): Promise<string | null> => {
  if (isWeb) return localStorage.getItem(key);
  return SecureStore.getItemAsync(key);
};

const set = async (key: string, value: string): Promise<void> => {
  if (isWeb) { localStorage.setItem(key, value); return; }
  return SecureStore.setItemAsync(key, value);
};

const remove = async (key: string): Promise<void> => {
  if (isWeb) { localStorage.removeItem(key); return; }
  return SecureStore.deleteItemAsync(key);
};

export const saveToken = (token: string) => set(TOKEN_KEY, token);
export const getToken = () => get(TOKEN_KEY);
export const clearToken = () => remove(TOKEN_KEY);

export const saveUser = (user: object) => set(USER_KEY, JSON.stringify(user));
export const getUser = async <T>(): Promise<T | null> => {
  const raw = await get(USER_KEY);
  return raw ? (JSON.parse(raw) as T) : null;
};
export const clearUser = () => remove(USER_KEY);
