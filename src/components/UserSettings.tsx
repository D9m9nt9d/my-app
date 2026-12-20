import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import {
  applyThemePreference,
  COLUMN_OPTIONS,
  loadSettings,
  SAVE_TO_GALLERY,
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

const SETTINGS: ToggleSetting[] = [
  { id: SAVE_TO_GALLERY, label: 'Save photos to gallery', description: 'Photos you take with the plus button are also saved to your phone gallery. It\'s a copy, so deleting them later won\'t affect the app', defaultValue: false },
];

const COLUMN_LABELS = COLUMN_OPTIONS.map((n) => ({ id: n, label: String(n) }));

const THEME_OPTIONS: { id: ThemePreference; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'Automatic' },
];

type SegmentedSettingProps<T extends string | number> = {
  label: string;
  description: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

function SegmentedSetting<T extends string | number>({
  label,
  description,
  options,
  value,
  onChange,
}: SegmentedSettingProps<T>) {
  const theme = useTheme();
  const scheme = useColorScheme();

  return (
    <ThemedView themeColor='backgroundElement' style={[styles.card, styles.themeCard]}>
      <ThemedText key={`label-${scheme}`} style={styles.label}>{label}</ThemedText>
      <ThemedText key={`desc-${scheme}`} themeColor='textSecondary' type='small'>
        {description}
      </ThemedText>
      <ThemedView themeColor='backgroundSelected' style={styles.segments}>
        {options.map((option) => {
          const selected = value === option.id;
          return (
            <Pressable
              key={option.id}
              onPress={() => onChange(option.id)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${label}: ${option.label}`}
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
  );
}

function ToggleSettings({
  values,
  onChange,
}: {
  values: Record<string, boolean>;
  onChange: (id: string, value: boolean) => void;
}) {
  const theme = useTheme();

  return (
    <ThemedView themeColor='backgroundElement' style={styles.card}>
      {SETTINGS.map((setting, index) => {
        const value = values[setting.id] ?? setting.defaultValue;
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
              <ThemedText style={styles.label}>{setting.label}</ThemedText>
              <ThemedText themeColor='textSecondary' type='small'>
                {setting.description}
              </ThemedText>
            </View>
            <Switch
              value={value}
              onValueChange={(next) => onChange(setting.id, next)}
              trackColor={{ true: theme.accentPrimary, false: theme.track }}
              thumbColor={value ? theme.accentSecondary : theme.thumb}
              accessibilityLabel={setting.label}
            />
          </View>
        );
      })}
    </ThemedView>
  );
}

type Props = {
  onBack?: () => void;
};

export default function UserSettings({ onBack }: Props) {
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

        <SegmentedSetting
          label="Theme"
          description="Automatic uses your phone's light or dark setting"
          options={THEME_OPTIONS}
          value={settings.theme}
          onChange={setThemePreference}
        />

        <SegmentedSetting
          label="Squares per row"
          description="How many dates fit in one row of the calendar"
          options={COLUMN_LABELS}
          value={settings.columns}
          onChange={setColumns}
        />

        <ToggleSettings
          values={settings.toggles}
          onChange={toggle}
        />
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