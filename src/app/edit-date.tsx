import { getEntry, saveEntry } from '@/entryStorage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Alert } from 'react-native';
import DateEditor from '../components/DateEditor';
import { getDraftImage } from '../draftStore';

export default function EditDate() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const router = useRouter();

  const day = useMemo(() => new Date(date), [date]);
  const initial = useMemo(() => {
    const saved = getEntry(day);
    return {
      imageUri: saved?.imageUri ?? null,
      story: saved?.story ?? '',
    };
  }, [day]);
  const draftImageUri = useMemo(() => getDraftImage(), []);
  
  return (
    <DateEditor
      date={day}
      initial={initial}
      draftImageUri={draftImageUri}
      onSave={async (entry) => {
        try {
          await saveEntry(day, entry);
          router.back();
        } catch (e) {
          console.error(e);
          Alert.alert('Could not save', 'Something went wrong while saving this date.');
        }
      }}
      onCancel={() => router.back()}
    />
  );
}