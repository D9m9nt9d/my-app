import { File, Paths } from 'expo-file-system';
import { Appearance } from 'react-native';

// documents/settings.json
export type ThemePreference = 'light' | 'dark' | 'system';

export const SAVE_TO_GALLERY = 'save-to-gallery';
export const COLUMN_OPTIONS = [3, 4, 5, 6, 7];

export type Settings = {
  theme: ThemePreference;
  columns: number;
  toggles: Record<string, boolean>;
};

const DEFAULT_SETTINGS: Settings = { theme: 'system', columns: 5, toggles: {} };

const settingsFile = () => new File(Paths.document, 'settings.json');

let cache: Settings | null = null;

function parse(raw: unknown): Settings {
  const data = (raw ?? {}) as Partial<Settings>;
  const theme: ThemePreference =
    data.theme === 'light' || data.theme === 'dark' ? data.theme : 'system';

  const columns =
    typeof data.columns === 'number' && COLUMN_OPTIONS.includes(data.columns) ? data.columns : 5;

  const toggles: Record<string, boolean> = {};
  if (data.toggles && typeof data.toggles === 'object') {
    for (const [id, value] of Object.entries(data.toggles)) {
      if (typeof value === 'boolean') toggles[id] = value;
    }
  }
  return { theme, columns, toggles };
}

export function loadSettings(): Settings {
  if (cache) return cache;
  try {
    const file = settingsFile();
    cache = file.exists ? parse(JSON.parse(file.textSync())) : DEFAULT_SETTINGS;
  } catch (e) {
    console.warn('Could not read settings', e);
    cache = DEFAULT_SETTINGS;
  }
  return cache;
}

export function saveSettings(settings: Settings) {
  cache = settings;
  try {
    const file = settingsFile();
    if (!file.exists) file.create();
    file.write(JSON.stringify(settings));
  } catch (e) {
    console.warn('Could not save settings', e);
  }
}

export function applyThemePreference(theme: ThemePreference) {
  Appearance.setColorScheme(theme === 'system' ? 'auto' : theme);
}