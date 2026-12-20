import { MONTH_NAMES, WEEKDAY_NAMES } from '@/constants/date';
import { toDateKey } from '@/entryStorage';
import { hapticHold, hapticTap } from '@/haptics';
import { useTheme } from '@/hooks/use-theme';
import type { CalendarStyle } from '@/settingsStorage';
import { FlashList, FlashListRef } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  BackHandler,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

const GAP = 4; // space between squares
const SIDE_PADDING = 4; // x padding
const HEADER_H = 72; // month label height

const FAB_SIZE = 64;
const HOLD_MS = 500;
const BAR_MAX_WIDTH = 340;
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
};

const NO_IMAGES: Record<string, string> = {};
const NO_STORIES: Record<string, boolean> = {};

const getTodayValue = () => {
  const now = new Date();
  return now.getFullYear() * 10000 + now.getMonth() * 100 + now.getDate();
};
const monthOfValue = (value: number) => Math.floor(value / 10000) * 12 + Math.floor((value % 10000) / 100);

// stays correct when the day changes while the app is open
function useTodayValue() {
  const [value, setValue] = useState(getTodayValue);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => setValue(getTodayValue());
    const scheduleMidnight = () => {
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
      timer = setTimeout(() => {
        refresh();
        scheduleMidnight();
      }, midnight.getTime() - now.getTime());
    };
    scheduleMidnight();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
        clearTimeout(timer);
        scheduleMidnight();
      }
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);

  return value;
}

const CURRENT_ABS = monthOfValue(getTodayValue()); // absolute month index at launch

const RANGE = 600; // 200 years in each direction
const FIRST = CURRENT_ABS - RANGE;
const LAST = CURRENT_ABS + RANGE;

// Builds months from absolute first index to last, with heights based on cell
function buildMonths(first: number, last: number, cell: number, columns: number): Month[] {
  const out: Month[] = [];
  for (let abs = first; abs <= last; abs++) {
    const year = Math.floor(abs / 12);
    const month = abs % 12;
    const days = new Date(year, month + 1, 0).getDate();
    const rows = Math.ceil(days / columns);
    const height = HEADER_H + rows * cell;
    out.push({ key: `${year}-${month}`, year, month, days, rows, height });
  }
  return out;
}

type MonthSectionProps = {
  item: Month;
  cell: number;
  columns: number;
  calendarStyle: CalendarStyle;
  todayValue: number;
  weekdayLetters: boolean;
  highlightStories: boolean;
  dimEmpty: boolean;
  images: Record<string, string>;
  stories: Record<string, boolean>;
  onDatePress: (date: Date) => void;
};

// the images map is shared by all months, so a plain memo would re-render every
// mounted month whenever any single day changes; only compare this month's days
function sameMonthProps(prev: MonthSectionProps, next: MonthSectionProps) {
  if (
    prev.item !== next.item ||
    prev.cell !== next.cell ||
    prev.columns !== next.columns ||
    prev.calendarStyle !== next.calendarStyle ||
    prev.todayValue !== next.todayValue ||
    prev.weekdayLetters !== next.weekdayLetters ||
    prev.highlightStories !== next.highlightStories ||
    prev.dimEmpty !== next.dimEmpty ||
    prev.onDatePress !== next.onDatePress
  ) {
    return false;
  }
  if (prev.images === next.images && prev.stories === next.stories) return true;
  for (let day = 1; day <= next.item.days; day++) {
    const key = toDateKey(new Date(next.item.year, next.item.month, day));
    if (prev.images[key] !== next.images[key]) return false;
    if (prev.stories[key] !== next.stories[key]) return false;
  }
  return true;
}

