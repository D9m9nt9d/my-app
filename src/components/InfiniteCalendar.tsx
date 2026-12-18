import { MONTH_NAMES } from '@/constants/date';
import { toDateKey } from '@/entryStorage';
import { useTheme } from '@/hooks/use-theme';
import { Image } from 'expo-image';
import { memo, useCallback, useMemo, useRef } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

const COLUMNS = 5; // squares per row
const GAP = 4; // space between squares
const SIDE_PADDING = 4; // x padding
const HEADER_H = 72; // month label height

type Month = {
  key: string;
  year: number;
  month: number; // 0-11
  days: number;
  rows: number;
  height: number;
  offset: number; // height offset
};

const NO_IMAGES: Record<string, string> = {};

const today = new Date();
const TODAY_Y = today.getFullYear();
const TODAY_M = today.getMonth();
const TODAY_D = today.getDate();
const CURRENT_ABS = TODAY_Y * 12 + TODAY_M; // absolute month index

const RANGE = 2400; // 200 years in each direction
const FIRST = CURRENT_ABS - RANGE;
const LAST = CURRENT_ABS + RANGE;

// Builds months from absolute first index to last, with computed heights/offsets based on cell
function buildMonths(first: number, last: number, cell: number): Month[] {
  const out: Month[] = [];
  let offset = 0;
  for (let abs = first; abs <= last; abs++) {
    const year = Math.floor(abs / 12);
    const month = abs % 12;
    const days = new Date(year, month + 1, 0).getDate();
    const rows = Math.ceil(days / COLUMNS);
    const height = HEADER_H + rows * cell;
    out.push({ key: `${year}-${month}`, year, month, days, rows, height, offset });
    offset += height;
  }
  return out;
}

type MonthSectionProps = {
  item: Month;
  cell: number;
  images: Record<string, string>;
  onDatePress: (date: Date) => void;
};

// the images map is shared by all months, so a plain memo would re-render every
// mounted month whenever any single day changes; only compare this month's days
function sameMonthProps(prev: MonthSectionProps, next: MonthSectionProps) {
  if (
    prev.item !== next.item ||
    prev.cell !== next.cell ||
    prev.onDatePress !== next.onDatePress
  ) {
    return false;
  }
  if (prev.images === next.images) return true;
  for (let day = 1; day <= next.item.days; day++) {
    const key = toDateKey(new Date(next.item.year, next.item.month, day));
    if (prev.images[key] !== next.images[key]) return false;
  }
  return true;
}

