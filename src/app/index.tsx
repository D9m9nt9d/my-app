import { getImageMap, getStoryMap } from '@/entryStorage';
import { getCameraPhoto } from '@/getCameraPhoto';
import { setDailyReminder } from '@/reminders';
import { saveToGallery } from '@/saveToGallery';
import {
  DAILY_REMINDER,
  DIM_EMPTY_DAYS,
  HIGHLIGHT_STORY,
  isEnabled,
  loadSettings,
  SAVE_TO_GALLERY,
  WEEKDAY_LETTERS,
} from '@/settingsStorage';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import InfiniteCalendar from '../components/InfiniteCalendar';
import { setDraftImage } from '../draftStore';

const NO_STORIES: Record<string, boolean> = {};

export default function Home() {
  const router = useRouter();
  const [images, setImages] = useState<Record<string, string>>({});
  const [stories, setStories] = useState<Record<string, boolean>>(NO_STORIES);
  const [highlightStories, setHighlightStories] = useState(() => isEnabled(HIGHLIGHT_STORY));
  const [dimEmpty, setDimEmpty] = useState(() => isEnabled(DIM_EMPTY_DAYS));
  const [weekdayLetters, setWeekdayLetters] = useState(() => isEnabled(WEEKDAY_LETTERS));
  const [columns, setColumns] = useState(() => loadSettings().columns);
  const [calendarStyle, setCalendarStyle] = useState(() => loadSettings().calendarStyle);

  useEffect(() => {
    if (isEnabled(DAILY_REMINDER)) setDailyReminder(true, false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      setImages(getImageMap());
      setHighlightStories(isEnabled(HIGHLIGHT_STORY));
      setDimEmpty(isEnabled(DIM_EMPTY_DAYS));
      setStories(isEnabled(HIGHLIGHT_STORY) || isEnabled(DIM_EMPTY_DAYS) ? getStoryMap() : NO_STORIES);
      setWeekdayLetters(isEnabled(WEEKDAY_LETTERS));
      setColumns(loadSettings().columns);
      setCalendarStyle(loadSettings().calendarStyle);
    }, [])
  );

  const openEditor = (date: Date, imageUri?: string) => {
    setDraftImage(imageUri ?? null);
    router.push({ pathname: '/edit-date', params: { date: date.toISOString() } });
  };

  const handleAdd = async () => {
    const uri = await getCameraPhoto()
    if (!uri) return;
    if (isEnabled(SAVE_TO_GALLERY)) saveToGallery(uri);
    openEditor(new Date(), uri);
  };

  return (
    <InfiniteCalendar
      images={images}
      stories={stories}
      weekdayLetters={weekdayLetters}
      highlightStories={highlightStories}
      dimEmpty={dimEmpty}
      columns={columns}
      calendarStyle={calendarStyle}
      onAddPress={handleAdd}
      onDatePress={(date) => openEditor(date)}
      onOptionPress={(id) => {
        if (id === 'settings') router.push('/settings');
      }}
    />
  );
}