// memo: already-rendered months skip re-rendering when more months get loaded
const MonthSection = memo(function MonthSection({
  item,
  cell,
  columns,
  calendarStyle,
  todayValue,
  weekdayLetters,
  highlightStories,
  dimEmpty,
  images,
  stories,
  onDatePress,
}: {
  item: Month;
  cell: number;
  columns: number;
  calendarStyle: CalendarStyle;
  todayValue: number;
  weekdayLetters: boolean;
  highlightStories: boolean;
  dimEmpty: boolean;
  images: Record<string, string>;
  stories: Record<string, boolean>;
  onDatePress: (date: Date) => void;
}) {
  const theme = useTheme()

  const squareSize = cell - GAP;
  const style = { width: squareSize, height: squareSize, margin: GAP / 2 }

  const todayY = Math.floor(todayValue / 10000);
  const todayM = Math.floor((todayValue % 10000) / 100);
  const todayD = todayValue % 100;

  const minimal = calendarStyle === 'minimal';

  const rows = [];
  for (let row = 0; row < item.rows; row++) {
    const cells = [];
    for (let col = 0; col < columns; col++) {
      const day = row * columns + col + 1;
      if (day > item.days) break;
      
      const isToday = item.year === todayY && item.month === todayM && day === todayD;
      const fullDate = `${day} ${MONTH_NAMES[item.month]} ${item.year}`
      const dateKey = toDateKey(new Date(item.year, item.month, day));
      const imageUri = images[dateKey];
      const hasImage = !!imageUri;
      const hasStory = !!stories[dateKey];
      const letter = weekdayLetters
        ? WEEKDAY_NAMES[new Date(item.year, item.month, day).getDay()][0]
        : null;
      
      cells.push(
        <Pressable
          key={col}
          onPress={() => onDatePress(new Date(item.year, item.month, day))}
          accessibilityRole="button"
          accessibilityLabel={fullDate}
          style={({ pressed }) => [
            styles.square,
            style,
            minimal
              ? { borderRadius: squareSize / 2, backgroundColor: 'transparent' }
              : { backgroundColor: theme.backgroundElement },
            isToday && (hasImage
              ? [styles.squareTodayImage, { borderColor: theme.accentPrimary }]
              : { backgroundColor: theme.accentPrimary }
            ),
            dimEmpty && !hasImage && !hasStory && !isToday && styles.squareDimmed,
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
            : (<>
              <ThemedText
                type='custom'
                style={[
                  styles.dayText,
                  minimal && { color: theme.textSecondary },
                  isToday && [styles.dayTextToday, { color: theme.accentSecondary }],
                ]}
              >{day}
              </ThemedText>
              {letter && (
                <ThemedText
                  type='custom'
                  style={[
                    styles.weekdayLetter,
                    { color: isToday ? theme.accentSecondary : theme.textSecondary },
                  ]}
                >{letter}
                </ThemedText>
              )}
            </>)
          }
          {highlightStories && hasStory && (
            <View
              style={[
                styles.storyDot,
                { backgroundColor: isToday && !hasImage ? theme.accentSecondary : theme.accentPrimary },
                hasImage && styles.storyDotOnImage,
              ]}
            />
          )}
        </Pressable>
      );
    }
    rows.push(
      <View key={row} style={{ flexDirection: 'row', height: cell, width: cell * columns, alignSelf: 'center' }}>
        {cells}
      </View>
    );
  }

  return (
    <View style={{ height: item.height }}>
      <View
        style={[
          styles.header,
          minimal && [styles.headerMinimal, { borderBottomColor: theme.backgroundSelected }],
        ]}
      >
        <ThemedText type='custom' style={minimal ? styles.monthTextMinimal : styles.monthText}>
          {minimal ? MONTH_NAMES[item.month].toUpperCase() : MONTH_NAMES[item.month]}
        </ThemedText>
        <ThemedText
          type='custom'
          style={minimal ? [styles.yearTextMinimal, { color: theme.textSecondary }] : styles.yearText}
        >
          {item.year}
        </ThemedText>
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
              onPress={() => {
                hapticTap();
                onPress?.();
              }}
              onLongPress={() => {
                hapticHold();
                setBarOpen(true);
              }}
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
                    hapticTap();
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
  images = NO_IMAGES,
  stories = NO_STORIES,
  weekdayLetters = false,
  highlightStories = false,
  dimEmpty = false,
  columns = 5,
  calendarStyle = 'classic',
}: {
  onAddPress?: () => void;
  onOptionPress?: (id: string) => void;
  onDatePress?: (date: Date) => void;
  images?: Record<string, string>; // date key (YYYY-MM-DD) -> image uri
  stories?: Record<string, boolean>; // date key -> has a story
  weekdayLetters?: boolean;
  highlightStories?: boolean;
  dimEmpty?: boolean;
  columns?: number;
  calendarStyle?: CalendarStyle;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cell = Math.floor((width - SIDE_PADDING * 2) / columns);
  const todayValue = useTodayValue();
  const todayValueRef = useRef(todayValue);
  todayValueRef.current = todayValue;

  const months = useMemo(() => buildMonths(FIRST, LAST, cell, columns), [cell, columns]);

  const listRef = useRef<FlashListRef<Month>>(null);

  const [ready, setReady] = useState(false);
  const handleLoad = useCallback(() => {
setTimeout(() => {
      listRef.current?.scrollToIndex({ index: RANGE, animated: false })
      setReady(true)
    }, 100);
    // listRef.current?.scrollToIndex({ index: RANGE, animated: true }).finally(() => setReady(true));
  }, []);

  const handleOptionPress = useCallback(
    (id: string) => {
      if (id === 'today') {
        const index = RANGE + monthOfValue(todayValueRef.current) - CURRENT_ABS;
        listRef.current?.scrollToIndex({ index, animated: false });
      }
      onOptionPress?.(id);
    },
    [onOptionPress]
  );

  // stable function so the list doesnt see a new renderItem on every render
  // keep the latest onDatePress in a ref so the handler below stays stable,
  // otherwise an inline callback from the parent would break MonthSection's memo
  const onDatePressRef = useRef(onDatePress);
  onDatePressRef.current = onDatePress;
  const handleDatePress = useCallback(
    (date: Date) => {
      hapticTap();
      onDatePressRef.current?.(date);
    },
    []
  );

  const extraData = useMemo(
    () => ({ images, stories, todayValue, calendarStyle, weekdayLetters, highlightStories, dimEmpty }),
    [images, stories, todayValue, calendarStyle, weekdayLetters, highlightStories, dimEmpty]
  );

  const renderItem = useCallback(
    ({ item }: { item: Month }) => (
      <MonthSection
        item={item}
        cell={cell}
        columns={columns}
        todayValue={todayValue}
        calendarStyle={calendarStyle}
        weekdayLetters={weekdayLetters}
        highlightStories={highlightStories}
        dimEmpty={dimEmpty}
        images={images}
        stories={stories}
        onDatePress={handleDatePress}
      />
    ),
    [cell, columns, calendarStyle, todayValue, weekdayLetters, highlightStories, dimEmpty, images, stories, handleDatePress]
  );

  return (
    <ThemedView style={[styles.container, { opacity: ready ? 1 : 0 }]}>
      <FlashList
        ref={listRef}
        data={months}
        extraData={extraData}
        keyExtractor={(m) => m.key}
        renderItem={renderItem}
        getItemType={(m) => m.rows}
        onLoad={handleLoad}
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
  headerMinimal: {
    marginHorizontal: 12,
    paddingHorizontal: 0,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  monthTextMinimal: { fontSize: 20, fontWeight: 700, letterSpacing: 1.5 },
  yearTextMinimal: { fontSize: 20, fontWeight: 400, marginLeft: 8 },
  squareDimmed: { opacity: 0.4 },
  weekdayLetter: { fontSize: 10, lineHeight: 12, opacity: 0.7 },
  storyDot: { position: 'absolute', bottom: 6, width: 5, height: 5, borderRadius: 3 },
  storyDotOnImage: { borderWidth: 1, borderColor: '#fff' },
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