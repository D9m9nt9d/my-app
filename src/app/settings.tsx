import { useRouter } from 'expo-router';
import UserSettings from '../components/UserSettings';

export default function SettingsPage() {
  const router = useRouter();

  return <UserSettings onBack={() => router.back()} />;
}