import { File, Paths } from 'expo-file-system';
import { Appearance } from 'react-native';

// documents/settings.json
export type ThemePreference = 'light' | 'dark' | 'system';

export const SAVE_TO_GALLERY = 'save-to-gallery';
export const HAPTICS = 'haptics';
export const CONFIRM_DISCARD = 'confirm-discard';
export const HIGHLIGHT_STORY = 'highlight-story';
export const WEEKDAY_LETTERS = 'weekday-letters';
export const DIM_EMPTY_DAYS = 'dim-empty-days';
export const DAILY_REMINDER = 'daily-reminder';

export const TOGGLE_DEFAULTS: Record<string, boolean> = {
  [SAVE_TO_GALLERY]: false,
  [HAPTICS]: true,
  [CONFIRM_DISCARD]: true,
  [HIGHLIGHT_STORY]: false,
  [WEEKDAY_LETTERS]: false,
  [DIM_EMPTY_DAYS]: false,
  [DAILY_REMINDER]: false,
};

export type CalendarStyle = 'classic' | 'minimal';
export const COLUMN_OPTIONS = [3, 4, 5, 6, 7];

export type Settings = {
  theme: ThemePreference;
  columns: number;
  calendarStyle: CalendarStyle;
  toggles: Record<string, boolean>;
};

const DEFAULT_SETTINGS: Settings = { theme: 'system', columns: 5, calendarStyle: 'classic', toggles: {} };

const settingsFile = () => new File(Paths.document, 'settings.json');

let cache: Settings | null = null;

function parse(raw: unknown): Settings {
  const data = (raw ?? {}) as Partial<Settings>;
  const theme: ThemePreference =
    data.theme === 'light' || data.theme === 'dark' ? data.theme : 'system';

  const columns =
    typeof data.columns === 'number' && COLUMN_OPTIONS.includes(data.columns) ? data.columns : 5;

  const calendarStyle: CalendarStyle = data.calendarStyle === 'minimal' ? 'minimal' : 'classic';

  const toggles: Record<string, boolean> = {};
  if (data.toggles && typeof data.toggles === 'object') {
    for (const [id, value] of Object.entries(data.toggles)) {
      if (typeof value === 'boolean') toggles[id] = value;
    }
  }
  return { theme, columns, calendarStyle, toggles };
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

export const isEnabled = (id: string) =>
  loadSettings().toggles[id] ?? TOGGLE_DEFAULTS[id] ?? false;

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
  // the build tool also loads the layout in a web-like environment that has no setColorScheme
  if (typeof Appearance.setColorScheme !== 'function') return;
  Appearance.setColorScheme(theme === 'system' ? 'auto' : theme);
}