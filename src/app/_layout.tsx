import { Colors } from '@/constants/theme';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SystemUI from 'expo-system-ui';
import { Appearance, useColorScheme } from 'react-native';

SystemUI.setBackgroundColorAsync(
  Appearance.getColorScheme() === 'dark' ? Colors.dark.background : Colors.light.background
);

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="edit-date" />
      </Stack>
    </ThemeProvider>
  );
}