import { useLocalSearchParams, useRouter } from 'expo-router';
import DateEditor from '../components/DateEditor';
import { getDraftImage } from '../draftStore';

export default function EditDate() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const router = useRouter();

  return (
    <DateEditor
      date={new Date(date)}
      initial={{ imageUri: getDraftImage() }}
      onSave={(entry) => {
        console.log(entry); // TODO: store it somewhere
        router.back();
      }}
      onCancel={() => router.back()}
    />
  );
}