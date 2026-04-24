import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'fieldex.jwt';
const USER_KEY = 'fieldex.user';

export const saveToken = (token: string) => SecureStore.setItemAsync(TOKEN_KEY, token);
export const getToken = () => SecureStore.getItemAsync(TOKEN_KEY);
export const clearToken = () => SecureStore.deleteItemAsync(TOKEN_KEY);

export const saveUser = (user: object) =>
  SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));

export const getUser = async <T>(): Promise<T | null> => {
  const raw = await SecureStore.getItemAsync(USER_KEY);
  return raw ? (JSON.parse(raw) as T) : null;
};

export const clearUser = () => SecureStore.deleteItemAsync(USER_KEY);
