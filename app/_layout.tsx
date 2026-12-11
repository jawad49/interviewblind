import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from '../lib/session';
import { colors } from '../lib/theme';

export default function RootLayout() {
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
              headerStyle: { backgroundColor: '#FFFFFF' },
              headerTintColor: colors.primary,
              headerTitleStyle: { color: colors.text, fontWeight: '700' },
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="index" options={{ title: 'InterviewBlind' }} />
            <Stack.Screen name="settings" options={{ title: 'Settings' }} />
            <Stack.Screen name="about" options={{ title: 'About' }} />
            <Stack.Screen name="jobs/new" options={{ title: 'Create job' }} />
            <Stack.Screen name="jobs/[jobId]/index" options={{ title: 'Job' }} />
            <Stack.Screen name="jobs/[jobId]/interviewers" options={{ title: 'Interviewers' }} />
            <Stack.Screen name="jobs/[jobId]/candidates/new" options={{ title: 'Add candidate' }} />
            <Stack.Screen name="jobs/[jobId]/compare" options={{ title: 'Compare scores' }} />
            <Stack.Screen name="jobs/[jobId]/report" options={{ title: 'Bias report' }} />
            <Stack.Screen name="jobs/[jobId]/evaluate/[candidateId]" options={{ title: 'Evaluate' }} />
          </Stack>
        </SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
