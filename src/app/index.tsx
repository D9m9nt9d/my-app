import { getCameraPhoto } from '@/getCameraPhoto';
import { useRouter } from 'expo-router';
import InfiniteCalendar from '../components/InfiniteCalendar';
import { setDraftImage } from '../draftStore';

export default function Home() {
  const router = useRouter();

  const openEditor = (date: Date, imageUri?: string) => {
    setDraftImage(imageUri ?? null);
    router.push({ pathname: '/edit-date', params: { date: date.toISOString() } });
  };

  const handleAdd = async () => {
    const uri = await getCameraPhoto()
    if (uri) openEditor(new Date(), uri);
  };

  return (
    <InfiniteCalendar
      onAddPress={handleAdd}
      onDatePress={(date) => openEditor(date)}
    />
  );
}