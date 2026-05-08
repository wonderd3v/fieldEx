import '../global.css';
import { Stack, useRouter, useSegments } from 'expo-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { AuthProvider, useAuth } from '../lib/authContext';
import { queryClient } from '../lib/queryClient';

function NavigationGuard() {
  const { token, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const inProtected = segments[0] === '(tabs)';
    if (!token && inProtected) {
      router.replace('/login');
    } else if (token && !inProtected && segments[0] !== undefined) {
      router.replace('/(tabs)/visits');
    }
  }, [token, loading, segments]);

  return null;
}

function TailwindCDN() {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (typeof document === 'undefined') return;
    if (document.getElementById('tw-cdn')) return;
    const s = document.createElement('script');
    s.id = 'tw-cdn';
    s.src = 'https://cdn.tailwindcss.com';
    document.head.appendChild(s);
  }, []);
  return null;
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <AuthProvider>
          <TailwindCDN />
          <NavigationGuard />
          <Stack screenOptions={{ headerShown: false }} />
        </AuthProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