// memo: already-rendered months skip re-rendering when more months get loaded
const MonthSection = memo(function MonthSection({
  item,
  cell,
  images,
  onDatePress,
}: {
  item: Month;
  cell: number;
  images: Record<string, string>;
  onDatePress: (date: Date) => void;
}) {
  const theme = useTheme()

  const style = { width: cell, height: cell, padding: GAP / 2 }
  const rows = [];
  for (let row = 0; row < item.rows; row++) {
    const cells = [];
    for (let col = 0; col < COLUMNS; col++) {
      const day = row * COLUMNS + col + 1;
      const valid = day <= item.days; // draw empty squares if its not an actual date, because of center alignment
      if (valid) {
        const isToday = item.year === TODAY_Y && item.month === TODAY_M && day === TODAY_D;
        const fullDate = `${day} ${MONTH_NAMES[item.month]} ${item.year}`
        const imageUri = images[toDateKey(new Date(item.year, item.month, day))];
        const hasImage = !!imageUri;
        cells.push(
          <View key={col} style={style}>
            <Pressable
              onPress={() => onDatePress(new Date(item.year, item.month, day))}
              accessibilityRole="button"
              accessibilityLabel={fullDate}
              style={({ pressed }) => [styles.square, { backgroundColor: theme.backgroundElement },
              isToday && (hasImage
                ? [styles.squareTodayImage, { borderColor: theme.accentPrimary }]
                : { backgroundColor: theme.accentPrimary }
              ),
              pressed && { opacity: 0.8 }
              ]}
            >
              {hasImage
                ? (<Image
                  source={{ uri: imageUri }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  recyclingKey={imageUri}
                />)
                : (<ThemedText
                  type='custom'
                  style={[
                    styles.dayText,
                    isToday && [styles.dayTextToday, { color: theme.accentSecondary }],
                  ]}
                >{day}
                </ThemedText>)
              }
            </Pressable>
          </View>
        );
      } else {
        cells.push(
          <View key={col} style={style} />
        );
      }
    }
    rows.push(
      <View key={row} style={{ flexDirection: 'row', height: cell, alignSelf: 'center' }}>
        {cells}
      </View>
    );
  }

  return (
    <View style={{ height: item.height }}>
      <View style={styles.header}>
        <ThemedText type='custom' style={styles.monthText}>{MONTH_NAMES[item.month]}</ThemedText>
        <ThemedText type='custom' style={styles.yearText}>{item.year}</ThemedText>
      </View>
      {rows}
    </View>
  );
}, sameMonthProps);

export default function InfiniteCalendar({
  onAddPress,
  onDatePress,
  images = NO_IMAGES
}: {
  onAddPress?: () => void;
  onDatePress?: (date: Date) => void;
  images?: Record<string, string>; // date key (YYYY-MM-DD) -> image uri
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cell = Math.floor((width - SIDE_PADDING * 2) / COLUMNS);

  const months = useMemo(() => buildMonths(FIRST, LAST, cell), [cell]);

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({
      length: months[index].height,
      offset: months[index].offset,
      index,
    }),
    [months]
  );

  // stable function so FlatList doesnt see a new renderItem on every render
  // keep the latest onDatePress in a ref so the handler below stays stable,
  // otherwise an inline callback from the parent would break MonthSection's memo
  const onDatePressRef = useRef(onDatePress);
  onDatePressRef.current = onDatePress;
  const handleDatePress = useCallback(
    (date: Date) => onDatePressRef.current?.(date),
    []
  );

  const renderItem = useCallback(
    ({ item }: { item: Month }) => (
      <MonthSection item={item} cell={cell} images={images} onDatePress={handleDatePress} />
    ),
    [cell, images, handleDatePress]
  );

  // , { paddingTop: insets.top, paddingBottom: insets.bottom }

  const theme = useTheme()

  return (
    <ThemedView style={[styles.container]}>
      <FlatList
        data={months}
        keyExtractor={(m) => m.key}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        initialScrollIndex={RANGE} // opens on the current month
        initialNumToRender={4}
        windowSize={11}
        scrollsToTop={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
      />

      <View
        pointerEvents="box-none"
        style={[styles.fabWrap, { bottom: insets.bottom + 24 }]}
      >
        <Pressable
          onPress={onAddPress}
          accessibilityRole="button"
          accessibilityLabel="Add"
          style={({ pressed }) => [styles.fab, pressed && { opacity: 0.8 }, { backgroundColor: theme.accentPrimary }]}
        >
          <ThemedView themeColor='accentSecondary' style={styles.plusH} />
          <ThemedView themeColor='accentSecondary' style={styles.plusV} />
        </Pressable>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: SIDE_PADDING },
  header: {
    height: HEADER_H,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingBottom: 12,
  },
  square: {
    flex: 1,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  squareTodayImage: { borderWidth: 2 },
  monthText: { fontSize: 28, fontWeight: 700 },
  yearText: { fontSize: 28, fontWeight: 400, opacity: 0.8, marginLeft: 8 },
  dayText: { fontSize: 18 },
  dayTextToday: { fontWeight: 600 },
  fabWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  fab: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6, // Android
    shadowColor: '#000', // iOS
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  plusH: { position: 'absolute', width: 26, height: 3, borderRadius: 2 },
  plusV: { position: 'absolute', width: 3, height: 26, borderRadius: 2 },
});