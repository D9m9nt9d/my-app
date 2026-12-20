import { getImageMap } from '@/entryStorage';
import { getCameraPhoto } from '@/getCameraPhoto';
import { saveToGallery } from '@/saveToGallery';
import { loadSettings, SAVE_TO_GALLERY } from '@/settingsStorage';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import InfiniteCalendar from '../components/InfiniteCalendar';
import { setDraftImage } from '../draftStore';

export default function Home() {
  const router = useRouter();
  const [images, setImages] = useState<Record<string, string>>({});
  const [columns, setColumns] = useState(() => loadSettings().columns);

  useFocusEffect(
    useCallback(() => {
      setImages(getImageMap());
      setColumns(loadSettings().columns);
    }, [])
  );

  const openEditor = (date: Date, imageUri?: string) => {
    setDraftImage(imageUri ?? null);
    router.push({ pathname: '/edit-date', params: { date: date.toISOString() } });
  };

  const handleAdd = async () => {
    const uri = await getCameraPhoto()
    if (!uri) return;
    if (loadSettings().toggles[SAVE_TO_GALLERY] ?? false) saveToGallery(uri);
    openEditor(new Date(), uri);
  };

  return (
    <InfiniteCalendar
      images={images}
      columns={columns}
      onAddPress={handleAdd}
      onDatePress={(date) => openEditor(date)}
      onOptionPress={(id) => {
        if (id === 'settings') router.push('/settings');
      }}
    />
  );
}