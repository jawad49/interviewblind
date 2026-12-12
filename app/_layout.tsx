import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from '../lib/session';
import { DialogHost } from '../components/Dialog';
import { GlobalNav, TabBar } from '../components/GlobalNav';
import { ScrollProvider } from '../lib/scroll';
import { colors } from '../lib/theme';
import { ThemeProvider, useTheme } from '../lib/themeMode';

export default function RootLayout() {
  // created once per app instance
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 5000, retry: 1 } } }),
  );
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <ThemeProvider>
            <ScrollProvider>
              <Shell />
            </ScrollProvider>
          </ThemeProvider>
        </SessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

/** Global nav on top; each page draws its own large title and back link, apple.com-style. */
function Shell() {
  const { resolved } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={resolved === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="index" options={{ title: 'InterviewBlind' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="about" options={{ title: 'How it works' }} />
        <Stack.Screen name="jobs/new" options={{ title: 'New job' }} />
        <Stack.Screen name="jobs/[jobId]/index" options={{ title: 'Job' }} />
        <Stack.Screen name="jobs/[jobId]/interviewers" options={{ title: 'Interviewers' }} />
        <Stack.Screen name="jobs/[jobId]/candidates/new" options={{ title: 'Add candidate' }} />
        <Stack.Screen name="jobs/[jobId]/compare" options={{ title: 'Compare scores' }} />
        <Stack.Screen name="jobs/[jobId]/report" options={{ title: 'Bias report' }} />
        <Stack.Screen name="jobs/[jobId]/evaluate/[candidateId]" options={{ title: 'Score' }} />
      </Stack>
      <GlobalNav />
      <TabBar />
      <DialogHost />
    </View>
  );
}
