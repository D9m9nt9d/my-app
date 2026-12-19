import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import {
  applyThemePreference,
  COLUMN_OPTIONS,
  loadSettings,
  saveSettings,
  Settings,
  ThemePreference,
} from '@/settingsStorage';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

type ToggleSetting = {
  id: string;
  label: string;
  description: string;
  defaultValue: boolean;
};

// placeholders, replace with the real settings later
const SETTINGS: ToggleSetting[] = [
  { id: 'setting-1', label: 'Placeholder setting 1', description: 'This setting is very important, because it does a lot of stuff', defaultValue: true },
  { id: 'setting-2', label: 'Placeholder setting 2', description: 'Lorem ipsum dolor sit amet, consectetur adipisicing elit. Voluptatibus sunt explicabo, harum eveniet consectetur debitis? Nesciunt rerum odio eaque, minus, enim eligendi veritatis repudiandae aut repellat optio id quis animi.', defaultValue: false },
  { id: 'setting-3', label: 'Placeholder setting 3', description: 'Description of what this does', defaultValue: false },
  { id: 'setting-4', label: 'Placeholder setting 4', description: 'Short description of what this does', defaultValue: true },
];

const COLUMN_LABELS = COLUMN_OPTIONS.map((n) => ({ id: n, label: String(n) }));

const THEME_OPTIONS: { id: ThemePreference; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'Automatic' },
];

type Props = {
  onBack?: () => void;
};

export default function UserSettings({ onBack }: Props) {
  const theme = useTheme();
  const scheme = useColorScheme();
  const insets = useSafeAreaInsets();

  const [settings, setSettings] = useState<Settings>(loadSettings);

  const update = (next: Settings) => {
    setSettings(next);
    saveSettings(next);
  };

  const setThemePreference = (themePreference: ThemePreference) => {
    applyThemePreference(themePreference);
    update({ ...settings, theme: themePreference });
  };

  const setColumns = (columns: number) => update({ ...settings, columns });

  const toggle = (id: string, value: boolean) =>
    update({ ...settings, toggles: { ...settings.toggles, [id]: value } });

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingHorizontal: 16,
          paddingBottom: insets.bottom + 24,
        }}
        showsVerticalScrollIndicator={false}
      >
        {onBack && (
          <Pressable
            onPress={onBack}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={styles.back}
          >
            <ThemedText themeColor='accentPrimary' style={styles.backText}>‹ Back</ThemedText>
          </Pressable>
        )}

        <ThemedText key={`title-${scheme}`} style={styles.title}>Settings</ThemedText>

        <ThemedView themeColor='backgroundElement' style={[styles.card, styles.themeCard]}>
          <ThemedText key={`label-${scheme}`} style={styles.label}>Theme</ThemedText>
          <ThemedText key={`desc-${scheme}`} themeColor='textSecondary' type='small'>
            Automatic uses your phone's light or dark setting
          </ThemedText>
          <ThemedView themeColor='backgroundSelected' style={styles.segments}>
            {THEME_OPTIONS.map((option) => {
              const selected = settings.theme === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => setThemePreference(option.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${option.label} theme`}
                  style={[
                    styles.segment,
                    selected && { backgroundColor: theme.accentPrimary },
                  ]}
                >
                  <ThemedText
                    themeColor={selected ? 'accentSecondary' : 'text'}
                    style={styles.segmentText}
                  >
                    {option.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </ThemedView>
        </ThemedView>

        <ThemedView themeColor='backgroundElement' style={[styles.card, styles.themeCard]}>
          <ThemedText style={styles.label}>Squares per row</ThemedText>
          <ThemedText themeColor='textSecondary' type='small'>
            How many dates fit in one row of the calendar
          </ThemedText>
          <ThemedView themeColor='backgroundSelected' style={styles.segments}>
            {COLUMN_LABELS.map((option) => {
              const selected = settings.columns === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => setColumns(option.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${option.label} squares per row`}
                  style={[
                    styles.segment,
                    selected && { backgroundColor: theme.accentPrimary },
                  ]}
                >
                  <ThemedText
                    themeColor={selected ? 'accentSecondary' : 'text'}
                    style={styles.segmentText}
                  >
                    {option.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </ThemedView>
        </ThemedView>

        <ThemedView themeColor='backgroundElement' style={styles.card}>
          {SETTINGS.map((setting, index) => {
            const value = settings.toggles[setting.id] ?? setting.defaultValue
            return (
              <View
                key={setting.id}
                style={[
                  styles.row,
                  index < SETTINGS.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: theme.backgroundSelected,
                  },
                ]}
              >
                <View style={styles.rowText}>
                  <ThemedText style={styles.label} >{setting.label}</ThemedText>
                  <ThemedText themeColor='textSecondary' type='small'>
                    {setting.description}
                  </ThemedText>
                </View>
                <Switch
                  value={value}
                  onValueChange={(value) => toggle(setting.id, value)}
                  trackColor={{ true: theme.accentPrimary, false: theme.track }}
                  thumbColor={value ? theme.accentSecondary : theme.thumb}
                  accessibilityLabel={setting.label}
                />
              </View>
            )
          })}
        </ThemedView>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  back: { alignSelf: 'flex-start', marginBottom: 8 },
  backText: { fontSize: 17, fontWeight: '600' },
  title: { fontSize: 30, lineHeight: 34, fontWeight: '700', marginBottom: 16 },
  card: { borderRadius: 14, overflow: 'hidden' },
  themeCard: { padding: 16, marginBottom: 16 },
  segments: { flexDirection: 'row', borderRadius: 10, padding: 3, marginTop: 12 },
  segment: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
  segmentText: { fontWeight: 600 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowText: { flex: 1 },
  label: { fontWeight: 600, marginBottom: 1 },
});