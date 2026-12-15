import { memo, useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const COLUMNS = 5; // squares per row
const GAP = 4; // space between squares
const SIDE_PADDING = 8; // x padding
const HEADER_H = 72; // month label height
const CHUNK = 24; // months loaded per batch, in each direction
const THRESHOLD = 4; // how many screens before the edge to start loading new

type Month = {
  key: string;
  year: number;
  month: number; // 0-11
  days: number;
  rows: number;
  height: number;
  offset: number; // height offset
};

const today = new Date();
const TODAY_Y = today.getFullYear();
const TODAY_M = today.getMonth();
const TODAY_D = today.getDate();
const CURRENT_ABS = TODAY_Y * 12 + TODAY_M; // absolute month index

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

// memo: already-rendered months skip re-rendering when more months get loaded
const MonthSection = memo(function MonthSection({
  item,
  cell,
  onDatePress,
}: {
  item: Month;
  cell: number;
  onDatePress: (date: Date) => void;
}) {
  const rows = [];
  for (let row = 0; row < item.rows; row++) {
    const cells = [];
    for (let col = 0; col < COLUMNS; col++) {
      const day = row * COLUMNS + col + 1;
      const valid = day <= item.days; // draw empty squares if its not an actual date, because of center alignment
      if (valid) {
        const isToday = item.year === TODAY_Y && item.month === TODAY_M && day === TODAY_D;
        const fullDate = `${day} ${MONTH_NAMES[item.month]} ${item.year}`
        cells.push(
          <View key={col} style={{ width: cell, height: cell, padding: GAP / 2 }}>
            <Pressable
              onPress={() => onDatePress(new Date(item.year, item.month, day))}
              accessibilityRole="button"
              accessibilityLabel={fullDate}
              style={({ pressed }) => [styles.square,
              isToday && styles.squareToday,
              pressed && { opacity: 0.8 }
              ]}
            >
              <Text style={[styles.dayText, isToday && styles.dayTextToday]}>{day}</Text>
            </Pressable>
          </View>
        );
      } else {
        cells.push(
          <View key={col} style={{ width: cell, height: cell, padding: GAP / 2 }} />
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
        <Text style={styles.monthText}>{MONTH_NAMES[item.month]}</Text>
        <Text style={styles.yearText}>{item.year}</Text>
      </View>
      {rows}
    </View>
  );
});

export default function InfiniteCalendar({
  onAddPress,
  onDatePress,
}: {
  onAddPress?: () => void;
  onDatePress?: (date: Date) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cell = Math.floor((width - SIDE_PADDING * 2) / COLUMNS);

  // range only grows, but that's fine since FlatList unmounts the off-screen month sections
  const [range, setRange] = useState({
    first: CURRENT_ABS - CHUNK,
    last: CURRENT_ABS + CHUNK,
  });
  const months = useMemo(
    () => buildMonths(range.first, range.last, cell),
    [range, cell]
  );

  const loadPast = useCallback(
    () => setRange((r) => ({ ...r, first: r.first - CHUNK })),
    []
  );
  const loadFuture = useCallback(
    () => setRange((r) => ({ ...r, last: r.last + CHUNK })),
    []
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
      <MonthSection item={item} cell={cell} onDatePress={handleDatePress} />
    ),
    [cell, handleDatePress]
  );

  // , { paddingTop: insets.top, paddingBottom: insets.bottom }

  return (
    <View style={[styles.container]}>
      <FlatList
        data={months}
        keyExtractor={(m) => m.key}
        renderItem={renderItem}
        getItemLayout={(_, index) => ({
          length: months[index].height,
          offset: months[index].offset,
          index,
        })}
        initialScrollIndex={CHUNK} // opens on the current month
        onStartReached={loadPast}
        onStartReachedThreshold={THRESHOLD}
        onEndReached={loadFuture}
        onEndReachedThreshold={THRESHOLD}
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
        showsVerticalScrollIndicator={false}
        windowSize={7} // screens kept mounted (default 21), lower = less memory
        maxToRenderPerBatch={4}
      />

      <View
        pointerEvents="box-none"
        style={[styles.fabWrap, { bottom: insets.bottom + 24 }]}
      >
        <Pressable
          onPress={onAddPress}
          accessibilityRole="button"
          accessibilityLabel="Add"
          style={({ pressed }) => [styles.fab, pressed && { opacity: 0.8 }]}
        >
          <View style={styles.plusH} />
          <View style={styles.plusV} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingHorizontal: SIDE_PADDING },
  header: {
    height: HEADER_H,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingBottom: 12,
  },
  monthText: { fontSize: 28, fontWeight: '700', color: '#111' },
  yearText: { fontSize: 28, fontWeight: '400', color: '#888', marginLeft: 8 },
  square: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: '#f2f2f4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  squareToday: { backgroundColor: '#2563eb' },
  dayText: { fontSize: 18, color: '#111' },
  dayTextToday: { color: '#fff', fontWeight: '700' },
  fabWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  fab: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6, // Android
    shadowColor: '#000', // iOS
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  plusH: { position: 'absolute', width: 26, height: 3, borderRadius: 2, backgroundColor: '#fff' },
  plusV: { position: 'absolute', width: 3, height: 26, borderRadius: 2, backgroundColor: '#fff' },
});