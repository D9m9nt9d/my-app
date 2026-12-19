import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { applyThemePreference, loadSettings } from '@/settingsStorage';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Appearance, ColorSchemeName } from 'react-native';

const applyBackground = (scheme: ColorSchemeName | null) =>
  SystemUI.setBackgroundColorAsync(
    scheme === 'dark' ? Colors.dark.background : Colors.light.background
  );

applyThemePreference(loadSettings().theme);
applyBackground(Appearance.getColorScheme());

export default function RootLayout() {
  const colorScheme = useColorScheme();

  useEffect(() => {
    applyBackground(colorScheme);
  }, [colorScheme]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="edit-date" />
        <Stack.Screen name="settings" />
      </Stack>
    </ThemeProvider>
  );
}