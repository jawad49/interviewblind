import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from '../lib/session';
import { colors, palette } from '../lib/theme';

/** Web-only polish the style system can't express: font smoothing and selection colour. */
function useWebPolish() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const el = document.createElement('style');
    el.textContent = `
      html, body { background: ${colors.bg}; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility; }
      ::selection { background: ${palette.mist}; color: ${palette.ink}; }
      * { -webkit-tap-highlight-color: transparent; }
    `;
    document.head.appendChild(el);
    return () => el.remove();
  }, []);
}

export default function RootLayout() {
  useWebPolish();
  // created once per app instance
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 5000, retry: 1 } } }),
  );
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.bg },
              headerShadowVisible: false,
              headerTintColor: colors.text,
              headerTitleStyle: { color: colors.text, fontWeight: '600', fontSize: 17 },
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="index" options={{ title: 'InterviewBlind', headerShown: false }} />
            <Stack.Screen name="settings" options={{ title: 'Settings' }} />
            <Stack.Screen name="about" options={{ title: 'About' }} />
            <Stack.Screen name="jobs/new" options={{ title: 'New job' }} />
            <Stack.Screen name="jobs/[jobId]/index" options={{ title: 'Job' }} />
            <Stack.Screen name="jobs/[jobId]/interviewers" options={{ title: 'Interviewers' }} />
            <Stack.Screen name="jobs/[jobId]/candidates/new" options={{ title: 'Add candidate' }} />
            <Stack.Screen name="jobs/[jobId]/compare" options={{ title: 'Compare scores' }} />
            <Stack.Screen name="jobs/[jobId]/report" options={{ title: 'Bias report' }} />
            <Stack.Screen name="jobs/[jobId]/evaluate/[candidateId]" options={{ title: 'Score' }} />
          </Stack>
        </SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
