import { View, type ViewProps } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { ThemeColor } from '../constants/theme';

export type ThemedViewProps = ViewProps & {
  themeColor?: ThemeColor;
};

export function ThemedView({ style, themeColor, ...otherProps }: ThemedViewProps) {
  const theme = useTheme();

  return <View style={[{ backgroundColor: theme[themeColor ?? 'background'] }, style]} {...otherProps} />;
}
