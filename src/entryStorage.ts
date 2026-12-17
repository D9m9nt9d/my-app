import type { DateEntry } from '@/components/DateEditor';
import { Directory, File, Paths } from 'expo-file-system';

// documents/entries/<YYYY-MM-DD>/story.txt
// documents/entries/<YYYY-MM-DD>/image-<timestamp>.<ext>
const entriesRoot = () => new Directory(Paths.document, 'entries');
const dayDir = (key: string) => new Directory(entriesRoot(), key);

export const toDateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const getExtension = (uri: string) => uri.match(/\.(\w+)(?:\?|$)/)?.[1] ?? 'jpg';

// all image files in a day folder, oldest first (names are timestamped)
function imageFiles(dir: Directory): File[] {
  return dir
    .list()
    .filter((item): item is File => item instanceof File && item.name.startsWith('image-'))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function getEntry(date: Date): DateEntry | null {
  const dir = dayDir(toDateKey(date));
  if (!dir.exists) return null;

  const storyFile = new File(dir, 'story.txt');
  const images = imageFiles(dir);
  return {
    imageUri: images.length ? images[images.length - 1].uri : null,
    story: storyFile.exists ? storyFile.textSync() : '',
  };
}

export async function saveEntry(date: Date, entry: DateEntry) {
  const dir = dayDir(toDateKey(date));
  const currentImageUri = getEntry(date)?.imageUri ?? null;

  // nothing left to keep: remove the whole day folder
  if (!entry.imageUri && !entry.story) {
    if (dir.exists) dir.delete();
    return;
  }

  const root = entriesRoot();
  if (!root.exists) root.create();
  if (!dir.exists) dir.create();

  const storyFile = new File(dir, 'story.txt');
  if (!storyFile.exists) storyFile.create();
  storyFile.write(entry.story);

  if (entry.imageUri !== currentImageUri) {
    const oldImages = imageFiles(dir);
    if (entry.imageUri) {
      // new picture: copy it out of the cache first, delete the old ones after
      const ext = getExtension(entry.imageUri);
      await new File(entry.imageUri).copy(new File(dir, `image-${Date.now()}.${ext}`));
    }
    oldImages.forEach((file) => file.delete());
  }
}