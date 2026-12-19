import { MONTH_NAMES } from '@/constants/date';
import { toDateKey } from '@/entryStorage';
import { useTheme } from '@/hooks/use-theme';
import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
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

const FAB_SIZE = 64;
const HOLD_MS = 750;
const BAR_MAX_WIDTH = 340;
const WINDOW_SIZE = 11;
const JUMP_WINDOW_STEPS = [1, 3, 5, WINDOW_SIZE];
const GROW_STEP_MS = 200;
const ADD_OPTIONS = [
  { id: 'today', label: 'Today' },
  { id: 'settings', label: 'Settings' },
];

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

  const squareSize = cell - GAP;
  const rows = [];
  for (let row = 0; row < item.rows; row++) {
    const cells = [];
    for (let col = 0; col < COLUMNS; col++) {
      const day = row * COLUMNS + col + 1;
      if (day > item.days) break;
      const isToday = item.year === TODAY_Y && item.month === TODAY_M && day === TODAY_D;
      const fullDate = `${day} ${MONTH_NAMES[item.month]} ${item.year}`
      const imageUri = images[toDateKey(new Date(item.year, item.month, day))];
      const hasImage = !!imageUri;
      cells.push(
        <Pressable
          key={col}
          onPress={() => onDatePress(new Date(item.year, item.month, day))}
          accessibilityRole="button"
          accessibilityLabel={fullDate}
          style={({ pressed }) => [
            styles.square,
            { width: squareSize, height: squareSize, margin: GAP / 2, backgroundColor: theme.backgroundElement },
            isToday && (hasImage
              ? [styles.squareTodayImage, { borderColor: theme.accentPrimary }]
              : { backgroundColor: theme.accentPrimary }
            ),
            pressed && { opacity: 0.8 },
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
      );
    }
    rows.push(
      <View key={row} style={{ flexDirection: 'row', height: cell, width: cell * COLUMNS, alignSelf: 'center' }}>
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

function AddButton({
  bottom,
  onPress,
  onOptionPress,
}: {
  bottom: number;
  onPress?: () => void;
  onOptionPress?: (id: string) => void;
}) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const barWidth = Math.min(width - 32, BAR_MAX_WIDTH);

  const [open, setOpen] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;

  const setBarOpen = useCallback(
    (next: boolean) => {
      setOpen(next);
      Animated.spring(progress, {
        toValue: next ? 1 : 0,
        useNativeDriver: false, // animating width can't use the native driver
        speed: 14,
        bounciness: 6,
      }).start();
    },
    [progress]
  );

  // android back button closes the bar first
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setBarOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [open, setBarOpen]);

  const animatedWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [FAB_SIZE, barWidth],
    extrapolate: 'clamp',
  });
  const plusOpacity = progress.interpolate({
    inputRange: [0, 0.4],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const optionsOpacity = progress.interpolate({
    inputRange: [0.5, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  return (
    <>
      {/* tapping anywhere outside the bar closes it */}
      {open && (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => setBarOpen(false)}
          accessibilityRole="button"
          accessibilityLabel="Close options"
        />
      )}

      <View pointerEvents="box-none" style={[styles.fabWrap, { bottom }]}>
        {/* outer view carries the shadow, the inner one clips the content to the pill shape */}
        <Animated.View
          style={[styles.fab, { width: animatedWidth, backgroundColor: theme.accentPrimary }]}
        >
          <View style={styles.fabClip}>
            <Pressable
              onPress={onPress}
              onLongPress={() => setBarOpen(true)}
              delayLongPress={HOLD_MS}
              disabled={open}
              accessibilityRole="button"
              accessibilityLabel="Add"
              accessibilityHint="Hold to show more options"
              style={({ pressed }) => [styles.fabPress, pressed && { opacity: 0.8 }]}
            >
              <Animated.View style={[styles.plus, { opacity: plusOpacity }]}>
                <ThemedView themeColor='accentSecondary' style={styles.plusH} />
                <ThemedView themeColor='accentSecondary' style={styles.plusV} />
              </Animated.View>
            </Pressable>

            <Animated.View
              pointerEvents={open ? 'auto' : 'none'}
              style={[styles.options, { opacity: optionsOpacity }]}
            >
              {ADD_OPTIONS.map((option) => (
                <Pressable
                  key={option.id}
                  onPress={() => {
                    setBarOpen(false);
                    onOptionPress?.(option.id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={option.label}
                  style={({ pressed }) => [styles.option, pressed && { opacity: 0.6 }]}
                >
                  <ThemedText
                    themeColor='accentSecondary'
                    numberOfLines={1}
                    style={styles.optionText}
                  >
                    {option.label}
                  </ThemedText>
                </Pressable>
              ))}
            </Animated.View>
          </View>
        </Animated.View>
      </View>
    </>
  );
}

export default function InfiniteCalendar({
  onAddPress,
  onOptionPress,
  onDatePress,
  images = NO_IMAGES
}: {
  onAddPress?: () => void;
  onOptionPress?: (id: string) => void;
  onDatePress?: (date: Date) => void;
  images?: Record<string, string>; // date key (YYYY-MM-DD) -> image uri
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cell = Math.floor((width - SIDE_PADDING * 2) / COLUMNS);

  const months = useMemo(() => buildMonths(FIRST, LAST, cell), [cell]);

  const listRef = useRef<FlatList<Month>>(null);

  const [windowSize, setWindowSize] = useState(WINDOW_SIZE);
  const growTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(growTimer.current), []);

  const growWindow: (step: number) => void = useCallback((step) => {
    setWindowSize(JUMP_WINDOW_STEPS[step]);
    if (step < JUMP_WINDOW_STEPS.length - 1) {
      growTimer.current = setTimeout(() => growWindow(step + 1), GROW_STEP_MS);
    }
  }, []);

  const handleOptionPress = useCallback(
    (id: string) => {
      if (id === 'today') {
        clearTimeout(growTimer.current);
        growWindow(0);
        listRef.current?.scrollToIndex({ index: RANGE, animated: false });
      }
      onOptionPress?.(id);
    },
    [onOptionPress, growWindow]
  );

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

  return (
    <ThemedView style={[styles.container]}>
      <FlatList
        ref={listRef}
        data={months}
        keyExtractor={(m) => m.key}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        initialScrollIndex={RANGE} // opens on the current month
        initialNumToRender={4}
        windowSize={windowSize}
        scrollsToTop={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
      />

      <AddButton
        bottom={insets.bottom + 24}
        onPress={onAddPress}
        onOptionPress={handleOptionPress}
      />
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
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    elevation: 6, // Android
    shadowColor: '#000', // iOS
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  fabClip: { flex: 1, borderRadius: FAB_SIZE / 2, overflow: 'hidden' },
  fabPress: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  plusH: { position: 'absolute', width: 26, height: 3, borderRadius: 2 },
  plusV: { position: 'absolute', width: 3, height: 26, borderRadius: 2 },
  options: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  option: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  optionText: { fontSize: 15, fontWeight: 600 },
});