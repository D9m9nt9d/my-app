import { useTheme } from '@/hooks/use-theme';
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

type Props = {
  onBack?: () => void;
};

export default function UserSettings({ onBack }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [values, setValues] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SETTINGS.map((s) => [s.id, s.defaultValue]))
  );

  const toggle = (id: string, value: boolean) =>
    setValues((prev) => ({ ...prev, [id]: value }));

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

        <ThemedText style={styles.title}>Settings</ThemedText>

        <ThemedView themeColor='backgroundElement' style={styles.card}>
          {SETTINGS.map((setting, index) => {
            const value = values[setting.id]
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